// enter-test.js : 入口（js/enter.js）の入りかたを、にせの document で確かめる
//   node test/enter-test.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const tplHtml = /<template id="game-scripts">([\s\S]*?)<\/template>/.exec(html)[1];
const tplScripts = [...tplHtml.matchAll(/<script( type="module")? ?(?:src="([^"]+)")?>([\s\S]*?)<\/script>/g)].map((m) => ({ type: m[1] ? 'module' : '', src: m[2] || null, text: m[3] }));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
function run(search, opts) {
  opts = opts || {};
  const loaded = [], ss = Object.assign({}, opts.session || {}), ls = opts.local ? Object.assign({}, opts.local) : null;
  const ctx2 = () => new Proxy({}, { get: (t, k) => (k === 'getImageData' ? () => ({}) : (k === 'measureText' ? () => ({ width: 10 }) : () => {})), set: () => true });
  const els = {};
  const mk = (tag) => {
    const L = {};
    return { tag, style: {}, attrs: {}, children: [], width: 300, height: 150, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; },
      addEventListener: (t, f) => { (L[t] = L[t] || []).push(f); }, fire: (t, e) => (L[t] || []).forEach((f) => f(e)), getContext: () => ctx2(), getBoundingClientRect: () => ({ left: 0, top: 0 }) };
  };
  els.enter = mk('div'); els['enter-cv'] = mk('canvas');
  els['game-scripts'] = { content: { querySelectorAll: () => tplScripts.map((s) => ({ type: s.type, textContent: s.text, getAttribute: (k) => (k === 'src' ? s.src : null) })) } };
  const acs = [];
  const win = { location: { search, href: 'https://x/' + search, pathname: '/' }, innerWidth: 390, innerHeight: 844, devicePixelRatio: 2, TD: undefined,
    sessionStorage: { getItem: (k) => (k in ss ? ss[k] : null), setItem: (k, v) => { ss[k] = v; }, removeItem: (k) => { delete ss[k]; } },
    localStorage: ls ? { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } } : undefined,   // opts.local なしは、保存できないブラウザ（さわるとエラー）
    history: { replaceState: (a, b, u) => { win.location.search = ''; win._replaced = u; } },
    addEventListener() {}, requestAnimationFrame() {}, AudioContext: function () { const a = { createBuffer: () => ({}), createBufferSource: () => ({ connect() {}, start() {} }), destination: {}, resume() {} }; acs.push(a); return a; } };
  const preloaded = [];
  const doc = { baseURI: 'https://x/', getElementById: (id) => els[id] || null, head: { appendChild: (e) => preloaded.push(e.href) },
    createElement: (t) => { const e = mk(t); return e; },
    body: { appendChild: (e) => { if (e.tag === 'script') { loaded.push(e.src || (e.type === 'module' ? 'module?' : 'inline')); if (e.onload) e.onload(); } if (e.tag === 'iframe') loaded.push('iframe'); }, removeChild() {} } };
  const g = { window: win, document: doc, performance: { now: () => 0 }, setTimeout: (f) => f(), Math, console };
  vm.createContext(g);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/enter.js'), 'utf8'), g);
  return { win, els, loaded, ss, ls, acs, preloaded, tap: (lx) => { const L = win.TD._enter.layout(); els['enter-cv'].fire('click', { clientX: L.ox + lx * L.k, clientY: L.oy + 300 * L.k }); } };
}
const scriptsOnly = (l) => l.filter((s) => s !== 'iframe');
// 1) パラメータなし：入口だけ、音なし、本体はまだ読まない
let r = run('');
ok(r.els.enter.style.display === 'block', 'no param: entrance shown');
ok(scriptsOnly(r.loaded).length === 0, 'no param: game scripts not loaded before a tap');
ok(r.acs.length === 0, 'no param: no sound before a tap');
ok(r.loaded.indexOf('iframe') >= 0, 'no param: portraits made in a hidden iframe');
// 2) 右の扉：どりちゅみ、タップのときに音の準備、本体を順に
r.tap(200);
ok(r.win.TD_ENTER === 'haruna' && r.win.TD.__entered === true, 'tap right door -> どりちゅみ: ' + r.win.TD_ENTER);
ok(r.acs.length === 1 && r.win.TD.__ac === r.acs[0], 'audio context made inside the tap');
const order = scriptsOnly(r.loaded);
ok(order[0] === 'js/pix.js' && order.indexOf('js/theme.js') === 1 && order.indexOf('js/game.js') < order.indexOf('js/rankview.js') && order.indexOf('inline') > order.indexOf('js/sound.js') && order.indexOf('js/net.js') > order.indexOf('inline'), 'classic scripts in order (fetched together), then init, then modules: ' + order.join(' '));
ok(r.preloaded.length >= 15, 'game scripts preloaded while the entrance is shown: ' + r.preloaded.length);
ok(order.filter((s) => s === 'module?').length === 0 && order.indexOf('js/net.js') >= 0 && order.indexOf('js/rank.js') >= 0, 'modules net.js and rank.js loaded');
ok(r.els.enter.style.display === 'none', 'entrance hidden after the door opens');
const inline = tplScripts.find((s) => !s.src).text;
ok(/window\.TD\.__entered\) window\.TD\.A\.titleStart\(\)/.test(inline), 'title music starts right after init when entered by a door');
// 3) 左の扉：リリロゼ
r = run(''); r.tap(60); ok(r.win.TD_ENTER === 'lilly', 'tap left door -> リリロゼ');
// 4) ?lilly・?dreamy・?online・?multi・?online&dreamy は入口なし
['?lilly', '?dreamy', '?online', '?multi', '?online&dreamy'].forEach((q) => {
  const x = run(q);
  ok(x.els.enter.style.display !== 'block' && scriptsOnly(x.loaded)[0] === 'js/pix.js' && x.acs.length === 0 && !x.win.TD_ENTER, q + ': straight to the top, no sound until a touch');
});
// 5) トップで切りかえて読み直したとき：入口なしでそのお店、旗は一度で消える
r = run('', { session: { eto_enter: 'haruna' } });
ok(r.els.enter.style.display !== 'block' && r.win.TD_ENTER === 'haruna' && !('eto_enter' in r.ss), 'switched on the top page: no entrance, どりちゅみ, flag cleared');
// 5b) 一度選んだお店を覚えて、普段のアドレスでは入口を飛ばす（2026-12-26）
r = run('', { local: {} }); ok(r.els.enter.style.display === 'block', 'first visit on this device: entrance shown');
r.tap(70); ok(r.ls.eto_shop === 'lilly', 'picking a door remembers the shop: ' + r.ls.eto_shop);
r = run('', { local: { eto_shop: 'haruna' } });
ok(r.els.enter.style.display !== 'block' && r.win.TD_ENTER === 'haruna' && r.acs.length === 0 && scriptsOnly(r.loaded)[0] === 'js/pix.js', 'remembered どりちゅみ: no entrance, straight to its top, no sound until a touch');
ok(r.win.TD.__entered !== true, 'skipped entrance: title music waits for the first touch (like ?lilly)');
r = run('?door', { local: { eto_shop: 'haruna' } });
ok(r.els.enter.style.display === 'block' && !r.win.TD_ENTER, 'お店を選ぶ (?door): entrance shown even with a remembered shop');
r.tap(70); ok(r.ls.eto_shop === 'lilly' && r.win._replaced === '/', 'picking again remembers the new shop and drops ?door from the address');
r = run('', {}); ok(r.els.enter.style.display === 'block', 'no localStorage (throws): entrance shown as usual');
r.tap(200); ok(r.win.TD_ENTER === 'haruna', 'no localStorage: the door still works');
for (const q of ['?lilly', '?dreamy', '?online', '?multi']) { const x = run(q, { local: { eto_shop: q === '?lilly' ? 'haruna' : 'lilly' } }); ok(x.els.enter.style.display !== 'block' && !x.win.TD_ENTER && !('eto_shop' in x.ls && x.ls.eto_shop !== (q === '?lilly' ? 'haruna' : 'lilly')), q + ': unchanged (straight to the top, remembered shop not used or changed)'); }
ok(/pathname \+ '\?door'/.test(fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8')), 'title button お店を選ぶ opens ?door');
// 6) theme.js：TD_ENTER と ?lilly を守る
function theme(search, enter, saved) {
  const store = Object.assign({}, saved || {});
  const win = { location: { search }, TD_ENTER: enter, localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } } };
  const doc = { readyState: 'complete', addEventListener() {}, querySelector: null, querySelectorAll: null, documentElement: {} };
  win.document = doc; win.TD = {};
  const g = { window: win, document: doc, Math, console }; vm.createContext(g);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/theme.js'), 'utf8'), g);
  return win.TD.T.id;
}
ok(theme('', 'haruna', { eto_theme: 'lilly' }) === 'haruna', 'theme: door choice wins over the saved shop');
ok(theme('?lilly', undefined, { eto_theme: 'haruna' }) === 'lilly', 'theme: ?lilly opens リリロゼ');
ok(theme('?dreamy', undefined, {}) === 'haruna', 'theme: ?dreamy opens どりちゅみ');
ok(theme('?online', undefined, {}) === 'lilly', 'theme: ?online opens リリロゼ as before');
// 7) タイトルの曲：消音・サウンドテスト中は鳴らさない、ゲームが始まると入れかわる
function audio(search, mute) {
  const { OfflineCtx } = require('./webaudio-offline');
  const win = { location: { search }, localStorage: { getItem: (k) => (k === 'eto_mute' && mute ? '1' : null), setItem() {} }, AudioContext: function () { return new OfflineCtx(44100); } };
  const doc = { readyState: 'complete', addEventListener() {}, querySelector: null, querySelectorAll: null, documentElement: {} };
  win.document = doc; win.TD = {};
  const g = { window: win, document: doc, Math, console, setTimeout() {}, setInterval() { return 1; }, clearInterval() {} }; vm.createContext(g);
  for (const f of ['js/theme.js', 'js/audio.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), g);
  return win.TD.A;
}
let A = audio('');
A.titleStart(); ok(!A.bgmOn(), 'title music waits until the page was touched (no audio context yet)');
A.unlock(); A.titleStart(); ok(A.titleOn() && A._tracks[A._bgm.track].name === '開店前の書架', 'リリロゼ: title music after a touch: ' + A._tracks[A._bgm.track].name);
A.bgmStart(true, [0, 1, 2]); ok(A.bgmOn() && !A.titleOn(), 'starting a game replaces the title music');
A.bgmStop(); A.testing = true; A.titleStart(); ok(!A.bgmOn(), 'not during the sound test'); A.testing = false;
{ const C = audio(''); C.unlock(); C.bgmStart(true, 'easy'); C.china(true, true); const a1 = C.chinaState().on; C.bgmStart(true, 'busy'); const a2 = C.chinaState(); C.china(true, true); C.bgmStop(); const a3 = C.chinaState();
  ok(a1 && !a2.on && !a2.ready && !a3.on && !a3.ready, 'Chinese lead: on while asked, reset when the song changes or stops'); }
A = audio('?dreamy'); A.unlock(); A.titleStart(); ok(A.titleOn() && A._tracks[A._bgm.track].name === 'ゆめのいりぐち', 'どりちゅみ: ' + A._tracks[A._bgm.track].name);
A = audio('', true); A.unlock(); A.titleStart(); ok(!A.bgmOn(), 'muted: no title music');
{ const T = A._tracks, P = A.pools, nm = (l) => l.map((i) => T[i].name).join('・');
  ok(T.length === 7 && T[6].title && T[3].name === '書架のトッカータ' && T[3].note === 'サウンドテストだけ', 'リリロゼ: sound test lists 7 songs (toccata only there, title last)');
  ok(!P.easy.concat(P.busy, P.sengoku).includes(3) && P.busy.includes(4) && P.sengoku.length === 3 && P.sengoku.includes(5), 'リリロゼ pools: 華金 ' + nm(P.busy) + ' / 戦国時代 ' + nm(P.sengoku));
  A.bgmStart(true, 'sengoku'); ok(P.sengoku.includes(A._bgm.track), 'a mode name picks from its pool'); A.bgmStop(); }
{ const D = audio('?dreamy'), T = D._tracks, P = D.pools, nm = (l) => l.map((i) => T[i].name).join('・');
  ok(T.length === 6 && T[5].title && T[4].name === '雲上の夢見城', 'どりちゅみ: 6 songs (戦国時代 song + title last)');
  ok(P.sengoku.length === 3 && P.sengoku.includes(4) && P.busy.join() === '1,2,3', 'どりちゅみ pools: 華金 ' + nm(P.busy) + ' / 戦国時代 ' + nm(P.sengoku)); }
console.log(fails ? 'FAILED ' + fails : 'ALL OK');
process.exit(fails ? 1 : 0);
