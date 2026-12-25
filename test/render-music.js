// render-music.js : audio.js のBGMを音のファイル（wav）に書き出す
//   node test/render-music.js OUTDIR [dreamy] [loops]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { OfflineCtx, wav } = require('./webaudio-offline');
const ROOT = path.join(__dirname, '..');
const OUT = process.argv[2] || '.', DREAMY = process.argv[3] === 'dreamy', LOOPS = +(process.argv[4] || 1), FAST = process.argv[5] === 'fast', SR = 44100;
function load() {
  const ctxHolder = {};
  const win = { location: { search: DREAMY ? '?dreamy' : '' }, localStorage: { getItem: () => null, setItem() {} }, AudioContext: function () { const c = new OfflineCtx(SR); ctxHolder.c = c; return c; }, setTimeout() {}, setInterval() { return 0; }, clearInterval() {} };
  const doc = { readyState: 'complete', addEventListener() {}, querySelector: null, querySelectorAll: null, documentElement: {} };
  win.document = doc; win.TD = {};
  const g = { window: win, document: doc, Math, console, setTimeout() {}, setInterval() { return 0; }, clearInterval() {} };
  vm.createContext(g);
  for (const f of ['js/theme.js', 'js/audio.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), g, { filename: f });
  return { A: win.TD.A, holder: ctxHolder };
}
const { A } = load();
const nTracks = A._tracks.length;
const report = [];
for (let i = 0; i < nTracks; i++) {
  const { A, holder } = load();
  const ac = A.ctx(); const tr = A._tracks[i], bgm = A._bgm;
  bgm.track = i; bgm.factor = 1; A.bgmTempo(136);
  bgm.e8 = 60 / (FAST ? tr.max : tr.base) / 2;   // fast：最後の20秒のいちばん速いテンポ
  // bgmGain を 0.8 に（ゲームで鳴らすときと同じ）
  const bars = tr.bars || 16, barLen = 8 * bgm.e8;
  A._bgmGainSet && A._bgmGainSet(0.8);
  for (let L = 0; L < LOOPS; L++) for (let b = 0; b < bars; b++) tr.play(b, 0.1 + (L * bars + b) * barLen, L);
  const sec = 0.1 + LOOPS * bars * barLen + 1.5;
  const s = holder.c.render(sec);
  let peak = 0, sum = 0, silent = 0, run = 0, maxRun = 0;
  const a0 = Math.floor(0.1 * SR), a1 = Math.floor((0.1 + LOOPS * bars * barLen) * SR);
  for (let k = a0; k < a1; k++) { const a = Math.abs(s[k]); peak = Math.max(peak, a); sum += s[k] * s[k]; if (a < 1e-3) { run++; maxRun = Math.max(maxRun, run); } else run = 0; }
  const rms = Math.sqrt(sum / (a1 - a0)), clip = s.filter((v) => Math.abs(v) >= 0.999).length;
  const fn = path.join(OUT, (DREAMY ? 'dreamy' : 'lilly') + '-' + (i + 1) + (FAST ? '-fast' : '') + '.wav');
  fs.writeFileSync(fn, wav(s, SR));
  // 1周目と2周目のつなぎ目の前後0.5秒の音量（とぎれていないか）
  const seam = Math.floor((0.1 + bars * barLen) * SR), w = SR / 2; let sb = 0, sa = 0; for (let k = 0; k < w; k++) { sb += s[seam - w + k] ** 2; sa += s[seam + k] ** 2; }
  report.push({ seamDbBefore: +(10 * Math.log10(sb / w)).toFixed(1), seamDbAfter: +(10 * Math.log10(sa / w)).toFixed(1), track: i + 1, name: tr.name, bpm: tr.base, sec: +sec.toFixed(1), peak: +peak.toFixed(3), rmsDb: +(20 * Math.log10(rms)).toFixed(1), clipped: clip, longestSilenceSec: +(maxRun / SR).toFixed(2), file: fn });
}
console.log(JSON.stringify(report, null, 1));
