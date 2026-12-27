// シャルえさ（ましゅえさ）のテスト：調理画面のどこを長おししても出る・カードを開くタップでは出ない
// close-test.js : 閉店のしゅんかんに作業中だった注文（長おしの途中など）。大成功・成功は点に、失敗はなかったことに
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
let uidN = 70000;
const CY = 155 + 24, COOK = 207;
function mk(menu) {
  st.tasks = st.tasks.filter((t) => t.staff);
  const c = { id: ++uidN, look: TD.S.randomLook(), seat: 0, x: 0, state: 'sit', t: 0, mood: 'idle', want: 99, done: 0, strikes: 0, orderT: 999, orders: 1 };
  c.spr = TD.S.personSprites(c.look);
  const def = K.defs[menu], T = { id: ++uidN, menu, def, seat: 0, cust: c, life: 60, max: 60, born: 0 };
  def.init(T); c.task = T; st.tasks.push(T); st.cust.push(c); return T;
}
function slotX(T) { const i = st.tasks.indexOf(T); return 5 + i * 52 + 20; }
// えさ（長おし）の途中で閉店
function closeWhileFeeding(mode, sec) {
  G.start(mode); run(4); st.spawnT = 999; st.cust.forEach((c) => { c.orderT = 999; });
  const T = mk('shar');
  G.input('down', slotX(T), CY); run(0.2); G.input('up', slotX(T), CY);
  st.streak = { menu: 'beer', n: 3 }; st.score = 1000;
  const s0 = JSON.parse(JSON.stringify(st.stats)), help0 = st.help;
  G.input('down', 135, COOK + 200); run(sec);
  st.left = 0.001; run(0.05);   // 押したまま閉店
  const d = {}; ['great', 'good', 'fail'].forEach((g) => { d[g] = (st.stats[g] || 0) - (s0[g] || 0); });
  return { mode: st.mode, score: st.score, d, streak: st.streak.n, help: st.help - help0, done: T.done };
}
for (const mode of ['easy', 'busy', 'vsEasy', 'sengoku']) {
  const f = closeWhileFeeding(mode, 0.6);   // 少なすぎ（ふだんなら失敗）
  ok(f.mode === 'end' && f.score === 1000 && f.d.fail === 0 && f.d.great === 0 && f.d.good === 0 && f.streak === 3 && f.help === 0, mode + ': closing mid-pour with too little → no points, no 失敗, てきぱき and bell untouched ' + JSON.stringify(f));
  const g = closeWhileFeeding(mode, 2.0);   // ちょうどいい（大成功）
  ok(g.mode === 'end' && g.score > 1000 && g.d.great === 1, mode + ': closing mid-pour in the green → 大成功 counts (' + g.score + ')');
}
// 長おしでない注文（お通しを盛りかけ）は今までどおり消えるだけ
G.start('easy'); run(4); st.spawnT = 999;
const T = mk('otoshi'); G.input('down', slotX(T), CY); run(0.2); G.input('up', slotX(T), CY); T.s.n = 2; st.score = 500;
const s1 = JSON.parse(JSON.stringify(st.stats)); st.left = 0.001; run(0.05);
ok(st.score === 500 && JSON.stringify(st.stats) === JSON.stringify(s1), 'half-scooped お通し at closing: nothing counted, as before');
// ふだんの失敗は今までどおり
G.start('easy'); run(4); st.spawnT = 999;
const T2 = mk('shar'); G.input('down', slotX(T2), CY); run(0.2); G.input('up', slotX(T2), CY); const f0 = st.stats.fail || 0;
G.input('down', 135, COOK + 200); run(0.6); G.input('up', 135, COOK + 200); run(0.1);
ok((st.stats.fail || 0) === f0 + 1, 'a normal too-short press during play still counts as 失敗');
console.log(fails ? 'FAILED ' + fails : 'ALL OK');
process.exit(fails ? 1 : 0);
