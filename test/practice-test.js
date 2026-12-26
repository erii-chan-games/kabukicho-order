// 注文練習のテスト：全タスクを両方のお店で最後まで通す（画面なしでも描画まで動かす）
//   node test/practice-test.js            … リリロゼ
//   SHOP=haruna node test/practice-test.js … どりちゅみ
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const REAL = process.env.RENDER ? require(process.env.RENDER) : null;
if (REAL) { try { REAL.GlobalFonts.registerFromPath('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', 'IPAGothic'); } catch (e) {} }
const OUT = process.env.OUT || null;
const noop = () => {};
function fakeCtx(c) {
  return new Proxy({ canvas: c, measureText: s => ({ width: String(s).length * 8 }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }), createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }) },
    { get: (o, k) => k in o ? o[k] : (typeof k === 'string' ? noop : undefined), set: (o, k, v) => { o[k] = v; return true; } });
}
function mkCanvas() {
  if (REAL) { const c = REAL.createCanvas(300, 150); c.style = {}; c.classList = { add: noop, remove: noop }; c.addEventListener = noop; c.getBoundingClientRect = () => ({ left: 0, top: 0, width: 270, height: 520 }); return c; }
  const c = { width: 300, height: 150, style: {}, addEventListener: noop }; c.getContext = () => fakeCtx(c); c.getBoundingClientRect = () => ({ left: 0, top: 0, width: 270, height: 520 }); return c;
}
const els = {};
function mkCls() { const s = new Set(); return { add: c => s.add(c), remove: c => s.delete(c), contains: c => s.has(c) }; }
function mkEl(tag, id) {
  if (tag === 'canvas') { const c = mkCanvas(); c.id = id; c.classList = mkCls(); return c; }
  const L = {};
  return { id, tag, style: {}, dataset: {}, children: [], appendChild(c) { this.children.push(c); }, textContent: '', classList: mkCls(), addEventListener: (t, f) => { (L[t] = L[t] || []).push(f); }, fire: t => (L[t] || []).forEach(f => f({ target: null })) };
}
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html.replace(/<(\w+)[^>]*id="([^"]+)"[^>]*>/g, (m, tag, id) => { els[id] = mkEl(tag, id); const c = /class="([^"]+)"/.exec(m); if (c) c[1].split(' ').forEach(k => els[id].classList.add(k)); });
const win = { innerWidth: +(process.env.VW || 390), innerHeight: +(process.env.VH || 844), devicePixelRatio: 1, localStorage: (() => { const m = { eto_best_busy: '11905', eto_best2_easy: '999' }; if (process.env.SHOP) m.eto_theme = process.env.SHOP; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, _m: m }; })(), addEventListener: noop, requestAnimationFrame: noop, AudioContext: null };
const doc = { getElementById: id => els[id], createElement: t => mkCanvas(), documentElement: { style: { setProperty: noop } }, addEventListener: noop, hidden: false };
win.document = doc;
const ctx = { window: win, document: doc, Math, console, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, performance: { now: () => 0 } };
vm.createContext(ctx);
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
for (const s of scripts) vm.runInContext(fs.readFileSync(path.join(ROOT, s), 'utf8'), ctx, { filename: s });
vm.runInContext(/<script>\s*([\s\S]*?)<\/script>/.exec(html)[1], ctx);
const TD = win.TD, G = TD.G, K = TD.K;
function shot(name) { if (!REAL || !OUT) return; G.render(); fs.writeFileSync(path.join(OUT, name + '.png'), els.game.toBuffer('image/png')); }
function run(sec) { for (let i = 0; i < Math.round(sec * 60); i++) { G.step(1 / 60); if (i % 6 === 0) G.render(); } }
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
let seed = 17; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const st = G.state(), B = G._cookBox();
console.log('shop', TD.T.id);
const btn = (m) => { const i = G.PRACTICE.indexOf(m), r = G._practiceRect(i); G.input('down', r.x + r.w / 2, r.y + r.h / 2); G.input('up', r.x + r.w / 2, r.y + r.h / 2); };
G.toTitle(); els['btn-practice'].fire('click');
ok(st.mode === 'play' && st.M.practice && st.tasks.length === 0, 'title 注文練習 → practice, no countdown, no task yet');
run(5); ok(st.cust.length === 0 && st.tasks.length === 0 && st.left > 99000, 'no customers, no clock');
ok(G.PRACTICE.length === 25, '25 buttons');
// ボタンの大きさ（論理270幅で 35×30 くらい。スマホ390幅なら 50×43 css px）
{ const r = G._practiceRect(0), last = G._practiceRect(24); ok(r.w >= 33 && r.h >= 28 && last.y + last.h <= 155 - 2, 'buttons ' + r.w.toFixed(1) + '×' + r.h.toFixed(1) + ' all inside the shop area'); }
let errs = 0;
for (const m of G.PRACTICE) {
  try {
    btn(m); run(0.3);
    const T = st.tasks[0];
    if (!T || T.menu !== m || st.sel !== T.id) { ok(false, m + ': opened'); continue; }
    const how = typeof T.def.how === 'function' ? T.def.how(T, [T]) : T.def.how;
    if (!how || !how.length) ok(false, m + ': how-to text');
    if (T.s && T.s.heat > 0) run(G.CFG.omurice.heat + 0.5);   // オムライスのレンジ
    run(1);
    if (m === 'crane') {   // 本物の手順：→ を押してはなす（つかめたら取り出し口まで）
      T.def.start(T, 1, { sfx() {} }); run(0.6); T.def.up ? T.def.up(T, { sfx() {}, finish: G._finish }) : 0;
      T.def.drop(T, { sfx() {} }); run(6);
    }
    st.tasks.filter((t) => !t.done).forEach((t) => G._finish(t, 'great'));   // まとめ出しは全部いっしょに
    run(3);
    ok(st.tasks.length === 0 && st.pr && st.pr.menu === m && st.sel == null, m + ' (' + T.def.name + '): finished, result shown (' + st.pr.grade + ')');
    btn(m); run(0.2); const T2 = st.tasks[0];
    ok(T2 && T2 !== T && st.tasks.every((t) => t.menu === m && !t.done) && st.pr == null && st.tasks.length >= 1 && st.tasks.length <= 3, m + ': same button restarts from the beginning');
  } catch (e) { errs++; ok(false, m + ': error ' + e.message); }
}
ok(errs === 0, 'no errors');
ok(st.score === 0 && st.stats.great === 0 && st.queue.length === 0, 'no score, no stats, nothing queued');
// 実際の手順でいくつか
btn('shar'); run(0.3); G.input('down', 135, 420); run(2.0); G.input('up', 135, 420); run(0.3); ok(st.pr && st.pr.menu === 'shar' && (st.pr.grade === 'great' || st.pr.grade === 'good'), 'feeding by a 2 s press: ' + (st.pr && st.pr.grade));
btn('omurice'); run(G.CFG.omurice.heat + 0.6); { const P = K.defs.omurice.geo(B).plate, ox = P.rx * 0.72, oy = P.ry * 0.62; for (let i = 0; i < 12 && st.tasks.length; i++) { const a = i / 10 * 6.28, r = i % 2 ? 0.75 : 0.35, x = P.cx + Math.cos(a) * ox * r, y = P.cy + 4 + Math.sin(a) * oy * r; G.input('down', x, y); run(0.03); G.input('up', x, y); run(0.1); } }
run(0.4); ok(st.pr && st.pr.menu === 'omurice' && st.pr.grade === 'great', 'omurice by 10 taps: ' + (st.pr && st.pr.grade));
// 天和：出るまで麻雀を開きなおす（確率はそのまま）
let jg = 0; const oj = TD.A.tenhoJingle; TD.A.tenhoJingle = () => { jg++; };
let tries = 0; do { btn('mahjong'); run(0.05); tries++; } while (!st.tasks[0].tenho && tries < 400);
run(G.CFG.mahjongShow + G.CFG.tenho.show + 0.6); TD.A.tenhoJingle = oj;
ok(st.pr && st.pr.menu === 'mahjong' && /天和/.test(st.pr.note) && jg === 1 && st.queue.length === 0, '天和 in practice (after ' + tries + ' opens): one jingle, no shot queued, no jam sent (' + JSON.stringify(st.pr) + ' jg ' + jg + ' q ' + st.queue.length + ')');
btn('mahjong'); run(0.2); ok(st.tasks[0] && !st.tasks[0].done && st.pr == null, 'mahjong again starts fresh');
// 妨害の「即座に終わらせる」
btn('jamdog'); run(0.3); { const r = { x: B.x + B.w - 112, y: B.y + 5, w: 106, h: 20 }; G.input('down', r.x + 50, r.y + 10); G.input('up', r.x + 50, r.y + 10); } run(0.2);
ok(st.pr && st.pr.grade === 'skip' && st.score === 0, 'jam skip: no points taken in practice');
// まとめ出し：開くごとに1・2・3個同時
for (const m of ['otoshi', 'beer']) {
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (let i = 0; i < 60; i++) { btn(m); run(0.02); cnt[st.tasks.length] = (cnt[st.tasks.length] || 0) + 1; if (st.tasks.some((t) => t.menu !== m || t.done)) cnt.bad = 1; }
  ok(cnt[1] > 8 && cnt[2] > 8 && cnt[3] > 8 && !cnt.bad, m + ': 1/2/3 at once ' + JSON.stringify(cnt));
  do { btn(m); run(0.02); } while (st.tasks.length !== 3);
  const grp = st.tasks.slice(); grp.forEach((t) => G._finish(t, 'great')); run(0.3);
  ok(st.tasks.length === 0 && st.pr && st.pr.n === 3 && /まとめて/.test(st.pr.note) && st.pr.grade === 'great', m + ': batch of 3 finishes once with one result (' + (st.pr && st.pr.note) + ')');
  do { btn(m); run(0.02); } while (st.tasks.length !== 3);
  btn(m); run(0.02); ok(st.tasks.length >= 1 && st.tasks.length <= 3 && st.tasks.every((t) => !t.done) && st.pr == null, m + ': restart does not keep the old cards');
}
// ショット：練習でも本番と同じく3割くらいが色つき
{ let col = 0; for (let i = 0; i < 300; i++) { btn('shot'); run(0.02); if (st.tasks[0].s.liq > 0) col++; } ok(col > 60 && col < 120, 'shot: colored ' + col + '/300 in practice (about 30%)'); }
ok(/60 \/ 190 \/ 2/.test(require('fs').readFileSync(require('path').join(ROOT, 'js/audio.js'), 'utf8')), '天和 jingle at BPM190');
// 麻雀・中華カードを開いているあいだだけ、BGMの主旋律が中国ふう
btn('chuka'); run(0.1); ok(TD.A.chinaState().on && TD.A.chinaState().ready, 'chuka open: lead switches to the Chinese voice');
btn('beer'); run(0.1); ok(!TD.A.chinaState().on && TD.A.chinaState().ready, 'another task: back to the normal lead (practice keeps the Chinese voice ready)');
btn('mahjong'); run(0.1); ok(TD.A.chinaState().on, 'mahjong open: Chinese voice');
// 練習を抜けて、ほかのモードがふつうに動く
els.quit.fire('click'); G.render(); ok(st.mode === 'title' && !TD.A.chinaState().on && !TD.A.chinaState().ready, 'quit → title (normal lead again)');
G.start('easy'); run(14); ok(st.mode === 'play' && !st.M.practice && st.cust.length > 0 && st.left < 150, 'solo 平日 runs as before after practice');
G.toTitle(); G.start('vsHard'); run(14); ok(st.mode === 'play' && st.rv && st.left < 180, 'CPU 対決 runs as before');
G.toTitle(); ok(!(els['best-practice'] && els['best-practice'].textContent), 'no best score for practice');
console.log(fails ? 'FAILED ' + fails : 'ALL OK');
process.exit(fails ? 1 : 0);
