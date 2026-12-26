// sound.js : タイトルの「サウンドテスト」。ゲーム中の曲（サウンドテストだけの曲もふくむ）とタイトル画面の曲を、それぞれのもとのテンポで聞ける
(function () {
  'use strict';
  var TD = window.TD, A = TD.A;
  var $ = function (id) { return document.getElementById(id); };
  var cur = -1;
  function mark() {
    var bs = $('sound-list').children;
    for (var i = 0; i < bs.length; i++) bs[i].className = 'diff' + (i === cur ? ' on' : '');
    var tr = A._tracks[cur];
    $('sound-now').textContent = cur < 0 ? '' : (A.muted() ? '音を消しているので聞こえません（右上のボタンで音を出せます）' : '♪ ' + tr.name + ' を再生中');
  }
  function playTrack(i) {
    A.unlock();
    cur = i; A.testing = true;   // 鳴らしているあいだはタイトルの曲を止めておく
    A.bgmStop();
    A.bgmTempo(136);   // 倍率1＝どの曲ももとのテンポ
    A.bgmStart(true, [i]);
    mark();
  }
  function stop() { A.bgmStop(); cur = -1; A.testing = false; mark(); }
  function build() {
    var box = $('sound-list'); if (!box || box.children.length) return;
    A._tracks.forEach(function (tr, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'diff';
      var name = document.createElement('span'); name.textContent = (i + 1) + '. ' + tr.name;
      var bpm = document.createElement('span'); bpm.className = 'bpm'; bpm.textContent = 'BPM ' + tr.base + '（' + (tr.title ? 'タイトル画面' : tr.note) + '）';
      b.appendChild(name); b.appendChild(bpm);
      b.addEventListener('click', function () { playTrack(i); });
      box.appendChild(b);
    });
  }
  function init() {
    if (!$('btn-sound')) return;
    $('btn-sound').addEventListener('click', function () { build(); $('sound').style.display = 'flex'; mark(); });
    $('sound-stop').addEventListener('click', stop);
    $('sound-back').addEventListener('click', function () { stop(); $('sound').style.display = 'none'; A.titleStart(); });   // もどったらタイトルの曲にもどす
  }
  init();
})();
