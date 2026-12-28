/* Anonymous notes on how the game is played: opened, which ponds are begun, won, lost or left, and where people stop.
   Nothing is sent before the player says yes, and "off" in Settings, Privacy deletes what was sent.
   The notes carry a random number made for this only. It is never the player's name or the secret in scores.js, and a race's
   score is left out, because a score could be matched to a name on the leaderboard. The server is server/log.ts.
   ui.js calls in at the places marked LOG. Loaded last. */
(function () {
  'use strict';
  var conf = window.FROG_LOG || {}, KEY = 'frogpond.log', MOST = 200, NEW_VISIT = 30 * 60000;
  var Core = window.FrogCore, K = window.FrogDaily.kit;
  var $ = function (id) { return document.getElementById(id); };

  // ok: the answer (true, false, or missing while not asked). n: the last note's number. visit, secs: this visit and how long it
  // has been on the screen. at: when it was last seen. wait: notes not sent yet. fresh: this phone had no progress when it began.
  var mem = {};
  try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* start fresh */ }
  if (!mem.id) begin();
  function begin() {
    var s = {}; try { s = JSON.parse(localStorage.getItem('frogpond.v1')) || {}; } catch (e) { /* none */ }
    var id = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (n) { return ('0' + n.toString(16)).slice(-2); }).join('');
    mem = { ok: mem.ok, id: id, n: 0, visit: 0, secs: 0, at: 0, wait: [], fresh: !(s.unlocked > 1 || (s.stars || []).length), line: false };
  }
  function store() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* this visit only */ } }
  function place() {
    if (window.ReactNativeWebView) return 'app';
    return navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches) ? 'home' : 'web'; // home: the website, kept on the home screen
  }

  // ---------- time on the screen ----------
  var from = document.hidden ? 0 : Date.now();
  function count() { var t = Date.now(); if (from) mem.secs += Math.max(0, t - from) / 1000; if (from) from = t; }

  // ---------- notes ----------
  function note(kind, pond, info) {
    if (!conf.url || mem.ok === false) return;
    count(); mem.at = Date.now();
    var o = { n: ++mem.n, v: mem.visit, k: kind, s: Math.round(mem.secs) };
    if (pond) o.p = pond;
    if (info) o.i = info;
    mem.wait.push(o);
    if (mem.wait.length > MOST) mem.wait.shift();
    store();
  }
  var sending = false, soon = 0;
  function post(q, last) { return fetch(conf.url, { method: 'POST', body: JSON.stringify(q), keepalive: !!last }).then(function (r) { return r.json(); }); } // no content-type: sent without asking the server first
  // Notes stay on the phone until the server has them. One sent twice counts once (the server goes by id and number).
  function send(last) {
    if (mem.ok !== true || !conf.url || !mem.wait.length || (sending && !last)) return;
    var id = mem.id, part = mem.wait.slice(0, 100), top = part[part.length - 1].n;
    sending = true;
    post({ do: 'log', id: id, place: place(), game: String(window.FROG_VERSION || window.FROG_GAME || ''), fresh: mem.fresh, notes: part }, last).then(function (d) {
      sending = false;
      if (mem.id !== id || d.error === 'busy' || d.error === 'server') return;
      mem.wait = mem.wait.filter(function (o) { return o.n > top; }); store(); // also when the server refuses them for good
      if (mem.wait.length) later();
    }, function () { sending = false; });
  }
  function later() { clearTimeout(soon); soon = setTimeout(send, 1500); }

  // ---------- the pond being played ----------
  var P = null; // { S, V, kind, pond, lines, secs }
  function so() { // how far this try got
    count();
    var S = P.S, i = { pct: Math.min(100, Math.floor(100 * S.jar / S.need)), lines: P.lines, secs: Math.round(mem.secs - P.secs) };
    if (P.kind === 'race') delete i.pct;
    if (S.saved) i.bugs = S.saved;
    return i;
  }
  var realDraw = Core.draw;
  Core.draw = function (S) {
    var ev = realDraw.apply(this, arguments);
    if (ev && P && P.S === S) { P.lines++; if (!mem.line) { mem.line = true; note('line', P.pond); later(); } }
    return ev;
  };
  function name(what) { return P.kind ? P.kind + '-' + what : what; } // 'win', 'race-end', 'challenge-win'
  // A try begins. One still open was left for it (Restart).
  function pond(S, V, L, i) {
    away();
    count(); P = { S: S, V: V, kind: L.daily || '', pond: L.daily ? 0 : i + 1, lines: 0, secs: mem.secs };
    note(name('start'), P.pond); later();
  }
  function end(won, F) {
    if (!P) return;
    var i = so();
    if (won) { i.pct = 100; i.stars = F.stars; i.left = F.spare; }
    else if (!P.kind) i.why = P.V.outOfTime ? 'time' : P.S.moves > 0 ? 'lines' : 'moves';
    note(name(P.kind === 'race' ? 'end' : won ? 'win' : 'lose'), P.pond, i); P = null; later();
  }
  function away() { if (!P) return; note(name('left'), P.pond, so()); P = null; later(); }

  // Lives (lives-v1): the last life gone, a friend asked for one, one taken. A lost life is already a 'lose'.
  document.addEventListener('froglives', function (e) {
    var d = e.detail || {}, k = { out: 'life-out', asked: 'life-asked', got: 'life-got' }[d.what];
    if (k) { note(k, d.pond, { lives: d.left }); later(); }
  });

  // ---------- visits ----------
  function visit() { // back within half an hour is still the same visit
    if (mem.visit && Date.now() - mem.at < NEW_VISIT) return;
    mem.visit++; mem.secs = 0; if (P) P.secs = 0;
    note('open'); later();
  }
  function screenNow() {
    if (P) return P.kind || 'pond';
    if (!$('result').hidden && !$('game').hidden) return 'result';
    return !$('title').hidden ? 'title' : !$('map').hidden ? 'map' : 'daily'; // daily: the leaderboards and friends
  }
  function hide() {
    if (!from) return;
    count(); from = 0;
    var i = P ? so() : {}; i.on = screenNow();
    note('hide', P ? P.pond : 0, i); send(true);
  }
  function back() { if (from) return; from = Date.now(); visit(); send(); }
  document.addEventListener('visibilitychange', function () { if (document.hidden) hide(); else back(); });
  window.addEventListener('pagehide', hide);
  window.addEventListener('pageshow', function () { if (!document.hidden) back(); });
  window.addEventListener('online', function () { later(); });

  // ---------- the question, and the switch in Settings ----------
  function answer(ok) {
    if (ok) { mem.ok = true; if (!mem.visit) visit(); store(); send(); return; }
    var sent = mem.ok === true, id = mem.id;
    mem.ok = false; begin(); store();
    if (sent) forget(id);
  }
  function forget(id) { // kept until the server has done it, in case there is no connection now
    mem.forget = id; store();
    post({ do: 'forget', id: id }).then(function (d) { if (!d.error) { delete mem.forget; store(); } }, function () { /* at the next start */ });
  }
  function p(text) { return K.el('p', '', text); }
  function ask() {
    if (mem.ok !== undefined || !conf.url) return;
    if ($('load') || $('title').hidden || K.carded()) { setTimeout(ask, 400); return; }
    K.card('Help the Frogs?', [p('May the game send us anonymous notes on how you play, like which ponds you win, lose or leave?'), K.el('p', 'dy-small', 'No name and no ads. You can change this any time in Settings, under Privacy.')],
      [['Yes, that\u2019s fine', 'btn-green', function () { answer(true); }], ['No thanks', 'btn-blue', function () { answer(false); }]]);
    setTimeout(ask, 400); // something else may take the card's place
  }
  function privacy() {
    $('menu').hidden = true; $('btnMenu').setAttribute('aria-expanded', 'false');
    var on = mem.ok === true;
    K.card('Privacy', [
      p('Play notes are ' + (on ? 'on.' : 'off.')),
      K.el('p', 'dy-small', 'They tell us when the game is opened and which ponds are won, lost or left, under a random number and never your name. We delete them after a year, or at once when you turn them off.'),
      K.el('p', 'dy-small', 'If you join a leaderboard, we keep the name you choose, your scores and your friends. We never sell or share any of it.')],
    [[on ? 'Turn play notes off' : 'Turn play notes on', on ? 'btn-red' : 'btn-blue', function () { answer(!on); privacy(); }], ['Done', 'btn-green']]);
  }
  if (conf.url) {
    var b = K.el('button', 'btn btn-blue'); b.type = 'button'; b.id = 'btnPrivacy'; b.appendChild(K.el('span', '', 'Privacy'));
    b.addEventListener('click', privacy);
    document.querySelector('#menu .panel-in').appendChild(b);
    if (mem.forget) forget(mem.forget);
    if (from) visit();
    send(); ask();
  }
  window.FrogLog = { pond: pond, end: end, away: away, waiting: function () { return mem.wait.slice(); } };
})();
