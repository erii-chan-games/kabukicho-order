// webaudio-offline.js : audio.js の曲を音のファイルに書き出すための、小さな WebAudio のまねっこ（テスト用・ゲームには入らない）
// 使っている機能だけ：Gain / Oscillator / BufferSource / BiquadFilter / WaveShaper / AudioParam の予約（set・linear・exponential・target）
'use strict';
const BS = 128;

class Param {
  constructor(v) { this.value = v; this.ev = []; this.inputs = []; this.defaultValue = v; }
  _add(e) { let i = this.ev.length; while (i > 0 && this.ev[i - 1].t > e.t) i--; this.ev.splice(i, 0, e); return this; }
  setValueAtTime(v, t) { return this._add({ k: 'set', t, v }); }
  linearRampToValueAtTime(v, t) { return this._add({ k: 'lin', t, v }); }
  exponentialRampToValueAtTime(v, t) { return this._add({ k: 'exp', t, v: Math.max(1e-6, v) }); }
  setTargetAtTime(v, t, tc) { return this._add({ k: 'tgt', t, v, tc: Math.max(1e-4, tc) }); }
  cancelScheduledValues(t) { this.ev = this.ev.filter((e) => e.t < t); return this; }
  // 時刻 t の値（予約がなければ value）
  at(t) {
    const ev = this.ev;
    if (!ev.length) return this.value;
    let v = this.value, pt = 0, i = 0;
    for (; i < ev.length; i++) {
      const e = ev[i];
      if (e.t > t) {
        if (e.k === 'lin') return v + (e.v - v) * (t - pt) / Math.max(1e-9, e.t - pt);
        if (e.k === 'exp') { const a = Math.max(1e-6, v); return a * Math.pow(e.v / a, (t - pt) / Math.max(1e-9, e.t - pt)); }
        return v;
      }
      if (e.k === 'tgt') {
        // 次の予約までのあいだ、目標へ近づく
        const nx = ev[i + 1], end = nx && nx.t <= t ? nx.t : t;
        v = e.v + (v - e.v) * Math.exp(-(end - e.t) / e.tc); pt = end;
        if (!(nx && nx.t <= t)) return v;
        continue;
      }
      v = e.v; pt = e.t;
    }
    return v;
  }
  fill(buf, t0, sr, ctx) {
    const n = buf.length;
    if (!this.ev.length) buf.fill(this.value);
    else for (let i = 0; i < n; i++) buf[i] = this.at(t0 + i / sr);   // 1サンプルずつ（音の出だしでの跳ねを防ぐ）
    for (const src of this.inputs) { const o = src._out(t0, ctx); if (o) for (let i = 0; i < n; i++) buf[i] += o[i]; }
    return buf;
  }
}

class Node {
  constructor(ctx) { this.ctx = ctx; this.inputs = []; this.buf = new Float32Array(BS); this.stamp = -1; }
  connect(d) { if (d instanceof Param) d.inputs.push(this); else d.inputs.push(this); return d; }
  disconnect() {}
  _dead(t0) { return this.inputs.length === 0 && this._wasFed && t0 > (this._lastLive || 0) + 2; }
  _sumInputs(t0, ctx) {
    const b = this.buf; b.fill(0); let any = false;
    for (let k = this.inputs.length - 1; k >= 0; k--) {
      const s = this.inputs[k], o = s._out(t0, ctx);
      if (o === null) { if (s._gone) this.inputs.splice(k, 1); continue; }
      any = true; for (let i = 0; i < BS; i++) b[i] += o[i];
    }
    if (this.inputs.length) this._wasFed = true;
    return any;
  }
}
class Gain extends Node {
  constructor(ctx) { super(ctx); this.gain = new Param(1); this.g = new Float32Array(BS); }
  _out(t0, ctx) {
    if (this.stamp === t0) return this.cached;
    this.stamp = t0;
    if (!this._sumInputs(t0, ctx)) { this.cached = null; this._gone = this._wasFed && this.inputs.length === 0; return null; }
    this.gain.fill(this.g, t0, ctx.sampleRate, ctx);
    for (let i = 0; i < BS; i++) this.buf[i] *= this.g[i];
    return (this.cached = this.buf);
  }
}
class Osc extends Node {
  constructor(ctx) { super(ctx); this.type = 'sine'; this.frequency = new Param(440); this.detune = new Param(0); this.ph = 0; this.t1 = -1; this.t2 = Infinity; this.f = new Float32Array(BS); this.d = new Float32Array(BS); }
  start(t) { this.t1 = t || 0; } stop(t) { this.t2 = t; }
  _out(t0, ctx) {
    if (this.stamp === t0) return this.cached;
    this.stamp = t0; const sr = ctx.sampleRate;
    if (t0 + BS / sr < this.t1) return (this.cached = null);
    if (t0 > this.t2) { this._gone = true; return (this.cached = null); }
    this.frequency.fill(this.f, t0, sr, ctx); this.detune.fill(this.d, t0, sr, ctx);
    const b = this.buf, ty = this.type;
    for (let i = 0; i < BS; i++) {
      const t = t0 + i / sr;
      if (t < this.t1 || t >= this.t2) { b[i] = 0; continue; }
      const fr = this.f[i] * (this.d[i] ? Math.pow(2, this.d[i] / 1200) : 1), dt = fr / sr;
      let p = this.ph, v;
      if (ty === 'sine') v = Math.sin(2 * Math.PI * p);
      else if (ty === 'triangle') v = 1 - 4 * Math.abs(p - 0.5);
      else if (ty === 'square') { v = p < 0.5 ? 1 : -1; v += blep(p, dt); v -= blep((p + 0.5) % 1, dt); }
      else { v = 2 * p - 1; v -= blep(p, dt); }   // sawtooth
      b[i] = v; this.ph = (p + dt) % 1;
    }
    return (this.cached = b);
  }
}
function blep(t, dt) { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; }
class Src extends Node {
  constructor(ctx) { super(ctx); this.buffer = null; this.t1 = -1; this.t2 = Infinity; this.off = 0; this.playbackRate = new Param(1); }
  start(t, off) { this.t1 = t || 0; this.off = off || 0; } stop(t) { this.t2 = t; }
  _out(t0, ctx) {
    if (this.stamp === t0) return this.cached;
    this.stamp = t0; const sr = ctx.sampleRate;
    if (t0 + BS / sr < this.t1) return (this.cached = null);
    if (t0 > this.t2 || !this.buffer) { this._gone = true; return (this.cached = null); }
    const d = this.buffer.data, b = this.buf;
    for (let i = 0; i < BS; i++) {
      const t = t0 + i / sr;
      if (t < this.t1 || t >= this.t2) { b[i] = 0; continue; }
      const k = Math.floor((t - this.t1 + this.off) * this.buffer.sampleRate);
      b[i] = k < d.length ? d[k] : 0;
    }
    return (this.cached = b);
  }
}
class Biquad extends Node {
  constructor(ctx) { super(ctx); this.type = 'lowpass'; this.frequency = new Param(350); this.Q = new Param(1); this.gain = new Param(0); this.x1 = this.x2 = this.y1 = this.y2 = 0; this.ff = new Float32Array(BS); }
  _out(t0, ctx) {
    if (this.stamp === t0) return this.cached;
    this.stamp = t0;
    if (!this._sumInputs(t0, ctx)) {
      // 入力がなくなっても少しだけ余韻を出す
      if (Math.abs(this.y1) + Math.abs(this.y2) < 1e-5) { this._gone = this._wasFed && this.inputs.length === 0; return (this.cached = null); }
    }
    const sr = ctx.sampleRate, f0 = Math.min(sr * 0.45, Math.max(10, this.frequency.at(t0)));
    const Qv = this.type === 'bandpass' ? Math.max(0.3, this.Q.value) : 0.7071;
    const w = 2 * Math.PI * f0 / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * Qv);
    let b0, b1, b2, a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al;
    if (this.type === 'highpass') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2; }
    else if (this.type === 'bandpass') { b0 = al; b1 = 0; b2 = -al; }
    else { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = (1 - cs) / 2; }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
    const b = this.buf;
    for (let i = 0; i < BS; i++) {
      const x = b[i], y = b0 * x + b1 * this.x1 + b2 * this.x2 - a1 * this.y1 - a2 * this.y2;
      this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; b[i] = y;
    }
    return (this.cached = b);
  }
}
// ひずみ（WaveShaper）：curve で1サンプルずつ形を変える。入力がないときも0を出して消えない（曲のあいだずっと使う部品なので）
class Shaper extends Node {
  constructor(ctx) { super(ctx); this.curve = null; this.oversample = 'none'; }
  _out(t0, ctx) {
    if (this.stamp === t0) return this.cached;
    this.stamp = t0;
    this._sumInputs(t0, ctx);
    const b = this.buf, c = this.curve;
    if (c && c.length > 1) {
      const m = c.length - 1;
      for (let i = 0; i < BS; i++) { const x = Math.max(-1, Math.min(1, b[i])), f = (x + 1) / 2 * m, k = Math.floor(f), r = f - k; b[i] = k >= m ? c[m] : c[k] * (1 - r) + c[k + 1] * r; }
    }
    return (this.cached = b);
  }
}
class Panner extends Gain { constructor(ctx) { super(ctx); this.pan = new Param(0); } }
class Dest extends Node { _out(t0, ctx) { this._sumInputs(t0, ctx); return this.buf; } }

class OfflineCtx {
  constructor(sr) { this.sampleRate = sr || 44100; this.currentTime = 0; this.state = 'running'; this.destination = new Dest(this); }
  createGain() { return new Gain(this); }
  createOscillator() { return new Osc(this); }
  createBufferSource() { return new Src(this); }
  createBiquadFilter() { return new Biquad(this); }
  createStereoPanner() { return new Panner(this); }
  createWaveShaper() { return new Shaper(this); }
  createBuffer(ch, len, sr) { const data = new Float32Array(len); return { sampleRate: sr, length: len, data, getChannelData: () => data }; }
  resume() {} suspend() {}
  render(seconds) {
    const n = Math.ceil(seconds * this.sampleRate / BS), out = new Float32Array(n * BS);
    for (let b = 0; b < n; b++) { const t0 = b * BS / this.sampleRate; this.currentTime = t0; out.set(this.destination._out(t0, this), b * BS); }
    return out;
  }
}
function wav(samples, sr) {
  const n = samples.length, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32767))), 44 + i * 2);
  return buf;
}
module.exports = { OfflineCtx, wav };
