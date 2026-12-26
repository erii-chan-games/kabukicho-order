// audio.js : 効果音と、ゲーム中のBGM（リリロゼ6曲・どりちゅみ5曲）とタイトル画面の曲と天和のジングル（どれもこのゲームのためのオリジナル曲・WebAudioでその場で鳴らす。モードごとの曲は POOLS から毎回ランダム）
(function () {
  'use strict';
  var TD = window.TD;
  var A = (TD.A = {});
  var ac = null, master = null, sfxGain = null, bgmGain = null, muted = false;
  try { muted = window.localStorage.getItem('eto_mute') === '1'; } catch (e) {}
  A.muted = function () { return muted; };

  A.ctx = function () {
    if (ac) return ac;
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ac = TD.__ac || new C();   // 入口の扉をタップしたときに作っておいたものがあれば、それを使う（自動再生の制限のため）
    TD.__ac = null;
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.85; master.connect(ac.destination);
    sfxGain = ac.createGain(); sfxGain.gain.value = 0.6; sfxGain.connect(master);
    bgmGain = ac.createGain(); bgmGain.gain.value = 0.0001; bgmGain.connect(master);
    return ac;
  };
  A.unlock = function () {
    var c = A.ctx(); if (!c) return;
    if (c.state === 'suspended') c.resume();
    var b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0);

    setTimeout(barkPrep, 400);   // 犬の鳴き声を前もって作っておく
  };
  A.setMute = function (m) {
    muted = m;
    try { window.localStorage.setItem('eto_mute', m ? '1' : '0'); } catch (e) {}
    if (master) master.gain.setTargetAtTime(m ? 0 : 0.85, ac.currentTime, 0.03);
  };
  A.suspend = function (s) { if (!ac) return; if (s) ac.suspend(); else ac.resume(); };

  function freq(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  // ---- 麻雀・中華カードを開いているあいだだけ、BGMの主旋律を中国ふう（二胡・古筝ふう）に（2026-12-26） ----
  // 主旋律は「ふだんの音」を lead のゲインに、「中国ふうの音」を china のゲインに同時に流し、開け閉めで0.15秒くらいでクロスフェード。
  // 中国ふうの音は、麻雀か中華カードがカードの列にあるときだけ予約する（ふだんは音の数をふやさない）
  var LEAD = false, leadPairs = [], chinaG = null, chinaOn = false, chinaReady = false, chinaSeen = {}, chinaSeenN = 0, CHINA_VOL = 0.8, chinaFrom = -1;   // chinaFrom: 中国ふうの音を切れ目なく予約しはじめた時刻（-1＝まだ）
  function RL(dest) {
    if (!LEAD || !dest) return dest;
    for (var i = 0; i < leadPairs.length; i++) if (leadPairs[i][0] === dest) return leadPairs[i][1];
    var g = ac.createGain(); g.gain.value = chinaOn ? 0 : 1; g.connect(dest); leadPairs.push([dest, g]); return g;
  }
  function chinaVol() { var t = typeof TRACKS !== 'undefined' && TRACKS[bgm.track]; return CHINA_VOL * (t && t.cv || 1); }
  function chinaNode() { if (!chinaG) { chinaG = ac.createGain(); chinaG.gain.value = chinaOn ? chinaVol() : 0; chinaG.connect(bgmGain); } return chinaG; }
  function erhu(t, n, dur, vol, dest) {   // 二胡ふう：下からすべって入り、あとからゆれるビブラート。ひずませない
    dur = Math.max(0.1, dur);
    var o = ac.createOscillator(), f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(freq(n - 0.8), t); o.frequency.exponentialRampToValueAtTime(freq(n), t + 0.07);
    l.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(freq(n) * 0.013, t + Math.min(0.45, dur)); l.connect(lg); lg.connect(o.frequency);
    f.type = 'bandpass'; f.frequency.value = Math.min(2600, freq(n) * 2.5); f.Q.value = 0.8;
    f2.type = 'lowpass'; f2.frequency.value = 3600;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.05);
    g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.06, dur - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
    o.connect(f); f.connect(f2); f2.connect(g); g.connect(dest);
    o.start(t); l.start(t); o.stop(t + dur + 0.15); l.stop(t + dur + 0.15);
  }
  function zheng(t, n, vol, dest) {   // 古筝ふう：つめで弾いた明るい音が、少し高いところから落ちる
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(freq(n) * 1.02, t); o.frequency.exponentialRampToValueAtTime(freq(n), t + 0.04);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.72);
  }
  function chinaNote(t, n, dur) {
    var k = Math.round(t * 200) + ':' + n; if (chinaSeen[k]) return; chinaSeen[k] = 1;   // 同じ音を2つの線から二重に鳴らさない
    if (++chinaSeenN > 600) { chinaSeen = {}; chinaSeenN = 0; }
    var m = n; while (m > 83) m -= 12; while (m < 57) m += 12;   // 二胡の鳴りやすい高さに
    var d = chinaNode();
    erhu(t, m, dur * 0.92, 0.05, d);
    if (dur >= 0.22) zheng(t, m + 12, 0.024, d);   // 古筝ふうは長めの音にだけ（音の数をふやしすぎない）
  }
  // 主旋律をなぞる（ここで鳴らす音は lead のゲインに入る）
  function leadPlay(m, t0, e8, fn) {
    LEAD = true;
    try {
      var tt = t0;
      for (var i = 0; i < m.length; i += 2) { if (m[i]) { fn(tt, m[i], m[i + 1]); if (chinaReady && ac) { if (chinaFrom < 0) chinaFrom = chinaSched(tt); chinaNote(tt, m[i], m[i + 1] * e8); } } tt += m[i + 1] * e8; }
    } finally { LEAD = false; }
  }
  // 中国ふうの音がまだ予約されていない所では、ふだんの主旋律を止めない（届いてすぐ開いても、メロディが消えない）
  function chinaSched(t0) { if (chinaOn) fadeAt(true, Math.max(ac.currentTime, t0)); return t0; }
  function fadeAt(on, t) {
    leadPairs.forEach(function (p) { p[1].gain.cancelScheduledValues(t); p[1].gain.setTargetAtTime(on ? 0 : 1, t, 0.05); });
    var c = chinaNode(); c.gain.cancelScheduledValues(t); c.gain.setTargetAtTime(on ? chinaVol() : 0, t, 0.05);
  }
  function chinaSet(on, now) {
    chinaOn = on;
    if (!ac) return;
    var t = ac.currentTime;
    if (on && !now && (chinaFrom < 0 || chinaFrom > t)) {   // まだ中国ふうの音がない：鳴りはじめる時刻に切りかえる
      leadPairs.forEach(function (p) { p[1].gain.cancelScheduledValues(t); p[1].gain.setTargetAtTime(1, t, 0.05); });
      if (chinaFrom > t) fadeAt(true, chinaFrom);
      return;
    }
    leadPairs.forEach(function (p) { p[1].gain.cancelScheduledValues(t); if (now) p[1].gain.setValueAtTime(on ? 0 : 1, t); else p[1].gain.setTargetAtTime(on ? 0 : 1, t, 0.05); });
    if (chinaG || on) { var c = chinaNode(); c.gain.cancelScheduledValues(t); if (now) c.gain.setValueAtTime(on ? chinaVol() : 0, t); else c.gain.setTargetAtTime(on ? chinaVol() : 0, t, 0.05); }
  }
  // game.js から毎フレーム：on＝麻雀・中華カードを開いている、ready＝そのカードが列にある（中国ふうの音を予約しておく）
  A.china = function (on, ready) {
    on = !!on; var r = on || !!ready;
    if (!r) chinaFrom = -1;
    chinaReady = r;
    if (on !== chinaOn) chinaSet(on, false);
  };
  A.chinaState = function () { return { on: chinaOn, ready: chinaReady }; };   // テスト用
  A._chinaAt = function (on, t) {   // テスト用（試聴ファイル）：時刻 t に切りかえる
    leadPairs.forEach(function (p) { p[1].gain.setTargetAtTime(on ? 0 : 1, t, 0.05); });
    chinaNode().gain.setTargetAtTime(on ? chinaVol() : 0, t, 0.05);
  };
  A._chinaReady = function (r) { chinaReady = r; if (!r) chinaFrom = -1; };
  A._chinaFrom = function () { return chinaFrom; };   // テスト用   // テスト用
  var noiseBuf = null;
  function getNoise() {
    if (noiseBuf) return noiseBuf;
    var len = Math.floor(ac.sampleRate * 0.5);
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  // ---- 楽器 ----
  function osc(type, t, n, dur, vol, dest, opt) {
    opt = opt || {}; dest = RL(dest);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq(n);
    if (opt.vib) {
      var l = ac.createOscillator(), lg = ac.createGain();
      l.frequency.value = 6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(freq(n) * 0.012, t + Math.min(0.3, dur));
      l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.1);
    }
    var at = opt.at || 0.005, rel = opt.rel || 0.06;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + at);
    g.gain.setValueAtTime(vol * (opt.sus || 0.8), t + Math.max(at, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
    if (opt.lp) { var f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opt.lp; o.connect(f); f.connect(g); } else o.connect(g);
    g.connect(dest); o.start(t); o.stop(t + dur + rel + 0.02);
  }
  function pluck(t, n, vol, dest) {
    dest = RL(dest);
    var o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = 'square'; o.frequency.value = freq(n);
    f.type = 'lowpass'; f.frequency.setValueAtTime(freq(n) * 6, t); f.frequency.exponentialRampToValueAtTime(freq(n) * 1.2, t + 0.25);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(f); f.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.4);
  }
  function kick(t, vol, dest) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.22);
  }
  function nz(t, dur, vol, type, f, dest) {
    dest = RL(dest);
    var s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = getNoise(); fl.type = type; fl.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.02);
  }


  // ---- BGM「リリロゼ・オーダー」（変ロ長調・4/4・16小節をくりかえし。このゲームのためのオリジナル曲） ----
  var F4 = 65, G4 = 67, A4 = 69, Bb4 = 70, C5 = 72, D5 = 74, Eb5 = 75, E5 = 76, F5 = 77, Fs5 = 78, G5 = 79, A5 = 81, Bb5 = 82, C6 = 84, R = 0;
  var MEL = [
    [F5, 1, D5, 1, F5, 1, G5, 1, F5, 2, D5, 2], [Bb4, 1, C5, 1, D5, 2, G5, 2, F5, 2],
    [Eb5, 1, D5, 1, C5, 1, Bb4, 1, C5, 2, G4, 2], [A4, 2, C5, 1, Eb5, 1, D5, 2, C5, 2],
    [F5, 1, D5, 1, F5, 1, G5, 1, Bb5, 2, A5, 1, G5, 1], [F5, 2, D5, 1, Bb4, 1, G5, 3, F5, 1],
    [Eb5, 1, G5, 1, C6, 2, A5, 1, F5, 1, Eb5, 2], [D5, 2, C5, 1, Bb4, 1, Bb4, 2, R, 2],
    [G5, 1, G5, 1, Bb5, 1, G5, 1, F5, 2, Eb5, 2], [Fs5, 1, A5, 1, Fs5, 1, D5, 1, A4, 2, D5, 2],
    [Bb4, 1, D5, 1, G5, 2, F5, 1, G5, 1, A5, 2], [Bb5, 2, A5, 1, G5, 1, E5, 2, C5, 2],
    [Eb5, 1, Eb5, 1, G5, 1, Eb5, 1, C6, 2, Bb5, 2], [A5, 1, G5, 1, F5, 1, Eb5, 1, C5, 2, A4, 2],
    [Bb4, 1, D5, 1, F5, 1, Bb5, 1, A5, 1, G5, 1, F5, 1, G5, 1], [Eb5, 2, D5, 1, C5, 1, D5, 1, F5, 1, Bb5, 2]
  ];
  var CH = { Bb: [58, 62, 65, 69], Gm: [55, 58, 62, 65], Cm: [55, 58, 60, 63], F: [57, 60, 63, 65], Eb: [58, 62, 63, 67], D: [54, 57, 60, 62], C: [55, 58, 60, 64], G: [55, 59, 62, 65] };
  var ROOT = { Bb: 34, Gm: 43, Cm: 36, F: 41, Eb: 39, D: 38, C: 36, G: 43 };
  var PROG = [['Bb'], ['Gm'], ['Cm'], ['F'], ['Bb'], ['Gm'], ['Cm', 'F'], ['Bb'], ['Eb'], ['D'], ['Gm'], ['C'], ['Cm'], ['F'], ['Bb', 'G'], ['Cm', 'F']];
  function bar1(bar, t0, loop) {
    var e8 = bgm.e8, prog = PROG[bar];
    for (var k = 0; k < 8; k++) {
      var t = t0 + k * e8;
      var cn = prog[prog.length > 1 && k >= 4 ? 1 : 0], ch = CH[cn], root = ROOT[cn];
      // ウォーキングベース（4分音符）
      if (k % 2 === 0) {
        var bn = [root, root + 7, root + 12, root + 10][k / 2];
        osc('triangle', t, bn, e8 * 1.6, 0.17, bgmGain, { rel: 0.04 });
      }
      // ハイハット（少しはねる）
      nz(t + (k % 2 ? e8 * 0.12 : 0), 0.035, k % 2 ? 0.045 : 0.07, 'highpass', 7500, bgmGain);
      // コード（2拍目と4拍目のうら）
      if (k === 1 || k === 3 || k === 5 || k === 7) ch.forEach(function (n) { pluck(t + e8 * 0.12, n, 0.02, bgmGain); });
    }
    kick(t0, 0.45, bgmGain); kick(t0 + 4 * e8, 0.45, bgmGain);
    if (bar % 4 === 3) kick(t0 + 7 * e8, 0.25, bgmGain);
    // クラップ
    nz(t0 + 2 * e8, 0.12, 0.16, 'bandpass', 1600, bgmGain); nz(t0 + 6 * e8, 0.12, 0.16, 'bandpass', 1600, bgmGain);
    if (bar === 15) { nz(t0 + 7 * e8, 0.08, 0.12, 'bandpass', 2400, bgmGain); nz(t0 + 7.5 * e8, 0.08, 0.14, 'bandpass', 2400, bgmGain); }
    // メロディ（2周目からオクターブ上のベルを重ねる）
    leadPlay(MEL[bar], t0, e8, function (tt, n, d) {
      osc('square', tt, n, d * e8 * 0.82, 0.05, bgmGain, { vib: d >= 3, lp: 3000, rel: 0.04 });
      if (loop % 2 === 1) osc('sine', tt, n + 12, d * e8 * 0.6, 0.04, bgmGain, { rel: 0.06 });
    });
  }

  // ---- 楽器（2曲目・3曲目用） ----
  // ギラッとしたスーパーソウ（のこぎり波を少しずつずらして3枚かさねる）
  function saw3(t, n, dur, vol, dest, lp, at) {
    dest = RL(dest);
    var g = ac.createGain(), f = ac.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lp || 3200;
    [-14, 0, 14].forEach(function (d) {
      var o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq(n); o.detune.value = d;
      o.connect(f); o.start(t); o.stop(t + dur + 0.12);
    });
    at = at || 0.008;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + at);
    g.gain.setValueAtTime(vol * 0.8, t + Math.max(at, dur - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);
    f.connect(g); g.connect(dest);
  }
  // ピアノっぽいポロン
  function ping(t, n, vol, dest, dur) {
    dur = dur || 0.3; dest = RL(dest);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = freq(n);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * 1.3, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
  }
  function snare(t, vol, dest) {
    nz(t, 0.13, vol, 'bandpass', 1900, dest);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(230, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.06);
    g.gain.setValueAtTime(vol * 0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.1);
  }
  function hardKick(t, vol, dest) { kick(t, vol, dest); nz(t, 0.012, vol * 0.35, 'highpass', 3000, dest); }
  function play(n, d, e8, t, fn) { leadPlay(n, t, e8, fn); }   // 主旋律

  // ---- 2曲目「きらきら☆カウンター」（ニ長調・BPM180くらい・アイドルソングの王道っぽく。このゲームのためのオリジナル曲） ----
  var D5_ = 74, E5_ = 76, Fs5_ = 78, G5_ = 79, A5_ = 81, B5_ = 83, Cs6 = 85, D6_ = 86, E6_ = 88, B4_ = 71, Cs5 = 73;
  var MEL2 = [
    [Fs5_, 1, G5_, 1, A5_, 2, A5_, 1, B5_, 1, A5_, 2], [E5_, 2, Cs5, 1, E5_, 1, A5_, 3, R, 1],
    [D5_, 1, E5_, 1, Fs5_, 2, Fs5_, 1, A5_, 1, B5_, 2], [A5_, 1, Fs5_, 1, E5_, 1, Cs5, 1, E5_, 4],
    [D5_, 1, D5_, 1, G5_, 2, B5_, 1, A5_, 1, G5_, 2], [Fs5_, 1, G5_, 1, A5_, 2, D6_, 2, A5_, 2],
    [G5_, 1, Fs5_, 1, E5_, 2, B4_, 1, E5_, 1, G5_, 2], [A5_, 2, Cs6, 2, E5_, 2, R, 2],
    [D6_, 2, B5_, 1, A5_, 1, B5_, 2, D6_, 2], [Cs6, 1, B5_, 1, A5_, 2, E5_, 2, A5_, 2],
    [A5_, 1, B5_, 1, Cs6, 2, A5_, 1, Fs5_, 1, A5_, 2], [B5_, 3, A5_, 1, Fs5_, 2, D5_, 2],
    [G5_, 1, A5_, 1, B5_, 2, D6_, 1, B5_, 1, A5_, 2], [A5_, 1, B5_, 1, Cs6, 2, E6_, 2, Cs6, 2],
    [D6_, 3, A5_, 1, Fs5_, 2, A5_, 2], [D6_, 4, A5_, 1, B5_, 1, Cs6, 2]
  ];
  var CH2 = { D: [62, 66, 69], A: [61, 64, 69], Bm: [62, 66, 71], Fsm: [61, 66, 69], G: [62, 67, 71], Em: [64, 67, 71] };
  var RT2 = { D: 38, A: 45, Bm: 35, Fsm: 42, G: 43, Em: 40 };
  var PROG2 = [['D'], ['A'], ['Bm'], ['Fsm'], ['G'], ['D'], ['Em'], ['A'], ['G'], ['A'], ['Fsm'], ['Bm'], ['G'], ['A'], ['D'], ['D', 'A']];
  function bar2(bar, t0, loop) {
    var e8 = bgm.e8, prog = PROG2[bar], chorus = bar >= 8;
    for (var k = 0; k < 8; k++) {
      var t = t0 + k * e8, cn = prog[prog.length > 1 && k >= 4 ? 1 : 0], ch = CH2[cn], rt = RT2[cn];
      // オクターブではねるベース
      osc('square', t, k % 2 ? rt + 12 : rt, e8 * 0.7, 0.07, bgmGain, { lp: 900, rel: 0.03 });
      // 4つ打ち＋うらのオープンハイハット
      if (k % 2 === 0) kick(t, 0.5, bgmGain);
      nz(t, k % 2 ? 0.09 : 0.03, k % 2 ? 0.06 : 0.04, 'highpass', 8000, bgmGain);
      // サビはうらで「ハイ！ハイ！」っぽいクラップ
      if (chorus && k % 2) nz(t, 0.07, 0.07, 'bandpass', 1300, bgmGain);
      // コード：Aメロはうらでチャカチャカ、サビはのばす
      if (!chorus && k % 2) ch.forEach(function (n) { pluck(t, n, 0.022, bgmGain); });
    }
    if (chorus) { var hc = PROG2[bar]; hc.forEach(function (cn, i) { CH2[cn].forEach(function (n) { saw3(t0 + i * 4 * e8 * (hc.length > 1 ? 1 : 0), n, (hc.length > 1 ? 4 : 8) * e8 * 0.95, 0.012, bgmGain, 1800, 0.03); }); }); }
    snare(t0 + 2 * e8, 0.14, bgmGain); snare(t0 + 6 * e8, 0.14, bgmGain);
    if (bar === 7 || bar === 15) { snare(t0 + 6.5 * e8, 0.1, bgmGain); snare(t0 + 7 * e8, 0.12, bgmGain); snare(t0 + 7.5 * e8, 0.14, bgmGain); }
    // メロディ（キラキラのシンセ。サビはオクターブ上のベルもかさねる）
    play(MEL2[bar], 0, e8, t0, function (tt, n, d) {
      osc('square', tt, n, d * e8 * 0.85, 0.045, bgmGain, { vib: d >= 3, lp: 3600, rel: 0.04 });
      if (chorus || loop % 2 === 1) osc('sine', tt, n + 12, d * e8 * 0.5, 0.035, bgmGain, { rel: 0.08 });
    });
  }

  // ---- 3曲目「ローズ・オーバードライブ」（ロ短調・BPM200くらい・アートコアっぽいゴリゴリ。このゲームのためのオリジナル曲） ----
  var As5 = 82, Fs6 = 90;
  var MEL3 = [
    [Fs5_, 2, B5_, 2, D6_, 2, Cs6, 2], [B5_, 4, R, 2, G5_, 2], [A5_, 2, D6_, 2, Fs6, 2, E6_, 2], [Cs6, 4, R, 4],
    [Fs5_, 2, B5_, 2, D6_, 2, E6_, 2], [Fs6, 4, E6_, 2, D6_, 2], [E6_, 2, D6_, 2, B5_, 2, G5_, 2], [As5, 4, R, 4],
    [B5_, 2, A5_, 1, B5_, 1, D6_, 2, B5_, 2], [Cs6, 2, A5_, 2, E5_, 1, A5_, 1, Cs6, 2],
    [D6_, 1, Cs6, 1, D6_, 2, Fs6, 2, E6_, 2], [D6_, 3, Cs6, 1, B5_, 4],
    [B5_, 1, Cs6, 1, D6_, 2, E6_, 2, D6_, 2], [Cs6, 1, D6_, 1, E6_, 2, A5_, 2, Cs6, 2],
    [B5_, 2, Fs6, 2, E6_, 1, D6_, 1, Cs6, 2], [As5, 4, Cs6, 2, Fs6, 2]
  ];
  var CH3 = { Bm: [59, 62, 66], G: [59, 62, 67], D: [62, 66, 69], A: [61, 64, 69], Em: [59, 64, 67], Fs: [61, 66, 70] };
  var RT3 = { Bm: 35, G: 31, D: 38, A: 33, Em: 40, Fs: 30 };
  var PROG3 = ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'Fs', 'G', 'A', 'D', 'Bm', 'G', 'A', 'Bm', 'Fs'];
  var ARP = [0, 1, 2, 3, 1, 2, 3, 2, 0, 1, 2, 3, 2, 3, 1, 2];
  function bar3(bar, t0, loop) {
    var e8 = bgm.e8, e16 = e8 / 2, cn = PROG3[bar], ch = CH3[cn], rt = RT3[cn], full = bar >= 8;
    var tones = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[0] + 24];
    for (var k = 0; k < 16; k++) {
      var t = t0 + k * e16;
      // かけあがるピアノ（16分）
      ping(t, tones[ARP[k]], full ? 0.022 : 0.03, bgmGain, 0.22);
      // 16分のハイハット
      nz(t, 0.02, k % 4 === 2 ? 0.05 : 0.025, 'highpass', 9000, bgmGain);
      // うらうちのゴリッとしたベース
      if (k % 4 === 2) osc('sawtooth', t, rt + 12, e16 * 1.6, 0.075, bgmGain, { lp: 700, rel: 0.02 });
    }
    // ハードなキック（ときどきタタッとたたみかける）
    [0, 4, 8, 12].forEach(function (k) { hardKick(t0 + k * e16, 0.6, bgmGain); });
    if (bar % 2 === 1) hardKick(t0 + 14 * e16, 0.45, bgmGain);
    if (bar % 4 === 2) hardKick(t0 + 10 * e16, 0.4, bgmGain);
    snare(t0 + 4 * e16, 0.17, bgmGain); snare(t0 + 12 * e16, 0.17, bgmGain);
    // 区切りはスネア連打
    if (bar === 7 || bar === 15) for (var r = 8; r < 16; r++) snare(t0 + r * e16, 0.05 + (r - 8) * 0.016, bgmGain);
    if (full) {
      // ストリングスっぽいパッド
      ch.forEach(function (n) { saw3(t0, n, 8 * e8 * 0.95, 0.01, bgmGain, 1400, 0.06); });
      // スーパーソウのリード
      play(MEL3[bar], 0, e8, t0, function (tt, n, d) { saw3(tt, n, d * e8 * 0.9, 0.022, bgmGain, 4200); });
    } else {
      // ベルの合図
      play(MEL3[bar], 0, e8, t0, function (tt, n, d) { osc('sine', tt, n, d * e8 * 0.7, 0.05, bgmGain, { rel: 0.1 }); if (loop % 2) osc('square', tt, n - 12, d * e8 * 0.5, 0.02, bgmGain, { lp: 2400 }); });
    }
  }


  // ---- 4曲目「書架のトッカータ」（ニ短調・BPM200くらい・華金だけ。チェンバロのバロック風から、間奏でメタルになる。このゲームのためのオリジナル曲） ----
  // 24小節：1〜8 チェンバロと通奏低音だけ／9〜16 ドラムが入る／17〜24 間奏のメタル（刻み・ツーバス・パワーコード・速弾き）
  var Cs6_ = 85, Eb6 = 87, F6 = 89, G6 = 91, A6 = 93, F5_ = 77, G5x = 79, Bb5_ = 82, C6_ = 84;
  var MEL4 = [
    [A5_, 2, D6_, 2, F6, 2, E6_, 1, D6_, 1], [Bb5_, 2, G5x, 2, D6_, 2, C6_, 1, Bb5_, 1],
    [C6_, 2, G5x, 2, E6_, 2, D6_, 1, C6_, 1], [A5_, 3, G5x, 1, F5_, 2, A5_, 2],
    [D6_, 2, Bb5_, 2, F6, 2, Eb6, 1, D6_, 1], [G5x, 2, E6_, 2, Bb5_, 2, A5_, 1, G5x, 1],
    [Cs6_, 2, E6_, 2, A6, 2, G6, 2], [F6, 2, E6_, 1, D6_, 1, D6_, 4],
    [D6_, 1, E6_, 1, F6, 2, D6_, 2, Bb5_, 2], [E6_, 1, F6, 1, G6, 2, E6_, 2, C6_, 2],
    [F6, 2, C6_, 2, A5_, 2, F5_, 2], [D6_, 2, F6, 2, A6, 2, F6, 2],
    [G6, 2, F6, 1, E6_, 1, D6_, 2, Bb5_, 2], [A5_, 2, Cs6_, 2, E6_, 2, G6, 2],
    [F6, 2, D6_, 2, A5_, 2, F5_, 2], [E5_, 2, A5_, 2, Cs6_, 2, E6_, 2]
  ];
  var CH4 = { Dm: [62, 65, 69], Gm: [62, 67, 70], C: [64, 67, 72], F: [65, 69, 72], Bb: [62, 65, 70], Edim: [64, 67, 70], A: [61, 64, 69] };
  var RT4 = { Dm: 38, Gm: 43, C: 36, F: 41, Bb: 34, Edim: 40, A: 33 };
  var PROG4 = ['Dm', 'Gm', 'C', 'F', 'Bb', 'Edim', 'A', 'Dm', 'Bb', 'C', 'F', 'Dm', 'Gm', 'A', 'Dm', 'A',
               'Dm', 'Dm', 'Bb', 'C', 'Dm', 'Dm', 'Bb', 'A'];
  var HSC = [74, 76, 77, 79, 81, 82, 85];   // ニ短調の和声的短音階（D E F G A B♭ C♯）
  var RUN = [7, 6, 8, 7, 9, 8, 6, 5];       // 間奏の速弾き：小節ごとの出だしの高さ
  function hsc(i) { var o = Math.floor(i / 7); return HSC[((i % 7) + 7) % 7] + 12 * o; }
  function bar4(bar, t0, loop) {
    var e8 = bgm.e8, e16 = e8 / 2, cn = PROG4[bar], ch = CH4[cn], rt = RT4[cn];
    if (bar < 16) {
      var drums = bar >= 8;
      // チェンバロ：16分で分散和音（バッハのプレリュードふう）
      var fig = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 1, 2, 3], tn = [ch[0], ch[1], ch[2], ch[0] + 12];
      for (var k = 0; k < 16; k++) {
        pluck(t0 + k * e16, tn[fig[k]], 0.026, bgmGain);
        if (drums) nz(t0 + k * e16, 0.02, k % 2 ? 0.02 : 0.035, 'highpass', 9000, bgmGain);
      }
      // 通奏低音（8分で歩く）
      for (var b = 0; b < 8; b++) osc('triangle', t0 + b * e8, [rt, rt + 12, rt + 7, rt + 12][b % 4], e8 * 0.9, 0.12, bgmGain, { rel: 0.03 });
      if (drums) {
        [0, 4, 8, 12].forEach(function (q) { hardKick(t0 + q * e16, 0.5, bgmGain); });
        snare(t0 + 4 * e16, 0.15, bgmGain); snare(t0 + 12 * e16, 0.15, bgmGain);
        if (bar === 15) for (var r = 8; r < 16; r++) snare(t0 + r * e16, 0.05 + (r - 8) * 0.018, bgmGain);
      }
      // 主旋律（オルガンふうの矩形波。くり返しの2周目からオクターブ下もかさねる）
      play(MEL4[bar], 0, e8, t0, function (tt, n, d) {
        osc('square', tt, n, d * e8 * 0.9, drums ? 0.04 : 0.045, bgmGain, { lp: 2600, rel: 0.04, vib: d >= 3 });
        if (loop % 2 === 1 || drums) osc('sine', tt, n - 12, d * e8 * 0.8, 0.03, bgmGain, { rel: 0.05 });
      });
      return;
    }
    // ---- 間奏：メタル ----
    var mb = bar - 16;
    // ツーバス（16分）とスネア、小節のあたまにクラッシュ
    for (var q = 0; q < 16; q++) { if (q % 4 === 0) hardKick(t0 + q * e16, 0.55, bgmGain); else kick(t0 + q * e16, 0.32, bgmGain); }   // 軽めに：うらはふつうのキック
    snare(t0 + 4 * e16, 0.2, bgmGain); snare(t0 + 12 * e16, 0.2, bgmGain);
    nz(t0, mb % 2 === 0 ? 0.6 : 0.25, 0.09, 'highpass', 5000, bgmGain);
    if (mb === 7) for (var r2 = 8; r2 < 16; r2++) snare(t0 + r2 * e16, 0.06 + (r2 - 8) * 0.02, bgmGain);
    // ブリッジミュートの刻み（ざらっとしたのこぎり波を低めのフィルターで）
    for (var c = 0; c < 16; c++) {
      var acc = c === 0 || c === 3 || c === 6 || c === 10 || c === 12;
      osc('sawtooth', t0 + c * e16, rt + 12 + (acc ? 0 : 0), e16 * (acc ? 0.9 : 0.5), acc ? 0.09 : 0.06, bgmGain, { lp: acc ? 1100 : 520, rel: 0.02 });
    }
    // パワーコード（ルート＋5度＋オクターブ）を2拍ずつ
    [0, 8].forEach(function (s) { [rt + 24, rt + 31, rt + 36].forEach(function (n) { saw3(t0 + s * e16, n, 6 * e16, 0.012, bgmGain, 2200, 0.005); }); });
    // 速弾きのリード（和声的短音階を4音ずつずらしておりる、バロックふうのシーケンス）
    var st0 = RUN[mb];
    for (var l = 0; l < 16; l++) {
      var idx = st0 - Math.floor(l / 4) - [0, 1, 2, 1][l % 4];
      osc('sawtooth', t0 + l * e16, hsc(idx), e16 * 0.85, 0.05, bgmGain, { lp: 4200, rel: 0.02 });   // のこぎり波1枚で軽く
    }
  }

  // ======== どりちゅみの4曲（このゲームのためのオリジナル曲。お店のテーマが どりちゅみ のときだけ） ========
  // どりちゅみの曲は、曲ごとに音量をそろえる小さな出口を通す
  var DO = null, dNode = null;
  function dOut(v) { if (!dNode) { dNode = ac.createGain(); dNode.connect(bgmGain); } dNode.gain.value = v; DO = dNode; }
  // オルゴール（すぐ消えるやわらかい音）
  function mbox(t, n, vol) {
    osc('sine', t, n, 0.06, vol, DO, { at: 0.003, rel: 0.9, sus: 0.7 });
    osc('sine', t, n + 12, 0.04, vol * 0.3, DO, { at: 0.002, rel: 0.4, sus: 0.6 });
  }
  // ベル
  function bell(t, n, vol) {
    osc('triangle', t, n, 0.05, vol, DO, { at: 0.003, rel: 0.6, sus: 0.7 });
    osc('sine', t, n + 24, 0.03, vol * 0.25, DO, { at: 0.002, rel: 0.3, sus: 0.5 });
  }
  // やわらかいパッド（ゆっくり立ちあがる三角波の和音）
  function pad(t, notes, dur, vol) { notes.forEach(function (n) { osc('triangle', t, n, dur, vol, DO, { at: Math.min(0.25, dur * 0.3), rel: 0.25, sus: 0.9 }); }); }
  function shaker(t, vol) { nz(t, 0.04, vol, 'highpass', 8500, DO); }
  function softKick(t, vol) { kick(t, vol, DO); }
  function mel(m, t0, e8, fn) { leadPlay(m, t0, e8, fn); }   // 主旋律

  // 1曲目「ゆめみるカウンター」：ヘ長調。オルゴールとパッドでのんびり
  var D1_CH = { F: [53, 57, 60], Dm: [50, 53, 57], Bb: [50, 53, 58], C: [52, 55, 60], Am: [52, 57, 60], Gm: [50, 55, 58] };
  var D1_RT = { F: 41, Dm: 38, Bb: 46, C: 36, Am: 45, Gm: 43 };
  var D1_PR = [['F'], ['Dm'], ['Bb'], ['C'], ['F'], ['Am'], ['Bb'], ['C'], ['Dm'], ['Am'], ['Bb'], ['F'], ['Gm'], ['C'], ['F'], ['Bb', 'C']];
  var D1_MEL = [
    [77, 2, 76, 1, 77, 1, 81, 2, 79, 2], [77, 2, 74, 2, 76, 1, 77, 1, 74, 2], [74, 2, 72, 1, 74, 1, 77, 2, 70, 2], [72, 3, 79, 1, 76, 4],
    [77, 2, 76, 1, 77, 1, 84, 2, 81, 2], [81, 2, 79, 1, 77, 1, 76, 2, 72, 2], [74, 1, 77, 1, 82, 2, 81, 1, 79, 1, 77, 2], [79, 4, 0, 4],
    [74, 1, 77, 1, 81, 2, 79, 2, 77, 2], [76, 1, 72, 1, 76, 2, 79, 2, 76, 2], [74, 2, 77, 2, 82, 3, 81, 1], [81, 2, 77, 2, 72, 4],
    [79, 2, 82, 1, 79, 1, 77, 2, 74, 2], [76, 2, 79, 2, 84, 2, 82, 2], [81, 1, 79, 1, 77, 1, 76, 1, 77, 2, 72, 2], [74, 2, 76, 2, 77, 4]
  ];
  function dbar1(bar, t0, loop) {
    dOut(1.75);
    var e8 = bgm.e8, pr = D1_PR[bar];
    pr.forEach(function (cn, i) { var half = pr.length > 1, st = t0 + i * 4 * e8; pad(st, D1_CH[cn], (half ? 4 : 8) * e8 * 0.98, 0.022); osc('triangle', st, D1_RT[cn], 2 * e8, 0.12, DO, { rel: 0.08 }); osc('triangle', st + 4 * e8 * (half ? 0.5 : 1), D1_RT[cn] + 7, 2 * e8, 0.09, DO, { rel: 0.08 }); });
    softKick(t0, 0.18); softKick(t0 + 4 * e8, 0.15);
    for (var k = 1; k < 8; k += 2) shaker(t0 + k * e8, 0.03);
    mel(D1_MEL[bar], t0, e8, function (tt, n, d) { mbox(tt, n, 0.075); if (loop % 2 === 1) bell(tt, n + 12, 0.018); });
    if (loop % 2 === 1 && bar % 2 === 1) [0, 2, 4, 6].forEach(function (k, i) { mbox(t0 + k * e8 + e8, D1_CH[pr[0]][i % 3] + 24, 0.025); });   // 2周目はきらきらの合いの手
  }

  // 2曲目「ふわふわリボン」：ト長調。ベルとピチカートで軽くはねる
  var D2_CH = { G: [55, 59, 62], Em: [52, 55, 59], C: [52, 55, 60], D: [54, 57, 62], Bm: [54, 59, 62], Am: [52, 57, 60] };
  var D2_RT = { G: 43, Em: 40, C: 36, D: 38, Bm: 35, Am: 45 };
  var D2_PR = [['G'], ['Em'], ['C'], ['D'], ['G'], ['Bm'], ['C'], ['D'], ['Em'], ['Bm'], ['C'], ['G'], ['Am'], ['D'], ['G'], ['C', 'D']];
  var D2_MEL = [
    [79, 1, 81, 1, 83, 2, 86, 2, 83, 2], [81, 2, 79, 1, 76, 1, 79, 4], [76, 1, 79, 1, 84, 2, 83, 1, 81, 1, 79, 2], [78, 2, 81, 2, 86, 4],
    [83, 1, 86, 1, 91, 2, 88, 2, 86, 2], [86, 2, 83, 1, 81, 1, 78, 2, 83, 2], [84, 1, 83, 1, 81, 1, 79, 1, 76, 2, 79, 2], [81, 4, 0, 2, 74, 2],
    [76, 1, 79, 1, 83, 2, 81, 2, 79, 2], [78, 1, 81, 1, 86, 2, 83, 2, 78, 2], [79, 2, 84, 2, 88, 2, 86, 2], [86, 2, 83, 2, 79, 4],
    [84, 1, 83, 1, 81, 2, 76, 2, 81, 2], [78, 2, 81, 1, 84, 1, 86, 2, 90, 2], [91, 1, 88, 1, 86, 1, 83, 1, 86, 2, 79, 2], [81, 2, 83, 2, 79, 4]
  ];
  function dbar2(bar, t0, loop) {
    dOut(2.4);
    var e8 = bgm.e8, pr = D2_PR[bar], sw = e8 * 0.16;
    for (var k = 0; k < 8; k++) {
      var cn = pr[pr.length > 1 && k >= 4 ? 1 : 0], t = t0 + k * e8 + (k % 2 ? sw : 0);
      if (k % 2 === 0) pluck(t, D2_RT[cn] + (k === 4 ? 7 : 0) + 12, 0.11, DO);                    // ピチカートふうのベース
      else D2_CH[cn].forEach(function (n) { pluck(t, n + 12, 0.016, DO); });                       // うらでぽろん
      shaker(t, k % 2 ? 0.028 : 0.018);
    }
    softKick(t0, 0.21); softKick(t0 + 4 * e8, 0.18);
    nz(t0 + 2 * e8, 0.09, 0.07, 'bandpass', 1800, DO); nz(t0 + 6 * e8, 0.09, 0.07, 'bandpass', 1800, DO);   // やわらかいクラップ
    mel(D2_MEL[bar], t0, e8, function (tt, n, d) { bell(tt, n, 0.06); if (d >= 2) osc('sine', tt, n, d * e8 * 0.7, 0.022, DO, { at: 0.04, rel: 0.1 }); if (loop % 2 === 1) mbox(tt, n - 12, 0.03); });
  }

  // 3曲目「きらきら☆スリープ」：ニ長調。16分のきらきらアルペジオで少し速め
  var D3_CH = { D: [57, 62, 66], A: [57, 61, 64], Bm: [54, 59, 62], G: [55, 59, 62], 'F#m': [54, 57, 61], Em: [52, 55, 59] };
  var D3_RT = { D: 38, A: 45, Bm: 35, G: 43, 'F#m': 42, Em: 40 };
  var D3_PR = [['D'], ['A'], ['Bm'], ['G'], ['D'], ['A'], ['G'], ['A'], ['Bm'], ['F#m'], ['G'], ['D'], ['Em'], ['A'], ['D'], ['G', 'A']];
  var D3_MEL = [
    [78, 2, 81, 2, 86, 2, 85, 1, 83, 1], [81, 3, 76, 1, 81, 2, 83, 2], [86, 2, 83, 1, 81, 1, 78, 2, 83, 2], [79, 1, 81, 1, 83, 2, 86, 4],
    [90, 2, 88, 1, 86, 1, 85, 2, 86, 2], [88, 2, 85, 1, 81, 1, 76, 2, 81, 2], [83, 1, 86, 1, 91, 2, 90, 2, 88, 2], [88, 4, 0, 4],
    [83, 1, 86, 1, 90, 2, 88, 2, 86, 2], [85, 2, 81, 1, 85, 1, 88, 4], [86, 1, 83, 1, 79, 2, 83, 2, 86, 2], [90, 4, 86, 4],
    [88, 2, 86, 1, 83, 1, 79, 2, 83, 2], [85, 2, 88, 2, 93, 4], [90, 1, 88, 1, 86, 1, 85, 1, 86, 2, 81, 2], [83, 2, 85, 2, 86, 4]
  ];
  function dbar3(bar, t0, loop) {
    dOut(1.2);
    var e8 = bgm.e8, e16 = e8 / 2, pr = D3_PR[bar];
    for (var q = 0; q < 16; q++) {
      var cn = pr[pr.length > 1 && q >= 8 ? 1 : 0], ch = D3_CH[cn];
      pluck(t0 + q * e16, ch[[0, 1, 2, 1][q % 4]] + 24, q % 4 === 0 ? 0.024 : 0.015, DO);          // きらきらアルペジオ
      if (q % 4 === 0) { softKick(t0 + q * e16, 0.24); osc('triangle', t0 + q * e16, D3_RT[cn] + (q === 8 ? 12 : 0), 3 * e16, 0.12, DO, { rel: 0.05 }); }
      if (q % 4 === 2) shaker(t0 + q * e16, 0.04);
    }
    pr.forEach(function (cn, i) { pad(t0 + i * 4 * e8, D3_CH[cn], (pr.length > 1 ? 4 : 8) * e8 * 0.98, 0.016); });
    nz(t0 + 2 * e8, 0.1, 0.08, 'bandpass', 2000, DO); nz(t0 + 6 * e8, 0.1, 0.08, 'bandpass', 2000, DO);
    mel(D3_MEL[bar], t0, e8, function (tt, n, d) { osc('sine', tt, n, d * e8 * 0.8, 0.055, DO, { rel: 0.08, vib: d >= 4 }); bell(tt, n + 12, 0.022); if (loop % 2 === 1) osc('square', tt, n - 12, d * e8 * 0.6, 0.012, DO, { lp: 2000 }); });
  }

  // 4曲目「ドリーム・アンセム」：イ短調・BPM200。アンセム×トランス（24小節：駆けだし8→ブレイク4→ビルドアップ4→ドロップ8）
  var D4_CH = { Am: [57, 60, 64], F: [57, 60, 65], C: [55, 60, 64], G: [55, 59, 62] };
  var D4_RT = { Am: 33, F: 41, C: 36, G: 43 };
  var D4_PR = ['Am', 'F', 'C', 'G'];
  var D4_MEL = [
    [76, 2, 76, 1, 79, 1, 81, 2, 84, 2], [83, 2, 81, 1, 79, 1, 81, 4], [79, 2, 79, 1, 81, 1, 84, 2, 88, 2], [86, 3, 84, 1, 83, 4],
    [76, 2, 76, 1, 79, 1, 81, 2, 84, 2], [88, 2, 86, 1, 84, 1, 86, 4], [84, 2, 83, 1, 84, 1, 88, 2, 91, 2], [91, 3, 88, 1, 86, 2, 83, 2]
  ];
  function dbar4(bar, t0, loop) {
    dOut(1.0);
    var e8 = bgm.e8, e16 = e8 / 2, cn = D4_PR[bar % 4], ch = D4_CH[cn], rt = D4_RT[cn], k;
    var drive = bar < 8, brk = bar >= 8 && bar < 12, build = bar >= 12 && bar < 16, drop = bar >= 16;
    // キック（ブレイクではお休み。ビルドアップの後半でもどってくる）
    if (drive || drop) for (k = 0; k < 4; k++) hardKick(t0 + k * 2 * e8, drop ? 0.62 : 0.55, DO);
    if (build && bar >= 14) for (k = 0; k < 4; k++) kick(t0 + k * 2 * e8, 0.25 + (bar - 14) * 0.12 + k * 0.03, DO);
    // 裏打ちのベース
    if (drive || drop) for (k = 0; k < 4; k++) { osc('sawtooth', t0 + (k * 2 + 1) * e8, rt + 12, e8 * 0.85, 0.09, DO, { lp: drop ? 900 : 700, rel: 0.02 }); osc('sine', t0 + (k * 2 + 1) * e8, rt, e8 * 0.8, 0.12, DO, { rel: 0.02 }); }
    // ハイハット・クラップ
    if (drive || drop) { for (k = 0; k < 4; k++) nz(t0 + (k * 2 + 1) * e8, 0.06, drop ? 0.07 : 0.05, 'highpass', 7000, DO); snare(t0 + 2 * e8, 0.14, DO); snare(t0 + 6 * e8, 0.14, DO); }
    if (drop && (bar === 16 || bar === 20)) nz(t0, 1.0, 0.1, 'highpass', 4500, DO);   // クラッシュ
    // 駆けだし：8分のアルペジオ（後半4小節はリードの予告）
    if (drive) for (k = 0; k < 8; k++) pluck(t0 + k * e8, ch[k % 3] + 12 + (k >= 4 && bar >= 4 ? 12 : 0), 0.035, DO);
    if (drive && bar >= 4) mel(D4_MEL[bar % 4], t0, e8, function (tt, n, d) { osc('square', tt, n - 12, d * e8 * 0.7, 0.025, DO, { lp: 1800, rel: 0.04 }); });
    // ブレイク：スーパーソウのパッドと、歌うメロディ
    if (brk || build) ch.forEach(function (n) { saw3(t0, n, 8 * e8 * 0.98, brk ? 0.014 : 0.014 + (bar - 12) * 0.002, DO, brk ? 1500 : 1500 + (bar - 12) * 700, 0.2); });
    if (brk) mel(D4_MEL[bar - 8], t0, e8, function (tt, n, d) { osc('sine', tt, n, d * e8 * 0.9, 0.1, DO, { vib: d >= 3, rel: 0.12 }); osc('triangle', tt, n + 12, d * e8 * 0.6, 0.025, DO, { rel: 0.1 }); });
    // ビルドアップ：スネアロールがこまかくなり、ノイズがのぼっていく
    if (build) {
      var step = bar === 12 ? 2 * e8 : (bar === 13 ? e8 : e16), n2 = Math.round(8 * e8 / step);
      for (k = 0; k < n2; k++) snare(t0 + k * step, 0.05 + ((bar - 12) * n2 + k) / (4 * n2) * 0.14, DO);
      nz(t0, 8 * e8, 0.04 + (bar - 12) * 0.015, 'bandpass', 1200 + (bar - 12) * 1500, DO);
      mel(D4_MEL[bar - 8], t0, e8, function (tt, n, d) { saw3(tt, n, d * e8 * 0.85, 0.022 + (bar - 12) * 0.003, DO, 2000 + (bar - 12) * 600); });
    }
    // ドロップ：裏で刻むスーパーソウの和音と、大きく歌うアンセムのリード
    if (drop) {
      for (k = 0; k < 4; k++) ch.forEach(function (n) { saw3(t0 + (k * 2 + 1) * e8, n + 12, e8 * 0.9, 0.009, DO, 3000, 0.004); });
      mel(D4_MEL[bar - 16], t0, e8, function (tt, n, d) { saw3(tt, n, d * e8 * 0.9, 0.03, DO, 4500); saw3(tt, n - 12, d * e8 * 0.9, 0.012, DO, 2500); osc('sine', tt, n + 12, d * e8 * 0.7, 0.03, DO, { rel: 0.06 }); });
    }
  }
  var DREAMY_TRACKS = [
    { name: 'ゆめみるカウンター', base: 112, max: 150, play: dbar1, note: '平日' },
    { name: 'ふわふわリボン', base: 150, max: 186, play: dbar2, note: '平日・華金' },
    { name: 'きらきら☆スリープ', base: 176, max: 208, play: dbar3, note: '平日・華金・戦国時代' },
    { name: 'ドリーム・アンセム', base: 200, max: 224, play: dbar4, bars: 24, note: '華金・戦国時代' }
  ];


  // ======== ギターふうのシンセと和の楽器（2026-12-26 追加の3曲で使う） ========
  // ギターふうのシンセ：のこぎり波2枚を1音ずつフィルターに通す（2026-12-26 朝、ひずみ〔WaveShaper〕はやめた。和音を1つのひずみに通すと、
  // 音どうしがまざって汚い音になっていたので）。いちばん低い音は E2 より下にしない（低すぎる音はこもってにごる）
  var GTR = [];
  function gtrBus(dest, tone) {
    for (var i = 0; i < GTR.length; i++) if (GTR[i].dest === dest && GTR[i].tone === tone) return GTR[i].inp;
    var hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 90;
    var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = tone;
    var g = ac.createGain(); g.gain.value = 0.6;
    hp.connect(lp); lp.connect(g); g.connect(dest);
    GTR.push({ dest: dest, tone: tone, inp: hp });
    return hp;
  }
  // notes をいっしょに鳴らす（パワーコードは [根音, 5度]）。mute：ブリッジミュート（こもった短い刻み）
  function gtr(bus, t, notes, dur, vol, mute) {
    var g = ac.createGain(), f = ac.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.setValueAtTime(mute ? 900 : 2600, t); f.frequency.exponentialRampToValueAtTime(mute ? 380 : 1300, t + Math.min(0.25, dur)); f.connect(g);   // はじいた直後だけ明るい
    notes.forEach(function (n) {
      while (n < 40) n += 12;
      [-7, 7].forEach(function (d) { var o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq(n); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur + 0.06); });
    });
    var v = vol / Math.sqrt(notes.length);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.004);
    g.gain.setValueAtTime(v * (mute ? 0.45 : 0.8), t + Math.max(0.005, dur - 0.03)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
    g.connect(bus);
  }
  // 尺八ふうの笛（少し下からすくいあげて、息の音とビブラートつき）
  function shaku(t, n, dur, vol, dest) {
    dest = RL(dest);
    var o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(freq(n - 0.8), t); o.frequency.exponentialRampToValueAtTime(freq(n), t + 0.07);
    o2.type = 'triangle'; o2.frequency.setValueAtTime(freq(n + 11.2), t); o2.frequency.exponentialRampToValueAtTime(freq(n + 12), t + 0.07);
    l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(freq(n) * 0.012, t + Math.min(0.35, dur)); l.connect(lg); lg.connect(o.frequency);
    var og = ac.createGain(); og.gain.value = 0.12; o2.connect(og); og.connect(g); o.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.05);
    g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.06, dur - 0.06)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
    g.connect(dest);
    [o, o2, l].forEach(function (x) { x.start(t); x.stop(t + dur + 0.15); });
    nz(t, 0.09, vol * 0.35, 'bandpass', Math.min(6000, freq(n) * 3), dest);   // 息の音
  }
  // 琴ふうのはじく音（つめで弾いた直後に少し高い音から落ちる）
  function koto(t, n, vol, dest, len) {
    len = len || 0.9; dest = RL(dest);
    var o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(freq(n) * 1.025, t); o.frequency.exponentialRampToValueAtTime(freq(n), t + 0.05);
    o2.type = 'sine'; o2.frequency.value = freq(n) * 2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(vol * 0.4, t + 0.002); g2.gain.exponentialRampToValueAtTime(0.0001, t + len * 0.35);
    o.connect(g); o2.connect(g2); g.connect(dest); g2.connect(dest);
    o.start(t); o2.start(t); o.stop(t + len + 0.02); o2.stop(t + len * 0.35 + 0.02);
  }
  // 和太鼓（低い「ドン」）
  function taiko(t, vol, dest, hi) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(hi ? 160 : 105, t); o.frequency.exponentialRampToValueAtTime(hi ? 95 : 52, t + 0.25);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (hi ? 0.3 : 0.55));
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.6);
    nz(t, 0.05, vol * 0.4, 'lowpass', 900, dest);
  }
  function seq(m, t0, e8, fn) { leadPlay(m, t0, e8, fn); }   // 主旋律

  // ---- リリロゼ華金「禁書庫の門番」：ホ短調・BPM200・華金のボス曲。ギターふうの刻みとスーパーソウ（このゲームのためのオリジナル曲） ----
  // 24小節：1〜4 前奏（ギターのギャロップとブラスの合図）／5〜12 Aメロ（チップチューンふうのリード）／13〜16 盛りあげ／17〜24 サビ（スーパーソウのリード）
  var GA_CH = { Em: [52, 55, 59], C: [48, 52, 55], D: [50, 54, 57], Bm: [47, 50, 54], Am: [45, 48, 52], B: [47, 51, 54], G: [43, 47, 50] };
  var GA_PR = ['Em', 'Em', 'C', 'D', 'Em', 'C', 'D', 'Bm', 'Em', 'C', 'Am', 'B', 'C', 'D', 'Bm', 'B', 'Em', 'C', 'G', 'D', 'Em', 'C', 'B', 'Em'];
  var GA_MEL = [
    null, null, null, null,
    [76, 2, 79, 1, 78, 1, 76, 2, 71, 2], [72, 2, 76, 2, 79, 3, 78, 1], [74, 1, 76, 1, 78, 2, 81, 2, 79, 1, 78, 1], [78, 4, 71, 2, 74, 2],
    [76, 2, 79, 1, 81, 1, 83, 2, 81, 1, 79, 1], [79, 2, 76, 2, 72, 2, 79, 2], [81, 1, 79, 1, 76, 1, 72, 1, 76, 2, 81, 2], [78, 4, 75, 2, 71, 2],
    [72, 2, 76, 2, 79, 2, 84, 2], [74, 2, 78, 2, 81, 2, 86, 2], [83, 2, 78, 2, 74, 2, 71, 2], [75, 2, 78, 2, 81, 2, 83, 2],
    [83, 3, 81, 1, 79, 2, 83, 2], [84, 3, 83, 1, 79, 2, 76, 2], [79, 2, 83, 2, 86, 3, 84, 1], [83, 2, 81, 2, 78, 4],
    [83, 3, 81, 1, 79, 2, 88, 2], [86, 2, 84, 2, 83, 2, 79, 2], [81, 1, 83, 1, 84, 2, 81, 2, 75, 2], [76, 6, 0, 2]
  ];
  var GALLOP = [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1];
  function gbarA(bar, t0, loop) {
    lOut(0.86);
    var e8 = bgm.e8, e16 = e8 / 2, cn = GA_PR[bar], ch = GA_CH[cn], r = ch[0] - 12, k;
    var intro = bar < 4, verse = bar >= 4 && bar < 12, build = bar >= 12 && bar < 16, chorus = bar >= 16;
    var bus = gtrBus(LO, 3400);
    // ドラム
    for (k = 0; k < 4; k++) hardKick(t0 + k * 2 * e8, 0.55, LO);
    if (chorus) for (k = 0; k < 4; k++) kick(t0 + (k * 2 + 1.5) * e8, 0.3, LO);   // サビはツーバスふう
    if (!intro || bar >= 2) { snare(t0 + 2 * e8, 0.16, LO); snare(t0 + 6 * e8, 0.16, LO); }
    for (k = 0; k < 4; k++) nz(t0 + (k * 2 + 1) * e8, 0.07, 0.05, 'highpass', 7500, LO);
    if (bar === 0 || bar === 4 || bar === 16 || bar === 20) nz(t0, 0.9, 0.09, 'highpass', 4500, LO);   // クラッシュ
    if (bar === 15 || bar === 3) for (k = 8; k < 16; k++) snare(t0 + k * e16, 0.05 + (k - 8) * 0.018, LO);
    // ギター：ギャロップの刻み（ブリッジミュート）と、小節のあたまのパワーコード
    if (!build) {
      for (k = 0; k < 16; k++) if (GALLOP[k] && k !== 0 && k !== 8) gtr(bus, t0 + k * e16, [r], e16 * 0.8, 0.22, true);
      [0, 8].forEach(function (s) { gtr(bus, t0 + s * e16, [r, r + 7], e16 * (chorus ? 3.5 : 1.6), 0.2, false); });
    } else {
      [0, 8].forEach(function (s) { gtr(bus, t0 + s * e16, [r, r + 7], e16 * 7.4, 0.2, false); });   // 盛りあげはのばす
    }
    // ベース（8分でうねる）
    for (k = 0; k < 8; k++) osc('sawtooth', t0 + k * e8, (k % 2 ? r + 12 : r), e8 * 0.8, 0.05, LO, { lp: 600, rel: 0.02 });
    // 前奏：ブラスの合図（タン・タン・ターン）
    if (intro) [[0, 1.5], [3, 1.5], [6, 2]].forEach(function (h) { ch.forEach(function (n) { saw3(t0 + h[0] * e8, n + 12, h[1] * e8 * 0.8, 0.011, LO, 2600, 0.01); }); });
    // メロディ
    var m = GA_MEL[bar]; if (!m) return;
    if (verse) seq(m, t0, e8, function (tt, n, d) { osc('square', tt, n, d * e8 * 0.88, 0.04, LO, { lp: 3400, rel: 0.04, vib: d >= 3 }); if (loop % 2 === 1) osc('sine', tt, n + 12, d * e8 * 0.6, 0.02, LO, { rel: 0.06 }); });
    if (build) seq(m, t0, e8, function (tt, n, d) { saw3(tt, n, d * e8 * 0.9, 0.018, LO, 3000); });
    if (chorus) {
      ch.forEach(function (n) { saw3(t0, n + 12, 8 * e8 * 0.97, 0.006, LO, 1600, 0.08); });   // うすいパッド
      seq(m, t0, e8, function (tt, n, d) { saw3(tt, n, d * e8 * 0.9, 0.026, LO, 4400); osc('square', tt, n - 12, d * e8 * 0.85, 0.016, LO, { lp: 2200, rel: 0.03 }); });
    }
  }

  // ---- リリロゼ戦国時代「書架に眠る軍記」：イ短調（都節ふう）・BPM184。本棚の奥で眠っていた古い軍記が目をさます、重めのラスボス曲（このゲームのためのオリジナル曲） ----
  // 24小節：1〜4 琴と太鼓だけ／5〜12 ギターの重い刻み＋琴の16分／13〜16 太鼓のたたみかけ／17〜24 サビ（尺八ふうの笛と琴で歌う）
  var GB_CH = { Am: [57, 60, 64], Bb: [58, 62, 65], Dm: [57, 62, 65], E: [56, 59, 64], F: [57, 60, 65], G: [55, 59, 62] };
  var GB_RT = { Am: 45, Bb: 46, Dm: 38, E: 40, F: 41, G: 43 };
  var GB_PR = ['Am', 'Am', 'Bb', 'E', 'Am', 'Bb', 'Am', 'Bb', 'Dm', 'Bb', 'E', 'E', 'F', 'G', 'Am', 'E', 'Am', 'F', 'G', 'Dm', 'Am', 'Bb', 'E', 'Am'];
  var GB_MEL = [
    [81, 1, 77, 1, 76, 2, 74, 1, 70, 1, 69, 2], [76, 1, 77, 1, 81, 2, 82, 2, 81, 2], [82, 1, 81, 1, 77, 1, 76, 1, 74, 2, 70, 2], [69, 2, 70, 2, 76, 4],
    [69, 2, 74, 2, 76, 3, 77, 1], [76, 2, 74, 1, 70, 1, 69, 4], [69, 2, 74, 2, 76, 2, 81, 2], [82, 3, 81, 1, 77, 4],
    [74, 2, 77, 2, 81, 3, 82, 1], [81, 2, 77, 1, 76, 1, 74, 4], [76, 2, 80, 2, 83, 2, 80, 2], [76, 6, 0, 2],
    [77, 2, 81, 2, 84, 4], [79, 2, 83, 2, 86, 4], [88, 3, 86, 1, 84, 2, 81, 2], [80, 2, 83, 2, 86, 2, 88, 2],
    [88, 3, 84, 1, 81, 2, 88, 2], [89, 3, 88, 1, 84, 2, 81, 2], [86, 2, 83, 2, 79, 2, 86, 2], [81, 2, 86, 2, 89, 3, 88, 1],
    [88, 3, 86, 1, 82, 2, 81, 2], [82, 2, 86, 2, 89, 2, 86, 2], [88, 2, 86, 1, 83, 1, 80, 2, 83, 2], [81, 6, 0, 2]
  ];
  var GB_ARP = [0, 1, 2, 1, 0, 2, 1, 2, 0, 1, 2, 1, 2, 1, 0, 1];
  function gbarB(bar, t0, loop) {
    lOut(0.74);
    var e8 = bgm.e8, e16 = e8 / 2, cn = GB_PR[bar], ch = GB_CH[cn], rt = GB_RT[cn], r = rt < 40 ? rt + 12 : rt, k;
    var intro = bar < 4, verse = bar >= 4 && bar < 12, build = bar >= 12 && bar < 16, chorus = bar >= 16;
    var bus = gtrBus(LO, 2600);
    // 太鼓とドラム
    if (intro) { taiko(t0, 0.5, LO); taiko(t0 + 3 * e8, 0.35, LO, true); taiko(t0 + 6 * e8, 0.45, LO); if (bar === 3) for (k = 0; k < 4; k++) taiko(t0 + (4 + k) * e8, 0.3 + k * 0.06, LO, true); }
    if (verse || chorus) {
      for (k = 0; k < 16; k++) if (k % 2 === 0 || chorus) (k % 4 === 0 ? hardKick : kick)(t0 + k * e16, k % 4 === 0 ? 0.55 : 0.28, LO);   // ツーバス（サビは16分）
      snare(t0 + 4 * e16, 0.17, LO); snare(t0 + 12 * e16, 0.17, LO);
      nz(t0 + 2 * e16, 0.05, 0.04, 'highpass', 8000, LO); nz(t0 + 10 * e16, 0.05, 0.04, 'highpass', 8000, LO);
      if (bar === 4 || bar === 16 || bar === 20) nz(t0, 1.0, 0.09, 'highpass', 4500, LO);
    }
    if (build) {
      var step = bar < 14 ? e8 : e16;
      for (k = 0; k * step < 8 * e8 - 1e-6; k++) taiko(t0 + k * step, 0.25 + (bar - 12) * 0.05 + k * 0.004, LO, k % 2 === 1);
      if (bar === 15) for (k = 8; k < 16; k++) snare(t0 + k * e16, 0.06 + (k - 8) * 0.02, LO);
    }
    // ギター：重い刻み（5〜12）、のばすパワーコード（盛りあげ）、サビは刻み＋リード
    if (verse || chorus) {
      for (k = 0; k < 16; k++) { var acc = k === 0 || k === 3 || k === 6 || k === 10; if (acc) gtr(bus, t0 + k * e16, [r - 12, r - 5], e16 * 2.6, 0.2, false); else if (k % 2 === 0 || k === 13) gtr(bus, t0 + k * e16, [r - 12], e16 * 0.75, 0.22, true); }
      osc('triangle', t0, r - 24, 8 * e8 * 0.95, 0.08, LO, { at: 0.01, rel: 0.05 });   // 低い支え
    }
    if (build) [0, 8].forEach(function (s) { gtr(bus, t0 + s * e16, [r - 12, r - 5], e16 * 7.4, 0.2, false); });
    // 琴：前奏はメロディ、5〜12は16分の分散和音で後ろを走る、サビは合いの手
    if (intro) seq(GB_MEL[bar], t0, e8, function (tt, n, d) { koto(tt, n, 0.09, LO, d >= 4 ? 1.4 : 0.9); if (loop % 2 === 1) koto(tt, n - 12, 0.04, LO, 0.6); });
    if (verse) for (k = 0; k < 16; k++) koto(t0 + k * e16, ch[GB_ARP[k]] + 12, k % 4 === 0 ? 0.04 : 0.026, LO, 0.35);
    if (chorus && bar % 2 === 1) [0, 1, 2, 3].forEach(function (i) { koto(t0 + (4 + i) * e8, ch[i % 3] + 24, 0.035, LO, 0.5); });
    // 主旋律：Aメロは三味線ふう（こもった矩形波）、盛りあげはスーパーソウ、サビは尺八ふうの笛と琴
    var m = GB_MEL[bar];
    if (verse) seq(m, t0, e8, function (tt, n, d) { osc('square', tt, n, d * e8 * 0.8, 0.042, LO, { lp: 2200, rel: 0.03, vib: d >= 3 }); koto(tt, n, 0.03, LO, 0.4); });
    if (build) seq(m, t0, e8, function (tt, n, d) { saw3(tt, n, d * e8 * 0.9, 0.02, LO, 3200); });
    if (chorus) {
      ch.forEach(function (n) { saw3(t0, n, 8 * e8 * 0.97, 0.006, LO, 1500, 0.1); });
      seq(m, t0, e8, function (tt, n, d) { shaku(tt, n - 12, d * e8 * 0.95, 0.1, LO); koto(tt, n, 0.04, LO, d >= 3 ? 1.0 : 0.6); });   // サビのメロディは尺八ふうの笛と琴（2026-12-26 朝、ひずんだギターのリードから変えた）
    }
  }

  // ---- どりちゅみ戦国時代「雲上の夢見城」：ニ長調（民謡の音階ふう）・BPM190。雲の上の夢のお城で、裏ボスが待っている。オルゴールとベルのきらきらから、和風のメロディとロックが駆けこんでくる（このゲームのためのオリジナル曲） ----
  // 24小節：1〜4 オルゴールとベルだけ（雲とお月さま）／5〜12 ロックが入る（琴のメロディ）／13〜16 太鼓とスーパーソウで盛りあげ／17〜24 サビ（夜空の下の裏ボス戦。後半は前奏のメロディがはげしくなってもどる）
  var GC_CH = { D: [62, 66, 69], Bm: [59, 62, 66], G: [59, 62, 67], A: [61, 64, 69], Em: [59, 64, 67] };
  var GC_RT = { D: 38, Bm: 35, G: 43, A: 45, Em: 40 };
  var GC_PR = ['D', 'D', 'Bm', 'A', 'D', 'Bm', 'G', 'A', 'D', 'Bm', 'Em', 'A', 'G', 'A', 'Bm', 'A', 'D', 'A', 'Bm', 'G', 'D', 'D', 'Bm', 'A'];
  var GC_MEL = [
    [86, 1, 83, 1, 81, 2, 79, 1, 76, 1, 74, 2], [76, 1, 79, 1, 81, 2, 83, 2, 81, 2], [83, 1, 86, 1, 88, 2, 86, 1, 83, 1, 81, 2], [79, 2, 81, 2, 76, 4],
    [74, 2, 76, 2, 79, 2, 81, 2], [83, 3, 81, 1, 79, 4], [79, 2, 81, 2, 83, 2, 86, 2], [88, 3, 86, 1, 81, 4],
    [74, 2, 79, 2, 81, 3, 83, 1], [86, 2, 83, 1, 81, 1, 79, 4], [76, 2, 79, 2, 81, 2, 79, 2], [76, 6, 0, 2],
    [79, 2, 83, 2, 86, 4], [81, 2, 85, 2, 88, 4], [83, 2, 86, 2, 90, 4], [88, 2, 85, 2, 81, 2, 88, 2],
    [86, 3, 88, 1, 90, 2, 86, 2], [88, 3, 86, 1, 81, 2, 85, 2], [86, 2, 83, 2, 90, 2, 88, 2], [86, 3, 83, 1, 79, 4],
    null, null, null, null   // サビの後半（21〜24小節）は、前奏のあまいメロディがはげしい中にもどってくる
  ];
  for (var gci = 0; gci < 4; gci++) GC_MEL[20 + gci] = GC_MEL[gci];
  function gbarC(bar, t0, loop) {
    dOut(0.85);
    var e8 = bgm.e8, e16 = e8 / 2, cn = GC_PR[bar], ch = GC_CH[cn], rt = GC_RT[cn], r = rt + 12, k;
    var intro = bar < 4, verse = bar >= 4 && bar < 12, build = bar >= 12 && bar < 16, chorus = bar >= 16;
    var bus = gtrBus(DO, 3000);
    // 前奏：オルゴールとベルのきらきら、うすいパッド（雲の上）
    if (intro) {
      pad(t0, ch, 8 * e8 * 0.98, 0.014);
      for (k = 0; k < 8; k++) mbox(t0 + k * e8, ch[[0, 1, 2, 1][k % 4]] + 24, k % 4 === 0 ? 0.03 : 0.02);
      seq(GC_MEL[bar], t0, e8, function (tt, n, d) { bell(tt, n, 0.06); mbox(tt, n - 12, 0.035); });
      if (bar === 3) for (k = 0; k < 4; k++) taiko(t0 + (4 + k) * e8, 0.25 + k * 0.08, DO, true);
      return;
    }
    // ドラムと太鼓
    for (k = 0; k < 4; k++) hardKick(t0 + k * 2 * e8, verse ? 0.5 : 0.58, DO);
    if (chorus) for (k = 0; k < 4; k++) kick(t0 + (k * 2 + 1.5) * e8, 0.26, DO);
    if (!build || bar >= 14) { snare(t0 + 2 * e8, 0.15, DO); snare(t0 + 6 * e8, 0.15, DO); }
    for (k = 0; k < 4; k++) nz(t0 + (k * 2 + 1) * e8, 0.06, 0.05, 'highpass', 8000, DO);
    if (bar === 4 || bar === 16 || bar === 20) nz(t0, 1.0, 0.09, 'highpass', 4800, DO);
    if (bar % 2 === 1 || build) taiko(t0 + 7 * e8, 0.3, DO, true);
    if (build) { for (k = 0; k < 4; k++) taiko(t0 + k * 2 * e8, 0.35, DO); if (bar === 15) for (k = 8; k < 16; k++) snare(t0 + k * e16, 0.05 + (k - 8) * 0.018, DO); }
    // ギター：8分の刻み（あかるめ）と2拍ごとのパワーコード
    if (verse || chorus) {
      for (k = 0; k < 8; k++) if (k % 4) gtr(bus, t0 + k * e8, [r - 12], e8 * 0.6, 0.18, true);
      [0, 4].forEach(function (s) { gtr(bus, t0 + s * e8, [r - 12, r - 5], e8 * (chorus ? 3.6 : 1.2), 0.17, false); });
      osc('sawtooth', t0, rt, 8 * e8 * 0.9, 0.04, DO, { lp: 500, rel: 0.05 });
    }
    if (build) ch.forEach(function (n) { saw3(t0, n, 8 * e8 * 0.98, 0.012 + (bar - 12) * 0.002, DO, 1600 + (bar - 12) * 600, 0.15); });
    // きらきら：5〜12は琴の16分、サビはベルの合いの手
    if (verse) for (k = 0; k < 16; k += 2) koto(t0 + k * e16, ch[[0, 1, 2, 1, 2, 0, 1, 2][k / 2]] + 12, 0.032, DO, 0.4);
    if (chorus) for (k = 1; k < 8; k += 2) bell(t0 + k * e8, ch[(k >> 1) % 3] + 24, 0.025);
    // メロディ
    var m = GC_MEL[bar];
    if (verse) seq(m, t0, e8, function (tt, n, d) { koto(tt, n, 0.085, DO, d >= 3 ? 1.2 : 0.7); osc('sine', tt, n, d * e8 * 0.85, 0.035, DO, { at: 0.02, rel: 0.08, vib: d >= 3 }); });
    if (build) seq(m, t0, e8, function (tt, n, d) { saw3(tt, n, d * e8 * 0.9, 0.02, DO, 3000); bell(tt, n + 12, 0.02); });
    if (chorus) {
      ch.forEach(function (n) { saw3(t0, n, 8 * e8 * 0.97, 0.007, DO, 1800, 0.1); });
      seq(m, t0, e8, function (tt, n, d) { saw3(tt, n, d * e8 * 0.9, 0.027, DO, 4500); osc('sine', tt, n + 12, d * e8 * 0.7, 0.025, DO, { rel: 0.06 }); koto(tt, n - 12, 0.03, DO, 0.5); });
    }
  }

  // ---- タイトル画面の曲（お店ごとに1曲。ゲーム中より小さめの音で、長く流れても疲れないループ） ----
  // リリロゼ「開店前の書架」：ヘ長調・BPM96・スイング。エレピふうのピアノとウッドベース、ブラシ。16小節
  var LO = null, lNode = null;
  function lOut(v) { if (!lNode) { lNode = ac.createGain(); lNode.connect(bgmGain); } lNode.gain.value = v; LO = lNode; }
  function epiano(t, n, dur, vol) {
    osc('sine', t, n, dur, vol, LO, { at: 0.006, rel: 0.35, sus: 0.55 });
    osc('sine', t, n + 12, Math.min(dur, 0.18), vol * 0.28, LO, { at: 0.003, rel: 0.25, sus: 0.4 });
    osc('triangle', t, n, Math.min(dur, 0.3), vol * 0.35, LO, { at: 0.004, rel: 0.2, sus: 0.5, lp: 2400 });
  }
  function upright(t, n, dur, vol) {
    osc('triangle', t, n, dur, vol, LO, { at: 0.006, rel: 0.12, sus: 0.45, lp: 700 });
    osc('sine', t, n + 12, 0.05, vol * 0.25, LO, { at: 0.002, rel: 0.06, sus: 0.3 });   // 弦をはじく音
  }
  function brush(t, vol) { nz(t, 0.16, vol, 'bandpass', 3200, LO); }
  var T1_CH = { F: [57, 60, 64, 67], Dm: [53, 57, 60, 64], Gm: [53, 57, 58, 62], C7: [52, 57, 58, 62], Am: [55, 60, 64, 67], D7: [54, 57, 60, 64], F7: [57, 60, 63, 67], Bb: [57, 62, 65, 69], Bbm: [55, 58, 61, 65] };
  var T1_RT = { F: 41, Dm: 38, Gm: 43, C7: 36, Am: 45, D7: 38, F7: 41, Bb: 46, Bbm: 46 };
  var T1_PR = [['F'], ['Dm'], ['Gm'], ['C7'], ['Am'], ['D7'], ['Gm'], ['C7'], ['F'], ['F7'], ['Bb'], ['Bbm'], ['Am'], ['D7'], ['Gm', 'C7'], ['F', 'C7']];
  var T1_MEL = [
    [69, 3, 72, 1, 76, 2, 74, 2], [72, 3, 69, 1, 65, 4], [70, 2, 74, 2, 77, 2, 76, 1, 74, 1], [72, 4, 0, 2, 67, 1, 69, 1],
    [72, 3, 76, 1, 79, 2, 76, 2], [78, 3, 74, 1, 72, 2, 69, 2], [70, 2, 72, 1, 74, 1, 77, 2, 74, 2], [76, 6, 0, 2],
    [81, 3, 79, 1, 76, 2, 72, 2], [75, 3, 72, 1, 69, 2, 67, 2], [74, 2, 77, 2, 81, 3, 79, 1], [77, 4, 73, 2, 70, 2],
    [72, 3, 76, 1, 79, 2, 77, 1, 76, 1], [78, 2, 81, 2, 78, 2, 74, 2], [74, 2, 70, 2, 76, 2, 72, 2], [77, 4, 0, 2, 72, 1, 74, 1]
  ];
  function tbar1(bar, t0, loop) {
    lOut(1.2);
    var e8 = bgm.e8, sw = e8 * 0.32, pr = T1_PR[bar], nx = T1_PR[(bar + 1) % 16][0];
    // ウォーキングベース（4分）：根音 → 3度か5度 → 5度 → 次の根音へ半音で寄る
    var r1 = T1_RT[pr[0]], r2 = T1_RT[pr[pr.length - 1]], rn = T1_RT[nx], minor = /m/.test(pr[0]) && pr[0] !== 'Bbm' ? 3 : 4;
    var walk = pr.length > 1 ? [r1, r1 + 7, r2, rn + (rn > r2 ? -1 : 1)] : [r1, r1 + minor, r1 + 7, rn + (rn > r1 + 7 ? -1 : 1)];
    walk.forEach(function (n, q) { upright(t0 + q * 2 * e8, n, e8 * 1.7, q === 0 ? 0.2 : 0.16); });
    // ピアノのコード（チャールストン：1拍目と2拍目のうら。ときどき4拍目のうらも）
    pr.forEach(function (cn, i) {
      var st = t0 + i * 4 * e8;
      T1_CH[cn].forEach(function (n) { epiano(st, n, e8 * 0.9, 0.022); epiano(st + 3 * e8 + sw, n, e8 * 1.4, 0.018); });
    });
    if (pr.length === 1 && bar % 4 === 1) T1_CH[pr[0]].forEach(function (n) { epiano(t0 + 7 * e8 + sw, n, e8 * 0.8, 0.014); });
    // ブラシ（2拍目と4拍目）とライドの刻み
    brush(t0 + 2 * e8, 0.05); brush(t0 + 6 * e8, 0.05);
    for (var k = 0; k < 8; k++) if (k % 2 === 0 || k === 3 || k === 7) nz(t0 + k * e8 + (k % 2 ? sw : 0), 0.05, k % 2 ? 0.012 : 0.018, 'highpass', 7000, LO);
    // メロディ（うらの8分ははねる）。2周目はビブラフォンふうの音を1オクターブ上に重ねる
    var tt = 0, m = T1_MEL[bar];
    for (var i = 0; i < m.length; i += 2) {
      var n = m[i], d = m[i + 1], at = t0 + tt * e8 + (tt % 2 === 1 ? sw : 0);
      if (n) { epiano(at, n, d * e8 * 0.92, 0.06); if (loop % 2 === 1) osc('sine', at, n + 12, d * e8 * 0.6, 0.014, LO, { at: 0.004, rel: 0.4, sus: 0.5, vib: d >= 3 }); }
      tt += d;
    }
  }
  // どりちゅみ「ゆめのいりぐち」：変ホ長調・BPM80。オルゴールとベル、うすいパッド。16小節
  var T2_CH = { Eb: [55, 58, 63], Cm: [55, 60, 63], Ab: [56, 60, 63], Bb: [53, 58, 62], Gm: [55, 58, 62], Fm: [56, 60, 65] };
  var T2_RT = { Eb: 39, Cm: 36, Ab: 44, Bb: 46, Gm: 43, Fm: 41 };
  var T2_PR = [['Eb'], ['Cm'], ['Ab'], ['Bb'], ['Eb'], ['Gm'], ['Ab'], ['Bb'], ['Cm'], ['Gm'], ['Ab'], ['Eb'], ['Fm'], ['Bb'], ['Eb'], ['Ab', 'Bb']];
  var T2_MEL = [
    [79, 3, 82, 1, 87, 4], [84, 3, 82, 1, 79, 4], [80, 2, 84, 2, 87, 2, 84, 2], [82, 6, 0, 2],
    [79, 3, 82, 1, 87, 2, 89, 2], [86, 3, 82, 1, 79, 4], [84, 2, 87, 2, 92, 2, 89, 2], [87, 4, 86, 4],
    [84, 3, 87, 1, 91, 4], [89, 2, 86, 2, 82, 4], [84, 2, 80, 2, 84, 2, 87, 2], [82, 6, 0, 2],
    [80, 3, 84, 1, 89, 4], [86, 2, 87, 2, 89, 2, 86, 2], [87, 6, 82, 2], [84, 4, 86, 4]
  ];
  function tbar2(bar, t0, loop) {
    dOut(2.6);
    var e8 = bgm.e8, pr = T2_PR[bar];
    pr.forEach(function (cn, i) {
      var half = pr.length > 1, st = t0 + i * 4 * e8, ch = T2_CH[cn];
      pad(st, ch, (half ? 4 : 8) * e8 * 0.98, 0.012);
      osc('triangle', st, T2_RT[cn] + 12, (half ? 3.5 : 6) * e8, 0.07, DO, { at: 0.02, rel: 0.4, sus: 0.6 });   // やわらかい低い音
      for (var k = 0; k < (half ? 4 : 8); k++) mbox(st + k * e8, ch[[0, 1, 2, 1][k % 4]] + 24 + (k >= 4 ? 0 : 0), k % 4 === 0 ? 0.026 : 0.018);   // オルゴールのぽろぽろ
    });
    mel(T2_MEL[bar], t0, e8, function (tt, n, d) { bell(tt, n, 0.05); mbox(tt, n - 12, 0.04); if (d >= 4) bell(tt + 2 * e8, n, 0.022); });
    if (loop % 2 === 1 && bar % 2 === 1) bell(t0 + 7 * e8, T2_CH[pr[pr.length - 1]][2] + 36, 0.012);   // 2周目は高いところで小さな鈴
  }
  var TITLE_LILLY = { name: '開店前の書架', base: 96, max: 96, play: tbar1, title: true };
  var TITLE_DREAMY = { name: 'ゆめのいりぐち', base: 80, max: 80, play: tbar2, title: true };
  DREAMY_TRACKS.push({ name: '雲上の夢見城', base: 190, max: 214, play: gbarC, bars: 24, note: '戦国時代だけ' });   // 5曲目：戦国時代だけ（2026-12-26）
  DREAMY_TRACKS.push(TITLE_DREAMY);

  // ---- 曲えらび（モードごとに使う曲の中から毎回ランダム） ----
  // base は曲本来のテンポ。モードやラスト20秒の「いそぎ」は、1曲目のテンポにあわせた倍率でみんなに効く
  var TRACKS = TD.T && TD.T.ui === 'dreamy' ? DREAMY_TRACKS : [
    { name: 'リリロゼ・オーダー', base: 136, max: 170, play: bar1, note: '平日' },
    { name: 'きらきら☆カウンター', base: 172, max: 200, play: bar2, note: '平日・華金' },
    { name: 'ローズ・オーバードライブ', base: 192, max: 216, play: bar3, note: '平日・華金・戦国時代' },
    { name: '書架のトッカータ', base: 200, max: 224, play: bar4, bars: 24, note: 'サウンドテストだけ' },   // 2026-12-26 からゲームでは流さない
    { name: '禁書庫の門番', base: 200, max: 224, play: gbarA, bars: 24, note: '華金・戦国時代' },   // 2026-12-26 書架のトッカータのかわり
    { name: '書架に眠る軍記', base: 184, max: 208, play: gbarB, bars: 24, note: '戦国時代だけ' },
    TITLE_LILLY   // いちばん最後：タイトル画面
  ];
  // モードごとの曲（この中から毎回ランダム）。番号は上の並び
  var POOLS = TD.T && TD.T.ui === 'dreamy' ? { easy: [0, 1, 2], busy: [1, 2, 3], sengoku: [3, 4, 2] } : { easy: [0, 1, 2], busy: [1, 2, 4], sengoku: [4, 5, 2] };
  A.pools = POOLS;
  // 中国ふうの主旋律の大きさ（曲ごと）。伴奏の厚さにうもれないよう、ゆめみるカウンターのバランスを基準に、ギターやスーパーソウの厚いリリロゼの曲は少し前に
  var CHINA_MUL = { 'リリロゼ・オーダー': 1.5, 'きらきら☆カウンター': 1.65, 'ローズ・オーバードライブ': 1.75, '書架のトッカータ': 1.45, '禁書庫の門番': 2, '書架に眠る軍記': 1.7,
    'ゆめみるカウンター': 1, 'ふわふわリボン': 1.4, 'きらきら☆スリープ': 1.05, 'ドリーム・アンセム': 1.25, '雲上の夢見城': 1.2 };
  TRACKS.forEach(function (t) { t.cv = CHINA_MUL[t.name] || 1; });
  var BASE_BPM = 136;
  var bgm = { on: false, timer: null, next: 0, step: 0, loop: 0, track: 0, factor: 1, e8: 60 / BASE_BPM / 2 };
  function setE8() { var tr = TRACKS[bgm.track]; bgm.e8 = 60 / Math.min(tr.max, tr.base * bgm.factor) / 2; }

  function pump() {
    if (!bgm.on || !ac) return;
    var now = ac.currentTime;
    while (bgm.next < now + 0.5) {
      if (bgm.next < now - 0.2) bgm.next = now + 0.05;
      TRACKS[bgm.track].play(bgm.step, bgm.next, bgm.loop);
      bgm.next += 8 * bgm.e8;
      bgm.step++;
      if (bgm.step >= (TRACKS[bgm.track].bars || 16)) { bgm.step = 0; bgm.loop++; }
    }
  }
  // pool：このモードで使う曲の番号（なければ平日の3曲）
  A.bgmStart = function (fromTop, pool, vol) {
    var c = A.ctx(); if (!c) return;
    if (bgm.on && !fromTop) return;
    if (bgm.on) { clearInterval(bgm.timer); }
    if (typeof pool === 'string') pool = POOLS[pool];
    pool = pool || POOLS.easy;
    if (fromTop || bgm.track == null) bgm.track = pool[Math.floor(Math.random() * pool.length)];
    setE8();
    chinaSet(false, true); chinaReady = false; chinaFrom = -1;   // 曲が変わったら、ふだんの音色から
    bgm.on = true; bgm.next = c.currentTime + 0.12; bgm.step = 0; bgm.loop = 0;
    bgmGain.gain.cancelScheduledValues(c.currentTime);
    bgmGain.gain.setTargetAtTime(vol || 0.8, c.currentTime, 0.2);
    pump();
    bgm.timer = setInterval(pump, 100);
  };
  A.bgmStop = function () {
    if (!ac || !bgm.on) return;
    bgm.on = false; clearInterval(bgm.timer); bgm.timer = null;
    chinaSet(false, false); chinaReady = false; chinaFrom = -1;
    bgmGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.15);
  };
  A.bgmOn = function () { return bgm.on; };
  // タイトル画面の曲（お店ごとに1曲）。音を消しているとき・まだ画面に触れていないとき（自動再生の制限）は鳴らさない
  var TITLE_IDX = TRACKS.length - 1, TITLE_VOL = 0.5;
  A.titleOn = function () { return bgm.on && bgm.track === TITLE_IDX; };
  A.titleStart = function () {
    if (muted || !ac || A.testing || A.titleOn()) return;
    A.bgmTempo(BASE_BPM); A.bgmStart(true, [TITLE_IDX], TITLE_VOL);
  };
  A.titleTrack = function () { return TITLE_IDX; };
  // 1曲目のテンポで指定（ほかの曲は同じ倍率でかわる）
  A.bgmTempo = function (bpm) { bgm.factor = bpm / BASE_BPM; setE8(); };
  A.bgmName = function () { return TRACKS[bgm.track].name; };
  A._tracks = TRACKS; A._bgm = bgm; // テスト用
  A._bgmGainSet = function (v) { if (bgmGain) bgmGain.gain.value = v; };   // テスト用（曲の書き出し）


  // ---- 天和のジングル（いわゆる「オリエンタル・リフ」をメロディに。ニ調・BPM190（2026-12-26 168→190）・4小節。銅鑼・木魚・琴ふうの合いの手つき） ----
  function gong(t, vol) {
    [[38, 1], [38.6, 0.5], [45.3, 0.45], [50.9, 0.3], [57.2, 0.22], [61.7, 0.12]].forEach(function (p, i) {
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(freq(p[0]) * 1.02, t); o.frequency.exponentialRampToValueAtTime(freq(p[0]), t + 0.4);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * p[1], t + 0.02 + i * 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6 - i * 0.2);
      o.connect(g); g.connect(jgGain); o.start(t); o.stop(t + 2.7);
    });
    nz(t, 0.9, vol * 0.35, 'bandpass', 900, jgGain);
    nz(t, 0.06, vol * 0.5, 'lowpass', 400, jgGain);
  }
  function woodblock(t, hi) { var o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = hi ? 1250 : 880; g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); o.connect(g); g.connect(jgGain); o.start(t); o.stop(t + 0.09); }
  var jgGain = null;
  A.tenhoJingle = function () {
    if (!ac || muted) return 0;
    if (!jgGain) { jgGain = ac.createGain(); jgGain.gain.value = 0.75; jgGain.connect(master); }
    var e8 = 60 / 190 / 2, t0 = ac.currentTime + 0.05, bar = 8 * e8, D5 = 74, C5 = 72, A4 = 69, E5 = 76, G5 = 79, A5 = 81, C6 = 84, D6 = 86;
    // メロディ（8分を1として長さ）
    var mel = [
      [D5, 1, D5, 1, D5, 1, D5, 1, C5, 2, C5, 2],
      [A4, 2, A4, 2, C5, 4],
      [A4, 0.5, C5, 0.5, D5, 0.5, E5, 0.5, G5, 0.5, A5, 0.5, C6, 0.5, D6, 0.5, C6, 1, A5, 1, G5, 2],
      [D5, 1, D5, 1, D5, 1, D5, 1, A4, 1, C5, 1, D5, 2]
    ];
    mel.forEach(function (m, b) {
      var tt = t0 + b * bar;
      for (var i = 0; i < m.length; i += 2) {
        var n = m[i], d = m[i + 1] * e8, run = b === 2 && m[i + 1] < 1;
        if (run) pluck(tt, n, 0.09, jgGain);
        else {
          osc('square', tt, n, d * 0.88, 0.07, jgGain, { lp: 2400, rel: 0.05, vib: d >= 2 * e8 });
          osc('sine', tt, n + 12, d * 0.6, 0.035, jgGain, { rel: 0.08 });
          pluck(tt, n, 0.05, jgGain);
        }
        tt += d;
      }
      for (var q = 0; q < 4; q++) woodblock(t0 + b * bar + q * 2 * e8, q % 2);   // ポク・ポク
      osc('triangle', t0 + b * bar, 50, bar * 0.95, 0.12, jgGain, { rel: 0.1 });   // ニ・イの低い持続音
      osc('triangle', t0 + b * bar, 57, bar * 0.95, 0.07, jgGain, { rel: 0.1 });
    });
    gong(t0, 0.5);
    var tEnd = t0 + 3 * bar + 6 * e8;
    gong(tEnd, 0.45);
    [62, 69, 74].forEach(function (n) { osc('triangle', tEnd, n, 1.4, 0.06, jgGain, { rel: 0.6 }); });
    // 鳴っているあいだはBGMを小さく、終わったら戻す
    bgmGain.gain.cancelScheduledValues(ac.currentTime);
    bgmGain.gain.setTargetAtTime(0.06, ac.currentTime, 0.05);
    var len = tEnd + 1.6 - ac.currentTime;
    setTimeout(function () { if (bgm.on && ac) bgmGain.gain.setTargetAtTime(0.8, ac.currentTime, 0.3); }, len * 1000);
    return len;
  };

  // ---- 効果音 ----
  function sweep(type, f0, f1, t0, dur, vol) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    g.gain.setValueAtTime(vol, t0 + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(sfxGain); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  // そそぐ音（おしているあいだ鳴りつづける）
  var pourSrc = null, pourG = null;
  A.pour = function (on, kind) {
    if (!ac) return;
    if (on && !pourSrc && !muted) {
      var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = getNoise(); s.loop = true;
      f.type = 'bandpass'; f.frequency.value = kind === 'kibble' ? 2600 : (kind === 'champ' ? 1700 : 900); f.Q.value = kind === 'kibble' ? 3 : 0.8;
      g.gain.setValueAtTime(0.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(kind === 'kibble' ? 0.09 : 0.12, ac.currentTime + 0.05);
      s.connect(f); f.connect(g); g.connect(sfxGain); s.start();
      pourSrc = s; pourG = g;
      if (kind === 'kibble') {
        var l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 18; lg.gain.value = 0.06; l.connect(lg); lg.connect(g.gain); l.start(); s._l = l;
      }
    } else if (!on && pourSrc) {
      var ps = pourSrc, pg = pourG; pourSrc = null; pourG = null;
      pg.gain.setTargetAtTime(0.0001, ac.currentTime, 0.03);
      setTimeout(function () { try { ps.stop(); if (ps._l) ps._l.stop(); } catch (e) {} }, 150);
    }
  };
  // ===== 犬の鳴き声（アニメふう）。録音素材なし：試聴ファイル（bark.py）と同じ計算で、最初に一度だけ作っておく =====
  var BARK_SR = 22050, barkBuf = {}, barkQ = null, barkVol = 0.22;   // ほかの効果音（大成功の音など）とそろえた大きさ
  function barkRand(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function barkVoice(dur, f0, F1, F2, amp, br, tilt, F3, vib, rnd) {
    var SR = BARK_SR, n = Math.floor(SR * dur), k, i;
    function cur(pts) {   // 折れ線を n 点に（6ms の移動平均でならす）
      var raw = new Float32Array(n), w = Math.max(3, Math.floor(SR * 0.006)) | 1, h = w >> 1, o = new Float32Array(n), j = 0;
      for (i = 0; i < n; i++) { var x = n > 1 ? i / (n - 1) : 0; while (j < pts.length - 2 && x > pts[j + 1][0]) j++; var a = pts[j], b = pts[j + 1]; raw[i] = a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); }
      var P = new Float64Array(n + 1); for (i = 0; i < n; i++) P[i + 1] = P[i] + raw[i];   // 累積和で（端は端の値をのばす）
      for (i = 0; i < n; i++) { var lo = i - h, hi = i + h, q = 0; if (lo < 0) { q += -lo * raw[0]; lo = 0; } if (hi > n - 1) { q += (hi - n + 1) * raw[n - 1]; hi = n - 1; } o[i] = (q + P[hi + 1] - P[lo]) / w; }
      return o;
    }
    var f = cur(f0), a = cur(amp), f1 = cur(F1), f2 = cur(F2), y = new Float32Array(n), ph = 0, mx = 0, pw = [0];
    for (k = 1; k < 30; k++) pw.push(Math.pow(k, -tilt));
    for (i = 0; i < n; i++) {
      var fi = f[i] * (1 + vib * Math.sin(2 * Math.PI * 13 * i / SR)); ph += 2 * Math.PI * fi / SR;
      var v = 0, F1i = f1[i], F2i = f2[i];
      for (k = 1; k < 30; k++) {
        var hh = k * fi; if (hh >= 11000) break;
        var e1 = (hh - F1i) / (170 + F1i * 0.1), e2 = (hh - F2i) / (230 + F2i * 0.08), e3 = (hh - F3) / 500;
        v += (1 / (1 + e1 * e1) + 0.75 / (1 + e2 * e2) + 0.22 / (1 + e3 * e3) + 0.02) * pw[k] * Math.sin(ph * k + k * k * 0.3);
      }
      y[i] = v; mx = Math.max(mx, Math.abs(v));
    }
    var nz = new Float32Array(n);
    for (i = 0; i < n; i++) { var u1 = Math.max(1e-9, rnd()), u2 = rnd(); nz[i] = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); }
    for (i = 0; i < n; i++) { var m9 = 0; for (k = -4; k <= 4; k++) { var ii = i + k; if (ii >= 0 && ii < n) m9 += nz[ii]; } y[i] = (y[i] / mx + br * (nz[i] - m9 / 9) * 0.5) * a[i]; }
    return y;
  }
  function barkOut(parts) {   // つなげて、やわらかく頭打ち、低い所のずれを取る
    var SR = BARK_SR, len = Math.floor(SR * 0.005) + Math.floor(SR * 0.12), i, k;
    parts.forEach(function (p) { len += p.length; });
    var y = new Float32Array(len), o = Math.floor(SR * 0.005), mx = 0;
    parts.forEach(function (p) { y.set(p, o); o += p.length; });
    for (i = 0; i < len; i++) mx = Math.max(mx, Math.abs(y[i]));
    for (i = 0; i < len; i++) y[i] = Math.tanh(1.3 * y[i] / mx) * 0.75;
    // ハニング窓の移動平均を引く（窓 = 0.5 − 0.5cos なので、累積和3本で計算できる）
    var w = Math.floor(SR * 0.012) | 1, h = w >> 1, th = 2 * Math.PI / (w - 1), hs = 0, z = new Float32Array(len);
    for (k = 0; k < w; k++) hs += 0.5 - 0.5 * Math.cos(th * k);
    var PB = new Float64Array(len + 1), PC = new Float64Array(len + 1), PS = new Float64Array(len + 1);
    for (i = 0; i < len; i++) { PB[i + 1] = PB[i] + y[i]; PC[i + 1] = PC[i] + y[i] * Math.cos(th * i); PS[i + 1] = PS[i] + y[i] * Math.sin(th * i); }
    mx = 0;
    for (i = 0; i < len; i++) {
      var lo = Math.max(0, i - h), hi = Math.min(len - 1, i - h + w - 1), ph2 = th * (h - i);
      var q = 0.5 * (PB[hi + 1] - PB[lo]) - 0.5 * (Math.cos(ph2) * (PC[hi + 1] - PC[lo]) - Math.sin(ph2) * (PS[hi + 1] - PS[lo]));
      z[i] = y[i] - q / hs; mx = Math.max(mx, Math.abs(z[i]));
    }
    for (i = 0; i < len; i++) z[i] = z[i] / mx * 0.75;
    return z;
  }
  function barkSil(sec) { return new Float32Array(Math.floor(BARK_SR * sec)); }
  var BARK_A = [[0, 0], [0.05, 0.9], [0.2, 1], [0.55, 0.8], [1, 0]];
  function bAn(r, p, d) { p = p || 1; return barkVoice(d || 0.17, [[0, 560 * p], [0.22, 880 * p], [0.5, 800 * p], [1, 470 * p]], [[0, 700], [0.2, 1250], [0.6, 1150], [1, 450]], [[0, 1500], [0.25, 2100], [1, 1500]], BARK_A, 0.05, 1.1, 4200, 0, r); }
  function bWan(r) { return barkVoice(0.22, [[0, 330], [0.3, 560], [0.55, 520], [1, 300]], [[0, 380], [0.3, 1050], [0.65, 900], [1, 330]], [[0, 750], [0.35, 1650], [1, 1250]], [[0, 0], [0.12, 0.6], [0.3, 1], [0.65, 0.7], [1, 0]], 0.07, 1.1, 4200, 0, r); }
  function bKyan(r) { return barkVoice(0.15, [[0, 900], [0.15, 1250], [0.5, 1080], [1, 640]], [[0, 600], [0.2, 1350], [1, 700]], [[0, 3000], [0.3, 2300], [1, 1800]], [[0, 0], [0.04, 1], [0.4, 0.8], [1, 0]], 0.09, 1.1, 4200, 0, r); }
  function bKuun(r) { return barkVoice(0.5, [[0, 620], [0.35, 980], [0.7, 900], [1, 560]], [[0, 500], [0.4, 750], [1, 450]], [[0, 1100], [0.4, 1300], [1, 1000]], [[0, 0], [0.15, 0.6], [0.45, 1], [0.8, 0.5], [1, 0]], 0.02, 1.9, 4200, 0.012, r); }
  // 番号は試聴ファイルと同じ：1 アンッ、2 アンアンッ、3 ワンッ、4 キャンッ、5 クゥーン
  var BARK_MAKE = {
    1: function (r) { return [bAn(r)]; },
    2: function (r) { return [bAn(r, 1.0, 0.13), barkSil(0.05), bAn(r, 1.12, 0.17)]; },
    3: function (r) { return [bWan(r)]; },
    4: function (r) { return [bKyan(r)]; },
    5: function (r) { return [bKuun(r)]; }
  };
  function barkMake(n) {
    if (barkBuf[n] || !ac) return barkBuf[n];
    var z = barkOut(BARK_MAKE[n](barkRand(7 + n * 101))), b = ac.createBuffer(1, z.length, BARK_SR);
    b.getChannelData(0).set(z); barkBuf[n] = b; return b;
  }
  A._barkData = function (n) { return barkOut(BARK_MAKE[n](barkRand(7 + n * 101))); };   // テスト用
  // 1つずつ間をあけて作る（ゲーム中に重くならないように）
  function barkPrep() {
    if (barkQ || !ac) return;
    barkQ = [1, 2, 3, 4, 5];
    (function next() { var n = barkQ.shift(); if (n == null) return; barkMake(n); setTimeout(next, 30); })();
  }
  A.bark = function (n, delay) {
    if (!ac || muted || !BARK_MAKE[n]) return;
    var b = barkMake(n), src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = b; g.gain.value = barkVol; src.connect(g); g.connect(sfxGain);
    src.start(ac.currentTime + (delay || 0));
  };
  A.barkPrep = barkPrep;
  A.sfx = function (name, arg) {
    if (!ac || muted) return;
    var t = ac.currentTime;
    switch (name) {
      case 'bell': // からんころん
        [88, 84, 91, 86].forEach(function (n, i) { osc('sine', t + i * 0.09, n, 0.25, 0.06, sfxGain, { rel: 0.3 }); });
        break;
      case 'select': pluck(t, 79, 0.07, sfxGain); pluck(t + 0.05, 86, 0.06, sfxGain); break;
      case 'tap': pluck(t, 84 + (arg || 0), 0.07, sfxGain); break;
      case 'clink': // グラスのチン
        osc('sine', t, 100, 0.15, 0.07, sfxGain, { rel: 0.4 }); osc('sine', t, 107, 0.1, 0.04, sfxGain, { rel: 0.3 });
        break;
      case 'chin': // 電子レンジのチン！
        osc('sine', t, 98, 0.5, 0.08, sfxGain, { rel: 0.7 }); osc('sine', t, 105, 0.35, 0.04, sfxGain, { rel: 0.5 }); osc('sine', t + 0.01, 110, 0.2, 0.02, sfxGain, { rel: 0.3 });
        break;
      case 'spoon': nz(t, 0.08, 0.12, 'bandpass', 3000, sfxGain); pluck(t + 0.04, 76, 0.05, sfxGain); break;
      case 'pop': // ポン！
        sweep('sine', 900, 160, t, 0.12, 0.22); nz(t, 0.25, 0.14, 'highpass', 3000, sfxGain);
        break;
      case 'buchu': // ケチャップのぶちゅ（小さく、低めのしぼり出す音）
        sweep('sine', 320 + (arg || 0) * 12, 110, t, 0.07, 0.08); nz(t, 0.06, 0.05, 'lowpass', 900, sfxGain);
        break;
      case 'ice': osc('sine', t, 96, 0.06, 0.07, sfxGain, { rel: 0.15 }); osc('sine', t + 0.05, 103, 0.05, 0.05, sfxGain, { rel: 0.15 }); break;
      case 'heart': pluck(t, 88 + (arg || 0), 0.05, sfxGain); break;
      case 'pun': // ぷんぷん
        sweep('square', 520, 380, t, 0.1, 0.05); sweep('square', 520, 380, t + 0.13, 0.1, 0.05);
        break;
      case 'great': // 大成功
        [72, 76, 79, 84].forEach(function (n, i) { pluck(t + i * 0.06, n, 0.09, sfxGain); });
        osc('square', t + 0.24, 88, 0.3, 0.05, sfxGain, { vib: true, lp: 3500 });
        break;
      case 'good': pluck(t, 76, 0.08, sfxGain); pluck(t + 0.08, 81, 0.08, sfxGain); break;
      case 'fail': sweep('square', 300, 120, t, 0.3, 0.07); sweep('square', 240, 90, t + 0.06, 0.35, 0.05); break;
      case 'expire': sweep('triangle', 500, 180, t, 0.4, 0.1); break;
      case 'bonus': [84, 88, 91, 96].forEach(function (n, i) { pluck(t + i * 0.045, n, 0.06, sfxGain); }); break;
      case 'tick': pluck(t, 76, 0.1, sfxGain); break;
      case 'count': // のこり10秒のカウント（のこり3秒からは高く）
        if (arg <= 2) { osc('square', t, 88, 0.07, 0.07, sfxGain, { lp: 4000, rel: 0.05 }); osc('sine', t, 100, 0.06, 0.04, sfxGain, { rel: 0.05 }); }
        else osc('square', t, 83, 0.05, 0.06, sfxGain, { lp: 3500, rel: 0.04 });
        break;
      case 'go': pluck(t, 77, 0.1, sfxGain); pluck(t + 0.08, 81, 0.1, sfxGain); pluck(t + 0.16, 84, 0.12, sfxGain); break;
      case 'end':
        sweep('square', 1800, 1800, t, 0.12, 0.06); sweep('square', 1800, 1700, t + 0.16, 0.5, 0.06);
        break;
      case 'result':
        [70, 74, 77, 82, 86, 89, 94].forEach(function (n, i) { pluck(t + i * 0.07, n, 0.08, sfxGain); });
        osc('square', t + 0.55, 94, 0.6, 0.05, sfxGain, { vib: true, lp: 3000 });
        break;
      case 'applause': // 拍手（arg=2 大成功：クラッカー＋大きな拍手、arg=1 成功：ぱらぱら拍手）
        var big = arg === 2, n = big ? 70 : 20, dur = big ? 2.4 : 1.3;
        if (big) {
          [0, 0.12].forEach(function (d) { nz(t + d, 0.09, 0.3, 'highpass', 1800, sfxGain); sweep('square', 1400, 300, t + d, 0.06, 0.05); });
          [96, 100, 103, 108].forEach(function (nn, i) { pluck(t + 0.2 + i * 0.05, nn, 0.04, sfxGain); });
        }
        for (var ci = 0; ci < n; ci++) {
          var ct = t + (big ? 0.15 : 0) + Math.pow(Math.random(), 1.4) * dur;
          var cv = (big ? 0.09 : 0.07) * (1 - (ct - t) / (dur + 0.5)) * (0.6 + Math.random() * 0.5);
          nz(ct, 0.035, Math.max(0.01, cv), 'bandpass', 900 + Math.random() * 1800, sfxGain);
        }
        break;
      case 'shutter': // カシャッ
        nz(t, 0.05, 0.25, 'highpass', 2500, sfxGain); nz(t + 0.07, 0.08, 0.2, 'bandpass', 1800, sfxGain);
        break;
      case 'pyon': // ぴょん（うさぎのお店のえさ）
        sweep('sine', 520, 1180, t, 0.12, 0.09); sweep('sine', 700, 1500, t + 0.13, 0.1, 0.07);
        break;
      case 'wan': // わん！
        sweep('sawtooth', 760, 400, t, 0.09, 0.08); nz(t, 0.05, 0.1, 'bandpass', 1500, sfxGain);
        break;
    }
  };
})();
