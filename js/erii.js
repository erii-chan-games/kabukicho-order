// erii.js : チャチャをだっこしているえりいちゃん（ツインテール・少し細かいドット絵）
(function () {
  'use strict';
  var TD = window.TD;
  function build(S, T) {
  var ell = TD.ell, rect = TD.rect, poly = TD.poly;
  var SKIN = '#fbe0d0', SKIN2 = '#f0c2ae', SKIN3 = '#e4a894';
  var HAIR = '#221a1e', HAIR2 = '#3a2c32', HAIR3 = '#4e3c44';
  var RIB = '#8fd07a', RIB2 = '#5aa44a';
  var OY = 0;
  // お店のテーマが どりちゅみ のときは、同じ画風・同じ頭身ではるなさんを描く（こい茶色のゆるふわロング・うすい前髪・水色の制服）
  var HL = !!(T && T.hero && T.hero.look === 'haruna');
  if (HL) { HAIR = '#4a2e24'; HAIR2 = '#6a4434'; HAIR3 = '#7e5442'; RIB = '#a6d8f0'; RIB2 = '#5aa2d2'; }
  var DB = '#a6d8f0', DB2 = '#82c2e6', DB3 = '#5aa2d2', DG = '#b8c4d0', DW = '#ffffff';
  // ドクロで顔色が悪くなる（0: ふつう 1: ちょっと青い 2: まっさお）
  var FACES = [['#fbe0d0', '#f0c2ae', '#ff9fb0'], ['#ece0ee', '#dcc8de', '#f0a8c0'], ['#d6dcf4', '#bcc4e4', '#c8b8e8']]; // 頭と体を下へずらす量（上にトランポリンを持つぶん）

  function plaid(x, ox, oy, w, h) {
    if (HL) {   // 水色と白のストライプ
      rect(x, ox, oy, w, h, DB);
      for (var si = 0; si < w; si += 4) rect(x, ox + si, oy, 2, h, DW);
      return;
    }
    rect(x, ox, oy, w, h, '#a8343a');
    for (var i = 0; i < w; i += 4) rect(x, ox + i, oy, 1, h, '#6e2626');
    for (var j = 0; j < h; j += 4) rect(x, ox, oy + j, w, 1, '#6e2626');
    for (var k = 2; k < w; k += 8) rect(x, ox + k, oy, 1, h, '#c88a5a');
    for (var m = 2; m < h; m += 8) rect(x, ox, oy + m, w, 1, '#c88a5a');
  }
  function clip(x, pts, fn) {
    x.save(); x.beginPath(); x.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]);
    x.closePath(); x.clip(); fn(); x.restore();
  }
  // 腕（肩 sx,sy から手 hx,hy まで）
  function arm(x, sx, sy, hx, hy) {
    var dx = hx - sx, dy = hy - sy, L = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
    x.save(); x.translate(sx, sy); x.rotate(a);
    if (HL) {   // 白いパフスリーブ・はだの腕・手首の白いフリル
      clip(x, [0, -3, L - 3, -2.5, L - 3, 2.5, 0, 3], function () { rect(x, -2, -4, L + 2, 8, SKIN); });
      ell(x, 2.5, 0, 4.2, 4, DW); ell(x, 2.5, 1.5, 3.6, 1.6, '#dfeaf2');
      rect(x, L - 4.5, -3, 2, 6, DW);
    } else {
    clip(x, [0, -3.5, L - 3, -3, L - 3, 3, 0, 3.5], function () { x.save(); x.rotate(-a); plaid(x, -30, -30, 60, 60); x.restore(); });
    rect(x, L - 4, -3, 1.5, 6, '#7a8a2e');
    }
    ell(x, L - 0.5, 0, 2.6, 2.4, SKIN);
    x.restore();
  }

  // o: {face: idle|joy|dizzy|blink, step: -1..1 足, sway, push: トランポリンを押し上げる}
  function draw(x, o) {
    var cx = 32, face = o.face || 'idle', step = o.step || 0, sw = o.sway || 0;
    var lv = o.lv || 0, FC = FACES[lv];
    var hy = o.push ? -1 : 0; // 押し上げたとき手が上へ
    x.save(); x.translate(0, OY + (o.oy || 0));
    // ---- うしろ髪（はるなさん：ゆるふわのロング）----
    if (HL) {
      poly(x, [cx - 13, 16, cx + 13, 16, cx + 15, 46, cx - 15, 46], HAIR);
      [-1, 1].forEach(function (s) {
        for (var k = 0; k <= 12; k++) {
          var t = k / 12, px = cx + s * (12.5 + t * 3.5 + Math.sin(t * 7) * 1.4) + sw * t * 2;
          ell(x, px, 14 + t * 36, 4.4 - t * 1.4, 3.6, HAIR);
        }
        for (var q = 2; q < 10; q++) rect(x, Math.round(cx + s * (12.5 + q * 0.35 + Math.sin(q * 0.58) * 1.4) + sw * q * 0.2) - (s > 0 ? 1 : 0), 14 + q * 3.8, 1, 2, HAIR3);
        ell(x, cx + s * 14 + sw * 2, 50, 2.6, 2, HAIR2);
      });
    } else
    // ---- ツインテール（うしろ）----
    [-1, 1].forEach(function (s) {
      for (var k = 0; k <= 10; k++) {
        var t = k / 10;
        var px = cx + s * (15.5 + t * 3 + Math.sin(t * 3.4) * 1.6) + sw * t * 2;
        ell(x, px, 12 + t * 38, 3.8 - t * 1.6, 3.6, HAIR);
      }
      ell(x, cx + s * 17.5 + sw * 2, 51, 1.6, 2.6, HAIR);
      for (var q = 1; q < 8; q++) rect(x, Math.round(cx + s * (15.5 + q * 0.45 + Math.sin(q * 0.42) * 1.4) + sw * q * 0.2) - (s > 0 ? 1 : 0), 14 + q * 4.4, 1, 2, HAIR3);
    });
    ell(x, cx, 18, 14.5, 14, HAIR);
    // ---- 足（立ち）----
    [-1, 1].forEach(function (s) {
      var lift = (s < 0 ? step : -step) > 0 ? 2 : 0;
      var lx = cx + s * 4.5 - 2 + (s < 0 ? -step : step) * 0.5;
      rect(x, lx, 53, 4, 13 - lift, SKIN);
      rect(x, lx + (s < 0 ? 0 : 3), 53, 1, 13 - lift, SKIN2);
      rect(x, lx - 0.5, 62 - lift, 5, 5, '#ffffff');
      rect(x, lx - 0.5, 66 - lift, 5, 1, '#e4dce8');
      rect(x, lx - 1 + (s < 0 ? -1 : 0), 67 - lift, 6, 3, '#2a1e22');
      rect(x, lx + (s < 0 ? -1 : 0), 67 - lift, 2, 1, '#5a4a50');
    });
    // ---- スカート ----
    var sk = [cx - 11, 41, cx + 11, 41, cx + 17, 55, cx - 17, 55];
    if (HL) {   // 何段ものフリル（水色と灰色）と白いエプロン
      clip(x, sk, function () { rect(x, cx - 20, 40, 40, 16, DB); rect(x, cx - 20, 45, 40, 1.5, DW); rect(x, cx - 20, 49, 40, 1.5, DG); rect(x, cx - 20, 53, 40, 1.5, DW); });
      poly(x, [cx - 6, 41, cx + 6, 41, cx + 8, 53, cx - 8, 53], DW); rect(x, cx - 8, 52, 16, 1, '#dfeaf2');
      for (var fr = -16; fr <= 16; fr += 3) ell(x, cx + fr, 55, 1.6, 1.2, fr % 2 ? DW : DG);
    } else {
    clip(x, sk, function () { plaid(x, cx - 20, 40, 40, 16); });
    for (var p = -12; p <= 12; p += 6) { x.fillStyle = '#5e1e22'; x.beginPath(); x.moveTo(cx + p * 0.6, 42); x.lineTo(cx + p, 55); x.lineTo(cx + p + 1, 55); x.lineTo(cx + p * 0.6 + 1, 42); x.fill(); }
    rect(x, cx - 17, 54, 34, 2, '#7a8a2e');
    }
    // ---- 胴 ----
    clip(x, [cx - 9, 28, cx + 9, 28, cx + 11, 43, cx - 11, 43], function () { plaid(x, cx - 14, 27, 28, 17); });
    if (HL) {   // 胸の編み上げ
      rect(x, cx - 2.5, 32, 5, 10, DB2);
      for (var lc = 33; lc < 42; lc += 2.5) { rect(x, cx - 2, lc, 4, 0.8, DW); }
    } else {
    rect(x, cx - 0.5, 34, 1, 9, '#6e2626');
    rect(x, cx - 3, 36, 2, 2, '#f2c14e'); rect(x, cx + 2, 36, 2, 2, '#f2c14e');
    rect(x, cx - 3, 40, 2, 2, '#f2c14e'); rect(x, cx + 2, 40, 2, 2, '#f2c14e');
    rect(x, cx - 9, 40, 4, 1, '#c8a050'); rect(x, cx + 5, 40, 4, 1, '#c8a050');
    }
    // ---- 首・えり・リボン ----
    rect(x, cx - 2.5, 26, 5, 3, FC[1]);
    poly(x, [cx - 6, 27, cx, 33, cx, 29], '#ffffff');
    poly(x, [cx + 6, 27, cx, 33, cx, 29], '#ffffff');
    poly(x, [cx - 5.5, 28.5, cx, 31, cx - 5.5, 33.5], HL ? DB3 : '#e0242c');
    poly(x, [cx + 5.5, 28.5, cx, 31, cx + 5.5, 33.5], HL ? DB3 : '#e0242c');
    if (HL) ell(x, cx, 31, 1.8, 1.8, DW);   // 白いポンポン
    else {
    poly(x, [cx - 1, 31, cx - 3, 36, cx - 1, 35.5], '#c01820');
    poly(x, [cx + 1, 31, cx + 3, 36, cx + 1, 35.5], '#c01820');
    rect(x, cx - 1, 30, 2, 2, '#a8141c');
    }
    // ---- 顔 ----
    ell(x, cx, 17.5, 12.5, 12, FC[0]);
    ell(x, cx, 24, 8, 4, FC[0]);
    if (HL) {
      // うすく下ろした前髪（すき間からおでこが少し見える）
      x.fillStyle = HAIR; x.beginPath();
      x.moveTo(cx - 13, 22); x.quadraticCurveTo(cx - 14, 4, cx, 4); x.quadraticCurveTo(cx + 14, 4, cx + 13, 22);
      x.lineTo(cx + 11, 22); x.lineTo(cx + 10, 10.5); x.lineTo(cx - 10, 10.5); x.lineTo(cx - 11, 22); x.closePath(); x.fill();
      [-9, -6, -3, 0, 3, 6].forEach(function (d, i) { poly(x, [cx + d, 10, cx + d + 2.6, 10, cx + d + 1.8, 15.5 + (i % 2) * 0.8, cx + d + 0.8, 15.5 + (i % 2) * 0.8], HAIR); });
      poly(x, [cx - 13, 14, cx - 10, 14, cx - 10, 30, cx - 12, 36, cx - 14, 30], HAIR);
      poly(x, [cx + 13, 14, cx + 10, 14, cx + 10, 30, cx + 12, 36, cx + 14, 30], HAIR);
      rect(x, cx - 7, 7, 4, 1, HAIR3); rect(x, cx - 3, 6, 5, 1, HAIR3); rect(x, cx + 3, 7, 3, 1, HAIR2);
    } else {
    x.fillStyle = HAIR;
    x.beginPath();
    x.moveTo(cx - 13, 22);
    x.quadraticCurveTo(cx - 14, 4, cx, 4);
    x.quadraticCurveTo(cx + 14, 4, cx + 13, 22);
    x.lineTo(cx + 11, 22); x.lineTo(cx + 10, 14);
    x.lineTo(cx + 8, 16); x.lineTo(cx + 6, 13); x.lineTo(cx + 3, 15.5); x.lineTo(cx + 1, 12.5);
    x.lineTo(cx - 2, 15.5); x.lineTo(cx - 4, 13); x.lineTo(cx - 7, 16); x.lineTo(cx - 9, 13.5); x.lineTo(cx - 10, 14);
    x.lineTo(cx - 11, 22);
    x.closePath(); x.fill();
    poly(x, [cx - 13, 14, cx - 10, 14, cx - 10.5, 26, cx - 12, 30, cx - 13.5, 26], HAIR);
    poly(x, [cx + 13, 14, cx + 10, 14, cx + 10.5, 26, cx + 12, 30, cx + 13.5, 26], HAIR);
    rect(x, cx - 7, 7, 4, 1, HAIR3); rect(x, cx - 3, 6, 5, 1, HAIR3); rect(x, cx + 3, 7, 3, 1, HAIR2);
    }
    var ey = 17;
    if (!o.native) {
    // ---- 目 ----
    var ey = 17;
    if (face === 'blink') {
      rect(x, cx - 8, ey + 2, 5, 1, '#3a2228'); rect(x, cx + 3, ey + 2, 5, 1, '#3a2228');
    } else if (face === 'dizzy') {
      // ぐるぐる目
      [cx - 6, cx + 5].forEach(function (ex) {
        x.strokeStyle = '#3a2228'; x.lineWidth = 1;
        x.beginPath(); x.arc(ex, ey + 2.5, 2.6, 0, Math.PI * 1.7); x.stroke();
        rect(x, ex, ey + 2, 1, 1, '#3a2228');
      });
    } else if (face === 'joy') {
      [cx - 8, cx + 3].forEach(function (ex) {
        rect(x, ex, ey + 2, 1, 1, '#3a2228'); rect(x, ex + 1, ey + 1, 3, 1, '#3a2228'); rect(x, ex + 4, ey + 2, 1, 1, '#3a2228');
      });
    } else {
      [cx - 8, cx + 3].forEach(function (ex) {
        rect(x, ex - 0.5, ey - 1, 6, 1, '#2a1a1e');
        rect(x, ex, ey, 5, 6, '#4a2a26');
        rect(x, ex + 1, ey + 3, 3, 3, '#9a5a3a');
        rect(x, ex + 2, ey + 4, 2, 1, '#c88a5a');
        rect(x, ex, ey, 2, 2, '#ffffff');
        rect(x, ex + 3, ey + 4, 1, 1, '#ffffff');
      });
    }
    rect(x, cx - 10, ey + 6, 3, 1, FC[2]); rect(x, cx + 7, ey + 6, 3, 1, FC[2]);
    if (face === 'dizzy') {
      ell(x, cx, ey + 9, 1.6, 1.4, '#b8384a');
    } else if (face === 'joy') {
      rect(x, cx - 2, ey + 8, 4, 1, '#b8384a'); rect(x, cx - 1.5, ey + 9, 3, 1, '#ff7a8a');
    } else {
      rect(x, cx - 2, ey + 8, 1, 1, '#b8384a'); rect(x, cx - 1, ey + 9, 2, 1, '#b8384a'); rect(x, cx + 1, ey + 8, 1, 1, '#b8384a');
    }
    }
    // ---- 髪かざり（はるなさん：白いもこもこと水色のリボン）----
    if (HL) {
      [-1, 1].forEach(function (s) { ell(x, cx + s * 11.5, 7.5, 3.4, 3, DW); ell(x, cx + s * 12.5, 6.5, 2, 1.8, '#f2f6fa'); });
      poly(x, [cx + 9, 4, cx + 13, 1.5, cx + 13, 6.5], RIB); poly(x, [cx + 17, 4, cx + 13, 1.5, cx + 13, 6.5], RIB); rect(x, cx + 12, 3, 2, 2, RIB2);
    } else
    // ---- 緑のリボン ----
    [-1, 1].forEach(function (s) {
      var rx = cx + s * 13.5, ry = 9;
      poly(x, [rx, ry, rx - 4, ry - 4, rx - 4.5, ry + 2], RIB);
      poly(x, [rx, ry, rx + 4, ry - 4, rx + 4.5, ry + 2], RIB);
      rect(x, rx - 1, ry - 1, 2, 2, RIB2);
      x.strokeStyle = RIB; x.lineWidth = 1.4;
      x.beginPath(); x.moveTo(rx - s * 0.5, ry + 1); x.quadraticCurveTo(rx + s * 2, ry + 10, rx + s * 1 + sw, ry + 20); x.stroke();
      x.beginPath(); x.moveTo(rx + s * 0.5, ry + 1); x.quadraticCurveTo(rx + s * 4, ry + 8, rx + s * 4 + sw, ry + 16); x.stroke();
    });
    // ---- 腕（ばんざいしてトランポリンを持つ）----
    // だっこの腕（チャチャのうしろを通って、下で手を組む）
    if (o.arms === 'heart') {
      arm(x, cx - 9, 30, cx - 6, 37);
      arm(x, cx + 9, 30, cx + 6, 37);
      // 手でつくるハート
      x.fillStyle = '#ff5a8a';
      x.beginPath(); x.arc(cx - 2.6, 35, 3.2, 0, Math.PI * 2); x.arc(cx + 2.6, 35, 3.2, 0, Math.PI * 2); x.fill();
      poly(x, [cx - 5.6, 36, cx + 5.6, 36, cx, 42.5], '#ff5a8a');
      ell(x, cx - 6.5, 37.5, 2.6, 2.4, SKIN); ell(x, cx + 6.5, 37.5, 2.6, 2.4, SKIN);
    } else if (o.arms === 'peace') {
      arm(x, cx - 9, 30, cx - 13, 47);
      arm(x, cx + 9, 30, cx + 16, 16);
      // ピースの指
      x.save(); x.translate(cx + 16.5, 15); x.rotate(0.15);
      rect(x, -2.2, -6.5, 1.8, 5, SKIN); rect(x, 0.6, -6.8, 1.8, 5.3, SKIN);
      rect(x, -2.2, -6.5, 1.8, 0.8, SKIN2);
      x.restore();
    } else if (o.arms === 'neko') {
      arm(x, cx - 9, 30, cx - 17, 13);
      arm(x, cx + 9, 30, cx + 17, 13);
      // ねこの手（にぎった手）
      [-1, 1].forEach(function (s) { ell(x, cx + s * 17, 11.5, 2.8, 2.8, SKIN); rect(x, cx + s * 17 - 2, 12.5, 4, 0.8, SKIN2); });
    } else if (o.arms === 'banzai') {
      arm(x, cx - 9, 30, cx - 18, 2);
      arm(x, cx + 9, 30, cx + 18, 2);
    } else if (o.arms === 'down') {
      arm(x, cx - 9, 30, cx - 13, 47);
      arm(x, cx + 9, 30, cx + 13, 47);
    } else if (o.arms === 'wave') {
      arm(x, cx - 9, 30, cx - 13, 47);
      arm(x, cx + 9, 30, cx + 18, 14);
    } else {
      arm(x, cx - 9, 30, cx - 9, 49);
      arm(x, cx + 9, 30, cx + 9, 49);
    }
    // ---- 汗とたて線 ----
    function drop(dx, dy, k) {
      k = k || 1;
      poly(x, [dx, dy - 3.5 * k, dx - 2.2 * k, dy + 0.5 * k, dx + 2.2 * k, dy + 0.5 * k], '#7ac8ff');
      ell(x, dx, dy + 0.8 * k, 2.3 * k, 2.3 * k, '#7ac8ff');
      rect(x, dx - 1, dy, 1, 1.5, '#e8f6ff');
    }
    if (lv >= 1) drop(cx + 8.5, ey - 2.5, 1.35);
    if (lv >= 2) {
      drop(cx - 9, ey + 1, 1.2);
      drop(cx + 10, ey + 7, 1.1);
      for (var gl = -6; gl <= 6; gl += 3) rect(x, cx + gl, 9 + Math.abs(gl) * 0.3, 1, 6 - Math.abs(gl) * 0.3, '#6a7ad8');
    }
    x.restore();
  }


  var PAL = ['#a8343a', '#6e2626', '#c88a5a', '#5e1e22', '#7a8a2e', '#ffffff', '#e4dce8', '#2a1e22', '#5a4a50', SKIN, SKIN2, SKIN3, HAIR, HAIR2, HAIR3, RIB, RIB2,
    '#e0242c', '#c01820', '#a8141c', '#f2c14e', '#c8a050', '#3a2228', '#2a1a1e', '#4a2a26', '#9a5a3a', '#ff9fb0', '#b8384a', '#ff7a8a', '#ffb0c0'];
  if (HL) PAL = ['#a6d8f0', '#82c2e6', '#5aa2d2', '#b8c4d0', '#dfeaf2', '#f2f6fa'].concat(PAL.filter(function (c) { return ['#7a8a2e', '#8fd07a', '#5aa44a', '#a8343a', '#6e2626', '#5e1e22'].indexOf(c) < 0; }));   // はるなさんは水色の制服の色を足し、緑や赤のドットがまじらないように

  // 小さい絵では、目・口・ほっぺを1ドット単位で描く（縮めると目が大きく見えるので）
  function face(x, o) {
    var f = o.face || 'idle';
    var L = 18, Rr = 25, Y = 12, P = function (a, b, w, h, c) { rect(x, a, b, w || 1, h || 1, c); };
    var D = '#3a2228', CH = '#ff9fb0';
    if (f === 'blink') { P(L, Y + 2, 2, 1, D); P(Rr, Y + 2, 2, 1, D); }
    else if (f === 'joy') { [L, Rr].forEach(function (e) { P(e - 0.5, Y + 2, 1, 1, D); P(e + 0.5, Y + 1, 1, 1, D); P(e + 1.5, Y + 2, 1, 1, D); }); }
    else if (f === 'pout') {
      // ＞＜ の目と、ぷくっとしたほっぺ
      P(L - 1, Y, 1, 1, D); P(L, Y + 1, 1, 1, D); P(L - 1, Y + 2, 1, 1, D);
      P(Rr + 2, Y, 1, 1, D); P(Rr + 1, Y + 1, 1, 1, D); P(Rr + 2, Y + 2, 1, 1, D);
      P(L - 1, Y - 2, 3, 1, '#2a1a1e'); P(Rr, Y - 2, 3, 1, '#2a1a1e');
      CH = '#ff8a9a';
    } else if (f === 'annoy') {
      [L, Rr].forEach(function (e) { P(e, Y + 1, 2, 1, '#2a1a1e'); P(e, Y + 2, 2, 1, '#9a5a3a'); });
      P(L - 1, Y - 1, 3, 1, '#2a1a1e'); P(Rr, Y - 1, 3, 1, '#2a1a1e');
    } else {
      [L, Rr].forEach(function (e) { P(e, Y, 2, 2, '#2a1a1e'); P(e, Y + 2, 2, 1, '#9a5a3a'); P(e, Y, 1, 1, '#ffffff'); });
    }
    // ほっぺ
    if (f === 'pout') { P(L - 3, Y + 3, 3, 2, CH); P(Rr + 2, Y + 3, 3, 2, CH); }
    else { P(L - 2, Y + 4, 2, 1, CH); P(Rr + 2, Y + 4, 2, 1, CH); }
    // 口
    if (f === 'joy') { P(21, Y + 5, 2, 1, '#b8384a'); P(21, Y + 6, 2, 1, '#ff7a8a'); }
    else if (f === 'pout') { P(20, Y + 6, 1, 1, '#b8384a'); P(21, Y + 5, 2, 1, '#b8384a'); P(23, Y + 6, 1, 1, '#b8384a'); }
    else if (f === 'annoy') { P(21, Y + 6, 2, 1, '#b8384a'); }
    else { P(21, Y + 5, 2, 1, '#b8384a'); }
  }

  // えりいちゃん（もとの絵 64x72 を SC 倍に縮める）＋ だっこしているチャチャ
  var SC = 0.7;
  S.ERII_W = Math.ceil(64 * SC); S.ERII_H = Math.ceil(72 * SC);
  var cache = {};
  // face: idle|joy|annoy|pout|blink, cha: 0 ふつう 1 にこにこ, tail: -1..1
  S.dakko = function (f, cha, tail) {
    var key = f + '|' + cha + '|' + tail;
    if (cache[key]) return cache[key];
    var pal = PAL.concat(S.CHA_PAL_F);
    var img = TD.pix(S.ERII_W, S.ERII_H, function (x) {
      x.save(); x.scale(SC, SC);
      draw(x, { face: f, native: true });
      // チャチャ（胸の前）
      x.save(); x.translate(32 - 11 * 1.3, 25); x.scale(1.3, 1.3);
      S.drawChaFront(x, { sit: 1, tail: tail, happy: cha ? 1 : 0 });
      x.restore();
      // 手（チャチャの下で支える）
      [-1, 1].forEach(function (s) {
        rect(x, 32 + s * 9 - 3, 47, 6, 2, '#7a8a2e');
        ell(x, 32 + s * 8, 50, 3.4, 2.8, SKIN);
        ell(x, 32 + s * 8, 51, 3, 1.6, SKIN2);
      });
      x.restore();
      face(x, { face: f });
    }, { palette: pal, outline: '#2a1418', threshold: 110 });
    cache[key] = img;
    return img;
  };
  // お店の奥に立っている小さいえりいちゃん（0.42倍）。目は1ドット
  var SS = 0.6;
  function faceS(x, f) {
    var P = function (a, b, w, h, c) { rect(x, a, b, w || 1, h || 1, c); };
    var D = '#2a1a1e', L = 15, Rr = 21, Y = 10;
    if (f === 'joy' || f === 'blink') { P(L, Y + 1, 2, 1, D); P(Rr, Y + 1, 2, 1, D); }
    else { P(L, Y, 2, 2, D); P(Rr, Y, 2, 2, D); P(L, Y, 1, 1, '#ffffff'); P(Rr, Y, 1, 1, '#ffffff'); }
    P(L - 2, Y + 3, 2, 1, '#ff9fb0'); P(Rr + 2, Y + 3, 2, 1, '#ff9fb0');
    P(18, Y + 4, 2, 1, '#b8384a');
  }
  var scache = {};
  // arms: down|wave|dakko, f: idle|joy|blink
  S.eriiSmall = function (arms, f, sway) {
    var key = arms + '|' + f + '|' + (sway || 0);
    if (scache[key]) return scache[key];
    var pal = PAL.concat(S.CHA_PAL_F);
    scache[key] = TD.pix(Math.ceil(64 * SS), Math.ceil(72 * SS), function (x) {
      x.save(); x.scale(SS, SS);
      draw(x, { face: f, native: true, arms: arms === 'hold' ? 'dakko' : arms, sway: sway || 0 });
      if (arms === 'dakko' || arms === 'hold') {   // hold：だっこの腕だけ（クレーンの景品をかかえるとき。景品はあとから上に描く）
        if (arms === 'dakko') {
          x.save(); x.translate(32 - 11 * 1.3, 25); x.scale(1.3, 1.3);
          S.drawChaFront(x, { sit: 1, tail: 0, happy: 1 });
          x.restore();
        }
        [-1, 1].forEach(function (s) { ell(x, 32 + s * 8, 50, 3.4, 2.8, SKIN); });
      }
      x.restore();
      faceS(x, f);
    }, { palette: pal, outline: '#2a1418', threshold: 110 });
    return scache[key];
  };
  // チェキのポーズ（だっこと同じ大きさ。上に手を上げるぶん上を空ける）
  var pcache = {};
  S.POSE_TOP = 10;
  S.pose = function (arms, f) {
    var key = arms + '|' + f;
    if (pcache[key]) return pcache[key];
    pcache[key] = TD.pix(S.ERII_W, S.ERII_H + 7, function (x) {
      x.save(); x.scale(SC, SC);
      draw(x, { face: f, native: true, arms: arms, oy: S.POSE_TOP });
      x.restore();
      x.save(); x.translate(0, S.POSE_TOP * SC); face(x, { face: f }); x.restore();
    }, { palette: PAL.concat(['#ff5a8a']), outline: '#2a1418', threshold: 110 });
    return pcache[key];
  };
  S.buildErii = function () {
    ['idle', 'joy', 'blink', 'annoy', 'pout'].forEach(function (f) { S.dakko(f, f === 'joy' ? 1 : 0, 0); });
  };
  }
  build(TD.S, TD.T);
  // トップのお店えらび用：ほかのお店の主役（その店の動物をだっこ）の絵を作る
  TD.heroPortrait = function (id) {
    var T = TD.THEMES && TD.THEMES[id]; if (!T) return null;
    var s2 = Object.create(TD.S), hug = T.pets === 'usagi' ? TD.S.usagiHug() : (TD.S.dogHug || { draw: TD.S.drawChaFront, pal: TD.S.CHA_PAL_F });
    s2.drawChaFront = hug.draw; s2.CHA_PAL_F = hug.pal;
    build(s2, T);
    return s2.dakko('joy', 1, 0);
  };
})();
