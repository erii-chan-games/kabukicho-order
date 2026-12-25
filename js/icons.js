// icons.js : メニューの小さいアイコン（14x14 のドット絵）
(function () {
  'use strict';
  var TD = window.TD, S = TD.S;
  var ell = TD.ell, rect = TD.rect, poly = TD.poly;

  function glass(x, liquid, top) {
    poly(x, [3, 2, 11, 2, 10, 13, 4, 13], '#dff2ff');
    poly(x, [3.6, 5, 10.4, 5, 9.8, 12.4, 4.2, 12.4], liquid);
    if (top) rect(x, 3.6, 4, 6.8, 1.4, top);
    rect(x, 4.5, 6, 1, 5, 'rgba(255,255,255,0.7)');
  }
  var DRAW = {
    beer: function (x) {
      rect(x, 2, 3, 8, 10, '#f4b632'); rect(x, 2, 2, 8, 3, '#fffaf0'); ell(x, 4, 2.4, 2, 1.4, '#fffaf0'); ell(x, 8, 2.2, 2, 1.4, '#fffaf0');
      x.strokeStyle = '#dff2ff'; x.lineWidth = 1.6; x.strokeRect(10.5, 5, 2, 5);
      rect(x, 3.5, 6, 1, 6, '#ffe27a');
    },
    lemon: function (x) { glass(x, '#f6ea8a'); ell(x, 10.5, 3, 2.6, 2.6, '#ffe23a'); ell(x, 10.5, 3, 1.4, 1.4, '#fff6b0'); },
    midori: function (x) { glass(x, '#8cc04a'); rect(x, 9, 1, 1, 5, '#e0607a'); },
    oolong: function (x) { glass(x, '#b0602a'); rect(x, 9, 1, 1, 5, '#e0607a'); },
    crane: function (x) {   // クレーンゲームの筐体
      rect(x, 1, 1, 12, 12, '#ff7ab8'); rect(x, 2.5, 2.5, 9, 7.5, '#bfe4ff'); rect(x, 2.5, 3, 9, 1, '#e8ecf4');
      rect(x, 6.5, 3.5, 1, 2.5, '#5a5a6a'); rect(x, 5, 6, 4, 1, '#5a5a6a'); rect(x, 5, 6, 1, 2, '#5a5a6a'); rect(x, 8, 6, 1, 2, '#5a5a6a');
      ell(x, 5, 9, 1.6, 1.2, '#f3e39a'); ell(x, 9.5, 9.2, 1.5, 1.1, '#7cc25a'); rect(x, 2, 11, 10, 1.5, '#ffd040');
    },
    otoshi: function (x) {
      ell(x, 7, 10, 6, 2.6, '#f2f0ea'); ell(x, 7, 9.4, 4.4, 1.6, '#d8d4cc');
      ell(x, 5, 8, 1.6, 1.3, '#d8963a'); ell(x, 8, 7.5, 1.6, 1.3, '#c87a2a'); ell(x, 7, 6.2, 1.5, 1.2, '#e8b05a'); ell(x, 9.5, 8.4, 1.4, 1.2, '#a8602a');
    },
    omurice: function (x) {   // ケチャップのハートをのせたオムライス
      ell(x, 7, 10, 6.5, 3, '#ffffff'); ell(x, 7, 8.5, 5.5, 3.6, '#f2c23a'); ell(x, 5.5, 7.5, 2.6, 1.4, '#ffd860');
      rect(x, 5, 7.5, 1.5, 1.5, '#d8202a'); rect(x, 7.5, 7.5, 1.5, 1.5, '#d8202a'); rect(x, 5.5, 8.5, 3, 1.2, '#d8202a'); rect(x, 6.5, 9.5, 1, 1, '#d8202a');
    },
    cheki: function (x) {
      rect(x, 2, 1.5, 10, 11.5, '#ffffff'); rect(x, 3, 2.5, 8, 7, '#ffb8d0');
      ell(x, 7, 6, 2, 2, '#fbe0d0'); ell(x, 7, 4.8, 2.4, 1.4, '#221a1e'); rect(x, 4, 4.5, 1, 3, '#221a1e'); rect(x, 9, 4.5, 1, 3, '#221a1e');
      rect(x, 5, 8, 4, 1.5, '#a8343a');
    },
    chacha: function (x) {
      ell(x, 7, 8, 5, 4.6, '#b8622f'); ell(x, 5, 3.8, 2.4, 2, '#b8622f'); ell(x, 9, 3.6, 2.4, 2, '#d4854f');
      ell(x, 2.5, 9, 2, 3, '#8a4019'); ell(x, 11.5, 9, 2, 3, '#8a4019');
      ell(x, 7, 10, 2.6, 1.8, '#d4854f');
      rect(x, 5, 7, 1, 1, '#1b1418'); rect(x, 8, 7, 1, 1, '#1b1418'); rect(x, 6.5, 9, 1, 1, '#1b1418');
    },
    shar: function (x) {
      ell(x, 7, 7.5, 5, 4.6, '#ffffff'); ell(x, 2.5, 9, 2.2, 4, '#f4ebdc'); ell(x, 11.5, 9, 2.2, 4, '#f4ebdc');
      poly(x, [4, 1.5, 7, 3.2, 4, 4.5], '#ff86b4'); poly(x, [10, 1.5, 7, 3.2, 10, 4.5], '#ff86b4');
      rect(x, 5, 7, 1, 1, '#1b1418'); rect(x, 8, 7, 1, 1, '#1b1418'); rect(x, 6.5, 9, 1, 1, '#1b1418');
    },
    cardgame: function (x) {
      x.save(); x.translate(5, 8); x.rotate(-0.3); rect(x, -3.5, -5, 7, 10, '#ffffff'); rect(x, -2.5, -4, 5, 8, '#2a6ad8'); x.restore();
      x.save(); x.translate(9, 7); x.rotate(0.25); rect(x, -3.5, -5, 7, 10, '#ffffff'); rect(x, -2.5, -4, 5, 8, '#e0242c'); rect(x, -0.5, -2, 1.5, 4, '#ffffff'); x.restore();
    },
    hilo: function (x) {
      rect(x, 1, 2, 7, 10, '#ffffff'); rect(x, 2, 3, 1.5, 2, '#e0242c'); rect(x, 3.5, 6, 2, 3, '#e0242c');
      rect(x, 6, 3, 7, 10, '#a8343a'); rect(x, 7, 4, 5, 8, '#c8505a');
      poly(x, [11, 0, 13.5, 2.5, 8.5, 2.5], '#f0b820');
    },
    brandy: function (x) {
      ell(x, 3.5, 6, 1.6, 2.6, '#eceaf2'); ell(x, 10.5, 6, 1.6, 2.6, '#eceaf2');
      ell(x, 7, 5, 3.6, 3.4, '#f8f6fc');
      rect(x, 5.5, 4.5, 1, 1, '#1b1418'); rect(x, 7.5, 4.5, 1, 1, '#1b1418'); rect(x, 6.5, 6, 1, 1, '#1b1418');
      poly(x, [4.5, 1.8, 5.5, 0.6, 7, 1.4, 8.5, 0.6, 9.5, 1.8], '#e8c060');
      poly(x, [1.5, 8, 12.5, 8, 11, 13, 3, 13], '#f6f4f8');
      ell(x, 7, 10.5, 2.4, 2, '#f8b848'); poly(x, [4.8, 10.8, 9.2, 10.8, 7, 13], '#f8b848');
    },
    greentea: function (x) { glass(x, '#a8d860'); rect(x, 9, 1, 1, 5, '#5ab0e0'); },
    cola: function (x) { glass(x, '#4a2214', '#c89a7a'); ell(x, 6, 9, 0.6, 0.6, '#c89a7a'); ell(x, 8, 7, 0.6, 0.6, '#c89a7a'); rect(x, 9, 1, 1, 5, '#e0242c'); },
    oolongtea: function (x) { glass(x, '#c8783a'); rect(x, 9, 1, 1, 5, '#5ab0e0'); },
    shot: function (x) {
      poly(x, [3, 4, 11, 4, 10, 12, 4, 12], '#dff2ff'); poly(x, [3.8, 6.5, 10.2, 6.5, 9.6, 11.4, 4.4, 11.4], '#f2f8ff');
      rect(x, 4.6, 7, 1, 4, 'rgba(255,255,255,0.8)'); rect(x, 3, 12, 8, 1.5, '#c8d8e8');
      ell(x, 11.5, 2.5, 0.9, 0.9, '#fff6b0'); ell(x, 2.5, 2, 0.7, 0.7, '#fff6b0');
    },
    dish: function (x) {
      ell(x, 7, 9, 6, 3, '#ffffff'); ell(x, 7, 8.6, 3.6, 1.6, '#e8eef4');
      ell(x, 10, 4.5, 3, 2, '#f6e05a'); rect(x, 7.4, 4.2, 5, 1.2, '#5ac85a');
      ell(x, 3, 4, 1.2, 1.2, '#dff2ff'); ell(x, 5, 2.5, 0.9, 0.9, '#dff2ff');
    },
    dogfind: function (x) {
      ell(x, 4, 7, 3.4, 3.6, '#ffffff'); ell(x, 10, 7, 3.4, 3.6, '#ffffff');
      ell(x, 4, 7, 1.8, 1.6, '#b8622f'); ell(x, 10, 7, 1.8, 1.6, '#b8622f');
      ell(x, 3, 5.6, 0.8, 1.1, '#8a4019'); ell(x, 5, 5.6, 0.8, 1.1, '#8a4019'); ell(x, 9, 5.6, 0.8, 1.1, '#8a4019'); ell(x, 11, 5.6, 0.8, 1.1, '#8a4019');
      rect(x, 6.6, 2, 0.8, 10, '#ff86b4');
    },
    mahjong: function (x) {
      rect(x, 1, 2, 6, 10, '#fffdf4'); rect(x, 1, 10, 6, 2, '#3a9a6a'); rect(x, 3, 4, 2, 4, '#c0202a');
      rect(x, 7.5, 2, 6, 10, '#fffdf4'); rect(x, 7.5, 10, 6, 2, '#3a9a6a'); ell(x, 10.5, 6, 1.6, 1.6, '#2a6ad8');
    },
    // ライバル店の犬（ゴツい子たち）
    bulldog: function (x) {
      ell(x, 7, 7.5, 6, 5.2, '#e8d8c0'); ell(x, 2.2, 3.6, 1.8, 1.4, '#8a5a3a'); ell(x, 11.8, 3.6, 1.8, 1.4, '#8a5a3a');
      ell(x, 7, 10, 4.6, 2.8, '#f6eee2'); rect(x, 4, 5.8, 6, 1, '#b89a7a');
      rect(x, 4.5, 6.8, 1.2, 1.2, '#1b1418'); rect(x, 8.3, 6.8, 1.2, 1.2, '#1b1418'); ell(x, 7, 8.8, 1.5, 0.9, '#1b1418');
      rect(x, 5, 11, 4, 1, '#1b1418'); rect(x, 5.2, 10.2, 0.8, 0.8, '#ffffff'); rect(x, 8, 10.2, 0.8, 0.8, '#ffffff');
    },
    tosa: function (x) {
      ell(x, 7, 7.2, 5.8, 5.6, '#c8783a'); ell(x, 1.6, 6.5, 1.6, 3, '#8a4a20'); ell(x, 12.4, 6.5, 1.6, 3, '#8a4a20');
      ell(x, 7, 10.2, 4, 2.8, '#3a2418'); rect(x, 4.2, 4.2, 5.6, 0.8, '#9a5a28'); rect(x, 4.6, 5.4, 4.8, 0.7, '#9a5a28');
      rect(x, 4.5, 6.6, 1.2, 1, '#1b1418'); rect(x, 8.3, 6.6, 1.2, 1, '#1b1418'); ell(x, 7, 9, 1.4, 0.9, '#1b1418');
      rect(x, 2, 11.5, 10, 1.5, '#a02030');
    },
    // 差し入れのプレゼントボックス（リボンつき。どりちゅみは水色の箱にピンクのリボン）
    gift: function (x) {
      var dr = window.TD.T && window.TD.T.ui === 'dreamy', box = dr ? '#9ad4f2' : '#ff8ab8', rib = dr ? '#ff6aa8' : '#ffd040';
      rect(x, 1.5, 6, 11, 7, box); rect(x, 1, 4, 12, 2.6, box); rect(x, 1, 5.8, 12, 0.8, 'rgba(0,0,0,0.18)');
      rect(x, 6, 4, 2, 9, rib); rect(x, 1.5, 8.6, 11, 1.4, rib);
      ell(x, 5, 2.8, 2.2, 1.4, rib); ell(x, 9, 2.8, 2.2, 1.4, rib); ell(x, 7, 3.4, 1, 1, '#ffffff');
    },
    // 差し入れの中のおやつ・料理（ただの絵。リストは cook.js の GIFT_SNACKS）
    sn_donut: function (x) { ell(x, 7, 7.5, 6, 5, '#d89048'); ell(x, 7, 7, 5.4, 4.2, '#ff8ab8'); ell(x, 7, 7.5, 1.8, 1.4, '#2a1418'); rect(x, 4, 5, 1.2, 0.8, '#ffffff'); rect(x, 9, 6, 1.2, 0.8, '#8ad8ff'); rect(x, 6, 10, 1.2, 0.8, '#ffe07a'); },
    sn_macaron: function (x) { ell(x, 7, 5, 5.5, 2.6, '#ffb0cc'); rect(x, 2, 6.4, 10, 1.6, '#fff6f0'); ell(x, 7, 9.6, 5.5, 2.6, '#9ad8a8'); rect(x, 3, 5, 8, 0.8, 'rgba(255,255,255,0.5)'); },
    sn_choux: function (x) { ell(x, 7, 8, 6, 4.4, '#e8b060'); ell(x, 7, 7, 5, 3, '#f4cc80'); rect(x, 2, 8, 10, 1.4, '#fff8e8'); ell(x, 5, 5.2, 1, 0.6, '#ffffff'); ell(x, 9, 5.6, 0.8, 0.5, '#ffffff'); },
    sn_daifuku: function (x) { ell(x, 7, 8.5, 5.8, 4.4, '#fff4f8'); ell(x, 7, 7.2, 2.6, 2.2, '#e8304a'); rect(x, 6.4, 4.6, 1.2, 1.4, '#3a8a2a'); ell(x, 4.5, 10, 1, 0.5, 'rgba(255,190,210,0.8)'); },
    sn_pudding: function (x) { poly(x, [3.5, 4.5, 10.5, 4.5, 12, 12, 2, 12], '#ffe07a'); poly(x, [3.5, 4.5, 10.5, 4.5, 10.8, 6.5, 3.2, 6.5], '#8a4a1a'); rect(x, 1.2, 12, 11.6, 1.2, '#e8f4ff'); rect(x, 5, 7.5, 1, 3.5, '#fff6c0'); },
    sn_cookie: function (x) { rect(x, 1.5, 4, 11, 8.5, '#5a8ad8'); rect(x, 1, 3, 12, 2, '#7aa8f0'); ell(x, 5, 8.5, 2.2, 2, '#e0a050'); ell(x, 9.2, 8, 2, 1.8, '#c8803a'); ell(x, 5, 8.5, 0.6, 0.6, '#5a3018'); rect(x, 1.5, 6, 11, 0.8, '#ffe07a'); },
    sn_takoyaki: function (x) { poly(x, [1, 9, 13, 9, 12, 12.5, 2, 12.5], '#c8a070'); ell(x, 4, 8, 2.6, 2.4, '#d08a3a'); ell(x, 10, 8, 2.6, 2.4, '#d08a3a'); ell(x, 7, 6.4, 2.6, 2.4, '#d89448'); rect(x, 3, 6.8, 2, 0.8, '#5a2a18'); rect(x, 6, 5.2, 2, 0.8, '#5a2a18'); rect(x, 9, 6.8, 2, 0.8, '#5a2a18'); rect(x, 5, 4.6, 1, 0.6, '#6ac04a'); rect(x, 8.6, 6.2, 1, 0.6, '#6ac04a'); },
    sn_katsusando: function (x) { poly(x, [1, 12, 13, 12, 7, 2.5], '#fff6e0'); poly(x, [2.8, 10.8, 11.2, 10.8, 7, 4.6], '#c87a2a'); poly(x, [4, 10.8, 10, 10.8, 7, 6.6], '#e8a050'); rect(x, 1, 11.5, 12, 1.2, '#f4e4c0'); },
    sn_pizza: function (x) { poly(x, [2, 3, 12, 3, 7, 13], '#f4cc60'); rect(x, 2, 2, 10, 2, '#d8903a'); ell(x, 6, 6, 1.3, 1.1, '#d83a2a'); ell(x, 8.6, 5.4, 1.2, 1, '#d83a2a'); ell(x, 7.2, 9, 1.1, 1, '#d83a2a'); rect(x, 5, 7.6, 1, 0.8, '#4a8a2a'); },
    sn_gyoza: function (x) { ell(x, 7, 11, 6, 2, '#f2f0ea'); ell(x, 4.5, 8, 3, 2.4, '#f4e2b8'); ell(x, 9.5, 8, 3, 2.4, '#f4e2b8'); rect(x, 2.5, 9, 4, 1, '#c8843a'); rect(x, 7.5, 9, 4, 1, '#c8843a'); rect(x, 3, 6.2, 3, 0.6, '#e0c890'); rect(x, 8, 6.2, 3, 0.6, '#e0c890'); },
    // 内勤さんのベル：木の柄のついた小さいベル
    bell: function (x) {
      rect(x, 6.2, 0.8, 1.6, 4.4, '#8a5a30'); ell(x, 7, 0.9, 1.2, 0.9, '#a8703a');
      poly(x, [4.6, 5, 9.4, 5, 10.6, 10.5, 3.4, 10.5], '#f2c14e'); rect(x, 2.6, 10.2, 8.8, 1.6, '#e0a830');
      rect(x, 5, 6, 1, 3.4, '#fff0b0'); ell(x, 7, 12.6, 1.1, 1, '#c88a20');
    },
    // 中華料理カード：どんぶり
    chuka: function (x) {
      ell(x, 7, 6.5, 6, 2.2, '#f2c14e'); rect(x, 2.5, 5.2, 9, 1.4, '#f6e0a0');
      poly(x, [1, 7, 13, 7, 11, 12, 3, 12], '#d83a2a'); rect(x, 2, 8.6, 10, 1, '#ffffff'); rect(x, 4.5, 12, 5, 1.4, '#a8281e');
      rect(x, 9, 1, 0.9, 6, '#a8703a'); rect(x, 10.6, 0.6, 0.9, 6.4, '#a8703a');
    },
    champ: function (x) {
      poly(x, [5, 6, 9, 6, 10, 13, 4, 13], '#b04a62'); rect(x, 6, 1.5, 2, 5, '#2e4a2e'); rect(x, 5.6, 1, 2.8, 3, '#f2c8d6');
      poly(x, [7, 5.5, 9, 7, 7, 8.5, 5, 7], '#1e1a1e');
      rect(x, 4.5, 9.5, 5, 2.5, '#7a2a3e');
      ell(x, 11.5, 3, 0.8, 0.8, '#fff6b0'); ell(x, 2.5, 4, 0.7, 0.7, '#fff6b0'); ell(x, 12, 7, 0.6, 0.6, '#fff6b0');
    }
  };
  S.icon = {};
  S.buildIcons = function () {
    Object.keys(DRAW).forEach(function (k) { S.icon[k] = TD.pix(14, 14, (S.iconOverride && S.iconOverride[k]) || DRAW[k], { outline: '#2a1418', threshold: 90 }); });
  };
})();
