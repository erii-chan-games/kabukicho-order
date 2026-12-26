// お絵描きオムライスの「ぶちゅ」（短いタップ）のテスト
//   node test/omurice-test.js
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
const win = { innerWidth: +(process.env.VW || 390), innerHeight: +(process.env.VH || 844), devicePixelRatio: 1, localStorage: (() => { const m = { eto_best_busy: '11905', eto_best2_easy: '999' }; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, _m: m }; })(), addEventListener: noop, requestAnimationFrame: noop, AudioContext: null };
const doc = { getElementById: id => els[id], createElement: t => mkCanvas(), documentElement: { style: { setProperty: noop } }, addEventListener: noop, hidden: false };
win.document = doc;
const ctx = { window: win, document: doc, Math, console, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, performance: { now: () => 0 } };
vm.createContext(ctx);
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
for (const s of scripts) vm.runInContext(fs.readFileSync(path.join(ROOT, s), 'utf8'), ctx, { filename: s });
vm.runInContext(/<script>\s*([\s\S]*?)<\/script>/.exec(html)[1], ctx);
const TD = win.TD, G = TD.G, K = TD.K;
function shot(name) { if (!REAL || !OUT) return; G.render(); fs.writeFileSync(path.join(OUT, name + '.png'), els.game.toBuffer('image/png')); }
function run(sec) { for (let i = 0; i < Math.round(sec * 60); i++) G.step(1 / 60); }
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
let seed = 13; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const st = G.state();
G.start('easy'); run(4); st.spawnT = 999; st.cust.forEach((c) => { c.orderT = 999; });
let uidN = 85000;
const B = G._cookBox(), def = K.defs.omurice, P = def.geo(B).plate;
function mk(heated) {
  st.tasks = st.tasks.filter((t) => t.staff);
  const c = { id: ++uidN, look: TD.S.randomLook(), seat: 1, x: 0, state: 'sit', t: 0, mood: 'idle', want: 99, done: 0, strikes: 0, orderT: 999, orders: 1 };
  c.spr = TD.S.personSprites(c.look);
  const T = { id: ++uidN, menu: 'omurice', def, seat: 1, cust: c, life: 90, max: 90, born: 0 };
  def.init(T); if (heated) T.s.heat = 0; c.task = T; st.tasks.push(T); st.cust.push(c); G._select(T); run(0.5); return T;
}
function gradeOf(fn) { const s0 = Object.assign({}, st.stats); fn(); run(0.3); return ['great', 'good', 'fail'].find((g) => (st.stats[g] || 0) > (s0[g] || 0)) || 'none'; }
const tap = (x, y, wob) => { G.input('down', x, y); if (wob) { G.input('move', x + wob, y + 1); G.input('move', x + wob, y - 1); } run(0.05); G.input('up', x + (wob || 0), y); run(0.12); };
function stroke(pts) { G.input('down', pts[0][0], pts[0][1]); for (const p of pts.slice(1)) { G.input('move', p[0], p[1]); run(1 / 60); } G.input('up', pts[pts.length - 1][0], pts[pts.length - 1][1]); run(0.1); }
const ox = P.rx * 0.72, oy = P.ry * 0.62, cy = P.cy + 4;
const spots = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.2, r = i % 2 ? 0.75 : 0.35; spots.push([P.cx + Math.cos(a) * ox * r, cy + Math.sin(a) * oy * r]); }
// 1) 散らして10回：大成功
let T = mk(true), n = 0;
let g = gradeOf(() => { for (n = 0; n < 12 && !T.done; n++) tap(spots[n][0], spots[n][1]); });
ok(g === 'great' && n === 10, 'scattered taps: 大成功 after ' + n + ' taps (' + g + ')');
// 2) 同じあたりの連打：成功
T = mk(true); g = gradeOf(() => { for (n = 0; n < 14 && !T.done; n++) tap(P.cx + (n % 3) * 3, cy + (n % 2) * 3); });
ok(g === 'good', 'taps on nearly the same spot: 成功 (' + g + ', ' + n + ' taps)');
// 3) なぞるだけ（重ねない）：今までどおり大成功
T = mk(true); g = gradeOf(() => { for (let row = -3; row <= 3 && !T.done; row++) { const y = cy + row * 12, pts = []; for (let x = P.cx - ox * 0.8; x <= P.cx + ox * 0.8; x += 5) pts.push([x, y]); stroke(pts); } });
ok(g === 'great' && T.s.blobs.length === 0, 'tracing only: 大成功, no blobs (' + g + ')');
// 4) まぜる：線3本＋散らしたタップ
T = mk(true); g = gradeOf(() => { for (let row = -3; row <= -1; row++) { const pts = []; for (let x = P.cx - ox * 0.8; x <= P.cx + ox * 0.8; x += 5) pts.push([x, cy + row * 12]); stroke(pts); } for (n = 0; n < 12 && !T.done; n++) tap(spots[(n * 5) % 12][0], cy + oy * 0.45 + (n % 3) * 0.1); });
ok(g === 'great' || g === 'good', 'mixed strokes and taps finish (' + g + ', blobs ' + T.s.blobs.length + ')');
T = mk(true); g = gradeOf(() => { const pts = []; for (let x = P.cx - ox * 0.8; x <= P.cx + ox * 0.8; x += 5) pts.push([x, cy - 30]); stroke(pts); for (n = 0; n < 12 && !T.done; n++) tap(spots[n][0], spots[n][1] + 8); });
ok(g === 'great', 'one line + scattered taps away from it: 大成功 (' + g + ')');
// 5) なぞりはじめ：かたまりは出ない・ゲージは線の長さだけ
T = mk(true); G.input('down', P.cx - 40, cy); for (let i = 1; i <= 16; i++) { G.input('move', P.cx - 40 + i * 5, cy); run(1 / 60); } G.input('up', P.cx + 40, cy); run(0.1);
ok(T.s.blobs.length === 0 && Math.abs(T.s.len - 80) < 3, 'stroke start: no blob, gauge = line length (' + T.s.len.toFixed(1) + ')');
// 6) クリックの小さなぶれ（3ドット）はタップ
const b0 = T.s.blobs.length, l0 = T.s.len; tap(P.cx, cy + 30, 3);
ok(T.s.blobs.length === b0 + 1 && Math.abs(T.s.len - l0 - G.CFG.omurice.need / 10) < 0.01 && T.s.lines.length === 1, 'a click that moves 3 dots counts as a tap');
// 7) レンジ中のタップ：扉だけ、かたまりは出ない
T = mk(false); const O = def.geo(B).oven; tap(O.cx, O.cy);
ok(T.s.door === true && T.s.blobs.length === 0 && T.s.len === 0, 'tap during heating opens the door, no ketchup');
tap(O.cx, O.cy); ok(T.s.door === false, 'tap again closes it');
// 8) チン！の直後：あたため中から押しっぱなしで動かしても線にならない・直後の連打はばらばらのタップ
T = mk(false); G.input('down', P.cx, O.cy + O.h / 2 + 12); run(G.CFG.omurice.heat + 0.3); for (let i = 1; i <= 10; i++) G.input('move', P.cx - 30 + i * 6, cy); G.input('up', P.cx + 30, cy); run(0.1);
ok(T.s.heat === 0 && T.s.len === 0 && T.s.lines.length === 0, 'held from heating through the chin: no stroke (heat ' + T.s.heat.toFixed(2) + ' len ' + T.s.len + ' door ' + T.s.door + ')');
for (let i = 0; i < 4; i++) tap(spots[i][0], spots[i][1]);
ok(T.s.blobs.length === 4 && T.s.lines.length === 0, 'quick taps right after the chin: 4 separate blobs');
console.log(fails ? 'FAILED ' + fails : 'ALL OK');
process.exit(fails ? 1 : 0);
