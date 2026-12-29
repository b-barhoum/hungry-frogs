/* Friends: adding one, today's race among them, a gift a day, where they are on the map, and alerts on the phone.
   Friends see each other's name, race score and pond. There is no chat. The server's part is server/friends.ts.
   Loaded after daily.js, whose screen parts it uses. A gift is a saved bug: window.FrogBugs keeps those. */
(function () {
  'use strict';
  var Scores = window.FrogScores, Daily = window.FrogDaily, Snd = window.FrogAudio, UI = window.FrogPond, Shell = window.FROG_SHELL || {};
  if (!Scores || !Daily || !Scores.on()) return;
  var K = Daily.kit, el = K.el, add = K.add, pic = K.pic, button = K.button, num = K.num;
  var $ = function (id) { return document.getElementById(id); };
  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'friends.css' + (window.FROG_VERSION ? '?v=' + window.FROG_VERSION : ''); document.head.appendChild(css);
  var SITE = 'https://b-barhoum.github.io/hungry-frogs/';
  var SAY = { nobody: 'No frog has that name. Check the spelling.', self: 'That\u2019s you!', full: 'That\u2019s the most friends anyone can have.', asks: 'That\u2019s a lot of asking for one day. Try again tomorrow.', tomorrow: 'You can open one gift a day. This one keeps until tomorrow.', offline: 'Can\u2019t reach your friends. Check your connection.' };
  Object.keys(SAY).forEach(function (c) { if (!K.SAY[c]) K.SAY[c] = SAY[c]; }); // for the name form
  function say(e) { return SAY[e.code] || K.SAY[e.code] || 'That didn\u2019t work. Try again in a moment.'; }

  // ---------- what this phone remembers ----------
  // got, took: gifts and lives already put in the store, so one is never counted twice. wanted: friends' asks for a life already shown. invite: a link that was opened and not answered yet.
  var KEY = 'frogpond.friends', mem = { data: null, got: [], took: [], wanted: [], invite: '', alerts: { race: true, pond: true, gift: true }, offered: 0 };
  try { Object.assign(mem, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* start fresh */ }
  if (mem.alerts.daily === undefined) mem.alerts.daily = true; // the daily reminder came later than the other alerts
  function store() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* ignore */ } }

  // How far this player is: the pond after the last one won. Not the last one open, because old versions could open them all.
  function pondNow() {
    var s; try { s = JSON.parse(localStorage.getItem('frogpond.v1')) || {}; } catch (e) { s = {}; }
    var stars = s.stars || [], n = window.FrogCore.LEVELS.length, j = Math.min(stars.length, n) - 1;
    while (j >= 0 && !stars[j]) j--;
    return Math.min(n, j + 2);
  }
  var state = mem.data ? 'ok' : 'load', at = 0, told = 0, asking = null;
  function ask(q) {
    q.pond = told = pondNow();
    return Scores.ask(q).then(function (d) {
      if (!d.friends || !Scores.name()) return d; // no name any more: the player was deleted while this was on its way
      mem.data = d; store(); state = 'ok'; at = Date.now(); badge(); tags();
      if (!screen.hidden && !typing()) draw();
      return d;
    });
  }
  function refresh() {
    if (!Scores.name()) return Promise.resolve(null);
    if (!asking) asking = ask({ do: 'friends' }).then(function (d) { asking = null; setTimeout(greet, 300); return d; }, function (e) { asking = null; if (!mem.data) state = e.code; if (!screen.hidden && !typing()) draw(); });
    return asking;
  }
  function data() { return mem.data || { friends: [], asks: [], gifts: [], news: [] }; }
  function typing() { return document.activeElement && document.activeElement.id === 'dyName'; }
  function bugs() { return window.FrogBugs || null; }
  function gifts() { return bugs() ? data().gifts.filter(function (g) { return mem.got.indexOf(g.id) < 0; }) : []; }
  function ready() { return gifts().filter(function (g) { return g.what === 'join' || !openedToday(); }); }
  // Lives (lives.js): what friends sent and wasn't taken yet, and the friends who ask for one.
  function lives() { return window.FrogLives && window.FrogLives.on ? window.FrogLives : null; }
  function sentLives() { return lives() ? (data().lives || []).filter(function (l) { return mem.took.indexOf(l.id) < 0; }) : []; }
  function wants() { return lives() ? data().wants || [] : []; }
  function low() { return !!lives() && lives().count() < lives().max; }
  function openedToday() { return data().opened && data().day === window.FrogDays.dayOf(Date.now()); }

  // ---------- the screen ----------
  var screen = el('section', 'screen'); screen.id = 'friends'; screen.hidden = true;
  screen.innerHTML = '<div class="dy-bg"></div><div class="dy-dim"></div><div class="dy-main"></div><div class="dy-foot"></div>';
  var back = button('round-btn dy-back', '', close); back.setAttribute('aria-label', 'Back');
  back.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  screen.insertBefore(back, screen.querySelector('.dy-main'));
  $('app').appendChild(screen);
  var main = screen.querySelector('.dy-main'), foot = screen.querySelector('.dy-foot'), from = 'title';
  function open() {
    from = !$('daily').hidden ? 'race' : !$('map').hidden ? 'map' : 'title';
    K.close(); UI.leave(); screen.hidden = false; draw(); refresh();
  }
  function close() { screen.hidden = true; if (from === 'race') Daily.open('race'); else if (from === 'map') UI.showMap(-1); else UI.showTitle(); }

  var GIFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11h16v9.500H4z" fill="#ff8f7d"/><path d="M2.500 7h19v4.500h-19z" fill="#ee3f45"/><path d="M10 7h4v13.500h-4z" fill="#ffd25a"/><path d="M12 7C9 7 6 6 6 4s4-2.500 6 3c2-5.500 6-5 6-3s-3 3-6 3z" fill="#ffd25a"/><path d="M4 11.500v9h16v-9M2.500 7h19v4.500h-19zM12 7C9 7 6 6 6 4s4-2.500 6 3c2-5.500 6-5 6-3s-3 3-6 3z" fill="none" stroke="#0d2436" stroke-width="1.800" stroke-linejoin="round"/></svg>';
  function html(tag, cls, inner) { var e = el(tag, cls); e.innerHTML = inner; return e; }

  function draw() {
    var y = main.querySelector('.dy-panel') ? main.querySelector('.dy-panel').scrollTop : 0, d = data();
    main.textContent = ''; foot.textContent = '';
    var p = el('div', 'panel-in dy-panel');
    add(main, add(el('div', 'dy-card'), pic(ready().length ? 'king-power' : 'king-idle', 'dy-king'), add(el('div', 'panel dy-frame'), add(el('div', 'ribbon blue'), el('h2', '', 'Friends')), p, pic('lotus', 'corner l'), pic('lotus', 'corner r'))));
    if (!Scores.name()) {
      add(p, el('p', 'dy-sub', 'Pick a name, so your friends can find you.'), K.nameForm('Save', '', function (n) { return ask({ do: 'friends', name: n }); }, draw), why(), links());
      return;
    }
    if (!mem.data) { p.appendChild(el('p', 'dy-note', state === 'load' ? 'Looking for your friends\u2026' : say({ code: state }))); return; }
    var g = ready()[0], waiting = gifts().length;
    if (g) {
      var b = button('btn btn-gold fr-open', '', function () { unwrap(g, b); });
      add(b, html('span', 'fr-gift', GIFT), el('span', '', g.what === 'join' ? 'Open your bonus with ' + g.name : 'Open ' + g.name + '\u2019s gift'));
      p.appendChild(b);
    } else if (waiting) p.appendChild(el('p', 'dy-note', waiting === 1 ? 'Another gift is waiting. It opens tomorrow.' : waiting + ' more gifts are waiting. One opens every day.'));
    var l = sentLives()[0];
    if (l && low()) p.appendChild(add(button('btn btn-green fr-open', '', function () { takeLife().catch(function (e) { note(say(e)); }); }), html('span', 'fr-heart', HEART), el('span', '', 'Take ' + l.name + '\u2019s life')));
    else if (l) p.appendChild(el('p', 'dy-note', l.name + ' sent you a life. It waits here until you need it.'));
    wants().forEach(function (w) {
      var b = button('btn btn-green', 'Send', function () { b.disabled = true; giveLives([w]); });
      p.appendChild(add(el('div', 'fr-ask'), html('span', 'fr-heart', HEART), add(el('span'), el('b', '', w.name), el('i', '', 'needs a life')), b));
    });
    d.asks.forEach(function (a) {
      var no = button('btn btn-red', 'No', function () { answer(a, false); }), yes = button('btn btn-green', 'Yes', function () { answer(a, true); });
      p.appendChild(add(el('div', 'fr-ask'), add(el('span'), el('b', '', a.name), el('i', '', 'wants to be friends')), no, yes));
    });
    if (d.friends.length) {
      p.appendChild(el('p', 'dy-sub', 'Today\u2019s race'));
      var all = d.friends.concat({ me: true, name: Scores.name(), pond: pondNow(), score: d.score });
      all.sort(function (a, b) { return (b.score === null ? -1 : b.score) - (a.score === null ? -1 : a.score) || (b.pond || 0) - (a.pond || 0); });
      var list = el('ol', 'dy-list fr-list');
      all.forEach(function (f, i) { list.appendChild(line(f, i + 1)); });
      p.appendChild(list);
      if (bugs()) p.appendChild(el('p', 'dy-small', 'Send every friend a free bug once a day. You can open one gift a day.'));
    } else p.appendChild(why());
    p.appendChild(links());
    add(foot, button('play-btn', 'Add a friend', addCard));
    p.scrollTop = y;
  }
  function links() { // alerts also without friends: the reminder has its switch here
    return add(el('div', 'fr-links'), Shell.alerts && Scores.name() ? button('dy-link', 'Alerts', alertCard) : null, window.FrogSafety ? button('dy-link', 'Privacy', window.FrogSafety.card) : null);
  }
  function fresh() { if (!screen.hidden) draw(); } // after a form in a card, which shows its own answer
  function why() {
    var u = el('ul', 'fr-why');
    [['star', 'See who gets the best Daily Race score.']].concat(bugs() ? [[null, 'Send each other a free bug every day, for hard ponds.'], ['king-sit', 'Your first friend brings you both a bonus bug.']] : [], lives() ? [['heart', 'Ask each other for a life when you run out.']] : [], [['pad', 'Find your friends on the map, and get past them.']]).forEach(function (w) {
      add(u, add(el('li'), w[0] === 'heart' ? html('span', 'fr-heart', HEART) : w[0] ? pic(w[0]) : html('span', 'fr-gift', GIFT), el('span', '', w[1])));
    });
    return u;
  }
  function line(f, rank) {
    var scored = f.score !== null, d = el('li', 'dy-row' + (scored && rank <= 3 ? ' p' + rank : '') + (f.me ? ' me' : '')), who = el(f.me ? 'span' : 'button', 'dy-name');
    add(who, el('b', '', f.name), el('small', '', f.pond ? 'Pond ' + f.pond : ''));
    if (!f.me) { who.type = 'button'; who.addEventListener('click', function () { Snd.sfx.tap(); friendCard(f); }); }
    add(d, el('span', 'dy-rank', scored ? rank : '\u2013'), who, f.me ? el('em', '', 'You') : null, scored ? el('b', '', num(f.score)) : el('i', '', 'No race yet'));
    if (!f.me && bugs()) {
      var g = button('fr-send', '', function () { g.disabled = true; f.sent = true; g.classList.add('sent'); Snd.sfx.starPop(1); ask({ do: 'gift', id: f.id }).catch(function (e) { f.sent = false; draw(); note(say(e)); }); });
      g.innerHTML = GIFT; g.setAttribute('aria-label', f.sent ? 'Gift sent to ' + f.name : 'Send ' + f.name + ' a gift'); if (f.sent) { g.disabled = true; g.classList.add('sent'); }
      d.appendChild(g);
    }
    return d;
  }
  function note(text) { K.card('Friends', [el('p', '', text)], [['OK', 'btn-green']]); }
  function answer(a, yes) { ask({ do: 'answer', id: a.id, yes: yes }).then(function (d) { if (yes) hop(a.name, d); }, function (e) { note(say(e)); }); }
  function friendCard(f) {
    K.card(f.name, [el('p', '', (f.pond ? 'On pond ' + f.pond + '. ' : '') + (f.score === null ? 'No race yet today.' : 'Best race today: ' + num(f.score) + '.'))],
      [['Back', 'btn-green']].concat(window.FrogSafety ? [['Report or hide', 'btn-blue', function () { window.FrogSafety.about(f.name); }]] : [], [['Remove friend', 'btn-red', function () {
        K.card('Remove ' + f.name + '?', [el('p', '', 'You won\u2019t see each other\u2019s scores or send gifts any more.')], [['Keep', 'btn-green'], ['Remove', 'btn-red', function () { ask({ do: 'unfriend', id: f.id }).catch(function (e) { note(say(e)); }); }]]);
      }]]));
  }
  // A new friendship: says so, and once offers the alerts, because that is when they start to mean something.
  function hop(name, d) {
    Snd.sfx.win();
    var bonus = bugs() && gifts().some(function (g) { return g.what === 'join' && g.name === name; });
    K.card('New friend!', [add(el('div', 'fr-pair'), pic('king-power'), pic('chef-idle')), el('p', '', 'You and ' + name + ' are friends now.' + (bonus ? ' A bonus bug is waiting for you both.' : ''))], [['Great', 'btn-green', function () { if (screen.hidden && titled()) open(); offer(); }]]);
    return d;
  }
  function unwrap(g, b) {
    b.disabled = true;
    ask({ do: 'open', id: g.id }).then(function () { // ask() may have drawn the screen again already
      if (mem.got.indexOf(g.id) >= 0) return;
      mem.got = mem.got.concat(g.id).slice(-60); store();
      var kind = bugs().add(), im = el('img', 'fr-bug'); im.src = bugs().icon(kind); im.alt = '';
      Snd.sfx.win(); badge(); draw();
      K.card(bugs().name(kind), [im, el('p', '', (g.what === 'join' ? 'A bonus for you and ' + g.name + '. ' : 'From ' + g.name + '. ') + 'Use it on a pond you find hard.')], [['Thanks!', 'btn-green']]);
    }, function (e) { b.disabled = false; note(say(e)); });
  }

  // ---------- lives ----------
  var HEART = lives() ? '<img alt="" src="' + lives().icon + '">' : '';
  // Pick who to ask. A friend can be asked once a day. after: where Back goes.
  function askLife(after) {
    if (!Scores.name()) { open(); return; }
    if (!data().friends.length) {
      K.card('Ask a Friend', [pic('king-sit', 'fr-host'), el('p', '', 'Friends can send you a life when you run out. Add one first!')], [['Add a friend', 'btn-gold', function () { if (mem.data) addCard(); else open(); }], ['Back', 'btn-blue', after]]);
      if (!mem.data) refresh();
      return;
    }
    var box = el('div', 'fr-asklist');
    data().friends.forEach(function (f) {
      var b = button('btn btn-gold', f.asked ? 'Asked' : 'Ask', function () {
        b.disabled = true; b.textContent = 'Asked';
        ask({ do: 'asklife', id: f.id }).then(function () { lives().say('asked'); }, function (e) { b.disabled = false; b.textContent = 'Ask'; why2.textContent = say(e); });
      });
      b.disabled = !!f.asked; box.appendChild(add(el('div', 'fr-ask'), add(el('span'), el('b', '', f.name), el('i', '', f.pond ? 'Pond ' + f.pond : '')), b));
    });
    var why2 = el('p', 'dy-small', 'They see it the next time they open the game. You can ask each friend once a day.');
    K.card('Ask a Friend', [box, why2], [['Add a friend', 'btn-green', addCard], ['Back', 'btn-blue', after]]);
  }
  function takeLife() {
    var l = sentLives()[0]; if (!l || !low()) return Promise.resolve();
    return ask({ do: 'takelife', id: l.id }).then(function () {
      if (mem.took.indexOf(l.id) >= 0) return;
      mem.took = mem.took.concat(l.id).slice(-60); store(); lives().add(); Snd.sfx.win(); badge(); if (!screen.hidden && !typing()) draw();
    });
  }
  function giveLives(list) {
    return list.reduce(function (p, w) { return p.then(function () { return ask({ do: 'givelife', id: w.id }); }); }, Promise.resolve())
      .then(function () { Snd.sfx.star(); note(list.length > 1 ? 'Lives sent. They\u2019ll be happy!' : 'You sent ' + list[0].name + ' a life.'); }, function (e) { if (!screen.hidden) draw(); note(say(e)); });
  }
  // At the start: a life that came, then friends who need one. True when a card was shown.
  function lifeNews() {
    var l = sentLives()[0], w = wants().filter(function (x) { return mem.wanted.indexOf(x.id) < 0; });
    if (l && low()) {
      K.card('A Life for You!', [lives().hearts(lives().count()), el('p', '', l.name + ' sent you a life.')], [['Thanks!', 'btn-green', function () { takeLife().then(function () { setTimeout(greet, 300); }, function (e) { note(say(e)); }); }]]);
      return true;
    }
    if (!w.length) return false;
    mem.wanted = mem.wanted.concat(w.map(function (x) { return x.id; })).slice(-60); store();
    var names = w.map(function (x) { return x.name; }), who = names.length > 3 ? names.length + ' friends' : names.join(', ').replace(/, ([^,]*)$/, ' and $1');
    K.card('Send a Life?', [pic('king-sad', 'fr-host'), el('p', '', who + (w.length > 1 ? ' need' : ' needs') + ' a life. It costs you nothing.')], [[w.length > 1 ? 'Send them all one' : 'Send a life', 'btn-green', function () { giveLives(w); }], ['Later', 'btn-blue', function () { setTimeout(greet, 300); }]]);
    return true;
  }

  // ---------- adding a friend ----------
  function addCard() {
    var box = el('div'), f = K.nameForm('Ask', '', function (n) {
      return ask({ do: 'befriend', friend: n }).then(function (d) {
        if (d.result === 'friends') hop(n, d); else K.card('Friends', [el('p', '', d.result === 'already' ? 'You and ' + n + ' are friends already.' : n + ' will see that you asked. You\u2019re friends once they say yes.')], [['OK', 'btn-green']]);
      });
    }, fresh);
    f.querySelector('input').placeholder = 'Your friend\u2019s name'; f.querySelector('input').setAttribute('aria-label', 'Your friend\u2019s name in the game');
    add(box, el('p', 'fr-lead', 'Do they play already?'), f, el('p', 'fr-lead', 'Or send them an invite:'));
    K.card('Add a friend', [box], [['Send an invite', 'btn-gold', invite], ['Back', 'btn-blue']]);
  }
  function invite() {
    var link = SITE + '?friend=' + data().code, text = 'Race me in Hungry Frogs! I\u2019m ' + Scores.name() + '.';
    share(text, link).then(function (how) { if (how === 'copied') note('Your invite is copied. Paste it in a message to your friend.'); if (how === 'none') { var i = el('input', 'fr-link'); i.readOnly = true; i.value = link; K.card('Your invite', [el('p', '', 'Copy this link and send it to your friend:'), i], [['Done', 'btn-green']]); i.select(); } });
  }
  function share(text, link) {
    if (window.FrogShare) return Promise.resolve(window.FrogShare(text, link)).then(function (r) { return r === true ? 'shared' : r || 'none'; });
    if (Shell.share) { window.FrogApp.ask({ t: 'share', text: text + ' ' + link }); return Promise.resolve('shared'); }
    if (navigator.share) return navigator.share({ text: text, url: link }).then(function () { return 'shared'; }, function (e) { return e.name === 'AbortError' ? 'shared' : copy(text + ' ' + link); });
    return copy(text + ' ' + link);
  }
  function copy(t) {
    function old() { var a = el('textarea', 'fr-copy'); a.value = t; document.body.appendChild(a); a.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* no */ } a.remove(); return ok ? 'copied' : 'none'; }
    return navigator.clipboard ? navigator.clipboard.writeText(t).then(function () { return 'copied'; }, old) : Promise.resolve(old());
  }
  // On the race's board: a plus beside players who aren't friends yet.
  function mark(row, r) {
    if (r.me || r.off || !Scores.name() || data().friends.some(function (f) { return f.name === r.name; })) return;
    var b = button('fr-plus', '+', function () {
      K.card('Add ' + r.name + '?', [el('p', '', 'You\u2019re friends once they say yes.')], [['Ask', 'btn-green', function () {
        ask({ do: 'befriend', friend: r.name }).then(function (d) { if (d.result === 'friends') hop(r.name, d); else { b.textContent = '\u2713'; b.disabled = true; } }, function (e) { note(say(e)); });
      }], ['Back', 'btn-blue']]);
    });
    b.setAttribute('aria-label', 'Add ' + r.name + ' as a friend');
    row.insertBefore(b, row.lastChild);
  }

  // ---------- an invite link that was opened ----------
  function clean(code) { return /^[a-z2-9]{10}$/.test(code || '') ? code : ''; }
  (function () {
    var m = /[?&]friend=([a-z2-9]{10})(&|$)/.exec(location.search); if (!m) return;
    mem.invite = m[1]; store();
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* the address stays */ }
  })();
  var iPhone = /iPhone|iPod/.test(navigator.userAgent) && !window.ReactNativeWebView, inviting = false;
  function invited() {
    var code = clean(mem.invite); if (!code || inviting) return false;
    inviting = true;
    if (code === data().code) { mem.invite = ''; store(); inviting = false; return false; }
    Scores.ask({ do: 'hello', code: code }).then(function (d) { inviting = false; if (titled() && !K.carded()) welcome(code, d.from); }, function (e) { inviting = false; if (e.code === 'nobody') { mem.invite = ''; store(); } });
    return true;
  }
  function welcome(code, name) {
    function go(n) {
      return ask({ do: 'befriend', code: code, name: n }).then(function (d) {
        mem.invite = ''; store();
        if (d.result === 'friends') hop(name, d); else K.card('Friends', [el('p', '', d.result === 'already' ? 'You and ' + name + ' are friends already.' : name + ' will see that you asked.')], [['OK', 'btn-green']]);
      });
    }
    function drop() { mem.invite = ''; store(); }
    var body = [pic('king-sit', 'fr-host'), el('p', '', name + ' wants to race you. Be friends?')], yes = [];
    if (Scores.name()) yes = [['Yes!', 'btn-green', function () { go().catch(function (e) { drop(); note(say(e)); }); }]];
    else body.push(el('p', 'fr-lead', 'Pick a name for the leaderboard:'), K.nameForm('Join', '', go, fresh));
    if (iPhone) yes.push(['Open it in my app', 'btn-blue', function () { location.href = 'hungryfrogs://friend/' + code; }]);
    K.card('An invite!', body, yes.concat([['No thanks', 'btn-red', drop]]));
  }

  // ---------- what happened while the game was closed ----------
  function titled() { return !$('title').hidden && !$('load'); }
  function greet() { // on the first screen only, and never over another card
    if (!titled() || K.carded() || invited()) return;
    if (lifeNews()) return;
    var news = data().news || []; if (!news.length) { offer(); return; }
    var race = news.some(function (n) { return n.what === 'race'; }), u = el('ul', 'fr-why');
    news.slice(0, 4).forEach(function (n) {
      add(u, add(el('li'), pic(n.what === 'race' ? 'king-power' : n.what === 'pond' ? 'pad' : 'chef-idle'), el('span', '', n.what === 'race' ? n.name + ' beat your race score with ' + num(n.num) + '.' : n.what === 'pond' ? n.name + ' passed you and reached pond ' + n.num + '.' : 'You and ' + n.name + ' are friends now.')));
    });
    var last = news.reduce(function (a, n) { return Math.max(a, +n.id); }, 0);
    mem.data.news = []; store();
    ask({ do: 'seen', id: last }).catch(function () { /* it is told once more */ });
    K.card('News', [u], race ? [['Race again', 'btn-green', function () { Daily.open('race'); }], ['Later', 'btn-blue']] : [['OK', 'btn-green', offer]]);
  }

  // ---------- the way in, with a number when something waits ----------
  var way = button('round-btn fr-way', '', open); add(way, pic('chef-idle'), pic('king-idle'), el('i')); way.querySelector('i').hidden = true; way.setAttribute('aria-label', 'Friends'); $('title').appendChild(way);
  function badge() { var n = ready().length + data().asks.length + wants().length + (low() ? sentLives().length : 0), i = way.querySelector('i'); i.textContent = n; i.hidden = !n; way.setAttribute('aria-label', n ? 'Friends, ' + n + ' waiting' : 'Friends'); }

  // ---------- friends on the map ----------
  function tags() {
    var river = $('river'); river.querySelectorAll('.fr-tag').forEach(function (t) { t.remove(); });
    var nodes = river.querySelectorAll('.node'), at = {};
    data().friends.forEach(function (f) { if (f.pond && nodes[f.pond - 1]) (at[f.pond] = at[f.pond] || []).push(f.name); });
    Object.keys(at).forEach(function (n) {
      var t = el('div', 'fr-tag', at[n][0]), node = nodes[n - 1]; if (at[n].length > 1) t.appendChild(el('i', '', '+' + (at[n].length - 1)));
      t.style.left = node.style.left; t.style.top = node.style.top; t.classList.toggle('right', parseFloat(node.style.left) < river.clientWidth * 0.32); river.appendChild(t);
    });
  }
  new MutationObserver(function (list) { if (list.some(function (m) { return Array.prototype.some.call(m.addedNodes, function (n) { return n.id === 'marker'; }); })) tags(); }).observe($('river'), { childList: true });

  // ---------- alerts on the phone (iPhone app, build 8 and later; app/src/alerts.js) ----------
  var phone = { state: '', token: '' };
  function register() {
    if (phone.state !== 'on' || !phone.token || !Scores.name()) return;
    var a = mem.alerts, off = !a.race && !a.pond && !a.gift && !a.daily, zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { /* the server has one */ }
    ask({ do: 'phone', token: phone.token, zone: zone, race: a.race, ponds: a.pond, gifts: a.gift, daily: a.daily, off: off }).catch(function () { /* again at the next start */ });
  }
  function offer() { // asked once, and not again for a month. Also without friends: that is how one hears of being added.
    if (!Shell.alerts || phone.state !== 'new' || !Scores.name() || K.carded() || Date.now() - mem.offered < 30 * 86400000) return;
    mem.offered = Date.now(); store();
    var some = data().friends.length;
    K.card(some ? 'Beaten? Know it first' : 'A ribbit a day?', [pic('king-power', 'fr-host'), el('p', '', some ? 'Shall we tell you when a friend beats your race score, and remind you of the Daily Race once a day?' : 'Shall we remind you of the Daily Race once a day, and tell you when a friend adds you?')], [['Yes, tell me', 'btn-green', function () { window.FrogApp.ask({ t: 'alerts', ask: true }); }], ['Not now', 'btn-blue']]);
  }
  function alertCard() {
    if (phone.state !== 'on') {
      K.card('Alerts', [el('p', '', phone.state === 'off' ? 'Alerts are switched off in your phone\u2019s settings.' : 'Get told when a friend beats your race score, and get one reminder a day.')], [phone.state === 'off' ? ['Open settings', 'btn-green', function () { window.FrogApp.ask({ t: 'settings' }); }] : ['Switch on', 'btn-green', function () { window.FrogApp.ask({ t: 'alerts', ask: true }); }], ['Back', 'btn-blue']]);
      return;
    }
    var box = el('div', 'fr-alerts');
    [['race', 'A friend beats my race score'], ['pond', 'A friend passes me on the map'], ['gift', 'Gifts and new friends'], ['daily', 'A reminder around 4 pm, if I haven\u2019t played']].forEach(function (a) {
      var b = button('fr-toggle', a[1], function () { mem.alerts[a[0]] = !mem.alerts[a[0]]; store(); b.setAttribute('aria-pressed', String(mem.alerts[a[0]])); });
      b.setAttribute('aria-pressed', String(mem.alerts[a[0]])); box.appendChild(b);
    });
    K.card('Alerts', [box, el('p', 'dy-small', 'Quiet from 10 at night to 7 in the morning, and then you hear what you missed. Only a beaten race score comes until midnight.')], [['Done', 'btn-green', register]]);
  }
  if (window.FrogApp && window.FrogApp.listen) window.FrogApp.listen(function (m) { // what the app says
    if (m.t === 'alerts') { var was = phone.state; phone = { state: m.state, token: m.token || '' }; register(); if (was === 'new' && m.state === 'on') note('Alerts are on. You can change them on the Friends screen.'); if (m.state === 'new') setTimeout(greet, 300); }
    if (m.t === 'friend' && clean(m.code)) { mem.invite = m.code; store(); greet(); }
    if (m.t === 'open' && titled()) { K.hideCard(); if (m.what === 'race' || m.what === 'challenge') Daily.open(m.what); else if (m.what === 'map') UI.showMap(-1); else open(); } // an alert was tapped
  });
  if (Shell.alerts) window.FrogApp.ask({ t: 'alerts' });

  function forget() { // the player was deleted (safety.js). What was opened already stays known, so no gift counts twice
    mem.data = null; mem.wanted = []; mem.invite = ''; mem.offered = 0; mem.alerts = { race: true, pond: true, gift: true, daily: true }; store(); state = 'load'; at = told = 0; badge(); tags(); if (!screen.hidden) draw();
  }
  // ---------- keeping up ----------
  setInterval(function () { // a pond further is told at once, so the friend who was passed hears of it
    if (!document.hidden && Scores.name() && mem.data && pondNow() > told && told) refresh();
    else if (!document.hidden && titled() && Date.now() - at > 120000 && Date.now() - tried > 30000) { tried = Date.now(); refresh(); }
  }, 4000);
  var tried = 0;
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - at > 15000) refresh(); });
  (function first() { if ($('load')) { setTimeout(first, 300); return; } tried = Date.now(); if (Scores.name()) refresh(); else greet(); })();
  badge();
  window.FrogFriends = { open: open, refresh: refresh, forget: forget, count: function () { return data().friends.length; }, mark: mark, share: share, askLife: askLife, takeLife: takeLife, life: function () { return sentLives()[0] || null; } };
})();
