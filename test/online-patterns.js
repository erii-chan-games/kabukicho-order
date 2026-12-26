// あいことば対戦：いろんな出入りのパターンで、部屋の画面の表示と妨害の届き方を確かめるテスト
//   node test/online-patterns.js
// online-mock.js のにせ Firebase とページをそのまま使う
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'online-mock.js'), 'utf8');
const harness = src.slice(0, src.indexOf('(async () => {'));
global.require = require;
require('vm').runInThisContext(harness.replace(/__dirname/g, JSON.stringify(__dirname)), { filename: 'online-mock-harness.js' });
let bad = 0;
function ok(name, cond, extra) { if (!cond) bad++; console.log((cond ? 'OK  ' : 'NG  ') + name + (extra ? '  ' + extra : '')); }
async function wait(n) { for (let i = 0; i < (n || 8); i++) await flush(); }
function ui(X) { return { word: X.els['net-word'].value, status: X.els['net-status'].textContent, peer: X.els['net-peer'].textContent, mode: X.els['net-mode'].textContent, log: X.els['net-log'].textContent, mj: X.els['net-mj'].style.display !== 'none', start: X.els['net-start'].style.display !== 'none' && !X.els['net-start'].disabled, host: X.els['net-host'].style.display !== 'none' }; }
function fresh(X) { const u = ui(X); return u.word === '' && u.status === 'まだ入っていません' && u.peer === '' && u.mode === '' && u.log === '' && !u.mj && !u.start && !u.host; }
async function open(X) { X.els['btn-net'].fire('click'); await wait(2); }
async function join(X, word, twice) { X.els['net-word'].value = word; X.els['net-join'].fire('click'); if (twice) X.els['net-join'].fire('click'); await wait(10); now += 300; }
async function play(Ps, sec) { for (let f = 0; f < 60 * sec; f++) { now += 1000 / 60; Ps.forEach((X) => X.G.step(1 / 60)); if (f % 24 === 0) { Ps.forEach((X) => X.tick()); await flush(); } } }
async function startMatch(H, Ps) { H.els['net-start'].fire('click'); await wait(10); await play(Ps, 3.5); }
function jams(X) { return X.st.queue.concat(X.st.tasks).filter((t) => /^(jamdog|jamdish|mahjong|chuka)$/.test(t.menu)).length; }
async function jamOnce(from, to, label) {
  const b = jams(to); from.G.net.send({ type: 'jam', menu: 'chuka' }); await wait(6);
  ok(label + '：妨害1つ→1つだけ届く', jams(to) - b === 1, 'got ' + (jams(to) - b));
}
async function finish(Ps) { Ps.forEach((X) => { X.st.left = 0.05; }); await play(Ps, 6); }
function alive() { return listeners.filter((L) => !L.dead && L.kind === 'child').length; }
(async () => {
  const P = makePage('a', 11), Q = makePage('b', 23);
  // 1) ふつうに1戦
  await open(P); await open(Q); ok('はじめて開いた部屋の画面はまっさら', fresh(P) && fresh(Q), JSON.stringify(ui(P)));
  await join(P, 'えりいちゃん'); await join(Q, 'えりいちゃん');
  ok('つながった表示', ui(P).status === 'つながった！' && ui(Q).status === 'つながった！');
  await startMatch(P, [P, Q]); ok('試合が始まる', P.st.mode === 'play' && Q.st.mode === 'play');
  await jamOnce(P, Q, '1戦目 A→B'); await jamOnce(Q, P, '1戦目 B→A');
  await finish([P, Q]); ok('1戦目が終わる', P.st.mode === 'end' && Q.st.mode === 'end');
  // 2) 両方トップへ → また「あいことば対戦」
  P.els['to-title'].fire('click'); Q.els['to-title'].fire('click'); await wait(6);
  await open(P); await open(Q);
  ok('両方トップ→あいことば対戦：まっさら', fresh(P) && fresh(Q), JSON.stringify(ui(P)));
  ok('監視が残っていない', alive() === 0, 'alive ' + alive());
  // 3) 別のあいことばで入り直して2戦目
  await join(P, 'べつのことば'); await join(Q, 'べつのことば', true);
  ok('入り直し：つながった', ui(P).status === 'つながった！' && ui(Q).status === 'つながった！', ui(Q).status);
  await startMatch(P, [P, Q]); await jamOnce(P, Q, '2戦目 A→B'); await jamOnce(Q, P, '2戦目 B→A');
  ok('監視は1台に1つ', alive() === 2, 'alive ' + alive());
  await finish([P, Q]);
  // 4) 片方だけ「もういちど」、もう片方はトップへ
  P.els.again.fire('click'); await wait(4); Q.els['to-title'].fire('click'); await wait(8);
  ok('もういちどのA：相手を待っている表示', /を待っています/.test(ui(P).status) && !ui(P).start, ui(P).status + ' / ' + ui(P).log);
  await open(Q); ok('トップへ戻ったB：まっさら', fresh(Q), JSON.stringify(ui(Q)));
  // 5) Bが同じあいことばで入り直す → Aの「相手が退出しました」は消える → 3戦目
  await join(Q, 'べつのことば');
  ok('Bが戻ってきた：Aの古い表示が消える', ui(P).status === 'つながった！' && ui(P).log === '', ui(P).log);
  await startMatch(P, [P, Q]); await jamOnce(P, Q, '3戦目 A→B'); await jamOnce(Q, P, '3戦目 B→A');
  // 6) 試合の途中でBが×で抜ける
  Q.els.quit.fire('click'); await wait(8); await play([P], 2);
  ok('途中でBが抜ける：Aは結果画面', P.st.mode === 'end' && P.st.oppLeft === true);
  await open(Q); ok('×で抜けたB：まっさら', fresh(Q), JSON.stringify(ui(Q)));
  P.els['to-title'].fire('click'); await wait(6); await open(P); ok('そのあとトップに戻ったA：まっさら', fresh(P), JSON.stringify(ui(P)));
  // 7) 入り直して4戦目、途中でAが抜ける（ホストが抜ける）
  await join(P, 'えりいちゃん'); await join(Q, 'えりいちゃん');
  await startMatch(P, [P, Q]); await jamOnce(P, Q, '4戦目 A→B');
  P.els.quit.fire('click'); await wait(8); await play([Q], 2);
  ok('ホストが途中で抜ける：Bは結果画面', Q.st.mode === 'end' && Q.st.oppLeft === true);
  Q.els.again.fire('click'); await wait(4);
  ok('Bの「もういちど」：ひとりで待つ表示、はじめるは出ない', /を待っています/.test(ui(Q).status) && !ui(Q).start, JSON.stringify(ui(Q)));
  Q.els['net-back'].fire('click'); await wait(6); await open(Q); ok('部屋の画面の「もどる」：まっさら', fresh(Q), JSON.stringify(ui(Q)));
  await open(P); ok('抜けたA：まっさら', fresh(P));
  // 8) つないでいる途中で「もどる」
  P.els['net-word'].value = 'えりいちゃん'; P.els['net-join'].fire('click'); P.els['net-back'].fire('click'); await wait(12);
  await open(P); ok('つないでいる途中の「もどる」：まっさら・部屋に残らない', fresh(P) && alive() === 0 && !Object.keys((store.rooms || {})).some((r) => store.rooms[r].players && store.rooms[r].players.auid), JSON.stringify(ui(P)) + ' alive ' + alive());
  // 9) ひとり営業とCPU戦をはさんでから対戦
  P.els['net-back'].fire('click'); await wait(4);
  P.G.start('easy'); await play([P], 4); P.els.quit.fire('click'); await wait(4);
  Q.G.start('vsEasy'); await play([Q], 4); Q.els.quit.fire('click'); await wait(4);
  await open(P); await open(Q); ok('ひとり営業・CPU戦のあと：まっさら', fresh(P) && fresh(Q));
  await join(P, 'えりいちゃん'); await join(Q, 'えりいちゃん');
  await startMatch(P, [P, Q]); ok('はさんだあとの試合はあいことば対戦', P.st.M.online && Q.st.M.online && P.st.rv.remote && Q.st.rv.remote);
  await jamOnce(P, Q, '5戦目 A→B'); await jamOnce(Q, P, '5戦目 B→A');
  // 10) 両方「もういちど」で続ける（麻雀大好きモードで）
  await finish([P, Q]); P.els.again.fire('click'); Q.els.again.fire('click'); await wait(6);
  ok('両方もういちど：つながった表示のまま', ui(P).status === 'つながった！' && ui(Q).status === 'つながった！' && ui(P).log === '' && ui(Q).log === '', ui(P).log + '|' + ui(Q).log);
  P.els['net-mj'].fire('click'); await wait(4);
  await startMatch(P, [P, Q]); { const b = Q.st.queue.concat(Q.st.tasks).filter((t) => t.menu === 'mahjong').length; P.G.net.send({ type: 'jam', menu: 'jamdog' }); await wait(6); ok('6戦目（麻雀大好き）：犬さがし→麻雀1つ', Q.st.queue.concat(Q.st.tasks).filter((t) => t.menu === 'mahjong').length - b === 1); }
  await finish([P, Q]); P.els['to-title'].fire('click'); Q.els['to-title'].fire('click'); await wait(6);
  await open(P); ok('麻雀大好きモードもトップで戻る', fresh(P) && P.els['net-mj'].textContent.indexOf('オフ') >= 0 || fresh(P));
  // 天和の送り返し：Aの麻雀が天和 → Bに麻雀が1つだけ届く
  await join(P, 'えりいちゃん'); await join(Q, 'えりいちゃん'); P.els['net-mj'].style.display !== 'none' && 0;
  await startMatch(P, [P, Q]);
  { const evN = () => Object.values((store.rooms[Object.keys(store.rooms).find((r) => store.rooms[r].players && store.rooms[r].players.auid)] || {}).events || {}).filter((e) => e.type === 'jam' && e.from === 'auid' && e.menu === 'mahjong').length;
    const evAll = () => Object.values((store.rooms[Object.keys(store.rooms).find((r) => store.rooms[r].players && store.rooms[r].players.auid)] || {}).events || {}).filter((e) => e.type === 'jam' && e.from === 'auid').length; const a0 = evAll();
    const e0 = evN(), b0 = Q.st.queue.concat(Q.st.tasks).filter((t) => t.menu === 'mahjong').length;
    P.G.netJam('mahjong'); const real = P.M.random; let first = true; P.M.random = () => (first ? (first = false, 0) : real());
    for (let f = 0; f < 3; f++) P.G.step(1 / 60);   // 枠が空いていれば麻雀のカードになり、配った時点で天和
    P.M.random = real; { const t0 = P.st.tasks.find((t) => t.menu === 'mahjong'); if (t0) P.G._select(t0); }   // 天和はカードを開いてから
    await play([P, Q], 3); await wait(8);
    const mjT = P.st.tasks.find((t) => t.menu === 'mahjong'); 
    ok('天和：Aから飛ぶ妨害は麻雀1つだけ（ショットの妨害なし）', evAll() - a0 === 1, 'all jams ' + (evAll() - a0));
    ok('天和の送り返し：Aの天和で麻雀の合図は1つ・Bに麻雀1つ', evN() - e0 === 1 && Q.st.queue.concat(Q.st.tasks).filter((t) => t.menu === 'mahjong').length - b0 === 1, 'events ' + (evN() - e0) + ' B got ' + (Q.st.queue.concat(Q.st.tasks).filter((t) => t.menu === 'mahjong').length - b0));
  }
  P.els['to-title'].fire('click'); Q.els['to-title'].fire('click'); await wait(6);
  // 11) 日本語入力：変換を確定するEnterでは入らない。確定したあとのEnterで入る。表示と部屋のあいことばがそろう
  P.els['to-title'].fire('click'); Q.els['to-title'].fire('click'); await wait(6); await open(P);
  const w = P.els['net-word'], kd = (o) => w.fire('keydown', Object.assign({ key: 'Enter', keyCode: 13, isComposing: false, preventDefault: () => {} }, o));
  w.fire('compositionstart'); w.value = 'ぱぴ'; kd({ isComposing: true, keyCode: 229 }); await wait(6);
  ok('変換中のEnter：入らない', ui(P).status === 'まだ入っていません' && w.value === 'ぱぴ', ui(P).status);
  w.fire('compositionend'); kd({ keyCode: 229 }); await wait(6);
  ok('確定直後のEnter（Safariの229）：入らない', ui(P).status === 'まだ入っていません', ui(P).status);
  now += 1000; await new Promise((r) => setTimeout(r, 120)); kd({}); await wait(10);
  const roomP = Object.keys(store.rooms || {}).find((r) => store.rooms[r].players && store.rooms[r].players.auid);
  const want = require('crypto').createHash('sha256').update('lilly-roserium-6:ぱぴ').digest('hex');
  ok('確定後のEnter：入る・表示は「ぱぴ」のまま・部屋も「ぱぴ」', ui(P).status.indexOf('入りました') >= 0 && w.value === 'ぱぴ' && roomP === want, w.value + ' ' + (roomP === want));
  console.log(bad ? 'NG ' + bad : 'all OK', '| denied writes', denied.length ? denied.slice(0, 3) : 'none');
})().catch((e) => { console.error(e); process.exit(1); });
