// real.js : シャルとチャチャのドット絵（横・うしろ・正面）と、リリロゼの看板
(function () {
  'use strict';
  var TD = window.TD;
  var S = (TD.S = TD.S || {});
  var PI = Math.PI;
  function ell(x, cx, cy, rx, ry, col, rot) {
    x.fillStyle = col;
    x.beginPath();
    x.ellipse(cx, cy, Math.max(rx, 0.1), Math.max(ry, 0.1), rot || 0, 0, PI * 2);
    x.fill();
  }
  function rect(x, a, b, w, h, col) { x.fillStyle = col; x.fillRect(a, b, w, h); }
  function poly(x, pts, col) {
    x.fillStyle = col; x.beginPath(); x.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]);
    x.closePath(); x.fill();
  }
  TD.ell = ell; TD.rect = rect; TD.poly = poly;

  // ---------------- シャル（マルチーズ・白） ----------------
  var SHAR_PAL = ['#ffffff', '#ece6ee', '#d9d0dc', '#f4ebdc', '#1b1418', '#ff86b4', '#ffc2d6', '#e0507e'];
  // pose: {legs:[bx1,bx2,fx1,fx2] 足のずれ, bob, ear, tail, kind}
  function drawShar(x, p) {
    var bob = p.bob || 0, ear = p.ear || 0;
    var by = 20 + bob;
    // しっぽ（ふさふさ）
    ell(x, 7, by - 8 + (p.tail || 0), 5, 3.5, '#ece6ee', -0.6);
    ell(x, 6, by - 10 + (p.tail || 0), 3, 2.5, '#ffffff', -0.6);
    // 足
    var L = p.legs || [0, 0, 0, 0];
    var lift = p.lift || [0, 0, 0, 0];
    var lx = [11, 14, 23, 26];
    for (var i = 0; i < 4; i++) {
      var col = (i === 0 || i === 2) ? '#d9d0dc' : '#ffffff';
      rect(x, lx[i] + L[i], by + 2 - lift[i], 3, 8 - (p.kind === 'sit' && i < 2 ? 3 : 0), col);
    }
    // 胴体
    ell(x, 18, by, 11, 7, '#ffffff');
    ell(x, 18, by + 4, 11, 3.5, '#ece6ee');
    ell(x, 17, by - 2, 8, 4, '#ffffff');
    // 頭
    var hx = 28, hy = 12 + bob;
    if (p.kind === 'sit') { hy -= 2; }
    ell(x, hx, hy, 8, 7.5, '#ffffff');
    ell(x, hx + 5, hy + 2.5, 4, 3, '#ffffff'); // 鼻先
    // 長い耳
    ell(x, hx - 4, hy + 4, 3.6, 7.5, '#f4ebdc', 0.15 + ear);
    ell(x, hx - 4.5, hy + 3, 2.4, 6, '#ffffff', 0.15 + ear);
    // 目・鼻
    rect(x, hx + 1, hy - 2, 2, 3, '#1b1418');
    rect(x, hx + 1, hy - 2, 1, 1, '#ffffff');
    rect(x, hx + 7, hy + 1, 2, 2, '#1b1418');
    if (p.happy) { rect(x, hx + 4, hy + 4, 2, 1, '#e0507e'); }
    rect(x, hx, hy + 2, 2, 1, '#ffc2d6');
    // ピンクのリボン
    poly(x, [hx - 4, hy - 9, hx - 1, hy - 7, hx - 4, hy - 5], '#ff86b4');
    poly(x, [hx + 2, hy - 10, hx - 1, hy - 7, hx + 2, hy - 4], '#ff86b4');
    rect(x, hx - 2, hy - 8, 2, 2, '#e0507e');
  }

  function dogFrames(drawFn, w, h, pal, outline) {
    var out = { run: [], jump: null, fall: null, sit: [], happy: null, w: w, h: h };
    var N = 6;
    for (var f = 0; f < N; f++) {
      var a = (f / N) * PI * 2;
      var s = Math.sin(a), c = Math.cos(a);
      out.run.push(TD.pix(w, h, function (x) {
        drawFn(x, {
          legs: [Math.round(-s * 2.5), Math.round(s * 2.5), Math.round(s * 2.5), Math.round(-s * 2.5)],
          lift: [Math.max(0, Math.round(c * 2)), Math.max(0, Math.round(-c * 2)), Math.max(0, Math.round(-c * 2)), Math.max(0, Math.round(c * 2))],
          bob: Math.round(-Math.abs(s) * 1.2),
          ear: s * 0.35, tail: Math.round(c)
        });
      }, { palette: pal, outline: outline }));
    }
    out.jump = TD.pix(w, h, function (x) {
      drawFn(x, { legs: [-3, -2, 3, 4], lift: [1, 2, 3, 2], bob: -1, ear: -0.5, tail: -1 });
    }, { palette: pal, outline: outline });
    out.fall = TD.pix(w, h, function (x) {
      drawFn(x, { legs: [-2, -1, 2, 3], lift: [0, 1, 0, 1], bob: 0, ear: 0.45, tail: 1 });
    }, { palette: pal, outline: outline });
    for (var k = 0; k < 2; k++) {
      out.sit.push(TD.pix(w, h, function (x) {
        drawFn(x, { kind: 'sit', legs: [1, 2, 0, 0], lift: [0, 0, 0, 0], bob: 0, ear: 0, tail: k ? -2 : 1, happy: true });
      }, { palette: pal, outline: outline }));
    }
    out.happy = TD.pix(w, h, function (x) {
      drawFn(x, { legs: [-1, 1, 1, -1], lift: [0, 0, 0, 0], bob: -1, ear: -0.3, tail: -2, happy: true });
    }, { palette: pal, outline: outline });
    out.hurt = TD.pix(w, h, function (x) {
      drawFn(x, { legs: [2, 3, -2, -1], lift: [0, 0, 0, 0], bob: 1, ear: 0.6, tail: 2 });
    }, { palette: pal, outline: outline });
    return out;
  }

  // ---------------- チャチャ（タイニープードル・赤茶） ----------------
  var CHA_PAL = ['#b8622f', '#d4854f', '#e9a56e', '#8a4019', '#5e2a10', '#1b1418', '#ffffff', '#2bb3a8', '#1f7f78', '#ffc2d6'];
  function drawChacha(x, p) {
    var bob = p.bob || 0;
    var by = 17 + bob;
    // しっぽ（ぽんぽん）
    ell(x, 5, by - 7 + (p.tail || 0), 3, 3, '#b8622f');
    ell(x, 4.5, by - 8 + (p.tail || 0), 1.6, 1.6, '#d4854f');
    var L = p.legs || [0, 0, 0, 0];
    var lift = p.lift || [0, 0, 0, 0];
    var lx = [9, 12, 19, 22];
    for (var i = 0; i < 4; i++) {
      var col = (i === 0 || i === 2) ? '#8a4019' : '#b8622f';
      var hh = 7 - (p.kind === 'sit' && i < 2 ? 3 : 0);
      rect(x, lx[i] + L[i], by + 2 - lift[i], 3, hh, col);
      ell(x, lx[i] + L[i] + 1.5, by + 2 - lift[i] + hh - 1, 2, 1.6, col);
    }
    // 胴体（もこもこ）
    ell(x, 15, by, 9, 6, '#b8622f');
    ell(x, 10, by - 1, 4.5, 4.5, '#b8622f');
    ell(x, 20, by - 1, 5, 5, '#b8622f');
    ell(x, 14, by - 3, 4, 2.5, '#d4854f');
    // くるくるの毛の影
    var dots = [[9, by + 2], [13, by + 3], [17, by + 2], [11, by - 3], [19, by + 3], [16, by - 1]];
    for (var d = 0; d < dots.length; d++) rect(x, dots[d][0], dots[d][1], 1, 1, '#8a4019');
    // 頭
    var hx = 24, hy = 10 + bob;
    if (p.kind === 'sit') hy -= 2;
    ell(x, hx, hy, 6.5, 6, '#b8622f');
    ell(x, hx - 2, hy - 6, 3, 2.6, '#b8622f');
    ell(x, hx + 2, hy - 6.5, 3, 2.6, '#d4854f');
    ell(x, hx + 4.5, hy - 4.5, 2.2, 2, '#b8622f');
    ell(x, hx + 5, hy + 2, 3.2, 2.6, '#d4854f'); // マズル
    // 耳（もこもこ）
    ell(x, hx - 4, hy + 2, 2.8, 3, '#8a4019');
    ell(x, hx - 4, hy + 5.5, 2.6, 2.6, '#8a4019');
    // 目・鼻
    rect(x, hx + 1, hy - 1, 2, 2, '#1b1418');
    rect(x, hx + 1, hy - 1, 1, 1, '#ffffff');
    rect(x, hx + 7, hy + 1, 2, 2, '#1b1418');
    if (p.happy) rect(x, hx + 4, hy + 4, 2, 1, '#5e2a10');
    rect(x, hx + 1, hy + 2, 1, 1, '#ffc2d6');
    // 青緑の蝶ネクタイ
    poly(x, [hx - 3, hy + 6, hx, hy + 8, hx - 3, hy + 10], '#2bb3a8');
    poly(x, [hx + 3, hy + 6, hx, hy + 8, hx + 3, hy + 10], '#2bb3a8');
    rect(x, hx - 1, hy + 7, 2, 2, '#1f7f78');
  }

  // ---------------- 犬（うしろ姿・上を向いて走る） ----------------
  // p: {leg: -1..1 足の前後, tuck: ジャンプで足をたたむ, ear: 耳のゆれ, hurt}
  function drawSharTop(x, p) {
    var cx = 11, leg = p.leg || 0, ear = p.ear || 0;
    // 足
    var fy = 11 + (p.tuck ? 2 : 0), by = 24 - (p.tuck ? 2 : 0);
    ell(x, cx - 6, fy - leg * 2, 2, 2.6, '#e6dfe8'); ell(x, cx + 6, fy + leg * 2, 2, 2.6, '#e6dfe8');
    ell(x, cx - 6, by + leg * 2, 2.2, 2.8, '#e6dfe8'); ell(x, cx + 6, by - leg * 2, 2.2, 2.8, '#e6dfe8');
    // しっぽ（ふさふさ・背中にくるん）
    ell(x, cx + (p.hurt ? 4 : 2), 28, 4.2, 3.4, '#ece6ee', 0.5);
    ell(x, cx + (p.hurt ? 4 : 2), 27, 2.6, 2, '#ffffff', 0.5);
    // 胴
    ell(x, cx, 18, 7, 10, '#ffffff');
    ell(x, cx, 21, 6.5, 6, '#f4eff4');
    rect(x, cx - 1, 12, 2, 12, '#ece6ee'); // 背中のわけ目
    // 頭
    ell(x, cx, 7, 6, 5.6, '#ffffff');
    // 長い耳（両側にたれる）
    ell(x, cx - 6, 9 + ear, 2.8, 6, '#f4ebdc', 0.15);
    ell(x, cx + 6, 9 - ear, 2.8, 6, '#f4ebdc', -0.15);
    ell(x, cx - 5.5, 8 + ear, 1.6, 4.5, '#ffffff', 0.15);
    ell(x, cx + 5.5, 8 - ear, 1.6, 4.5, '#ffffff', -0.15);
    // ピンクのリボン（頭のてっぺん）
    poly(x, [cx - 4, 1, cx, 3, cx - 4, 5], '#ff86b4');
    poly(x, [cx + 4, 1, cx, 3, cx + 4, 5], '#ff86b4');
    rect(x, cx - 1, 2, 2, 2, '#e0507e');
    if (p.hurt) { rect(x, cx - 3, 6, 2, 1, '#1b1418'); rect(x, cx + 1, 6, 2, 1, '#1b1418'); }
  }
  function drawChaTop(x, p) {
    var cx = 10, leg = p.leg || 0, ear = p.ear || 0;
    var fy = 10 + (p.tuck ? 2 : 0), by = 21 - (p.tuck ? 2 : 0);
    ell(x, cx - 5.5, fy - leg * 2, 2, 2.4, '#8a4019'); ell(x, cx + 5.5, fy + leg * 2, 2, 2.4, '#8a4019');
    ell(x, cx - 5.5, by + leg * 2, 2.2, 2.6, '#8a4019'); ell(x, cx + 5.5, by - leg * 2, 2.2, 2.6, '#8a4019');
    // しっぽ（ぽんぽん）
    ell(x, cx, 26, 3, 3, '#b8622f'); ell(x, cx - 0.5, 25.5, 1.6, 1.4, '#d4854f');
    // 胴（もこもこ）
    ell(x, cx, 16, 6.2, 8.2, '#b8622f');
    ell(x, cx - 3, 13, 3.4, 3.4, '#b8622f'); ell(x, cx + 3, 19, 3.4, 3.4, '#b8622f');
    ell(x, cx - 1, 14, 3, 3, '#d4854f');
    var dots = [[cx - 4, 17], [cx + 3, 13], [cx - 1, 20], [cx + 4, 18], [cx - 3, 11], [cx + 1, 16]];
    for (var d = 0; d < dots.length; d++) rect(x, dots[d][0], dots[d][1], 1, 1, '#8a4019');
    // 青緑の首輪リボン
    rect(x, cx - 4, 9, 8, 2, '#2bb3a8'); rect(x, cx - 1, 9, 2, 2, '#1f7f78');
    // 頭（ぽんぽん）
    ell(x, cx, 5.5, 4.6, 4.4, '#b8622f');
    ell(x, cx - 2, 2.5, 2.6, 2.2, '#b8622f'); ell(x, cx + 2, 2.3, 2.6, 2.2, '#d4854f'); ell(x, cx, 1.6, 2.2, 1.8, '#d4854f');
    // 耳（もこもこ）
    ell(x, cx - 5, 7 + ear, 2.4, 3.6, '#8a4019'); ell(x, cx + 5, 7 - ear, 2.4, 3.6, '#8a4019');
    if (p.hurt) { rect(x, cx - 3, 5, 2, 1, '#1b1418'); rect(x, cx + 1, 5, 2, 1, '#1b1418'); }
  }
  var SHAR_PAL_T = ['#ffffff', '#ece6ee', '#e6dfe8', '#f4eff4', '#f4ebdc', '#ff86b4', '#e0507e', '#1b1418'];
  var CHA_PAL_T = ['#b8622f', '#d4854f', '#8a4019', '#2bb3a8', '#1f7f78', '#1b1418'];
  function framesTop(fn, w, h, pal, ol) {
    var o = { run: [], w: w, h: h };
    [-1, 0, 1, 0].forEach(function (lg, k) {
      o.run.push(TD.pix(w, h, function (x) { fn(x, { leg: lg, ear: k === 1 ? 0.6 : (k === 3 ? -0.6 : 0) }); }, { palette: pal, outline: ol }));
    });
    o.jump = TD.pix(w, h, function (x) { fn(x, { leg: 0, tuck: 1, ear: -1 }); }, { palette: pal, outline: ol });
    o.hurt = TD.pix(w, h, function (x) { fn(x, { leg: 0.5, ear: 1.4, hurt: 1 }); }, { palette: pal, outline: ol });
    return o;
  }

  function drawLillySign(x) {
    // ふちのスカラップ
    var Lx = 4, Ty = 5, Rx = 44, By = 44;
    x.fillStyle = '#c81e3c';
    for (var i = Lx; i <= Rx; i += 4) { x.beginPath(); x.arc(i, Ty, 2.6, 0, PI * 2); x.arc(i, By, 2.6, 0, PI * 2); x.fill(); }
    for (var j = Ty; j <= By; j += 4) { x.beginPath(); x.arc(Lx, j, 2.6, 0, PI * 2); x.arc(Rx, j, 2.6, 0, PI * 2); x.fill(); }
    rect(x, Lx, Ty, Rx - Lx, By - Ty, '#ffffff');
    // チェック
    x.save(); x.beginPath(); x.rect(Lx + 3, Ty + 3, Rx - Lx - 6, By - Ty - 6); x.clip();
    rect(x, 0, 0, 50, 50, '#8a5a4a');
    for (var a = 0; a < 50; a += 10) { rect(x, a, 0, 5, 50, '#a8283c'); rect(x, 0, a, 50, 5, '#a8283c'); }
    for (var b2 = 3; b2 < 50; b2 += 10) { rect(x, b2, 0, 1, 50, '#5a1a24'); rect(x, 0, b2, 50, 1, '#5a1a24'); }
    x.restore();
    // ★★★
    function star(cx, cy, r) {
      x.fillStyle = '#ffffff'; x.beginPath();
      for (var k = 0; k < 10; k++) { var rr = k % 2 ? r * 0.45 : r; var an = -PI / 2 + k * PI / 5; x.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); }
      x.closePath(); x.fill();
    }
    star(15, 13, 2.6); star(24, 11.5, 3.4); star(33, 13, 2.6);
    // 文字
    x.fillStyle = '#ffffff'; x.font = 'bold 9px ' + TD.FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('Lilly＊', 24, 22); x.fillText('Rose', 24, 31);
    // ハート
    function heart(cx, cy) { ell(x, cx - 1.2, cy, 1.4, 1.4, '#ffffff'); ell(x, cx + 1.2, cy, 1.4, 1.4, '#ffffff'); poly(x, [cx - 2.6, cy + 0.4, cx + 2.6, cy + 0.4, cx, cy + 3], '#ffffff'); }
    heart(9, 36); heart(39, 36);
    // リボン
    ell(x, 15, 44, 9, 5.5, '#c81e3c', -0.2); ell(x, 33, 44, 9, 5.5, '#c81e3c', 0.2);
    ell(x, 15, 44, 5, 2.5, '#8a0f24', -0.2); ell(x, 33, 44, 5, 2.5, '#8a0f24', 0.2);
    poly(x, [21, 46, 25, 46, 18, 57, 13, 55], '#c81e3c'); poly(x, [23, 46, 27, 46, 35, 55, 30, 57], '#c81e3c');
    ell(x, 24, 44.5, 3.4, 3.4, '#e02c4c');
    // バラ
    function rose(cx, cy, r) { ell(x, cx, cy, r + 1, r + 1, '#ffffff'); ell(x, cx, cy, r, r, '#d8243c'); ell(x, cx - 0.5, cy - 0.5, r * 0.45, r * 0.45, '#ff6a7a'); }
    rose(4, 6, 4); rose(43, 4, 4.5); rose(46, 12, 3); rose(4, 46, 3.2); rose(45, 46, 3.6);
    // ユリ
    function lily(cx, cy) { for (var q = 0; q < 5; q++) { var an = q * PI * 2 / 5; ell(x, cx + Math.cos(an) * 2.2, cy + Math.sin(an) * 2.2, 1.6, 1, '#ffffff', an); } rect(x, cx, cy, 1, 1, '#f2c14e'); }
    lily(10, 2); lily(38, 12); lily(2, 40);
  }


  // ---------------- 正面（こっちへ歩いてくる）・おすわり ----------------
  // p: {leg:-1..1, tail, sit, happy, blink}
  function drawSharFront(x, p) {
    var cx = 11, leg = p.leg || 0, tl = p.tail || 0;
    if (p.sit) {
      // おすわり：しっぽは横からちらり
      ell(x, cx + 9 + tl, 20, 3.2, 2.4, '#ece6ee', 0.6);
      ell(x, cx - 7, 23, 4, 3.6, '#ece6ee'); ell(x, cx + 7, 23, 4, 3.6, '#ece6ee');
      ell(x, cx, 20, 7, 7.5, '#ffffff');
      rect(x, cx - 4, 22, 3, 6, '#ffffff'); rect(x, cx + 1, 22, 3, 6, '#ffffff');
      rect(x, cx - 4, 27, 3, 1, '#d9d0dc'); rect(x, cx + 1, 27, 3, 1, '#d9d0dc');
    } else {
      ell(x, cx, 2 + Math.abs(tl), 3, 2.6, '#ece6ee');
      ell(x, cx - 6, 8 - leg * 1.5, 2, 2.4, '#e6dfe8'); ell(x, cx + 6, 8 + leg * 1.5, 2, 2.4, '#e6dfe8');
      ell(x, cx, 11, 7, 8, '#ffffff');
      ell(x, cx - 4, 26 + leg * 1.5, 2, 2.4, '#e6dfe8'); ell(x, cx + 4, 26 - leg * 1.5, 2, 2.4, '#e6dfe8');
    }
    var hy = p.sit ? 10 : 18;
    ell(x, cx, hy, 6.5, 6, '#ffffff');
    ell(x, cx - 6.5, hy + 3, 2.8, 6.2, '#f4ebdc', 0.1); ell(x, cx + 6.5, hy + 3, 2.8, 6.2, '#f4ebdc', -0.1);
    ell(x, cx - 6, hy + 2, 1.6, 4.6, '#ffffff', 0.1); ell(x, cx + 6, hy + 2, 1.6, 4.6, '#ffffff', -0.1);
    if (p.blink || p.happy) { rect(x, cx - 4, hy, 2, 1, '#1b1418'); rect(x, cx + 2, hy, 2, 1, '#1b1418'); }
    else { rect(x, cx - 4, hy - 1, 2, 2, '#1b1418'); rect(x, cx + 2, hy - 1, 2, 2, '#1b1418'); }
    rect(x, cx - 1, hy + 2, 2, 2, '#1b1418');
    if (p.happy) rect(x, cx - 1, hy + 4, 2, 2, '#e0507e');
    rect(x, cx - 5, hy + 1, 1, 1, '#ffc2d6'); rect(x, cx + 4, hy + 1, 1, 1, '#ffc2d6');
    poly(x, [cx - 4, hy - 8, cx, hy - 6, cx - 4, hy - 4], '#ff86b4');
    poly(x, [cx + 4, hy - 8, cx, hy - 6, cx + 4, hy - 4], '#ff86b4');
    rect(x, cx - 1, hy - 7, 2, 2, '#e0507e');
  }
  function drawChaFront(x, p) {
    var cx = 10, leg = p.leg || 0, tl = p.tail || 0;
    if (p.sit) {
      ell(x, cx + 8 + tl, 18, 2.6, 2.6, '#b8622f');
      ell(x, cx - 6, 21, 3.6, 3.4, '#8a4019'); ell(x, cx + 6, 21, 3.6, 3.4, '#8a4019');
      ell(x, cx, 18, 6, 6.5, '#b8622f'); ell(x, cx - 1, 17, 2.6, 2.6, '#d4854f');
      rect(x, cx - 4, 20, 3, 5, '#b8622f'); rect(x, cx + 1, 20, 3, 5, '#b8622f');
      ell(x, cx - 2.5, 25, 2, 1.4, '#8a4019'); ell(x, cx + 2.5, 25, 2, 1.4, '#8a4019');
      rect(x, cx - 3, 19, 1, 1, '#8a4019'); rect(x, cx + 3, 16, 1, 1, '#8a4019');
    } else {
      ell(x, cx, 2 + Math.abs(tl), 2.6, 2.4, '#b8622f');
      ell(x, cx - 5.5, 7 - leg * 1.5, 2, 2.2, '#8a4019'); ell(x, cx + 5.5, 7 + leg * 1.5, 2, 2.2, '#8a4019');
      ell(x, cx, 10, 6, 6.8, '#b8622f'); ell(x, cx - 2, 8, 2.6, 2.6, '#d4854f');
      rect(x, cx - 3, 11, 1, 1, '#8a4019'); rect(x, cx + 3, 8, 1, 1, '#8a4019');
      ell(x, cx - 3.5, 24 + leg * 1.5, 2, 2.2, '#8a4019'); ell(x, cx + 3.5, 24 - leg * 1.5, 2, 2.2, '#8a4019');
    }
    var hy = p.sit ? 9 : 16;
    ell(x, cx, hy, 5.4, 5, '#b8622f');
    ell(x, cx - 2, hy - 4.5, 2.6, 2.2, '#b8622f'); ell(x, cx + 2, hy - 4.8, 2.6, 2.2, '#d4854f'); ell(x, cx, hy - 5.6, 2.2, 1.8, '#d4854f');
    ell(x, cx - 5.4, hy + 1.5, 2.4, 3.8, '#8a4019'); ell(x, cx + 5.4, hy + 1.5, 2.4, 3.8, '#8a4019');
    ell(x, cx, hy + 2.6, 3, 2.2, '#d4854f');
    if (p.blink || p.happy) { rect(x, cx - 3, hy - 1, 2, 1, '#1b1418'); rect(x, cx + 1, hy - 1, 2, 1, '#1b1418'); }
    else { rect(x, cx - 3, hy - 1, 2, 2, '#1b1418'); rect(x, cx + 1, hy - 1, 2, 2, '#1b1418'); rect(x, cx - 3, hy - 1, 1, 1, '#ffffff'); rect(x, cx + 1, hy - 1, 1, 1, '#ffffff'); }
    rect(x, cx - 1, hy + 1, 2, 2, '#1b1418');
    if (p.happy) rect(x, cx - 1, hy + 3, 2, 2, '#e0507e');
    // 青緑の蝶ネクタイ
    poly(x, [cx - 4, hy + 4, cx, hy + 6, cx - 4, hy + 8], '#2bb3a8');
    poly(x, [cx + 4, hy + 4, cx, hy + 6, cx + 4, hy + 8], '#2bb3a8');
    rect(x, cx - 1, hy + 5, 2, 2, '#1f7f78');
  }
  var SHAR_PAL_F = ['#ffffff', '#ece6ee', '#e6dfe8', '#d9d0dc', '#f4ebdc', '#ff86b4', '#e0507e', '#ffc2d6', '#1b1418'];
  var CHA_PAL_F = ['#b8622f', '#d4854f', '#8a4019', '#2bb3a8', '#1f7f78', '#1b1418', '#ffffff', '#e0507e'];
  function framesFront(fn, w, h, pal, ol) {
    var o = { run: [], sit: [], w: w, h: h };
    [-1, 0, 1, 0].forEach(function (lg, k) {
      o.run.push(TD.pix(w, h, function (x) { fn(x, { leg: lg, tail: k === 1 ? 1 : (k === 3 ? -1 : 0) }); }, { palette: pal, outline: ol }));
    });
    [1, -1].forEach(function (tl) {
      o.sit.push(TD.pix(w + 2, h, function (x) { x.translate(1, 0); fn(x, { sit: 1, tail: tl, happy: 1 }); }, { palette: pal, outline: ol }));
    });
    o.blinkSit = TD.pix(w + 2, h, function (x) { x.translate(1, 0); fn(x, { sit: 1, tail: 0, blink: 1 }); }, { palette: pal, outline: ol });
    return o;
  }

  S.drawLillySign = drawLillySign;
  S.drawChaFront = drawChaFront; S.drawSharFront = drawSharFront; S.drawShar = drawShar;
  S.CHA_PAL_F = CHA_PAL_F; S.SHAR_PAL_F = SHAR_PAL_F; S.SHAR_PAL = SHAR_PAL;
  // お店の床を歩く小さいシャルとチャチャ（k 倍）
  function smallFrames(drawFn, w, h, pal, outline, k) {
    var out = { run: [], sit: [] }, N = 6;
    for (var f = 0; f < N; f++) {
      var a = (f / N) * PI * 2, sn = Math.sin(a), c = Math.cos(a);
      out.run.push(TD.pix(Math.ceil(w * k), Math.ceil(h * k), function (x) {
        x.scale(k, k);
        drawFn(x, { legs: [Math.round(-sn * 2.5), Math.round(sn * 2.5), Math.round(sn * 2.5), Math.round(-sn * 2.5)], lift: [Math.max(0, Math.round(c * 2)), Math.max(0, Math.round(-c * 2)), Math.max(0, Math.round(-c * 2)), Math.max(0, Math.round(c * 2))], bob: Math.round(-Math.abs(sn) * 1.2), ear: sn * 0.35, tail: Math.round(c) });
      }, { palette: pal, outline: outline }));
    }
    for (var q = 0; q < 2; q++) out.sit.push(TD.pix(Math.ceil(w * k), Math.ceil(h * k), function (x) { x.scale(k, k); drawFn(x, { kind: 'sit', legs: [1, 2, 0, 0], bob: 0, tail: q ? -2 : 1, happy: true }); }, { palette: pal, outline: outline }));
    out.runL = out.run.map(TD.flip); out.sitL = out.sit.map(TD.flip);
    return out;
  }
  S.makeSmallFrames = smallFrames; S.makeDogFrames = dogFrames;   // うさぎ（usagi.js）も同じ形で作る
  S.buildReal = function () {
    S.walkShar = smallFrames(drawShar, 38, 30, SHAR_PAL, '#6d5a66', 0.8);
    S.walkCha = smallFrames(drawChacha, 32, 26, CHA_PAL, '#3d1a08', 0.8);
    S.shar = dogFrames(drawShar, 38, 30, SHAR_PAL, '#6d5a66');
    S.chacha = dogFrames(drawChacha, 32, 26, CHA_PAL, '#3d1a08');
    S.sharBack = framesTop(drawSharTop, 22, 32, SHAR_PAL_T, '#6d5a66');
    S.chaBack = framesTop(drawChaTop, 20, 30, CHA_PAL_T, '#3d1a08');
    S.sharFront = framesFront(drawSharFront, 22, 30, SHAR_PAL_F, '#6d5a66');
    S.chaFront = framesFront(drawChaFront, 20, 28, CHA_PAL_F, '#3d1a08');
    S.lillySign = TD.pix(50, 58, drawLillySign, { outline: '#3a0a14', threshold: 100, palette: ['#c81e3c', '#ffffff', '#8a5a4a', '#a8283c', '#5a1a24', '#8a0f24', '#e02c4c', '#d8243c', '#ff6a7a', '#f2c14e'] });
  };
})();
