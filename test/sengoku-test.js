// コンカフェ戦国時代と逆転のしくみのテスト（画面なし）
//   node test/sengoku-test.js                                  … 動作だけ
//   RENDER=/path/to/@napi-rs/canvas OUT=dir node test/sengoku-test.js … 画面をPNGに保存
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
const near = (a, b) => Math.abs(a - b) < 1e-6;
let seed = 11; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// 1) 逆転のしくみの式
const L = G.luckOf, C = G.CFG.comeback;
ok(near(L(5000, []).rare, 1) && near(L(5000, []).brandy, 1), 'solo: no correction');
ok(near(L(5000, [4000]).rare, 1) && near(L(5000, [4000]).brandy, 1), '1st place: no correction');
ok(near(L(4000, [5000]).rare, (1 + 1000 / 6000) * 1.10) && near(L(4000, [5000]).brandy, 2), '2nd, 1000 behind: rare x1.283, brandy share x2');
ok(near(L(0, [3000]).brandy, 4) && near(L(0, [9000]).brandy, 4), 'brandy share stops at x4 (3000 behind)');
ok(near(L(0, [6000]).rare, 2 * 1.10), '6000 behind (2nd of 2): rare x2 x1.10');
ok(near(L(100, [200, 300, 400, 500, 10100]).rare, (1 + 10000 / 6000) * C.last6), '6th: last6 x1.8 instead of the formula');
ok(near(L(100, [200, 300, 400, 10100, 50]).rare, (1 + 10000 / 6000) * Math.pow(1.1, 4)), '5th: x1.46 (1.10^4)');
ok(Math.min(C.rareCap, G.CFG.rareChance * L(0, [1, 2, 3, 4, 20000]).rare) === 0.8, 'rare probability capped at 80%');
// 2) 戦国時代：CPUの5店、上の帯、順位、妨害のやりとり
G.start('sengoku'); run(4);
const st = G.state();
ok(st.cpus && st.cpus.length === 5 && st.peers.length === 5 && st.multi, 'sengoku: 5 CPU shops');
ok(st.cpus.map((c) => c.name).join() === G.CFG.sengokuNames.join() && G.CFG.sengokuNames.every((n) => n.length <= 4), 'castle names: ' + G.CFG.sengokuNames.join(' '));
ok(near(st.M.life, 0.82) && st.M.life < G.CFG.modes.busy.life && G.CFG.maxTasks === 5, 'wait time shorter than 華金 (0.82 < 0.9), still 5 cards');
const ws = st.cpus.map((c) => c.cfg.work[0]); ok(new Set(ws.map((v) => v.toFixed(3))).size === 5, 'each castle has its own pace');
let got = 0, gotFrom = ''; const q0 = st.queue.push.bind(st.queue);
run(60);
ok(st.cpus.every((c) => c.score > 0), 'all castles score after 64s: ' + st.cpus.map((c) => c.score).join(' '));
ok(st.rv.score === Math.max(...st.cpus.map((c) => c.score)), 'summary score = best castle');
ok(st.peers.every((p) => p.sc === p.cpu.score), 'band shows each castle score');
ok(G.myRank() >= 1 && G.myRank() <= 6, 'my rank ' + G.myRank());
// こちらからの妨害：どこかの城に届く。お城のカードの妨害は2つまで・8秒あける（いっぱいならなし）
const jc = () => st.cpus.map((c) => c.orders.filter((o) => o.jam).length);
st.cpus.forEach((c) => { c.orders = c.orders.filter((o) => !o.jam); c.jamInAt = null; c.work = { list: [], t: 0, dur: 9999 }; });
for (let i = 0; i < 20; i++) G._sendJamTest('jamdog');
ok(jc().reduce((a, b) => a + b, 0) === 5 && jc().every((v) => v === 1), '20 jams at once: one per castle (8s apart): ' + jc().join(' '));
for (let k = 0; k < 4; k++) { st.elapsed += 9; for (let i = 0; i < 5; i++) G._sendJamTest('jamdog'); }
ok(jc().every((v) => v === 2), 'castles hold at most 2 jams: ' + jc().join(' '));
// 城からの妨害：点の高い店ほど届きやすい（こちらが1位のときと6位のときで比べる）
function clearJams() { st.queue = []; st.tasks = st.tasks.filter((t) => !t.jam); st.jamInAt = null; st.cpus.forEach((c) => { c.orders = c.orders.filter((o) => !o.jam); c.jamInAt = null; }); }
function jamShare(myScore) {
  let me = 0; const n = 600;
  for (let i = 0; i < n; i++) { clearJams(); st.score = myScore; st.cpus.forEach((c, k) => { c.score = 3000 + k * 100; }); const q = st.queue.length; G._rivalJamTest(st.cpus[0], 'jamdog'); if (st.queue.length > q) me++; }
  return me / n;
}
const top = jamShare(9000), last = jamShare(100);
ok(top > 0.33 && last < 0.12 && top > last * 4, 'castle jams hit the leader more: me 1st ' + top.toFixed(2) + ' / me last ' + last.toFixed(2));
// こちらの妨害が2つ（またはさっき届いた）なら、お城の妨害はほかの城へ。みんないっぱいならなし
clearJams(); st.score = 9000; st.queue.push({ menu: 'jamdog' }, { menu: 'chuka' });
for (let i = 0; i < 30; i++) { st.cpus.forEach((c) => { c.orders = c.orders.filter((o) => !o.jam); c.jamInAt = null; }); G._rivalJamTest(st.cpus[0], 'jamdog'); }
ok(st.queue.length === 2, 'me at 2 jams: castle jams go elsewhere (' + st.queue.length + ')');
clearJams(); st.score = 9000; st.jamInAt = st.elapsed - 3; const got1 = 0; for (let i = 0; i < 10; i++) { st.cpus.forEach((c) => { c.orders = c.orders.filter((o) => !o.jam); c.jamInAt = null; }); G._rivalJamTest(st.cpus[1], 'jamdog'); }
ok(st.queue.length === got1, 'a jam just arrived: the next 8s go elsewhere');
clearJams(); st.cpus.forEach((c) => { c.orders.push({ id: 1, menu: 'jamdog', jam: true, life: 1, max: 1 }, { id: 2, menu: 'jamdog', jam: true, life: 1, max: 1 }); }); st.queue.push({ menu: 'jamdog' }, { menu: 'jamdog' });
const tot0 = jc().reduce((a, b) => a + b, 0); G._rivalJamTest(st.cpus[0], 'jamdog'); G._sendJamTest('jamdog');
ok(jc().reduce((a, b) => a + b, 0) === tot0 && st.queue.length === 2, 'everyone full: the jam is dropped, not saved');
clearJams(); st.cpus.forEach((c) => { c.work = null; });
shot('sengoku');
run(200);
ok(st.mode === 'end' || st.mode === 'result', 'game ends after 3 minutes');
run(5);
ok(/位/.test(els['r-comment'].textContent) && /いちご城/.test(els['r-best'].textContent), 'result shows rank and castles: ' + els['r-comment'].textContent + ' / ' + els['r-best'].textContent.slice(0, 40));
// 2b) ★差し入れ
{ G.toTitle(); G.start('sengoku'); run(20);
  st.tasks = []; st.queue = []; st.streak = { menu: 'beer', n: 3 }; st.help = 1; const sc0 = st.score, ex0 = st.stats.expire;
  st.tasks = st.tasks.filter((t) => t.jam).slice(0, 2); st.queue.push({ menu: 'gift' }); run(0.05);
  const T = st.tasks.find((t) => t.gift);
  ok(T && T.life > 19 && T.def.name === '差し入れ', 'gift box comes as a card');
  run(21);
  ok(!st.tasks.some((t) => t.gift) && st.score === sc0 && st.stats.expire === ex0 && st.help === 1 && st.streak.n === 3, 'unopened gift just goes away (no minus, no timeout, bell kept, streak kept)');
  st.tasks = st.tasks.filter((t) => t.jam).slice(0, 2); st.queue.push({ menu: 'gift' }); run(0.05);
  const T2 = st.tasks.find((t) => t.gift); st.sel = T2.id; T2.def.down(T2, 0, 0, { sfx() {} }, null); T2.s.k = 'bell3'; run(1.5);
  ok(st.help === 4 && st.score === sc0 + 30 && st.streak.n === 3 && !st.tasks.some((t) => t.gift), 'open bell3: +3 bells, +30 持ち込み料, streak kept');
  st.cpus.forEach((c) => { c.work = { list: [], t: 0, dur: 999 }; c.jamInAt = null; c.orders = c.orders.filter((o) => !o.jam); });
  const before = st.cpus.map((c) => c.orders.filter((o) => o.jam && o.menu === 'chuka').length);
  st.tasks = st.tasks.filter((t) => t.jam).slice(0, 2); st.queue.push({ menu: 'gift' }); run(0.05);
  const T3 = st.tasks.find((t) => t.gift); T3.def.down(T3, 0, 0, { sfx() {} }, null); T3.s.k = 'demae'; run(1.5);
  const after = st.cpus.map((c) => c.orders.filter((o) => o.jam && o.menu === 'chuka').length);
  ok(after.every((v, i) => v === before[i] + 1), '出前メニュー: every castle gets a 中華カード');
  // 中身の割合・麻雀なし
  const cnt = (noMj) => { const c = {}; for (let i = 0; i < 20000; i++) { const lsv = win.localStorage.getItem('eto_nomahjong'); win.localStorage.setItem('eto_nomahjong', noMj ? '1' : '0'); const k = K.giftRoll(); c[k] = (c[k] || 0) + 1; } return c; };
  const c1 = cnt(false), c2 = cnt(true);
  ok(Math.abs(c1.bell / 20000 - 0.81) < 0.02 && Math.abs(c1.bell3 / 20000 - 0.13) < 0.015 && c1.mahjong > 100 && c1.demae > 100 && Math.abs(c1.lo / 20000 - 0.03) < 0.008 && Math.abs(c1.hi / 20000 - 0.01) < 0.005, 'contents ~81/13/1/1 + 点だけ3/1: ' + JSON.stringify(c1));
  ok(!c2.mahjong && Math.abs(c2.bell / 20000 - 0.82) < 0.02, '麻雀なし: no 麻雀牌 (goes to bell): ' + JSON.stringify(c2));
  // 1位のときは来ない・最低30秒あく
  let n1 = 0; for (let i = 0; i < 50; i++) { G.toTitle(); G.start('sengoku'); run(4); st.cpus.forEach((c) => { c.cfg.arrive = [99, 99]; }); for (let f = 0; f < 60 * 170; f++) { st.score = 99999; G.step(1 / 60); } n1 += st.giftN || 0; }
  ok(n1 === 0, '1st place: no gift (' + n1 + ')');
  const ts = []; G.toTitle(); G.start('sengoku'); run(4); for (let f = 0; f < 60 * 170; f++) { st.score = 0; st.cpus.forEach((c) => { c.score = Math.max(c.score, 1000); }); const g0 = st.giftN || 0; G.step(1 / 60); if ((st.giftN || 0) > g0) ts.push(st.elapsed); st.tasks = st.tasks.filter((t) => !t.gift); }
  ok(ts.length >= 1 && ts.every((t, i) => !i || t - ts[i - 1] >= 30), '6th place: gifts at ' + ts.map((t) => t.toFixed(0)).join(',') + ' (>=30s apart)');
}
// 2c) あいことば対戦：「ほかの全員」は、残っている人それぞれにあて先つきで送る
{ const sent = []; const net0 = G.net; G.net = { send: (e) => sent.push(e), leave() {}, ended() {} };
  st.rv = { remote: true, orders: [], score: 0, stats: { jam: 0 }, pops: [] }; st.cpus = null; st.multi = true;
  st.peers = [{ id: 'a', sc: 0 }, { id: 'b', sc: 0, left: true }, { id: 'c', sc: 0 }];
  const n = G._jamAllTest('mahjong');
  ok(n === 2 && sent.length === 2 && sent.every((e) => e.type === 'jam' && e.menu === 'mahjong') && sent.map((e) => e.to).join() === 'a,c', 'online: to everyone still in the room: ' + JSON.stringify(sent));
  sent.length = 0; st.multi = false; st.peers = null; G._jamAllTest('chuka');
  ok(sent.length === 1 && !sent[0].to && sent[0].menu === 'chuka', 'online 1-on-1: one event without a target');
  G.net = net0; }
// 3) むずかしめは今までどおり1店
G.toTitle(); G.start('vsHard'); run(4);
ok(!st.cpus && st.rv && st.rv.cfg === G.CFG.rival.hard && !st.multi, 'vsHard: one rival as before');
G.toTitle(); G.start('busy'); run(4); ok(!st.rv && !st.cpus, 'solo busy: no rival');
console.log(fails ? 'FAILED ' + fails : 'ALL OK');
process.exit(fails ? 1 : 0);
