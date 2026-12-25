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
        if (s.serve.t >= 0.75) {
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
        s[s.hold] += C.sour.rate * dt;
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

  // お絵描きオムライス（リリロゼ・どりちゅみの両方。出るのはまれ）：うすい下絵の上を指でなぞってケチャップで描く。線の長さの合計が決まった量になったら成功（形の正確さは見ない）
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
  D.omurice = {
    name: 'お絵描きオムライス', icon: 'omurice', scoreKey: 'omurice',
    how: ['オムライスの上を指でなぞってケチャップでお絵描き', '下絵からはみ出してもOK。線がたまったら完成！'],
    init: function (T) { T.s = { len: 0, lines: [], cur: null, pet: Math.random() < 0.5 ? 'shar' : 'chacha', fin: false }; },
    update: function (T, dt, api) {
      var s = T.s;
      if (!s.fin && s.len >= C.omurice.need) { s.fin = true; api.finish(T, 'good', 'かわいく描けた！'); }
    },
    geo: function (B) {
      var a = areas(B), M = a.M;
      return { a: a, plate: { cx: a.cx, cy: M.y + M.h / 2 + 6, rx: Math.min(118, B.w / 2 - 14), ry: Math.min(88, M.h / 2 - 4) } };
    },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s, P = g.plate;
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
      if (s.len === 0) text(x, 'なぞって描いてね', P.cx, P.cy + oy + 22, 12, '#ff4fa0', 'center', 'middle', '#ffffff');
      // ケチャップの残り（線がたまるメーター）
      var by = g.a.btn.y + 8, p = Math.min(1, s.len / C.omurice.need);
      text(x, 'ケチャップ', B.x + 8, by + 12, 11, '#ffc2d6');
      rr(x, B.x + 72, by + 4, B.w - 84, 12, 5, '#3a2a4a', '#ffffff', 1.2);
      if (p > 0) rr(x, B.x + 72, by + 4, (B.w - 84) * p, 12, 5, '#e0303a');
    },
    add: function (T, px, py) {
      var s = T.s; if (s.fin) return;
      if (!s.cur) { s.cur = [[px, py]]; return; }
      var L = s.cur, l = L[L.length - 1], d = Math.hypot(px - l[0], py - l[1]);
      if (d < 1.5) return;
      s.len += Math.min(d, 40);   // とびすぎた分は数えない
      L.push([px, py]);
      if (L.length > 60) { s.lines.push(L); s.cur = [[px, py]]; }
    },
    down: function (T, px, py, api, B) { var g = this.geo(B), P = g.plate; if (Math.abs(px - P.cx) > P.rx + 10 || Math.abs(py - P.cy) > P.ry + 10) return; T.s.cur = null; this.add(T, px, py); T.s.on = true; },
    move: function (T, px, py, api, B) { if (T.s.on) this.add(T, px, py); },
    up: function (T) { var s = T.s; s.on = false; if (s.cur && s.cur.length > 1) s.lines.push(s.cur); s.cur = null; if (s.lines.length > 40) s.lines.splice(0, s.lines.length - 40); }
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
    how: ['えさマシンを長おしすると、ごはんが出ます', '2びょうくらいがちょうどいい。はなすとあげるよ'],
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
        mac: { x: cx + 20, y: M.y, w: 62, h: 56 }, gx: B.x + B.w - 24, gy: M.y + 6, gh: M.h - 22 };
    },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s, bw = g.bowl, m = g.mac;
      // マシン
      rr(x, m.x, m.y, m.w, m.h, 8, '#ffb8d0', INK, 2.5);
      rr(x, m.x + 6, m.y + 6, m.w - 12, 22, 4, '#ffffff', INK, 1.5);
      text(x, 'えさマシン', m.x + m.w / 2, m.y + 18, 10, INK, 'center', 'middle');
      ellp(x, m.x + m.w / 2, m.y + 40, 9, 9, s.hold ? '#ff4f8a' : '#e0242c', INK, 2);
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
      if (s.food === 0) text(x, '長おし', m.x + m.w / 2, m.y - 6, 12, '#ff4fa0', 'center');
      gauge(x, g.gx, g.gy, 12, g.gh, s.food, 3.5, zonesFor(C.shar), '');
    },
    // 指をはなしたら、そのままシャルにあげて判定
    judge: function (T, api) {
      var f = T.s.food, c = C.shar;
      if (f >= c.great[0] && f <= c.great[1]) { api.sfx(TD.T.petSfx || 'wan'); api.finish(T, 'great', TD.T.feedOk); }
      else if (f >= c.good[0] && f <= c.good[1]) api.finish(T, 'good', f < c.great[0] ? 'ちょっと少なめ' : 'ちょっと多め');
      else api.finish(T, 'fail', f < c.good[0] ? 'たりない…' : '多すぎ…');
    },
    down: function (T, px, py, api, B) {
      var g = this.geo(B);
      if (hit({ x: g.mac.x - 6, y: g.mac.y - 6, w: g.mac.w + 12, h: g.mac.h + 24 }, px, py)) { T.s.hold = true; api.pour(true, 'kibble'); }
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
      if (s.t > 0.55 && !s.done) {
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
    how: ['妨害！お皿が20まいもたまった', '画面をなでて1まいずつ。クリアするまで消えないよ']
  });
  // どりちゅみ（お通しなし）：皿洗いのかわりにグラスみがき。なでかた・数・点数・時間は皿洗いと同じ（中身の種類も dish のまま）
  if (TD.T.dishName === 'グラスみがき') {
    D.dish.name = 'グラスみがき';
    D.dish.how = ['くもったグラスを布できゅっきゅっ（ひとなでで1こ）', '10こみがいたら完了！（パソコンはクリックでもOK）'];
    D.jamdish.name = '妨害：グラスみがき';
    D.jamdish.how = ['妨害！くもったグラスが20こもたまった', '画面をなでて1こずつ。クリアするまで消えないよ'];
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
  // 左と右に7ひきずつ。1しゅるいだけ左右おなじワンちゃんがいる（同じ絵）。どちらかをタップで大成功
  var DOG_SHAPES = ['pointy', 'poodle', 'floppy', 'fold'];
  var DOG_COLS = [['#fbf8f2', '#f0e4d4', '#e8d8c4'], ['#a8602a', '#d8a070', '#7a4018'], ['#3a3034', '#6a5a60', '#1e181a'], ['#e8b050', '#f6d8a0', '#b88028'], ['#9aa0a8', '#d0d4da', '#6a7078']];
  // シャル・チャチャ（ほんものの2ひき）は、すわった正面の絵で
  var DOG_LOOKALIKE = [1, 2, 5];   // 白いプードル・白いたれ耳・茶色のプードル：シャルとチャチャに見えるので、2ひきが正解の回だけ出さない
  function drawDog(x, cx, cy, sz, kind) {
    if (kind === 'shar' || kind === 'chacha' || (typeof kind === 'string' && kind.indexOf('usaD') === 0)) {
      var img = (kind === 'shar' ? S.sharFront : (kind === 'chacha' ? S.chaFront : S.usaDecoy[+kind.slice(4)])).sit[0], hh = sz * 1.05, ww = hh * img.width / img.height;
      x.drawImage(img, cx - ww / 2, cy - hh / 2, ww, hh);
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
      var g = this.geo(B), s = T.s, self = this, base = g.rad * 0.56;
      [['L', g.L], ['R', g.R]].forEach(function (pr) {
        var c = pr[1];
        ellp(x, c.cx, c.cy + 3, g.rad, g.rad, 'rgba(0,0,0,0.3)');
        ellp(x, c.cx, c.cy, g.rad, g.rad, T.def.jam ? '#efe6f4' : '#fff6fa', T.def.jam ? '#6ac02a' : '#ff86b4', 3);
        s[pr[0]].forEach(function (d) { var p = self.pos(c, g.rad, d); drawDog(x, p.x, p.y, base * d.sz, d.kind); });
      });
      text(x, 'おなじ子はどれ？', g.a.cx, g.a.btn.y + 18, 13, '#ffc2d6', 'center', 'middle');
    },
    down: function (T, px, py, api, B) {
      var g = this.geo(B), s = T.s, self = this, best = null, bd = 1e9, base = g.rad * 0.56;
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
  // 妨害：6ぴき版の犬さがし。ちがう子をタップすると、配りなおし（失敗にはならない）
  D.jamdog = Object.assign({}, D.dogfind, {
    name: '妨害：犬さがし', icon: 'dogfind', jam: true, scoreKey: 'jam', per: 6,
    how: ['妨害！左右どちらにもいる子をさがそう', 'ちがう子だと配りなおし。クリアするまで消えないよ'],
    down: function (T, px, py, api, B) {
      var g = this.geo(B), s = T.s, self = this, best = null, bd = 1e9, base = g.rad * 0.56;
      [['L', g.L], ['R', g.R]].forEach(function (pr) {
        s[pr[0]].forEach(function (d) { var p = self.pos(pr[1], g.rad, d), dd = Math.hypot(px - p.x, py - p.y); if (dd < base * d.sz * 0.62 && dd < bd) { bd = dd; best = d; } });
      });
      if (!best) return;
      if (best.kind === s.common) { if (typeof s.common === 'string') { T.jamScore = C.score.jam.great + C.dogStar.bonus; api.sfx('bonus'); } api.finish(T, 'great', typeof s.common === 'string' ? (s.common === 'shar' ? TD.T.dogA.name : TD.T.dogB.name) + 'みーつけた！妨害クリア' : '妨害クリア！'); }
      else { api.sfx('fail'); api.hint('ちがう子！配りなおし'); this.init(T); }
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
  // 中華カードの札の文字：丸ゴシックの太字に、同じ色の太いふちを重ねて「ポップな極太」に（端末に太い書体がなくても太く見える）
  var CK_FONT = '"Hiragino Maru Gothic ProN","Hiragino Sans","Arial Rounded MT Bold","Noto Sans JP","Yu Gothic","IPAGothic",sans-serif';
  function ckLabel(x, s, cx, cy, size, maxW, ring) {
    x.save();
    x.font = 'bold ' + size + 'px ' + CK_FONT;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    var w = x.measureText(s).width, k = w > maxW ? maxW / w : 1;   // 札からはみ出すときは横だけちぢめる
    x.translate(cx, cy + 1); x.scale(k, 1);
    x.lineWidth = size * 0.42; x.strokeStyle = '#ffffff'; x.strokeText(s, 0, 0);                 // いちばん外の白ふち
    x.lineWidth = size * 0.2; x.strokeStyle = ring || '#7a0a12'; x.strokeText(s, 0, 0);          // こい色のふちで太く
    x.fillStyle = '#e8283a'; x.fillText(s, 0, 0);
    x.restore();
  }
  D.chuka = {
    name: '妨害：中華カード', icon: 'chuka', jam: true, staff: true, scoreKey: 'jam',
    how: ['カードを順番にえらんでメニューを2つ作る', '2まいのメニューは20点、3まいは50点'],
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
      if (s.made.length >= 2) { s.winT += dt; if (s.winT >= 0.9 && !s.fin) { s.fin = true; T.jamScore = s.pts; api.finish(T, 'great', 'メニュー2つ完成！妨害クリア'); } }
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
        rr(x, r.x + 2, r.y + 3, r.w, r.h, 6, 'rgba(0,0,0,0.35)');
        rr(x, r.x + shake, r.y - (on ? 4 : 0), r.w, r.h, 6, on ? (round === 0 ? '#ffe0ee' : '#e0f0ff') : '#fff6e4', on ? selCol : '#b8302a', on ? 3 : 2);
        rr(x, r.x + 4 + shake, r.y + 4 - (on ? 4 : 0), r.w - 8, r.h - 8, 4, null, on ? selCol : '#e0a030', 1);   // 内がわの細い金のふち
        ckLabel(x, c.t, r.x + r.w / 2 + shake, r.y + r.h / 2 - (on ? 4 : 0), c.t.length >= 3 ? 15 : 19, r.w - 10, on ? selCol : null);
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
      if (s.made.length >= 2) return;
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
        } else if (picked.length >= 3) { s.fake = CK_FAKE.indexOf(picked.join('|')) >= 0; s.sel = []; s.bad = s.fake ? 1.1 : 0.7; api.sfx('fail'); }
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
    how: ['いらない牌をタップで捨てて、1まいひく', '同じ牌3まいか1・2・3の並びを2組そろえたらクリア'],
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
    update: function (T, dt, api) {
      var s = T.s;
      s.drawT += dt;
      if (s.kanT != null) s.kanT += dt;
      if (T.tenho && !s.shotDone) { s.shotDone = true; if (TD.A && TD.A.tenhoJingle) TD.A.tenhoJingle(); api.forceShot(); s.returned = api.tenhoReturn(); }   // ショット追加（妨害なし）＋スピード麻雀を相手に送り返す
      if (s.won) { s.winT += dt; if (s.winT >= C.mahjongShow + (T.tenho ? 1.4 : 0) && !s.fin) { s.fin = true; api.finish(T, 'great', T.tenho ? '天和！点数' + C.tenho.mult + '倍＋ショット' : (T.kan ? (T.chinitsu ? 'カン清一色！点数' + (C.kanBonus * C.chinitsu) + '倍' : 'カンであがり！点数' + C.kanBonus + '倍') : (T.chinitsu ? '清一色！点数2.5倍' : 'あがり！妨害クリア'))); } }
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
    afterDraw: function (T, api) {   // ツモったあとのあがり判定（カンしていれば 槓子＋1組 の7まい）
      var s = T.s;
      if (mjWin(mjSort(s.hand.concat([s.tsumo])))) {
        s.won = true; s.winT = 0; api.sfx('bonus');
        var su = s.tsumo[0];
        T.chinitsu = s.hand.every(function (h) { return h[0] === su; }) && (!s.kan || s.kan[0] === su);   // 清一色（1しゅるいだけ）なら点数2.5倍
        T.kan = !!s.kan;   // カンであがると槓子ボーナス（清一色ともかさなる）
      }
    },
    draw: function (x, T, B, t) {
      var g = this.geo(B), s = T.s, tiles = s.hand.concat([s.tsumo]), xs = s.kan ? g.hx : g.xs, last = tiles.length - 1;
      if (s.won) {
        var gl = 0.5 + 0.5 * Math.sin(t * 10), lx = s.kan ? g.kx[0] - g.kw / 2 : g.xs[0] - g.w / 2;
        rr(x, lx - 8, g.cy - g.h / 2 - 16, xs[last] + g.w / 2 - lx + 16, g.h + 24, 10, 'rgba(255,224,122,' + (0.15 + 0.15 * gl) + ')', '#ffe07a', 2);
      }
      if (s.kan) {   // さらしたカンの4まい
        for (var ki = 0; ki < 4; ki++) mjTile(x, g.kx[ki], g.cy + (g.h - g.kh) / 2, g.kw, g.kh, s.kan, false);
        text(x, 'カン', (g.kx[0] + g.kx[3]) / 2, g.cy - g.h / 2 - 2, 11, '#ffe07a', 'center', 'middle', '#3a0a2a');
      }
      tiles.forEach(function (tl, i) { mjTile(x, xs[i], g.cy, g.w, g.h, tl, (i === last && s.drawT < 0.12) || s.won); });
      var kt = this.kanTile(s);
      if (kt) {
        var kb = g.kan, pl = 0.5 + 0.5 * Math.sin(t * 8);
        rr(x, kb.x, kb.y, kb.w, kb.h, 8, 'rgb(' + Math.round(200 + 40 * pl) + ',40,60)', '#ffe07a', 2);
        text(x, 'カン！', kb.x + kb.w / 2, kb.y + kb.h / 2 + 1, 15, '#ffffff', 'center', 'middle', '#3a0a2a');
      }
      if (s.kanT != null && s.kanT < 0.7 && !s.won) text(x, 'カン！', g.a.cx, g.cy - g.h / 2 - 30, 26 + (0.7 - s.kanT) * 10, '#ffe07a', 'center', 'middle', '#a0105a');
      if (s.won && T.tenho) { x.fillStyle = 'rgba(10,0,8,0.55)'; x.fillRect(g.a.M.x, g.a.M.y, g.a.M.w, g.a.M.h); drawTenhoFx(x, g.a.cx, g.cy - 16, Math.min(118, g.a.M.w * 0.44), s.winT, Math.max(g.a.M.w, g.a.M.h)); }
      else if (s.won) text(x, T.kan ? (T.chinitsu ? 'カン清一色！' : 'カンであがり！') : (T.chinitsu ? '清一色！' : 'あがり！'), g.a.cx, g.cy - g.h / 2 - 30, 24, T.chinitsu ? '#ff9ad8' : '#ffe07a', 'center', 'middle', '#3a0a2a');
      if (s.won && T.tenho) text(x, s.returned ? 'ショット追加＋スピード麻雀を送り返す！' : '配ったときからあがり！ショットも追加', g.a.cx, g.cy + g.h / 2 + 22, 12, '#ffe07a', 'center', 'middle', '#3a0a2a');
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
        this.afterDraw(T, api);
        return;
      }
      var xs = s.kan ? g.hx : g.xs, last = s.hand.length;
      for (var i = 0; i <= last; i++) {
        if (Math.abs(px - xs[i]) <= g.w / 2 + 2 && Math.abs(py - g.cy) <= g.h / 2 + 30) {   // 牌のたての列ならどこでも反応
          if (i === last) s.pool.push(s.tsumo);                                  // ツモ切り：左の手牌はそのまま
          else { s.pool.push(s.hand.splice(i, 1)[0]); s.hand.push(s.tsumo); mjSort(s.hand); }   // 左から捨てたら、ツモ牌をまぜて理牌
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
})();
