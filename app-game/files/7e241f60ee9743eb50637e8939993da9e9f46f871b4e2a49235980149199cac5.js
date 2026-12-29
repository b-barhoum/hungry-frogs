/* Talks to the score server of the Daily Race and the Daily Challenge. Every call answers with a promise; a failed one rejects with an Error
   whose code says why ('off', 'offline', or the server's own word such as 'taken'). */
(function () {
  'use strict';
  var conf = window.FROG_SCORES || {}, KEY = 'frogpond.player';
  // Players never sign in. Each phone keeps a secret of its own, and that is what ties a name to its scores.
  var me = {};
  try { me = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* first visit */ }
  if (!/^[0-9a-f]{32}$/.test(me.key || '')) begin();
  function begin() {
    var b = crypto.getRandomValues(new Uint8Array(16));
    me = { key: Array.prototype.map.call(b, function (n) { return ('0' + n.toString(16)).slice(-2); }).join(''), name: '' };
    keep();
  }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch (e) { /* ignore */ } }
  function fail(code) { var e = new Error(code); e.code = code; return e; }

  function call(q) {
    if (!conf.url) return Promise.reject(fail('off'));
    var mine = q.key = me.key; q.rules = q.rules || window.FROG_RULES; // a game kept from before an update names the rules it was played on
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 10000);
    // No content-type header, so the browser sends it without asking the server first.
    return fetch(conf.url, { method: 'POST', body: JSON.stringify(q), signal: stop.signal }).then(function (r) { return r.json(); })
      .catch(function () { throw fail('offline'); })
      .then(function (d) {
        clearTimeout(timer);
        if (d.error) throw fail(d.error);
        if (d.name && d.name !== me.name && mine === me.key) { me.name = d.name; keep(); }
        return d;
      }, function (e) { clearTimeout(timer); throw e; });
  }
  window.FrogScores = {
    on: function () { return !!conf.url; },
    name: function () { return me.name || ''; },
    board: function (friends) { return call({ do: 'board', friends: !!friends }); },
    ask: function (q) { return call(q); }, // friends.js: friends, gifts and alerts
    start: function () { return call({ do: 'start' }); },
    submit: function (run, moves, name, rules) { return call({ do: 'submit', run: run, moves: moves, name: name || undefined, rules: rules }); },
    raceWins: function () { return call({ do: 'races' }); },
    wins: function () { return call({ do: 'wins' }); },
    bookTry: function (id, used) { return call({ do: 'try', id: id, used: used }); },
    win: function (id, moves, name, rules) { return call({ do: 'win', id: id, moves: moves, name: name || undefined, rules: rules }); },
    erase: function () { return call({ do: 'erase' }).then(begin); }, // the player is gone from the server; this phone starts over with a new secret
    rename: function (name) { return call({ do: 'name', name: name }); }
  };
})();
