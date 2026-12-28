/* Saved bugs: bonuses a player keeps and drops on a pond of their choice, onto a random shape (version 38), and the daily chest that hands
   some out. The store, the button and tray on a pond, the row on the result card, the chest on the daily screens.
   Never in the Daily Race or the Daily Challenge. ui.js and daily.js call in at the places marked BUGS. */
(function () {
  'use strict';
  var Core = window.FrogCore, D = window.FrogDraw, Snd = window.FrogAudio;
  var VQ = window.FROG_VERSION ? '?v=' + window.FROG_VERSION : '';
  var $ = function (id) { return document.getElementById(id); };
  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'bugs.css' + VQ; document.head.appendChild(css);

  var KINDS = ['bomb', 'fly', 'star', 'rainbow'], NAMES = { bomb: 'Bomb Beetle', fly: 'Dragonfly', star: 'Star', rainbow: 'Rainbow Bug' };
  var STARS = 10;   // stars to win for the next saved bug
  var FROM = 7;     // the first saved bugs are a present on pond 8 (counted from 0)
  var STUCK = 2;   // fails in a row on a pond before the game points to the saved bugs
  var HELP = 6;    // and before one try gets two more moves (ten seconds on a clock), once a pond, never on a Final Challenge
  var CHEST = [1, 1, 2, 2, 2, 2, 3]; // bugs in the daily chest by days in a row, the last one from then on

  // ---------- the store ----------
  // have: how many of each kind. stars: towards the next. turn: which kind comes next. chest: the daily chest, where last is
  // the last day it was earned, run the days in a row and ready the bugs waiting in chests not opened yet.
  // fails: by pond, how often it was lost since it was last won. helped: the ponds that had their extra moves.
  var KEY = 'frogpond.bugs', mem = { have: {}, stars: 0, turn: 0, met: false, fails: {}, helped: {}, chest: { last: 0, run: 0, ready: 0 } };
  try { Object.assign(mem, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* start fresh */ }
  function store() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* ignore */ } }
  function count() { return KINDS.reduce(function (n, k) { return n + (mem.have[k] || 0); }, 0); }
  function add(kind, n) {
    if (KINDS.indexOf(kind) < 0) kind = KINDS[mem.turn++ % KINDS.length];
    mem.have[kind] = (mem.have[kind] || 0) + (n || 1); mem.met = true; store(); badge();
    return kind;
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function icon(k, px) { return D.itemIcon(k, px || 96); }
  function img(k, cls) { var i = el('img', cls); i.alt = ''; i.draggable = false; i.src = icon(k); return i; }
  function tapped(b, fn) { b.type = 'button'; b.addEventListener('click', function (e) { e.stopPropagation(); Snd.start(); fn(); }); return b; }

  // ---------- on a pond ----------
  var P = null; // { S, V, used }: the pond being played, null in the daily modes and before the first bug
  var btn = tapped(el('button'), function () { if (P && P.V.pick) shut(); else open(); }), num = el('i');
  btn.id = 'btnBugs'; btn.hidden = true; btn.setAttribute('aria-label', 'Saved bugs'); btn.appendChild(img('bomb')); btn.appendChild(num);
  document.querySelector('#bar .bar-left').appendChild(btn);
  var tray = el('div'); tray.id = 'bugTray'; tray.hidden = true; $('game').appendChild(tray);
  tray.addEventListener('pointerdown', function (e) { e.stopPropagation(); });

  function left() { return P ? Core.SAVED_MAX - (P.S.saved || 0) : 0; }
  function badge() { num.textContent = count(); btn.classList.toggle('empty', !count() || left() <= 0); }
  // How a pond has been going. Only ponds of the map count, and only a pond played to its end.
  var now = null; // { i, L, help }: the pond being played
  function fails() { return now ? mem.fails[now.i] || 0 : 0; }
  function ended(win) {
    if (!now || now.done) return;
    now.done = true; if (now.help) mem.helped[now.i] = 1;
    if (win) delete mem.fails[now.i]; else mem.fails[now.i] = fails() + 1;
    store();
  }
  // A small sign over the button, gone with the first touch.
  var sign = el('div', '', ''); sign.id = 'bugSign'; sign.hidden = true; $('game').appendChild(sign);
  $('game').addEventListener('pointerdown', function () { sign.hidden = true; btn.classList.remove('call'); }, true);
  function favourite() { return KINDS.filter(function (k) { return mem.have[k]; })[0]; }
  // Called for every pond that starts.
  function begin(S, V, L, i) {
    P = null; shut(); sign.hidden = true; btn.classList.remove('call');
    now = L.daily ? null : { i: i, L: L, help: !L.tough && (mem.fails[i] || 0) >= HELP && !mem.helped[i] };
    if (now) (function later(me) { // once the pond has arrived and no card is open
      setTimeout(function () {
        if (now !== me || P && P.V !== V || S.over) return;
        if (window.FrogPond.isBusy() || window.FrogPond.introOpen()) { later(me); return; }
        if (me.help && !me.given) { me.given = true; window.FrogMore(); }
        if (fails() >= STUCK && P && count() && V.fresh) { sign.textContent = 'Stuck? Drop in a ' + NAMES[favourite()] + '!'; sign.hidden = false; btn.classList.add('call'); setTimeout(function () { if (now === me) sign.hidden = true; }, 6000); }
      }, 300);
    })(now);
    if (!L.daily && !mem.met && i >= FROM) ['bomb', 'fly', 'star'].forEach(function (k) { add(k); });
    btn.hidden = !!L.daily || !mem.met;
    $('game').classList.toggle('bugs', !btn.hidden);
    if (!btn.hidden) { P = { S: S, V: V }; btn.firstChild.src = icon('bomb'); }
    badge();
  }
  function shut() { tray.hidden = true; if (P) P.V.pick = null; btn.classList.remove('on'); }
  function no() { Snd.sfx.bonk(); btn.classList.remove('nope'); void btn.offsetWidth; btn.classList.add('nope'); }
  // The clock stands still while the tray is open (V.pick), so choosing costs nothing.
  function open() {
    if (!P || P.S.over || window.FrogPond.isBusy() || window.FrogPond.line()) return;
    Snd.sfx.tap(); P.V.pick = 'tray'; btn.classList.add('on'); draw();
  }
  function draw() {
    var n = left(), can = n > 0 && count() > 0; tray.textContent = ''; tray.className = 'panel';
    var box = el('div', 'panel-in'), row = el('div', 'bug-row');
    box.appendChild(el('p', '', !count() ? 'No saved bugs. Every ' + STARS + ' stars bring one, and so does the daily chest.' : n > 0 ? 'Pick a bug. It drops somewhere random!' : 'That\u2019s all for this try'));
    KINDS.forEach(function (k) {
      var have = mem.have[k] || 0, b = tapped(el('button', 'bug-tile'), function () { if (!have || !can) { Snd.sfx.bonk(); return; } Snd.sfx.tap(); use(k); });
      b.setAttribute('aria-label', NAMES[k] + ', ' + have + ' saved'); b.disabled = !have || !can;
      b.appendChild(img(k)); b.appendChild(el('i', '', have)); b.appendChild(el('span', '', NAMES[k])); row.appendChild(b);
    });
    box.appendChild(row);
    if (can) box.appendChild(el('small', '', n + (n === 1 ? ' more' : '') + ' for this try'));
    tray.appendChild(box); tray.hidden = false;
  }
  // The bug is chosen: it drops onto a random shape that a line can reach, never where the player would like it best.
  function use(k) {
    var S = P.S, list = Core.spots(S), q = list[Math.floor(Math.random() * list.length)];
    if (!q || !Core.place(S, q[0], q[1], k)) { Snd.sfx.bonk(); return; }
    mem.have[k]--; store(); badge(); shut();
    window.FrogPond.drop(q[0], q[1], k);
  }

  // ---------- winning them ----------
  function won(stars) { // stars of the win go towards the next bug. Returns what the result card shows
    var from = mem.stars, got = null; mem.stars += stars;
    if (mem.stars >= STARS) { mem.stars -= STARS; got = add(); }
    store(); return { from: from, stars: stars, now: mem.stars, got: got };
  }
  function result(win, w) {
    ended(win);
    var box = $('resBugs'), stuck = !win && fails() >= STUCK;
    if (!box) { box = el('div'); box.id = 'resBugs'; $('resStreak').insertAdjacentElement('afterend', box); }
    box.textContent = ''; box.className = ''; box.hidden = !(win && w) && !(mem.met && (count() || stuck));
    if (box.hidden) return;
    if (!win) { // a nudge, only for someone who has some
      box.className = 'nudge' + (stuck ? ' stuck' : ''); box.appendChild(img(favourite() || 'bomb'));
      if (stuck) { box.appendChild(el('span', '', count() ? 'Stuck? Drop in a ' + NAMES[favourite()] + '!' : 'Out of saved bugs. The daily chest has more.')); return; }
      box.appendChild(el('span', '', count() === 1 ? 'You have a saved bug to use here' : 'You have ' + count() + ' saved bugs to use here')); return;
    }
    var next = w.got || KINDS[mem.turn % KINDS.length], bar = el('div', 'bug-bar'), fill = el('b');
    box.appendChild(el('span', '', w.got ? NAMES[w.got] + ' saved!' : 'Next bug')); box.appendChild(bar); bar.appendChild(fill);
    bar.appendChild(el('em', '', w.got ? STARS + ' / ' + STARS : w.now + ' / ' + STARS)); box.appendChild(img(next));
    fill.style.width = 100 * w.from / STARS + '%';
    setTimeout(function () { fill.style.width = 100 * (w.got ? STARS : w.now) / STARS + '%'; }, 700);
    if (w.got) setTimeout(function () { if ($('result').hidden) return; box.classList.add('got'); Snd.sfx.star(); }, 1300);
  }

  // ---------- the daily chest ----------
  // One chest a day for playing both daily ponds, won or lost. Every day in a row it is earned, it can hold more.
  function size(run) { return CHEST[Math.min(CHEST.length, Math.max(1, run)) - 1]; }
  var WOOD = '<svg viewBox="0 0 64 56" aria-hidden="true"><defs><linearGradient id="chA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d98a45"/><stop offset="1" stop-color="#8c4a1c"/></linearGradient><linearGradient id="chB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe88c"/><stop offset="1" stop-color="#e79a16"/></linearGradient></defs><g stroke="#072026" stroke-width="3" stroke-linejoin="round">';
  var BASE = '<path d="M6 27h52v20a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5z" fill="url(#chA)"/><path d="M8 39h48" stroke="#6d3713" stroke-width="2"/><path d="M13 27h7v25h-7zM44 27h7v25h-7z" fill="url(#chB)"/>';
  function chestPic(isOpen) {
    return WOOD + (isOpen
      ? '<path d="M9 27L13 7a5 5 0 0 1 5-4h28a5 5 0 0 1 5 4l4 20z" fill="#5a2c10"/><path d="M10 27c4-9 9-6 14-10s9 1 14-2 11 3 16 12z" fill="#ffdf6b" stroke="#e79a16" stroke-width="2"/>' + BASE
      : BASE + '<path d="M6 27v-7C6 10 13 5 22 5h20c9 0 16 5 16 15v7z" fill="url(#chA)"/><path d="M13 27V9.500C15 7 17 6 20 5.300V27zM44 27V5.300c3 .7 5 1.700 7 4.200V27z" fill="url(#chB)"/><path d="M5 27h54" /><rect x="26" y="21" width="12" height="14" rx="4" fill="url(#chB)"/><path d="M32 26v4" stroke-linecap="round"/>') + '</g></svg>';
  }
  // Puts the chest into a daily screen's panel. day: today's number. race, ch: has each been played today?
  function chest(panel, day, race, ch) {
    var c = mem.chest;
    if (race && ch && c.last !== day) { // earned
      c.run = c.last === day - 1 ? c.run + 1 : 1; c.last = day; c.ready += size(c.run); mem.met = true; store();
    }
    var on = c.last >= day - 1 ? c.run : 0, box = el('div', 'dy-chest' + (c.ready ? ' ready' : c.last === day ? ' done' : '')), pic = el('div', 'dy-chest-pic'), tx = el('div', 'dy-chest-tx');
    pic.innerHTML = chestPic(!c.ready && c.last === day); box.appendChild(pic); box.appendChild(tx);
    function bugs(n) { return n + (n === 1 ? ' bug' : ' bugs'); }
    tx.appendChild(el('b', '', c.ready ? 'Daily Chest is ready!' : c.last === day ? 'Tomorrow: ' + bugs(size(c.run + 1)) : 'Daily Chest: ' + bugs(size(on + 1))));
    if (c.ready || c.last === day) tx.appendChild(el('span', '', on > 1 ? on + ' days in a row' : 'Play both every day and it grows'));
    else {
      var todo = el('span', 'dy-chest-todo');
      [['Race', race], ['Challenge', ch]].forEach(function (q) { todo.appendChild(el('em', q[1] ? 'yes' : '', (q[1] ? '\u2713 ' : '') + q[0])); }); tx.appendChild(todo);
    }
    if (c.ready) box.appendChild(tapped(el('button', 'btn btn-gold'), function () { box.remove(); openChest(function () { var b = chest(null, day, race, ch); if (panel.isConnected) panel.insertBefore(b, panel.children[1] || null); }); })).appendChild(el('span', '', 'Open'));
    if (panel) panel.appendChild(box);
    return box;
  }
  function openChest(after) {
    var c = mem.chest, n = c.ready, got = [], run = c.run; c.ready = 0;
    for (var i = 0; i < n; i++) got.push(add());
    store();
    var at = Date.now(), over = el('div', 'dy-ask bug-chest'), panel = el('div', 'panel'), rib = el('div', 'ribbon'), body = el('div', 'panel-in'), pic = el('div', 'bug-chest-pic'), row = el('div', 'bug-chest-row');
    over.setAttribute('role', 'dialog'); over.setAttribute('aria-modal', 'true'); over.setAttribute('aria-label', 'Daily Chest');
    rib.appendChild(el('h2', '', 'Daily Chest')); pic.innerHTML = chestPic(false);
    got.forEach(function (k, j) { var t = el('div', 'bug-tile'); t.style.animationDelay = 0.55 + j * 0.22 + 's'; t.appendChild(img(k)); t.appendChild(el('span', '', NAMES[k])); row.appendChild(t); setTimeout(function () { Snd.sfx.starPop(Math.min(2, j)); }, 550 + j * 220); });
    body.appendChild(pic); body.appendChild(row);
    body.appendChild(el('p', '', 'Saved for the ponds on your map.' + (run > 1 ? ' ' + run + ' days in a row!' : '')));
    body.appendChild(tapped(el('button', 'btn btn-green'), function () { if (Date.now() - at < 700) return; Snd.sfx.tap(); over.remove(); after(); })).appendChild(el('span', '', 'Got It'));
    panel.appendChild(rib); panel.appendChild(body); over.appendChild(panel); $('app').appendChild(over);
    Snd.sfx.card(); setTimeout(function () { pic.innerHTML = chestPic(true); pic.classList.add('open'); Snd.sfx.star(); }, 420);
  }

  window.FrogBugs = { add: add, count: count, icon: icon, name: function (k) { return NAMES[k]; }, KINDS: KINDS, begin: begin, shut: shut, won: won, result: result, chest: chest, shown: function () { return !btn.hidden; }, button: btn, memory: function () { return mem; } };
})();
