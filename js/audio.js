// audio.js : 効果音と、BGM4曲と天和のジングル（どれもこのゲームのためのオリジナル曲・WebAudioでその場で鳴らす。平日は1〜3曲目、華金は2〜4曲目から毎回ランダム）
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
    ac = new C();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.85; master.connect(ac.destination);
    sfxGain = ac.createGain(); sfxGain.gain.value = 0.6; sfxGain.connect(master);
    bgmGain = ac.createGain(); bgmGain.gain.value = 0.0001; bgmGain.connect(master);
    return ac;
  };
  A.unlock = function () {
    var c = A.ctx(); if (!c) return;
    if (c.state === 'suspended') c.resume();
    var b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0);
  };
  A.setMute = function (m) {
    muted = m;
    try { window.localStorage.setItem('eto_mute', m ? '1' : '0'); } catch (e) {}
    if (master) master.gain.setTargetAtTime(m ? 0 : 0.85, ac.currentTime, 0.03);
  };
  A.suspend = function (s) { if (!ac) return; if (s) ac.suspend(); else ac.resume(); };

  function freq(n) { return 440 * Math.pow(2, (n - 69) / 12); }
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
    opt = opt || {};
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
    var m = MEL[bar], tt = t0;
    for (var i = 0; i < m.length; i += 2) {
      var n = m[i], d = m[i + 1];
      if (n) {
        osc('square', tt, n, d * e8 * 0.82, 0.05, bgmGain, { vib: d >= 3, lp: 3000, rel: 0.04 });
        if (loop % 2 === 1) osc('sine', tt, n + 12, d * e8 * 0.6, 0.04, bgmGain, { rel: 0.06 });
      }
      tt += d * e8;
    }
  }

  // ---- 楽器（2曲目・3曲目用） ----
  // ギラッとしたスーパーソウ（のこぎり波を少しずつずらして3枚かさねる）
  function saw3(t, n, dur, vol, dest, lp, at) {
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
    dur = dur || 0.3;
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
  function play(n, d, e8, t, fn) { var tt = t; for (var i = 0; i < n.length; i += 2) { if (n[i]) fn(tt, n[i], n[i + 1]); tt += n[i + 1] * e8; } }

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

  // ---- 曲えらび（モードごとに使う曲の中から毎回ランダム） ----
  // base は曲本来のテンポ。モードやラスト20秒の「いそぎ」は、1曲目のテンポにあわせた倍率でみんなに効く
  var TRACKS = [
    { name: 'リリロゼ・オーダー', base: 136, max: 170, play: bar1 },
    { name: 'きらきら☆カウンター', base: 172, max: 200, play: bar2 },
    { name: 'ローズ・オーバードライブ', base: 192, max: 216, play: bar3 },
    { name: '書架のトッカータ', base: 200, max: 224, play: bar4, bars: 24 }   // 華金だけ
  ];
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
  A.bgmStart = function (fromTop, pool) {
    var c = A.ctx(); if (!c) return;
    if (bgm.on && !fromTop) return;
    if (bgm.on) { clearInterval(bgm.timer); }
    pool = pool || [0, 1, 2];
    if (fromTop || bgm.track == null) bgm.track = pool[Math.floor(Math.random() * pool.length)];
    setE8();
    bgm.on = true; bgm.next = c.currentTime + 0.12; bgm.step = 0; bgm.loop = 0;
    bgmGain.gain.cancelScheduledValues(c.currentTime);
    bgmGain.gain.setTargetAtTime(0.8, c.currentTime, 0.2);
    pump();
    bgm.timer = setInterval(pump, 100);
  };
  A.bgmStop = function () {
    if (!ac || !bgm.on) return;
    bgm.on = false; clearInterval(bgm.timer); bgm.timer = null;
    bgmGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.15);
  };
  A.bgmOn = function () { return bgm.on; };
  // 1曲目のテンポで指定（ほかの曲は同じ倍率でかわる）
  A.bgmTempo = function (bpm) { bgm.factor = bpm / BASE_BPM; setE8(); };
  A.bgmName = function () { return TRACKS[bgm.track].name; };
  A._tracks = TRACKS; A._bgm = bgm; // テスト用


  // ---- 天和のジングル（いわゆる「オリエンタル・リフ」をメロディに。ニ調・BPM168・4小節。銅鑼・木魚・琴ふうの合いの手つき） ----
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
    var e8 = 60 / 168 / 2, t0 = ac.currentTime + 0.05, bar = 8 * e8, D5 = 74, C5 = 72, A4 = 69, E5 = 76, G5 = 79, A5 = 81, C6 = 84, D6 = 86;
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
      case 'spoon': nz(t, 0.08, 0.12, 'bandpass', 3000, sfxGain); pluck(t + 0.04, 76, 0.05, sfxGain); break;
      case 'pop': // ポン！
        sweep('sine', 900, 160, t, 0.12, 0.22); nz(t, 0.25, 0.14, 'highpass', 3000, sfxGain);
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
      case 'wan': // わん！
        sweep('sawtooth', 760, 400, t, 0.09, 0.08); nz(t, 0.05, 0.1, 'bandpass', 1500, sfxGain);
        break;
    }
  };
})();
