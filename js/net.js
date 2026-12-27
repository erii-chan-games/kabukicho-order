// あいことば対戦：2台が同じあいことばの部屋に入り、CPU対戦と同じルールで点数を競う
// 部屋を先に作った人（ホスト）が平日か華金を選んで「はじめる」。ひとり営業・CPU対戦・ベストスコアには関わらない
// Firebase のルール：rooms/$room/players/$uid は本人だけが書ける、rooms/$room/events/$eid は1回きりで from=自分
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
const SYNC_MS = 400;   // 自分のようすを書く間かく
// 2〜6人で遊べる（2026-12-25から普段のアドレスもこれ。?multi・?online つきのアドレスも同じ部屋に入る）
const MULTI = true;
const MAX = MULTI ? 6 : 2;
const LABELS = ['A', 'B', 'C', 'D', 'E'];
const OLD4 = 'lilly-roserium-4:';   // 4人までだった前の試し版の部屋（まざらないように6人版は別の部屋）
const OLD2 = 'lilly-roserium:';     // 2人までだった前の版の部屋
let parts = null, gone = new Set(), freshJoin = false, oldMsg = '';   // parts：いまの試合に出ている人（自分もふくむ）、gone：試合のとちゅうで抜けた人
let fb = null, me = null, room = null, offs = [], offset = 0;
let joining = false, joinGen = 0;   // 「入る」の二度押しで監視が2つ付かないように
const seenEv = new Set();   // 同じ合図を2回読まない
let mjLove = false;   // 麻雀大好きモード（ホストが決める）
const HC_H = '1bdb17d0617d7aedc710b772a423406e20b21d5375a1948f36126597cd587c31';
let hcOn = false, hcVal = 0;
async function hcCheck() {
  try {
    const ks = String((window.location && window.location.search) || '').replace(/^\?/, '').split('&').map((q) => q.split('=')[0]).filter(Boolean);
    for (const k of ks) {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('tk-hc:' + k));
      if (Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('') === HC_H) { hcOn = true; hcUi(); refreshLobby(); return; }
    }
  } catch (e) {}
}
function hcUi() {
  if ($('net-hc') || !document.createElement) return;
  const row = document.createElement('div'); row.id = 'net-hc'; row.className = 'diffs'; row.style.display = 'none';
  const mk = (id, t) => { const b = document.createElement('button'); b.id = id; b.type = 'button'; b.className = 'diff vs'; b.textContent = t; return b; };
  const m = mk('net-hc-m', '−'), v = document.createElement('span'), pl = mk('net-hc-p', '＋');
  v.id = 'net-hc-v'; v.className = 'net-status'; v.style.minWidth = '4em'; v.style.alignSelf = 'center';
  row.appendChild(m); row.appendChild(v); row.appendChild(pl);
  const st = $('net-start'); if (st && st.parentNode && st.parentNode.insertBefore) st.parentNode.insertBefore(row, st); else return;
  const set = (d) => { hcVal = Math.max(0, Math.min(11, hcVal + d)); hcShow(); if (fb && room && me) fb.D.update(R(`players/${me}`), { hc: hcVal }).catch(() => {}); };
  m.addEventListener('click', () => set(-1)); pl.addEventListener('click', () => set(1));
}
function hcShow() {
  const row = $('net-hc'); if (!row) return;
  row.style.display = hcOn && room ? '' : 'none';
  const v = $('net-hc-v'); if (v) v.textContent = (hcVal + 1) + '月';
}
// はじめるときの値：部屋のだれかが決めた値（いちばん大きい値）
function hcPick(ids) { let h = 0; ids.forEach((k) => { const v = Math.floor(+(players[k] && players[k].hc) || 0); if (v > h) h = v; }); return Math.min(11, h); }
let players = {}, host = false, peer = null, mode = 'onBusy', match = null, timer = null, peerSeen = false;
const G = () => window.TD && window.TD.G;
// プレイヤー名：6文字まで。初期値は犬種、自分で書きかえた名前だけをこの端末に保存して次からの初期値に。入室したら変えられない
const NAME_KEY = 'eto_netname';
let myName = '', nameDefault = '';
const RVw = () => window.TD && window.TD.RankView;
function savedName() { try { return window.localStorage.getItem(NAME_KEY) || ''; } catch (e) { return ''; } }
function randomDog() { const r = RVw(); return r && r.randomDog ? r.randomDog() : 'チワワ'; }
function fillName() { if (room || joining) return; nameDefault = savedName() || randomDog(); $('net-name').value = nameDefault; }
// ほかの人から届いた名前の整え（前の版のページの人は名前なし → null で「ライバル店A」の表示）
function peerName(v) {
  if (typeof v !== 'string') return null;
  let s = v.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, '').trim();
  if (s.length > 6) s = s.slice(0, 6);
  if (/[\ud800-\udbff]$/.test(s)) s = s.slice(0, -1);
  return s || null;
}
// 同じ名前の人がいたら、部屋に入った順に A・B… を添えて見分ける（自分もふくめて。どの端末でも同じ並びになる）
function nameMap(ids) {
  const raw = {}, cnt = {}, seen = {}, out = {};
  ids.forEach((k) => { raw[k] = peerName(players[k] && players[k].nm); if (raw[k]) cnt[raw[k]] = (cnt[raw[k]] || 0) + 1; });
  ids.forEach((k) => { const n = raw[k]; if (!n) { out[k] = null; return; } if (cnt[n] < 2) { out[k] = n; return; } seen[n] = (seen[n] || 0) + 1; out[k] = (n.length > 5 ? n.slice(0, 5) : n) + 'ABCDEF'[seen[n] - 1]; });
  return out;
}
const status = (s) => { $('net-status').textContent = s; };
const log = (s) => { $('net-log').textContent = s; };
const nowS = () => Date.now() + offset;   // サーバーの時計にあわせた今
async function load() {
  if (fb) return fb;
  if (window.__NET_MOCK__) { fb = await window.__NET_MOCK__(); return fb; }   // テスト用のにせ Firebase
  const [app, auth, db] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`)
  ]);
  const a = app.getApps().length ? app.getApp() : app.initializeApp(firebaseConfig);   // ランキングと同じアプリを使う
  fb = { auth: auth.getAuth(a), A: auth, db: db.getDatabase(a), D: db };
  return fb;
}
async function roomHash(prefix, word) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(prefix + word.trim()));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
// 前の版（2人まで・4人まで）のページを開いたままの人が、同じあいことばで待っていないか一度だけ見る（いれば「読み込み直してもらって」と出す）
async function peekOld4(word, gen) {
  let total = 0;
  for (const pre of [OLD2, OLD4]) {
    try {
      const h = await roomHash(pre, word); if (gen !== joinGen) return;
      const n = await new Promise((res) => {
        let done = false;
        const off = fb.D.onValue(fb.D.ref(fb.db, `rooms/${h}/players`), (snap) => { if (done) return; done = true; try { off(); } catch (e) {} res(Object.keys(snap.val() || {}).length); }, () => { if (!done) { done = true; res(0); } });
        setTimeout(() => { if (!done) { done = true; try { off(); } catch (e) {} res(0); } }, 4000);   // 返事がなければ0人あつかい
      });
      total += n;
    } catch (e) {}
  }
  if (total && gen === joinGen) { oldMsg = '前の版の画面のまま待っている人が' + total + '人います。その人にページを読み込み直してもらってください'; log(oldMsg); }
}
async function roomName(word) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode((MULTI ? 'lilly-roserium-6:' : 'lilly-roserium:') + word.trim()));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');   // 64けたの16進
}
const why = (e) => String((e && (e.code || e.message)) || e);
const R = (path) => fb.D.ref(fb.db, `rooms/${room}/${path}`);
function send(ev) {
  if (!fb || !room) return Promise.resolve();
  return fb.D.push(R('events'), Object.assign({ from: me, at: fb.D.serverTimestamp() }, ev)).catch((e) => log('送れませんでした：' + why(e)));
}
function inGame() { const g = G(); return !!(g && g.isOnline && g.isOnline()); }
function startSync() {
  stopSync();
  timer = setInterval(() => {
    if (!fb || !room || !match) return;
    const g = G(); if (!g || !g.netState) return;
    fb.D.update(R(`players/${me}`), { m: match, st: g.netState() }).catch(() => {});
  }, SYNC_MS);
}
function stopSync() { if (timer) { clearInterval(timer); timer = null; } }
// 再戦：前の試合に出ていて、まだ結果画面にいる人（「もういちど」を押していない人）。前の版のページの人（v がない）と、あとから入った人（m がない）は待たない
function waitingFor(order) {
  return order.filter((k) => k !== me && players[k] && players[k].v >= 2 && players[k].m && players[k].ag !== players[k].m);
}
function refreshLobbyMulti() {
  const ids = Object.keys(players);
  const order = ids.slice().sort((a, b) => ((players[a].at || 0) - (players[b].at || 0)) || (a < b ? -1 : 1));
  const others = order.filter((k) => k !== me);
  host = order[0] === me;
  if (!room) { $('net-start').style.display = 'none'; $('net-start').disabled = true; $('net-host').style.display = 'none'; $('net-mj').style.display = 'none'; return; }
  // 入ったばかりのときだけ：満員か、試合中なら入れない
  if (freshJoin && players[me]) {
    freshJoin = false;
    const busy = others.some((k) => players[k].st && (players[k].st.md === 'play' || players[k].st.md === 'count'));
    if (order.indexOf(me) >= MAX || busy) {
      const msg = busy ? 'いま試合中です。終わってから入ってください' : '満員です（6人まで）。別のあいことばで入ってください';
      leave().then(() => { status(msg); }); return;
    }
  }
  // 試合中：抜けた人を知らせる
  if (parts && match) {
    parts.filter((k) => k !== me && !players[k] && !gone.has(k)).forEach((k) => { gone.add(k); const g = G(); if (g && g.netLeftOne) g.netLeftOne(k); });
    const map = {}; parts.forEach((k) => { if (k !== me && players[k] && players[k].m === match && players[k].st) map[k] = players[k].st; });
    const g = G(); if (g && g.netPeers) g.netPeers(map);
    if (parts.every((k) => k === me || gone.has(k)) && !inGame()) { match = null; parts = null; }
  }
  const room4 = order.slice(0, MAX), n = room4.length, enough = n >= 2, waitN = waitingFor(room4).length;
  if (others.length && !match) log(oldMsg);   // 前の版で待っている人の知らせだけは残す
  $('net-host').style.display = host && enough ? '' : 'none';
  $('net-start').style.display = host ? '' : 'none';
  $('net-start').disabled = !(host && enough && !waitN);   // 結果画面を見ている人がいるあいだは押せない
  if (!enough) { status('入りました。ほかの人を待っています…（2〜6人で遊べます）'); $('net-peer').textContent = ''; $('net-mode').textContent = ''; $('net-mj').style.display = 'none'; return; }
  status('つながった！');
  { const nm = nameMap(room4), oth = room4.filter((q) => q !== me); const list = room4.map((k) => (nm[k] || (k === me ? 'あなた' : 'ライバル店' + LABELS[oth.indexOf(k)])) + (k === me && nm[k] ? '（あなた）' : '')), rows = [];
    for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2).join('・'));   // 名前の途中で折り返さないよう、2人ずつの行に
    $('net-peer').textContent = 'いま部屋に ' + n + '人（6人まで）\n' + rows.join('\n'); }
  $('net-mj').style.display = host ? '' : 'none';
  $('net-mj').textContent = '麻雀大好きモード：' + (mjLove ? 'オン' : 'オフ');
  $('net-mj').classList[mjLove ? 'add' : 'remove']('sel');
  if (host && waitN) $('net-mode').textContent = 'あと' + waitN + '人が結果画面を見ています。みんなが「もういちど」を押すと「はじめる」を押せます';
  else if (host) $('net-mode').textContent = n + '人・' + (mode === 'onEasy' ? '平日（2分半）' : '華金（3分）') + (mjLove ? '・麻雀大好きモード' : '') + 'で「はじめる」を押してください';
  else $('net-mode').textContent = (waitN ? '結果画面を見ている人を待っています（' + waitN + '人）' : '部屋を作った人が「はじめる」を押すのを待っています') + (players[order[0]] && players[order[0]].mj ? '（麻雀大好きモード）' : '');
}
function refreshLobby() {
  if (MULTI) { refreshLobbyMulti(); hcShow(); return; }
  const ids = Object.keys(players);
  const others = ids.filter((k) => k !== me);
  // ホスト＝いちばん先に入った人（同時なら番号の小さいほう）
  const order = ids.slice().sort((a, b) => ((players[a].at || 0) - (players[b].at || 0)) || (a < b ? -1 : 1));
  host = order[0] === me;
  const pid = others.length ? others.sort((a, b) => ((players[a].at || 0) - (players[b].at || 0)))[0] : null;
  if (peer && !pid && (match || inGame())) { const g = G(); if (g && g.netLeft) g.netLeft(); log('相手が退出しました'); match = null; }
  if (pid && pid !== peer && !match) log('');   // 新しい相手が来たら、前の「相手が退出しました」は消す
  peer = pid;
  if (pid) peerSeen = true;
  $('net-host').style.display = host && peer ? '' : 'none';
  $('net-start').style.display = host ? '' : 'none';
  $('net-start').disabled = !(host && peer);
  if (!room) return;
  if (!peer) { status('入りました。相手を待っています…'); $('net-peer').textContent = ''; $('net-mode').textContent = ''; $('net-mj').style.display = 'none'; return; }
  status('つながった！');
  $('net-peer').textContent = ids.length > 2 ? '部屋に ' + ids.length + '人います（2人で遊んでください）' : '相手：いる';
  $('net-mj').style.display = host ? '' : 'none';
  $('net-mj').textContent = '麻雀大好きモード：' + (mjLove ? 'オン' : 'オフ');
  $('net-mj').classList[mjLove ? 'add' : 'remove']('sel');
  if (host) $('net-mode').textContent = (mode === 'onEasy' ? '平日（2分半）' : '華金（3分）') + (mjLove ? '・麻雀大好きモード' : '') + 'で「はじめる」を押してください';
  else $('net-mode').textContent = '相手が「はじめる」を押すのを待っています' + (players[pid] && players[pid].mj ? '（麻雀大好きモード）' : '');
  // 試合中なら相手のようすを帯に出す
  if (peer && match && players[peer] && players[peer].m === match && players[peer].st) { const g = G(); if (g && g.netPeer) g.netPeer(players[peer].st); }
}
function setMode(m) {
  mode = m;
  $('net-easy').classList[m === 'onEasy' ? 'add' : 'remove']('sel');
  $('net-busy').classList[m === 'onBusy' ? 'add' : 'remove']('sel');
  refreshLobby();
}
function onEvent(snap) {
  if (snap.key) { if (seenEv.has(snap.key)) return; seenEv.add(snap.key); }
  const ev = snap.val() || {};
  const myAt = players[me] && players[me].at, cutoff = myAt ? myAt - 1000 : nowS() - 15000;
  if (!ev.at || ev.at < cutoff) return;   // 入る前の合図は読まない
  if (ev.type === 'start') {
    if (ev.mode !== 'onEasy' && ev.mode !== 'onBusy') return;
    if (MULTI) {   // 試合に出る人の名簿に自分がいなければ見送る
      if (!Array.isArray(ev.ps) || ev.ps.indexOf(me) < 0) return;
      const ps = ev.ps.slice(0, MAX); parts = ps; gone = new Set();
      const nm = nameMap(ps), g0 = G();
      if (g0) { g0.netMulti = ps.filter((k) => k !== me).map((k, i) => ({ id: k, label: LABELS[i], name: nm[k] })); g0.netMyName = nm[me] || myName || null; }
    }
    match = ev.id; log('');
    $('net').style.display = 'none';
    const g = G(); if (!g) return;
    try { window.TD.A.unlock(); } catch (e) {}
    g.mjLove = !!ev.mj;
    g.netHc = Math.max(0, Math.min(11, Math.floor(+ev.hc || 0)));
    g.start(ev.mode);
    startSync();
    return;
  }
  if (ev.from === me) return;
  if (ev.type === 'jam' && ev.m === match) {
    if (MULTI && (ev.to ? ev.to !== me : !(parts && parts.length <= 2))) return;   // 3〜6人：あて先が自分のときだけ受けとる（2人だけの試合なら、あて先のない妨害も受けとる）
    const g = G(); if (g && g.netJam) g.netJam(ev.menu, ev.from); return;
  }
}
async function leave(inJoin) {
  joinGen++; if (!inJoin) joining = false;
  stopSync();
  seenEv.clear();
  offs.forEach((f) => { try { f(); } catch (e) {} }); offs = [];
  if (fb && room && me) { try { await fb.D.remove(R(`players/${me}`)); } catch (e) {} }
  room = null; match = null; peer = null; players = {}; host = false; peerSeen = false; parts = null; gone = new Set(); freshJoin = false; oldMsg = '';  hcShow();
  { const g = G(); if (g) { g.netMulti = null; g.netMyName = null; } }
  $('net-name').disabled = false;
  mjLove = false; $('net-mj').style.display = 'none';
  $('net-start').disabled = true; $('net-peer').textContent = ''; $('net-mode').textContent = ''; $('net-host').style.display = 'none';
}
// まっさらに戻す（トップに戻ったとき・部屋の画面の「もどる」）：部屋から抜けて、あいことばも表示も最初の状態に
async function resetAll() {
  const p = leave();   // 表示はすぐまっさらにして、部屋から抜けるのはそのあと
  $('net-word').value = '';
  status('まだ入っていません'); log('');
  fillName();
  $('net-start').style.display = 'none';
  setMode('onBusy');
  await p;
}
async function join() {
  const word = $('net-word').value;
  if (word !== word.trim()) $('net-word').value = word.trim();   // 入力欄の表示を、実際に入る部屋のあいことばとそろえる
  if (!word.trim()) { status('あいことばを入れてください'); return; }
  if (joining) return;   // つないでいる途中にもう一度押されても無視
  { // 名前：空なら犬種。自分で書きかえた名前だけを保存（空にして入ったら保存も消す）
    const typed = $('net-name').value.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, '').trim();
    myName = peerName(typed) || randomDog();
    try { if (!typed) window.localStorage.removeItem(NAME_KEY); else if (typed !== nameDefault) window.localStorage.setItem(NAME_KEY, myName); } catch (e) {}
    $('net-name').value = myName; nameDefault = savedName() || myName;
  }
  joining = true;
  $('net-name').disabled = true;
  try { if (!composing && document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}   // スマホのキーボードを閉じる（変換中は閉じない）
  const gen = joinGen + 1;   // 下の leave でこの番号になる。とちゅうで「もどる」が押されると番号がずれる
  await leave(true);
  if (gen !== joinGen) return;
  status('つないでいます…');
  try {
    const { auth, A, db, D } = await load();
    if (!auth.currentUser) await A.signInAnonymously(auth);
    if (gen !== joinGen) return;   // とちゅうで「もどる」などが押された
    me = auth.currentUser.uid;
    const r = await roomName(word);
    if (gen !== joinGen) return;
    room = r;
    offs.push(D.onValue(D.ref(db, '.info/serverTimeOffset'), (s) => { offset = +s.val() || 0; }));
    const myRef = R(`players/${me}`);
    await D.onDisconnect(myRef).remove();
    if (gen !== joinGen) return;
    freshJoin = MULTI;
    $('net-name').disabled = true;
    await D.set(myRef, { on: true, at: D.serverTimestamp(), v: 2, nm: myName });   // nm：プレイヤー名   // v：再戦で「もういちど」を待つ版（前の版のページの人は待たない）
    if (gen !== joinGen) { D.remove(myRef).catch(() => {}); return; }   // 入ったとたんに「もどる」：すぐ抜ける
    if (hcOn && hcVal) D.update(myRef, { hc: hcVal }).catch(() => {});
    status('入りました。相手を待っています…');
    if (MULTI) peekOld4(word, gen);
    offs.push(D.onValue(R('players'), (snap) => { players = snap.val() || {}; refreshLobby(); }, (e) => status('読めませんでした：' + why(e))));
    offs.push(D.onChildAdded(R('events'), onEvent, (e) => log('合図を読めませんでした：' + why(e))));
  } catch (e) { if (gen === joinGen) { status('つなげませんでした：' + why(e)); $('net-name').disabled = false; } }
  finally { if (gen === joinGen) joining = false; }
}
// game.js から呼ばれるところ
function hook() {
  const g = G(); if (!g) return false;
  g.net = {
    send: (ev) => send(Object.assign({ m: match }, ev)),
    ended: () => {},   // 終わったあとも点数は書きつづける（相手の結果画面のため）
    again: () => {   // 結果画面の「もういちど」：部屋の画面へ。終わった試合を見終えたしるし（ag）を書く
      if (fb && room && me && match) { if (players[me]) players[me].ag = match; fb.D.update(R(`players/${me}`), { ag: match }).catch(() => {}); }
      $('net').style.display = 'flex'; refreshLobby();
    },
    leave: () => { resetAll(); }
  };
  return true;
}
if (!hook()) window.addEventListener('load', hook);
$('btn-net') && $('btn-net').addEventListener('click', () => { if (!room && !joining) { $('net-word').value = ''; status('まだ入っていません'); log(''); fillName(); } $('net').style.display = 'flex'; });
$('net-back').addEventListener('click', async () => { $('net').style.display = 'none'; await resetAll(); });
$('net-join').addEventListener('click', join);
// 日本語入力の変換を確定するEnterでは入らない（そこで入る・キーボードを閉じると、変換中の文字が二重に確定してしまう）
let composing = false, composedAt = -1e9;
$('net-word').addEventListener('compositionstart', () => { composing = true; });
$('net-word').addEventListener('compositionend', () => { composing = false; composedAt = Date.now(); });
$('net-word').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  if (composing || e.isComposing || e.keyCode === 229 || Date.now() - composedAt < 80) return;   // 変換の確定は入力にまかせる
  e.preventDefault(); join();
});
// 名前の欄の Enter：変換の確定ならそのまま、それ以外はあいことばの欄へ（ここでは入室しない）
let nComposing = false, nComposedAt = -1e9;
$('net-name').addEventListener('compositionstart', () => { nComposing = true; });
$('net-name').addEventListener('compositionend', () => { nComposing = false; nComposedAt = Date.now(); });
$('net-name').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  if (nComposing || e.isComposing || e.keyCode === 229 || Date.now() - nComposedAt < 80) return;
  try { $('net-word').focus(); } catch (err) {}
});
$('net-easy').addEventListener('click', () => setMode('onEasy'));
$('net-busy').addEventListener('click', () => setMode('onBusy'));
$('net-start').addEventListener('click', () => {
  if (MULTI) {
    if (!host) return;
    const ids = Object.keys(players).sort((a, b) => ((players[a].at || 0) - (players[b].at || 0)) || (a < b ? -1 : 1)).slice(0, MAX);
    if (ids.length < 2 || waitingFor(ids).length) return;   // 結果画面を見ている人がいたら始めない
    send({ type: 'start', mode: mode, mj: mjLove, id: Math.random().toString(36).slice(2, 10), ps: ids, hc: hcPick(ids) });
    return;
  }
  if (!host || !peer) return;
  send({ type: 'start', mode: mode, mj: mjLove, id: Math.random().toString(36).slice(2, 10) });
});
$('net-mj').addEventListener('click', () => {
  if (!host) return;
  mjLove = !mjLove;
  if (fb && room) fb.D.update(R(`players/${me}`), { mj: mjLove }).catch(() => {});   // 相手の画面にも出す
  refreshLobby();
});
setMode('onBusy');
fillName();
hcCheck();
