// usagi.js : うさぎ2ひき（お店のテーマで犬2ひきのかわりに出る子）と、犬さがしにまぜる色ちがいのうさぎ
// リリロゼでは何もしない。テーマの pets が 'usagi' のときだけ、S.buildUsagi() が犬の絵をうさぎの絵に入れかえる
(function () {
  'use strict';
  var TD = window.TD;
  var S = (TD.S = TD.S || {});
  var PI = Math.PI;
  function ell(x, cx, cy, rx, ry, col, rot) { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, Math.max(rx, 0.1), Math.max(ry, 0.1), rot || 0, 0, PI * 2); x.fill(); }
  function rect(x, a, b, w, h, col) { x.fillStyle = col; x.fillRect(a, b, w, h); }
  function poly(x, pts, col) { x.fillStyle = col; x.beginPath(); x.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.closePath(); x.fill(); }
  var INK = '#1b1418', PINK = '#ffc2d6', NOSE = '#ff86b4', MOUTH = '#e0507e';
  // 色：fur 毛 / lt 明るい所 / dk 影 / ear 耳のうら / rb リボン / rbd リボンのまんなか / rbAt リボンの位置（head 頭・neck 首）
  var USA = {
    A: { fur: '#ffffff', lt: '#f4f0f8', dk: '#d8d2e0', ear: PINK, rb: '#8fd3f4', rbd: '#4aa8d8', rbAt: 'head' },   // 白
    B: { fur: '#d9b89a', lt: '#ecd6c2', dk: '#b8916e', ear: PINK, rb: '#8fd3f4', rbd: '#4aa8d8', rbAt: 'neck' }    // ミルクティー色
  };
  // 犬さがしにまぜる色ちがい（正解の2ひきとはっきりちがう色。リボンも色ちがい）
  var DECOY = [
    { fur: '#a4a8b0', lt: '#c4c8ce', dk: '#7a7e86', ear: PINK, rb: '#ff9ac0', rbd: '#e0507e', rbAt: 'head' },   // グレー
    { fur: '#3e3438', lt: '#5a4e54', dk: '#241c20', ear: '#c08a9a', rb: '#ffe07a', rbd: '#d8a820', rbAt: 'neck' }, // くろ
    { fur: '#7a4a2a', lt: '#9a6640', dk: '#56321a', ear: PINK, rb: '#9ae0b8', rbd: '#3aa870', rbAt: 'head' },   // チョコ
    { fur: '#ffffff', lt: '#f4f0f8', dk: '#d8d2e0', ear: PINK, rb: '#c8a8f0', rbd: '#8a64c8', rbAt: 'neck', patch: '#3e3438' }   // しろくろ（耳と目のまわりがくろ）
  ];
  function palOf(c) { return [c.fur, c.lt, c.dk, c.ear, c.rb, c.rbd, INK, NOSE, MOUTH, '#ffffff'].concat(c.patch ? [c.patch] : []); }

  // ---- 横から（38x30 にきっちり入る。B は 0.84 倍で 32x26） ----
  function side(C, k) {
    return function (x, p) {
      x.save(); if (k !== 1) x.scale(k, k);
      var bob = p.bob || 0, ear = p.ear || 0, by = 21 + bob, L = p.legs || [0, 0, 0, 0], lift = p.lift || [0, 0, 0, 0], sit = p.kind === 'sit';
      ell(x, 6.5, by - 3 + (p.tail || 0) * 0.5, 3.6, 3.3, C.lt);   // まるいしっぽ
      // うしろ足（大きい）・前足（小さい）
      ell(x, 11 + L[0], by + 6 - lift[0], 5, 2.2, C.dk); ell(x, 14 + L[1], by + 6 - lift[1], 5, 2.2, C.fur);
      if (!sit) { rect(x, 23 + L[2], by + 2 - lift[2], 3, 5, C.dk); rect(x, 26 + L[3], by + 2 - lift[3], 3, 5, C.fur); }
      else { rect(x, 24, by + 3, 3, 4, C.dk); rect(x, 27, by + 3, 3, 4, C.fur); }
      ell(x, 17, by, 11, sit ? 8 : 7, C.fur); ell(x, 16, by + 3, 10, 3.5, C.lt);   // 胴体
      var hx = 28, hy = (sit ? 12 : 14) + bob;
      // 長い耳（うしろにたおれぎみ）
      var e1 = -0.45 + ear * 0.6, e2 = -0.2 + ear * 0.6;
      ell(x, hx - 4, hy - 7, 2.2, 6.4, C.patch || C.fur, e1); ell(x, hx - 4, hy - 7, 1, 4.6, C.patch ? C.patch : C.ear, e1);
      ell(x, hx - 1, hy - 8, 2.2, 6.4, C.patch || C.fur, e2); ell(x, hx - 1, hy - 8, 1, 4.6, C.patch ? C.patch : C.ear, e2);
      ell(x, hx, hy, 7, 6.2, C.fur); ell(x, hx + 4, hy + 2.5, 3.4, 2.8, C.lt);   // 頭・口もと
      if (C.patch) ell(x, hx + 1, hy - 1, 3, 2.6, C.patch);
      if (p.happy) rect(x, hx, hy - 1, 3, 1, INK); else { rect(x, hx + 1, hy - 2, 2, 2, INK); rect(x, hx + 1, hy - 2, 1, 1, '#ffffff'); }
      rect(x, hx + 6, hy + 1, 1, 1, NOSE);
      if (p.happy) rect(x, hx + 5, hy + 3, 1, 1, MOUTH);
      rect(x, hx - 2, hy + 2, 2, 1, PINK);
      if (C.rbAt === 'head') { poly(x, [hx - 6, hy - 6, hx - 3, hy - 4, hx - 6, hy - 2], C.rb); poly(x, [hx, hy - 7, hx - 3, hy - 4, hx, hy - 1], C.rb); rect(x, hx - 4, hy - 5, 2, 2, C.rbd); }
      else { poly(x, [hx - 6, hy + 4, hx - 3, hy + 6, hx - 6, hy + 8], C.rb); poly(x, [hx, hy + 4, hx - 3, hy + 6, hx, hy + 8], C.rb); rect(x, hx - 4, hy + 5, 2, 2, C.rbd); }
      x.restore();
    };
  }
  // ---- 正面（おすわり）。cx はまんなか ----
  function front(C, cx) {
    return function (x, p) {
      var leg = p.leg || 0, tl = p.tail || 0, hy = p.sit ? 13 : 15;
      if (p.sit) {
        ell(x, cx + 7 + tl * 0.6, 24, 2.6, 2.4, C.lt);
        ell(x, cx, 21, 7, 7, C.fur); ell(x, cx, 23, 5, 4, C.lt);
        ell(x, cx - 4, 27, 3, 1.7, C.dk); ell(x, cx + 4, 27, 3, 1.7, C.dk);
        rect(x, cx - 3, 22, 2, 3, C.fur); rect(x, cx + 1, 22, 2, 3, C.fur);
      } else {
        ell(x, cx, 22, 6.5, 6.5, C.fur);
        ell(x, cx - 4, 27 + leg, 2.6, 1.6, C.dk); ell(x, cx + 4, 27 - leg, 2.6, 1.6, C.dk);
      }
      var ec = C.patch || C.fur, ei = C.patch ? C.patch : C.ear;
      ell(x, cx - 3, hy - 7, 2.1, 5.6, ec, -0.18 + tl * 0.05); ell(x, cx - 3, hy - 7, 0.9, 4, ei, -0.18 + tl * 0.05);
      ell(x, cx + 3, hy - 7, 2.1, 5.6, ec, 0.18 + tl * 0.05); ell(x, cx + 3, hy - 7, 0.9, 4, ei, 0.18 + tl * 0.05);
      ell(x, cx, hy, 6.4, 5.6, C.fur);
      if (C.patch) { ell(x, cx - 3, hy - 1, 2.4, 2.2, C.patch); ell(x, cx + 3, hy - 1, 2.4, 2.2, C.patch); }
      ell(x, cx, hy + 2.4, 2.8, 1.8, C.lt);
      if (p.blink || p.happy) { rect(x, cx - 4, hy - 1, 2, 1, INK); rect(x, cx + 2, hy - 1, 2, 1, INK); }
      else { rect(x, cx - 4, hy - 2, 2, 2, INK); rect(x, cx + 2, hy - 2, 2, 2, INK); rect(x, cx - 4, hy - 2, 1, 1, '#ffffff'); rect(x, cx + 2, hy - 2, 1, 1, '#ffffff'); }
      rect(x, cx - 1, hy + 1, 2, 1, NOSE);
      if (p.happy) rect(x, cx - 1, hy + 3, 2, 1, MOUTH);
      rect(x, cx - 6, hy + 1, 1, 1, PINK); rect(x, cx + 5, hy + 1, 1, 1, PINK);
      if (C.rbAt === 'head') { poly(x, [cx - 4, hy - 7, cx, hy - 5, cx - 4, hy - 3], C.rb); poly(x, [cx + 4, hy - 7, cx, hy - 5, cx + 4, hy - 3], C.rb); rect(x, cx - 1, hy - 6, 2, 2, C.rbd); }
      else { poly(x, [cx - 4, hy + 4, cx, hy + 6, cx - 4, hy + 8], C.rb); poly(x, [cx + 4, hy + 4, cx, hy + 6, cx + 4, hy + 8], C.rb); rect(x, cx - 1, hy + 5, 2, 2, C.rbd); }
    };
  }
  // 注文カードのアイコン（14x14）
  function icon(C) {
    return function (x) {
      ell(x, 5, 3.5, 1.7, 3.4, C.fur, -0.15); ell(x, 5, 3.8, 0.7, 2.3, C.ear, -0.15);
      ell(x, 9, 3.5, 1.7, 3.4, C.fur, 0.15); ell(x, 9, 3.8, 0.7, 2.3, C.ear, 0.15);
      ell(x, 7, 9, 5, 4.2, C.fur); ell(x, 7, 10.5, 2.4, 1.6, C.lt);
      rect(x, 4.5, 8, 1, 1, INK); rect(x, 8.5, 8, 1, 1, INK); rect(x, 6.5, 9.5, 1, 1, NOSE);
      if (C.rbAt === 'head') { poly(x, [5, 4.5, 7, 5.5, 5, 6.5], C.rb); poly(x, [9, 4.5, 7, 5.5, 9, 6.5], C.rb); }
      else { poly(x, [5, 12, 7, 13, 5, 14], C.rb); poly(x, [9, 12, 7, 13, 9, 14], C.rb); }
    };
  }
  // real.js と同じ形の絵の束を作る（frames を作る関数は real.js が S に出したもの）
  function framesFront(fn, w, h, pal) {
    var o = { run: [], sit: [], w: w, h: h }, ol = '#5a4a56';
    [-1, 0, 1, 0].forEach(function (lg, k) { o.run.push(TD.pix(w, h, function (x) { fn(x, { leg: lg, tail: k === 1 ? 1 : (k === 3 ? -1 : 0) }); }, { palette: pal, outline: ol })); });
    [1, -1].forEach(function (tl) { o.sit.push(TD.pix(w + 2, h, function (x) { x.translate(1, 0); fn(x, { sit: 1, tail: tl, happy: 1 }); }, { palette: pal, outline: ol })); });
    o.blinkSit = TD.pix(w + 2, h, function (x) { x.translate(1, 0); fn(x, { sit: 1, tail: 0, blink: 1 }); }, { palette: pal, outline: ol });
    return o;
  }
  S.USA = USA; S.USA_DECOY = DECOY;
  S.usagiHug = function () { var B = USA.B; return { draw: front(B, 10), pal: palOf(B) }; };   // トップのお店えらびの絵用
  // テーマが うさぎ のときだけ、犬の絵をうさぎに入れかえる（S.buildReal のあと・S.buildErii と S.buildIcons の前に呼ぶ）
  S.buildUsagi = function () {
    if (!TD.T || TD.T.pets !== 'usagi') return;
    S.dogHug = { draw: S.drawChaFront, pal: S.CHA_PAL_F };   // 入れかえる前の犬（トップのお店えらびの絵用）
    var ol = '#5a4a56', A = USA.A, B = USA.B, pA = palOf(A), pB = palOf(B);
    S.walkShar = S.makeSmallFrames(side(A, 1), 38, 30, pA, ol, 0.8);
    S.walkCha = S.makeSmallFrames(side(B, 0.84), 32, 26, pB, ol, 0.8);
    S.shar = S.makeDogFrames(side(A, 1), 38, 30, pA, ol);
    S.chacha = S.makeDogFrames(side(B, 0.84), 32, 26, pB, ol);
    S.sharFront = framesFront(front(A, 11), 22, 30, pA);
    S.chaFront = framesFront(front(B, 10), 20, 28, pB);
    S.drawSharFront = front(A, 11); S.drawChaFront = front(B, 10);   // だっこの絵（主役の胸の前）もうさぎに
    S.CHA_PAL_F = pB; S.SHAR_PAL_F = pA;
    S.usaDecoy = DECOY.map(function (c) { return framesFront(front(c, 11), 22, 30, palOf(c)); });
    S.iconOverride = { shar: icon(A), chacha: icon(B) };
    if (TD.T.dishName === 'グラスみがき') {
      S.iconOverride.dish = function (x) {   // 取っ手のないタンブラー（くもり→きらきら）
        poly(x, [3.5, 1.5, 10.5, 1.5, 9.8, 13, 4.2, 13], '#dfe8f0'); poly(x, [3.5, 1.5, 7, 1.5, 6.8, 13, 4.2, 13], '#c4ccd6');
        rect(x, 4.2, 11.5, 5.6, 1.5, '#b8c8d8'); rect(x, 8.5, 3, 1, 5, '#ffffff'); rect(x, 11.5, 2, 1, 1, '#fff3b0'); rect(x, 12, 6, 1, 1, '#fff3b0');
      };
      S.iconOverride.beer = function (x) {   // ハイボール：細長いタンブラーに琥珀色・氷・炭酸のつぶ
        poly(x, [3.5, 1.5, 10.5, 1.5, 9.8, 13.5, 4.2, 13.5], '#e8f4fc'); poly(x, [3.9, 3, 10.1, 3, 9.6, 13, 4.4, 13], '#e2a242');
        rect(x, 4.8, 4, 2.4, 2.4, '#fff8e8'); rect(x, 7.4, 5.6, 2.2, 2.2, '#fff8e8');
        poly(x, [9, 0.5, 13, 2.5, 10.5, 4.5], '#ffe23a'); rect(x, 10, 2, 1.5, 1, '#fff6b0');   // ふちにレモン
        rect(x, 5, 9, 1, 1, '#fff4d0'); rect(x, 8, 7.5, 1, 1, '#fff4d0'); rect(x, 6.5, 11, 1, 1, '#fff4d0');
      };
      if (TD.T.drinks && TD.T.drinks.midori) S.iconOverride.midori = function (x) {   // ピーチ緑茶：下がうすい桃色、上が緑茶。ふちに桃
        poly(x, [3, 2, 11, 2, 10, 13, 4, 13], '#dff2ff'); poly(x, [3.5, 5, 10.5, 5, 10.1, 9, 3.9, 9], '#8cc04a'); poly(x, [3.9, 9, 10.1, 9, 9.8, 12.4, 4.2, 12.4], '#f6b4c4');
        ell(x, 10.6, 3.2, 2.4, 2.3, '#ff9ab0'); ell(x, 10, 2.6, 0.9, 0.9, '#ffd0dc'); rect(x, 10.4, 0.4, 1.4, 1.2, '#5aa44a');
      };
      if (TD.T.drinks && TD.T.drinks.oolong) S.iconOverride.oolong = function (x) {   // カシスウーロン：赤紫から茶色。カシスの実を3つぶ
        poly(x, [3, 2, 11, 2, 10, 13, 4, 13], '#dff2ff'); poly(x, [3.5, 5, 10.5, 5, 10.1, 9, 3.9, 9], '#a8582a'); poly(x, [3.9, 9, 10.1, 9, 9.8, 12.4, 4.2, 12.4], '#7a1e48');
        ell(x, 10, 3, 1.3, 1.3, '#4a1036'); ell(x, 12, 3.3, 1.3, 1.3, '#5a1440'); ell(x, 11, 1.6, 1.3, 1.3, '#6a1a4a');
      };
      S.iconOverride.otoshi = function (x) {   // フード（からあげ）
        ell(x, 7, 10.5, 6.5, 2.6, '#ffffff'); ell(x, 7, 10.2, 5, 1.8, '#dff1fb');
        ell(x, 5, 8, 2.4, 2, '#b8661e'); ell(x, 9, 8.3, 2.4, 2, '#c8742a'); ell(x, 7, 6, 2.4, 2, '#b8661e');
        rect(x, 4.3, 7.2, 1, 1, '#f2c070'); rect(x, 8.4, 7.5, 1, 1, '#f2c070'); rect(x, 6.4, 5.2, 1, 1, '#f2c070');
      };
      S.iconOverride.champ = function (x) {   // 水色のオリシャン
        poly(x, [5, 6, 9, 6, 10, 13, 4, 13], '#3ec8e0'); rect(x, 6, 1.5, 2, 5, '#c8f2fa'); rect(x, 5.6, 1, 2.8, 2, '#ffffff');
        poly(x, [7, 7.5, 9.5, 6.5, 9.5, 9, 7, 8.5, 4.5, 9, 4.5, 6.5], '#ffffff');
        ell(x, 11.5, 3, 0.8, 0.8, '#fff6b0'); ell(x, 2.5, 4, 0.7, 0.7, '#fff6b0'); ell(x, 12, 9, 0.6, 0.6, '#fff6b0');
      };
    }
  };
})();
