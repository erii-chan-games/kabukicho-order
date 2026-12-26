// 犬の鳴き声のテスト
//   node test/bark-test.js            … リリロゼ
//   SHOP=haruna node test/bark-test.js … どりちゅみ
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

const dog = TD.T.pets !== 'usagi', A = TD.A, barks = [], sfx = [];
const realBark = A.bark, realSfx = A.sfx;
A.bark = (n, d) => barks.push(n); A.sfx = (n) => sfx.push(n);
const RAND = [1, 2, 4, 5];
function tries(menu, common, grade, N) { const seen = new Set(); for (let i = 0; i < (N || 60); i++) { barks.length = 0; G._dogBark({ menu, s: { common } }, grade); seen.add(barks.length ? barks[0] : 0); } return [...seen].sort().join(','); }
ok(tries('shar', 0, 'great') === (dog ? '1,2,4,5' : '0'), (dog ? 'シャル' : 'ましゅ') + ' great: ' + (dog ? 'random 1,2,4,5' : 'no bark (rabbit)'));
ok(tries('chacha', 0, 'good') === (dog ? '1,2,4,5' : '0'), (dog ? 'チャチャ' : 'みるく') + ' good: ' + (dog ? 'random 1,2,4,5' : 'no bark (rabbit)'));
ok(tries('dogfind', 7, 'great') === '1,2,4,5', '犬さがし (a dog): random 1,2,4,5');
ok(tries('dogfind', 'shar', 'great') === (dog ? '1,2,4,5' : '0'), '犬さがし (answer ' + (dog ? 'シャル' : 'うさぎ') + '): ' + (dog ? 'random 1,2,4,5' : 'no bark'));
ok(tries('jamdog', 7, 'great') === '3', '妨害の犬さがし (a dog): always 3');
ok(tries('jamdog', 'chacha', 'great') === (dog ? '1,2,4,5' : '0'), '妨害の犬さがし (answer ' + (dog ? 'チャチャ' : 'うさぎ') + '): ' + (dog ? 'random 1,2,4,5' : 'no bark'));
ok(tries('shar', 0, 'fail') === '0' && tries('dogfind', 3, 'fail') === '0', 'no bark on 失敗');
ok(tries('brandy', 0, 'great') === '0' && tries('beer', 0, 'great') === '0', 'ブランデー and others: no bark');
// 本番の流れ（finish から）と注文練習で鳴く。えさやり大成功の 'wan' は鳴き声に置きかえ（二重にしない）
G.toTitle(); els['btn-practice'].fire('click'); run(0.2);
btn('dogfind'); run(0.3); barks.length = 0; st.tasks[0].s.common = 7; G._finish(st.tasks[0], 'great'); ok(barks.length === 1, 'practice: 犬さがし great barks once');
run(2); btn('dogfind'); run(0.3); barks.length = 0; G._finish(st.tasks[0], 'fail'); ok(barks.length === 0, 'practice: 犬さがし fail, no bark');
G.toTitle();
// 本番：えさやりの大成功（cook.js の判定から）
const cook = fs.readFileSync(path.join(ROOT, 'js/cook.js'), 'utf8');
ok(!/api\.sfx\(TD\.T\.petSfx \|\| 'wan'\)/.test(cook), "feed great no longer plays 'wan' on top of the bark");
A.bark = realBark; A.sfx = realSfx;
console.log(fails ? 'FAILED ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
