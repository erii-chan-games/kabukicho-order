// あいことば対戦のプレイヤー名（にせ Firebase）
//   node test/net-name-test.js
process.env.SEARCH = '?multi';
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'online-mock.js'), 'utf8');
global.require = require;
require('vm').runInThisContext(src.slice(0, src.indexOf('(async () => {')).replace(/__dirname/g, JSON.stringify(__dirname)), { filename: 'online-mock-harness.js' });
let bad = 0;
function ok(name, cond, extra) { if (!cond) bad++; console.log((cond ? 'OK  ' : 'NG  ') + name + (extra ? '  ' + extra : '')); }
async function wait(n) { for (let i = 0; i < (n || 8); i++) await flush(); }
async function join(X, word, name) { X.els['btn-net'].fire('click'); if (name != null) X.els['net-name'].value = name; X.els['net-word'].value = word; X.els['net-join'].fire('click'); await wait(10); now += 300; }
async function play(Ps, sec) { for (let f = 0; f < 60 * sec; f++) { now += 1000 / 60; Ps.forEach((X) => X.G.step(1 / 60)); if (f % 24 === 0) { Ps.forEach((X) => X.tick()); await flush(); } } }
const DOGS = (X) => X.win.TD.RankView.DOGS;
(async () => {
  const [P, Q, R, S] = ['p', 'q', 'r', 's'].map((n, i) => makePage(n, 31 + i * 13));
  // 初期値：犬種
  P.els['btn-net'].fire('click'); Q.els['btn-net'].fire('click');
  ok('初期値は犬種（6文字まで）', DOGS(P).indexOf(P.els['net-name'].value) >= 0 && P.els['net-name'].value.length <= 6, P.els['net-name'].value);
  // 名前の欄で Enter：変換の確定でも、ふつうの Enter でも入室しない
  let prevented = 0; const ev = (o) => Object.assign({ key: 'Enter', keyCode: 13, preventDefault() { prevented++; } }, o);
  P.els['net-word'].value = 'なまえ';
  P.els['net-name'].fire('compositionstart'); P.els['net-name'].fire('keydown', ev({ isComposing: true, keyCode: 229 })); P.els['net-name'].fire('compositionend');
  P.els['net-name'].fire('keydown', ev({})); await wait(6);
  ok('名前の欄の Enter では入室しない', P.els['net-status'].textContent === 'まだ入っていません', P.els['net-status'].textContent);
  await join(P, 'なまえ', 'ポメ子');
  await join(Q, 'なまえ');   // 書きかえない
  ok('入室したら名前は変えられない', P.els['net-name'].disabled && Q.els['net-name'].disabled);
  ok('書きかえた名前だけ保存', P.win.localStorage.getItem('eto_netname') === 'ポメ子' && Q.win.localStorage.getItem('eto_netname') == null, P.win.localStorage.getItem('eto_netname') + ' / ' + Q.win.localStorage.getItem('eto_netname'));
  const qName = Q.els['net-name'].value;
  // 同じ名前の人、前の版のページの人（名前なし）、おかしな名前を送ってくる人
  await join(R, 'なまえ', 'ポメ子');
  const room = require('crypto').createHash('sha256').update('lilly-roserium-6:なまえ').digest('hex');
  put('rooms/' + room + '/players/olduid', { on: true, at: now }); notify(); now += 300;
  await join(S, 'なまえ', 'ダミー');
  put('rooms/' + room + '/players/suid/nm', '\u0007<b>あいうえおかきく'); notify(); await wait(6);
  ok('部屋の一覧に名前（自分は「あなた」）', /ポメ子A（あなた）/.test(P.els['net-peer'].textContent) && P.els['net-peer'].textContent.indexOf(qName) >= 0 && /ライバル店/.test(P.els['net-peer'].textContent), P.els['net-peer'].textContent);
  ok('同じ名前は A・B で見分ける', /ポメ子B（あなた）/.test(R.els['net-peer'].textContent) && /ポメ子A/.test(R.els['net-peer'].textContent), R.els['net-peer'].textContent);
  P.els['net-start'].fire('click'); await wait(10); await play([P, Q, R, S], 3.5);
  const names = Q.st.peers.map((p) => p.name).join(',');
  ok('試合の相手に名前', Q.st.peers.some((p) => p.name === 'ポメ子A') && Q.st.peers.some((p) => p.name === 'ポメ子B'), names);
  ok('前の版の人は名前なし（ライバル店の表示）', Q.st.peers.some((p) => p.id === 'olduid' && p.name === null), names);
  ok('おかしな名前は整える（制御文字なし・6文字まで・文字として）', Q.st.peers.some((p) => p.id === 'suid' && p.name === '<b>あいう'), names);
  // 妨害：だれからか名前で出る
  Q.G.netJam('jamdog', 'puid');
  ok('妨害のお知らせに名前', Q.st.pops.some((p) => /ポメ子Aから妨害/.test(p.s)), Q.st.pops.map((p) => p.s).join('|'));
  Q.G.netJam('jamdog', 'olduid');
  ok('前の版の人からの妨害は今までどおり', Q.st.pops.some((p) => /ライバル店.から妨害/.test(p.s)), Q.st.pops.map((p) => p.s).join('|'));
  // 帯を描いても止まらない、退出の知らせ
  for (let i = 0; i < 3; i++) Q.G.render();
  Q.G.netLeftOne('ruid');
  ok('退出の知らせに名前', Q.st.rv.pops.some((p) => /ポメ子Bが退出/.test(p.s)), Q.st.rv.pops.map((p) => p.s).join('|'));
  // 部屋を出たら名前の欄はまた使える、保存した名前が初期値
  P.els['net-back'].fire('click'); await wait(6); P.els['btn-net'].fire('click');
  ok('部屋を出たら名前を変えられる・保存した名前が初期値', !P.els['net-name'].disabled && P.els['net-name'].value === 'ポメ子', P.els['net-name'].value);
  console.log(bad ? 'NG ' + bad : 'all OK', '| denied writes', denied.length ? denied.slice(0, 3) : 'none');
  process.exit(bad ? 1 : 0);
})();
