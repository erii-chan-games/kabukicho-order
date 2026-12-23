// あいことば対戦（テスト）：2台がつながるかだけをためす。ひとり営業・CPU対戦・ベストスコアには関わらない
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
let fb = null, me = null, room = null, offs = [], joinedAt = 0;
const status = (s) => { $('net-status').textContent = s; };
const log = (s) => { $('net-log').textContent = s; };
async function load() {
  if (fb) return fb;
  const [app, auth, db] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`)
  ]);
  const a = app.initializeApp(firebaseConfig);
  fb = { auth: auth.getAuth(a), A: auth, db: db.getDatabase(a), D: db };
  return fb;
}
async function roomName(word) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('lilly-roserium:' + word.trim()));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');   // 64けたの16進
}
function why(e) { return (e && (e.code || e.message)) ? String(e.code || e.message) : String(e); }
async function leave() {
  offs.forEach((f) => { try { f(); } catch (e) {} }); offs = [];
  if (fb && room && me) { try { await fb.D.remove(fb.D.ref(fb.db, `rooms/${room}/players/${me}`)); } catch (e) {} }
  room = null; $('net-jam').disabled = true; $('net-peer').textContent = '';
}
async function join() {
  const word = $('net-word').value;
  if (!word.trim()) { status('あいことばを入れてください'); return; }
  await leave();
  status('つないでいます…');
  try {
    const { auth, A, db, D } = await load();
    if (!auth.currentUser) await A.signInAnonymously(auth);
    me = auth.currentUser.uid;
    room = await roomName(word);
    const myRef = D.ref(db, `rooms/${room}/players/${me}`);
    await D.onDisconnect(myRef).remove();
    await D.set(myRef, { on: true, at: D.serverTimestamp() });
    joinedAt = Date.now();
    status('入りました。相手を待っています…');
    offs.push(D.onValue(D.ref(db, `rooms/${room}/players`), (snap) => {
      const v = snap.val() || {};
      const others = Object.keys(v).filter((k) => k !== me);
      if (others.length) { status('つながった！'); $('net-peer').textContent = '相手：いる（' + others.length + '人）'; $('net-jam').disabled = false; }
      else { status('入りました。相手を待っています…'); $('net-peer').textContent = '相手：まだいない'; $('net-jam').disabled = true; }
    }, (e) => status('読めませんでした：' + why(e))));
    offs.push(D.onChildAdded(D.ref(db, `rooms/${room}/events`), (snap) => {
      const ev = snap.val() || {};
      if (ev.from === me || (ev.at && ev.at < joinedAt - 60000)) return;
      log('相手から「妨害テスト」が届いた！');
      try { window.TD && window.TD.A && window.TD.A.sfx && window.TD.A.sfx('pun'); } catch (e) {}
    }, (e) => log('合図を読めませんでした：' + why(e))));
  } catch (e) { status('つなげませんでした：' + why(e)); }
}
async function sendJam() {
  if (!fb || !room) return;
  try {
    await fb.D.push(fb.D.ref(fb.db, `rooms/${room}/events`), { from: me, type: 'jamtest', at: fb.D.serverTimestamp() });
    log('「妨害テスト」を送りました');
  } catch (e) { log('送れませんでした：' + why(e)); }
}
// アドレスの最後に ?online がついているときだけボタンを出す
if ($('btn-net') && /(^|[?&])online(=|&|$)/.test(location.search.slice(1))) $('btn-net').style.display = '';
$('btn-net') && $('btn-net').addEventListener('click', () => { $('net').style.display = 'flex'; });
$('net-back').addEventListener('click', async () => { await leave(); $('net').style.display = 'none'; status('まだ入っていません'); log(''); });
$('net-join').addEventListener('click', join);
$('net-word').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); join(); } });
$('net-jam').addEventListener('click', sendJam);
