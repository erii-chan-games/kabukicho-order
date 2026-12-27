// shop-dreamy.js : どりちゅみ（はるなさんのお店）の店内と、架空のキャストさん
// テーマの shop が 'dreamy' のときだけ、S.buildShopDreamy() が店内の絵と描きかたを入れかえる。リリロゼでは何もしない
// 席の位置・数・お客さんの出入り・当たり判定はリリロゼと同じ（V.seatX はそのまま）。左5席がカウンター、右3席がソファー
(function () {
  'use strict';
  var TD = window.TD, S = TD.S;
  var V = (TD.V = TD.V || {});
  function ell(x, cx, cy, rx, ry, col, rot) { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, Math.max(rx, 0.1), Math.max(ry, 0.1), rot || 0, 0, Math.PI * 2); x.fill(); }
  function rect(x, a, b, w, h, col) { x.fillStyle = col; x.fillRect(a, b, w, h); }
  function poly(x, pts, col) { x.fillStyle = col; x.beginPath(); x.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.closePath(); x.fill(); }

  var NAVY = '#1c2a5c', NAVY2 = '#2a3c78', WALL = '#e6f4fc', STRIPE = '#cfe8f7', BLUE = '#a6d8f0', BLUE2 = '#82c2e6', BLUE3 = '#5aa2d2',
    WHITE = '#ffffff', SHADE = '#dfeaf2', GLOW = '#f2fbff', CREAM = '#f3e4c6', CREAM2 = '#dcc6a0', GOLD = '#e8c870', INKB = '#2a3a6a';
  var SOFA_FROM = 5;   // この番号からうしろの席はソファー
  var SIGN_FONT = 'italic 10px "Snell Roundhand", "Apple Chancery", "Brush Script MT", "Segoe Script", "URW Chancery L", cursive';

  function seatIndex(sx) { return Math.round((sx - V.seatX(0)) / (V.seatX(1) - V.seatX(0))); }

  function cloud(x, cx, cy, s, col, sh) {
    ell(x, cx, cy + s * 0.4, s * 1.6, s * 0.7, sh || SHADE);
    ell(x, cx - s, cy, s * 0.8, s * 0.7, col); ell(x, cx, cy - s * 0.35, s, s * 0.85, col); ell(x, cx + s, cy, s * 0.8, s * 0.7, col);
    ell(x, cx, cy + s * 0.2, s * 1.5, s * 0.55, col);
  }

  // 羽のついた白いひつじのぬいぐるみ（シンプルな形。cx,cy はからだのまんなか、s は大きさ）
  function sheep(x, cx, cy, s, flip) {
    var d = flip ? -1 : 1;
    ell(x, cx - d * s * 1.1, cy - s * 0.5, s * 0.9, s * 0.45, WHITE, d * -0.6); ell(x, cx - d * s * 1.2, cy - s * 0.2, s * 0.7, s * 0.35, '#e8f0f8', d * -0.4);   // 羽
    [[-0.6, 0.1], [0, -0.3], [0.6, 0.1], [-0.3, 0.45], [0.35, 0.45], [0, 0.1]].forEach(function (p) { ell(x, cx + p[0] * s, cy + p[1] * s, s * 0.55, s * 0.5, WHITE); });
    ell(x, cx + d * s * 0.75, cy - s * 0.55, s * 0.5, s * 0.55, '#f8eedc');           // 顔
    ell(x, cx + d * s * 0.3, cy - s * 0.75, s * 0.28, s * 0.14, '#f8eedc', d * 0.5);   // 耳
    ell(x, cx + d * s * 0.75, cy - s * 0.98, s * 0.35, s * 0.2, WHITE);                // 頭のもこもこ
    rect(x, cx + d * s * 0.62, cy - s * 0.62, 1, 1, '#4a3a3a'); rect(x, cx + d * s * 0.92, cy - s * 0.62, 1, 1, '#4a3a3a');
    rect(x, cx + d * s * 0.72, cy - s * 0.38, 2, 1, '#ffb0c0');
  }
  S.drawSheep = sheep;

  function buildBg() {
    var c = TD.mk(V.SW, V.SH), x = c.getContext('2d'), rnd = TD.rng(20261225), T = V.COUNTER_TOP;
    rect(x, 0, 0, V.SW, 100, WALL);
    // 右がわ（ソファーのほう）：水色の壁に額縁のかざり・金のランプ・モニター2枚
    rect(x, 174, 10, V.SW - 174, 90, '#cde9f7');
    [[178, 16, 26, 44], [208, 16, 22, 44]].forEach(function (f) { x.strokeStyle = '#e8f6fd'; x.lineWidth = 1; x.strokeRect(f[0] + 0.5, f[1] + 0.5, f[2], f[3]); });
    [[181, 24], [211, 24]].forEach(function (m) { rect(x, m[0], m[1], 20, 12, '#2a3448'); rect(x, m[0] + 1, m[1] + 1, 18, 10, '#5a7ab8'); rect(x, m[0] + 1, m[1] + 7, 18, 4, '#9ac8f0'); });
    [176, 206, 232].forEach(function (lx) { rect(x, lx, 20, 2, 5, GOLD); ell(x, lx + 1, 19, 2.2, 1.6, '#fff0b0'); });
    // 壁ぞいの水色の丸いソファー（背もたれ）
    ell(x, 202, 68, 30, 6, BLUE); rect(x, 172, 68, 60, 24, BLUE);
    for (var bc = 176; bc < 230; bc += 13) { ell(x, bc + 6, 72, 6, 5, '#b8e2f6'); }
    rect(x, 172, 84, 60, 8, BLUE2); rect(x, 172, 91, 60, 2, BLUE3);
    // 紺の天井と小さな星
    rect(x, 0, 0, V.SW, 10, NAVY);
    for (var k = 0; k < 26; k++) rect(x, Math.floor(rnd() * V.SW), Math.floor(rnd() * 8), 1, 1, rnd() < 0.3 ? '#fff3b0' : '#c8dcff');
    // 天井の布のドレープ（白と水色）
    for (var dx = -6, n = 0; dx < V.SW; dx += 24, n++) {
      x.fillStyle = n % 2 ? BLUE : WHITE;
      x.beginPath(); x.moveTo(dx, 9); x.quadraticCurveTo(dx + 12, 21, dx + 24, 9); x.quadraticCurveTo(dx + 12, 14, dx, 9); x.fill();
    }
    rect(x, 0, 9, V.SW, 1, WHITE);
    // 看板：雲のプレートに筆記体ふうの手描き文字（ロゴは写さず、似た雰囲気で）
    cloud(x, 64, 21, 8, WHITE, '#d4e8f6');
    ell(x, 64, 22, 34, 6.5, WHITE);
    x.save(); x.font = SIGN_FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = INKB;
    x.fillText('Dreamy chuume', 62, 22.5);
    var hx = Math.round(62 + Math.min(32, x.measureText('Dreamy chuume').width / 2) + 4); x.restore();
    rect(x, hx, 20, 2, 2, '#ff9ac0'); rect(x, hx + 3, 20, 2, 2, '#ff9ac0'); rect(x, hx, 21, 5, 2, '#ff9ac0'); rect(x, hx + 1, 23, 3, 1, '#ff9ac0'); rect(x, hx + 2, 24, 1, 1, '#ff9ac0');
    // カウンターのうしろ：水色とうすピンクのなみなみのひさし
    for (var ax = 28; ax < 166; ax += 4) { var pc = (ax / 4) % 2 ? BLUE : '#f8dce8'; rect(x, ax, 29, 4, 5, pc); ell(x, ax + 2, 34, 2, 1.6, pc); }
    rect(x, 28, 28, 138, 1, BLUE3);
    // 内がわが光るアーチの棚（3つ）
    for (var a = 0; a < 3; a++) {
      var X = 36 + a * 44, Wd = 36, top = 38;
      rect(x, X - 2, top + 8, Wd + 4, T - top - 8, BLUE); ell(x, X + Wd / 2, top + 8, Wd / 2 + 2, 10, BLUE);
      rect(x, X, top + 8, Wd, T - top - 8, '#f4fbff'); ell(x, X + Wd / 2, top + 8, Wd / 2, 9, '#f4fbff');
      var g = x.createLinearGradient(0, top, 0, T);
      g.addColorStop(0, GLOW); g.addColorStop(1, '#d4eefb');
      x.fillStyle = g; x.fillRect(X + 2, top + 8, Wd - 4, T - top - 8);
      x.beginPath(); x.ellipse(X + Wd / 2, top + 8, Wd / 2 - 2, 7.5, 0, Math.PI, 0); x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 1;   // 光るふち
      x.beginPath(); x.moveTo(X + 1.5, T); x.lineTo(X + 1.5, top + 8); x.ellipse(X + Wd / 2, top + 8, Wd / 2 - 1.5, 8, 0, Math.PI, 0); x.lineTo(X + Wd - 1.5, T); x.stroke();
      [53, 65].forEach(function (sy) { rect(x, X + 2, sy, Wd - 4, 1, WHITE); rect(x, X + 2, sy + 1, Wd - 4, 1, '#c8e4f4'); });
      // 棚の小物とボトル
      if (a === 1) { rect(x, X + 12, 47, 2, 6, '#c8d8ec'); rect(x, X + 16, 47, 2, 6, '#c8d8ec'); rect(x, X + 20, 47, 2, 6, '#c8d8ec'); rect(x, X + 13, 59, 10, 6, '#f8f0e0'); }
      else { rect(x, X + 6, 49, 8, 4, a ? '#ffb8d0' : BLUE3); rect(x, X + 20, 48, 3, 5, '#c8a0e8'); rect(x, X + 8, 60, 9, 5, a ? BLUE2 : '#ffc8dc'); rect(x, X + 22, 61, 6, 4, WHITE); }
    }
    // 棚の上の左右：雲にのった羽つきのひつじ
    cloud(x, 28, 38, 6, WHITE); sheep(x, 28, 33, 6, false);
    cloud(x, 168, 38, 6, WHITE); sheep(x, 168, 33, 6, true);
    // 奥のドア（スタッフ用）：白と金
    rect(x, 235, 30, 24, T - 30, CREAM2); rect(x, 237, 32, 20, T - 32, WHITE);
    rect(x, 239, 36, 16, 14, SHADE); rect(x, 239, 54, 16, 20, SHADE);
    rect(x, 240, 37, 14, 12, WHITE); rect(x, 240, 55, 14, 18, WHITE);
    rect(x, 254, 56, 2, 3, GOLD); rect(x, 241, 38, 12, 1, GOLD);
    // ふんわり明るく
    var lg = x.createLinearGradient(0, 10, 0, T);
    lg.addColorStop(0, 'rgba(255,255,255,0.15)'); lg.addColorStop(1, 'rgba(90,150,210,0.08)');
    x.fillStyle = lg; x.fillRect(0, 10, V.SW, T - 10);
    // 白い床。カウンターのまわりだけ紺のカーペット
    rect(x, 0, 100, V.SW, V.SH - 100, '#eef4f8');
    for (var fy = 106; fy < V.SH; fy += 8) rect(x, 0, fy, V.SW, 1, '#e0e8ee');
    x.fillStyle = NAVY; x.beginPath(); x.moveTo(0, 100); x.lineTo(176, 100); x.quadraticCurveTo(196, 116, 150, V.SH); x.lineTo(0, V.SH); x.closePath(); x.fill();
    for (var q = 0; q < 14; q++) rect(x, Math.floor(rnd() * 150), 102 + Math.floor(rnd() * 28), 1, 1, rnd() < 0.5 ? '#9ab8f0' : '#e8f0ff');
    var fg = x.createLinearGradient(0, 100, 0, V.SH);
    fg.addColorStop(0, 'rgba(0,0,20,0.18)'); fg.addColorStop(1, 'rgba(120,170,255,0.04)');
    x.fillStyle = fg; x.fillRect(0, 100, V.SW, V.SH - 100);
    return c;
  }

  // カウンター（左）と白い丸テーブル（右）。お客さんより奥、奥のキャストさんより手前
  function buildCounter() {
    var c = TD.mk(V.SW, V.SH), x = c.getContext('2d'), T = V.COUNTER_TOP, R = 170;
    // 水色のたて板のカウンターに、白い大理石ふうの丸い天板
    rect(x, 24, T + 3, R - 24, 19, BLUE);
    for (var px = 26; px < R; px += 3) rect(x, px, T + 4, 1, 17, BLUE2);
    rect(x, 24, T + 20, R - 24, 2, BLUE3);
    ell(x, R, T + 12, 4, 10, BLUE); ell(x, R, T + 12, 2, 9, BLUE2);
    rect(x, 22, T, R - 20, 3, WHITE); ell(x, R + 1, T + 1.5, 4, 1.8, WHITE);
    for (var v = 0; v < 9; v++) { var vx = 30 + v * 16; rect(x, vx, T + 1, 5, 1, '#e4e8ee'); rect(x, vx + 4, T, 3, 1, '#eceff4'); }   // 大理石のすじ
    rect(x, 22, T + 3, R - 20, 1, '#d8e0e8');
    // 白い丸テーブル（ソファー席の前）
    for (var i = SOFA_FROM; i < V.SEATS; i++) {
      var tx = V.seatX(i);
      rect(x, tx - 1, T + 9, 2, 12, SHADE); ell(x, tx, T + 21, 5, 1.6, SHADE);
      ell(x, tx, T + 8, 10, 3, SHADE); ell(x, tx, T + 7, 10, 2.6, WHITE);
      rect(x, tx - 4, T + 3, 3, 4, i % 2 ? '#ffd0e0' : BLUE2); rect(x, tx + 2, T + 4, 2, 3, i % 2 ? BLUE2 : '#ffd0e0');
    }
    return c;
  }
  V.partyXDreamy = function (i) { return 28 + i * 6; };   // 空きびんはカウンターの左はしから並べる

  // ---- 席：カウンターは白いもこもこの背の高いいす（座面は水色）、右3席は水色の小さい丸いす ----
  function fluffy(x, cx, cy, w, h) {
    rect(x, cx - w / 2, cy, w, h, WHITE);
    for (var b = -w / 2 + 1; b <= w / 2 - 1; b += 3) ell(x, cx + b, cy, 1.8, 1.6, WHITE);
    rect(x, cx - w / 2, cy + h - 1, w, 1, SHADE);
  }
  function pouf(x, sx, front) {
    var top = V.SEAT + 1;
    if (!front) { rect(x, sx - 8, top, 16, 14, BLUE2); ell(x, sx, top + 14, 8, 2.4, BLUE3); ell(x, sx, top, 8, 2.6, BLUE); ell(x, sx - 2, top - 0.5, 4, 1, '#c4e6f6'); }
    else { rect(x, sx - 8, top + 4, 16, 10, BLUE2); rect(x, sx - 8, top + 4, 16, 1, BLUE); ell(x, sx, top + 14, 8, 2.4, BLUE3); }
  }
  function stoolLegs(x, sx) {
    if (seatIndex(sx) >= SOFA_FROM) return;
    rect(x, sx - 1, V.SEAT + 6, 2, V.FLOOR - V.SEAT - 8, '#e8eef4'); rect(x, sx, V.SEAT + 6, 1, V.FLOOR - V.SEAT - 8, '#ffffff');
    ell(x, sx, 116, 5, 1.4, '#d8e2ec');
    ell(x, sx, V.FLOOR - 2, 6, 1.8, '#c8d4e0');
  }
  function stoolSeat(x, sx) {
    if (seatIndex(sx) >= SOFA_FROM) { pouf(x, sx, false); return; }
    fluffy(x, sx, V.SEAT + 1, 18, 5);                // もこもこのスカート
    fluffy(x, sx, V.SEAT - 6, 18, 6);                // 低いもこもこの背もたれ（だれもすわっていなくても見える）
    ell(x, sx, V.SEAT + 1, 10, 3.4, BLUE2);
    ell(x, sx, V.SEAT, 10, 3, BLUE);
    ell(x, sx - 2, V.SEAT - 0.6, 5.5, 1.4, '#c4e6f6');
  }
  function stoolBack(x, sx) {
    if (seatIndex(sx) >= SOFA_FROM) { pouf(x, sx, true); return; }
    fluffy(x, sx, V.SEAT - 6, 18, 6);                // 低いもこもこの背もたれ（お客さんの腰をかくす）
  }

  // チェキの背景：チェキスポット（白い花のアーチ・三日月のライト・ストライプの背もたれのベンチ・引き出しの白い台・ひつじ）
  function chekiBg(x, X, Y, Wd, H, t) {
    x.save(); x.beginPath(); x.rect(X, Y, Wd, H); x.clip();
    var g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, '#d8eefb'); g.addColorStop(1, '#bfe2f6');
    x.fillStyle = g; x.fillRect(X, Y, Wd, H);
    var cx = X + Wd / 2, ar = Wd * 0.42, ay = Y + H * 0.36;
    // アーチ（内がわは明るい水色）
    x.fillStyle = '#eaf7fe'; x.beginPath(); x.moveTo(cx - ar, Y + H); x.lineTo(cx - ar, ay); x.ellipse(cx, ay, ar, ar * 0.75, 0, Math.PI, 0); x.lineTo(cx + ar, Y + H); x.fill();
    x.strokeStyle = '#ffffff'; x.lineWidth = 5; x.stroke();
    // 白い花とドライフラワー（アーチのまわり）
    for (var k = 0; k <= 16; k++) {
      var an = Math.PI + Math.PI * k / 16, fx = cx + Math.cos(an) * (ar + 6), fy = ay + Math.sin(an) * (ar * 0.75 + 6);
      ell(x, fx, fy, 7, 6, k % 3 ? '#fffdf6' : '#f2e6c8'); ell(x, fx + 3, fy - 3, 3, 5, '#eadcb8', 0.6);
    }
    for (var s2 = 0; s2 < 6; s2++) { ell(x, cx - ar - 4, ay + 10 + s2 * 14, 6, 5, s2 % 2 ? '#fffdf6' : '#f2e6c8'); ell(x, cx + ar + 4, ay + 10 + s2 * 14, 6, 5, s2 % 2 ? '#f2e6c8' : '#fffdf6'); }
    // 三日月のライト
    var mg = x.createRadialGradient(cx - 6, ay - 10, 2, cx - 6, ay - 10, 26); mg.addColorStop(0, 'rgba(255,246,200,0.8)'); mg.addColorStop(1, 'rgba(255,246,200,0)');
    x.fillStyle = mg; x.fillRect(cx - 34, ay - 40, 56, 56);
    x.save(); x.fillStyle = '#fff1a8'; x.beginPath(); x.arc(cx - 6, ay - 10, 10, 0, Math.PI * 2); x.fill();
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(cx - 1, ay - 14, 9, 0, Math.PI * 2); x.fill(); x.restore();
    x.fillStyle = '#fff1a8'; x.save(); x.globalCompositeOperation = 'destination-over'; x.restore();
    // ベンチ：ストライプの背もたれ・水色の座面・引き出しの白い台
    var by = Y + H * 0.66, bw = ar * 2 - 8;
    for (var st = 0; st < bw; st += 6) { x.fillStyle = (st / 6) % 2 ? '#ffffff' : '#a6d8f0'; x.fillRect(cx - bw / 2 + st, by - 22, 6, 22); }
    x.fillStyle = '#82c2e6'; x.fillRect(cx - bw / 2 - 4, by, bw + 8, 8);
    x.fillStyle = '#ffffff'; x.fillRect(cx - bw / 2 - 6, by + 8, bw + 12, H);
    for (var d = 0; d < 4; d++) { var dx = cx - bw / 2 + d * (bw / 4) + 3; x.strokeStyle = '#d8e2ea'; x.lineWidth = 1; x.strokeRect(dx, by + 13, bw / 4 - 6, 10); x.fillStyle = '#e8c870'; x.fillRect(dx + bw / 8 - 4, by + 17, 3, 2); }
    // ひつじ（左に小さく2ひき・右に大きく1ぴき）
    sheep(x, cx - bw / 2 + 14, by - 6, 8, false); sheep(x, cx - bw / 2 + 30, by - 6, 8, true);
    sheep(x, cx + bw / 2 - 16, by - 9, 12, true);
    x.restore();
  }

  // 入口のドア：白い花でかこんだ白と金のドア
  function drawDoor(x, open) {
    var X = 1, Y = 40, Wd = 21, Hh = V.FLOOR - 40;
    rect(x, X - 1, Y - 2, Wd + 2, Hh + 2, CREAM2);
    if (open > 0.05) {
      rect(x, X, Y, Wd, Hh, '#141c3a');
      rect(x, X + 3, Y + 12, 2, 2, '#fff3b0'); rect(x, X + 13, Y + 20, 2, 2, '#c8dcff'); rect(x, X + 8, Y + 30, 1, 1, '#ffffff');
      rect(x, X, Y + Hh - 8, Wd, 8, '#1e2a50');
      var dw = Math.round(Wd * (1 - open));
      if (dw > 0) { rect(x, X, Y, dw, Hh, WHITE); rect(x, X + dw - 1, Y, 1, Hh, CREAM2); }
    } else {
      rect(x, X, Y, Wd, Hh, WHITE);
      rect(x, X + 3, Y + 6, Wd - 6, 28, CREAM2); rect(x, X + 4, Y + 7, Wd - 8, 26, '#fbfdff');
      ell(x, X + Wd / 2, Y + 8, Wd / 2 - 4, 4, '#fbfdff');
      rect(x, X + 3, Y + 38, Wd - 6, Hh - 44, CREAM2); rect(x, X + 4, Y + 39, Wd - 8, Hh - 46, '#fbfdff');
      rect(x, X + Wd - 5, Y + 44, 2, 6, GOLD);
      rect(x, X + 5, Y + 36, Wd - 10, 1, GOLD);
    }
    // まわりの白い花
    for (var f = 0; f < 12; f++) {
      var fx = f < 6 ? X - 1 + (f % 2) * 2 : X + Wd - 1 - (f % 2) * 2, fy = Y - 2 + (f % 6) * 10 + (f % 2) * 4;
      ell(x, fx, fy, 2.2, 2, WHITE); rect(x, fx - 0.5, fy - 0.5, 1, 1, '#f6e8b0');
    }
    for (var g = 0; g < 6; g++) { ell(x, X + 1 + g * 4, Y - 3 + (g % 2), 2.4, 2, WHITE); rect(x, X + 1 + g * 4, Y - 3, 1, 1, '#f6e8b0'); }
  }

  // 三日月のライト（シャンデリアのかわり）
  var moonImg = null;
  function moon() {
    if (moonImg) return moonImg;
    var c = TD.mk(12, 12), x = c.getContext('2d');
    ell(x, 6, 6, 5, 5, '#fff3b0'); x.globalCompositeOperation = 'destination-out'; ell(x, 8.5, 4.5, 4.4, 4.4, '#000'); x.globalCompositeOperation = 'source-over';
    return (moonImg = c);
  }
  function drawMoonLight(x, cx, t) {
    if (cx === 110) cx = 126;   // 看板の文字にかからないように
    var sw = Math.round(Math.sin(t * 1.2 + cx) * 0.6);
    rect(x, cx, 9, 1, 9, '#c8d4e8');
    var rg = x.createRadialGradient(cx + sw, 22, 1, cx + sw, 22, 14);
    rg.addColorStop(0, 'rgba(255,246,200,0.45)'); rg.addColorStop(1, 'rgba(255,246,200,0)');
    x.fillStyle = rg; x.fillRect(cx - 16, 8, 32, 30);
    x.drawImage(moon(), cx - 6 + sw, 16);
  }
  // テレビのかわり：天井からさがる雲と星
  function drawCloudMobile(x, t) {
    var X = 211, sw = Math.round(Math.sin(t * 0.9) * 0.8);
    rect(x, X - 6, 9, 1, 6, '#c8d4e8'); rect(x, X + 6, 9, 1, 9, '#c8d4e8');
    cloud(x, X - 6 + sw, 17, 4, WHITE);
    var on = Math.floor(t * 2) % 2;
    poly(x, [X + 6 + sw, 17, X + 7.5 + sw, 20, X + 10.5 + sw, 20.5, X + 8 + sw, 22.5, X + 9 + sw, 25.5, X + 6 + sw, 24, X + 3 + sw, 25.5, X + 4 + sw, 22.5, X + 1.5 + sw, 20.5, X + 4.5 + sw, 20], on ? '#fff3b0' : GOLD);
  }

  // ---- 架空のキャストさん（お店の制服：水色と白のストライプ・パフスリーブ・胸の編み上げ・何段ものフリル・白いエプロン） ----
  // 髪型・髪色・顔は資料の人に似せず、ここで考えたもの。名前は出さない
  var INK = '#2a1a1e', SK = '#fbe0d0';
  function drawDreamyCast(x, c, o) {
    var cx = 9, hy = 8, step = o.step || 0;
    var lf = step > 0 ? 1 : 0, rf = step < 0 ? 1 : 0;
    // うしろ髪
    if (c.style === 'long') ell(x, cx, hy + 6, 6.2, 8, c.hair);
    if (c.style === 'twin') { ell(x, cx - 6.5, hy + 6, 2.2, 6.5, c.hair); ell(x, cx + 6.5, hy + 6, 2.2, 6.5, c.hair); }
    if (c.style === 'half') ell(x, cx, hy + 4, 5.8, 6, c.hair);
    // 足（白いハイソックス）
    rect(x, 6, 22, 2, 5 - lf, WHITE); rect(x, 10, 22, 2, 5 - rf, WHITE);
    rect(x, 5.5, 27 - lf, 3, 2, '#e8eef6'); rect(x, 9.5, 27 - rf, 3, 2, '#e8eef6');
    // 何段ものフリルのスカート（水色と灰色）
    poly(x, [5, 16, 13, 16, 16, 23, 2, 23], BLUE);
    rect(x, 2.5, 18.5, 13, 1, '#b8c4d0'); rect(x, 2, 20.5, 14, 1, WHITE); rect(x, 2, 22.5, 14, 1, '#b8c4d0');
    // 白いエプロン
    poly(x, [6.5, 16, 11.5, 16, 12.5, 22, 5.5, 22], WHITE); rect(x, 5.5, 21.5, 7, 1, SHADE);
    // ストライプの身ごろと胸の編み上げ
    rect(x, 5, 12.5, 8, 4, WHITE); rect(x, 6, 12.5, 1, 4, BLUE); rect(x, 8.5, 12.5, 1, 4, BLUE); rect(x, 11, 12.5, 1, 4, BLUE);
    rect(x, 7.5, 13, 3, 3, BLUE2); rect(x, 8, 13.5, 2, 0.6, WHITE); rect(x, 8, 14.8, 2, 0.6, WHITE);
    // パフスリーブと腕
    ell(x, 4.3, 13.6, 2.2, 1.8, WHITE); ell(x, 13.7, 13.6, 2.2, 1.8, WHITE);
    rect(x, 3, 14.5, 1.6, 5, SK); rect(x, 13.4, 14.5, 1.6, 5, SK);
    ell(x, 3.8, 19.5, 1.5, 1, WHITE); ell(x, 14.2, 19.5, 1.5, 1, WHITE);   // 手首のフリル
    // 首もとのリボンとポンポン
    rect(x, 8, 11, 2, 2, SK);
    poly(x, [6.8, 11.5, 9, 12.5, 6.8, 13.5], BLUE3); poly(x, [11.2, 11.5, 9, 12.5, 11.2, 13.5], BLUE3);
    ell(x, 9, 12.5, 0.9, 0.9, WHITE);
    // 頭
    ell(x, cx, hy, 5.2, 5, SK);
    ell(x, cx, hy - 2.6, 5.6, 3.4, c.hair);
    if (c.bang === 'blunt') rect(x, 4, hy - 2.5, 10, 2, c.hair);
    else if (c.bang === 'side') poly(x, [4, hy - 2, 14, hy - 3, 13, hy, 10, hy - 1.5, 5, hy + 0.5], c.hair);
    else poly(x, [4, hy - 2, 14, hy - 2, 13, hy + 0.5, 9, hy - 1, 5, hy + 0.5], c.hair);
    var side = c.style === 'bob' ? 6 : (c.style === 'buns' ? 4 : 8);
    rect(x, 3.5, hy - 1, 2, side, c.hair); rect(x, 12.5, hy - 1, 2, side, c.hair);
    if (c.style === 'bob') { rect(x, 3, hy + 4, 3, 1.5, c.hair); rect(x, 12, hy + 4, 3, 1.5, c.hair); }
    if (c.style === 'buns') { ell(x, cx - 4.5, hy - 5, 2.4, 2.2, c.hair); ell(x, cx + 4.5, hy - 5, 2.4, 2.2, c.hair); }
    if (c.style === 'twin') { ell(x, cx - 5.6, hy - 2.5, 1.4, 1.4, WHITE); ell(x, cx + 5.6, hy - 2.5, 1.4, 1.4, WHITE); }   // もこもこの髪かざり
    // 髪かざり（水色のリボン・白いもこもこ）
    if (c.acc === 'ribbon') { poly(x, [cx + 1, hy - 6.5, cx + 4, hy - 8, cx + 4, hy - 5], BLUE3); poly(x, [cx + 7, hy - 6.5, cx + 4, hy - 8, cx + 4, hy - 5], BLUE3); }
    else if (c.acc === 'fluff') { ell(x, cx - 3.5, hy - 5.5, 1.8, 1.6, WHITE); ell(x, cx + 3.5, hy - 5.5, 1.8, 1.6, WHITE); }
    else if (c.acc === 'head') { rect(x, cx - 5, hy - 5.5, 10, 1.2, WHITE); ell(x, cx, hy - 6, 1.6, 1.2, BLUE2); }
    var f = o.face || 'idle';
    if (f === 'joy' || f === 'blink') { rect(x, 6, hy + 1, 2, 1, INK); rect(x, 10, hy + 1, 2, 1, INK); }
    else { rect(x, 6.5, hy, 1, 2, INK); rect(x, 10.5, hy, 1, 2, INK); }
    rect(x, 5, hy + 2.5, 1, 1, '#ff9fb0'); rect(x, 12, hy + 2.5, 1, 1, '#ff9fb0');
    rect(x, 8.5, hy + 3, 1, 1, '#c84a5a');
  }
  // 左（カウンターのうしろ）に3人、右（ソファーのうしろ）に2人。zone は奥で立つ位置の範囲
  var DREAMY_CASTS = [
    { draw: drawDreamyCast, hair: '#6a4430', style: 'long', bang: 'side', acc: 'ribbon', zone: [70, 160] },   // 茶色のロング・流し前髪
    { draw: drawDreamyCast, hair: '#2a2228', style: 'twin', bang: 'blunt', acc: 'fluff', zone: [70, 160] },   // 黒のツインテール
    { draw: drawDreamyCast, hair: '#e6c8a8', style: 'bob', bang: 'normal', acc: 'head', zone: [70, 160] },    // ミルクベージュのボブ
    { draw: drawDreamyCast, hair: '#9a8aa8', style: 'half', bang: 'normal', acc: 'ribbon', zone: [180, 222] }, // ラベンダーアッシュのハーフアップ
    { draw: drawDreamyCast, hair: '#4a3038', style: 'buns', bang: 'blunt', acc: 'fluff', zone: [180, 222] }   // こげ茶のおだんご
  ];

  S.buildShopDreamy = function () {
    if (!TD.T || TD.T.shop !== 'dreamy') return;
    V.bg = buildBg();
    V.counter = buildCounter();
    V.stoolLegs = stoolLegs; V.stoolSeat = stoolSeat; V.stoolBack = stoolBack;
    V.drawDoor = drawDoor; V.drawChandelier = drawMoonLight; V.drawTV = drawCloudMobile; V.partyX = V.partyXDreamy;
    V.CAL = { x: 188, y: 37, band: '#5aa2d2', page: '#ffffff', ink: '#2a3a5a', ring: '#8aa8c8' };   // 壁のカレンダー（額の下）
    S.chekiBg = chekiBg;
    // 内勤さん（黒服）はそのまま入れて、架空のキャストさん5人と出入りする
    var naikin = S.CASTS.filter(function (c) { return c.style === 'suit'; });
    S.CASTS = DREAMY_CASTS.concat(naikin);
  };
})();
