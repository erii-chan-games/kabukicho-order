// game.js : ゲーム本体（来店・タスクカード・調理画面・時間切れ・スコア）
(function () {
  'use strict';
  var TD = window.TD, S = TD.S, V = TD.V, A = TD.A, K = TD.K;
  var G = (TD.G = {});

  // ================= 設定（ここをいじると遊びごこちが変わります） =================
  var CFG = {
    time: 120,                 // 制限時間（秒）。モードに time があればそちらを使う
    // gap=来店の間かく、next=出してから次の注文まで、want=ひとりが頼む数（秒・品）
    modes: {
      easy: { name: TD.T.modeEasy, short: 'ゆったり平日', gap: [6.5, 9.5], next: [5, 9.5], want: [2, 3], bpm: 128, shotN: 2, life: 1.35 },   // 2026-12-25：来店を多く（gap 9-13→6.5-9.5、next 7-12→5-9.5）するかわりに待ち時間1.35倍（30→40.5秒）。5枚うまる時が1プレイに数回、時間切れは増えない（sim）   // 平日はショットがゆるい：2れんぞく目から毎回・ビール2杯からショット
      busy: { name: TD.T.modeBusy, short: 'いそがし華金', gap: [3, 5], next: [2.5, 6], want: [2, 4], bpm: 144, time: 180, life: 0.9, maxTasks: 6, music: 'busy' },   // シーズン4：華金は注文カード6枚
      // ライバル店との対決（ひとり営業の記録とは別。ベストスコアは保存しない）
      vsEasy: { name: 'ライバル店と対決（やさしめ）', short: '対決やさしめ', gap: [6.5, 9.5], next: [5, 9.5], want: [2, 3], bpm: 128, time: 150, vs: 'easy', shotN: 2, life: 1.35 },   // 2026-12-25 夜：ひとりの平日とそろえた
      vsHard: { name: 'ライバル店と対決（むずかしめ）', short: '対決むずかしめ', gap: [3, 5], next: [2.5, 6], want: [2, 4], bpm: 144, time: 180, life: 0.9, jamDrain: 0.2, jamDrainRare: 0.25, vs: 'hard', maxTasks: 6, music: 'busy' },
      // あいことば対戦（相手はもう1台の人。ベストスコアは保存しない）
      onEasy: { name: 'あいことば対戦（平日）', short: '対戦平日', gap: [6.5, 9.5], next: [5, 9.5], want: [2, 3], bpm: 128, time: 150, online: true, shotN: 2, life: 1.35 },   // 2026-12-25 夜：ひとりの平日とそろえた
      // コンカフェ戦国時代（2026-12-26）：CPUの5店（お城）と6店で競う。待ち時間は華金（0.9）より少し短い。ベストスコアは保存しない（ランキングだけ）
      sengoku: { name: 'コンカフェ戦国時代', short: '戦国時代', gap: [3, 5], next: [2.5, 6], want: [2, 4], bpm: 150, time: 180, life: 0.82, jamDrain: 0.2, jamDrainRare: 0.25, vs: 'sengoku', maxTasks: 6, music: 'sengoku' },
      practice: { name: '注文練習', short: '注文練習', gap: [999, 999], next: [5, 9], want: [1, 1], bpm: 115, time: 99999, life: 1, practice: true, music: 'easy' },   // 注文練習：時間も得点もなし。お店の絵の場所が注文の一覧になる
      onBusy: { name: 'あいことば対戦（華金）', short: '対戦華金', gap: [3, 5], next: [2.5, 6], want: [2, 4], bpm: 144, time: 180, life: 0.9, jamDrain: 0.2, jamDrainRare: 0.25, online: true, maxTasks: 6, music: 'busy' }
    },
    // ライバル店（CPU）：arrive=注文が来る間かく、work=1品にかかる秒数、odds=[大成功, 成功]の確率（のこりは失敗）
    mahjongShow: 0.8,   // （2026-12-25 1.5→0.8：テンポ改善）   // スピード麻雀：あがった手牌を見せる秒数
    vsParty: { lead: 1, catchup: 0.12 },
    // 逆転のしくみ（対戦だけ：CPU戦・戦国時代・あいことば対戦。ひとり営業にはない。画面には出さない。2026-12-26）
    //  点差：1位との差 gap 点で、レアの来やすさ ×(1 + gap/rarePer)（上限なし：3000点差で×1.5、6000点差で×2、10000点差で×2.67）。
    //        レアのうちブランデーの割合は ×(1 + gap/brandyFull×(brandyMax−1))（1000点差で×2、3000点差で上限×4）
    //  順位：rankP^((順位−1)×rankT) を点差の分にかける（2位×1.10・3位×1.21・4位×1.33・5位×1.46）。6位だけは last6（式を使わない）
    //  かけあわせたレアの確率（rareChance×倍率）は rareCap まで
    //  戦国時代のCPUだけは、この補正の強さを cpuSengoku 倍にする（1.8倍→1.4倍のように、1をこえた分を半分に）。こちらとほかの対戦はそのまま
    comeback: { rarePer: 6000, brandyFull: 3000, brandyMax: 4, rankP: 1.10, rankT: 1, last6: 1.8, rareCap: 0.8, cpuSengoku: 0.5 },
    // あいことば対戦の補正の強さ hc（0〜11。0は今までどおり）。k＝hc/11。どれも、その時点で2位以下の人だけ
    //   レア：来やすさ ×(1 + k×rare)、上限 rareCap + k×capAdd
    //   差し入れ：来やすさ ×(1 + k×giftMul)、間かく gap×(1 − k×gapCut)、margin×(1 − k)。中身は lo が +k×loAdd、hi が +k²×hiAdd（そのぶんベルが減る）
    //   待ち時間：hc が lifeFrom 以上で、注文の時間の減りが 1/(1 + kl×lifeAdd)（kl は lifeFrom で0、11で1）
    //   チップ：得点に ×(1 + k^tipPow×fr^fracPow×(pts + gapPts×min(1, 点差/gapFull)))、fr＝この試合で2位以下だった時間の割合（ずっと負けている人ほど強く、ときどき負ける人には弱く）。ふえた分は「チップ +N」として見せる
    hc: { rare: 1.5, capAdd: 0.1, giftMul: 12, gapCut: 0.75, loAdd: 0.35, hiAdd: 0.55, lifeFrom: 5, lifeAdd: 0.6, pts: 9, gapPts: 1, gapFull: 2500, fracPow: 2, tipPow: 2 },
    online: { helpEvery: 3 },   // helpEvery：時間切れ何回で内勤さんのベル1こ（どのモードでも）
    jamSkip: { jamdog: 200, jamdish: 200, mahjong: 300, chuka: 300 },
    // 「即座に終わらせる」の値下がり（2026-12-26）：犬さがしは1回まちがうごとに−20、中華カードは−40、麻雀はツモ10回ごとに−50。どれも100より下にはならない（皿洗いは下がらない）
    jamSkipDrop: { jamdog: 20, chuka: 40, mahjong: 50 }, jamSkipMin: 100,
    jamMissLock: { jamdog: 1.3, chuka: 1.6 },   // まちがえたあとさわれない秒数（わざとまちがえて安くするより、ふつうに解くほうが得になる長さ）
    // スピード麻雀の点（2026-12-26）：順子・刻子（槓子も刻子あつかい）の合計に、槓子・清一色・一発（ダブリー一発）を足し算でのせる。天和（40×5＝200）がいつもいちばん上
    mj: { seq: 18, trip: 26, kan: 0.5, chin: 1, ipp: 0.5, dbl: 1, ippShow: 0.6, cpu: 45 },   // cpu：ライバル店の麻雀1回の点（シミュレーターのあがりの平均）   // 妨害タスクを「即座に終わらせる」ときに引かれる点数（ベルがあればベルを使ってタダ）   // 対戦：シャンパン・ブランデーの本数差は1本まで。少ない側は少し来やすい
    hiloJoker: 1 / 27,   // ハイロー：ふせたカードがジョーカーになる割合（54まいに2まい）
    dogStar: { chance: 0.1, bonus: 60 },   // 犬さがし：両方にいる子がシャルかチャチャになる割合と、そのときのボーナス点
    chashuWait: 2.5,   // 中華料理カード：「チャー」「シュー」をえらんだまま何秒止まったらツッコミを出すか
    jamRankBase: 1.5,   // 3〜6人のあいことば対戦：妨害のあて先の重み。順位が1つ上がるごとにこの倍率
    chinitsu: 2.5,
    kanBonus: 1.5,   // スピード麻雀をカンしてあがったときの槓子ボーナス（ルールブックのカン3点÷ポン2点）。清一色ともかさなる
    tenho: { chance: 1 / 30, mult: 5, show: 2.0 },   // show：天和の演出の上乗せ秒（2026-12-26 1.4→2.0：あがった手を見る間）   // スピード麻雀の天和（配った時点であがり）：出る割合・点数の倍率。ショットも1つ必ず追加
   // スピード麻雀を清一色であがったときの点数の倍率
    partyJamChuka: 0.5,   // シャンパン・ブランデーで相手に送る妨害のうち、中華料理カードになる割合（のこりはスピード麻雀）
    shotJamDish: 0.2,   // ショットで相手に送る妨害のうち、皿洗い20まいになる割合（のこりは7ひき犬さがし）
    jamDrain: 0.15,   // 対戦：居座っている妨害タスク1つにつき、ほかの注文の待ち時間がこれだけ速く減る（0.15 = 15%）
    rival: {
      easy: { arrive: [2.9, 4.8], work: [3.7, 5.3], /* 2026-12-25 夜：対決やさしめの来店をひとりの平日にそろえたので、勝率が前と同じくらいになるよう arrive 3.6-6.0→2.9-4.8、work 3.8-5.5→3.7-5.3（sim） */ odds: [0.65, 0.25], jamWork: { jamdog: [5, 8], jamdish: [8, 12], mahjong: [6, 10], chuka: [6, 10] } },
      hard: { arrive: [2.04, 3.69], work: [2.4, 3.6], odds: [0.85, 0.11], jamWork: { jamdog: [3, 5], jamdish: [6, 9], mahjong: [4, 7], chuka: [4, 7] }, aim: true, safeLife: 9, losingWork: 0.92, losingGreat: 0.04 },   // 負けているあいだだけ（画面には出さない）：losingWork 1品にかかる時間の倍率、losingGreat 大成功の確率の上乗せ。aim: ショット（＝7ひき犬さがしを送る）を狙う   // arrive はシーズン4で3%みじかく（カード6枚になったこちらとの勝ちやすさを、シーズン3と同じくらいにもどす）
      // 戦国時代のCPU（5店）：むずかしめをもとに、店ごとに来店（arr）・手ぎわ（work の倍率）・大成功の確率を少しずつ変える。どの名前がどの強さかはプレイごとにまぜる
      // jamCap：こちらのカードに居座る妨害（届く前の分もふくむ）はここまで。jamGap：お城からの妨害がこちらに届く間かく（秒）。どちらかにかかる妨害は、ほかの城に行く
      sengoku: { arrive: [2.1, 3.8], work: [2.4, 3.6], odds: [0.85, 0.11], jamWork: { jamdog: [3, 5], jamdish: [6, 9], mahjong: [4, 7], chuka: [4, 7] }, aim: true, safeLife: 9, jamCap: 2, jamGap: 8,
        skill: [{ work: 0.906, great: 0.89, arr: 0.8 }, { work: 0.996, great: 0.87, arr: 0.87 }, { work: 1.133, great: 0.82, arr: 0.96 }, { work: 1.269, great: 0.78, arr: 1.06 }, { work: 1.404, great: 0.74, arr: 1.16 }], jitter: 0.05 }   // arr：注文が来る間かくの倍率（小さいほどお客さんが多い）。強い店2つ・ふつう1つ・弱め2つ。シーズン4：こちらが6枚になった分だけ、手ぎわを4%はやく（シーズン3の終わりと同じ手ごたえ）
    },
    // ★差し入れ（プレゼントボックス）：対戦で2位以下のときだけ。1秒あたり rate2×rateMul^(順位−2) の確率で来る（2位0.004〜6位0.03）。
    //   順位は「margin 点より多く上にいる店」だけで数える（開店すぐの小さい差では来ない）。前のが来てから gap 秒は来ない。開始 from 秒より前・のこり endGap 秒より後は来ない。life 秒で下げられる（マイナスなし・時間切れに数えない）
    //   中身（開けた人が決める）：ベル1こ85%・ベル3こ13%・麻雀牌1%（ほかの全員にスピード麻雀。麻雀なしの人が開けると出ずベル1こに）・出前メニュー1%（ほかの全員に中華カード）
    //   開けると持ち込み料 fee 点（中身に関係なく）
    gift: { rate2: 0.004, rateMul: 1.655, margin: 300, gap: 30, from: 30, endGap: 12, life: 20, fee: 30, odds: { bell: 0.81, bell3: 0.13, mahjong: 0.01, demae: 0.01, lo: 0.03, hi: 0.01 }, pts: { lo: 150, hi: 400 } },
    sengokuNames: ['いちご城', 'メロン城', 'ぷりん城', 'もなか城', 'だんご城'],   // 戦国時代の CPU のお店（つくった名前）
    seats: 8, maxTasks: 5,                  // 席の数・注文カードのさいだい枚数（モードに maxTasks があればそちら。シーズン4から華金・戦国時代は6枚。妨害の専用枠はなく、同じ枠に入る）
    // ブランデーのごほうび（シーズン4）：ブランデーを出したあとの5タスクの点を上乗せ。[普通, レア, 超レア] の割合。大成功と成功で別。失敗も5つに数える（マイナスは増やさない）。
    //   妨害・皿洗い（グラスみがき）・差し入れは数えない。ショットは数える。5つ目がまとめて出すお通し・ビールなら、そのまとめ全部に。効果中にまたブランデーを出したら、のこり5にもどす
    brandyBuff: { n: 5, great: [0.5, 0.4, 0.3], good: [0.25, 0.2, 0.15] },
    failBell: 3,                            // 失敗この回数ごとに内勤さんのベル +1（時間切れ3回ごとの +1 とは別に数える。シーズン4）
    firstOrder: [0.4, 1.4],                 // すわってから最初の注文まで（秒）
    noOtoshi: 0.1,
    otoshiFirst: 3,                         // 開店から最初のこの人数は、お通しを断らない（対戦で差が出ないように）                          // お通しを断るお客さんの割合（最初からドリンクを頼む）
    angryLeave: 2,                          // 時間切れがこの回数になったら怒って帰る
    life: { normal: 30, rare: 43 },        // 注文が消えるまでの秒数
    firstCustomer: 0.6,                     // 最初のお客さんが来るまで
    noSpawnLast: 6,                         // のこりこの秒数になったら新しいお客さんは来ない
    // 注文の出やすさ（通常）
    // ボードゲーム（カード・ハイロー・犬さがし）は合計12のまま。ソフトドリンクはお酒より少なめ
    weights: { beer: 30, lemon: 16, midori: 10, oolong: 10, greentea: 5, cola: 5, oolongtea: 5, cheki: 7, cardgame: 4, hilo: 4, dogfind: 4, omurice: 1.5 },   // お絵描きオムライスはまれ // お通しは、どのお客さんも最初に1回
    rare: ['chacha', 'shar', 'champ', 'brandy'],
    rareWeights: { chacha: 1, shar: 1, champ: 1, brandy: 0.3 },   // ブランデーは超レア
    rareChance: 0.16, rareFrom: 10, maxRare: 1,
    crane: { chance: 0.7, from: 15, endGap: 30, retry: 0.8, retryGap: [15, 30], retryEnd: 10 },   // ★★クレーンゲーム：始まるときに chance の確率で「この回は出る」と決め、from 秒〜（制限時間−endGap）秒のどこかで出す（1プレイに最大1回・平均0.7回。ほかのレアの回数は食わない）
    kosaChance: 0.18,                       // サワー・ハイが「濃いめ」になる確率
    score: {
      normal: { great: 125, good: 70, fail: -50, miss: 0 },   // miss=ハイローのはずれ・ひきわけ（マイナスなし）
      rare: { great: 360, good: 220, fail: -100 },
      superRare: { great: 480, good: 290, fail: -100 },   // ブランデー
      shot: { great: 180, good: 110, fail: -50 },        // ボーナスのショット
      dish: { great: 180, good: 110, fail: -50 },
      jam: { great: 40, good: 40, fail: 0 },             // 妨害タスク（少しだけ点が入る）        // 皿洗い
      expire: { normal: -40, rare: -70, otoshi: -150 }   // お通しを落とすとお客さんがブチギレて帰る
    },
    // シャンパン救済：この経過秒数の時点で、直前1分にシャンパン（ブランデー）が出ていなければ、次の注文を強制でシャンパンに
    champRescue: { at: [60, 120], window: 60, brandy: 0.08 },
    clearHeal: 1.5,                         // シャンパン・ブランデー以外を成功させると、ほかの注文の待ち時間がこれだけ（秒）回復
    kosaBonus: 50,                          // 濃いめを成功させたときのボーナス
    streak: { per: 25, max: 120 },          // てきぱきボーナス：同じメニュー連続 (n-1)×per、上限max
    walk: 64,                               // お客さんの歩く速さ（ドット/秒）
    beer: { rate: 0.42, great: [0.72, 0.80], good: [0.60, 0.72], minPour: 0.08, tilt: Math.PI / 4, upright: 0.8 }, // tilt=はじめのかたむき、upright=この量でまっすぐになる // 手をはなしたときの金色の量。0.80より上は泡があふれる
    sour: { rate: 0.34, rateB: 0.39, tapMin: 0.02, great: 0.04, good: 0.09, serve: 0.89, full: 0.98 }, // rateB=割り物（多く入れるほう）。2026-12-25 0.34→0.39、serve 0.90→0.89（はなしてよい幅の時間を前と同じくらいに） // serve以上ではなすと提供、full以上は「いれすぎ！」
    otoshi: { great: 5, good: [4, 6] },
    omurice: { need: 560, needUsagi: 500, heat: 5, step: 4, near: 3.5, skip: 4, great: 0.35 },   // お絵描きオムライス（★超レア：点は superRare）：heat=最初のレンチン秒（この間は待ち時間が減らない）。need=線の長さの合計（ドット）で完成（うさぎの下絵は短いので needUsagi）。重なりの割合（線を step ドットおきの点に直し、near ドット以内に前の点がある割合。同じ線のすぐ前 skip 点はのぞく）が great 以下なら大成功、上なら成功
    chacha: { drag: 1 / 650, click: 0.08, angerDrag: 1 / 240, angerClick: 0.22, angerDecay: 0.12 },
    shar: { great: [1.6, 2.4], good: [1.2, 2.8] },     // おしている秒数
    champ: { corkHold: 0.8, glasses: [2, 4], rate: 0.82, great: [0.60, 0.93], good: [0.45, 0.98], ice2: 35 },   // 2026-12-25 注ぐ速さ0.55→0.82（1.5倍）、大成功の幅を少し広げた   // ice2: 氷2このグラス1つごとの減点
    cheki: { period: 0.85, blink: 0.2, late: 0.2 },
    soft: { rate: 0.39, tapMin: 0.02, serve: 0.89, full: 0.98 },   // 2026-12-25 0.34→0.39・serve 0.90→0.89       // ソフトドリンク：serve以上ではなすと提供、full以上は「いれすぎ！」
    shot: { rate: 0.8, great: [0.75, 1.0], good: [0.60, 0.75], manteki: 0.97, mantekiBonus: 60 }, // ボーナスのショット（1秒ちょっとでいっぱい）。あふれなければ多いほどいい。manteki以上はまんテキボーナス
    dish: { plates: 10, stroke: 36, turn: 6, click: 0.5, every: 10 },  // 皿洗い：お通しをevery回出すごとに発生。片道strokeドットのひとなでで1まい（5往復で完了）。turnドットもどると折り返し
    shotEvery: 3                                                         // 3こ同時に出す・同じメニューを3れんぞくでショットが1つ追加
  };
  G.CFG = CFG;
  K.setConfig(CFG);

  var SHORT = { gift: '差し入れ', crane: 'クレーン', omurice: 'オムライス', chuka: '中華', jamdish: TD.T.dishName === 'グラスみがき' ? 'グラス20' : '皿洗い20', jamdog: '犬さがし', mahjong: '麻雀', greentea: '緑茶', cola: 'コーラ', oolongtea: 'ウーロン茶', shot: 'ショット', dish: TD.T.dishName, dogfind: '犬さがし', beer: (TD.T.drinks && TD.T.drinks.beer) || 'ビール', lemon: 'レモン', otoshi: TD.T.otoshiName, midori: (TD.T.drinks && TD.T.drinks.midori) || '緑ハイ', oolong: (TD.T.drinks && TD.T.drinks.oolong) || 'ウーロンハイ', cheki: 'チェキ', chacha: TD.T.dogB.name, shar: TD.T.dogA.name, champ: 'シャンパン', brandy: 'ブランデー', cardgame: 'カード', hilo: 'ハイロー' };
  var SOURS = { lemon: 1, midori: 1, oolong: 1 };
  var STREAK_GROUP = { oolongtea: 'oolong', greentea: 'midori' };
  var CAT = { gift: 'bonus', cardgame: 'game', hilo: 'game', dogfind: 'game', dish: 'work', shot: 'bonus', jamdog: 'jam', jamdish: 'jam', mahjong: 'jam', chuka: 'jam' };
  var CARD_COL = TD.T.ui === 'dreamy' ? { normal: ['#f6fcff', '#5aa2d2'], rare: ['#fff0b8', '#c8902a'], game: ['#eef2ff', '#6a7ad8'], work: ['#eef9f2', '#4a9a6a'], bonus: ['#fff3ea', '#e8803a'], jam: ['#fff59a', '#ff4fa0'] } : { normal: ['#fff6fa', '#8a6a9a'], rare: ['#fff0b8', '#c8902a'], game: ['#f0f6ff', '#6a8ac8'], work: ['#eff9f0', '#5a9a6a'], bonus: ['#fff3ea', '#e8803a'], jam: ['#d9c2ea', '#5aa82a'] };   // 妨害は毒っぽい紫と緑

  // ================= 画面 =================
  var W = 270, H = 520;
  var HUD_H = 20, SHOP_Y = 20, CARD_Y = 155, CARD_H = 48, COOK_Y = 207;
  var R = 2;
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('game'), ctx = cv.getContext('2d');
  var shopBuf = null, sx = null;
  var FONT = K.FONT, text = K.text, rr = K.rr;

  function cookBox() { return { x: 4, y: COOK_Y, w: W - 8, h: H - COOK_Y - 6 }; }
  function maxT() { return (st.M && st.M.maxTasks) || CFG.maxTasks; }   // このモードの注文カードのさいだい枚数
  function slotRect(i) { var n = maxT(), w = n > 5 ? 40 : 48, g = n > 5 ? 4 : 4; return { x: 5 + i * (w + g), y: CARD_Y, w: w, h: CARD_H }; }

  var view = { x: 0, y: 0, s: 1 }, lastIW = 0, lastIH = 0;
  function resize() {
    var iw = window.innerWidth || 390, ih = window.innerHeight || 844;
    lastIW = window.innerWidth; lastIH = window.innerHeight;
    var nh = Math.round(W * ih / iw);
    H = Math.max(470, Math.min(540, nh));
    var scale = Math.min(iw / W, ih / H);
    var dpr = window.devicePixelRatio || 1;
    R = Math.max(2, Math.min(3, Math.round(scale * dpr)));
    cv.width = W * R; cv.height = H * R;
    var cw = Math.floor(W * scale), ch = Math.floor(H * scale);
    var offX = Math.floor((iw - cw) / 2), offY = Math.floor((ih - ch) / 2);
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    cv.style.left = offX + 'px'; cv.style.top = offY + 'px';
    view = { x: offX, y: offY, s: scale };
    var ds = document.documentElement.style;
    ds.setProperty('--gw', cw + 'px'); ds.setProperty('--gx', offX + 'px'); ds.setProperty('--gy', offY + 'px');
  }

  // ================= 状態 =================
  var st = { mode: 'title', confetti: [], dogs: [], t: 0, cust: [], tasks: [], cast: [], pops: [], sel: null, seats: [], door: 0 };
  G.state = function () { return st; };
  var uid = 1;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function lsGet(k, d) { try { var v = window.localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) {} }
  // ベストスコアの保存先。点数のつけかたを変えたら番号を上げて、前の記録は消す
  // 画面の下半分（調理画面・注文カード）の色。どりちゅみは紺と水色
  var UI = TD.T.ui === 'dreamy' ? { light: true, bg: '#bfe2f6', hud: '#a6d8f0', line: '#ffffff', cards: '#d6eefb', slot: '#7ab4dc', cook: '#11204f', grid: 'rgba(166,216,240,0.05)', arch: 'rgba(166,216,240,0.16)', leaf: 'rgba(166,216,240,0.09)' }   // 調理画面はお店のじゅうたんの濃紺（明るさはリリロゼの調理画面と同じ。泡や炭酸が見やすいように）
    : { bg: '#1a1028', hud: '#1a0e1e', line: '#ff86b4', cards: '#24142e', slot: '#5a4a6a', cook: '#2e1c3a', grid: 'rgba(255,214,228,0.07)', arch: 'rgba(232,132,168,0.20)', leaf: 'rgba(232,132,168,0.14)' };
  var BEST_KEY = TD.T.keySuffix ? 'eto_dbest1_' : 'eto_best3_';   // どりちゅみは最高点を別に保存
  var BEST_MODES = ['easy', 'busy', 'vsEasy', 'vsHard', 'sengoku'];   // トップページにベストを出すモード（CPU戦は 2026-12-26 から残す）
  ['eto_best_', 'eto_best2_'].forEach(function (old) { lsDel(old + 'easy'); lsDel(old + 'busy'); });

  function initCast() {
    st.erii = { x: 150, tx: 150, walk: 0, joyT: 0 };
    st.cast = S.CASTS.map(function (c, i) { return { i: i, rare: !!c.rare, dy: c.dy || 0, zone: c.zone || null, state: 'off', timer: c.rare ? rnd(4, 10) : 2 + i * 5 + Math.random() * 4, x: V.STAFF_X, tx: 0, walk: 0, joyT: 0 }; });
  }

  function reset(mode) {
    st.modeKey = mode; st.M = CFG.modes[mode];
    st.cust = []; st.tasks = []; st.pops = []; st.sel = null; st.seats = [];
    st.lastChampAt = -999; st.lastCount = null; st.queue = []; st.otoshiN = 0; st.party = []; st.lastShotT = -1; st.streakCust = []; st.forceChamp = false; st.rescueIdx = 0; st.partyN = 0; st.help = 0; st.oppLeft = false; st.custN = 0; st.giftAt = null; st.giftN = 0; st.giftOpened = 0; st.jamInAt = null; st.badgeRank = null; st.badgeT = null; st.bb = null;
    st.mjLove = !!(st.M.online && G.mjLove);   // あいことば対戦の「麻雀大好きモード」：送りあう妨害がぜんぶスピード麻雀
    st.score = 0; st.left = st.M.time || CFG.time; st.elapsed = 0; st.spawnT = CFG.firstCustomer;
    st.streak = { menu: null, n: 0 }; st.maxStreak = 0;
    st.stats = { great: 0, good: 0, fail: 0, expire: 0, served: 0 };
    rivalInit();
    st.flash = null; st.photo = null; st.hint = null; st.hurry = false; st.confetti = [];
  }

  G.start = function (mode) {
    resize();   // 始めるときにも画面の大きさを測りなおす
    reset(mode);
    st.hc = st.M.online ? Math.max(0, Math.min(11, Math.floor(+G.netHc || 0))) : 0; st.behindT = 0;
    st.mode = 'count'; st.cd = 3.0; st.lastCd = 4;
    if (st.M.practice) { st.mode = 'play'; st.goT = 9; st.pr = null; st.prMenu = null; }   // 注文練習はカウントなしで、すぐ一覧から選べる
    hide('title'); hide('result'); show('hud'); if (TD.Rank) TD.Rank.hideReg();
    A.bgmTempo(st.M.bpm);
    if (!A.muted()) A.bgmStart(true, st.M.music);
  };
  G.toTitle = function () {
    if (G.net && G.net.leave) G.net.leave();   // あいことば対戦の部屋から出て、あいことばも表示もまっさらに（どのモードから戻っても）
    endHold();
    st.mode = 'title'; st.cust = []; st.tasks = []; st.sel = null; st.seats = []; st.flash = null; st.photo = null;
    hide('result'); hide('hud'); show('title'); if (TD.Rank) TD.Rank.hideReg();
    refreshBest();
    A.bgmTempo(CFG.modes.easy.bpm);
    A.titleStart();   // タイトル画面の曲（一度でも画面に触れていれば）
  };

  // ================= お客さん =================
  function jamDrainRate() { return (st.M && st.M.jamDrain) || CFG.jamDrain; }   // 妨害1つあたりの待ち時間の減り（華金は少し強め）
  // 妨害ひとつぶんの減り。華金はスピード麻雀・中華料理カード（シャンパン・ブランデー枠）がさらに強め
  function jamDrainOf(menu) { return (st.M && st.M.jamDrainRare && (menu === 'mahjong' || menu === 'chuka')) ? st.M.jamDrainRare : jamDrainRate(); }
  function jamDrainSum(list) { var d = 0; list.forEach(function (o) { if (o.jam && !o.done) d += jamDrainOf(o.menu); }); return d; }
  function partyOn() { return st.tasks.some(function (t) { return t.def.party; }); }
  // 対戦のときだけ：シャンパン・ブランデーの本数を、こちらとライバル店で1本差までにそろえる
  // 'block' = もう1本多いので出さない、'behind' = 少ないので少し来やすく、'' = ふつう
  function partyGate(mine, other, hi0) {
    if (!st.rv) return '';
    // 3〜6人（あいことば対戦・戦国時代）：いちばん少ない人より1本多ければ出さない、いちばん多い人より少なければ少し来やすく（全員の差が1本までにそろう）
    var hi = hi0 != null ? hi0 : (st.multi && st.rv.partyMax != null ? st.rv.partyMax : other);
    if (mine >= other + CFG.vsParty.lead) return 'block';
    return mine < hi ? 'behind' : '';
  }
  // 逆転のしくみ：my＝自分の点、others＝ほかの店（人）の点。{ rare: レアの来やすさの倍率, brandy: レアのうちブランデーの割合の倍率 }
  function luckOf(my, others) {
    if (!others || !others.length) return { rare: 1, brandy: 1 };
    var c = CFG.comeback, gap = Math.max(0, Math.max.apply(null, others) - my);
    var rank = 1 + others.filter(function (v) { return v > my; }).length;
    var rk = rank >= 6 ? c.last6 : Math.pow(c.rankP, (rank - 1) * c.rankT);
    var hk = rank > 1 ? hcK() : 0;
    return { rare: (1 + gap / c.rarePer) * rk * (1 + hk * CFG.hc.rare), brandy: 1 + Math.min(1, gap / c.brandyFull) * (c.brandyMax - 1) };
  }
  G.luckOf = luckOf;
  function hcK() { return st.hc ? st.hc / 11 : 0; }
  function rareCapNow() { return CFG.comeback.rareCap + hcK() * CFG.hc.capAdd; }
  // 2位以下のときの得点の倍率（あいことば対戦の補正の強さが0なら1）
  function hcMul() {
    var k = Math.pow(hcK(), CFG.hc.tipPow); if (!k) return 1;
    var o = oppScores(); if (!o.length) return 1;
    var top = Math.max.apply(null, o); if (top <= st.score) return 1;
    var c = CFG.hc, fr = hcFrac();
    return 1 + k * Math.pow(fr, c.fracPow) * (c.pts + c.gapPts * Math.min(1, (top - st.score) / c.gapFull));
  }
  // この試合で2位以下だった時間の割合（はじめの20秒は数えないぶん、ゆっくり立ち上がる）
  function hcFrac() { return Math.min(1, (st.behindT || 0) / Math.max(20, st.elapsed)); }
  function hcBehind() { var o = oppScores(); return o.length > 0 && Math.max.apply(null, o) > st.score; }
  // 2位以下のときの、注文の時間の減りの倍率（hc が lifeFrom より下なら1）
  function hcLife() {
    var c = CFG.hc; if (!st.hc || st.hc < c.lifeFrom || !hcBehind()) return 1;
    var kl = (st.hc - c.lifeFrom + 1) / (11 - c.lifeFrom + 1); return 1 / (1 + kl * c.lifeAdd);
  }
  // こちらから見たほかの店の点（ひとり営業は空）
  function oppScores() {
    if (st.cpus) return st.cpus.map(function (c) { return c.score; });
    if (st.multi && st.peers) { var a = st.peers.filter(function (p) { return !p.left; }); return (a.length ? a : st.peers).map(function (p) { return p.sc; }); }
    return st.rv ? [st.rv.score] : [];
  }
  // CPUから見たほかの店の点（こちら＋ほかの城）
  function rvOthers(rv) { return [st.score].concat(st.cpus ? st.cpus.filter(function (c) { return c !== rv; }).map(function (c) { return c.score; }) : []); }
  function topOf(list) { return Math.max.apply(null, list); }
  // ブランデーの重み：レアのうちブランデーの割合が bm 倍になるように
  function brandyWeight(bm) {
    var b = CFG.rareWeights.brandy, o = 0; CFG.rare.forEach(function (k) { if (k !== 'brandy') o += CFG.rareWeights[k] || 1; });
    var sh = Math.min(0.6, b / (o + b) * (bm || 1)); return sh / (1 - sh) * o;
  }
  function rareW(k, L) { return k === 'brandy' ? brandyWeight(L && L.brandy) : (CFG.rareWeights[k] || 1); }
  function pickParty(bm) { return Math.random() < Math.min(0.5, CFG.champRescue.brandy * (bm || 1)) ? 'brandy' : 'champ'; }
  function craneTime() { var tm = st.M.time || CFG.time; return Math.random() < CFG.crane.chance ? rnd(CFG.crane.from, tm - CFG.crane.endGap) : null; }
  // クレーンをつかみそこねたら、同じプレイの中でもう一度（確率 retry、retryGap 秒あけて。時間が足りなければなし）
  function craneRetry() { var at = st.elapsed + rnd(CFG.crane.retryGap[0], CFG.crane.retryGap[1]); return Math.random() < CFG.crane.retry && at < st.elapsed + st.left - CFG.crane.retryEnd ? at : null; }
  function pickMenu() {
    // シャンパン救済（すでにシャンパンかブランデーが出ていればしない。ほかのレアがいても出す）
    var gate = st.rv ? partyGate(st.partyN, st.rv.partyN) : '';
    var L = st.rv ? luckOf(st.score, oppScores()) : null;   // 逆転のしくみ（対戦だけ）
    if (st.forceChamp) {
      st.forceChamp = false;
      if (!partyOn() && gate !== 'block') return pickParty(L && L.brandy);
    }
    if (st.craneAt != null && st.elapsed >= st.craneAt) { st.craneAt = null; st.craneN = (st.craneN || 0) + 1; return 'crane'; }
    if (st.craneRetryAt != null && st.elapsed >= st.craneRetryAt && !st.tasks.some(function (t) { return t.menu === 'crane'; })) { st.craneRetryAt = null; st.craneRetryN = (st.craneRetryN || 0) + 1; return 'crane'; }   // 失敗したあとの再挑戦   // ★★クレーンゲーム（この回に出ると決まっていて、その時間をすぎた最初の注文）
    var rareOn = st.tasks.filter(function (t) { return t.def.rare; }).length;
    if (gate === 'behind' && !partyOn() && rareOn < CFG.maxRare && st.elapsed > CFG.rareFrom && Math.random() < CFG.vsParty.catchup) return pickParty(L && L.brandy);
    // 同じレアは同時に2つ出さない
    var rareOk = CFG.rare.filter(function (k) { return !st.tasks.some(function (t) { return t.menu === k; }) && !(gate === 'block' && K.defs[k].party); });
    var luck = L ? L.rare : 1;
    if (st.elapsed > CFG.rareFrom && rareOn < CFG.maxRare && rareOk.length && Math.random() < Math.min(rareCapNow(), CFG.rareChance * luck)) {
      var rt = 0; rareOk.forEach(function (k) { rt += rareW(k, L); });
      var rr2 = Math.random() * rt;
      for (var ri = 0; ri < rareOk.length; ri++) { rr2 -= rareW(rareOk[ri], L); if (rr2 <= 0) return rareOk[ri]; }
      return rareOk[0];
    }
    var tot = 0, k;
    for (k in CFG.weights) tot += CFG.weights[k];
    var r = Math.random() * tot;
    for (k in CFG.weights) { r -= CFG.weights[k]; if (r <= 0) return k; }
    return 'beer';
  }
  function spawnCustomer() {
    var free = [];
    for (var i = 0; i < CFG.seats; i++) if (!st.seats[i]) free.push(i);
    if (!free.length) return false;
    var seat = free[Math.floor(Math.random() * free.length)];
    var look = S.randomLook();
    var c = { id: uid++, look: look, spr: S.personSprites(look), seat: seat, x: V.DOOR_X, state: 'in', t: 0, mood: 'idle',
      want: st.M.want[0] + Math.floor(Math.random() * (st.M.want[1] - st.M.want[0] + 1)), noOtoshi: ++st.custN > CFG.otoshiFirst && Math.random() < CFG.noOtoshi, done: 0, strikes: 0, orderT: rnd(CFG.firstOrder[0], CFG.firstOrder[1]), task: null, fx: null };
    st.seats[seat] = c;
    st.cust.push(c);
    A.sfx('bell');
    return true;
  }
  function makeTask(c, forced) {
    var menu = forced || (c.orders || c.noOtoshi ? pickMenu() : 'otoshi');
    if (!c.orders && c.noOtoshi && !forced) addPop(V.seatX(c.seat), SHOP_Y + 26, TD.T.otoshiName + 'なしで', '#ffffff', 9);
    c.orders = (c.orders || 0) + 1;
    var def = K.defs[menu];
    var life = (def.rare ? CFG.life.rare : CFG.life.normal) * (st.M.life || 1);   // 華金は少しシビア
    var T = { id: uid++, menu: menu, def: def, seat: c.seat, cust: c, life: life, max: life, kosa: !!SOURS[menu] && Math.random() < CFG.kosaChance, born: st.elapsed };
    if (def.party) { st.lastChampAt = st.elapsed; st.forceChamp = false; st.partyN++; }
    def.init(T);
    c.task = T;
    st.tasks.push(T);
    A.sfx('tap', 0);
  }
  // スタッフのタスク（皿洗い）：お客さんはいない
  function makeStaffTask(menu) {
    var def = K.defs[menu];
    var T = { id: uid++, menu: menu, def: def, seat: -1, cust: null, staff: true, life: 1, max: 1, born: st.elapsed };
    def.init(T);
    st.tasks.push(T);
    A.sfx('tap', 0);
    if (def.jam) T.jam = true;
    if (def.gift) { T.gift = true; T.life = T.max = CFG.gift.life; addPop(W / 2, CARD_Y + 24, 'お客さんから差し入れ！', '#ffe07a', 12); A.sfx('bell'); return; }
    addPop(W / 2, CARD_Y + 24, menu === 'dish' ? (TD.T.dishName === 'グラスみがき' ? 'グラスがくもってきた！' : 'お皿がたまってきた！') : (def.jam ? 'ライバル店から妨害が来た！' : ''), def.jam ? '#ff8aa8' : '#9ae8ff', 12);
  }
  // 割りこみの注文（皿洗い・ショット）：カードに空きができたらすぐ入れる
  function processQueue() {
    for (var i = 0; i < st.queue.length && st.tasks.length < maxT(); i++) {
      var q = st.queue[i];
      if (q.menu === 'gift') {
        makeStaffTask('gift');
      } else if (q.menu === 'dish') {
        if (st.tasks.some(function (t) { return t.menu === 'dish'; })) continue;
        makeStaffTask('dish');
      } else if (q.menu === 'jamdog' || q.menu === 'jamdish' || q.menu === 'mahjong' || q.menu === 'chuka') {
        makeStaffTask(q.menu);
      } else {
        var ok = function (c) { return c.state === 'sit' && !c.task && c.orders; };
        var pool = q.cands.filter(ok);
        if (!pool.length) pool = st.cust.filter(ok);
        if (!pool.length) continue;
        var c = pool[Math.floor(Math.random() * pool.length)];
        makeTask(c, 'shot'); c.firstDrink = false;
        addPop(V.seatX(c.seat), SHOP_Y + 26, 'ショット！', '#ffe07a', 11);
      }
      st.queue.splice(i, 1); i--;
    }
  }
  // ショットの条件：華金は同じメニュー3れんぞく目から毎回・3こ同時、平日（shotN）は2れんぞく目から毎回・2こ以上同時
  function streakShot(n) { return n >= ((st.M && st.M.shotN) || CFG.shotEvery); }   // 華金も3れんぞく目から先は出すたびに毎回
  function batchShotN() { return (st.M && st.M.shotN) || CFG.shotEvery; }
  function queueShot(cands) {
    if (st.lastShotT === st.t) return;   // 同じしゅんかんに2つは積まない
    st.lastShotT = st.t;
    if (st.queue.filter(function (q) { return q.menu === 'shot'; }).length >= 2) return;
    st.queue.push({ menu: 'shot', cands: cands.filter(Boolean) });
    sendJam(shotJam());   // 対戦中なら、ライバル店に7ひき犬さがし（2割は皿洗い20まい）の妨害
  }
  function leave(c, mood) {
    c.state = 'down'; c.t = 0; c.mood = mood; c.task = null;
    c.moodT = 0;
  }
  // 注文が終わったあと：満足したら帰る、まだなら次の注文を考える
  function afterOrder(c, kind, menu) {
    c.task = null;
    c.fx = { kind: kind, t: 0 };
    if (kind === 'mad') c.strikes++;
    else c.done++;
    if (c.strikes >= CFG.angryLeave) leave(c, 'mad');
    else if (c.done + c.strikes >= c.want) leave(c, c.strikes ? 'idle' : 'joy');
    else if (menu === 'otoshi') { c.orderT = 0; c.firstDrink = true; addPop(V.seatX(c.seat), SHOP_Y + 30, 'ドリンクは？', '#ffffff', 9); } // お通しのあとすぐ1杯目
    else c.orderT = rnd(st.M.next[0], st.M.next[1]);  // 出してから次の注文まで（秒、モードごと）
  }
  // 1分・2分の時点で、直前1分にシャンパンがなければ次の注文をシャンパンに
  function checkChampRescue() {
    var cr = CFG.champRescue;
    if (st.rescueIdx >= cr.at.length || st.elapsed < cr.at[st.rescueIdx]) return;
    st.rescueIdx++;
    if (st.left <= CFG.noSpawnLast || partyOn() || st.elapsed - st.lastChampAt < cr.window) return;
    st.forceChamp = true;
    // 注文のないお客さん（お通しはもう出した人）がいれば、すぐ注文してもらう
    var c = st.cust.filter(function (o) { return o.state === 'sit' && !o.task && o.orders; }).sort(function (a, b) { return a.orderT - b.orderT; })[0];
    if (c) c.orderT = Math.min(c.orderT, 0.3);
  }
  function updateCustomers(dt) {
    st.cust.forEach(function (c) {
      c.t += dt;
      if (c.fx) { c.fx.t += dt; if (c.fx.t > 1.2) c.fx = null; }
      var sx2 = V.seatX(c.seat);
      if (c.state === 'in') {
        c.x = Math.min(sx2, c.x + CFG.walk * dt);
        if (c.x >= sx2) { c.state = 'hop'; c.t = 0; }
      } else if (c.state === 'hop') {
        if (c.t >= 0.35) { c.state = 'sit'; c.t = 0; }
      } else if (c.state === 'sit') {
        if (!c.task && st.mode === 'play') c.orderT -= dt;
      } else if (c.state === 'down') {
        c.moodT += dt;
        if (c.t >= 0.6) { c.state = 'out'; c.t = 0; if (st.seats[c.seat] === c) st.seats[c.seat] = null; }
      } else if (c.state === 'out') {
        c.x -= CFG.walk * 1.1 * dt;
        if (c.x <= V.DOOR_X) c.state = 'gone';
      }
    });
    st.cust = st.cust.filter(function (c) { return c.state !== 'gone'; });
    // 注文：割りこみ（皿洗い・ショット）→ お通しのあとの1杯目のドリンク → ほか（カードに空きがあればすぐ）
    if (st.mode === 'play') {
      processQueue();
      st.cust.filter(function (c) { return c.state === 'sit' && !c.task && c.orderT <= 0; })
        .sort(function (a, b) { return (b.firstDrink ? 1 : 0) - (a.firstDrink ? 1 : 0); })
        .forEach(function (c) {
          if (st.tasks.length < maxT()) { makeTask(c); c.firstDrink = false; }
          else if (!c.firstDrink) c.orderT = 0.6;
        });
    }
    // 入口のドア
    var near = st.cust.some(function (c) { return (c.state === 'in' || c.state === 'out') && c.x < 34; });
    st.door += ((near ? 1 : 0) - st.door) * Math.min(1, dt * 10);
  }

  // ================= ときどき歩くシャルとチャチャ（見た目だけ） =================
  function updateDogs(dt) {
    st.dogT = (st.dogT == null ? 8 : st.dogT) - dt;
    if (st.dogT <= 0 && st.dogs.length < 2) {
      st.dogT = rnd(12, 24);
      var kind = Math.random() < 0.5 ? 'shar' : 'cha', dir = Math.random() < 0.5 ? 1 : -1;
      st.dogs.push({ kind: kind, dir: dir, x: dir > 0 ? -20 : W + 20, t: 0, sitAt: Math.random() < 0.5 ? rnd(60, W - 60) : null, sitT: 0, speed: rnd(30, 42) });
      if (Math.random() < 0.25) st.dogs.push({ kind: kind === 'shar' ? 'cha' : 'shar', dir: dir, x: dir > 0 ? -50 : W + 50, t: 0, sitAt: null, sitT: 0, speed: 38 });
    }
    st.dogs.forEach(function (d) {
      d.t += dt;
      if (d.sitAt != null && Math.abs(d.x - d.sitAt) < 2 && d.sitT < 1.8) { d.sitT += dt; return; }
      d.x += d.dir * d.speed * dt;
    });
    st.dogs = st.dogs.filter(function (d) { return d.x > -60 && d.x < W + 60; });
  }

  // ================= キャスト =================
  function updateCast(dt) {
    var e = st.erii;
    var T = selTask();
    e.tx = T && !T.staff ? Math.max(64, Math.min(224, V.seatX(T.seat))) : 150;
    if (st.mode === 'title') e.tx = 140;
    var d = e.tx - e.x;
    if (Math.abs(d) > 1) { e.x += Math.sign(d) * Math.min(Math.abs(d), 46 * dt); e.walk += dt; } else e.walk = 0;
    e.joyT = Math.max(0, e.joyT - dt);
    if (st.prizeHug) { st.prizeHug.t -= dt; if (st.prizeHug.t <= 0) st.prizeHug = null; }
    var onStage = st.cast.filter(function (c) { return c.state !== 'off'; }).length;
    st.cast.forEach(function (c) {
      c.joyT = Math.max(0, c.joyT - dt);
      if (c.state === 'off') {
        c.timer -= dt;
        if (c.timer <= 0) {
          if (onStage >= (TD.T.maxCast || 3)) { c.timer = c.rare ? 1 : 3; return; }
          c.state = 'enter'; c.x = V.STAFF_X; onStage++;
          var tries = 0;
          do { c.tx = c.zone ? rnd(c.zone[0], c.zone[1]) : rnd(70, 222); tries++; } while (tries < 8 && (Math.abs(c.tx - e.tx) < 26 || st.cast.some(function (o) { return o !== c && o.state !== 'off' && Math.abs(o.tx - c.tx) < 24; })));
        }
      } else if (c.state === 'enter' || c.state === 'exit') {
        var tx = c.state === 'enter' ? c.tx : V.STAFF_X;
        var dd = tx - c.x;
        if (Math.abs(dd) > 1) { c.x += Math.sign(dd) * Math.min(Math.abs(dd), 40 * dt); c.walk += dt; }
        else if (c.state === 'enter') { c.state = 'stay'; c.timer = rnd(6, 14); c.walk = 0; }
        else { c.state = 'off'; c.timer = c.rare ? rnd(3, 8) : rnd(8, 18); c.walk = 0; }   // ときどき入るキャストさんは多めにはときどき
      } else if (c.state === 'stay') {
        c.timer -= dt;
        if (c.timer <= 0) { c.state = 'exit'; }
      }
    });
  }

  // ================= タスク =================
  function selTask() { if (!st.sel) return null; for (var i = 0; i < st.tasks.length; i++) if (st.tasks[i].id === st.sel) return st.tasks[i]; return null; }
  G.selTask = selTask;
  // まとめてつくれる注文（ビール・お通し）のグループ
  // つくりはじめたかどうか（ビールは注ぎはじめた、お通しは1回でも盛った）
  function started(m) { return m.menu === 'beer' ? (m.s.fill > 0 || !!m.s.serve) : (m.menu === 'otoshi' ? m.s.n > 0 : false); }
  function group(T) {
    if (!T || !T.def.batch) return T ? [T] : [];
    var list;
    if (T.lockId) {
      // つくりはじめたまとめは、そのときのメンバーのまま（あとから来た注文は入れない）
      list = st.tasks.filter(function (x) { return !x.done && x.lockId === T.lockId; });
      if (list.indexOf(T) < 0) list.push(T);
    } else {
      var others = st.tasks.filter(function (x) { return x !== T && !x.done && x.menu === T.menu && !x.lockId; }).sort(function (a, b) { return a.life - b.life; }).slice(0, T.def.batch - 1);
      list = [T].concat(others);
      if (list.some(started)) { var lid = T.id; list.forEach(function (m) { m.lockId = lid; }); }
    }
    return list.sort(function (a, b) { return a.seat - b.seat; });
  }
  G.group = group;
  function select(T) {
    var cur = selTask();
    if (cur === T) return;
    endHold();
    st.sel = T ? T.id : null;
    if (T) A.sfx('select');
  }
  function removeTask(T) {
    st.tasks = st.tasks.filter(function (x) { return x !== T; });
    if (st.sel === T.id) {
      st.sel = null;
      // 同じメニュー（ウーロンハイとウーロン茶、緑ハイと緑茶はなかま）があれば、残り時間がいちばん短いものへ自動で移る
      if (!T.def.rare) {
        var gk = STREAK_GROUP[T.menu] || T.menu;
        var next = st.tasks.filter(function (x) { return (STREAK_GROUP[x.menu] || x.menu) === gk; }).sort(function (a, b) { return a.life - b.life; })[0];
        if (next) st.sel = next.id;
      }
    }
  }
  // 妨害タスクを「即座に終わらせる」：点数を引いて（ベルがあればベルを使ってタダで）すぐ片づける
  function skipRect(B) { return { x: B.x + B.w - 113, y: B.y + 4, w: 108, h: 30 }; }   // 2026-12-26 縦に大きく（はるなさんが初見で気づかなかった）。中身は B.y+44 から下なのでかぶらない
  function skipCost(T) {
    var base = CFG.jamSkip[T.menu] || 200, d = CFG.jamSkipDrop[T.menu], n = 0;
    if (!d) return base;
    if (T.menu === 'jamdog') n = T.miss || 0;
    else if (T.menu === 'chuka') n = (T.s && T.s.miss) || 0;
    else if (T.menu === 'mahjong') n = Math.floor(((T.s && T.s.moves) || 0) / 10);
    return Math.max(Math.min(base, CFG.jamSkipMin), base - d * n);
  }
  G._skipCost = skipCost;   // テスト用
  function skipJam(T) {
    if (T.done || !T.def.jam) return;
    if (st.M && st.M.practice) { T.done = true; endHold(); A.sfx('tap', 1); st.pr = { menu: T.menu, name: T.def.name, grade: 'skip', note: '即座に終わらせた（本番は点が引かれます）', t: 0 }; removeTask(T); return; }
    var cost = skipCost(T), bell = st.help > 0;
    if (bell) st.help--; else st.score = Math.max(0, st.score - cost);
    T.done = true;
    st.stats.jam = (st.stats.jam || 0) + 1;
    endHold();
    A.sfx(bell ? 'bell' : 'tap', 1);
    addPop(W / 2, CARD_Y + 24, bell ? 'ベルを鳴らしたら内勤さんが片づけてくれた！' : '妨害を片づけた −' + cost, bell ? '#9ae8ff' : '#ff8aa8', 12);
    removeTask(T);
  }
  function addPop(x, y, s, col, size) { st.pops.push({ x: x, y: y, s: s, col: col, size: size || 12, t: 0 }); }

  var api = {
    finish: function (T, grade, note) { finish(T, grade, note); },
    pour: function (on, kind) { A.pour(on, kind); },
    sfx: function (n, a) { A.sfx(n, a); },
    hint: function (s) { st.hint = { s: s, t: 0 }; A.sfx('tap', -12); },
    photo: function (ph) { st.photo = { ph: ph, t: 0 }; },
    shot: function (T) { queueShot([T.cust]); },
    forceShot: function () { st.queue.push({ menu: 'shot', cands: [] }); },   // 天和のショット：点はふつうのショットと同じ。相手への妨害はなし（送るのは送り返しのスピード麻雀だけ）
    // 天和：スピード麻雀を相手に送り返す（CPU戦・あいことば対戦のときだけ。ひとり営業は送り先がない）
    tenhoReturn: function () { if (!st.rv || st.mode !== 'play') return false; sendJam('mahjong'); addPop(W / 2, SHOP_Y + 50, 'スピード麻雀を送り返した！', '#ffd040', 12); return true; },
    showDone: function (T) { showDone(T); },
    prize: function (k) { st.prizeHug = { k: k, t: 1.8 }; },   // クレーンでうさぎをとったら、上の店内で主役が抱えて喜ぶ（ほかの景品では出さない）
    vs: function () { return !!st.rv; }   // 天和：上限や同じしゅんかんのしばりなしでショットを1つ追加（対戦中は相手に妨害も飛ぶ）   // ハイローのジョーカー：ふだんのショットと同じ（対戦中は相手に妨害も飛ぶ）
  };

  // ================= 注文練習 =================
  // 一覧に出す順（お店ごとに名前と絵はテーマでかわる）
  var PRACTICE = ['otoshi', 'beer', 'lemon', 'midori', 'oolong', 'greentea', 'oolongtea', 'cola', 'cheki', 'cardgame', 'hilo', 'dogfind', 'shot', 'chacha', 'shar', 'champ', 'brandy', 'omurice', 'crane', 'dish', 'gift', 'jamdog', 'jamdish', 'mahjong', 'chuka'];
  G.PRACTICE = PRACTICE;
  var STAFF_MENUS = { dish: 1, gift: 1, jamdog: 1, jamdish: 1, mahjong: 1, chuka: 1 };
  function practiceRect(i) {   // お店の絵の場所に 7×4 のカード
    var cols = 7, gx = 3, gy = 3, w = (W - 8 - gx * (cols - 1)) / cols, h = (CARD_Y - SHOP_Y - 6 - gy * 3) / 4;
    return { x: 4 + (i % cols) * (w + gx), y: SHOP_Y + 3 + Math.floor(i / cols) * (h + gy), w: w, h: h };
  }
  G._practiceRect = practiceRect;   // テスト用
  function practiceOpen(menu) {   // 一覧のボタン：そのタスクを最初から（同じボタンならやり直し）
    endHold(); A.pour(false);
    st.tasks = []; st.sel = null; st.craneShow = null; st.queue = []; st.flash = null; st.photo = null; st.hint = null; st.confetti = []; st.prizeHug = null; st.pr = null;
    var def = K.defs[menu], T;
    if (STAFF_MENUS[menu]) {
      T = { id: uid++, menu: menu, def: def, seat: -1, cust: null, staff: true, life: 1, max: 1, born: st.elapsed };
      if (def.jam) T.jam = true;
      if (def.gift) T.gift = true;
    } else {
      // まとめて出せる注文（お通し・ビール／フード・ハイボール）は、開くごとに1・2・3個同時のどれか
      var n = def.batch ? 1 + Math.floor(Math.random() * Math.min(3, def.batch)) : 1, first = null;
      for (var k = 0; k < n; k++) {
        var c = { id: uid++, look: S.randomLook(), seat: k, x: 0, state: 'sit', t: 0, mood: 'idle', want: 1, done: 0, strikes: 0, orderT: 999, orders: 1, task: null, fx: null };
        var Tk = { id: uid++, menu: menu, def: def, seat: k, cust: c, life: 1, max: 1, kosa: !!SOURS[menu] && Math.random() < 0.5, born: st.elapsed };   // 濃いめは開くごとに半々
        c.task = Tk; def.init(Tk);
        st.tasks.push(Tk); if (!first) first = Tk;
      }
      st.prMenu = menu; select(first);
      return;
    }
    def.init(T);
    st.tasks.push(T); st.prMenu = menu;
    select(T);
  }
  G._practiceOpen = practiceOpen;   // テスト用
  function practiceFinish(T, grade, note) {   // 点も時間もなし。結果だけ見せて、次のボタンを待つ
    T.done = true; A.pour(false);
    var P0 = st.pr;
    if (P0 && P0.t === 0 && P0.at === st.t && P0.menu === T.menu) {   // まとめて出したぶん：結果は1つにまとめる（いちばん悪い判定）
      var ord = { great: 3, good: 2, miss: 1.5, fail: 1 }; P0.n++;
      if (ord[grade] < ord[P0.grade]) P0.grade = grade;
      P0.note = P0.grade === 'fail' ? 'うまくいかないのもあった…（' + P0.n + 'こ）' : 'まとめて提供！（' + P0.n + 'こ）';
      removeTask(T); return;
    }
    A.sfx(grade === 'great' ? 'great' : (grade === 'good' ? 'good' : (grade === 'miss' ? 'tap' : 'fail')));
    dogBark(T, grade);
    if (T.def.party && grade === 'great') for (var q = 0; q < 46; q++) st.confetti.push({ x: rnd(10, W - 10), y: COOK_Y + rnd(-10, 30), vx: rnd(-30, 30), vy: rnd(-90, -20), r: rnd(0, 6.28), c: ['#ff4fa0', '#ffe07a', '#5ad8ff', '#8ad87a', '#ffffff'][q % 5], t: 0 });
    if (T.gift) { grade = 'great'; note = '差し入れを開けた！（本番は内勤さんのベルなどが入っています）'; }
    st.pr = { menu: T.menu, name: T.def.name, grade: grade, note: note || '', t: 0, at: st.t, n: 1 };
    if (T.menu === 'crane' && (grade === 'great' || grade === 'good')) { T.show = { grade: grade }; st.craneShow = T.id; return; }   // クレーンは取り出し口まで見せる
    removeTask(T);
  }
  function drawPractice() {
    ctx.fillStyle = UI.cards; ctx.fillRect(0, SHOP_Y, W, CARD_Y - SHOP_Y - 3);
    PRACTICE.forEach(function (m, i) {
      var r = practiceRect(i), def = K.defs[m], cat = def.rare || def.star ? 'rare' : (CAT[m] || 'normal'), cc = CARD_COL[cat], on = st.prMenu === m;
      rr(ctx, r.x + 1, r.y + 2, r.w, r.h, 5, 'rgba(0,0,0,0.3)');
      rr(ctx, r.x, r.y, r.w, r.h, 5, cc[0], on ? '#ff4fa0' : cc[1], on ? 2.5 : 1.2);
      var nm = SHORT[m], two = nm.length >= 6, half = { 'ウーロンハイ': 4, 'カシスウーロン': 3, 'グラスみがき': 3 }[nm] || Math.ceil(nm.length / 2);   // 長い名前は2行に（小さすぎて読めないので）
      var ic = S.icon[def.icon], k = Math.min((r.h - (two ? 17 : 11)) / ic.height, (r.w - 4) / ic.width, 1.4);
      ctx.drawImage(ic, r.x + r.w / 2 - ic.width * k / 2, r.y + 1.5, ic.width * k, ic.height * k);
      if (two) { var fs2 = Math.min(7.5, (r.w - 3) / Math.max(half, nm.length - half)); text(ctx, nm.slice(0, half), r.x + r.w / 2, r.y + r.h - 9, fs2, '#2a1418', 'center'); text(ctx, nm.slice(half), r.x + r.w / 2, r.y + r.h - 2, fs2, '#2a1418', 'center'); }
      else text(ctx, nm, r.x + r.w / 2, r.y + r.h - 2.5, Math.min(8, (r.w - 3) / Math.max(1, nm.length)), '#2a1418', 'center');
      if (def.rare || def.star) text(ctx, '★', r.x + 5, r.y + 8, 7, '#c8902a', 'center');
      if (cat === 'jam') { rr(ctx, r.x + 1, r.y + 1, 9, 8, 2, '#6a2a8a'); text(ctx, '妨', r.x + 5.5, r.y + 7.5, 6, '#b8f070', 'center'); }
      if (cat === 'bonus') { rr(ctx, r.x + 1, r.y + 1, 9, 8, 2, '#e8642a'); text(ctx, '＋', r.x + 5.5, r.y + 7.5, 7, '#ffffff', 'center'); }
    });
  }
  function drawPracticeIdle() {   // 調理画面：まだ選んでいないとき・終わったあとの結果
    var B = cookBox(), cx = W / 2, cy = B.y + B.h / 2 - 20, P = st.pr;
    if (!P) { text(ctx, '上の注文をえらんで練習しよう', cx, cy, 14, '#ffe07a', 'center', 'middle'); text(ctx, '時間も点数もありません。何回でもどうぞ', cx, cy + 22, 11, '#d8c8e8', 'center', 'middle'); return; }
    var lab = P.grade === 'great' ? '大成功！' : (P.grade === 'good' ? '成功' : (P.grade === 'skip' ? '片づけた' : (P.grade === 'miss' ? 'はずれ' : '失敗…'))), col = P.grade === 'great' ? '#ffe07a' : (P.grade === 'good' ? '#9ae8ff' : (P.grade === 'skip' ? '#d8c8e8' : '#ff8a9a'));
    text(ctx, P.name, cx, cy - 34, 13, '#ffc2d6', 'center', 'middle');
    text(ctx, lab, cx, cy - 6, 30, col, 'center', 'middle', '#3a0a2a');
    if (P.note) text(ctx, P.note, cx, cy + 22, 11, '#ffffff', 'center', 'middle', '#3a0a2a');
    text(ctx, '同じボタンでもう一度・ほかのボタンで次の注文', cx, cy + 46, 10, '#d8c8e8', 'center', 'middle');
  }

  // ---- ブランデーのごほうび（シーズン4） ----
  function tierOf(def) { return def.scoreKey === 'superRare' ? 2 : (def.rare ? 1 : 0); }   // 0 普通・1 レア・2 超レア
  // 1タスク分を数えて、上乗せの割合を返す（効果がなければ 0）。5つ目と同じしゅんかんに出したもの（まとめて出したお通し・ビール）も同じ扱い
  function buffTake(B, def) {
    if (!B) return 0;
    if (B.left > 0) { B.left--; if (B.left === 0) B.endT = st.t; return B.rate[tierOf(def)]; }
    return B.endT === st.t ? B.rate[tierOf(def)] : 0;
  }
  function buffStart(grade) { var c = CFG.brandyBuff; return { left: c.n, rate: grade === 'great' ? c.great : c.good, great: grade === 'great', endT: -1 }; }
  function buffOn() { return !!(st.bb && st.bb.left > 0); }
  G.buffOn = buffOn;

  // 犬のタスクを大成功・成功で終えたら鳴く（失敗では鳴かない）。番号は audio.js の A.bark：1 アンッ、2 アンアンッ、3 ワンッ、4 キャンッ、5 クゥーン
  // シャル・チャチャ・犬さがしは 1・2・4・5 からランダム、妨害の犬さがしは 3（答えがシャルかチャチャなら 1・2・4・5）。どりちゅみのうさぎは今の音のまま
  function dogBark(T, grade) {
    if (grade !== 'great' && grade !== 'good') return 0;
    var dog = TD.T.pets !== 'usagi', m = T.menu, any = [1, 2, 4, 5][Math.floor(Math.random() * 4)], n = 0;
    if (m === 'shar' || m === 'chacha') n = dog ? any : 0;
    else if (m === 'dogfind' || m === 'jamdog') { var c = T.s && T.s.common; n = typeof c === 'string' ? (dog ? any : 0) : (m === 'jamdog' ? 3 : any); }
    if (n && A.bark) A.bark(n, 0.1);   // 大成功・成功の音と少しずらす
    return n;
  }
  G._dogBark = dogBark;   // テスト用
  function finish(T, grade, note) {
    if (T.done) return;
    if (st.closing && grade !== 'great' && grade !== 'good') { T.done = true; A.pour(false); return; }   // 閉店のしゅんかんの失敗は数えない
    if (st.M && st.M.practice) { practiceFinish(T, grade, note); return; }
    if (T.gift) { giftOpen(T, note); return; }
    T.done = true;
    A.pour(false);
    if (T.menu === 'crane' && grade === 'fail') st.craneRetryAt = craneRetry();
    var kind = T.def.rare ? 'rare' : 'normal';
    var base = CFG.score[T.def.scoreKey || kind][grade], bonus = 0, teki = 0, kb = 0, pb = 0;
    if (T.jamScore != null && grade !== 'fail') base = T.jamScore;   // 中華料理カード：作ったメニューの点数
    var tenhoOn = T.tenho && T.s && T.s.shotDone;   // 天和は開いて演出が始まったものだけ（開く前に内勤さんのベルで出したら、ふつうのあがり）
    if (tenhoOn && grade !== 'fail') base = Math.round(base * CFG.tenho.mult);   // スピード麻雀の天和
    else if (grade !== 'fail' && (T.kan || T.chinitsu) && !T.mjLines) base = Math.round(base * (T.kan ? CFG.kanBonus : 1) * (T.chinitsu ? CFG.chinitsu : 1));   // （麻雀の点は cook.js の mjScore で、槓子・清一色・一発もこみ）   // 槓子ボーナスと清一色（かさなる）   // スピード麻雀の清一色
    if (grade === 'miss' || T.def.jam) { /* はずれてもマイナスなし、てきぱきもそのまま（妨害タスクもてきぱきに関係しない） */ }
    else if (grade !== 'fail') {
      if (T.kosa) kb = CFG.kosaBonus;
      if (T.plus) pb = T.plus.v;
      bonus = kb + pb;
      var sk = STREAK_GROUP[T.menu] || T.menu;   // ウーロン茶とウーロンハイ、緑茶と緑ハイは同じメニューあつかい
      if (st.streak.menu === sk) { st.streak.n++; st.streakCust.push(T.cust); } else { st.streak = { menu: sk, n: 1 }; st.streakCust = [T.cust]; }
      // 同じメニュー3れんぞく（てきぱき2回）でショット
      // お通しはショットの条件にしない（3つたまるのを待つ作戦になってしまうので）
      if (T.menu !== 'shot' && T.menu !== 'otoshi' && streakShot(st.streak.n)) queueShot(st.streakCust.slice(-batchShotN()));
      // お通し10回ごとに皿洗い
      if (T.menu === 'otoshi') { st.otoshiN++; if (st.otoshiN % CFG.dish.every === 0) st.queue.push({ menu: 'dish' }); }
      if (st.streak.n >= 2) teki = Math.min(CFG.streak.max, CFG.streak.per * (st.streak.n - 1));
      st.maxStreak = Math.max(st.maxStreak, st.streak.n);
    } else st.streak = { menu: null, n: 0 };
    var minus = (grade === 'great' || grade === 'good') && T.minus ? T.minus.v : 0;
    var gain = base + bonus + teki - minus, bbr = 0, bbAdd = 0;
    if (!T.staff) { bbr = buffTake(st.bb, T.def); if (bbr && gain > 0) { bbAdd = Math.round(gain * bbr); gain += bbAdd; } if (st.bb && st.bb.left <= 0 && st.bb.endT !== st.t) st.bb = null; }   // ブランデーのごほうび（マイナスは増やさない）
    var tip = 0;
    if (gain > 0 && st.hc && !T.def.jam) { var hm = hcMul(); if (hm > 1) { tip = Math.round(gain * (hm - 1)); gain += tip; } }
    st.score = Math.max(0, st.score + gain);
    if (T.def.jam) st.stats.jam = (st.stats.jam || 0) + 1;
    else { st.stats[grade] = (st.stats[grade] || 0) + 1; st.stats.served++; }
    if (T.menu === 'brandy' && (grade === 'great' || grade === 'good')) st.bb = buffStart(grade);   // 効果中ならのこり5にもどす
    if (grade === 'fail' && !T.def.jam && st.stats.fail % CFG.failBell === 0) { st.help++; addPop(W / 2, CARD_Y + 40, '失敗' + CFG.failBell + '回：内勤さんのベル +1', '#ffe07a', 12); }
    A.sfx(grade === 'great' ? 'great' : (grade === 'good' ? 'good' : (grade === 'miss' ? 'tap' : 'fail')));
    dogBark(T, grade);
    if (teki) setTimeout(function () { A.sfx('bonus'); }, 180);
    var lines = [];
    if (tenhoOn && grade !== 'fail') lines.push('天和 ×' + CFG.tenho.mult + '　ショット追加！');
    else if (grade !== 'fail' && T.mjLines) lines = lines.concat(T.mjLines);
    else if (grade !== 'fail') { if (T.kan) lines.push('槓子ボーナス ×' + CFG.kanBonus); if (T.chinitsu) lines.push('清一色 ×' + CFG.chinitsu); }
    if (kb) lines.push('濃いめボーナス +' + kb);
    if (pb) lines.push(T.plus.label + ' +' + pb);
    if (teki) lines.push('てきぱき×' + st.streak.n + ' +' + teki);
    if (minus) lines.push(T.minus.label);
    if (tip) lines.push('チップ +' + tip);
    if (bbAdd) lines.push('ブランデーのごほうび +' + Math.round(bbr * 100) + '%（+' + bbAdd + '）');
    if (T.menu === 'brandy' && st.bb && st.bb.left === CFG.brandyBuff.n) lines.push('つぎの' + CFG.brandyBuff.n + 'つの点が' + (st.bb.great ? '30〜50' : '15〜25') + '%アップ！');
    if (st.flash && st.flash.t === 0 && st.flash.batch === st.t) {
      var F = st.flash; F.grades.push(grade); F.gain += gain; F.lines = F.lines.concat(lines); F.custs.push(T.cust);
      // 3こ同時に出せたらショット
      if (T.menu !== 'otoshi' && F.grades.length === batchShotN() && F.grades.every(function (g) { return g === 'great' || g === 'good'; })) queueShot(F.custs);
      if (grade === 'fail' || F.grade === 'fail') F.note = 'うまくいかないのもあった…';
      else F.note = 'まとめて提供！';
      var order = { great: 3, good: 2, miss: 1.5, fail: 1 };
      F.grade = F.grades.reduce(function (a, b) { return order[a] <= order[b] ? a : b; });
    } else st.flash = { grade: grade, grades: [grade], note: note, gain: gain, lines: lines, t: 0, name: T.def.name, batch: st.t, custs: [T.cust] };
    var c = T.cust;
    if (!T.staff) addPop(V.seatX(T.seat), SHOP_Y + 38, (gain >= 0 ? '+' : '') + gain, gain >= 0 ? '#ffe07a' : '#ff7a8a', 12);
    else addPop(W / 2, CARD_Y + 24, (gain >= 0 ? '+' : '') + gain, '#ffe07a', 13);
    if (grade === 'great') { st.erii.joyT = 1.2; st.cast.forEach(function (k) { if (k.state === 'stay') k.joyT = 1; }); }
    // ふつうの注文を成功させると、ほかの注文の待ち時間がちょっと回復
    var show = T.menu === 'crane' && (grade === 'great' || grade === 'good');   // クレーンの成功：穴まで運んで取り出し口から出る演出のあいだ、カードと席は残し、ほかの注文の時間を止める
    if (!show && !T.def.party && !T.def.jam && (grade === 'great' || grade === 'good')) st.tasks.forEach(function (o) { if (o !== T && !o.done) o.life = Math.min(o.max, o.life + CFG.clearHeal); });
    // シャンパンはお店じゅうで拍手。ほかの注文の待ち時間も満タンにもどる
    if (T.def.party && grade !== 'fail') {
      st.party.push({ menu: T.menu, t: st.t });   // 成功したボトルはカウンターの右はしに並ぶ
      sendJam(partyJam());   // 対戦中なら、ライバル店にスピード麻雀か中華料理カードの妨害
      st.tasks.forEach(function (o) { if (o !== T && !o.done) o.life = o.max; });
      if (st.tasks.length > 1) addPop(W / 2, CARD_Y + 24, 'みんなの待ち時間が回復！', '#9ae8ff', 13);
      setTimeout(function () { A.sfx('applause', grade === 'great' ? 2 : 1); }, 150);
      st.cust.forEach(function (o) { if (o !== c && o.state === 'sit' && !o.fx && (grade === 'great' || Math.random() < 0.5)) { o.fx = { kind: 'joy', t: -Math.random() * 0.4 }; o.hearts = 1; } });
      if (grade === 'great') for (var q = 0; q < 46; q++) st.confetti.push({ x: rnd(10, W - 10), y: COOK_Y + rnd(-10, 30), vx: rnd(-30, 30), vy: rnd(-90, -20), r: rnd(0, 6.28), c: ['#ff4fa0', '#ffe07a', '#5ad8ff', '#8ad87a', '#ffffff'][q % 5], t: 0 });
    }
    if (show) { T.show = { grade: grade }; st.craneShow = T.id; return; }
    closeOrder(T, grade);
  }
  // ================= ★差し入れ（プレゼントボックス） =================
  function giftRate(rank) { var g = CFG.gift; return rank >= 2 ? g.rate2 * Math.pow(g.rateMul, rank - 2) : 0; }
  function giftWindow() { return st.elapsed >= CFG.gift.from && st.left > CFG.gift.endGap; }
  // 中身を決める（開けた人の「麻雀なし」がオンなら麻雀牌は出ず、そのぶんベル1こ）
  function giftRoll(noMj, k) {
    var o = CFG.gift.odds, r = Math.random(), c = CFG.hc;
    k = k || 0;
    if ((r -= o.hi + k * k * c.hiAdd) < 0) return 'hi';
    if ((r -= o.lo + k * c.loAdd) < 0) return 'lo';
    if ((r -= o.bell3) < 0) return 'bell3';
    if ((r -= o.mahjong) < 0) return noMj ? 'bell' : 'mahjong';
    if ((r -= o.demae) < 0) return 'demae';
    return 'bell';
  }
  K.giftRoll = function () { return giftRoll(G.noMahjong(), hcBehind() ? hcK() : 0); };
  // こちらの差し入れ：2位以下のあいだ、順位が低いほど来やすい
  function updateGift(dt) {
    if (!st.rv || st.mode !== 'play' || !giftWindow()) return;
    var hk = hcK();
    if (st.elapsed - (st.giftAt == null ? -999 : st.giftAt) < CFG.gift.gap * (1 - hk * CFG.hc.gapCut)) return;
    if (st.queue.some(function (q) { return q.menu === 'gift'; }) || st.tasks.some(function (t) { return t.gift; })) return;
    var gr = 1 + oppScores().filter(function (v) { return v > st.score + CFG.gift.margin * (1 - hk); }).length;
    if (Math.random() < giftRate(gr) * (1 + hk * CFG.hc.giftMul) * dt) { st.giftAt = st.elapsed; st.giftN = (st.giftN || 0) + 1; st.queue.push({ menu: 'gift' }); }
  }
  // 「ほかの全員」に妨害（CPU戦・戦国時代・あいことば対戦）
  function jamAll(menu) {
    var rv = st.rv; if (!rv) return 0;
    if (st.cpus) { var nn = 0; st.cpus.forEach(function (c) { if (canJamCpu(c)) { jamCpu(c, menu); nn++; } }); return nn; }
    if (!rv.remote) { rivalAdd(rv, menu, true); return 1; }
    if (!G.net || !G.net.send) return 0;
    var act = st.peers ? st.peers.filter(function (p) { return !p.left; }) : null;
    if (act && act.length) { act.forEach(function (p) { G.net.send({ type: 'jam', menu: menu, to: p.id }); }); return act.length; }
    G.net.send({ type: 'jam', menu: menu }); return 1;
  }
  function giftOpen(T, note) {
    T.done = true;
    var k = T.giftKind || 'bell', fee = CFG.gift.fee, lines = [], gp = CFG.gift.pts[k] || 0;
    st.score += fee + gp; st.giftOpened = (st.giftOpened || 0) + 1;
    if (gp) lines.push(K.giftName(k) + ' +' + gp);
    else if (k === 'bell' || k === 'bell3') { var n = k === 'bell3' ? 3 : 1; st.help += n; addPop(W / 2, CARD_Y + 40, '内勤さんのベル +' + n, '#ffe07a', 12); }
    else { var m = k === 'mahjong' ? 'mahjong' : 'chuka', who = jamAll(m); lines.push((who > 1 ? 'ほかの' + who + '店ぜんぶに' : 'ライバル店に') + (m === 'mahjong' ? 'スピード麻雀！' : '中華カード！')); rivalPop(m === 'mahjong' ? '麻雀牌を配った！' : '出前メニューを配った！', '#ffd040'); }
    lines.push('持ち込み料 +' + fee);
    st.flash = { grade: 'gift', grades: ['gift'], note: note || 'ありがとう！', gain: fee + gp, lines: lines, t: 0, name: '差し入れ', batch: -1, custs: [null] };
    addPop(W / 2, CARD_Y + 24, '+' + (fee + gp), '#ffe07a', 13);
    A.sfx('great'); st.erii.joyT = 1.2;
    removeTask(T);
  }
  // CPUの差し入れ：こちらと同じ決め方。開けるのはすぐ。ベルは時間切れの注文1つを「成功」にする
  function cpuGift(rv, dt) {
    if (!giftWindow() || st.elapsed - (rv.giftAt == null ? -999 : rv.giftAt) < CFG.gift.gap) return;
    var oth = rvOthers(rv), rank = 1 + oth.filter(function (v) { return v > rv.score + CFG.gift.margin; }).length;
    if (!(Math.random() < giftRate(rank) * dt)) return;
    rv.giftAt = st.elapsed; rv.giftN = (rv.giftN || 0) + 1;
    var k = giftRoll(false); rv.score += CFG.gift.fee + (CFG.gift.pts[k] || 0);
    if (CFG.gift.pts[k]) return;
    if (k === 'bell' || k === 'bell3') { rv.help = (rv.help || 0) + (k === 'bell3' ? 3 : 1); return; }
    var m = k === 'mahjong' ? 'mahjong' : 'chuka';
    if (!st.cpus) getJam(m, rv.name || 'ライバル店');
    else { if (canJamMe()) { st.jamInAt = st.elapsed; getJam(m, rv.name); } st.cpus.forEach(function (c) { if (c !== rv && canJamCpu(c)) jamCpu(c, m); }); }
    rivalPop((rv.name || 'ライバル店') + 'が' + (m === 'mahjong' ? '麻雀牌' : '出前メニュー') + 'を配った！', '#ffd040');
  }

  function closeOrder(T, grade) {
    var c = T.cust;
    removeTask(T);
    if (!c) return;   // 皿洗い（スタッフのタスク）
    c.hearts = grade === 'great' ? 2 : (grade === 'good' ? 1 : 0);
    afterOrder(c, grade === 'fail' || grade === 'miss' ? 'sad' : 'joy', T.menu);
  }
  // クレーンの演出が終わった：ほかの注文の時間を満タンにして（シャンパンと同じ。拍手や妨害はなし）、カードと席をあける
  function showDone(T) {
    if (!T.show || T.show.over) return;
    if (st.M && st.M.practice) { T.show.over = true; if (st.craneShow === T.id) st.craneShow = null; removeTask(T); return; }   // 注文練習：演出が終わったら片づけるだけ
    T.show.over = true;
    if (st.craneShow === T.id) st.craneShow = null;
    if (st.tasks.indexOf(T) < 0) return;
    var others = st.tasks.filter(function (o) { return o !== T && !o.done; });
    others.forEach(function (o) { o.life = o.max; });
    if (others.length) addPop(W / 2, CARD_Y + 24, 'みんなの待ち時間が回復！', '#9ae8ff', 13);
    closeOrder(T, T.show.grade);
  }
  G._finish = function (T, g) { finish(T, g || 'great', ''); }; // テスト用
  G._select = function (T) { select(T); };   // テスト用
  G._cookBox = function () { return cookBox(); };   // テスト用
  G._sendJamTest = function (m) { sendJam(m); }; G._rivalJamTest = function (rv, m) { rivalJam(rv, m); }; G._jamAllTest = function (m) { return jamAll(m); }; G._rivalScoreTest = function (rv, o, g) { rivalScore(rv, o, g); };   // テスト用
  function expire(T) {
    if (T.done) return;
    if (T.gift) { T.done = true; addPop(W / 2, CARD_Y + 24, '差し入れは下げられちゃった', '#c8b8d8', 11); removeTask(T); return; }   // 開けなかった差し入れ：マイナスなし・時間切れに数えない・ベルも使わない
    // 内勤さんのベルがあれば、鳴らすと内勤さんが時間切れの注文を「成功」で出してくれる
    if (st.help > 0 && !T.def.jam) {
      st.help--;
      if (st.sel === T.id) endHold();
      addPop(W / 2, CARD_Y + 24, 'ベルを鳴らしたら内勤さんが来てくれた！', '#9ae8ff', 12); A.sfx('bell');
      finish(T, 'good', '内勤さんが出してくれた！');
      return;
    }
    T.done = true;
    if (st.sel === T.id) { endHold(); st.flash = { grade: 'expire', note: 'お客さんが帰っちゃった…', gain: 0, lines: [], t: 0, name: T.def.name }; }
    var pen = CFG.score.expire[T.menu === 'otoshi' ? 'otoshi' : (T.def.rare || T.def.star ? 'rare' : 'normal')];
    st.score = Math.max(0, st.score + pen);
    st.stats.expire++;
    st.streak = { menu: null, n: 0 };
    A.sfx('expire');
    if (st.stats.expire % CFG.online.helpEvery === 0) { st.help++; addPop(W / 2, CARD_Y + 40, '内勤さんのベル +1', '#ffe07a', 12); }
    addPop(V.seatX(T.seat), SHOP_Y + 38, String(pen), '#ff7a8a', 12);
    if (st.sel === T.id) T.def.up(T, api, group(T));
    st.tasks = st.tasks.filter(function (x) { return x !== T; });
    if (st.sel === T.id) st.sel = null;
    if (T.menu === 'otoshi') { T.cust.task = null; T.cust.rage = true; T.cust.fx = { kind: 'mad', t: 0 }; leave(T.cust, 'mad'); addPop(V.seatX(T.seat), SHOP_Y + 26, 'ブチギレ！', '#ff5a5a', 12); }
    else afterOrder(T.cust, 'mad', T.menu);
  }

  // ================= ライバル店（対戦モードのCPU） =================
  // 相手の調理画面はなし。注文が来て、時間がたつと乱数で大成功・成功・失敗が決まるだけ
  var RIVAL_ICON = { chacha: 'bulldog', shar: 'tosa' };
  function rivalInit() {
    var vs = st.M.vs;
    st.multi = false; st.peers = null;
    st.craneAt = craneTime(); st.craneN = 0; st.craneRetryAt = null; st.craneRetryN = 0; st.prizeHug = null; st.craneShow = null;   // ★★クレーンゲーム（どのモードでも同じ）
    if (st.M.online) {   // あいことば対戦：相手のようすはネットから届く（ここでは動かさない）
      st.rv = { remote: true, orders: [], work: null, score: 0, stats: { jam: 0 }, party: 0, partyN: 0, sent: { jamdog: 0, mahjong: 0 }, pops: [], streak: { menu: null, n: 0 } };
      // 3〜6人まで遊べる版（?multi）：相手ごとのようす。st.rv は「いちばん強い相手」のまとめとして使う
      st.multi = !!(G.netMulti && G.netMulti.length);
      st.peers = st.multi ? G.netMulti.map(function (p) { return { id: p.id, label: p.label, name: p.name || null, sc: 0, pn: 0, pa: 0, jm: 0, left: false }; }) : null;
      return;
    }
    st.cpus = null;
    var mk = function (cfg) { return { cfg: cfg, orders: [], work: null, arriveT: 1.5, score: 0, stats: { great: 0, good: 0, fail: 0, expire: 0, jam: 0 }, streak: { menu: null, n: 0 }, sent: { jamdog: 0, mahjong: 0 }, party: 0, partyN: 0, lastChampAt: -999, rescueIdx: 0, force: false, pops: [], uid: 1, craneAt: craneTime() }; };   // ライバル店（CPU）のクレーンもこちらと同じ決め方
    if (vs === 'sengoku') {   // 戦国時代：CPUの5店。st.rv は5店のまとめ（いちばん点の高い店の点・本数のいちばん少ない/多い数）
      var base = CFG.rival.sengoku, names = CFG.sengokuNames.slice(), sk = base.skill.slice();
      for (var si = sk.length - 1; si > 0; si--) { var sj = Math.floor(Math.random() * (si + 1)), tmp = sk[si]; sk[si] = sk[sj]; sk[sj] = tmp; }
      st.cpus = names.map(function (nm, i) {
        var j = 1 + (Math.random() * 2 - 1) * base.jitter, gr = Math.min(0.95, sk[i].great * (1 + (Math.random() * 2 - 1) * base.jitter * 0.4));
        var ar = (sk[i].arr || 1) * j, cfg = Object.assign({}, base, { arrive: [base.arrive[0] * ar, base.arrive[1] * ar], work: [base.work[0] * sk[i].work * j, base.work[1] * sk[i].work * j], odds: [gr, Math.max(0.02, 0.96 - gr)] });
        var c = mk(cfg); c.name = nm; c.idx = i; return c;
      });
      st.rv = { sum: true, orders: [], work: null, score: 0, stats: { jam: 0 }, party: 0, partyN: 0, partyMax: 0, sent: { jamdog: 0, mahjong: 0 }, pops: [], streak: { menu: null, n: 0 } };
      st.multi = true;
      st.peers = st.cpus.map(function (c, i) { return { id: i, label: c.name, name: c.name, cpu: c, sc: 0, pn: 0, pa: 0, jm: 0, left: false }; });
      return;
    }
    st.rv = vs ? mk(CFG.rival[vs]) : null;
  }
  function rivalPick(rv) {
    var gate = st.cpus ? (function () { var pn = [st.partyN].concat(st.cpus.filter(function (c) { return c !== rv; }).map(function (c) { return c.partyN; })); return partyGate(rv.partyN, Math.min.apply(null, pn), Math.max.apply(null, pn)); })() : partyGate(rv.partyN, st.partyN, st.partyN);
    var L = luckOf(rv.score, rvOthers(rv));   // 逆転のしくみ：CPUにもこちらと同じ式
    if (st.cpus) { var hk = CFG.comeback.cpuSengoku; L = { rare: 1 + (L.rare - 1) * hk, brandy: 1 + (L.brandy - 1) * hk }; }   // 戦国時代のお城は半分の強さ
    var pOn = rv.orders.some(function (o) { return !o.jam && K.defs[o.menu].party; });
    if (rv.force) { rv.force = false; if (!pOn && gate !== 'block') return pickParty(L.brandy); }
    rv.picks = (rv.picks || 0) + 1;
    if (rv.picks <= CFG.otoshiFirst) return 'otoshi';   // こちらと同じく、開店から最初の3人ぶんはお通し
    if (rv.craneAt != null && st.elapsed >= rv.craneAt) { rv.craneAt = null; return 'crane'; }
    if (rv.craneRetryAt != null && st.elapsed >= rv.craneRetryAt) { rv.craneRetryAt = null; return 'crane'; }   // ★★クレーンゲーム（こちらと同じ決め方）
    if (Math.random() < 0.22) return 'otoshi';   // お客さんの最初のお通しのぶん
    var on = rv.orders.filter(function (o) { return !o.jam && K.defs[o.menu].rare; }).map(function (o) { return o.menu; });
    if (gate === 'behind' && !pOn && on.length < CFG.maxRare && st.elapsed > CFG.rareFrom && Math.random() < CFG.vsParty.catchup) return pickParty(L.brandy);
    var rch = Math.min(CFG.comeback.rareCap, CFG.rareChance * L.rare);
    if (st.elapsed > CFG.rareFrom && on.length < CFG.maxRare && Math.random() < rch) {
      var ok = CFG.rare.filter(function (k) { return on.indexOf(k) < 0 && !(gate === 'block' && K.defs[k].party); }), tot = 0;
      if (!ok.length) ok = ['beer'];
      ok.forEach(function (k) { tot += rareW(k, L); });
      var r = Math.random() * tot;
      for (var i = 0; i < ok.length; i++) { r -= rareW(ok[i], L); if (r <= 0) return ok[i]; }
    }
    var t2 = 0, k2; for (k2 in CFG.weights) t2 += CFG.weights[k2];
    var r2 = Math.random() * t2; for (k2 in CFG.weights) { r2 -= CFG.weights[k2]; if (r2 <= 0) return k2; }
    return 'beer';
  }
  function rivalAdd(rv, menu, jam) {
    var def = K.defs[menu], life = jam ? 1 : (def.rare ? CFG.life.rare : CFG.life.normal) * (st.M.life || 1);
    rv.orders.push({ id: rv.uid++, menu: menu, jam: !!jam, life: life, max: life });
    if (def.party && !jam) { rv.lastChampAt = st.elapsed; rv.partyN++; }
  }
  function rivalPop(s, col) { if (st.rv) st.rv.pops.push({ s: s, col: col || '#ffffff', t: 0 }); }
  // 順位で重みをつけてあて先をえらぶ（点の高い人ほど狙われやすい。1つ上がるごとに jamRankBase 倍）。list＝{sc}の配列、selfSc＝送る側の点
  function pickByRank(list, selfSc) {
    var all = list.map(function (p) { return p.sc; }).concat([selfSc]), n = all.length;
    var w = list.map(function (p) { var rank = 1 + all.filter(function (v) { return v > p.sc; }).length; return Math.pow(CFG.jamRankBase, n - rank); });
    var tot = w.reduce(function (a, b) { return a + b; }, 0), r = Math.random() * tot;
    for (var i = 0; i < list.length; i++) { r -= w[i]; if (r < 0) return list[i]; }
    return list[list.length - 1];
  }
  // 戦国時代：カードに居座る妨害は jamCap こまで・届く間かくは jamGap 秒（こちらもお城も同じ）。いっぱいのときに届く妨害はなし（ためない）
  function myJams() { return st.tasks.filter(function (t) { return t.jam && !t.done; }).length + st.queue.filter(function (q) { return K.defs[q.menu] && K.defs[q.menu].jam; }).length; }
  function canJamMe() { var cf = CFG.rival.sengoku; return myJams() < cf.jamCap && st.elapsed - (st.jamInAt == null ? -999 : st.jamInAt) >= cf.jamGap; }
  function canJamCpu(c) { var cf = CFG.rival.sengoku; return c.orders.filter(function (o) { return o.jam; }).length < cf.jamCap && st.elapsed - (c.jamInAt == null ? -999 : c.jamInAt) >= cf.jamGap; }
  function jamCpu(c, menu) { c.jamInAt = st.elapsed; rivalAdd(c, menu, true); }
  // CPUが送る妨害：ふつうはこちらへ。戦国時代は、自分以外の5店（こちら＋ほかの城）から順位の重みでえらぶ（人どうしの対戦と同じ）
  function rivalJam(rv, menu) {
    if (!st.cpus) { getJam(menu); return; }
    var cands = [{ me: true, sc: st.score }].concat(st.cpus.filter(function (c) { return c !== rv; }).map(function (c) { return { cpu: c, sc: c.score }; }));
    cands = cands.filter(function (c) { return c.me ? canJamMe() : canJamCpu(c.cpu); });   // いっぱいの店はのぞく（こちらがいっぱいなら、ほかの城へ）
    if (!cands.length) return;   // みんないっぱい：この妨害はなし
    var to = pickByRank(cands, rv.score);
    if (to.me) { st.jamInAt = st.elapsed; getJam(menu, rv.name); } else jamCpu(to.cpu, menu);
    st.jamFlow = st.jamFlow || {}; var key = to.me ? 'me' : 'cpu'; st.jamFlow[key] = (st.jamFlow[key] || 0) + 1;
  }
  // 相手の呼び名：あいことば対戦で名前を入れた人はその名前、前の版のページの人や戦国時代は今までどおり
  function peerLabel(p, wide) { return p.name || (wide ? 'ライバル店' + p.label : p.label + '店'); }
  // こちらからライバル店へ妨害を送る
  function partyJam() { return Math.random() < CFG.partyJamChuka ? 'chuka' : 'mahjong'; }
  function shotJam() { return Math.random() < CFG.shotJamDish ? 'jamdish' : 'jamdog'; }
  // 3〜6人：妨害のあて先は、スコアが上の人ほど狙われやすい。残っている全員（自分もふくむ）の順位で、1つ上がるごとに重み1.5倍（6人なら約7.6:5.1:3.4:2.3:1.5:1）。同点は同じ重み
  function pickTarget(act) {
    var all = act.map(function (p) { return p.sc; }).concat([st.score]), n = all.length;
    var w = act.map(function (p) { var rank = 1 + all.filter(function (v) { return v > p.sc; }).length; return Math.pow(CFG.jamRankBase, n - rank); });
    var tot = w.reduce(function (a, b) { return a + b; }, 0), r = Math.random() * tot;
    for (var i = 0; i < act.length; i++) { r -= w[i]; if (r < 0) return act[i]; }
    return act[act.length - 1];
  }
  function sendJam(menu) {
    var rv = st.rv; if (!rv || st.mode !== 'play') return;
    if (st.mjLove) menu = 'mahjong';
    if (st.cpus) {   // 戦国時代：5店のどれか1つに（点の高い店ほど狙われやすい）
      var open = st.peers.filter(function (p) { return canJamCpu(p.cpu); });
      if (!open.length) { rivalPop('どのお城も妨害でいっぱい', '#c8b8d8'); return; }
      var tc = pickTarget(open);
      jamCpu(tc.cpu, menu);
      rivalPop(tc.name + 'に妨害！', '#ffe07a'); return;
    }
    if (rv.remote && st.multi) {   // 3〜6人：自分以外のだれか1人（抜けた人はのぞく）に送る。あて先は送る側で決めて合図に入れる
      var act = st.peers.filter(function (p) { return !p.left; });
      if (!act.length) return;
      var to = pickTarget(act);
      if (G.net && G.net.send) G.net.send({ type: 'jam', menu: menu, to: to.id });
      rivalPop(st.peers.length === 1 && !to.name ? '妨害を送った！' : peerLabel(to, true) + 'に妨害！', '#ffe07a'); return;
    }
    if (rv.remote) { if (G.net && G.net.send) G.net.send({ type: 'jam', menu: menu }); rivalPop('妨害を送った！', '#ffe07a'); return; }
    rivalAdd(rv, menu, true);
    rivalPop('妨害を送った！', '#ffe07a');
  }
  // ライバル店からこちらへ妨害が来る
  // 「麻雀なし」：この端末に届く妨害のスピード麻雀は、ぜんぶ中華カードにする（どのモードでも・麻雀大好きモードや天和の送り返しでも）
  var NOMJ_KEY = 'eto_nomahjong' + (TD.T.keySuffix || ''), NOMJ_DEF = TD.T.noMahjongDefault ? '1' : '0';   // どりちゅみは最初から麻雀なし。設定はリリロゼと別に保存
  G.noMahjong = function () { return lsGet(NOMJ_KEY, NOMJ_DEF) === '1'; };
  function getJam(menu, from) {
    if (menu === 'mahjong' && G.noMahjong()) menu = 'chuka';
    st.queue.push({ menu: menu });
    addPop(W / 2, SHOP_Y + 34, (from || 'ライバル店') + 'から妨害！', '#ff8aa8', 12);
    A.sfx('pun');
  }
  function rivalScore(rv, o, grade) {
    var def = K.defs[o.menu], key = def.scoreKey || (def.rare ? 'rare' : 'normal');
    var gain = CFG.score[key][grade] || 0;
    if (o.jam && o.menu === 'mahjong') gain = CFG.mj.cpu;   // 麻雀はプレイヤーのあがりの平均と同じ（天和は下で 40×5）
    if (o.jam) {
      rv.stats.jam++;
      // ライバル店（CPU）のスピード麻雀も、30回に1回は天和：点数5倍・ショット追加（こちらに妨害）・麻雀を送り返してくる
      if (o.menu === 'mahjong' && !rv.remote && Math.random() < CFG.tenho.chance) {
        gain = Math.round((CFG.score[key][grade] || 0) * CFG.tenho.mult);
        rivalPop((rv.name || 'ライバル店') + 'が天和！', '#ffd040');
        rivalAdd(rv, 'shot');
        if (st.cpus) rivalJam(rv, 'mahjong'); else { getJam('mahjong'); addPop(W / 2, SHOP_Y + 50, 'ライバル店の天和！妨害が送り返された', '#ffd040', 12); }   // ショットの妨害はなし。送ってくるのは麻雀1つだけ（麻雀なしなら中華カード）
      }
      rv.score += gain; return;
    }
    rv.stats[grade]++;
    if (grade === 'fail' && rv.stats.fail % CFG.failBell === 0) rv.help = (rv.help || 0) + 1;   // CPUにも同じ：失敗3回でベル
    if (grade !== 'fail') {
      var sk = STREAK_GROUP[o.menu] || o.menu;
      if (rv.streak.menu === sk) rv.streak.n++; else rv.streak = { menu: sk, n: 1 };
      if (rv.streak.n >= 2) gain += Math.min(CFG.streak.max, CFG.streak.per * (rv.streak.n - 1));
      if (o.menu !== 'shot' && o.menu !== 'otoshi' && streakShot(rv.streak.n)) rivalShot(rv);
      if (def.party) { rv.party++; rv.sent.mahjong++; rivalJam(rv, partyJam()); rivalPop((rv.name ? rv.name + 'が' : '') + (o.menu === 'brandy' ? 'ブランデー' : 'シャンパン') + '成功', '#ffe07a'); }
    } else rv.streak = { menu: null, n: 0 };
    var br = buffTake(rv.bb, def); if (br && gain > 0) gain += Math.round(gain * br);   // CPUにも同じブランデーのごほうび
    if (rv.bb && rv.bb.left <= 0 && rv.bb.endT !== st.t) rv.bb = null;
    if (o.menu === 'brandy' && grade !== 'fail') rv.bb = buffStart(grade);
    rv.score = Math.max(0, rv.score + gain);
  }
  function rivalShot(rv) {
    if (rv.lastShotT === st.t) return;
    rv.lastShotT = st.t;
    rivalAdd(rv, 'shot');
    rv.sent.jamdog++;
    rivalJam(rv, shotJam());
  }
  // むずかしめのライバル店：ショット（ビール3つ同時・同じメニュー3れんぞく）を狙って、7ひき犬さがしを送りつける
  // 時間切れになりそうな注文は先に出す。同じメニューが2つ来ていたら、3つ目が来るまでとっておく
  function rivalAim(rv, normal, drain) {
    var safe = rv.cfg.safeLife;
    var urgent = normal.filter(function (o) { return o.life / drain < safe; });
    if (urgent.length) return urgent[0];
    var grp = function (o) { return STREAK_GROUP[o.menu] || o.menu; };
    var aimable = function (o) { return o.menu !== 'otoshi' && o.menu !== 'shot' && !K.defs[o.menu].party; };
    var cnt = {};
    normal.forEach(function (o) { if (aimable(o)) cnt[grp(o)] = (cnt[grp(o)] || 0) + 1; });
    // 1) いまのれんぞくを続けられるなら続ける
    var cont = normal.filter(function (o) { return aimable(o) && rv.streak.menu === grp(o) && o.menu !== 'beer'; });
    if (cont.length) return cont[0];
    // 2) ビールが3つ（いっしょに出してショット）
    if ((cnt.beer || 0) >= CFG.shotEvery) return normal.filter(function (o) { return o.menu === 'beer'; })[0];
    // 3) 同じメニューが3つそろったら、れんぞくで出しはじめる
    var trio = normal.filter(function (o) { return aimable(o) && o.menu !== 'beer' && cnt[grp(o)] >= CFG.shotEvery; });
    if (trio.length) return trio[0];
    // 4) ひとつしかない注文やお通しを先に出す（2つそろっているものは3つ目を待つ）
    var single = normal.filter(function (o) { return !aimable(o) || cnt[grp(o)] < 2; });
    if (single.length) return single[0];
    return null;   // 2つずつのペアしかない：3つ目が来るか、時間がなくなるまで待つ
  }
  function updateRival(dt) {
    var rv = st.rv; if (!rv) return;
    rv.pops = rv.pops.filter(function (p) { p.t += dt; return p.t < 1.6; });
    if (st.mode !== 'play' || rv.remote) return;
    if (st.cpus) {   // 戦国時代：5店をそれぞれ動かして、まとめを作りなおす
      st.cpus.forEach(function (c) { updateCpu(c, dt); });
      syncCpus(); return;
    }
    updateCpu(rv, dt);
  }
  function syncCpus() {
    var rv = st.rv;
    rv.score = topOf(st.cpus.map(function (c) { return c.score; }));
    rv.partyN = Math.min.apply(null, st.cpus.map(function (c) { return c.partyN; }));
    rv.partyMax = Math.max.apply(null, st.cpus.map(function (c) { return c.partyN; }));
    st.peers.forEach(function (p) { p.sc = p.cpu.score; p.pn = p.cpu.partyN; p.pa = p.cpu.party; p.jm = p.cpu.stats.jam; });
  }
  G.myRank = function () { var o = oppScores(); return 1 + o.filter(function (v) { return v > st.score; }).length; };
  function updateCpu(rv, dt) {
    var c = rv.cfg;
    cpuGift(rv, dt);
    // シャンパン救済（こちらと同じルール）
    var cr = CFG.champRescue;
    if (rv.rescueIdx < cr.at.length && st.elapsed >= cr.at[rv.rescueIdx]) {
      rv.rescueIdx++;
      if (!rv.orders.some(function (o) { return K.defs[o.menu].party; }) && st.elapsed - rv.lastChampAt >= cr.window) rv.force = true;
    }
    // 注文が来る
    rv.arriveT -= dt;
    if (rv.arriveT <= 0 && st.left > CFG.noSpawnLast) {
      rv.arriveT = rnd(c.arrive[0], c.arrive[1]);
      if (rv.orders.filter(function (o) { return !o.jam; }).length < 7) rivalAdd(rv, rivalPick(rv));
    }
    // 待ち時間・時間切れ
    var busyIds = rv.work ? rv.work.list.map(function (o) { return o.id; }) : [];
    var rDrain = 1 + jamDrainSum(rv.orders);
    rv.orders.slice().forEach(function (o) {
      if (o.jam || busyIds.indexOf(o.id) >= 0) return;
      o.life -= dt * rDrain;
      if (o.life <= 0) {
        rv.orders = rv.orders.filter(function (x) { return x !== o; });
        if (rv.help > 0) { rv.help--; rivalScore(rv, o, 'good'); return; }   // 差し入れ・失敗3回・時間切れ3回のベル：内勤さんが「成功」で出す
        rv.stats.expire++; rv.streak = { menu: null, n: 0 };
        if (rv.stats.expire % CFG.online.helpEvery === 0) rv.help = (rv.help || 0) + 1;   // こちらと同じ：時間切れ3回でベル
        rv.score = Math.max(0, rv.score + CFG.score.expire[o.menu === 'otoshi' ? 'otoshi' : (K.defs[o.menu].rare || K.defs[o.menu].star ? 'rare' : 'normal')]);
      }
    });
    // つくる
    var pick = null;
    if (!rv.work && rv.orders.length) {
      var normal = rv.orders.filter(function (o) { return !o.jam; }).sort(function (a, b) { return a.life - b.life; });
      var jams = rv.orders.filter(function (o) { return o.jam; });
      var pick = (jams.length && (!normal.length || Math.random() < 0.3)) ? jams[0] : normal[0];
      if (c.aim && !pick.jam) pick = rivalAim(rv, normal, rDrain);
    }
    if (!rv.work && rv.orders.length && pick) {
      var list = [pick];
      if (K.defs[pick.menu].batch) list = list.concat(normal.filter(function (o) { return o !== pick && o.menu === pick.menu; }).slice(0, K.defs[pick.menu].batch - 1));
      var behind = c.losingWork && rv.score < st.score;   // むずかしめ：負けているあいだは少し手ぎわがよくなる
      var dur = (behind && c.losingWork ? c.losingWork : 1) * (pick.jam ? rnd(c.jamWork[pick.menu][0], c.jamWork[pick.menu][1]) : rnd(c.work[0], c.work[1]) * (K.defs[pick.menu].party ? 2 : (pick.menu === 'shot' || pick.menu === 'hilo' ? 0.6 : 1)));
      if (pick.menu === 'omurice') dur += CFG.omurice.heat;
      if (pick.menu === 'crane') dur = dur * 0.6 + 2;   // クレーンは長おしとつかむだけ＋成功の演出ぶん   // オムライスはレンチンの分だけ長い
      rv.work = { list: list, t: 0, dur: dur };
    }
    if (rv.work) {
      rv.work.t += dt;
      if (rv.work.t >= rv.work.dur) {
        var w = rv.work, grades = [];
        rv.work = null;
        w.list.forEach(function (o) {
          rv.orders = rv.orders.filter(function (x) { return x !== o; });
          var gb = c.losingGreat && rv.score < st.score ? c.losingGreat : 0;
          var r = Math.random(), g = o.jam ? 'great' : (r < c.odds[0] + gb ? 'great' : (r < c.odds[0] + c.odds[1] ? 'good' : 'fail'));
          if (g === 'fail' && o.menu === 'omurice') g = 'good';   // オムライスに失敗はない
          if (o.menu === 'crane' && g !== 'fail') g = Math.random() < 0.45 ? 'great' : 'good';   // クレーン：うさぎ（大成功）がとれるのは半分弱
          if (o.menu === 'crane' && g === 'fail') rv.craneRetryAt = craneRetry();
          if (o.menu === 'crane' && g !== 'fail') rv.orders.forEach(function (o2) { if (!o2.jam) o2.life = o2.max; });   // こちらと同じく、ほかの注文の時間が満タンに
          grades.push(g);
          rivalScore(rv, o, g);
        });
        if (w.list.length >= batchShotN() && w.list[0].menu === 'beer' && grades.every(function (g) { return g !== 'fail'; })) rivalShot(rv);
      }
    }
  }
  // 上の細い帯：ライバル店のミニ店・注文・スコア
  function drawRival() {
    var rv = st.rv; if (!rv) return;
    var y = SHOP_Y, h = 22;
    ctx.fillStyle = 'rgba(22,12,34,0.86)'; ctx.fillRect(0, y, W, h);
    ctx.fillStyle = '#5ab0e0'; ctx.fillRect(0, y + h - 1, W, 1);
    if (st.multi && st.peers.length > 1) {   // 3〜6人：上の帯は相手のスコアだけ（2人のときは今までどおりの帯）
      var n = st.peers.length, cw = (W - 8) / Math.max(1, n);
      st.peers.forEach(function (p, i) {
        var x0 = 4 + i * cw;
        if (i) { ctx.fillStyle = 'rgba(90,176,224,0.35)'; ctx.fillRect(x0 - 2, y + 3, 1, h - 6); }
        var wide = n <= 3;   // 4人以上の相手のときは短く「A店」
        // 名前は6文字まで切らずに出す：はみ出すときだけ字を小さく。「退出」は点の行に（名前の幅をとらない）
        var nm = peerLabel(p, wide) + (p.left && wide && !p.name ? '（退出）' : ''), room = cw - (wide && p.pa ? 18 : 5), fs = 8;
        ctx.font = fs + 'px ' + FONT; while (fs > 6 && ctx.measureText(nm).width > room) { fs -= 0.5; ctx.font = fs + 'px ' + FONT; }
        text(ctx, nm, x0 + 2, y + 9, fs, p.left ? '#8a8098' : '#9ae8ff');
        text(ctx, String(p.sc), x0 + 2, y + 19, wide ? 11 : 10, p.left ? '#8a8098' : '#ffffff');
        if (p.left && !(wide && !p.name)) text(ctx, '退出', x0 + cw - 4, y + 19, 7, '#8a8098', 'right');
        else if (p.pa) text(ctx, '×' + p.pa, x0 + cw - (wide ? 6 : 4), wide ? y + 9 : y + 19, 8, '#ffe07a', 'right');   // シャンパン・ブランデーの本数（4店以上は点の横）
      });
      rv.pops.forEach(function (p) { ctx.globalAlpha = 1 - Math.max(0, p.t - 1.1) / 0.5; text(ctx, p.s, W - 4, y + h + 10, 9, p.col, 'right', 'alphabetic', '#1a0a20'); ctx.globalAlpha = 1; });   // 帯の下に出す
      return;
    }
    // ミニ店（青いひさしのお店）
    var sx = 5, sy = y + 3;
    ctx.fillStyle = '#e8dcc8'; ctx.fillRect(sx, sy + 5, 16, 11);
    for (var i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#3a7ad8'; ctx.fillRect(sx - 1 + i * 4.5, sy + 1, 4.5, 4); }
    ctx.fillStyle = '#6a3e24'; ctx.fillRect(sx + 6, sy + 9, 4, 7);
    ctx.fillStyle = '#9ae8ff'; ctx.fillRect(sx + 1.5, sy + 8, 3, 3); ctx.fillRect(sx + 11.5, sy + 8, 3, 3);
    text(ctx, st.multi && st.peers[0] && st.peers[0].name ? st.peers[0].name : 'ライバル店', 26, y + 9, 8, '#9ae8ff');   // あいことば対戦でも、相手はライバル店（ゴツ犬）の見た目。名前があれば名前
    text(ctx, String(rv.score), 26, y + 19, 11, '#ffffff');
    // 注文（さいだい5つ。華金・戦国時代は6つ）
    var busyIds = rv.work ? rv.work.list.map(function (o) { return o.id; }) : [];
    var shown = rv.orders.slice(0, 6);
    shown.forEach(function (o, k) {
      var ix = 84 + k * 22, iy = y + 2;
      rr(ctx, ix - 1, iy, 18, 17, 3, o.jam ? '#f3ecf0' : (K.defs[o.menu].rare || K.defs[o.menu].star ? '#fff0b8' : '#fff6fa'), o.jam ? '#8a2a4a' : '#8a6a9a', o.jam ? 1.5 : 1);
      var ic = S.icon[RIVAL_ICON[o.menu] || K.defs[o.menu].icon];   // シャル・チャチャはリリロゼの子なので、ライバル店ではゴツい犬に
      if (ic) ctx.drawImage(ic, ix + 1, iy + 1, 14, 14);
      if (busyIds.indexOf(o.id) >= 0 && rv.work) { ctx.fillStyle = '#ffe07a'; ctx.fillRect(ix - 1, iy + 18, 18 * Math.min(1, rv.work.t / rv.work.dur), 1.5); }
      else if (!o.jam) { var p = Math.max(0, o.life / o.max); ctx.fillStyle = p > 0.5 ? '#5ac85a' : (p > 0.25 ? '#f0b040' : '#e04a4a'); ctx.fillRect(ix - 1, iy + 18, 18 * p, 1.5); }
    });
    if (rv.orders.length > 6) text(ctx, '+' + (rv.orders.length - 6), 84 + 6 * 22, y + 14, 10, '#ffffff');
    // ライバル店の空きボトルの数
    if (rv.party) text(ctx, 'シャンパン×' + rv.party, W - 4, y + 9, 8, '#ffe07a', 'right');
    rv.pops.forEach(function (p) { ctx.globalAlpha = 1 - Math.max(0, p.t - 1.1) / 0.5; text(ctx, p.s, W - 4, y + 19, 9, p.col, 'right'); ctx.globalAlpha = 1; });
  }

  // ================= 入力 =================
  var ptr = { id: null, target: null };
  function endHold() {
    var T = selTask();
    if (T && ptr.target === 'cook') { T.def.up(T, api, group(T)); T.btnDown = false; }
    ptr.target = null;
    A.pour(false);
  }
  function toLocal(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  G.input = function (type, x, y) {
    if (type === 'down') {
      if (st.mode !== 'play') return;
      if (y >= SHOP_Y && y < CARD_Y - 2 && st.M && st.M.practice) {   // 注文練習：一覧のボタン
        for (var pi = 0; pi < PRACTICE.length; pi++) { var pr = practiceRect(pi); if (x >= pr.x - 1.5 && x <= pr.x + pr.w + 1.5 && y >= pr.y - 1.5 && y <= pr.y + pr.h + 1.5) { practiceOpen(PRACTICE[pi]); break; } }
        ptr.target = null;
      } else if (y >= SHOP_Y && y < CARD_Y - 2) {
        var best = null, bd = 99;
        st.tasks.forEach(function (T) { if (T.staff) return; var d = Math.abs(V.seatX(T.seat) - x); if (d < 15 && d < bd) { bd = d; best = T; } });
        if (best) select(best);
        ptr.target = null;
      } else if (y >= CARD_Y - 2 && y < CARD_Y + CARD_H + 2) {
        for (var i = 0; i < maxT(); i++) {
          var r = slotRect(i);
          if (x >= r.x - 2 && x <= r.x + r.w + 2) {
            if (st.tasks[i]) select(st.tasks[i]);
          }
        }
        ptr.target = null;
      } else if (y >= COOK_Y) {
        var T2 = selTask();
        if (!T2) return;
        if (T2.def.jam && !(T2.s && T2.s.won) && K.hit(skipRect(cookBox()), x, y)) { ptr.target = null; skipJam(T2); return; }
        ptr.target = 'cook';
        T2.btnDown = K.hit(K.areas(cookBox()).btn, x, y);
        T2.def.down(T2, x, y, api, cookBox(), group(T2));
      }
    } else if (type === 'move') {
      if (ptr.target !== 'cook') return;
      var T3 = selTask();
      if (T3 && T3.def.move) T3.def.move(T3, x, y, api, cookBox());
    } else if (type === 'up') {
      if (ptr.target === 'cook') { var T4 = selTask(); if (T4) { T4.def.up(T4, api, group(T4)); T4.btnDown = false; } }
      ptr.target = null;
    }
  };
  function bindInput() {
    cv.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      A.unlock();
      if (ptr.id != null && ptr.id !== e.pointerId) return;
      ptr.id = e.pointerId;
      try { cv.setPointerCapture(e.pointerId); } catch (er) {}
      var p = toLocal(e); G.input('down', p.x, p.y);
    });
    cv.addEventListener('pointermove', function (e) { if (e.pointerId !== ptr.id) return; e.preventDefault(); var p = toLocal(e); G.input('move', p.x, p.y); });
    function up(e) { if (e.pointerId !== ptr.id) return; ptr.id = null; var p = toLocal(e); G.input('up', p.x, p.y); }
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // キー（いまはクレーンゲームの←→だけ）。名前の入力欄などで打っているときは使わない
    function keyEv(type) { return function (e) { if (e.repeat && type === 'down') { var T0 = selTask(); if (T0 && T0.def.key && /^Arrow(Left|Right)$/.test(e.key)) e.preventDefault(); return; } var tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || st.mode !== 'play') return; var T5 = selTask(); if (T5 && T5.def.key && T5.def.key(T5, type, e.key, api)) e.preventDefault(); }; }
    window.addEventListener('keydown', keyEv('down')); window.addEventListener('keyup', keyEv('up'));
    cv.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
  }

  // ================= すすめる =================
  G.step = function (dt) {
    st.t += dt;
    updateCast(dt);
    updateDogs(dt);
    st.pops = st.pops.filter(function (p) { p.t += dt; return p.t < 1.1; });
    st.confetti = st.confetti.filter(function (p) { p.t += dt; p.vy += 120 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 6; return p.t < 2.2 && p.y < H; });
    if (st.flash) { st.flash.t += dt; if (st.flash.t > 1.1) st.flash = null; }
    if (st.photo) { st.photo.t += dt; if (st.photo.t > 1.6) st.photo = null; }
    if (st.hint) { st.hint.t += dt; if (st.hint.t > 1.4) st.hint = null; }
    if (st.mode === 'count') {
      st.cd -= dt;
      var n = Math.ceil(st.cd);
      if (n !== st.lastCd && n > 0) { st.lastCd = n; A.sfx('tick'); }
      if (st.cd <= 0) { st.mode = 'play'; A.sfx('go'); st.goT = 0; }
      updateCustomers(dt);
      return;
    }
    if (st.mode === 'play' && st.M && st.M.practice) {   // 注文練習：お客さん・時計・ライバルなし。開いているタスクだけ動かす
      st.goT = (st.goT || 0) + dt; st.elapsed += dt; st.queue = [];
      var pSel = selTask(), pGrp = group(pSel);
      st.tasks.slice().forEach(function (T) {
        if (T.done) { if (T.show && !T.show.over && T.def.update) T.def.update(T, dt, api, null); return; }
        if (T.def.update) T.def.update(T, dt, api, T === pSel ? pGrp : null);
      });
      if (st.pr) st.pr.t += dt;
      return;
    }
    if (st.mode === 'play') {
      st.goT = (st.goT || 0) + dt;
      st.left -= dt; st.elapsed += dt;
      checkChampRescue();
      updateRival(dt);
      updateGift(dt);   // ★差し入れ（対戦で2位以下のとき）
      if (!st.hurry && st.left <= 20) { st.hurry = true; A.bgmTempo(st.M.bpm + 14); }
      // のこり10秒を切ったら1秒ごとにカウントの音
      if (st.left < 10 && st.left > 0) { var cs = Math.floor(st.left); if (cs !== st.lastCount) { st.lastCount = cs; A.sfx('count', cs); } }
      // 来店
      st.spawnT -= dt;
      if (st.spawnT <= 0 && st.left > CFG.noSpawnLast) {
        if (spawnCustomer()) st.spawnT = rnd(st.M.gap[0], st.M.gap[1]);
        else st.spawnT = 0.8;
      }
      updateCustomers(dt);
      // タスク
      var selT = selTask(), grp = group(selT);
      if (grp.length > 1) { var mx = Math.max.apply(null, grp.map(function (m) { return m.life; })); grp.forEach(function (m) { m.life = mx; m.max = Math.max(m.max, mx); }); }
      if (st.hc && hcBehind()) st.behindT = (st.behindT || 0) + dt;
      var drain = (1 + jamDrainSum(st.tasks)) * hcLife();
      if (st.craneShow != null && !st.tasks.some(function (o) { return o.id === st.craneShow; })) st.craneShow = null;   // 念のため
      var frozen = st.craneShow != null;   // クレーンの演出中
      st.tasks.slice().forEach(function (T) {
        if (T.done) { if (T.show && !T.show.over && T.def.update) T.def.update(T, dt, api, null); return; }   // クレーンの演出は、ほかのカードを開いていても裏で進む
        if (T.gift) { if (!frozen && !(T.s && T.s.open)) T.life -= dt; }   // 差し入れは妨害の速さに関係なく、ふつうの時計で減る
        else if (!T.staff && !frozen && !(T.s && T.s.heat > 0 && !T.s.door)) T.life -= dt * drain;   // クレーンの演出中はほかの注文の時間が減らない   // オムライスのレンチン中は待ち時間が減らない（扉を開けているあいだは減る）
        if (T.life <= 0) { expire(T); return; }
        if (T.def.update) T.def.update(T, dt, api, T === selT ? grp : null);
      });
      if (st.left <= 0) { st.left = 0; endGame(); }
      return;
    }
    if (st.mode === 'end') {
      st.endT += dt;
      updateCustomers(dt);
      if (st.endT > 1.8 && !st.shown) { st.shown = true; showResult(); }
    }
  };

  function endGame() {
    st.closing = true; endHold();
    // 閉店のしゅんかんの作業（cook.js の close）：提供の演出の途中だったものは決まっていた結果で、開いていた注文はその時点で提供したとして判定
    st.tasks.slice().forEach(function (T) { if (!T.done && T.def.close && !T.def.jam) T.def.close(T, api, group(T), false); });
    var Tc = selTask(); if (Tc && !Tc.done && Tc.def.close && !Tc.def.jam) Tc.def.close(Tc, api, group(Tc), true);
    st.closing = false;   // 閉店で手をはなした作業：大成功・成功はそのまま点に、失敗はなかったことに（点も回数もてきぱきもベルも変えない）
    st.mode = 'end'; st.endT = 0; st.shown = false;
    A.sfx('end');
    if (st.M.online && G.net && G.net.ended) G.net.ended();
    st.tasks.forEach(function (T) { T.done = true; });
    st.tasks = []; st.sel = null;
    st.cust.forEach(function (c) { if (c.state === 'in') c.state = 'out'; else if (c.state === 'sit' || c.state === 'hop') leave(c, 'joy'); });
  }

  // ================= 描く =================
  // 成功したシャンパン・ブランデーの空きボトルを、閉店までカウンターの右はしから左へ飾る（描くのは PARTY_MAX 本まで）
  var PARTY_MAX = 8;
  function drawPartyBottles(x, t) {
    var T = V.COUNTER_TOP, list = st.party || [];
    for (var i = 0; i < Math.min(PARTY_MAX, list.length); i++) {
      var b = list[i], bx = V.partyX ? V.partyX(i) : V.SW - 7 - i * 6;
      if (b.menu === 'brandy') {
        x.fillStyle = '#e8dcc8'; x.fillRect(bx - 1, T - 7, 5, 7);           // 飲みおわった透明なまるいボトル
        x.fillStyle = '#c87a2a'; x.fillRect(bx - 1, T - 1, 5, 1);           // 底にのこったひとしずく
        x.fillStyle = '#ffffff'; x.fillRect(bx - 1, T - 7, 1, 6);
        x.fillStyle = '#f8f6fc'; x.fillRect(bx, T - 11, 3, 4);              // 白いわんこのティーカップ
        x.fillStyle = '#e8c060'; x.fillRect(bx, T - 12, 3, 1);              // ティアラ
      } else {
        x.fillStyle = '#b04a62'; x.fillRect(bx, T - 9, 4, 9);               // ローズピンクのボトル
        x.fillStyle = '#2e4a2e'; x.fillRect(bx + 1, T - 13, 2, 4);          // 緑の首
        x.fillStyle = '#1e2a1e'; x.fillRect(bx + 1, T - 13, 2, 1);          // せんをぬいた口（からっぽ）
        x.fillStyle = '#7a2a3e'; x.fillRect(bx, T - 5, 4, 2);               // ラベル
        x.fillStyle = 'rgba(255,255,255,0.3)'; x.fillRect(bx, T - 9, 1, 9);
      }
      var age = t - b.t;
      if (age >= 0 && age < 1.2 && Math.floor(age * 8) % 2 === 0) { x.fillStyle = '#fff6b0'; x.fillRect(bx + 1, T - 18, 1, 3); x.fillRect(bx, T - 17, 3, 1); }   // 並んだときのキラッ
    }
  }
  // 壁のカレンダー（どのモードでも。ふだんは1月）。位置と色はお店ごとに V.CAL で変えられる
  function drawCalendar(x) {
    var c = V.CAL || { x: 192, y: 24, band: '#c8243c', page: '#fbf6ec', ink: '#2a1a1e', ring: '#5a4a4e' };
    var mon = (st.M && st.M.online && st.mode !== 'title' && st.hc) ? st.hc + 1 : 1, X = c.x, Y = c.y, w = 22, h = 25;
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(X + 1, Y + 2, w, h);
    x.fillStyle = c.page; x.fillRect(X, Y + 1, w, h);
    x.fillStyle = c.band; x.fillRect(X, Y + 1, w, 6);
    x.fillStyle = c.ring; x.fillRect(X + 5, Y, 2, 3); x.fillRect(X + w - 7, Y, 2, 3);
    x.fillStyle = c.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold ' + (mon >= 10 ? 8 : 9) + 'px ' + FONT;
    x.fillText(mon + '月', X + w / 2 + 0.5, Y + 13);
    x.fillStyle = 'rgba(0,0,0,0.18)';
    for (var r = 0; r < 2; r++) for (var q = 0; q < 6; q++) x.fillRect(X + 2 + q * 3.2, Y + 19 + r * 3, 2, 1.5);
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  }
  function drawShop() {
    var x = sx, t = st.t;
    x.imageSmoothingEnabled = false;
    x.drawImage(V.bg, 0, 0);
    V.drawChandelier(x, 110, t); V.drawChandelier(x, 176, t);
    V.drawTV(x, t);
    drawCalendar(x);
    // 奥のキャスト（カウンターのうしろ）
    st.cast.forEach(function (c) {
      if (c.state === 'off') return;
      var spr = S.castSprites(c.i);
      var img = c.walk > 0 ? spr.walk[Math.floor(c.walk * 6) % 4] : (c.joyT > 0 ? spr.joy : ((t + c.i) % 3.4 < 0.14 ? spr.blink : spr.idle));
      x.drawImage(img, Math.round(c.x - img.width / 2), V.COUNTER_TOP - 29 + c.dy - (c.walk > 0 && Math.floor(c.walk * 6) % 2 ? 1 : 0));
    });
    var e = st.erii, T = selTask();
    var hug = st.prizeHug, arms = hug ? 'hold' : (T && T.menu === 'chacha' ? 'dakko' : (e.joyT > 0.6 ? 'wave' : 'down'));
    var ef = e.joyT > 0 ? 'joy' : (t % 3.1 < 0.14 ? 'blink' : 'idle');
    var eimg = TD.themeArt('hero', S.eriiSmall)(arms, ef, e.walk > 0 ? (Math.floor(e.walk * 5) % 2 ? 1 : -1) : 0);   // 主役（テーマで差しかえ。絵がまだのお店は出さない）
    // クレーンでとったうさぎをだっこ：えりいさんは慣れた感じでぎゅっ、はるなさん（うさぎのお店）はかかえてぴょんぴょん
    var hop = hug && TD.T.pets === 'usagi' ? Math.round(Math.abs(Math.sin(hug.t * 11)) * 4) : 0;
    if (eimg) x.drawImage(eimg, Math.round(e.x - eimg.width / 2), V.COUNTER_TOP - 26 - hop - (e.walk > 0 && Math.floor(e.walk * 5) % 2 ? 1 : 0));
    if (eimg && hug && K.prizeImg) {
      var pimg = K.prizeImg(hug.k), sq = hop ? 0 : Math.max(0, Math.sin(hug.t * 7)) * 2;   // ぎゅっ（横に少しつぶれる）
      x.drawImage(pimg, Math.round(e.x - 9 + sq / 2), Math.round(V.COUNTER_TOP - 14 - hop + sq / 2), 19 - sq, 16 - sq / 2);
      if (!hop && hug.t > 1.2) text(x, '♡', e.x + 10, V.COUNTER_TOP - 22 - (1.8 - hug.t) * 10, 9, '#ff6aa8', 'center');
    }
    x.drawImage(V.counter, 0, 0);
    drawPartyBottles(x, t);
    // スツールとすわっているお客さん
    for (var i = 0; i < CFG.seats; i++) { V.stoolLegs(x, V.seatX(i)); V.stoolSeat(x, V.seatX(i)); }
    st.cust.forEach(function (c) {
      var sxx = V.seatX(c.seat);
      if (c.state === 'sit' || c.state === 'hop' || c.state === 'down') {
        var p = c.state === 'hop' ? Math.min(1, c.t / 0.35) : (c.state === 'down' ? Math.max(0, 1 - Math.max(0, c.t - 0.3) / 0.3) : 1);
        var floorTop = V.FLOOR - 38, seatTop = V.SEAT - 28;
        var yy = floorTop + (seatTop - floorTop) * p - Math.sin(p * Math.PI) * 6;
        var img = p > 0.6 ? c.spr.back : c.spr.walk[c.mood === 'idle' ? 'idle' : c.mood][1];
        x.drawImage(img, Math.round(sxx - img.width / 2), Math.round(yy));
        if (p > 0.6) V.stoolBack(x, sxx);
      }
    });
    // 入口
    V.drawDoor(x, st.door);
    // 歩いているお客さん
    st.cust.forEach(function (c) {
      if (c.state !== 'in' && c.state !== 'out') return;
      var f = c.state === 'in' ? 'idle' : c.mood;
      var fr = c.spr.walk[f][Math.floor(c.t * 8) % 4];
      x.drawImage(fr, Math.round(c.x - fr.width / 2), V.FLOOR - 38 - (Math.floor(c.t * 8) % 2));
      if (c.state === 'out' && c.mood === 'mad') { V.anger(x, Math.round(c.x + 9), V.FLOOR - 40); if (c.rage) { V.anger(x, Math.round(c.x - 8), V.FLOOR - 44); V.anger(x, Math.round(c.x + 1), V.FLOOR - 48 - (Math.floor(c.t * 6) % 2)); } }
      if (c.state === 'out' && c.mood === 'joy') V.heart(x, Math.round(c.x + 8), V.FLOOR - 43 - (Math.floor(c.t * 4) % 2));
    });
    // シャルとチャチャ
    st.dogs.forEach(function (d) {
      var F = TD.themeArt(d.kind === 'shar' ? 'walkA' : 'walkB', d.kind === 'shar' ? S.walkShar : S.walkCha), sitting = d.sitT > 0 && d.sitT < 1.8;
      var arr = sitting ? (d.dir > 0 ? F.sit : F.sitL) : (d.dir > 0 ? F.run : F.runL);
      var img = arr[Math.floor(d.t * (sitting ? 3 : 10)) % arr.length];
      x.drawImage(img, Math.round(d.x - img.width / 2), V.FLOOR + 1 - img.height);
    });
    // ふきだし・気持ち
    var selGrp = group(selTask()).map(function (m) { return m.id; });
    st.cust.forEach(function (c) {
      var sxx = V.seatX(c.seat);
      if (c.state === 'sit' && c.task) {
        var Tt = c.task, low = Tt.life < 5 && Math.floor(st.t * 5) % 2 === 0;
        V.drawBubble(x, sxx, 42, S.icon[Tt.def.icon], Tt.def.rare || Tt.def.star, false);
        if (Tt.kosa) { TD.rect(x, sxx + 5, 40, 7, 5, '#e0242c'); TD.rect(x, sxx + 7, 41, 3, 3, '#ffffff'); }
        if (selGrp.indexOf(Tt.id) >= 0) { TD.rect(x, sxx - 10, 39, 20, 1, '#ff4fa0'); TD.rect(x, sxx - 10, 61, 20, 1, '#ff4fa0'); }
        if (low) V.drop(x, sxx + 9, 56);
      }
      if (c.fx && c.fx.t >= 0 && (c.state === 'sit' || c.state === 'down')) {
        var yy2 = 56 - c.fx.t * 14;
        if (c.fx.kind === 'joy') { V.heart(x, sxx - 3, Math.round(yy2)); if (c.hearts > 1) V.heart(x, sxx + 5, Math.round(yy2 - 4)); }
        else if (c.fx.kind === 'mad') V.anger(x, sxx, Math.round(yy2));
        else V.drop(x, sxx + 2, Math.round(yy2));
      }
    });
  }

  // いまの順位のバッジ（対戦だけ：CPU戦・あいことば対戦・戦国時代）。お店の左上（入口の上・ライバル店の帯の下）。1〜3位は金・銀・銅、順位が変わるとぴょんと跳ねる
  var BADGE = { 1: ['#ffd54a', '#a8781a', '#5a3a00'], 2: ['#e4e8f0', '#8a94a8', '#2a3040'], 3: ['#e8a868', '#9a5a28', '#3a1a08'] };
  function drawRankBadge() {
    if (!st.rv || (st.mode !== 'play' && st.mode !== 'end')) return;
    var r = G.myRank();
    if (st.badgeRank !== r) { if (st.badgeRank != null) st.badgeT = st.t; st.badgeRank = r; }
    var age = st.badgeT == null ? 9 : st.t - st.badgeT, k = age < 0.45 ? 1 + Math.sin(age / 0.45 * Math.PI) * 0.35 : 1;
    var c = BADGE[r] || (UI.light ? ['#bfe2f6', '#5a8ab8', '#1c2a5c'] : ['#5a4a78', '#2e2040', '#ffffff']);
    var cx = 15, cy = SHOP_Y + 36, R = 12 * k;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(cx + 1, cy + 1.5, R, 0, Math.PI * 2); ctx.fill();
    for (var i = 0; i < 12; i++) { var a = i / 12 * Math.PI * 2; ctx.fillStyle = c[1]; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 2.4 * k, 0, Math.PI * 2); ctx.fill(); }   // ふちのぎざぎざ（はんこ・メダルふう）
    ctx.fillStyle = c[0]; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = c[1]; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, R - 2.5 * k, 0, Math.PI * 2); ctx.stroke();
    text(ctx, String(r), cx - 2.5 * k, cy + 0.5, Math.round(14 * k), c[2], 'center', 'middle');
    text(ctx, '位', cx + 6 * k, cy + 3, Math.round(8 * k), c[2], 'center', 'middle');
    ctx.restore();
  }
  function drawHUD() {
    ctx.fillStyle = UI.hud; ctx.fillRect(0, 0, W, HUD_H);
    ctx.fillStyle = UI.line; ctx.fillRect(0, HUD_H - 1, W, 1);
    if (st.mode === 'title') { text(ctx, TD.T.title, W / 2, 14, 12, UI.light ? '#1c2a5c' : '#ffe07a', 'center', null, UI.light ? '#ffffff' : null); return; }
    if (st.M && st.M.practice) { text(ctx, '注文練習（時間・点数なし）', W / 2, 14, 12, '#ffe07a', 'center'); return; }
    text(ctx, 'スコア ' + st.score, 42, 14, 12, '#ffffff');
    var sec = Math.ceil(st.left), mm = Math.floor(sec / 60), ss = sec % 60;
    text(ctx, 'のこり ' + mm + ':' + (ss < 10 ? '0' : '') + ss, W - 42, 14, 12, st.left <= 20 && Math.floor(st.t * 2) % 2 === 0 ? '#ff7a8a' : '#ffffff', 'right');
  }

  function drawCards() {
    ctx.fillStyle = UI.cards; ctx.fillRect(0, CARD_Y - 3, W, CARD_H + 6);
    var grpIds = group(selTask()).map(function (m) { return m.id; });
    for (var i = 0; i < maxT(); i++) {
      var r = slotRect(i);
      var T = st.tasks[i];
      if (!T) {
        ctx.setLineDash([3, 3]); rr(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 6, null, UI.slot, 1.5); ctx.setLineDash([]);
        continue;
      }
      var on = grpIds.indexOf(T.id) >= 0, lift = on ? -3 : 0;
      rr(ctx, r.x + 1, r.y + 3, r.w, r.h, 6, 'rgba(0,0,0,0.35)');
      // カードの色：ふつう（ドリンク・フード）はうすピンク、レアは黄色、ゲームはうす水色、作業（皿洗い）はうす緑、ボーナス（ショット）はオレンジ
      var cat = T.def.rare || T.def.star ? 'rare' : (CAT[T.menu] || 'normal'), cc = CARD_COL[cat];
      var gold = buffOn() && !T.staff;   // ブランデーのごほうび中：数える注文は金色のふち
      if (gold) { rr(ctx, r.x - 2, r.y - 2 + lift, r.w + 4, r.h + 4, 8, 'rgba(255,200,40,' + (0.45 + 0.25 * Math.sin(st.t * 6)) + ')'); }
      rr(ctx, r.x, r.y + lift, r.w, r.h, 6, gold ? '#fff2b8' : cc[0], on ? '#ff4fa0' : (gold ? '#d89a10' : cc[1]), on ? 3 : (gold ? 2.2 : 1.5));
      K.sprite(ctx, S.icon[T.def.icon], r.x + r.w / 2 - 15, r.y + 2 + lift, 2);
      var nl = SHORT[T.menu].length, fs = nl >= 5 ? (nl >= 7 ? 6.6 : (nl >= 6 ? 7.5 : 8.5)) : 9;
      if (r.w < 48) fs = Math.min(fs, (r.w - 3) / Math.max(1, nl));   // 6枚のときは細いカードに入る大きさに
      text(ctx, SHORT[T.menu], r.x + r.w / 2, r.y + 38 + lift, fs, '#2a1418', 'center');
      if (T.def.rare || T.def.star) text(ctx, '★', r.x + 7, r.y + 10 + lift, 10, '#c8902a', 'center');
      var heating = T.s && T.s.heat > 0 && !T.done;
      if (heating) {   // レンチン中：小さな電子レンジの印。扉が開いていたら「あいてる！」
        rr(ctx, r.x + r.w - 17, r.y + 2 + lift, 15, 11, 2, '#e8e8f0', '#4a4a5a', 1); rr(ctx, r.x + r.w - 15, r.y + 4 + lift, 8, 7, 1, T.s.door ? '#fff4c8' : '#ffd860'); ctx.fillStyle = '#4a4a5a'; ctx.fillRect(r.x + r.w - 6, r.y + 5 + lift, 2, 2);
        if (T.s.door) { rr(ctx, r.x + 2, r.y + 23 + lift, r.w - 4, 11, 3, '#e0242c'); text(ctx, 'あいてる！', r.x + r.w / 2, r.y + 31.5 + lift, 7.5, '#ffffff', 'center'); }
      } else if (T.s && T.s.chinT > 0 && !T.done) { rr(ctx, r.x + 2, r.y + 23 + lift, r.w - 4, 11, 3, '#ff9a30'); text(ctx, 'チン！', r.x + r.w / 2, r.y + 31.5 + lift, 7.5, '#ffffff', 'center'); }
      if (cat === 'jam') {
        // 毒のしずくがたれる枠
        ctx.fillStyle = '#5aa82a';
        [[10, 4], [22, 6], [33, 3], [41, 5]].forEach(function (d, k) { var dl = d[1] + Math.sin(st.t * 3 + k) * 1.5, dx = d[0] * r.w / 48; ctx.fillRect(r.x + dx, r.y + lift, 2.5, dl); ctx.beginPath(); ctx.arc(r.x + dx + 1.25, r.y + lift + dl, 2, 0, Math.PI * 2); ctx.fill(); });
        rr(ctx, r.x + 1, r.y + 1 + lift, 13, 11, 3, '#6a2a8a'); text(ctx, '妨', r.x + 7.5, r.y + 10 + lift, 8, '#b8f070', 'center');
      }
      if (cat === 'bonus') { rr(ctx, r.x + 1, r.y + 1 + lift, 13, 11, 3, '#e8642a'); text(ctx, '＋', r.x + 7.5, r.y + 10 + lift, 9, '#ffffff', 'center'); }
      if (T.kosa) { rr(ctx, r.x + r.w - 22, r.y + 1 + lift, 22, 11, 3, '#e0242c'); text(ctx, '濃いめ', r.x + r.w - 11, r.y + 10 + lift, 7, '#ffffff', 'center'); }
      var p = Math.max(0, T.life / T.max);
      rr(ctx, r.x + 4, r.y + r.h - 7 + lift, r.w - 8, 4, 2, '#d8c8d8');
      var col = T.staff && !T.gift ? '#b8a8c8' : (p > 0.5 ? '#5ac85a' : (p > 0.25 ? '#f0b040' : '#e04a4a'));   // 時間切れのない注文（皿洗い・妨害）はグレー
      if (heating && !T.s.door) { var hp = 1 - T.s.heat / CFG.omurice.heat; rr(ctx, r.x + 4, r.y + r.h - 7 + lift, Math.max(3, (r.w - 8) * hp), 4, 2, '#ff9a30'); }   // レンチン中は待ち時間のかわりに温めのメーター（オレンジ）
      else if (p > 0) rr(ctx, r.x + 4, r.y + r.h - 7 + lift, Math.max(3, (r.w - 8) * p), 4, 2, col);
    }
  }

  // 下画面のうすい背景：お店のメニュー表みたいな方眼地と、唐草のアーチ枠（描き起こし・一度だけ作っておく）
  var cookBg = null;
  function makeCookBg(B) {
    var c = document.createElement('canvas'), k = R;
    c.width = Math.ceil(B.w * k); c.height = Math.ceil(B.h * k);
    var x = c.getContext('2d'); x.scale(k, k);
    var w = B.w, h = B.h;
    // 方眼
    x.strokeStyle = UI.grid; x.lineWidth = 1;
    for (var gx = 9; gx < w; gx += 18) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, h); x.stroke(); }
    for (var gy = 9; gy < h; gy += 18) { x.beginPath(); x.moveTo(0, gy); x.lineTo(w, gy); x.stroke(); }
    // アーチ枠（二重線）
    var col = UI.arch, m = 10, top = 34;
    function arch(ins) {
      var l = m + ins, r = w - m - ins, b = h - 8 - ins, t = top + ins, rad = (r - l) / 2;
      x.beginPath(); x.moveTo(l, b); x.lineTo(l, t + rad * 0.55);
      x.bezierCurveTo(l, t - rad * 0.15, r, t - rad * 0.15, r, t + rad * 0.55);
      x.lineTo(r, b); x.closePath(); x.stroke();
    }
    x.strokeStyle = col; x.lineWidth = 2.2; arch(0); x.lineWidth = 1; arch(5);
    // 唐草のうずまき
    function curl(cx, cy, sc, flip, rot) {
      x.save(); x.translate(cx, cy); x.rotate(rot || 0); x.scale(flip * sc, sc);
      x.beginPath();
      for (var a = 0; a <= Math.PI * 3.2; a += 0.15) { var rr2 = 2 + a * 2.1, px = Math.cos(a) * rr2, py = Math.sin(a) * rr2; if (a === 0) x.moveTo(px, py); else x.lineTo(px, py); }
      x.stroke();
      // 葉っぱ
      x.beginPath(); x.moveTo(16, -6); x.quadraticCurveTo(26, -16, 34, -10); x.quadraticCurveTo(26, -4, 16, -6); x.fill();
      x.beginPath(); x.moveTo(10, 14); x.quadraticCurveTo(20, 24, 30, 18); x.quadraticCurveTo(20, 12, 10, 14); x.fill();
      x.restore();
    }
    x.strokeStyle = col; x.fillStyle = UI.leaf; x.lineWidth = 1.6;
    curl(m + 14, top + 26, 0.9, 1, -0.4); curl(w - m - 14, top + 26, 0.9, -1, 0.4);
    curl(m + 12, h - 22, 0.8, 1, 0.6); curl(w - m - 12, h - 22, 0.8, -1, -0.6);
    // てっぺんの小さな飾り
    x.beginPath(); x.moveTo(w / 2, top - 8); x.lineTo(w / 2 + 5, top - 2); x.lineTo(w / 2, top + 4); x.lineTo(w / 2 - 5, top - 2); x.closePath(); x.fill();
    if (UI.light) dreamyCookDeco(x, w, h);
    return { c: c, w: B.w, h: B.h, k: k };
  }
  // どりちゅみの調理画面の飾り：うっすら暗い棚のアーチと、小さくうすい星（星は上のふちと左右のはしだけ。泡や炭酸とまぎれないように）
  function dreamyCookDeco(x, w, h) {
    x.save();
    x.globalAlpha = 0.35; x.fillStyle = '#0b1638';
    for (var a = 0; a < 4; a++) { var ax = 30 + a * (w - 60) / 3; x.beginPath(); x.moveTo(ax - 18, h - 30); x.lineTo(ax - 18, 70); x.ellipse(ax, 70, 18, 14, 0, Math.PI, 0); x.lineTo(ax + 18, h - 30); x.closePath(); x.fill(); }
    var sd = 11; function rn() { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }
    x.fillStyle = '#c8dcff';
    for (var k = 0; k < 40; k++) {
      var side = k % 3, sx = side === 0 ? 4 + rn() * (w - 8) : (side === 1 ? 3 + rn() * 18 : w - 21 + rn() * 18), sy = side === 0 ? 3 + rn() * 10 : 12 + rn() * (h - 24);
      x.globalAlpha = 0.18 + rn() * 0.2; x.fillRect(Math.round(sx), Math.round(sy), 1, 1);
    }
    x.globalAlpha = 0.35; x.strokeStyle = '#8fc8ea'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(14, h - 14); x.lineTo(w / 2 - 10, h - 14); x.moveTo(w / 2 + 10, h - 14); x.lineTo(w - 14, h - 14); x.stroke();
    x.beginPath(); x.ellipse(w / 2 - 5, h - 15, 5, 3, -0.3, 0, Math.PI * 2); x.ellipse(w / 2 + 5, h - 15, 5, 3, 0.3, 0, Math.PI * 2); x.stroke();
    x.globalAlpha = 1;
    x.restore();
  }
  // 妨害タスクの下画面：毒の沼みたいな紫と緑。あわがぷくぷく、上の枠から毒がたれる
  function drawJamBg(B) {
    if (UI.light) return drawJamBgPop(B);
    rr(ctx, B.x, B.y, B.w, B.h, 8, '#1e0c26', null, 0);
    ctx.save(); rr(ctx, B.x, B.y, B.w, B.h, 8, null, null, 0); ctx.clip();
    var g = ctx.createLinearGradient(0, B.y, 0, B.y + B.h);
    g.addColorStop(0, 'rgba(90,30,110,0.35)'); g.addColorStop(1, 'rgba(70,150,40,0.32)');
    ctx.fillStyle = g; ctx.fillRect(B.x, B.y, B.w, B.h);
    for (var i = 0; i < 14; i++) {
      var bx = B.x + 10 + ((i * 53) % (B.w - 20)), per = 3 + (i % 5) * 0.6, p = ((st.t / per) + i * 0.37) % 1;
      var by = B.y + B.h - 6 - p * (B.h - 20), r = 2 + (i % 3) * 1.5;
      ctx.globalAlpha = 0.25 * (1 - p) + 0.1; ctx.strokeStyle = '#8ae04a'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(bx + Math.sin(st.t * 2 + i) * 3, by, r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 0.18; for (var m = 0; m < 6; m++) text(ctx, '−', B.x + 20 + m * 45, B.y + B.h - 20 - (m % 2) * 30, 18, '#8ae04a', 'center', 'middle');
    ctx.globalAlpha = 1;
    // 上からたれる毒
    ctx.fillStyle = '#5aa82a';
    for (var d = 0; d < 9; d++) { var dx = B.x + 14 + d * 29, dl = 4 + ((d * 7) % 5) + Math.sin(st.t * 1.6 + d) * 1.5; ctx.fillRect(dx, B.y, 4, dl); ctx.beginPath(); ctx.arc(dx + 2, B.y + dl, 3.2, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    ctx.setLineDash([7, 4]); rr(ctx, B.x, B.y, B.w, B.h, 8, null, '#7ad83a', 2.5); ctx.setLineDash([]);
  }
  // どりちゅみの妨害：こいベリー色に、ピンクとレモン色のポップなしましまとハート・星（暗めの地で、麻雀牌やカードが見やすいように）
  function drawJamBgPop(B) {
    rr(ctx, B.x, B.y, B.w, B.h, 8, '#1e0c2e', null, 0);
    ctx.save(); rr(ctx, B.x, B.y, B.w, B.h, 8, null, null, 0); ctx.clip();
    ctx.globalAlpha = 0.1; ctx.fillStyle = '#ff7ab8';
    for (var sx = -B.h; sx < B.w; sx += 22) { ctx.beginPath(); ctx.moveTo(B.x + sx, B.y + B.h); ctx.lineTo(B.x + sx + 11, B.y + B.h); ctx.lineTo(B.x + sx + 11 + B.h, B.y); ctx.lineTo(B.x + sx + B.h, B.y); ctx.closePath(); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (var i = 0; i < 12; i++) {
      var bx = B.x + 12 + ((i * 53) % (B.w - 24)), per = 3 + (i % 5) * 0.6, p = ((st.t / per) + i * 0.37) % 1;
      var by = B.y + B.h - 6 - p * (B.h - 20);
      ctx.globalAlpha = 0.3 * (1 - p) + 0.08; text(ctx, i % 2 ? '♥' : '★', bx + Math.sin(st.t * 2 + i) * 3, by, 9 + (i % 3) * 3, i % 2 ? '#ff6aa8' : '#ffd21a', 'center', 'middle');
    }
    ctx.globalAlpha = 1; ctx.restore();
    ctx.setLineDash([7, 4]); rr(ctx, B.x, B.y, B.w, B.h, 8, null, '#ff4fa0', 2.5); ctx.setLineDash([]);
  }
  // どりちゅみのカーテン：待っているあいだは広く開いて見せ、調理中は操作や文字にかからない細さにたたむ
  var curtainW = 40;
  function drawCurtains(B, wide) {
    curtainW += ((wide ? 40 : 5) - curtainW) * 0.15;   // 調理中は細くたたんで、白い文字にかからないように
    var cw = curtainW, h = B.h, ext = 3 + (cw - 5) / 35 * 7;
    ctx.save(); rr(ctx, B.x, B.y, B.w, B.h, 8, null, null, 0); ctx.clip();
    [0, 1].forEach(function (side) {
      ctx.save(); ctx.translate(side ? B.x + B.w : B.x, B.y); if (side) ctx.scale(-1, 1);
      var ty = h * 0.45, tieW = Math.max(5, cw * 0.32);
      ctx.fillStyle = '#a6d8f0';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cw + ext, 0);
      ctx.bezierCurveTo(cw + 2, ty * 0.5, tieW + 4, ty * 0.8, tieW, ty);
      ctx.bezierCurveTo(tieW + 4, ty + (h - ty) * 0.4, cw, h - 20, cw + 4, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(90,160,210,0.55)'; ctx.lineWidth = 1;   // ひだ
      for (var f = 1; f <= 3; f++) { var k = f / 4; ctx.beginPath(); ctx.moveTo((cw + ext) * k, 2); ctx.quadraticCurveTo(tieW * k + 2, ty * 0.7, tieW * k, ty); ctx.quadraticCurveTo(tieW * k + 2, ty + 30, (cw + 4) * k, h - 2); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,0.9)';   // 白い水玉
      for (var d = 0; d < 16; d++) { var dy = 10 + d * (h - 20) / 16, lim = dy < ty ? tieW + (cw - tieW) * (1 - dy / ty) : tieW + (cw - tieW) * ((dy - ty) / (h - ty)); for (var dx = 3 + (d % 2) * 4; dx < lim - 2; dx += 8) { ctx.beginPath(); ctx.arc(dx, dy, 1.1, 0, Math.PI * 2); ctx.fill(); } }
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.setLineDash([2.5, 1.5]);   // 白いフリル
      ctx.beginPath(); ctx.moveTo(cw + ext, 0); ctx.bezierCurveTo(cw + 2, ty * 0.5, tieW + 4, ty * 0.8, tieW, ty); ctx.bezierCurveTo(tieW + 4, ty + (h - ty) * 0.4, cw, h - 20, cw + 4, h); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#5aa2d2';   // リボン
      ctx.beginPath(); ctx.ellipse(tieW + 2, ty - 1, 4, 2.6, -0.5, 0, Math.PI * 2); ctx.ellipse(tieW - 4, ty, 3.6, 2.4, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(tieW - 1, ty, 1.6, 8); ctx.fillRect(tieW + 1, ty, 1.6, 6);
      ctx.restore();
    });
    // 上の飾り布（スワッグ）
    ctx.fillStyle = '#a6d8f0';
    for (var sx = 0, n = 0; sx < B.w; sx += 44, n++) { ctx.beginPath(); ctx.moveTo(B.x + sx, B.y); ctx.quadraticCurveTo(B.x + sx + 22, B.y + 9, B.x + sx + 44, B.y); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.setLineDash([2, 1.5]);
    for (var sx2 = 0; sx2 < B.w; sx2 += 44) { ctx.beginPath(); ctx.moveTo(B.x + sx2, B.y); ctx.quadraticCurveTo(B.x + sx2 + 22, B.y + 9, B.x + sx2 + 44, B.y); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.restore();
  }
  function drawCook() {
    var B = cookBox();
    var T = selTask(), jamOn = T && T.def.jam;
    if (jamOn) drawJamBg(B);
    else {
      rr(ctx, B.x, B.y, B.w, B.h, 8, UI.cook, null, 0);
      if (!cookBg || cookBg.w !== B.w || cookBg.h !== B.h || cookBg.k !== R) { try { cookBg = makeCookBg(B); } catch (e) { cookBg = { c: null, w: B.w, h: B.h, k: R }; } }
      if (cookBg.c) ctx.drawImage(cookBg.c, B.x, B.y, B.w, B.h);
      if (UI.light) drawCurtains(B, !T || st.mode === 'title');
      rr(ctx, B.x, B.y, B.w, B.h, 8, null, UI.line, 2);
    }
    if (st.mode === 'title') {
      text(ctx, 'カードをえらんで、注文をつくろう', B.x + B.w / 2, B.y + B.h / 2, 13, '#d8c8e8', 'center', 'middle');
    } else if (!T && st.M && st.M.practice) {   // 注文練習：結果や案内は drawPracticeIdle で
    } else if (!T) {
      var msg = st.tasks.length ? '↑ カードをタップして注文をつくろう' : (st.mode === 'play' ? (st.cust.some(function (c) { return c.state === 'sit'; }) ? 'つぎの注文を待っています…' : 'お客さんを待っています…') : '');
      text(ctx, msg, B.x + B.w / 2, st.flash ? B.y + B.h - 28 : B.y + B.h / 2, 13, '#d8c8e8', 'center', 'middle');   // 結果の文字が出ているあいだは下に
    } else {
      var grp = group(T);
      var how = typeof T.def.how === 'function' ? T.def.how(T, grp) : T.def.how;
      text(ctx, T.def.name, B.x + 10, B.y + 18, 15, T.def.rare || T.def.star ? '#ffe07a' : '#ffffff');
      if (T.def.rare || T.def.star) text(ctx, T.def.scoreKey === 'superRare' ? '★超レア' : '★レア', B.x + 14 + ctx.measureText(T.def.name).width, B.y + 18, 11, '#ffe07a');
      how.forEach(function (l, i) { text(ctx, l, B.x + 10, B.y + 32 + i * 11, 10, '#e8dcef'); });
      ctx.save(); ctx.beginPath(); ctx.rect(B.x + 2, B.y + 2, B.w - 4, B.h - 4); ctx.clip();
      T.def.draw(ctx, T, B, st.t, grp);
      ctx.restore();
      if (T.def.jam && !(T.s && T.s.won)) {   // 右上の「即座に終わらせる」ボタン（ベルを持っていれば点数のかわりにベルのマーク）
        var sr = skipRect(B), bellOn = st.help > 0, cost = skipCost(T);
        if (T.skipShown != null && cost < T.skipShown) T.skipFlashAt = st.t;   // 値下がりした瞬間を光らせる
        T.skipShown = cost;
        var fl = T.skipFlashAt != null ? Math.max(0, 1 - (st.t - T.skipFlashAt) / 0.8) : 0;
        rr(ctx, sr.x + 2, sr.y + 2, sr.w, sr.h, 7, 'rgba(0,0,0,0.4)');
        rr(ctx, sr.x, sr.y, sr.w, sr.h, 7, bellOn ? '#2a6aa0' : '#c8306a', '#ffffff', 2);
        if (fl) rr(ctx, sr.x - 2, sr.y - 2, sr.w + 4, sr.h + 4, 9, null, 'rgba(255,224,122,' + fl + ')', 3);
        text(ctx, '即座に終わらせる', sr.x + 8, sr.y + 11, 11, '#ffffff', 'left', 'middle');
        if (bellOn) { ctx.drawImage(S.icon.bell, sr.x + 8, sr.y + 16, 12, 12); text(ctx, 'ベルでタダ', sr.x + 23, sr.y + 22.5, 10, '#d8f4ff', 'left', 'middle'); }
        else {
          text(ctx, '−' + cost + '点', sr.x + 8, sr.y + 22.5, 10 + fl * 2, fl ? '#ffe07a' : '#ffe0ea', 'left', 'middle');
          if (cost < (CFG.jamSkip[T.menu] || 200)) text(ctx, (cost <= CFG.jamSkipMin ? 'いちばん安い' : '値下がり中'), sr.x + sr.w - 7, sr.y + 22.5, 9, '#ffe07a', 'right', 'middle');
        }
      }
      if (grp.length > 1) { rr(ctx, B.x + B.w - 84, B.y + 5, 78, 17, 6, '#ffe07a', '#a0105a', 2); text(ctx, '×' + grp.length + ' まとめて', B.x + B.w - 45, B.y + 14, 11, '#a0105a', 'center', 'middle'); }
    }
    if (st.hint) { var a = 1 - Math.max(0, st.hint.t - 1) / 0.4; ctx.globalAlpha = a; rr(ctx, B.x + 30, B.y + B.h / 2 - 16, B.w - 60, 28, 8, 'rgba(26,16,40,0.9)', '#ffe07a', 2); text(ctx, st.hint.s, B.x + B.w / 2, B.y + B.h / 2 - 1, 12, '#ffe07a', 'center', 'middle'); ctx.globalAlpha = 1; }
    if (st.photo) K.drawPhoto(ctx, B, st.photo.ph, st.photo.t);
    if (st.flash) {
      var f = st.flash, al = f.t < 0.8 ? 1 : 1 - (f.t - 0.8) / 0.3, sc = f.t < 0.12 ? 0.6 + f.t / 0.12 * 0.4 : 1;
      ctx.save(); ctx.globalAlpha = Math.max(0, al);
      var label = { gift: '差し入れ！', great: '大成功！', good: '成功', fail: '失敗…', expire: '時間切れ…', miss: 'ざんねん' }[f.grade];
      var col = { gift: '#ffb0d8', great: '#ffe07a', good: '#9ae8ff', fail: '#ff8a9a', expire: '#c8b8d8', miss: '#c8b8d8' }[f.grade];
      var cy = B.y + 70;
      ctx.translate(B.x + B.w / 2, cy); ctx.scale(sc, sc);
      text(ctx, label, 0, 0, 30, col, 'center', 'middle', '#3a0a2a');
      text(ctx, f.note, 0, 26, 13, '#ffffff', 'center', 'middle', '#3a0a2a');
      if (f.grade !== 'expire') text(ctx, (f.gain >= 0 ? '+' : '') + f.gain, 0, 46, 16, f.gain >= 0 ? '#ffe07a' : '#ff8a9a', 'center', 'middle', '#3a0a2a');
      f.lines.slice(-3).forEach(function (l, i) { text(ctx, l, 0, 66 + i * 15, 12, '#ffc2d6', 'center', 'middle', '#3a0a2a'); });
      ctx.restore();
    }
  }

  // 麻雀・中華カードを開いているあいだだけ、BGMの主旋律を中国ふうに（audio.js の A.china）
  var CHINA_MENU = { mahjong: 1, chuka: 1 };
  function chinaTick() {
    if (!A.china) return;
    var play = st.mode === 'play', T = play ? selTask() : null;
    var on = !!(T && CHINA_MENU[T.menu] && !T.done), ready = play && (st.M && st.M.practice || st.tasks.some(function (t) { return CHINA_MENU[t.menu] && !t.done; }));   // 注文練習はいつも用意（すぐ開くので）
    A.china(on, ready);   // 毎フレーム（audio.js 側で、変わったときだけクロスフェード。曲が変わったときのリセットにも追いつく）
  }
  G._chinaTick = chinaTick;   // テスト用
  G.render = function () {
    chinaTick();
    ctx.setTransform(R, 0, 0, R, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = UI.bg; ctx.fillRect(0, 0, W, H);
    drawShop();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(shopBuf, 0, SHOP_Y, V.SW, V.SH);
    var practice = st.mode !== 'title' && st.M && st.M.practice;
    if (practice) drawPractice();
    if (st.mode !== 'title' && !practice) drawRival();
    drawRankBadge();
    K.uiLight = !!UI.light; drawHUD(); K.uiLight = false;
    var nj = st.mode === 'play' && !practice ? st.tasks.filter(function (t) { return t.jam && !t.done; }).length : 0;
    if (nj) { rr(ctx, W - 150, SHOP_Y + 114, 146, 15, 5, 'rgba(60,10,30,0.88)', '#ff8aa8', 1.5); text(ctx, '妨害×' + nj + '：待ち時間が' + Math.round(jamDrainSum(st.tasks) * 100) + '%はやく減る', W - 77, SHOP_Y + 122, 7.5, '#ffc2d6', 'center', 'middle'); }
    if (st.help > 0 && st.mode === 'play') { rr(ctx, 104, SHOP_Y + 113, st.help > 1 ? 34 : 19, 17, 5, 'rgba(26,16,40,0.85)', '#ffe07a', 1.5); ctx.drawImage(S.icon.bell, 106.5, SHOP_Y + 114.5, 14, 14); if (st.help > 1) text(ctx, '×' + st.help, 129, SHOP_Y + 122, 9, '#ffe07a', 'center', 'middle'); }   // 内勤さんのベル
    if (st.mode === 'play' && buffOn()) { rr(ctx, 84, SHOP_Y + 96, 102, 16, 6, 'rgba(60,36,0,0.9)', '#ffc83a', 1.8); text(ctx, 'ブランデー効果 あと' + st.bb.left, 135, SHOP_Y + 104.5, 10, '#ffe07a', 'center', 'middle'); }   // ブランデーのごほうびの残り
    if (st.mode !== 'title' && st.streak && st.streak.n >= 2) { rr(ctx, 26, SHOP_Y + 114, 74, 15, 5, 'rgba(26,16,40,0.85)', '#ffe07a', 1.5); text(ctx, 'てきぱき×' + st.streak.n, 63, SHOP_Y + 122, 10, '#ffe07a', 'center', 'middle'); }
    K.uiLight = !!UI.light; drawCards(); K.uiLight = false; drawCook();
    if (practice && !selTask()) drawPracticeIdle();   // 調理画面はどりちゅみも暗い背景なので、文字はリリロゼと同じ明るい色
    st.confetti.forEach(function (p) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = Math.min(1, 2.2 - p.t); ctx.fillStyle = p.c; ctx.fillRect(-2.5, -1.2, 5, 2.4); ctx.restore(); });
    st.pops.forEach(function (p) { ctx.globalAlpha = 1 - Math.max(0, p.t - 0.7) / 0.4; text(ctx, p.s, p.x, p.y - p.t * 18, p.size, p.col, 'center', 'middle', '#2a0a1e'); ctx.globalAlpha = 1; });
    if (st.mode === 'count') {
      var n = Math.ceil(st.cd);
      ctx.fillStyle = 'rgba(20,10,30,0.45)'; ctx.fillRect(0, SHOP_Y, W, H - SHOP_Y);
      text(ctx, String(n), W / 2, H / 2 - 20, 56, '#ffe07a', 'center', 'middle', '#a0105a');
      text(ctx, st.M.name, W / 2, H / 2 + 26, 14, '#ffffff', 'center', 'middle', '#3a0a2a');
      if (st.mjLove) text(ctx, '麻雀大好きモード（妨害はぜんぶスピード麻雀）', W / 2, H / 2 + 48, 11, '#b8f070', 'center', 'middle', '#3a0a2a');
    } else if (st.mode === 'play' && st.goT < 1) {
      ctx.globalAlpha = 1 - st.goT;
      text(ctx, 'いらっしゃいませ！', W / 2, SHOP_Y + 70, 22, '#ffe07a', 'center', 'middle', '#a0105a');
      ctx.globalAlpha = 1;
    } else if (st.mode === 'end') {
      ctx.fillStyle = 'rgba(20,10,30,' + Math.min(0.5, st.endT) + ')'; ctx.fillRect(0, SHOP_Y, W, H - SHOP_Y);
      text(ctx, '閉店で〜す！', W / 2, H / 2 - 10, 30, '#ffe07a', 'center', 'middle', '#a0105a');
    }
  };

  // ================= 結果 =================
  var RANKS = {
    easy: [[0, '見習いさん'], [700, 'なれてきた店員さん'], [1500, 'たよれる店員さん'], [2300, TD.T.rankTop], [3200, 'てんてこまいマスター']],
    busy: [[0, '見習いさん'], [1500, 'なれてきた店員さん'], [3500, 'たよれる店員さん'], [5500, TD.T.rankTop], [7500, 'てんてこまいマスター']]
  };
  var BIG_DAY = 10000;   // これを超えたら「リリロゼ大繁盛の日！」
  function rankOf(mode, sc) { var r = RANKS[mode], out = r[0][1]; r.forEach(function (x) { if (sc >= x[0]) out = x[1]; }); return out; }
  // ランキングの伝票に残す数（大成功・成功・失敗・時間切れ・てきぱき最高・シャンパン・ブランデー・対決では妨害クリアとライバル店の点）
  function rankStats() {
    var p = st.party || [], o = { g: st.stats.great || 0, o: st.stats.good || 0, f: st.stats.fail || 0, x: st.stats.expire || 0, k: st.maxStreak || 0,
      c: p.filter(function (b) { return b.menu !== 'brandy'; }).length, b: p.filter(function (b) { return b.menu === 'brandy'; }).length };
    if (st.M.vs) { var rs = st.rv ? st.rv.score : 0; o.j = st.stats.jam || 0; o.r = Math.max(0, rs); o.w = st.score > rs ? 1 : (st.score < rs ? -1 : 0); }
    if (st.cpus) o.p = G.myRank();   // 戦国時代：6店のうちの順位（o.r はいちばん点の高い城の点）
    return o;
  }
  function showResult() {
    A.sfx('result');
    var vs = !!st.M.vs || !!st.M.online;
    var keep = !st.M.online;   // ひとり営業とCPU戦（やさしめ・むずかしめ・戦国時代）はベストスコアを残す。あいことば対戦は残さない。勝ち負けは関係なく、いちばん高い点
    var key = BEST_KEY + st.modeKey, best = keep ? +lsGet(key, 0) : 0, nb = keep && st.score > best;
    if (nb) lsSet(key, st.score);
    var nbEl = $('r-newbest'); if (nbEl) nbEl.style.display = nb && vs ? '' : 'none';   // CPU戦は勝ち負けの行がうまるので、ベスト更新は別の行に
    $('r-diff').textContent = st.M.name;
    $('r-great').textContent = st.stats.great;
    $('r-good').textContent = st.stats.good;
    $('r-fail').textContent = st.stats.fail;
    $('r-expire').textContent = st.stats.expire;
    $('r-streak').textContent = st.maxStreak >= 2 ? st.maxStreak + 'れんぞく' : '-';
    // 成功したシャンパン・ブランデーの数だけ小さいアイコン
    var pr = $('r-party-row'), pc = $('r-party');
    if (pr && pc) {
      var list = st.party || [];
      pr.style.display = list.length ? '' : 'none';
      pc.innerHTML = '';
      list.slice(0, 20).forEach(function (b) {
        var img = document.createElement('img');
        try { img.src = S.icon[b.menu === 'brandy' ? 'brandy' : 'champ'].toDataURL(); } catch (e) {}
        img.className = 'party-ic'; img.alt = b.menu === 'brandy' ? 'ブランデー' : 'シャンパン';
        pc.appendChild(img);
      });
      if (list.length > 20) { var more = document.createElement('span'); more.textContent = ' ×' + list.length; pc.appendChild(more); }
    }
    $('r-score').textContent = st.score;
    if (TD.Rank && !st.M.online && !st.hc) setTimeout(function () { TD.Rank.offer(st.modeKey, st.score, rankStats()); }, 0);   // みんなのランキング（5位以内なら名前の登録。待たせない）
    var big = !vs && st.score >= BIG_DAY;
    if ((st.M.online || st.cpus) && st.multi && st.peers.length > 1) {   // 3〜6人・戦国時代：順位とスコア（2人のときは今までどおりの勝ち負け）
      var rows = [{ me: true, label: st.M.online && G.netMyName ? G.netMyName + '（あなた）' : 'あなた', sc: st.score }].concat(st.peers.map(function (p) { return { label: peerLabel(p, true) + (p.left ? '（退出）' : ''), sc: p.sc, left: p.left }; }));
      var ranked = rows.filter(function (r) { return !r.left; }).sort(function (a, b) { return b.sc - a.sc; });
      var myRank = 1 + ranked.filter(function (r) { return r.sc > st.score; }).length;
      var tie = ranked.filter(function (r) { return r.sc === st.score; }).length > 1;
      if (st.oppLeft) { $('r-comment').textContent = 'みんな退出しました'; $('r-comment').className = 'comment'; }
      else { $('r-comment').textContent = myRank + '位' + (tie ? '（同点）' : '') + (myRank === 1 ? '！' : ''); $('r-comment').className = myRank === 1 ? 'comment big' : 'comment'; }
      $('r-best').textContent = rows.slice().sort(function (a, b) { return (a.left ? 1 : 0) - (b.left ? 1 : 0) || b.sc - a.sc; }).map(function (r) { return r.label + ' ' + r.sc + '点'; }).join('・');
      if (myRank === 1 && !st.oppLeft) setTimeout(function () { A.sfx('applause', 2); }, 400);
      hide('hud'); show('result');
      return;
    }
    if (st.M.online) {
      var os = st.rv ? st.rv.score : 0, od = st.score - os;
      var on = st.multi && st.peers[0] && st.peers[0].name ? st.peers[0].name : 'ライバル店';   // 相手の名前（前の版のページの人は「ライバル店」）
      if (st.oppLeft) { $('r-comment').textContent = '相手が退出しました'; $('r-comment').className = 'comment'; }
      else { $('r-comment').textContent = od > 0 ? '勝ち！' + on + 'に ' + od + '点差' : (od < 0 ? '負け…' + on + 'に ' + (-od) + '点差' : 'ひきわけ！'); $('r-comment').className = od > 0 ? 'comment big' : 'comment'; }
      $('r-best').textContent = on + ' ' + os + '点（妨害クリア：' + (G.netMyName ? G.netMyName + '（あなた）' : 'あなた') + ' ' + (st.stats.jam || 0) + '・' + on + ' ' + (st.rv ? st.rv.stats.jam : 0) + '）';
      if (od > 0 && !st.oppLeft) setTimeout(function () { A.sfx('applause', 2); }, 400);
      hide('hud'); show('result');
      return;
    }
    if (vs) {
      var rs = st.rv ? st.rv.score : 0, d = st.score - rs;
      $('r-comment').textContent = d > 0 ? '勝ち！ライバル店に ' + d + '点差' : (d < 0 ? '負け…ライバル店に ' + (-d) + '点差' : 'ひきわけ！');
      $('r-comment').className = d > 0 ? 'comment big' : 'comment';
      $('r-best').textContent = 'ライバル店 ' + rs + '点（妨害クリア：あなた ' + (st.stats.jam || 0) + '・ライバル店 ' + (st.rv ? st.rv.stats.jam : 0) + '）';
      if (d > 0) setTimeout(function () { A.sfx('applause', 2); }, 400);
      hide('hud'); show('result');
      return;
    }
    $('r-comment').textContent = big ? 'きょうは「' + TD.T.bigDay + '」 上手すぎます！' : 'きょうのあなたは「' + rankOf(st.modeKey, st.score) + '」';
    $('r-comment').className = big ? 'comment big' : 'comment';
    if (big) setTimeout(function () { A.sfx('applause', 2); }, 400);
    $('r-best').textContent = nb ? 'ベストスコア更新！' : 'ベスト ' + best;
    hide('hud'); show('result');
  }
  function refreshBest() {
    var any = false;
    BEST_MODES.forEach(function (k) { var b = +lsGet(BEST_KEY + k, 0), el = $('best-' + k); if (b) any = true; if (el) el.textContent = b ? 'ベスト ' + b : ''; });
    var rb = $('reset-best'); if (rb) { rb.style.display = any ? '' : 'none'; rb.textContent = 'ベストスコアを消す'; rb.dataset.armed = ''; }
  }
  // ベストスコアを消す：1回目のタップで確認、3秒以内にもう1回で消す
  function bindNoMahjong() {
    var b = $('btn-nomj'); if (!b) return;
    function show() { var on = G.noMahjong(); b.textContent = '麻雀なし：' + (on ? 'オン（麻雀の妨害は中華カードに）' : 'オフ'); b.classList[on ? 'add' : 'remove']('sel'); }
    b.addEventListener('click', function () { lsSet(NOMJ_KEY, G.noMahjong() ? '0' : '1'); show(); });
    show();
  }
  function bindResetBest() {
    var rb = $('reset-best'); if (!rb) return;
    var timer = null;
    rb.addEventListener('click', function () {
      if (rb.dataset.armed === '1') {
        clearTimeout(timer);
        BEST_MODES.forEach(function (k) { lsDel(BEST_KEY + k); });
        A.unlock(); A.sfx('pop');
        refreshBest();
        return;
      }
      rb.dataset.armed = '1'; rb.textContent = 'ほんとうに消す？（もう1回タップ）';
      timer = setTimeout(function () { rb.dataset.armed = ''; rb.textContent = 'ベストスコアを消す'; }, 3000);
    });
  }

  // ================= DOM =================
  function show(id) { $(id).classList.remove('hide'); }
  function hide(id) { $(id).classList.add('hide'); }
  var last = 0, sizeT = 0;
  function loop(ts) {
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 1 / 60;
    last = ts;
    // 画面の大きさが変わっていたら合わせなおす（キーボードが閉じたのにresizeが来ないブラウザがあるので、0.5秒ごとに確かめる）
    sizeT += dt; if (sizeT > 0.5) { sizeT = 0; if (window.innerWidth !== lastIW || window.innerHeight !== lastIH) resize(); }
    if (!st.paused) G.step(dt);
    G.render();
    window.requestAnimationFrame(loop);
  }
  function setMuteIcon() { $('mute').textContent = A.muted() ? '🔇' : '🔊'; }

  // ===== あいことば対戦（net.js から呼ぶ） =====
  // 自分のようす（相手の画面の上の帯に出す分だけ）
  G.netState = function () {
    return {
      sc: st.score, pn: st.partyN, pa: st.party.length, jm: st.stats.jam || 0, md: st.mode,
      od: st.tasks.slice(0, 7).map(function (t) { return [t.menu, t.jam ? 1 : 0, t.staff ? 1 : Math.max(0, Math.round(t.life / t.max * 100) / 100)]; })
    };
  };
  // 相手のようすが届いた
  G.netPeer = function (p) {
    var rv = st.rv; if (!rv || !rv.remote || !p) return;
    rv.score = +p.sc || 0; rv.partyN = +p.pn || 0; rv.party = +p.pa || 0; rv.stats.jam = +p.jm || 0;
    rv.orders = (p.od || []).filter(function (o) { return o && K.defs[o[0]]; }).map(function (o, i) { return { id: i, menu: o[0], jam: !!o[1], life: +o[2] || 0, max: 1 }; });
  };
  // 3〜6人：相手みんなのようすが届いた（id → 自分のようす）
  G.netPeers = function (map) {
    if (!st.multi || !st.rv) return;
    st.peers.forEach(function (p) { var q = map[p.id]; if (q) { p.sc = +q.sc || 0; p.pn = +q.pn || 0; p.pa = +q.pa || 0; p.jm = +q.jm || 0; } });
    if (st.peers.length === 1) {   // 相手が1人だけ：今までの2人対戦と同じく、上の帯に相手の注文も出す
      var q1 = map[st.peers[0].id];
      if (q1) { st.rv.party = +q1.pa || 0; st.rv.orders = (q1.od || []).filter(function (o) { return o && K.defs[o[0]]; }).map(function (o, i) { return { id: i, menu: o[0], jam: !!o[1], life: +o[2] || 0, max: 1 }; }); }
    }
    var act = st.peers.filter(function (p) { return !p.left; }), all = act.length ? act : st.peers;
    st.rv.score = Math.max.apply(null, all.map(function (p) { return p.sc; }));   // 負けているか＝いちばん点の高い相手より下か（運の補正に使う。画面には出さない）
    st.rv.partyN = Math.min.apply(null, all.map(function (p) { return p.pn; }));
    st.rv.partyMax = Math.max.apply(null, all.map(function (p) { return p.pn; }));
    st.rv.stats.jam = st.peers.length === 1 ? st.peers[0].jm : 0;
  };
  G.netTestSendJam = function (menu) { sendJam(menu); };   // テスト用
  G.testGetJam = function (menu) { getJam(menu); };   // テスト用
  // 3〜6人：だれか1人が抜けた。のこりが自分だけになったら終わり
  G.netLeftOne = function (id) {
    if (!st.multi) return;
    var p = st.peers.filter(function (q) { return q.id === id; })[0]; if (!p || p.left) return;
    p.left = true; rivalPop(peerLabel(p, true) + 'が退出', '#ff8aa8');
    if (!st.peers.some(function (q) { return !q.left; }) && (st.mode === 'play' || st.mode === 'count')) { st.oppLeft = true; if (st.mode === 'count') st.mode = 'play'; endGame(); }
  };
  // 相手から妨害が届いた
  G.netJam = function (menu, from) {
    if (!(st.mode === 'play' && st.M.online && (menu === 'jamdog' || menu === 'jamdish' || menu === 'mahjong' || menu === 'chuka'))) return;
    var p = st.peers && st.peers.filter(function (q) { return q.id === from; })[0];
    getJam(st.mjLove ? 'mahjong' : menu, p && (p.name || st.peers.length > 1) ? peerLabel(p, true) : null);   // だれからの妨害か（名前がなければ今までどおり）
  };
  // 相手がいなくなった
  G.netLeft = function () {
    if (!st.M || !st.M.online) return;
    if (st.mode === 'play' || st.mode === 'count') { st.oppLeft = true; if (st.mode === 'count') { st.mode = 'play'; } endGame(); }
  };
  G.isOnline = function () { return !!(st.M && st.M.online) && st.mode !== 'title'; };
  G.init = function () {
    S.buildReal(); if (S.buildUsagi) S.buildUsagi(); S.buildErii(); S.buildIcons(); S.buildShop(); if (S.buildShopDreamy) S.buildShopDreamy();
    shopBuf = TD.mk(V.SW, V.SH); sx = shopBuf.getContext('2d');
    initCast();
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 300); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
    document.addEventListener('focusout', function () { setTimeout(resize, 350); });   // スマホのキーボードが閉じたあと
    bindInput();
    bindResetBest();
    bindNoMahjong();
    $('btn-easy').addEventListener('click', function () { A.unlock(); G.start('easy'); });
    $('btn-busy').addEventListener('click', function () { A.unlock(); G.start('busy'); });
    if ($('btn-vs-easy')) $('btn-vs-easy').addEventListener('click', function () { A.unlock(); G.start('vsEasy'); });
    if ($('btn-practice')) $('btn-practice').addEventListener('click', function () { A.unlock(); G.start('practice'); });   // 注文練習
    if ($('btn-vs-hard')) $('btn-vs-hard').addEventListener('click', function () { A.unlock(); G.start('vsHard'); });
    if ($('btn-sengoku')) $('btn-sengoku').addEventListener('click', function () { A.unlock(); G.start('sengoku'); });
    $('again').addEventListener('click', function () { A.unlock(); if (st.M && st.M.online) { if (G.net && G.net.again) { hide('result'); hide('hud'); G.net.again(); } return; } G.start(st.modeKey); });
    $('to-title').addEventListener('click', function () { G.toTitle(); });
    $('quit').addEventListener('click', function () { A.bgmStop(); G.toTitle(); });
    if ($('btn-enter')) $('btn-enter').addEventListener('click', function () { A.bgmStop(); setTimeout(function () { window.location.href = window.location.pathname + '?door'; }, 200); });   // お店を選ぶ：入口にもどる（曲は止める）
    $('mute').addEventListener('click', function () {
      A.unlock(); A.setMute(!A.muted()); setMuteIcon();
      if (!A.muted() && st.mode !== 'title') A.bgmStart(false, st.M.music);
      if (!A.muted() && st.mode === 'title') A.titleStart();
      if (A.muted()) { A.bgmStop(); A.pour(false); }
    });
    setMuteIcon();
    // タイトル画面の曲：ブラウザの自動再生の制限があるので、画面のどこかに最初に触れたときから流す
    function titleTouch() { if (st.mode === 'title' && !A.muted() && !A.testing) { A.unlock(); A.titleStart(); } }
    document.addEventListener('pointerdown', titleTouch, true); document.addEventListener('keydown', titleTouch, true);
    document.addEventListener('visibilitychange', function () {
      st.paused = document.hidden && !(st.M && st.M.online && st.mode !== 'title');
      if (document.hidden) endHold();
      A.suspend(document.hidden);
    });
    refreshBest();
    window.requestAnimationFrame(loop);
  };
})();
