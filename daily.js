/* The daily ponds: the Daily Race (60 seconds, highest score wins, leaderboard) and the Daily Challenge (one very
   hard pond, three tries, and a leaderboard each month for the most ponds beaten). Their screens, their part of the game screen, and what happens when one ends.
   ui.js plays the ponds as usual and calls FrogDaily at the few places marked DAILY. */
(function () {
  'use strict';
  var Core = window.FrogCore, Days = window.FrogDays, Scores = window.FrogScores, Snd = window.FrogAudio, UI = window.FrogPond;
  var VQ = window.FROG_VERSION ? '?v=' + window.FROG_VERSION : '';
  var $ = function (id) { return document.getElementById(id); };
  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'daily.css' + VQ; document.head.appendChild(css);

  // ---------- what this phone remembers ----------
  var SAVE = 'frogpond.daily', mem = { race: {}, ch: {}, streak: 0, lastWin: '', total: 0, pend: null, owed: [], wish: '', how: 0 }; // pend: a win the leaderboard doesn't have yet. owed: races it doesn't have yet. wish: a name typed without a connection. how: the card that shows how to draw has been seen
  try { Object.assign(mem, JSON.parse(localStorage.getItem(SAVE)) || {}); } catch (e) { /* start fresh */ }
  function store() { try { localStorage.setItem(SAVE, JSON.stringify(mem)); } catch (e) { /* ignore */ } }
  // The server's clock decides which day it is once it has answered, so a phone with the wrong date still gets today's pond.
  var skew = 0;
  function now() { return Date.now() + skew; }
  function today() { return Days.dayOf(now()); }
  function raceMem() { if (mem.race.day !== today()) { mem.race = { day: today(), best: 0, runs: 0 }; store(); } return mem.race; }
  function chMem() { if (mem.ch.day !== today()) { mem.ch = { day: today(), used: 0, won: 0, pct: 0 }; store(); } return mem.ch; }
  function streak() { return mem.lastWin && Days.dayNumber(today()) - Days.dayNumber(mem.lastWin) <= 1 ? mem.streak : 0; }

  // A race is kept here from the moment it ends until the leaderboard has it, so closing the game or losing the connection
  // doesn't lose the score. The server takes one for a week. Of several on one day only the best matters.
  var WEEK = 7 * 86400000;
  mem.owed = (mem.owed || []).filter(function (o) { return o && o.run && Date.now() - o.at < WEEK; });
  function owe(o) {
    var same = mem.owed.filter(function (q) { return q.day === o.day; })[0];
    if (same && same.score >= o.score) return;
    mem.owed = mem.owed.filter(function (q) { return q !== same; }).concat(o); store();
  }
  function paid(o) { mem.owed = mem.owed.filter(function (q) { return q !== o; }); store(); }

  // ---------- the screens ----------
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }
  function pic(name, cls) { var i = el('img', cls); i.src = 'assets/' + name + '.webp' + VQ; i.alt = ''; i.draggable = false; return i; }
  function button(cls, text, fn) { var b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', function () { Snd.start(); Snd.sfx.tap(); fn(); }); return b; }
  function num(n) { return Number(n).toLocaleString('en'); }

  // ---------- sharing ----------
  // FrogShare(text, link): the phone's own share sheet, or the text on the clipboard where there is none. Answers 'shared',
  // 'copied', or '' if the player changed their mind or neither worked. The iPhone app can offer its own as FrogApp.share.
  var GAME_LINK = 'https://b-barhoum.github.io/hungry-frogs/';
  function copy(all) {
    function byHand() {
      var t = el('textarea'), ok = false; t.value = all; t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.appendChild(t); t.select();
      try { ok = document.execCommand('copy'); } catch (e) { /* not allowed */ }
      t.remove(); return ok ? 'copied' : '';
    }
    return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(all).then(function () { return 'copied'; }, byHand) : Promise.resolve(byHand());
  }
  window.FrogShare = function (text, link) {
    link = link || GAME_LINK;
    var all = text + ' ' + link;
    if (window.FrogApp && window.FrogApp.share) return Promise.resolve(window.FrogApp.share(text, link)).then(function () { return 'shared'; }, function () { return ''; });
    if (!navigator.share) return copy(all);
    return navigator.share({ text: text, url: link }).then(function () { return 'shared'; }, function (e) { return e && e.name === 'AbortError' ? '' : copy(all); });
  };
  function shareButton(words, text) {
    var b = button('btn btn-blue dy-share', '', function () {
      window.FrogShare(text).then(function (how) {
        if (how !== 'copied') return;
        w.textContent = 'Copied, now paste it to a friend'; setTimeout(function () { w.textContent = words; }, 2600);
      });
    }), w = el('span', '', words);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.500L12 3.500l4 4M6 11H5v9h14v-9h-1" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    b.appendChild(w); return b;
  }

  var screen = el('section', 'screen'); screen.id = 'daily'; screen.hidden = true;
  screen.innerHTML = '<div class="dy-bg"></div><div class="dy-dim"></div>' +
    '<button class="round-btn dy-back" type="button" aria-label="Back"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
    '<div class="dy-tabs" role="tablist"><button type="button" role="tab" data-tab="race">Race</button><button type="button" role="tab" data-tab="challenge">Challenge</button></div>' +
    '<div class="dy-main"></div><div class="dy-foot"></div>';
  $('app').appendChild(screen);
  var main = screen.querySelector('.dy-main'), foot = screen.querySelector('.dy-foot'), tab = 'race', cameFrom = 'title';
  screen.querySelector('.dy-back').addEventListener('click', function () { Snd.sfx.tap(); close(); });
  screen.querySelectorAll('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { Snd.start(); Snd.sfx.tap(); last = null; months = allTime = false; show(b.dataset.tab); }); });

  function open(which) { if (!$('map').hidden) cameFrom = 'map'; else if (!$('title').hidden) cameFrom = 'title'; UI.leave(); months = allTime = false; show(which || tab); }
  function close() { screen.hidden = true; last = null; lastTry = null; if (cameFrom === 'map') UI.showMap(-1); else UI.showTitle(); }
  // A finished race waits for a name: nothing else on this screen can be used until there is one.
  function must() { return !!last && (last.state === 'name' || last.state === 'joining'); }
  function show(which) {
    if (!must() && Scores.on() && !Scores.name() && !mem.wish && mem.owed.length) { // the game was closed before a name was typed
      var o = mem.owed[mem.owed.length - 1];
      last = { score: o.score, day: o.day, kept: true, owed: o, book: Promise.resolve(), state: 'name' };
    }
    if (must()) { which = 'race'; allTime = false; }
    tab = which; screen.hidden = false; $('game').hidden = true; $('title').hidden = true; $('map').hidden = true;
    screen.querySelectorAll('[data-tab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === tab)); });
    if (tab === 'race') { drawRace(); fetchBoard(); fetchTitles(); } else { drawChallenge(); fetchWins(); }
  }
  // For a moment after a pond ends the buttons don't answer, so a tap meant for the pond can't press one.
  function settle() { screen.classList.add('settling'); setTimeout(function () { screen.classList.remove('settling'); }, 1200); }
  screen.addEventListener('click', function (e) { if (screen.classList.contains('settling')) { e.preventDefault(); e.stopPropagation(); } }, true);
  // "4h 12m" until the next pond; checked once a second while the screen is open.
  function left() { var s = Math.max(0, Math.floor((Days.nextDay(now()) - now()) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? h + 'h ' + m + 'm' : m ? m + 'm ' + (s % 60) + 's' : s + 's'; }
  var shownDay = today();
  setInterval(function () {
    if (screen.hidden) return;
    var c = screen.querySelector('.dy-next b'); if (c) c.textContent = left();
    if (today() !== shownDay) { shownDay = today(); board = null; wins = null; titles = null; titlesState = 'load'; lastTry = null; if (must()) fetchBoard(); else show(tab); } // a finished race stays on the screen
  }, 1000);

  function panel(title, sub, frog, look) {
    main.textContent = ''; foot.textContent = '';
    var p = el('div', 'panel-in dy-panel');
    p.appendChild(el('p', 'dy-sub', sub));
    add(main, add(el('div', 'dy-card'), pic(frog, 'dy-king'), add(el('div', 'panel dy-frame'), add(el('div', 'ribbon' + (look || '')), el('h2', '', title)), p, pic('lotus', 'corner l'), pic('lotus', 'corner r'))));
    return p;
  }
  // A small card over everything, for a question or an explanation. For a moment it ignores taps meant for what was under it.
  var card = null;
  function hideCard() { if (card) { card.remove(); card = null; } }
  function showCard(title, body, buttons) {
    hideCard();
    var at = Date.now(), box = el('div', 'dy-ask'), p = el('div', 'panel-in'), row = el('div', 'dy-askrow');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
    body.forEach(function (b) { p.appendChild(b); });
    buttons.forEach(function (b) { row.appendChild(button('btn ' + b[1], '', function () { if (Date.now() - at < 400) return; hideCard(); if (b[2]) b[2](); })).appendChild(el('span', '', b[0])); });
    p.appendChild(row);
    add(box, add(el('div', 'panel'), add(el('div', 'ribbon'), el('h2', '', title)), p));
    $('app').appendChild(box); card = box;
  }
  // Someone who opens a daily pond before ever finishing pond 1 has not been shown how to draw a line.
  function knows() {
    if (mem.how) return true;
    try { var s = JSON.parse(localStorage.getItem('frogpond.v1')) || {}; return s.unlocked > 1 || (s.stars || []).length > 0; } catch (e) { return false; }
  }
  function teach(what, go) {
    if (knows()) { go(); return; }
    var demo = el('div', 'dy-how'), row = add(el('div'), pic('king-idle'), pic('token-red'), pic('token-red'), pic('token-red'), el('i', 'line'), el('i', 'finger'));
    demo.appendChild(row); demo.setAttribute('aria-hidden', 'true');
    showCard('How to Play', [demo, el('p', '', 'Put your finger on a frog, drag through three or more shapes of its colour, then let go.'), el('p', '', what)],
      [['Got it', 'btn-green', function () { mem.how = 1; store(); go(); }]]);
  }
  function next(text) { return add(el('p', 'dy-next', text + ' '), el('b', '', left())); }

  // ---------- Daily Race ----------
  var board = null, boardState = 'load', last = null; // last: the race just finished { score, day, record, owed, book, state, board }
  var SAY = { off: 'The leaderboard isn\u2019t switched on yet.', offline: 'Can\u2019t reach the leaderboard. Check your connection.', old: 'There\u2019s a newer version of the game. Update it, or close it and open it again, to post scores.', busy: 'That\u2019s a lot of races! Take a short break, then try again.',
    taken: 'Someone already has that name. Try another.', rude: 'Please pick a friendlier name.', name: 'Use 2 to 12 letters or numbers.',
    kept: 'No connection. Your score is kept, and it will be posted when you\u2019re back online.',
    tries: 'That win couldn\u2019t be added: today\u2019s three tries were already used.' };
  function say(e) { return SAY[e.code] || 'That score couldn\u2019t be posted.'; }
  function gotBoard(d) { skew = d.now - Date.now(); if (d.day === today()) { if (among()) { fetchAmong(); return; } board = d; boardState = 'ok'; } }
  // FRIENDS: the board shows everyone, or only this player and their friends. The one it shows is also the one to catch in a race.
  function among() { return !!mem.among && !!window.FrogFriends; }
  function fetchAmong() {
    return Scores.board(true).then(function (d) { skew = d.now - Date.now(); if (!among() || d.day !== today()) return; board = d; boardState = 'ok'; if (last && last.board && last.day === d.day) last.board = d; redrawRace(); },
      function (e) { if (!board) { boardState = e.code; redrawRace(); } });
  }
  function whoSwitch() {
    var s = el('div', 'fr-switch');
    [['Everyone', false], ['Friends', true]].forEach(function (w) {
      var b = button('', w[0], function () { if (among() === w[1]) return; mem.among = w[1]; store(); board = null; boardState = 'load'; if (last) last.board = null; drawRace(); if (w[1]) fetchAmong(); else Scores.board().then(function (d) { gotBoard(d); redrawRace(); }, function (e) { boardState = e.code; redrawRace(); }); });
      b.setAttribute('aria-pressed', String(among() === w[1])); s.appendChild(b);
    });
    return s;
  }
  function fetchBoard() {
    if (!last) flush();
    if (among()) { fetchAmong(); return; } // FRIENDS
    Scores.board().then(function (d) { gotBoard(d); redrawRace(); }, function (e) { if (!board) { boardState = e.code; redrawRace(); } });
  }
  function redrawRace() { if (tab === 'race' && !screen.hidden && !typing() && !must()) drawRace(); }
  function typing() { return document.activeElement && document.activeElement.id === 'dyName'; }

  // SAFETY (safety.js): a tap on someone's name reports or hides it.
  function tapName(e, r) { return window.FrogSafety ? window.FrogSafety.tap(e, r) : e; }
  function tapHint(list) { return window.FrogSafety ? window.FrogSafety.hint(list) : null; }
  function row(r, cls) {
    var d = el('li', 'dy-row' + (r.rank <= 3 ? ' p' + r.rank : '') + (r.me ? ' me' : '') + (cls || ''));
    return add(d, el('span', 'dy-rank', r.rank), tapName(el('span', 'dy-name', r.name), r), r.me ? el('em', '', 'You') : null, el('b', '', num(r.score)));
  }
  function nameForm(label, value, go, redraw) {
    var f = el('form', 'dy-form'), i = el('input'), b = el('button', 'btn btn-green dy-join', label), msg = el('small', 'dy-msg');
    i.id = 'dyName'; i.maxLength = 12; i.placeholder = 'Your name'; i.value = value || ''; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('aria-label', 'Your name on the leaderboard');
    b.type = 'submit'; msg.setAttribute('role', 'alert');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (i.value.trim().length < 2) { msg.textContent = SAY.name; return; }
      b.disabled = true; msg.textContent = '';
      go(i.value.trim()).then(function () { i.blur(); (redraw || drawRace)(); }, function (er) { b.disabled = false; msg.textContent = say(er); });
    });
    return add(f, i, b, msg, i.value || !window.FrogSafety ? null : add(el('small', 'dy-seen', 'Everyone can see this name, so keep it friendly. '), window.FrogSafety.policy()));
  }
  function renameLink(go, redraw) {
    var ch = button('dy-link', 'Playing as ' + Scores.name() + '. Change', function () { ch.replaceWith(nameForm('Save', Scores.name(), go, redraw)); $('dyName').focus(); });
    return ch;
  }
  function drawRace() {
    if (allTime) { drawAllTime(); return; }
    screen.classList.toggle('naming', must());
    var m = raceMem(), was = last && last.day !== m.day, p = panel('Daily Race', must() ? 'Type your name to put your score on the leaderboard.' : was ? 'This race was on an earlier day\u2019s pond.' : '60 seconds. Highest score wins.', last && last.record ? 'king-power' : 'king-idle');
    if (last) {
      var got = add(el('div', 'dy-got'), el('span', '', last.kept ? 'Your last race' : last.over ? 'No lines left' : 'Time\u2019s up'), el('b', '', num(last.score)), el('em', last.record ? 'new' : '', last.record ? 'Your best today!' : was ? 'It counts for that day.' : 'Your best today is ' + num(m.best)));
      p.appendChild(got);
      if (must()) { p.appendChild(nameForm('Join', '', function (n) { return send(n); })); return; }
      if (last.state === 'sending') p.appendChild(el('p', 'dy-note', 'Posting your score\u2026'));
      else if (last.state !== 'sent') p.appendChild(el('p', 'dy-note', say({ code: last.state })));
    }
    if (window.FrogBugs) window.FrogBugs.chest(p, Days.dayNumber(m.day), m.best > 0, chMem().used > 0); // BUGS
    var b = last && last.board || board; // a race from before midnight shows that day's board
    if (b) {
      if (b.king && !last) p.appendChild(add(el('p', 'dy-crown'), pic('king-sit'), el('span', '', 'Yesterday\u2019s king: '), tapName(el('b', '', b.king.name), b.king), el('span', '', num(b.king.score))));
      p.appendChild(button('btn btn-red dy-month', titles && titles.me ? 'All-time wins: you\u2019re ' + nth(titles.me.rank) : 'All-time wins', function () { last = null; allTime = true; show('race'); }));
      if (window.FrogFriends) p.appendChild(whoSwitch()); // FRIENDS
      var list = el('ol', 'dy-list');
      b.top.forEach(function (r) { var d = row(r); if (window.FrogFriends) window.FrogFriends.mark(d, r); list.appendChild(d); });
      if (among() && !window.FrogFriends.count()) p.appendChild(add(el('div'), el('p', 'dy-note', 'Add a friend to race each other here.'), button('btn btn-blue fr-add', 'Add friends', function () { window.FrogFriends.open(); })));
      else if (!b.top.length) p.appendChild(el('p', 'dy-note', 'Nobody has raced today. Be the first on the board!'));
      p.appendChild(list); add(p, tapHint(b.top));
      if (b.me && b.me.rank > b.top.length) p.appendChild(add(el('ol', 'dy-list mine'), row(b.me)));
      else if (!b.me && m.best && !last) p.appendChild(el('p', 'dy-note', 'Your best today: ' + num(m.best)));
      if (Scores.name() && !last) {
        p.appendChild(renameLink(function (n) { return Scores.rename(n).then(function (d) { gotBoard(d); wins = null; fetchTitles(); }); }, drawRace));
      }
      var mine = p.querySelector('.me'); if (mine && last) setTimeout(function () { mine.scrollIntoView({ block: 'nearest' }); }, 50);
    } else {
      p.appendChild(el('p', 'dy-note', boardState === 'load' ? 'Loading the leaderboard\u2026' : say({ code: boardState })));
      if (m.best && !last) p.appendChild(add(el('div', 'dy-got'), el('span', '', 'Your best today'), el('b', '', num(m.best))));
    }
    var mineNow = was ? 0 : Math.max(m.best, last ? last.score : 0);
    add(foot, button('play-btn', last || m.runs ? 'Race again' : 'Race', startRace),
      mineNow ? shareButton('Beat my score', 'I scored ' + num(mineNow) + ' in today\u2019s Daily Race on Hungry Frogs. Can you beat my score?') : null, next('New pond in'));
  }

  // ---------- the race's all-time leaderboard: most days won ----------
  var titles = null, titlesState = 'load', allTime = false; // allTime: this leaderboard is showing instead of today's
  function gotTitles(d) { titles = d; titlesState = 'ok'; }
  function fetchTitles() {
    if (Scores.on()) Scores.raceWins().then(function (d) { skew = d.now - Date.now(); gotTitles(d); redrawRace(); }, function (e) { if (!titles) { titlesState = e.code; redrawRace(); } });
  }
  function winRow(r) { return row({ rank: r.rank, name: r.name, me: r.me, off: r.off, score: r.wins }); }
  function drawAllTime() {
    screen.classList.remove('naming');
    var p = panel('All-time wins', 'Most Daily Races won.', 'king-power');
    if (titles) {
      var won = titles.me ? titles.me.wins : 0;
      p.appendChild(add(el('div', 'dy-stats race'), add(el('div'), el('b', '', num(won)), el('span', '', won === 1 ? 'Race won' : 'Races won')), add(el('div'), el('b', '', num(titles.raced)), el('span', '', titles.raced === 1 ? 'Day raced' : 'Days raced'))));
      if (titles.top.length) {
        p.appendChild(add(el('div', 'dy-heads'), el('span', '', 'Wins')));
        var list = el('ol', 'dy-list'); titles.top.forEach(function (r) { list.appendChild(winRow(r)); }); p.appendChild(list); add(p, tapHint(titles.top));
        if (titles.me && titles.me.rank > titles.top.length) p.appendChild(add(el('ol', 'dy-list mine'), winRow(titles.me)));
      } else p.appendChild(el('p', 'dy-note', 'Nobody has won a race yet. Be the first!'));
      p.appendChild(el('p', 'dy-small', 'The best score of the day wins. Today\u2019s race counts when the next pond opens. If players are level, whoever got there first goes higher.'));
    } else p.appendChild(el('p', 'dy-note', titlesState === 'load' ? 'Loading the leaderboard\u2026' : say({ code: titlesState })));
    add(foot, button('play-btn', 'Today\u2019s race', function () { allTime = false; show('race'); }), next('New pond in'));
  }

  // ---------- a race being played ----------
  var G = null; // { kind, V, S, log, t0, run }
  var realDraw = Core.draw, realShuffle = Core.reshuffle;
  function stamp() { return Math.max(0, Math.min(Days.RACE_SECONDS * 1000, Math.round(performance.now() - G.p0))); }
  Core.draw = function (S, f, path, quick) { // the moves of a race are noted down, for the score server to play again
    var ev = realDraw(S, f, path, quick);
    if (ev && G && G.S === S && G.kind === 'race') G.log.push([stamp(), f, Days.pack(path)]);
    if (ev && G && G.S === S && G.kind === 'challenge') {
      G.log.push([f, Days.pack(path)]);
      if (!G.counted) { G.counted = true; if (G.day === chMem().day) { chMem().used++; store(); pips(); } } // a try counts from its first line
      bookTry(G);
    }
    return ev;
  };
  Core.reshuffle = function (S) {
    var ev = realShuffle(S);
    if (ev && G && G.S === S && G.kind === 'race') G.log.push([stamp(), -1]);
    if (ev && G && G.S === S && G.kind === 'challenge') G.log.push([-1]);
    return ev;
  };
  function startRace() {
    if (must()) { show('race'); return; }
    if (!knows()) { teach('Longer lines score more. The 60 seconds start after you tap.', startRace); return; }
    var L = Days.use(Days.race(today()));
    allTime = false; raceMem().runs++; store();
    screen.hidden = true; last = null;
    G = { kind: 'race', day: L.day, log: [], counted: false };
    UI.start('race');
  }
  function newId() { return Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (n) { return ('0' + n.toString(16)).slice(-2); }).join(''); }
  // Tells the server a try has begun, so its number is known before anyone can tell how it ends. Without a
  // connection it asks again at the next line; a win the server never saw begin counts there as a third try.
  function bookTry(g) {
    if (g.booked || !Scores.on()) return;
    g.booked = true;
    Scores.bookTry(g.id, chMem().used).catch(function (e) { if (e.code === 'offline' || e.code === 'server') g.booked = false; });
  }
  function startChallenge() {
    if (chMem().used >= Days.TRIES || chMem().won) { show('challenge'); return; }
    if (!knows()) { teach('This pond is very hard. The first few ponds on the map are good practice.', startChallenge); return; }
    var L = Days.use(Days.challenge(today()));
    screen.hidden = true; months = false;
    G = { kind: 'challenge', day: L.day, log: [], counted: false, id: newId() };
    UI.start('challenge');
  }

  // Restart and the back arrow end a try that has begun, so they ask first.
  function sure(go) {
    var g = G;
    if (!g || g.kind !== 'challenge' || !g.counted || g.kept || g.S.over) { go(); return; }
    var left = g.day === chMem().day ? Days.TRIES - chMem().used : Days.TRIES;
    showCard('End This Try?', [el('p', '', left > 0 ? 'This try is already used. You have ' + left + ' more ' + (left === 1 ? 'try' : 'tries') + ' today.' : 'This is your last try today.')],
      [['Keep playing', 'btn-green'], ['End try', 'btn-red', function () { if (G === g) go(); }]]);
  }

  var hud = el('div'); hud.id = 'dyHud'; hud.hidden = true;
  hud.innerHTML = '<div class="dy-clock"><b>60</b></div><div class="dy-score"><b>0</b><span></span><i><u></u></i></div><div class="dy-pips"></div>';
  $('hud').appendChild(hud);
  document.querySelector('.bar-right').appendChild(hud.querySelector('.dy-pips')); // the task has the top
  var clockEl = hud.querySelector('.dy-clock'), scoreEl = hud.querySelector('.dy-score b'), chaseEl = hud.querySelector('.dy-score span'), barEl = hud.querySelector('.dy-score u'), pipsEl = document.querySelector('.bar-right .dy-pips');
  function pips() {
    var c = chMem(); pipsEl.textContent = '';
    for (var i = 0; i < Days.TRIES; i++) pipsEl.appendChild(pic('king-idle', i < c.used - (G && G.counted ? 1 : 0) ? 'gone' : i === c.used - (G && G.counted ? 1 : 0) ? 'now' : ''));
  }
  // The player to catch: the lowest score above yours on the board, then your own best.
  function chase(score) {
    var list = board ? board.top.filter(function (r) { return !r.me; }) : [], best = raceMem().best, up = null, under = 0;
    if (best > score) up = { name: 'Your best', score: best };
    list.forEach(function (r) { if (r.score > score && (!up || r.score < up.score)) up = r; });
    list.forEach(function (r) { if (r.score <= score && r.score > under) under = r.score; });
    // Passing someone is told here in the bar for a moment, never over the pond.
    if (G.up && (!up || up.score > G.up.score) && score >= G.up.score) {
      G.news = G.up.name === 'Your best' ? 'New best!' : 'Passed ' + G.up.name + '!';
      var g = G; clearTimeout(g.newsOff); g.newsOff = setTimeout(function () { g.news = ''; if (G === g) chase(g.shown); }, 1500);
    }
    G.up = up;
    chaseEl.classList.toggle('news', !!G.news);
    chaseEl.textContent = G.news || (up ? up.name + ' ' + num(up.score) : board && list.length ? 'You\u2019re in the lead!' : '');
    barEl.style.width = up ? Math.min(100, 100 * (score - under) / (up.score - under)) + '%' : '100%';
    barEl.parentNode.hidden = !chaseEl.textContent;
  }

  // Called by ui.js for every pond it starts. Returns true if the race takes over the start.
  function started(S, V, L, go) {
    var kind = L.daily || '';
    document.getElementById('game').classList.toggle('race', kind === 'race');
    document.getElementById('game').classList.toggle('challenge', kind === 'challenge');
    hud.hidden = !kind;
    V.daily = kind;
    if (!kind) { G = null; return false; }
    G.S = S; G.V = V;
    $('lvNum').textContent = ''; $('lvName').textContent = L.name;
    if (kind === 'challenge') { pips(); UI.layout(); return false; }
    clockEl.className = 'dy-clock'; clockEl.firstChild.textContent = Days.RACE_SECONDS; scoreEl.textContent = '0'; G.shown = 0; G.up = null; chase(0); UI.layout();
    // The run is booked with the server during the countdown. Without a connection the race still plays.
    var mine = G;
    G.book = Scores.start().then(function (d) { if (d.day !== mine.day) throw Object.assign(new Error(), { code: 'day' }); mine.run = d.run; });
    G.book.catch(function (e) { mine.failed = e.code || 'offline'; }); // told at the end
    var n = 3, c = el('div', 'dy-count'); $('game').appendChild(c);
    (function beat() {
      if (G !== mine || $('game').hidden) { c.remove(); return; }
      if (n === 0) {
        c.textContent = 'Go!'; Snd.sfx.ready(); setTimeout(function () { c.remove(); }, 500);
        G.p0 = performance.now(); G.end = Date.now() + Days.RACE_SECONDS * 1000;
        go(); return;
      }
      c.textContent = n; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
      Snd.sfx.card(); n--; setTimeout(beat, 750);
    })();
    return true;
  }
  // The race clock runs on real time: a menu, another tab or a slow phone doesn't stop it.
  function tick(V, S, up) {
    if (!G || G.V !== V) return;
    if (V.score !== G.shown) { G.shown = V.score; scoreEl.textContent = num(V.score); chase(V.score); }
    if (!V.clockOn || S.over) return;
    var t = Math.max(0, (G.end - Date.now()) / 1000), s = Math.ceil(t);
    V.timeLeft = t;
    if (s !== G.sec) {
      G.sec = s; clockEl.firstChild.textContent = s;
      clockEl.classList.toggle('low', s <= 10);
      if (s <= 10) { clockEl.classList.remove('tick'); void clockEl.offsetWidth; clockEl.classList.add('tick'); Snd.sfx.tick(10 - s); }
    }
    if (t <= 0) up();
  }

  // A beaten challenge is kept as soon as the last line is let go (ui.js bankWin); the celebration comes after.
  function won(F) {
    var g = G; if (!g || g.kind !== 'challenge' || g.kept) return;
    g.kept = true; hideCard();
    var kept = mem.lastWin && Days.dayNumber(g.day) - Days.dayNumber(mem.lastWin) === 1;
    mem.streak = (kept ? mem.streak : 0) + 1; mem.lastWin = g.day; mem.total++;
    if (Scores.on()) { mem.pend = { id: g.id, moves: g.log, rules: window.FROG_RULES }; sending = ''; }
    var c = chMem();
    if (g.day === c.day) { c.won = c.used; c.pct = 100; c.score = F.score; } // else midnight passed: this try belonged to yesterday's pond
    store();
  }

  // ---------- a daily pond has ended ----------
  function ended(didWin, F) {
    hideCard();
    var g = G, S = g.S; G = null;
    UI.leave();
    if (g.kind === 'race') {
      var m = raceMem(), here = g.day === m.day; // not if midnight passed during the race
      last = { score: S.score, day: g.day, over: !S.timeUp, record: here && S.score > m.best, state: 'sending', book: g.book, owed: { day: g.day, score: S.score, moves: g.log, rules: window.FROG_RULES, at: Date.now() } };
      if (here) m.best = Math.max(m.best, S.score);
      store();
      var l = last; if (Scores.on()) l.book.then(function () { l.owed.run = g.run; owe(l.owed); }, function () { /* never booked, so it can't be posted */ });
      // Without a booking the score can't go on the board, so there is no point in asking for a name.
      if (!Scores.on()) l.state = 'off'; else if (g.failed) l.state = g.failed; else if (Scores.name() || mem.wish) send(); else l.state = 'name';
      show('race'); settle(); if (l.record) Snd.sfx.win();
      return;
    }
    var c = chMem();
    if (g.day !== c.day) { show('challenge'); return; } // midnight passed: this try belonged to yesterday's pond
    if (!didWin) c.pct = Math.max(c.pct, Math.min(100, Math.floor(100 * S.jar / S.need)));
    store(); lastTry = didWin ? null : { pct: Math.min(100, Math.floor(100 * S.jar / S.need)), left: S.left, goal: S.goal, stuck: S.moves > 0 }; show('challenge');
  }
  var UNNAMED = /^(taken|rude|name)$/, NEVER = /^(run|early|time|line|moves|shuffle)$/; // the name has to change; the race can never count
  // Posts one kept race. Answers with the board of the day it was raced on.
  function post(o, name) {
    return Scores.submit(o.run, o.moves, name || (Scores.name() ? '' : mem.wish), o.rules).then(function (d) {
      mem.wish = ''; paid(o); gotBoard(d); if (window.FrogFriends) window.FrogFriends.refresh(); return d;
    }, function (e) {
      if (e.code === 'old' && o.rules !== window.FROG_RULES) e.code = 'run'; // raced before an update that changed the race
      if (UNNAMED.test(e.code)) { mem.wish = ''; store(); }
      if (NEVER.test(e.code)) paid(o);
      throw e;
    });
  }
  // The race just finished. With a name it comes from the form, which shows what is wrong with it.
  function send(name) {
    var l = last; l.state = name ? 'joining' : 'sending';
    return l.book.then(function () { return post(l.owed, name); }).then(function (d) {
      l.board = d; l.state = 'sent';
      if (!name) redrawRace();
    }, function (e) {
      l.state = UNNAMED.test(e.code) ? 'name' : !l.owed.run || NEVER.test(e.code) || e.code === 'old' ? e.code || 'offline' : 'kept';
      if (/^(kept|old)$/.test(l.state) && name) { mem.wish = name; store(); } // the name isn't on the server yet: it goes along next time
      if (name && l.state === 'name') throw e;
      if (last === l && !name && tab === 'race' && !screen.hidden) { if (l.state === 'name') show('race'); else redrawRace(); }
    });
  }
  // Races still waiting on the phone go up when the leaderboard is opened, or when the connection is back.
  var flushing = false;
  function flush() {
    if (flushing || !Scores.on() || !mem.owed.length || !(Scores.name() || mem.wish)) return;
    flushing = true;
    var o = mem.owed[0];
    post(o).then(function (d) { flushing = false; if (last && last.owed === o) { last.state = 'sent'; last.board = d; } flush(); redrawRace(); }, function (e) {
      flushing = false;
      if (NEVER.test(e.code)) { flush(); return; }
      if (!UNNAMED.test(e.code)) return;
      if (last && last.owed === o) last.state = 'name';
      if (!screen.hidden) show(tab);
    });
  }
  window.addEventListener('online', function () { setTimeout(function () { if (!last || last.state !== 'sending') flush(); }, 1500); });
  setTimeout(flush, 2500);

  // ---------- Daily Challenge ----------
  var lastTry = null;
  var JOB = { lotus: 'Open every lotus bud and fill the bar.', mud: 'Wash every muddy pad and fill the bar.', rescue: 'Save every baby frog and fill the bar.' };
  var LEFT = { lotus: ['lotus bud', 'lotus buds'], mud: ['muddy pad', 'muddy pads'], rescue: ['baby frog', 'baby frogs'] };
  function drawChallenge() {
    if (months) { drawMonth(); return; }
    var c = chMem(), L = Days.challenge(today()), over = c.won || c.used >= Days.TRIES, p = panel('Daily Challenge', 'One very hard pond. Three tries.', c.won ? 'king-power' : 'king-idle', ' violet');
    var tries = el('div', 'dy-tries');
    for (var i = 0; i < Days.TRIES; i++) tries.appendChild(add(el('div', 'dy-try' + (c.won === i + 1 ? ' won' : i < c.used ? ' lost' : i === c.used && !c.won ? ' now' : '')), pic('king-sit'), el('span', '', c.won === i + 1 ? 'Beaten!' : i < c.used ? 'Missed' : 'Try ' + (i + 1))));
    p.appendChild(tries);
    if (window.FrogBugs) window.FrogBugs.chest(p, Days.dayNumber(today()), raceMem().best > 0, c.used > 0); // BUGS
    if (c.won) p.appendChild(add(el('div', 'dy-got'), el('span', '', 'You beat today\u2019s pond'), el('b', '', c.won === 1 ? 'First try!' : c.won === 2 ? 'Second try!' : 'Last try!'), el('em', 'new', num(c.score || 0) + ' points')));
    else if (c.used) {
      var t = lastTry || { pct: c.pct }, j = t.goal && t.left ? t.left + ' ' + LEFT[t.goal][t.left === 1 ? 0 : 1] + ' left' : 'Best try today: ' + c.pct + '%';
      p.appendChild(add(el('div', 'dy-got'), el('span', '', 'Bar filled'), el('b', '', t.pct + '%'), el('em', '', j)));
    }
    if (!over) {
      p.appendChild(add(el('ul', 'dy-rules'), el('li', '', JOB[L.goal]), el('li', '', 'You have ' + L.moves + ' moves.'), el('li', '', 'Every try starts from the same pond.')));
      foot.appendChild(button('play-btn', c.used === 2 ? 'Last try' : c.used ? 'Try again' : 'Take it on', startChallenge));
    } else if (!c.won) p.appendChild(el('p', 'dy-note', 'That\u2019s all three tries. A new pond is coming.'));
    if (mem.pend && sending !== 'sent') {
      if (!Scores.name() || sending === 'name') p.appendChild(add(el('div'), el('p', 'dy-note', 'Put your win on the leaderboard:'), nameForm('Join', '', postWin, drawChallenge)));
      else p.appendChild(el('p', 'dy-note', !sending || sending === 'sending' ? 'Adding your win to the leaderboard\u2026' : sending === 'offline' ? 'No connection. Your win will be added when you\u2019re back online.' : say({ code: sending })));
    }
    var beaten = Math.max(mem.total, wins ? wins.total : 0), row1 = Math.max(streak(), wins ? wins.streak : 0);
    p.appendChild(add(el('div', 'dy-stats'), add(el('div'), el('b', '', beaten), el('span', '', beaten === 1 ? 'Challenge beaten' : 'Challenges beaten')), add(el('div'), el('b', '', row1), el('span', '', row1 === 1 ? 'Day in a row' : 'Days in a row'))));
    if (Scores.on()) p.appendChild(button('btn btn-violet dy-month', wins && wins.me ? 'You\u2019re ' + nth(wins.me.rank) + ' in ' + monthName() : monthName() + ' leaderboard', function () { months = true; show('challenge'); }));
    if (over) foot.appendChild(shareButton(c.won ? 'Beat my score' : 'Challenge a friend', c.won
      ? 'I beat today\u2019s Daily Challenge on Hungry Frogs on my ' + ['first', 'second', 'last'][c.won - 1] + ' try with ' + num(c.score || 0) + ' points. Can you beat my score?'
      : 'Today\u2019s Daily Challenge on Hungry Frogs beat me. My best try got to ' + c.pct + '%. Can you do better?'));
    foot.appendChild(next('New pond in'));
  }

  // ---------- the challenge's leaderboard: most ponds beaten this month ----------
  var wins = null, winsState = 'load', months = false, sending = ''; // months: the leaderboard is showing instead of today's pond
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function monthName(back) { return MONTHS[(+today().slice(5, 7) + 11 - (back || 0)) % 12]; }
  function nth(n) { var t = n % 100, o = n % 10; return n + (t > 10 && t < 14 ? 'th' : o === 1 ? 'st' : o === 2 ? 'nd' : o === 3 ? 'rd' : 'th'); }
  function redraw() { if (tab === 'challenge' && !screen.hidden && !typing()) drawChallenge(); }
  function gotWins(d) { wins = d; winsState = 'ok'; skew = d.now - Date.now(); }
  function fetchWins() {
    if (mem.pend && Scores.name() && sending !== 'sending') { postWin().catch(function () { /* told on the screen */ }); return; }
    Scores.wins().then(function (d) { gotWins(d); redraw(); }, function (e) { if (!wins) { winsState = e.code; redraw(); } });
  }
  // A win waits on the phone until the server has it, so a lost connection doesn't lose it.
  function postWin(name) {
    var w = mem.pend; sending = 'sending';
    return Scores.win(w.id, w.moves, name, w.rules).then(function (d) { gotWins(d); mem.pend = null; sending = ''; store(); if (!name) redraw(); }, function (e) {
      sending = /^(taken|rude|name)$/.test(e.code) ? 'name' : e.code || 'offline';
      if (/^(tries|lost|line|moves|shuffle)$/.test(e.code)) { mem.pend = null; store(); } // it can never count
      if (sending !== 'name' && (!name || !mem.pend)) redraw();
      throw e;
    });
  }
  function crown() { var s = el('span', 'dy-champ'); s.innerHTML = '<svg viewBox="0 0 24 20" role="img" aria-label="Last month\u2019s winner"><path d="M2 5l5 5 5-8 5 8 5-5-2 13H4z" fill="#ffc52e" stroke="#0d2436" stroke-width="2.2" stroke-linejoin="round"/></svg>'; return s; }
  function monthRow(r) {
    var d = el('li', 'dy-row' + (r.rank <= 3 ? ' p' + r.rank : '') + (r.me ? ' me' : ''));
    return add(d, el('span', 'dy-rank', r.rank), tapName(el('span', 'dy-name', r.name), r), r.champ ? crown() : null, r.me ? el('em', '', 'You') : null, el('b', '', r.beaten), el('i', '', r.tries));
  }
  function drawMonth() {
    var p = panel(monthName() + ' leaders', 'Most Daily Challenges beaten this month.', 'king-sit', ' violet');
    if (winsState === 'ok') {
      if (wins.champ) p.appendChild(add(el('p', 'dy-crown'), pic('king-power'), el('span', '', monthName(1) + '\u2019s winner: '), tapName(el('b', '', wins.champ.name), wins.champ), el('span', '', '(' + wins.champ.beaten + ')')));
      if (wins.top.length) {
        p.appendChild(add(el('div', 'dy-heads'), el('span', '', 'Beaten'), el('span', '', 'Tries')));
        var list = el('ol', 'dy-list month'); wins.top.forEach(function (r) { list.appendChild(monthRow(r)); }); p.appendChild(list); add(p, tapHint(wins.top));
        if (wins.me && wins.me.rank > wins.top.length) p.appendChild(add(el('ol', 'dy-list month mine'), monthRow(wins.me)));
      } else p.appendChild(el('p', 'dy-note', 'Nobody has beaten a pond this month yet. Be the first!'));
      if (!wins.me) p.appendChild(el('p', 'dy-note', 'Beat a pond this month to get on the board.'));
      p.appendChild(el('p', 'dy-small', 'If players are level, fewer tries goes higher. Starts again on 1 ' + monthName(-1) + '.'));
      if (Scores.name()) p.appendChild(renameLink(function (n) { return Scores.rename(n).then(function (d) { gotBoard(d); return Scores.wins(); }).then(gotWins); }, drawChallenge));
    } else p.appendChild(el('p', 'dy-note', winsState === 'load' ? 'Loading the leaderboard\u2026' : say({ code: winsState })));
    add(foot, button('play-btn', 'Today\u2019s pond', function () { months = false; show('challenge'); }), next('New pond in'));
  }
  // ---------- SAFETY (safety.js) ----------
  function redrawAll() { redrawRace(); redraw(); }
  function hide(name) { // someone was hidden: their name goes at once, wherever it stands
    [board, last && last.board, titles, wins].forEach(function (d) { if (d) (d.top || []).concat(d.king || [], d.champ || []).forEach(function (r) { if (r.name === name && !r.me) { r.name = 'Hidden frog'; r.off = true; } }); });
    redrawAll();
  }
  function reload() { board = titles = wins = null; boardState = titlesState = winsState = 'load'; if (last) last.board = null; if (screen.hidden) return; redrawAll(); if (tab === 'race') { fetchBoard(); fetchTitles(); } else fetchWins(); }
  function forget() { // this player was deleted. Today's tries stay used, and the pond on the map is not touched
    mem.owed = []; mem.pend = null; mem.wish = ''; mem.streak = 0; mem.lastWin = ''; mem.total = 0; mem.among = false; raceMem().best = 0; sending = ''; last = null; store(); reload();
  }
  // ---------- ways in: the first screen and the map ----------
  function about(a, b) { return add(el('small'), el('i', '', a), el('i', '', b)); } // shown on the first screen only (style.css)
  function entry(where, before) {
    var d = el('div', 'dy-entry');
    add(d, add(button('btn btn-red dy-btn', '', function () { open('race'); }), pic('king-idle'), el('span', '', 'Daily Race'), about('Unlimited turns', 'Highest score wins')), add(button('btn btn-violet dy-btn', '', function () { open('challenge'); }), pic('star'), el('span', '', 'Daily Challenge'), about(Days.TRIES + ' turns a day', 'Monthly leaderboard')));
    where.insertBefore(d, before);
  }
  entry(document.querySelector('.title-actions'), $('btnTitleMap'));
  entry($('mapFoot'), $('btnPlay').nextSibling);

  window.FrogDaily = {
    kit: { el: el, add: add, pic: pic, button: button, num: num, nameForm: nameForm, card: showCard, hideCard: hideCard, carded: function () { return !!card; }, SAY: SAY, say: say, close: function () { screen.hidden = true; last = null; lastTry = null; } }, // FRIENDS
    hide: hide, reload: reload, forget: forget, // SAFETY
    open: open, sure: sure, started: started, tick: tick, ended: ended, won: won,
    seed: function (L) { return L.seed; },
    speed: 1.3, // a race plays a little quicker than a normal pond
    leave: function () { G = null; show(tab); },
    again: function (kind) { if (kind === 'race') startRace(); else startChallenge(); }
  };
})();
