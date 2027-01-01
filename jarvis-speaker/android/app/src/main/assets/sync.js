// Shared clock and synchronised playback, so every phone plays the same sound at the same moment.
class Clock { // estimates the PC's clock from the quickest replies
  constructor(ws) { this.ws = ws; this.s = []; this.off = null; this.i = 0; this.tick(); }
  tick() { if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ p: performance.now() })); if (this.ws.readyState < 2) setTimeout(() => this.tick(), this.i++ < 12 ? 80 : 1000); }
  reply(m) { const n = performance.now(); this.s.push({ rtt: n - m.p, off: m.s - (n + m.p) / 2 }); if (this.s.length > 40) this.s.shift(); const best = [...this.s].sort((a, b) => a.rtt - b.rtt).slice(0, Math.min(3, this.s.length)); this.off = best.reduce((a, b) => a + b.off, 0) / best.length; }
  get ready() { return this.s.length >= 6; }
}
// Turns the phone's bursty sound clock into a steady one. Slow phones hand over sound in big lumps,
// so single readings jump by 100 ms or more; the leading edge of the lumps does not.
class SteadyClock {
  constructor(ctx) { this.ctx = ctx; this.w = []; this.lat = []; this.m = null; this.t0 = performance.now(); }
  sample() {
    const now = performance.now(), c = this.ctx; if (c.state !== 'running') { this.w = []; this.m = null; this.t0 = now; return; }
    this.w.push([now, c.currentTime * 1000 - now]); while (this.w[0][0] < now - 4000) this.w.shift();
    if (this.lat.length < 60) { this.lat.push((c.outputLatency || c.baseLatency || 0) * 1000); this.lag = [...this.lat].sort((a, b) => a - b)[this.lat.length >> 1]; }
    if (now - this.t0 < 1200) return;
    // After an interruption the newest readings sit lower: forget the old ones at once instead of echoing for seconds.
    const near = Math.max(...this.w.filter(x => x[0] > now - 600).map(x => x[1])); let edge = Math.max(...this.w.map(x => x[1]));
    if (near < edge - 15 && this.w[this.w.length - 1][0] - this.w[0][0] > 600) { this.w = this.w.filter(x => x[0] > now - 600); edge = near; }
    if (this.m === null || Math.abs(edge - this.m) > 12) this.m = edge; else this.m += (edge - this.m) * .02;
  }
  // audio time (s) at which to schedule something that must be heard at performance time p (ms)
  at(p) { return (p + this.m - this.lag) / 1000; }
}
class Listener {
  constructor(key, onchange, onstatus) { this.key = key; this.cb = onchange; this.st = onstatus; this.level = 0; this.trim = 0; this.stats = { played: 0, late: 0, jumps: 0, err: 0 }; }
  start() {
    this.on = true;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    this.ctx.resume(); this.ctx.onstatechange = () => { if (this.on && this.ctx.state !== 'running' && this.ctx.state !== 'closed') setTimeout(() => this.on && this.ctx.resume().catch(() => {}), 300); }; this.steady = new SteadyClock(this.ctx); this.timer = setInterval(() => this.steady.sample(), 25);
    this.connect(); this.cb('wait');
  }
  stop() { this.on = false; clearInterval(this.timer); this.ws?.close(1000, 'stopped by hand'); this.ctx?.close(); this.cb('off'); }
  connect() {
    if (!this.on) return;
    const ws = this.ws = new WebSocket(`ws://${location.host}/ws?k=${encodeURIComponent(this.key || '')}&v=1`);
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => { this.clock = new Clock(ws); this.cb('wait'); };
    ws.onmessage = e => { if (typeof e.data !== 'string') return this.play(e.data); const m = JSON.parse(e.data); if (m.st) this.st(m.st); else if ('trim' in m) { this.trim = m.trim; this.ontrim?.(m.trim); } else this.clock.reply(m); };
    ws.onclose = () => { if (this.on && this.ws === ws) { this.cb('lost'); setTimeout(() => this.connect(), 700); } };
  }
  send(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  play(ab) {
    if (!this.clock?.ready || !this.steady || this.steady.m === null || this.ctx.state !== 'running') return;
    const d = new DataView(ab), t = d.getFloat64(0, true), rate = d.getUint32(8, true), delay = d.getUint32(12, true), pcm = new Int16Array(ab, 16), n = pcm.length;
    const want = this.steady.at(t + delay + this.trim - this.clock.off);
    let speed = 1, at = this.end, fresh = false;
    const err = at == null ? 1 : at - want; // positive: this phone is behind
    if (Math.abs(err) > .03) { at = want; fresh = true; if (this.end != null) this.stats.jumps++; } else { speed = 1 + Math.max(-.003, Math.min(.003, err * .15)); this.stats.err = err; }
    if (at < this.ctx.currentTime + .005) { this.stats.late++; this.end = null; return; }
    const b = this.ctx.createBuffer(1, n, rate), x = b.getChannelData(0); let pk = 0;
    for (let i = 0; i < n; i++) { x[i] = pcm[i] / 32768; if (!(i & 7)) pk = Math.max(pk, Math.abs(x[i])); }
    if (fresh) for (let i = 0; i < 240 && i < n; i++) x[i] *= i / 240; // no click after a gap
    this.level = pk;
    const s = this.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = speed; s.connect(this.out || this.ctx.destination); s.start(at);
    this.end = at + n / rate / speed; if (++this.stats.played % 20 === 1) this.cb('on');
    clearTimeout(this.quiet); this.quiet = setTimeout(() => { if (this.on) { this.level = 0; this.cb('wait'); } }, 2500);
  }
}
