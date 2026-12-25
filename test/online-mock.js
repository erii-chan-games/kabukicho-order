// あいことば対戦を、にせ Firebase で2人ぶん同じプロセスの中で動かすテスト
//   node test/online-mock.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const noop = () => {};
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
// ---- にせ Realtime Database（ルールもまねる） ----
let now = 1e12;
const store = {};
const listeners = [];   // {path, kind, cb, seen}
const SV = { '.sv': 'timestamp' };
function get(p) { return p.split('/').filter(Boolean).reduce((o, k) => (o == null ? undefined : o[k]), store); }
function resolve(v) { if (v && typeof v === 'object') { if (v['.sv']) return now; const o = Array.isArray(v) ? [] : {}; for (const k in v) o[k] = resolve(v[k]); return o; } return v; }
function put(p, v) { const ks = p.split('/').filter(Boolean); let o = store; for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]] = o[ks[i]] || {}; if (v == null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = v; }
const snap = (v, key) => ({ key: key || null, val: () => (v === undefined ? null : JSON.parse(JSON.stringify(v))) });
function notify() { listeners.forEach(fire); }
function fire(L) {
  if (L.dead) return;
  const v = get(L.path);
  if (L.kind === 'value') { const j = JSON.stringify(v) || 'null'; if (j !== L.last) { L.last = j; L.cb(snap(v)); } }   // 本物と同じく、空でも最初に1回は呼ぶ
  else { const o = v || {}; Object.keys(o).sort().forEach((k) => { if (!L.seen.has(k)) { L.seen.add(k); L.cb(snap(o[k], k)); } }); }
}
let pushN = 0;
const denied = [];
const loads = {};   // にせ Firebase を読みこんだ回数（「入る」を押すまでは0のはず）
function check(uid, p, v) {
  const m = /^rooms\/([^/]+)\/(players|events)\/([^/]+)/.exec(p);
  if (!m || !/^[a-f0-9]{16,64}$/.test(m[1])) return 'PERMISSION_DENIED (path)';
  if (m[2] === 'players' && m[3] !== uid) return 'PERMISSION_DENIED (players)';
  if (m[2] === 'events') { if (get(p) !== undefined) return 'PERMISSION_DENIED (events once)'; if (!v || v.from !== uid) return 'PERMISSION_DENIED (from)'; }
  return null;
}
function mkFb(name) {
  const auth = { currentUser: null };
  const disc = [];
  const D = {
    ref: (db, p) => ({ path: p }),
    serverTimestamp: () => SV,
    set: async (r, v) => { const e = check(auth.currentUser.uid, r.path, v); if (e) { denied.push(e); throw new Error(e); } put(r.path, resolve(v)); notify(); },
    update: async (r, v) => { const e = check(auth.currentUser.uid, r.path, v); if (e) { denied.push(e); throw new Error(e); } for (const k in v) put(r.path + '/' + k, resolve(v[k])); notify(); },
    remove: async (r) => { put(r.path, null); notify(); },
    push: async (r, v) => { const p = r.path + '/' + String(++pushN).padStart(8, '0'); const e = check(auth.currentUser.uid, p, v); if (e) { denied.push(e); throw new Error(e); } put(p, resolve(v)); notify(); },
    onValue: (r, cb) => { if (r.path === '.info/serverTimeOffset') { cb(snap(0)); return noop; } const L = { path: r.path, kind: 'value', cb, last: undefined }; listeners.push(L); fire(L); return () => { L.dead = true; }; },
    onChildAdded: (r, cb) => { const L = { path: r.path, kind: 'child', cb, seen: new Set() }; listeners.push(L); fire(L); return () => { L.dead = true; }; },
    onDisconnect: (r) => ({ remove: async () => { disc.push(r.path); } })
  };
  const A = { signInAnonymously: async (a) => { a.currentUser = { uid: name + 'uid' }; } };
  return { fb: { auth, A, db: {}, D }, disconnect: () => { disc.forEach((p) => put(p, null)); notify(); } };
}
// ---- ページ（ゲーム1つぶん） ----
function makePage(name, seed) {
  const els = {};
  function mkCls() { const s = new Set(); return { add: (c) => s.add(c), remove: (c) => s.delete(c), contains: (c) => s.has(c) }; }
  function fakeCtx(c) { return new Proxy({ canvas: c, measureText: (s) => ({ width: String(s).length * 8 }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }), createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }) }, { get: (o, k) => (k in o ? o[k] : (typeof k === 'string' ? noop : undefined)), set: (o, k, v) => { o[k] = v; return true; } }); }
  function mkCanvas() { const c = { width: 300, height: 150, style: {}, addEventListener: noop }; c.getContext = () => fakeCtx(c); c.getBoundingClientRect = () => ({ left: 0, top: 0, width: 270, height: 520 }); return c; }
  function mkEl(tag, id) {
    if (tag === 'canvas') { const c = mkCanvas(); c.id = id; c.classList = mkCls(); return c; }
    const L = {};
    return { id, tag, style: {}, dataset: {}, value: '', disabled: false, children: [], appendChild(c) { this.children.push(c); }, textContent: '', classList: mkCls(), addEventListener: (t, f) => { (L[t] = L[t] || []).push(f); }, fire: (t, e) => (L[t] || []).forEach((f) => f(e || { target: null, key: '', preventDefault: noop })) };
  }
  html.replace(/<(\w+)[^>]*id="([^"]+)"[^>]*>/g, (m, tag, id) => { els[id] = mkEl(tag, id); const c = /class="([^"]+)"/.exec(m); if (c) c[1].split(' ').forEach((k) => els[id].classList.add(k)); const st = /style="display:none/.exec(m); if (st) els[id].style.display = 'none'; });
  const intervals = [];
  const mock = mkFb(name);
  const win = { innerWidth: 390, innerHeight: 844, devicePixelRatio: 1, localStorage: (() => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, _m: m }; })(), addEventListener: noop, requestAnimationFrame: noop, AudioContext: null, location: { search: process.env.SEARCH != null ? process.env.SEARCH : '' }, __NET_MOCK__: async () => { loads[name] = (loads[name] || 0) + 1; return mock.fb; } };
  const doc = { getElementById: (id) => els[id], querySelector: () => null, createElement: () => mkCanvas(), documentElement: { style: { setProperty: noop } }, addEventListener: noop, hidden: false };
  win.document = doc;
  let s0 = seed; const rand = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
  const M = Object.create(Math); M.random = rand;
  const ctx = { window: win, document: doc, location: win.location, Math: M, console, crypto: globalThis.crypto, TextEncoder, Promise, setTimeout: (f) => { Promise.resolve().then(f); }, clearTimeout: noop, setInterval: (f) => { intervals.push(f); return intervals.length; }, clearInterval: (i) => { intervals[i - 1] = null; }, performance: { now: () => 0 } };
  vm.createContext(ctx);
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  for (const s of scripts) vm.runInContext(fs.readFileSync(path.join(ROOT, s), 'utf8'), ctx, { filename: s });
  vm.runInContext(/<script>\s*([\s\S]*?)<\/script>/.exec(html)[1], ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/net.js'), 'utf8'), ctx, { filename: 'net.js' });
  const G = win.TD.G;
  return { name, els, G, win, st: G.state(), tick: () => intervals.forEach((f) => f && f()), mock, rand, M };
}
const flush = () => new Promise((r) => setTimeout(r, 2));
(async () => {
  const P = makePage('a', 11), Q = makePage('b', 23);
  console.log('button shown', P.els['btn-net'].style.display !== 'none');
  P.G.start('easy'); for (let f = 0; f < 120; f++) P.G.step(1 / 60); P.els.quit.fire('click'); Q.G.start('vsHard'); for (let f = 0; f < 120; f++) Q.G.step(1 / 60); Q.els.quit.fire('click');
  console.log('Firebase loaded before 入る (want 0):', (loads.a || 0) + (loads.b || 0));
  for (const X of [P, Q]) { X.els['btn-net'].fire('click'); X.els['net-word'].value = 'えりいちゃん'; }
  P.els['net-join'].fire('click'); for (let i = 0; i < 10; i++) await flush(); now += 500;
  Q.els['net-join'].fire('click'); Q.els['net-join'].fire('click');   // スマホで「入る」を2回押してしまった場合
  for (let i = 0; i < 10; i++) await flush();
  console.log('A:', P.els['net-status'].textContent, '/', P.els['net-mode'].textContent, '| start enabled', !P.els['net-start'].disabled);
  console.log('B:', Q.els['net-status'].textContent, '/', Q.els['net-mode'].textContent, '| host btns shown', Q.els['net-host'].style.display !== 'none');
  P.els['net-easy'].fire('click'); P.els['net-busy'].fire('click');
  P.els['net-start'].fire('click'); for (let i = 0; i < 10; i++) await flush();
  console.log('both started', P.st.modeKey, Q.st.modeKey, P.st.mode, Q.st.mode, '| panel hidden', P.els.net.style.display, Q.els.net.style.display);
  for (let f = 0; f < 60 * 4; f++) { now += 16; P.G.step(1 / 60); Q.G.step(1 / 60); }
  console.log('event listeners alive (want 2: one per page)', listeners.filter((L) => !L.dead && L.kind === 'child').length);
  { const before = Q.st.queue.filter((q) => q.menu === 'chuka').length; P.G.net.send({ type: 'jam', menu: 'chuka' }); for (let i = 0; i < 6; i++) await flush(); console.log('one chuka sent -> B got', Q.st.queue.filter((q) => q.menu === 'chuka').length - before); Q.st.queue = Q.st.queue.filter((q) => q.menu !== 'chuka'); }
  // ふたりとも bot で遊ぶ
  const bots = [P, Q].map((X) => ({ X, cur: null, busy: 0 }));
  let jamsSeen = { a: 0, b: 0 }, helpMax = 0;
  for (let f = 0; f < 60 * 200; f++) {
    now += 1000 / 60;
    for (const b of bots) {
      const { X } = b, st = X.st; X.G.step(1 / 60);
      if (st.mode !== 'play') continue;
      if (!b.cur || b.cur.done || st.tasks.indexOf(b.cur) < 0) { b.cur = st.tasks.slice().sort((x, y) => x.life - y.life)[0] || null; b.busy = 0; continue; }
      b.busy += 1 / 60;
      // b はわざとのんびり（時間切れを出して手助けカードをためす）
      if (b.busy >= (b.cur.def.jam ? 8 : (X.name === 'b' ? 9 : 3.3))) { X.G.group(b.cur).forEach((t) => X.G._finish(t, X.rand() < 0.88 ? 'great' : 'good')); b.cur = null; }
      helpMax = Math.max(helpMax, P.st.help || 0, Q.st.help || 0);
    }
    if (f % 24 === 0) { P.tick(); Q.tick(); }
    if (f % 6 === 0) await flush();
    jamsSeen.a = Math.max(jamsSeen.a, P.st.tasks.filter((t) => t.jam).length); jamsSeen.b = Math.max(jamsSeen.b, Q.st.tasks.filter((t) => t.jam).length);
    if (P.st.mode === 'end' && Q.st.mode === 'end' && P.st.shown && Q.st.shown) break;
  }
  for (let i = 0; i < 5; i++) { P.tick(); Q.tick(); await flush(); }
  console.log('scores A', P.st.score, 'B', Q.st.score, '| A sees B', P.st.rv.score, '| B sees A', Q.st.rv.score);
  console.log('party orders A', P.st.partyN, 'B', Q.st.partyN, '| expires A', P.st.stats.expire, 'B', Q.st.stats.expire, '| help cards max', helpMax, 'B help used', Math.floor(Q.st.stats.expire / 3));
  console.log('jam tasks seen at once A', jamsSeen.a, 'B', jamsSeen.b, '| jam cleared A', P.st.stats.jam || 0, 'B', Q.st.stats.jam || 0);
  console.log('result A:', P.els['r-comment'].textContent, '/', P.els['r-best'].textContent);
  console.log('result B:', Q.els['r-comment'].textContent, '/', Q.els['r-best'].textContent);
  console.log('bests saved?', Object.keys(P.win.localStorage._m).concat(Object.keys(Q.win.localStorage._m)).filter((k) => /best/.test(k)).join(',') || 'none', '|', 'denied writes', denied.length ? denied.slice(0, 3) : 'none');
  // もういちど → 部屋の画面にもどる → もう1戦の途中で B が切断
  P.els.again.fire('click'); Q.els.again.fire('click');
  console.log('again -> panel', P.els.net.style.display, Q.els.net.style.display, '| A start enabled', !P.els['net-start'].disabled);
  // 2戦目は麻雀大好きモード（ホストの A だけがボタンを押せる）
  console.log('mj button: A', P.els['net-mj'].style.display !== 'none', 'B', Q.els['net-mj'].style.display !== 'none');
  P.els['net-mj'].fire('click'); for (let i = 0; i < 6; i++) await flush();
  console.log('mj lobby A:', P.els['net-mode'].textContent, '| B:', Q.els['net-mode'].textContent);
  P.els['net-start'].fire('click'); for (let i = 0; i < 10; i++) await flush();
  for (let f = 0; f < 60 * 10; f++) { now += 16; P.G.step(1 / 60); Q.G.step(1 / 60); if (f % 24 === 0) { P.tick(); Q.tick(); await flush(); } }
  console.log('event listeners alive after again (want 2)', listeners.filter((L) => !L.dead && L.kind === 'child').length);
  console.log('2nd match running', P.st.mode, Q.st.mode, '| mjLove', P.st.mjLove, Q.st.mjLove);
  const qj0 = Q.st.tasks.concat(Q.st.queue).filter((t) => /jam|mahjong|chuka/.test(t.menu)).map((t) => t.menu).join(',');
  P.G.net.send({ type: 'jam', menu: 'jamdog' }); for (let i = 0; i < 6; i++) await flush(); for (let f = 0; f < 30; f++) Q.G.step(1 / 60);
  console.log('jamdog sent in mj mode -> B jams before', qj0 || 'none', 'after', Q.st.tasks.concat(Q.st.queue).filter((t) => /jam|mahjong|chuka/.test(t.menu)).map((t) => t.menu).join(','));
  Q.mock.disconnect(); for (let i = 0; i < 5; i++) await flush();
  for (let f = 0; f < 60 * 3; f++) P.G.step(1 / 60);
  console.log('after B disconnect A mode', P.st.mode, '| result', P.els['r-comment'].textContent);
})().catch((e) => { console.error(e); process.exit(1); });
