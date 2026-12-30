// 운동 진행 순서만 담당한다. 화면과 소리는 모른다.
import { nameKeys, restKeys } from './vocab.js';

export const isHold = x => x.reps === 1 && x.sec >= 10;

export class Engine {
  /** say(keys, {queue}) 는 말이 끝날 때까지 남은 초를 돌려준다. */
  constructor({ program, say, stopVoice = () => {}, onPhase = () => {} }) {
    Object.assign(this, { program, say, stopVoice, onPhase });
    this.reset();
  }
  reset() { Object.assign(this, { phase: 'idle', paused: false, ex: 0, set: 1, rep: 0, t: 0, len: 0, warned: false }); }
  get item() { return this.program[this.ex]; }
  get nextStep() {
    if (this.set < this.item.sets) return { ex: this.ex, set: this.set + 1 };
    return this.ex + 1 < this.program.length ? { ex: this.ex + 1, set: 1 } : null;
  }
  _to(phase) { this.phase = phase; this.t = 0; this.warned = false; this.paused = false; this.onPhase(); }

  start() { if (this.phase === 'idle' || this.phase === 'done') { this.reset(); this._announce(0, 1); } }
  jump(ex) { this.stopVoice(); this._announce(ex, 1); }
  _announce(ex, set, queue = false) {
    this.ex = ex; this.set = set; this.rep = 0;
    const name = set === 1 ? nameKeys(this.item.name) || ['generic'] : [];
    this.len = this.say([...name, 'set' + set], { queue });
    this._to('announce');
  }
  pause() { if (this.running) { this.paused = true; this.stopVoice(); this.onPhase(); } }
  get running() { return !this.paused && ['announce', 'work', 'rest'].includes(this.phase); }
  resume() {
    if (!this.paused) return;
    if (this.phase === 'rest') { this.paused = false; this.onPhase(); return; }
    if (this.phase === 'announce' && this.rep === 0 && !this.keepT) { this._announce(this.ex, this.set); return; }
    // 하던 횟수부터 이어서 센다
    const keep = this.keepT ?? this.t;
    this.len = this.say(['go'], {});
    this._to('announce');
    this.keepT = keep;
  }
  endSet() {
    if (this.phase !== 'announce' && this.phase !== 'work') return;
    this.stopVoice(); this._finishSet(false);
  }
  _finishSet(queue) {
    this.keepT = undefined;
    const n = this.nextStep;
    if (!n) return this._done(queue);
    const rest = this.item.rest;
    if (!rest) return this._announce(n.ex, n.set, queue);
    let keys = restKeys(rest);
    if (n.ex !== this.ex) {
      const nk = nameKeys(this.program[n.ex].name);
      keys = nk ? [...keys, 'next', ...nk] : [...keys, 'nextGeneric'];
    }
    this.voiceLeft = this.say(keys, { queue });
    this.len = rest;
    this._to('rest');
  }
  _done(queue) { this.keepT = undefined; this.say(['done'], { queue }); this._to('done'); }
  skip() {
    if (this.phase === 'idle' || this.phase === 'done') return;
    this.stopVoice(); this.keepT = undefined;
    if (this.phase === 'rest') { const n = this.nextStep; this._announce(n.ex, n.set); }
    else if (this.ex + 1 < this.program.length) this._announce(this.ex + 1, 1);
    else this._done(false);
  }
  /** dt: 지난 초. 화면이 꺼져 있던 시간은 휴식에서만 흐른다. */
  tick(dt) {
    if (!this.running) return;
    if (this.phase !== 'rest') dt = Math.min(dt, 1);
    this.t += dt;
    if (this.phase === 'announce') {
      if (this.t >= this.len) { const k = this.keepT ?? 0; this.keepT = undefined; this._to('work'); this.t = k; }
    } else if (this.phase === 'work') {
      const { reps, sec } = this.item;
      if (isHold(this.item)) {
        if (!this.warned && sec >= 20 && this.t >= sec - 10) { this.warned = true; this.say(['ten'], {}); }
        if (this.t >= sec) { this.rep = 1; this._finishSet(true); }
        return;
      }
      const done = Math.min(reps, Math.floor(this.t / sec + 1e-6));
      if (done > this.rep) {
        this.rep = done; this.say(['c' + done], {});
        if (done >= reps) this._finishSet(true);
      }
    } else if (this.phase === 'rest') {
      if (!this.warned && this.len > 10 && this.t >= this.len - 10) {
        this.warned = true;
        // 휴식이 짧아 안내가 아직 나오는 중이거나 이미 거의 끝났으면 생략
        if (this.t < this.len - 8 && this.t > this.voiceLeft) this.say(['ten'], {});
      }
      if (this.t >= this.len) { const n = this.nextStep; this._announce(n.ex, n.set); }
    }
  }
  snapshot() { return { phase: this.phase, ex: this.ex, set: this.set, rep: this.rep, t: this.phase === 'rest' ? this.t : this.keepT ?? (this.phase === 'work' ? this.t : 0) }; }
  /** 저장해 둔 위치를 일시정지 상태로 되살린다. */
  restore(s) {
    if (!s || !['announce', 'work', 'rest'].includes(s.phase) || !this.program[s.ex] || s.set > this.program[s.ex].sets) return false;
    Object.assign(this, { phase: s.phase, ex: s.ex, set: s.set, rep: s.rep, t: s.t, warned: false, voiceLeft: 0, paused: true, len: s.phase === 'rest' ? this.program[s.ex].rest : 0 });
    if (s.phase === 'announce' && s.t) this.keepT = s.t;
    return true;
  }
}
