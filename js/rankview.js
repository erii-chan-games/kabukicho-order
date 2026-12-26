// rankview.js : スコアランキングの表と「お店の伝票」の絵（canvas に描くだけ。通信は rank.js）
// 名前はほかの人が入れた文字なので、HTML にはせず canvas の文字として描く
(function () {
  'use strict';
  var TD = window.TD;
  var RV = (TD.RankView = {});
  var FONT = '"DotGothic16","Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP","IPAGothic",sans-serif';
  RV.MODES = ['easy', 'busy', 'vsEasy', 'vsHard', 'sengoku'];
  RV.MODE_NAME = { easy: 'ゆったり平日', busy: 'いそがし華金', vsEasy: '対決やさしめ', vsHard: '対決むずかしめ', sengoku: '戦国時代' };
  RV.SHOP_NAME = { lilly: 'リリロゼ', dreamy: 'どりちゅみ' };
  // プレイヤーの名前の初期値（6文字以内の犬種）
  RV.DOGS = ['チワワ', 'パグ', 'コーギー', 'プードル', 'マルチーズ', 'ビーグル', 'シーズー', 'ポメラニアン', 'ダックス', '柴犬', '秋田犬', 'パピヨン', 'ボクサー', 'ハスキー', 'スピッツ', 'ブルドッグ', 'ボルゾイ', 'サモエド', 'ダルメシアン', 'シェルティ', 'ペキニーズ', 'コリー', 'ポインター', 'ビション'];
  // 最初から入っている記録の名前（6文字以内の猫種）
  RV.CATS = ['マンチカン', 'ペルシャ', 'ラグドール', 'ベンガル', 'アメショー', 'シャム', 'ミヌエット', 'サイベリアン', 'ソマリ', 'ヒマラヤン', 'バーマン', 'シンガプーラ', 'トンキニーズ', 'オシキャット', 'ボンベイ', 'アビシニアン', 'ラガマフィン', 'メインクーン', 'ターキッシュ', '三毛猫', '黒猫', 'キジトラ'];
  RV.randomDog = function () { return RV.DOGS[Math.floor(Math.random() * RV.DOGS.length)]; };
  // 名前の整え：前後の空白と制御文字を消して6文字まで（空なら犬種）
  RV.cleanName = function (s) {
    s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, '').trim();
    if (s.length > 6) s = s.slice(0, 6);
    if (/[\ud800-\udbff]$/.test(s)) s = s.slice(0, -1);   // 絵文字のまっぷたつを残さない
    return s || RV.randomDog();
  };
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) || 1; }
  function seeded(str) { var s = hash(str) % 2147483646 + 1; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  // 最初から入っている5件（Firebase には書かない。シーズン・お店・モードで決まるので、誰が見ても同じ）
  // 点数のはば：お店のランク表（平日 3200 でマスター、華金 7500 でマスター）にあわせて「そこそこ〜しょぼしょぼ」
  // シーズン2（2026-12-25 テンポ改善）：平日は来店が増えて点が出やすくなった分（sim で中央値およそ1.2倍）、ほかも少し上げる
  var SENGOKU_BASE = [4800, 3800, 2900, 1900, 950];
  var BASES = {
    1: { easy: [2200, 1700, 1300, 900, 500], busy: [5000, 4000, 3000, 2000, 1000], vsEasy: [2500, 1900, 1400, 1000, 600], vsHard: [4500, 3600, 2700, 1800, 900] },
    2: { easy: [2700, 2100, 1600, 1100, 600], busy: [5400, 4300, 3200, 2200, 1100], vsEasy: [2600, 2000, 1500, 1000, 600], vsHard: [4700, 3800, 2800, 1900, 950] },
    3: { easy: [2700, 2100, 1600, 1100, 600], busy: [5400, 4300, 3200, 2200, 1100], vsEasy: [3100, 2350, 1750, 1200, 700], vsHard: [4700, 3800, 2800, 1900, 950], sengoku: SENGOKU_BASE },   // 3：対決やさしめをひとりの平日にそろえた（sim で約1.18倍）。戦国時代はシーズン3のとちゅう（12-26）から
    4: { easy: [2700, 2100, 1600, 1100, 600], busy: [5700, 4500, 3400, 2300, 1150], vsEasy: [3100, 2350, 1750, 1200, 700], vsHard: [4900, 4000, 2900, 2000, 1000], sengoku: [5000, 4000, 3000, 2000, 1000] }   // 4：華金・戦国時代はカード6枚とブランデーのごほうびで sim の点が3〜6%上がったので、華金・むずかしめ・戦国時代を約5%上げた
  };
  RV.defaults = function (season, shop, mode) {
    var r = seeded('s' + season + ':' + shop + ':' + mode), names = RV.CATS.slice(), out = [];
    var busy = mode === 'busy' || mode === 'vsHard' || mode === 'sengoku', vs = mode.indexOf('vs') === 0 || mode === 'sengoku';
    var BASE = BASES[season] || BASES[3];
    (BASE[mode] || BASE.easy).forEach(function (sc0, i) {
      var k = Math.floor(r() * names.length), name = names.splice(k, 1)[0];
      var s = Math.round((sc0 + (r() - 0.5) * sc0 * 0.08) / 10) * 10;
      var served = Math.max(3, Math.round(s / (busy ? 105 : 115))), fail = Math.round(served * (0.05 + i * 0.03 + r() * 0.03));
      var good = Math.round((served - fail) * (0.25 + i * 0.05)), great = served - fail - good;
      var st = { g: great, o: good, f: fail, x: Math.round(1 + i * (busy ? 2.2 : 1.2) + r() * 2), k: Math.max(2, Math.round((busy ? 7 : 5) - i - r() * 2)), c: Math.floor(s / (busy ? 1700 : 1100)), b: i === 0 && busy ? 1 : 0 };
      if (vs) { st.j = Math.max(0, Math.round((busy ? 5 : 3) - i * 0.8 - r())); st.r = Math.round((s * (0.6 + r() * 0.35)) / 10) * 10; st.w = s > st.r ? 1 : (s < st.r ? -1 : 0); }
      if (mode === 'sengoku') { st.j += 2; st.r = Math.round((s * (1.05 + r() * 0.3)) / 10) * 10; st.p = Math.min(6, 2 + i); st.w = -1; }   // 戦国時代：r はいちばん点の高い城の点、p は6店の中の順位
      out.push({ n: name, s: s, d: '', st: st, dflt: true });
    });
    return out;
  };
  // 本物の記録と最初の5件をあわせて上から5件（同点は本物を上に）
  RV.merge = function (real, dflt) {
    return (real || []).concat(dflt || []).sort(function (a, b) { return b.s - a.s || (a.dflt ? 1 : 0) - (b.dflt ? 1 : 0); }).slice(0, 5);
  };
  // 5位以内に入るか（いまの5位より多いとき）
  RV.qualifies = function (rows, score) { return score > 0 && (rows.length < 5 || score > rows[rows.length - 1].s); };
  RV.placeOf = function (rows, score) { return 1 + rows.filter(function (r) { return r.s >= score; }).length; };

  function T(x, s, a, b, size, col, align, bold) { x.font = (bold ? 'bold ' : '') + size + 'px ' + FONT; x.textAlign = align || 'left'; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(s, a, b); }
  function round(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  function pal(dreamy) {
    return dreamy ? { bg: '#11204f', row: '#1c2e66', rowSel: '#2a4a8a', line: '#a6d8f0', txt: '#ffffff', sub: '#bfe4f6', gold: '#ffe07a', you: '#ff8ac0', mute: '#8aa4c8' }
      : { bg: '#2e1c3a', row: '#3e2650', rowSel: '#5a3470', line: '#ff86b4', txt: '#ffffff', sub: '#e8dcef', gold: '#ffe07a', you: '#9ae8ff', mute: '#a898b8' };
  }
  // 表：W=250 くらい・1行 30px。rows[i].me なら自分の記録（色を変える）
  RV.LIST_ROW = 30; RV.LIST_TOP = 22;
  RV.drawList = function (cv, rows, sel, dreamy, k) {
    k = k || 1;
    var x = cv.getContext('2d'), w = cv.width / k, h = cv.height / k, P = pal(dreamy);
    x.setTransform(k, 0, 0, k, 0, 0);
    x.clearRect(0, 0, w, h); x.fillStyle = P.bg; round(x, 0, 0, w, h, 8); x.fill();
    T(x, '順位', 12, 11, 9, P.mute); T(x, '日付', 44, 11, 9, P.mute); T(x, 'スコア', 150, 11, 9, P.mute, 'right'); T(x, '名前', 162, 11, 9, P.mute);
    for (var i = 0; i < 5; i++) {
      var r = rows[i], y = RV.LIST_TOP + i * RV.LIST_ROW;
      x.fillStyle = i === sel ? P.rowSel : P.row; round(x, 4, y, w - 8, RV.LIST_ROW - 4, 6); x.fill();
      if (r && r.me) { x.strokeStyle = P.you; x.lineWidth = 2; round(x, 4, y, w - 8, RV.LIST_ROW - 4, 6); x.stroke(); }
      var cy = y + (RV.LIST_ROW - 4) / 2;
      T(x, (i + 1) + '', 16, cy, 14, i === 0 ? P.gold : P.txt, 'center', true);
      if (!r) { T(x, '—', 60, cy, 11, P.mute); continue; }
      T(x, r.d ? r.d.slice(2).replace(/-/g, '/') : '—', 44, cy, 10, P.sub);
      T(x, r.s + '', 150, cy, 13, i === 0 ? P.gold : P.txt, 'right', true);
      x.font = '11px ' + FONT; var nw = x.measureText(r.n).width, room = w - 24 - 162;
      T(x, r.n, 162, cy, nw > room ? Math.max(7, Math.floor(11 * room / nw)) : 11, r.me ? P.you : P.txt);
      x.strokeStyle = P.mute; x.lineWidth = 1.5; x.beginPath(); x.moveTo(w - 15, cy - 4); x.lineTo(w - 11, cy); x.lineTo(w - 15, cy + 4); x.stroke();   // タップできる印
    }
  };
  RV.rowAt = function (py) { var i = Math.floor((py - RV.LIST_TOP) / RV.LIST_ROW); return i >= 0 && i < 5 ? i : -1; };
  // お店の伝票：クリーム色の紙・ギザギザの下はし。数字は記録（st）から
  RV.drawSlip = function (cv, r, info, k) {
    k = k || 1;
    var x = cv.getContext('2d'), w = cv.width / k, h = cv.height / k, dreamy = info.shop === 'dreamy';
    x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h);
    if (!r) return;
    var paper = dreamy ? '#f6fbff' : '#fffaf0', ink = dreamy ? '#1c2a5c' : '#3a1820', acc = dreamy ? '#5aa2d2' : '#d8406a', rule = dreamy ? '#a6c8e0' : '#e0c8b0';
    var st = r.st || {}, lines = [['大成功', st.g], ['成功', st.o], ['失敗', st.f], ['時間切れ', st.x], ['てきぱき最高', st.k >= 2 ? st.k + 'れんぞく' : '-'], ['シャンパン', (st.c || 0) + '本']];
    if (st.b) lines.push(['ブランデー', st.b + '本']);
    if (st.j != null) lines.push(['妨害クリア', st.j]);
    if (st.p != null) { lines.push(['順位', st.p + '位（6店）']); if (st.r != null) lines.push(['いちばんの城', st.r + '点']); }
    else if (st.r != null) lines.push(['ライバル店', st.r + '点' + (st.w > 0 ? '（勝ち）' : (st.w < 0 ? '（負け）' : '（ひきわけ）'))]);
    var ph = 96 + lines.length * 16 + 52;
    // 紙（下はしはギザギザ）
    x.save(); x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = 6; x.shadowOffsetY = 2;
    x.fillStyle = paper; x.beginPath(); x.moveTo(6, 4); x.lineTo(w - 6, 4); x.lineTo(w - 6, ph);
    for (var zx = w - 6; zx > 6; zx -= 8) { x.lineTo(zx - 4, ph + 5); x.lineTo(Math.max(6, zx - 8), ph); }
    x.closePath(); x.fill(); x.restore();
    x.fillStyle = acc; x.fillRect(6, 4, w - 12, 4);
    T(x, '御 会 計 伝 票', w / 2, 22, 12, ink, 'center', true);
    T(x, RV.SHOP_NAME[info.shop] + '　' + RV.MODE_NAME[info.mode], w / 2, 40, 10, acc, 'center');
    x.strokeStyle = rule; x.lineWidth = 1; x.setLineDash([3, 2]);
    x.beginPath(); x.moveTo(14, 52); x.lineTo(w - 14, 52); x.stroke();
    T(x, 'No.' + info.place, 16, 64, 10, ink); T(x, r.d ? r.d.replace(/-/g, '/') : '—', 54, 64, 10, ink);
    T(x, '担当', 16, 80, 10, ink); T(x, r.n, 46, 80, 11, ink, 'left', true);
    x.beginPath(); x.moveTo(14, 90); x.lineTo(w - 14, 90); x.stroke();
    lines.forEach(function (l, i) {
      var y = 102 + i * 16;
      T(x, l[0], 18, y, 10, ink);
      x.strokeStyle = rule; x.setLineDash([1, 3]); x.beginPath(); x.moveTo(18 + x.measureText(l[0]).width + 4, y + 3); x.lineTo(w - 66, y + 3); x.stroke();
      T(x, String(l[1] == null ? 0 : l[1]), w - 18, y, 10, ink, 'right');
    });
    var ty = 102 + lines.length * 16 + 4;
    x.setLineDash([]); x.strokeStyle = ink; x.lineWidth = 1.2; x.beginPath(); x.moveTo(14, ty); x.lineTo(w - 14, ty); x.moveTo(14, ty + 3); x.lineTo(w - 14, ty + 3); x.stroke();
    T(x, '合計', 18, ty + 20, 12, ink, 'left', true); T(x, r.s + ' 点', w - 18, ty + 20, 16, acc, 'right', true);
    if (r.dflt) T(x, '（最初から入っている記録）', w / 2, ty + 38, 8, dreamy ? '#6a8ab0' : '#a08878', 'center');
    // はんこ
    x.save(); x.translate(w - 40, 72); x.rotate(-0.2); x.strokeStyle = acc; x.lineWidth = 1.6; x.beginPath(); x.arc(0, 0, 13, 0, Math.PI * 2); x.stroke();
    T(x, info.place + '位', 0, 0.5, 9, acc, 'center', true); x.restore();
    x.setLineDash([]);
  };
  RV.slipHeight = function (r) { var st = (r && r.st) || {}, n = 6 + (st.b ? 1 : 0) + (st.j != null ? 1 : 0) + (st.r != null ? 1 : 0) + (st.p != null ? 1 : 0); return 96 + n * 16 + 64; };
})();
