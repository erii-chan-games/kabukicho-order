// シーズン4のテスト：注文カード6枚・ブランデーのごほうび・失敗3回でベル（画面なし）
//   node test/season4-test.js
//   RENDER=/path/to/@napi-rs/canvas OUT=dir node test/season4-test.js … 画面をPNGに保存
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
function run(sec) { for (let i = 0; i < sec * 60; i++) G.step(1 / 60); }
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
let seed = 5; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const st = G.state();
// 1) カードの枚数
const cap = (mode) => { G.toTitle(); G.start(mode); run(4); let mx = 0; for (let i = 0; i < 60 * 60; i++) { G.step(1 / 60); mx = Math.max(mx, st.tasks.length); } return mx; };
ok(cap('busy') === 6, 'いそがし華金: up to 6 cards');
ok(cap('easy') === 5, 'ゆったり平日: still 5 cards');
ok(G.CFG.modes.vsHard.maxTasks === 6 && G.CFG.modes.onBusy.maxTasks === 6 && G.CFG.modes.sengoku.maxTasks === 6 && !G.CFG.modes.vsEasy.maxTasks && !G.CFG.modes.onEasy.maxTasks, '華金 modes and 戦国時代 6, 平日 modes 5');
// 2) ブランデーのごほうび
G.toTitle(); G.start('busy'); run(4); st.spawnT = 999; st.cust.forEach((c) => { c.orderT = 999; });
let uidN = 50000;
function mk(menu) {
  const c = { id: ++uidN, look: TD.S.randomLook(), seat: 0, x: 0, state: 'sit', t: 0, mood: 'idle', want: 99, done: 0, strikes: 0, orderT: 999, orders: 1 };
  c.spr = TD.S.personSprites(c.look);
  const def = K.defs[menu], T = { id: ++uidN, menu, def, seat: 0, cust: c, life: 30, max: 30, born: 0 };
  def.init(T); c.task = T; st.tasks.push(T); st.cust.push(c); return T;
}
function gainOf(menu, g) { st.streak = { menu: null, n: 0 }; st.tasks = st.tasks.filter((t) => t.staff); const T = mk(menu); const s0 = st.score; st.t += 0.01; G._finish(T, g); return st.score - s0; }
gainOf('brandy', 'great');
ok(G.buffOn() && st.bb.left === 5 && st.bb.rate.join() === '0.5,0.4,0.3', 'brandy 大成功: bonus on, 5 left, 50/40/30%');
const g1 = gainOf('beer', 'great'), g2 = gainOf('shar', 'great'), g3 = gainOf('lemon', 'fail');
ok(g1 === Math.round(125 * 1.5) && g2 === Math.round(360 * 1.4) && g3 === -50, 'normal +50% (' + g1 + '), rare +40% (' + g2 + '), fail not increased (' + g3 + ')');
const dish = mk('dish'); dish.staff = true; st.t += 0.01; G._finish(dish, 'great');
ok(st.bb.left === 2, 'dish does not count (left ' + st.bb.left + ')');
const g4 = gainOf('shot', 'great'); ok(st.bb.left === 1 && g4 === Math.round(180 * 1.5), 'shot counts and gets the bonus (' + g4 + ')');
gainOf('brandy', 'good'); ok(st.bb.left === 5 && st.bb.rate.join() === '0.25,0.2,0.15', 'new brandy (成功) during the effect: back to 5 left, 25/20/15%');
for (let i = 0; i < 4; i++) gainOf('cheki', 'great');
// 5つ目がまとめて出すビール3杯：3杯ともごほうび
st.streak = { menu: null, n: 0 }; st.tasks = st.tasks.filter((t) => t.staff);
const beers = [mk('beer'), mk('beer'), mk('beer')], s0 = st.score; st.t += 0.01; beers.forEach((b) => G._finish(b, 'great'));
const bg = st.score - s0; ok(!G.buffOn() && bg >= Math.round(125 * 1.25) * 3, 'the 5th is a batch of 3 beers: all 3 get +25% (' + bg + ')');
ok(gainOf('beer', 'great') === 125, 'after the 5: no bonus');
// 3) 失敗3回でベル（ベルを持っていても数える）
G.toTitle(); G.start('busy'); run(4); st.help = 1;
for (let i = 0; i < 3; i++) gainOf('lemon', 'fail');
ok(st.help === 2, '3 fails: bell +1 even while holding one (' + st.help + ')');
for (let i = 0; i < 3; i++) gainOf('lemon', 'fail'); ok(st.help === 3, '6 fails: bell ×3');
// 4) CPUにも同じ
G.toTitle(); G.start('vsHard'); run(60);
ok(typeof st.rv.stats.fail === 'number', 'CPU stats ok');
const rv = st.rv; rv.bb = null; rv.help = 0; rv.stats.fail = 2; G._rivalScoreTest(rv, { menu: 'lemon', jam: false }, 'fail');
ok(rv.help === 1, 'CPU: 3 fails give a bell');
G._rivalScoreTest(rv, { menu: 'brandy', jam: false }, 'great'); const r0 = rv.score; rv.streak = { menu: null, n: 0 }; G._rivalScoreTest(rv, { menu: 'cheki', jam: false }, 'great');
ok(rv.score - r0 === Math.round(125 * 1.5) && rv.bb.left === 4, 'CPU: brandy bonus +50% (' + (rv.score - r0) + ')');
console.log(fails ? 'FAILED ' + fails : 'ALL OK');
process.exit(fails ? 1 : 0);
