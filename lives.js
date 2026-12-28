/* Lives: a failed pond costs one, and all of them come back together, some time after the first was lost. The numbers are in lives-config.js. The count, the pill on the first
   screen and the map, the hearts on the result card, and the card for someone who has none left. Never in the Daily Race or the
   Daily Challenge. ui.js calls in at the places marked LIVES; friends.js has the asking and sending.
   Loaded before ui.js, so everything of daily.js and friends.js is looked up only when it is needed. */
(function () {
  'use strict';
  var C = Object.assign({ on: false, max: 5, minutes: 60, free: 10 }, window.FROG_LIVES), Core = window.FrogCore, Snd = window.FrogAudio, WAIT = C.minutes * 60000, HOUR = C.minutes === 60 ? 'an hour' : C.minutes + ' minutes';
  var $ = function (id) { return document.getElementById(id); };
  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'lives.css' + (window.FROG_VERSION ? '?v=' + window.FROG_VERSION : ''); document.head.appendChild(css);
  var HEART = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 30"><path d="M16 27.500C7 21 2.500 16 2.500 10.200A7.200 7.200 0 0 1 16 6.800a7.200 7.200 0 0 1 13.500 3.400C29.500 16 25 21 16 27.500z" fill="#f0434a" stroke="#072026" stroke-width="3" stroke-linejoin="round"/><path d="M7 11.500a3.600 3.600 0 0 1 3.200-3.800" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" opacity=".85"/></svg>';

  // ---------- the count ----------
  // n: lives left. t: when the first one went, which is when the wait for all of them began. It means nothing while n is the most.
  var KEY = 'frogpond.lives', mem = { n: C.max, t: 0 };
  try { Object.assign(mem, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* start with all of them */ }
  function store() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* ignore */ } }
  function count() {
    var now = Date.now();
    if (mem.n >= C.max) return (mem.n = C.max);
    if (now < mem.t) { mem.t = now; store(); } // the phone's clock was put back
    if (now - mem.t >= WAIT) { mem.n = C.max; store(); }
    return mem.n;
  }
  function next() { return count() >= C.max ? 0 : mem.t + WAIT - Date.now(); } // ms until they are back
  function clock() { var s = Math.max(0, Math.ceil(next() / 1000)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function costs(i) { return C.on && i >= C.free && !!Core.LEVELS[i] && !Core.LEVELS[i].daily; }
  function may(i) { return !costs(i) || count() > 0; }
  // For whoever wants to know: 'lost', 'out' (that was the last one), 'asked' and 'got' (from a friend), with the pond counted from 1.
  function say(what, i) { try { document.dispatchEvent(new CustomEvent('froglives', { detail: { what: what, pond: i === undefined ? null : i + 1, left: count() } })); } catch (e) { /* nobody needs it */ } }

  // A pond was failed. V.life is set so that one try never costs two.
  function fail(i, V) {
    if (!costs(i) || V.life) return;
    var n = count(); V.life = true; if (!n) return;
    if (n === C.max) mem.t = Date.now();
    mem.n = n - 1; store(); pills(); say('lost', i); if (!mem.n) say('out', i);
  }
  function add() { if (count() >= C.max) return false; mem.n++; store(); pills(); say('got'); return true; }

  // ---------- what the player sees ----------
  function kit() { return window.FrogDaily.kit; }
  function friends() { return window.FrogFriends && window.FrogFriends.askLife ? window.FrogFriends : null; }
  function el(tag, cls, inner) { var e = document.createElement(tag); if (cls) e.className = cls; if (inner !== undefined) e.innerHTML = inner; return e; }
  function hearts(n, lost) { // lost: the one after them has just gone
    var h = el('div', 'hearts'); h.setAttribute('aria-label', n + ' of ' + C.max + ' lives');
    for (var k = 0; k < C.max; k++) h.appendChild(el('i', k < n ? 'on' : lost && k === n ? 'lost' : '', HEART));
    return h;
  }
  var made = [];
  function pill(host) {
    var b = el('button', 'lives-pill', HEART + '<b></b><span></span>'); b.type = 'button';
    b.addEventListener('click', function () { Snd.start(); Snd.sfx.tap(); card(); }); $(host).appendChild(b); made.push(b);
  }
  function pills() {
    if (!$('title').hidden || !$('map').hidden) drawPills();
    var left = clock(); document.querySelectorAll('.lives-clock').forEach(function (e) { e.textContent = count() >= C.max ? '' : 'All ' + C.max + ' back in ' + left; });
  }
  function drawPills() {
    var n = count(), full = n >= C.max, at = 0;
    try { at = (JSON.parse(localStorage.getItem('frogpond.v1')) || {}).unlocked || 0; } catch (e) { /* none shown */ }
    made.forEach(function (b) {
      b.hidden = at <= C.free; // nothing to see until a pond can cost one
      b.querySelector('b').textContent = n; b.querySelector('span').textContent = full ? 'Full' : clock();
      b.setAttribute('aria-label', n + ' of ' + C.max + ' lives');
    });
  }

  // On the result card of a lost pond.
  function result(won, i) {
    var box = $('resLives');
    if (!box) { box = el('div'); box.id = 'resLives'; $('resStreak').insertAdjacentElement('beforebegin', box); }
    box.textContent = ''; box.hidden = won || !costs(i);
    if (box.hidden) return;
    box.appendChild(hearts(count(), true)); box.appendChild(el('span', 'lives-clock')); pills();
  }

  // The card about lives. pond: the one that can't be started now, and starts from here as soon as there is a life again.
  function card(pond) {
    var K = kit(), F = friends(), n = count(), stop = pond !== undefined, gift = F && F.life(), row = [], line = el('p');
    var body = [hearts(n), line, el('p', 'lives-clock')];
    line.textContent = n >= C.max ? 'All full! A failed pond costs a life.' : n ? 'All ' + C.max + ' come back ' + HOUR + ' after you lose the first one.' : gift ? '' : 'Your frogs need a rest. The first ' + C.free + ' ponds and the daily ponds don\u2019t need lives.';
    if (gift && n < C.max) line.textContent = gift.name + ' sent you a life!';
    if (stop && n) row.push(['Play', 'btn-green', function () { window.FrogPond.start(pond); }]);
    if (gift && n < C.max) row.push(['Take it', 'btn-gold', function () { var show = function () { card(pond); }; F.takeLife().then(show, show); }]);
    if (F && n < C.max && !gift) row.push(['Ask a friend', 'btn-gold', function () { F.askLife(function () { card(pond); }); }]);
    if (stop && !n) row.push(['Daily Race', 'btn-blue', function () { window.FrogDaily.open('race'); }]);
    row.push([stop ? 'Back' : 'OK', stop ? 'btn-blue' : 'btn-green']);
    K.card(n ? 'Lives' : 'Out of Lives', body, row); pills();
    var asked = Date.now(), mine = body[0], look = setInterval(function () { // open until a life arrives, by the clock or from a friend
      if (!mine.isConnected) { clearInterval(look); return; }
      if (count() !== n || !gift && F && F.life()) { clearInterval(look); if (count() > n) Snd.sfx.star(); card(pond); return; }
      if (F && !n && !document.hidden && Date.now() - asked > 20000) { asked = Date.now(); F.refresh(); }
    }, 500);
  }

  // Leaving a pond that has begun counts as failing it, or nobody would ever lose a life. So it asks first.
  function sure(i, S, V, go) {
    if (!costs(i) || !S || !V || V.fresh || S.over || V.life) { go(); return; }
    kit().card('Give Up?', [hearts(count()), el('p', '', 'Leaving this pond costs a life.')], [['Keep playing', 'btn-green'], ['Give up', 'btn-red', function () { if (!S.over) fail(i, V); go(); }]]);
  }

  if (C.on) { pill('title'); pill('map'); pills(); setInterval(pills, 500); }
  window.FrogLives = { on: C.on, max: C.max, count: count, costs: costs, may: may, fail: fail, add: add, card: card, sure: sure, result: result, say: say, hearts: hearts,
    icon: 'data:image/svg+xml,' + encodeURIComponent(HEART), text: 'From here on, a failed pond costs a life. You have ' + C.max + ', and they all come back ' + HOUR + ' after you lose the first one. The first ' + C.free + ' ponds and the daily ponds are always free.' };
})();
