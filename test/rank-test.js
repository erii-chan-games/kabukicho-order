// スコアランキングを、にせ Firebase（ルールもまねる）で動かすテスト
//   node test/rank-test.js            … 普段のアドレス
//   SEARCH='?dreamy' node test/rank-test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const noop = () => {};
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
// 前半はシーズン1として動かし、9) でシーズン2にする（本物の rank.js の SEASON は下で確かめる）
const REAL_SEASON = +(fs.readFileSync(path.join(ROOT, 'js/rank.js'), 'utf8').match(/^const SEASON = (\d+);/m) || [])[1];
if (!process.env.SEASON) process.env.SEASON = '1';
const RULES = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase', 'rank-rules.json'), 'utf8'));
let fails = 0;
const ok = (c, msg) => { console.log((c ? 'ok   ' : 'FAIL ') + msg); if (!c) fails++; };
// ---- にせ Realtime Database（rank/ のルールをまねる） ----
const store = {};
const denied = [];
function getP(p) { return p.split('/').filter(Boolean).reduce((o, k) => (o == null ? undefined : o[k]), store); }
function put(p, v) { const ks = p.split('/').filter(Boolean); let o = store; for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]] = o[ks[i]] || {}; o[ks[ks.length - 1]] = v; }
// rulesNew=false：いま公開中のルール（戦国時代の表がまだない）。true：firebase/ の新しいルール（戦国時代・順位 p つき）
let rulesNew = false;
const reBoardOld = /^(lilly|dreamy)_(easy|busy|vsEasy|vsHard)$/, reBoardNew = /^(lilly|dreamy)_(easy|busy|vsEasy|vsHard|sengoku)$/;
const reBoardOf = () => (rulesNew ? reBoardNew : reBoardOld);
const reSeason = /^s[0-9]{1,3}$/, reKey = /^[A-Za-z0-9]{20}$/, reDate = /^20[0-9][0-9]-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
// ルールのファイルと同じ条件（ファイルの文字列に条件が入っているかも確かめる）
const R = RULES.rules.rank.$season.$board;
ok(R['.read'].includes('$board.matches') && R.$key['.write'].includes('!data.exists()') && R.$key['.write'].includes('auth != null'), 'rules file has read/write conditions');
ok(JSON.stringify(R['.indexOn']) === '["s"]' && R.$key.$other['.validate'] === false, 'rules file has index and rejects extra fields');
ok(R['.read'].includes('vsHard|sengoku') && R.$key['.write'].includes('vsHard|sengoku') && R.$key.st.$f['.validate'].includes('|j|p)'), 'rules file has the 戦国時代 boards and the rank field p');
function check(uid, p, v) {
  const m = /^rank\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(p);
  if (!uid) return 'DENIED auth';
  if (!m || !reSeason.test(m[1]) || !reBoardOf().test(m[2]) || !reKey.test(m[3])) return 'DENIED path';
  if (getP(p) !== undefined) return 'DENIED exists';
  if (!v || typeof v !== 'object') return 'DENIED delete';
  const ks = Object.keys(v);
  if (ks.some((k) => ['n', 's', 'd', 'st'].indexOf(k) < 0) || ['n', 's', 'd', 'st'].some((k) => !(k in v))) return 'DENIED fields';
  if (typeof v.n !== 'string' || v.n.length < 1 || v.n.length > 6) return 'DENIED n';
  if (typeof v.s !== 'number' || v.s < 1 || v.s > 99999) return 'DENIED s';
  if (typeof v.d !== 'string' || !reDate.test(v.d)) return 'DENIED d';
  if (!v.st || typeof v.st !== 'object' || ['g', 'o', 'f', 'x', 'k', 'c'].some((k) => !(k in v.st))) return 'DENIED st';
  for (const k in v.st) {
    const x = v.st[k];
    if (typeof x !== 'number') return 'DENIED st type';
    if (k === 'r') { if (x < 0 || x > 99999) return 'DENIED r'; }
    else if (k === 'w') { if ([-1, 0, 1].indexOf(x) < 0) return 'DENIED w'; }
    else if (!(rulesNew ? /^(g|o|f|x|k|c|b|j|p)$/ : /^(g|o|f|x|k|c|b|j)$/).test(k) || x < 0 || x > 999) return 'DENIED st ' + k;
  }
  return null;
}
let readable = true, online = true;
function mkFb(name) {
  const auth = { currentUser: null };
  const D = {
    ref: (db, p) => ({ path: p }),
    orderByChild: (c) => ({ c }), limitToLast: (n) => ({ n }),
    query: (r, o, l) => ({ path: r.path, by: o.c, n: l.n }),
    get: async (q) => {
      if (!online) return new Promise(noop);   // つながらない（返事が来ない）
      if (!readable) throw new Error('PERMISSION_DENIED');
      { const b = q.path.split('/')[2]; if (b && !reBoardOf().test(b)) throw new Error('PERMISSION_DENIED'); }   // ルールにない表は読めない
      const v = getP(q.path) || {};
      const ks = Object.keys(v).sort((a, b) => v[a][q.by] - v[b][q.by]).slice(-q.n);
      const o = {}; ks.forEach((k) => { o[k] = v[k]; });
      return { val: () => (ks.length ? JSON.parse(JSON.stringify(o)) : null) };
    },
    set: async (r, v) => { if (!online) return new Promise(noop); const e = check(auth.currentUser && auth.currentUser.uid, r.path, v); if (e) { denied.push(e); throw new Error(e); } put(r.path, JSON.parse(JSON.stringify(v))); }
  };
  const A = { signInAnonymously: async (a) => { a.currentUser = { uid: name + '-uid' }; } };
  return { auth, A, db: {}, D };
}
// ---- ページ ----
function makePage(name, search) {
  const els = {};
  function mkCls() { const s = new Set(); return { add: (c) => s.add(c), remove: (c) => s.delete(c), contains: (c) => s.has(c) }; }
  function fakeCtx(c) { return new Proxy({ canvas: c, measureText: (s) => ({ width: String(s).length * 8 }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }), createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }), fillText: (s) => { (c.texts = c.texts || []).push(String(s)); } }, { get: (o, k) => (k in o ? o[k] : (typeof k === 'string' ? noop : undefined)), set: (o, k, v) => { o[k] = v; return true; } }); }
  function mkCanvas() { const c = { width: 300, height: 150, style: {}, addEventListener: noop }; c.getContext = () => fakeCtx(c); c.getBoundingClientRect = () => ({ left: 0, top: 0, width: 250, height: 174 }); return c; }
  function mkEl(tag, id) {
    if (tag === 'canvas') { const c = mkCanvas(); c.id = id; c.classList = mkCls(); const L = {}; c.addEventListener = (t, f) => { (L[t] = L[t] || []).push(f); }; c.fire = (t, e) => (L[t] || []).forEach((f) => f(e || {})); return c; }
    const L = {};
    const el = { id, tag, style: {}, dataset: {}, value: '', disabled: false, children: [], appendChild(c) { this.children.push(c); }, classList: mkCls(), addEventListener: (t, f) => { (L[t] = L[t] || []).push(f); }, fire: (t, e) => (L[t] || []).forEach((f) => f(e || { target: null })) };
    let tc = ''; Object.defineProperty(el, 'textContent', { get: () => tc, set: (v) => { tc = String(v); if (tc === '') el.children = []; } });
    Object.defineProperty(el, 'innerHTML', { get: () => { throw new Error('innerHTML read'); }, set: (v) => { el.htmlSet = (el.htmlSet || 0) + 1; el.children = []; } });
    return el;
  }
  html.replace(/<(\w+)[^>]*id="([^"]+)"[^>]*>/g, (m, tag, id) => { els[id] = mkEl(tag, id); const c = /class="([^"]+)"/.exec(m); if (c) c[1].split(' ').forEach((k) => els[id].classList.add(k)); if (/style="display:none/.test(m)) els[id].style.display = 'none'; });
  const fbm = mkFb(name);
  let loads = 0;
  const win = { innerWidth: 390, innerHeight: 844, devicePixelRatio: 2, location: { search: search || '' }, localStorage: (() => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; })(), addEventListener: noop, requestAnimationFrame: noop, AudioContext: null, __RANK_MOCK__: async () => { loads++; return fbm; } };
  const doc = { getElementById: (id) => els[id], querySelector: () => null, querySelectorAll: () => [], createElement: (t) => (t === 'canvas' ? mkCanvas() : mkEl(t, '')), documentElement: { style: { setProperty: noop }, classList: mkCls() }, addEventListener: noop, hidden: false, readyState: 'complete' };
  win.document = doc;
  const ctx = { window: win, document: doc, location: win.location, Math, console, crypto: globalThis.crypto, TextEncoder, Promise, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: noop, performance: { now: () => 0 }, Date };
  vm.createContext(ctx);
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  for (const s of scripts) vm.runInContext(fs.readFileSync(path.join(ROOT, s), 'utf8'), ctx, { filename: s });
  vm.runInContext(/<script>\s*([\s\S]*?)<\/script>/.exec(html)[1], ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/rank.js'), 'utf8').replace(/^const SEASON = (\d+);/m, 'const SEASON = ' + (process.env.SEASON || '$1') + ';'), ctx, { filename: 'rank.js' });
  return { els, win, G: win.TD.G, Rk: win.TD.Rank, RV: win.TD.RankView, loads: () => loads, fbm };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms || 5));
(async () => {
  const S = process.env.SEARCH || '';
  const dreamy = /dreamy/.test(S);
  // 1) 読めないルール（貼る前）：ボタンは出ない・登録欄も出ない
  readable = false;
  { const P = makePage('old', S); await wait(20); ok(P.els['btn-rank'].style.display === 'none', 'old rules: ranking button stays hidden'); await P.Rk.offer('busy', 9000, {}); await wait(10); ok(P.els['rank-reg'].style.display === 'none', 'old rules: no register box'); }
  readable = true;
  // 2) 最初の5件：猫種・重ならない・誰が見ても同じ・シーズンで変わる
  const P = makePage('a', S), Q = makePage('b', S);
  await wait(20);
  ok(P.els['btn-rank'].style.display !== 'none', 'rules OK: ranking button shown');
  const shop = dreamy ? 'dreamy' : 'lilly';
  const d1 = P.RV.defaults(1, shop, 'busy'), d1b = Q.RV.defaults(1, shop, 'busy'), d2 = P.RV.defaults(2, shop, 'busy');
  ok(JSON.stringify(d1) === JSON.stringify(d1b), 'default rows same for everyone');
  ok(d1.map((r) => r.n).join() !== d2.map((r) => r.n).join(), 'default names change by season');
  ok(new Set(d1.map((r) => r.n)).size === 5 && d1.every((r) => P.RV.CATS.indexOf(r.n) >= 0 && r.n.length <= 6), 'default names are 5 different cat breeds (<=6)');
  ok(d1.every((r) => r.d === ''), 'default rows have no date');
  console.log('  busy defaults', d1.map((r) => r.n + ' ' + r.s).join(' / '));
  ['easy', 'vsEasy', 'vsHard'].forEach((m) => console.log('  ' + m + ' defaults', P.RV.defaults(1, shop, m).map((r) => r.s).join(' / ')));
  ok(P.RV.DOGS.every((n) => n.length <= 6) && P.RV.CATS.every((n) => n.length <= 6), 'all breed names <= 6');
  // 3) 5位以内なら登録欄（初期値は犬種）。長い名前・タグっぽい文字は6文字に切って文字のまま
  P.G.state().M = { vs: false };
  await P.Rk.offer('busy', 4500, { g: 30, o: 10, f: 2, x: 3, k: 6, c: 2, b: 0 }); await wait(20);
  ok(P.els['rank-reg'].style.display !== 'none' && /2位/.test(P.els['rank-reg-msg'].textContent), 'busy 4500 -> register box, 2位: ' + P.els['rank-reg-msg'].textContent);
  ok(P.RV.DOGS.indexOf(P.els['rank-name'].value) >= 0, 'name box prefilled with a dog breed: ' + P.els['rank-name'].value);
  P.els['rank-name'].value = '<img src=x onerror=1>';
  P.els['rank-name'].fire('keydown', { key: 'Enter', preventDefault() {} }); await wait(30);
  ok(!(store.rank && store.rank.s1 && store.rank.s1[shop + '_busy']), 'Enter key does not register (button only)');
  P.els['rank-send'].fire('click'); await wait(30);
  const board = store.rank && store.rank.s1 && store.rank.s1[shop + '_busy'];
  const keys = Object.keys(board || {});
  ok(keys.length === 1 && /^[A-Za-z0-9]{20}$/.test(keys[0]), 'saved once with random 20-char key');
  const e = board[keys[0]];
  ok(JSON.stringify(Object.keys(e).sort()) === '["d","n","s","st"]', 'only n,s,d,st saved (no uid, no time)');
  ok(e.n === '<img s' && /^\d{4}-\d{2}-\d{2}$/.test(e.d) && e.s === 4500, 'name cut to 6, JST date only: ' + JSON.stringify(e));
  ok(!JSON.stringify(store).includes('uid'), 'no uid anywhere in database');
  ok(/「<img s」で登録しました/.test(P.els['rank-reg-msg'].textContent) && !P.els['rank-reg-msg'].htmlSet, 'done message uses textContent');
  // 4) 5位に入らない点数は出ない
  await P.Rk.offer('busy', 500, { g: 1, o: 0, f: 0, x: 0, k: 0, c: 0 }); await wait(20);
  ok(P.els['rank-reg'].style.display === 'none', 'busy 500 -> no register box');
  // 5) ふたり同時に登録しても両方残る
  await P.Rk.offer('easy', 3000, { g: 20, o: 5, f: 1, x: 1, k: 4, c: 1 }); await Q.Rk.offer('easy', 3100, { g: 21, o: 5, f: 1, x: 1, k: 4, c: 1 }); await wait(20);
  P.els['rank-send'].fire('click'); Q.els['rank-send'].fire('click'); await wait(40);
  ok(Object.keys(store.rank.s1[shop + '_easy'] || {}).length === 2, 'two simultaneous saves both kept');
  // 6) ルールで止まるもの：上書き・消す・余分な項目・長すぎる名前・ログインなし
  const k0 = keys[0], set = P.fbm.D.set, ref = (p) => ({ path: p });
  const tries = [
    ['overwrite', 'rank/s1/' + shop + '_busy/' + k0, { n: 'x', s: 99999, d: '2026-12-25', st: { g: 0, o: 0, f: 0, x: 0, k: 0, c: 0 } }],
    ['delete', 'rank/s1/' + shop + '_busy/' + k0, null],
    ['extra field', 'rank/s1/' + shop + '_busy/AAAAAAAAAAAAAAAAAAAA', { n: 'x', s: 10, d: '2026-12-25', st: { g: 0, o: 0, f: 0, x: 0, k: 0, c: 0 }, t: 1 }],
    ['long name', 'rank/s1/' + shop + '_busy/BBBBBBBBBBBBBBBBBBBB', { n: '1234567', s: 10, d: '2026-12-25', st: { g: 0, o: 0, f: 0, x: 0, k: 0, c: 0 } }],
    ['time in date', 'rank/s1/' + shop + '_busy/CCCCCCCCCCCCCCCCCCCC', { n: 'x', s: 10, d: '2026-12-25T10:00', st: { g: 0, o: 0, f: 0, x: 0, k: 0, c: 0 } }],
    ['bad board', 'rank/s1/other_busy/DDDDDDDDDDDDDDDDDDDD', { n: 'x', s: 10, d: '2026-12-25', st: { g: 0, o: 0, f: 0, x: 0, k: 0, c: 0 } }],
    ['score too big', 'rank/s1/' + shop + '_busy/EEEEEEEEEEEEEEEEEEEE', { n: 'x', s: 100000, d: '2026-12-25', st: { g: 0, o: 0, f: 0, x: 0, k: 0, c: 0 } }]
  ];
  for (const [nm, p, v] of tries) { let threw = false; try { await set(ref(p), v); } catch (er) { threw = true; } ok(threw, 'rules block: ' + nm); }
  // 7) ランキングの画面：本物と最初の5件がまざって上から5件。自分の記録に印。伝票
  P.Rk.open(shop, 'busy'); await wait(30);
  const v = P.Rk._view;
  ok(v.rows.length === 5 && v.rows[1].s === 4500 && v.rows[1].me && v.sel === -1 && P.els['rank-slip'].style.display === 'none', 'panel: merged top5, my row marked, slip closed until a row is tapped');
  ok(P.els['rank-shops'].children.length === 2, 'shop tabs on every URL (' + P.els['rank-shops'].children.length + ')');
  ok(P.els['rank-modes'].children.length === 5, '5 mode tabs (with 戦国時代)');
  ok(P.els['rank-prev'].style.display === 'none', 'season 1: no previous-season button');
  const tapRow = (X, i) => { const cv = X.els['rank-cv'], rc = cv.getBoundingClientRect ? cv.getBoundingClientRect() : { top: 0, width: 250 }; cv.fire('click', { clientY: (rc.top || 0) + (22 + 30 * i + 12) * ((rc.width || 250) / 250) }); };
  tapRow(P, 1); await wait(5);
  ok(v.sel === 1 && (P.els['rank-cv'].texts || []).indexOf('<img s') >= 0 && P.els['rank-slip'].style.display !== 'none', 'tap a row: name drawn on canvas; slip shown');
  P.Rk.open(shop, 'busy'); tapRow(P, 2); const selWhileLoading = v.sel; await wait(30);
  ok(selWhileLoading === 2 && v.sel === -1 && P.els['rank-slip'].style.display === 'none', 'slip opened on the loading placeholder closes when the real board arrives');
  P.Rk.open(shop, 'easy'); await wait(30); ok(v.sel === -1 && P.els['rank-slip'].style.display === 'none', 'switching board: slip stays closed');
  // 7b) 戦国時代：ルールを貼りかえる前は、登録欄が出ず表は「読みこめません」。ほかの表はそのまま。貼りかえたら登録できて順位 p も残る
  { const before = denied.length;
    await P.Rk.offer('sengoku', 9000, { g: 50, o: 10, f: 3, x: 4, k: 5, c: 2, b: 0, j: 6, r: 8800, w: 1, p: 1 }); await wait(20);
    ok(P.els['rank-reg'].style.display === 'none' && denied.length === before, 'sengoku before new rules: no register box, nothing written');
    P.Rk.open(shop, 'sengoku'); await wait(30);
    ok(/読みこめません/.test(P.els['rank-msg'].textContent) && v.rows.length === 5 && v.rows.every((r) => r.dflt && r.st.p >= 2), 'sengoku before new rules: cat rows shown with a message: ' + P.els['rank-msg'].textContent);
    P.Rk.open(shop, 'busy'); await wait(30); ok(v.rows.some((r) => r.s === 4500), 'other boards still work');
    rulesNew = true;
    await P.Rk.offer('sengoku', 9000, { g: 50, o: 10, f: 3, x: 4, k: 5, c: 2, b: 0, j: 6, r: 8800, w: 1, p: 1 }); await wait(20);
    ok(P.els['rank-reg'].style.display !== 'none', 'sengoku after new rules: register box');
    P.els['rank-send'].fire('click'); await wait(30);
    const sb = store.rank.s1[shop + '_sengoku'] || {}, se = sb[Object.keys(sb)[0]] || {};
    ok(Object.keys(sb).length === 1 && se.st && se.st.p === 1 && se.st.r === 8800, 'sengoku record saved with rank p: ' + JSON.stringify(se.st));
    P.Rk.open(shop, 'sengoku'); await wait(30); ok(v.rows[0].s === 9000 && v.rows[0].me, 'sengoku board shows the new record on top');
    tapRow(P, 0); await wait(5); ok(P.els['rank-slip'].style.display !== 'none', 'sengoku slip opens on tap'); }
  // 8) つながらないとき：登録欄は出ず、ゲームはそのまま
  online = false;
  { const X = makePage('c', S); await wait(20); ok(X.els['btn-rank'].style.display === 'none', 'offline: button hidden (probe still waiting)'); }
  await P.Rk.offer('busy', 9999, {}); await wait(20);
  ok(P.els['rank-reg'].style.display === 'none', 'offline: no register box, nothing waits');
  online = true;
  // 9) シーズン2：前シーズンのボタンが出て、前は見るだけ
  process.env.SEASON = '2';
  { const X = makePage('d', S); await wait(20); X.Rk.open(shop, 'busy'); await wait(20); ok(X.els['rank-prev'].style.display !== 'none' && X.els['rank-prev'].textContent === '前シーズン', 'season 2: previous-season button');
    X.els['rank-prev'].fire('click'); await wait(20); ok(X.Rk._view.season === 1 && X.Rk._view.rows.some((r) => r.s === 4500) && /見るだけ/.test(X.els['rank-season'].textContent), 'previous season shows season-1 rows, view only');
    await X.Rk.offer('busy', 4800, { g: 1, o: 0, f: 0, x: 0, k: 0, c: 0 }); await wait(20); X.els['rank-send'].fire('click'); await wait(30);
    ok(Object.keys(store.rank.s2 || {}).length === 1 && !Object.keys(store.rank.s1[shop + '_busy']).some((k) => store.rank.s1[shop + '_busy'][k].s === 4800), 'new records go to the current season only'); }
  delete process.env.SEASON;
  // 10) ゲームの結果画面からつながる（あいことば対戦では出さない）
  { const X = makePage('e', S); await wait(20); const calls = []; X.win.TD.Rank.offer = (m, s, st) => { calls.push([m, s, st]); };
    X.G.start('easy'); for (let f = 0; f < 60 * 140; f++) X.G.step(1 / 60); await wait(10);
    ok(calls.length === 1 && calls[0][0] === 'easy' && typeof calls[0][2].g === 'number' && 'c' in calls[0][2], 'result screen calls offer once with stats: ' + JSON.stringify(calls[0] && calls[0][2]));
    X.G.toTitle(); X.G.start('sengoku'); for (let f = 0; f < 60 * 190; f++) X.G.step(1 / 60); await wait(10);
    const c2 = calls[1];
    ok(calls.length === 2 && c2[0] === 'sengoku' && c2[2].p >= 1 && c2[2].p <= 6 && typeof c2[2].r === 'number', 'sengoku result calls offer with rank p: ' + JSON.stringify(c2 && c2[2])); }
  ok(denied.every((d) => tries.length), 'denied list: ' + denied.length);
  ok(REAL_SEASON === 3, 'js/rank.js is season 3');
  console.log(fails ? 'FAILED ' + fails : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
