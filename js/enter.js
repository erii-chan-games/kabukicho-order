// enter.js : お店を選ぶ「入口」と、ゲーム本体の読みこみ
//   パラメータなしで開くと、夜の通りに2つのお店の扉が並ぶ入口を出す（音は鳴らさない）。
//   扉をタップすると、扉が開く短い演出と同時に、そのお店でゲーム本体を読みこみ、タイトルの曲を流す。
//   ?lilly・?dreamy・?online・?multi（と下見用の ?theme=）は入口を飛ばして、今までどおり直接トップへ。
//   トップでお店を切りかえて読み直したときも、入口は出さずにそのお店へ（sessionStorage の eto_enter）。
//   一度扉でお店を選んだ端末は、普段のアドレスでも入口を出さずにそのお店へ（localStorage の eto_shop）。
//   トップの「お店を選ぶ」は ?door をつけて開くので、そのときだけは覚えたお店があっても入口を出す。
(function () {
  'use strict';
  var TD = (window.TD = window.TD || {});
  var sq = (window.location && window.location.search) || '';
  var $ = function (id) { return document.getElementById(id); };

  // ---- ゲーム本体の読みこみ ----
  // template の中の script を読む。ふつうの script は一度に入れて（async=false なので、取りに行くのは同時、動くのは書いた順）、
  // ぜんぶ動いたら、書いてあった初期化（インラインの script）を動かし、最後にモジュール（net.js・rank.js）
  function list() { var tpl = $('game-scripts'); return tpl ? Array.prototype.slice.call((tpl.content || tpl).querySelectorAll('script')) : []; }
  function preload() {   // 入口を見ているあいだに、ゲーム本体を先に取ってきておく（動かすのは扉をタップしてから）
    list().forEach(function (src) {
      var u = src.getAttribute('src'); if (!u) return;
      var l = document.createElement('link'); l.rel = src.type === 'module' ? 'modulepreload' : 'preload'; l.as = 'script'; l.href = u;
      if (document.head) document.head.appendChild(l);
    });
  }
  function boot(done) {
    var all = list(), classic = [], inline = [], mods = [];
    all.forEach(function (src) {
      if (src.type === 'module') mods.push(src);
      else if (src.getAttribute('src')) classic.push(src); else inline.push(src);
    });
    var left = classic.length;
    function after() {
      inline.forEach(function (src) { var s = document.createElement('script'); s.textContent = src.textContent; document.body.appendChild(s); });
      mods.forEach(function (src) { var s = document.createElement('script'); s.type = 'module'; s.src = src.getAttribute('src'); document.body.appendChild(s); });
      if (done) done();
    }
    if (!left) { after(); return; }
    classic.forEach(function (src) {
      var s = document.createElement('script');
      s.src = src.getAttribute('src'); s.async = false;
      s.onload = s.onerror = function () { if (--left === 0) after(); };
      document.body.appendChild(s);
    });
  }

  var flag = null;
  try { flag = window.sessionStorage.getItem('eto_enter'); if (flag) window.sessionStorage.removeItem('eto_enter'); } catch (e) {}
  if (flag === 'lilly' || flag === 'haruna') { window.TD_ENTER = flag; boot(); return; }
  if (/[?&](dreamy|lilly|online|multi|theme=)/.test(sq)) { boot(); return; }
  var doorAsk = /[?&]door\b/.test(sq);   // 「お店を選ぶ」から来たときは入口を出す
  if (!doorAsk) {
    var saved = null;
    try { saved = window.localStorage.getItem('eto_shop'); } catch (e) {}
    if (saved === 'lilly' || saved === 'haruna') { window.TD_ENTER = saved; boot(); return; }   // 前に選んだお店へ直接（曲は ?lilly と同じく最初に触れたときから）
  }

  // ---- 入口 ----
  var box = $('enter'), cv = $('enter-cv');
  if (!box || !cv || !cv.getContext) { window.TD_ENTER = 'lilly'; boot(); return; }
  box.style.display = 'block';
  var W = 270, H = 480, SW = 135, SH = 240;   // 絵は半分の大きさで描いて2倍に（ドット絵）
  var FONT = '"DotGothic16","Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP","IPAGothic",sans-serif';
  var SHOP = {
    lilly: { door: [20, 118, 30, 68], col: '#a8202a', frame: '#e8b448', light: '#ffd890', btn: '#b8202a', btnEdge: '#f0c050', label: 'リリロゼに入る', sign: 'リリロゼ', signCol: '#f0c050' },
    haruna: { door: [85, 118, 30, 68], col: '#7cc4ea', frame: '#ffffff', light: '#fff0fa', btn: '#5aa8dc', btnEdge: '#ffffff', label: 'どりちゅみに入る', sign: 'どりちゅみ', signCol: '#ff6aa8' }
  };
  var por = {}, open = null, picked = null, t0 = 0, DOOR = 170, FADE = 70;   // 扉が開く秒数とフェード（タップからトップまで約0.25秒）
  var scene = document.createElement('canvas'); scene.width = SW; scene.height = SH;

  function rc(x, a, b, w, h, c) { x.fillStyle = c; x.fillRect(a, b, w, h); }
  function drawScene() {
    var x = scene.getContext('2d');
    // 夜空
    var sky = ['#120e24', '#161030', '#1c1438', '#22183e', '#2a1c44'];
    for (var y = 0; y < 120; y++) rc(x, 0, y, SW, 1, sky[Math.min(4, Math.floor(y / 24))]);
    [[8, 10], [30, 22], [52, 6], [77, 16], [96, 8], [118, 24], [126, 12], [44, 34], [108, 40]].forEach(function (p) { rc(x, p[0], p[1], 1, 1, '#fff6d0'); });
    // 遠くのビル
    [[0, 52, 18], [16, 40, 14], [104, 46, 16], [118, 36, 17], [60, 58, 16]].forEach(function (b) {
      rc(x, b[0], b[1], b[2], 120 - b[1], '#0c0a18');
      for (var wy = b[1] + 4; wy < 112; wy += 6) for (var wx = b[0] + 2; wx < b[0] + b[2] - 2; wx += 4) if ((wx * 7 + wy * 3) % 5 < 2) rc(x, wx, wy, 2, 2, '#e8c870');
    });
    // 左：リリロゼ（レンガの壁）
    rc(x, 4, 70, 62, 120, '#5a1e24');
    for (var by = 72; by < 190; by += 4) { rc(x, 4, by, 62, 1, '#4a161c'); for (var bx = 4 + ((by / 4) % 2) * 4; bx < 66; bx += 8) rc(x, bx, by, 1, 4, '#4a161c'); }
    rc(x, 4, 68, 62, 3, '#e8b448');
    rc(x, 12, 76, 46, 18, '#e8b448'); rc(x, 13, 77, 44, 16, '#2a1418');   // 看板
    rc(x, 8, 100, 54, 8, '#8a1622'); for (var s1 = 8; s1 < 62; s1 += 6) rc(x, s1, 100, 3, 8, '#e8b448');   // ひさし
    // 右：どりちゅみ（水色と白）
    rc(x, 69, 70, 62, 120, '#9ccfea');
    for (var vx = 71; vx < 131; vx += 6) rc(x, vx, 72, 1, 118, '#b4def2');
    rc(x, 69, 68, 62, 3, '#ffffff');
    rc(x, 77, 76, 46, 18, '#ff9ac6'); rc(x, 78, 77, 44, 16, '#ffffff');   // 看板
    rc(x, 73, 100, 54, 8, '#ffffff'); for (var s2 = 73; s2 < 127; s2 += 6) rc(x, s2, 100, 3, 8, '#ffb0d0');   // ひさし
    // 街灯
    rc(x, 66, 120, 3, 70, '#2a2434'); rc(x, 63, 116, 9, 5, '#3a3444'); rc(x, 64, 121, 7, 2, '#ffe8a0');
    // 歩道と道
    rc(x, 0, 190, SW, 14, '#3a3040'); for (var tx = 0; tx < SW; tx += 10) rc(x, tx, 190, 1, 14, '#2e2634'); rc(x, 0, 203, SW, 1, '#5a5060');
    rc(x, 0, 204, SW, 36, '#1e1a26');
    for (var ln = 4; ln < SW; ln += 22) rc(x, ln, 222, 12, 2, '#5a5468');
    // 道にうつる明かり
    rc(x, 22, 206, 26, 2, 'rgba(255,200,120,0.25)'); rc(x, 87, 206, 26, 2, 'rgba(160,220,255,0.25)');
  }
  function drawDoor(x, k, p) {
    var S = SHOP[k], d = S.door, a = d[0], b = d[1], w = d[2], h = d[3];
    rc(x, a - 2, b - 2, w + 4, h + 2, S.frame);
    rc(x, a, b, w, h, p > 0 ? S.light : '#1a1020');   // 開くと中の明かり
    var ww = Math.max(2, Math.round(w * (1 - p * 0.86)));   // 左の蝶番で開く
    rc(x, a, b, ww, h, S.col);
    if (ww > 8) {
      if (k === 'lilly') { rc(x, a + Math.round(ww / 2) - 4, b + 8, 8, 10, '#ffd88a'); rc(x, a + ww - 5, b + 38, 2, 3, '#e8b448'); for (var r = 0; r < 3; r++) rc(x, a + 3, b + 26 + r * 12, ww - 6, 1, '#7a1018'); }
      else { rc(x, a + Math.round(ww / 2) - 4, b + 9, 3, 3, '#ffb0d0'); rc(x, a + Math.round(ww / 2) + 1, b + 9, 3, 3, '#ffb0d0'); rc(x, a + Math.round(ww / 2) - 3, b + 12, 6, 2, '#ffb0d0'); rc(x, a + Math.round(ww / 2) - 1, b + 14, 2, 1, '#ffb0d0'); rc(x, a + ww - 5, b + 38, 2, 3, '#ffffff'); rc(x, a + 3, b + 24, ww - 6, 1, '#a8dcf4'); }
    }
  }
  function layout() {
    var dpr = window.devicePixelRatio || 1, cw = window.innerWidth, ch = window.innerHeight;
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    var k = Math.min(cw / W, ch / H);
    return { dpr: dpr, k: k, ox: (cw - W * k) / 2, oy: (ch - H * k) / 2 };
  }
  var L = layout();
  window.addEventListener('resize', function () { if (box.style.display !== 'none') { L = layout(); draw(); } });
  function text(x, s, a, b, size, col, outline) {
    x.font = size + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (outline) { x.lineWidth = Math.max(2, size / 4); x.strokeStyle = outline; x.lineJoin = 'round'; x.strokeText(s, a, b); }
    x.fillStyle = col; x.fillText(s, a, b);
  }
  function rr(x, a, b, w, h, r, f, s) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); x.fillStyle = f; x.fill(); if (s) { x.lineWidth = 2; x.strokeStyle = s; x.stroke(); } }
  function draw() {
    var x = cv.getContext('2d'), p = open ? Math.min(1, (performance.now() - t0) / DOOR) : 0;
    drawScene();
    var sx = scene.getContext('2d');
    drawDoor(sx, 'lilly', picked === 'lilly' ? p : 0); drawDoor(sx, 'haruna', picked === 'haruna' ? p : 0);
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#120e24'; x.fillRect(0, 0, cv.width, cv.height);
    x.setTransform(L.dpr * L.k, 0, 0, L.dpr * L.k, L.dpr * L.ox, L.dpr * L.oy);
    x.imageSmoothingEnabled = false;
    x.drawImage(scene, 0, 0, W, H);
    // 看板の文字
    ['lilly', 'haruna'].forEach(function (k, i) { var S = SHOP[k]; text(x, S.sign, 70 + i * 130, 170, 15, S.signCol); });
    // 扉の前の主役（えりいさん・はるなさん）
    ['lilly', 'haruna'].forEach(function (k) {
      var img = por[k]; if (!img) return;
      var d = SHOP[k].door, cx = (d[0] + d[2] / 2) * 2, ph = 86, pw = ph * img.width / img.height;
      x.drawImage(img, cx - pw / 2, (d[1] + d[3]) * 2 - ph + 4, pw, ph);
    });
    text(x, 'てんてこまい', W / 2, 40, 28, '#ffe07a', '#3a0a2a');
    text(x, 'どっちのお店に入る？', W / 2, 74, 14, '#ffffff', '#120e24');
    ['lilly', 'haruna'].forEach(function (k, i) {
      var S = SHOP[k], bx = 10 + i * 130, by = 418, on = picked === k;
      rr(x, bx, by + (on ? 2 : 0), 120, 40, 8, S.btn, S.btnEdge);
      text(x, S.label, bx + 60, by + 21 + (on ? 2 : 0), 12, '#ffffff');   // 2つとも同じ大きさ。8文字でも左右に余白
    });
    if (open && p < 1) window.requestAnimationFrame(draw);
  }
  // 主役の絵：ゲーム本体はまだ読まずに、見えない iframe の中で作る（読みこんだお店の設定が入口の絵にまざらないように）
  function portraits() {
    var f = document.createElement('iframe');
    f.style.cssText = 'position:absolute;width:1px;height:1px;left:-10px;top:-10px;border:0;visibility:hidden';
    f.setAttribute('aria-hidden', 'true');
    var base = document.baseURI || window.location.href;
    f.srcdoc = '<!DOCTYPE html><html><head><base href="' + base.replace(/"/g, '') + '"></head><body>' +
      ['js/pix.js', 'js/theme.js', 'js/real.js', 'js/usagi.js', 'js/erii.js'].map(function (s) { return '<script src="' + s + '"><\/script>'; }).join('') + '</body></html>';
    f.onload = function () {
      try {
        var T = f.contentWindow.TD;
        ['lilly', 'haruna'].forEach(function (k) {
          var src = T.heroPortrait(k); if (!src) return;
          var c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
          c.getContext('2d').putImageData(src.getContext('2d').getImageData(0, 0, src.width, src.height), 0, 0);
          por[k] = c;
        });
      } catch (e) {}
      draw();
      setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 0);
    };
    document.body.appendChild(f);
  }
  draw();
  portraits();
  preload();

  cv.addEventListener('click', function (e) {
    if (picked) return;
    var r = cv.getBoundingClientRect(), lx = (e.clientX - r.left - L.ox) / L.k, ly = (e.clientY - r.top - L.oy) / L.k;
    if (ly < 90 || ly > 470 || lx < 0 || lx > W) return;
    picked = lx < W / 2 ? 'lilly' : 'haruna';
    // 自動再生の制限：タップしたこの瞬間に音の準備をしておく（ゲーム本体の audio.js がこれを使う）
    var C = window.AudioContext || window.webkitAudioContext;
    if (C) {
      try {
        var ac = new C(), b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource();
        s.buffer = b; s.connect(ac.destination); s.start(0); if (ac.resume) ac.resume();
        TD.__ac = ac;
      } catch (er) {}
    }
    window.TD_ENTER = picked; TD.__entered = true;
    try { window.localStorage.setItem('eto_shop', picked); } catch (er) {}   // 次からは入口を出さずにこのお店へ
    if (doorAsk && window.history && window.history.replaceState) { try { window.history.replaceState(null, '', window.location.pathname); } catch (er) {} }   // アドレスから ?door をはずす
    open = true; t0 = performance.now(); draw();
    var booted = false, animDone = false;
    function finish() { if (!booted || !animDone) return; box.style.opacity = '0'; setTimeout(function () { box.style.display = 'none'; }, FADE); }
    setTimeout(function () { animDone = true; finish(); }, DOOR + 10);
    boot(function () { booted = true; finish(); });
  });
  TD._enter = { draw: draw, layout: function () { return L; }, shop: SHOP, por: por, open: function (k, p) { picked = k; open = true; t0 = performance.now() - p * DOOR; draw(); } };   // テスト用
})();
