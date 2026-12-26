// rank.js : みんなのスコアランキング（5モード〔2026-12-26 戦国時代を追加〕 × リリロゼ・どりちゅみ。Firebase の rank/ に保存）
// ・時刻は残さない：日付（日本時間）だけ。キーは乱数（push ID は時刻入りなので使わない）。サーバー時刻の欄もなし
// ・人をたどれるものは書かない（uid も書かない。書くときに匿名ログインするだけ）
// ・名前は canvas の文字として描く（HTML にしない）
// ・つながらない・ルールがまだのときは、ランキングだけ出ない（ゲームはそのまま）
//
// シーズン：スコアの出かたが変わる直し（点数・制限時間・注文の出かた・判定など）を入れたら SEASON を1つ上げる。
//   見た目だけの直しでは上げない。画面からは今のシーズンと1つ前だけ見られる（前は見るだけ）。ルールの貼り替えはいらない
const SEASON = 4;   // 4：2026-12-26 華金・戦国時代のカード6枚、ブランデーのごほうび、失敗3回でベル。3：2026-12-25 夜 対決やさしめ・あいことば平日をひとりの平日にそろえた、クレーンの成功演出（2：テンポ改善）
const $ = (id) => document.getElementById(id);
const V = '10.12.2';
const firebaseConfig = {
  apiKey: 'AIzaSyBKJ7De9RIjeI_AOaFmSj8xCxKnPkos2dw',
  authDomain: 'erii-chan-games.firebaseapp.com',
  databaseURL: 'https://erii-chan-games-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'erii-chan-games',
  storageBucket: 'erii-chan-games.firebasestorage.app',
  messagingSenderId: '334651187004',
  appId: '1:334651187004:web:448a414704235e84fc0839'
};
const TD = () => window.TD;
const RV = () => window.TD.RankView;
const dreamyUrl = true;   // どりちゅみの表も、普段のアドレスから見られる（2026-12-25〜。トップではるなさんを選べるようになったので）
const curShop = () => (TD().T && TD().T.ui === 'dreamy' ? 'dreamy' : 'lilly');
let fb = null, ready = false, myKeys = new Set();
const view = { season: SEASON, shop: 'lilly', mode: 'easy', sel: -1, rows: [], gen: 0 };

async function load() {
  if (fb) return fb;
  if (window.__RANK_MOCK__) { fb = await window.__RANK_MOCK__(); return fb; }   // テスト用のにせ Firebase
  const [app, auth, db] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`)
  ]);
  const a = app.getApps().length ? app.getApp() : app.initializeApp(firebaseConfig);   // あいことば対戦と同じアプリを使う
  fb = { auth: auth.getAuth(a), A: auth, db: db.getDatabase(a), D: db };
  return fb;
}
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
const boardPath = (season, shop, mode) => `rank/s${season}/${shop}_${mode}`;
const NUM_KEYS = ['g', 'o', 'f', 'x', 'k', 'c', 'b', 'j', 'r', 'w', 'p'];   // p：戦国時代の順位（1〜6）
// 読んだ記録をそのまま信じない（形がおかしいものは捨てる）
function clean(k, v) {
  if (!v || typeof v !== 'object' || typeof v.n !== 'string' || typeof v.s !== 'number' || !isFinite(v.s)) return null;
  const n = v.n.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, '').slice(0, 6);
  if (!n) return null;
  const st = {};
  if (v.st && typeof v.st === 'object') NUM_KEYS.forEach((f) => { if (typeof v.st[f] === 'number' && isFinite(v.st[f])) st[f] = Math.round(v.st[f]); });
  return { k, n, s: Math.round(v.s), d: typeof v.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.d) ? v.d : '', st, me: myKeys.has(k) };
}
async function topReal(season, shop, mode) {
  await load();
  const q = fb.D.query(fb.D.ref(fb.db, boardPath(season, shop, mode)), fb.D.orderByChild('s'), fb.D.limitToLast(5));
  const snap = await timeout(fb.D.get(q), 8000);
  const v = (snap && snap.val()) || {};
  return Object.keys(v).map((k) => clean(k, v[k])).filter(Boolean);
}
async function rowsOf(season, shop, mode) { return RV().merge(await topReal(season, shop, mode), RV().defaults(season, shop, mode)); }
function randKey() { const a = new Uint8Array(20), c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; crypto.getRandomValues(a); return Array.from(a, (b) => c[b % 62]).join(''); }
function jstDate() { return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10); }
async function submit(shop, mode, entry) {
  await load();
  if (!fb.auth.currentUser) await timeout(fb.A.signInAnonymously(fb.auth), 8000);
  const key = randKey();
  await timeout(fb.D.set(fb.D.ref(fb.db, boardPath(SEASON, shop, mode) + '/' + key), entry), 8000);
  myKeys.add(key);
  return key;
}

// ---------------- 結果画面：5位以内なら名前を入れて登録 ----------------
let offerGen = 0, pending = null;
function hideReg() { offerGen++; pending = null; const r = $('rank-reg'); if (r) r.style.display = 'none'; }
async function offer(mode, score, st) {
  hideReg();
  if (!ready || RV().MODES.indexOf(mode) < 0 || !(score > 0)) return;
  const gen = offerGen, shop = curShop();
  let rows;
  try { rows = await rowsOf(SEASON, shop, mode); } catch (e) { return; }
  if (gen !== offerGen || !RV().qualifies(rows, score)) return;
  const place = RV().placeOf(rows, score);
  pending = { shop, mode, score, st, place };
  $('rank-reg-msg').textContent = 'ランキング ' + place + '位に入りました！名前を登録できます（6文字まで）';
  const inp = $('rank-name'); inp.value = RV().randomDog(); inp.disabled = false;
  $('rank-send').disabled = false; $('rank-send').style.display = ''; inp.style.display = '';
  $('rank-see').style.display = 'none';
  $('rank-reg').style.display = '';
}
async function send() {
  if (!pending) return;
  const p = pending, gen = offerGen, btn = $('rank-send'), inp = $('rank-name');
  btn.disabled = true; inp.disabled = true;
  const name = RV().cleanName(inp.value);
  const st = {};
  Object.keys(p.st || {}).forEach((f) => { if (NUM_KEYS.indexOf(f) >= 0 && typeof p.st[f] === 'number') st[f] = Math.max(f === 'w' ? -1 : 0, Math.min(f === 'r' ? 99999 : (f === 'w' ? 1 : (f === 'p' ? 6 : 999)), Math.round(p.st[f]))); });
  try {
    await submit(p.shop, p.mode, { n: name, s: Math.min(99999, Math.round(p.score)), d: jstDate(), st });
  } catch (e) {
    if (gen === offerGen) hideReg();   // 登録できないときは静かに引っこめる
    return;
  }
  if (gen !== offerGen) return;
  pending = null;
  $('rank-reg-msg').textContent = '「' + name + '」で登録しました';   // textContent なので名前は文字のまま
  btn.style.display = 'none'; inp.style.display = 'none';
  const see = $('rank-see'); see.style.display = '';
  see.onclick = () => openPanel(p.shop, p.mode);
}

// ---------------- ランキングの画面 ----------------
function sizeCanvas(cv, w, h) { const k = Math.min(3, Math.max(1, window.devicePixelRatio || 1)); cv.width = Math.round(w * k); cv.height = Math.round(h * k); cv.style.width = w + 'px'; cv.style.height = h + 'px'; return k; }
function tabs(box, list, cur, onPick) {
  box.textContent = '';
  list.forEach(([id, label]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'rank-tab' + (id === cur ? ' sel' : ''); b.textContent = label;
    b.addEventListener('click', () => onPick(id)); box.appendChild(b);
  });
}
function drawAll() {
  const R = RV(), cv = $('rank-cv'), sl = $('rank-slip');
  R.drawList(cv, view.rows, view.sel, view.shop === 'dreamy', sizeCanvas(cv, 250, R.LIST_TOP + 5 * R.LIST_ROW + 2));
  const r = view.rows[view.sel];
  if (r) { sl.style.display = ''; R.drawSlip(sl, r, { shop: view.shop, mode: view.mode, place: view.sel + 1 }, sizeCanvas(sl, 230, R.slipHeight(r))); }
  else sl.style.display = 'none';
}
async function refresh() {
  const gen = ++view.gen, R = RV();
  if (dreamyUrl) tabs($('rank-shops'), [['lilly', R.SHOP_NAME.lilly], ['dreamy', R.SHOP_NAME.dreamy]], view.shop, (id) => { view.shop = id; view.sel = -1; refresh(); });
  tabs($('rank-modes'), R.MODES.map((m) => [m, R.MODE_NAME[m]]), view.mode, (id) => { view.mode = id; view.sel = -1; refresh(); });
  $('rank-season').textContent = 'シーズン' + view.season + (view.season < SEASON ? '（前シーズン・見るだけ）' : '');
  const pv = $('rank-prev');
  pv.style.display = SEASON > 1 ? '' : 'none';
  pv.textContent = view.season < SEASON ? '今シーズン' : '前シーズン';
  $('rank-msg').textContent = '読みこみ中…';
  view.rows = R.defaults(view.season, view.shop, view.mode); drawAll();
  try { const rows = await rowsOf(view.season, view.shop, view.mode); if (gen !== view.gen) return; view.rows = rows; view.sel = -1; $('rank-msg').textContent = '順位をタップすると伝票が見られます'; }
  catch (e) { if (gen !== view.gen) return; $('rank-msg').textContent = 'いまは読みこめませんでした'; }
  // 伝票は順位をタップしたときだけ出す（自分の行は目印だけ）。読みこみ中の仮の表で開いた伝票は、本物の表に差し替えたら閉じる（上で sel=-1）
  drawAll();
}
function openPanel(shop, mode) {
  view.shop = dreamyUrl ? (shop || curShop()) : 'lilly'; view.mode = mode || 'easy'; view.season = SEASON; view.sel = -1;
  $('rank').style.display = 'flex';
  refresh();
}
function closePanel() { $('rank').style.display = 'none'; view.gen++; }

function init() {
  const b = $('btn-rank'); if (!b) return;
  b.addEventListener('click', () => openPanel(curShop(), 'easy'));
  $('rank-close').addEventListener('click', closePanel);
  $('rank-prev').addEventListener('click', () => { view.season = view.season < SEASON ? SEASON : SEASON - 1; view.sel = -1; refresh(); });
  $('rank-cv').addEventListener('click', (e) => {
    const r = $('rank-cv').getBoundingClientRect(), i = RV().rowAt((e.clientY - r.top) * (250 / Math.max(1, r.width)));
    if (i >= 0 && view.rows[i]) { view.sel = view.sel === i ? -1 : i; drawAll(); }
  });
  $('rank-send').addEventListener('click', send);
  // エンターでは登録しない（パソコンで日本語の変換を確定したときに登録されてしまうので、ボタンだけ）
  // ためしに読んでみて、読めたらランキングのボタンを出す（ルールがまだ・つながらないなら出さない）
  setTimeout(async () => {
    try { await topReal(SEASON, 'lilly', 'easy'); ready = true; b.style.display = ''; } catch (e) { ready = false; }
  }, window.__RANK_MOCK__ ? 0 : 2500);
}
window.TD.Rank = { offer, hideReg, open: openPanel, _view: view, _season: SEASON, _ready: () => ready };
init();
