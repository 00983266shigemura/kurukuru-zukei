/* ===== AGAIN 1＝息子向けアプリ 共通の「まちがえたとき」の 部品（正本＝vault 30_generated/governance/cc_harness/kid_app/ui_kit/again.js）=====
   しげ指示 12/26「すぐにもう一回選ばせるのではなく、一度間違ったという状態にして、次の問題に進み、もう一度チャレンジさせる」。
   1回目の まちがい（じかんぎれも）＝その場では えらびなおせない。答えは まだ 見せず「つぎへ」。
   → 同じ 問題を 2問 あとに もう いちど（少なくとも 1問 はさむ）。こたえの 場所を かえ、ヒントを はじめから 出す（retry）。
   → そこでも まちがえたら 答えと わけを 見せて おしまい（1問に つき 1回だけ＝かならず おわる）。
   さいごの 問題で まちがえた ときは、あいだに べつの 問題を 1つ はさむ（extra＝点と レベルに 数えない・まちがえたら すぐ 答え）。
   古い Safari（iOS 10.3.3）で 動く 書き方だけ（var と function）。 */
(function (global) {
  'use strict';
  var AG = { gate: true, until: 0 }, tOpen = null, tNext = null;
  /* 1回目の まちがいの ことば（6本 共通）。つぎの 問題での やり方を 1つだけ 言う */
  AG.MSG = 'あとで もう いちど チャレンジしよう。つぎは ぜんぶ みてから えらんでね';
  AG.HEAD = 'もう いちど チャレンジ！ ';
  function now() { return new Date().getTime(); }
  /* 出た すぐの 連打（つぎへ の 2度おし）を 受けない。dim＝もう いちど の 問題は うすくして、ヒントを 見る 間を おく */
  AG.hold = function (box, ms, dim) {
    if (tOpen) { global.clearTimeout(tOpen); tOpen = null; }
    box.style.opacity = '';
    AG.until = AG.gate ? now() + ms : 0;
    if (dim && AG.gate) { box.style.opacity = '0.45'; tOpen = global.setTimeout(function () { tOpen = null; box.style.opacity = ''; }, ms); }
  };
  AG.held = function () { return now() < AG.until; };
  /* まちがえた あとの「つぎへ」は 少し おいて 出す＝よく 見ずに 進むほうが 早い、に しない。ok()＝まだ その 問題の 画面か */
  AG.later = function (show, ms, ok) {
    AG.stop();
    if (!AG.gate) { show(); return; }
    tNext = global.setTimeout(function () { tNext = null; if (ok()) { show(); } }, ms);
  };
  AG.stop = function () { if (tNext) { global.clearTimeout(tNext); tNext = null; } };
  AG.clone = function (q) { var o = {}, k; for (k in q) { if (Object.prototype.hasOwnProperty.call(q, k)) { o[k] = q[k]; } } return o; };
  /* list[idx] を もう いちど 出す 予定を 入れる。
     mid(q)＝その まえに 割りこめない 問題（おはなしの つづき）・filler()＝さいごの ときに はさむ 問題（なければ null）・make(q)＝もう いちど の 形に する（なければ そのまま 写す） */
  AG.put = function (list, idx, mid, filler, make) {
    var at, f, rq = AG.clone(list[idx]);
    if (make) { rq = make(rq) || rq; }
    rq.retry = true;
    if (idx === list.length - 1) { f = filler ? filler() : null; if (f) { f.extra = true; list.push(f); } }
    at = Math.min(list.length, idx + 3);
    while (at < list.length && mid && mid(list[at])) { at++; }
    list.splice(at, 0, rq);
    return at;
  };
  /* 見せる じゅんばん（中の 番号は かえない）＝こたえの 場所を かならず 前と かえる。ans＝こたえの 番号（1つ） */
  AG.order = function (n, ans, shuffle) {
    var a = [], i, t, o;
    for (i = 0; i < n; i++) { a.push(i); }
    for (t = 0; t < 40; t++) { o = shuffle(a.slice(0)); if (n < 2 || o[ans] !== ans) { return o; } }
    o = a.slice(1); o.push(a[0]); return o;
  };
  /* 画面の えらぶ物を 中の 番号（data-i）の じゅんに ならべた 配列 */
  AG.nodes = function (list) { var o = [], i; for (i = 0; i < list.length; i++) { o[parseInt(list[i].getAttribute('data-i'), 10)] = list[i]; } return o; };
  global.AGAIN = AG;
})(window);
