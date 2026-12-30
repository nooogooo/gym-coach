// 미리 만든 음성 조각을 Web Audio로 재생한다.
// 음악이 멈추지 않도록 <audio>/<video>와 speechSynthesis는 쓰지 않는다.
export class Voice {
  constructor() { this.nodes = []; this.end = 0; this.ctx = null; this.master = null; }
  async load() {
    const [i, b] = await Promise.all([fetch('voice/index.json'), fetch('voice/voice.bin')]);
    if (!i.ok || !b.ok) throw new Error('voice');
    this.idx = await i.json(); this.raw = new Uint8Array(await b.arrayBuffer());
  }
  _open() {
    // 다른 앱의 소리와 섞이는 종류로 정한 뒤에 오디오를 연다. (WebKit에서 AVAudioSession ambient가 된다)
    try { if (navigator.audioSession) navigator.audioSession.type = 'transient'; } catch {}
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.buffers = {}; this.nodes = []; this.end = 0;
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
  }
  get ok() { return !!this.ctx && this.ctx.state === 'running'; }
  /** 버튼을 누른 순간에 부른다. 소리가 끊겨 있으면 다시 연다. */
  async unlock() {
    if (!this.ctx) this._open();
    if (!this.ok) await this._resume();
    if (!this.ok) { try { this.ctx.close(); } catch {} this._open(); await this._resume(); }
    return this.ok;
  }
  _resume() { return Promise.race([this.ctx.resume().catch(() => {}), new Promise(r => setTimeout(r, 700))]); }
  poke() { if (this.ctx && !this.ok) this._resume(); }
  _buf(key) {
    if (this.buffers[key]) return this.buffers[key];
    const [off, len] = this.idx.clips[key], b = this.ctx.createBuffer(1, len, this.idx.rate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) { const y = (this.raw[off + i] - 127.5) / 127.5; d[i] = Math.sign(y) * (Math.pow(256, Math.abs(y)) - 1) / 255; }
    return this.buffers[key] = b;
  }
  /** 조각들을 이어서 말하고, 끝날 때까지 남은 초를 돌려준다. */
  say(keys, { queue = false } = {}) {
    keys = keys.filter(k => this.idx.clips[k]);
    if (!queue) this.stop();
    const now = this.ctx ? this.ctx.currentTime : 0;
    let t = Math.max(now + 0.02, queue && this.end > now ? this.end + 0.25 : 0);
    keys.forEach((k, i) => {
      const dur = this.idx.clips[k][1] / this.idx.rate;
      if (this.ok) {
        const n = this.ctx.createBufferSource(); n.buffer = this._buf(k); n.connect(this.master); n.start(t);
        this.nodes.push(n); n.onended = () => { this.nodes = this.nodes.filter(x => x !== n); };
      }
      t += dur + (i < keys.length - 1 ? 0.12 : 0);
    });
    this.end = t;
    return t - now;
  }
  stop() { for (const n of this.nodes) { try { n.stop(); } catch {} } this.nodes = []; this.end = 0; }
}
