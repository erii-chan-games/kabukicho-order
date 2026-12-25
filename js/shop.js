// shop.js : お店の中（本棚の壁・シャンデリア・カウンター・スツール・入口のドア）
(function () {
  'use strict';
  var TD = window.TD, S = TD.S;
  var ell = TD.ell, rect = TD.rect, poly = TD.poly;
  var V = (TD.V = TD.V || {});

  // お店の絵の大きさ（ドット）
  V.SW = 270; V.SH = 132;
  V.COUNTER_TOP = 78; V.FLOOR = 131; V.SEAT = 90;
  V.DOOR_X = 11;          // 入口（左）
  V.STAFF_X = 247;        // 奥のドア（右）
  V.SEATS = 8;
  V.seatX = function (i) { return 40 + i * 29; };

  var BOOK = ['#8a2a22', '#a8382a', '#6a2418', '#c8902a', '#7a4a22', '#4a2a1a', '#2a4a32', '#2a2a4a', '#b8682a', '#9a3a2a', '#d8a84a'];

  function buildBg() {
    var c = TD.mk(V.SW, V.SH), x = c.getContext('2d');
    var rnd = TD.rng(20261222);
    // 本棚の壁
    rect(x, 0, 0, V.SW, V.COUNTER_TOP, '#2a1810');
    for (var row = 0; row < 6; row++) {
      var y0 = 2 + row * 13, h = 13;
      var bx = 0;
      while (bx < V.SW) {
        var bw = 2 + Math.floor(rnd() * 3), bh = 8 + Math.floor(rnd() * 4);
        var col = BOOK[Math.floor(rnd() * BOOK.length)];
        if (rnd() < 0.08) { bx += 2 + Math.floor(rnd() * 3); continue; }
        rect(x, bx, y0 + h - 2 - bh, bw, bh, col);
        rect(x, bx, y0 + h - 2 - bh, 1, bh, 'rgba(255,255,255,0.12)');
        if (rnd() < 0.55) rect(x, bx, y0 + h - bh + 1, bw, 1, '#e8c060');
        if (rnd() < 0.3) rect(x, bx, y0 + h - 4, bw, 1, '#e8c060');
        bx += bw;
      }
      rect(x, 0, y0 + h - 2, V.SW, 2, '#4a2c1a');
      rect(x, 0, y0 + h - 2, V.SW, 1, '#6a4428');
    }
    // 棚のたて板
    for (var vx = 0; vx < V.SW; vx += 54) { rect(x, vx, 0, 2, V.COUNTER_TOP, '#4a2c1a'); }
    // 天井（ななめの白いところ）
    poly(x, [196, 0, V.SW, 0, V.SW, 22, 228, 22], '#f2ece4');
    poly(x, [196, 0, 228, 22, 224, 22], '#d8d0c6');
    rect(x, 0, 0, V.SW, 2, '#f2ece4');
    // 奥のドア（スタッフ用）
    rect(x, 235, 30, 24, V.COUNTER_TOP - 30, '#3a2014');
    rect(x, 237, 32, 20, V.COUNTER_TOP - 32, '#6a3e24');
    rect(x, 239, 35, 16, 14, '#7a4a2c'); rect(x, 239, 53, 16, 20, '#7a4a2c');
    rect(x, 241, 37, 12, 4, '#f2ece4');
    rect(x, 254, 56, 2, 3, '#f2c14e');
    // 看板
    var sign = TD.themeArt('sign', S.lillySign);   // 看板（テーマで差しかえ）
    if (sign) x.drawImage(sign, 26, 4);
    // あたたかい照明
    var g = x.createLinearGradient(0, 0, 0, V.COUNTER_TOP);
    g.addColorStop(0, 'rgba(255,190,110,0.18)'); g.addColorStop(1, 'rgba(60,20,10,0.25)');
    x.fillStyle = g; x.fillRect(0, 0, V.SW, V.COUNTER_TOP);
    [110, 176].forEach(function (cx) {
      var rg = x.createRadialGradient(cx, 14, 2, cx, 18, 46);
      rg.addColorStop(0, 'rgba(255,220,150,0.35)'); rg.addColorStop(1, 'rgba(255,200,120,0)');
      x.fillStyle = rg; x.fillRect(cx - 50, 0, 100, 70);
    });
    // 床
    rect(x, 0, 100, V.SW, V.SH - 100, '#5a3420');
    for (var fy = 100; fy < V.SH; fy += 6) {
      rect(x, 0, fy, V.SW, 1, '#4a2a18');
      for (var fx = (fy / 6 % 2) * 20; fx < V.SW; fx += 40) rect(x, fx, fy, 1, 6, '#4a2a18');
    }
    var fg = x.createLinearGradient(0, 100, 0, V.SH);
    fg.addColorStop(0, 'rgba(0,0,0,0.35)'); fg.addColorStop(1, 'rgba(255,180,100,0.08)');
    x.fillStyle = fg; x.fillRect(0, 100, V.SW, V.SH - 100);
    return c;
  }

  function buildCounter() {
    var c = TD.mk(V.SW, V.SH), x = c.getContext('2d');
    var T = V.COUNTER_TOP;
    rect(x, 24, T, V.SW - 24, 4, '#3a2218');
    rect(x, 24, T, V.SW - 24, 1, '#7a5038');
    rect(x, 24, T + 4, V.SW - 24, 18, '#24140e');
    for (var px = 24; px < V.SW; px += 30) { rect(x, px, T + 6, 1, 14, '#3a2418'); rect(x, px + 1, T + 6, 1, 14, '#120806'); }
    rect(x, 24, T + 20, V.SW - 24, 2, '#120806');
    // カウンターの上のボトルとグラス
    function bottle(bx, col, lab) {
      rect(x, bx, T - 9, 4, 9, col); rect(x, bx + 1, T - 13, 2, 4, col); rect(x, bx + 1, T - 14, 2, 1, '#f2c14e');
      rect(x, bx, T - 6, 4, 3, lab); rect(x, bx, T - 9, 1, 9, 'rgba(255,255,255,0.25)');
    }
    bottle(30, '#2e5a32', '#f2ece4'); bottle(36, '#1e3a5a', '#e8c060'); bottle(42, '#5a2232', '#f2ece4');
    bottle(258, '#2e5a32', '#e8c060'); bottle(264, '#3a2a1a', '#f2ece4');
    return c;
  }

  // スツール（茶色のベロア）
  function stoolLegs(x, sx) {
    rect(x, sx - 1, V.SEAT + 2, 2, V.FLOOR - V.SEAT - 4, '#2a2228');
    rect(x, sx - 1, V.SEAT + 2, 1, V.FLOOR - V.SEAT - 4, '#5a5058');
    ell(x, sx, 116, 5, 1.4, '#3a3036');
    ell(x, sx, V.FLOOR - 2, 6, 1.8, '#1a1418');
  }
  function stoolSeat(x, sx) {
    ell(x, sx, V.SEAT + 1, 10, 3.4, '#4a3024');
    ell(x, sx, V.SEAT, 10, 3, '#7a5444');
    ell(x, sx - 2, V.SEAT - 0.6, 5.5, 1.4, '#8e6656');
  }
  function stoolBack(x, sx) {
    // 低めのせもたれ（お客さんの腰のあたり）
    rect(x, sx - 9, V.SEAT - 5, 18, 5, '#6a4838');
    rect(x, sx - 9, V.SEAT - 5, 18, 1, '#8e6656');
    rect(x, sx - 9, V.SEAT - 1, 18, 1, '#4a3024');
  }
  V.stoolLegs = stoolLegs; V.stoolSeat = stoolSeat; V.stoolBack = stoolBack;

  // 入口のドア（open 0..1）
  V.drawDoor = function (x, open) {
    var X = 1, Y = 40, W = 21, Hh = V.FLOOR - 40;
    rect(x, X - 1, Y - 2, W + 2, Hh + 2, '#1e0e08');
    if (open > 0.05) {
      rect(x, X, Y, W, Hh, '#140a24');
      // 外のネオン
      rect(x, X + 3, Y + 10, 3, 18, '#ff4fa0'); rect(x, X + 12, Y + 22, 6, 2, '#5ad8ff');
      rect(x, X, Y + Hh - 8, W, 8, '#24183a');
      var dw = Math.round(W * (1 - open));
      if (dw > 0) { rect(x, X, Y, dw, Hh, '#6a3e24'); rect(x, X + dw - 1, Y, 1, Hh, '#3a2014'); }
    } else {
      rect(x, X, Y, W, Hh, '#6a3e24');
      rect(x, X + 3, Y + 6, W - 6, 26, '#3a2014'); rect(x, X + 4, Y + 7, W - 8, 24, '#d8963a');
      rect(x, X + 4, Y + 7, W - 8, 24, 'rgba(255,240,200,0.3)');
      rect(x, X + 10, Y + 7, 1, 24, '#3a2014'); rect(x, X + 4, Y + 18, W - 8, 1, '#3a2014');
      rect(x, X + 3, Y + 38, W - 6, Hh - 44, '#7a4a2c');
      rect(x, X + W - 5, Y + 46, 2, 6, '#f2c14e');
    }
    // ドアベル
    rect(x, X + W - 3, Y - 2, 1, 3, '#c8a050'); ell(x, X + W - 2.5, Y + 2, 1.6, 1.6, '#f2c14e');
  };

  // シャンデリア（ゆらゆら）
  V.drawChandelier = function (x, cx, t) {
    var sw = Math.round(Math.sin(t * 1.3 + cx) * 0.6);
    rect(x, cx, 0, 1, 6, '#c8a050');
    rect(x, cx - 5 + sw, 6, 11, 2, '#e8c060');
    rect(x, cx - 6 + sw, 8, 13, 1, '#c8a050');
    [-5, -2, 1, 4].forEach(function (d, i) {
      rect(x, cx + d + sw, 9, 1, 2 + (i % 2), '#ffffff');
      if ((Math.floor(t * 3) + i) % 4 === 0) rect(x, cx + d + sw, 9, 1, 1, '#fff6b0');
    });
    [-5, 0, 5].forEach(function (d) { rect(x, cx + d + sw, 3, 1, 3, '#fff6d8'); rect(x, cx + d + sw, 2, 1, 1, '#ffcf3a'); });
  };

  // テレビ（アイドルのライブ映像っぽい色）
  V.drawTV = function (x, t) {
    var X = 196, Y = 6;
    rect(x, X + 14, Y - 4, 2, 4, '#2a2228');
    rect(x, X, Y, 30, 18, '#121014');
    var ph = Math.floor(t * 2) % 4;
    var cols = [['#3a6ad8', '#8ad0ff'], ['#d84a9a', '#ffb0d8'], ['#6a3ad8', '#c8a0ff'], ['#3ab8c8', '#b0f0ff']][ph];
    rect(x, X + 1, Y + 1, 28, 16, cols[0]);
    rect(x, X + 1, Y + 11, 28, 6, cols[1]);
    for (var k = 0; k < 3; k++) {
      var px = X + 6 + k * 8 + Math.round(Math.sin(t * 6 + k) * 1);
      rect(x, px, Y + 6, 3, 6, '#ffffff'); rect(x, px, Y + 4, 3, 2, '#2a1a1e');
    }
    rect(x, X + 1, Y + 1, 28, 1, 'rgba(255,255,255,0.3)');
  };

  // ふきだし（メニューのアイコン）
  V.drawBubble = function (x, cx, y, icon, rare, blink) {
    var w = 18, h = 17, X = Math.round(cx - w / 2);
    rect(x, X - 1, y - 1, w + 2, h + 2, rare ? '#c8902a' : '#2a1418');
    rect(x, X, y, w, h, rare ? '#fff2c0' : '#ffffff');
    poly(x, [cx - 3, y + h, cx + 3, y + h, cx, y + h + 4], rare ? '#c8902a' : '#2a1418');
    poly(x, [cx - 2, y + h - 0.5, cx + 2, y + h - 0.5, cx, y + h + 2.5], rare ? '#fff2c0' : '#ffffff');
    if (!blink) x.drawImage(icon, X + 1, y + 1);
  };

  // 小さいハートとぷんぷん
  V.heart = function (x, cx, cy, col) {
    col = col || '#ff4f8a';
    rect(x, cx - 2, cy - 1, 2, 2, col); rect(x, cx + 1, cy - 1, 2, 2, col); rect(x, cx - 2, cy, 5, 2, col); rect(x, cx - 1, cy + 2, 3, 1, col); rect(x, cx, cy + 3, 1, 1, col);
  };
  V.anger = function (x, cx, cy) {
    var c = '#ff3a4a';
    rect(x, cx - 3, cy - 3, 2, 1, c); rect(x, cx - 3, cy - 2, 1, 1, c);
    rect(x, cx + 2, cy - 3, 2, 1, c); rect(x, cx + 3, cy - 2, 1, 1, c);
    rect(x, cx - 3, cy + 2, 2, 1, c); rect(x, cx - 3, cy + 1, 1, 1, c);
    rect(x, cx + 2, cy + 2, 2, 1, c); rect(x, cx + 3, cy + 1, 1, 1, c);
  };
  V.drop = function (x, cx, cy) { rect(x, cx, cy, 2, 3, '#7ac8ff'); rect(x, cx + 0.5, cy - 1, 1, 1, '#7ac8ff'); };

  S.buildShop = function () {
    V.bg = buildBg();
    V.counter = buildCounter();
  };
})();
