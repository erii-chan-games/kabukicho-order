// 届いてすぐ麻雀・中華カードを開いたとき（予約ずみの小節に中国ふうの音がない）や、すばやく開け閉めしたときに、主旋律が消えないか
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const { OfflineCtx } = require('./webaudio-offline');
const SR = 22050; let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'NG   ') + m); if (!c) bad++; };
function run(dreamy, idx, plan, mute) {
  const holder = {};
  const win = { location: { search: dreamy ? '?dreamy' : '' }, localStorage: { getItem: () => null, setItem() {} }, AudioContext: function () { const c = new OfflineCtx(SR); holder.c = c; return c; } };
  const doc = { readyState: 'complete', addEventListener() {}, querySelector: null, querySelectorAll: null, documentElement: {} };
  win.document = doc; win.TD = {};
  let seed = 7; const M = Object.create(Math); M.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const g = { window: win, document: doc, Math: M, console, setTimeout() {}, setInterval() { return 0; }, clearInterval() {} };
  vm.createContext(g);
  for (const f of ['js/theme.js', 'js/audio.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), g, { filename: f });
  const A = win.TD.A; A.ctx(); const tr = A._tracks[idx], bgm = A._bgm, c = holder.c;
  bgm.track = idx; bgm.factor = 1; bgm.e8 = 60 / tr.base / 2; A._bgmGainSet(0.8);
  const barLen = 8 * bgm.e8, B = k => 0.1 + k * barLen;
  if (mute) { A.china(true, true); A._chinaReady(false); }   // 主旋律だけ消した版（主旋律の大きさを測る）
  for (let b = 0; b < 8; b++) {
    (plan[b] || []).forEach(([frac, on, ready]) => { c.currentTime = B(b - 1) + frac * barLen; A.china(on, ready); });   // 小節 b を予約する前（1小節前を再生中）に
    c.currentTime = B(b - 1); tr.play(b, B(b), 0);
  }
  const s = c.render(B(8) + 0.5);
  return { s, B };
}
const rms = (s, a, b) => { let q = 0; for (let k = Math.floor(a * SR); k < Math.floor(b * SR); k++) q += s[k] * s[k]; return Math.sqrt(q / Math.max(1, (b - a) * SR)); };
for (const [dreamy, idx, name] of [[false, 1, 'リリロゼ'], [true, 1, 'どりちゅみ']]) {
  const base = run(dreamy, idx, {});
  // 小節4の途中で、まだ列に出ていなかったカードを開く（小節4は中国ふうの音なしで予約ずみ）
  const open = run(dreamy, idx, { 5: [[0.3, true, true]] });
  // すばやく開け閉め：開いてすぐ閉じる、また開く
  const flick = run(dreamy, idx, { 3: [[0.2, true, true], [0.25, false, true], [0.3, true, true], [0.35, false, true]] });
  const mute = run(dreamy, idx, {}, true), bar = base.B(1) - base.B(0);
  const diff = (x, y, a, b) => { let q = 0; for (let k = Math.floor(a * SR); k < Math.floor(b * SR); k++) q += (x[k] - y[k]) ** 2; return Math.sqrt(q / ((b - a) * SR)); };
  // 開いた時刻から、中国ふうの音のない予約ずみの小節が終わるまで：ふだんの主旋律が残っていれば、ふだんの曲と同じ
  const a0 = base.B(4) + 0.3 * bar + 0.25, a1 = base.B(5), lead = diff(base.s, mute.s, a0, a1);
  const worst = 1 - diff(open.s, base.s, a0, a1) / lead;
  // すばやく開け閉め：閉じたあと（小節3の後半〜小節4）
  const f0 = base.B(2) + 0.5 * bar, f1 = base.B(4), worstF = 1 - diff(flick.s, base.s, f0, f1) / diff(base.s, mute.s, f0, f1);
  console.log('     主旋律の大きさ', lead.toFixed(4));
  ok(worst > 0.9, name + ': 届いてすぐ開いても、主旋律が残る（残り ' + worst.toFixed(2) + '）');
  const sw = diff(open.s, mute.s, base.B(5) + 0.3, base.B(7)) / diff(base.s, mute.s, base.B(5) + 0.3, base.B(7)), gone = diff(open.s, base.s, base.B(5) + 0.3, base.B(7)) / diff(base.s, mute.s, base.B(5) + 0.3, base.B(7));
  ok(gone > 0.7 && sw > 0.5 && sw < 1.6, name + ': 次の小節からは中国ふうに切りかわる（ふだんとの差 ' + gone.toFixed(2) + '、中国ふうの大きさ ' + sw.toFixed(2) + '）');
  ok(worstF > 0.9, name + ': すばやく開け閉めしても、主旋律が残る（残り ' + worstF.toFixed(2) + '）');
}
console.log(bad ? 'FAIL' : 'ALL OK'); process.exit(bad ? 1 : 0);
