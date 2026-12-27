// cook.js : 調理画面（タスクごとのミニゲーム）
(function () {
  'use strict';
  var TD = window.TD, S = TD.S;
  var K = (TD.K = {});
  var C = null; // 設定（game.js の CFG）
  K.setConfig = function (cfg) { C = cfg; };

  var FONT = '"DotGothic16","Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP","IPAGothic",sans-serif';
  K.FONT = FONT;
  var PI = Math.PI;

  // ---------------- 描く道具 ----------------
  function rr(x, a, b, w, h, r, fill, stroke, lw) {
    x.beginPath();
    x.moveTo(a + r, b); x.lineTo(a + w - r, b); x.quadraticCurveTo(a + w, b, a + w, b + r);
    x.lineTo(a + w, b + h - r); x.quadraticCurveTo(a + w, b + h, a + w - r, b + h);
    x.lineTo(a + r, b + h); x.quadraticCurveTo(a, b + h, a, b + h - r);
    x.lineTo(a, b + r); x.quadraticCurveTo(a, b, a + r, b); x.closePath();
    if (fill) { x.fillStyle = fill; x.fill(); }
    if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw || 1.5; x.stroke(); }
  }
  // どりちゅみの水色の画面では、暗い背景むけの明るい文字色を、こい紺などに読みかえる（ふちどりのある文字はそのまま）
  var LIGHT_MAP = { '#ffffff': '#1c2a5c', '#fff': '#1c2a5c', '#e8dcef': '#2a3a6a', '#d8c8e8': '#2a3a6a', '#ffc2d6': '#2a4a80', '#c8b8d8': '#3a4a7a', '#ffe07a': '#b06a00', '#9ae8ff': '#1a6aa8', '#bfe4f6': '#2a4a80', '#e8d8f0': '#2a3a6a', '#d8c8f0': '#2a3a6a', '#ffd8e8': '#2a4a80' };
  function text(x, s, a, b, size, col, align, base, outline) {
    if (K.uiLight && !outline && LIGHT_MAP[col]) col = LIGHT_MAP[col];
    x.font = size + 'px ' + FONT;
    x.textAlign = align || 'left'; x.textBaseline = base || 'alphabetic';
    if (outline) { x.lineWidth = Math.max(2, size / 4); x.strokeStyle = outline; x.lineJoin = 'round'; x.strokeText(s, a, b); }
    x.fillStyle = col; x.fillText(s, a, b);
  }
  function ellp(x, cx, cy, rx, ry, fill, stroke, lw) {
    x.beginPath(); x.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, PI * 2);
    if (fill) { x.fillStyle = fill; x.fill(); }
    if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw || 1.5; x.stroke(); }
  }
  function sprite(x, img, a, b, k) {
    x.imageSmoothingEnabled = false;
    x.drawImage(img, Math.round(a), Math.round(b), img.width * k, img.height * k);
  }
  K.rr = rr; K.text = text; K.ellp = ellp; K.sprite = sprite;
  function hit(r, px, py) { return r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h; }
  K.hit = hit;
  var INK = '#2a1418';

  // 提供ボタン
  function button(x, r, label, on, down) {
    var dy = down ? 2 : 0;
    if (on) rr(x, r.x + 2, r.y + 3, r.w, r.h, 7, '#a0105a');
    rr(x, r.x + (down ? 2 : 0), r.y + dy, r.w, r.h, 7, on ? '#ff4fa0' : '#5a4a6a', on ? '#ffffff' : '#8a7a9a', 2);
    var ul = K.uiLight; K.uiLight = false;
    text(x, label, r.x + r.w / 2 + (down ? 2 : 0), r.y + r.h / 2 + 1 + dy, 15, on ? '#ffffff' : '#b8a8c8', 'center', 'middle');
    K.uiLight = ul;
  }
  // たてのゲージ（zones: [[from, to, color]]）
  function gauge(x, gx, gy, gw, gh, v, max, zones, label) {
    rr(x, gx - 2, gy - 2, gw + 4, gh + 4, 4, '#1a1028', '#ffffff', 1.5);
    zones.forEach(function (z) {
      var y1 = gy + gh - gh * Math.min(1, z[1] / max), y0 = gy + gh - gh * Math.min(1, z[0] / max);
      x.fillStyle = z[2]; x.fillRect(gx, y1, gw, y0 - y1);
    });
    var vy = gy + gh - gh * Math.min(1, v / max);
    x.fillStyle = '#ffffff'; x.fillRect(gx - 4, vy - 1, gw + 8, 2.5);
    x.beginPath(); x.moveTo(gx - 5, vy - 4); x.lineTo(gx - 1, vy); x.lineTo(gx - 5, vy + 4); x.closePath(); x.fill();
    if (label) text(x, label, gx + gw / 2, gy + gh + 13, 9, '#d8c8e8', 'center');
  }
  // よこのゲージ（左が0、右がmax）。指が下から来てもかくれないように、調理画面のいちばん上に出す
  function hgauge(x, gx, gy, gw, gh, v, max, zones) {
    rr(x, gx - 2, gy - 2, gw + 4, gh + 4, 4, '#1a1028', '#ffffff', 1.5);
    zones.forEach(function (z) {
      var x0 = gx + gw * Math.min(1, z[0] / max), x1 = gx + gw * Math.min(1, z[1] / max);
      x.fillStyle = z[2]; x.fillRect(x0, gy, x1 - x0, gh);
    });
    var vx = gx + gw * Math.min(1, v / max);
    var gz = zones[zones.length - 1]; if (gz) { x.strokeStyle = '#b8ffc0'; x.lineWidth = 1.5; x.strokeRect(gx + gw * Math.min(1, gz[0] / max), gy - 1, gw * (Math.min(1, gz[1] / max) - Math.min(1, gz[0] / max)), gh + 2); }   // 大成功の帯は明るいふち
    if (v > 0) { x.fillStyle = 'rgba(255,255,255,0.14)'; x.fillRect(gx, gy, vx - gx, gh); }
    x.fillStyle = '#ffffff'; x.fillRect(vx - 1.2, gy - 4, 2.5, gh + 8);
    x.beginPath(); x.moveTo(vx - 4, gy + gh + 6); x.lineTo(vx, gy + gh + 1); x.lineTo(vx + 4, gy + gh + 6); x.closePath(); x.fill();
  }
  function zonesFor(cfg, max) {
    return [[cfg.good[0], cfg.good[1], 'rgba(255,214,90,0.55)'], [cfg.great[0], cfg.great[1], 'rgba(110,230,130,0.85)']];
  }

  // 画面のわりつけ
  function areas(B) {
    var avail = B.h - 88, mh = Math.min(avail, 236);
    var M = { x: B.x, y: B.y + 44 + Math.round((avail - mh) * 0.5), w: B.w, h: mh };
    var btn = { x: B.x + B.w - 98, y: B.y + B.h - 40, w: 92, h: 34 };
    return { M: M, btn: btn, cx: B.x + B.w / 2 };
  }
  K.areas = areas;

  // ---------------- メニュー ----------------
  var D = {};
  K.defs = D;

  // ① ビール（ならんでいるビールはまとめて注げる）
  // 注いでいるあいだは金色だけ。手をはなすと泡がわいて、そのまま提供
  function beerGrade(L) {
    var c = C.beer;
    if (L > c.great[1]) return ['fail', 'あふれた…', 1.12 - L];
    if (L >= c.great[0]) return ['great', HB ? 'シュワシュワばっちり！' : '泡もばっちり！', 1 - L];
    if (L >= c.good[0]) return ['good', 'すくなすぎ！', 0.2];
    return ['fail', '少なすぎ…', 0.16];
  }
  // ジョッキのかたむき：はじめは45度、注ぐにつれてまっすぐに
  function beerAngle(f) { return C.beer.tilt * Math.max(0, 1 - f / C.beer.upright); }
  // かたむいたジョッキの中で、量 frac のときの水面の高さ（画面のy）
  // ジョッキの右下のかどを軸にまわす（かたむけても台より下にしずまない）
  function rotPts(ox, oy, L, Rt, Bt, Tp, a) {
    var c = Math.cos(a), sn = Math.sin(a);
    return [[L, Bt], [Rt, Bt], [Rt, Tp], [L, Tp]].map(function (p) { return [ox + p[0] * c - p[1] * sn, oy + p[0] * sn + p[1] * c]; });
  }
  function areaBelow(pts, Y) {
    var out = [], n = pts.length;
    for (var i = 0; i < n; i++) {
      var A = pts[i], Bp = pts[(i + 1) % n], ia = A[1] >= Y, ib = Bp[1] >= Y;
      if (ia) out.push(A);
      if (ia !== ib) { var tt = (Y - A[1]) / (Bp[1] - A[1]); out.push([A[0] + (Bp[0] - A[0]) * tt, Y]); }
    }
    var ar = 0;
    for (var k = 0; k < out.length; k++) { var P = out[k], Q = out[(k + 1) % out.length]; ar += P[0] * Q[1] - Q[0] * P[1]; }
    return Math.abs(ar) / 2;
  }
  function levelY(pts, total, frac) {
    var ys = pts.map(function (p) { return p[1]; }), lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys);
    if (frac <= 0) return hi;
    if (frac >= 1) return lo;
    for (var i = 0; i < 30; i++) { var mid = (lo + hi) / 2; if (areaBelow(pts, mid) / total < frac) hi = mid; else lo = mid; }
    return (lo + hi) / 2;
  }
  var HB = !!(TD.T.drinks && TD.T.drinks.beer === 'ハイボール');   // どりちゅみ：ビールのかわりにハイボール（琥珀色・氷・炭酸。注ぎかたと判定はビールと同じ）
  var BEER_COL = HB ? '#f4c058' : '#f4b632';   // ハイボールはビールより少し明るい琥珀色（暗い背景との差はビール以上）
  var TUMBLER = TD.T.ui === 'dreamy';   // どりちゅみ：ビール・割りもの・ソフトドリンクは取っ手のない背の高いタンブラー（注ぎかたと判定は同じ）
  function drawMug(x, mug, f, fo, ang, pouring, srv, t) {
    ang = -ang; // 左へかたむける（左下のかどが軸）
    var ox = mug.x, oy = mug.y + mug.h, iw = mug.w - 8, ih = mug.h - 8;
    var L = 4, Rt = mug.w - 4, Bt = -4, Tp = -4 - ih;
    var pts = rotPts(ox, oy, L, Rt, Bt, Tp, ang), total = iw * ih;
    var wy = levelY(pts, total, Math.min(1, f)), fy = levelY(pts, total, Math.min(1, f + fo));
    var cx0 = mug.x + mug.w / 2;
    // 中身（水面は水平）
    x.save(); x.translate(ox, oy); x.rotate(ang);
    x.beginPath(); x.rect(L, Tp, iw, ih); x.clip();
    x.rotate(-ang); x.translate(-ox, -oy);
    x.fillStyle = 'rgba(230,246,255,0.12)'; x.fillRect(ox - 120, oy - 200, 260, 220);
    if (f > 0) { x.fillStyle = BEER_COL; x.fillRect(ox - 120, wy, 260, oy - wy + 20); }
    if (HB) {
      // 氷（中身がたまると浮かぶ）と、炭酸のシュワシュワ
      if (f > 0.25) { var iy = Math.max(mug.y + 6, wy - 4), isz = Math.max(8, mug.w * 0.32); rr(x, cx0 - isz - 1, iy, isz, isz, 2, 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0.9)', 1); rr(x, cx0 + 2, iy + isz * 0.55, isz, isz, 2, 'rgba(255,255,255,0.4)', 'rgba(255,255,255,0.9)', 1); }
      if (f > 0) { x.fillStyle = '#ffffff'; x.fillRect(ox - 120, wy - 1, 260, 1.5); }   // 水面の白い線
      if (fo > 0) { x.fillStyle = '#fffaf0'; x.fillRect(ox - 120, fy, 260, wy - fy + 1.5); for (var q = 0; q < 10; q++) ellp(x, cx0 - mug.w / 2 + 4 + ((q * 7) % (mug.w - 6)), wy - 1 - ((q * 5 + t * 40) % Math.max(2, wy - fy + 2)), 1.3, 1.3, '#e8c878'); }
      if (f > 0.03) for (var k = 0; k < 9; k++) { var by = oy - ((t * 42 + k * 19) % Math.max(1, oy - wy)); ellp(x, cx0 - mug.w / 2 + 6 + ((k * 11) % Math.max(4, mug.w - 10)), by, 1.1, 1.1, 'rgba(255,255,255,0.85)'); }
    } else {
    if (fo > 0) { x.fillStyle = '#fffaf0'; x.fillRect(ox - 120, fy, 260, wy - fy + 1.5); for (var q = 0; q < 6; q++) ellp(x, ox - 30 + q * 20, wy + 1, 9, 2, '#f2e6c8'); }
    if (f > 0.03) for (var k = 0; k < 6; k++) { var by = oy - ((t * 30 + k * 23) % Math.max(1, oy - wy)); ellp(x, cx0 - 20 + k * 8, by, 1.2, 1.2, '#ffe27a'); }
    }
    x.restore();
    // ジョッキ
    x.save(); x.translate(ox, oy); x.rotate(ang);
    var hs = mug.w / 60;
    rr(x, 0, -mug.h, mug.w, mug.h, 6, null, INK, 2.5);
    rr(x, 2, -mug.h + 2, mug.w - 4, mug.h - 4, 5, null, 'rgba(220,240,255,0.8)', 2);
    x.lineWidth = 6 * hs; x.strokeStyle = 'rgba(220,240,255,0.85)';
    var T0 = -mug.h, R0 = mug.w;
    if (TUMBLER) { x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,0.7)'; x.beginPath(); x.moveTo(6, -mug.h + 8); x.lineTo(6, -12); x.stroke(); x.restore(); }
    else {
    x.beginPath(); x.moveTo(R0, T0 + 18 * hs); x.quadraticCurveTo(R0 + 18 * hs, T0 + 22 * hs, R0 + 16 * hs, T0 + 44 * hs); x.quadraticCurveTo(R0 + 14 * hs, T0 + 62 * hs, R0, T0 + 64 * hs); x.stroke();
    x.restore();
    }
    // 泡があふれる
    if (f + fo > 1.0 && HB) {   // 炭酸があふれる（小さなつぶ）
      for (var oq = 0; oq < 8; oq++) ellp(x, mug.x + 4 + oq * (mug.w - 8) / 7, mug.y + 1 - ((oq * 3) % 5), 2, 2, 'rgba(255,255,255,0.9)', INK, 0.8);
    } else if (f + fo > 1.0) {
      var over = Math.min(0.2, f + fo - 1) * ih;
      ellp(x, cx0, mug.y + 2, mug.w / 2 + 2, 4 + over * 0.6, '#fffaf0', INK, 1.5);
      rr(x, mug.x + 3, mug.y + 2, 6, 8 + over * 1.6, 3, '#fffaf0'); rr(x, mug.x + mug.w - 12, mug.y + 2, 6, 6 + over * 2, 3, '#fffaf0');
    }
    // 流れるビール（そそぎ口はジョッキの真ん中の上）
    if (pouring) {
      var A = pts[0], Bq = pts[1], tt = (cx0 - A[0]) / ((Bq[0] - A[0]) || 1), bottom = A[1] + (Bq[1] - A[1]) * Math.max(0, Math.min(1, tt));
      var endY = f > 0.005 ? Math.min(wy, bottom) : bottom;
      x.fillStyle = BEER_COL; x.fillRect(cx0 - 2, srv.y + 46, 4, Math.max(0, endY - (srv.y + 46)));
    }
  }

  D.beer = {
    name: HB ? 'ハイボール' : 'ビール', icon: 'beer', batch: 3,
    how: function (T, grp) { return [grp && grp.length > 1 ? 'サーバー長おしで' + grp.length + 'はいいっしょに注げる' : (HB ? 'サーバーを長おしするとハイボールが出ます' : 'サーバーを長おしするとビールが出ます'), HB ? 'はなすと炭酸がシュワッとあがってそのまま提供' : 'はなすと泡があがってそのまま提供']; },
    init: function (T) { T.s = { fill: 0, foam: 0, hold: false, serve: null, ang: null }; },
    update: function (T, dt, api, grp) {
      var s = T.s;
      if (s.serve) {
        s.serve.t += dt;
        var p = Math.min(1, s.serve.t / 0.55), e = 1 - (1 - p) * (1 - p);
        s.serve.list.forEach(function (it) { it.m.s.foam = it.g[2] * e; it.m.s.ang = beerAngle(it.m.s.fill) * Math.max(0, 1 - s.serve.t / 0.2); });
        if (s.serve.t >= 0.6) {   // 泡があがりきったら提供（0.75→0.6）
          var list = s.serve.list; s.serve = null;
          list.forEach(function (it) { if (!it.m.done) api.finish(it.m, it.g[0], it.g[1]); });
        }
        return;
      }
      if (!s.hold || !grp) return;
      var over = [];
      grp.forEach(function (m) { m.s.fill += C.beer.rate * dt; m.s.ang = beerAngle(m.s.fill); if (m.s.fill > 1.0) over.push(m); });
      if (over.length) { s.hold = false; api.pour(false); over.forEach(function (m) { api.finish(m, 'fail', 'あふれた…'); }); }
    },
    geo: function (B, n) {
      var a = areas(B), M = a.M, cx = a.cx;
      n = n || 1;
      var srv = n > 1 ? { x: cx + 42, y: M.y + 16, w: 54, h: M.h - 20 } : { x: cx + 32, y: M.y + 16, w: 62, h: M.h - 20 };
      var mw = (TUMBLER ? [46, 32, 22] : [60, 38, 26])[n - 1], mh = (TUMBLER ? [92, 70, 56] : [88, 66, 52])[n - 1], step = [0, 76, 52][n - 1];
      var left = n > 1 ? B.x + (n === 2 ? 54 : 42) : cx - 50;
      var mugs = [];
      for (var i = 0; i < n; i++) mugs.push({ x: left + i * step, y: M.y + M.h - mh - 6, w: mw, h: mh });
      return { a: a, mugs: mugs, srv: srv };
    },
    draw: function (x, T, B, t, grp) {
      grp = grp || [T];
      var g = this.geo(B, grp.length), s = T.s, srv = g.srv;
      // サーバー
      rr(x, srv.x, srv.y + 18, srv.w, srv.h - 18, 8, '#c8d0dc', INK, 2);
      rr(x, srv.x + 8, srv.y + 30, srv.w - 16, srv.h - 50, 5, '#e4eaf2');
      text(x, HB ? 'SODA' : 'BEER', srv.x + srv.w / 2, srv.y + srv.h - 10, 11, '#6a7488', 'center');
      // ビールの樽（ホースでサーバーにつながっている）
      var kg = { x: srv.x + srv.w + 4, y: srv.y + srv.h - 46, w: 28, h: 44 };
      x.strokeStyle = '#3a3036'; x.lineWidth = 3;
      x.beginPath(); x.moveTo(kg.x + kg.w / 2, kg.y - 2); x.quadraticCurveTo(kg.x + kg.w / 2, kg.y - 30, srv.x + srv.w - 2, kg.y - 34); x.stroke();
      if (HB) {   // ハイボール：樽のかわりに炭酸ガスのボンベ（水色）
        rr(x, kg.x + 3, kg.y, kg.w - 6, kg.h, 9, '#9ed0ea', INK, 2);
        text(x, 'CO2', kg.x + kg.w / 2, kg.y + kg.h / 2 + 4, 8, '#3a6a8a', 'center');
      } else {
      rr(x, kg.x, kg.y, kg.w, kg.h, 6, '#c8d0dc', INK, 2);
      x.fillStyle = '#a8b0bc'; x.fillRect(kg.x + 2, kg.y + 9, kg.w - 4, 3); x.fillRect(kg.x + 2, kg.y + kg.h - 12, kg.w - 4, 3);
      }
      x.fillStyle = 'rgba(255,255,255,0.6)'; x.fillRect(kg.x + 5, kg.y + 14, 3, kg.h - 28);
      rr(x, kg.x + kg.w / 2 - 5, kg.y - 3, 10, 6, 2, '#8a92a0', INK, 1.5);
      // そそぎ口（グラスの数だけ）
      var m0 = g.mugs[0];
      rr(x, m0.x + m0.w / 2 - 6, srv.y + 26, srv.x - (m0.x + m0.w / 2) + 12, 10, 3, '#a8b0bc', INK, 2);
      g.mugs.forEach(function (mug) { rr(x, mug.x + mug.w / 2 - 5, srv.y + 34, 10, 12, 2, '#8a92a0', INK, 2); });
      // レバー
      x.save(); x.translate(srv.x + srv.w / 2 + 8, srv.y + 22); x.rotate(s.hold ? 0.55 : -0.1);
      rr(x, -5, -24, 10, 26, 4, '#2a2228', INK, 2); rr(x, -6, -30, 12, 10, 4, '#e0607a', INK, 2);
      x.restore();
      if (!s.hold && !s.serve && grp.every(function (m) { return m.s.fill === 0; })) text(x, 'ここを長おし', srv.x + srv.w / 2, srv.y + srv.h / 2 + 10, 11, '#ff4fa0', 'center', 'middle');
      grp.forEach(function (m, i) {
        var mug = g.mugs[i], f = m.s.fill, fo = m.s.foam || 0, ang = m.s.ang == null ? beerAngle(f) : m.s.ang;
        drawMug(x, mug, f, fo, ang, s.hold, srv, t);
      });
      text(x, 'はなすと提供', B.x + B.w - 10, g.a.btn.y + 20, 11, '#d8c8e8', 'right', 'middle');
    },
    down: function (T, px, py, api, B, grp) {
      grp = grp || [T];
      if (T.s.serve) return;
      var g = this.geo(B, grp.length);
      if (hit({ x: g.srv.x - 6, y: g.srv.y - 14, w: g.srv.w + 50, h: g.srv.h + 14 }, px, py)) { T.s.hold = true; api.pour(true, 'beer'); }
    },
    up: function (T, api, grp) {
      var s = T.s;
      if (!s.hold) return;
      s.hold = false; api.pour(false);
      grp = grp || [T];
      var list = grp.filter(function (m) { return m.s.fill >= C.beer.minPour; }).map(function (m) { return { m: m, g: beerGrade(m.s.fill) }; });
      if (!list.length) return;
      s.serve = { t: 0, list: list };
      api.sfx('clink');
    }
  };

  // ② レモンサワー ⑦ 緑ハイ ⑧ ウーロンハイ（同じしくみ）
  function sour(id, name, icon, aName, bName, aCol, bCol) {
    return {
      name: name, icon: icon,
      how: function (T) { return [aName.join('') + 'と' + bName.join('') + 'を ' + (T.kosa ? '1:2（濃いめ）' : '1:3') + ' で注ぐ', '9わり以上で手をはなすと提供。なみなみは入れすぎ']; },
      init: function (T) { T.s = { a: 0, b: 0, hold: null }; },
      target: function (T) { return T.kosa ? 1 / 3 : 1 / 4; },
      update: function (T, dt, api) {
        var s = T.s;
        if (!s.hold) return;
        s[s.hold] += (s.hold === 'b' && C.sour.rateB ? C.sour.rateB : C.sour.rate) * dt;   // 割り物（多く入れるほう）は少し速い
        if (s.a + s.b > 1) { s.hold = null; api.pour(false); api.finish(T, 'fail', 'あふれた…'); }
      },
      judge: function (T, api) {
        var s = T.s, tot = s.a + s.b, r = s.a / Math.max(0.001, tot), tg = this.target(T), d = Math.abs(r - tg), c = C.sour;
        var full = tot >= c.full;
        if (d <= c.great) api.finish(T, full ? 'good' : 'great', full ? 'いれすぎ！' : (T.kosa ? '濃いめ、ばっちり！' : 'わりあい、ばっちり！'));
        else if (d <= c.good) api.finish(T, 'good', full ? 'いれすぎ！' : (r < tg ? 'ちょっとうすい' : 'ちょっとこい'));
        else api.finish(T, 'fail', r < tg ? 'うすい…' : 'こい…');
      },
      geo: function (B) {
        var a = areas(B), M = a.M, cx = a.cx;
        var gh = Math.min(104, M.h - 60);
        return {
          a: a, A: { x: cx - 100, y: M.y + 2, w: 78, h: 42 }, B: { x: cx + 22, y: M.y + 2, w: 78, h: 42 },
          glass: { cx: cx, top: M.y + M.h - 4 - gh, bot: M.y + M.h - 4, tw: TUMBLER ? 54 : 70, bw: TUMBLER ? 46 : 56 }
        };
      },
      draw: function (x, T, B, t) {
        var g = this.geo(B), s = T.s, G = g.glass;
        function box(r, lines, col, on) {
          rr(x, r.x, r.y, r.w, r.h, 6, on ? '#fff6d8' : '#f2ece4', INK, 2);
          rr(x, r.x + 4, r.y + 4, 10, r.h - 8, 3, col, INK, 1);
          lines.forEach(function (l, i) { text(x, l, r.x + 16 + (r.w - 16) / 2, r.y + (lines.length > 1 ? 14 : 21) + i * 14, l.length > 5 ? 10 : 12, INK, 'center', 'middle'); });
          rr(x, r.x + r.w / 2 - 5, r.y + r.h, 10, 10, 2, '#8a92a0', INK, 1.5);
        }
        box(g.A, aName, aCol, s.hold === 'a');
        box(g.B, bName, bCol, s.hold === 'b');
        // グラス
        var H = G.bot - G.top;
        function wAt(y) { var p = (y - G.top) / H; return G.tw + (G.bw - G.tw) * p; }
        x.save();
        x.beginPath(); x.moveTo(G.cx - G.tw / 2 + 3, G.top); x.lineTo(G.cx + G.tw / 2 - 3, G.top); x.lineTo(G.cx + G.bw / 2 - 3, G.bot - 3); x.lineTo(G.cx - G.bw / 2 + 3, G.bot - 3); x.closePath(); x.clip();
        var ih = H - 3, ya = G.bot - 3 - Math.min(1, s.a) * ih, yb = Math.max(G.top, ya - s.b * ih);
        x.fillStyle = 'rgba(230,246,255,0.25)'; x.fillRect(G.cx - 50, G.top, 100, H);
        x.fillStyle = aCol; x.fillRect(G.cx - 50, ya, 100, G.bot - ya);
        x.fillStyle = bCol; x.fillRect(G.cx - 50, yb, 100, ya - yb);
        if (s.a > 0 && s.b > 0) { var gg = x.createLinearGradient(0, ya - 6, 0, ya + 6); gg.addColorStop(0, bCol); gg.addColorStop(1, aCol); x.fillStyle = gg; x.fillRect(G.cx - 50, ya - 6, 100, 12); }
        if (TUMBLER && s.a + s.b > 0) { x.fillStyle = '#ffffff'; x.fillRect(G.cx - 50, yb - 0.5, 100, 1.5); if (s.a > 0 && s.b > 0) { x.globalAlpha = 0.6; x.fillRect(G.cx - 50, ya - 0.5, 100, 1); x.globalAlpha = 1; } }   // どりちゅみ：水面に白い線（色のこいお酒でも量が見えるように）
        // 泡と氷
        for (var k = 0; k < 7; k++) { var by = G.bot - 6 - ((t * 24 + k * 17) % Math.max(1, (s.a + s.b) * ih)); if (s.a + s.b > 0.05) ellp(x, G.cx - 24 + k * 8, by, 1.3, 1.3, 'rgba(255,255,255,0.8)'); }
        rr(x, G.cx - 16, G.top + 10, 14, 14, 3, 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0.8)', 1);
        rr(x, G.cx + 2, G.top + 18, 14, 14, 3, 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0.8)', 1);
        x.restore();
        x.strokeStyle = INK; x.lineWidth = 2.5;
        x.beginPath(); x.moveTo(G.cx - G.tw / 2, G.top); x.lineTo(G.cx - G.bw / 2, G.bot); x.lineTo(G.cx + G.bw / 2, G.bot); x.lineTo(G.cx + G.tw / 2, G.top); x.stroke();
        // 注いでいる線
        if (s.hold) {
          var fromX = s.hold === 'a' ? g.A.x + g.A.w / 2 : g.B.x + g.B.w / 2, fy = g.A.y + g.A.h + 10;
          x.strokeStyle = s.hold === 'a' ? aCol : bCol; x.lineWidth = 4;
          x.beginPath(); x.moveTo(fromX, fy); x.quadraticCurveTo(fromX, yb, G.cx + (s.hold === 'a' ? -8 : 8), yb); x.stroke();
        }
        // わりあいのバッジ（左下に大きく）
        if (T.kosa) { rr(x, B.x + 6, g.a.btn.y - 2, 116, 36, 8, '#e0242c', '#ffffff', 2.5); text(x, '濃いめ', B.x + 32, g.a.btn.y + 17, 13, '#ffffff', 'center', 'middle'); text(x, '1:2', B.x + 88, g.a.btn.y + 17, 24, '#ffffff', 'center', 'middle'); }
        else { rr(x, B.x + 6, g.a.btn.y - 2, 76, 36, 8, '#2a7ad8', '#ffffff', 2.5); text(x, '1:3', B.x + 44, g.a.btn.y + 17, 24, '#ffffff', 'center', 'middle'); }
        text(x, '9わり以上ではなすと提供', B.x + B.w - 8, g.a.btn.y + 22, 10, '#d8c8e8', 'right', 'middle');
      },
      down: function (T, px, py, api, B) {
        var g = this.geo(B), k = null;
        if (hit({ x: g.A.x - 4, y: g.A.y - 4, w: g.A.w + 8, h: g.A.h + 20 }, px, py)) k = 'a';
        else if (hit({ x: g.B.x - 4, y: g.B.y - 4, w: g.B.w + 8, h: g.B.h + 20 }, px, py)) k = 'b';
        if (k) {
          T.s.hold = k; api.pour(true, 'sour');
          T.s[k] += C.sour.tapMin;
          if (T.s.a + T.s.b > 1) { T.s.hold = null; api.pour(false); api.finish(T, 'fail', 'あふれた…'); }
        }
      },
      up: function (T, api) {
        if (!T.s.hold) return;
        T.s.hold = null; api.pour(false);
        if (T.s.a + T.s.b >= C.sour.serve) this.judge(T, api);
      }
    };
  }
  D.lemon = sour('lemon', 'レモンサワー', 'lemon', ['レモン', 'サワーの素'], ['炭酸水'], '#f2dc4a', '#dff2ff');
  var DRK = TD.T.drinks || {};
  // どりちゅみ：緑ハイ → ピーチ緑茶（ピーチのお酒と緑茶）、ウーロンハイ → カシスウーロン（カシスのお酒とウーロン茶）。わりあい・判定・点数は同じ
  D.midori = DRK.midori ? sour('midori', DRK.midori, 'midori', ['ピーチ'], ['緑茶'], '#f6b4c4', '#8cc04a') : sour('midori', '緑ハイ', 'midori', ['しょうちゅう'], ['緑茶'], '#f2eedc', '#8cc04a');
  D.oolong = DRK.oolong ? sour('oolong', DRK.oolong, 'oolong', ['カシス'], ['ウーロン', '茶'], '#c0407a', '#b0602a') : sour('oolong', 'ウーロンハイ', 'oolong', ['しょうちゅう'], ['ウーロン', '茶'], '#f2eedc', '#b0602a');
  D.lemon.how = function (T) { return ['素と炭酸水を ' + (T.kosa ? '1:2（濃いめ）' : '1:3') + ' で注ぐ', '9わり以上で手をはなすと提供。なみなみは入れすぎ']; };

  // ③ お通し（ならんでいるお通しはまとめて盛れる）
  D.otoshi = {
    name: 'お通し', icon: 'otoshi', batch: 3,
    how: function (T, grp) { return grp && grp.length > 1 ? ['びんをタップで' + grp.length + 'まいいっしょに盛れる', '5はいずつ盛ったら「提供する」'] : ['びんをタップするとスプーン1ぱい盛れます', '5はい盛ったら「提供する」']; },
    init: function (T) { T.s = { n: 0, fly: [] }; },
    update: function (T, dt) { var s = T.s; s.fly = s.fly.filter(function (f) { f.t += dt; return f.t < 0.35; }); },
    geo: function (B, n) {
      var a = areas(B), M = a.M, cx = a.cx;
      n = n || 1;
      var plates = [], rx = [66, 38, 27][n - 1];
      var left = n === 1 ? cx - 50 : B.x + 8 + rx;
      for (var i = 0; i < n; i++) plates.push({ cx: left + i * (rx * 2 + 6), cy: M.y + M.h - 28 - (n > 1 && i % 2 ? 16 : 0), rx: rx });
      return { a: a, plates: plates, jar: { x: cx + 40, y: M.y + M.h - 118, w: 76, h: 114 } };
    },
    draw: function (x, T, B, t, grp) {
      grp = grp || [T];
      var g = this.geo(B, grp.length), s = T.s, J = g.jar;
      var spots = [[0, -4], [-24, 2], [24, 2], [-12, -14], [12, -14], [0, -26], [-34, -10], [34, -10], [-20, -30], [20, -30], [0, 8], [0, -40]];
      grp.forEach(function (m, pi) {
        var P = g.plates[pi], k = P.rx / 66;
        ellp(x, P.cx, P.cy + 5 * k + 2, P.rx + 2, 15 * Math.max(0.7, k), 'rgba(0,0,0,0.25)');
        ellp(x, P.cx, P.cy, P.rx, 18 * Math.max(0.7, k), '#f8f6f0', INK, 2.5);
        ellp(x, P.cx, P.cy - 2, P.rx * 0.7, 11 * Math.max(0.7, k), '#e8e4dc');
        var landed = m.s.n - s.fly.filter(function (f) { return f.p === pi; }).length;
        for (var i = 0; i < Math.min(landed, spots.length); i++) snack(x, P.cx + spots[i][0] * k * 1.15, P.cy + spots[i][1] * Math.max(0.75, k) - 2, i + pi * 5, Math.max(0.75, k) * 1.45);
      });
      // びん（赤いふた）
      rr(x, J.x, J.y + 14, J.w, J.h - 14, 12, 'rgba(225,240,250,0.4)', INK, 2.5);
      x.save(); x.beginPath(); x.rect(J.x + 3, J.y + 26, J.w - 6, J.h - 29); x.clip();
      for (var k2 = 0; k2 < 34; k2++) pasta(x, J.x + 9 + (k2 * 17) % (J.w - 14), J.y + J.h - 8 - Math.floor(k2 / 4.5) * 10, 0, k2 * 5, 0.9);
      x.restore();
      x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(J.x + 6, J.y + 22, 4, J.h - 34);
      rr(x, J.x - 2, J.y, J.w + 4, 18, 5, '#e0242c', INK, 2);
      x.fillStyle = '#ff5a5a'; x.fillRect(J.x + 2, J.y + 3, J.w - 4, 3);
      x.save(); x.translate(J.x + J.w - 16, J.y + 6); x.rotate(0.5);
      rr(x, -3, -34, 6, 40, 3, '#c8d0dc', INK, 1.5); ellp(x, 0, 8, 7, 9, '#c8d0dc', INK, 1.5);
      x.restore();
      s.fly.forEach(function (f) {
        var P = g.plates[f.p]; if (!P) return;
        var p = f.t / 0.35, sx = J.x + J.w / 2, sy = J.y + 10, ex = P.cx + (f.k % 3 - 1) * 6, ey = P.cy - 10;
        var fx = sx + (ex - sx) * p, fy = sy + (ey - sy) * p - Math.sin(p * PI) * 40;
        ellp(x, fx, fy, 9, 7, '#c8d0dc', INK, 1.5); snack(x, fx, fy - 4, f.k, 0.55);
      });
      if (grp.every(function (m) { return m.s.n === 0; })) text(x, 'タップ！', J.x + J.w / 2, J.y - 8, 12, '#ff4fa0', 'center');
      button(x, g.a.btn, '提供する', grp.some(function (m) { return m.s.n > 0; }), T.btnDown);
    },
    down: function (T, px, py, api, B, grp) {
      grp = grp || [T];
      var g = this.geo(B, grp.length);
      if (hit(g.a.btn, px, py)) {
        if (!grp.some(function (m) { return m.s.n > 0; })) return;
        grp.slice().forEach(function (m) {
          var n = m.s.n, c = C.otoshi;
          if (n === c.great) api.finish(m, 'great', 'ちょうどいい量！');
          else if (n >= c.good[0] && n <= c.good[1]) api.finish(m, 'good', n < c.great ? 'ちょっと少なめ' : 'ちょっと多め');
          else api.finish(m, 'fail', n < c.great ? '少なすぎ…' : '盛りすぎ…');
        });
        return;
      }
      if (hit({ x: g.jar.x - 10, y: g.jar.y - 20, w: g.jar.w + 20, h: g.jar.h + 24 }, px, py)) {
        grp.forEach(function (m, pi) { m.s.n++; T.s.fly.push({ t: 0, k: m.s.n + pi, p: pi }); });
        api.sfx('spoon');
      }
    },
    up: function () {}
  };
  // どりちゅみのフード（お通しの枠。仕組み・点数・出かたはお通しと同じで、見た目と言葉だけちがう）：大皿のからあげかポテトを、トングで小皿に5こずつ
  function karaage(x, cx, cy, sc, k) {
    var r = 5.2 * sc;
    ellp(x, cx, cy, r * 1.1, r * 0.85, '#b8661e', INK, 1);
    ellp(x, cx - r * 0.3, cy - r * 0.25, r * 0.55, r * 0.4, '#e09a3a');
    ellp(x, cx + r * 0.35, cy + r * 0.1, r * 0.35, r * 0.28, '#d0842c');
    if (k % 3 === 0) ellp(x, cx + r * 0.1, cy - r * 0.45, r * 0.2, r * 0.15, '#f2c070');
  }
  function potato(x, cx, cy, sc, k) {
    for (var i = 0; i < 3; i++) {
      x.save(); x.translate(cx + (i - 1) * 3 * sc, cy); x.rotate(((k * 7 + i * 5) % 9 - 4) * 0.12);
      x.fillStyle = '#f2c64a'; x.strokeStyle = INK; x.lineWidth = 0.9;
      x.fillRect(-1.3 * sc, -5.5 * sc, 2.6 * sc, 11 * sc); x.strokeRect(-1.3 * sc, -5.5 * sc, 2.6 * sc, 11 * sc);
      x.fillStyle = '#ffe08a'; x.fillRect(-0.6 * sc, -5 * sc, 0.8 * sc, 9 * sc);
      x.restore();
    }
  }
  if (TD.T.food) {
    var otoshiInit = D.otoshi.init;
    D.otoshi.name = TD.T.otoshiName;
    D.otoshi.how = function (T, grp) { return grp && grp.length > 1 ? ['大皿をタップするとトングで' + grp.length + 'まいいっしょに盛れる', '5こずつ盛ったら「提供する」'] : ['大皿をタップするとトングで1こ移せます', '5こ盛ったら「提供する」']; };
    D.otoshi.init = function (T) { otoshiInit.call(this, T); T.s.fv = Math.random() < 0.5 ? 'karaage' : 'potato'; };
    D.otoshi.draw = function (x, T, B, t, grp) {
      grp = grp || [T];
      var g = this.geo(B, grp.length), s = T.s, J = g.jar, item = s.fv === 'potato' ? potato : karaage;
      var spots = [[0, -4], [-22, 2], [22, 2], [-11, -12], [11, -12], [0, -22], [-32, -8], [32, -8], [-18, -26], [18, -26], [0, 8], [0, -34]];
      var ps = [0.6, 0.75, 0.8][grp.length - 1];   // 小皿は大皿より小さく見せる（タップの範囲と判定はお通しと同じ）
      grp.forEach(function (m, pi) {
        var P = g.plates[pi], rx = P.rx * ps, k = rx / 40;
        ellp(x, P.cx, P.cy + 5 * k + 2, rx + 2, 10 * k, 'rgba(0,0,0,0.18)');
        ellp(x, P.cx, P.cy, rx, 12 * k, '#ffffff', INK, 2);
        ellp(x, P.cx, P.cy - 1.5, rx * 0.72, 7.5 * k, '#eef6fc', '#a6d8f0', 1.2);
        var landed = m.s.n - s.fly.filter(function (f) { return f.p === pi; }).length;
        for (var i = 0; i < Math.min(landed, spots.length); i++) item(x, P.cx + spots[i][0] * k * 0.62, P.cy + spots[i][1] * k * 0.42 - 2, Math.max(0.7, k * 0.95), i + pi * 5);
      });
      // 大皿（レンジであたためた山もり）
      var cx = J.x + J.w / 2 + 4, cy = J.y + J.h - 26;
      ellp(x, cx, cy + 9, 44, 22, 'rgba(0,0,0,0.15)');
      ellp(x, cx, cy, 42, 22, '#ffffff', INK, 2.5);
      ellp(x, cx, cy - 2, 31, 15, '#eef6fc', '#8fd3f4', 1.5);
      for (var q = 0; q < 16; q++) item(x, cx - 24 + (q * 10) % 50, cy - 2 - Math.floor(q / 6) * 9, 1.35, q);
      // ゆげ
      x.strokeStyle = 'rgba(160,190,220,0.6)'; x.lineWidth = 1.5;
      for (var w = 0; w < 3; w++) { var sx = cx - 14 + w * 14, ph = Math.sin(t * 3 + w); x.beginPath(); x.moveTo(sx, cy - 30); x.quadraticCurveTo(sx + 5 * ph, cy - 40, sx, cy - 50); x.stroke(); }
      // トング
      x.save(); x.translate(J.x + J.w - 6, J.y + 30); x.rotate(0.55);
      rr(x, -4, -40, 3, 44, 1.5, '#c8d0dc', INK, 1.2); rr(x, 1, -40, 3, 44, 1.5, '#c8d0dc', INK, 1.2);
      x.restore();
      s.fly.forEach(function (f) {
        var P = g.plates[f.p]; if (!P) return;
        var p = f.t / 0.35, sx2 = cx, sy = cy - 14, ex = P.cx + (f.k % 3 - 1) * 6, ey = P.cy - 10;
        var fx = sx2 + (ex - sx2) * p, fy = sy + (ey - sy) * p - Math.sin(p * PI) * 40;
        rr(x, fx - 6, fy - 22, 3, 18, 1.5, '#c8d0dc', INK, 1); rr(x, fx + 3, fy - 22, 3, 18, 1.5, '#c8d0dc', INK, 1);
        item(x, fx, fy, 0.9, f.k);
      });
      if (grp.every(function (m) { return m.s.n === 0; })) text(x, 'タップ！', cx, J.y + 8, 12, '#ff4fa0', 'center');
      button(x, g.a.btn, '提供する', grp.some(function (m) { return m.s.n > 0; }), T.btnDown);
    };
  }

  // お絵描きオムライス（リリロゼ・どりちゅみの両方。★超レア）：まずレンジで5秒あたため（この間は待ち時間が減らない。レンジをタップすると扉が開いて止まる）。うすい下絵の上を指でなぞってケチャップで描き、線の長さの合計が決まった量になったら完成。ケチャップが同じ所に重なった割合が少なければ大成功、多ければ成功（失敗はない）
  function omuSketch(x, cx, cy, r, kind) {
    x.save(); x.strokeStyle = 'rgba(176,64,40,0.75)'; x.lineWidth = 2.2; x.setLineDash([5, 4]); x.lineCap = 'round';
    function ln(f) { x.beginPath(); f(); x.stroke(); }
    if (kind === 'usagi') {   // 長い耳
      ln(function () { x.ellipse(cx - r * 0.42, cy - r * 1.45, r * 0.26, r * 0.62, -0.15, 0, PI * 2); });
      ln(function () { x.ellipse(cx + r * 0.42, cy - r * 1.45, r * 0.26, r * 0.62, 0.15, 0, PI * 2); });
    } else if (kind === 'shar') {   // たれた長い耳とリボン
      ln(function () { x.ellipse(cx - r * 0.95, cy + r * 0.1, r * 0.3, r * 0.7, 0.15, 0, PI * 2); });
      ln(function () { x.ellipse(cx + r * 0.95, cy + r * 0.1, r * 0.3, r * 0.7, -0.15, 0, PI * 2); });
      ln(function () { x.moveTo(cx, cy - r * 0.95); x.lineTo(cx - r * 0.45, cy - r * 1.25); x.lineTo(cx - r * 0.45, cy - r * 0.7); x.closePath(); x.moveTo(cx, cy - r * 0.95); x.lineTo(cx + r * 0.45, cy - r * 1.25); x.lineTo(cx + r * 0.45, cy - r * 0.7); x.closePath(); });
    } else {   // チャチャ：もこもこの耳と頭、首の蝶ネクタイ
      [-1, 1].forEach(function (d) { ln(function () { x.arc(cx + d * r * 0.95, cy + r * 0.05, r * 0.32, 0, PI * 2); }); });
      ln(function () { x.arc(cx, cy - r * 0.95, r * 0.36, PI, 0); });
      ln(function () { x.moveTo(cx, cy + r * 1.05); x.lineTo(cx - r * 0.4, cy + r * 0.85); x.lineTo(cx - r * 0.4, cy + r * 1.25); x.closePath(); x.moveTo(cx, cy + r * 1.05); x.lineTo(cx + r * 0.4, cy + r * 0.85); x.lineTo(cx + r * 0.4, cy + r * 1.25); x.closePath(); });
    }
    ln(function () { x.ellipse(cx, cy, r, r * 0.88, 0, 0, PI * 2); });   // 顔
    x.setLineDash([]); x.fillStyle = 'rgba(176,64,40,0.75)';
    [-1, 1].forEach(function (d) { x.beginPath(); x.arc(cx + d * r * 0.36, cy - r * 0.08, r * 0.1, 0, PI * 2); x.fill(); });   // 目
    x.beginPath(); x.ellipse(cx, cy + r * 0.2, r * 0.1, r * 0.07, 0, 0, PI * 2); x.fill();   // 鼻
    x.setLineDash([4, 3]); ln(function () { x.arc(cx - r * 0.12, cy + r * 0.32, r * 0.12, 0, PI); x.moveTo(cx + r * 0.24, cy + r * 0.32); x.arc(cx + r * 0.12, cy + r * 0.32, r * 0.12, 0, PI); });   // ω の口
    x.restore();
  }
  // オムライスのケチャップの重なり：線を step ドットおきの点に直し（指の速さ・端末の点の細かさで変わらないように）、
  // 新しい点の near ドット以内に前の点があれば「重なり」。同じ線のすぐ前 skip 点はのぞく（線がつながっているだけなので）
  function omuAddPt(s, x, y) {
    var O = C.omurice, q = { x: x, y: y, k: s.stroke, i: s.pts.length }, hit = false;
    for (var n = s.pts.length - 1; n >= 0; n--) {
      var o = s.pts[n];
      if (o.k === q.k && q.i - o.i <= O.skip) continue;
      if (Math.abs(o.x - x) < O.near && Math.abs(o.y - y) < O.near && (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) < O.near * O.near) { hit = true; break; }
    }
    s.pts.push(q); if (hit) s.ov++;
  }
  function omuNeed() { return TD.T && TD.T.pets === 'usagi' ? C.omurice.needUsagi : C.omurice.need; }   // うさぎの下絵は短いので、そのぶん少なめ
  // 短いタップの「ぶちゅ」（2026-12-26）：1回でゲージが need の1/10のびる。ほかのかたまりや線に近いと「重なり」。
  // かたまり1つは、線の点 BLOB_W こぶんとして重なりの割合に入れる（線と同じ大成功の線引き great で判定）
  var TAP_R = 6, BLOB_R = 5, BLOB_NEAR = 13, BLOB_LINE = 7, BLOB_W = 14;
  function omuBlob(s, x, y) {
    var hit = false, n;
    for (n = 0; n < s.blobs.length && !hit; n++) { var b = s.blobs[n]; if ((b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) < BLOB_NEAR * BLOB_NEAR) hit = true; }
    for (n = 0; n < s.pts.length && !hit; n++) { var o = s.pts[n]; if ((o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) < BLOB_LINE * BLOB_LINE) hit = true; }
    s.blobs.push({ x: x, y: y, t: s.tt || 0, hit: hit }); if (hit) s.bov++;
    s.len += omuNeed() / 10;
  }
  var G_omuRatio = function (s) {
    var nb = (s.blobs || []).length, tot = s.pts.length + nb * BLOB_W, ov = s.ov + (s.bov || 0) * BLOB_W;
    return tot ? ov / tot : 0;
  };
  // 電子レンジ（レンチン中の画面）。open=扉が開いている
  function microwave(x, cx, cy, w, h, t, open, heat, full) {
    var bx = cx - w / 2, by = cy - h / 2, win = { x: bx + 10, y: by + 10, w: w * 0.66, h: h - 20 };
    rr(x, bx + 3, by + 5, w, h, 8, 'rgba(0,0,0,0.25)');
    rr(x, bx, by, w, h, 8, '#eceef4', INK, 2.5);
    // 操作パネル（右）
    var px = win.x + win.w + 8, pw = bx + w - 8 - px;
    rr(x, px, by + 12, pw, 18, 3, '#1a2a1a', INK, 1.2);
    text(x, open ? 'OPEN' : ('0:0' + Math.ceil(heat)), px + pw / 2, by + 25, 11, open ? '#ff6a5a' : '#7aff8a', 'center');
    for (var b = 0; b < 3; b++) rr(x, px + 4, by + 38 + b * 16, pw - 8, 11, 3, '#c8ccd8', '#6a6e80', 1);
    x.fillStyle = INK; x.beginPath(); x.arc(px + pw / 2, by + h - 20, 7, 0, PI * 2); x.fill();
    x.fillStyle = '#c8ccd8'; x.beginPath(); x.arc(px + pw / 2, by + h - 20, 5, 0, PI * 2); x.fill();
    // 庫内
    var lit = open ? '#fff4c8' : (Math.floor(t * 6) % 2 ? '#ffd860' : '#ffcc40');
    rr(x, win.x, win.y, win.w, win.h, 4, lit, INK, 1.8);
    var tx = win.x + win.w / 2, ty = win.y + win.h * 0.66;
    ellp(x, tx, ty + 6, win.w * 0.36, 7, 'rgba(255,255,255,0.7)', '#b8a060', 1);   // 回る皿
    var sp = open ? 0 : t * 2.4, k = Math.cos(sp);   // 回転（扉が開いていると止まる）
    ellp(x, tx, ty + 2, win.w * 0.3, 8, '#ffffff', INK, 1.2);
    ellp(x, tx, ty - 2, Math.max(4, win.w * 0.22 * (0.55 + 0.45 * Math.abs(k))), 9, '#f2c23a', INK, 1.2);
    ellp(x, tx - win.w * 0.05 * k, ty - 5, Math.max(2, win.w * 0.1 * (0.55 + 0.45 * Math.abs(k))), 4, '#ffd860');
    if (!open) {   // あたたまっているゆらゆら
      x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 1.5;
      for (var wv = 0; wv < 3; wv++) { var sx = tx - 14 + wv * 14, ph = Math.sin(t * 5 + wv); x.beginPath(); x.moveTo(sx, ty - 14); x.quadraticCurveTo(sx + 4 * ph, ty - 22, sx, ty - 30); x.stroke(); }
      // 網目のガラス
      x.fillStyle = 'rgba(40,30,10,0.18)';
      for (var gx = win.x + 3; gx < win.x + win.w - 2; gx += 4) for (var gy = win.y + 3; gy < win.y + win.h - 2; gy += 4) x.fillRect(gx, gy, 1, 1);
    } else {   // 開いた扉（左にぱかっと）
      x.save(); x.beginPath(); x.moveTo(win.x - 2, win.y - 6); x.lineTo(win.x - 2 - w * 0.22, win.y - 18); x.lineTo(win.x - 2 - w * 0.22, win.y + win.h + 18); x.lineTo(win.x - 2, win.y + win.h + 6); x.closePath();
      x.fillStyle = '#dfe2ea'; x.fill(); x.strokeStyle = INK; x.lineWidth = 2; x.stroke(); x.restore();
    }
    // 温めのメーター
    var mw = w - 20, mp = 1 - heat / full;
    rr(x, bx + 10, by + h + 10, mw, 8, 4, '#3a2a4a', '#ffffff', 1);
    if (mp > 0) rr(x, bx + 10, by + h + 10, Math.max(4, mw * mp), 8, 4, '#ff9a30');
    return win;
  }
  D.omurice = {
    name: 'お絵描きオムライス', icon: 'omurice', scoreKey: 'superRare', star: true,
    how: ['レンジで5秒あたためたら、ケチャップでお絵描き', 'なぞる・タップでぶちゅ。重ねずに描くと大成功！'],
    init: function (T) { T.s = { len: 0, lines: [], cur: null, pet: Math.random() < 0.5 ? 'shar' : 'chacha', fin: false, heat: C.omurice.heat, door: false, selT: 0, chinT: 0, pts: [], ov: 0, stroke: 0, walk: 0, blobs: [], bov: 0, tt: 0, p0: null }; },
    update: function (T, dt, api, grp) {
      var s = T.s;
      s.tt = (s.tt || 0) + dt;
      s.selT = grp ? s.selT + dt : 0;   // このカードを開いてからの秒数（開いたときのタップが扉に化けないように）
      if (s.chinT > 0) s.chinT -= dt;
      if (s.heat > 0) {
        if (!s.door) { s.heat -= dt; if (s.heat <= 0) { s.heat = 0; s.chinT = 1.5; api.sfx('chin'); } }
        return;
      }
      if (!s.fin && s.len >= omuNeed()) {
        s.fin = true;
        var r = G_omuRatio(s), great = r <= C.omurice.great;
        api.finish(T, great ? 'great' : 'good', great ? '重ねずにかわいく描けた！' : 'ケチャップがかさなっちゃった');
      }
    },
    geo: function (B) {
      var a = areas(B), M = a.M;
      return { a: a, plate: { cx: a.cx, cy: M.y + M.h / 2 + 6, rx: Math.min(118, B.w / 2 - 14), ry: Math.min(88, M.h / 2 - 4) },
        oven: { cx: a.cx, cy: M.y + M.h / 2 - 4, w: Math.min(220, B.w - 30), h: Math.min(140, M.h - 60) } };
    },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s, P = g.plate;
      if (s.heat > 0) {
        var O = g.oven;
        microwave(x, O.cx, O.cy, O.w, O.h, t, s.door, s.heat, C.omurice.heat);
        if (s.door) text(x, '扉があいちゃった！タップで閉める', O.cx, O.cy + O.h / 2 + 34, 12, '#ffffff', 'center', 'middle', '#e0242c');
        else text(x, 'レンジであたため中… ほかの注文をしててもOK', O.cx, O.cy + O.h / 2 + 34, 11, '#ffc2d6', 'center', 'middle');
        return;
      }
      ellp(x, P.cx, P.cy + 6, P.rx + 4, P.ry * 0.9 + 4, 'rgba(0,0,0,0.2)');
      ellp(x, P.cx, P.cy, P.rx, P.ry * 0.9, '#ffffff', INK, 2.5);
      ellp(x, P.cx, P.cy, P.rx - 10, P.ry * 0.9 - 8, '#f4f8fc');
      // オムライス
      var ox = P.rx * 0.72, oy = P.ry * 0.62;
      ellp(x, P.cx, P.cy + 4, ox, oy, '#f2c23a', INK, 2);
      ellp(x, P.cx - ox * 0.25, P.cy - oy * 0.2, ox * 0.55, oy * 0.45, '#ffd860');
      // 下絵：なぞりたくなる点線の顔（リリロゼはシャルかチャチャ、うさぎのお店はうさぎ）
      omuSketch(x, P.cx, P.cy + 8, oy * 0.62, TD.T && TD.T.pets === 'usagi' ? 'usagi' : s.pet);
      // ケチャップの線
      x.save(); x.strokeStyle = '#d8202a'; x.lineWidth = 4; x.lineCap = 'round'; x.lineJoin = 'round';
      s.lines.concat(s.cur ? [s.cur] : []).forEach(function (L) { if (L.length < 2) return; x.beginPath(); x.moveTo(L[0][0], L[0][1]); for (var i = 1; i < L.length; i++) x.lineTo(L[i][0], L[i][1]); x.stroke(); });
      x.restore();
      // タップのケチャップ（丸いかたまり）
      (s.blobs || []).forEach(function (b) {
        var age = (s.tt || 0) - b.t, k = age < 0.12 ? 0.6 + age / 0.12 * 0.5 : (age < 0.22 ? 1.1 - (age - 0.12) : 1);
        ellp(x, b.x, b.y, BLOB_R * k, BLOB_R * 0.85 * k, '#d8202a', '#8a1016', 1);
        ellp(x, b.x - 1.5, b.y - 1.5, 1.4 * k, 1.1 * k, 'rgba(255,220,220,0.85)');
        if (age < 0.5) text(x, 'ぶちゅ', b.x, b.y - 10 - age * 14, 10, '#ff4f6a', 'center', 'middle', '#ffffff');
      });
      if (s.len === 0) text(x, 'なぞるか、タップでぶちゅ（重ねずに描くと大成功）', P.cx, P.cy + oy + 22, 11, '#ff4fa0', 'center', 'middle', '#ffffff');
      // ケチャップの残り（線がたまるメーター）
      var by = g.a.btn.y + 8, p = Math.min(1, s.len / omuNeed());
      text(x, 'ケチャップ', B.x + 8, by + 12, 11, '#ffc2d6');
      rr(x, B.x + 72, by + 4, B.w - 84, 12, 5, '#3a2a4a', '#ffffff', 1.2);
      if (p > 0) rr(x, B.x + 72, by + 4, (B.w - 84) * p, 12, 5, '#e0303a');
    },
    add: function (T, px, py) {
      var s = T.s; if (s.fin) return;
      var O = C.omurice;
      if (!s.cur) { s.cur = [[px, py]]; s.walk = 0; omuAddPt(s, px, py); return; }
      var L = s.cur, l = L[L.length - 1], d = Math.hypot(px - l[0], py - l[1]);
      if (d < 1.5) return;
      s.len += Math.min(d, 40);   // とびすぎた分は数えない
      // 一定の間かくの点に直す
      for (var u = O.step - s.walk; u <= d; u += O.step) omuAddPt(s, l[0] + (px - l[0]) * u / d, l[1] + (py - l[1]) * u / d);
      s.walk = (s.walk + d) % O.step;
      L.push([px, py]);
      if (L.length > 60) { s.lines.push(L); s.cur = [[px, py]]; }
    },
    down: function (T, px, py, api, B) {
      var g = this.geo(B), s = T.s;
      if (s.heat > 0) {   // レンチン中：レンジをタップすると扉が開く・もう一度で閉まる（開いたばかりのタップは受けつけない）
        var O = g.oven;
        if (s.selT < 0.35 || Math.abs(px - O.cx) > O.w / 2 || Math.abs(py - O.cy) > O.h / 2) return;
        s.door = !s.door; api.sfx(s.door ? 'tap' : 'select', s.door ? -10 : 0);
        return;
      }
      var P = g.plate; if (Math.abs(px - P.cx) > P.rx + 10 || Math.abs(py - P.cy) > P.ry + 10) return;
      if (s.fin) return;
      s.cur = null; s.on = true; s.p0 = [px, py];   // まだ描かない：TAP_R ドット以上動いたら線、動かずにはなしたら「ぶちゅ」
    },
    move: function (T, px, py, api, B) {
      var s = T.s; if (!s.on || s.heat > 0 || s.fin) return;
      if (s.p0) {
        if (Math.hypot(px - s.p0[0], py - s.p0[1]) < TAP_R) return;   // クリックやタップの小さなぶれは線にしない
        s.stroke++; this.add(T, s.p0[0], s.p0[1]); s.p0 = null;   // ここからなぞる線（押したところから）
      }
      this.add(T, px, py);
    },
    up: function (T, api) {
      var s = T.s; if (!s.on) return; s.on = false;
      if (s.p0) { var p = s.p0; s.p0 = null; if (!s.fin) { omuBlob(s, p[0], p[1]); if (api && api.sfx) api.sfx('buchu', Math.random() * 4 - 2); } return; }   // 短いタップ：ぶちゅ
      if (s.cur && s.cur.length > 1) s.lines.push(s.cur); s.cur = null; if (s.lines.length > 40) s.lines.splice(0, s.lines.length - 40);
    }
  };

  // パスタスナック（くるくるのフジッリ）
  var PASTA = ['#e8b860', '#dca44a', '#f0c878', '#d29a40'];
  function pasta(x, cx, cy, k, seed, sc) {
    sc = sc || 1;
    var rot = ((seed * 2.39) % 3.14) - 1.57, col = PASTA[seed % 4];
    x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(sc, sc);
    rr(x, -7, -3, 14, 6, 3, col, '#8a5a20', 1);
    x.strokeStyle = '#b07a30'; x.lineWidth = 1.2;
    for (var i = -4; i <= 4; i += 3) { x.beginPath(); x.moveTo(i - 1.5, -3); x.lineTo(i + 1.5, 3); x.stroke(); }
    x.fillStyle = 'rgba(255,250,230,0.7)'; x.fillRect(-5, -2, 2, 1); x.fillRect(1, -2, 2, 1);
    x.restore();
  }
  // スプーン1ぱいぶんの山
  function snack(x, cx, cy, k, sc) {
    sc = sc || 1;
    var pts = [[0, 0], [-8, 3], [8, 2], [-4, -5], [5, -5], [0, 5]];
    pts.forEach(function (p, i) { pasta(x, cx + p[0] * sc, cy + p[1] * sc, k, k * 7 + i * 3, sc); });
  }

  // ④ チャチャだっこ（レア）
  D.chacha = {
    name: TD.T.menuHug, icon: 'chacha', rare: true,
    how: TD.T.hugHow,
    init: function (T) { T.s = { prog: 0, anger: 0, joyT: 0, last: null, on: null, hearts: [], punT: 0, blink: 0 }; },
    update: function (T, dt, api) {
      var s = T.s;
      if (s.prog >= 1) { api.finish(T, 'great', TD.T.hugOk); return; }
      if (s.anger >= 1) { api.finish(T, 'fail', TD.T.hero.angry); return; }
      s.anger = Math.max(0, s.anger - C.chacha.angerDecay * dt);
      s.joyT = Math.max(0, s.joyT - dt);
      s.punT = Math.max(0, s.punT - dt);
      s.hearts = s.hearts.filter(function (h) { h.t += dt; return h.t < 0.9; });
    },
    geo: function (B) {
      var a = areas(B), M = a.M, k = 3, img = S.dakko('idle', 0, 0);
      var w = img.width * k, h = img.height * k;
      var top = Math.round(M.y + Math.max(0, (M.h + 30 - h) / 2) - 8);
      var left = Math.round(a.cx - w / 2);
      return { a: a, k: k, left: left, top: top, w: w, h: h,
        cha: { x: left + 12 * k, y: top + 18 * k, w: 24 * k, h: 27 * k },
        head: { x: left + 5 * k, y: top - 6, w: 36 * k, h: 18 * k + 6 } };
    },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s;
      var f = s.anger > 0.62 ? 'pout' : (s.anger > 0.3 ? 'annoy' : (s.joyT > 0 ? 'joy' : ((t % 3.2) < 0.14 ? 'blink' : 'idle')));
      var img = S.dakko(f, s.joyT > 0 ? 1 : 0, s.joyT > 0 ? (Math.floor(t * 8) % 2 ? 1 : -1) : 0);
      // うしろのキラキラ
      ellp(x, g.left + g.w / 2, g.top + g.h * 0.55, g.w * 0.55, g.h * 0.5, 'rgba(255,160,200,0.13)');
      sprite(x, img, g.left, g.top, g.k);
      // ハート
      s.hearts.forEach(function (h) { var p = h.t / 0.9; x.globalAlpha = 1 - p; text(x, '♡', h.x + Math.sin(p * 6) * 4, h.y - p * 40, 16, '#ff4f8a', 'center', 'middle', '#ffffff'); x.globalAlpha = 1; });
      // ぷんぷん
      if (s.anger > 0.3) {
        var ax = g.left + g.w - 20, ay = g.top + 18, sc = 0.8 + s.anger * 0.6 + (s.punT > 0 ? 0.2 : 0);
        angerMark(x, ax, ay, 9 * sc);
      }
      // メーター
      var by = g.a.btn.y + 2;
      text(x, 'なでなで', B.x + 8, by + 12, 11, '#ffc2d6');
      for (var i = 0; i < 5; i++) {
        var fill = Math.max(0, Math.min(1, s.prog * 5 - i));
        text(x, '♥', B.x + 68 + i * 20, by + 13, 18, '#4a3a5a', 'center', 'middle');
        if (fill > 0) { x.save(); x.beginPath(); x.rect(B.x + 59 + i * 20, by + 2, 18 * fill, 24); x.clip(); text(x, '♥', B.x + 68 + i * 20, by + 13, 18, '#ff4f8a', 'center', 'middle'); x.restore(); }
      }
      if (s.anger > 0.02) { // かくし：さわったときだけ出る
        text(x, 'ごきげん', B.x + 8, by + 30, 11, '#c8b8d8');
        rr(x, B.x + 60, by + 23, 96, 8, 3, '#2a1a3a', '#8a7a9a', 1);
        rr(x, B.x + 60, by + 23, 96 * (1 - Math.min(1, s.anger)), 8, 3, s.anger > 0.6 ? '#ff5a5a' : '#8ad87a');
      }
      if (s.prog === 0) text(x, TD.T.hugPrompt, g.cha.x + g.cha.w / 2, g.cha.y + g.cha.h + 16, 12, '#ff4fa0', 'center', 'middle', '#1a1028');
    },
    touch: function (T, px, py, api, B, click) {
      var g = this.geo(B), s = T.s;
      if (hit(g.cha, px, py)) {
        var d = 0;
        if (s.last && s.on === 'cha') d = Math.hypot(px - s.last.x, py - s.last.y);
        s.prog = Math.min(1, s.prog + (click ? C.chacha.click : d * C.chacha.drag));
        if (click || d > 2) {
          s.joyT = 0.45;
          if (Math.random() < (click ? 1 : d / 40)) { s.hearts.push({ x: px, y: py - 10, t: 0 }); api.sfx('heart', Math.floor(Math.random() * 5)); }
        }
        s.on = 'cha';
      } else if (hit(g.head, px, py)) {
        var d2 = 0;
        if (s.last && s.on === 'head') d2 = Math.hypot(px - s.last.x, py - s.last.y);
        var before = s.anger;
        s.anger = Math.min(1, s.anger + (click ? C.chacha.angerClick : d2 * C.chacha.angerDrag));
        if (s.anger > 0.3 && (before <= 0.3 || (s.anger > 0.62 && before <= 0.62) || click)) { s.punT = 0.3; api.sfx('pun'); }
        s.on = 'head';
      } else s.on = null;
      s.last = { x: px, y: py };
    },
    down: function (T, px, py, api, B) { T.s.last = null; this.touch(T, px, py, api, B, true); },
    move: function (T, px, py, api, B) { this.touch(T, px, py, api, B, false); },
    up: function (T) { T.s.last = null; T.s.on = null; }
  };

  // ぷんぷんマーク
  function angerMark(x, cx, cy, r) {
    x.strokeStyle = '#ff3a4a'; x.lineWidth = Math.max(2, r * 0.35); x.lineCap = 'round';
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) {
      x.beginPath();
      x.moveTo(cx + d[0] * r * 0.25, cy + d[1] * r);
      x.quadraticCurveTo(cx + d[0] * r * 0.25, cy + d[1] * r * 0.25, cx + d[0] * r, cy + d[1] * r * 0.25);
      x.stroke();
    });
    x.lineCap = 'butt';
  }
  function star4(x, cx, cy, r, col) {
    x.fillStyle = col; x.beginPath();
    x.moveTo(cx, cy - r); x.quadraticCurveTo(cx, cy, cx + r, cy); x.quadraticCurveTo(cx, cy, cx, cy + r); x.quadraticCurveTo(cx, cy, cx - r, cy); x.quadraticCurveTo(cx, cy, cx, cy - r); x.fill();
  }
  K.star4 = star4;

  // ⑤ シャルえさ（レア）
  D.shar = {
    name: TD.T.menuFeed, icon: 'shar', rare: true,
    how: ['調理画面のどこでも長おしすると、ごはんが出ます', '上のゲージのみどりではなすと大成功'],
    init: function (T) { T.s = { food: 0, hold: false, bits: [] }; },
    update: function (T, dt, api) {
      var s = T.s;
      if (s.hold && s.food >= 3.5) { s.hold = false; api.pour(false); this.judge(T, api); return; } // 出しすぎで自動しっぱい
      if (s.hold) { s.food += dt; if (Math.random() < dt * 30) s.bits.push({ t: 0, dx: (Math.random() - 0.5) * 8 }); }
      s.bits = s.bits.filter(function (b) { b.t += dt; return b.t < 0.4; });
    },
    geo: function (B) {
      var a = areas(B), M = a.M, cx = a.cx, k = 3;
      var img = S.shar.sit[0];
      return { a: a, k: k, dog: { x: M.x + 2, y: M.y + M.h - img.height * k - 2 },
        bowl: { cx: cx + 50, cy: M.y + M.h - 14 },
        mac: { x: cx + 20, y: M.y + 30, w: 62, h: 50 }, gx: B.x + 14, gy: M.y + 3, gw: B.w - 28, gh: 10 };   // ゲージは上によこ長に（右手でも左手でも、指でかくれない）
    },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s, bw = g.bowl, m = g.mac;
      // マシン
      rr(x, m.x, m.y, m.w, m.h, 8, '#ffb8d0', INK, 2.5);
      rr(x, m.x + 6, m.y + 6, m.w - 12, 22, 4, '#ffffff', INK, 1.5);
      text(x, 'えさマシン', m.x + m.w / 2, m.y + 18, 10, INK, 'center', 'middle');
      ellp(x, m.x + m.w / 2, m.y + 38, 8, 8, s.hold ? '#ff4f8a' : '#e0242c', INK, 2);
      rr(x, bw.cx - 7, m.y + m.h, 14, 12, 2, '#c8b0c0', INK, 2);
      var outY = m.y + m.h + 12;
      // ごはんが落ちる
      s.bits.forEach(function (b) { var p = b.t / 0.4; ellp(x, bw.cx + b.dx, outY + (bw.cy - 10 - outY) * p, 2.4, 2, '#a8602a', INK, 0.8); });
      // おわん
      var pile = Math.min(s.food * 1.5, 5);
      if (pile > 0) {
        var ph = 4 + pile * 6, pw = 18 + Math.min(pile, 3.4) * 6;
        x.save(); x.beginPath(); x.rect(bw.cx - 60, 0, 120, bw.cy - 2); x.clip();
        ellp(x, bw.cx, bw.cy - 4, pw, ph, '#b8702a', INK, 1.5);
        for (var k = 0; k < pile * 6; k++) ellp(x, bw.cx - pw * 0.7 + ((k * 37) % (pw * 1.4)), bw.cy - 4 - ((k * 13) % Math.max(1, ph * 0.9)), 1.8, 1.4, '#8a4a1a');
        x.restore();
        if (s.food > 2.7) for (var j = 0; j < Math.min(12, (s.food - 2.7) * 14); j++) ellp(x, bw.cx - 40 + ((j * 29) % 80), bw.cy + 8, 2.4, 1.8, '#a8602a', INK, 0.8);
      }
      ellp(x, bw.cx, bw.cy, 30, 9, '#e0507e', INK, 2);
      x.fillStyle = '#e0507e'; x.beginPath(); x.moveTo(bw.cx - 30, bw.cy); x.lineTo(bw.cx - 24, bw.cy + 12); x.lineTo(bw.cx + 24, bw.cy + 12); x.lineTo(bw.cx + 30, bw.cy); x.fill();
      x.strokeStyle = INK; x.lineWidth = 2; x.stroke();
      text(x, TD.T.dogA.name, bw.cx, bw.cy + 9, 9, '#ffffff', 'center', 'middle');
      // シャル
      var img = S.shar.sit[Math.floor(t * (s.hold ? 6 : 2)) % 2];
      sprite(x, img, g.dog.x, g.dog.y, g.k);
      if (s.hold && Math.floor(t * 3) % 2) text(x, 'わくわく', g.dog.x + 90, g.dog.y + 6, 11, '#ffc2d6', 'center');
      if (s.food === 0) text(x, 'どこでも長おし', m.x + m.w / 2, m.y - 5, 12, '#ff4fa0', 'center');
      hgauge(x, g.gx, g.gy, g.gw, g.gh, s.food, 3.5, zonesFor(C.shar));
    },
    // 指をはなしたら、そのままシャルにあげて判定
    judge: function (T, api) {
      var f = T.s.food, c = C.shar;
      if (f >= c.great[0] && f <= c.great[1]) { if (TD.T.pets === 'usagi') api.sfx(TD.T.petSfx || 'pyon'); api.finish(T, 'great', TD.T.feedOk); }   // 犬は終わったときに鳴き声（game.js の dogBark）
      else if (f >= c.good[0] && f <= c.good[1]) api.finish(T, 'good', f < c.great[0] ? 'ちょっと少なめ' : 'ちょっと多め');
      else api.finish(T, 'fail', f < c.good[0] ? 'たりない…' : '多すぎ…');
    },
    down: function (T, px, py, api, B) {
      if (T.s.hold || !hit(B, px, py)) return;
      T.s.hold = true; api.pour(true, 'kibble');   // 調理画面のどこを長おししてもよい（ほかのボタンはない）
    },
    up: function (T, api) {
      if (!T.s.hold) return;
      T.s.hold = false; api.pour(false);
      if (T.done) return; // 時間切れで閉じたとき
      if (T.s.food <= 0.1) { T.s.food = 0; return; } // 一瞬さわっただけならノーカウント
      this.judge(T, api);
    }
  };

  // どりちゅみのオリシャン（雰囲気だけ合わせた自作の絵柄。注文ごとに3種類から）：白にリボン・ターコイズに星・白と水色のストライプ
  function dreamyBottle(x, s, b, t) {
    if (s.dv == null) s.dv = Math.floor(Math.random() * 3);
    x.save(); x.translate(b.x + b.w / 2, b.y + b.h);
    var bw = b.w, bh2 = b.h, v = s.dv;
    function bottlePath() { x.beginPath(); x.moveTo(-bw / 2, 0); x.lineTo(-bw / 2, -bh2 * 0.55); x.quadraticCurveTo(-bw / 2, -bh2 * 0.72, -7, -bh2 * 0.78); x.lineTo(-7, -bh2 + 12); x.lineTo(7, -bh2 + 12); x.lineTo(7, -bh2 * 0.78); x.quadraticCurveTo(bw / 2, -bh2 * 0.72, bw / 2, -bh2 * 0.55); x.lineTo(bw / 2, 0); x.closePath(); }
    x.fillStyle = v === 1 ? '#3ec8e0' : '#f4f8fc'; bottlePath(); x.fill();
    x.save(); bottlePath(); x.clip();
    if (v === 1) { for (var k = 0; k < 16; k++) star4(x, -bw / 2 + ((k * 37) % bw), -bh2 * 0.1 - ((k * 53) % (bh2 * 0.7)), 2 + (k % 3), 'rgba(255,255,255,0.9)'); }
    if (v === 2) { for (var st2 = -bw / 2; st2 < bw / 2; st2 += 8) { x.fillStyle = '#a6d8f0'; x.fillRect(st2, -bh2, 4, bh2); } }
    if (v === 0) { x.fillStyle = 'rgba(166,216,240,0.35)'; x.fillRect(-bw / 2, -bh2 * 0.3, bw, bh2 * 0.3); }
    x.fillStyle = v === 1 ? '#c8f2fa' : '#c8d4e0'; x.fillRect(-10, -bh2, 20, bh2 * 0.2);   // 銀の首
    x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(-bw / 2 + 4, -bh2 * 0.7, 4, bh2 * 0.66);
    x.restore();
    x.strokeStyle = INK; x.lineWidth = 2.5; bottlePath(); x.stroke();
    if (v === 1) {   // 白いハートの紋章
      var hy = -bh2 * 0.38; x.fillStyle = '#ffffff';
      x.beginPath(); x.arc(-4, hy - 2, 5, 0, PI * 2); x.arc(4, hy - 2, 5, 0, PI * 2); x.fill();
      x.beginPath(); x.moveTo(-9, hy); x.lineTo(9, hy); x.lineTo(0, hy + 10); x.closePath(); x.fill();
      text(x, 'Star', 0, hy + 1, 7, '#2a9ab8', 'center', 'middle');
    } else {   // 大きなリボン
      var ry = -bh2 * 0.66, rc = v === 2 ? '#ffffff' : '#8fd3f4';
      x.fillStyle = rc; x.strokeStyle = INK; x.lineWidth = 1.2;
      x.beginPath(); x.moveTo(0, ry); x.quadraticCurveTo(-16, ry - 12, -15, ry + 4); x.closePath(); x.fill(); x.stroke();
      x.beginPath(); x.moveTo(0, ry); x.quadraticCurveTo(16, ry - 12, 15, ry + 4); x.closePath(); x.fill(); x.stroke();
      x.beginPath(); x.moveTo(-2, ry); x.lineTo(-7, ry + 16); x.lineTo(-3, ry + 14); x.closePath(); x.fill(); x.stroke();
      x.beginPath(); x.moveTo(2, ry); x.lineTo(7, ry + 16); x.lineTo(3, ry + 14); x.closePath(); x.fill(); x.stroke();
      ellp(x, 0, ry, 3, 3, v === 2 ? '#8fd3f4' : '#ffffff', INK, 1);
      if (v === 0) text(x, 'Sky', 0, -bh2 * 0.3, 7, '#5aa2d2', 'center', 'middle');
    }
    if (s.phase === 'cork') {
      rr(x, -6, -bh2 + 2, 12, 12, 3, '#e8f2fa', INK, 1.5);
      if (s.cork > 0) { x.strokeStyle = '#5aa2d2'; x.lineWidth = 3; x.beginPath(); x.arc(0, -bh2 + 8, 13, -PI / 2, -PI / 2 + PI * 2 * Math.min(1, s.cork / C.champ.corkHold)); x.stroke(); }
    }
    x.restore();
  }
  // ⑥ シャンパン（レア）
  D.champ = {
    name: 'シャンパン', icon: 'champ', rare: true,
    how: function (T) {
      var s = T.s;
      if (s.phase === 'cork') return ['①せんを長おしして、ぬこう'];
      if (s.phase === 'ice') return ['②グラス（かトング）をタップで氷1こ', '2こでもOK（少し減点）、3こはしっぱい'];
      return ['③ビンを長おしで注ぐ（はなすと次のグラス）', 'ぜんぶちょうどいい量なら大成功'];
    },
    init: function (T) {
      var c = C.champ, n = c.glasses[0] + Math.floor(Math.random() * (c.glasses[1] - c.glasses[0] + 1));
      T.s = { phase: 'cork', cork: 0, n: n, iceN: [], fills: [], cur: 0, hold: null, iceFly: [], corkFly: -1 };
      for (var i = 0; i < n; i++) { T.s.fills.push(0); T.s.iceN.push(0); }
    },
    update: function (T, dt, api) {
      var s = T.s;
      s.iceFly = s.iceFly.filter(function (f) { f.t += dt; return f.t < 0.3; });
      if (s.corkFly >= 0) s.corkFly += dt;
      if (s.hold === 'cork') {
        s.cork += dt;
        if (s.cork >= C.champ.corkHold) { s.hold = null; s.phase = 'ice'; s.corkFly = 0; api.sfx('pop'); }
      } else if (s.hold === 'pour') {
        s.fills[s.cur] += C.champ.rate * dt;
        if (s.fills[s.cur] > 1) { s.hold = null; api.pour(false); api.finish(T, 'fail', 'あふれた！'); }
      }
    },
    geo: function (B) {
      var a = areas(B), M = a.M, n = 4;
      var bottle = { x: M.x + 14, y: M.y + 4, w: 40, h: M.h - 8 };
      var bucket = { x: M.x + M.w - 64, y: M.y + M.h - 50, w: 54, h: 46 };
      var tongs = { x: bucket.x - 4, y: M.y + 6, w: bucket.w + 8, h: M.h - 8 };
      return { a: a, M: M, bottle: bottle, bucket: bucket, tongs: tongs };
    },
    stream: TD.T.ui === 'dreamy' ? '#f6c4d2' : '#a02848', party: true,   // どりちゅみは淡いピンクのロゼ
    liquidTop: function (G, f) { var bh = G.h * 0.62; return G.bot - G.h + bh - Math.min(1, f) * bh; },
    spout: function (b) { return { x: b.x + b.w / 2 + 6, y: b.y + 14 }; },
    drawCork: function (x, cx, cy) { rr(x, cx, cy, 12, 12, 3, '#f2c8d6', INK, 1.5); },
    drawGlass: function (x, G, s, i, t) {
        var bh = G.h * 0.62, top = G.bot - G.h;
        x.strokeStyle = INK; x.lineWidth = 2;
        x.beginPath(); x.moveTo(G.cx, top + bh); x.lineTo(G.cx, G.bot - 3); x.stroke();
        ellp(x, G.cx, G.bot - 2, 9, 2.6, '#dff2ff', INK, 1.5);
        x.save(); x.beginPath(); x.moveTo(G.cx - 9, top); x.lineTo(G.cx + 9, top); x.lineTo(G.cx + 6, top + bh); x.lineTo(G.cx - 6, top + bh); x.closePath(); x.clip();
        x.fillStyle = 'rgba(230,246,255,0.3)'; x.fillRect(G.cx - 10, top, 20, bh);
        var lv = Math.min(1, s.fills[i]) * bh;
        var RZ = TD.T.ui === 'dreamy' ? ['#f6c4d2', '#ffffff', '#e27a9c'] : ['#8a1a3a', '#e8a0b8', '#f0b8c8'];   // 液・水面の線・あわ（どりちゅみは淡いピンク）
        x.fillStyle = RZ[0]; x.fillRect(G.cx - 10, top + bh - lv, 20, lv);
        if (lv > 3) { x.fillStyle = RZ[1]; x.fillRect(G.cx - 10, top + bh - lv, 20, 1.5); for (var bb = 0; bb < 3; bb++) ellp(x, G.cx - 3 + bb * 3, top + bh - ((t * 20 + bb * 7) % Math.max(1, lv)), 0.8, 0.8, RZ[2]); }
        var nIce = s.iceN[i] - s.iceFly.filter(function (f) { return f.i === i; }).length;
        for (var ic = 0; ic < nIce; ic++) rr(x, G.cx - 4 + (ic ? 1 : 0), top + bh - 10 - ic * 8, 8, 8, 2, 'rgba(255,255,255,0.75)', '#8ab8d8', 1);
        x.restore();
        x.strokeStyle = INK; x.lineWidth = 2;
        x.beginPath(); x.moveTo(G.cx - 9, top); x.lineTo(G.cx - 6, top + bh); x.lineTo(G.cx + 6, top + bh); x.lineTo(G.cx + 9, top); x.stroke();
        if (s.phase === 'pour' && i === s.cur) text(x, '▼', G.cx, top - 6, 12, '#ff4fa0', 'center');
          },
    drawBottle: function (x, s, b, t) {
      if (TD.T.ui === 'dreamy') return dreamyBottle(x, s, b, t);
      var tilt = 0;
      x.save(); x.translate(b.x + b.w / 2, b.y + b.h); x.rotate(tilt);
      var bw = b.w, bh2 = b.h;
      // お店のオリシャン：くすんだローズピンクのボトル、キルト模様、緑の首とピンクの封
      function bottlePath() { x.beginPath(); x.moveTo(-bw / 2, 0); x.lineTo(-bw / 2, -bh2 * 0.55); x.quadraticCurveTo(-bw / 2, -bh2 * 0.72, -7, -bh2 * 0.78); x.lineTo(-7, -bh2 + 12); x.lineTo(7, -bh2 + 12); x.lineTo(7, -bh2 * 0.78); x.quadraticCurveTo(bw / 2, -bh2 * 0.72, bw / 2, -bh2 * 0.55); x.lineTo(bw / 2, 0); x.closePath(); }
      x.fillStyle = '#b04a62'; bottlePath(); x.fill();
      x.save(); bottlePath(); x.clip();
      x.fillStyle = '#2e4a2e'; x.fillRect(-10, -bh2, 20, bh2 * 0.17);               // 緑の首
      x.fillStyle = '#f2c8d6'; x.fillRect(-10, -bh2 * 0.84, 20, bh2 * 0.1);         // ピンクの封
      x.strokeStyle = 'rgba(80,10,30,0.35)'; x.lineWidth = 1;                         // ひし形のキルト
      for (var qd = -bh2; qd < bw + bh2; qd += 9) {
        x.beginPath(); x.moveTo(-bw / 2 + qd, -bh2 * 0.72); x.lineTo(-bw / 2 + qd - bh2 * 0.3, -bh2 * 0.42); x.stroke();
        x.beginPath(); x.moveTo(-bw / 2 + qd - bh2 * 0.3, -bh2 * 0.72); x.lineTo(-bw / 2 + qd, -bh2 * 0.42); x.stroke();
      }
      x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(-bw / 2 + 4, -bh2 * 0.7, 4, bh2 * 0.66);
      x.restore();
      x.strokeStyle = INK; x.lineWidth = 2.5; bottlePath(); x.stroke();
      // 肩の黒いラベル（金の紋章）
      x.fillStyle = '#1e1a1e'; x.beginPath(); x.moveTo(0, -bh2 * 0.78); x.lineTo(11, -bh2 * 0.72); x.lineTo(0, -bh2 * 0.66); x.lineTo(-11, -bh2 * 0.72); x.closePath(); x.fill();
      x.strokeStyle = '#d8b050'; x.lineWidth = 1; x.stroke();
      ellp(x, 0, -bh2 * 0.72, 3, 2.4, null, '#d8b050', 1);
      // 胴のラベル（白バラとリボン）
      var ly = -bh2 * 0.4, lh = bh2 * 0.26;
      rr(x, -bw / 2 + 4, ly, bw - 8, lh, 3, '#7a2a3e', '#f2e6ea', 1.2);
      x.fillStyle = '#a8343a'; x.fillRect(-bw / 2 + 7, ly + 3, bw - 14, lh * 0.4);
      for (var ck = 0; ck < 4; ck++) { x.fillStyle = 'rgba(40,10,20,0.35)'; x.fillRect(-bw / 2 + 7 + ck * 7, ly + 3, 3, lh * 0.4); }
      text(x, TD.T.champLabel, 0, ly + lh * 0.25 + 2, 7, '#ffffff', 'center', 'middle');
      text(x, 'Roserium', 0, ly + lh * 0.5 + 2, 6, '#ffffff', 'center', 'middle');
      [[-bw / 2 + 7, ly + 3], [bw / 2 - 7, ly + 4], [bw / 2 - 8, ly + lh - 5], [-bw / 2 + 7, ly + lh - 4]].forEach(function (rp) { ellp(x, rp[0], rp[1], 3.2, 3, '#ffffff', '#c8b0b8', 0.8); ellp(x, rp[0], rp[1], 1.2, 1.2, '#e8d8dc'); });
      x.strokeStyle = '#f2e6ea'; x.lineWidth = 1.2;
      x.beginPath(); x.ellipse(-4, ly + lh * 0.78, 4, 2.4, -0.3, 0, PI * 2); x.stroke();
      x.beginPath(); x.ellipse(4, ly + lh * 0.78, 4, 2.4, 0.3, 0, PI * 2); x.stroke();
      x.beginPath(); x.moveTo(-1, ly + lh * 0.8); x.lineTo(-5, ly + lh - 1); x.moveTo(1, ly + lh * 0.8); x.lineTo(5, ly + lh - 1); x.stroke();
      if (s.phase === 'cork') {
        rr(x, -6, -bh2 + 2, 12, 12, 3, '#f2c8d6', INK, 1.5);
        if (s.cork > 0) { x.strokeStyle = '#ff4fa0'; x.lineWidth = 3; x.beginPath(); x.arc(0, -bh2 + 8, 13, -PI / 2, -PI / 2 + PI * 2 * Math.min(1, s.cork / C.champ.corkHold)); x.stroke(); }
      }
      x.restore();
    },
    glassPos: function (g, n, i) {
      var x0 = g.bottle.x + g.bottle.w + 22, x1 = g.bucket.x - 18;
      var cx = n === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (n - 1);
      return { cx: cx, bot: g.M.y + g.M.h - 4, h: Math.min(84, g.M.h - 30) };
    },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s, b = g.bottle, self = this;
      for (var i = 0; i < s.n; i++) this.drawGlass(x, this.glassPos(g, s.n, i), s, i, t);
      this.drawBottle(x, s, b, t);
      if (s.corkFly >= 0 && s.corkFly < 0.7) { var p = s.corkFly / 0.7, sp0 = this.spout(b); this.drawCork(x, sp0.x - 6 + p * 40, sp0.y - 12 - p * 40 + p * p * 60); text(x, 'ポン！', sp0.x + 26, sp0.y, 14, '#ffe07a', 'center', 'middle', '#a0105a'); }
      // 注いでいる線
      if (s.hold === 'pour') {
        var G2 = this.glassPos(g, s.n, s.cur), top2 = G2.bot - G2.h, lv2 = Math.min(1, s.fills[s.cur]) * G2.h * 0.62;
        var sp1 = this.spout(b), nx = sp1.x, ny = sp1.y;
        x.strokeStyle = this.stream; x.lineWidth = 3.5;
        x.beginPath(); x.moveTo(nx, ny); x.quadraticCurveTo(G2.cx, ny, G2.cx, this.liquidTop(G2, s.fills[s.cur])); x.stroke();
      }
      // アイスペール＋トング
      var k2 = g.bucket;
      rr(x, k2.x, k2.y, k2.w, k2.h, 6, '#c8d0dc', INK, 2.5);
      text(x, '氷', k2.x + k2.w / 2, k2.y + k2.h / 2 + 3, 16, '#4a6a8a', 'center', 'middle');
      for (var q = 0; q < 4; q++) rr(x, k2.x + 6 + q * 11, k2.y - 6 + (q % 2) * 3, 10, 10, 2, 'rgba(255,255,255,0.9)', '#8ab8d8', 1);
      var tg = g.tongs, tcx = tg.x + tg.w / 2, tdy = s.iceFly.length ? 10 : 0;
      x.strokeStyle = '#a8b0bc'; x.lineWidth = 4;
      x.beginPath(); x.moveTo(tcx - 4, k2.y - 54 + tdy); x.lineTo(tcx - 10, k2.y - 14 + tdy); x.moveTo(tcx + 4, k2.y - 54 + tdy); x.lineTo(tcx + 10, k2.y - 14 + tdy); x.stroke();
      x.strokeStyle = INK; x.lineWidth = 1.5; x.beginPath(); x.arc(tcx, k2.y - 56 + tdy, 5, PI, 0); x.stroke();
      s.iceFly.forEach(function (f) {
        var G3 = self.glassPos(g, s.n, f.i), p = f.t / 0.3, top3 = G3.bot - G3.h;
        var fx = tcx + (G3.cx - tcx) * p, fy = k2.y - 20 + (top3 + G3.h * 0.5 - k2.y + 20) * p - Math.sin(p * PI) * 30;
        rr(x, fx - 4, fy - 4, 8, 8, 2, 'rgba(255,255,255,0.9)', '#8ab8d8', 1);
      });
      // ステップ表示
      var labels = ['①せん', '②氷', '③注ぐ'], ph = { cork: 0, ice: 1, pour: 2 }[s.phase];
      labels.forEach(function (l, i) { rr(x, B.x + 6 + i * 58, g.a.btn.y + 6, 54, 24, 6, i === ph ? '#ff4fa0' : (i < ph ? '#5a8a5a' : '#3a2a5a'), '#ffffff', 1.5); var ul = K.uiLight; K.uiLight = false; text(x, l, B.x + 33 + i * 58, g.a.btn.y + 18, 12, '#ffffff', 'center', 'middle'); K.uiLight = ul; });   // 色のついたボタンの上の文字は白のまま
      text(x, 'グラス ' + s.n + 'こ', B.x + B.w - 8, g.a.btn.y + 22, 12, '#ffe07a', 'right', 'middle');
    },
    down: function (T, px, py, api, B) {
      var g = this.geo(B), s = T.s;
      if (hit({ x: g.bottle.x - 8, y: g.bottle.y - 16, w: g.bottle.w + 16, h: g.bottle.h + 16 }, px, py)) {
        if (s.phase === 'cork') s.hold = 'cork';
        else if (s.phase === 'pour') { s.hold = 'pour'; api.pour(true, 'champ'); }
        else api.hint('先にグラスに氷を入れてね');
        return;
      }
      // 氷：グラスをタップするとそのグラスに1こ。トングをタップすると、まだ注いでいないグラスに順番に1こ
      var target = -1;
      for (var gi = s.cur; gi < s.n; gi++) { var GP = this.glassPos(g, s.n, gi); if (hit({ x: GP.cx - 15, y: GP.bot - GP.h - 12, w: 30, h: GP.h + 14 }, px, py)) target = gi; }
      if (target < 0 && hit(g.tongs, px, py)) {
        for (var lv = 0; lv < 3 && target < 0; lv++) for (var gj = s.cur; gj < s.n; gj++) if (s.iceN[gj] === lv) { target = gj; break; }
      }
      if (target >= 0) {
        if (s.phase === 'cork') { api.hint('先にせんをぬいてね'); return; }
        s.iceN[target]++;
        api.sfx('ice');
        if (s.iceN[target] > 2) { api.finish(T, 'fail', '氷を入れすぎ！'); return; }
        s.iceFly.push({ t: 0, i: target });
        if (s.phase === 'ice' && s.iceN.every(function (k) { return k > 0; })) s.phase = 'pour';
      }
    },
    up: function (T, api) {
      var s = T.s;
      if (s.hold === 'cork') { s.hold = null; if (s.phase === 'cork') s.cork = 0; }
      else if (s.hold === 'pour') {
        s.hold = null; api.pour(false);
        if (s.fills[s.cur] > 0.04) {
          s.cur++;
          if (s.cur >= s.n) {
            var c = C.champ;
            var allGreat = s.fills.every(function (f) { return f >= c.great[0] && f <= c.great[1]; });
            var allGood = s.fills.every(function (f) { return f >= c.good[0] && f <= c.good[1]; });
            var two = s.iceN.filter(function (k) { return k >= 2; }).length;
            if (two && (allGreat || allGood)) T.minus = { v: two * c.ice2, label: '氷2こ×' + two + ' −' + two * c.ice2 };
            if (allGreat) api.finish(T, 'great', 'カンパーイ！');
            else if (allGood) api.finish(T, 'good', 'ちょっとバラつき');
            else api.finish(T, 'fail', '量がバラバラ…');
          }
        }
      }
    }
  };

  // ⑩ ブランデー（超レア）：シャンパンと同じ操作、グラスはショット
  D.brandy = Object.assign({}, D.champ, {
    name: 'ブランデー', icon: 'brandy', rare: true, scoreKey: 'superRare', stream: '#c87a2a',
    how: function (T) {
      var s = T.s;
      if (s.phase === 'cork') return ['①ティアラ（せん）を長おしして、ぬこう'];
      if (s.phase === 'ice') return ['②グラス（かトング）をタップで氷1こ', '2こでもOK（少し減点）、3こはしっぱい'];
      return ['③ボトルを長おしで注ぐ（はなすと次のグラス）', 'ぜんぶちょうどいい量なら大成功'];
    },
    geo: function (B) {
      var g = D.champ.geo.call(this, B), M = g.M;
      g.bottle = { x: M.x + 6, y: M.y + M.h - 124, w: 66, h: 120 };
      return g;
    },
    glassPos: function (g, n, i) { var G = D.champ.glassPos.call(this, g, n, i); G.h = 44; return G; },
    liquidTop: function (G, f) { return G.bot - 6 - Math.min(1, f) * (G.h - 10); },
    spout: function (b) { return { x: b.x + b.w / 2, y: b.y + b.h - 100 }; },
    drawCork: function (x, cx, cy) { tiara(x, cx + 6, cy + 10, 1); },
    drawGlass: function (x, G, s, i, t) {
      var top = G.bot - G.h, tw = 13, bw = 10;
      x.save(); x.beginPath(); x.moveTo(G.cx - tw, top); x.lineTo(G.cx + tw, top); x.lineTo(G.cx + bw, G.bot - 6); x.lineTo(G.cx - bw, G.bot - 6); x.closePath(); x.clip();
      x.fillStyle = 'rgba(230,246,255,0.3)'; x.fillRect(G.cx - 15, top, 30, G.h);
      var ly = this.liquidTop(G, s.fills[i]);
      if (s.fills[i] > 0) { x.fillStyle = '#c87a2a'; x.fillRect(G.cx - 15, ly, 30, G.bot - ly); x.fillStyle = '#e8a860'; x.fillRect(G.cx - 15, ly, 30, 1.5); }
      var nIce2 = s.iceN[i] - s.iceFly.filter(function (f) { return f.i === i; }).length;
      for (var ic2 = 0; ic2 < nIce2; ic2++) rr(x, G.cx - 5 + (ic2 ? 2 : 0), G.bot - 17 - ic2 * 9, 10, 10, 2, 'rgba(255,255,255,0.75)', '#8ab8d8', 1);
      x.restore();
      x.strokeStyle = INK; x.lineWidth = 2;
      x.beginPath(); x.moveTo(G.cx - tw, top); x.lineTo(G.cx - bw, G.bot - 6); x.lineTo(G.cx + bw, G.bot - 6); x.lineTo(G.cx + tw, top); x.stroke();
      rr(x, G.cx - bw - 1, G.bot - 7, bw * 2 + 2, 6, 2, '#dff2ff', INK, 1.5);
      if (s.phase === 'pour' && i === s.cur) text(x, '▼', G.cx, top - 6, 12, '#ff4fa0', 'center');
    },
    drawBottle: function (x, s, b, t) {
      var cx = b.x + b.w / 2, bot = b.y + b.h;
      // 取っ手
      x.strokeStyle = '#d8b050'; x.lineWidth = 6; x.beginPath(); x.arc(cx + 30, bot - 30, 11, -1.3, 1.4); x.stroke();
      x.strokeStyle = '#f6f4f8'; x.lineWidth = 3.5; x.beginPath(); x.arc(cx + 30, bot - 30, 11, -1.3, 1.4); x.stroke();
      // プードル（白・パールっぽい）
      var hy = bot - 74;
      ellp(x, cx - 17, hy + 8, 7, 13, '#eceaf2', INK, 1.5); ellp(x, cx + 17, hy + 8, 7, 13, '#eceaf2', INK, 1.5);
      ellp(x, cx, bot - 50, 18, 12, '#f6f4fa', INK, 1.5);
      [[-12, -8], [0, -14], [12, -8], [-15, 4], [15, 4], [-8, -14], [8, -14]].forEach(function (d) { ellp(x, cx + d[0], hy + d[1], 7, 7, '#f6f4fa', INK, 1.2); });
      ellp(x, cx, hy, 17, 16, '#f8f6fc');
      ellp(x, cx - 6, hy - 6, 6, 3, 'rgba(255,200,230,0.35)'); ellp(x, cx + 7, hy + 4, 5, 2.5, 'rgba(190,220,255,0.35)');
      ellp(x, cx - 6.5, hy - 1, 2.4, 2.6, '#1b1418'); ellp(x, cx + 6.5, hy - 1, 2.4, 2.6, '#1b1418');
      ellp(x, cx - 7.2, hy - 1.8, 0.8, 0.8, '#ffffff'); ellp(x, cx + 5.8, hy - 1.8, 0.8, 0.8, '#ffffff');
      ellp(x, cx, hy + 5, 2.6, 2, '#1b1418');
      x.strokeStyle = '#1b1418'; x.lineWidth = 1; x.beginPath(); x.moveTo(cx - 3, hy + 9); x.quadraticCurveTo(cx, hy + 7, cx + 3, hy + 9); x.stroke();
      ellp(x, cx - 12, bot - 50, 5, 4, '#f6f4fa', INK, 1.2); ellp(x, cx + 10, bot - 50, 5, 4, '#f6f4fa', INK, 1.2);
      // ティーカップ（白・金のふち）
      x.fillStyle = '#f6f4f8'; x.strokeStyle = INK; x.lineWidth = 2;
      x.beginPath(); x.moveTo(cx - 32, bot - 48); x.quadraticCurveTo(cx - 30, bot - 8, cx - 16, bot - 6); x.lineTo(cx + 16, bot - 6); x.quadraticCurveTo(cx + 30, bot - 8, cx + 32, bot - 48); x.closePath(); x.fill(); x.stroke();
      ellp(x, cx, bot - 48, 32, 4, null, '#d8b050', 2);
      ellp(x, cx, bot - 4, 18, 3, '#f6f4f8', '#d8b050', 1.5);
      ellp(x, cx - 18, bot - 30, 4, 10, 'rgba(200,220,255,0.35)');
      // オレンジのハート
      var hx = cx - 2, hy2 = bot - 30;
      var gr = x.createLinearGradient(hx - 14, hy2 - 12, hx + 12, hy2 + 14); gr.addColorStop(0, '#ffe7a0'); gr.addColorStop(0.5, '#f8b848'); gr.addColorStop(1, '#f6d070');
      x.fillStyle = gr; x.beginPath(); x.moveTo(hx, hy2 + 15);
      x.bezierCurveTo(hx - 20, hy2 + 2, hx - 14, hy2 - 14, hx, hy2 - 6); x.bezierCurveTo(hx + 14, hy2 - 14, hx + 20, hy2 + 2, hx, hy2 + 15); x.fill();
      x.strokeStyle = '#c8902a'; x.lineWidth = 1.2; x.stroke();
      ellp(x, hx - 6, hy2 - 4, 3, 2, 'rgba(255,255,255,0.7)');
      // ティアラ（せん）
      var ty = bot - 94;
      if (s.phase === 'cork') {
        tiara(x, cx, ty, 1);
        if (s.cork > 0) { x.strokeStyle = '#ff4fa0'; x.lineWidth = 3; x.beginPath(); x.arc(cx, ty, 14, -PI / 2, -PI / 2 + PI * 2 * Math.min(1, s.cork / C.champ.corkHold)); x.stroke(); }
      } else ellp(x, cx, ty + 4, 4, 2, '#5a3a20', INK, 1);
    }
  });
  function tiara(x, cx, cy, k) {
    x.fillStyle = '#e8c060'; x.strokeStyle = '#a8802a'; x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(cx - 10 * k, cy + 4 * k); x.lineTo(cx - 9 * k, cy - 3 * k); x.lineTo(cx - 5 * k, cy + 1 * k); x.lineTo(cx, cy - 7 * k); x.lineTo(cx + 5 * k, cy + 1 * k); x.lineTo(cx + 9 * k, cy - 3 * k); x.lineTo(cx + 10 * k, cy + 4 * k); x.closePath(); x.fill(); x.stroke();
    ellp(x, cx, cy - 1 * k, 2 * k, 2 * k, '#fff2c0');
  }

  // ⑪ カードあわせ（お店のボードゲーム）：場と同じ色か同じ数字のカードを出す
  var CCOL = [['赤', '#e0242c'], ['青', '#2a6ad8'], ['緑', '#2a9a4a'], ['黄', '#f0b820']];
  function colorCard(x, cx, cy, w, h, c, n, up) {
    rr(x, cx - w / 2 + 2, cy - h / 2 + 3, w, h, 6, 'rgba(0,0,0,0.3)');
    rr(x, cx - w / 2, cy - h / 2 - (up ? 6 : 0), w, h, 6, '#ffffff', INK, 2);
    rr(x, cx - w / 2 + 4, cy - h / 2 + 4 - (up ? 6 : 0), w - 8, h - 8, 4, CCOL[c][1]);
    text(x, String(n), cx, cy + 2 - (up ? 6 : 0), Math.round(h * 0.45), '#ffffff', 'center', 'middle', INK);
    text(x, String(n), cx - w / 2 + 9, cy - h / 2 + 13 - (up ? 6 : 0), 10, '#ffffff', 'center', 'middle');
  }
  D.cardgame = {
    name: 'カードあわせ', icon: 'cardgame',
    how: ['場のカードと同じ色か、同じ数字のカードを出そう', 'ちがうカードを出すと失敗'],
    init: function (T) {
      var top = { c: Math.floor(Math.random() * 4), n: Math.floor(Math.random() * 10) }, hand = [];
      var ok = function (k) { return k.c === top.c || k.n === top.n; };
      var good = 1 + (Math.random() < 0.35 ? 1 : 0), tries = 0;
      while (hand.length < 5 && tries < 500) {
        tries++;
        var k = { c: Math.floor(Math.random() * 4), n: Math.floor(Math.random() * 10) };
        if (hand.some(function (h) { return h.c === k.c && h.n === k.n; }) || (k.c === top.c && k.n === top.n)) continue;
        var cnt = hand.filter(ok).length;
        if (ok(k) ? cnt < good : hand.length - cnt < 5 - good) hand.push(k);
      }
      for (var i = hand.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), tmp = hand[i]; hand[i] = hand[j]; hand[j] = tmp; }
      T.s = { top: top, hand: hand, play: -1, t: 0 };
    },
    update: function (T, dt, api) {
      var s = T.s;
      if (s.play >= 0) { s.t += dt; if (s.t > 0.45) { var k = s.hand[s.play], ok = k.c === s.top.c || k.n === s.top.n; s.play = -2; api.finish(T, ok ? 'great' : 'fail', ok ? 'ナイス！' : 'そのカードは出せない…'); } }
    },
    geo: function (B) {
      var a = areas(B), M = a.M, cx = a.cx;
      var cw = 44, ch = 64, hand = [];
      for (var i = 0; i < 5; i++) hand.push({ cx: cx + (i - 2) * 50, cy: M.y + M.h - ch / 2 - 4, w: cw, h: ch });
      return { a: a, top: { cx: cx, cy: M.y + 46, w: 52, h: 76 }, hand: hand };
    },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s;
      // 山札と場
      rr(x, g.top.cx - 86, g.top.cy - 34, 46, 68, 6, '#3a2a5a', '#ffffff', 2);
      text(x, '★', g.top.cx - 63, g.top.cy, 18, '#ffe07a', 'center', 'middle');
      colorCard(x, g.top.cx, g.top.cy, g.top.w, g.top.h, s.top.c, s.top.n);
      text(x, '場のカード', g.top.cx + 56, g.top.cy - 22, 10, '#d8c8e8', 'left', 'middle');
      text(x, CCOL[s.top.c][0] + 'の ' + s.top.n, g.top.cx + 56, g.top.cy - 6, 13, '#ffffff', 'left', 'middle');
      s.hand.forEach(function (k, i) {
        if (i === s.play && s.t > 0) {
          var p = Math.min(1, s.t / 0.3), H = g.hand[i];
          colorCard(x, H.cx + (g.top.cx - H.cx) * p, H.cy + (g.top.cy - H.cy) * p, H.w, H.h, k.c, k.n);
          return;
        }
        if (i === s.play) return;
        var H2 = g.hand[i];
        colorCard(x, H2.cx, H2.cy, H2.w, H2.h, k.c, k.n, false);
      });
      text(x, 'てふだ（タップして出す）', B.x + 10, g.a.btn.y + 22, 11, '#d8c8e8', 'left', 'middle');
    },
    down: function (T, px, py, api, B) {
      var g = this.geo(B), s = T.s;
      if (s.play !== -1) return;
      g.hand.forEach(function (H, i) { if (hit({ x: H.cx - H.w / 2 - 2, y: H.cy - H.h / 2 - 4, w: H.w + 4, h: H.h + 8 }, px, py)) { s.play = i; s.t = 0; api.sfx('tap', 2); } });
    },
    up: function () {}
  };

  // ⑫ ハイロー：伏せたカードは表のカードより大きい？小さい？（はずれてもマイナスなし）
  var RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var SUIT = [['♠', INK], ['♥', '#e0242c'], ['♦', '#e0242c'], ['♣', INK]];
  function playCard(x, cx, cy, w, h, r, su, back, flip) {
    var sx = flip == null ? 1 : Math.abs(Math.cos(flip * PI));
    if (flip != null && flip < 0.5) back = true;
    x.save(); x.translate(cx, cy); x.scale(Math.max(0.05, sx), 1);
    rr(x, -w / 2 + 2, -h / 2 + 3, w, h, 6, 'rgba(0,0,0,0.3)');
    if (back) {
      rr(x, -w / 2, -h / 2, w, h, 6, '#ffffff', INK, 2);
      rr(x, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 4, '#a8343a');
      x.save(); x.beginPath(); x.rect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8); x.clip();
      x.strokeStyle = 'rgba(255,255,255,0.4)'; x.lineWidth = 1;
      for (var d = -h; d < w + h; d += 8) { x.beginPath(); x.moveTo(-w / 2 + 4 + d, -h / 2 + 4); x.lineTo(-w / 2 + 4 + d - h, h / 2 - 4); x.stroke(); }
      x.restore();
      text(x, '?', 0, 2, 28, '#ffffff', 'center', 'middle', INK);
    } else if (r === 0) {   // ジョーカー
      rr(x, -w / 2, -h / 2, w, h, 6, '#ffffff', INK, 2);
      var jc = ['#e0242c', '#2a6ad8', '#2a9a4a', '#f0a020'];
      'JOKER'.split('').forEach(function (ch, i) { text(x, ch, -w / 2 + 8, -h / 2 + 10 + i * 9, 8, jc[i % 4], 'center', 'middle'); });
      x.fillStyle = '#f2c14e'; x.beginPath(); [-12, -6, -6, -20, 0, -8, 6, -20, 12, -6, 9, 4, -9, 4].forEach(function (v, i, a) { if (i % 2) return; if (i) x.lineTo(v, a[i + 1]); else x.moveTo(v, a[i + 1]); }); x.closePath(); x.fill();   // 道化の帽子
      ellp(x, -6, -21, 2.4, 2.4, '#e0242c'); ellp(x, 6, -21, 2.4, 2.4, '#2a6ad8'); ellp(x, 0, -10, 2, 2, '#2a9a4a');
      ellp(x, 0, 12, 9, 9, '#fbe0d0', INK, 1.2); x.fillStyle = INK; x.fillRect(-4, 10, 2, 2); x.fillRect(2, 10, 2, 2);
      x.strokeStyle = '#c84a5a'; x.lineWidth = 1.5; x.beginPath(); x.arc(0, 14, 4, 0.15 * PI, 0.85 * PI); x.stroke();
    } else {
      rr(x, -w / 2, -h / 2, w, h, 6, '#ffffff', INK, 2);
      text(x, RANK[r], -w / 2 + 10, -h / 2 + 13, 13, SUIT[su][1], 'center', 'middle');
      text(x, SUIT[su][0], -w / 2 + 10, -h / 2 + 27, 11, SUIT[su][1], 'center', 'middle');
      text(x, RANK[r], 0, 4, 34, SUIT[su][1], 'center', 'middle');
      text(x, SUIT[su][0], w / 2 - 10, h / 2 - 12, 14, SUIT[su][1], 'center', 'middle');
    }
    x.restore();
  }
  D.hilo = {
    name: 'ハイロー', icon: 'hilo',
    how: ['ふせたカードは、表のカードより大きい？小さい？', 'あたれば点数、はずれてもマイナスなし'],
    init: function (T) {
      var open = 2 + Math.floor(Math.random() * 11), hid = 1 + Math.floor(Math.random() * 12);
      if (hid >= open) hid++;   // ふせたカードは表と同じ数字にしない（A〜Kのうち表以外の12しゅるいから）
      if (Math.random() < C.hiloJoker) hid = 0;   // たまにジョーカー（リリロゼルール：あたり＋ショット）
      T.s = { open: open, hid: hid, su1: Math.floor(Math.random() * 4), su2: Math.floor(Math.random() * 4), pick: null, t: 0 };
    },
    update: function (T, dt, api) {
      var s = T.s;
      if (!s.pick) return;
      s.t += dt;
      if (s.t > 0.45 && !s.done) {
        s.done = true;
        if (s.hid === 0) { api.finish(T, 'great', 'ジョーカー！あたり＋ショット'); if (api.shot) api.shot(T); }
        else if ((s.hid > s.open) === (s.pick === 'hi')) api.finish(T, 'great', 'あたり！');
        else api.finish(T, 'miss', 'はずれ…でもセーフ');
      }
    },
    geo: function (B) {
      var a = areas(B), M = a.M, cx = a.cx, cy = M.y + M.h / 2 - 6;
      return { a: a, open: { cx: cx - 30, cy: cy }, hid: { cx: cx + 30, cy: cy },
        lo: { x: B.x + 6, y: cy - 34, w: 58, h: 68 }, hi: { x: B.x + B.w - 64, y: cy - 34, w: 58, h: 68 } }; // 左LOW・右HIGH
    },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s;
      playCard(x, g.open.cx, g.open.cy, 50, 76, s.open, s.su1, false);
      playCard(x, g.hid.cx, g.hid.cy, 50, 76, s.hid, s.su2, !s.pick, s.pick ? Math.min(1, s.t / 0.25) : null);
      text(x, '表', g.open.cx, g.open.cy + 56, 11, '#d8c8e8', 'center');
      text(x, 'ふせたカード', g.hid.cx, g.hid.cy + 56, 11, '#d8c8e8', 'center');
      [['hi', 'HIGH', '大きい', '#e0242c', '▲'], ['lo', 'LOW', '小さい', '#2a6ad8', '▼']].forEach(function (b) {
        var r = g[b[0]], on = s.pick === b[0], dim = s.pick && !on;
        rr(x, r.x + 2, r.y + 3, r.w, r.h, 8, dim ? 'rgba(0,0,0,0.2)' : '#2a0a1e');
        rr(x, r.x, r.y, r.w, r.h, 8, dim ? '#5a4a6a' : b[3], '#ffffff', on ? 3 : 2);
        text(x, b[4], r.x + r.w / 2, r.y + 17, 14, '#ffffff', 'center', 'middle');
        text(x, b[1], r.x + r.w / 2, r.y + 36, 15, '#ffffff', 'center', 'middle');
        text(x, b[2], r.x + r.w / 2, r.y + 54, 10, '#ffffff', 'center', 'middle');
      });
      text(x, '表は2〜Q、ふせたカードはA〜K（たまにジョーカー）', B.x + B.w / 2, g.a.btn.y + 22, 11, '#d8c8e8', 'center', 'middle');
    },
    down: function (T, px, py, api, B) {
      var g = this.geo(B), s = T.s;
      if (s.pick) return;
      if (hit(g.hi, px, py)) s.pick = 'hi'; else if (hit(g.lo, px, py)) s.pick = 'lo';
      if (s.pick) { s.t = 0; api.sfx('tap', 4); }
    },
    up: function () {}
  };

  // ⑨ チェキ撮影
  var POSES = [
    { id: 'heart', name: 'ハート' }, { id: 'peace', name: 'ピース' },
    { id: 'neko', name: 'ねこ' }, { id: 'banzai', name: 'ばんざい' }
  ];
  K.POSES = POSES;
  D.cheki = {
    name: 'チェキ', icon: 'cheki',
    how: function (T) { return ['リクエストのポーズになったしゅんかんに', 'シャッター！（おそいと目をつぶっちゃう）']; },
    init: function (T) {
      var req = Math.floor(Math.random() * POSES.length);
      var cur = (req + 1 + Math.floor(Math.random() * (POSES.length - 1))) % POSES.length;
      T.s = { req: req, cur: cur, prev: -1, tau: 0, since: 1 };
    },
    update: function (T, dt) {
      var s = T.s, Dd = C.cheki.period;
      s.tau += dt;
      if (s.tau >= Dd) {
        s.tau -= Dd; s.prev = s.cur;
        var nx;
        if (s.since >= 2 && s.cur !== s.req) nx = s.req;
        else { do { nx = Math.floor(Math.random() * POSES.length); } while (nx === s.cur); }
        s.cur = nx; s.since = nx === s.req ? 0 : s.since + 1;
      }
    },
    geo: function (B) {
      var a = areas(B), M = a.M;
      var fw = 170, fh = Math.min(M.h, 168);
      return { a: a, frame: { x: a.cx - fw / 2 - 30, y: M.y + (M.h - fh) / 2, w: fw, h: fh }, shut: { cx: B.x + B.w - 40, cy: M.y + M.h / 2 + 6, r: 30 } };
    },
    face: function (s) { return s.tau >= C.cheki.period - C.cheki.blink ? 'blink' : 'idle'; },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s, F = g.frame;
      if (S.chekiBg) { S.chekiBg(x, F.x, F.y, F.w, F.h, t); x.strokeStyle = INK; x.lineWidth = 2; x.strokeRect(F.x, F.y, F.w, F.h); }   // お店のチェキスポット（テーマ）
      else rr(x, F.x, F.y, F.w, F.h, 8, '#ffd8e8', INK, 2);
      if (!S.chekiBg) for (var k = 0; k < 8; k++) star4(x, F.x + 14 + (k * 47) % (F.w - 20), F.y + 16 + (k * 31) % (F.h - 24), 3 + (Math.floor(t * 4) + k) % 3, 'rgba(255,255,255,0.9)');
      var img = S.pose(POSES[s.cur].id, this.face(s));
      var k3 = 3, iw = img.width * k3, ih = img.height * k3;
      x.save(); x.beginPath(); x.rect(F.x + 2, F.y + 2, F.w - 4, F.h - 4); x.clip();
      sprite(x, img, F.x + F.w / 2 - iw / 2, F.y + F.h - ih + 24, k3);
      x.restore();
      // わく
      x.strokeStyle = '#ffffff'; x.lineWidth = 3;
      [[F.x + 8, F.y + 8, 1, 1], [F.x + F.w - 8, F.y + 8, -1, 1], [F.x + 8, F.y + F.h - 8, 1, -1], [F.x + F.w - 8, F.y + F.h - 8, -1, -1]].forEach(function (c) {
        x.beginPath(); x.moveTo(c[0], c[1] + 14 * c[3]); x.lineTo(c[0], c[1]); x.lineTo(c[0] + 14 * c[2], c[1]); x.stroke();
      });
      // リクエスト
      rr(x, B.x + 6, g.a.btn.y + 4, 150, 28, 8, '#ffffff', INK, 2);
      text(x, 'リクエスト：' + POSES[s.req].name, B.x + 81, g.a.btn.y + 18, 14, '#e0242c', 'center', 'middle');
      // シャッター
      var sh = g.shut;
      ellp(x, sh.cx, sh.cy + 3, sh.r, sh.r, '#a0105a');
      ellp(x, sh.cx, sh.cy, sh.r, sh.r, '#ff4fa0', '#ffffff', 3);
      ellp(x, sh.cx, sh.cy, sh.r * 0.55, sh.r * 0.55, '#ffffff');
      rr(x, sh.cx - 10, sh.cy - 6, 20, 14, 3, INK); rr(x, sh.cx - 5, sh.cy - 9, 8, 4, 1.5, INK);
      ellp(x, sh.cx, sh.cy + 1, 4.5, 4.5, '#ffffff'); ellp(x, sh.cx, sh.cy + 1, 2.5, 2.5, INK);
      text(x, 'シャッター', sh.cx, sh.cy + sh.r + 14, 11, '#ffc2d6', 'center');
    },
    down: function (T, px, py, api, B) {
      var g = this.geo(B), s = T.s, sh = g.shut;
      if (Math.hypot(px - sh.cx, py - sh.cy) > sh.r + 10 && !hit(g.frame, px, py)) return;
      var c = C.cheki, grade, face = this.face(s), pose = s.cur;
      if (s.cur === s.req) grade = face === 'blink' ? 'good' : 'great';
      else if (s.prev === s.req && s.tau < c.late) { grade = 'good'; face = 'blink'; pose = s.prev; }
      else grade = 'fail';
      api.sfx('shutter');
      api.photo({ pose: POSES[pose].id, face: face, grade: grade });
      api.finish(T, grade, grade === 'great' ? 'いい写真！' : (grade === 'good' ? '目をつぶっちゃった' : 'ポーズがちがう…'));
    },
    up: function () {}
  };

  // ---------------- ソフトドリンク（右上のボタンだけ） ----------------
  function soft(id, name, icon, label, col, fizz) {
    return {
      name: name, icon: icon,
      how: [label.join('') + 'のボタンを長おしで注ぐ', '9わり以上で手をはなすと提供。なみなみは入れすぎ'],
      init: function (T) { T.s = { v: 0, hold: false }; },
      update: function (T, dt, api) {
        var s = T.s;
        if (!s.hold) return;
        s.v += C.soft.rate * dt;
        if (s.v > 1) { s.hold = false; api.pour(false); api.finish(T, 'fail', 'あふれた…'); }
      },
      geo: function (B) {
        var a = areas(B), M = a.M, cx = a.cx, gh = Math.min(104, M.h - 60);
        return { a: a, B: { x: cx + 22, y: M.y + 2, w: 78, h: 42 }, glass: { cx: cx, top: M.y + M.h - 4 - gh, bot: M.y + M.h - 4, tw: TUMBLER ? 54 : 70, bw: TUMBLER ? 46 : 56 } };
      },
      draw: function (x, T, B, t) {
        var g = this.geo(B), s = T.s, G = g.glass, r = g.B;
        rr(x, r.x, r.y, r.w, r.h, 6, s.hold ? '#fff6d8' : '#f2ece4', INK, 2);
        rr(x, r.x + 4, r.y + 4, 10, r.h - 8, 3, col, INK, 1);
        label.forEach(function (l, i) { text(x, l, r.x + 16 + (r.w - 16) / 2, r.y + (label.length > 1 ? 14 : 21) + i * 14, l.length > 5 ? 10 : 12, INK, 'center', 'middle'); });
        rr(x, r.x + r.w / 2 - 5, r.y + r.h, 10, 10, 2, '#8a92a0', INK, 1.5);
        var H = G.bot - G.top;
        x.save();
        x.beginPath(); x.moveTo(G.cx - G.tw / 2 + 3, G.top); x.lineTo(G.cx + G.tw / 2 - 3, G.top); x.lineTo(G.cx + G.bw / 2 - 3, G.bot - 3); x.lineTo(G.cx - G.bw / 2 + 3, G.bot - 3); x.closePath(); x.clip();
        var ih = H - 3, yv = G.bot - 3 - Math.min(1, s.v) * ih;
        x.fillStyle = 'rgba(230,246,255,0.25)'; x.fillRect(G.cx - 50, G.top, 100, H);
        x.fillStyle = col; x.fillRect(G.cx - 50, yv, 100, G.bot - yv);
        if (s.v > 0.03) { x.fillStyle = fizz ? '#c89a7a' : 'rgba(255,255,255,0.35)'; x.fillRect(G.cx - 50, yv, 100, 2); }
        if (fizz) for (var k = 0; k < 9; k++) { var by = G.bot - 6 - ((t * 30 + k * 13) % Math.max(1, s.v * ih)); if (s.v > 0.05) ellp(x, G.cx - 26 + k * 6.5, by, 1.2, 1.2, 'rgba(255,230,210,0.75)'); }
        rr(x, G.cx - 16, G.top + 10, 14, 14, 3, 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0.8)', 1);
        rr(x, G.cx + 2, G.top + 18, 14, 14, 3, 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0.8)', 1);
        x.restore();
        x.strokeStyle = INK; x.lineWidth = 2.5;
        x.beginPath(); x.moveTo(G.cx - G.tw / 2, G.top); x.lineTo(G.cx - G.bw / 2, G.bot); x.lineTo(G.cx + G.bw / 2, G.bot); x.lineTo(G.cx + G.tw / 2, G.top); x.stroke();
        if (s.hold) {
          var fromX = r.x + r.w / 2, fy = r.y + r.h + 10;
          x.strokeStyle = col; x.lineWidth = 4;
          x.beginPath(); x.moveTo(fromX, fy); x.quadraticCurveTo(fromX, yv, G.cx + 8, yv); x.stroke();
        }
        if (s.v === 0) text(x, '長おし ↓', r.x + r.w / 2, r.y + r.h + 24, 12, '#ff4fa0', 'center');
        rr(x, B.x + 6, g.a.btn.y - 2, 84, 36, 8, '#3a9a5a', '#ffffff', 2.5); text(x, 'ソフト', B.x + 48, g.a.btn.y + 17, 15, '#ffffff', 'center', 'middle');
        text(x, '9わり以上ではなすと提供', B.x + B.w - 8, g.a.btn.y + 22, 10, '#d8c8e8', 'right', 'middle');
      },
      down: function (T, px, py, api, B) {
        var g = this.geo(B);
        if (!hit({ x: g.B.x - 4, y: g.B.y - 4, w: g.B.w + 8, h: g.B.h + 20 }, px, py)) return;
        T.s.hold = true; api.pour(true, 'sour');
        T.s.v += C.soft.tapMin;
      },
      up: function (T, api) {
        var s = T.s;
        if (!s.hold) return;
        s.hold = false; api.pour(false);
        if (s.v >= C.soft.full) api.finish(T, 'good', 'いれすぎ！');
        else if (s.v >= C.soft.serve) api.finish(T, 'great', 'ちょうどいい！');
      }
    };
  }
  D.greentea = soft('greentea', '緑茶', 'greentea', ['緑茶'], '#a8d860', false);
  D.cola = soft('cola', 'コーラ', 'cola', ['コーラ'], '#4a2214', true);
  D.oolongtea = soft('oolongtea', 'ウーロン茶', 'oolongtea', ['ウーロン', '茶'], '#c8783a', false);

  // ---------------- ボーナス：ショット ----------------
  // 中身はたいてい透明。たまに青・緑・ピンク（見た目だけ）
  var SHOT_LIQ = [['#eef6ff', 'rgba(235,245,255,0.9)', 0.7], ['#3a8af0', '#3a8af0', 0.1], ['#56d060', '#56d060', 0.1], ['#ff7aa8', '#ff7aa8', 0.1]];
  D.shot = {
    name: 'ショット', icon: 'shot', bonus: true, scoreKey: 'shot',
    how: ['ボトルを長おしで注ぐ。はなすとそのまま提供', 'あふれなければ多いほどいい！ぴったりでボーナス'],
    init: function (T) {
      var r = Math.random(), k = 0, acc = 0;
      for (var i = 0; i < SHOT_LIQ.length; i++) { acc += SHOT_LIQ[i][2]; if (r < acc) { k = i; break; } }
      T.s = { v: 0, hold: false, liq: k };
    },
    update: function (T, dt, api) {
      var s = T.s;
      if (!s.hold) return;
      s.v += C.shot.rate * dt;
      if (s.v > 1) { s.hold = false; api.pour(false); api.finish(T, 'fail', 'あふれた！'); }
    },
    geo: function (B) {
      var a = areas(B), M = a.M;
      return { a: a, bottle: { x: M.x + 22, y: M.y + 20, w: 46, h: Math.min(170, M.h - 34) }, glass: { cx: a.cx + 62, bot: M.y + M.h - 8, h: 96, tw: 64, bw: 50 } };
    },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s, b = g.bottle, G = g.glass, L = SHOT_LIQ[s.liq];
      var top = G.bot - G.h, inner = G.h - 16;
      // グラス（底の厚いショットグラス）
      x.save();
      x.beginPath(); x.moveTo(G.cx - G.tw / 2 + 3, top); x.lineTo(G.cx + G.tw / 2 - 3, top); x.lineTo(G.cx + G.bw / 2 - 3, G.bot - 16); x.lineTo(G.cx - G.bw / 2 + 3, G.bot - 16); x.closePath(); x.clip();
      x.fillStyle = 'rgba(230,246,255,0.22)'; x.fillRect(G.cx - 40, top, 80, G.h);
      var ly = G.bot - 16 - Math.min(1, s.v) * inner;
      if (s.v > 0) { x.fillStyle = L[1]; x.fillRect(G.cx - 40, ly, 80, G.bot - ly); x.fillStyle = 'rgba(255,255,255,0.6)'; x.fillRect(G.cx - 40, ly, 80, 2); }
      x.restore();
      rr(x, G.cx - G.bw / 2, G.bot - 16, G.bw, 16, 3, 'rgba(220,236,250,0.75)', INK, 2);
      x.strokeStyle = INK; x.lineWidth = 2.5;
      x.beginPath(); x.moveTo(G.cx - G.tw / 2, top); x.lineTo(G.cx - G.bw / 2, G.bot - 16); x.moveTo(G.cx + G.tw / 2, top); x.lineTo(G.cx + G.bw / 2, G.bot - 16); x.stroke();
      x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillRect(G.cx - G.tw / 2 + 7, top + 6, 3, inner - 10);
      // ボトル（注ぐときにかたむく）
      var ang = s.hold ? -0.9 : 0;
      var tdx = 18, tdy = -34; x.save(); x.translate(b.x + b.w / 2, b.y + b.h); if (s.hold) { x.translate(tdx, tdy); } x.rotate(-ang);
      var bw = b.w, bh = b.h;
      function bp() { x.beginPath(); x.moveTo(-bw / 2, 0); x.lineTo(-bw / 2, -bh * 0.62); x.quadraticCurveTo(-bw / 2, -bh * 0.76, -8, -bh * 0.8); x.lineTo(-8, -bh + 8); x.lineTo(8, -bh + 8); x.lineTo(8, -bh * 0.8); x.quadraticCurveTo(bw / 2, -bh * 0.76, bw / 2, -bh * 0.62); x.lineTo(bw / 2, 0); x.closePath(); }
      x.fillStyle = 'rgba(225,240,255,0.35)'; bp(); x.fill();
      x.save(); bp(); x.clip(); x.fillStyle = L[1]; x.globalAlpha = s.liq ? 0.85 : 0.6; x.fillRect(-bw, -bh * 0.66, bw * 2, bh); x.restore();
      x.strokeStyle = INK; x.lineWidth = 2.5; bp(); x.stroke();
      rr(x, -9, -bh + 1, 18, 10, 3, '#2a2a30', INK, 1.5);
      rr(x, -bw / 2 + 5, -bh * 0.45, bw - 10, bh * 0.22, 3, '#fff6fa', INK, 1.2);
      text(x, 'SHOT', 0, -bh * 0.45 + bh * 0.11 + 1, 10, '#a0105a', 'center', 'middle');
      x.restore();
      if (s.hold) { var sx0 = b.x + b.w / 2 + tdx + Math.sin(0.9) * (b.h - 8), sy0 = b.y + b.h + tdy - Math.cos(0.9) * (b.h - 8); x.strokeStyle = L[0]; x.lineWidth = 3; x.beginPath(); x.moveTo(sx0, sy0); x.quadraticCurveTo(G.cx, sy0, G.cx, ly); x.stroke(); }
      if (s.v === 0) text(x, '長おし', b.x + b.w / 2, b.y - 2, 12, '#ff4fa0', 'center');
      rr(x, B.x + 6, g.a.btn.y - 2, 104, 36, 8, '#f0b820', '#ffffff', 2.5); text(x, 'ボーナス！', B.x + 58, g.a.btn.y + 17, 14, '#3a1a0a', 'center', 'middle');
      text(x, 'はなすと提供', B.x + B.w - 8, g.a.btn.y + 22, 10, '#d8c8e8', 'right', 'middle');
    },
    down: function (T, px, py, api, B) {
      var g = this.geo(B);
      if (hit({ x: g.bottle.x - 10, y: g.bottle.y - 10, w: g.bottle.w + 20, h: g.bottle.h + 20 }, px, py) || hit({ x: g.glass.cx - 40, y: g.glass.bot - g.glass.h - 10, w: 80, h: g.glass.h + 10 }, px, py)) { T.s.hold = true; api.pour(true, 'sour'); }
    },
    up: function (T, api) {
      var s = T.s, c = C.shot;
      if (!s.hold) return;
      s.hold = false; api.pour(false);
      if (s.v < 0.03) { s.v = 0; return; }
      if (s.v >= c.manteki) { T.plus = { v: c.mantekiBonus, label: 'まんテキショットボーナス' }; api.sfx('bonus'); api.finish(T, 'great', 'まんテキ！ぴったり！'); }
      else if (s.v >= c.great[0]) api.finish(T, 'great', 'クイッと一杯！');
      else if (s.v >= c.good[0]) api.finish(T, 'good', 'ちょっと少なめ');
      else api.finish(T, 'fail', '少なすぎ…');
    }
  };

  // ---------------- ★差し入れ（プレゼントボックス）：対戦で2位以下のときだけ。タップで開けるだけのごほうび ----------------
  // 中身は開けたときに決まる（K.giftRoll）。点も、てきぱきも、時間切れの回数も動かない。開けずに時間がたつと下げられるだけ
  var GIFT_LOOK = { bell: ['ベル', 'ベル +1'], bell3: ['ベル3こ', 'ベル +3'], mahjong: ['麻雀牌', 'ほかの全員にスピード麻雀！'], demae: ['中華料理屋の出前メニュー', 'ほかの全員に中華カード！'] };
  // 点だけ入る差し入れ（lo＝ふつう、hi＝ちょっといいもの）。名前と絵はお店ごと（TD.T.giftNames・giftArt）
  var GIFT_NAMES = TD.T.giftNames || { lo: 'お菓子の詰め合わせ', hi: 'コスメ' };
  K.giftName = function (k) { return GIFT_NAMES[k] || ''; };
  function giftLook(k) { if (k === 'lo' || k === 'hi') { var p = C.gift.pts[k]; return [GIFT_NAMES[k], GIFT_NAMES[k] + ' +' + p]; } return GIFT_LOOK[k] || GIFT_LOOK.bell; }
  // 点だけの差し入れの絵（30x30 の箱の中に描く）
  function giftItem(x, k, X, Y) {
    var art = TD.T.giftArt || 'cafe';
    x.save(); x.translate(X, Y);
    if (art === 'bar' && k === 'lo') {   // 温泉まんじゅう：箱に3こ
      rr(x, 1, 12, 28, 16, 3, '#f2e6c8', INK, 1.5);
      for (var i = 0; i < 3; i++) { ellp(x, 7 + i * 8, 18, 4.5, 3.6, '#a8642e', INK, 1); ellp(x, 6 + i * 8, 16.8, 1.6, 1, '#d0905a'); }
    } else if (art === 'bar') {   // 限定版ボドゲ：金のふちの箱とサイコロ
      rr(x, 1, 5, 24, 20, 2, '#2a3a6a', INK, 1.5); x.fillStyle = '#ffd040'; x.fillRect(3, 7, 20, 2); x.fillRect(3, 21, 20, 2);
      ellp(x, 13, 15, 5, 3.5, '#ffd040'); rr(x, 19, 18, 10, 10, 2, '#ffffff', INK, 1.2);
      x.fillStyle = INK; x.fillRect(21, 20, 2, 2); x.fillRect(25, 24, 2, 2); x.fillRect(23, 22, 2, 2);
    } else if (k === 'lo') {   // お菓子の詰め合わせ：仕切りの箱に丸いお菓子
      rr(x, 1, 9, 28, 18, 3, '#f8e0b8', INK, 1.5);
      var cols = ['#e07a5a', '#f2c64a', '#8ac06a', '#c08ad8', '#ff9ab8', '#a8642e'];
      for (var j = 0; j < 6; j++) ellp(x, 6 + (j % 3) * 9, 14 + Math.floor(j / 3) * 8, 3.4, 3, cols[j], INK, 0.8);
    } else {   // コスメ：口紅とコンパクト
      rr(x, 4, 12, 7, 16, 1.5, '#2a2228', INK, 1.2); rr(x, 5, 5, 5, 8, 2, '#e0306a', INK, 1);
      ellp(x, 20, 21, 8.5, 7, '#f2c8d8', INK, 1.3); ellp(x, 20, 20, 5.5, 4.4, '#ffe8f0'); ellp(x, 18.5, 18.6, 1.6, 1, '#ffffff');
    }
    x.restore();
  }
  // どの箱にもいっしょに入っている、お客さんが持ってきそうなおやつ・料理（絵と名前だけ。効果なし）。足すときは [アイコン名, 名前] をここに足して、icons.js に絵（14x14）を足す
  var GIFT_SNACKS = [['sn_donut', 'ドーナツ'], ['sn_macaron', 'マカロン'], ['sn_choux', 'シュークリーム'], ['sn_daifuku', 'いちご大福'], ['sn_pudding', 'プリン'], ['sn_cookie', 'クッキー缶'], ['sn_takoyaki', 'たこ焼き'], ['sn_katsusando', 'カツサンド'], ['sn_pizza', 'ピザ'], ['sn_gyoza', '餃子']];
  K.GIFT_SNACKS = GIFT_SNACKS;
  D.gift = {
    name: '差し入れ', icon: 'gift', staff: true, gift: true, scoreKey: 'jam',
    how: ['お客さんからの差し入れ！', '箱をタップして開けよう'],
    init: function (T) { T.s = { open: false, t: 0, k: null, sent: false, sn: GIFT_SNACKS[Math.floor(Math.random() * GIFT_SNACKS.length)] }; },
    update: function (T, dt, api) {
      var s = T.s; if (!s.open) return;
      s.t += dt;
      if (s.t >= 1.15 && !s.sent) { s.sent = true; T.giftKind = s.k; T.giftSnack = s.sn[1]; api.finish(T, 'great', s.sn[1] + 'と、' + giftLook(s.k)[0] + 'が入っていた！'); }
    },
    geo: function (B) { var a = areas(B), M = a.M; return { a: a, box: { x: a.cx - 46, y: M.y + M.h / 2 - 30, w: 92, h: 70 } }; },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s, b = g.box, dr = TD.T.ui === 'dreamy';
      var box = dr ? '#9ad4f2' : '#ff8ab8', dark = dr ? '#5aa2d2' : '#d8508a', rib = dr ? '#ff6aa8' : '#ffd040';
      var p = s.open ? Math.min(1, s.t / 0.35) : 0, wob = s.open ? 0 : Math.sin(t * 9) * (Math.floor(t * 1.5) % 2 ? 0 : 3);
      x.save(); x.translate(b.x + b.w / 2, b.y + b.h); x.rotate(wob * 0.02);
      rr(x, -b.w / 2, -b.h + 14, b.w, b.h - 14, 4, box, INK, 2.5);   // 箱
      x.fillStyle = rib; x.fillRect(-8, -b.h + 16, 16, b.h - 17); x.fillRect(-b.w / 2 + 2, -b.h / 2 + 2, b.w - 4, 12);
      x.restore();
      // ふた（開けると上に飛んでいく）
      var ly = b.y - p * 70, la = p * 0.5;
      x.save(); x.translate(b.x + b.w / 2, ly + 8); x.rotate(-la); x.globalAlpha = 1 - Math.max(0, p - 0.6) * 2.5;
      rr(x, -b.w / 2 - 6, -6, b.w + 12, 20, 4, dark, INK, 2.5); x.fillStyle = rib; x.fillRect(-8, -5, 16, 18);
      ellp(x, -14, -12, 16, 9, rib, INK, 1.5); ellp(x, 14, -12, 16, 9, rib, INK, 1.5); ellp(x, 0, -9, 6, 6, '#ffffff', INK, 1.2);
      x.restore();
      if (!s.open) {
        text(x, 'お客さんから差し入れ！', b.x + b.w / 2, b.y - 26, 13, '#ffe07a', 'center');
        text(x, 'タップで開ける', b.x + b.w / 2, b.y + b.h + 22, 12, '#ff4fa0', 'center');
        return;
      }
      // 中身がぴょこんと出る
      var q = Math.min(1, Math.max(0, (s.t - 0.2) / 0.35)), cy = b.y + 20 - q * 46, L = giftLook(s.k);
      var ptsK = s.k === 'lo' || s.k === 'hi';
      var ic = ptsK ? null : (s.k === 'mahjong' ? S.icon.mahjong : (s.k === 'demae' ? S.icon.chuka : S.icon.bell));
      for (var i = 0; i < 12; i++) { var an = i / 12 * Math.PI * 2 + t, r0 = 30 + q * 16; x.fillStyle = i % 2 ? '#fff6b0' : '#ff9ad0'; x.fillRect(b.x + b.w / 2 + Math.cos(an) * r0 - 1.5, cy + 14 + Math.sin(an) * r0 * 0.7 - 1.5, 3, 3); }
      var n = s.k === 'bell3' ? 3 : 1, sic = S.icon[s.sn[0]], tot = n + 1;
      if (sic) x.drawImage(sic, b.x + b.w / 2 - 15 + (0 - (tot - 1) / 2) * 30, cy, 30, 30);   // おやつ・料理
      if (ic) for (var j = 0; j < n; j++) x.drawImage(ic, b.x + b.w / 2 - 15 + (j + 1 - (tot - 1) / 2) * 30, cy, 30, 30);
      if (ptsK) giftItem(x, s.k, b.x + b.w / 2 - 15 + (1 - (tot - 1) / 2) * 30, cy);
      text(x, s.sn[1] + 'と、' + L[0] + 'が入っていた！', b.x + b.w / 2, b.y - 46, 12, '#ffe07a', 'center');
      text(x, L[1], b.x + b.w / 2, b.y + b.h + 22, 12, '#9ae8ff', 'center');
    },
    down: function (T, px, py, api, B) {
      var s = T.s; if (s.open) return;
      s.open = true; s.t = 0; s.k = K.giftRoll ? K.giftRoll() : 'bell'; api.sfx('bonus');
    },
    up: function () {}
  };

  // ---------------- 内勤さんの皿洗い（お通し10回ごとに発生） ----------------
  D.dish = {
    name: '皿洗い', icon: 'dish', staff: true, scoreKey: 'dish',
    how: ['画面をなでてお皿をごしごし（ひとなでで1まい）', '10まい洗ったら完了！（パソコンはクリックでもOK）'],
    init: function (T) { T.s = { n: this.plates || C.dish.plates, washed: 0, prog: 0, last: null, sp: null, bubbles: [], done: [] }; },
    update: function (T, dt, api) {
      var s = T.s;
      s.bubbles = s.bubbles.filter(function (b) { b.t += dt; return b.t < 0.8; });
      s.done = s.done.filter(function (d) { d.t += dt; return d.t < 0.6; });
      if (s.washed >= s.n && !s.fin) { s.fin = true; api.finish(T, 'great', T.def.jam ? '妨害クリア！' : 'お皿、きれいになった！'); }
    },
    geo: function (B) {
      var a = areas(B), M = a.M;
      return { a: a, sink: { x: M.x + 14, y: M.y + 30, w: M.w - 92, h: M.h - 40 }, rack: { x: M.x + M.w - 66, y: M.y + 30, w: 58, h: M.h - 40 } };
    },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s, k = g.sink, n = s.n;
      // シンク
      rr(x, k.x - 6, k.y - 6, k.w + 12, k.h + 12, 10, '#b8c0cc', INK, 2.5);
      rr(x, k.x, k.y, k.w, k.h, 6, '#6a8aa8', INK, 1.5);
      // 沈んでいるお皿
      var left = n - s.washed, cx = k.x + k.w / 2;
      for (var i = left - 1; i >= 0; i--) {
        var py = k.y + k.h - 22 - i * 5, px = cx + ((i * 37) % 9) - 4;
        ellp(x, px, py, 40, 11, '#e8eef4', INK, 1.2); ellp(x, px, py - 1, 25, 6, '#d0d8e0');
        if (i === left - 1) {
          var dirt = 1 - s.prog;
          x.globalAlpha = dirt; ellp(x, px - 10, py - 1, 6, 2.4, '#a8783a'); ellp(x, px + 9, py + 1, 5, 2, '#b88a4a'); ellp(x, px + 2, py - 3, 3, 1.4, '#906030'); x.globalAlpha = 1;
        } else { ellp(x, px - 8, py - 1, 5, 2, 'rgba(168,120,58,0.8)'); }
      }
      // 水
      x.fillStyle = 'rgba(150,200,240,0.35)'; x.fillRect(k.x + 2, k.y + 14, k.w - 4, k.h - 16);
      for (var w = 0; w < 4; w++) { x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(k.x + 10 + w * 30 + Math.sin(t * 2 + w) * 4, k.y + 20 + w * 9); x.lineTo(k.x + 26 + w * 30 + Math.sin(t * 2 + w) * 4, k.y + 20 + w * 9); x.stroke(); }
      // あわ
      s.bubbles.forEach(function (b) { var p = b.t / 0.8; x.globalAlpha = 1 - p; ellp(x, b.x, b.y - p * 14, b.r * (1 + p * 0.5), b.r * (1 + p * 0.5), 'rgba(255,255,255,0.85)', '#c8dcf0', 0.8); x.globalAlpha = 1; });
      // 水切りかご（洗ったお皿）
      var r = g.rack;
      var rs = Math.min(4.6, (r.w - 16) / n);
      for (var j = 0; j < s.washed; j++) ellp(x, r.x + 8 + j * rs, r.y + r.h - 42, 3, 24, '#ffffff', '#8a9aaa', 1.2);
      rr(x, r.x, r.y + r.h - 30, r.w, 30, 4, 'rgba(216,220,228,0.9)', INK, 2);
      for (var rl = 1; rl < 4; rl++) { x.strokeStyle = '#9aa2ae'; x.lineWidth = 1; x.beginPath(); x.moveTo(r.x + rl * r.w / 4, r.y + r.h - 28); x.lineTo(r.x + rl * r.w / 4, r.y + r.h - 2); x.stroke(); }
      s.done.forEach(function (d) { var p = d.t / 0.6; x.globalAlpha = 1 - p; text(x, 'キュッ', r.x + r.w / 2, r.y + r.h - 78 - p * 12, 11, '#9ae8ff', 'center', 'middle'); x.globalAlpha = 1; });
      text(x, 'あと ' + left + ' まい', k.x + k.w + 6, k.y - 14, 12, '#ffe07a', 'right', 'middle');
      // スポンジを持った手（内勤さん）
      var sp = s.sp || { x: cx + 30, y: k.y + 30 };
      ellp(x, sp.x + 14, sp.y + 14, 13, 9, '#f8d8c0', INK, 1.5);
      rr(x, sp.x - 16, sp.y - 10, 30, 18, 4, '#f6e05a', INK, 1.5);
      rr(x, sp.x - 16, sp.y - 10, 30, 6, 3, '#5ac85a', INK, 1.2);
      if (s.washed === 0 && s.prog === 0) text(x, 'ごしごし！', cx, k.y + 40, 13, '#ff4fa0', 'center', 'middle', '#1a1028');
      // メーター
      var by = g.a.btn.y + 8;
      text(x, '洗ったお皿', B.x + 8, by + 10, 11, '#ffc2d6');
      var qs = Math.min(13, (B.w - 92) / n);
      for (var q = 0; q < n; q++) ellp(x, B.x + 80 + q * qs, by + 6, Math.min(5, qs * 0.42), 3, q < s.washed ? '#ffffff' : '#4a3a5a', '#8a7a9a', 1);
    },
    rub: function (T, px, py, api, B, click) {
      var g = this.geo(B), s = T.s, k = g.sink;
      s.sp = { x: px, y: py };
      if (s.washed >= s.n) return;
      // 調理画面のどこをなでてもOK。片道ひとなで（stroke ドットくらい）で1まい。逆向きに少しもどったら次のお皿
      var d = 0;
      if (click) s.prog += C.dish.click;
      else if (s.last) {
        var dx = px - s.last.x, dy = py - s.last.y;
        d = Math.hypot(dx, dy);
        if (d > 0.3) {
          if (!s.dv) { if (d > 2) { s.dv = { x: dx / d, y: dy / d }; s.run = 0; s.back = 0; s.counted = false; } }
          else {
            var along = dx * s.dv.x + dy * s.dv.y;
            if (along >= 0) { s.run += d; s.back = 0; }
            else {
              s.back += -along;
              if (s.back > C.dish.turn) { s.dv = { x: -s.dv.x, y: -s.dv.y }; s.run = s.back; s.back = 0; s.counted = false; s.prog = 0; }
            }
            if (!s.counted) s.prog = Math.min(1, s.run / C.dish.stroke);
            if (!s.counted && s.run >= C.dish.stroke) s.counted = true;
          }
        }
      }
      if ((click || d > 3) && Math.random() < (click ? 1 : d / 30)) s.bubbles.push({ x: px + (Math.random() - 0.5) * 20, y: py, r: 2 + Math.random() * 3, t: 0 });
      if (s.prog >= 1 && s.washed < s.n) { s.prog = 0; s.washed++; s.done.push({ t: 0 }); api.sfx('clink'); }
      s.last = { x: px, y: py };
    },
    down: function (T, px, py, api, B) { T.s.last = null; T.s.dv = null; this.rub(T, px, py, api, B, true); },
    move: function (T, px, py, api, B) { this.rub(T, px, py, api, B, false); },
    up: function (T) { T.s.last = null; T.s.dv = null; }
  };  // 妨害：皿洗い20まい（ショットで相手に届く妨害の2割はこれ）
  D.jamdish = Object.assign(Object.create(D.dish), {
    name: '妨害：皿洗い', icon: 'dish', jam: true, staff: true, scoreKey: 'jam', plates: 20,
    how: ['お皿が20まいたまった！', '画面をなでて1まいずつ。クリアするまで消えないよ']   // 1行目は右上の「即座に終わらせる」にかからない長さ
  });
  // どりちゅみ（お通しなし）：皿洗いのかわりにグラスみがき。なでかた・数・点数・時間は皿洗いと同じ（中身の種類も dish のまま）
  if (TD.T.dishName === 'グラスみがき') {
    D.dish.name = 'グラスみがき';
    D.dish.how = ['くもったグラスを布できゅっきゅっ（ひとなでで1こ）', '10こみがいたら完了！（パソコンはクリックでもOK）'];
    D.jamdish.name = '妨害：グラスみがき';
    D.jamdish.how = ['グラスが20こくもった！', '画面をなでて1こずつ。クリアするまで消えないよ'];
    var dishUpdate = D.dish.update;
    D.dish.update = function (T, dt, api) {
      var s = T.s;
      if (s.washed >= s.n && !s.fin) { s.fin = true; api.finish(T, 'great', T.def.jam ? '妨害クリア！' : 'グラス、きらきら！'); return; }
      dishUpdate.call(this, T, dt, api);
    };
    var glass = function (x, cx, by, sc, cloud) {   // 取っ手のない背の高いタンブラー（お客さん用は大きく、キャスト用はかなり小さい）
      var tw = 10 * sc, bw = 8 * sc, h = 30 * sc;
      x.save();
      x.beginPath(); x.moveTo(cx - tw, by - h); x.lineTo(cx + tw, by - h); x.lineTo(cx + bw, by); x.lineTo(cx - bw, by); x.closePath();
      x.fillStyle = 'rgba(230,246,255,0.22)'; x.fill();
      x.save(); x.clip();
      if (cloud > 0) { x.globalAlpha = cloud * 0.9; x.fillStyle = '#dfe3ea'; x.fillRect(cx - tw, by - h, tw * 2, h); x.fillStyle = '#e4e8ee'; x.fillRect(cx - tw * 0.6, by - h * 0.85, tw * 0.5, h * 0.3); }
      else { x.fillStyle = 'rgba(255,255,255,0.95)'; x.fillRect(cx - tw * 0.65, by - h * 0.88, Math.max(1.2, tw * 0.18), h * 0.6); }
      x.restore();
      x.fillStyle = 'rgba(200,225,245,0.9)'; x.fillRect(cx - bw, by - 3 * sc, bw * 2, 3 * sc);   // あつい底
      x.strokeStyle = '#dff1fb'; x.lineWidth = 1.3; x.stroke();   // 暗いトレイの上でも、ふちが見えるように
      x.restore();
    };
    var gsz = function (i) { return i % 3 === 2 ? 0.55 : 1; };   // 3こに1こはキャスト用の小さいグラス
    D.dish.draw = function (x, T, B, t) {
      var g = this.geo(B), s = T.s, k = g.sink, n = s.n, left = n - s.washed, cx = k.x + k.w / 2;
      // 水色のトレイ（くもったグラスがならぶ）
      rr(x, k.x - 6, k.y - 6, k.w + 12, k.h + 12, 10, '#2a3c78', '#a6d8f0', 2.5);   // 紺のトレイ（くもったグラスが白く見える）
      rr(x, k.x, k.y + k.h - 18, k.w, 14, 5, '#5aa2d2', '#a6d8f0', 1.5);
      var cols = Math.min(5, left), back = Math.max(0, left - cols);
      if (back > 0) text(x, 'うしろにも ' + back + ' こ', k.x + 10, k.y + 12, 10, '#bfe4f6', 'left', 'middle');
      for (var j = 0; j < cols; j++) {
        var gx = cols === 1 ? cx : k.x + 20 + j * ((k.w - 40) / Math.max(1, cols - 1)), cur = j === cols - 1;
        glass(x, gx, k.y + k.h - 12, 1.05 * gsz(left - cols + j), cur ? 1 - s.prog : 1);
      }
      s.bubbles.forEach(function (b) { var p = b.t / 0.8; x.globalAlpha = 1 - p; star4(x, b.x, b.y - p * 12, 2 + b.r * 0.6, '#ffffff'); x.globalAlpha = 1; });
      // みがいたグラス（右の棚）
      var r = g.rack;
      rr(x, r.x, r.y + r.h - 30, r.w, 30, 4, 'rgba(255,255,255,0.92)', INK, 2);
      var rs = Math.min(5.4, (r.w - 12) / Math.max(1, n));
      for (var q2 = 0; q2 < s.washed; q2++) glass(x, r.x + 7 + q2 * rs, r.y + r.h - 32, 0.4 * gsz(q2), 0);
      s.done.forEach(function (d) { var p = d.t / 0.6; x.globalAlpha = 1 - p; text(x, 'キュッ', r.x + r.w / 2, r.y + r.h - 70 - p * 12, 11, '#9ae8ff', 'center', 'middle'); x.globalAlpha = 1; });
      text(x, 'あと ' + left + ' こ', k.x + k.w + 6, k.y - 14, 12, '#ffe07a', 'right', 'middle');
      // 白い布を持った手
      var sp = s.sp || { x: cx + 30, y: k.y + 30 };
      ellp(x, sp.x + 14, sp.y + 14, 13, 9, '#f8d8c0', INK, 1.5);
      rr(x, sp.x - 16, sp.y - 10, 30, 18, 6, '#ffffff', INK, 1.5);
      rr(x, sp.x - 16, sp.y + 2, 30, 4, 2, '#a6d8f0');
      if (s.washed === 0 && s.prog === 0) text(x, 'きゅっきゅっ！', cx, k.y + 30, 13, '#5aa2d2', 'center', 'middle', '#ffffff');
      var by = g.a.btn.y + 8;
      text(x, 'みがいたグラス', B.x + 8, by + 10, 11, '#bfe4f6');
      var qs = Math.min(13, (B.w - 104) / n);
      for (var q = 0; q < n; q++) ellp(x, B.x + 92 + q * qs, by + 6, Math.min(5, qs * 0.42), 3, q < s.washed ? '#ffffff' : '#3a4a7a', '#7aa0c8', 1);
    };
  }


  // ---------------- ボードゲーム：犬さがし ----------------
  // 左と右に5ひきずつ（妨害は7ひき）。1しゅるいだけ左右おなじワンちゃんがいる（同じ絵）。どちらかをタップで大成功
  var DOG_SHAPES = ['pointy', 'poodle', 'floppy', 'fold'];
  var DOG_COLS = [['#fbf8f2', '#f0e4d4', '#e8d8c4'], ['#a8602a', '#d8a070', '#7a4018'], ['#3a3034', '#6a5a60', '#1e181a'], ['#e8b050', '#f6d8a0', '#b88028'], ['#9aa0a8', '#d0d4da', '#6a7078']];
  // シャル・チャチャ（ほんものの2ひき）は、すわった正面の絵で
  var DOG_LOOKALIKE = [1, 2, 5];   // 白いプードル・白いたれ耳・茶色のプードル：シャルとチャチャに見えるので、2ひきが正解の回だけ出さない
  // ほかのワンちゃんも、シャル・チャチャと同じドット絵のタッチ（おすわりの正面・22x30 をドット化）で描く。耳の形4しゅるい×毛の色5しゅるい
  function dogFront(x, sh, C3) {
    var fur = C3[0], muz = C3[1], ear = C3[2], cx = 11, hy = 10, E = '#1b1418';
    function el(ex, ey, rx, ry, f, rot) { x.beginPath(); x.ellipse(ex, ey, rx, ry, rot || 0, 0, PI * 2); x.fillStyle = f; x.fill(); }
    function rc(a, b, w, h, f) { x.fillStyle = f; x.fillRect(a, b, w, h); }
    function pl(pts, f) { x.beginPath(); x.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.closePath(); x.fillStyle = f; x.fill(); }
    // おすわりの体
    el(cx + 8, 20, 2.8, 2.4, sh === 'poodle' ? muz : fur, 0.5);               // しっぽ
    el(cx - 6.5, 22.5, 3.8, 3.4, ear); el(cx + 6.5, 22.5, 3.8, 3.4, ear);   // うしろ足
    el(cx, 19.5, 6.6, 7, fur); el(cx, 20.5, 3.4, 4.6, muz);                    // 胸
    rc(cx - 4, 21, 3, 6, fur); rc(cx + 1, 21, 3, 6, fur);                      // 前足
    rc(cx - 4, 26, 3, 1, muz); rc(cx + 1, 26, 3, 1, muz);
    // 耳（うしろがわ）
    if (sh === 'floppy') { el(cx - 6.2, hy + 2.5, 2.6, 5.4, ear, 0.12); el(cx + 6.2, hy + 2.5, 2.6, 5.4, ear, -0.12); }
    if (sh === 'poodle') { el(cx - 6, hy + 2, 3, 4, ear); el(cx + 6, hy + 2, 3, 4, ear); el(cx - 6.4, hy + 5, 2.4, 2.4, ear); el(cx + 6.4, hy + 5, 2.4, 2.4, ear); }
    if (sh === 'pointy') { pl([cx - 5.8, hy - 2, cx - 5, hy - 9, cx - 1.5, hy - 4], ear); pl([cx + 5.8, hy - 2, cx + 5, hy - 9, cx + 1.5, hy - 4], ear); pl([cx - 4.8, hy - 3, cx - 4.6, hy - 7, cx - 2.6, hy - 4.2], '#f4b8c4'); pl([cx + 4.8, hy - 3, cx + 4.6, hy - 7, cx + 2.6, hy - 4.2], '#f4b8c4'); }
    // 頭
    el(cx, hy, 6, 5.6, fur);
    if (sh === 'poodle') { el(cx, hy - 5, 3.4, 2.4, muz); el(cx - 2.2, hy - 4.6, 2, 1.8, fur); el(cx + 2.2, hy - 4.8, 2, 1.8, fur); }   // もこもこの頭
    if (sh === 'fold') { el(cx - 4.4, hy - 4.4, 2.4, 1.6, ear, -0.5); el(cx + 4.4, hy - 4.4, 2.4, 1.6, ear, 0.5); }                      // 折れ耳
    el(cx, hy + 2.8, 3.2, 2.4, sh === 'fold' ? (fur === '#3a3034' ? muz : '#3a3034') : muz);   // 口のまわり
    // 顔（シャル・チャチャと同じ点の目）
    rc(cx - 4, hy - 1, 2, 2, E); rc(cx + 2, hy - 1, 2, 2, E); rc(cx - 4, hy - 1, 1, 1, '#ffffff'); rc(cx + 2, hy - 1, 1, 1, '#ffffff');
    rc(cx - 1, hy + 1.5, 2, 2, E);
    rc(cx - 5, hy + 1, 1, 1, '#ffb0c0'); rc(cx + 4, hy + 1, 1, 1, '#ffb0c0');
  }
  var dogImgs = {};
  function dogImg(kind) {
    if (dogImgs[kind]) return dogImgs[kind];
    var sh = DOG_SHAPES[kind % 4], C3 = DOG_COLS[Math.floor(kind / 4)];
    var dark = C3[0] === '#3a3034', pal = C3.concat(['#1b1418', '#ffffff', '#ffb0c0', '#f4b8c4', '#3a3034']);
    return (dogImgs[kind] = TD.pix(24, 30, function (x) { x.translate(1, 0); dogFront(x, sh, C3); }, { palette: pal, outline: dark ? '#0e0a0c' : '#4a3a40' }));
  }
  function drawDog(x, cx, cy, sz, kind) {
    var img, hh, ww;
    if (kind === 'shar' || kind === 'chacha' || (typeof kind === 'string' && kind.indexOf('usaD') === 0)) img = (kind === 'shar' ? S.sharFront : (kind === 'chacha' ? S.chaFront : S.usaDecoy[+kind.slice(4)])).sit[0];
    else if (TD.pix) img = dogImg(kind);
    if (img) {
      hh = sz * 1.05; ww = hh * img.width / img.height;
      var sm = x.imageSmoothingEnabled; x.imageSmoothingEnabled = false;
      x.drawImage(img, cx - ww / 2, cy - hh / 2, ww, hh);
      x.imageSmoothingEnabled = sm;
      return;
    }
    var sh = DOG_SHAPES[kind % 4], C3 = DOG_COLS[Math.floor(kind / 4)], fur = C3[0], muz = C3[1], ear = C3[2];
    var r = sz / 2;
    x.save(); x.translate(cx, cy);
    x.lineWidth = 1.4; x.strokeStyle = INK;
    function el(ex, ey, rx, ry, f, rot) { x.beginPath(); x.ellipse(ex, ey, rx, ry, rot || 0, 0, PI * 2); x.fillStyle = f; x.fill(); x.stroke(); }
    if (sh === 'pointy') { [-1, 1].forEach(function (d) { x.beginPath(); x.moveTo(d * r * 0.25, -r * 0.6); x.lineTo(d * r * 0.85, -r * 1.05); x.lineTo(d * r * 0.85, -r * 0.2); x.closePath(); x.fillStyle = ear; x.fill(); x.stroke(); }); }
    if (sh === 'floppy') { el(-r * 0.85, r * 0.05, r * 0.3, r * 0.62, ear, 0.25); el(r * 0.85, r * 0.05, r * 0.3, r * 0.62, ear, -0.25); }
    if (sh === 'poodle') { el(-r * 0.85, r * 0.1, r * 0.36, r * 0.44, ear); el(r * 0.85, r * 0.1, r * 0.36, r * 0.44, ear); el(0, -r * 0.75, r * 0.45, r * 0.3, fur); }
    el(0, 0, r * 0.82, r * 0.78, fur);
    if (sh === 'fold') { el(-r * 0.62, -r * 0.55, r * 0.26, r * 0.18, ear, -0.6); el(r * 0.62, -r * 0.55, r * 0.26, r * 0.18, ear, 0.6); }
    el(0, r * 0.32, r * 0.42, r * 0.3, sh === 'fold' && kind >= 8 && kind < 12 ? muz : (sh === 'fold' ? '#3a3034' : muz));
    x.fillStyle = INK;
    x.beginPath(); x.arc(-r * 0.32, -r * 0.08, r * 0.1, 0, PI * 2); x.fill();
    x.beginPath(); x.arc(r * 0.32, -r * 0.08, r * 0.1, 0, PI * 2); x.fill();
    x.beginPath(); x.ellipse(0, r * 0.22, r * 0.13, r * 0.09, 0, 0, PI * 2); x.fill();
    if (kind % 3 === 0) { x.fillStyle = '#ff7a9a'; x.beginPath(); x.ellipse(0, r * 0.5, r * 0.09, r * 0.12, 0, 0, PI * 2); x.fill(); }
    x.restore();
  }
  K.drawDog = drawDog;
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  D.dogfind = {
    name: '犬さがし', icon: 'dogfind',
    how: [TD.T.pets === 'usagi' ? '左と右、どちらにもいる子が1ぴきだけ' : '左と右、どちらにもいるワンちゃんが1ぴきだけ', TD.T.pets === 'usagi' ? 'その子をタップ！ちがう子だと失敗' : 'そのワンちゃんをタップ！ちがう子だと失敗'], per: 5,
    init: function (T) {
      // たまに（1割）両方にいる子がシャルかチャチャ。見つけるとボーナス。ハズレの子には2ひきは出さず、その回だけ見まちがえそうな子もはずす
      var star = Math.random() < C.dogStar.chance;
      var usa = TD.T.pets === 'usagi';
      var kinds = shuffle(Array.from({ length: DOG_SHAPES.length * DOG_COLS.length }, function (_, i) { return i; }).filter(function (k) { return !star || usa || DOG_LOOKALIKE.indexOf(k) < 0; })).slice(0, this.per * 2 - 1);
      if (star) kinds[0] = Math.random() < 0.5 ? 'shar' : 'chacha';
      // うさぎのお店：どの回にも色ちがいのうさぎを左右に1〜2ひきずつまぜる（うさぎがいるだけで答えがわからないように）。出る割合と点数はリリロゼと同じ
      if (usa) {
        var ud = shuffle(['usaD0', 'usaD1', 'usaD2', 'usaD3']), nl = 1 + Math.floor(Math.random() * 2), nr = 1 + Math.floor(Math.random() * 2), q = 0, ii;
        for (ii = 0; ii < nl; ii++) kinds[1 + ii] = ud[q++];
        for (ii = 0; ii < nr; ii++) kinds[this.per + ii] = ud[q++];
      }
      var common = kinds[0], csz = 0.82 + Math.random() * 0.3, n = this.per;
      function side(list) {
        var slots = shuffle(Array.from({ length: n }, function (_, i) { return i; })), rot = Math.random() * PI * 2;
        return list.map(function (k, i) { return { kind: k, slot: slots[i], rot: rot, sz: k === common ? csz : 0.78 + Math.random() * 0.38 }; });
      }
      T.s = { common: common, L: side([common].concat(kinds.slice(1, n))), R: side([common].concat(kinds.slice(n, n * 2 - 1))) };
    },
    geo: function (B) {
      var a = areas(B), M = a.M, rad = Math.min(62, M.w / 4 - 3, M.h / 2 - 6), cy = M.y + M.h / 2 - 4;
      return { a: a, rad: rad, L: { cx: a.cx - rad - 4, cy: cy }, R: { cx: a.cx + rad + 4, cy: cy } };
    },
    pos: function (c, rad, d) {
      if (d.slot === 0) return { x: c.cx, y: c.cy };
      var an = d.rot + (d.slot - 1) * PI * 2 / (this.per - 1);
      return { x: c.cx + Math.cos(an) * rad * 0.6, y: c.cy + Math.sin(an) * rad * 0.6 };
    },
    draw: function (x, T, B) {
      var g = this.geo(B), s = T.s, self = this, base = g.rad * 0.56 * (this.per >= 7 ? 0.86 : 1);
      [['L', g.L], ['R', g.R]].forEach(function (pr) {
        var c = pr[1];
        ellp(x, c.cx, c.cy + 3, g.rad, g.rad, 'rgba(0,0,0,0.3)');
        ellp(x, c.cx, c.cy, g.rad, g.rad, T.def.jam ? '#efe6f4' : '#fff6fa', T.def.jam ? '#6ac02a' : '#ff86b4', 3);
        s[pr[0]].forEach(function (d) { var p = self.pos(c, g.rad, d); drawDog(x, p.x, p.y, base * d.sz, d.kind); });
      });
      text(x, 'おなじ子はどれ？', g.a.cx, g.a.btn.y + 18, 13, '#ffc2d6', 'center', 'middle');
    },
    down: function (T, px, py, api, B) {
      var g = this.geo(B), s = T.s, self = this, best = null, bd = 1e9, base = g.rad * 0.56 * (this.per >= 7 ? 0.86 : 1);
      [['L', g.L], ['R', g.R]].forEach(function (pr) {
        s[pr[0]].forEach(function (d) { var p = self.pos(pr[1], g.rad, d), dd = Math.hypot(px - p.x, py - p.y); if (dd < base * d.sz * 0.62 && dd < bd) { bd = dd; best = d; } });
      });
      if (!best) return;
      if (best.kind === s.common) { if (typeof s.common === 'string') { T.plus = { v: C.dogStar.bonus, label: (s.common === 'shar' ? TD.T.dogA.name : TD.T.dogB.name) + 'みつけたボーナス' }; api.sfx('bonus'); } api.finish(T, 'great', typeof s.common === 'string' ? (s.common === 'shar' ? TD.T.dogA.name : TD.T.dogB.name) + 'みーつけた！' : 'みつけた！'); }
      else api.finish(T, 'fail', 'ちがうワンちゃん…');
    },
    up: function () {}
  };

  // ================= 対戦の妨害タスク（時間切れなし・こなすまで居座る） =================
  // 妨害：7ひき版の犬さがし。ちがう子をタップすると、配りなおし（失敗にはならない）
  D.jamdog = Object.assign({}, D.dogfind, {
    name: '妨害：犬さがし', icon: 'dogfind', jam: true, scoreKey: 'jam', per: 7,
    how: ['両方にいる子をタップ！', 'まちがえると少し待って配りなおし。消えないよ'],
    down: function (T, px, py, api, B) {
      if (T.lockT > 0) return;
      var g = this.geo(B), s = T.s, self = this, best = null, bd = 1e9, base = g.rad * 0.56 * (this.per >= 7 ? 0.86 : 1);
      [['L', g.L], ['R', g.R]].forEach(function (pr) {
        s[pr[0]].forEach(function (d) { var p = self.pos(pr[1], g.rad, d), dd = Math.hypot(px - p.x, py - p.y); if (dd < base * d.sz * 0.62 && dd < bd) { bd = dd; best = d; } });
      });
      if (!best) return;
      if (best.kind === s.common) { if (typeof s.common === 'string') { T.jamScore = C.score.jam.great + C.dogStar.bonus; api.sfx('bonus'); } api.finish(T, 'great', typeof s.common === 'string' ? (s.common === 'shar' ? TD.T.dogA.name : TD.T.dogB.name) + 'みーつけた！妨害クリア' : '妨害クリア！'); }
      else { api.sfx('fail'); api.hint('ちがう子！少し待って配りなおし'); this.init(T); T.miss = (T.miss || 0) + 1; T.lockT = C.jamMissLock.jamdog; }   // まちがえると少しのあいださわれない（わざとまちがえて「即座に終わらせる」を安くするより、さがすほうが早いように）
    },
    update: function (T, dt) { if (T.lockT > 0) T.lockT = Math.max(0, T.lockT - dt); },
    draw: function (x, T, B, t) {
      D.dogfind.draw.call(this, x, T, B, t);
      if (T.lockT > 0) {   // まちがえたあとの待ち時間：犬をうすくして、のこりを出す
        var g = this.geo(B);
        x.fillStyle = 'rgba(20,8,30,0.55)'; x.fillRect(g.a.M.x + 2, g.a.M.y, g.a.M.w - 4, g.a.M.h);
        var by = g.L.cy + g.rad + 8;   // 「ちがう子！」のお知らせは真ん中に出るので、のこり時間のバーは円の下に
        rr(x, g.a.cx - 50, by, 100, 6, 3, 'rgba(255,255,255,0.2)'); rr(x, g.a.cx - 50, by, 100 * T.lockT / C.jamMissLock.jamdog, 6, 3, '#ff8aa8');
      }
    }
  });

  // 妨害：スピード1人麻雀。1〜3の萬子・索子・筒子だけ（9しゅるい×4まい）。6まいで刻子か順子を2組つくる
  var MJ_SUITS = ['m', 's', 'p'];
  function mjSort(h) { return h.sort(function (a, b) { return MJ_SUITS.indexOf(a[0]) - MJ_SUITS.indexOf(b[0]) || a[1] - b[1]; }); }
  function mjWin(h) {
    if (!h.length) return true;
    var a = h[0], rest = h.slice(1);
    // 刻子
    var i1 = rest.findIndex(function (t) { return t === a; });
    if (i1 >= 0) { var r1 = rest.slice(); r1.splice(i1, 1); var i2 = r1.findIndex(function (t) { return t === a; }); if (i2 >= 0) { var r2 = r1.slice(); r2.splice(i2, 1); if (mjWin(r2)) return true; } }
    // 順子（1・2・3）
    if (a[1] === '1') {
      var b = a[0] + '2', c = a[0] + '3', j1 = rest.indexOf(b);
      if (j1 >= 0) { var q1 = rest.slice(); q1.splice(j1, 1); var j2 = q1.indexOf(c); if (j2 >= 0) { var q2 = q1.slice(); q2.splice(j2, 1); if (mjWin(q2)) return true; } }
    }
    return false;
  }
  K.mjWin = mjWin;
  // あがった手を面子（刻子・1-2-3の順子）に分ける。分けられなければ null
  function mjSplit(h) {
    if (!h.length) return [];
    var a = h[0], rest = h.slice(1), i1 = rest.indexOf(a);
    if (i1 >= 0) { var r1 = rest.slice(); r1.splice(i1, 1); var i2 = r1.indexOf(a); if (i2 >= 0) { var r2 = r1.slice(); r2.splice(i2, 1); var m1 = mjSplit(r2); if (m1) return [[a, a, a]].concat(m1); } }
    if (a[1] === '1') { var b = a[0] + '2', c = a[0] + '3', j1 = rest.indexOf(b); if (j1 >= 0) { var q1 = rest.slice(); q1.splice(j1, 1); var j2 = q1.indexOf(c); if (j2 >= 0) { var q2 = q1.slice(); q2.splice(j2, 1); var m2 = mjSplit(q2); if (m2) return [[a, b, c]].concat(m2); } } }
    return null;
  }
  K.mjSplit = mjSplit;
  // テンパイ：あと1まいであがる牌が1しゅるいでもあるか
  var MJ_TYPES = []; MJ_SUITS.forEach(function (su) { for (var n = 1; n <= 3; n++) MJ_TYPES.push(su + n); });
  function mjTenpai(h) { return MJ_TYPES.some(function (t) { return mjWin(mjSort(h.concat([t]))); }); }
  K.mjTenpai = mjTenpai;
  // あがりの点：順子と刻子（槓子も刻子あつかい）を足して、槓子・清一色・一発（ダブリー一発）の分を足し算でのせる（かけ算にしないので、かさなっても天和より下）
  function mjScore(s, T) {
    var all = mjSort(s.hand.concat([s.tsumo])), melds = mjSplit(all) || [], M = C.mj, base = 0, nS = 0, nK = 0, lines = [];
    if (s.kan) melds = melds.concat([[s.kan, s.kan, s.kan]]);
    melds.forEach(function (m) { if (m[0] === m[1]) { base += M.trip; nK++; } else { base += M.seq; nS++; } });
    var add = 0, bon = [];
    lines.push((nS ? '順子' + (nS > 1 ? '×' + nS : '') : '') + (nS && nK ? '＋' : '') + (nK ? (s.kan ? (nK > 1 ? '刻子＋槓子' : '槓子') : '刻子' + (nK > 1 ? '×' + nK : '')) : '') + ' ' + base + '点');
    if (T.kan) { add += M.kan; bon.push('槓子+' + Math.round(M.kan * 100) + '%'); }
    if (T.chinitsu) { add += M.chin; bon.push('清一色+' + Math.round(M.chin * 100) + '%'); }
    if (T.dbl) { add += M.dbl; bon.push('ダブリー一発+' + Math.round(M.dbl * 100) + '%'); }
    else if (T.ippatsu) { add += M.ipp; bon.push('一発+' + Math.round(M.ipp * 100) + '%'); }
    if (bon.length) lines.push(bon.join('・'));   // 結果の文字が2行におさまるように
    return { pts: Math.round(base * (1 + add)), lines: lines };
  }
  K.mjScore = mjScore;
  // 一発の文字：天和より小さく、ぐっと出て金色に光る（専用の音楽はなし）
  function drawIppatsu(x, cx, cy, dbl, t, pre) {
    var p = Math.min(1, t / 0.16), sc = t < 0.16 ? 1.6 - 0.6 * p : 1 + 0.06 * Math.max(0, 1 - (t - 0.16) / 0.2), size = dbl ? 24 : 30;
    x.save(); x.translate(cx, cy);
    for (var i = 0; i < 8; i++) {   // うしろの光のすじ
      var an = i * PI / 4 + t * 0.8, L = 44 + 6 * Math.sin(t * 7 + i);
      x.fillStyle = 'rgba(255,208,64,' + (0.22 * p) + ')'; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(an - 0.09) * L * 1.8, Math.sin(an - 0.09) * L * 0.7); x.lineTo(Math.cos(an + 0.09) * L * 1.8, Math.sin(an + 0.09) * L * 0.7); x.closePath(); x.fill();
    }
    x.scale(sc, sc);
    x.shadowColor = '#ffd040'; x.shadowBlur = 8;
    text(x, dbl ? 'ダブリー 一発' : '一発', 0, 0, size, '#fff4c0', 'center', 'middle', '#a0105a');
    x.shadowBlur = 0;
    x.restore();
    if (pre) text(x, pre + '！', cx, cy + size / 2 + 10, 12, '#ff9ad8', 'center', 'middle', '#3a0a2a');
  }
  function mjTile(x, cx, cy, w, h, t, lift) {
    var y = cy - h / 2 - (lift ? 6 : 0);
    rr(x, cx - w / 2 + 2, y + 3, w, h, 5, 'rgba(0,0,0,0.35)');
    rr(x, cx - w / 2, y, w, h, 5, '#fffdf4', INK, 2);
    rr(x, cx - w / 2, y + h - 7, w, 7, 4, '#3a9a6a');
    var n = +t[1], sut = t[0], mx = cx, my = y + (h - 7) / 2;
    if (sut === 'm') {
      text(x, ['一', '二', '三'][n - 1], mx, my - 8, 15, INK, 'center', 'middle');
      text(x, '萬', mx, my + 10, 14, '#c0202a', 'center', 'middle');
    } else if (sut === 's' && n === 1) {
      // 1索は鳥：緑の羽のひよこ（オリジナル）
      ellp(x, mx, my + 3, 9, 8, '#ffd84a', INK, 1.2);              // からだ
      ellp(x, mx + 1, my - 7, 6, 6, '#ffd84a', INK, 1.2);          // あたま
      x.fillStyle = '#2a9a4a'; x.beginPath(); x.moveTo(mx - 3, my + 1); x.quadraticCurveTo(mx - 13, my - 3, mx - 11, my + 8); x.quadraticCurveTo(mx - 6, my + 6, mx - 3, my + 1); x.fill();   // 緑の羽
      x.strokeStyle = '#1a5a2a'; x.lineWidth = 1; x.stroke();
      x.fillStyle = INK; x.beginPath(); x.arc(mx + 3, my - 8, 1.2, 0, Math.PI * 2); x.fill();   // 目
      x.fillStyle = '#f08a2a'; x.beginPath(); x.moveTo(mx + 6, my - 7); x.lineTo(mx + 10, my - 5.5); x.lineTo(mx + 6, my - 4.5); x.closePath(); x.fill();   // くちばし
      x.fillStyle = '#f08a2a'; x.fillRect(mx - 3, my + 10, 1.5, 3); x.fillRect(mx + 2, my + 10, 1.5, 3);   // あし
    } else if (sut === 's') {
      for (var i = 0; i < n; i++) { var sx = mx + (i - (n - 1) / 2) * 8; rr(x, sx - 2.5, my - 13, 5, 26, 2, '#2a9a4a', '#1a5a2a', 1); }
    } else {
      var pos = n === 1 ? [[0, 0]] : (n === 2 ? [[0, -8], [0, 8]] : [[-7, -10], [0, 0], [7, 10]]);
      pos.forEach(function (p) { ellp(x, mx + p[0], my + p[1], 6.5, 6.5, '#2a6ad8', INK, 1); ellp(x, mx + p[0], my + p[1], 3, 3, '#e0242c'); });
    }
  }
  // ---------------- クレーンゲーム（横から見た図。ボタン長おしでアームが右へ、はなすと降りてつかむ。一発勝負） ----------------
  // 景品は現実の動物（シーサーは沖縄の置き物）を、シャル・チャチャと同じドット絵のタッチでデフォルメしたオリジナルのぬいぐるみ。みんな右向き
  // cg = 26 ドットはばの絵の中で、重心のある x（見た目のまんなかは 13）
  var PRIZES = {
    usagi: { name: 'うさぎ', cg: 10.5, pal: ['#f3e39a', '#dcc46a', '#fff6d4', '#f4b8c4', '#1b1418', '#ffffff', '#ffb0c0'], line: '#7a6430',
      draw: function (x, el, rc) {   // ほんのり黄色の毛。大きなおしりのほうが重い
        el(3.5, 14, 2, 2, '#fff6d4'); el(9, 14, 7, 5.6, '#f3e39a'); el(15, 15, 4.5, 4, '#f3e39a'); el(7, 19, 4, 1.3, '#dcc46a'); el(14, 19.2, 3, 1.1, '#fff6d4');
        el(15.4, 3.8, 1.8, 5, '#dcc46a', -0.4); el(18, 10, 5, 4.4, '#f3e39a'); el(17.6, 3.4, 1.8, 5.2, '#f3e39a', -0.15); el(17.5, 3.6, 0.7, 3.6, '#f4b8c4', -0.15);
        rc(19, 9, 2, 2, '#1b1418'); rc(19, 9, 1, 1, '#ffffff'); rc(22.4, 11, 1, 1, '#f4b8c4'); rc(20, 12, 1, 1, '#ffb0c0'); } },
    rakko: { name: 'ラッコ', cg: 12.5, pal: ['#8a6248', '#5e4030', '#e6d6bc', '#a07a5a', '#c8c0b8', '#1b1418', '#ffffff'], line: '#3a2418',
      draw: function (x, el, rc) {   // あおむけでぷかぷか。おなかに貝
        el(3, 15, 3, 1.8, '#5e4030'); el(12, 14, 9, 4.6, '#8a6248'); el(12, 12.6, 6, 2.4, '#a07a5a'); el(4.6, 11.8, 1.6, 1.2, '#5e4030');
        el(12, 11, 2.6, 1.8, '#c8c0b8'); rc(11, 10, 0.8, 2, '#8a8078'); rc(13, 10, 0.8, 2, '#8a8078'); rc(8.6, 10, 2, 2, '#5e4030'); rc(14.6, 10, 2, 2, '#5e4030');
        el(21, 11, 4.6, 4.2, '#e6d6bc'); rc(18.6, 7.4, 1.6, 1.6, '#8a6248'); rc(20.4, 9.6, 1.4, 1.4, '#1b1418'); rc(23, 9.6, 1.2, 1.2, '#1b1418'); rc(23.6, 11.8, 1.4, 1, '#1b1418'); } },
    kaeru: { name: 'カエル', cg: 12.5, pal: ['#7cc25a', '#4e9a3a', '#eaf4b8', '#1b1418', '#ffffff', '#ffb0c0'], line: '#2a5a1a',
      draw: function (x, el, rc) {   // ちょこんとすわったカエル
        el(7, 16.5, 5, 3, '#4e9a3a'); el(12.5, 14, 8, 6, '#7cc25a'); el(15.5, 16.4, 4, 2.8, '#eaf4b8');
        el(16, 7.6, 3.2, 3, '#7cc25a'); el(16.6, 7.6, 2, 2, '#ffffff'); rc(17, 7, 1.5, 1.5, '#1b1418'); rc(17, 12, 4.4, 0.9, '#4e9a3a'); rc(18, 10.6, 1, 1, '#ffb0c0');
        el(19, 19.2, 2.6, 1, '#7cc25a'); el(4, 19.2, 3, 1, '#4e9a3a'); } },
    momonga: { name: 'モモンガ', cg: 13, pal: ['#b9a48a', '#8a765e', '#f6efe4', '#1b1418', '#ffffff', '#e89aa8'], line: '#4a3a2a',
      draw: function (x, el, rc) {   // まくを広げてぺたっ。平たいしっぽ
        el(4, 15.4, 4, 2.6, '#b9a48a'); el(12.6, 15, 9, 3.6, '#b9a48a'); el(12.6, 16.6, 7, 1.4, '#f6efe4'); rc(6, 13, 13, 0.8, '#8a765e');
        el(20, 11, 4.4, 4, '#b9a48a'); el(18.4, 7, 1.4, 1.8, '#8a765e'); el(22.6, 12.6, 2, 1.4, '#f6efe4'); el(21.2, 10.4, 1.6, 1.8, '#1b1418'); rc(20.8, 9.6, 1, 1, '#ffffff'); rc(24.2, 11.6, 1, 1, '#e89aa8'); } },
    shisa: { name: 'シーサー', cg: 15.5, pal: ['#c0502e', '#8a2c18', '#e0764a', '#4a0c06', '#ffffff', '#1b1418', '#9a8e82', '#6e6458'], line: '#3a1008',
      draw: function (x, el, rc) {   // これだけはぬいぐるみではなく、赤い焼き物のいかつい置き物。台座つき、口をくわっと開けた頭が重い
        rc(4, 18, 18, 4, '#9a8e82'); rc(4, 21, 18, 1, '#6e6458');   // 台座
        el(4.6, 8, 2.2, 3.2, '#8a2c18'); el(10, 13.6, 5.6, 5, '#c0502e'); rc(7, 15, 3, 3.6, '#c0502e'); rc(12, 15, 3, 3.6, '#c0502e'); rc(7, 17.6, 3, 1, '#8a2c18'); rc(12, 17.6, 3, 1, '#8a2c18');
        el(13.6, 8.6, 3.6, 6.4, '#8a2c18'); el(18.4, 8.8, 6.2, 6, '#c0502e'); el(14.2, 2.8, 2.4, 1.6, '#8a2c18'); el(13, 14.2, 2.4, 1.6, '#8a2c18'); el(16.6, 5.4, 3, 1.4, '#e0764a');
        rc(16.6, 4.4, 7, 1.6, '#8a2c18'); el(20.2, 7, 2, 2, '#ffffff'); rc(20.4, 6.4, 1.6, 1.6, '#1b1418'); el(24, 9, 1.6, 1.4, '#8a2c18');
        el(21.6, 12.6, 3.4, 2.4, '#4a0c06'); rc(19.4, 10.8, 4.6, 0.9, '#ffffff'); rc(19.6, 14, 4, 0.9, '#ffffff'); rc(19.6, 10.8, 1, 1.8, '#ffffff'); rc(23, 13.2, 1, 1.6, '#ffffff'); } },
    ashige: { name: '芦毛の馬', cg: 12.5, pal: ['#dfe2e8', '#f3f4f7', '#b0b5c0', '#9ca1ad', '#fbfbfd', '#ff86b4', '#e0507e', '#4a4450', '#1e1a22', '#ffffff', '#ffb0c8', '#8f8a96'], line: '#5a5e68',
      draw: function (x, el, rc) {   // まれに入っている、白っぽい芦毛の馬のぬいぐるみ（ピンクの鞍）。ずんぐり短い足
        el(3.2, 9, 1.8, 3.6, '#fbfbfd', 0.5); rc(6, 15, 3, 5, '#b0b5c0'); rc(15, 15, 3, 5, '#b0b5c0'); rc(6, 19.4, 3, 1.4, '#4a4450'); rc(15, 19.4, 3, 1.4, '#4a4450');
        el(11.5, 12, 8, 5.2, '#dfe2e8'); el(9, 10, 3, 2, '#f3f4f7'); rc(8, 12.5, 1.5, 1.5, '#b0b5c0'); rc(12, 14, 1.5, 1.5, '#b0b5c0'); rc(15.5, 11.5, 1.2, 1.2, '#b0b5c0');
        rc(8.5, 8, 6, 3, '#ff86b4'); rc(8.5, 10.4, 6, 0.8, '#e0507e');   // 鞍
        el(16.6, 5.2, 1.8, 4.4, '#b0b5c0', 0.4); el(18.5, 6.4, 3.4, 4.4, '#dfe2e8', 0.35); el(21.4, 8.8, 3.4, 2.8, '#dfe2e8'); el(23.6, 10, 2.2, 1.9, '#8f8a96'); rc(24.4, 9.6, 0.9, 0.9, '#4a4450');   // 首と頭、長めの鼻先
        el(17.2, 4.4, 1.3, 3.6, '#fbfbfd', 0.4); rc(18.6, 1.6, 1.4, 2.2, '#dfe2e8');   // たてがみと耳
        rc(20.2, 7.4, 1.6, 1.6, '#1e1a22'); rc(20.2, 7.4, 0.8, 0.8, '#ffffff'); rc(21.4, 10, 1, 0.8, '#ffb0c8'); rc(19.6, 9.6, 4.6, 0.7, '#e0507e'); } }
  };
  var PRIZE_KEYS = ['rakko', 'kaeru', 'momonga', 'shisa'];
  // 絵（ふちどりこみ 28×24）のいちばん下の点が何行目まであるか。床に足をつけるのに使う（2026-12-26：うさぎが床から浮いていたので、どの景品も床にのせる）
  var PRIZE_BASE = { usagi: 22, rakko: 21, kaeru: 22, momonga: 21, shisa: 24, ashige: 23 };
  var prizeImgs = {};
  function prizeImg(k) {
    if (prizeImgs[k]) return prizeImgs[k];
    var P = PRIZES[k];
    return (prizeImgs[k] = TD.pix(26, 22, function (x) {
      function el(a, b, rx, ry, f, rot) { x.beginPath(); x.ellipse(a, b, rx, ry, rot || 0, 0, PI * 2); x.fillStyle = f; x.fill(); }
      function rc(a, b, w, h, f) { x.fillStyle = f; x.fillRect(a, b, w, h); }
      P.draw(x, el, rc);
    }, { palette: P.pal, outline: P.line }));
  }
  K.prizeImg = prizeImg; K.PRIZES = PRIZES;
  // 穴はまんなか。アームは穴の上から、「←」「→」のどちらかを長おししてその向きへ（とちゅうで逆には行けない）、はなすとその場で降りてつかむ。一発勝負
  // つかんで持ち上がった瞬間に終わり（穴までは運ばない）。重心から tol ドット以内ならゲット、絵の上でもそれより外ならポロッ、何もない所は空ぶり
  // 成功したら：アームが穴の上へもどる → 開いて落とす → 下の取り出し口から出てくる（全部で約2秒。ほかの注文の時間はそのあいだ止まり、終わると満タン）
  // 2026-12-25 夜：横移動を半分の速さに（108→54ドット/秒、中央から端まで約2秒。加速はなく、短くおせば少しだけ動く）
  var CRANE = { speed: 54, drop: 330, close: 0.14, lift: 0.24, slip: 0.32, tolUsagi: 7.4, tol: 10.2, sc: 1.7, carry: 0.7, open: 0.15, fall: 0.3, out: 0.8 };
  // 機械の色（お店で2色。景品の後ろはどちらも暗め）
  function craneCol() {
    return TD.T && TD.T.ui === 'dreamy'
      ? { frame: '#8fd0f0', edge: '#ffffff', accent: '#ffb0d0', inner: '#18203e', floor: '#2c3c66', rail: '#f4f8ff', car: '#ffb0d0', arm: '#e8f2ff', out: '#0e1430', btn: '#6ab8e8', btnOn: '#ff8ac0', btnEdge: '#ffffff', btnOff: '#3a5078', txt: '#ffffff', glass: 'rgba(200,230,255,0.08)' }
      : { frame: '#8a1622', edge: '#e8b448', accent: '#f0c050', inner: '#1e1220', floor: '#4a2830', rail: '#e0c070', car: '#f0c050', arm: '#f2e6c8', out: '#120a10', btn: '#b8202a', btnOn: '#e04a3a', btnEdge: '#f0c050', btnOff: '#4a2a30', txt: '#fff3c8', glass: 'rgba(255,230,200,0.07)' };
  }
  function craneBtn(x, r, label, on, down, CC) {
    var dy = down ? 2 : 0;
    if (on) rr(x, r.x + 2, r.y + 3, r.w, r.h, 7, 'rgba(0,0,0,0.35)');
    rr(x, r.x + (down ? 2 : 0), r.y + dy, r.w, r.h, 7, on ? (down ? CC.btnOn : CC.btn) : CC.btnOff, on ? CC.btnEdge : '#8a7a9a', 2);
    var ul = K.uiLight; K.uiLight = false;
    text(x, label, r.x + r.w / 2 + (down ? 2 : 0), r.y + r.h / 2 + 1 + dy, 15, on ? CC.txt : '#b8a8c8', 'center', 'middle');
    K.uiLight = ul;
  }
  D.crane = {
    name: 'クレーンゲーム', icon: 'crane', scoreKey: 'superRare', star: true,
    how: ['←か→を長おしでアームが動く。はなすと降りてつかむ', 'うさぎは大成功、ほかは成功。重心をはずすと落ちる'],
    init: function (T) {
      var others = ckShuffle(PRIZE_KEYS.slice()).slice(0, 3), uL = Math.random() < 0.5;
      if (Math.random() < 1 / 6) others[Math.floor(Math.random() * 3)] = 'ashige';   // おまけ：6回に1回くらい、芦毛の馬のぬいぐるみが入っている（説明文には書かない）
      var L = uL ? [others[0], 'usagi'] : [others[0], others[1]], R = uL ? [others[1], others[2]] : [others[2], 'usagi'];   // うさぎは左右どちらかの奥（穴から遠い側）。0 番目が穴に近い
      T.s = { ph: 'ready', dir: 0, x: 0, h: 0, open: 1, t: 0, L: L, R: R, gap: [Math.random(), Math.random(), Math.random(), Math.random()], got: null, res: null, py: 0, hit: -1 };
    },
    geo: function (B, s) {
      var a = areas(B), M = a.M;
      // 縦：アームの上から景品までをつめて、下に取り出し口
      var bh = Math.min(M.h - 56, 130), outH = 36, tot = bh + 8 + outH, top = M.y + Math.max(2, Math.round((M.h - tot) / 2) - 6);
      var box = { x: M.x + 8, y: top, w: M.w - 16, h: bh };
      var floor = box.y + box.h - 12, cx = box.x + box.w / 2, chute = { x: cx - 19, w: 38 };
      var bw = 82, by = B.y + B.h - 42;
      var g = { a: a, box: box, floor: floor, chute: chute, railY: box.y + 10, cx: cx, xmin: box.x + 10, xmax: box.x + box.w - 10, prizes: [],
        outlet: { x: cx - 36, y: box.y + box.h + 6, w: 72, h: outH },
        btnL: { x: B.x + 8, y: by, w: bw, h: 36 }, btnR: { x: B.x + B.w - 8 - bw, y: by, w: bw, h: 36 } };
      if (s) {   // 左右に2匹ずつ。間かくは毎回ちがう。うさぎは奥なので少し小さく、少し上
        var place = function (keys, from, to, gs, side) {
          var ws = keys.map(function (k) { return 26 * CRANE.sc * (k === 'usagi' ? 0.9 : 1); }), slack = Math.max(0, to - from - ws[0] - ws[1]);
          var a0 = slack * 0.15 * gs[0], a1 = slack * (0.3 + 0.55 * gs[1]);
          var xs = side < 0 ? [to - ws[0] - a0, to - ws[0] - a0 - a1 - ws[1]] : [from + a0, from + a0 + ws[0] + a1];   // 0 番目が穴に近い
          keys.forEach(function (k, n) {
            var sc = CRANE.sc * (k === 'usagi' ? 0.9 : 1), back = k === 'usagi';
            g.prizes.push({ key: k, x: Math.max(from, Math.min(to - ws[n], xs[n])), w: ws[n], sc: sc, y: floor + 1 - PRIZE_BASE[k] * sc, back: back, tol: back ? CRANE.tolUsagi : CRANE.tol });
          });
        };
        place(s.L, box.x + 3, chute.x - 3, [s.gap[0], s.gap[1]], -1);
        place(s.R, chute.x + chute.w + 3, box.x + box.w - 3, [s.gap[2], s.gap[3]], 1);
        g.prizes.forEach(function (p) { p.cg = p.x + PRIZES[p.key].cg * p.sc; });
      }
      return g;
    },
    update: function (T, dt, api) {
      var s = T.s; if (s.ph === 'ready' || s.ph === 'fin') return;
      var g = this.geo(T.B || { x: 4, y: 207, w: 262, h: 300 }, s);
      if (s.ph === 'move') {
        s.x += s.dir * dt * CRANE.speed;
        var lim = s.dir < 0 ? g.xmin - g.cx : g.xmax - g.cx;
        if ((s.dir < 0 && s.x <= lim) || (s.dir > 0 && s.x >= lim)) { s.x = lim; this.drop(T, api); }
        return;
      }
      s.t += dt;
      if (s.ph === 'drop') { s.h = Math.min(s.target, s.h + dt * CRANE.drop); if (s.h >= s.target) { s.ph = 'close'; s.t = 0; api.sfx('tap', -6); } return; }
      if (s.ph === 'close') { s.open = Math.max(0, 1 - s.t / CRANE.close); if (s.t >= CRANE.close) { s.ph = 'lift'; s.t = 0; } return; }
      if (s.ph === 'lift') {
        s.h = Math.max(0, s.target - s.t * 160);
        if (s.res === 'slip') s.py = s.t < 0.12 ? s.t * 160 : Math.max(0, 0.12 * 160 - (s.t - 0.12) * 420);   // 持ち上がりかけて、すぐポロッ
        else if (s.res === 'got') s.py = s.target - s.h;
        if (s.t >= (s.res === 'slip' ? CRANE.slip : CRANE.lift)) {
          var P = s.got && PRIZES[s.got];
          if (s.res === 'got') {   // ここで成功・大成功が決まって点が入る。演出はこのあと（カードは演出が終わるまで残る）
            s.ph = 'carry'; s.t = 0; s.x0 = s.x; s.h0 = s.h;
            var nm = s.got === 'ashige' && !(TD.T && TD.T.pets === 'usagi') ? 'しらたま' : P.name;   // 芦毛の馬：リリロゼでは名前（しらたま）、どりちゅみでは「芦毛の馬」
            if (s.got === 'ashige') T.plus = { v: 60, label: nm };   // 成功＋ちょっとだけボーナス
            api.finish(T, s.got === 'usagi' ? 'great' : 'good', nm + 'をゲット！');
          } else { s.ph = 'fin'; api.finish(T, 'fail', s.res === 'slip' ? P.name + 'がポロッと落ちた…' : 'なにもつかめなかった…'); }
        }
        return;
      }
      // 成功の演出（裏でも進む）
      if (s.ph === 'carry') { var k = Math.min(1, s.t / CRANE.carry), e = k * k * (3 - 2 * k); s.x = s.x0 * (1 - e); s.h = s.h0 * (1 - e); if (k >= 1) { s.ph = 'open'; s.t = 0; } return; }
      if (s.ph === 'open') { s.open = Math.min(1, s.t / CRANE.open); if (s.t >= CRANE.open) { s.ph = 'fall'; s.t = 0; api.sfx('pop'); } return; }
      if (s.ph === 'fall') { if (s.t >= CRANE.fall) { s.ph = 'out'; s.t = 0; api.sfx('bonus'); if (s.got === 'usagi' && api.prize) api.prize('usagi'); } return; }   // うさぎは取り出し口から出た瞬間に、上の店内でだっこ
      if (s.ph === 'out') { if (s.t >= CRANE.out) { s.ph = 'fin'; if (api.showDone) api.showDone(T); } return; }
    },
    drop: function (T, api) {
      var s = T.s, g = this.geo(T.B || { x: 4, y: 207, w: 262, h: 300 }, s), cx = g.cx + s.x;
      s.ph = 'drop'; s.t = 0; api.sfx('select');
      var hit = -1, best = 1e9;
      g.prizes.forEach(function (p, i) { if (cx >= p.x - 3 && cx <= p.x + p.w + 3) { var d = Math.abs(cx - p.cg); if (d < best) { best = d; hit = i; } } });
      s.hit = hit;
      if (hit < 0) { s.res = 'none'; s.got = null; s.target = Math.max(4, g.floor - 8 - g.railY - 26); return; }
      var P = g.prizes[hit];
      s.got = P.key; s.res = best <= P.tol ? 'got' : 'slip';
      s.target = Math.max(4, P.y + 4 - g.railY - 26);
      s.dx = P.x - cx;   // つかんだ景品とアームの横のずれ（運ぶあいだそのまま）
    },
    start: function (T, dir, api) { if (T.s.ph !== 'ready') return; T.s.ph = 'move'; T.s.dir = dir; api.sfx('tap', 4); },
    draw: function (x, T, B, t) {
      T.B = B;
      var s = T.s, g = this.geo(B, s), bx = g.box, CC = craneCol(), O = g.outlet;
      // 筐体（取り出し口までひとつながり）
      rr(x, bx.x - 4, bx.y - 4, bx.w + 8, O.y + O.h + 4 - (bx.y - 4), 8, CC.frame, CC.edge, 2);
      rr(x, bx.x, bx.y, bx.w, bx.h, 5, CC.inner);
      x.fillStyle = CC.glass; x.beginPath(); x.moveTo(bx.x + 30, bx.y); x.lineTo(bx.x + 70, bx.y); x.lineTo(bx.x + 30, bx.y + bx.h); x.lineTo(bx.x, bx.y + bx.h); x.closePath(); x.fill();   // ガラスのつや
      rr(x, bx.x + 2, g.floor, bx.w - 4, bx.y + bx.h - g.floor - 2, 2, CC.floor);   // 床
      rr(x, g.chute.x, g.floor - 22, g.chute.w, bx.y + bx.h - g.floor + 20, 2, '#0a0610', CC.accent, 1.2);   // 景品の穴（まんなか）
      text(x, 'GET', g.cx, g.floor - 27, 9, CC.accent, 'center');
      // 取り出し口
      rr(x, O.x, O.y, O.w, O.h, 5, CC.out, CC.accent, 1.6);
      rr(x, O.x + 4, O.y + 3, O.w - 8, 7, 3, 'rgba(255,255,255,0.10)');
      // 景品
      var held = s.res === 'got' && (s.ph === 'lift' || s.ph === 'carry' || s.ph === 'open' || s.ph === 'fall' || s.ph === 'out' || (s.ph === 'fin' && T.show));
      g.prizes.forEach(function (p, i) {
        if (i === s.hit && (held || (s.res === 'slip' && s.ph === 'lift'))) return;
        var img = prizeImg(p.key); x.imageSmoothingEnabled = false;
        x.drawImage(img, p.x, p.y, img.width * p.sc, img.height * p.sc);
      });
      // レール・アーム
      var cx = g.cx + s.x, cy = g.railY;
      rr(x, bx.x + 4, cy - 4, bx.w - 8, 5, 2, CC.rail, INK, 1);
      rr(x, cx - 9, cy - 6, 18, 9, 2, CC.car, INK, 1.2);
      var hy = cy + 6 + s.h;
      x.strokeStyle = CC.arm; x.lineWidth = 1.5; x.beginPath(); x.moveTo(cx, cy + 3); x.lineTo(cx, hy); x.stroke();
      rr(x, cx - 6, hy, 12, 7, 2, CC.arm, INK, 1.2);
      var op = s.ph === 'ready' || s.ph === 'move' || s.ph === 'drop' || s.ph === 'fall' || s.ph === 'out' || s.ph === 'fin' ? 1 : s.open, ang = 0.15 + op * 0.55;
      x.lineCap = 'round';
      [-1, 1].forEach(function (d) {
        var ex = cx + d * (4 + Math.sin(ang) * 12), ey = hy + 6 + Math.cos(ang) * 12;
        x.strokeStyle = INK; x.lineWidth = 3.6; x.beginPath(); x.moveTo(cx + d * 4, hy + 6); x.lineTo(ex, ey); x.lineTo(ex - d * 4, ey + 5); x.stroke();
        x.strokeStyle = CC.arm; x.lineWidth = 2; x.beginPath(); x.moveTo(cx + d * 4, hy + 6); x.lineTo(ex, ey); x.lineTo(ex - d * 4, ey + 5); x.stroke();
      });
      // つかんでいる・運んでいる・落ちる・出てくる景品
      if (s.hit >= 0 && ((s.ph === 'lift' && s.res === 'slip') || held)) {
        var P2 = g.prizes[s.hit], img2 = prizeImg(P2.key), pw = img2.width * P2.sc, ph2 = img2.height * P2.sc;
        x.imageSmoothingEnabled = false;
        if (s.ph === 'lift') {
          var yy = P2.y - s.py, tilt = s.res === 'slip' ? Math.min(0.45, s.t * 3) * (cx < P2.cg ? 1 : -1) : 0;   // 重心がずれていると、かたむいて落ちる
          x.save(); x.translate(P2.x + P2.w / 2, yy + 11 * P2.sc); x.rotate(tilt); x.drawImage(img2, -P2.w / 2, -11 * P2.sc, pw, ph2); x.restore();
        } else if (s.ph === 'carry' || s.ph === 'open') {   // アームといっしょに穴の上へ
          x.drawImage(img2, cx + (s.dx || -P2.w / 2), hy + 10, pw, ph2);
        } else if (s.ph === 'fall') {   // 穴へ落ちる（穴の口より下は見えない）
          var fy = hy + 10 + (s.t / CRANE.fall) * (g.floor - hy) * 1.2;
          x.save(); x.beginPath(); x.rect(bx.x, bx.y, bx.w, g.floor - 22 - bx.y + 2); x.clip();
          x.drawImage(img2, g.cx - pw / 2, fy, pw, ph2); x.restore();
        } else {   // 取り出し口から、ぴょこっと出てくる
          var k2 = s.ph === 'out' ? Math.min(1, s.t / 0.25) : 1, w2 = img2.width * 1.3, h2 = img2.height * 1.3;
          var oy = O.y + O.h - 2 - h2 * k2 - Math.sin(Math.min(1, s.t / 0.25) * PI) * 4;
          x.save(); x.beginPath(); x.rect(O.x, O.y - 20, O.w, O.h + 18); x.clip(); x.drawImage(img2, O.x + O.w / 2 - w2 / 2, oy, w2, h2); x.restore();
          if (s.ph === 'out') { var ul2 = K.uiLight; K.uiLight = false; text(x, 'ゲット！', O.x + O.w / 2, O.y - 6, 12, '#ffe07a', 'center', null, '#3a0a2a'); K.uiLight = ul2; }
        }
      }
      // ボタン（左右。親指でおしやすい下の両はし）
      var on = s.ph === 'ready' || s.ph === 'move';
      craneBtn(x, g.btnL, s.ph === 'move' && s.dir < 0 ? 'はなす！' : '← 長おし', on && (s.ph === 'ready' || s.dir < 0), s.ph === 'move' && s.dir < 0, CC);
      craneBtn(x, g.btnR, s.ph === 'move' && s.dir > 0 ? 'はなす！' : '長おし →', on && (s.ph === 'ready' || s.dir > 0), s.ph === 'move' && s.dir > 0, CC);
    },
    down: function (T, px, py, api, B) {
      var g = this.geo(B, T.s);
      if (hit(g.btnL, px, py)) this.start(T, -1, api);
      else if (hit(g.btnR, px, py)) this.start(T, 1, api);
    },
    up: function (T, api) { if (T.s.ph === 'move') this.drop(T, api); },
    // パソコン：←→キーでも（おしているあいだ動いて、はなすと降りる）
    key: function (T, type, k, api) {
      var dir = k === 'ArrowLeft' ? -1 : (k === 'ArrowRight' ? 1 : 0); if (!dir) return false;
      if (type === 'down') this.start(T, dir, api); else if (T.s.ph === 'move' && T.s.dir === dir) this.drop(T, api);
      return true;
    }
  };

  // ---------------- 妨害：中華料理カード（シャンパン・ブランデーで届く妨害の半分はこれ） ----------------
  // 2文字ずつ書いた正方形のカード8まいから、順番にえらんでメニューを2つ作る
  var CK_MAX = { 'エビ': 2, 'ミソ': 1, 'シオ': 1, 'サン': 2, 'テン': 2, 'シン': 2 };   // ここにない札は何まいでも
  var CK_FREE = ['ラー', 'メン', 'シュー', 'マイ', 'タン', 'ハン', 'チャー'];
  var CK_ALL = Object.keys(CK_MAX).concat(CK_FREE);
  var CK_MENUS = [
    ['ラー', 'メン'], ['シオ', 'ラー', 'メン'], ['ミソ', 'ラー', 'メン'], ['チャー', 'シュー', 'メン'],
    ['タン', 'メン'], ['タン', 'タン', 'メン'], ['チャー', 'ハン'], ['エビ', 'チャー', 'ハン'],
    ['テン', 'シン', 'ハン'], ['シュー', 'マイ'], ['エビ', 'シュー', 'マイ'], ['サン', 'ラー', 'タン']
  ];
  var CK_FAKE = ['ハン|チャー|ハン', 'ハン|ラー|メン', 'シン|ラー|メン', 'エビ|ラー|メン'];   // ありそうだけどウチのメニューにないもの
  var CK_THREE = CK_MENUS.filter(function (m) { return m.length === 3; });
  function ckName(m) { return m.join(''); }
  function ckFind(sel) { var k = sel.join('|'); for (var i = 0; i < CK_MENUS.length; i++) if (CK_MENUS[i].join('|') === k) return CK_MENUS[i]; return null; }
  function ckCount(list) { var c = {}; list.forEach(function (t) { c[t] = (c[t] || 0) + 1; }); return c; }
  function ckCan(m, cards) { var have = ckCount(cards), need = ckCount(m); for (var k in need) if ((have[k] || 0) < need[k]) return false; return true; }
  function ckRoom(c, t) { return !(t in CK_MAX) || (c[t] || 0) < CK_MAX[t]; }
  function ckShuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // n まいの札を作る。必ず作れるメニューを want こ（重ならずに）ふくめる
  function ckDeal(n, want) {
    for (var tries = 0; tries < 200; tries++) {
      var cards = [], ok = true;
      for (var w = 0; w < want; w++) {
        var m = CK_THREE[Math.floor(Math.random() * CK_THREE.length)];   // 配る時点で、3まいのメニューを2つ必ず入れる
        cards = cards.concat(m);
      }
      var c = ckCount(cards);
      for (var k in CK_MAX) if ((c[k] || 0) > CK_MAX[k]) ok = false;
      if (!ok || cards.length > n) continue;
      while (cards.length < n) { var t = CK_ALL[Math.floor(Math.random() * CK_ALL.length)]; if (ckRoom(c, t)) { cards.push(t); c[t] = (c[t] || 0) + 1; } }
      return ckShuffle(cards);
    }
    return ckShuffle(['ラー', 'メン', 'チャー', 'ハン', 'シュー', 'マイ', 'タン', 'メン'].slice(0, n));
  }
  // どのメニューを1つ目に作っても、のこりで2つ目が作れる配り方か
  function ckRest(cards, m) { var r = cards.slice(); m.forEach(function (t) { r.splice(r.indexOf(t), 1); }); return r; }
  function ckSafe(cards) {
    var first = CK_MENUS.filter(function (m) { return ckCan(m, cards); });
    return first.length > 0 && first.every(function (m) { var r = ckRest(cards, m); return CK_MENUS.some(function (m2) { return ckCan(m2, r); }); });
  }
  // 中華カードの札：中華料理店の壁にかかっている「お品書きの札」。朱色の正方形に金のふち、
  // 大きなカナは書体を使わず線のデータから描く（どの端末でも同じ形。ン/ソ・シ/ツが見分けられる形）。下に小さく漢字だけ
  // 字形は 10×10 の箱。[[x,y],…] の折れ線が1画。small は小さいカナ（ャ・ュ）
  var CK_GLYPH = {
    'ー': [[[1, 5], [9, 5]]],
    'ラ': [[[2.6, 1.4], [7.4, 1.4]], [[1.4, 4], [8.6, 4], [8, 6.6], [6.4, 8.5], [3.8, 9.6]]],
    'メ': [[[7.6, 1.2], [6.2, 4.8], [4, 7.4], [1.4, 9.2]], [[2.6, 4], [5.2, 6.1], [7.6, 8.6]]],
    'ン': [[[1.6, 2.4], [3.9, 3.7]], [[1.6, 9.2], [5, 8], [7.5, 5.7], [8.9, 2.7]]],
    'ソ': [[[2, 2.2], [3.1, 5.2]], [[8.4, 1.6], [7.6, 5], [5.6, 7.8], [2.4, 9.4]]],
    'シ': [[[1.2, 1.6], [3.3, 2.6]], [[1, 4.6], [3, 5.6]], [[1.4, 9.2], [5, 8], [7.6, 5.7], [9, 2.7]]],
    'ュ': [[[2.4, 4.2], [6.8, 4.2], [6.8, 8.6]], [[1.4, 8.6], [8.6, 8.6]]],
    'マ': [[[1.4, 2], [8.6, 2], [7.4, 4.2], [4.8, 6.6]], [[3.6, 5.2], [6.9, 9]]],
    'イ': [[[8.6, 1.2], [6, 4.4], [1.4, 7.2]], [[5.4, 4.8], [5.4, 9.6]]],
    'タ': [[[4.6, 0.9], [2.8, 3.4], [1, 5.2]], [[3.8, 2.4], [8.4, 2.4], [7.2, 5.6], [5, 8], [1.8, 9.6]], [[3.4, 4.9], [6.4, 6.8]]],
    'ハ': [[[3.8, 2.2], [3, 5.5], [1.2, 8.6]], [[6.2, 2.2], [7.5, 5.5], [9, 8.6]]],
    'チ': [[[7.6, 0.9], [3, 2.1]], [[1, 4.6], [9, 4.6]], [[5.2, 2], [5.2, 6.8], [4.2, 8.6], [2.4, 9.6]]],
    'ャ': [[[1, 4.3], [9, 3.1], [8, 5.5]], [[3.4, 1], [5.6, 9.6]]],
    'エ': [[[2, 1.8], [8, 1.8]], [[5, 1.8], [5, 8.6]], [[1, 8.6], [9, 8.6]]],
    'ビ': [[[2.2, 5.2], [6.8, 3.6]], [[2.2, 1.4], [2.2, 8.3], [3.2, 9.1], [8.4, 9.1]], [[7.2, 0.8], [7.9, 2.4]], [[8.8, 0.5], [9.5, 2.1]]],
    'ミ': [[[2, 1.4], [7.6, 2.8]], [[2.6, 4.4], [7.2, 5.6]], [[1.6, 7.3], [8.4, 9.1]]],
    'オ': [[[1, 3.5], [9, 3.5]], [[6.3, 0.9], [6.3, 9.3], [5, 8.7]], [[6, 3.8], [3.6, 6.8], [1.2, 8.6]]],
    'サ': [[[1, 3.8], [9, 3.8]], [[3.5, 1.4], [3.5, 6]], [[6.8, 1.4], [6.8, 6.2], [5.8, 8.2], [3.4, 9.6]]],
    'テ': [[[2.6, 1.4], [7.4, 1.4]], [[1, 4.2], [9, 4.2]], [[5.2, 4.2], [5.2, 6.4], [4.2, 8.4], [2.4, 9.6]]]
  };
  var CK_SMALL = { 'ャ': 1, 'ュ': 1 };
  var CK_KANJI = { 'ラー': '拉', 'メン': '麺', 'シュー': '焼', 'マイ': '売', 'タン': '湯', 'ハン': '飯', 'チャー': '炒', 'エビ': '蝦', 'ミソ': '味噌', 'シオ': '塩', 'サン': '酸', 'テン': '天', 'シン': '津' };
  var CK_FONT = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAMincho"';   // 明朝がなければ、ふだんの文字にまかせる
  // カナを描く。cx,cy=まんなか、h=字の高さ、maxW=はば
  function ckKana(x, str, cx, cy, h, maxW, glow) {
    var chars = str.split(''), adv = chars.map(function (c) { return CK_SMALL[c] ? 0.7 : (c === 'ー' ? 0.8 : 1); });
    var tot = adv.reduce(function (a, b) { return a + b; }, 0) + (chars.length - 1) * 0.08;
    var u = Math.min(h / 10, maxW / (tot * 10)), lw = Math.max(2.2, u * 1.55);
    var px = cx - tot * 10 * u / 2;
    var segs = [];
    chars.forEach(function (c, n) {
      var sc = CK_SMALL[c] ? 0.7 : 1, gx = px, gy = cy - 5 * u + (10 - 10 * sc) * u;   // 小さいカナは下にそろえる
      (CK_GLYPH[c] || []).forEach(function (st2) { segs.push(st2.map(function (p) { return [gx + p[0] * u * sc + (5 - p[1]) * u * 0.12, gy + p[1] * u * sc]; })); });   // 少し右に傾けてスピード感
      px += (adv[n] + 0.08) * 10 * u;
    });
    function pass(w, col, dx, dy) { x.lineWidth = w; x.strokeStyle = col; segs.forEach(function (L) { x.beginPath(); x.moveTo(L[0][0] + dx, L[0][1] + dy); for (var i = 1; i < L.length; i++) x.lineTo(L[i][0] + dx, L[i][1] + dy); x.stroke(); }); }
    x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
    pass(lw + 3.2, glow || '#3a0406', 0, 0.8);    // こい影とふち
    pass(lw, '#f6c64e', 0, 0);                    // 金
    pass(Math.max(0.8, lw * 0.34), '#fff6d0', -0.3, -0.4);   // 光
    x.restore();
  }
  // お品書きの札1まい
  function ckPlaque(x, r, label, on, selCol, shake, lift) {
    var X = r.x + shake, Y = r.y - lift, w = r.w, h = r.h;
    rr(x, r.x + 2, r.y + 3, w, h, 3, 'rgba(0,0,0,0.4)');
    if (on) rr(x, X - 3, Y - 3, w + 6, h + 6, 5, selCol);   // えらんだ札は色のふちで囲む
    rr(x, X, Y, w, h, 3, '#b8201a', '#6a0a08', 1.2);
    rr(x, X + 2, Y + 2, w - 4, h * 0.55, 2, '#d23a26');   // 上がわを少し明るく（つや）
    rr(x, X + 2.5, Y + 2.5, w - 5, h - 5, 2, null, '#e8b448', 1.6);   // 金のふち
    rr(x, X + 5, Y + 5, w - 10, h - 10, 1, null, 'rgba(240,190,80,0.55)', 0.8);
    x.fillStyle = '#f0c050';
    [[X + 5, Y + 5], [X + w - 5, Y + 5], [X + 5, Y + h - 5], [X + w - 5, Y + h - 5]].forEach(function (p) { x.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); });   // 四すみの金具
    var kh = Math.min(h * 0.42, 24);
    ckKana(x, label, X + w / 2, Y + h * 0.42, kh, w - 12);
    var kj = CK_KANJI[label] || '';
    if (kj) { x.save(); x.font = 'bold ' + Math.round(h * 0.17) + 'px ' + CK_FONT + ',' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#f8dc8a'; x.fillText(kj, X + w / 2, Y + h * 0.8); x.restore(); }
  }
  D.chuka = {
    name: '妨害：中華カード', icon: 'chuka', jam: true, staff: true, scoreKey: 'jam',
    how: ['札をえらんでメニュー2つ', '2まいのメニューは20点、3まいは50点'],
    init: function (T) {
      var deck = ckDeal(8, 2), tries = 0;
      while (!ckSafe(deck) && tries++ < 100) deck = ckDeal(8, 2);   // 詰む配り方は引き直す（平均1.14回）
      T.s = { cards: deck.map(function (t) { return { t: t, gone: false }; }), sel: [], made: [], pts: 0, pop: null, bad: 0, fin: false, winT: 0 };
    },
    update: function (T, dt, api) {
      var s = T.s;
      if (s.pop) { s.pop.t += dt; if (s.pop.t > 1.2) s.pop = null; }
      if (s.bad > 0) s.bad = Math.max(0, s.bad - dt);
      // 「チャー」「シュー」をえらんだまま止まっていたらツッコミ（えらんだまま、3まい目もえらべる）
      s.idle = (s.idle || 0) + dt;
      if (s.tsk > 0) s.tsk = Math.max(0, s.tsk - dt);
      var cs = s.sel.map(function (i) { return s.cards[i].t; }).join('|');
      if (cs === 'チャー|シュー' && s.idle >= C.chashuWait && !s.tskDone) { s.tskDone = true; s.tsk = 1.8; api.sfx('pun'); }
      if (s.made.length >= 2) { s.winT += dt; if (s.winT >= 0.5 && !s.fin) { s.fin = true; T.jamScore = s.pts; api.finish(T, 'great', 'メニュー2つ完成！妨害クリア'); } }
    },
    geo: function (B) {
      var a = areas(B), M = a.M, cw = Math.min(56, Math.floor((M.w - 30) / 4)), gap = 8;
      var x0 = a.cx - (cw * 4 + gap * 3) / 2, y0 = M.y + 34;
      var rects = [];
      for (var i = 0; i < 8; i++) rects.push({ x: x0 + (i % 4) * (cw + gap), y: y0 + Math.floor(i / 4) * (cw + gap), w: cw, h: cw });
      return { a: a, M: M, rects: rects };
    },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s, round = s.made.length;
      var selCol = round === 0 ? '#ff6aa8' : '#5ab8ff';   // 1つ目のメニューはピンク、2つ目は水色
      // いまえらんでいる札
      var cur = s.sel.map(function (i) { return s.cards[i].t; }).join('') || (round >= 2 ? '' : 'カードをえらんでね');
      text(x, cur, g.a.cx, g.M.y + 16, 14, s.sel.length ? selCol : '#d8c8e8', 'center', 'middle');
      s.cards.forEach(function (c, i) {
        if (c.gone) return;
        var r = g.rects[i], k = s.sel.indexOf(i), on = k >= 0;
        var shake = s.bad > 0 && on ? Math.sin(t * 60) * 2 : 0;
        ckPlaque(x, r, c.t, on, selCol, shake, on ? 4 : 0);
        if (on) { ellp(x, r.x + r.w - 7 + shake, r.y + 3 - 4, 6, 6, selCol, '#ffffff', 1); text(x, String(k + 1), r.x + r.w - 7 + shake, r.y + 3 - 4, 9, '#ffffff', 'center', 'middle'); }
      });
      // できたメニュー
      var by = g.rects[7].y + g.rects[7].h + 16;
      text(x, 'できた：' + (s.made.length ? s.made.map(function (m) { return ckName(m) + '（' + (m.length === 2 ? 20 : 50) + '）'; }).join('・') : 'まだなし'), g.a.cx, by, 11, '#ffe07a', 'center', 'middle');
      if (s.tsk > 0 && !s.bad) text(x, 'ウチはチャーシューだけでは出してないよ！', g.a.cx, by + 16, 12, '#ffb070', 'center', 'middle');
      if (s.bad > 0) text(x, s.fake ? 'ありそうだけどウチのメニューにないよ！' : 'そんなメニューはないよ！', g.a.cx, by + 16, 12, '#ff8aa8', 'center', 'middle');
      if (s.pop) { var al = 1 - Math.max(0, s.pop.t - 0.8) / 0.4; x.globalAlpha = al; text(x, s.pop.s + '！', g.a.cx, g.M.y + g.M.h / 2 + 6, 22, '#ffe07a', 'center', 'middle', '#3a0a2a'); x.globalAlpha = 1; }
    },
    down: function (T, px, py, api, B) {
      var g = this.geo(B), s = T.s;
      if (s.made.length >= 2 || s.bad > 0) return;   // まちがえたあとは少しのあいださわれない
      for (var i = 0; i < 8; i++) {
        var r = g.rects[i];
        if (s.cards[i].gone || !hit({ x: r.x - 2, y: r.y - 6, w: r.w + 4, h: r.h + 8 }, px, py)) continue;
        var k = s.sel.indexOf(i);
        if (k >= 0) { if (k === s.sel.length - 1) { s.sel.pop(); api.sfx('tap', 0); s.idle = 0; s.tskDone = false; s.tsk = 0; } return; }   // さいごにえらんだ札をもう一度タップで取り消し
        s.sel.push(i); api.sfx('tap', 2); s.idle = 0; s.tskDone = false; s.tsk = 0;
        var picked = s.sel.map(function (j) { return s.cards[j].t; }), m = ckFind(picked);
        // 2まいのメニューは2まい目で、それ以外は3まい目で判定
        if (m && (m.length === picked.length)) {
          s.made.push(m); s.pts += m.length === 2 ? 20 : 50; s.pop = { s: ckName(m), t: 0 }; api.sfx('bonus');
          s.sel.forEach(function (j) { s.cards[j].gone = true; });   // 作ったメニューの札はすぐ場から消す（1つ目のあとも、のこりで必ず2つ目が作れる配り方。2つ目のあとは余りの札だけ残る）
          s.sel = [];
        } else if (picked.length >= 3) { s.fake = CK_FAKE.indexOf(picked.join('|')) >= 0; s.sel = []; s.bad = C.jamMissLock.chuka + (s.fake ? 0.2 : 0); s.miss = (s.miss || 0) + 1; api.sfx('fail'); }
        return;
      }
    },
    up: function () {}
  };
  K.chuka = { menus: CK_MENUS, deal: ckDeal, find: ckFind, can: ckCan, max: CK_MAX, safe: ckSafe };


  // ================= 天和の筆文字（フォントを使わず、筆の線を点でかさねて描く） =================
  // 1画ずつ [点の列（0〜100の箱の中）, 太さの最大, 終わり方]。'harai'は細くはらう、'tome'はとめ、'nobi'はだんだん太く
  var TENHO_STROKES = [
    // 天
    [[[22, 27], [50, 25], [77, 23]], 8, 'tome'],
    [[[8, 52], [50, 49], [92, 46]], 10, 'tome'],
    [[[50, 24], [50, 38], [45, 60], [29, 82], [10, 95]], 11, 'harai'],
    [[[53, 54], [66, 70], [80, 84], [95, 93]], 14, 'nobi'],
    // 和（のぎへん＋口）
    [[[140, 9], [126, 17], [110, 23]], 7, 'harai'],
    [[[104, 40], [124, 38], [145, 35]], 8, 'tome'],
    [[[124, 16], [125, 55], [124, 96]], 9, 'tome'],
    [[[123, 45], [114, 62], [103, 78]], 8, 'harai'],
    [[[128, 50], [136, 57], [143, 66]], 8, 'nobi'],
    [[[156, 40], [157, 62], [158, 86]], 9, 'tome'],
    [[[157, 40], [176, 38], [194, 36], [191, 60], [189, 86]], 9, 'tome'],
    [[[160, 83], [175, 82], [188, 81]], 8, 'tome']
  ];
  function tenhoPts(st) {   // 画をこまかい点にする（なめらかにつなぐ）
    if (st.pts) return st.pts;
    var P = st[0], out = [];
    for (var i = 0; i < P.length - 1; i++) {
      var p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (var k = 0; k < 12; k++) {
        var t = k / 12, t2 = t * t, t3 = t2 * t;
        out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                  0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
      }
    }
    out.push(P[P.length - 1]);
    st.pts = out;
    return out;
  }
  function tenhoW(kind, u, wmax) {   // 筆の太さ：入りでぐっと押して、終わり方で変える
    var w = u < 0.12 ? 0.75 + 0.25 * Math.sin(u / 0.12 * PI / 2) + 0.15 * Math.sin(u / 0.12 * PI) : 1;
    if (kind === 'harai') w *= u > 0.45 ? Math.max(0.08, 1 - (u - 0.45) / 0.55 * 0.92) : 1;
    else if (kind === 'nobi') w *= 0.55 + 0.75 * Math.min(1, u / 0.85) - (u > 0.9 ? (u - 0.9) * 6 : 0);
    else w *= u > 0.88 ? 1.12 : 1;
    return wmax * w;
  }
  // prog: 0〜1（書きすすみ）。pass ごとに太らせて、外がわから縁どり→墨の順でかさねる
  function drawTenhoArt(x, cx, cy, size, prog) {
    var k = size / 100, n = TENHO_STROKES.length, done = prog * n;
    var passes = [[7, '#2a0610'], [4.5, '#ffd040'], [2, '#fff4c0'], [0, '#14080c']];
    x.save(); x.translate(cx - 100 * k, cy - 50 * k);
    passes.forEach(function (ps) {
      x.fillStyle = ps[1];
      for (var si = 0; si < n && si < done; si++) {
        var st = TENHO_STROKES[si], pts = tenhoPts(st), lim = Math.min(1, done - si), m = Math.max(1, Math.floor((pts.length - 1) * lim));
        for (var i = 0; i <= m; i++) {
          var u = i / (pts.length - 1), r = tenhoW(st[2], u, st[1]) * (1 + 0.08 * Math.sin(i * 2.7 + si)) / 2;
          x.beginPath(); x.arc(pts[i][0] * k, pts[i][1] * k, Math.max(0.6, r * k + ps[0]), 0, PI * 2); x.fill();
        }
      }
    });
    // かすれ（飛白）：墨の上に細い明るいすじを少し
    if (prog >= 1) {
      x.strokeStyle = 'rgba(255,240,220,0.22)'; x.lineWidth = 0.9;
      [2, 3, 6, 7].forEach(function (si) {
        var pts = tenhoPts(TENHO_STROKES[si]), a = Math.floor(pts.length * 0.55);
        x.beginPath();
        for (var i = a; i < pts.length; i++) { var o = (i - a) * 0.15; if (i === a) x.moveTo(pts[i][0] * k + o, pts[i][1] * k - o); else x.lineTo(pts[i][0] * k + o, pts[i][1] * k - o); }
        x.stroke();
      });
    }
    x.restore();
  }
  // 天和の演出：筆でさっと書く → ドン！と光って揺れる → 後ろで光の線がまわる
  function drawTenhoFx(x, cx, cy, size, t, W) {
    var write = 0.45, after = t - write;
    if (after > 0) {
      x.save(); x.translate(cx, cy); x.rotate(after * 0.6);
      for (var i = 0; i < 12; i++) {
        x.rotate(PI / 6);
        x.fillStyle = 'rgba(255,208,64,' + (0.18 + 0.08 * Math.sin(after * 6 + i)) + ')';
        x.beginPath(); x.moveTo(0, 0); x.lineTo(W, -W * 0.13); x.lineTo(W, W * 0.13); x.closePath(); x.fill();
      }
      x.restore();
    }
    var sc = after > 0 ? 1 + 0.35 * Math.max(0, 1 - after / 0.18) : 1.08;
    var sh = after > 0 && after < 0.35 ? (1 - after / 0.35) * 5 : 0;
    x.save();
    x.translate(cx + (sh ? Math.sin(t * 90) * sh : 0), cy + (sh ? Math.cos(t * 73) * sh : 0));
    x.scale(sc, sc);
    if (after > 0) {   // 書きおわったら絵にしておいて、光らせるのは1回の描画だけ（重くならないように）
      var c = tenhoCache(size);
      x.shadowColor = '#ffd040'; x.shadowBlur = 12 + 6 * Math.sin(after * 8);
      x.drawImage(c, -c.width / 2 / 2, -c.height / 2 / 2, c.width / 2, c.height / 2);
      x.shadowBlur = 0;
    } else drawTenhoArt(x, 0, 0, size, Math.min(1, t / write));
    x.restore();
    if (after > 0 && after < 0.22) { x.fillStyle = 'rgba(255,255,240,' + (0.7 * (1 - after / 0.22)) + ')'; x.fillRect(cx - W, cy - W, W * 2, W * 2); }
    if (after > 0) {
      for (var j = 0; j < 10; j++) {   // きらきら
        var an = j * 2.4 + after * 1.5, rr2 = size * (0.7 + 0.35 * Math.sin(after * 3 + j)), tw = 0.5 + 0.5 * Math.sin(after * 9 + j * 1.7);
        var sx = cx + Math.cos(an) * rr2 * 1.25, sy = cy + Math.sin(an) * rr2 * 0.6, sz = 2 + 3 * tw;
        x.fillStyle = 'rgba(255,248,200,' + tw + ')';
        x.beginPath(); x.moveTo(sx, sy - sz); x.lineTo(sx + sz * 0.3, sy); x.lineTo(sx, sy + sz); x.lineTo(sx - sz * 0.3, sy); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(sx - sz, sy); x.lineTo(sx, sy + sz * 0.3); x.lineTo(sx + sz, sy); x.lineTo(sx, sy - sz * 0.3); x.closePath(); x.fill();
      }
    }
  }
  var tenhoC = null;
  function tenhoCache(size) {   // 2倍の大きさで1回だけ描いておく
    if (tenhoC && tenhoC.sz === size) return tenhoC;
    var c = document.createElement('canvas'), k = size / 100;
    c.width = Math.ceil((200 * k + 24) * 2); c.height = Math.ceil((100 * k + 24) * 2);
    var x = c.getContext('2d'); x.scale(2, 2);
    drawTenhoArt(x, c.width / 4, c.height / 4, size, 1);
    c.sz = size; tenhoC = c;
    return c;
  }
  K.drawTenhoFx = drawTenhoFx;
  D.mahjong = {
    name: '妨害：スピード麻雀', icon: 'mahjong', jam: true, scoreKey: 'jam',
    how: ['捨てる牌をタップ', '同じ牌3まいか1・2・3の並びを2組でクリア'],
    // 手牌は左に5まい（理牌ずみ）＋すき間＋右にツモ牌1まい。左から捨てたときだけツモ牌をまぜて理牌する
    init: function (T) {
      var pool = [];
      MJ_SUITS.forEach(function (su) { for (var n = 1; n <= 3; n++) for (var k = 0; k < 4; k++) pool.push(su + n); });
      var six, tenho = Math.random() < C.tenho.chance;   // 天和：配った時点であがっている手（このときだけ配りなおさない）
      do {
        for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), tt = pool[i]; pool[i] = pool[j]; pool[j] = tt; }
        six = pool.slice(0, 6);
      } while (mjWin(mjSort(six.slice())) !== tenho);   // ふだんは配った時点で上がっている手は配りなおす
      T.s = { hand: mjSort(six.slice(0, 5)), tsumo: six[5], pool: pool.slice(6), drawT: 9, won: tenho, winT: 0, moves: 0 };
      T.tenho = tenho;
    },
    update: function (T, dt, api, grp) {
      var s = T.s, open = !!grp;   // grp があるのは、このカードを開いて調理画面に出ているときだけ
      s.drawT += dt;
      if (s.kanT != null) s.kanT += dt;
      if (s.riT != null) s.riT += dt;
      if (s.ippT != null) s.ippT += dt;
      if (T.tenho && !open) return;   // 天和はカードを開いてから（開く前はふつうのカードのまま。演出の途中でほかを開いたら、そこで止めて、もどったら続きから）
      if (T.tenho && !s.shotDone) { s.shotDone = true; if (TD.A && TD.A.tenhoJingle) TD.A.tenhoJingle(); api.forceShot(); s.returned = api.tenhoReturn(); }   // ショット追加（妨害なし）＋スピード麻雀を相手に送り返す
      if (s.won) { s.winT += dt; if (s.winT >= C.mahjongShow + (T.tenho ? C.tenho.show : 0) + (T.ippatsu ? C.mj.ippShow : 0) && !s.fin) { s.fin = true; api.finish(T, 'great', T.tenho ? '天和！点数' + C.tenho.mult + '倍＋ショット' : (T.dbl ? 'ダブリー一発！' : T.ippatsu ? '一発！' : (T.kan ? (T.chinitsu ? 'カン清一色！' : 'カンであがり！') : (T.chinitsu ? '清一色！' : 'あがり！妨害クリア')))); } }
    },
    geo: function (B) {
      var a = areas(B), M = a.M, w = 36, gap = 4, extra = 12, tot = 6 * w + 4 * gap + extra;
      var x0 = a.cx - tot / 2 + w / 2;
      var G = { a: a, w: w, h: 50, xs: [0, 1, 2, 3, 4].map(function (i) { return x0 + i * (w + gap); }).concat([x0 + 4 * (w + gap) + w + extra]), cy: M.y + M.h / 2 };
      // カンしたあと：左にさらした4まい（小さめ）、右に手牌2まい＋すき間＋ツモ
      var kw = 26, kt = 4 * kw + 3 * 2 + 14 + 2 * w + gap + extra + w, k0 = a.cx - kt / 2;
      G.kx = [0, 1, 2, 3].map(function (i) { return k0 + kw / 2 + i * (kw + 2); }); G.kw = kw; G.kh = 36;
      var h0 = k0 + 4 * kw + 3 * 2 + 14 + w / 2;
      G.hx = [h0, h0 + w + gap, h0 + 2 * w + gap + extra];
      G.kan = { x: a.cx - 46, y: G.cy - G.h / 2 - 44, w: 92, h: 26 };   // 「カン！」ボタン
      return G;
    },
    kanTile: function (s) {   // 同じ牌が4まいそろっていればその牌（カンは1回だけ）
      if (s.kan || s.won) return null;
      var all = s.hand.concat([s.tsumo]), c = {};
      for (var i = 0; i < all.length; i++) { c[all[i]] = (c[all[i]] || 0) + 1; if (c[all[i]] === 4) return all[i]; }
      return null;
    },
    afterDraw: function (T, api, rinshan) {   // ツモったあとのあがり判定（カンしていれば 槓子＋1組 の7まい）
      var s = T.s, ipp = !!s.ipp && !rinshan;   // 一発はリーチの直後のツモ1回だけ（カンの嶺上ツモは一発にならない）
      s.ipp = false;
      if (mjWin(mjSort(s.hand.concat([s.tsumo])))) {
        s.won = true; s.winT = 0; api.sfx('bonus');
        var su = s.tsumo[0];
        T.chinitsu = s.hand.every(function (h) { return h[0] === su; }) && (!s.kan || s.kan[0] === su);   // 清一色（1しゅるいだけ）
        T.kan = !!s.kan;   // カンであがると槓子ボーナス
        T.ippatsu = ipp; T.dbl = ipp && s.riichi === 0 && s.moves === 1;   // 最初の1回目のツモであがればダブリー一発
        if (ipp) { s.ippT = 0; setTimeout(function () { api.sfx('bonus'); }, 160); }
        var sc = mjScore(s, T); T.jamScore = sc.pts; T.mjLines = sc.lines;
      }
    },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s, tiles = s.hand.concat([s.tsumo]), xs = s.kan ? g.hx : g.xs, last = tiles.length - 1;
      var tenhoShow = s.won && T.tenho;   // 天和は下の帯にだけ手を出す
      if (s.won && !tenhoShow) {
        var gl = 0.5 + 0.5 * Math.sin(t * 10), lx = s.kan ? g.kx[0] - g.kw / 2 : g.xs[0] - g.w / 2;
        rr(x, lx - 8, g.cy - g.h / 2 - 16, xs[last] + g.w / 2 - lx + 16, g.h + 24, 10, 'rgba(255,224,122,' + (0.15 + 0.15 * gl) + ')', '#ffe07a', 2);
      }
      if (s.kan) {   // さらしたカンの4まい
        for (var ki = 0; ki < 4; ki++) mjTile(x, g.kx[ki], g.cy + (g.h - g.kh) / 2, g.kw, g.kh, s.kan, false);
        text(x, 'カン', (g.kx[0] + g.kx[3]) / 2, g.cy - g.h / 2 - 2, 11, '#ffe07a', 'center', 'middle', '#3a0a2a');
      }
      if (!tenhoShow) tiles.forEach(function (tl, i) { mjTile(x, xs[i], g.cy, g.w, g.h, tl, (i === last && s.drawT < 0.12) || s.won); });
      var kt = this.kanTile(s);
      if (kt) {
        var kb = g.kan, pl = 0.5 + 0.5 * Math.sin(t * 8);
        rr(x, kb.x, kb.y, kb.w, kb.h, 8, 'rgb(' + Math.round(200 + 40 * pl) + ',40,60)', '#ffe07a', 2);
        text(x, 'カン！', kb.x + kb.w / 2, kb.y + kb.h / 2 + 1, 15, '#ffffff', 'center', 'middle', '#3a0a2a');
      }
      if (s.kanT != null && s.kanT < 0.7 && !s.won) text(x, 'カン！', g.a.cx, g.cy - g.h / 2 - 30, 26 + (0.7 - s.kanT) * 10, '#ffe07a', 'center', 'middle', '#a0105a');
      if (s.won && T.tenho) {   // 天和：上で筆文字の演出、下の帯にあがった手を面子ごとに（光や文字は帯にかけない）
        var M = g.a.M, bandH = 84, bandY = M.y + M.h - bandH;
        x.fillStyle = 'rgba(10,0,8,0.82)'; x.fillRect(M.x, M.y, M.w, M.h);
        x.save(); x.beginPath(); x.rect(M.x, M.y, M.w, bandY - M.y - 2); x.clip();
        drawTenhoFx(x, g.a.cx, M.y + (bandY - M.y) / 2 + 4, Math.min(84, M.w * 0.32, (bandY - M.y) * 0.5), s.winT, Math.max(M.w, M.h));
        x.restore();
        rr(x, M.x + 4, bandY, M.w - 8, bandH - 4, 8, 'rgba(40,20,10,0.95)', '#ffe07a', 2);
        var melds = mjSplit(mjSort(tiles.slice())) || [tiles], tw = 34, th = 46, tg = 3, mg = 18, tot = 0;
        melds.forEach(function (m, mi) { tot += m.length * tw + (m.length - 1) * tg + (mi ? mg : 0); });
        var tx = g.a.cx - tot / 2 + tw / 2;
        melds.forEach(function (m, mi) { if (mi) tx += mg - tg; m.forEach(function (tl) { mjTile(x, tx, bandY + 32, tw, th, tl, false); tx += tw + tg; }); });
        text(x, s.returned ? 'ショット追加＋スピード麻雀を送り返す！' : '配ったときからあがり！ショットも追加', g.a.cx, bandY + bandH - 13, 11, '#ffe07a', 'center', 'middle', '#3a0a2a');
      }
      else if (s.won && T.ippatsu) drawIppatsu(x, g.a.cx, g.cy - g.h / 2 - 36, T.dbl, s.ippT || 0, T.chinitsu ? (T.kan ? 'カン清一色' : '清一色') : (T.kan ? 'カン' : ''));
      else if (s.won) text(x, T.kan ? (T.chinitsu ? 'カン清一色！' : 'カンであがり！') : (T.chinitsu ? '清一色！' : 'あがり！'), g.a.cx, g.cy - g.h / 2 - 30, 24, T.chinitsu ? '#ff9ad8' : '#ffe07a', 'center', 'middle', '#3a0a2a');
      if (s.riichi != null && !tenhoShow) {   // リー棒（出したまま）
        var M2 = g.a.M, sx = M2.x + 12, sy = M2.y + 10;
        rr(x, sx, sy, 54, 7, 3, '#fffdf4', INK, 1.5); ellp(x, sx + 27, sy + 3.5, 2.4, 2.4, '#d8304a');
        text(x, 'リーチ', sx + 60, sy + 4, 10, '#ffe07a', 'left', 'middle');
        if (s.riT != null && s.riT < 0.8 && !s.won) { x.globalAlpha = 1 - Math.max(0, s.riT - 0.5) / 0.3; text(x, s.riichi === 0 ? 'ダブルリーチ！' : 'リーチ！', g.a.cx, g.cy - g.h / 2 - 30, 20 + (0.8 - s.riT) * 6, '#ffe07a', 'center', 'middle', '#a0105a'); x.globalAlpha = 1; }
      }
      if (s.won && T.tenho) { /* 説明は帯の中 */ }
      else if (!s.won) text(x, 'ツモ', xs[last], g.cy - g.h / 2 - 12, 10, '#b8f070', 'center', 'middle');
      if (!(s.won && T.tenho)) text(x, 'のこりの山 ' + s.pool.length + 'まい（捨てた牌も山にもどる）', g.a.cx, g.cy + 50, 10, '#d8c8e8', 'center', 'middle');
      text(x, 'ツモ ' + s.moves + '回', g.a.cx, g.a.btn.y + 18, 13, '#ffc2d6', 'center', 'middle');
    },
    down: function (T, px, py, api, B) {
      var g = this.geo(B), s = T.s;
      if (s.won) return;
      // カン：同じ牌4まいをさらして、捨てずにもう1まいひく（1回だけ）
      var kt = this.kanTile(s);
      if (kt && px >= g.kan.x - 4 && px <= g.kan.x + g.kan.w + 4 && py >= g.kan.y - 6 && py <= g.kan.y + g.kan.h + 6) {
        var rest = s.hand.concat([s.tsumo]).filter(function (h) { return h !== kt; });
        s.kan = kt; s.hand = mjSort(rest); s.kanT = 0;
        s.tsumo = s.pool.splice(Math.floor(Math.random() * s.pool.length), 1)[0];
        s.drawT = 0; s.moves++;
        api.sfx('pop');
        this.afterDraw(T, api, true);
        return;
      }
      var xs = s.kan ? g.hx : g.xs, last = s.hand.length;
      for (var i = 0; i <= last; i++) {
        if (Math.abs(px - xs[i]) <= g.w / 2 + 2 && Math.abs(py - g.cy) <= g.h / 2 + 30) {   // 牌のたての列ならどこでも反応
          if (i === last) s.pool.push(s.tsumo);                                  // ツモ切り：左の手牌はそのまま
          else { s.pool.push(s.hand.splice(i, 1)[0]); s.hand.push(s.tsumo); mjSort(s.hand); }   // 左から捨てたら、ツモ牌をまぜて理牌
          // 切ったあとの手がテンパイなら自動でリーチ（リー棒は出したまま。待ちを変えても、テンパイからはずれてもよい）。一発の権利は次のツモ1回だけ
          if (s.riichi == null && mjTenpai(s.hand)) { s.riichi = s.moves; s.riT = 0; api.sfx('select'); }
          s.ipp = s.riichi === s.moves;
          s.tsumo = s.pool.splice(Math.floor(Math.random() * s.pool.length), 1)[0];
          s.drawT = 0; s.moves++;
          api.sfx('tap', 2);
          this.afterDraw(T, api);   // あがった手を少し見せてから完了
          return;
        }
      }
    },
    up: function () {}
  };

  // 撮ったチェキ（少しのあいだ調理画面の上に出す）
  K.drawPhoto = function (x, B, ph, age) {
    var p = Math.min(1, age / 0.25), fade = age > 1.3 ? 1 - (age - 1.3) / 0.3 : 1;
    if (fade <= 0) return;
    x.save(); x.globalAlpha = fade;
    var w = 112, h = 136, cx = B.x + B.w / 2 - 30, cy = B.y + B.h / 2;
    x.translate(cx, cy); x.rotate((ph.grade === 'fail' ? 0.18 : -0.08) * p); x.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
    rr(x, -w / 2 + 3, -h / 2 + 4, w, h, 3, 'rgba(0,0,0,0.35)');
    rr(x, -w / 2, -h / 2, w, h, 3, '#ffffff', '#d8d0d8', 1);
    if (S.chekiBg) S.chekiBg(x, -w / 2 + 8, -h / 2 + 8, w - 16, h - 40, 0); else { x.fillStyle = '#ffd8e8'; x.fillRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 40); }
    var img = S.pose(ph.pose, ph.face), k = 2;
    x.save(); x.beginPath(); x.rect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 40); x.clip();
    sprite(x, img, -img.width * k / 2, -h / 2 + 8 + (h - 40) - img.height * k + 18, k);
    x.restore();
    text(x, ph.grade === 'great' ? TD.T.hero.sign : (ph.grade === 'good' ? 'ぱちっ…？' : 'あれ？'), 0, h / 2 - 14, 13, '#e0507e', 'center', 'middle');
    x.restore();
  };

  // ================= 閉店のしゅんかんの判定 =================
  // close(T, api, grp, inHand)：閉店したとき、その時点で提供したらどうなるかで判定する（game.js の endGame から）。
  // 大成功・成功だけが点になり、失敗は game.js 側でなかったことにする。inHand は開いていた注文（とそのまとめ）のときだけ true。
  // 提供の演出の途中（ビールの泡、カード・ハイローのめくり、クレーンのつかみ）は、開いていてもいなくても、決まっていた結果で出す
  D.beer.close = function (T, api, grp, inHand) {
    var s = T.s;
    if (s.serve) { var list = s.serve.list; s.serve = null; list.forEach(function (it) { if (!it.m.done) api.finish(it.m, it.g[0], it.g[1]); }); return; }
    if (!inHand) return;
    (grp || [T]).forEach(function (m) { if (!m.done && !(m.s && m.s.serve) && m.s.fill >= C.beer.minPour) { var g = beerGrade(m.s.fill); api.finish(m, g[0], g[1]); } });
  };
  [D.lemon, D.midori, D.oolong].forEach(function (d) {
    d.close = function (T, api, grp, inHand) { if (inHand && T.s.a + T.s.b >= C.sour.serve) this.judge(T, api); };
  });
  [D.greentea, D.cola, D.oolongtea].forEach(function (d) {
    d.close = function (T, api, grp, inHand) {
      var s = T.s; if (!inHand) return;
      if (s.v >= C.soft.full) api.finish(T, 'good', 'いれすぎ！');
      else if (s.v >= C.soft.serve) api.finish(T, 'great', 'ちょうどいい！');
    };
  });
  D.otoshi.close = function (T, api, grp, inHand) {
    if (!inHand) return;
    (grp || [T]).forEach(function (m) {
      var n = m.s.n, c = C.otoshi;
      if (m.done || !n) return;
      if (n === c.great) api.finish(m, 'great', 'ちょうどいい量！');
      else if (n >= c.good[0] && n <= c.good[1]) api.finish(m, 'good', n < c.great ? 'ちょっと少なめ' : 'ちょっと多め');
    });
  };
  D.cardgame.close = function (T, api) { var s = T.s; if (s.play >= 0) { s.t = 1; this.update(T, 0, api); } };
  D.hilo.close = function (T, api) { var s = T.s; if (s.pick && !s.done) { s.t = 1; this.update(T, 0, api); } };
  D.crane.close = function (T, api, grp, inHand) {
    var s = T.s;
    if (s.ph === 'move' && inHand) this.drop(T, api);
    if ((s.ph === 'drop' || s.ph === 'close' || s.ph === 'lift') && s.res === 'got' && !T.done) {
      var P = PRIZES[s.got], nm = s.got === 'ashige' && !(TD.T && TD.T.pets === 'usagi') ? 'しらたま' : P.name;
      if (s.got === 'ashige') T.plus = { v: 60, label: nm };
      api.finish(T, s.got === 'usagi' ? 'great' : 'good', nm + 'をゲット！');
    }
  };
})();
