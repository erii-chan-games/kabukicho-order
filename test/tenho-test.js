// 天和のテスト：カードを開くまでは何も始まらない・開いたら最初から・途中で切りかえても二重にならない
//   node test/tenho-test.js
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
let seed = 11; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const st = G.state();
let jingles = 0; const A0 = TD.A; const origJ = A0 && A0.tenhoJingle; if (A0) A0.tenhoJingle = () => { jingles++; };
G.start('vsHard'); run(4); st.spawnT = 999; st.cust.forEach((c) => { c.orderT = 999; });
let uidN = 80000;
function mk(menu, force) {
  const c = { id: ++uidN, look: TD.S.randomLook(), seat: st.tasks.length, x: 0, state: 'sit', t: 0, mood: 'idle', want: 99, done: 0, strikes: 0, orderT: 999, orders: 1 };
  c.spr = TD.S.personSprites(c.look);
  const ch = G.CFG.tenho.chance; if (force) G.CFG.tenho.chance = 1;
  const def = K.defs[menu], T = { id: ++uidN, menu, def, seat: c.seat, cust: c, life: 60, max: 60, born: 0 };
  def.init(T); G.CFG.tenho.chance = ch; c.task = T; st.tasks.push(T); st.cust.push(c); return T;
}
st.tasks = st.tasks.filter((t) => t.staff); st.sel = null;
const T = mk('mahjong', true), other = mk('beer');
ok(T.tenho === true && T.s.won === true, 'a 天和 hand is dealt');
const q0 = st.queue.length, s0 = st.score, jam0 = st.rv.jams ? st.rv.jams.length : 0;
run(6);
ok(!T.done && jingles === 0 && !T.s.shotDone && T.s.winT === 0 && st.queue.length === q0, 'not opened for 6 s: no jingle, no shot, not finished');
const life0 = T.life; ok(life0 < 60, 'its waiting time runs like any card (' + life0.toFixed(1) + ')');
G._select(T); run(0.02);
ok(jingles === 1 && T.s.shotDone && st.queue.some((o) => o.menu === 'shot'), 'opened: jingle + shot start at once');
ok(T.s.winT < 0.1, 'the 天和 brush show starts from the beginning (winT ' + T.s.winT.toFixed(2) + ')');
run(1.0); const w1 = T.s.winT;
G._select(other); run(3); ok(Math.abs(T.s.winT - w1) < 1e-9 && !T.done && jingles === 1, 'switched away mid-show: paused, not finished, no second jingle');
G._select(T); run(G.CFG.mahjongShow + G.CFG.tenho.show - w1 + 0.2);
ok(T.done && jingles === 1 && st.score > s0, 'back on the card: show continues and finishes once (+' + (st.score - s0) + ')');
// 開かないまま時間切れ：曲も5倍もなし
const T2 = mk('mahjong', true); st.help = 1; T2.life = 0.01; const s1 = st.score; run(0.1);
ok(T2.done && jingles === 1 && st.score - s1 < 200, 'an unopened 天和 card that times out: no jingle, no ×5 (' + (st.score - s1) + ')');
{ const sp = (h) => JSON.stringify(K.mjSplit(h));
  ok(sp(['m1', 'm2', 'm3', 'p1', 'p2', 'p3']) === '[["m1","m2","m3"],["p1","p2","p3"]]' && sp(['m1', 'm1', 'm1', 's1', 's2', 's3']) === '[["m1","m1","m1"],["s1","s2","s3"]]' && sp(['p2', 'p2', 'p2', 's3', 's3', 's3']) === '[["p2","p2","p2"],["s3","s3","s3"]]' && K.mjSplit(['m1', 'm2', 'p1', 'p2', 's1', 's1']) === null, 'the winning hand is split into its two sets for the 天和 show'); }
console.log(fails ? 'FAILED ' + fails : 'ALL OK');
process.exit(fails ? 1 : 0);
