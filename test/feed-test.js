// シャルえさ（ましゅえさ）のテスト：調理画面のどこを長おししても出る・カードを開くタップでは出ない
//   node test/feed-test.js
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
let seed = 9; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const st = G.state();
G.start('easy'); run(4); st.spawnT = 999; st.cust.forEach((c) => { c.orderT = 999; });
let uidN = 70000;
function mk(menu) {
  st.tasks = st.tasks.filter((t) => t.staff);
  const c = { id: ++uidN, look: TD.S.randomLook(), seat: 0, x: 0, state: 'sit', t: 0, mood: 'idle', want: 99, done: 0, strikes: 0, orderT: 999, orders: 1 };
  c.spr = TD.S.personSprites(c.look);
  const def = K.defs[menu], T = { id: ++uidN, menu, def, seat: 0, cust: c, life: 60, max: 60, born: 0 };
  def.init(T); c.task = T; st.tasks.push(T); st.cust.push(c); return T;
}
const W = 270, H = 520;
function slotX(T) { const i = st.tasks.indexOf(T); return 5 + i * 52 + 20; }
function feed(px, py, sec) {
  const T = mk('shar');
  // カードをタップして開く（このタップではえさは出ない）
  const cy = CY;
  G.input('down', slotX(T), cy); run(0.3);
  const opened = st.sel === T.id && !T.s.hold && T.s.food === 0;
  G.input('up', slotX(T), cy);
  const s0 = Object.assign({}, st.stats);
  G.input('down', px, py); run(sec); const held = T.s.hold; G.input('up', px, py); run(0.1);
  const grade = ['great', 'good', 'fail'].find((g) => (st.stats[g] || 0) > (s0[g] || 0)) || 'none';
  return { T: Object.assign(T, { grade }), opened, held };
}
const CY = 155 + 24, COOK = 207;
for (const [name, px] of [['left', 20], ['center', 135], ['right', 252]]) {
  const r = feed(px, COOK + 200, 2.0);
  ok(r.opened, name + ': opening the card does not start the pour');
  ok(r.held && r.T.done && r.T.grade === 'great', name + ': long press 2.0 s anywhere → 大成功 (' + r.T.grade + ')');
}
const top = feed(135, COOK + 50, 2.0); ok(top.T.done && top.T.grade === 'great', 'press near the top (over the how-to) also works');
const short = feed(40, COOK + 150, 1.0); ok(short.T.done && short.T.grade !== 'great', 'short press 1.0 s is not 大成功 (' + short.T.grade + ')');
const long = feed(240, COOK + 150, 3.0); ok(long.T.done && long.T.grade === 'fail', 'press 3.0 s → 多すぎ (' + long.T.grade + ')');
console.log(fails ? 'FAILED ' + fails : 'ALL OK');
process.exit(fails ? 1 : 0);
