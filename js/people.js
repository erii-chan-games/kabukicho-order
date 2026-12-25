// people.js : お客さん（男女いろいろ）と、ほかのキャストさんのドット絵
(function () {
  'use strict';
  var TD = window.TD, S = TD.S;
  var ell = TD.ell, rect = TD.rect, poly = TD.poly;
  var INK = '#2a1a1e';
  var PS = 1.35; // お客さん・キャストの大きさ
  S.PS = PS;

  var SKINS = ['#fbe0d0', '#f6d2b8', '#eec3a2', '#e2b08c'];
  var HAIRS_M = ['#2a2024', '#3e2c24', '#5a3a28', '#1e2230', '#6a5a50'];
  var HAIRS_F = ['#2a2024', '#5a3a28', '#8a5a3a', '#c89a5a', '#3a2a3a', '#b06a7a'];
  var TOPS = ['#4a78c8', '#e0607a', '#58a878', '#f0b040', '#8a6ad0', '#f2f0ea', '#3a3a48', '#d87a3a', '#5ab8c8', '#c84a4a'];
  var BOTS = ['#2e3a5a', '#3a3036', '#5a5048', '#22283a', '#6a5a7a'];

  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  // ひとりぶんの見た目をランダムに決める
  S.randomLook = function () {
    var g = Math.random() < 0.5 ? 'm' : 'f';
    return {
      g: g,
      skin: pick(SKINS),
      hair: g === 'm' ? pick(HAIRS_M) : pick(HAIRS_F),
      style: g === 'm' ? pick(['short', 'short', 'spiky', 'cap', 'glasses']) : pick(['long', 'bob', 'pony', 'long', 'bun']),
      top: pick(TOPS),
      bot: pick(BOTS),
      skirt: g === 'f' && Math.random() < 0.55
    };
  };

  // o: {view: front|back, step: -1|0|1, face: idle|joy|sad|mad, sit}
  function drawPerson(x, L, o) {
    var cx = 8, step = o.step || 0, back = o.view === 'back';
    var hy = 7;
    // うしろの長い髪
    if (L.style === 'long') ell(x, cx, hy + 4, 5.6, 6.5, L.hair);
    if (L.style === 'pony' && back) { ell(x, cx, hy + 5, 2.2, 4.5, L.hair); }
    if (L.style === 'pony' && !back) { ell(x, cx + 5.5, hy + 2, 2, 4, L.hair); }
    // 足
    if (!o.sit) {
      var lf = step > 0 ? 1 : 0, rf = step < 0 ? 1 : 0;
      if (L.skirt) {
        rect(x, 5.5, 20, 2, 4 - lf, L.skin); rect(x, 8.5, 20, 2, 4 - rf, L.skin);
      } else {
        rect(x, 5, 19, 3, 5 - lf, L.bot); rect(x, 8, 19, 3, 5 - rf, L.bot);
      }
      rect(x, 4.5, 24 - lf, 3.5, 2, INK); rect(x, 8, 24 - rf, 3.5, 2, INK);
    }
    // 胴と腕
    rect(x, 4, 12, 8, 8, L.top);
    ell(x, 4.5, 13, 1.5, 1.5, L.top); ell(x, 11.5, 13, 1.5, 1.5, L.top);
    rect(x, 2.5, 12.5, 2, 5.5, L.top); rect(x, 11.5, 12.5, 2, 5.5, L.top);
    ell(x, 3.5, 18.5, 1.2, 1.2, L.skin); ell(x, 12.5, 18.5, 1.2, 1.2, L.skin);
    if (L.skirt && !o.sit) poly(x, [4.5, 18, 11.5, 18, 13, 22, 3, 22], L.bot);
    else rect(x, 4, 18, 8, 2, L.bot);
    if (!back) {
      // えり
      rect(x, 6.5, 12, 3, 1, '#ffffff');
    }
    // 首と頭
    rect(x, 7, 10.5, 2, 2, L.skin);
    ell(x, cx, hy, 4.8, 4.6, L.skin);
    // 髪
    var H = L.hair;
    if (back) {
      ell(x, cx, hy - 0.5, 5, 4.8, H);
      if (L.style === 'long') rect(x, 3.2, hy, 9.6, 8, H);
      if (L.style === 'bob') rect(x, 3.2, hy, 9.6, 4, H);
      if (L.style === 'bun') ell(x, cx, hy - 5, 2.4, 2.2, H);
      if (L.style === 'cap') { ell(x, cx, hy - 2, 5.2, 3.2, '#c84a4a'); }
      return;
    }
    if (L.style === 'cap') {
      ell(x, cx, hy - 2.5, 5.2, 3, '#c84a4a'); rect(x, cx - 1, hy - 1, 7, 1.5, '#a83a3a');
    } else {
      ell(x, cx, hy - 2.5, 5.2, 3.2, H);
      poly(x, [3, hy - 1, 6, hy - 2, 4, hy + 2], H);
      poly(x, [13, hy - 1, 10, hy - 2, 12, hy + 2], H);
      if (L.style === 'spiky') { poly(x, [4, hy - 4, 5, hy - 8, 7, hy - 5, 9, hy - 8, 10, hy - 5, 12, hy - 7, 12, hy - 3], H); }
      if (L.style === 'long' || L.style === 'bob') { rect(x, 3, hy - 1, 2, L.style === 'long' ? 8 : 5, H); rect(x, 11, hy - 1, 2, L.style === 'long' ? 8 : 5, H); }
      if (L.style === 'bun') ell(x, cx, hy - 5.5, 2.4, 2.2, H);
      if (L.g === 'f') poly(x, [4, hy - 2, 12, hy - 2, 11, hy, 8, hy - 1, 5, hy], H);
    }
    // 顔
    var f = o.face || 'idle', ey = hy;
    if (f === 'joy') { rect(x, 5.5, ey, 2, 1, INK); rect(x, 9, ey, 2, 1, INK); rect(x, 7, ey + 2.5, 2, 1, '#c84a5a'); }
    else if (f === 'mad') {
      rect(x, 5.5, ey - 1, 2, 1, INK); rect(x, 9, ey - 1, 2, 1, INK);
      rect(x, 6, ey, 1, 1.5, INK); rect(x, 9.5, ey, 1, 1.5, INK); rect(x, 7, ey + 2.5, 2, 1, INK);
    } else if (f === 'sad') { rect(x, 6, ey, 1, 1.5, INK); rect(x, 9.5, ey, 1, 1.5, INK); rect(x, 7.5, ey + 2.5, 1, 1, INK); rect(x, 11, ey + 1, 1, 2, '#7ac8ff'); }
    else { rect(x, 6, ey, 1, 1.5, INK); rect(x, 9.5, ey, 1, 1.5, INK); rect(x, 7.5, ey + 2.5, 1, 1, '#c84a5a'); }
    if (L.style === 'glasses') { x.strokeStyle = INK; x.lineWidth = 0.8; x.strokeRect(5, ey - 0.8, 2.6, 2.4); x.strokeRect(8.6, ey - 0.8, 2.6, 2.4); }
    if (L.g === 'f') { rect(x, 4.5, ey + 1.5, 1, 1, '#ff9fb0'); rect(x, 11, ey + 1.5, 1, 1, '#ff9fb0'); }
  }

  // 見た目ごとの絵をまとめて作る（作ったら覚えておく）
  S.personSprites = function (L) {
    if (L._spr) return L._spr;
    var opt = { outline: '#2a1418', threshold: 110 };
    function mk(o) { return TD.pix(Math.ceil(16 * PS), Math.ceil(27 * PS), function (x) { x.scale(PS, PS); drawPerson(x, L, o); }, opt); }
    var spr = { walk: {}, back: mk({ view: 'back', sit: true }) };
    ['idle', 'joy', 'sad', 'mad'].forEach(function (f) { spr.walk[f] = [mk({ step: 1, face: f }), mk({ step: 0, face: f }), mk({ step: -1, face: f }), mk({ step: 0, face: f })]; });
    L._spr = spr;
    return spr;
  };

  // ---------------- ほかのキャストさん（お店の奥に出たり入ったり） ----------------
  // c: {hair, style, dress, trim, ribbon}
  var CASTS = [
    { hair: '#5a3a28', style: 'long', dress: '#2a2030', trim: '#ffffff', ribbon: '#e0607a' },
    { hair: '#e8c890', style: 'bob', dress: '#30305a', trim: '#ffffff', ribbon: '#5ab8c8' },
    { hair: '#3a2a3a', style: 'pony', dress: '#6a2a3a', trim: '#f2c14e', ribbon: '#ffffff' },
    { hair: '#1e1a22', style: 'suit', dress: '#1a1a22', trim: '#ffffff', ribbon: '#1a1a22' }, // 黒服の内勤さん
    // ときどき入るキャストさん（お店の制服：タータンチェックのブレザー・白い襟・赤いリボン。dy は奥での立ち位置の高さ）
    // A：黒髪ストレートのロング、ぱっつん前髪、髪かざりなし。えりいちゃんと同じくらいの背
    { rare: true, dy: 5, hair: '#1a1418', style: 'long', blunt: true, noAcc: true, dress: '#a8323a', plaid: ['#d8bc8c', '#5a2a22'], trim: '#c8a878', ribbon: '#e8302a', blazer: true },
    // B：黒髪ストレートのボブ、ぱっつん前髪、片がわに髪どめ。少し背が高め
    { rare: true, dy: 2, hair: '#1a1418', style: 'bob', blunt: true, clip: '#8a3a32', dress: '#a8323a', plaid: ['#d8bc8c', '#5a2a22'], trim: '#c8a878', ribbon: '#e8302a', blazer: true }
  ];
  S.CASTS = CASTS;
  function drawCast(x, c, o) {
    var cx = 9, hy = 8, step = o.step || 0, sk = '#fbe0d0';
    if (c.style === 'long') { if (c.blunt) rect(x, 3, hy - 3, 12, 17, c.hair); else ell(x, cx, hy + 5, 6.4, 7.5, c.hair); }   // ぱっつんロングはまっすぐ下へ
    if (c.style === 'pony') ell(x, cx + 6, hy + 3, 2.2, 5, c.hair);
    // 足
    var lf = step > 0 ? 1 : 0, rf = step < 0 ? 1 : 0;
    if (c.style !== 'suit') { rect(x, 6, 22, 2, 5 - lf, sk); rect(x, 10, 22, 2, 5 - rf, sk); }
    rect(x, 5.5, 27 - lf, 3, 2, INK); rect(x, 9.5, 27 - rf, 3, 2, INK);
    if (c.style === 'suit') {
      // 黒いスーツ（パンツ）
      rect(x, 5.5, 21, 3, 6 - lf, '#1a1a22'); rect(x, 9.5, 21, 3, 6 - rf, '#1a1a22');
      rect(x, 4.5, 13, 9, 9, '#1a1a22');
      poly(x, [7, 13, 11, 13, 9, 18], '#ffffff');
      rect(x, 8.5, 14, 1, 4, '#3a3a48');
      rect(x, 3, 13.5, 2, 7, '#1a1a22'); rect(x, 13, 13.5, 2, 7, '#1a1a22');
      ell(x, 4, 21, 1.2, 1.2, sk); ell(x, 14, 21, 1.2, 1.2, sk);
      rect(x, 8, 11.5, 2, 2, sk);
      ell(x, cx, hy, 5.2, 5, sk);
      ell(x, cx, hy - 2.6, 5.6, 3.4, c.hair);
      poly(x, [4, hy - 2, 14, hy - 2, 14, hy, 10, hy - 1.5, 4, hy + 0.5], c.hair);
      ell(x, cx, hy - 6, 2.4, 2, c.hair);
      rect(x, 3.5, hy - 1, 1.5, 4, c.hair); rect(x, 13, hy - 1, 1.5, 4, c.hair);
      var f2 = o.face || 'idle';
      if (f2 === 'joy' || f2 === 'blink') { rect(x, 6, hy + 1, 2, 1, INK); rect(x, 10, hy + 1, 2, 1, INK); }
      else { rect(x, 6.5, hy, 1, 2, INK); rect(x, 10.5, hy, 1, 2, INK); }
      rect(x, 8.5, hy + 3, 1, 1, '#c84a5a');
      return;
    }
    // ドレス
    poly(x, [5, 13, 13, 13, 15, 23, 3, 23], c.dress);
    if (c.plaid) {   // タータンチェック（たて・よこの線）
      x.save(); x.beginPath(); x.moveTo(5, 13); x.lineTo(13, 13); x.lineTo(15, 23); x.lineTo(3, 23); x.closePath(); x.clip();
      for (var px = 3; px < 16; px += 3) { rect(x, px, 13, 1, 10, c.plaid[0]); }
      for (var py = 14; py < 23; py += 3) { rect(x, 3, py, 12, 1, c.plaid[1]); }
      x.restore();
    }
    rect(x, 3, 22, 12, 1, c.trim);
    if (c.blazer) {   // 白いシャツの襟と赤いリボンタイ
      poly(x, [6.5, 13, 11.5, 13, 9, 17], '#ffffff');
      poly(x, [7, 14.5, 9, 15.5, 7, 16.5], c.ribbon); poly(x, [11, 14.5, 9, 15.5, 11, 16.5], c.ribbon); rect(x, 8.5, 15, 1, 2.5, c.ribbon);
    } else rect(x, 7, 13, 4, 6, c.trim); // エプロンふうの白
    rect(x, 3, 13.5, 2, 6, c.dress); rect(x, 13, 13.5, 2, 6, c.dress);
    ell(x, 4, 20, 1.2, 1.2, sk); ell(x, 14, 20, 1.2, 1.2, sk);
    rect(x, 8, 11.5, 2, 2, sk);
    if (!c.blazer) { poly(x, [6.5, 13, 9, 15, 6.5, 16], c.ribbon); poly(x, [11.5, 13, 9, 15, 11.5, 16], c.ribbon); }
    // 頭
    ell(x, cx, hy, 5.2, 5, sk);
    ell(x, cx, hy - 2.6, 5.6, 3.4, c.hair);
    if (c.blunt) rect(x, 4, hy - 2.5, 10, 2, c.hair);   // ぱっつん前髪
    else poly(x, [4, hy - 2, 14, hy - 2, 13, hy + 0.5, 9, hy - 1, 5, hy + 0.5], c.hair);
    rect(x, 3.5, hy - 1, 2, c.style === 'bob' ? 6 : 9, c.hair); rect(x, 12.5, hy - 1, 2, c.style === 'bob' ? 6 : 9, c.hair);
    if (c.clip) { rect(x, 12, hy - 2.5, 2.5, 2.5, c.clip); rect(x, 12.6, hy - 2, 1.2, 1.2, '#f0e0d0'); }   // 片がわの髪どめ
    else if (!c.noAcc) poly(x, [cx + 2, hy - 6, cx + 5, hy - 8, cx + 5, hy - 4], c.ribbon);
    var f = o.face || 'idle';
    if (f === 'joy' || f === 'blink') { rect(x, 6, hy + 1, 2, 1, INK); rect(x, 10, hy + 1, 2, 1, INK); }
    else { rect(x, 6.5, hy, 1, 2, INK); rect(x, 10.5, hy, 1, 2, INK); }
    rect(x, 5, hy + 2.5, 1, 1, '#ff9fb0'); rect(x, 12, hy + 2.5, 1, 1, '#ff9fb0');
    rect(x, 8.5, hy + 3, 1, 1, '#c84a5a');
  }
  S.castSprites = function (i) {
    var c = S.CASTS[i];   // お店のテーマで入れかわる
    if (c._spr) return c._spr;
    var opt = { outline: '#2a1418', threshold: 110 };
    function mk(o) { return TD.pix(Math.ceil(18 * PS), Math.ceil(30 * PS), function (x) { x.scale(PS, PS); (c.draw || drawCast)(x, c, o); }, opt); }
    c._spr = { walk: [mk({ step: 1 }), mk({}), mk({ step: -1 }), mk({})], idle: mk({}), joy: mk({ face: 'joy' }), blink: mk({ face: 'blink' }) };
    return c._spr;
  };
})();
