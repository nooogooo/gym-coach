import { Engine, isHold } from './engine.js';
import { Voice } from './voice.js';
import { parseProgram, toText, fmtRest } from './parser.js';
import { nameKeys } from './vocab.js';

const $ = id => document.getElementById(id);
const EXAMPLE = [
  { name: '벤치프레스', sets: 3, reps: 10, weight: '40kg', sec: 3, rest: 90 },
  { name: '랫풀다운', sets: 3, reps: 12, weight: '35kg', sec: 3, rest: 90 },
  { name: '스쿼트', sets: 3, reps: 10, weight: '40kg', sec: 3, rest: 120 }
];
const ASK = `운동 프로그램을 아래 형식으로만 써 줘. 한 줄에 한 종목씩, 설명 없이 써 줘.
종목 | 세트 | 횟수 | 무게 | 1회에 걸리는 초 | 휴식
예) 벤치프레스 | 3세트 | 10회 | 40kg | 1회 3초 | 휴식 1분 30초
버티는 운동은 횟수를 1회로 하고 버티는 시간을 적어 줘. 예) 플랭크 | 3세트 | 1회 | 맨몸 | 1회 60초 | 휴식 1분`;
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

let program = store.get('gc.program') || EXAMPLE;
const voice = new Voice();
let engine, last = 0, carry = 0, lock = null, lockFailed = false, soundLost = 0, busy = false, loaded = false;

function build() {
  engine = new Engine({ program, say: (k, o) => voice.say(k, o), stopVoice: () => voice.stop(), onPhase: () => { save(); render(); if (!active()) letSleep(); } });
}
const active = () => ['announce', 'work', 'rest'].includes(engine.phase);
function save() { store.set('gc.pos', active() ? { ...engine.snapshot(), at: Date.now() } : null); }

/* 화면 꺼짐 방지 */
async function keepAwake() {
  if (lock || !active() || document.visibilityState !== 'visible') return;
  try { lock = await navigator.wakeLock.request('screen'); lockFailed = false; lock.addEventListener('release', () => { lock = null; }); if (!active()) letSleep(); }
  catch { lockFailed = true; }
}
function letSleep() { lock?.release().catch(() => {}); lock = null; }

/* 화면 그리기 */
const set = (id, v) => { const e = $(id); if (e.textContent !== String(v)) e.textContent = v; };
const clock = s => { s = Math.max(0, Math.ceil(s - 0.05)); return s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : String(s); };
const detail = x => `${x.sets}세트, ${isHold(x) ? x.sec + '초 버티기' : x.reps + '회'}${x.weight ? ', ' + x.weight : ''}`;
function render() {
  const e = engine, x = e.item, p = e.phase;
  $('app').dataset.phase = p;
  let big, word = false, sub = '', next = '', bar = 0;
  if (p === 'idle') { big = '준비'; word = true; sub = detail(x); next = `모두 ${program.length}종목`; }
  else if (p === 'done') { big = '끝'; word = true; sub = '수고하셨습니다'; }
  else if (p === 'rest') {
    big = clock(e.len - e.t); sub = '휴식'; bar = 1 - e.t / e.len;
    const n = e.nextStep; next = `다음: ${program[n.ex].name} ${n.set}세트${program[n.ex].weight ? ', ' + program[n.ex].weight : ''}`;
  } else {
    const t = p === 'work' ? e.t : e.keepT ?? 0;
    if (isHold(x)) { big = clock(x.sec - t); sub = p === 'work' ? '버티기' : '시작합니다'; bar = t / x.sec; }
    else { big = e.rep; sub = `목표 ${x.reps}회`; bar = t / (x.reps * x.sec); }
    const n = e.nextStep; next = n && n.ex !== e.ex ? `다음: ${program[n.ex].name}` : '';
  }
  if (e.paused) sub = '일시정지';
  set('name', p === 'done' ? '운동 완료' : x.name);
  set('meta', p === 'idle' || p === 'done' ? '' : `${e.set} / ${x.sets}세트${x.weight ? ', ' + x.weight : ''}`);
  set('pos', p === 'done' ? '' : `${e.ex + 1} / ${program.length} 종목`);
  set('big', big); $('big').className = word ? 'word' : ''; set('sub', sub); set('next', next);
  $('bar').firstElementChild.style.transform = `scaleX(${Math.min(1, Math.max(0, bar))})`;
  $('main').disabled = !loaded;
  set('main', !loaded ? '준비 중' : e.paused ? '계속' : active() ? '일시정지' : p === 'done' ? '처음부터' : '시작');
  $('endSet').disabled = !(p === 'work' || p === 'announce');
  $('skip').disabled = !active();
  set('skip', p === 'rest' ? '휴식 건너뛰기' : active() ? '종목 건너뛰기' : '건너뛰기');
  let note = '';
  if (loadError) note = '음성을 받지 못했습니다. 인터넷 연결을 확인하고 화면을 한 번 누르세요.';
  else if (p === 'idle') note = '아이폰이 무음 모드이면 음성이 나오지 않습니다. 무음 모드를 끄고 시작하세요.';
  else if (engine.running && soundLost > 1.5) note = '소리가 끊겼습니다. 화면을 한 번 누르세요.';
  else if (active() && lockFailed) note = '화면이 저절로 꺼질 수 있습니다. 저전력 모드를 꺼 보세요.';
  $('notice').hidden = !note; set('notice', note);
}

/* 시간 흐름: 화면을 벗어나면 세트는 멈춰 있고 휴식 시간은 계속 흐른다 */
function loop() {
  const now = performance.now(), dt = (now - last) / 1000; last = now;
  if (document.visibilityState !== 'visible' && engine.phase !== 'rest') return;
  if (document.visibilityState !== 'visible') { last = now - dt * 1000; return; }
  if (!engine.running) { carry = 0; return; }
  soundLost = voice.ok ? 0 : soundLost + Math.min(dt, 0.1);
  // 다른 앱에서 돌아온 직후에는 소리가 다시 열릴 때까지 잠깐 기다려 안내가 빠지지 않게 한다
  carry += dt;
  if (soundLost && soundLost < 1.2) return;
  engine.tick(carry); carry = 0; render();
}
setInterval(loop, 50);
setInterval(() => { if (active()) save(); }, 2000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { voice.poke(); keepAwake(); } else save();
});
document.addEventListener('pointerdown', () => { if (loadError) load(); else if (active()) { voice.poke(); keepAwake(); } });

async function act(fn) {
  if (busy || !loaded) return; busy = true;
  try { await voice.unlock(); soundLost = 0; last = performance.now(); fn(); } finally { busy = false; }
  render(); active() ? keepAwake() : letSleep();
}
$('main').onclick = () => {
  if (engine.running) { engine.pause(); return; }
  act(() => engine.paused ? engine.resume() : engine.start());
};
$('endSet').onclick = () => act(() => engine.endSet());
$('skip').onclick = () => act(() => engine.skip());

/* 프로그램 창 */
function row(x, extra) {
  const li = document.createElement('li'), d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
  b.textContent = x.name; s.textContent = `${detail(x)}${isHold(x) ? '' : `, 1회 ${x.sec}초`}, 휴식 ${fmtRest(x.rest)}`;
  d.append(b, s); li.append(d); if (extra) li.append(extra); return li;
}
function drawList() {
  $('list').replaceChildren(...program.map((x, i) => {
    const b = document.createElement('button'); b.textContent = '여기부터'; b.disabled = !loaded; b.setAttribute('aria-label', x.name + ' 여기부터');
    b.onclick = () => { $('sheet').close(); act(() => engine.jump(i)); };
    const li = row(x, b); if (active() && i === engine.ex) li.className = 'now'; return li;
  }));
}
let parsed = null;
function preview() {
  const text = $('paste').value; parsed = text.trim() ? parseProgram(text) : null;
  const box = $('preview'); box.hidden = !parsed; $('apply').disabled = !parsed?.items.length;
  if (!parsed) return;
  const ol = document.createElement('ol'), warn = t => { const p = document.createElement('p'); p.className = 'warn'; p.textContent = t; return p; };
  parsed.items.forEach((x, i) => {
    const li = row(x), notes = [];
    if (parsed.guessed[i].length) notes.push(`글에 없어서 기본값으로 넣음: ${parsed.guessed[i].join(', ')}`);
    if (!nameKeys(x.name)) notes.push('이 이름은 음성이 없어 "이번 종목"이라고 읽습니다.');
    notes.forEach(n => { const s = document.createElement('span'); s.className = 'warn'; s.textContent = n; s.style.display = 'block'; li.append(s); });
    ol.append(li);
  });
  box.replaceChildren(ol);
  if (!parsed.items.length) box.append(warn('종목을 찾지 못했습니다. 종목 이름과 세트, 횟수가 들어 있는지 확인하세요.'));
  else if (parsed.skipped.length) box.append(warn('종목으로 보지 않은 줄: ' + parsed.skipped.slice(0, 5).join(' / ')));
}
$('openProgram').onclick = () => { drawList(); $('sheet').showModal(); $('sheet').scrollTop = 0; };
$('closeSheet').onclick = () => $('sheet').close();
$('paste').oninput = preview;
$('editCurrent').onclick = () => { $('paste').value = toText(program); preview(); $('paste').focus(); };
$('copyAsk').onclick = async () => {
  try { await navigator.clipboard.writeText(ASK); $('copyAsk').textContent = '복사했습니다'; }
  catch { $('paste').value = ASK; $('paste').select(); $('copyAsk').textContent = '위 칸에서 복사하세요'; }
  setTimeout(() => { $('copyAsk').textContent = 'Claude에게 보낼 요청문 복사'; }, 2500);
};
$('apply').onclick = () => {
  if (!parsed?.items.length) return;
  program = parsed.items; store.set('gc.program', program); voice.stop(); letSleep(); build(); save();
  $('paste').value = ''; preview(); $('sheet').close(); render();
};

/* 시작 */
let loadError = false, loading = false;
async function load() {
  if (loading || loaded) return; loading = true; loadError = false;
  try { await voice.load(); loaded = true; } catch { loadError = true; }
  loading = false; render();
}
build();
const pos = store.get('gc.pos');
if (pos && Date.now() - pos.at < 3 * 3600e3) engine.restore(pos);
last = performance.now(); render(); load();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
