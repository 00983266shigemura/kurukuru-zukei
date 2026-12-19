/* KVOICE 1 = 息子向けアプリ 共通の こえ（きいて まる の こえ＝VOICEVOX もち子さん・0.8倍・この Mac の 中で 作った 録音）
   正本＝vault 30_generated/governance/cc_harness/kid_app/voice_kit/kvoice.js。各アプリは src/ へ そのまま 写す（check_all が md5 を 照合）。
   しくみ＝きいて まる の KM.voice を 写した もの（A: audio 要素 → A2: XHR＋WebAudio へ 1回だけ 切りかえ → だめなら おとなの 帯）。
   文 → ファイル の 表 KV.MAP は 組み立てが src/voice_map.js から 埋め込む（make_voice.py が 作る）。
   使い方＝KV.attach(snd)＝アプリの snd（ctx・on・voice を 持つ）に say(文 または 文の 配列, おわり)・hush() を 付ける。ES5 だけ。 */
(function (global) {
  'use strict';
  var KV = global.KV || {};
  global.KV = KV;
  KV.VERSION = 1;
  KV.MAP = KV.MAP || {};
  KV.miss = [];          /* 表に 無かった 文（自己点検が 0件を 見る） */
  KV.calls = 0;          /* say が 呼ばれた 回数（自己点検用） */
  KV.last = [];          /* さいごに 読もうと した 文（自己点検用） */
  var snd = null;
  var v = { el: null, busy: null, a2s: [], unlocked: false, stat: 'まだ', lastErr: '', a2calls: 0, seq: 0 };
  KV.v = v;

  function audioClass() { return global.AudioContext || global.webkitAudioContext || null; }
  function silentWav() {
    var n = 2000, len = n * 2, h, i;
    function u32(x) { return String.fromCharCode(x & 255, (x >> 8) & 255, (x >> 16) & 255, (x >> 24) & 255); }
    function u16(x) { return String.fromCharCode(x & 255, (x >> 8) & 255); }
    h = 'RIFF' + u32(36 + len) + 'WAVE' + 'fmt ' + u32(16) + u16(1) + u16(1) + u32(8000) + u32(16000) + u16(2) + u16(16) + 'data' + u32(len);
    for (i = 0; i < len; i++) { h += String.fromCharCode(0); }
    return 'data:audio/wav;base64,' + global.btoa(h);
  }
  function wake(ctx) {
    var p;
    try {
      if (ctx && ctx.state && ctx.state !== 'running' && ctx.resume) {
        p = ctx.resume();
        if (p && typeof p.then === 'function') { p.then(function () {}, function () {}); }
      }
    } catch (e) { /* 鳴らなくても つかえる */ }
  }
  /* 文を 表の 鍵に そろえる（前後の 空白を 取る・空白の 続きを 1つに） */
  function norm(t) { return String(t == null ? '' : t).replace(/[\s\u3000]+/g, ' ').replace(/^ | $/g, ''); }
  KV.norm = norm;
  KV.file = function (t) { var k = norm(t); return Object.prototype.hasOwnProperty.call(KV.MAP, k) ? KV.MAP[k] : null; };
  KV.has = function (t) { return KV.file(t) !== null; };

  /* ---------- おとなの 帯（こえが 鳴らせない ときだけ 文を 出す＝子の 画面には 問題文を 出さない） ---------- */
  function band() {
    var d = global.document, b;
    if (!d || !d.body) { return null; }
    b = d.getElementById('kv-band');
    if (!b) {
      b = d.createElement('div'); b.id = 'kv-band';
      b.setAttribute('style', 'display:none;position:fixed;left:0;right:0;bottom:0;z-index:9000;background:#fff8e1;color:#333;border-top:2px solid #E69F00;' +
        'font-size:15px;line-height:1.4;padding:6px 84px 6px 10px;font-weight:normal;');
      b.innerHTML = '<span id="kv-band-t"></span><span id="kv-band-x" style="position:absolute;right:8px;top:4px;padding:2px 10px;border:1px solid #999;border-radius:4px;background:#fff;">とじる</span>';
      d.body.appendChild(b);
      d.getElementById('kv-band-x').onclick = function () { b.style.display = 'none'; };
    }
    return b;
  }
  KV.showBand = function (texts) {
    var b = band(), t;
    if (!b) { return; }
    t = global.document.getElementById('kv-band-t');
    t.textContent = 'おとなの ひとへ（よんで あげてください）: ' + texts.join(' ');
    b.style.display = 'block';
  };
  KV.hideBand = function () { var b = global.document && global.document.getElementById('kv-band'); if (b) { b.style.display = 'none'; } };

  /* ---------- 鳴らす しくみ（きいて まる の KM.voice と 同じ） ---------- */
  function stopWatch(w) { if (w.t) { global.clearTimeout(w.t); w.t = null; } }
  function stopA2All() {
    var i;
    for (i = 0; i < v.a2s.length; i++) { try { if (v.a2s[i] && v.a2s[i].stop) { v.a2s[i].stop(0); } } catch (e) { /* なくても */ } }
    v.a2s = [];
  }
  function quiet() {
    try { if (v.el) { v.el.onended = null; v.el.onerror = null; v.el.onplaying = null; v.el.ontimeupdate = null; v.el.pause(); } } catch (e) { /* なくても */ }
  }
  KV.unlock = function () {
    var p;
    try {
      if (!v.el && global.Audio) { v.el = new global.Audio(); v.el.preload = 'auto'; }
      if (v.el && !v.unlocked && !v.busy) {
        v.el.src = silentWav();
        p = v.el.play();
        if (p && typeof p.then === 'function') { p.then(function () { v.unlocked = true; }, function () {}); } else { v.unlocked = true; }
      }
    } catch (e) { v.lastErr = String(e); }
  };
  KV.stop = function () {
    try { if (v.busy) { stopWatch(v.busy); v.busy.dead = true; v.busy = null; } } catch (e0) { /* なくても */ }
    quiet(); stopA2All();
  };
  function play1(src, onEnd, onFail) {
    var w = { dead: false, t: null, started: false, a2: false }, el = v.el, p, finished = false;
    function done(ok, why) {
      if (w.dead || finished) { return; }
      finished = true; stopWatch(w); if (v.busy === w) { v.busy = null; }
      if (ok) { v.stat = 'なった ' + src; if (onEnd) { onEnd(); } } else { v.lastErr = why; v.stat = 'ならせない ' + why; if (onFail) { onFail(why); } }
    }
    function toA2() { if (w.dead || w.a2) { return; } w.a2 = true; playA2(src, w, done); }
    KV.stop();
    v.busy = w;
    if (!el) { toA2(); return; }
    try {
      el.onended = function () { done(true); };
      el.onerror = function () { toA2(); };
      el.onplaying = function () { w.started = true; stopWatch(w); };
      el.ontimeupdate = function () { if (el.currentTime > 0) { w.started = true; stopWatch(w); } };
      el.src = src;
      try { el.load(); } catch (e1) { /* なくても */ }
      p = el.play();
      if (p && typeof p.then === 'function') { p.then(function () {}, function () { if (!w.started) { toA2(); } }); }
      w.t = global.setTimeout(function () { if (!w.started && !w.dead && !(el.currentTime > 0)) { toA2(); } }, 2500);
    } catch (e) { toA2(); }
  }
  function playA2(src, w, done) {
    var AC = audioClass(), x, ctx;
    if (w.dead) { return; }
    v.a2calls++;
    stopWatch(w); quiet();
    try {
      if (!AC || !global.XMLHttpRequest) { done(false, 'A2 なし'); return; }
      ctx = (snd && snd.ctx) || new AC(); if (snd) { snd.ctx = ctx; } wake(ctx);
      x = new global.XMLHttpRequest();
      x.open('GET', src, true); x.responseType = 'arraybuffer';
      x.onreadystatechange = function () {
        if (x.readyState !== 4 || w.dead) { return; }
        if (x.status !== 200 && x.status !== 0) { done(false, 'A2 よめない ' + x.status); return; }
        try {
          ctx.decodeAudioData(x.response, function (buf) {
            var s;
            if (w.dead) { return; }
            try {
              s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination);
              s.onended = function () { done(true); };
              v.a2s.push(s);
              if (s.start) { s.start(0); } else { s.noteOn(0); }
              w.started = true;
              w.t = global.setTimeout(function () { if (!w.dead) { done(true); } }, buf.duration * 1000 + 300);
            } catch (e2) { done(false, 'A2 ' + e2); }
          }, function () { done(false, 'A2 ほどけない'); });
        } catch (e3) { done(false, 'A2 ' + e3); }
      };
      x.send(null);
    } catch (e) { done(false, 'A2 ' + e); }
  }

  /* say(文 または 文の配列, おわり)＝順に 読む。表に 無い 文・鳴らせない ときは 帯に 出す。
     音か こえが「なし」（snd.on=false か snd.voice=false）のときは おとなが 読む＝帯に 文を 出す（きいて まる の「おとなが よむ」と 同じ） */
  KV.say = function (texts, onEnd) {
    var list = [], i, k, my;
    if (Object.prototype.toString.call(texts) !== '[object Array]') { texts = [texts]; }
    for (i = 0; i < texts.length; i++) { k = norm(texts[i]); if (k) { list.push(k); } }
    KV.calls++; KV.last = list.slice(0);
    for (i = 0; i < list.length; i++) { if (!KV.has(list[i])) { KV.miss.push(list[i]); } }
    KV.stop(); KV.hideBand();
    v.seq++; my = v.seq;
    if (snd && (!snd.on || snd.voice === false)) { if (list.length) { KV.showBand(list); } if (onEnd) { onEnd(); } return false; }
    if (snd && snd.ctx) { wake(snd.ctx); }
    (function next(j) {
      var f;
      if (my !== v.seq) { return; }
      if (j >= list.length) { if (onEnd) { onEnd(); } return; }
      f = KV.file(list[j]);
      if (!f) { KV.showBand(list.slice(j)); if (onEnd) { onEnd(); } return; }
      play1(f, function () { next(j + 1); }, function () { KV.showBand(list.slice(j)); if (onEnd) { onEnd(); } });
    })(0);
    return true;
  };
  KV.hush = function () { v.seq++; KV.stop(); };

  /* アプリの snd に つなぐ＝snd.say / snd.hush を この こえに 置きかえる。タッチで 起こす */
  KV.attach = function (s) {
    var d = global.document;
    snd = s;
    s.say = function (t, onEnd) { return KV.say(t, onEnd); };
    s.hush = function () { KV.hush(); };
    try {
      if (d && d.addEventListener) {
        d.addEventListener('touchend', KV.unlock, false);
        d.addEventListener('click', KV.unlock, false);
      }
    } catch (e) { /* なくても */ }
    return s;
  };
})(typeof window !== 'undefined' ? window : this);
