/* Reporting and hiding another player's name, deleting one's own player, and the way to the privacy policy.
   Apple asks for all of these. The server's part is server/safety.ts. Loaded after friends.js, before log.js. */
(function () {
  'use strict';
  var Scores = window.FrogScores, Daily = window.FrogDaily, Snd = window.FrogAudio, K = Daily.kit, el = K.el, add = K.add;
  // The whole address, because the app has no copy of that page: there the link opens in the phone's browser.
  var POLICY = 'https://b-barhoum.github.io/hungry-frogs/privacy.html', MAIL = 'runningstartstudios@gmail.com';
  var SAY = { nobody: 'That player has just changed their name. Open the leaderboard again.', self: 'That\u2019s you!', reports: 'That\u2019s a lot of reports for one day. You can still hide the name.', offline: 'No connection. Try again when you\u2019re online.', off: 'The leaderboard isn\u2019t switched on yet.' };
  function say(e) { return SAY[e.code] || 'That didn\u2019t work. Try again in a moment.'; }
  function p(text) { return el('p', '', text); }
  function small(text) { return el('p', 'dy-small', text); }
  function note(title, text, after) { K.card(title, [p(text)], [['OK', 'btn-green', after]]); }

  function link(text, to) {
    var a = el('a', 'dy-link', text); a.href = to;
    if (!window.ReactNativeWebView && to.indexOf('http') === 0) { a.target = '_blank'; a.rel = 'noopener'; } // the app hands a plain link to the browser, the website opens a new tab
    return a;
  }
  function policy() { return link('Privacy policy', POLICY); }

  // ---------- someone else's name ----------
  function act(what, name) {
    K.card(name, [p('One moment\u2026')], []);
    Scores.ask({ do: what, player: name }).then(function () {
      Daily.hide(name);
      if (window.FrogFriends) window.FrogFriends.refresh();
      note(what === 'report' ? 'Thank you' : 'Hidden', what === 'report' ? 'We\u2019ll look at that name. You won\u2019t see it any more.' : 'You won\u2019t see that name any more. You can show it again in Privacy.');
    }, function (e) { note(name, say(e)); });
  }
  function about(name) {
    K.card(name, [p('Is something wrong with this name?'), small('Hiding it also ends a friendship and stops friend requests. They aren\u2019t told.')],
      [['Report and hide', 'btn-red', function () { act('report', name); }], ['Just hide', 'btn-blue', function () { act('block', name); }], ['Back', 'btn-green']]);
  }
  // Makes a name on a leaderboard answer to a tap. r: the row as the server sent it.
  function tap(e, r) {
    if (r.me || r.off || !Scores.on()) return e;
    e.setAttribute('role', 'button'); e.tabIndex = 0; e.classList.add('sf-name'); e.setAttribute('aria-label', r.name + ', report or hide');
    e.addEventListener('click', function () { Snd.start(); Snd.sfx.tap(); about(r.name); });
    e.addEventListener('keydown', function (k) { if (k.key === 'Enter') about(r.name); });
    return e;
  }
  function hint(list) { return list.some(function (r) { return !r.me && !r.off; }) ? small('Tap a name to report or hide it.') : null; }

  function hidden(back) {
    K.card('Hidden names', [p('One moment\u2026')], [['Back', 'btn-green', back]]);
    Scores.ask({ do: 'blocked' }).then(function draw(d) {
      var box = el('div', 'fr-asklist');
      d.blocked.forEach(function (b) {
        var show = K.button('btn btn-green', 'Show', function () { show.disabled = true; Scores.ask({ do: 'unblock', id: b.id }).then(function (n) { Daily.reload(); draw(n); }, function (e) { note('Hidden names', say(e), back); }); });
        box.appendChild(add(el('div', 'fr-ask'), add(el('span'), el('b', '', b.name)), show));
      });
      K.card('Hidden names', d.blocked.length ? [box] : [p('You haven\u2019t hidden anyone.')], [['Back', 'btn-green', back]]);
    }, function (e) { note('Hidden names', say(e), back); });
  }

  // ---------- one's own player ----------
  function erase(back) {
    var name = Scores.name();
    K.card('Delete ' + name + '?', [p('This deletes your name, scores, wins, friends and gifts for good.'), small('Your ponds, stars and saved bugs stay on this phone.')],
      [['Keep my player', 'btn-green', back], ['Delete for good', 'btn-red', function () {
        K.card('Deleting\u2026', [p('One moment\u2026')], []);
        Scores.erase().then(function () {
          if (window.FrogFriends) window.FrogFriends.forget();
          Daily.forget();
          note('Deleted', name + ' is gone. You can pick a new name any time.');
        }, function (e) { note('Not deleted yet', say(e), back); });
      }]]);
  }

  // ---------- the Privacy card. notes: what log.js adds, its texts and its button ----------
  function card() {
    var notes = window.FrogLog && window.FrogLog.privacy ? window.FrogLog.privacy(card) : { body: [], buttons: [] }, name = Scores.name(), buttons = notes.buttons.slice();
    if (name) buttons.push(['Delete my player', 'btn-red', function () { erase(card); }]);
    K.card('Privacy', notes.body.concat([small(name ? 'You play as ' + name + '. We keep that name, your scores and your friends until you delete them here.' : 'If you pick a name, we keep it with your scores and friends until you delete them here.'),
      add(el('p', 'sf-links'), policy(), Scores.on() ? K.button('dy-link', 'Hidden names', function () { hidden(card); }) : null, link('Email us', 'mailto:' + MAIL))]), buttons.concat([['Done', 'btn-green']]));
  }
  var b = el('button', 'btn btn-blue'); b.type = 'button'; b.id = 'btnPrivacy'; b.appendChild(el('span', '', 'Privacy'));
  b.addEventListener('click', function () { document.getElementById('menu').hidden = true; document.getElementById('btnMenu').setAttribute('aria-expanded', 'false'); card(); });
  document.querySelector('#menu .panel-in').appendChild(b);

  // ---------- iPads: the app is made for phones and runs in a small window there ----------
  // The app says so itself from build 9 on (FROG_SHELL.pad). In a browser an iPad calls itself a Mac, but one with a touch screen.
  var onPad = window.ReactNativeWebView ? !!(window.FROG_SHELL && window.FROG_SHELL.pad) : /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (onPad) document.querySelector('#title .title-actions').appendChild(el('p', 'sf-pad', 'Full iPad version coming soon'));

  window.FrogSafety = { tap: tap, hint: hint, about: about, card: card, policy: policy };
})();
