// 붙여 넣은 글에서 운동 프로그램을 읽는다. 표, JSON, 한 줄 형식, 여러 줄 형식을 받는다.
import { nameKeys } from './vocab.js';
export const DEFAULTS = { sets: 3, reps: 10, weight: '', sec: 3, rest: 90 };
const LABEL = { sets: '세트', reps: '횟수', sec: '1회 시간', rest: '휴식' };
const N = '(\\d+(?:\\.\\d+)?)';
const DUR = '(\\d+\\s*분(?:\\s*반|\\s*\\d+\\s*초)?|\\d+:\\d\\d|\\d+(?:\\.\\d+)?\\s*(?:초|seconds?|secs?|s\\b|minutes?|mins?|m\\b)?)';

export function toSeconds(v) {
  if (typeof v === 'number') return v;
  const s = String(v).trim();
  let m;
  if ((m = s.match(/^(\d+):(\d\d)/))) return +m[1] * 60 + +m[2];
  if ((m = s.match(/(\d+(?:\.\d+)?)\s*(?:분|min|m\b)/i))) {
    const r = s.match(/분\s*(\d+)\s*초/);
    return +m[1] * 60 + (r ? +r[1] : /분\s*반/.test(s) ? 30 : 0);
  }
  m = s.match(/\d+(?:\.\d+)?/);
  return m ? +m[0] : null;
}
const topOf = (a, b) => Math.max(+a, +(b || 0));
const tempo = s => s.split('-').reduce((a, b) => a + +b, 0);

function clean(line) {
  return line.normalize('NFC').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[×✕✖＊]/g, 'x').replace(/[–—〜～∼]/g, '~').replace(/：/g, ':').replace(/[*_`#>]+/g, ' ')
    .replace(/^\s*(?:[-•·‣▪◦+]\s*)+/, '').replace(/^\s*(?:\d+\s*[.)]|[①-⑳])\s*/, '').replace(/\s+/g, ' ').trim();
}

function fields(line) {
  let s = line; const f = {};
  const take = (re, fn) => {
    const m = s.match(re); if (!m) return false;
    fn(m); s = s.slice(0, m.index) + '\u0001'.repeat(m[0].length) + s.slice(m.index + m[0].length); return true;
  };
  const i = src => new RegExp(src, 'i');
  take(i('(?:세트\\s*(?:사이|간|당|후)\\s*)?(?:휴식(?:\\s*시간)?|쉬는\\s*시간|쉬기|rest)\\s*(?:은|는)?\\s*[:=]?\\s*' + DUR), m => f.rest = toSeconds(m[1])) ||
    take(i('(?:세트\\s*(?:사이|간|당|후)\\s*)?' + DUR + '\\s*(?:간|씩|동안)?\\s*(?:휴식|쉬기|쉬고|쉼|쉬|rest)'), m => f.rest = toSeconds(m[1]));
  take(/(?:템포|속도|tempo)?\s*[:=]?\s*(\d-\d-\d(?:-\d)?)/i, m => f.sec = tempo(m[1])) ||
    take(i('(?:(?:1\\s*회|한\\s*번|한\\s*회|회)\\s*(?:당|에|마다)?\\s*)?(?:템포|속도|tempo|걸리는\\s*(?:시간|초)|시간|초)\\s*[:=]\\s*' + N + '\\s*(?:초|s)?'), m => f.sec = +m[1]) ||
    take(i('(?:템포|속도|tempo)\\s*' + N + '\\s*(?:초|s)'), m => f.sec = +m[1]) ||
    take(i('(?:^|[^\\d])(?:(?:1\\s*회|한\\s*번|한\\s*회)\\s*(?:당|에|마다)?|회당|개당)\\s*[:=]?\\s*' + N + '\\s*초'), m => f.sec = +m[1]) ||
    take(i(N + '\\s*초\\s*(?:/|에)\\s*(?:1\\s*)?(?:회|개|번|rep)'), m => f.sec = +m[1]);
  take(/(?:세트(?:\s*수)?|sets?)\s*[:=]\s*(\d+)(?:\s*세트)?/i, m => f.sets = +m[1]);
  take(/(?:횟수|반복(?:\s*횟수)?|reps?)\s*[:=]\s*(\d+)(?:\s*[~-]\s*(\d+))?(?:\s*회)?/i, m => f.reps = topOf(m[1], m[2]));
  take(i('(?:무게|중량|weight)\\s*[:=]?\\s*' + N + '\\s*(kg|킬로그램|킬로|lbs?|파운드)?'), m => f.weight = weightText(m[1], m[2])) ||
    take(i(N + '\\s*(kg|킬로그램|킬로|lbs?|파운드)'), m => f.weight = weightText(m[1], m[2]));
  if (f.sets == null && f.reps == null) take(/(\d+)\s*x\s*(\d+)(?:\s*[~-]\s*(\d+))?\s*(회|번|reps?|개|초|s\b)?/i, m => {
    f.sets = +m[1];
    if (/초|^s$/i.test(m[4] || '')) { f.reps = 1; f.sec = +m[2]; } else f.reps = topOf(m[2], m[3]);
  });
  if (f.sets == null) take(/(\d+)\s*(?:세트|셋트|sets?)/i, m => f.sets = +m[1]);
  if (f.reps == null) take(/(\d+)(?:\s*[~-]\s*(\d+))?\s*(?:회|번|reps?|개)/i, m => f.reps = topOf(m[1], m[2]));
  if (f.weight == null) take(/(?:(?:무게|중량)\s*[:=]?\s*|[,|/(\u0001]\s*)(맨몸|자체\s*중량|체중|bodyweight)/i, () => f.weight = '맨몸');
  const noReps = f.reps == null;
  if (f.sec == null) take(i('(\\d+\\s*분(?:\\s*\\d+\\s*초)?|\\d+(?:\\.\\d+)?\\s*초)'), m => { f.sec = toSeconds(m[1]); if (f.reps == null) f.reps = 1; });
  if (f.reps == null && f.sec >= 15) f.reps = 1;
  return { f, rest: s, timeOnly: noReps };
}
const weightText = (n, u) => +n === 0 ? '맨몸' : (+n) + (/lb|파운드/i.test(u || '') ? 'lb' : 'kg');
const NOISE = /^(?:세트|횟수|반복|무게|중량|휴식|시간|속도|템포|사이|당|간|후|각|총|은|는|에|x|및|동안|유지|버티기|초|회|씩)$/i;
function tidyName(s) {
  s = s.replace(/^(?:종목|운동|이름|운동명|종목명|exercise|name)\s*[:=]\s*/i, '').replace(/[\s,:;|/x=~(\[-]+$/i, m => /^x$/i.test(m) ? m : '').replace(/^[\s,:;|/)\]-]+/, '').trim();
  const w = s.split(' ').filter(Boolean);
  while (w.length && NOISE.test(w[w.length - 1])) w.pop();
  while (w.length && NOISE.test(w[0])) w.shift();
  return w.join(' ').replace(/[,:;|]+$/, '').trim();
}
const hasLetters = s => /[가-힣a-z]{2}/i.test(s);

const KEYS = [['rest', /휴식|쉬는|쉬기|rest/i], ['sets', /세트|sets?/i], ['weight', /무게|중량|weight|kg/i], ['sec', /초|템포|속도|tempo|sec|시간/i], ['reps', /횟수|반복|reps?|회/i], ['name', /종목|운동|이름|exercise|name|동작/i]];
const keyOf = h => (KEYS.find(([, re]) => re.test(h)) || [])[0];
function fromCell(k, v) {
  if (v == null || v === '') return undefined;
  const s = clean(String(v)); let m;
  if (k === 'name') return s || undefined;
  if (k === 'weight') return /맨몸|체중|자체|body/i.test(s) || s === '0' ? '맨몸' : (m = s.match(/(\d+(?:\.\d+)?)\s*(lb|파운드)?/i)) ? weightText(m[1], m[2]) : undefined;
  if (k === 'sec' && (m = s.match(/\d-\d-\d(?:-\d)?/))) return tempo(m[0]);
  if (k === 'sec' || k === 'rest') return toSeconds(s) ?? undefined;
  if (k === 'reps' && /초|분/.test(s)) return { hold: toSeconds(s) };
  m = s.match(/(\d+)(?:\s*[~-]\s*(\d+))?/);
  return m ? topOf(m[1], m[2]) : undefined;
}
function fromPairs(pairs) {
  const o = {};
  for (const [h, v] of pairs) { const k = keyOf(h); if (!k || o[k] !== undefined) continue; const c = fromCell(k, v); if (c && c.hold) { o.reps = 1; o.sec = c.hold; } else if (c !== undefined) o[k] = c; }
  return o;
}

function tryJson(text) {
  const a = text.search(/[[{]/); if (a < 0) return null;
  const b = Math.max(text.lastIndexOf(']'), text.lastIndexOf('}'));
  let j; try { j = JSON.parse(text.slice(a, b + 1)); } catch { return null; }
  const out = [];
  (function walk(v) {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      const o = fromPairs(Object.entries(v).filter(([, x]) => typeof x !== 'object'));
      if (o.name && (o.sets || o.reps)) out.push(o); else Object.values(v).forEach(walk);
    }
  })(j);
  return out.length ? out : null;
}

export function parseProgram(text) {
  const skipped = []; let raw = tryJson(text); const common = {};
  if (!raw) {
    raw = []; let header = null, pending = '', cur = null;
    for (const line0 of text.split(/\r?\n/)) {
      if (!line0.trim()) { header = null; continue; }
      const delim = line0.includes('|') ? '|' : line0.includes('\t') ? '\t' : ',';
      const cells = line0.trim().replace(/^\||\|$/g, '').split(delim).map(c => c.trim());
      if (delim === '|' && cells.every(c => /^:?-+:?$/.test(c))) continue;
      if (cells.length >= 3 && !cells.some(c => /\d\s*(?:세트|회|kg|초|분)/i.test(c.replace(/\(.*?\)/g, '').replace(/^1\s*회(?:당|에)?\s*(?:초|시간|속도)?.*$/, ''))) && new Set(cells.map(keyOf).filter(Boolean)).size >= 3) { header = cells; continue; }
      if (header && cells.length >= header.length - 1 && cells.length > 2) {
        const o = fromPairs(header.map((h, i) => [h, cells[i]]));
        if (o.name && (o.sets || o.reps)) { raw.push(cur = o); pending = ''; continue; }
      }
      const line = clean(line0.replace(/\|/g, ' , ').replace(/^\s*,/, '')); if (!line) continue;
      const { f, rest, timeOnly } = fields(line);
      if (!Object.keys(f).length) { if (hasLetters(line)) { if (pending) skipped.push(pending); pending = tidyName(line); cur = null; } else skipped.push(line); continue; }
      let name = tidyName(rest.split('\u0001')[0]);
      if (/^(?:모든|전|전체|공통)(?:\s|$)/.test(name)) { Object.assign(common, f); continue; }
      if (!hasLetters(name)) {
        if (pending) { raw.push(cur = { name: pending, ...f }); pending = ''; continue; }
        if (cur) { Object.assign(cur, f); continue; }
        name = rest.split('\u0001').map(tidyName).filter(hasLetters)[0] || '';
        if (!name) { Object.assign(common, f); continue; }
      }
      // 세트도 횟수도 없이 시간만 있는 줄은 아는 종목일 때만 받는다("총 운동 시간 50분" 제외)
      if (f.sets == null && (f.reps == null || (timeOnly && !nameKeys(name)))) { skipped.push(line); continue; }
      if (pending) skipped.push(pending);
      pending = ''; raw.push(cur = { name, ...f });
    }
    if (pending) skipped.push(pending);
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const items = raw.filter(o => o.sets || o.reps).map(o => {
    const v = { ...DEFAULTS, ...common, ...o };
    const guessed = Object.keys(LABEL).filter(k => o[k] == null && common[k] == null).map(k => LABEL[k]);
    return { guessed, item: { name: v.name.slice(0, 40), sets: clamp(Math.round(v.sets), 1, 20), reps: clamp(Math.round(v.reps), 1, 100), weight: v.weight || '', sec: clamp(v.sec, 1, 600), rest: clamp(Math.round(v.rest), 0, 600) } };
  });
  return { items: items.map(x => x.item), guessed: items.map(x => x.guessed), skipped };
}
export const fmtRest = s => !s ? '없음' : (s >= 60 ? Math.floor(s / 60) + '분' : '') + (s >= 60 && s % 60 ? ' ' : '') + (s % 60 ? s % 60 + '초' : '');
export const toText = p => p.map(x => `${x.name} | ${x.sets}세트 | ${x.reps}회 | ${x.weight || '무게 없음'} | 1회 ${x.sec}초 | 휴식 ${x.rest ? fmtRest(x.rest) : '0초'}`).join('\n');
