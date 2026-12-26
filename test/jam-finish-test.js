// 妨害タスクの仕上げ（2026-12-26）：即座に終わらせるの値下がり、まちがえたあとの待ち時間、麻雀のリーチ・一発・ダブリー一発と点
//   node test/jam-finish-test.js    （SHOP=haruna でどりちゅみ）
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'practice-test.js'), 'utf8');
const head = src.slice(0, src.indexOf("G.toTitle(); els['btn-practice'].fire('click');"));
const body = `
const K2 = TD.K, CF = G.CFG;
const api = { sfx() {}, hint() {}, finish: (T, g) => { T._fin = g; }, forceShot() {}, tenhoReturn() { return false; } };
const mk = (m) => { const T = { menu: m, def: K2.defs[m], id: 'x' + m }; T.def.init(T); return T; };
// 犬さがし：まちがうたび −20、5回で100、それより下にはならない。まちがえたあと1.3秒さわれない
{ const T = mk('jamdog'), B = G._cookBox(), g = T.def.geo(B);
  ok(G._skipCost(T) === 200, '犬さがし：はじめは200');
  const wrong = () => { const s = T.s, d = s.L.find((q) => q.kind !== s.common); const p = T.def.pos(g.L, g.rad, d); T.def.down(T, p.x, p.y, api, B); };
  wrong(); ok(G._skipCost(T) === 180 && T.lockT > 1.2, '1回まちがえると180、少しさわれない');
  wrong(); ok(G._skipCost(T) === 180, 'さわれないあいだの連打は数えない');
  for (let k = 0; k < 6; k++) { T.def.update(T, 2); wrong(); }
  ok(G._skipCost(T) === 100, '何回まちがえても100より下にならない（' + T.miss + '回）'); }
// 中華カード：まちがうたび −40
{ const T = mk('chuka'), B = G._cookBox(), g = T.def.geo(B);
  const tap = (i) => { const r = g.rects[i]; T.def.down(T, r.x + r.w / 2, r.y + r.h / 2, api, B); };
  ok(G._skipCost(T) === 300, '中華カード：はじめは300');
  // メニューにならない3まいをさがす
  let trio = null; const tt = T.s.cards.map((c) => c.t);
  for (let a = 0; a < 8 && !trio; a++) for (let b = 0; b < 8 && !trio; b++) for (let c = 0; c < 8 && !trio; c++) if (a !== b && b !== c && a !== c && !K2.chuka.find([tt[a], tt[b]]) && !K2.chuka.find([tt[a], tt[b], tt[c]])) trio = [a, b, c];
  trio.forEach(tap); ok(G._skipCost(T) === 260 && T.s.bad > 1.5, '3まいでメニューにならないと260、少しさわれない');
  tap(trio[0]); ok(T.s.sel.length === 0, 'さわれないあいだは札をえらべない');
  for (let k = 0; k < 6; k++) { T.def.update(T, 2, api); trio.forEach(tap); }
  ok(G._skipCost(T) === 100, '100より下にならない'); }
// 麻雀：ツモ10ごとに −50、40で100
{ const T = mk('mahjong'); const c = (m) => { T.s.moves = m; return G._skipCost(T); };
  ok([c(0), c(9), c(10), c(20), c(30), c(40), c(80)].join() === '300,300,250,200,150,100,100', 'ツモ0/9/10/20/30/40/80 → ' + [c(0), c(9), c(10), c(20), c(30), c(40), c(80)].join('/')); }
ok(G._skipCost({ menu: 'jamdish' }) === 200, '皿洗いは下がらない');
// リーチ・一発・ダブリー一発
function setup(hand, tsumo, pool) { const T = mk('mahjong'); T.tenho = false; Object.assign(T.s, { hand: hand.slice(), tsumo, pool: pool.slice(), won: false, moves: 0, riichi: undefined, ipp: false }); return T; }

function discard(T, i, next) { const g = T.def.geo(B), xs = T.s.kan ? g.hx : g.xs, r0 = Math.random; T.s.pool = [next]; Math.random = () => 0; try { T.def.down(T, xs[i], g.cy, api, B); } finally { Math.random = r0; } }   // 山の先頭（next）を引く
{ // 1回目：m1m1m1 s1s2 + p3 → p3を切ると s1s2 でテンパイ（s3待ち）→ ダブリー。次に s3 → ダブリー一発
  const T = setup(['m1', 'm1', 'm1', 's1', 's2'], 'p3', []);
  discard(T, 5, 's3');
  ok(T.s.riichi === 0, '最初に切ってテンパイ：ダブルリーチ');
  ok(T.s.won && T.ippatsu && T.dbl, 'その次のツモであがり：ダブリー一発');
  const sc = K2.mjScore(T.s, T);
  ok(sc.pts === Math.round((CF.mj.trip + CF.mj.seq) * (1 + CF.mj.dbl)), 'ダブリー一発の点 ' + sc.pts + '（' + sc.lines.join('・') + '）'); }
{ // 4回目に切ってテンパイ → リーチ、次のツモであがり：一発（ダブリーではない）
  const T = setup(['m1', 'm2', 'm3', 's1', 's1'], 'p2', []); T.s.moves = 3;
  discard(T, 5, 'm2');
  ok(T.s.riichi === 3 && !T.s.won, '4回目に切ってテンパイ：リーチ（m2 はあがりでない）');
  T.s.hand = ['m1', 'm2', 'm3', 's1', 's1']; T.s.tsumo = 'm2'; T.s.riichi = undefined; T.s.moves = 3;
  discard(T, 5, 's1');
  ok(T.s.riichi === 3 && T.s.won && T.ippatsu && !T.dbl, 'リーチの次のツモであがり：一発'); }
{ // リーチ後、次のツモであがらない → 一発の権利はなくなる。テンパイをくずして戻っても一発なし、リー棒はそのまま
  const T = setup(['m1', 'm1', 'm1', 's1', 's2'], 'p3', []);
  discard(T, 5, 'p2');   // ダブルリーチ、ツモ p2（あがらない）
  ok(T.s.riichi === 0 && !T.s.won, 'リーチ後、あがらない');
  discard(T, 4, 'p1');   // s2 を切る → m1m1m1 s1 p2 はテンパイでない（くずす）
  discard(T, 4, 's3');   // p1 を…（手に戻す）
  T.s.hand = ['m1', 'm1', 'm1', 's1', 's2']; T.s.tsumo = 'p1';
  discard(T, 5, 's3');   // テンパイに戻ってツモ s3 であがり
  ok(T.s.won && !T.ippatsu && T.s.riichi === 0, 'テンパイに戻ってあがっても一発なし（リー棒はそのまま）'); }
{ // カンの嶺上ツモは一発にならない
  const T = setup(['m1', 'm1', 'm1', 'm1', 's1'], 's2', []);
  T.s.riichi = 0; T.s.moves = 3; T.s.ipp = false;
  const g = T.def.geo(B), r0 = Math.random; T.s.pool = ['s3']; Math.random = () => 0; T.def.down(T, g.kan.x + 5, g.kan.y + 5, api, B); Math.random = r0;
  ok(T.s.kan === 'm1' && T.s.won && !T.ippatsu && T.kan, 'カンの嶺上ツモであがっても一発ではない（槓子ボーナスはつく）'); }
// 点のならび：天和（40×5）はどんな重なりより上
{ const mx = Math.round(2 * CF.mj.trip * (1 + CF.mj.kan + CF.mj.chin + CF.mj.ipp)), mx2 = Math.round(2 * CF.mj.trip * (1 + CF.mj.chin + CF.mj.dbl));
  ok(Math.max(mx, mx2) < CF.score.jam.great * CF.tenho.mult, '重ねたときの最高 ' + Math.max(mx, mx2) + ' < 天和 ' + CF.score.jam.great * CF.tenho.mult); }
// 本番の流れ：一発の点と行が結果に出る、描画で止まらない
G.start('vsHard'); for (let i = 0; i < 60 * 4; i++) G.step(1 / 60);
if (!G.noMahjong()) { const st2 = G.state(); st2.tasks.length = 0; st2.queue.length = 0; G.testGetJam('mahjong'); for (let i = 0; i < 10; i++) G.step(1 / 60);
  const T = st2.tasks.find((t) => t.menu === 'mahjong'); T.tenho = false; Object.assign(T.s, { hand: ['m1', 'm1', 'm1', 's1', 's2'], tsumo: 'p3', pool: ['s3'], won: false, moves: 0, riichi: undefined });
  G._select(T); const g = T.def.geo(B); const before = st2.score, r0 = Math.random; Math.random = () => 0; G.input('down', g.xs[5], g.cy); G.input('up', g.xs[5], g.cy); Math.random = r0;
  for (let i = 0; i < 90; i++) { G.step(1 / 60); if (i % 10 === 0) G.render(); }
  ok(T.done && st2.score - before === Math.round((CF.mj.trip + CF.mj.seq) * (1 + CF.mj.dbl)), '本番：ダブリー一発の点が入る（+' + (st2.score - before) + '）'); }
console.log(fails ? 'FAILED ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
`;
const out = path.join(__dirname, '.jam-run.js');
fs.writeFileSync(out, head + body);
try { require(out); } finally { try { fs.unlinkSync(out); } catch (e) {} }
