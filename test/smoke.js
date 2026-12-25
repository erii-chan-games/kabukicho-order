// 画面なしでゲームを動かすテスト
//   node test/smoke.js                                  … 動作だけ
//   RENDER=/path/to/@napi-rs/canvas OUT=dir node test/smoke.js … 画面をPNGに保存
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
let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
run(1); shot('00_title');
G.start('easy'); run(1.5); shot('01_count'); run(2);
const st = G.state();
// 注文を作って、指定メニューの画面を出す
function force(menu, seat, kosa) {
  const c = { id: 9000 + seat, look: TD.S.randomLook(), seat, x: 0, state: 'sit', t: 0, mood: 'idle', want: 99, done: 0, strikes: 0, orderT: 99 };
  c.spr = TD.S.personSprites(c.look);
  if (st.seats[seat]) { st.cust = st.cust.filter(x => x !== st.seats[seat]); st.tasks = st.tasks.filter(t => t.seat !== seat); }
  st.seats[seat] = c; st.cust.push(c);
  const def = K.defs[menu], T = { id: 9100 + seat + Math.floor(Math.random() * 1e6), menu, def, seat, cust: c, life: 30, max: 30, kosa: !!kosa, born: 0 };
  def.init(T); c.task = T; st.tasks.push(T); return T;
}
function clear() { st.tasks = []; st.cust = []; st.seats = [null, null, null, null, null]; st.sel = null; st.flash = null; st.photo = null; }
st.spawnT = 999;
const B = { x: 4, y: 207, w: 262, h: null };
function box() { return { x: 4, y: 207, w: 262, h: (els.game.height / (els.game.width / 270)) - 207 - 6 }; }
function center(r) { return [r.x + r.w / 2, r.y + r.h / 2]; }
const results = [];
const api = name => ({ finish: (T, g, n) => { results.push([name, g, n]); }, pour: noop, sfx: noop, hint: noop, photo: noop });
// 1) ビール
clear(); let T = force('beer', 0); force('lemon', 2, true); force('chacha', 4); st.sel = T.id;
const bx = box(); let g = K.defs.beer.geo(bx, 1);
G.input('down', ...center(g.srv)); run(0.25); shot('09_beer_start'); run(0.75); shot('09_beer_mid'); run(0.8); shot('10_beer_pour'); G.input('up', 0, 0); console.log('beer fill', T.s.fill.toFixed(3)); run(0.4); shot('11_beer_foam'); run(0.4); shot('11_beer_done'); console.log('flash', st.flash && st.flash.grade, st.flash && st.flash.note, 'score', st.score);
// まとめてビール
clear(); const b1 = force('beer', 0), b2 = force('beer', 1), b3 = force('beer', 3); b1.life = 5; b3.life = 20; st.sel = b2.id;
g = K.defs.beer.geo(bx, 3); G.input('down', ...center(g.srv)); run(1.0); shot('12_beer_batch'); console.log('batch lives', [b1, b2, b3].map(t => t.life.toFixed(1)), 'fills', [b1, b2, b3].map(t => t.s.fill.toFixed(2)));
run(0.8); G.input('up', 0, 0); run(0.8); console.log('batch result', st.flash.grades, st.flash.gain, st.flash.lines, 'streak', st.streak.n);
// 2) レモンサワー 濃いめ
clear(); T = force('lemon', 1, true); st.sel = T.id; g = K.defs.lemon.geo(bx);
G.input('down', ...center(g.A)); run(0.9); G.input('up', 0, 0); G.input('down', ...center(g.B)); run(0.8); G.input('up', 0, 0); shot('20_lemon_kosa');
G.input('down', ...center(g.B)); run(0.8); G.input('up', 0, 0); console.log('lemon parts', T.s.a.toFixed(2), T.s.b.toFixed(2)); console.log('lemon', st.flash && st.flash.grade, st.flash && st.flash.note, st.flash && st.flash.lines);
clear(); T = force('midori', 1); st.sel = T.id; G.input('down', ...center(g.A)); run(0.5); G.input('up', 0, 0); G.input('down', ...center(g.B)); run(0.6); G.input('up', 0, 0); shot('21_midori');
clear(); T = force('oolong', 1); st.sel = T.id; G.input('down', ...center(g.A)); run(0.3); G.input('up', 0, 0); G.input('down', ...center(g.B)); run(0.9); G.input('up', 0, 0); shot('22_oolong');
// 3) お通し まとめて
clear(); const o1 = force('otoshi', 0), o2 = force('otoshi', 2); st.sel = o1.id; g = K.defs.otoshi.geo(bx, 2);
for (let i = 0; i < 5; i++) { G.input('down', ...center(g.jar)); G.input('up', 0, 0); run(0.12); }
run(0.4); shot('30_otoshi_batch'); G.input('down', ...center(g.a.btn)); run(0.05); console.log('otoshi', st.flash.grades, st.flash.gain); shot('31_otoshi_done');
clear(); T = force('otoshi', 3); st.sel = T.id; g = K.defs.otoshi.geo(bx, 1); for (let i = 0; i < 3; i++) { G.input('down', ...center(g.jar)); G.input('up', 0, 0); run(0.1); } run(0.4); shot('32_otoshi');
// 4) チャチャ
clear(); T = force('chacha', 2); st.sel = T.id; g = K.defs.chacha.geo(bx);
shot('40_chacha'); G.input('down', ...center(g.cha));
for (let i = 0; i < 40; i++) { G.input('move', g.cha.x + 10 + (i % 2) * 40, g.cha.y + 20 + (i % 3) * 10); run(0.03); }
shot('41_chacha_rub'); console.log('chacha prog', T.s.prog.toFixed(2)); G.input('up', 0, 0);
clear(); T = force('chacha', 2); st.sel = T.id; for (let i = 0; i < 3; i++) { G.input('down', ...center(g.head)); G.input('up', 0, 0); run(0.1); } shot('42_chacha_angry'); console.log('anger', T.s.anger.toFixed(2));
for (let i = 0; i < 3; i++) { G.input('down', ...center(g.head)); G.input('up', 0, 0); run(0.05); } run(0.1); console.log('chacha result', st.flash && st.flash.grade, st.flash && st.flash.note);
// 5) シャル
clear(); T = force('shar', 1); st.sel = T.id; g = K.defs.shar.geo(bx); G.input('down', ...center(g.mac)); run(2.0); shot('50_shar'); G.input('up', 0, 0); run(0.05); console.log('shar', st.flash.grade, st.flash.note);
clear(); T = force('shar', 1); st.sel = T.id; G.input('down', ...center(g.mac)); run(4.0); console.log('shar hold-too-long', st.flash.grade, st.flash.note, T.done);
clear(); T = force('shar', 1); st.sel = T.id; G.input('down', ...center(g.mac)); run(0.05); G.input('up', 0, 0); run(0.05); console.log('shar quick tap done?', T.done, T.s.food);
// 6) シャンパン
clear(); T = force('champ', 3); st.sel = T.id; g = K.defs.champ.geo(bx); shot('60_champ_cork');
G.input('down', ...center(g.bottle)); run(0.5); shot('61_champ_corkhold'); run(0.4); G.input('up', 0, 0); console.log('phase', T.s.phase, 'n', T.s.n);
for (let i = 0; i < T.s.n; i++) { G.input('down', ...center(g.tongs)); G.input('up', 0, 0); run(0.1); } run(0.3); shot('62_champ_ice'); console.log('phase', T.s.phase);
for (let i = 0; i < T.s.n; i++) { G.input('down', ...center(g.bottle)); run(0.97); if (i === 0) shot('63_champ_pour'); G.input('up', 0, 0); run(0.05); }
console.log('champ', st.flash && st.flash.grade, st.flash && st.flash.note);
// 6a) シャンパン：氷2こ（減点）と3こ目（失敗）
clear(); T = force('champ', 3); st.sel = T.id; g = K.defs.champ.geo(bx);
G.input('down', ...center(g.bottle)); run(0.9); G.input('up', 0, 0);
{ const gp = (i) => { const P = K.defs.champ.glassPos(g, T.s.n, i); return [P.cx, P.bot - P.h / 2]; };
  G.input('down', ...gp(0)); G.input('up', 0, 0); G.input('down', ...gp(0)); G.input('up', 0, 0); run(0.1);
  for (let i = 1; i < T.s.n; i++) { G.input('down', ...gp(i)); G.input('up', 0, 0); }
  run(0.4); shot('62b_champ_ice2'); console.log('ice2 iceN', T.s.iceN.join(','), 'phase', T.s.phase);
  for (let i = 0; i < T.s.n; i++) { G.input('down', ...center(g.bottle)); run(0.97); G.input('up', 0, 0); run(0.05); }
  console.log('champ ice2', st.flash.grade, st.flash.gain, st.flash.lines.join(' / '));
  clear(); T = force('champ', 3); st.sel = T.id; G.input('down', ...center(g.bottle)); run(0.9); G.input('up', 0, 0);
  for (let k = 0; k < 3; k++) { G.input('down', ...gp(1)); G.input('up', 0, 0); }
  console.log('champ ice3', st.flash.grade, st.flash.note);
}
// 6b) ブランデー
clear(); T = force('brandy', 3); st.sel = T.id; g = K.defs.brandy.geo(bx); shot('65_brandy_cork');
G.input('down', ...center(g.bottle)); run(0.9); G.input('up', 0, 0);
for (let i = 0; i < T.s.n; i++) { G.input('down', ...center(g.tongs)); G.input('up', 0, 0); run(0.1); } run(0.3);
for (let i = 0; i < T.s.n; i++) { G.input('down', ...center(g.bottle)); run(0.97); if (i === 0) shot('66_brandy_pour'); G.input('up', 0, 0); run(0.05); }
console.log('brandy', st.flash && st.flash.grade, st.flash && st.flash.gain);
// 6c) カードあわせ・ハイロー
let okCounts = [];
for (let k = 0; k < 300; k++) { const TT = { s: null }; K.defs.cardgame.init(TT); okCounts.push(TT.s.hand.filter(h => h.c === TT.s.top.c || h.n === TT.s.top.n).length + '/' + TT.s.hand.length); }
console.log('cardgame 出せる枚数', [...new Set(okCounts)].join(' '));
clear(); T = force('cardgame', 2); st.sel = T.id; g = K.defs.cardgame.geo(bx); shot('67_cardgame');
const gi = T.s.hand.findIndex(h => h.c === T.s.top.c || h.n === T.s.top.n); G.input('down', g.hand[gi].cx, g.hand[gi].cy); run(0.2); shot('67b_cardgame_play'); run(0.4); console.log('cardgame', st.flash && st.flash.grade);
clear(); T = force('hilo', 1); st.sel = T.id; g = K.defs.hilo.geo(bx); shot('68_hilo'); G.input('down', ...center(g.hi)); run(0.6); shot('68b_hilo_flip'); run(0.6); console.log('hilo', T.s.open, T.s.hid, st.flash && st.flash.grade, st.flash && st.flash.gain, st.flash && st.flash.note);
// 7) チェキ
// 新メニュー
clear(); T = force('cola', 1); st.sel = T.id; g = K.defs.cola.geo(bx);
G.input('down', ...center(g.B)); run(2.6); shot('80_cola'); G.input('up', 0, 0); run(0.05); console.log('cola', st.flash.grade, st.flash.note, T.s.v.toFixed(2));
clear(); T = force('greentea', 1); st.sel = T.id; G.input('down', ...center(g.B)); run(1.5); G.input('up', 0, 0); console.log('greentea early release still open', !T.done, T.s.v.toFixed(2)); G.input('down', ...center(g.B)); run(1.3); G.input('up', 0, 0); console.log('greentea', st.flash.grade, st.flash.note);
clear(); T = force('oolongtea', 1); st.sel = T.id; G.input('down', ...center(g.B)); run(3.2); console.log('oolongtea overflow', st.flash.grade, st.flash.note); G.input('up', 0, 0);
clear(); T = force('shot', 1); st.sel = T.id; g = K.defs.shot.geo(bx); G.input('down', ...center(g.bottle)); run(0.5); shot('81_shot_pour'); run(0.53); G.input('up', 0, 0); run(0.05); console.log('shot', st.flash.grade, st.flash.note, T.s.v.toFixed(2), st.flash.gain);
clear(); T = force('shot', 1); st.sel = T.id; G.input('down', ...center(g.bottle)); while (T.s.v < 0.99) G.step(1 / 60); G.input('up', 0, 0); run(0.05); console.log('shot full', T.s.v.toFixed(3), st.flash.grade, st.flash.note, st.flash.gain, st.flash.lines.join(' / '));
clear(); T = force('shot', 1); st.sel = T.id; G.input('down', ...center(g.bottle)); run(1.15); G.input('up', 0, 0); run(0.05); console.log('shot 0.92', T.s.v.toFixed(3), st.flash.grade, st.flash.note);
// てきぱき：ウーロン茶→ウーロンハイ、緑茶→緑ハイは続く
clear(); st.streak = { menu: null, n: 0 }; st.streakCust = []; { const a1 = force('oolongtea', 0), a2 = force('oolong', 2), a3 = force('greentea', 4), a4 = force('midori', 1); G._finish(a1); G._finish(a2); console.log('oolong group streak', st.streak.n, st.streak.menu); G._finish(a3); G._finish(a4); console.log('midori group streak', st.streak.n, st.streak.menu); }
for (let k = 1; k < 4; k++) { clear(); T = force('shot', 1); T.s.liq = k; T.s.v = 0.6; st.sel = T.id; shot('82_shot_liq' + k); }
clear(); T = force('dogfind', 1); st.sel = T.id; g = K.defs.dogfind.geo(bx); shot('83_dogfind');
{ const d = T.s.L.find(d => d.kind === T.s.common), p = K.defs.dogfind.pos(g.L, g.rad, d); G.input('down', p.x, p.y); G.input('up', 0, 0); console.log('dogfind', st.flash.grade, st.flash.note);
  const kinds = new Set([...T.s.L, ...T.s.R].map(d => d.kind)); console.log('dogfind distinct kinds', kinds.size, 'common in both', T.s.L.some(d => d.kind === T.s.common) && T.s.R.some(d => d.kind === T.s.common)); }
clear(); T = force('dogfind', 1); st.sel = T.id; { const d = T.s.R.find(d => d.kind !== T.s.common), p = K.defs.dogfind.pos(g.R, g.rad, d); G.input('down', p.x, p.y); G.input('up', 0, 0); console.log('dogfind wrong', st.flash.grade, st.flash.note); }
// お通し3こ同時ではショットは出ない
clear(); st.queue = []; st.streak = { menu: null, n: 0 }; st.streakCust = []; st.lastShotT = -1; st.flash = null;
{ const o = [force('otoshi', 0), force('otoshi', 2), force('otoshi', 4)]; o.forEach(t => G._finish(t)); console.log('otoshi x3 queue', st.queue.filter(q => q.menu === 'shot').length); }
// ビール3こ同時ではショットが出る
clear(); st.queue = []; st.streak = { menu: null, n: 0 }; st.streakCust = []; st.lastShotT = -1; st.flash = null; st.t += 1;
{ const b3 = [force('beer', 0), force('beer', 2), force('beer', 4)]; b3.forEach(t => G._finish(t)); console.log('beer x3 queue', st.queue.filter(q => q.menu === 'shot').length); }
// 自動で次へ：ウーロンハイ → 残り時間がいちばん短いウーロン茶／ウーロンハイ
clear(); { const a1 = force('oolong', 0), b1 = force('oolongtea', 2), c1 = force('oolong', 4), d1 = force('beer', 1); b1.life = 10; c1.life = 20; st.sel = a1.id; G._finish(a1); console.log('auto next after oolong ->', G.selTask() && G.selTask().menu, G.selTask() === b1);
  st.sel = b1.id; G._finish(b1); console.log('auto next after oolongtea ->', G.selTask() && G.selTask().menu); }
clear(); { const a1 = force('greentea', 0), b1 = force('midori', 2); st.sel = a1.id; G._finish(a1); console.log('auto next after greentea ->', G.selTask() && G.selTask().menu); }
// まとめ：つくりはじめたあとに来た同じ注文は入れない
clear(); { const o1 = force('otoshi', 0); st.sel = o1.id; g = K.defs.otoshi.geo(bx, 1); G.input('down', ...center(g.jar)); G.input('up', 0, 0); run(0.1);
  const o2 = force('otoshi', 2); run(0.1); console.log('otoshi group after start', G.group(o1).length, 'new one alone', G.group(o2).length, 'o1 n', o1.s.n, 'o2 n', o2.s.n);
  for (let i = 0; i < 4; i++) { G.input('down', ...center(g.jar)); G.input('up', 0, 0); run(0.1); } console.log('after 5 scoops o1', o1.s.n, 'o2', o2.s.n);
  G.input('down', ...center(g.a.btn)); G.input('up', 0, 0); run(0.1); console.log('otoshi served', st.flash.grade, 'o2 still waiting', !o2.done, 'sel', G.selTask() === o2); }
clear(); { const b1 = force('beer', 0), b2 = force('beer', 2); st.sel = b1.id; run(0.05); console.log('beer group before start', G.group(b1).length); const gb = K.defs.beer.geo(bx, 2); G.input('down', ...center(gb.srv)); run(0.3); const b3 = force('beer', 4); run(0.1); console.log('beer group while pouring', G.group(b1).length, 'b3 alone', G.group(b3).length, 'b3 fill', b3.s.fill); G.input('up', 0, 0); run(1.5); }
// 皿洗い：お通し10回でキューに入って、空きで発生
clear(); st.queue = []; st.otoshiN = 9; T = force('otoshi', 1); G._finish(T); force('beer', 3); st.cust.forEach(c => { c.orders = 1; });
run(0.1); { const D = st.tasks.find(t => t.menu === 'dish'); console.log('dish queued+spawned', !!D, D && D.staff);
  st.sel = D.id; g = K.defs.dish.geo(bx); const k = g.sink; shot('84_dish');
  let y = k.y + k.h / 2, strokes = 0; G.input('down', k.x + 10, y);
  for (let r = 0; r < 30 && !D.done; r++) { strokes++; for (let i = 0; i <= 12; i++) { G.input('move', k.x + 10 + (k.w - 20) * (r % 2 ? 1 - i / 12 : i / 12), y); run(1 / 60); } if (r === 3) shot('85_dish_mid'); }
  G.input('up', 0, 0); run(0.1); console.log('dish one-way strokes', strokes, st.flash && st.flash.grade, st.flash.note, st.flash.gain, 'washed', D.s.washed); }
// 皿洗い：ガタガタの短いなででも数える
clear(); st.queue = [{ menu: 'dish' }]; st.tasks = []; run(0.05);
{ const D = st.tasks.find(t => t.menu === 'dish'); st.sel = D.id; let x0 = 120, y0 = 330, strokes = 0; G.input('down', x0, y0);
  for (let r = 0; r < 12 && !D.done; r++) { strokes++; for (let i = 0; i <= 8; i++) { G.input('move', x0 + (r % 2 ? 45 - i * 5.6 : i * 5.6), y0 + ((i * 7) % 5) - 2 + r); run(1 / 60); } }
  G.input('up', 0, 0); console.log('dish jitter 45px strokes', strokes, 'washed', D.s.washed, D.done); }
// ショット：同じメニュー3れんぞく / 3こ同時
clear(); st.queue = []; st.streak = { menu: null, n: 0 }; st.streakCust = []; st.lastShotT = -1;
{ const a = force('beer', 0), b = force('beer', 2), c3 = force('beer', 4); [a, b, c3].forEach(t => { t.cust.orders = 1; }); st.t += 1; G._finish(a); st.t += 1; G._finish(b); st.t += 1; G._finish(c3);
  console.log('queue after 3 streak', st.queue.map(q => q.menu).join(',')); [a, b, c3].forEach(t => { t.cust.task = null; t.cust.state = 'sit'; t.cust.orderT = 99; });
  run(0.1); const S1 = st.tasks.find(t => t.menu === 'shot'); console.log('shot spawned for one of the 3', !!S1 && [a, b, c3].some(t => t.cust === S1.cust)); }
clear(); T = force('cheki', 2); st.sel = T.id; g = K.defs.cheki.geo(bx); shot('70_cheki');
for (let i = 0; i < 400; i++) { run(1 / 60); if (T.s.cur === T.s.req && T.s.tau > 0.3) break; }
shot('71_cheki_match'); G.input('down', g.shut.cx, g.shut.cy); run(0.3); shot('72_cheki_photo'); console.log('cheki', st.flash && st.flash.grade);
// 本番っぽく自動で：来店だけ見る
clear(); st.spawnT = 0.1; run(25); shot('80_shop_busy'); console.log('customers', st.cust.length, 'tasks', st.tasks.map(t => t.menu + (t.kosa ? '(濃)' : '')).join(','), 'cast', st.cast.map(c => c.state).join(','));
run(40); console.log('expired so far', st.stats.expire, 'score', st.score);
run(60); shot('90_end'); console.log('mode', st.mode, 'score', st.score, JSON.stringify(st.stats));
run(2); console.log('result shown', !els.result.classList.contains('hide'), els['r-comment'].textContent);
// busy
G.start('busy'); run(4); st.spawnT = 0; run(30); shot('95_busy'); console.log('busy customers', st.cust.length, 'tasks', st.tasks.length);
G.toTitle(); const st2 = G.state(); st2.dogs = []; st2.dogT = 0; for (let i = 0; i < 300; i++) G.step(1 / 60); shot('99_dogs'); console.log('dogs', st2.dogs.map(d => d.kind + '@' + Math.round(d.x)).join(','));
// シャンパン・ブランデーのボトルがカウンターに並ぶ（上限8本）、結果画面にアイコン
{ const keyBefore = Object.keys(win.localStorage._m).join(',');
  G.start('busy'); run(4); st.spawnT = 999; clear(); st.party = [];
  for (let i = 0; i < 3; i++) { const t = force(i === 1 ? 'brandy' : 'champ', 1 + i); G._finish(t, 'great'); }
  const tf = force('champ', 5); G._finish(tf, 'fail');
  console.log('party after 2 champ + 1 brandy + 1 fail', st.party.map(b => b.menu).join(','));
  run(0.3); shot('95_party3');
  for (let i = 0; i < 9; i++) { const t = force('champ', 1); G._finish(t, 'good'); } run(0.3); shot('96_party12');
  console.log('party count', st.party.length);
  st.left = 0.01; run(3); els['r-party-row'] && console.log('result party row shown', els['r-party-row'].style.display !== 'none', 'icons', els['r-party'].children.length);
  console.log('best keys unchanged prefix', keyBefore, '->', Object.keys(win.localStorage._m).join(',')); }
// ベストスコア：古い記録は消えて、リセットボタンは2回タップで消える
{ const m = win.localStorage._m; console.log('old keys gone', !('eto_best_busy' in m) && !('eto_best2_easy' in m), 'saved now', Object.keys(m).join(','));
  G.toTitle(); const rb = els['reset-best']; console.log('reset shown', rb.style.display !== 'none', els['best-easy'].textContent);
  rb.fire('click'); console.log('after 1 tap', rb.textContent, Object.keys(m).join(','));
  rb.fire('click'); console.log('after 2 taps', Object.keys(m).length, JSON.stringify(els['best-easy'].textContent), rb.style.display); }
// 対戦モード
{ const m = win.localStorage._m; m.eto_best3_busy = '12215'; m.eto_best3_easy = '4000'; const before = JSON.stringify(m);
  G.start('vsHard'); while (st.mode !== 'play') G.step(1 / 60);
  let got = new Set(), shotOnce = false, cur = null, busy = 0;
  for (let f = 0; f < 60 * 200 && st.mode === 'play'; f++) {
    G.step(1 / 60);
    st.tasks.forEach(t => { if (t.def.jam) got.add(t.menu); });
    if (f === 60 * 40) shot('97_vs_play');
    if (!cur || cur.done || st.tasks.indexOf(cur) < 0) { cur = st.tasks.slice().sort((a, b) => a.life - b.life)[0] || null; busy = 0; continue; }
    busy += 1 / 60;
    if (busy >= 3) { if (cur.def.jam && !shotOnce && cur.menu === 'mahjong') { st.sel = cur.id; G.render(); shot('98_vs_mahjong'); shotOnce = true; } G.group(cur).forEach(t => G._finish(t, 'great')); cur = null; }
  }
  run(3);
  console.log('vs rival score', st.rv.score, 'rival stats', JSON.stringify(st.rv.stats), 'rival party', st.rv.party);
  console.log('vs player score', st.score, 'jam received kinds', [...got].join(','), 'jam cleared', st.stats.jam || 0);
  console.log('vs result', els['r-comment'].textContent, '|', els['r-best'].textContent);
  console.log('bests untouched by vs', JSON.stringify(m) === before, JSON.stringify(m));
}
// 妨害があると待ち時間が速く減る
{ G.start('vsHard'); while (st.mode !== 'play') G.step(1 / 60); st.spawnT = 999; clear(); st.rv.orders = []; st.rv.arriveT = 999;
  const t1 = force('beer', 0); t1.life = 30; run(1); const d0 = 30 - t1.life;
  st.queue.push({ menu: 'jamdog' }, { menu: 'mahjong' }); run(0.05); const l0 = t1.life; run(1); const d2 = l0 - t1.life; shot('99b_jam_drain');
  console.log('drain 0 jam', d0.toFixed(2), '2 jams', d2.toFixed(2), 'jam tasks', st.tasks.filter(t => t.jam).length); }
// 麻雀：連打で捨ててツモれて、あがった瞬間に自動で完了
{ G.start('vsHard'); while (st.mode !== 'play') G.step(1 / 60); st.spawnT = 999; st.rv.arriveT = 999; clear(); const T = force('mahjong', 1); T.staff = true; T.jam = true; st.sel = T.id; const g = K.defs.mahjong.geo(bx); let taps = 0;
  while (!T.s.won && taps < 3000) { const bi = Math.floor(Math.random() * 6);
    G.input('down', g.xs[bi], g.cy + 20); G.input('up', 0, 0); G.step(1 / 60); taps++; }
  console.log('mahjong rapid taps', taps, 'won', T.s.won, 'done yet', !!T.done, 'hand', T.s.hand.join(','), '+', T.s.tsumo); G.render(); shot('9b_mahjong_win'); run(0.8); console.log('after 0.8s done', !!T.done); run(1); console.log('after 1.8s done', !!T.done, st.flash && st.flash.note, st.flash && st.flash.gain); }
// ツモ切りは左の5まいが変わらない、左から捨てるとツモ牌がまざる
{ G.start('vsHard'); while (st.mode !== 'play') G.step(1 / 60); st.spawnT = 999; st.rv.arriveT = 999; clear(); const T = force('mahjong', 1); T.staff = true; T.jam = true; st.sel = T.id; const g = K.defs.mahjong.geo(bx);
  const left0 = T.s.hand.join(','); G.input('down', g.xs[5], g.cy); G.input('up', 0, 0); const left1 = T.s.hand.join(',');
  const ts = T.s.tsumo; G.input('down', g.xs[0], g.cy); G.input('up', 0, 0); const left2 = T.s.hand;
  console.log('tsumogiri keeps left', T.s.won || left0 === left1, 'discard left mixes tsumo', T.s.won || left2.indexOf(ts) >= 0, 'left sorted', left2.join(',') === left2.slice().sort((a, b) => 'msp'.indexOf(a[0]) - 'msp'.indexOf(b[0]) || a[1] - b[1]).join(','), 'left count', left2.length); }
// 麻雀：配った手はあがっていない／あがり判定
{ let bad = 0; for (let i = 0; i < 500; i++) { const T = { def: K.defs.mahjong }; K.defs.mahjong.init(T); if ((!T.tenho && K.mjWin(T.s.hand.concat([T.s.tsumo]).sort())) || (T.tenho && !K.mjWin(T.s.hand.concat([T.s.tsumo]).sort())) || T.s.hand.length !== 5 || !T.s.tsumo || T.s.pool.length !== 30) bad++; }
  console.log('mahjong deals ok', bad === 0, 'win checks', K.mjWin(['m1','m1','m1','s1','s2','s3']), K.mjWin(['m1','m2','m3','p2','p2','p2']), !K.mjWin(['m1','m2','p3','p2','p2','s2']));
  let moves = []; for (let i = 0; i < 0; i++) { const T = { def: K.defs.mahjong }; K.defs.mahjong.init(T); let n = 0; while (!K.mjWin(T.s.hand) && n < 200) { const h = T.s.hand; let di = Math.floor(Math.random() * 6); const cnt = {}; h.forEach(t => cnt[t] = (cnt[t] || 0) + 1); let best = -1, bs = 99; h.forEach((t, j) => { const sc = cnt[t] + (t[1] === '2' ? 0.5 : 0); if (sc < bs) { bs = sc; best = j; } }); di = best; T.s.pool.push(h.splice(di, 1)[0]); h.push(T.s.pool.splice(Math.floor(Math.random() * T.s.pool.length), 1)[0]); n++; } moves.push(n); }
  moves.sort((a, b) => a - b); console.log('mahjong simple-strategy moves median', moves[150], 'p90', moves[270]); }
// お絵描きオムライス（なぞった線の長さがたまったら成功）とお通し（フード）3人ぶん
{ G.start('easy'); while (st.mode !== 'play') G.step(1 / 60); st.spawnT = 999; clear(); st.queue = []; const sc0 = st.score;
  const T = force('omurice', 2); st.sel = T.id; const lf0 = T.life; run(5.3); console.log('omurice heat done', T.s.heat === 0, 'life kept', Math.abs(T.life - lf0) < 0.4); const gg = K.defs.omurice.geo(box()), P = gg.plate;
  G.input('down', P.cx - 60, P.cy - 20); for (let i = 0; i < 12; i++) { G.input('move', P.cx - 60 + i * 10, P.cy - 20 + (i % 2) * 25); G.step(1 / 60); }
  G.input('up', 0, 0); run(0.05); shot('91_omurice_mid'); console.log('omurice len', Math.round(T.s.len), 'need', 560, 'done', !!T.done);
  G.input('down', P.cx - 70, P.cy); for (let i = 0; i < 70; i++) { G.input('move', P.cx - 70 + (i % 14) * 10, P.cy - 30 + Math.floor(i / 14) * 12 + (i % 2) * 6); G.step(1 / 60); }
  G.input('up', 0, 0); run(0.3); console.log('omurice result', st.flash && st.flash.grade, st.flash && st.flash.note, 'gain', st.score - sc0);
  clear(); const o1 = force('otoshi', 0); st.sel = o1.id; run(0.1); { const go = K.defs.otoshi.geo(box(), 1); for (let i = 0; i < 2; i++) { G.input('down', go.jar.x + go.jar.w / 2, go.jar.y + go.jar.h - 30); G.input('up', 0, 0); run(0.4); } } shot('92_food1');
  clear(); const f3 = [force('otoshi', 0), force('otoshi', 2), force('otoshi', 4)]; st.sel = f3[0].id; run(0.1); { const go = K.defs.otoshi.geo(box(), 3); for (let i = 0; i < 3; i++) { G.input('down', go.jar.x + go.jar.w / 2, go.jar.y + go.jar.h - 30); G.input('up', 0, 0); run(0.4); } } shot('93_food3'); console.log('food group n', f3.map(t => t.s.n).join(',')); }
