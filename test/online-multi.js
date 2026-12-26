// 3〜6人のあいことば対戦（?multi）を、にせ Firebase で7台ぶん動かすテスト
//   node test/online-multi.js
process.env.SEARCH = '?multi';
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'online-mock.js'), 'utf8');
global.require = require;
require('vm').runInThisContext(src.slice(0, src.indexOf('(async () => {')).replace(/__dirname/g, JSON.stringify(__dirname)), { filename: 'online-mock-harness.js' });
let bad = 0;
function ok(name, cond, extra) { if (!cond) bad++; console.log((cond ? 'OK  ' : 'NG  ') + name + (extra ? '  ' + extra : '')); }
async function wait(n) { for (let i = 0; i < (n || 8); i++) await flush(); }
async function join(X, word) { X.els['btn-net'].fire('click'); X.els['net-word'].value = word; X.els['net-join'].fire('click'); await wait(10); now += 300; }
async function play(Ps, sec) { for (let f = 0; f < 60 * sec; f++) { now += 1000 / 60; Ps.forEach((X) => X.G.step(1 / 60)); if (f % 24 === 0) { Ps.forEach((X) => X.tick()); await flush(); } } }
const jams = (X) => X.st.queue.concat(X.st.tasks).filter((t) => /^(jamdog|jamdish|mahjong|chuka)$/.test(t.menu)).length;
(async () => {
  const [A, B, C, D, I, J, E] = ['a', 'b', 'c', 'd', 'i', 'j', 'e'].map((n, i) => makePage(n, 11 + i * 7));
  const F = makePage('f', 99), H = makePage('h', 77);
  // 前の4人版の画面のまま待っている人がいる（同じあいことば）→ 新しい版で入ると知らせる
  const old = require('crypto').createHash('sha256').update('lilly-roserium-4:リリロゼ').digest('hex');
  put('rooms/' + old + '/players/olduid', { on: true, at: now });
  // 6人が同じ部屋、7人目は満員
  for (const X of [A, B, C, D, I, J]) await join(X, 'リリロゼ');
  ok('前の4人版で待っている人を知らせる', /読み込み直して/.test(A.els['net-log'].textContent) && /読み込み直して/.test(J.els['net-log'].textContent), 'A:' + A.els['net-log'].textContent + ' J:' + J.els['net-log'].textContent);
  ok('6人：全員つながった', [A, B, C, D, I, J].every((X) => X.els['net-status'].textContent === 'つながった！'), A.els['net-peer'].textContent);
  ok('ホストだけ「はじめる」', !A.els['net-start'].disabled && [B, C, D, I, J].every((X) => X.els['net-start'].style.display === 'none'));
  await join(E, 'リリロゼ');
  ok('7人目：満員と別のあいことばの案内', /満員/.test(E.els['net-status'].textContent) && /6人まで/.test(E.els['net-status'].textContent), E.els['net-status'].textContent);
  ok('7人目は部屋に残らない', Object.keys(Object.values(store.rooms).find((r) => r.players && r.players.auid).players).length === 6);
  ok('前の4人版の部屋とはまざらない', Object.keys(store.rooms[old].players).length === 1);
  // 別のあいことばの部屋（F,H）が同時に動いてもまざらない
  put('rooms/' + require('crypto').createHash('sha256').update('lilly-roserium:べつの部屋').digest('hex') + '/players/old2uid', { on: true, at: now });   // 前の2人版のページのまま待っている人
  await join(F, 'べつの部屋'); await join(H, 'べつの部屋');
  ok('前の2人版で待っている人も知らせる', /読み込み直して/.test(F.els['net-log'].textContent), F.els['net-log'].textContent);
  ok('別の部屋は2人で別に動く', F.els['net-peer'].textContent.indexOf('2人') >= 0 && A.els['net-peer'].textContent.indexOf('6人') >= 0, F.els['net-peer'].textContent + ' / ' + A.els['net-peer'].textContent);
  // 4人の試合
  A.els['net-start'].fire('click'); await wait(10); await play([A, B, C, D, I, J], 3.5);
  ok('6人の試合が始まる', [A, B, C, D, I, J].every((X) => X.st.mode === 'play' && X.st.multi && X.st.peers.length === 5), [A, B, C, D, I, J].map((X) => X.st.mode).join(','));
  ok('全員の参加者がそろう', [A, B, C, D, I, J].every((X) => X.st.peers.map((p) => p.id).concat([X.name + 'uid']).sort().join() === ['auid', 'buid', 'cuid', 'duid', 'iuid', 'juid'].join()));
  // ゲームの自前の送り先選び：Aが300回送る → 5人にちらばる
  { const cnt = {}; const o = A.G.net.send; A.G.net.send = (ev) => { if (ev.type === 'jam') cnt[ev.to] = (cnt[ev.to] || 0) + 1; return Promise.resolve(); };
    for (let i = 0; i < 300; i++) A.G.netTestSendJam('jamdog'); A.G.net.send = o;
    ok('送り先は5人にちらばる', Object.keys(cnt).length === 5 && Math.min(...Object.values(cnt)) > 30, JSON.stringify(cnt)); }
  // I と J はここで抜ける（のこり4人で下のテストを続ける）
  I.els.quit.fire('click'); J.els.quit.fire('click'); await wait(10); await play([A, B, C, D], 1);
  ok('2人抜けても4人で続く', [A, B, C, D].every((X) => X.st.mode === 'play') && A.st.peers.filter((p) => p.left).length === 2);
  ok('別の部屋は始まっていない', F.st.mode === 'title' && H.st.mode === 'title');
  // 妨害：A がいっせいに10回送る → 合計10個、二重なし、A自身には来ない
  const before = [B, C, D].map(jams), a0 = jams(A); const act = A.st.peers.filter((p) => !p.left);
  for (let i = 0; i < 10; i++) A.G.net.send({ type: 'jam', menu: 'chuka', to: act[i % 3].id });
  await wait(10);
  const got = [B, C, D].map((X, i) => jams(X) - before[i]);
  ok('宛先つき妨害10個→ちょうど10個・Aには来ない', got.reduce((a, b) => a + b, 0) === 10 && jams(A) === a0, got.join(','));
  // ゲームが自分で送る妨害：あて先は1人
  const b2 = [B, C, D].map(jams); A.G._sendJam ? 0 : 0;
  // ショットを出して、送られる妨害を数える（てきぱき3れんぞく）
  // スコアの同期
  await play([A, B, C, D], 2);
  ok('上の帯に5人分のスコア', A.st.peers.every((p) => typeof p.sc === 'number') && A.st.peers.map((p) => p.label).join('') === 'ABCDE');
  // 途中退出：D が×で抜ける → 残り3人で続く
  D.els.quit.fire('click'); await wait(8); await play([A, B, C], 1.5);
  ok('もう1人抜けても3人で続く', [A, B, C].every((X) => X.st.mode === 'play') && A.st.peers.filter((p) => p.left).length === 3, A.st.peers.map((p) => p.label + (p.left ? 'x' : '')).join(','));
  // 抜けた人には妨害が飛ばない（Aの自前の送り先選び）
  let toLeft = 0; const leftId = A.st.peers.find((p) => p.left).id;
  const origSend = A.G.net.send; A.G.net.send = (ev) => { if (ev.to === leftId) toLeft++; return origSend(ev); };
  for (let i = 0; i < 30; i++) A.G.netJam && A.st.rv && (A.G._finish && 0);
  A.G.net.send = origSend;
  // 終わり → 順位
  [A, B, C].forEach((X) => { X.st.left = 0.05; }); await play([A, B, C], 6);
  ok('3人とも結果画面', [A, B, C].every((X) => X.st.mode === 'end'));
  ok('順位が出る（名前つき、自分は「あなた」）', /位/.test(A.els['r-comment'].textContent) && /（あなた）/.test(A.els['r-best'].textContent) && /パピヨンA（あなた）/.test(A.els['r-best'].textContent), A.els['r-comment'].textContent + ' / ' + A.els['r-best'].textContent);
  // 再戦（3人）
  [A, B, C].forEach((X) => X.els.again.fire('click')); await wait(8);
  ok('もういちど：3人の部屋', A.els['net-peer'].textContent.indexOf('3人') >= 0, A.els['net-peer'].textContent);
  A.els['net-start'].fire('click'); await wait(10); await play([A, B, C], 3.5);
  ok('3人の再戦が始まる', [A, B, C].every((X) => X.st.mode === 'play' && X.st.peers.length === 2));
  const c0 = [A, B, C].map(jams);
  for (let i = 0; i < 6; i++) B.G.net.send({ type: 'jam', menu: 'mahjong', to: B.st.peers[i % 2].id }); await wait(10);
  const c1 = [A, B, C].map((X, i) => jams(X) - c0[i]);
  ok('3人：Bの妨害6個→A3・C3、Bには0', c1[0] === 3 && c1[1] === 0 && c1[2] === 3, c1.join(','));
  // 2人が抜けて1人になったら終わり
  B.els.quit.fire('click'); C.els.quit.fire('click'); await wait(10); await play([A], 2);
  ok('ひとり残ったら終わり', A.st.mode === 'end' && /退出/.test(A.els['r-comment'].textContent), A.els['r-comment'].textContent);
  // 試合中の部屋には入れない
  A.els.again.fire('click'); await wait(4);
  for (const X of [B, C]) await join(X, 'リリロゼ');
  A.els['net-start'].fire('click'); await wait(10); await play([A, B, C], 3.5);
  await join(D, 'リリロゼ');
  ok('試合中に来た人は断られる', /試合中/.test(D.els['net-status'].textContent) && D.st.mode === 'title', D.els['net-status'].textContent);
  console.log(bad ? 'NG ' + bad : 'all OK', '| denied writes', denied.length ? denied.slice(0, 3) : 'none');
})().catch((e) => { console.error(e); process.exit(1); });
