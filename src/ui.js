/* くるくる ずけい ―― 画面（ui.js・古い Safari で動く書き方だけ） */
(function (global) {
  'use strict';
  var KZ = global.KZ, doc = global.document, AG = global.AGAIN;   /* AG＝まちがえたとき の 共通部品（again.js） */
  var S = KZ.loadState();          /* きろく */
  var G = null;                    /* いま あそんでいる 1まわり */
  var screen = 'home';
  var animTimer = null;

  function el(id) { return doc.getElementById(id); }
  function setText(node, text) { if (node) { node.textContent = text; } }
  function show(id) {
    var ids = ['scr-home', 'scr-play', 'scr-result', 'scr-zukan', 'scr-grown'], i;
    for (i = 0; i < ids.length; i++) { el(ids[i]).style.display = (ids[i] === 'scr-' + id) ? 'block' : 'none'; }
    screen = id;
    if (id !== 'play') { stopTimer(); try { KZ.snd.hush(); if (global.KV && global.KV.hideBand) { global.KV.hideBand(); } } catch (eh) { /* なくても */ } }   /* あそぶ 画面を 出たら こえと おとなの 帯を 止める */
    if (id === 'home') { checkUpdate(); reloadIfIdle(); }
    global.scrollTo(0, 0);
  }
  function on(id, fn) { var n = el(id); if (n) { n.addEventListener('click', fn, false); } }
  /* 共通の 見た目（KIDUI・v14）の 部品が あるときだけ 使う＝無くても あそびは 止まらない */
  function ku(name) { try { return global.KU && global.KU[name] ? global.KU : null; } catch (e) { return null; } }

  /* ================= はじめの がめん ================= */
  /* v14＝説明の 文と レベルの せつめいは 子の 画面から 外した（おとなのひと へ）。レベルは 絵＋なまえ＋玉の タイル */
  function renderHome() {
    var who = S.name ? S.name + ' の' : '', stage = KZ.stageOf(S.cLeaves), pic = KZ.picById(KZ.nextZid(S).id);
    var next = KZ.nextRankAt(S.total), need = KZ.GROW[3] - S.cLeaves;
    setText(el('home-rank'), who + ' ' + KZ.rankOf(S.total));
    setText(el('home-leaves'), (next !== null ? 'つぎの かんむりまで あと ' + (next - S.total) + 'まい' : 'いちばん うえの かんむり！'));
    setText(el('home-stage'), KZ.STAGE_NAME[stage] + (stage === 3 ? '' : '・あと ' + need + 'まい'));
    if (ku('meter')) { global.KU.meter(el('home-meter'), S.cLeaves / KZ.GROW[3], 'はっぱ ' + Math.min(S.cLeaves, KZ.GROW[3]) + '／' + KZ.GROW[3]); }
    setText(el('home-creature'), stage >= 2 ? pic.name + ' に なるかな？' : 'なにに なるかな？');
    KZ.paintStage(el('home-egg'), stage, pic.id);
    setText(el('home-zukan-count'), 'ずかん ' + zTotal() + 'ひき');
    setText(el('home-ver'), 'v' + KZ.APP_VERSION);
  }

  /* ================= あそぶ ================= */
  function startRound(level) {
    var i, qs = [];
    freshen();   /* 始める 前に 新しい 記録が ないか 読みなおす（12/21） */
    for (i = 0; i < S.perRound; i++) { qs.push(KZ.makeQuestion(level)); }
    G = { level: level, qs: qs, idx: 0, ok: 0, firstOk: 0, leaves: 0, tries: 0, done: false, events: [], planned: qs.length };
    S.lastLevel = level; KZ.saveState(S);
    show('play');
    renderQuestion();
  }

  function renderQuestion() {
    var q = G.qs[G.idx], box = el('choices'), i, c, wrap, lab, isCount = q.type === 'count', ord, j;
    G.tries = q.retry ? 1 : 0; G.done = false;   /* もう いちど＝あえば 1まい */
    stopAnim(); AG.stop();
    setText(el('play-level'), q.retry ? '' : (q.extra ? 'にた もんだい' : KZ.LEVELS[G.level].name));   /* もう いちど は 下の ことばで 言う＝帯を 1だんに おさめる（のこり時間の ぼうの 場所が ずれない） */
    setText(el('play-no'), (G.idx + 1) + ' ／ ' + G.qs.length + ' もんめ');
    if (ku('dots')) { global.KU.dots(el('play-dots'), G.qs.length, G.idx); }   /* すすみぐあいは 玉（数字は かくして のこす） */
    setText(el('q-text'), KZ.questionText(q));
    el('q-arrow').innerHTML = isCount ? '' : repeatArrow(q.dir, q.times, 64);
    el('q-arrow').style.display = isCount ? 'none' : 'block';
    /* もとの かたち */
    el('q-before').style.display = 'block';
    KZ.paintCanvas(el('q-before'), q.type === 'count' ? q.before : { base: q.base, mirror: 0, rot: 0 }, 0);
    el('q-after-wrap').style.display = isCount ? 'block' : 'none';
    if (isCount) { KZ.paintCanvas(el('q-after'), q.after, 0); }
    setText(el('q-mark-note'), KZ.markNote(q));   /* 問題文と 添え書きは 画面に 出さない（display:none）＝こえで 読む（v15） */
    setText(el('q-count'), '');
    /* えらぶ */
    box.innerHTML = '';
    ord = q.retry ? AG.order(q.choices.length, q.answerIndex, KZ.shuffle) : null;   /* もう いちど＝こたえの 場所を かえる（中の 番号 data-i は そのまま） */
    for (j = 0; j < q.choices.length; j++) {
      i = ord ? ord[j] : j;
      wrap = doc.createElement('div'); wrap.className = 'choice'; wrap.setAttribute('data-i', String(i));
      if (isCount) {
        wrap.className += ' choice-count';
        wrap.innerHTML = '<div class="cnum">' + q.choices[i] + 'かい</div><div class="carw">' + repeatArrow('migi', q.choices[i], 40) + '</div>';
      } else {
        c = doc.createElement('canvas'); c.className = 'cv';
        wrap.appendChild(c);
      }
      lab = doc.createElement('div'); lab.className = 'mark'; lab.textContent = '';
      wrap.appendChild(lab);
      box.appendChild(wrap);
    }
    if (!isCount) { paintChoices(); }
    setText(el('msg'), 'どれかな？ タップしてね');
    el('msg').className = 'msg';
    el('next-btn').style.display = 'none';
    el('hint-btn').style.display = (q.type === 'count') ? 'none' : 'inline-block';
    AG.hold(box, q.retry ? 2000 : 500, !!q.retry);
    startTimer(KZ.timeFor(q));
    sayQ();
    /* もう いちど＝ヒントを はじめから（まわりかたを すこし だけ 見せる・かぞえる 型は 数えかた） */
    if (q.retry) { if (isCount) { setText(el('msg'), AG.HEAD + KZ.COUNT_HINT); } else { onHint(); } }
  }
  /* 問題文（と 添え書き）を きいて まる の こえで 読む（しげ指示 12/19）。こえが 出せない ときは KV が おとなの 帯を 出す */
  function sayQ() {
    var q = G && G.qs[G.idx], t;
    if (!q) { return; }
    t = [KZ.questionText(q)];
    if (KZ.markNote(q)) { t.push(KZ.markNote(q)); }
    KZ.snd.say(t);
  }

  /* ================= 制限時間（へっていく ぼう・ちえの もり と おなじ しくみ）================= */
  var TM = { on: true, total: 0, left: 0, timer: null };
  function stopTimer() { if (TM.timer) { global.clearInterval(TM.timer); TM.timer = null; } }
  function paintTimer() {
    var r = TM.total > 0 ? TM.left / TM.total : 0;
    el('tbar-fill').style.width = Math.max(0, Math.min(100, r * 100)) + '%';
    setText(el('tbar-txt'), (r <= 0.25 ? '！ ' : '') + 'のこり ' + Math.ceil(TM.left) + ' びょう');
    el('tbar').className = 'tbar' + (r <= 0.25 ? ' low' : (r <= 0.5 ? ' mid' : ''));
  }
  function startTimer(sec) {
    stopTimer();
    el('tbarw').style.display = TM.on ? 'block' : 'none';
    if (!TM.on) { return; }
    TM.total = sec; TM.left = sec; paintTimer();
    TM.timer = global.setInterval(function () {
      TM.left -= 0.25;
      if (TM.left <= 0) { TM.left = 0; paintTimer(); stopTimer(); onTimeout(); return; }
      paintTimer();
    }, 250);
  }
  /* じかんぎれ＝まちがい 1回と おなじ あつかい（1回目＝あとで もう いちど／もう いちど の ときは こたえ）。ばつは ない */
  function onTimeout() {
    var q;
    if (!G || G.done || screen !== 'play') { return; }
    q = G.qs[G.idx];
    if (!q.retry && !q.extra) { firstMiss('じかんだよ！ '); return; }
    G.tries++;
    revealAnswer(q, 'じかんだよ。');
  }
  /* 1回目の まちがい＝この 問題は ここで おわり。あとで もう いちど（しくみは 共通部品 again.js） */
  function firstMiss(head) {
    var g = G, i = G.idx;
    G.tries++; G.done = true; stopTimer(); stopAnim();
    KZ.snd.play('oshii');
    AG.put(G.qs, G.idx, null, function () { return KZ.makeQuestion(G.level); });
    setText(el('msg'), head + AG.MSG);
    el('msg').className = 'msg warn';
    el('hint-btn').style.display = 'none';
    AG.later(function () { el('next-btn').style.display = 'inline-block'; }, 1200, function () { return G === g && G.idx === i && G.done; });
  }
  /* こたえを 出して、まわる ようすを 見せる（もう いちど でも まちがえた とき） */
  function revealAnswer(q, head) {
    var nodes = choiceNodes();
    G.done = true; stopTimer();
    KZ.snd.play('kotae');
    nodes[q.answerIndex].className += ' right';
    setText(nodes[q.answerIndex].getElementsByClassName('mark')[0], '✓ こたえ');
    setText(el('msg'), head + 'こたえは これ。まわる ようすを みてね');
    el('msg').className = 'msg warn';
    el('hint-btn').style.display = 'none';
    playTurnAnim(q, function () { el('next-btn').style.display = 'inline-block'; }, 800);
  }

  function paintChoices() {
    var q = G.qs[G.idx], nodes = choiceNodes(), i, cv;
    for (i = 0; i < nodes.length; i++) { cv = nodes[i].getElementsByTagName('canvas')[0]; if (cv) { KZ.paintCanvas(cv, q.choices[i], 0); } }
  }

  function repeatArrow(dir, times, size) {
    var s = '', i;
    for (i = 0; i < times; i++) { s += KZ.arrowSvg(dir, size || 44); }
    return s;
  }

  function choiceNodes() { return AG.nodes(el('choices').getElementsByClassName('choice')); }   /* 中の 番号の じゅん */

  function onChoice(i) {
    var q = G.qs[G.idx], nodes = choiceNodes(), node = nodes[i], leaves = 0;
    if (G.done) { return; }
    if (i === q.answerIndex) {
      G.done = true; stopTimer();
      node.className += ' right';
      setText(node.getElementsByClassName('mark')[0], '✓ せいかい');
      leaves = (G.tries === 0) ? 2 : 1;
      KZ.snd.play(G.tries === 0 ? 'ok' : 'ok2');
      if (!q.extra) { G.ok++; if (G.tries === 0) { G.firstOk++; } }   /* はさんだ にた もんだい は 数えない */
      G.leaves += leaves;
      setText(el('msg'), (G.tries === 0 ? 'せいかい！ はっぱ 2まい' : 'せいかい！ なおせたね。はっぱ 1まい。まわる ようすを みてね'));
      el('msg').className = 'msg good';
      if (ku('sparkle')) { global.KU.sparkle(node); }   /* こたえた あとの 小さな 粒（K27・10個） */
      playTurnAnim(q, function () { el('next-btn').style.display = 'inline-block'; }, 650);
    } else {
      node.className += ' wrong';
      setText(node.getElementsByClassName('mark')[0], '！ ちがう');
      if (!q.retry && !q.extra) { firstMiss('おしい！ '); return; }
      G.tries++;
      revealAnswer(q, '');
    }
    el('hint-btn').style.display = 'none';
  }

  /* もとの かたちを 実際に まわして 見せる（紙を まわす 練習の かわり）。
     1回ぶん（90度）まわして 止まり、「1かい」と数えてから つぎの 1回へ＝「3かい まわる」の イメージを つける */
  var TURN_MS = 650, PAUSE_MS = 550;
  function playTurnAnim(q, done, delay) {
    var canvas = el('q-before'), view, sign, total, start = null, n = 0, cnt = el('q-count');
    if (q.type === 'count') { view = q.before; sign = 1; total = q.times; }
    else { view = { base: q.base, mirror: 0, rot: 0 }; sign = (q.dir === 'migi') ? 1 : -1; total = q.times; }
    stopAnim();
    setText(cnt, '');
    function step(ts) {
      var t, ang;
      if (start === null) { start = ts; KZ.snd.sweep(TURN_MS / 1000); }
      t = Math.min(1, (ts - start) / TURN_MS);
      ang = sign * (n + easeInOut(t)) * (Math.PI / 2);
      KZ.paintCanvas(canvas, view, ang);
      if (t < 1) { animTimer = requestFrame(step); return; }
      n++;
      setText(cnt, n + 'かい' + (n === total ? '！' : ''));
      KZ.snd.play(n === total ? 'last' : 'count' + Math.min(3, n));
      if (n < total) {
        animTimer = global.setTimeout(function () { start = null; animTimer = requestFrame(step); }, PAUSE_MS);
      } else {
        animTimer = null; if (done) { done(); }
      }
    }
    /* せいかいの おとが おわってから まわしはじめる */
    if (delay) { animTimer = global.setTimeout(function () { animTimer = requestFrame(step); }, delay); }
    else { animTimer = requestFrame(step); }
  }
  function easeInOut(t) { return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; }
  function requestFrame(fn) {
    if (global.requestAnimationFrame) { return global.requestAnimationFrame(fn); }
    return global.setTimeout(function () { fn((new Date()).getTime()); }, 16);
  }
  function stopAnim() {
    if (animTimer === null) { return; }
    if (global.cancelAnimationFrame) { global.cancelAnimationFrame(animTimer); }
    global.clearTimeout(animTimer);
    animTimer = null;
  }

  /* ヒント＝もとの かたちを ゆっくり まわして、すぐ もどす（答えは 見せきらない） */
  function onHint() {
    var q = G.qs[G.idx], canvas = el('q-before'), view, sign, start = null, dur = 1400;
    if (G.done || q.type === 'count') { return; }
    view = { base: q.base, mirror: 0, rot: 0 }; sign = (q.dir === 'migi') ? 1 : -1;
    stopAnim();
    KZ.snd.sweep(0.7);
    function step(ts) {
      var t, ang;
      if (start === null) { start = ts; }
      t = Math.min(1, (ts - start) / dur);
      /* 半分までは まわして、のこりで もどす。いちばん まわった ときで 60度 */
      ang = sign * (Math.PI / 3) * Math.sin(Math.PI * t);
      KZ.paintCanvas(canvas, view, ang);
      if (t < 1) { animTimer = requestFrame(step); } else { animTimer = null; KZ.paintCanvas(canvas, view, 0); }
    }
    animTimer = requestFrame(step);
    setText(el('msg'), (q.retry ? AG.HEAD : '') + 'こっちに まわるよ。●や しるしが どこへ いくか みてね');
    el('msg').className = 'msg';
  }

  function onNext() {
    G.idx++;
    if (G.idx >= G.qs.length) { finishRound(); return; }
    renderQuestion();
  }

  function finishRound() {
    var stat = S.lv[G.level], events, i, lines = [], stars = '', adultId = null;
    stat.rounds++; stat.q += G.planned; stat.ok += G.ok;
    events = KZ.addLeaves(S, G.leaves);
    KZ.saveState(S);
    for (i = 0; i < events.length; i++) { if (events[i].kind === 'adult') { zlSync(); break; } }   /* うまれた ときに その虫を 送る（届かなければ 次に 開いた とき） */
    for (i = 0; i < G.planned; i++) { stars += (i < G.firstOk) ? '★' : (i < G.ok ? '☆' : '・'); }
    setText(el('res-title'), G.ok === G.planned ? 'ぜんぶ せいかい！' : 'おつかれさま！');
    setText(el('res-score'), G.planned + 'もんちゅう ' + G.ok + 'もん せいかい');
    setText(el('res-stars'), stars);
    if (ku('stars')) { global.KU.stars(el('res-stars'), G.firstOk, G.ok, G.planned); }   /* 字は 同じ ★☆・。1つずつ 出す */
    setText(el('res-leaves'), 'はっぱ ＋' + G.leaves + 'まい（ぜんぶで ' + S.total + 'まい）');
    for (i = 0; i < events.length; i++) {
      if (events[i].kind === 'stage') { lines.push(KZ.STAGE_NAME[events[i].stage] + ' に なった！'); }
      if (events[i].kind === 'adult') { adultId = events[i].id; lines.push(KZ.picById(events[i].id).name + ' が うまれた！ ずかんに はいったよ'); }
      if (events[i].kind === 'lap') { lines.push('ぜんぶの いきものが そろった！ ' + events[i].lap + 'しゅうめ'); }
    }
    /* もりあがる おと＝ぜんぶ せいかいは ながい ファンファーレ。そだったら キラキラを つづけて */
    KZ.snd.play(G.ok === G.planned ? 'perfect' : 'round');
    if (lines.length > 0) { KZ.snd.play('grow', G.ok === G.planned ? 1.5 : 1.1); }
    if (lines.length === 0) { lines.push(KZ.STAGE_NAME[KZ.stageOf(S.cLeaves)] + ' が そだっているよ（せいちゅうまで あと ' + (KZ.GROW[3] - S.cLeaves) + 'まい）'); }
    setText(el('res-events'), lines.join(' ／ '));
    lastRes = adultId ? { stage: 3, id: adultId } : { stage: KZ.stageOf(S.cLeaves), id: KZ.nextZid(S).id };
    KZ.paintStage(el('res-egg'), lastRes.stage, lastRes.id);
    if (ku('meter')) { global.KU.meter(el('res-meter'), adultId ? 1 : S.cLeaves / KZ.GROW[3], adultId ? 'うまれた！' : 'はっぱ ' + Math.min(S.cLeaves, KZ.GROW[3]) + '／' + KZ.GROW[3]); }
    /* つぎの レベルの おすすめ（4／5 以上 で ひとつ 上を すすめる）。字は 中の span へ（ボタンの 絵を 消さない） */
    if (G.level < 3 && G.firstOk >= Math.ceil(G.planned * 0.8)) {
      el('res-up').style.display = 'inline-block';
      setText(el('res-up-t'), 'つぎは「' + KZ.LEVELS[G.level + 1].name + '」に チャレンジ');
    } else { el('res-up').style.display = 'none'; }
    show('result');
    if (adultId && ku('confetti')) { global.KU.confetti(); }   /* 大きな 達成（うまれた）だけ 紙ふぶき（K27） */
  }

  /* ================= ずかん ================= */
  /* ずかん（v13・108ひき）＝なかま（ZL.CATS の 5つ）で きりかえる。1がめんに 1つの なかま（いちばん 多い クワガタ 35 が よこおき 1画面に おさまる ます目）。
     はじめは カブトムシ。ZL が 無い ときは なかまの ボタンを 出さず、今までの 並びを ぜんぶ 出す */
  var Z = { cat: 0, all: false };   /* cat＝いま えらんでいる なかま（ZL.CATS の 位置）・all＝おとなのひと の「ぜんぶ みる」（きろくは 変えない） */
  function zCats() {
    try { return (global.ZL && global.ZL.CATS && global.ZL.inCat) ? global.ZL.CATS : []; } catch (e) { return []; }
  }
  /* 1つの なかまの いきもの＝ずかんの 並び（KZ.zukanAll）の 位置の ならび */
  function zCatList(ci) {
    var all = KZ.zukanAll(), cats = zCats(), ids, out = [], i, j;
    if (!cats.length || !cats[ci]) { for (i = 0; i < all.length; i++) { out.push(i); } return out; }
    try { ids = global.ZL.inCat(cats[ci][0]); } catch (e) { ids = []; }
    for (i = 0; i < ids.length; i++) {
      for (j = 0; j < all.length; j++) { if (all[j].id === ids[i]) { out.push(j); break; } }
    }
    return out;
  }
  /* なかまの ボタン 5つ（なまえ と もっている数／その なかまの 数）。作るのは 1回だけ＝あとは 文と しるしを 書きかえる（押している 途中で 消さない）。
     えらんでいる なかま＝色（あお）と 形（太い わく・下線・太字）の 両方で しらせる */
  function renderCats() {
    var box = el('zukan-cats'), cats = zCats(), all = KZ.zukanAll(), bs, i, k, b, lst, have, cls;
    if (!box) { return; }
    bs = box.getElementsByTagName('button');
    if (bs.length !== cats.length) {
      box.innerHTML = '';
      for (i = 0; i < cats.length; i++) {
        b = doc.createElement('button'); b.className = 'zcat'; b.setAttribute('data-c', String(i)); b.onclick = pickCat;
        box.appendChild(b);
      }
      bs = box.getElementsByTagName('button');
    }
    for (i = 0; i < cats.length; i++) {
      lst = zCatList(i); have = 0;
      for (k = 0; k < lst.length; k++) { if (zGot(all[lst[k]].id)) { have++; } }
      setText(bs[i], cats[i][1] + ' ' + have + '／' + lst.length);
      cls = 'zcat' + (i === Z.cat ? ' on' : '');
      if ((' ' + bs[i].className + ' ').indexOf(' press ') >= 0) { cls += ' press'; }
      if (bs[i].className !== cls) { bs[i].className = cls; }
    }
  }
  function pickCat() {
    var c = parseInt(this.getAttribute('data-c'), 10);
    if (!(c >= 0)) { return; }
    Z.cat = c; renderZukan();
  }
  function renderZukan() {
    var all = KZ.zukanAll(), box = el('zukan-list'), i, k, pic, card, got, cv, cats = zCats(), lst;
    if (!(Z.cat >= 0) || Z.cat > cats.length - 1) { Z.cat = 0; }
    lst = zCatList(Z.cat);
    renderCats();
    box.innerHTML = '';
    for (k = 0; k < lst.length; k++) {
      i = lst[k];
      pic = all[i];
      got = zGot(pic.id);
      if (Z.all && !got) { got = 1; }
      /* もっている 1ぴき＝ボタン（タップで おおきな え＋かいせつ）。まだの わくは ひらかない（K9＝予告で つらない） */
      card = doc.createElement(got ? 'button' : 'div'); card.className = 'zcard' + (got ? '' : ' none');
      if (got) { card.setAttribute('data-z', String(i)); card.onclick = openBig; }
      cv = doc.createElement('canvas'); cv.className = 'zcv'; card.appendChild(cv);
      card.appendChild(doc.createElement('div')).textContent = got ? pic.name + (got > 1 ? ' ×' + got : '') : '？？？';
      box.appendChild(card);
      if (got) { KZ.paintStage(cv, 3, pic.id); } else { KZ.paintStage(cv, 0, pic.id); }
    }
    /* ぜんたいの 数（もっている数／108） */
    setText(el('zukan-page'), Z.all ? 'ぜんぶ みる' : zCount() + '／' + all.length + ' しゅるい');
  }
  /* ずかんで 色に なるか（v10・ずかんの つながり）＝自分で 見つけた（回数）か、ほかの アプリで 見つけた 控え（1） */
  function zGot(id) {
    var c, n = 0;
    for (c = 0; c < S.zukan.length; c++) { if (S.zukan[c] === id) { n++; } }
    try { if (!n && global.ZL && global.ZL.has(S.zl, id)) { n = 1; } } catch (e) { /* なくても 自分の 分で */ }
    return n;
  }
  /* そろった しゅるい（108の 中） */
  function zCount() { var i, n = 0, a = KZ.zukanAll(); for (i = 0; i < a.length; i++) { if (zGot(a[i].id)) { n++; } } return n; }
  /* はじめの がめんの「ずかん N ひき」＝自分の 回数（2しゅうめも 数える）＋ほかの アプリだけで 見つけた 虫（へらない） */
  function zTotal() {
    var i, n = S.zukan.length, a = KZ.zukanAll();
    for (i = 0; i < a.length; i++) { if (S.zukan.indexOf(a[i].id) < 0 && zGot(a[i].id)) { n++; } }
    return n;
  }
  /* ずかんの つながり（zlink.js・6本 共通）＝自分で 見つけた 虫を 送り、ほかの アプリの 虫を 控え（S.zl）に 受け取る。
     つながない 端末（パソコン など）では 何も 送らない。失敗しても 止まらない */
  function zlSync() {
    try {
      if (!global.ZL) { return; }
      global.ZL.sync({ app: KZ.ZL_APP, mine: S.zukan || [], copy: S.zl || null, on: S.zlOn === true,
        ua: global.navigator ? global.navigator.userAgent : '',
        save: function (c) { S.zl = c; KZ.saveState(S); },
        done: function () {
          try {
            if (screen === 'grown') { grownVer(); } else if (screen === 'zukan') { renderZukan(); } else if (screen === 'home') { renderHome(); }
          } catch (e1) { /* 描き直せなくても あそべる */ }
        } });
    } catch (e) { /* なくても あそべる */ }
  }
  /* 1画面の検査（tools/fit_check.html）が ずかんを ぜんぶ そろえた姿を 測るための 入口（きろくは 書きかえない） */
  KZ.uiState = function () { return S; };
  /* 制限時間の 検査（tools/timer_check.html）の 入口 */
  KZ.uiTimer = function () { return TM; };
  KZ.uiRound = function () { return G; };
  KZ.uiTimeout = function () { onTimeout(); };
  KZ.uiPaintTimer = function (left) { TM.left = left; paintTimer(); };
  /* ずかんの おおきな え＋かいせつ（しげ指示 12/9「押したら説明が出るように」）＝なまえ と かいせつ 3ぎょう。
     かいせつは 共通の 部品（ZL.descOf＝6本 同じ文）。部品が 無い ときは なまえ だけ */
  var BIG = { id: null };
  function openBig() {
    var pic = KZ.zukanAll()[parseInt(this.getAttribute('data-z'), 10)], tx = el('zb-text'), i, p, d = [];
    if (!pic) { return; }
    try { if (global.ZL && global.ZL.descOf) { d = global.ZL.descOf(pic.id); } } catch (e) { d = []; }
    setText(el('zb-name'), pic.name);
    tx.innerHTML = '';
    for (i = 0; i < d.length; i++) { p = doc.createElement('p'); p.textContent = '・' + d[i]; tx.appendChild(p); }
    el('zukan-big').style.display = 'block';   /* さきに 出す＝絵の 大きさを 画面で 決める ため */
    BIG.id = pic.id; paintBig();
  }
  function paintBig() {
    var cv = el('zb-cv'), id = BIG.id;
    if (!id || el('zukan-big').style.display !== 'block') { return; }
    try { cv.style.width = '300px'; cv.style.height = '300px'; KZ.paintStage(cv, 3, id); } catch (e) { /* 絵が かけなくても 文は 出す */ }
  }
  function closeBig() { el('zukan-big').style.display = 'none'; BIG.id = null; }
  /* 絵が 読めたら、いま 見えている 画面を 描き直す */
  var lastRes = null;
  KZ.onImgReady = function () {
    paintBig();   /* 大きな 絵が 出ている ときも 描き直す */
    if (screen === 'zukan') { renderZukan(); }
    else if (screen === 'result' && lastRes) { KZ.paintStage(el('res-egg'), lastRes.stage, lastRes.id); }
  };

  /* ================= おとなのひと ================= */
  function renderGrown() {
    var t = el('grown-table'), i, rows = '';
    el('grown-name').value = S.name || '';
    el('grown-per').value = String(S.perRound);
    el('grown-snd').value = (S.sound === false) ? 'off' : 'on';
    el('grown-voice').value = (S.voice === false) ? 'off' : 'on';
    el('grown-zl').value = (S.zlOn === true) ? 'on' : 'auto';
    for (i = 1; i <= 3; i++) {
      rows += '<tr><td>' + KZ.LEVELS[i].name + '</td><td>' + S.lv[i].rounds + '</td><td>' + S.lv[i].q + '</td><td>' + S.lv[i].ok + '</td></tr>';
    }
    t.innerHTML = '<tr><th>レベル</th><th>まわり</th><th>もんだい</th><th>せいかい</th></tr>' + rows;
    grownVer();
    el('reset-2').style.display = 'none';
  }
  /* 版の 行と ずかんの つながりの 行（つながりの 返事で ここだけ 書き直す＝入力中の 欄は さわらない）。
     つながりの 行は 見出しの「つなぐ」の 下＝版の 行に 足すと 3行に なり 1画面を はみ出す（v10 実測 677px） */
  function grownVer() {
    setText(el('grown-ver'), 'はんすう ' + KZ.APP_VERSION + '・はっぱ ' + S.total + '・ずかん ' + S.zukan.length + '（' + zCount() + '／' + KZ.zukanAll().length + '）');
    if (refetch || KZ.saveBlocked) { setText(el('grown-ver'), el('grown-ver').textContent + '・きろくを よみなおした ' + refetch + 'かい・うわがきを とめた ' + (KZ.saveBlocked || 0) + 'かい'); }
    setText(el('grown-off'), offText());
    setText(el('grown-zl-stat'), 'ずかんの つながり ' + (global.ZL ? global.ZL.stat : 'なし'));
  }
  var holdTimer = null;
  function holdStart() { holdTimer = global.setTimeout(function () { holdTimer = null; renderGrown(); show('grown'); zlSync(); }, 1200); }
  function holdEnd() { if (holdTimer) { global.clearTimeout(holdTimer); holdTimer = null; } }

  /* ================= 版の 取りなおし（おかえりクエスト・オセロと同型） ================= */
  var UPD_KEY = 'kurukuru_upd';
  function tidyUrl() {
    if (!global.history || !global.history.replaceState) { return; }
    if (global.location.search.indexOf('v=') < 0) { return; }
    try { global.history.replaceState(null, '', global.location.pathname); } catch (e) { /* 見ためだけ */ }
  }
  function bootOk() { try { if (global.KU && global.KU.bootOk) { global.KU.bootOk(); } } catch (e) { /* おおいは 8秒で 自分で 消える */ } }
  function checkUpdate() {
    var x;
    if (!global.XMLHttpRequest) { bootOk(); return; }
    try { x = new global.XMLHttpRequest(); } catch (e) { bootOk(); return; }
    try { x.open('GET', 'version.txt?t=' + (new Date()).getTime(), true); } catch (e2) { bootOk(); return; }
    x.onreadystatechange = function () {
      var v;
      if (x.readyState !== 4) { return; }
      if (x.status !== 200) { bootOk(); return; }
      v = parseInt(String(x.responseText).replace(/[^0-9]/g, ''), 10);
      if (!(v > KZ.APP_VERSION) || screen !== 'home' || !global.KU || !global.KU.bootGo) { bootOk(); return; }
      /* 新しい 版＝おおいの まま 入れかえる（30秒の くりかえし止め・しまう しくみの とちゅうは 待つ＝KIDUI の D12） */
      global.KU.bootGo(v, UPD_KEY);
    };
    try { x.send(null); } catch (e5) { bootOk(); }
  }
  var cacheReady = false;
  function reloadIfIdle() {
    if (!cacheReady || screen !== 'home') { return; }
    cacheReady = false; global.location.reload();
  }
  /* 通信なしの じゅんび（K16・12/21 しげ「オフラインでひらけるための読み込みの数値」）＝端末へ しまえたかを 数つきで おとなのひと に出す。
     パソコンでは確かめられない（今のブラウザに しくみが無い）ので、実機で見る入口。わけを はなそう と 同じ 形に 数を 足した */
  var OFF_NAME = ['まだ しまっていない', 'しまいおわり＝つうしん なしで ひらける', 'あたらしい はんが あるか たしかめている', 'しまっている とちゅう', 'あたらしい はんを しまいおわり＝はじめの がめんで いれかわる', 'いちらんが みつからない'];
  var off = { err: false, loaded: 0, total: 0, done: false };
  function offText() {
    var ac = global.applicationCache, st = -1, n = '';
    if (!ac) { return 'つうしん なしの じゅんび：この たんまつに しまう しくみが ない'; }
    try { st = ac.status; } catch (e) { st = -1; }
    if (off.total) { n = '（' + Math.min(off.loaded, off.total) + '／' + off.total + ' ファイル・' + Math.floor(Math.min(off.loaded, off.total) * 100 / off.total) + '％）'; }
    return 'つうしん なしの じゅんび：' + (OFF_NAME[st] || 'わからない') + ((st === 3 || off.done) ? n : '') + (off.err ? '・しまえなかった（つうしんか ようりょう）。つうしんの ある ところで ひらきなおす' : '');
  }
  function showOff() { if (screen === 'grown') { setText(el('grown-off'), offText()); } }
  KZ.offText = offText;
  function watchOff() {
    var ac = global.applicationCache;
    if (!ac || !ac.addEventListener) { return; }
    ac.addEventListener('checking', function () { showOff(); }, false);
    ac.addEventListener('downloading', function () { off.err = false; off.done = false; off.loaded = 0; showOff(); }, false);
    ac.addEventListener('progress', function (ev) { off.err = false; off.loaded = ev && ev.loaded ? ev.loaded : off.loaded + 1; off.total = ev && ev.total ? ev.total : off.total; showOff(); }, false);
    ac.addEventListener('error', function () { off.err = true; showOff(); }, false);
    ac.addEventListener('cached', function () { off.err = false; off.done = true; off.loaded = off.total; showOff(); }, false);
    ac.addEventListener('updateready', function () { off.err = false; off.done = true; off.loaded = off.total; showOff(); }, false);
    ac.addEventListener('noupdate', function () { off.err = false; showOff(); }, false);
  }
  /* きろくの よみなおし（12/21 しげ「再起動したときに レベルが リセットされて やさしい に なっている ことが ある。再度起動すると もとに 戻る」）。
     原因は 実機で 未確定（推測＝開いた しゅんかんに 端末の 記録が まだ 読めず、はじめの 記録で 始まった）。
     そこで 開いて 少し あと・画面に もどった とき・あそびを 始める ときに 読みなおし、保存の 時刻が 新しい 記録なら そちらへ 切りかえる */
  var refetch = 0;
  function freshen() {
    var s2 = null;
    if (screen !== 'home') { return; }
    try { s2 = KZ.loadState(); } catch (e) { return; }
    if (!s2 || !((s2.saved || 0) > (S.saved || 0) || (!S.saved && (s2.total || 0) > (S.total || 0)))) { return; }
    S = s2; refetch++; renderHome();
  }
  function watchCache() {
    var ac = global.applicationCache;
    if (!ac || !ac.addEventListener) { return; }
    ac.addEventListener('updateready', function () {
      try { ac.swapCache(); } catch (e) { /* つぎに ひらいたときに 入れかわる */ }
      cacheReady = true; reloadIfIdle();
    }, false);
  }

  /* ================= 押したときの 受けとり ================= */
  function init() {
    var i;
    on('lv-1', function () { startRound(1); });
    on('lv-2', function () { startRound(2); });
    on('lv-3', function () { startRound(3); });
    on('zukan-btn', function () { Z.cat = 0; Z.all = false; renderZukan(); show('zukan'); });
    on('grown-zukan-all', function () { Z.cat = 0; Z.all = true; renderZukan(); show('zukan'); });   /* おとなのひと＝絵の見え方を 確かめる（きろくは 変えない） */
    KZ.preloadZukan();
    on('zukan-back', function () { closeBig(); Z.all = false; renderHome(); show('home'); });
    on('zb-close', closeBig);
    el('zukan-big').onclick = function (ev) { if ((ev.target || ev.srcElement) === el('zukan-big')) { closeBig(); } };   /* まわりの くらい ところを タップ＝とじる */
    on('play-back', function () { stopAnim(); try { KZ.snd.hush(); } catch (eh) { /* なくても */ } renderHome(); show('home'); });
    on('say-btn', sayQ);
    on('next-btn', onNext);
    on('hint-btn', onHint);
    on('res-again', function () { startRound(G.level); });
    on('res-up', function () { startRound(Math.min(3, G.level + 1)); });
    on('res-home', function () { renderHome(); show('home'); });
    el('choices').addEventListener('click', function (ev) {
      var t = ev.target, n = 0;
      while (t && n < 5) {
        if (t.getAttribute && t.getAttribute('data-i') !== null) { if (!AG.held()) { onChoice(parseInt(t.getAttribute('data-i'), 10)); } return; }
        t = t.parentNode; n++;
      }
    }, false);
    /* おとなのひと＝ながおし */
    var gb = el('grown-btn');
    gb.addEventListener('touchstart', function (ev) { ev.preventDefault(); holdStart(); }, false);
    gb.addEventListener('touchend', holdEnd, false);
    gb.addEventListener('touchcancel', holdEnd, false);
    gb.addEventListener('mousedown', holdStart, false);
    gb.addEventListener('mouseup', holdEnd, false);
    gb.addEventListener('mouseleave', holdEnd, false);
    on('grown-back', function () { renderHome(); show('home'); });
    on('grown-save', function () {
      S.name = String(el('grown-name').value || '').slice(0, 8);
      S.perRound = parseInt(el('grown-per').value, 10) === 10 ? 10 : 5;
      S.sound = el('grown-snd').value !== 'off'; S.voice = el('grown-voice').value !== 'off';
      KZ.snd.on = S.sound; KZ.snd.voice = S.voice;
      if (!S.sound && KZ.snd.keep) { try { KZ.snd.keep.pause(); } catch (ep) { /* つぎの タッチで もどる */ } }
      S.zlOn = el('grown-zl').value === 'on';
      KZ.saveState(S); renderHome(); show('home');
    });
    /* ずかんを ほかの アプリと つなぐ＝変えたら すぐ 保存して つなぎ直す（じどう＝息子の iPad だけ・この端末も＝この 端末でも 送る） */
    el('grown-zl').addEventListener('change', function () {
      S.zlOn = el('grown-zl').value === 'on';
      KZ.saveState(S); zlSync(); grownVer();
    }, false);
    on('reset-1', function () { el('reset-2').style.display = 'inline-block'; });
    on('reset-2', function () {
      var keep = { name: S.name, perRound: S.perRound, sound: S.sound, voice: S.voice, zlOn: S.zlOn };
      S = KZ.freshState(); S.saved = (new Date()).getTime(); S.name = keep.name; S.perRound = keep.perRound; S.sound = keep.sound; S.voice = keep.voice;
      if (keep.zlOn === true) { S.zlOn = true; }   /* ずかんの つながりの 設定は 子の きろくでは ない＝のこす */
      KZ.saveState(S); renderGrown(); setText(el('grown-ver'), 'きろくを けしました');
    });
    global.addEventListener('resize', function () {
      if (screen === 'play' && G) { paintChoices(); KZ.paintCanvas(el('q-before'), G.qs[G.idx].type === 'count' ? G.qs[G.idx].before : { base: G.qs[G.idx].base, mirror: 0, rot: 0 }, 0); if (G.qs[G.idx].type === 'count') { KZ.paintCanvas(el('q-after'), G.qs[G.idx].after, 0); } }
      if (screen === 'home') { renderHome(); }
    }, false);
    /* おとのためし（おとなのひと）＝みじかい 音を 鳴らし、そのときの 状態を 画面に 出す（写し元＝こころの じゅんび grown-snd-test）。
       resume は あとから 効くので、少し 待って もう一度 状態を 書く */
    on('grown-snd-test', function () {
      var was = KZ.snd.on, r;
      KZ.snd.on = true; KZ.snd.unlock();
      r = KZ.snd.play('ok');
      KZ.snd.on = was;
      setText(el('grown-snd-res'), (r ? 'ならしました' : 'おとが つくれません') + '（' + KZ.snd.status() + '）');
      global.setTimeout(function () {
        setText(el('grown-snd-res'), (r ? 'ならしました' : 'おとが つくれません') + '（' + KZ.snd.status() + '）');
      }, 600);
    });
    /* 画面が かくれたら むおんの ループを 止める（つぎの タッチで また ながす） */
    doc.addEventListener('visibilitychange', function () { if (doc.hidden && KZ.snd.keep) { try { KZ.snd.keep.pause(); } catch (ev) { /* つぎの タッチで もどる */ } } }, false);
    /* 押した 手ごたえ（へこんで 戻る）と ピンチの 拡大止め */
    KZ.pressFeel(doc);
    if (ku('decorate')) { global.KU.decorate(); }   /* ボタンの 絵（data-ic）。字は 変えない */
    /* おと＝さいしょの タッチで おこす。ボタンを おしたら「ぽっ」 */
    KZ.snd.on = (S.sound !== false); KZ.snd.voice = (S.voice !== false);
    doc.addEventListener('touchend', function () { KZ.snd.unlock(); }, false);
    doc.addEventListener('click', function (ev) {
      KZ.snd.unlock();
      if (ev.target && ev.target.tagName === 'BUTTON') { KZ.snd.play('tap'); }
    }, false);
    tidyUrl();
    watchCache();
    global.setTimeout(freshen, 700); global.setTimeout(freshen, 2500); global.setTimeout(freshen, 6000);
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden) { freshen(); } }, false);
    global.addEventListener('pageshow', function () { freshen(); }, false);
    watchOff();
    renderHome();
    show('home');
    zlSync();   /* ずかんの つながり＝開いた とき 1回（つながない 端末では 何も しない） */
    for (i = 0; i < 1; i++) { /* 何もしない（lint 用の空ループを避けるための形） */ }
  }

  if (doc.readyState === 'loading') { doc.addEventListener('DOMContentLoaded', init, false); } else { init(); }
})(window);
