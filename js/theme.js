// theme.js : お店のテーマ（リリロゼ／ほかのお店）。名前・文言・絵の差し替え口をここにまとめる
// 既定はリリロゼで、今までの見た目・文言とまったく同じ。テーマは端末ごとの見た目だけで、点数・妨害・乱数・対戦の同期には関わらない
(function () {
  'use strict';
  var TD = window.TD;
  var THEMES = {
    lilly: {
      id: 'lilly', ready: true, label: 'リリロゼ',
      title: 'リリロゼてんてこまい', shopShort: 'リリロゼ', shopSign: 'Lilly＊Roserium',
      modeEasy: 'ゆったり平日のリリロゼ', modeBusy: 'いそがし華金休日のリリロゼ', modeSub: 'のリリロゼ',
      rankTop: 'リリロゼの看板店員', bigDay: 'リリロゼ大繁盛の日！',
      champLabel: 'Lilly*',
      hero: { name: 'えりい', sign: 'えりい ♡', angry: 'えりいちゃん、おこっちゃった！' },
      pets: 'dog', petSfx: 'wan', keySuffix: '', dishName: '皿洗い', otoshiName: 'お通し',
      dogA: { key: 'shar', name: 'シャル' },     // えさの子・犬さがしの当たり
      dogB: { key: 'chacha', name: 'チャチャ' }, // だっこの子・犬さがしの当たり
      menuHug: 'チャチャだっこ', menuFeed: 'シャルえさ',
      hugHow: ['チャチャを指でなでなでしてあげよう', '（パソコンはクリックでもOK）'], hugPrompt: 'チャチャをなでて！', hugOk: 'チャチャ、うれしそう！',
      feedOk: 'シャル、大よろこび！',
      songs: null,        // 曲名の差しかえ（null＝そのまま）
      menuOff: [],        // そのお店にないメニュー（例：['cheki']）。まだ未使用
      art: {}             // 絵の差しかえ口：hero（主役）・sign（看板）・shopBg（背景）・dogs（歩く犬・レアの犬・犬さがしの当たり）・casts（奥のキャスト）。空＝今の絵
    },
    // はるなさんのお店（どりちゅみ）。普段のトップでもえりいさんの右にうすいグレーで並び、タップで切りかえ（2026-12-25〜）。?dreamy で来たときは最初からこれ
    // うさぎ2ひきの名前は仮（白＝ましゅ、ミルクティー色＝みるく）
    haruna: {
      id: 'haruna', ready: true, label: 'どりちゅみ',
      title: 'どりちゅみてんてこまい', shopShort: 'どりちゅみ', shopSign: 'Dreamy chuume',
      modeEasy: 'ゆったり平日のどりちゅみ', modeBusy: 'いそがし華金休日のどりちゅみ', modeSub: 'のどりちゅみ',
      rankTop: 'どりちゅみの看板店員', bigDay: 'どりちゅみ大繁盛の日！',
      champLabel: 'Dreamy',
      hero: { name: 'はるな', sign: 'はるな ♡', angry: 'はるなちゃん、おこっちゃった！', look: 'haruna' },
      pets: 'usagi', petSfx: 'pyon', shop: 'dreamy', maxCast: 4,
      noMahjongDefault: true, keySuffix: '_d', ui: 'dreamy', otoshiName: 'フード', food: true,
      dishName: 'グラスみがき',
      // お店のメニューにあわせて言葉と絵だけ替える（注文の種類・遊びかた・点数は同じ）
      drinks: { beer: 'ハイボール', midori: 'ピーチ緑茶', oolong: 'カシスウーロン' },
      dogA: { key: 'shar', name: 'ましゅ' }, dogB: { key: 'chacha', name: 'みるく' },
      menuHug: 'みるくだっこ', menuFeed: 'ましゅえさ',
      hugHow: ['みるくを指でなでなでしてあげよう', '（パソコンはクリックでもOK）'], hugPrompt: 'みるくをなでて！', hugOk: 'みるく、うれしそう！',
      feedOk: 'ましゅ、大よろこび！',
      songs: null, menuOff: [],
      art: {}
    }
  };
  var KEY = 'eto_theme';
  function pick() {
    var id = 'lilly', sq = (window.location && window.location.search) || '', q = /[?&]theme=(\w+)/.exec(sq);
    if (q && THEMES[q[1]]) return THEMES[q[1]];   // 下見用（準備中のお店も見られる）
    if (window.TD_ENTER && THEMES[window.TD_ENTER]) return THEMES[window.TD_ENTER];   // 入口の扉で選んだお店（普段のアドレス）
    if (/[?&]lilly\b/.test(sq)) return THEMES.lilly;   // ?lilly：リリロゼに直接
    // ?dreamy で来た人は最初からどりちゅみ。選んだお店は普段のアドレスとは別に保存して、おたがいに上書きしない
    if (/[?&]dreamy\b/.test(sq)) { KEY = 'eto_theme_d'; id = 'haruna'; }
    try { id = window.localStorage.getItem(KEY) || id; } catch (e) {}
    var t = THEMES[id];
    if (KEY === 'eto_theme_d' && t) return t;
    return t && t.ready ? t : THEMES.lilly;
  }
  TD.THEMES = THEMES;
  TD.T = pick();
  TD.setTheme = function (id) { if (!THEMES[id] || (!THEMES[id].ready && KEY !== 'eto_theme_d')) return false; try { window.localStorage.setItem(KEY, id); } catch (e) {} return true; };   // 変えたらページを読みこみ直す
  TD.themeArt = function (name, fallback) { var f = TD.T.art && TD.T.art[name]; return f ? f(fallback) : fallback; };
  // トップの主役の絵：選べるお店が2つ以上あるときだけ、ほかのお店の主役をとなりに並べる（タップで切りかえて読みこみ直し）
  TD.buildThemePick = function (cur) {
    var ids = Object.keys(THEMES).filter(function (k) { return THEMES[k].ready || KEY === 'eto_theme_d'; });
    if (ids.length < 2 || !cur || !cur.parentNode) return;
    var box = cur.parentNode;
    cur.classList.add('sel'); cur.title = TD.T.label;
    ids.forEach(function (k) {
      if (k === TD.T.id) return;
      var img = TD.heroPortrait && TD.heroPortrait(k), t = THEMES[k], c = document.createElement('canvas');
      if (!img) return;
      c.width = img.width; c.height = img.height; c.title = t.label;
      var x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0);
      c.addEventListener('click', function () {
        var sq = (window.location && window.location.search) || '', go;
        if (/[?&]lilly\b/.test(sq) && k === 'haruna') go = function () { window.location.href = window.location.pathname + sq.replace(/([?&])lilly\b/, '$1dreamy'); };   // ?lilly からは ?dreamy へ
        else if (window.TD_ENTER) { TD.setTheme(k); try { window.localStorage.setItem('eto_shop', k); } catch (e) {} go = function () { try { window.sessionStorage.setItem('eto_enter', k); } catch (e) {} window.location.reload(); }; }   // 入口から来たとき：読み直しても入口を出さずにそのお店へ
        else if (TD.setTheme(k)) go = function () { window.location.reload(); };
        if (!go) return;
        if (TD.A && TD.A.bgmOn()) { TD.A.bgmStop(); setTimeout(go, 300); } else go();   // 曲を短くフェードしてから切りかえ（読み直したあとは、次に触れたときにそのお店の曲）
      });   // 曲を短くフェードしてから切りかえ（読み直したあとは、次に触れたときにそのお店の曲）
      if (k === 'lilly') box.insertBefore(c, cur); else box.appendChild(c);
    });
  };
  // ページの文言：リリロゼのときは何もしない（今のHTMLのまま）
  function applyDom() {
    var T = TD.T; if (T.id === 'lilly' || !document.querySelector || !document.querySelectorAll) return;
    if (T.ui === 'dreamy' && document.documentElement && document.documentElement.classList) document.documentElement.classList.add('th-dreamy');
    document.title = T.title;
    var h = document.querySelector('#title h1'); if (h) h.textContent = T.title;
    var DR = T.drinks || {}, WORDS = [['ビール', DR.beer], ['ウーロンハイ', DR.oolong], ['緑ハイ', DR.midori], ['お通し', T.otoshiName], ['皿洗い', T.dishName]].filter(function (w) { return w[1] && w[1] !== w[0]; });
    function swapWords(s) { WORDS.forEach(function (w) { s = s.split(w[0]).join(w[1]); }); return s; }
    document.querySelectorAll('#title .how li').forEach(function (e) { e.innerHTML = swapWords(e.innerHTML); });   // 遊びかたの説明
    document.querySelectorAll('#title .menu span').forEach(function (e) { if (/^(ビール|緑ハイ|ウーロンハイ)$/.test(e.textContent)) e.textContent = swapWords(e.textContent); });
    if (T.food) document.querySelectorAll('#title span').forEach(function (e) { if (e.textContent === 'お通し') e.textContent = T.otoshiName; if (e.textContent === '皿洗い') e.textContent = T.dishName; if (e.textContent === '妨(中) 皿洗い20まい') e.textContent = '妨(中) ' + T.dishName + '20こ'; });
    document.querySelectorAll('#title .rare').forEach(function (e) { if (e.textContent === '★チャチャだっこ') e.textContent = '★' + T.menuHug; if (e.textContent === '★シャルえさ') e.textContent = '★' + T.menuFeed; });
    document.querySelectorAll('#title .sub2').forEach(function (e) { if (e.textContent === 'のリリロゼ') e.textContent = T.modeSub; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyDom); else applyDom();
})();
