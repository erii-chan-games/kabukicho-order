// pix.js : ベクターで描いた絵をドット絵に変換する小さな道具
(function () {
  'use strict';
  var TD = (window.TD = window.TD || {});

  function mk(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  TD.mk = mk;

  function hex(c) {
    var n = parseInt(c.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  TD.hex = hex;

  // draw(ctx) で描いた絵を、
  //  - 半透明のふちを切り捨て
  //  - palette があれば一番近い色に寄せ
  //  - outline があれば1ドットのふちどり
  // したキャンバスにして返す
  TD.pix = function (w, h, draw, opt) {
    opt = opt || {};
    var pad = opt.outline ? 1 : 0;
    var c = mk(w + pad * 2, h + pad * 2);
    var x = c.getContext('2d');
    x.save();
    x.translate(pad, pad);
    draw(x);
    x.restore();
    var W = c.width, H = c.height;
    var img = x.getImageData(0, 0, W, H);
    var d = img.data;
    var th = opt.threshold == null ? 110 : opt.threshold;
    var pal = opt.palette ? opt.palette.map(hex) : null;
    var i, k;
    for (i = 0; i < d.length; i += 4) {
      if (d[i + 3] < th) { d[i + 3] = 0; continue; }
      d[i + 3] = 255;
      if (pal) {
        var best = 0, bd = 1e9;
        for (k = 0; k < pal.length; k++) {
          var dr = d[i] - pal[k][0], dg = d[i + 1] - pal[k][1], db = d[i + 2] - pal[k][2];
          var dd = dr * dr * 3 + dg * dg * 4 + db * db * 2;
          if (dd < bd) { bd = dd; best = k; }
        }
        d[i] = pal[best][0]; d[i + 1] = pal[best][1]; d[i + 2] = pal[best][2];
      }
    }
    if (opt.outline) {
      var o = hex(opt.outline);
      var src = new Uint8ClampedArray(d);
      for (var yy = 0; yy < H; yy++) {
        for (var xx = 0; xx < W; xx++) {
          var p = (yy * W + xx) * 4;
          if (src[p + 3]) continue;
          var hit = false;
          if (xx > 0 && src[p - 1]) hit = true;
          else if (xx < W - 1 && src[p + 7]) hit = true;
          else if (yy > 0 && src[p - W * 4 + 3]) hit = true;
          else if (yy < H - 1 && src[p + W * 4 + 3]) hit = true;
          if (hit) { d[p] = o[0]; d[p + 1] = o[1]; d[p + 2] = o[2]; d[p + 3] = 255; }
        }
      }
    }
    x.putImageData(img, 0, 0);
    c.pad = pad;
    return c;
  };

  // 左右反転
  TD.flip = function (src) {
    var c = mk(src.width, src.height);
    var x = c.getContext('2d');
    x.translate(src.width, 0);
    x.scale(-1, 1);
    x.drawImage(src, 0, 0);
    c.pad = src.pad;
    return c;
  };

  // ドット絵ふうの文字（キャッシュつき）
  var textCache = {};
  TD.FONT = '"Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP","Yu Gothic","Meiryo","IPAGothic",sans-serif';
  TD.text = function (str, size, color, outline, bold) {
    var key = str + '|' + size + '|' + color + '|' + outline + '|' + bold;
    if (textCache[key]) return textCache[key];
    var font = (bold === false ? '' : 'bold ') + size + 'px ' + TD.FONT;
    var m = mk(4, 4).getContext('2d');
    m.font = font;
    var w = Math.ceil(m.measureText(str).width) + 2;
    var h = Math.ceil(size * 1.25) + 2;
    var c = TD.pix(w, h, function (x) {
      x.font = font;
      x.textBaseline = 'middle';
      x.fillStyle = color;
      x.fillText(str, 1, h / 2 + 0.5);
    }, { threshold: 120, outline: outline || null });
    textCache[key] = c;
    return c;
  };

  // 縦書き（ネオン看板用）
  TD.vtext = function (str, size, color, outline) {
    var key = 'v|' + str + '|' + size + '|' + color + '|' + outline;
    if (textCache[key]) return textCache[key];
    var chars = Array.from(str);
    var font = 'bold ' + size + 'px ' + TD.FONT;
    var w = size + 2, h = chars.length * (size + 1) + 2;
    var c = TD.pix(w, h, function (x) {
      x.font = font;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = color;
      for (var i = 0; i < chars.length; i++) x.fillText(chars[i], w / 2, 1 + i * (size + 1) + size / 2 + 0.5);
    }, { threshold: 120, outline: outline || null });
    textCache[key] = c;
    return c;
  };

  // 決まった乱数
  TD.rng = function (seed) {
    var s = seed >>> 0 || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  };
})();
