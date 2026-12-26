// あいことば対戦の再戦：部屋主の「はじめる」は、残っている全員が「もういちど」を押すまで押せない（2026-12-26）
//   node test/rematch-test.js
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
const roomOf = (X) => store.rooms[Object.keys(store.rooms).find((r) => store.rooms[r].players && store.rooms[r].players[X.name + 'uid'])];
async function finishAll(Ps) { Ps.forEach((X) => { X.st.left = 0.05; }); await play(Ps, 6); }
async function startBy(H, Ps) { H.els['net-start'].fire('click'); await wait(10); await play(Ps, 3.5); }
const canStart = (X) => X.els['net-start'].style.display !== 'none' && !X.els['net-start'].disabled;
(async () => {
  const [A, B, C, E] = ['a', 'b', 'c', 'e'].map((n, i) => makePage(n, 21 + i * 5));
  for (const X of [A, B, C]) await join(X, 'さいせん');
  ok('初戦：3人そろえばすぐ押せる（今までどおり）', canStart(A));
  await startBy(A, [A, B, C]); ok('初戦が始まる', [A, B, C].every((X) => X.st.mode === 'play'));
  await finishAll([A, B, C]); ok('3人とも結果画面', [A, B, C].every((X) => X.st.mode === 'end'));
  // 1) 部屋主が先に「もういちど」。Cはまだ結果を見ている
  A.els.again.fire('click'); B.els.again.fire('click'); await wait(8);
  ok('部屋主が先：Cが結果画面のあいだは押せない', !canStart(A) && /あと1人/.test(A.els['net-mode'].textContent), A.els['net-mode'].textContent);
  ok('ほかの人にも待っている表示', /結果画面を見ている人を待っています/.test(B.els['net-mode'].textContent), B.els['net-mode'].textContent);
  A.els['net-start'].fire('click'); await wait(10); await play([A, B, C], 1);
  ok('押しても始まらない・Cは結果画面のまま', A.st.mode !== 'play' && C.st.mode === 'end', A.st.mode + '/' + C.st.mode);
  C.els.again.fire('click'); await wait(8);
  ok('Cも「もういちど」で押せるようになる', canStart(A) && /3人/.test(A.els['net-mode'].textContent), A.els['net-mode'].textContent);
  await startBy(A, [A, B, C]); ok('2戦目が始まる（3人）', [A, B, C].every((X) => X.st.mode === 'play' && X.st.peers.length === 2));
  // 2) 部屋主が最後に「もういちど」
  await finishAll([A, B, C]);
  B.els.again.fire('click'); C.els.again.fire('click'); await wait(8);
  A.els.again.fire('click'); await wait(8);
  ok('部屋主が最後：押した時点で押せる', canStart(A), A.els['net-mode'].textContent);
  // 3) 待っているあいだにあとから入った人は待たない
  await join(E, 'さいせん'); await wait(8);
  ok('あとから入った人は待たない（4人で押せる）', canStart(A) && /4人/.test(A.els['net-mode'].textContent), A.els['net-mode'].textContent);
  await startBy(A, [A, B, C, E]); ok('3戦目が始まる（4人）', [A, B, C, E].every((X) => X.st.mode === 'play'));
  // 4) 待っているあいだに抜けた人は待たない
  await finishAll([A, B, C, E]);
  A.els.again.fire('click'); B.els.again.fire('click'); await wait(8);
  ok('C・Eが結果画面：押せない（あと2人）', !canStart(A) && /あと2人/.test(A.els['net-mode'].textContent), A.els['net-mode'].textContent);
  C.els['to-title'].fire('click'); await wait(8);
  ok('Cがトップへ：あと1人', !canStart(A) && /あと1人/.test(A.els['net-mode'].textContent), A.els['net-mode'].textContent);
  E.mock.disconnect();   // Eの通信が切れた（部屋から消える。Eはこのあと動かさない）
  await wait(10);
  ok('Eの通信が切れた：押せる（2人）', canStart(A), A.els['net-mode'].textContent);
  await startBy(A, [A, B]); ok('2人で4戦目', A.st.mode === 'play' && B.st.mode === 'play' && A.st.peers.length === 1);
  // 5) 2人：相手が結果画面
  await finishAll([A, B]);
  A.els.again.fire('click'); await wait(8);
  ok('2人：相手が結果画面のあいだは押せない', !canStart(A), A.els['net-mode'].textContent);
  B.els.again.fire('click'); await wait(8); ok('2人：相手も押したら押せる', canStart(A));
  await startBy(A, [A, B]);
  // 6) 部屋主の入れかわり：Aがトップへ。Bが部屋主、Cの代わりに新しくC2…ここではBとE2で
  const C2 = makePage('c', 61); await join(C2, 'さいせん');   // 試合中に入ろうとすると入れない
  await finishAll([A, B]);
  await join(C2, 'さいせん');   // 試合が終わってから入る
  B.els.again.fire('click'); await wait(8);
  A.els['to-title'].fire('click'); await wait(10);
  ok('部屋主がトップへ：Bが部屋主になって押せる（Cはあとから入った人）', canStart(B), B.els['net-mode'].textContent);
  // 部屋主が入れかわって、まだ結果画面の人がいる
  await startBy(B, [B, C2]); await finishAll([B, C2]);
  await join(A, 'さいせん');   // Aがもどってくる（新しく入った人）
  C2.els.again.fire('click'); await wait(8);
  ok('Bが結果画面のまま：Cは部屋主ではない・Aは待つ表示', B.st.mode === 'end' && !canStart(C2) && !canStart(A), A.els['net-mode'].textContent + ' / ' + C2.els['net-mode'].textContent);
  // 7) 前の版のページの人（v なし）が混ざっても、いつまでも始められなくはならない
  const rk = Object.keys(store.rooms).find((r) => store.rooms[r].players && store.rooms[r].players.cuid);
  put('rooms/' + rk + '/players/olduid', { on: true, at: now - 1e7, m: 'zzz', st: { md: 'end' } }); notify();   // 前の版：いちばん先に入った人（部屋主）あつかい、ag は書かない
  B.els.again.fire('click'); await wait(10);
  ok('前の版の人が部屋主のときは、今までどおりその人が「はじめる」', [A, B, C2].every((X) => !canStart(X)));
  put('rooms/' + rk + '/players/olduid', null); notify(); await wait(10);
  ok('前の版の人がいても、新しい版の人だけ待つ', canStart(B) || canStart(C2) || canStart(A), [A, B, C2].map((X) => X.name + ':' + canStart(X) + ' ' + X.els['net-mode'].textContent).join(' | '));
  put('rooms/' + rk + '/players/olduid2', { on: true, at: now + 10, m: 'zzz', st: { md: 'end' } }); notify(); await wait(10);
  const hostNow = [A, B, C2].find((X) => X.els['net-start'].style.display !== 'none');
  ok('前の版で結果画面の人（v なし）は待たない', hostNow && canStart(hostNow), hostNow ? hostNow.els['net-mode'].textContent : 'no host');
  console.log(bad ? 'FAILED ' + bad : 'ALL OK');
  process.exit(bad ? 1 : 0);
})();
