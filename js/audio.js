// audio.js : 効果音と、おしゃれでいそがしいBGM（このゲームのためのオリジナル曲・WebAudioでその場で鳴らす）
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
  var BASE_BPM = 136;
  var bgm = { on: false, timer: null, next: 0, step: 0, loop: 0, e8: 60 / BASE_BPM / 2, bpm: BASE_BPM };

  function scheduleBar(bar, t0, loop) {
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
  function pump() {
    if (!bgm.on || !ac) return;
    var now = ac.currentTime;
    while (bgm.next < now + 0.5) {
      if (bgm.next < now - 0.2) bgm.next = now + 0.05;
      scheduleBar(bgm.step, bgm.next, bgm.loop);
      bgm.next += 8 * bgm.e8;
      bgm.step++;
      if (bgm.step >= 16) { bgm.step = 0; bgm.loop++; }
    }
  }
  A.bgmStart = function (fromTop) {
    var c = A.ctx(); if (!c) return;
    if (bgm.on && !fromTop) return;
    if (bgm.on) { clearInterval(bgm.timer); }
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
  A.bgmTempo = function (bpm) { bgm.bpm = bpm; bgm.e8 = 60 / bpm / 2; };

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
