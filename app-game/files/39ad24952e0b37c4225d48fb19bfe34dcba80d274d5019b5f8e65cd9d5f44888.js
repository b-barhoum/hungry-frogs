/* Screen, input and animation for Hungry Frogs. The rules live in core.js:
   a move returns a list of events, and this file plays them back one by one. */
(function () {
  'use strict';
  var Core = window.FrogCore, D = window.FrogDraw, Snd = window.FrogAudio, COL = D.COL;
  var $ = function (id) { return document.getElementById(id); };
  var VQ = window.FROG_VERSION ? '?v=' + window.FROG_VERSION : '';
  var stage = $('stage'), ctx = stage.getContext('2d');
  var calmMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- saved progress (this browser only) ----------
  var FA = window.FROG_ASSETS || {};
  var SAVE_KEY = 'frogpond.v1';
  var save = { stars: [], gold: [], best: [], unlocked: 1, sound: true, music: true, voice: true, lines: {} };
  try { var raw = localStorage.getItem(SAVE_KEY); if (raw) Object.assign(save, JSON.parse(raw)); } catch (e) { /* play without saving */ }
  // The river has grown since this phone won what was then its last pond: open the next one, and let Resume go there.
  (function () {
    var u = save.unlocked, n = Core.LEVELS.length;
    if (u < n && save.stars[u - 1]) { if (save.at === u - 1) save.at = u; save.unlocked = u + 1; }
  })();
  function store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }

  // ---------- animation clock ----------
  // Tweens and waits run on one clock so a long chain can speed up (A.scale) or freeze for a beat (A.freeze).
  // A.rush: the player is already pressing for the next move, so what is left of this one runs quicker.
  var A = { tweens: [], timers: [], scale: 1, freeze: 0, rush: false }, RUSH = 2.5;
  var ease = {
    lin: function (k) { return k; },
    out: function (k) { return 1 - (1 - k) * (1 - k); },
    inn: function (k) { return k * k; },
    io: function (k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; },
    back: function (k) { var c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); }
  };
  function tw(o, to, dur, fn, upd) {
    return new Promise(function (res) {
      var from = {}; for (var k in to) from[k] = o[k];
      A.tweens.push({ o: o, from: from, to: to, dur: dur, t: 0, fn: fn || ease.out, upd: upd, res: res });
    });
  }
  function wait(ms) { return new Promise(function (res) { A.timers.push({ t: ms, res: res }); }); }
  function stepClock(dt) {
    if (A.rush) A.freeze = 0;
    if (A.freeze > 0) { A.freeze -= dt; return; }
    dt *= A.scale * (A.rush ? RUSH : 1) * (V && V.daily === 'race' ? window.FrogDaily.speed : 1); // DAILY
    var i, done = [];
    for (i = A.tweens.length - 1; i >= 0; i--) {
      var w = A.tweens[i]; w.t += dt;
      var k = Math.min(1, w.t / w.dur), e = w.fn(k);
      for (var p in w.to) w.o[p] = w.from[p] + (w.to[p] - w.from[p]) * e;
      if (w.upd) w.upd(k);
      if (k >= 1) { A.tweens.splice(i, 1); done.push(w.res); }
    }
    for (i = A.timers.length - 1; i >= 0; i--) {
      var tm = A.timers[i]; tm.t -= dt;
      if (tm.t <= 0) { A.timers.splice(i, 1); done.push(tm.res); }
    }
    for (i = done.length - 1; i >= 0; i--) done[i]();
  }
  function rush() { A.rush = true; }
  function resetClock() { A.tweens.length = 0; A.timers.length = 0; A.scale = 1; A.freeze = 0; A.rush = false; held = null; drag = null; }

  // ---------- game and view state ----------
  var S = null, L = null, V = null, busy = true, levelIndex = 0, drag = null;
  var held = null; // a press made while the last move is still playing: { pts, up }
  var W = 0, H = 0, dpr = 1;

  function idx(x, y) { return y * V.w + x; }
  function center(x, y) { return [V.ox + (x + 0.5) * V.cw, V.oy + (y + 0.5) * V.ch]; } // pads may sit a little further apart up and down than across
  function rectIn(el) { // an element's box in stage pixels
    var g = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - g.left, y: r.top - g.top, w: r.width, h: r.height };
  }

  function layout() {
    var g = $('game').getBoundingClientRect();
    if (!g.width) return;
    W = g.width; H = g.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    stage.width = Math.round(W * dpr); stage.height = Math.round(H * dpr);
    if (!V) return;
    // Top: the pond's name, the stars under it and the jar bar under them. The board fills
    // everything from there down to the moves bubble, whatever size the pond is.
    var hud = rectIn($('hud')), bar = rectIn($('bar')), box = $('jarBox');
    var jarTop = hud.y + hud.h + 2, jarH = box.offsetHeight || 46;
    box.style.left = '10px'; box.style.width = (W - 20) + 'px'; box.style.top = jarTop + 'px';
    $('mult').style.top = (jarTop + jarH + 4) + 'px'; $('mult').style.right = '12px';
    var head = 0.42; // a frog stands taller than its pad: room for its head above the top row, in pads
    var top = jarTop + jarH + 2, availH = bar.y - 2 - top;
    V.cw = Math.max(24, Math.min((W - 6) / V.w, 96));
    V.ch = Math.max(24, Math.min(availH / (V.h + head), V.cw * 1.4));
    V.cell = Math.min(V.ch, V.cw * 1.08); // shapes and frogs grow with the room they have
    V.ox = (W - V.cw * V.w) / 2;
    V.oy = top + V.cell * head + Math.max(0, (availH - V.cell * head - V.ch * V.h) / 2);
  }
  window.addEventListener('resize', layout);
  // Should a bar still grow over the board later (the phone reports its safe area late, a letter type arrives), the board makes room.
  if (window.ResizeObserver) {
    var barWatch = new ResizeObserver(function () {
      if (!V || $('game').hidden || !$('game').getBoundingClientRect().width) return;
      var jar = rectIn($('jarBox')), hud = rectIn($('hud'));
      if (Math.max(jar.y, hud.y + hud.h + 2) + jar.h > V.oy + 1 || rectIn($('bar')).y < V.oy + V.ch * V.h - 1) layout();
    });
    ['hud', 'jarBox', 'bar'].forEach(function (id) { barWatch.observe($(id)); });
  }

  // ---------- small effects ----------
  function burst(x, y, col, n, speed) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, v = (speed || 1) * V.cell * (1.6 + Math.random() * 2.4);
      V.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - V.cell, life: 0.4 + Math.random() * 0.25, age: 0, col: col, r: V.cell * (0.04 + Math.random() * 0.05) });
    }
  }
  function ring(x, y, col, size, dur) {
    var r = { x: x, y: y, r: V.cell * 0.2, a: 0.8, col: col, w: Math.max(2, V.cell * 0.07) };
    V.rings.push(r);
    tw(r, { r: V.cell * (size || 0.75), a: 0 }, dur || 380).then(function () { V.rings.splice(V.rings.indexOf(r), 1); });
  }
  function splashFx(x, y, size, dur) { // the water burst picture, if there is one
    var f = { x: x, y: y, s: 0.35, a: 1, size: V.cell * size };
    V.splashes.push(f);
    tw(f, { s: 1 }, dur * 0.6, ease.out);
    wait(dur * 0.45).then(function () { return tw(f, { a: 0 }, dur * 0.55, ease.lin); }).then(function () { V.splashes.splice(V.splashes.indexOf(f), 1); });
  }
  function floatText(x, y, text, col, size, stay) { // stay: how long it can be read, in milliseconds
    var f = { x: x, y: y, text: text, col: col, size: size || V.cell * 0.3, a: 1, s: 0.5 };
    V.floats.push(f);
    tw(f, { s: 1 }, 120, ease.back);
    tw(f, { y: y - V.cell * 0.7 }, 650, ease.out);
    wait(stay || 380).then(function () { return tw(f, { a: 0 }, 270, ease.lin); }).then(function () { V.floats.splice(V.floats.indexOf(f), 1); });
  }
  function shake(px) { if (!calmMotion) V.shake = Math.max(V.shake, busy ? px : Math.min(px, 3)); } // hardly any while the player is drawing
  function hitStop(ms) { if (V.party || V.hold) A.freeze = Math.max(A.freeze, ms); } // a beat of stillness, only where the player is watching anyway
  function big(level) { // a big moment: a sound, a flash, a beat of stillness. No words over the pond
    Snd.sfx.callout(level);
    if (level >= 2) { hitStop(70); shake(4 + level * 2); }
    cheer(level);
  }
  function note(text) { // a short line at the top edge of the pond, clear of the shapes
    var c = { text: text, s: 0.7, a: 1 }; V.note = c;
    tw(c, { s: 1 }, 160, ease.back);
    wait(1100).then(function () { return tw(c, { a: 0 }, 250, ease.lin); }).then(function () { if (V.note === c) V.note = null; });
  }

  // A fanfare plays, the screen flashes and confetti falls.
  function cheer(level) {
    var lv = Math.max(0, level);
    if (lv >= 1) Snd.fanfare(lv);
    if (calmMotion) return;
    V.flash = V.party || V.hold ? Math.min(0.5, 0.18 + 0.1 * lv) : 0.06 + 0.05 * lv; tw(V, { flash: 0 }, 260 + 60 * lv, ease.lin);
    hitStop(60 + 30 * lv); shake(5 + 3 * lv);
    var cols = ['#ffc93c', '#ff6fb1', '#4fc3d1', '#7ee06a', '#ffffff'], n = 26 + 16 * lv;
    for (var i = 0; i < n; i++) { // confetti from the top of the pond
      var x = V.ox + Math.random() * V.w * V.cell, y = V.oy + V.h * V.cell * (0.1 + 0.25 * Math.random());
      V.parts.push({ x: x, y: y, vx: (Math.random() - 0.5) * V.cell * 5, vy: -V.cell * (2 + Math.random() * 4), life: 0.9 + Math.random() * 0.7, age: 0, col: cols[i % cols.length], r: V.cell * (0.05 + Math.random() * 0.06) });
    }
    var mid = center((V.w - 1) / 2, V.h * 0.3 - 0.5);
    ring(mid[0], mid[1], '#ffc93c', 2.5 + lv, 520); ring(mid[0], mid[1], '#ffffff', 1.6 + lv, 420);
  }

  // A spoken line stays a treat: two in a pond at most and each moment only once, a frog's power only in
  // every third pond where one goes off, and the two versions of a line take turns from pond to pond.
  // 'power' a frog's power, 'fight', 'smash', 'won' (three stars only). The recordings are listed in audio.js.
  function speak(what) {
    if (!V || !save.voice || V.said.length > 1 || V.said.indexOf(what) >= 0) return;
    var n = save.lines[what] || 0;
    if (what === 'power') {
      if (V.powered) return;
      V.powered = true; save.lines.wait = ((save.lines.wait || 0) + 1) % 3; store();
      if (save.lines.wait !== 1) return;
    }
    if (Snd.say(what, n)) { V.said.push(what); save.lines[what] = n + 1; store(); }
  }

  // ---------- HUD ----------
  var STAR = D.art('star');
  // The goal is five small jars in a row. They fill from the left, and each full one pops and drops its pickup.
  var JARS = 5;
  function jarsFull(v) { return Math.min(JARS, Math.floor(v * JARS / S.need + 1e-6)); }
  function setJar(v) {
    if (v <= V.jar) return;
    var was = jarsFull(V.jar), now = jarsFull(v);
    V.jar = v;
    $('jarNow').textContent = v;
    fillBar();
    var bar = $('jarBar'); bar.classList.remove('pulse'); void bar.offsetWidth; bar.classList.add('pulse');
    for (var k = was; k < now; k++) popJar(k);
  }
  // One bar, with a jar standing on it at every fifth. The bar runs under the middle of the last jar when the goal is met.
  function fillBar() { $('jarBar').style.setProperty('--fill', Math.min(1, V.jar / S.need)); $('jarBar').classList.toggle('full', V.jar >= S.need); }
  function popJar(k) {
    var el = $('jar').children[k], c = jarAt(k); el.classList.add('full');
    if (V.daily === 'race') return;
    burst(c[0], c[1], '#ffc93c', 16, 1.2); ring(c[0], c[1], '#fff4d6', 0.9, 420); Snd.sfx.starPop(Math.min(2, k >> 1));
  }
  function jarAt(k) { var r = rectIn($('jar').children[k]); return [r.x + r.w / 2, r.y + r.h * 0.6]; }
  function setMoves(n, force) {
    if (V.timed && !force) return; // a timed pond shows its clock instead
    V.moves = n; $('movesNum').textContent = n;
    var m = $('moves'); m.classList.toggle('low', n <= 3); m.classList.remove('tick'); void m.offsetWidth; m.classList.add('tick');
    var r = rectIn(m); if (V.cell && r.w) burst(r.x + r.w / 2, r.y + r.h / 2, n <= 3 ? '#ff9a8a' : '#bff3ff', 6, 0.7);
  }
  function addScore(p) { V.score += p; $('scoreNum').textContent = V.score; litStars(); }
  // Three stars over the points light up one by one as the score passes each pond's star points.
  function litStars(force) {
    var n = force !== undefined ? force : L.points.filter(function (q) { return V.score >= q; }).length;
    if (n <= (V.starsLit || 0)) return;
    var arc = $('starArc').children;
    for (var k = V.starsLit || 0; k < n && k < 3; k++) (function (k) {
      var el = arc[k]; el.classList.add('on', 'pop');
      if (!el.offsetWidth) return;
      var r = rectIn(el), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      burst(cx, cy, '#ffc93c', 16, 1.3); ring(cx, cy, '#fff4d6', 1.1, 420); Snd.sfx.starPop(k);
    })(k);
    V.starsLit = n;
  }
  function jarTip() { // the end of the gold on the bar
    if (V.daily === 'race') return scoreTip();
    var r = rectIn($('jarBar')), last = jarAt(JARS - 1)[0];
    return [r.x + 10 + (last - r.x - 10) * Math.min(1, V.jar / S.need), r.y + r.h / 2];
  }
  function scoreTip() { var el = V.daily === 'race' && document.querySelector('.dy-score b') || $('scoreNum'), r = rectIn(el); return [r.x + Math.min(r.w / 2, 40), r.y + r.h / 2]; }

  function buildHud() {
    trayClear();
    $('lvNum').textContent = 'Pond ' + (levelIndex + 1) + (L.tough ? ' \u2022 ' + FINAL : ''); $('game').classList.toggle('final', !!L.tough);
    $('lvName').textContent = L.name;
    $('jarNeed').textContent = L.need; $('jarNow').textContent = '0';
    $('movesNum').textContent = L.time || L.moves; $('moves').classList.remove('low');
    $('btnShuffle').hidden = false; setShuffles(S.shuffles);
    $('movesWord').textContent = L.time ? 'sec' : 'moves'; $('moves').classList.toggle('timed', !!L.time);
    $('moves').setAttribute('aria-label', L.time ? 'Seconds left' : 'Moves left');
    $('scoreNum').textContent = '0';
    var arc = $('starArc'); arc.innerHTML = '';
    L.points.forEach(function (q) { var i = document.createElement('i'); i.title = q + ' points'; if (STAR) { var im = document.createElement('img'); im.src = STAR; im.alt = ''; im.draggable = false; i.appendChild(im); } else i.textContent = '\u2605'; arc.appendChild(i); });
    $('mult').hidden = true;
    var row = $('jar'); row.textContent = '';
    for (var jn = 0; jn < JARS; jn++) {
      var jar = document.createElement('div'); jar.className = 'mini'; jar.style.setProperty('--at', (jn + 1) / JARS);
      jar.innerHTML = '<span class="fill"><i></i></span><img class="glass" alt="" draggable="false" src="assets/jar.webp' + VQ + '">';
      var mark = L.daily !== 'race' ? L.marks.filter(function (m) { return Math.round(m[0] * JARS) === jn + 1; })[0] : null;
      if (mark) { var im = document.createElement('img'); im.className = 'gift'; im.alt = ''; im.src = D.itemIcon(mark[1], 48); jar.appendChild(im); }
      row.appendChild(jar);
    }
    $('jarBar').style.setProperty('--fill', 0); $('jarBar').classList.remove('full');
    var crowns = $('crowns'); crowns.textContent = ''; crowns.hidden = !L.gold.length;
    for (var i = 0; i < L.gold.length; i++) {
      var c = document.createElement('img'); c.className = 'slot'; c.alt = ''; c.src = D.crownIcon(30); crowns.appendChild(c);
    }
    $('tip').hidden = true; $('intro').hidden = true;
    $('game').classList.toggle('task', !!S.goal); // the task takes the place of the stars; the result card still counts them
    var goal = $('goal'); goal.hidden = !S.goal; goal.className = 'pill' + (S.eat ? ' eat' : '');
    $('goalIcon').hidden = !S.goal || !!S.eat;
    if (S.eat) { V.eat = null; setEat(S.eat, true); }
    else if (S.goal) { $('goalIcon').src = D.goalIcon(S.goal, 48); setGoal(S.left, true); }
    $('toast').hidden = true;
  }
  // Goals are always written the same way: "Eat 30 Red", "Wash 12 Pads".
  var GOAL_WORDS = { mud: ['Wash', 'Pad', 'Pads'], rescue: ['Save', 'Baby', 'Babies'], lotus: ['Open', 'Bud', 'Buds'], glow: ['Catch', 'Firefly', 'Fireflies'] };
  var COLOUR_WORDS = ['Green', 'Yellow', 'Red', 'Blue'];
  function goalText(left, eat) {
    if (eat) return 'Eat ' + eat.map(function (n, c) { return n ? n + ' ' + COLOUR_WORDS[c] : ''; }).filter(Boolean).join(', ');
    var w = GOAL_WORDS[S.goal];
    return w ? w[0] + ' ' + left + ' ' + w[left === 1 ? 1 : 2] : 'Fill the Bar';
  }
  function tickGoal(done) {
    var g = $('goal'); g.classList.toggle('done', done); g.classList.remove('tick'); void g.offsetWidth; g.classList.add('tick');
    if (done) Snd.sfx.crown(3);
  }
  function setGoal(left, quiet) {
    if (!GOAL_WORDS[S.goal] || (V.goalLeft !== undefined && left >= V.goalLeft && !quiet)) return;
    V.goalLeft = left;
    if (S.solo && !quiet) setJar((S.total - left) * S.need / S.total); // on these ponds the bar shows the task
    $('goalNum').textContent = left ? '' : '\u2713';
    $('goalWord').textContent = left ? goalText(left) : 'Done';
    if (quiet) $('goal').classList.toggle('done', !left); else tickGoal(!left);
  }
  // "Eat 30 Red": the words while one colour is asked for; with more, each colour's shape and its number.
  function setEat(eat, quiet) {
    var was = V.eat, all = eat.reduce(function (a, b) { return a + b; }, 0), total = was ? was.reduce(function (a, b) { return a + b; }, 0) : 1e9;
    if (all >= total && !quiet) return;
    V.eat = eat.slice();
    var ask = L.eat.map(function (n, c) { return n ? c : -1; }).filter(function (c) { return c >= 0; });
    $('goalNum').textContent = all ? '' : '\u2713';
    $('goalWord').innerHTML = !all ? 'Done' : 'Eat' + ask.map(function (c) {
      return '<span class="ask' + (eat[c] ? '' : ' got') + '"><img alt="' + COLOUR_WORDS[c] + '" src="' + D.tokenIcon(c, 40) + '">' + (eat[c] || '\u2713') + (ask.length === 1 ? ' ' + COLOUR_WORDS[c] : '') + '</span>';
    }).join('');
    $('goal').dataset.asks = ask.length;
    if (quiet) $('goal').classList.toggle('done', !all);
    else if (!all || ask.some(function (c) { return was[c] && !eat[c]; })) tickGoal(!all);
  }
  // A label that says, in words, what the thing just picked up does.
  var PICKUPS = {
    paint: ['Paint petal', 'The shapes around it turn this frog\u2019s colour.'],
    star: ['Star', 'Everything counts double for this move.'],
    fly: ['Dragonfly', 'Clears its whole row and column.'],
    bomb: ['Bomb beetle', 'Blasts every shape around it.'],
    rainbow: ['Rainbow bug', 'Catches every shape of this frog\u2019s colour.'],
    moves: ['Lucky bubble', 'Two more moves.']
  };
  var toastTimer = 0;
  function toast(icon, name, text, ms) {
    return; // version 18: no label strip; new things are explained once by introduce()
    var el = $('toast'); el.textContent = '';
    if (icon) { var im = document.createElement('img'); im.alt = ''; im.src = icon; el.appendChild(im); }
    var d = document.createElement('div'), b = document.createElement('b');
    b.textContent = name; d.appendChild(b); d.appendChild(document.createTextNode(text)); el.appendChild(d);
    el.hidden = true; void el.offsetWidth; el.hidden = false; $('tip').hidden = true;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.hidden = true; }, ms || 2400);
  }
  function pickupToast(k, dropped) {
    var p = PICKUPS[k];
    if (p) toast(D.itemIcon(k, 64), dropped ? p[0] + ' arrived' : p[0] + '!', dropped ? 'Draw a line through it. ' + p[1] : p[1], dropped ? 3000 : 2400);
  }
  // A muddy pad is washed clean.
  function washFx(x, y, left) {
    var pad = V.pads[idx(x, y)], c = center(x, y);
    tw(pad, { mud: 0 }, 260, ease.out);
    ring(c[0], c[1], '#bfeff5', 0.9, 380); burst(c[0], c[1], '#bfeff5', 9, 0.9); burst(c[0], c[1], '#8a5c34', 5, 0.7);
    setGoal(left);
  }

  // ---------- starting a level ----------
  // Ponds wear the look of their part of the map: a new one every PER ponds (assets.js, ponds and islands). null on the daily ponds.
  var PER = 25;
  function themeOf(i) { var n = (FA.ponds || []).length; return n ? Math.floor(i / PER) % n : null; }
  var BASE_NIGHT = 1; // the pond is drawn at dusk: the darker look of the Golden Feast, now the base
  var laidOut = {}; // the layout each pond had last time
  function startLevel(i) {
    if (window.FrogLives && !window.FrogLives.may(i)) { window.FrogLives.card(i); return; } // LIVES
    resetClock();
    levelIndex = i; L = Core.LEVELS[i];
    if (!L.daily) { save.at = i; store(); } // where Resume goes
    S = Core.newGame(i, L.daily ? L.seed : (Date.now() ^ (Math.random() * 1e9)) | 0); // DAILY: everyone gets the same pond
    for (var n = 0; n < 9 && !L.daily && S.layout === laidOut[i] && Core.LAYOUTS[i]; n++) S = Core.newGame(i, (Math.random() * 1e9) | 0); // never the same layout twice running
    laidOut[i] = S.layout;
    var gift = !L.daily && i > 2 && save.streak > 0 && save.streak % 3 === 0 ? Core.gift(S, ['bomb', 'fly', 'rainbow', 'star'][(save.streak / 3 - 1) % 4]) : null; // the win streak's free pickup
    if (L.time) S.moves = 999; // on a timed pond the clock is the limit, not moves
    V = {
      w: S.w, h: S.h, cell: 60, ox: 0, oy: 0, cells: new Array(S.w * S.h).fill(null), pads: [], frogs: [],
      ribbons: [], comics: [], dim: 0, lit: null, lean: { id: -1, x: 0, y: 0 }, parts: [], rings: [], floats: [], orbs: [], beams: [], ghosts: [], hops: [], fireflies: [], splashes: [], clouds: [], note: null, bigRun: false, said: [], powered: false,
      shake: 0, theme: L.daily ? null : themeOf(i), night: BASE_NIGHT, flash: 0, starsLit: 0, timed: !!L.time, timeLeft: L.time || 0, clockOn: false, hold: false, idle: 1e9, at: { jar: 0, left: S.left, score: 0 }, earned: 0, hint: null, sel: -1, jar: 0, moves: L.moves, score: 0, feastN: 0, fresh: true, tipped: {}
    };
    $('map').hidden = true; $('title').hidden = true; $('game').hidden = false; $('result').hidden = true;
    buildHud(); layout();
    var ownStart = !!window.FrogDaily && window.FrogDaily.started(S, V, L, function () { busy = false; V.clockOn = true; resume(); }); // DAILY: the race counts down first
    layout(); // again: FrogDaily.started has just changed the bar over the board, for a daily pond or back from one
    for (var y = 0; y < S.h; y++) for (var x = 0; x < S.w; x++) {
      var g = Core.at(S, x, y), delay = (x + y) * 28;
      var p = { rot: ((x * 7 + y * 13) % 10) * 0.63, bloom: 0, s: 0, rock: g.t === 'rock', mud: S.mud && S.mud[idx(x, y)] ? 1 : 0 };
      V.pads.push(p);
      popIn(p, delay, 260);
      if (g.t === 'bug') V.cells[idx(x, y)] = arrive({ kind: 'bug', c: g.c, gold: g.gold, x: x, y: y, ph: Math.random() * 6 }, 200 + delay);
      else if (g.t === 'item') V.cells[idx(x, y)] = arrive({ kind: 'item', k: g.k, x: x, y: y }, 260 + delay);
      else if (g.t === 'ice') V.cells[idx(x, y)] = arrive({ kind: 'bug', c: g.c, gold: false, ice: g.n, x: x, y: y, ph: Math.random() * 6 }, 200 + delay);
      else if (g.t === 'baby') V.cells[idx(x, y)] = arrive({ kind: 'baby', x: x, y: y, ph: Math.random() * 6 }, 260 + delay);
      else if (g.t === 'sun') V.cells[idx(x, y)] = arrive({ kind: 'sun', n: g.n, x: x, y: y }, 260 + delay);
      else if (g.t === 'bud') V.cells[idx(x, y)] = arrive({ kind: 'bud', open: 0, x: x, y: y }, 260 + delay);
    }
    S.frogs.forEach(function (f) {
      var o = { id: f.id, c: f.c, x: f.x, y: f.y, z: 1.6, sx: 1, sy: 1, ox: 0, oy: 0, rot: 0, flip: 1, dizzy: 0, look: [0, 0.4], blink: 0, mouth: 0, power: 0, pose: null, nextBlink: 1 + Math.random() * 3, a: 0, charge: 0, full: false };
      V.frogs.push(o);
      wait(380 + f.id * 90).then(function () { o.a = 1; return tw(o, { z: 0 }, 260, ease.inn); }).then(function () {
        squash(o); Snd.sfx.land(); var c = center(o.x, o.y); ring(c[0], c[1], '#bfeff5');
      });
    });
    V.gift = gift; V.crown = S.crown === undefined ? null : { from: S.crown, to: S.crown, k: 1 };
    if (gift) { // it parachutes in last, in a shower of gold
      var gs = V.cells[idx(gift[0], gift[1])], gc = center(gift[0], gift[1]);
      tw(gs, { t: 0 }, 650).then(function () { gs.y = gift[1] - 3; gs.s = 1.6; gs.a = 1; return tw(gs, { y: gift[1], s: 1 }, 420, ease.inn); }).then(function () { Snd.sfx.star(); ring(gc[0], gc[1], '#ffc93c', 1.8, 520); burst(gc[0], gc[1], '#ffc93c', 22, 1.4); });
    }
    if (window.FrogBugs) window.FrogBugs.begin(S, V, L, i); // BUGS
    if (window.FrogLog) window.FrogLog.pond(S, V, L, i); // LOG
    busy = true;
    if (ownStart) return; // DAILY
    wait(gift ? 1150 : 700).then(function () {
      busy = false;
      goalCard(function () {
        V.clockOn = true;
        if (L.tutor) { V.tutor = { step: 0 }; tutorStep(); }
        else if (i < 2 && !save.stars[i]) showHint(); // a line is shown only in the teaching ponds
        resume();
      });
    });
  }
  // A little extra on a pond someone has lost many times (BUGS): two moves, or ten seconds on a clock.
  function more() {
    if (!S || S.over) return;
    if (V.timed) { V.timeLeft += 10; showTime(Math.ceil(V.timeLeft)); } else { S.moves += 2; setMoves(S.moves); }
    var b = rectIn($('moves')); floatText(b.x + b.w / 2, b.y - V.cell * 0.05, V.timed ? '+10' : '+2', '#ffffff', V.cell * 0.5);
    Snd.sfx.star(); ring(b.x + b.w / 2, b.y + b.h / 2, '#ffc93c', 1.4, 480);
  }
  window.FrogMore = more;
  // A saved bug lands on its pad (BUGS).
  function dropBug(x, y, k) {
    var sp = { kind: 'item', k: k, sv: true, x: x, y: y - 2.2, s: 1.7, a: 1 }, c = center(x, y); // sv: it glows, since it does more than the pond's own
    V.cells[idx(x, y)] = sp; V.idle = 200; V.cues = 1;
    tw(sp, { y: y, s: 1 }, 300, ease.inn).then(function () {
      Snd.sfx.star(); shake(4); ring(c[0], c[1], '#ffc93c', 1.8, 480); burst(c[0], c[1], '#ffc93c', 20, 1.3);
      var pad = V.pads[idx(x, y)]; pad.s = 0.8; tw(pad, { s: 1 }, 260, ease.back);
    });
  }
  function popIn(p, delay, dur) { wait(delay).then(function () { tw(p, { s: 1 }, dur, ease.back); }); }
  function arrive(sp, delay) { // a bug or item flutters onto its pad
    sp.s = 0.2; sp.a = 0; var y = sp.y; sp.y = y - 0.45; sp.flip = 0;
    wait(delay).then(function () { tw(sp, { s: 1, a: 1, y: y }, 220, ease.back); });
    return sp;
  }
  function squash(o) { o.sx = 1.2; o.sy = 0.82; tw(o, { sx: 1, sy: 1 }, 240, ease.back); }

  var ORB = 300; // a bug's flight to the jar, in milliseconds

  // ---------- frog movement ----------
  // soft: no squash on landing, for a hop that runs straight into the next one
  function jump(o, tx, ty, dur, height, soft) {
    var sx = o.x, sy = o.y, d = Math.hypot(tx - sx, ty - sy) || 1, lean = calmMotion ? 0 : (tx - sx) / d * 0.17;
    if (tx !== sx || ty !== sy) o.look = [(tx - sx) / d, (ty - sy) / d];
    o.t = 0;
    return tw(o, { t: 1 }, dur, ease.lin, function (k) {
      var e = k * k * (3 - 2 * k), arc = Math.sin(Math.PI * k);
      o.x = sx + (tx - sx) * e; o.y = sy + (ty - sy) * e; o.z = arc * height;
      o.sx = 1 - 0.1 * arc; o.sy = 1 + 0.16 * arc;
      o.rot = lean * Math.cos(Math.PI * k); // leans into the take-off, back for the landing
    }).then(function () { o.x = tx; o.y = ty; o.z = 0; o.rot = 0; if (soft) { o.sx = 1; o.sy = 1; } else squash(o); });
  }

  // ---------- one bug eaten ----------
  // mode: undefined for a normal bite, 'splash', 'smash', or 'feast' for the finish
  // at: where the shape is on screen, if it isn't on its own pad yet
  // A shape that counts flies to the jar. One that doesn't goes to the points, smaller, so nothing looks like more than it is.
  function eatFx(b, o, mode, at) {
    var i = idx(b.x, b.y), sp = V.cells[i], pad = V.pads[i];
    if (sp && sp.kind === 'bug' && !at) V.cells[i] = null;
    if (b.mud) washFx(b.x, b.y, b.left);
    var c = at ? center(at[0], at[1]) : center(b.x, b.y), col = COL[b.c];
    burst(c[0], c[1], col.main, 7);
    ring(c[0], c[1], col.light, 0.6, 300);
    addScore(b.pts);
    if (o) { o.mouth = 1; tw(o, { mouth: 0 }, 170, ease.lin); }
    if (mode === 'smash') tw(pad, { bloom: 1 }, 260, ease.out); // the pond blooms as it is cleared
    else if (mode === 'splash' || (!mode && V.bigRun)) { // a Feast leaves a trail of lotuses
      tw(pad, { bloom: 1 }, 200, ease.out).then(function () { return wait(380); }).then(function () { tw(pad, { bloom: 0 }, 280); });
    }
    if (mode === 'feast' || mode === 'smash') { V.feastN++; Snd.sfx.eat(1 + (V.feastN % 20), b.c); } else Snd.sfx.eat(b.n, b.c);
    if (mode === 'feast') return;
    if (!mode) A.scale = 1 + Math.max(0, Math.min(1, (b.n - 2) * 0.16)); // each hop of a long trail is quicker than the last
    var counts = b.counts !== false, orb = { x: c[0], y: c[1], col: b.gold ? '#ffc93c' : counts ? col.main : col.light, r: V.cell * (counts ? 0.11 : 0.06), t: 0 };
    var to = counts ? jarTip() : scoreTip(), mx = (c[0] + to[0]) / 2 + (Math.random() - 0.5) * V.cell * 1.6, my = Math.min(c[1], to[1]) - V.cell * 0.4;
    V.orbs.push(orb);
    tw(orb, { t: 1 }, ORB, ease.inn, function () {
      var k = orb.t, u = 1 - k;
      orb.x = u * u * c[0] + 2 * u * k * mx + k * k * to[0];
      orb.y = u * u * c[1] + 2 * u * k * my + k * k * to[1];
    }).then(function () { V.orbs.splice(V.orbs.indexOf(orb), 1); setJar(b.jar); if (b.eat) setEat(b.eat); });
    if (b.gold) crownFx(c, b.crowns, b.left);
  }
  function crownFx(c, n, left) {
    var slot = S.goal === 'glow' ? $('goalIcon') : $('crowns').children[n - 1];
    if (!slot) return;
    var r = rectIn(slot), fly = { x: c[0], y: c[1], crown: true, r: V.cell * 0.22, t: 0 }, sx = c[0], sy = c[1];
    V.orbs.push(fly);
    burst(c[0], c[1], '#ffc93c', 14, 1.3);
    if (n < 3 && S.goal !== 'glow') toast(D.crownIcon(64), 'Golden firefly ' + n + ' of 3', 'Catch all three and the pond ends with a Golden Feast, worth triple points.');
    tw(fly, { t: 1 }, 520, ease.io, function () {
      fly.x = sx + (r.x + r.w / 2 - sx) * fly.t; fly.y = sy + (r.y + r.h / 2 - sy) * fly.t - Math.sin(Math.PI * fly.t) * V.cell;
    }).then(function () {
      V.orbs.splice(V.orbs.indexOf(fly), 1); Snd.sfx.crown(Math.min(3, n));
      if (S.goal === 'glow') { setGoal(left); return; }
      slot.classList.add('on');
      if (n === 3) wait(200).then(function () { big(2); });
    });
  }

  // ---------- playing a move's events ----------
  // One hop of a trail. The first hop starts with a crouch; the ones after it are
  // quick skips from bug to bug, and only the last landing gets the full splash.
  function doHop(e, last) {
    var o = V.frogs[e.f], dist = Math.hypot(e.to[0] - e.from[0], e.to[1] - e.from[1]), far = dist > 1.5;
    var dur = e.first ? 140 : 100, height = e.first ? 0.42 : 0.3, jobs = [], start = Promise.resolve();
    if (far) { dur = Math.min(520, 240 + 55 * dist); height = Math.min(1.3, 0.45 + 0.16 * dist); }
    if (e.back && !e.first) { dur = 80; height = 0.18; } // skipping back over a cleared pad
    if (e.first) {
      V.bigRun = e.level >= 2;
      start = start.then(function () { return tw(o, { sx: 1.16, sy: 0.82 }, 40, ease.out); }); // crouch, then spring
    }
    if (e.swap) { // the bug on the landing pad flits back to where the frog was
      var si = idx(e.to[0], e.to[1]), sp = V.cells[si];
      V.cells[si] = null; V.cells[idx(e.from[0], e.from[1])] = sp;
      if (sp) jobs.push(start.then(function () { sp.buzz = 1; return tw(sp, { x: e.from[0], y: e.from[1] }, dur, ease.io); }).then(function () { sp.buzz = 0; }));
    }
    jobs.push(start.then(function () {
      if (e.first || far) Snd.sfx.leap(Math.max(1, Math.round(dist)));
      return jump(o, e.to[0], e.to[1], dur, height, !last);
    }).then(function () {
      var c = center(o.x, o.y), pad = V.pads[idx(e.to[0], e.to[1])];
      pad.s = 0.88; tw(pad, { s: 1 }, 260, ease.back); // the pad dips under the frog
      if (e.bug) eatFx(e.bug, o);
      if (e.item) {
        takeItem(e.to, c); Snd.sfx.chirp(e.pk || 0);
        if (e.pk !== undefined) pocketIn(e.item, c, e.pk);
        if (e.mud) washFx(e.to[0], e.to[1], e.left);
      }
      if (last || e.first) {
        Snd.sfx.land(); ring(c[0], c[1], '#bfeff5', 0.85);
        splashFx(c[0], c[1] + V.cell * 0.12, 1.3, 300);
        burst(c[0], c[1] + V.cell * 0.25, '#bfeff5', 6, 0.6); // water drops
      }
      if (last) { A.scale = 1; o.look = [0, 0.4]; }
      setCharge(o, e.charge);
      if (e.item && !A.rush) return wait(40); // a beat to see it jump into the tray
    }));
    return Promise.all(jobs);
  }
  // No frog had a move: a ripple crosses the pond and a few bugs change colour.
  function doRipple(e) {
    var mid = center((V.w - 1) / 2, (V.h - 1) / 2);
    Snd.sfx.tumble();
    ring(mid[0], mid[1], '#bfeff5', Math.max(V.w, V.h) * 0.8, 620);
    e.cells.forEach(function (p, n) {
      var sp = V.cells[idx(p.x, p.y)]; if (!sp) return;
      wait(160 + n * 60).then(function () {
        var pc = center(p.x, p.y); ring(pc[0], pc[1], COL[p.to].light, 0.7, 320);
        tw(sp, { flip: 1 }, 240, ease.io, function () { if (sp.flip >= 0.5) sp.c = p.to; }).then(function () { sp.flip = 0; sp.c = p.to; });
      });
    });
    return wait(420 + e.cells.length * 60);
  }
  // ---------- the pickup tray (v24) ----------
  // Pickups a line takes jump into a tray over the top of the pond. When the line ends they go off
  // together: two or more make a combo, and each one flies back to its pad and goes off boosted.
  var tray = [], TRAY = 130; // milliseconds from the tray back to its pad
  function trayBox() { return $('pocket'); }
  function trayClear() { tray.forEach(function (t) { if (t && t.el) t.el.remove(); }); tray = []; trayBox().textContent = ''; }
  function place(el, x, y, sc, ms) {
    el.style.transition = ms ? 'transform ' + ms + 'ms cubic-bezier(0.3, 1.3, 0.5, 1)' : 'none';
    el.style.transform = 'translate(' + (x - el._s / 2).toFixed(1) + 'px,' + (y - el._s / 2).toFixed(1) + 'px) scale(' + sc + ')';
  }
  function traySpots() { // the tray sits across the top of the pond, centred
    var size = V.cell * 0.95, n = tray.filter(Boolean).length, mid = V.ox + V.w * V.cw / 2, y = V.oy + V.ch * 0.08, k = 0;
    tray.forEach(function (t) { if (!t) return; t.x = mid + (k - (n - 1) / 2) * size * 1.08; t.y = y; k++; place(t.el, t.x, t.y, 1, 260); });
  }
  function pocketIn(k, c, pk) {
    var el = document.createElement('div'), size = V.cell * 0.95;
    el.className = 'tray-item'; el._s = size; el.style.width = el.style.height = size + 'px';
    var im = document.createElement('img'); im.alt = ''; im.src = D.itemIcon(k, 96); el.appendChild(im);
    trayBox().appendChild(el);
    place(el, c[0], c[1], 1, 0);
    tray[pk] = { k: k, el: el, x: c[0], y: c[1] };
    requestAnimationFrame(function () { place(el, c[0], c[1] - V.cell * 0.3, 1.5, 120); });
    Snd.sfx.star();
    wait(130).then(traySpots);
    if (tray.filter(Boolean).length >= 2) { // a second pickup: the tray starts to glow
      tray.forEach(function (t) { if (t) t.el.classList.add('hot'); });
    }
  }
  function stampFx(k, c, big) { // the pickup's picture bursts out big where it goes off
    var el = document.createElement('img'), size = V.cell * (big ? 1.6 : 1.2);
    el.className = 'tray-stamp'; el.alt = ''; el.src = D.itemIcon(k, 96); el._s = size;
    el.style.width = el.style.height = size + 'px';
    el.style.left = (c[0] - size / 2) + 'px'; el.style.top = (c[1] - size / 2) + 'px';
    trayBox().appendChild(el);
    setTimeout(function () { el.remove(); }, 650);
  }
  function fromTray(e, fn) {
    var t = e.pk !== undefined ? tray[e.pk] : null;
    if (!t) return fn(e);
    tray[e.pk] = null;
    var c = center(e.x, e.y);
    place(t.el, c[0], c[1], 1.25, TRAY);
    return wait(TRAY).then(function () {
      t.el.remove(); stampFx(t.k, c, e.boost > 0);
      return fn(e);
    });
  }
  // Two or more pickups in one line: a combo.
  function doMix(e) {
    V.mixed = true;
    var to = tray.filter(Boolean);
    to.forEach(function (t) { t.el.classList.add('fire'); });
    var mid = [V.ox + V.w * V.cw / 2, V.oy + V.ch * 0.08];
    ring(mid[0], mid[1], '#ffe27a', 2.6, 520); ring(mid[0], mid[1], '#ffffff', 1.8, 420);
    burst(mid[0], mid[1], '#ffe27a', 26, 1.4); shake(6);
    bonusFx(mid, e);
  }
  function takeItem(at, c) {
    V.cells[idx(at[0], at[1])] = null;
    burst(c[0], c[1], '#ffffff', 12, 1.2); ring(c[0], c[1], '#ffffff', 1.1);
  }
  // The ring around a frog fills as it eats. n: bugs eaten towards its power.
  function setCharge(o, n) {
    var k = Math.min(1, n / Core.CHARGE), was = o.full;
    tw(o, { charge: k }, 180);
    o.full = k >= 1;
    if (o.full && !was) {
      var c = center(o.x, o.y);
      Snd.sfx.ready(); ring(c[0], c[1], '#ffd23f', 1.4, 520); burst(c[0], c[1], '#ffd23f', 12, 1);
    }
  }
  // The end of a good line: a splash, and bonus shapes fly to the jar.
  function doBonus(e) {
    var o = V.frogs[e.f], col = COL[o.c], c = center(e.x, e.y);
    A.scale = 1; V.bigRun = false;
    if (e.level >= 2) {
      splashFx(c[0], c[1], 2 + 0.6 * e.level, 520);
      ring(c[0], c[1], col.main, 1.5 + 0.35 * e.level, 480); ring(c[0], c[1], '#ffffff', 1 + 0.3 * e.level, 380);
      burst(c[0], c[1], col.main, 10 + 5 * e.level, 1.3); shake(2 + e.level);
    }
    bonusFx(c, e);
  }
  // What a bonus adds to the task, beside the sign that counts it down: "+8". So the count always adds up for the player.
  function plus(n) {
    var g = $('goal'), old = g.querySelector('.plus'), el = document.createElement('i');
    if (old) { n += +old.dataset.n; old.remove(); } // several in a row become one number
    el.className = 'plus'; el.dataset.n = n; el.textContent = '+' + n; g.appendChild(el);
    setTimeout(function () { el.remove(); }, 1500);
  }
  // Frogs together: a good number at once, in a gush of gold.
  function doBoon(e) {
    var c = center(e.x, e.y);
    if (e.kind === 'quick') { Snd.sfx.quick(Math.min(6, e.streak - 1)); bonusFx(c, e); if (e.left !== undefined) setGoal(e.left); return; } // heard, and seen on the bar: nothing else
    if (e.kind === 'bugs') { doBugs(c, e); return; }
    if (e.kind === 'big') { bonusFx(c, e); if (e.left !== undefined) setGoal(e.left); return; } // a long line on a task pond: doBonus has made the splash
    var n = { duo: 1, fight: 2, smash: 3, saved: 2 }[e.kind] || 1.5;
    ring(c[0], c[1], '#ffc93c', 1.2 + n * 0.7, 480); burst(c[0], c[1], '#ffc93c', 8 + n * 10, 1.1 + n * 0.25);
    bonusFx(c, e);
    if (e.left !== undefined) setGoal(e.left);
  }
  // What the pickups of a line pay (core.js BUGS): one is a good splash of gold, and each one more makes it wilder.
  // The points pop up under the bar, at the very top of the pond, bigger the more there were.
  function doBugs(c, e) {
    var n = Math.min(6, e.n);
    ring(c[0], c[1], '#ffc93c', 1.2 + n * 0.75, 440 + 40 * n); burst(c[0], c[1], '#ffc93c', 10 + n * 9, 1 + n * 0.22);
    if (n > 1) {
      shake(4 + 4 * n); splashFx(c[0], c[1], 1.8 + n, 560);
      for (var k = 1; k < n; k++) (function (k) { // one more wave of colour for each pickup past the first
        wait(k * 90).then(function () { ring(c[0], c[1], COL[k % 4].main, 1.6 + k * 1.1, 520); burst(c[0], c[1], COL[k % 4].main, 14, 1.4 + 0.2 * k); Snd.sfx.starPop(Math.min(2, k - 1)); });
      })(k);
    }
    if (n > 2) { V.flash = 0.12 * n; tw(V, { flash: 0 }, 320, ease.lin); Snd.sfx.smash(); }
    bonusFx(c, e);
    if (e.left !== undefined) setGoal(e.left);
    floatText(W / 2, V.oy + V.cell * 0.6, '+' + e.bonusPts.toLocaleString('en-US') + ' points', n > 2 ? '#ffffff' : '#ffe27a', V.cell * (0.34 + 0.06 * n), 300 + 170 * n);
  }
  function doSun(e) { // a sunflower wakes up, or bursts: the blast and the bonus that follow come as events of their own
    var sp = V.cells[idx(e.x, e.y)], c = center(e.x, e.y);
    if (!sp || sp.kind !== 'sun') return;
    if (!e.burst) { sp.n = e.n; Snd.sfx.bloom(4); ring(c[0], c[1], '#ffd23f', 1.1, 420); burst(c[0], c[1], '#ffd23f', 10, 1); sp.s = 0.7; tw(sp, { s: 1 }, 380, ease.back); return; }
    Snd.sfx.star(); shake(12);
    V.flash = 0.35; tw(V, { flash: 0 }, 320, ease.lin);
    [0, 80, 170].forEach(function (ms, n) { wait(ms).then(function () { ring(c[0], c[1], ['#ffffff', '#ffd23f', '#ff9a3c'][n], 4.2 - n * 0.6, 560); }); });
    burst(c[0], c[1], '#ffd23f', 40, 2.2); burst(c[0], c[1], '#ffffff', 16, 1.6);
    sp.n = 1; tw(sp, { s: 2.1 }, 170, ease.out).then(function () { return tw(sp, { s: 0.3 }, 170, ease.inn); }).then(function () { sp.n = e.n; tw(sp, { s: 1 }, 300, ease.back); });
  }
  function doCrown(e) { // the crown has paid out and hops to the next frog
    var a = V.frogs[e.from], c = center(a.x, a.y);
    Snd.sfx.star(); shake(8);
    ring(c[0], c[1], '#ffd23f', 2.6, 520); burst(c[0], c[1], '#ffd23f', 30, 1.8);
    floatText(c[0], c[1] - V.cell * 1.1, '\u00d7' + Core.CROWN_MULT, '#ffd23f', V.cell * 0.8);
    V.crown = { from: e.from, to: e.to, k: 0 };
    var cr = V.crown;
    wait(220).then(function () { return tw(cr, { k: 1 }, 460, ease.io); }).then(function () { var o = V.frogs[e.to], q = center(o.x, o.y); Snd.sfx.land(); ring(q[0], q[1] - V.cell * 0.5, '#ffd23f', 1.2, 380); });
  }
  function bonusFx(c, e) { // what a bonus adds flies to the jar as gold drops; one that adds nothing there goes to the points
    var to = e.bonus ? jarTip() : scoreTip(), n = e.bonus ? Math.min(e.kind === 'smash' || e.kind === 'big' || e.kind === 'bugs' && e.n > 1 ? 30 : e.kind === 'fight' || e.kind === 'saved' ? 22 : 16, e.bonus) : 3, each = e.bonus / n;
    addScore(e.bonusPts); if (e.eat) setEat(e.eat);
    var add = S.eat ? e.bonus : e.got; // on a task pond the number goes beside the task
    if (S.goal && !L.daily) { if (add > 0) plus(add); }
    else if (e.bonus && !S.solo) floatText(Math.max(V.cell * 0.8, to[0]), to[1] + V.cell * 0.75, '+' + e.bonus, '#ffc93c', V.cell * 0.46);
    for (var k0 = 0; k0 < n; k0++) (function (m) {
      var orb = { x: c[0], y: c[1], col: '#ffc93c', r: V.cell * (e.bonus ? e.kind ? 0.16 : 0.12 : 0.06), t: 0 };
      var mx = (c[0] + to[0]) / 2 + (Math.random() - 0.5) * V.cell * 2.2, my = Math.min(c[1], to[1]) - V.cell * 0.5;
      wait(m * 18).then(function () {
        V.orbs.push(orb);
        return tw(orb, { t: 1 }, ORB, ease.inn, function () {
          var k = orb.t, u = 1 - k;
          orb.x = u * u * c[0] + 2 * u * k * mx + k * k * to[0]; orb.y = u * u * c[1] + 2 * u * k * my + k * k * to[1];
        });
      }).then(function () { V.orbs.splice(V.orbs.indexOf(orb), 1); if (e.bonus) { Snd.sfx.tick(m); setJar(Math.round(e.jar - each * (n - 1 - m))); } }); // the jar climbs with every drop
    })(k0);
  }
  function doPaint(e) {
    var c = center(e.x, e.y), col = COL[e.c];
    Snd.sfx.paint(); shake(3);
    ring(c[0], c[1], col.main, 0.8 + 1.1 * (e.r || 1), 420); ring(c[0], c[1], col.light, 0.3 + (e.r || 1), 320);
    e.cells.forEach(function (p, n) {
      var sp = V.cells[idx(p.x, p.y)]; if (!sp) return;
      wait(n * 28).then(function () {
        var pc = center(p.x, p.y); burst(pc[0], pc[1], col.main, 4, 0.7);
        tw(sp, { flip: 1 }, 220, ease.io, function () { if (sp.flip >= 0.5) sp.c = p.to; }).then(function () { sp.flip = 0; });
      });
    });
    return wait(170 + e.cells.length * 28);
  }
  function doStar(e) {
    var c = center(e.x, e.y), m = $('mult');
    Snd.sfx.star();
    m.textContent = '×' + e.mult + ' this move'; m.hidden = false;
    ring(c[0], c[1], '#ffc93c', 1.6, 450);
    burst(c[0], c[1], '#ffc93c', 18, 1.3); shake(4);
    if (e.bonusPts) bonusFx(c, e);
  }
  function doMoves(e) { // a dewdrop: two more moves
    var c = center(e.x, e.y);
    Snd.sfx.star();
    ring(c[0], c[1], '#bfeff5', 1.5, 450); burst(c[0], c[1], '#bfeff5', 12, 1);
    if (V.timed) showTime(Math.ceil(V.timeLeft)); else setMoves(e.moves);
    var b = rectIn($('moves')); // the number pops up over the bubble it is added to, away from the pond
    floatText(b.x + b.w / 2, b.y - V.cell * 0.05, '+' + (V.timed ? 5 : e.add), '#ffffff', V.cell * 0.5);
    return wait(200);
  }
  function doFly(e) {
    var o = V.frogs[e.f], beam = { x: e.x, y: e.y, a: 1, diag: e.diag, wide: e.wide };
    Snd.sfx.fly(); shake(7);
    V.beams.push(beam);
    tw(beam, { a: 0 }, 420, ease.lin).then(function () { V.beams.splice(V.beams.indexOf(beam), 1); });
    e.cells.forEach(function (b, n) { wait(40 + n * 22).then(function () { eatFx(b, o); }); });
    return wait(150 + e.cells.length * 22);
  }
  // The bomb beetle, and the Chef's power: every bug around the frog.
  function doBlast(e) {
    var o = V.frogs[e.f], c = center(e.x, e.y);
    Snd.sfx.boom(); shake(9);
    V.flash = 0.22; tw(V, { flash: 0 }, 220, ease.lin);
    var all = e.r > 5, reach = all ? 5 : e.r || 1, gap = all ? 14 : 26; // all: a saved bomb takes the whole pond
    if (all) { V.flash = 0.45; tw(V, { flash: 0 }, 380, ease.lin); Snd.sfx.smash(); shake(16); }
    ring(c[0], c[1], '#ff9a3c', 1.1 + 1.2 * reach, 420); ring(c[0], c[1], '#ffffff', 0.6 + reach, 320);
    splashFx(c[0], c[1], 1.2 + 2 * reach, 480); burst(c[0], c[1], '#ff9a3c', 14 + 8 * reach, 1.2 + 0.3 * reach);
    e.cells.forEach(function (b, n) { wait(30 + n * gap).then(function () { eatFx(b, o, 'splash'); }); });
    return wait(200 + e.cells.length * gap);
  }
  // The rainbow bug: every bug of the frog's colour, nearest first.
  function doRainbow(e) {
    var o = V.frogs[e.f], c = center(e.x, e.y);
    Snd.sfx.rainbow(); shake(5);
    for (var k = 0; k < 4; k++) (function (k) {
      wait(k * 70).then(function () { ring(c[0], c[1], COL[e.cols && e.cols[k] !== undefined ? e.cols[k] : (e.c + k) % 4].main, 2.2 + k * 0.9, 520); });
    })(k);
    e.cells.forEach(function (b, n) { wait(140 + n * 42).then(function () { eatFx(b, o, 'splash'); }); });
    return wait(320 + e.cells.length * 42);
  }
  // The King's power: his whole row, rolling out from him to both sides.
  function doSweep(e) {
    var o = V.frogs[e.f];
    Snd.sfx.fly(); shake(6);
    e.cells.forEach(function (b, n) {
      wait(40 + n * 34).then(function () { var bc = center(b.x, b.y); burst(bc[0], bc[1], '#ffc93c', 5, 0.8); eatFx(b, o, 'splash'); });
    });
    return wait(200 + e.cells.length * 34);
  }
  // A frog's power goes off: it strikes its pose and its ring empties. The frog may be dropping with the shapes meanwhile.
  function doPower(e) {
    var o = V.frogs[e.f], col = COL[o.c], c = center(o.x, o.y), mark = {}, free = !o.show;
    speak('power'); Snd.sfx.power(o.c);
    o.full = false; tw(o, { charge: 0 }, 200);
    if (free) { o.show = mark; o.pose = 'power'; } // in the middle of a high five it finishes that first: taking over here once left a frog hanging off its pad
    tw(o, { power: 1 }, 120);
    ring(c[0], c[1], col.main, 1.5, 420); burst(c[0], c[1] - V.cell * 0.4, col.main, 10, 1);
    wait(560).then(function () { if (o.show === mark) { o.pose = null; o.show = null; } tw(o, { power: 0 }, 400); });
  }
  // No frog has a move: the bugs swirl to the middle and settle on new pads.
  function doShuffle(e) {
    var cx = (V.w - 1) / 2, cy = (V.h - 1) / 2;
    Snd.sfx.shuffle();
    e.cells.forEach(function (c) {
      var sp = V.cells[idx(c.x, c.y)];
      if (!sp || sp.kind !== 'bug') return;
      sp.buzz = 1;
      tw(sp, { x: cx + (c.x - cx) * 0.25, y: cy + (c.y - cy) * 0.25, s: 0.7 }, 260, ease.io).then(function () {
        sp.c = c.c; sp.gold = c.gold;
        return tw(sp, { x: c.x, y: c.y, s: 1 }, 320, ease.back);
      }).then(function () { sp.buzz = 0; });
    });
    return wait(640);
  }
  // Two frogs trade pads: one leaps high, the other skips under it.
  function doSwapFrogs(e) {
    var a = V.frogs[e.a], b = V.frogs[e.b];
    Snd.sfx.leap(2);
    return Promise.all([
      tw(a, { sx: 1.16, sy: 0.82 }, 70, ease.out).then(function () { return jump(a, e.to[0], e.to[1], 260, 0.75); }),
      tw(b, { sx: 1.16, sy: 0.82 }, 70, ease.out).then(function () { return jump(b, e.from[0], e.from[1], 260, 0.3); })
    ]).then(function () {
      [a, b].forEach(function (o) { var c = center(o.x, o.y); ring(c[0], c[1], '#bfeff5', 0.85); burst(c[0], c[1] + V.cell * 0.25, '#bfeff5', 5, 0.6); o.look = [0, 0.4]; });
      Snd.sfx.land();
    });
  }
  // A second, third... trail set off by the same move.
  function doCombo(e) {
    var c = center(e.x, e.y);
    Snd.sfx.chain(e.n);
    ring(c[0], c[1], '#7ef0ff', 1 + 0.2 * Math.min(4, e.n - 1), 360);
    if (e.bonusPts) bonusFx([c[0], c[1] + V.cell * 0.25], e);
  }
  // The refill between two waves of the big finish: new bugs drop in from the top of the screen.
  // (After a player's move, collapse() below does the falling.)
  function doTumble(e) {
    var last = 0, top = -(V.oy / V.ch) - 0.7, cols = {}, order = [], moving = [];
    A.scale = 1;
    function land(sp, x, y, gold) {
      sp.buzz = 0;
      var pad = V.pads[idx(x, y)]; pad.s = 0.9; tw(pad, { s: 1 }, 220, ease.back);
      if (gold) { var pc = center(x, y); ring(pc[0], pc[1], '#ffc93c', 1.3, 600); Snd.sfx.crown(1); }
      return tw(sp, { y: y - 0.12 }, 50, ease.out).then(function () { return tw(sp, { y: y }, 60, ease.inn); });
    }
    // lift every falling sprite off its pad first, so none is overwritten on the way down
    e.falls.forEach(function (f) { var i = idx(f.x, f.from); moving.push([f, V.cells[i]]); V.cells[i] = null; });
    moving.forEach(function (m) {
      var f = m[0], sp = m[1];
      if (f.frog !== undefined) { // a frog drops with the shapes and lands with a small splash
        var fo = V.frogs[f.frog], fd = 110 + 40 * (f.to - f.from), fw = (V.h - 1 - f.to) * 8;
        last = Math.max(last, fw + fd + 120);
        wait(fw).then(function () { return tw(fo, { y: f.to }, fd, ease.inn); }).then(function () {
          fo.x = f.x; fo.y = f.to; squash(fo); Snd.sfx.land();
          var fc = center(f.x, f.to); ring(fc[0], fc[1], '#bfeff5', 0.8); splashFx(fc[0], fc[1] + V.cell * 0.12, 1.1, 280);
        });
        return;
      }
      if (!sp) return;
      V.cells[idx(f.x, f.to)] = sp;
      var dur = 85 + 36 * (f.to - f.from), delay = (V.h - 1 - f.to) * 8;
      last = Math.max(last, delay + dur);
      wait(delay).then(function () { return tw(sp, { x: f.x, y: f.to }, dur, ease.inn); }).then(function () { return land(sp, f.x, f.to, false); });
    });
    if (e.falls.length) Snd.sfx.tumble();
    if (e.falls.some(function (f) { return f.frog !== undefined; })) last += 0;
    e.cells.forEach(function (c) { if (!cols[c.x]) { cols[c.x] = []; order.push(c.x); } cols[c.x].push(c); });
    order.sort(function (a, b) { return a - b; });
    order.forEach(function (x, n) {
      cols[x].sort(function (a, b) { return b.y - a.y; }).forEach(function (c, k) { // the lowest pad fills first
        var sp = { kind: 'bug', c: c.c, gold: c.gold, x: c.x, y: top - k * 0.9, ph: Math.random() * 6, s: 1, a: 1, flip: 0, buzz: 1 };
        V.cells[idx(c.x, c.y)] = sp;
        var delay = 30 + n * 16 + k * 30, dur = 125 + 14 * (c.y - top);
        last = Math.max(last, delay + dur);
        wait(delay).then(function () { return tw(sp, { y: c.y }, dur, ease.inn); }).then(function () { return land(sp, c.x, c.y, c.gold); });
      });
      wait(30 + n * 16).then(function () { Snd.sfx.buzz(n); });
    });
    return wait(last + 115); // the landing bounce has to finish before anything moves again
  }
  // Two frogs that end up side by side: a hop, a slap, and both rings fill a little.
  // ---------- frogs together: shared pieces ----------
  function pace() { return V.timed ? 1.4 : 1; } // quicker where a clock is running
  function comic(x, y, text, col, size, ms, rot, back) { // a comic-book burst, with a word in it or not; back: behind the frogs
    var half = V.cell * size * 0.8;
    if (text) { x = Math.max(half, Math.min(W - half, x)); y = Math.max(half * 0.8, y); }
    var c = { back: back, x: x, y: y, text: text, col: col, size: V.cell * size, s: 0.2, a: 1, rot: rot || 0 };
    V.comics.push(c);
    tw(c, { s: 1 }, 110, ease.back);
    wait(ms || 340).then(function () { return tw(c, { a: 0, s: 1.25 }, 130, ease.lin); }).then(function () { V.comics.splice(V.comics.indexOf(c), 1); });
  }
  function spotlight(ids, on) { // the pond dims and these frogs stand out
    if (on) V.lit = ids;
    return tw(V, { dim: on ? 1 : 0 }, on ? 160 : 260, ease.out);
  }
  // A frog's little show after a move (a high five, a power pose, a dizzy spell) never holds the player up:
  // calm() drops it and puts the frog back on its pad, ready to draw with.
  function calm(o) {
    o.show = null;
    for (var i = A.tweens.length - 1; i >= 0; i--) {
      var w = A.tweens[i];
      if (w.o === o && ['x', 'y', 'ox', 'oy', 'z', 'sx', 'rot', 't'].some(function (k) { return k in w.to; })) A.tweens.splice(i, 1);
    }
    o.x = S.frogs[o.id].x; o.y = S.frogs[o.id].y;
    o.ox = o.oy = o.z = o.rot = o.spin = o.dizzy = 0; o.sx = o.sy = o.flip = o.a = 1; o.pose = null;
  }
  // Whatever a show does, a frog at rest sits on its pad: one that is off it with nothing moving it is put back.
  // How long the pond has been the player's without a line begun: a quick start keeps the streak going (core.js hurry).
  // It stands still behind a menu or an explanation, and once the line has its first shape.
  function idle(dt) {
    if (V && S && !S.over && !busy && !V.pick && !(drag && drag.path.length) && !$('game').hidden && $('intro').hidden && $('menu').hidden && $('movesPanel').hidden && !document.hidden) V.idle += dt;
    else return;
    if (V.idle < 200) V.cues = 0;
    if ((!V.cues && V.idle >= 80 && V.idle < 1500) || (V.cues === 1 && V.idle > 5000 && V.idle < 1e8)) { V.cues = (V.cues || 0) + 1; cue(); }
  }
  // Where to look: once the pond is still, the first three shapes of each frog's line hop, starting beside the frog,
  // and the frog looks that way. Once more after five seconds.
  function cue() {
    if (V.tutor || V.hint) return;
    V.frogs.forEach(function (o) {
      var p = Core.longest(S, S.frogs[o.id], 400); if (!p || p.length < Core.MIN) return;
      o.look = [(p[0][0] - o.x) * 0.6, (p[0][1] - o.y) * 0.6];
      p.slice(0, 3).forEach(function (q, n) {
        var sp = V.cells[idx(q[0], q[1])]; if (!sp) return;
        wait(n * 95).then(function () { if (busy) return; tw(sp, { s: 1.24 }, 120, ease.out).then(function () { tw(sp, { s: 1 }, 200, ease.io); }); });
      });
    });
  }
  function settle(dt) {
    if (!V || !S || S.over || busy || V.party) return;
    V.frogs.forEach(function (o) {
      var f = S.frogs[o.id], off = Math.abs(o.x - f.x) + Math.abs(o.y - f.y) + Math.abs(o.ox || 0) + Math.abs(o.oy || 0) + Math.abs(o.z || 0) > 0.02;
      var idle = off && !(drag && drag.id === o.id) && !A.tweens.some(function (w) { return w.o === o && ('x' in w.to || 'ox' in w.to || 'z' in w.to || 't' in w.to); });
      o.lost = idle ? (o.lost || 0) + dt : 0;
      if (o.lost > 300) { o.lost = 0; calm(o); }
    });
  }
  // Two frogs leap, slap hands and drop back: the clap comes CLAP milliseconds in.
  var CLAP = 170;
  function doHighFive(e) {
    var a = V.frogs[e.a], b = V.frogs[e.b], mark = {}, l = a.x < b.x || (a.x === b.x && a.y < b.y) ? a : b, r = l === a ? b : a;
    a.show = b.show = mark;
    function on(o) { return o.show === mark; }
    // The picture's palm sits 0.6 of a pad out and 0.53 up from its middle (assets.js), so the two leap to
    // where their palms meet over the middle, the left one facing right. Near an edge they meet a little further in.
    var Z = 0.5, G = 1 + Z * 0.28, sx = V.cell / V.cw;
    var hx = Math.max(1.2, Math.min(V.w - 2.2, (a.x + b.x) / 2)), hy = Math.max(0.6, (a.y + b.y) / 2);
    [[l, -1], [r, 1]].forEach(function (q) {
      var o = q[0], side = q[1];
      o.flip = -side; V.lit = [a.id, b.id]; o.look = [-side, 0];
      tw(o, { ox: side * 0.12, sx: 1.16, sy: 0.82 }, 55, ease.out);
      wait(55).then(function () {
        if (!on(o)) return;
        o.pose = 'five'; o.sx = o.sy = 0.9; o.rot = calmMotion ? 0 : side * 0.5;
        tw(o, { ox: hx - o.x + side * 0.6 * G * sx, oy: hy - o.y, z: Z, sx: 1, sy: 1, rot: 0 }, CLAP - 60, ease.inn);
      });
    });
    wait(CLAP).then(function () {
      if (!on(a) && !on(b)) return;
      var mc = center(hx, hy), mx = mc[0], my = mc[1] - V.cell * (Z * 0.85 + 0.61 * G);
      Snd.sfx.clap(); shake(e.duo ? 7 : 3);
      comic(mx, my, '', e.duo ? '#ff9a3c' : '#ffd23f', e.duo ? 2.2 : 1.6, 200, 0.1, true); ring(mx, my, '#ffffff', e.duo ? 2.4 : 1.5, 340);
      if (e.duo) { ring(mx, my, COL[a.c].main, 2.1, 460); ring(mx, my, COL[b.c].main, 3, 560); }
      burst(mx, my, '#ffffff', 10, 1.3); burst(mx, my, '#ffd23f', 10, 1.5);
      wait(110).then(function () {
        [a, b].forEach(function (o, i) {
          if (on(o)) tw(o, { ox: 0, oy: 0, z: 0, sx: 1, sy: 1, rot: 0 }, 170, ease.inn).then(function () { if (on(o)) { o.pose = null; o.flip = 1; o.look = [0, 0.4]; o.show = null; squash(o); } });
          if (!e.duo) setCharge(o, e.charge[i]);
        });
      });
    });
  }
  // Three frogs side by side: a scrap in a cloud of dust that blasts the bugs
  // around them, then each frog runs off its own way.
  // Out of the cloud with a spin, a flat landing, and stars round its head for a moment. The next line can start meanwhile.
  function tumbleTo(o, x, y, ms) {
    var turn = o.spin || 0, sx = o.x, sy = o.y, z0 = o.z; o.t = 0;
    return tw(o, { t: 1 }, ms, ease.lin, function (k) { o.x = sx + (x - sx) * k; o.y = sy + (y - sy) * k; o.z = z0 * (1 - k) + Math.sin(Math.PI * k) * 0.9; o.rot = turn * k; }).then(function () {
      o.x = x; o.y = y; o.z = 0; o.rot = 0; o.pose = null; o.flip = 1; o.spin = 0; o.look = [0, 0.4]; o.sx = 1.35; o.sy = 0.62;
      tw(o, { sx: 1, sy: 1 }, 260, ease.back);
      o.dizzy = 1; tw(o, { dizzy: 0 }, 1300, ease.lin);
      var lc = center(x, y); ring(lc[0], lc[1], '#bfeff5', 0.95); splashFx(lc[0], lc[1] + V.cell * 0.12, 1.4, 300); burst(lc[0], lc[1] + V.cell * 0.25, '#bfeff5', 8, 0.8);
    });
  }
  // The brawl: a cloud of dust with knocks coming out of it. It plays on top of the pond, see-through, after the
  // frogs have already been thrown out of it, so the next line can start under it.
  function doFight(e) {
    var size = V.cell * 1.5, c = center(e.x, e.y), dust = '#f2e6cf';
    c = [Math.max(size, Math.min(W - size, c[0])), Math.max(size * 1.1, c[1])]; // the whole brawl stays in view
    var cloud = { x: c[0], y: c[1], s: 0.7, a: 0.92, turn: 1, size: size, frogs: [], roll: 0 };
    speak('fight'); Snd.sfx.fight(); Snd.sfx.boom(); shake(12);
    comic(c[0], c[1] - V.cell * 0.2, 'POW!', '#ffd23f', 1.7, 220, -0.12);
    ring(c[0], c[1], '#ffffff', 3.2, 480); burst(c[0], c[1], dust, 20, 2); burst(c[0], c[1], '#ffd23f', 12, 1.8);
    V.clouds.push(cloud);
    tw(cloud, { s: 1 }, 150, ease.back); tw(cloud, { roll: 0.75 }, 750, ease.lin); tw(cloud, { a: 0.5 }, 420, ease.lin);
    [['BAM!', '#ff7a5c', -1.05, -0.95, 0.16], ['BONK!', '#7fdcf8', 1.1, -0.35, -0.14]].forEach(function (w, n) {
      wait(190 + n * 170).then(function () {
        Snd.sfx.bonk(); comic(c[0] + w[2] * V.cell, c[1] + w[3] * V.cell, w[0], w[1], 1.15, 170, w[4]);
        burst(c[0] + w[2] * V.cell, c[1] + w[3] * V.cell, dust, 6, 1.1); cloud.turn = n % 2 ? 1 : -1;
      });
    });
    wait(560).then(function () {
      cloud.burst = true;
      return tw(cloud, { s: 1.7, a: 0 }, 260, ease.out);
    }).then(function () { V.clouds.splice(V.clouds.indexOf(cloud), 1); });
  }

  // All four frogs together: the finish's feast, in the middle of a pond. The one show that keeps the pond to itself,
  // so the clock of a timed pond waits for it (V.hold).
  // Every pickup on the pond joins a Pond Smash: they fly in to the middle, and then the frogs jump.
  function doGather(g, e) {
    var c = center(e.x, e.y);
    g.items.forEach(function (q, n) {
      var i = idx(q.x, q.y), sp = V.cells[i]; if (!sp || sp.kind !== 'item') return;
      var x = sp.x, y = sp.y, from = center(x, y);
      V.cells[i] = null; V.hops.push(sp); // drawn over the dark
      ring(from[0], from[1], '#ffc93c', 1.3, 420); burst(from[0], from[1], '#fff4d6', 8, 0.9);
      wait(n * Math.min(45, 180 / g.items.length)).then(function () {
        Snd.sfx.tick(6 + n);
        return tw(sp, { s: 1.5 }, 170, ease.back);
      }).then(function () {
        sp.t = 0;
        return tw(sp, { t: 1 }, 300, ease.inn, function () {
          var k = sp.t; sp.x = x + (e.x - x) * k; sp.y = y + (e.y - y) * k - Math.sin(Math.PI * k) * 0.9; sp.s = 1.5 - 0.7 * k;
        });
      }).then(function () { V.hops.splice(V.hops.indexOf(sp), 1); ring(c[0], c[1], '#ffc93c', 1 + 0.25 * n, 300); burst(c[0], c[1], '#ffc93c', 5, 0.8); });
    });
    var drops = g.items.filter(function (q) { return q.k === 'moves'; }).length;
    if (!drops) return;
    if (V.timed) showTime(Math.ceil(V.timeLeft)); else setMoves(g.moves);
    var b = rectIn($('moves')); floatText(b.x + b.w / 2, b.y - V.cell * 0.05, '+' + drops * (V.timed ? 5 : 2), '#ffffff', V.cell * 0.5);
  }
  function doSmash(e, g) {
    var c = center(e.x, e.y);
    A.scale = 1; Snd.music.setDuck(0.5); V.frogs.forEach(function (o) { calmHere(o); });
    var f = 1 / pace(), ids = V.frogs.map(function (o) { return o.id; });
    spotlight(ids, true); Snd.sfx.ready(); if (g) doGather(g, e);
    return wait(g ? 380 : 0).then(function () { return Promise.all(V.frogs.map(function (o) { // together: down into a crouch, then up as one
      o.pose = 'power'; o.flip = o.x > e.x + 0.01 ? -1 : 1; tw(o, { power: 1 }, 200);
      var oc = center(o.x, o.y); ring(oc[0], oc[1], COL[o.c].main, 1.3, 380);
      return tw(o, { sx: 1.28, sy: 0.7, ox: (e.x - o.x) * 0.1 }, 230 * f, ease.out).then(function () {
        Snd.sfx.power(o.c); burst(oc[0], oc[1] + V.cell * 0.3, '#bfeff5', 10, 1.1);
        o.pose = 'five';
        return tw(o, { z: 2.1, sx: 0.84, sy: 1.26, ox: (e.x - o.x) * 0.22, oy: (e.y - o.y) * 0.22 }, 330 * f, ease.out);
      }).then(function () { return tw(o, { sx: 1.12, sy: 0.94, rot: calmMotion ? 0 : o.flip * 0.3 }, 110 * f, ease.io); })
        .then(function () { o.pose = 'fight'; return tw(o, { z: 0, ox: 0, oy: 0, sx: 0.9, sy: 1.2, rot: 0 }, 100 * f, ease.inn); })
        .then(function () { o.pose = null; o.flip = 1; o.sx = 1.5; o.sy = 0.5; tw(o, { sx: 1, sy: 1 }, 340, ease.back); tw(o, { power: 0 }, 500); });
    })); }).then(function () {
      Snd.sfx.smash(); shake(22); A.freeze = 110; spotlight(null, false);
      V.flash = 0.6; tw(V, { flash: 0 }, 380, ease.lin);
      tw(V, { night: Math.max(0.85, BASE_NIGHT) }, 350);
      comic(c[0], c[1], '', '#ffd23f', 3.8, 130, 0, true);
      [0, 90, 190].forEach(function (ms, n) { // one huge wave runs out across the pond
        wait(ms).then(function () {
          var w = { x: c[0], y: c[1], r: V.cell * 0.4, a: 0.95 - n * 0.2, col: ['#ffffff', '#8fe6ff', '#bfeff5'][n], w: V.cell * (0.5 - n * 0.12) };
          V.rings.push(w); tw(w, { r: Math.hypot(W, H) * 0.75, a: 0, w: V.cell * 0.12 }, 760, ease.out).then(function () { V.rings.splice(V.rings.indexOf(w), 1); });
        });
      });
      V.cells.forEach(function (sp, i) { // and lifts every shape as it passes
        var far = Math.hypot(i % V.w - e.x, Math.floor(i / V.w) - e.y);
        wait(far * 42).then(function () {
          var pd = V.pads[i]; if (pd && !pd.rock) { pd.s = 0.82; tw(pd, { s: 1 }, 300, ease.back); }
          if (sp && V.cells[i] === sp) tw(sp, { s: 1.3 }, 90, ease.out).then(function () { tw(sp, { s: 1 }, 190, ease.back); });
        });
      });
      big(3); speak('smash');
      ring(c[0], c[1], '#ffc93c', 3.6, 560);
      splashFx(c[0], c[1], 6.5, 800);
      burst(c[0], c[1], '#ffffff', 26, 2.2); burst(c[0], c[1], '#ffc93c', 22, 1.6);
      Snd.music.setLively(true); Snd.music.setDuck(1);
      return wait(420);
    }).then(function () {
      var p = Promise.resolve();
      e.rounds.forEach(function (round, n) {
        p = p.then(function () {
          A.scale = 1 + Math.min(1.2, n * 0.12);
          return Promise.all(round.map(function (h) {
            var o = V.frogs[h.f];
            return jump(o, h.to[0], h.to[1], h.far ? 190 : 130, h.far ? 0.6 : 0.25, true).then(function () { eatFx(h.bug, o, 'smash'); });
          }));
        });
      });
      return p;
    }).then(function () { A.scale = 1; return wait(380); }).then(function () {
      // the lotuses close, the light comes back, and the frogs spring apart to the corners
      V.pads.forEach(function (p) { if (p.bloom > 0) tw(p, { bloom: 0 }, 350); });
      tw(V, { night: BASE_NIGHT }, 500); Snd.music.setLively(false);
      Snd.sfx.leap(5);
      return Promise.all(e.scatter.map(function (sc) { return jump(V.frogs[sc.f], sc.to[0], sc.to[1], 340, 1.0); }));
    });
  }

  // After a Pond Smash: first every pickup the frogs gathered bursts in turn, "+39" beside it, and then baby frogs (or what the pond
  // asks for) rain down through the empty pond. Everything that falls counts on the bar.
  function doRain(e) {
    var kind = { rescue: 'baby', lotus: 'bud' }[S.goal] || 'bug', task = S.solo || S.goal === 'glow', g0 = V.jar, landed = 0, all = [];
    var bugs = (e.bugs || []).slice(0, Math.ceil(e.n / Math.max(1, e.each))), gap = 300, after = bugs.length ? bugs.length * gap + 200 : 0;
    var rest = Math.max(0, e.n - bugs.length * e.each);
    if (!e.n) return Promise.resolve();
    function count(n) { // n more of them have landed
      landed = Math.min(e.n, landed + n);
      var at = landed > e.n - 0.01 ? 1 : landed / e.n;
      if (task) setGoal(e.left + Math.round(e.n * (1 - at)));
      setJar(Math.round(g0 + (e.jar - g0) * at));
      if (at === 1 && e.eat) setEat(e.eat);
    }
    function drop(k, x, y, worth, ms) {
      var c = S.goal === 'mud' ? 3 : S.eat ? e.drops[(k * 7919) % e.drops.length] : e.drops.length ? e.drops[k % e.drops.length] : 2;
      var sp = { kind: kind, c: c, gold: S.goal === 'glow', open: kind === 'bud' ? 1 : 0, x: x, y: y, ph: k, s: 1.1, a: 1, flip: 0 };
      V.ghosts.push(sp);
      return tw(sp, { y: V.h - 1 }, ms, ease.inn).then(function () {
        var q = center(sp.x, sp.y);
        ring(q[0], q[1], '#ffffff', 1.1, 260); burst(q[0], q[1], S.goal === 'glow' ? '#ffd23f' : '#bfeff5', 6, 1); Snd.sfx.tick(k % 16);
        count(worth);
        return tw(sp, { s: 0.3, a: 0 }, 150, ease.out);
      }).then(function () { V.ghosts.splice(V.ghosts.indexOf(sp), 1); });
    }
    bugs.forEach(function (name, n) { // spread over the pond, so no two go off in the same place
      var x = (n * 3 + 1) % V.w, y = 1 + (n * 2) % 4, n0 = Math.min(e.each, e.n - n * e.each), show = Math.min(7, n0), c = center(x, y);
      all.push(wait(n * gap).then(function () {
        var sp = { kind: 'item', k: name, x: x, y: y, ph: 0, s: 0.4, a: 1, flip: 0 };
        V.hops.push(sp);
        return tw(sp, { s: 1.9 }, 200, ease.back).then(function () { V.hops.splice(V.hops.indexOf(sp), 1); });
      }).then(function () {
        Snd.sfx.boom ? Snd.sfx.boom() : Snd.sfx.leap(5); shake(9);
        ring(c[0], c[1], '#ffc93c', 2.6, 420); ring(c[0], c[1], '#ffffff', 1.6, 300); burst(c[0], c[1], '#ffc93c', 18, 1.8); burst(c[0], c[1], '#ffffff', 8, 1.3);
        floatText(c[0], c[1], '+' + n0, '#ffc93c', V.cell * 0.85, 700);
        if (S.goal) plus(n0);
        var out = [];
        for (var k = 0; k < show; k++) out.push(drop(n * 7 + k, Math.max(0, Math.min(V.w - 1, x - 3 + k)), y, n0 / show, 330 + 45 * Math.abs(k - 3)));
        return Promise.all(out);
      }));
    });
    var show = Math.min(30, rest), step = 1000 / Math.max(12, show);
    if (show) all.push(wait(after).then(function () {
      Snd.sfx.leap(5); shake(8);
      wait(show * step * 0.5).then(function () { if (S.goal) plus(rest); else floatText(W / 2, V.oy + V.cell * 0.6, '+' + rest, '#ffc93c', V.cell * 0.7, 900); });
      var out = [];
      for (var k = 0; k < show; k++) (function (k) { out.push(wait(k * step).then(function () { return drop(k, (k * 3 + (Math.floor(k / V.w) % 3)) % V.w, -(V.oy / V.ch) - 0.7, rest / show, 520); })); })(k);
      return Promise.all(out);
    }));
    return Promise.all(all).then(function () { landed = e.n; count(0); });
  }

  // Everything a move does after its line, shown at once. The rules (core.js) have worked the whole chain out already:
  // splashes, powers, tumbles, a second round of all that. collapse() follows every shape through those events to where
  // it ends up. What is eaten goes in one burst, the rest drops straight to its last pad, and the pond is the player's
  // again about half a second after the line. The effects carry on over the top.
  function collapse(ev) {
    var cells = V.cells.slice(), pops = [], late = [], fx = [], saved = [], ice = [], open = [], grown = [], drops = [], paint = new Map(), runs = {}, meet = null, wave = 0;
    var F = V.frogs.map(function (o) { return { x: o.x, y: o.y, leap: false }; }), seen = new Set(cells);
    function eaten(b) { var i = idx(b.x, b.y), sp = cells[i]; cells[i] = null; if (sp && seen.has(sp)) pops.push([b, sp]); else late.push(b); }
    ev.forEach(function (e) {
      var i;
      if (e.e !== 'fight' && e.cells && e.cells.length && e.cells[0].pts !== undefined) e.cells.forEach(eaten); // a blast, a sweep, a dragonfly, a rainbow bug
      switch (e.e) {
        case 'hop': // a power's leaps
          i = idx(e.to[0], e.to[1]);
          if (e.bug) eaten(e.bug);
          else if (e.swap) cells[idx(e.from[0], e.from[1])] = cells[i];
          else if (cells[i]) { pops.push([null, cells[i]]); if (e.mud) late.push({ mud: true, x: e.to[0], y: e.to[1], left: e.left }); }
          cells[i] = null; F[e.f] = { x: e.to[0], y: e.to[1], leap: true, charge: e.charge };
          break;
        case 'paint': e.cells.forEach(function (q) { var sp = cells[idx(q.x, q.y)]; if (sp) paint.set(sp, q.to); }); fx.push(e); break;
        case 'ice': e.cells.forEach(function (q) { var sp = cells[idx(q.x, q.y)]; if (sp) ice.push([sp, q.n]); }); break;
        case 'bloom': e.cells.forEach(function (q) { i = idx(q.x, q.y); if (cells[i]) open.push([cells[i], q.left]); if (S.solo) cells[i] = null; }); break;
        case 'sprout': // the next buds or muddy pads of a task pond
          e.cells.forEach(function (q) {
            i = idx(q.x, q.y);
            if (S.goal === 'mud') { grown.push([null, i]); return; }
            var bd = { kind: 'bud', open: 0, x: q.x, y: q.y, s: 0, a: 1, flip: 0, grow: true };
            grown.push([bd, i, seen.has(cells[i]) ? cells[i] : null]); cells[i] = bd;
          });
          break;
        case 'saved': e.cells.forEach(function (q) { i = idx(q.x, q.y); if (cells[i]) saved.push([cells[i], q]); cells[i] = null; }); break;
        case 'drop':
          i = idx(e.x, e.y);
          var it = { kind: 'item', k: e.k, x: e.x, y: e.y, s: 0.7, a: 1, t: 0, flip: 0 };
          drops.push([it, e, seen.has(cells[i]) ? cells[i] : null]); cells[i] = it;
          break;
        case 'tumble':
          wave++;
          var moving = e.falls.map(function (f) { var j = idx(f.x, f.from), sp = cells[j]; cells[j] = null; return sp; });
          e.falls.forEach(function (f, n) {
            if (f.frog !== undefined) F[f.frog].y = f.to; else cells[idx(f.x, f.to)] = moving[n];
          });
          e.cells.forEach(function (q) { cells[idx(q.x, q.y)] = { kind: q.baby ? 'baby' : 'bug', c: q.c, gold: q.gold, x: q.x, y: null, ph: Math.random() * 6, s: 1, a: 1, flip: 0 }; });
          break;
        case 'fight':
          e.cells.forEach(eaten);
          e.runs.forEach(function (q) { var a = idx(q.from[0], q.from[1]), b = idx(q.to[0], q.to[1]); cells[a] = cells[b]; cells[b] = null; F[q.f].x = q.to[0]; F[q.f].y = q.to[1]; });
          e.frogs.forEach(function (id) { F[id].fight = e; });
          fx.push(e); if (!wave && !meet) meet = e;
          break;
        case 'highfive':
          if (e.duo) meet = e; else late.five = e;
          addScore(e.pts);
          F[e.a].charge = e.charge[0]; F[e.b].charge = e.charge[1];
          break;
        case 'wash': e.cells.forEach(function (q) { late.push({ mud: true, x: q.x, y: q.y, left: q.left }); }); break;
        case 'power': F[e.f].charge = 0; fx.push(e); break;
        case 'end': break;
        default: fx.push(e);
      }
    });

    // ---- a beat first, if something has to happen before the pond goes: pickups leave the tray, two frogs clap, three rush in
    var beat = 0;
    if (tray.some(Boolean)) beat = TRAY;
    if (meet && meet.duo) { doHighFive(meet); beat = CLAP; }
    if (meet && !meet.duo) {
      beat = 130;
      meet.frogs.forEach(function (id) { var o = V.frogs[id]; calmHere(o); o.pose = 'fight'; o.flip = o.x > meet.x + 0.01 ? -1 : 1; tw(o, { ox: (meet.x - o.x) * 0.72, oy: (meet.y - o.y) * 0.72, z: 0.3 }, 120, ease.inn); });
    }
    A.scale = 1; V.bigRun = false;
    var shown = 0; // effects that follow one another start a moment apart, so each can still be made out
    fx.forEach(function (e) {
      var go = { bonus: doBonus, paint: doPaint, star: doStar, moves: doMoves, sun: doSun, crown: doCrown, fly: doFly, blast: doBlast, rainbow: doRainbow, sweep: doSweep, mix: doMix, combo: doCombo, power: doPower, fight: doFight, boon: doBoon }[e.e];
      if (!go) return;
      var bare = Object.assign({}, e, { cells: [] }), first = e.e === 'bonus' || e.e === 'mix', from = e.pk !== undefined && tray[e.pk];
      if (from) { fromTray(bare, go); return; }
      wait(first ? beat : beat + Math.min(240, 55 * shown++)).then(function () { go(bare); });
    });
    if (F.some(function (f) { return f.fight; })) wait(beat).then(function () { V.frogs.forEach(function (o, n) { // thrown out of the cloud to where they end up
      if (!F[n].fight) return;
      calmHere(o); o.x = F[n].fight.x; o.y = F[n].fight.y; o.pose = 'five'; o.spin = calmMotion ? 0 : (n % 2 ? -1 : 1) * 6.283; o.z = 0.6;
      tumbleTo(o, F[n].x, F[n].y, 430);
    }); });

    return wait(beat).then(function () {
      // ---- everything that is caught goes in one burst, nearest the frog first
      var top = -(V.oy / V.ch) - 0.7, last = 0, gap = Math.min(9, 130 / Math.max(1, pops.length));
      earnShow();
      V.cells = cells;
      pops.forEach(function (q, n) {
        var b = q[0], sp = q[1]; V.ghosts.push(sp);
        wait(n * gap).then(function () {
          if (paint.has(sp)) sp.c = paint.get(sp);
          if (b) eatFx(b, null, 'splash', [sp.x, sp.y]); else { var ic = center(sp.x, sp.y); burst(ic[0], ic[1], '#ffffff', 12, 1.2); }
          return tw(sp, { s: 1.35, a: 0 }, 90, ease.out);
        }).then(function () { V.ghosts.splice(V.ghosts.indexOf(sp), 1); });
      });
      late.forEach(function (b, n) { // caught before they were ever seen: they count as they come in over the top edge
        wait(140 + n * Math.min(14, 200 / late.length)).then(function () { if (b.pts === undefined) washFx(b.x, b.y, b.left); else eatFx(b, null, 'splash', [b.x, 0]); });
      });
      paint.forEach(function (c, sp) {
        if (!seen.has(sp)) { sp.c = c; return; }
        tw(sp, { flip: 1 }, 200, ease.io, function () { if (sp.flip >= 0.5) sp.c = c; }).then(function () { sp.flip = 0; });
      });
      ice.forEach(function (q, n) {
        var sp = q[0], c = center(sp.x, sp.y === null ? 0 : sp.y);
        wait(n * 15).then(function () { sp.ice = q[1]; burst(c[0], c[1], '#e9f9ff', 9, 1.1); ring(c[0], c[1], '#e9f9ff', 0.8, 300); Snd.sfx.tick(8 + n); });
      });
      open.forEach(function (q, n) {
        var sp = q[0], c = center(sp.x, sp.y);
        if (S.solo) V.ghosts.push(sp);
        wait(n * 60).then(function () {
          ring(c[0], c[1], '#ff9cc7', 1.3, 480); burst(c[0], c[1], '#ffd9ec', 12, 1.1); Snd.sfx.bloom(n * 2);
          if (!S.solo) { tw(sp, { open: 1 }, 380, ease.out); setGoal(q[1]); return; }
          sp.s = 1; tw(sp, { open: 1 }, 260, ease.out).then(function () { V.ghosts.splice(V.ghosts.indexOf(sp), 1); hopToSign(sp, q[1]); }); // the flower leaves its pad and flies to the sign that counts it
        });
      });

      // ---- and the rest drops straight to where it will stay
      var START = pops.length ? 90 : 0, fresh = {}, sounds = {};
      function fall(o, x, y, dur, delay, bounce) {
        last = Math.max(last, delay + dur);
        // A shape (or a saved baby) on its way past a frog steps round it, and the frog leans out of the way.
        var by = o.kind ? V.frogs.filter(function (q, n) { return F[n].x === x && F[n].y < y && q.x === x && o.y < q.y; }) : [], slide = null;
        if (by.length) {
          dur += 80; last = Math.max(last, delay + dur);
          slide = function () {
            var near = 0, side = x === 0 ? 1 : x === V.w - 1 ? -1 : x % 2 ? 1 : -1;
            by.forEach(function (q) {
              var d = Math.abs(o.y - q.y); if (d >= 1.15) return;
              var c = Math.cos(Math.PI / 2 * d / 1.15); near = Math.max(near, c * c);
              if (q.leaning || q.show) return;
              q.leaning = true; q.look = [side * 0.5, -0.5];
              tw(q, { rot: calmMotion ? 0 : -side * 0.16, sy: 1.07, sx: 0.94 }, 110, ease.out).then(function () { return tw(q, { rot: 0, sy: 1, sx: 1 }, 260, ease.io); }).then(function () { q.leaning = false; q.look = [0, 0.4]; });
            });
            o.x = x + side * 0.6 * near; o.s = 1 - 0.28 * near;
          };
        }
        return wait(delay).then(function () { return tw(o, { x: x, y: y }, dur, ease.inn, slide); }).then(function () {
          if (slide) { o.x = x; o.s = 1; }
          if (!bounce) return;
          var pad = V.pads[idx(x, y)]; pad.s = 0.92; tw(pad, { s: 1 }, 180, ease.back);
          o.s = 1.08; tw(o, { s: 1 }, 130, ease.out);
          if (!sounds[y]) { sounds[y] = true; Snd.sfx.arrive(); }
        });
      }
      for (var y = V.h - 1; y >= 0; y--) for (var x = 0; x < V.w; x++) {
        var sp = cells[idx(x, y)]; if (!sp || ((sp.kind === 'item' || sp.grow) && !seen.has(sp))) continue;
        if (seen.has(sp)) {
          if (sp.x !== x || sp.y !== y) fall(sp, x, y, Math.min(320, 110 + 34 * Math.hypot(x - sp.x, y - sp.y)), START + (V.h - 1 - y) * 5, true);
          continue;
        }
        var k = fresh[x] = (fresh[x] || 0) + 1;
        sp.x = x; sp.y = top - (k - 1) * 0.85;
        fall(sp, x, y, 205 + 13 * (y - top), START + (k - 1) * 14 + x * 4, true);
        if (sp.gold) (function (q, qx, qy) { wait(last + 40).then(function () { var gc = center(qx, qy); ring(gc[0], gc[1], '#ffc93c', 1.4, 600); burst(gc[0], gc[1], '#ffc93c', 10, 1); Snd.sfx.crown(1); }); })(sp, x, y);
      }
      if (Object.keys(fresh).length) Snd.sfx.tumble();
      drops.forEach(function (q) { dropItem(q[0], q[1], q[2], cells); });
      var soil = Math.max(last, START + 160); // the new ones come up once the pond is still
      grown.forEach(function (q, n) {
        var bd = q[0], at = bd ? cells.indexOf(bd) : q[1], old = q[2];
        if (at < 0 || !bd && !S.mud[at]) { if (old) old.a = 0; return; } // gone again before it was seen
        var gx = at % V.w, gy = Math.floor(at / V.w), gc = center(gx, gy);
        if (bd) { bd.x = gx; bd.y = gy; bd.grow = false; }
        if (old) { V.ghosts.push(old); tw(old, { a: 0, s: 0.5 }, 160).then(function () { V.ghosts.splice(V.ghosts.indexOf(old), 1); }); }
        wait(soil + Math.min(200, n * 35)).then(function () {
          ring(gc[0], gc[1], bd ? '#ff9cc7' : '#a9713d', 0.9, 320); burst(gc[0], gc[1], bd ? '#ffd9ec' : '#8a5c34', 7, 0.8); if (n < 3) Snd.sfx.arrive();
          tw(bd || V.pads[at], bd ? { s: 1 } : { mud: 1 }, 240, bd ? ease.back : ease.out);
        });
      });
      if (grown.length) last = Math.max(last, soil + 260);
      if (drops.length) last = Math.max(last, 60 + 360);
      saved.forEach(function (q, n) { // a baby frog drops to the bottom, then hops up into the sign that counts it
        var sp = q[0]; V.ghosts.push(sp);
        fall(sp, q[1].x, q[1].y, 120 + 34 * Math.abs(q[1].y - sp.y), START).then(function () { return wait(n * 130); }).then(function () {
          var c = center(q[1].x, q[1].y); ring(c[0], c[1], '#9be36b', 1.2, 450); burst(c[0], c[1], '#bfeff5', 10, 1); Snd.sfx.croak(0);
          V.ghosts.splice(V.ghosts.indexOf(sp), 1);
          hopToSign(sp, q[1].left);
        });
      });
      V.frogs.forEach(function (o, n) {
        var f = F[n], d = Math.abs(f.y - o.y);
        if (f.fight) { last = Math.max(last, 430); return; }
        if (f.x === o.x && f.y === o.y) return;
        if (f.leap || f.x !== o.x) { calmHere(o, true); last = Math.max(last, 400); jump(o, f.x, f.y, 380, 1).then(land); return; }
        fall(o, f.x, f.y, 110 + 34 * d, START + (V.h - 1 - f.y) * 5).then(function () { if (!o.show) squash(o); if (d <= 1) Snd.sfx.land(); else land(); }); // one pad down is a small step, without a splash
        function land() { Snd.sfx.land(); var c = center(f.x, f.y); ring(c[0], c[1], '#bfeff5', 0.8); splashFx(c[0], c[1] + V.cell * 0.12, 1.1, 280); }
      });
      return wait(last + 30);
    }).then(function () {
      V.frogs.forEach(function (o, n) { if (F[n].charge !== undefined) setCharge(o, F[n].charge); });
      if (late.five) doHighFive(late.five); // two frogs that came down side by side
    });
  }
  // A saved baby leaps out of the pond, over everything in it, and into the sign; the number drops as it lands.
  function hopToSign(sp, left) {
    var v = V, r = rectIn($('goalIcon')), sx = sp.x, sy = sp.y, small = r.h / V.cell;
    var tx = (r.x + r.w / 2 - V.ox) / V.cw - 0.5, ty = (r.y + r.h / 2 - V.oy) / V.ch - 0.5, up = calmMotion ? 0 : 1.7;
    sp.t = 0; V.hops.push(sp);
    return tw(sp, { t: 1 }, 620, ease.lin, function (k) {
      sp.x = sx + (tx - sx) * ease.io(k); sp.y = sy + (ty - sy) * k * k - Math.sin(Math.PI * k) * up;
      sp.s = k < 0.35 ? 1 + 0.35 * k / 0.35 : 1.35 + (small - 1.35) * (k - 0.35) / 0.65;
    }).then(function () {
      v.hops.splice(v.hops.indexOf(sp), 1);
      if (V !== v) return; // another pond has opened meanwhile
      setGoal(left); ring(r.x + r.w / 2, r.y + r.h / 2, '#9be36b', 0.8, 350); burst(r.x + r.w / 2, r.y + r.h / 2, '#d9ffb8', 8, 0.8);
    });
  }
  function calmHere(o, pose) { // stop what the frog is showing, where it is
    var x = o.x, y = o.y, p = o.pose, m = o.show; calm(o); o.x = x; o.y = y;
    if (pose && p === 'power') { o.pose = p; o.show = m; }
  }
  // A pickup arrives: out of the jar that has just filled, or from the frog whose long line left it.
  function dropItem(sp, e, old, cells) {
    var here = cells.indexOf(sp), to = here < 0 ? [e.x, e.y] : [here % V.w, Math.floor(here / V.w)], from = e.from ? center(e.from[0], e.from[1]) : center(to[0], to[1]);
    if (old) { V.ghosts.push(old); tw(old, { a: 0, s: 0.5 }, 160).then(function () { V.ghosts.splice(V.ghosts.indexOf(old), 1); }); }
    if (e.mark >= 0 && L.daily !== 'race') {
      var k = Math.round(L.marks[e.mark][0] * JARS) - 1; from = jarAt(k); sp.a = 0;
      wait(60).then(function () { setJar(Math.ceil((k + 1) * S.need / JARS)); $('jar').children[k].classList.add('out'); sp.a = 1; });
    }
    var sx = (from[0] - V.ox) / V.cw - 0.5, sy = (from[1] - V.oy) / V.ch - 0.5, c = center(to[0], to[1]);
    sp.x = sx; sp.y = sy; Snd.sfx.drop();
    if (here < 0) V.ghosts.push(sp); // set off again before it landed
    return wait(60).then(function () {
      return tw(sp, { t: 1, s: 1 }, 350, ease.io, function () {
        sp.x = sx + (to[0] - sx) * sp.t; sp.y = sy + (to[1] - sy) * sp.t - Math.sin(Math.PI * sp.t) * 0.8;
        if (Math.random() < 0.6) { var p = center(sp.x, sp.y); V.parts.push({ x: p[0], y: p[1], vx: 0, vy: 0, life: 0.35, age: 0, col: '#fff4d6', r: V.cell * 0.05 }); }
      });
    }).then(function () {
      sp.x = to[0]; sp.y = to[1]; ring(c[0], c[1], '#ffffff', 1.2, 450); burst(c[0], c[1], '#fff4d6', 8);
      if (here < 0) V.ghosts.splice(V.ghosts.indexOf(sp), 1);
    });
  }

  // ---------- how much a move earned ----------
  // Works out, before a move plays, which shapes really counted (b.counts) and how big a show it has earned:
  // 0 a splash, 1 a chime, 2 a small jar's worth, 3 two jars' worth or more. Jobs such as mud or babies count too.
  function weigh(ev) {
    var jar = V.at.jar, end = ev[ev.length - 1];
    function one(b) { b.counts = L.daily !== 'race' && b.jar > jar; if (b.jar > jar) jar = b.jar; }
    ev.forEach(function (e) {
      if (e.bug) one(e.bug);
      (e.cells || []).forEach(function (b) { if (b.pts !== undefined) one(b); });
      (e.rounds || []).forEach(function (q) { q.forEach(function (h) { one(h.bug); }); });
      if (e.jar > jar) jar = e.jar;
    });
    if (!end || end.e !== 'end') return 0;
    var got = (end.jar - V.at.jar) * JARS / S.need, job = S.eat || S.goal === 'glow' || !S.total ? 0 : (V.at.left - end.left) * JARS / S.total;
    if (jarsFull(end.jar) > jarsFull(V.at.jar)) got = Math.max(got, 1);
    if (L.daily === 'race') got = (end.score - V.at.score) / 1500;
    V.at = { jar: end.jar, left: end.left, score: end.score };
    got = Math.max(got, job);
    return got < 0.3 ? 0 : got < 1 ? 1 : got < 2 ? 2 : 3;
  }
  function earnShow() { // the sound and the light of it, once a move
    var n = V.earned; V.earned = 0;
    if (n === 1) Snd.sfx.callout(0);
    if (n >= 2) { Snd.sfx.callout(n - 1); cheer(n - 1); }
  }

  function playEvents(ev) {
    var n = 0, p = Promise.resolve(), rest = [], gathered = null;
    if (ev[0] && ev[0].e === 'hop' && ev[0].move !== undefined) { trayClear(); V.earned = weigh(ev); }
    while (ev[n] && ev[n].e === 'hop' && ev[n].f === ev[0].f) n++; // the line itself
    ev.slice(0, n).forEach(function (e, k) { p = p.then(function () { return doHop(e, k === n - 1); }); });
    function flush() { var part = rest; rest = []; if (part.some(function (e) { return e.e !== 'end'; })) p = p.then(function () { return collapse(part); }); }
    ev.slice(n).forEach(function (e) { // these three keep the pond to themselves
      if (e.e === 'gather') gathered = e; // shown with the smash that follows it
      else if (e.e === 'smash') { flush(); p = p.then(function () { V.hold = true; return doSmash(e, gathered); }).then(function () { V.hold = false; }); }
      else if (e.e === 'rain') { flush(); p = p.then(function () { V.hold = true; return doRain(e); }).then(function () { V.hold = false; }); }
      else if (e.e === 'ripple') { flush(); p = p.then(function () { return doRipple(e); }); }
      else if (e.e === 'shuffle') { flush(); p = p.then(function () { return doShuffle(e); }); }
      else rest.push(e);
    });
    flush();
    return p;
  }

  function dewdrops(e) { return e.e === 'moves' ? 1 : e.e === 'gather' ? e.items.filter(function (q) { return q.k === 'moves'; }).length : 0; }
  // Play what a move did, then see where the pond stands. The pond is handed back as soon as the shapes have landed.
  function act(ev) {
    busy = true; V.hint = null; V.fresh = false; $('tip').hidden = true;
    if (V.tutor) V.tutor.step++;
    if (S.over === 'win') bankWin();
    if (S.over === 'lose' && window.FrogLives && !L.daily) window.FrogLives.fail(levelIndex, V); // LIVES: at once, so closing the game changes nothing
    if (held) rush();
    playEvents(ev).then(function () {
      A.scale = 1; V.bigRun = false; $('mult').hidden = true;
      V.frogs.forEach(function (o) { // whatever was shown, every frog is where the rules have it
        var f = S.frogs[o.id]; if (o.x !== f.x || o.y !== f.y) { o.x = f.x; o.y = f.y; }
        setCharge(o, f.charge);
      });
      if (S.mud && !S.over) V.pads.forEach(function (p, n) { if (!!p.mud !== !!S.mud[n]) tw(p, { mud: S.mud[n] }, 160); }); // and so is the mud
      if (S.over) { A.rush = false; held = null; }
      if (S.over === 'win') return wait(520).then(function () { V.frogs.forEach(calm); setJar(S.need); return winFlow(); });
      if (S.over === 'lose') return wait(420).then(loseFlow);
      busy = false; V.idle = 0;
      introduce(function () { tutorStep(); resume(); });
    });
  }
  // ---------- drawing a line ----------
  // The player's move: press a frog and drag across its food, pad to pad. The line
  // so far is drag.path; letting go with Core.MIN pads or more sends the frog along it.
  function lineHead() { var f = S.frogs[drag.id], n = drag.path.length; return n ? drag.path[n - 1] : [f.x, f.y]; }
  function lift(x, y, on) { var sp = V.cells[idx(x, y)]; if (sp) tw(sp, { s: on ? 1.22 : 1 }, 90, on ? ease.back : ease.out); }
  function beginLine(o, at) {
    calm(o);
    if (V.tutor && V.hint && V.hint.f !== o.id) { // the lesson is about one frog: the others only croak
      Snd.sfx.croak(o.c); jump(o, o.x, o.y, 220, 0.25); return;
    }
    drag = { id: o.id, path: [], at: at || null, sx: 0, sy: 0, jumps: [], tail: [], vis: [] }; // jumps: bounce-petal hops, each { n, dx, dy }
    if (V.hint && V.hint.f !== o.id) V.hint = null;
  }
  // Take the line onto pad (x, y) if the rules allow. Stepping back onto the pad before the head undoes a step.
  function extendLine(x, y) {
    if (!drag || x < 0 || y < 0 || x >= V.w || y >= V.h) return false;
    var f = S.frogs[drag.id], o = V.frogs[drag.id], p = drag.path, n = p.length, head = lineHead();
    if (x === head[0] && y === head[1]) return false;
    var prev = n > 1 ? p[n - 2] : [f.x, f.y];
    var lastJump = drag.jumps[drag.jumps.length - 1];
    var landed = !!lastJump && lastJump.n === n; // sitting on the far petal: only undoJump() goes back from here
    if (landed && x === prev[0] && y === prev[1]) return false;
    if (n && x === prev[0] && y === prev[1]) {
      var off = p.pop(); lift(off[0], off[1], false); Snd.sfx.tick(Math.max(0, n - 2));
      drag.jumps = drag.jumps.filter(function (j) { return j.n <= p.length; });
      drag.meet = Core.foresee(S, drag.id, p);
      if (!p.length) o.look = [0, 0.4];
      return true;
    }
    if (Math.max(Math.abs(x - head[0]), Math.abs(y - head[1])) !== 1) return false;
    if (!Core.food(f, Core.at(S, x, y))) return false;
    for (var i = 0; i < n; i++) if (p[i][0] === x && p[i][1] === y) return false;
    p.push([x, y]); lift(x, y, true); Snd.sfx.tick(n);
    var meet = Core.foresee(S, drag.id, p); if (meet && !drag.meet) Snd.sfx.ready(); drag.meet = meet;
    for (var bi = 0; bi < Core.BITES.length; bi++) if (p.length === Core.BITES[bi][0]) { // the line has grown into a bigger ending
      var hc2 = center(x, y);
      Snd.sfx.ready(); ring(hc2[0], hc2[1], '#ffc93c', 1.2 + 0.3 * bi, 420); burst(hc2[0], hc2[1], '#ffc93c', 8 + 4 * bi, 0.8);
    }
    if (n === 0) o.look = [x - f.x, y - f.y];
    if (Core.isBounce(Core.at(S, x, y))) { // a bounce petal: the line carries on from the other petal
      var others = Core.bounces(S).filter(function (b) { return !p.some(function (q) { return q[0] === b[0] && q[1] === b[1]; }); });
      if (others.length) {
        var to = others[0];
        p.push(to); lift(to[0], to[1], true); Snd.sfx.leap(3);
        var tc = center(to[0], to[1]); ring(tc[0], tc[1], '#ff8fc4', 0.9, 380);
        drag.jumps.push({ n: p.length, dx: to[0] - x, dy: to[1] - y });
        drag.sx += to[0] - x; drag.sy += to[1] - y;
      }
    }
    return true;
  }
  // Back off a bounce: both petals leave the line and the finger is over the first one's side again.
  function undoJump() {
    var j = drag.jumps.pop(), p = drag.path;
    drag.sx -= j.dx; drag.sy -= j.dy;
    for (var k = 0; k < 2; k++) { var off = p.pop(); lift(off[0], off[1], false); }
    Snd.sfx.tick(Math.max(0, p.length));
    if (!p.length) V.frogs[drag.id].look = [0, 0.4];
  }
  // The finger in pads: [0, 0] is the centre of the top left pad.
  function inPads(p) { return [(p[0] - V.ox) / V.cw + drag.sx - 0.5, (p[1] - V.oy) / V.ch + drag.sy - 0.5]; }
  function onLine(x, y) { return drag.path.some(function (q) { return q[0] === x && q[1] === y; }); }
  function canStep(x, y) { return x >= 0 && y >= 0 && x < V.w && y < V.h && Core.food(S.frogs[drag.id], Core.at(S, x, y)) && !onLine(x, y); }
  // Slide back onto any earlier part of the line, or the frog, and the line is cut back to there.
  function trimLine(u) {
    var p = drag.path, f = S.frogs[drag.id], n = p.length;
    for (var k = n - 2; k >= -1 && n; k--) {
      var q = k < 0 ? [f.x, f.y] : p[k];
      if (Math.hypot(u[0] - q[0], u[1] - q[1]) > (k === n - 2 ? 0.42 : 0.34)) continue;
      while (p.length > k + 1) {
        var j = drag.jumps[drag.jumps.length - 1];
        if (j && j.n === p.length) undoJump(); else { var off = p.pop(); lift(off[0], off[1], false); }
      }
      Snd.sfx.tick(Math.max(0, p.length - 1));
      if (!p.length) V.frogs[drag.id].look = [0, 0.4];
      return true;
    }
    return false;
  }
  // Where the line goes next, or null. There are no dead corners: the way the finger pulls picks one of the eight
  // pads around the head. The nearer the pull is to halfway between two pads, the further it has to go before one
  // is taken, so a diagonal does not catch the pads beside it.
  function leanStep(u) {
    var h = lineHead(), dx = u[0] - h[0], dy = u[1] - h[1], far = Math.hypot(dx, dy);
    if (far < 0.5) return null;
    var turn = Math.atan2(dy, dx) / (Math.PI / 4), way = Math.round(turn), off = Math.abs(turn - way) * 2; // off: 0 straight at a pad, 1 between two
    var a = way * Math.PI / 4, sx = Math.round(Math.cos(a)), sy = Math.round(Math.sin(a));
    if (canStep(h[0] + sx, h[1] + sy)) return (dx * sx + dy * sy) / (sx * sx + sy * sy) >= 0.5 + 0.12 * off ? [h[0] + sx, h[1] + sy] : null;
    if (far < 0.72) return null;
    var best = null, bd = 0.6; // that pad is no food: a shape right beside the finger will do
    for (var i = 0; i < 8; i++) {
      var x = h[0] + Core.LINE[i][0], y = h[1] + Core.LINE[i][1], d = Math.hypot(u[0] - x, u[1] - y);
      if (d < bd && canStep(x, y)) { bd = d; best = [x, y]; }
    }
    return best;
  }
  // The finger is on a shape the line has not reached: fill in one or two skipped shapes, if they join up.
  // Of several ways it takes the shortest, then the one nearest to where the finger went.
  function fillGap(u) {
    var x = Math.round(u[0]), y = Math.round(u[1]), h = lineHead(), way = [], best = null, bc = 1e9, tail = drag.tail;
    if (Math.hypot(u[0] - x, u[1] - y) > 0.42 || !canStep(x, y) || Math.max(Math.abs(x - h[0]), Math.abs(y - h[1])) > 3) return null;
    (function go(cx, cy, cost) {
      if (Math.max(Math.abs(cx - x), Math.abs(cy - y)) === 1) { if (cost < bc) { bc = cost; best = way.concat([[x, y]]); } return; }
      if (way.length === 2) return;
      for (var i = 0; i < 8; i++) {
        var nx = cx + Core.LINE[i][0], ny = cy + Core.LINE[i][1];
        if (!canStep(nx, ny) || way.some(function (q) { return q[0] === nx && q[1] === ny; })) continue;
        var near = 3; tail.forEach(function (t) { near = Math.min(near, Math.hypot(t[0] - nx, t[1] - ny)); });
        way.push([nx, ny]); go(nx, ny, cost + 10 + near); way.pop();
      }
    })(h[0], h[1], 0);
    return best;
  }
  function trace(p) { // follow the finger from where it last was, so a quick drag skips no pad
    var from = drag.at || p, d = Math.hypot(p[0] - from[0], p[1] - from[1]), steps = Math.max(1, Math.ceil(d / (V.cell * 0.12)));
    for (var k = 1; k <= steps; k++) {
      var u = inPads([from[0] + (p[0] - from[0]) * k / steps, from[1] + (p[1] - from[1]) * k / steps]);
      drag.tail.push(u); if (drag.tail.length > 24) drag.tail.shift();
      if (trimLine(u)) { drag.tail = [u]; continue; }
      var to = leanStep(u), way = to ? [to] : fillGap(u);
      if (way) { way.forEach(function (q) { extendLine(q[0], q[1]); }); drag.tail = [u]; }
    }
    drag.at = p;
  }
  // The finger lifts. go: false when the press was cancelled, so nothing is played.
  function endLine(go) {
    if (!drag) return;
    var d = drag, o = V.frogs[d.id], n = d.path.length;
    if (n && d.pts) { var ghost = { pts: d.pts, c: o.c, a: 0.9 }; V.ribbons.push(ghost); tw(ghost, { a: 0 }, 200, ease.out).then(function () { V.ribbons.splice(V.ribbons.indexOf(ghost), 1); }); }
    drag = null;
    d.path.forEach(function (q) { lift(q[0], q[1], false); });
    if (!n) { if (go) tapFrog(o); return; }
    if (!go || n < Core.MIN) { // too short: nothing is used up
      o.look = [0, 0.4];
      if (go) {
        var hc = center(d.path[n - 1][0], d.path[n - 1][1]);
        Snd.sfx.bonk();
        floatText(hc[0], hc[1] - V.cell * 0.62, n + ' of ' + Core.MIN, '#ffffff', V.cell * 0.27);
        tw(o, { ox: 0.08 }, 60).then(function () { return tw(o, { ox: 0 }, 140, ease.back); });
      }
      return;
    }
    var ev = Core.draw(S, d.id, d.path, V.idle <= Core.QUICK_MS);
    if (!ev) { Snd.sfx.bonk(); o.look = [0, 0.4]; return; }
    setMoves(S.moves);
    if (V.timed) ev.forEach(function (e) { V.timeLeft += 5 * dewdrops(e); }); // a dewdrop's five seconds count from the moment the line is drawn
    act(ev);
  }
  // A press made while a move was still playing starts its line now, from where the finger went down.
  function resume() {
    A.rush = false;
    var h = held; held = null;
    if (!h || !S || S.over || busy) return;
    var o = frogNear(h.pts[0]);
    if (!o) return;
    beginLine(o, h.pts[0]);
    for (var i = 1; i < h.pts.length; i++) trace(h.pts[i]);
    if (h.up) endLine(true);
  }
  // ---------- first-time explanations ----------
  // The first time something new turns up (a pickup, a kind of pond piece, a meter), the
  // game stops for a moment: a spotlight on it and a card that says what it does. Tap and it
  // goes away, for good.
  var INTRO_TEXT = {
    rock: ['Stones', 'Stones block your lines. Draw around them.'],
    mud: ['Muddy pads', 'Catch the shape on a muddy pad to wash it.'],
    ice: ['Frozen shapes', 'Frozen shapes can\u2019t be eaten. Draw a line right beside the ice, or splash it, to crack it open.'],
    ice2: ['Thick ice', 'Thick ice takes two cracks before the shape inside is free.'],
    baby: ['Baby frogs', 'Clear the shapes under a baby frog so it drops to the bottom. It slips past the big frogs.'],
    sun: ['Sunflower', 'Draw past it twice and it bursts. Every shape around it is eaten and counts triple, with a bonus on top.'],
    crown: ['Golden Crown', 'The frog with the crown counts triple on its next line, with a bonus on top. Then the crown hops to the nearest frog.'],
    bud: ['Lotus buds', 'End a line right beside a bud, or splash it, and it blooms.'],
    eat: ['New Goal', 'Eat these and you win the pond. Each shape counts as one, also in a splash. Bonuses add a few extra.'],
    glow: ['Catch the Fireflies', 'Any frog can catch a golden firefly, with a line or a splash.'],
    quick: ['Quick streak', 'Start your next line within three seconds and it fills the bar a little more. Keep it up and it grows. Taking your time costs you nothing.'],
    team: ['Frog Teamwork', 'End a line right beside another frog. When they glow gold, the two will do a special move together. Every pair has its own: look under Frog Moves in the settings.'],
    saved: ['Saved Bugs', 'These are yours to keep. Tap here to drop one on the pond when it gets hard. It lands somewhere random, and does more than the bugs already there: a saved bomb clears the whole pond! Stars and the daily chest bring you more.'],
    gift: ['Win Streak', 'Three wins in a row! This pond starts with a free pickup. Win three more for the next one.'],
    timed: ['Timed pond', 'Race the clock! Win before the time runs out. Moves don\u2019t run out here, so draw fast.'],
    gold: ['Golden firefly', 'A bonus: you don\u2019t need it to win. It counts as any colour. Catch all three and the pond ends with a Golden Feast.'],
    bomb: ['Bomb beetle', 'Left by a line of seven. Counts as any colour. Draw through it to blast every shape within three pads.'],
    rainbow: ['Rainbow bug', 'Left by a line of ten. Counts as any colour. Draw through it and the frog takes every shape of its colour.'],
    paint: ['Paint flower', 'Counts as any colour. Draw through it and every shape within two pads turns the frog\u2019s colour.'],
    fly: ['Dragonfly', 'Counts as any colour. Draw through it to catch its whole row and column.'],
    moves: ['Lucky bubble', 'Draw through it for two more moves, or five more seconds where a clock is running.'],
    star: ['Star', 'Counts as any colour. Draw through it and the whole line counts double, and so does everything after it that move.'],
    bugs: ['Helper Bugs', 'Draw a line through a special bug to set it off. Tap the ? at the top to see what each one does.'],
    mix: ['Combos', 'Every bug on a line fills the bar. Take two, three or four in one line and they go off together for a much bigger reward.'],
    lives: ['Lives', window.FrogLives ? window.FrogLives.text : ''], // LIVES
    ring: ['Power ring', 'The ring around a frog fills as it eats. When it is full, that frog\u2019s power goes off by itself.']
  };
  // Only what stops a player who doesn't know it gets a card of its own. Everything else is behind the ? button, which
  // shows a dot while something on the pond has not been looked up yet.
  var CARDS = { sun: 1, crown: 1, ice: 1, timed: 1, bugs: 1, saved: 1, lives: 1 }, BUGS = ['bomb', 'fly', 'star', 'paint', 'rainbow', 'moves', 'gold'], MORE = ['mix', 'saved', 'ring', 'team', 'quick', 'gift'].concat(window.FrogLives && window.FrogLives.on ? ['lives'] : []), PIECES = ['sun', 'crown', 'mud', 'baby', 'bud', 'ice', 'ice2', 'rock'];
  function seen(key) { save.seen = save.seen || {}; return !!(save.seen[key] || save.seen.all); }
  function nextIntro() { // the first card this pond still needs
    var found = null, news = V.news = V.news || {}; // V.news: what the ? button has to say about this pond
    function want(key, at, el) {
      news[key] = 1;
      if (at && BUGS.indexOf(key) >= 0 && !L.tutor) want('bugs', at); // not in the middle of the first lesson
      if (!found && CARDS[key] && !seen(key)) found = { key: key, title: INTRO_TEXT[key][0], text: INTRO_TEXT[key][1], at: at, el: el };
    }
    if (V.mixed) want('mix'); // right after the first combo
    if (V.fresh && !L.daily && window.FrogLives && window.FrogLives.costs(levelIndex)) want('lives'); // LIVES
    if (L.time) want('timed', null, $('moves'));
    if (V.fresh && !L.daily && !L.time && levelIndex >= 4) want('quick', null, $('jarBar'));
    if (V.gift) want('gift', V.gift);
    if (V.fresh && !L.daily && window.FrogBugs && window.FrogBugs.shown()) want('saved', null, window.FrogBugs.button); // BUGS
    if (V.fresh && !L.daily && levelIndex >= 3) want('team', [S.frogs[0].x, S.frogs[0].y]);
    for (var y = 0; y < S.h; y++) for (var x = 0; x < S.w; x++) {
      var g = Core.at(S, x, y);
      if (S.mud && S.mud[y * S.w + x]) want('mud', [x, y]);
      if (!g) continue;
      if (g.t === 'rock') want('rock', [x, y]);
      else if (g.t === 'ice') want(g.n >= 2 ? 'ice2' : 'ice', [x, y]);
      else if (g.t === 'baby') want('baby', [x, y]);
      else if (g.t === 'sun') want('sun', [x, y]);
      else if (g.t === 'bud') want('bud', [x, y]);
      else if (g.t === 'item') want(g.k, [x, y]);
      else if (g.t === 'bug' && g.gold) want('gold', [x, y]);
    }
    if (S.crown !== undefined) want('crown', [S.frogs[S.crown].x, S.frogs[S.crown].y]);
    S.frogs.forEach(function (f) { if (V.frogs[f.id].charge >= 0.4) want('ring', [f.x, f.y]); });
    $('btnHelp').classList.toggle('new', Object.keys(news).some(function (k) { return k !== 'bugs' && !seen(k); }));
    return found;
  }
  // A pond that asks for more than a full bar says so in the middle of the screen every time it starts, then the card
  // drops into the sign that keeps count. The first time it also explains how, and waits for a tap.
  function goalCard(done) {
    function go() { introduce(done); }
    if (V.daily === 'race' || !S.goal && !L.tough) { go(); return; } // DAILY
    var key = { rescue: 'baby', lotus: 'bud' }[S.goal] || S.goal || 'bar', isNew = !!S.goal && !seen(key), jar = 'assets/jar.webp' + VQ, rows;
    function row(pic, words) { return '<li><i>' + (pic ? '<img alt="" src="' + pic + '">' : '') + '</i><b>' + words + '</b></li>'; }
    if (S.eat) rows = S.eat.map(function (n, c) { return n ? row(D.tokenIcon(c, 64), 'Eat ' + n + ' ' + COLOUR_WORDS[c]) : ''; }).join('');
    else if (!S.goal) rows = row(jar, 'Fill the Bar');
    else rows = row(D.goalIcon(S.goal, 64), goalText(S.left)) + (S.goal === 'glow' || S.solo ? '' : row(jar, 'Fill the Bar')); // the Daily Challenge asks for both
    var more = S.solo && S.total > (S.mud ? L.mud : L.babies || L.buds).length ? ' More come as you go.' : '';
    showIntro({ key: key, title: L.tough ? FINAL : 'To Win', text: isNew ? INTRO_TEXT[key][1] + more : L.tough ? 'The last pond of ' + CHAPTERS[Math.floor(levelIndex / PER)] : '', rows: rows, bonus: L.gold.length ? 'Golden fireflies are a bonus' : '', into: $(S.goal ? 'goal' : 'jarBar'), auto: isNew ? 0 : 2600 }, go);
  }
  function introduce(done) {
    var it = !S.over && V.daily !== 'race' && nextIntro(); // DAILY: no explanations in the middle of a race
    if (!it) { done(); return; }
    showIntro(it, function () { introduce(done); });
  }
  function showIntro(it, done) {
    var box = $('intro'), spot = box.querySelector('.spot'), cardEl = box.querySelector('.intro-card'), cx, cy, r;
    save.seen = save.seen || {}; save.seen[it.key] = 1; store();
    if (it.at) { var c = center(it.at[0], it.at[1]); cx = c[0]; cy = c[1]; r = V.cell * 0.62; }
    else if (it.el) { var e = rectIn(it.el); cx = e.x + e.w / 2; cy = e.y + e.h / 2; r = Math.max(e.w, e.h) * 0.62 + 6; }
    spot.hidden = cx === undefined;
    if (cx !== undefined) { spot.style.left = (cx - r) + 'px'; spot.style.top = (cy - r) + 'px'; spot.style.width = spot.style.height = (2 * r) + 'px'; }
    box.querySelector('.intro-title').textContent = it.title;
    box.querySelector('.intro-text').textContent = it.text; box.querySelector('.intro-text').hidden = !it.text;
    var list = box.querySelector('.intro-goals'), extra = box.querySelector('.intro-bonus');
    list.hidden = !it.rows; list.innerHTML = it.rows || ''; extra.hidden = !it.bonus; extra.lastChild.textContent = it.bonus || '';
    if (it.bonus) extra.firstChild.src = D.crownIcon(40);
    box.classList.toggle('goals', !!it.rows);
    var pic = box.querySelector('.intro-pic'), art = it.key === 'lives' ? window.FrogLives.icon : PICKUPS[it.key] ? D.itemIcon(it.key, 96) : it.key === 'gold' || it.key === 'glow' ? D.crownIcon(96) : { mud: 1, baby: 1, bud: 1 }[it.key] ? D.goalIcon({ mud: 'mud', baby: 'rescue', bud: 'lotus' }[it.key], 96) : '';
    pic.hidden = !art || !!it.rows; if (art) pic.src = art;
    box.classList.toggle('plain', cx === undefined);
    box.hidden = false;
    var below = cx === undefined || cy < H * 0.5;
    cardEl.style.top = below ? (cx === undefined ? H * 0.32 : cy + r + 14) + 'px' : 'auto';
    cardEl.style.bottom = below ? 'auto' : (H - (cy - r) + 14) + 'px';
    if (it.rows) cardEl.style.top = Math.max(60, (H - cardEl.offsetHeight) / 2 - 30) + 'px'; // the card's own margin is 30
    Snd.sfx.card();
    busy = true;
    var shownAt = performance.now(), closed = false;
    function close(e) {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      if (closed || performance.now() - shownAt < 350) return; // a finger still down from the last move
      closed = true;
      box.removeEventListener('pointerdown', close); window.removeEventListener('keydown', key, true);
      if (it.into) { tuck(); return; }
      box.hidden = true; busy = false; held = null;
      Snd.sfx.tap(); done();
    }
    function tuck() { // the card shrinks into its sign, which pulses as it arrives
      var a = rectIn(cardEl), b = rectIn(it.into), k = Math.min(1, b.w / a.w), m = { t: 0 };
      Snd.sfx.tap(); box.classList.add('tuck');
      tw(m, { t: 1 }, 260, ease.inn, function () {
        cardEl.style.transform = 'translate(' + (b.x + b.w / 2 - a.x - a.w / 2) * m.t + 'px,' + (b.y + b.h / 2 - a.y - a.h / 2) * m.t + 'px) scale(' + (1 - (1 - k) * m.t) + ')';
        cardEl.style.opacity = 1 - 0.7 * m.t * m.t;
      }).then(function () {
        box.hidden = true; box.classList.remove('tuck'); cardEl.style.transform = cardEl.style.opacity = ''; busy = false; held = null;
        it.into.classList.remove('tick'); void it.into.offsetWidth; it.into.classList.add('tick');
        done();
      });
    }
    function key(e) { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') close(e); }
    box.addEventListener('pointerdown', close); window.addEventListener('keydown', key, true);
    if (it.auto) wait(it.auto).then(function () { if (!closed) close(); });
  }
  // ---------- finishing ----------
  // A win is kept the moment the last line is let go, not when the celebration ends: leaving or reloading in between used
  // to lose it. The finish is worked out on a copy, since the pond on screen still has to play it.
  function bankWin() {
    if (V.banked) return;
    var T = JSON.parse(JSON.stringify(S)); if (V.timed) T.moves = Math.floor(V.timeLeft / 5);
    var F = V.banked = Core.feast(T);
    if (window.FrogLog) window.FrogLog.end(true, F); // LOG
    if (V.daily) { window.FrogDaily.won(F); return; } // DAILY
    var i = levelIndex;
    save.stars[i] = Math.max(save.stars[i] || 0, F.stars);
    save.best[i] = Math.max(save.best[i] || 0, F.score);
    if (F.golden) save.gold[i] = true;
    save.unlocked = Math.max(save.unlocked, Math.min(Core.LEVELS.length, i + 2));
    save.streak = (save.streak || 0) + 1;
    if (window.FrogBugs) V.bugs = window.FrogBugs.won(F.stars); // BUGS
    save.at = Math.min(i + 1, Core.LEVELS.length - 1); // won: Resume goes to the pond after it
    store();
  }
  function wonResult(F) {
    Snd.music.setLively(false);
    if (V.daily) window.FrogDaily.ended(true, F); // DAILY
    else showResult(true, F);
  }
  // The back arrow during the celebration goes straight to the result.
  function skipParty() {
    var F = V.banked;
    resetClock(); busy = true; drag = held = null; V.hold = false;
    V.jar = S.need; fillBar(); addScore(F.score - V.score);
    wonResult(F);
  }
  function winFlow() {
    if (V.timed) { S.moves = Math.floor(V.timeLeft / 5); V.clockOn = false; }
    var F = Core.feast(S), spare = F.spare;
    V.party = true; V.night = Math.max(V.night, BASE_NIGHT); if (F.stars > 2) speak('won');
    Snd.music.setLively(true); big(1);
    if (F.golden) for (var i = 0; i < 26; i++) V.fireflies.push({ x: Math.random(), y: Math.random(), ph: Math.random() * 6, sp: 0.02 + Math.random() * 0.03 });
    V.frogs.forEach(function (o, n) { o.pose = 'celebrate'; wait(n * 70).then(function () { return jump(o, o.x, o.y, 280, 0.7); }).then(function () { o.pose = null; }); });
    return wait(620).then(function () {
      var p = Promise.resolve(), left = spare, each = F.waves.reduce(function (a, w) { return a + w.bombs.length; }, 0);
      F.waves.forEach(function (w, n) { p = p.then(function () { return doWave(w, n, F.items, function () { left -= spare / each; if (V.timed) $('movesNum').textContent = Math.max(0, Math.round(left * 5)); else setMoves(Math.max(0, Math.round(left))); }); }); });
      F.rounds.forEach(function (round, n) {
        p = p.then(function () {
          A.scale = (V.party === 2 ? 2 : 1) + Math.min(1.2, n * 0.12);
          return Promise.all(round.map(function (h) {
            var o = V.frogs[h.f];
            return jump(o, h.to[0], h.to[1], h.far ? 190 : 130, h.far ? 0.6 : 0.25, true).then(function () { eatFx(h.bug, o, 'feast'); });
          }));
        });
      });
      return p.then(function () { if (F.early) addScore(F.early); });
    }).then(function () { // every pad opens into a lotus, rippling out from the middle
      A.scale = V.party === 2 ? 2 : 1;
      var cx = (V.w - 1) / 2, cy = (V.h - 1) / 2, far = 0;
      V.pads.forEach(function (p, i) {
        if (p.rock) return;
        var d = Math.hypot(i % V.w - cx, Math.floor(i / V.w) - cy); far = Math.max(far, d);
        wait(d * 70).then(function () { Snd.sfx.bloom(Math.round(d * 2)); tw(p, { bloom: 1 }, 380, ease.out); });
      });
      V.cells.forEach(function (sp) { if (sp && sp.kind === 'item') tw(sp, { a: 0, s: 0.3 }, 300); });
      V.frogs.forEach(function (o, n) { o.pose = 'celebrate'; wait(120 * n).then(function () { return jump(o, o.x, o.y, 300, 0.6); }).then(function () { return jump(o, o.x, o.y, 300, 0.6); }); });
      Snd.sfx.win();
      for (var k = 0; k < 5; k++) (function (k) {
        wait(k * 130).then(function () { burst(W * (0.15 + 0.175 * k), V.oy + V.cell, COL[k % 4].main, 14, 1.6); });
      })(k);
      return wait(far * 70 + 900);
    }).then(function () {
      wonResult(F);
    });
  }

  // One wave of the big finish: spare moves fly out of the bubble as bomb beetles, the frogs run round
  // lighting them, everyone jumps clear, and the whole pond goes up, bomb by bomb.
  function doWave(w, n, items, spend) {
    var from = rectIn($('moves')), fx = (from.x + from.w / 2 - V.ox) / V.cw - 0.5, fy = (from.y + from.h / 2 - V.oy) / V.ch - 0.5, home = V.frogs.map(function (o) { return [o.x, o.y]; });
    var bombs = [], p = Promise.resolve();
    A.scale = (V.party === 2 ? 2.4 : 1.3) + n * 0.25; // each wave a little quicker
    if (w.fill.length) p = p.then(function () { return doTumble({ falls: [], cells: w.fill }); });
    return p.then(function () {
      return Promise.all(w.bombs.map(function (b, k) {
        var i = idx(b.x, b.y), old = V.cells[i], sp = { kind: 'item', k: 'bomb', x: fx, y: fy, s: 0.5, a: 1, t: 0 };
        return wait(k * 70).then(function () {
          spend(); Snd.sfx.leap(3 + k); bombs.push(sp); V.ghosts.push(sp);
          return tw(sp, { t: 1, s: 1.15 }, 330, ease.io, function () { sp.x = fx + (b.x - fx) * sp.t; sp.y = fy + (b.y - fy) * sp.t - Math.sin(Math.PI * sp.t) * 1.6; });
        }).then(function () {
          V.ghosts.splice(V.ghosts.indexOf(sp), 1); V.cells[i] = sp; sp.x = b.x; sp.y = b.y; b.under = old;
          var c = center(b.x, b.y); Snd.sfx.land(); ring(c[0], c[1], '#ff9a3c', 1, 300); tw(sp, { s: 1 }, 150, ease.back);
        });
      }));
    }).then(function () { // each frog runs round its own bombs
      return Promise.all(V.frogs.map(function (o) {
        var run = Promise.resolve();
        w.bombs.forEach(function (b, k) {
          if (b.f !== o.id) return;
          run = run.then(function () { o.pose = 'five'; o.flip = b.x < o.x ? -1 : 1; return jump(o, b.x, b.y, 215, 0.9, true); }).then(function () {
            var c = center(b.x, b.y), sp = bombs[k]; Snd.sfx.tick(6 + k); burst(c[0], c[1] - V.cell * 0.3, '#ffd23f', 12, 1); ring(c[0], c[1], '#ffd23f', 0.9, 260);
            if (sp) { sp.lit = 1; tw(sp, { s: 1.25 }, 120, ease.out); }
          });
        });
        return run;
      }));
    }).then(function () { // and jumps clear before it all goes up
      V.frogs.forEach(function (o, k) { o.pose = 'five'; tw(o, { x: home[k][0], y: home[k][1], z: 1.7, sx: 1, sy: 1, rot: 0 }, 260, ease.out); });
      Snd.sfx.ready();
      return wait(230);
    }).then(function () {
      var gap = Math.max(70, 130 - 6 * w.bombs.length);
      w.bombs.forEach(function (b, k) {
        wait(k * gap).then(function () {
          var c = center(b.x, b.y), i = idx(b.x, b.y);
          V.cells[i] = b.under && b.under.kind === 'bug' ? b.under : null;
          Snd.sfx.boom(); shake(9 + 2 * n); addScore(b.pts);
          V.flash = 0.25; tw(V, { flash: 0 }, 180, ease.lin);
          comic(c[0], c[1], '', k % 2 ? '#ff9a3c' : '#ffd23f', 2.2, 120, k); ring(c[0], c[1], '#ffffff', 2.4, 380); ring(c[0], c[1], '#ff9a3c', 3.2, 460);
          splashFx(c[0], c[1], 3.8, 460); burst(c[0], c[1], '#ffc93c', 16, 1.9);
          b.cells.forEach(function (q, m) { wait(m * 12).then(function () { eatFx(q, null, 'feast'); }); });
        });
      });
      if (!n) items.forEach(function (q, k) { // pickups still waiting go up too
        wait(60 + k * 60).then(function () { var c = center(q[0], q[1]); V.cells[idx(q[0], q[1])] = null; Snd.sfx.boom(); ring(c[0], c[1], '#ffd23f', 1.8, 380); burst(c[0], c[1], '#ffffff', 14, 1.6); });
      });
      return wait(w.bombs.length * gap + 260);
    }).then(function () { // down again on their own pads
      return Promise.all(V.frogs.map(function (o) { return tw(o, { z: 0 }, 170, ease.inn).then(function () { o.pose = null; o.flip = 1; squash(o); Snd.sfx.land(); }); }));
    });
  }

  function loseFlow() {
    if (window.FrogLog) window.FrogLog.end(false); // LOG
    if (V.daily) return wait(V.daily === 'race' ? 500 : 900).then(function () { window.FrogDaily.ended(false, null); }); // DAILY
    Snd.sfx.lose(); save.streak = 0; store();
    return wait(400).then(function () { showResult(false, null); });
  }

  // Three stars with the first few earned: the star picture if there is one, else the ★ letter.
  function starRow(got, pop) {
    var h = '';
    for (var n = 0; n < 3; n++) {
      var cls = n < got ? (pop && n === got - 1 ? 'got pop' : 'got') : '';
      h += STAR ? '<img alt="" draggable="false" src="' + STAR + '" class="' + cls + '">' : (n < got ? '<b class="' + cls + '">★</b>' : '★');
    }
    return h;
  }

  function showResult(won, F) {
    var last = levelIndex === Core.LEVELS.length - 1;
    $('resTitle').textContent = won ? (last ? 'River complete' : L.tough ? 'Challenge won!' : 'Pond clear') : V.outOfTime ? 'Out of time' : (S.moves > 0 ? 'No lines left' : 'Out of moves');
    var full = S.jar >= S.need, share = Math.min(1, S.jar / S.need), own = S.eat || S.goal === 'glow', per = S.solo ? S.need / S.total : S.goal === 'glow' ? S.need / L.glow : 1, jobs = S.left ? goalText(S.left, S.eat) : '';
    $('resLine').textContent = won
      ? (V.timed ? F.spare * 5 + ' seconds' : F.spare + (F.spare === 1 ? ' move' : ' moves')) + ' left'
      : (share >= 0.85 ? 'So close!' : share >= 0.5 ? 'More than halfway there.' : S.solo ? 'A line of five or more ends with a splash that helps.' : own ? 'Longer lines count for more.' : 'Longer lines fill the bar faster.') + (jobs ? ' Still to do: ' + jobs + '.' : '');
    // a lost pond shows how full the jar got; a won one counts up the points
    $('resJar').hidden = won; $('resScore').hidden = !won; $('result').classList.toggle('won', !!won);
    $('resJarNow').textContent = Math.floor(Math.min(S.jar, S.need) / per); $('resJarNeed').textContent = S.need / per;
    $('resJarFill').style.height = $('resBar').style.width = '0%';
    if (won) { var cnt = { v: 0 }, endPts = V.score; $('resPts').textContent = '0'; tw(cnt, { v: endPts }, 900, ease.out, function () { $('resPts').textContent = Math.round(cnt.v).toLocaleString('en-US'); }); }
    else setTimeout(function () { $('resJarFill').style.height = $('resBar').style.width = Math.round(share * 100) + '%'; }, 250);
    $('resFrogs').innerHTML = (won ? (F.stars >= 3 ? ['king-power', 'rockstar-celebrate', 'explorer-jump'] : F.stars === 2 ? ['chef-power', 'rockstar-celebrate'] : ['explorer-jump']) : ['king-sad'])
      .map(function (n) { return '<img alt="" draggable="false" src="assets/' + n + '.webp' + VQ + '">'; }).join('');
    $('resGold').hidden = !(won && F.golden);
    var stars = $('resStars'); stars.textContent = ''; stars.hidden = !won;
    if (won) {
      stars.innerHTML = starRow(0);
      for (var n = 0; n < F.stars; n++) (function (n) {
        setTimeout(function () {
          if ($('result').hidden) return; // the player already moved on
          stars.innerHTML = starRow(n + 1, true);
          Snd.sfx.starPop(n);
        }, 350 + n * 320);
      })(n);
    }
    var sk = save.streak ? (save.streak - 1) % 3 + 1 : 0, pips = ''; // the win streak: three lily pads to fill
    for (var q = 0; q < 3; q++) pips += '<i class="' + (q < sk ? 'on' : '') + (won && q === sk - 1 ? ' new' : '') + '"></i>';
    $('resStreak').innerHTML = '<span>' + (!won ? 'Win Streak' : save.streak > 3 ? 'Win Streak ' + save.streak : 'Win Streak') + '</span>' + pips + (sk === 3 ? '<em>Free Pickup Next Pond</em>' : '');
    if (window.FrogBugs) window.FrogBugs.result(won, V.bugs); // BUGS
    if (window.FrogLives) window.FrogLives.result(won, levelIndex); // LIVES
    $('btnNext').hidden = !won || last;
    $('againText').textContent = won ? 'Again' : 'Try again';
    $('btnAgain').classList.toggle('primary', !won || last);
    $('result').hidden = false;
  }

  // ---------- the first pond teaches by doing ----------
  // Two guided lines, each shown by a finger that traces it over and over until
  // the player has drawn one with that frog; after that the pond is theirs.
  function tutorStep() {
    if (!V.tutor || busy || !S || S.over) return;
    var t = V.tutor, tip = $('tip'), m = null, text = '';
    if (t.step === 0) {
      m = Core.bestMove(S);
      if (m) m.path = m.path.slice(0, Core.MIN);
      text = 'Put your finger on the glowing frog, drag across the three shapes of its colour, then let go.';
    } else if (t.step === 1) {
      S.frogs.forEach(function (f) { // a line with a corner-to-corner step in it, if any frog has one
        var path = Core.longest(S, f, 3000);
        var slant = path.some(function (q, n) { var b = n ? path[n - 1] : [f.x, f.y]; return q[0] !== b[0] && q[1] !== b[1]; });
        if (path.length >= Core.MIN && (!m || (slant && !m.slant) || (slant === m.slant && path.length > m.path.length))) m = { f: f.id, path: path, slant: slant };
      });
      text = 'A line can turn any way, even corner to corner. The longer it is, the bigger the splash. Trace this one.';
    } else {
      V.tutor = null;
      text = 'Now you. Find the longest line you can and fill the bar. Drag back to undo a step. Stuck? Tap Hint.';
    }
    if (m) V.hint = { f: m.f, path: m.path, t: 0, demo: true };
    var key = 'tutor' + Math.min(t.step || 0, 2) + (V.tutor ? '' : 'x');
    if (!seen(key)) showIntro({ key: key, title: ['How to play', 'Any direction', 'Your turn'][Math.min(t.step || 0, 2)] || 'Your turn', text: text, at: m ? [S.frogs[m.f].x, S.frogs[m.f].y] : null }, function () {});
  }

  // ---------- hint ----------
  // Shows the best line on the pond: an arrow for the first step, and a glow that runs along its pads.
  function showHint() {
    if (busy || drag || !S || S.over) return;
    var m = Core.bestMove(S);
    if (m) V.hint = { f: m.f, path: m.path, t: 0 };
  }

  // ---------- drawing ----------
  // The line on screen. It ends at the fingertip, and each pad it takes is pulled in from the fingertip
  // to the pad's centre, so the line gives like elastic. It stretches so far past its last pad and no further.
  var REACH = 1.35;
  function followFinger(dt) {
    var o = V.frogs[drag.id], v = drag.vis, k = 1 - Math.exp(-dt / 38), start = center(o.x + V.lean.x * 0.16, o.y + V.lean.y * 0.16), tip = null;
    if (drag.at) {
      var h = center.apply(null, lineHead()), dx = drag.at[0] - h[0], dy = drag.at[1] - h[1], d = Math.hypot(dx, dy), most = V.cell * REACH;
      var give = d > most * 0.7 ? most * (1 - 0.3 * Math.exp(-(d / most - 0.7) / 0.3)) / d : 1; // past its reach it strains instead of stopping dead
      tip = [h[0] + dx * give, h[1] + dy * give];
    }
    if (v.length > drag.path.length) v.length = drag.path.length;
    drag.path.forEach(function (q, n) {
      var c = center(q[0], q[1]);
      if (!v[n]) v[n] = (drag.tip || c).slice();
      v[n][0] += (c[0] - v[n][0]) * k; v[n][1] += (c[1] - v[n][1]) * k;
    });
    drag.tip = tip;
    drag.pts = [start].concat(v.map(function (q) { return q.slice(); }));
    drag.jumps.forEach(function (j) { if (drag.pts[j.n]) drag.pts[j.n].cut = true; });
    if (tip) drag.pts.push(tip);
  }
  function ribbon(pts, col, s, alpha) { // a soft curve through every point
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (var n = 1; n < pts.length; n++) {
      var a = pts[n - 1], b = pts[n];
      if (b.cut) { ctx.moveTo(b[0], b[1]); continue; }
      var z = pts[n - 2] || a, y = pts[n + 1] || b, r = 0.2;
      ctx.bezierCurveTo(a[0] + (b[0] - z[0]) * r, a[1] + (b[1] - z[1]) * r, b[0] - (y[0] - a[0]) * r, b[1] - (y[1] - a[1]) * r, b[0], b[1]);
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = alpha;
    ctx.strokeStyle = 'rgba(7, 32, 38, 0.5)'; ctx.lineWidth = s * 0.3; ctx.stroke();
    ctx.strokeStyle = COL[col].main; ctx.lineWidth = s * 0.22; ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'; ctx.lineWidth = s * 0.06; ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function burstPath(n, R, r) { ctx.beginPath(); for (var k = 0; k < n * 2; k++) { var a = k * Math.PI / n - Math.PI / 2, q = k % 2 ? r : R; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); }
  function comicBurst(cm) {
    var R = cm.size * 0.62 * cm.s;
    ctx.save(); ctx.translate(cm.x, cm.y); ctx.rotate(cm.rot); ctx.globalAlpha = Math.max(0, cm.a); ctx.lineJoin = 'round';
    if (cm.text) ctx.scale(1.25, 0.92);
    burstPath(11, R, R * 0.66); ctx.strokeStyle = '#072026'; ctx.lineWidth = R * 0.2; ctx.stroke(); ctx.fillStyle = cm.col; ctx.fill();
    burstPath(11, R * 0.76, R * 0.5); ctx.fillStyle = 'rgba(255, 255, 255, 0.75)'; ctx.fill();
    if (cm.text) {
      ctx.scale(1 / 1.25, 1 / 0.92); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 ' + Math.round(R * 0.68) + 'px Fredoka, "Baloo 2", sans-serif';
      ctx.lineWidth = R * 0.19; ctx.strokeText(cm.text, 0, R * 0.03); ctx.fillStyle = '#ee3f45'; ctx.fillText(cm.text, 0, R * 0.03);
    }
    ctx.restore();
  }
  // The brawl: a rolling ball of dust with heads, feet and hats popping out of it. A picture is used once there is one.
  var PUFFS = [[0, 0, 0.62]]; for (var pf = 0; pf < 9; pf++) PUFFS.push([pf * 0.698, 0.6 + 0.07 * (pf % 3), 0.36 + 0.06 * (pf % 2)]);
  function fightCloud(cl, s) {
    var R = cl.size * cl.s, spin = cl.roll * 7.5, art = D.picture('fightCloud');
    ctx.save(); ctx.translate(cl.x, cl.y); ctx.globalAlpha = Math.max(0, cl.a);
    if (!art && !cl.burst) cl.frogs.forEach(function (c, n) {
      var im = D.frogPic(c); if (!im) return;
      var u = im.width / 384, base = n * 6.283 / cl.frogs.length - 1.2;
      // [part of the picture: x, y, w, h], which way it points, its place on the ball, when it pops out
      [[[50, 0, 290, 178], 1, base + spin * 0.35, n * 1.9, 1.3], [[36, 282, 150, 102], -1, base + 1.05 + spin * 0.35, n * 1.9 + 2.2, 0.8], [[200, 282, 150, 102], -1, base + 2.2 + spin * 0.35, n * 1.9 + 4, 0.8]].forEach(function (b) {
        var out = Math.max(0, Math.sin(cl.roll * 17 + b[3])), q = b[0], w = s * b[4] * 1.05, h = w * q[3] / q[2];
        ctx.save(); ctx.rotate(b[2] + (b[1] > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.sin(cl.roll * 40 + n) * 0.12);
        var far = R * (0.62 + 0.36 * out);
        if (b[1] > 0) ctx.drawImage(im, q[0] * u, q[1] * u, q[2] * u, q[3] * u, -w / 2, -far - h * 0.62, w, h); else ctx.drawImage(im, q[0] * u, q[1] * u, q[2] * u, q[3] * u, -w / 2, far - h * 0.38, w, h);
        ctx.restore();
      });
    });
    if (art) { // it rolls to and fro, bulges, and turns over with every knock
      var way = cl.turn || 1, bulge = 1 + 0.06 * Math.sin(cl.roll * 34);
      ctx.save(); if (!cl.burst && !calmMotion) ctx.rotate(Math.sin(cl.roll * 21) * 0.3);
      ctx.scale(way * bulge, 2 - bulge); ctx.drawImage(art, -R * 1.25, -R * 1.25, R * 2.5, R * 2.5); ctx.restore();
      ctx.restore(); return;
    }
    var at = PUFFS.map(function (p, k) { var a = p[0] + spin, r = p[1] * R * (1 + 0.07 * Math.sin(cl.roll * 26 + k * 2)); return [Math.cos(a) * r, Math.sin(a) * r * 0.86, p[2] * R]; });
    function all(grow, dx, dy, col) { ctx.fillStyle = col; ctx.beginPath(); at.forEach(function (p) { ctx.moveTo(p[0] + dx + p[2] + grow, p[1] + dy); ctx.arc(p[0] + dx, p[1] + dy, Math.max(0, p[2] + grow), 0, 6.283); }); ctx.fill(); }
    all(s * 0.075, 0, 0, '#072026');
    at.slice(1).forEach(function (p) { // fluffy balls, lit from the top left
      var g = ctx.createRadialGradient(p[0] - p[2] * 0.3, p[1] - p[2] * 0.4, p[2] * 0.15, p[0], p[1], p[2]);
      g.addColorStop(0, '#fffdf6'); g.addColorStop(0.55, '#f8e7c4'); g.addColorStop(1, '#cfae78');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], p[2], 0, 6.283); ctx.fill();
    });
    var mid = ctx.createRadialGradient(-R * 0.12, -R * 0.16, R * 0.1, 0, 0, R * 0.74); // they melt together in the middle
    mid.addColorStop(0, '#fffaf0'); mid.addColorStop(0.62, '#f9eacb'); mid.addColorStop(1, 'rgba(244, 224, 186, 0)');
    ctx.fillStyle = mid; ctx.beginPath(); ctx.arc(0, 0, R * 0.74, 0, 6.283); ctx.fill();
    ctx.lineCap = 'round'; // curls of dust racing round
    for (var w2 = 0; w2 < 7; w2++) {
      var wa = w2 * 2.4 + spin * 1.5, wr = R * (0.18 + 0.085 * w2), cr = R * (0.13 + 0.03 * (w2 % 3));
      ctx.strokeStyle = '#a97c4a'; ctx.lineWidth = s * 0.055; ctx.beginPath(); ctx.arc(Math.cos(wa) * wr, Math.sin(wa) * wr * 0.86, cr, wa + 0.4, wa + 3.3); ctx.stroke();
    }
    if (!cl.burst) for (var st = 0; st < 5; st++) {
      var sa = st * 1.257 - spin * 0.8, sr = R * (1.12 + 0.12 * Math.sin(cl.roll * 22 + st * 2)), pop = Math.max(0, Math.sin(cl.roll * 20 + st * 2.4));
      ctx.save(); ctx.translate(Math.cos(sa) * sr, Math.sin(sa) * sr); ctx.rotate(spin); burstPath(5, s * 0.2 * pop, s * 0.09 * pop); ctx.lineWidth = s * 0.05; ctx.strokeStyle = '#072026'; ctx.lineJoin = 'round'; if (pop > 0.1) ctx.stroke(); ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }
  function meetGlow(c, s, t) {
    var r = s * (0.95 + 0.08 * Math.sin(t * 8)), g = ctx.createRadialGradient(c[0], c[1], s * 0.3, c[0], c[1], r);
    g.addColorStop(0, 'rgba(255, 214, 63, 0.95)'); g.addColorStop(0.6, 'rgba(255, 214, 63, 0.55)'); g.addColorStop(1, 'rgba(255, 214, 63, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#fff6cf'; ctx.lineWidth = s * 0.06; ctx.beginPath(); ctx.arc(c[0], c[1], s * 0.6, 0, 6.283); ctx.stroke();
  }
  // The sign for each team move, on a cream disc: used beside the glowing frog and in the Frog Moves list.
  function moveBadge(g, key, x, y, r) {
    function arrows(ways) { // from the middle out
      g.strokeStyle = '#e8482f'; g.fillStyle = '#e8482f'; g.lineWidth = r * 0.2; g.lineCap = 'round';
      ways.forEach(function (w) {
        g.save(); g.translate(0, w[1]); g.rotate(w[0]); g.beginPath(); g.moveTo(0, 0); g.lineTo(r * 0.45, 0); g.stroke();
        g.beginPath(); g.moveTo(r * 0.76, 0); g.lineTo(r * 0.42, -r * w[2]); g.lineTo(r * 0.42, r * w[2]); g.closePath(); g.fill(); g.restore();
      });
    }
    function art(name, k, dx) { var im = D.picture(name); if (im) g.drawImage(im, (dx || 0) - r * k, -r * k, r * 2 * k, r * 2 * k); }
    g.save(); g.translate(x, y); g.lineJoin = 'round';
    g.fillStyle = '#072026'; g.beginPath(); g.arc(0, 0, r * 1.14, 0, 6.283); g.fill();
    g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.fill();
    if (key === 'plate') { [[0.82, '#ff9a3c'], [0.5, '#ffe27a']].forEach(function (q) { g.beginPath(); for (var k = 0; k < 18; k++) { var a = k * Math.PI / 9, R2 = r * q[0] * (k % 2 ? 0.6 : 1); g.lineTo(Math.cos(a) * R2, Math.sin(a) * R2); } g.closePath(); g.fillStyle = q[1]; g.fill(); }); }
    else if (key === 'banquet') arrows([[0, -r * 0.45, 0.17], [Math.PI, -r * 0.45, 0.17], [0, 0, 0.17], [Math.PI, 0, 0.17], [0, r * 0.45, 0.17], [Math.PI, r * 0.45, 0.17]]);
    else if (key === 'flight') arrows([[0, 0, 0.28], [Math.PI / 2, 0, 0.28], [Math.PI, 0, 0.28], [-Math.PI / 2, 0, 0.28]]);
    else if (key === 'drop') { D.item(g, 'bomb', -r * 0.36, r * 0.12, r * 1.15, 0); D.item(g, 'bomb', r * 0.36, -r * 0.1, r * 1.15, 0); }
    else if (key === 'encore') D.item(g, 'paint', 0, 0, r * 2.2, 0);
    else if (key === 'tour') { D.bug(g, 1, false, -r * 0.36, 0, r * 1.25, 0, 0); D.bug(g, 3, false, r * 0.38, 0, r * 1.25, 0, 0); }
    else if (key === 'fight') art('fightCloud', 1.05);
    else if (key === 'smash') art('splash', 1);
    g.restore();
  }
  // The frog being pulled leans and stretches towards the finger, and settles back when it is let go.
  function leanFrog(dt) {
    var l = V.lean, tx = 0, ty = 0;
    if (drag) {
      if (l.id !== drag.id) { l.id = drag.id; l.x = l.y = 0; }
      var o = V.frogs[drag.id], c = center(o.x, o.y), to = drag.at || (drag.path.length ? center.apply(null, lineHead()) : c);
      var dx = (to[0] - c[0]) / V.cell, dy = (to[1] - c[1]) / V.cell, d = Math.hypot(dx, dy);
      if (d > 0.15) { var m = Math.min(1, (d - 0.15) / 1.6); tx = dx / d * m; ty = dy / d * m; }
    }
    var k = 1 - Math.exp(-dt / (drag ? 55 : 45));
    l.x += (tx - l.x) * k; l.y += (ty - l.y) * k;
  }
  function render(t, dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var painted = D.background(ctx, W, H, V.night, V.theme);
    if (!painted) {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1d7f83'); g.addColorStop(1, '#0c4150');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (V.night > 0) {
        var ng = ctx.createLinearGradient(0, 0, 0, H);
        ng.addColorStop(0, '#1b1f5c'); ng.addColorStop(1, '#090c2c');
        ctx.globalAlpha = V.night; ctx.fillStyle = ng; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
      }
    }
    for (var b = 0; !painted && b < 5; b++) { // slow light patches on the water
      var bx = W * (0.5 + 0.45 * Math.sin(t * 0.07 + b * 1.7)), by = H * (0.5 + 0.42 * Math.cos(t * 0.05 + b * 2.3));
      var bg = ctx.createRadialGradient(bx, by, 0, bx, by, W * 0.45);
      bg.addColorStop(0, 'rgba(160, 240, 230, 0.07)'); bg.addColorStop(1, 'rgba(160, 240, 230, 0)');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    }
    ctx.save();
    if (V.shake > 0.3) { ctx.translate((Math.random() - 0.5) * V.shake, (Math.random() - 0.5) * V.shake); V.shake *= Math.pow(0.001, dt / 1000 * 3); } else V.shake = 0;
    var s = V.cell, x, y, i, c, sp;

    for (y = 0; y < V.h; y++) for (x = 0; x < V.w; x++) {
      var p = V.pads[idx(x, y)]; if (p.s <= 0) continue;
      c = center(x, y);
      if (p.rock) D.rock(ctx, c[0], c[1], s * p.s); else D.pad(ctx, c[0], c[1], s * p.s, p.rot, p.bloom);
      if (p.mud > 0) D.mud(ctx, c[0], c[1], s * p.s, p.mud);
    }
    if (V.night > 0) { ctx.fillStyle = 'rgba(12, 14, 60, ' + (V.theme === null ? 0.3 : FA.ponds[V.theme].dusk) * V.night + ')'; ctx.fillRect(-20, -20, W + 40, H + 40); }

    if (drag) { // the frog under the finger
      var df = V.frogs[drag.id]; c = center(df.x, df.y);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'; ctx.lineWidth = Math.max(2, s * 0.05);
      ctx.beginPath(); ctx.arc(c[0], c[1], s * 0.54, 0, 6.283); ctx.stroke();
    }
    V.ribbons.forEach(function (r) { ribbon(r.pts, r.c, s, r.a); }); // lines just let go of fade away
    if (drag) { followFinger(dt); if (drag.pts.length > 1) ribbon(drag.pts, V.frogs[drag.id].c, s, drag.path.length >= Core.MIN ? 0.95 : 0.7); }
    leanFrog(dt);
    if (V.hint && !busy) { // the hinted line: a glow that runs from pad to pad
      V.hint.t += dt / 1000;
      var hp = V.hint.path, span = hp.length + 3;
      hp.forEach(function (q, n) {
        var k = (V.hint.t * 7 - n) % span; if (k < 0) k += span;
        var qc = center(q[0], q[1]), glow = Math.max(0, 1 - Math.abs(k - 1));
        ctx.globalAlpha = 0.5 + 0.5 * glow; ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = Math.max(2, s * (0.055 + 0.04 * glow));
        ctx.beginPath(); ctx.arc(qc[0], qc[1], s * (0.4 + 0.05 * glow), 0, 6.283); ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    V.rings.forEach(function (r) {
      ctx.globalAlpha = Math.max(0, r.a); ctx.strokeStyle = r.col; ctx.lineWidth = r.w;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 6.283); ctx.stroke();
    });
    ctx.globalAlpha = 1;
    V.beams.forEach(function (bm) {
      c = center(bm.x, bm.y); ctx.globalAlpha = bm.a * 0.75; ctx.fillStyle = '#b9fff4';
      var th = s * 0.3 * (0.4 + 0.6 * bm.a);
      (bm.wide ? [-1, 0, 1] : [0]).forEach(function (o) {
        ctx.fillRect(V.ox, c[1] + o * V.ch - th / 2, V.w * V.cw, th); ctx.fillRect(c[0] + o * V.cw - th / 2, V.oy, th, V.h * V.ch);
      });
      if (bm.diag) { // the boosted dragonfly also flies corner to corner
        ctx.save(); ctx.beginPath(); ctx.rect(V.ox, V.oy, V.w * V.cw, V.h * V.ch); ctx.clip();
        ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = th; ctx.lineCap = 'round';
        var N = V.w + V.h;
        [[1, 1], [1, -1]].forEach(function (d) { ctx.beginPath(); ctx.moveTo(c[0] - d[0] * V.cw * N, c[1] - d[1] * V.ch * N); ctx.lineTo(c[0] + d[0] * V.cw * N, c[1] + d[1] * V.ch * N); ctx.stroke(); });
        ctx.restore();
      }
    });
    ctx.globalAlpha = 1;

    function piece(q, px, py) {
      if (q.kind === 'bug') { D.bug(ctx, q.c, q.gold, px, py, q.ice > 0 ? s * 0.8 : s, t, q.ph); if (q.ice > 0) D.ice(ctx, px, py, s, q.ice); }
      else if (q.kind === 'baby') D.baby(ctx, px, py, s, t, q.ph);
      else if (q.kind === 'sun') D.sun(ctx, px, py, s, q.n, t);
      else if (q.kind === 'bud') D.bud(ctx, px, py, s, q.open, t);
      else {
        if (q.sv) { // a saved bug
          var gl = ctx.createRadialGradient(px, py, s * 0.1, px, py, s * 0.78), k = 0.75 + 0.25 * Math.sin(t * 4);
          gl.addColorStop(0, 'rgba(255, 226, 122, ' + k + ')'); gl.addColorStop(0.6, 'rgba(255, 201, 60, ' + 0.55 * k + ')'); gl.addColorStop(1, 'rgba(255, 201, 60, 0)');
          ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(px, py, s * 0.78, 0, 7); ctx.fill();
        }
        D.item(ctx, q.k, px, py, s, t);
      }
    }
    function drawSprite(q) {
      if (!q || q.a <= 0) return;
      var pc = center(q.x, q.y); ctx.globalAlpha = Math.min(1, q.a);
      var fx = q.flip > 0 && q.flip < 1 ? Math.abs(1 - 2 * q.flip) : 1;
      if (fx !== 1 || q.s !== 1) {
        ctx.save(); ctx.translate(pc[0], pc[1]); ctx.scale(Math.max(0.02, fx * q.s), q.s);
        piece(q, 0, 0);
        ctx.restore();
      } else piece(q, pc[0], pc[1]);
      ctx.globalAlpha = 1;
    }
    for (i = 0; i < V.cells.length; i++) drawSprite(V.cells[i]);
    V.ghosts.forEach(drawSprite);

    V.splashes.forEach(function (f) { D.splash(ctx, f.x, f.y, f.size * f.s, f.a); });

    function dimPond() { if (V.dim > 0) { ctx.fillStyle = 'rgba(3, 6, 28, ' + (0.62 * V.dim) + ')'; ctx.fillRect(-20, -20, W + 40, H + 40); } }
    function backBursts() { V.comics.forEach(function (cm) { if (cm.back) comicBurst(cm); }); }
    var lit = V.lit || [], dimmed = false;
    V.frogs.slice().sort(function (a, b2) { return (lit.indexOf(a.id) >= 0) - (lit.indexOf(b2.id) >= 0) || (a.y + a.z * 2) - (b2.y + b2.z * 2); }).forEach(function (o) {
      if (!dimmed && lit.indexOf(o.id) >= 0) { dimmed = true; dimPond(); backBursts(); } // the frogs in the spotlight are drawn over the dark
      if (!o.a) return;
      if (t > o.nextBlink) { o.blink = 1; o.blinkEnd = t + 0.13; o.nextBlink = t + 2 + Math.random() * 4; }
      if (o.blink && t > o.blinkEnd) o.blink = 0;
      var ln = o.id === V.lean.id ? V.lean : null, lx0 = ln ? ln.x : 0, ly0 = ln ? ln.y : 0;
      c = center(o.x + o.ox + lx0 * 0.16, o.y + (o.oy || 0) + ly0 * 0.16);
      if (drag && drag.meet && drag.meet.ids.indexOf(o.id) > 0) meetGlow(c, s, t); // this frog will join in
      D.frog(ctx, { c: o.c, z: o.z, sx: o.sx * (1 + 0.1 * Math.abs(lx0) - 0.05 * Math.abs(ly0)), sy: o.sy * (1 + 0.11 * Math.abs(ly0) - 0.04 * Math.abs(lx0)) * (1 + 0.02 * Math.sin(t * 2.2 + o.id)), look: o.look, blink: o.blink, mouth: o.mouth, power: o.power, pose: o.pose, flip: o.flip, rot: (o.rot || 0) + lx0 * 0.24, charge: o.charge, ready: o.full ? 0.5 + 0.5 * Math.sin(t * 5 + o.id) : -1 }, c[0], c[1], s);
      if (o.dizzy > 0) for (var dz = 0; dz < 4; dz++) { // seeing stars
        var da = t * 6 + dz * 1.571, front = Math.sin(da) > 0;
        ctx.save(); ctx.translate(c[0] + Math.cos(da) * s * 0.42, c[1] - s * 0.62 + Math.sin(da) * s * 0.13); ctx.globalAlpha = Math.min(1, o.dizzy * 3) * (front ? 1 : 0.6);
        ctx.rotate(t * 4 + dz); burstPath(5, s * 0.13, s * 0.06); ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#072026'; ctx.lineWidth = s * 0.035; ctx.stroke(); ctx.fill(); ctx.restore();
      }
    });
    if (V.crown && V.frogs[V.crown.to].a) {
      var cw = V.crown, fa = V.frogs[cw.from], fb = V.frogs[cw.to], headOf = function (o) { return center(o.x + o.ox, o.y + (o.oy || 0) - o.z * 0.55 - 0.72); }, ha = headOf(fa), hb = headOf(fb);
      D.bigCrown(ctx, ha[0] + (hb[0] - ha[0]) * cw.k, ha[1] + (hb[1] - ha[1]) * cw.k - Math.sin(Math.PI * cw.k) * s * (cw.from === cw.to ? 0 : 1.1), s, t);
    }
    if (!dimmed) { dimPond(); backBursts(); }
    V.clouds.forEach(function (cl) { fightCloud(cl, s); });
    V.hops.forEach(drawSprite);
    V.comics.forEach(function (cm) { if (!cm.back) comicBurst(cm); });

    for (i = V.parts.length - 1; i >= 0; i--) {
      var pt = V.parts[i]; pt.age += dt / 1000;
      if (pt.age >= pt.life) { V.parts.splice(i, 1); continue; }
      pt.x += pt.vx * dt / 1000; pt.y += pt.vy * dt / 1000; pt.vy += s * 9 * dt / 1000; pt.vx *= 0.96;
      ctx.globalAlpha = 1 - pt.age / pt.life; ctx.fillStyle = pt.col;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    V.orbs.forEach(function (o) {
      if (o.crown) { D.goldBug(ctx, o.x, o.y, o.r); return; }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'; ctx.beginPath(); ctx.arc(o.x, o.y, o.r * 1.9, 0, 6.283); ctx.fill();
      ctx.fillStyle = o.col; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 6.283); ctx.fill();
    });
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    V.floats.forEach(function (f) {
      ctx.globalAlpha = Math.max(0, f.a); ctx.font = '700 ' + Math.round(f.size * f.s) + 'px Fredoka, "Baloo 2", sans-serif';
      ctx.lineWidth = Math.max(2, f.size * 0.18); ctx.strokeStyle = 'rgba(7, 32, 38, 0.8)'; ctx.lineJoin = 'round';
      ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.col; ctx.fillText(f.text, f.x, f.y);
    });
    ctx.globalAlpha = 1;

    if (V.hint && V.hint.demo && !busy && !drag) { // the lesson: a finger traces the line, leaving its ribbon behind
      var th = V.frogs[V.hint.f], pts = [[th.x, th.y]].concat(V.hint.path), legs = pts.length - 1;
      var run = (V.hint.t * 3.2) % (legs + 2.2), upto = Math.min(legs, Math.max(0, run - 0.6)), seg = Math.min(legs - 1, Math.floor(upto)), fr = upto - seg;
      var fx = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * fr, fy = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * fr, fc2 = center(fx, fy);
      var fade = run > legs + 1.4 ? Math.max(0, 1 - (run - legs - 1.4) / 0.8) : 1;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = 0.8 * fade;
      ctx.beginPath(); c = center(th.x, th.y); ctx.moveTo(c[0], c[1]);
      for (i = 1; i <= seg; i++) { c = center(pts[i][0], pts[i][1]); ctx.lineTo(c[0], c[1]); }
      ctx.lineTo(fc2[0], fc2[1]);
      ctx.strokeStyle = COL[th.c].main; ctx.lineWidth = s * 0.2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'; ctx.lineWidth = s * 0.05; ctx.stroke();
      var press = run < 0.6 ? run / 0.6 : 1; // the finger comes down on the frog first
      ctx.globalAlpha = fade * (0.35 + 0.6 * press);
      ctx.fillStyle = 'rgba(7, 32, 38, 0.35)'; ctx.beginPath(); ctx.arc(fc2[0] + s * 0.04, fc2[1] + s * 0.07, s * (0.3 - 0.06 * press), 0, 6.283); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#072026'; ctx.lineWidth = Math.max(2, s * 0.04);
      ctx.beginPath(); ctx.arc(fc2[0], fc2[1], s * (0.3 - 0.06 * press), 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (V.hint && !V.hint.demo && !busy && !drag) { // one glowing arrow for the first step
      var ho = V.frogs[V.hint.f], dv = [V.hint.path[0][0] - ho.x, V.hint.path[0][1] - ho.y], off = 0.62 + 0.12 * Math.sin(V.hint.t * 6);
      c = center(ho.x + dv[0] * off, ho.y + dv[1] * off);
      ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(Math.atan2(dv[1], dv[0]));
      ctx.shadowColor = '#ffc93c'; ctx.shadowBlur = s * 0.3;
      ctx.fillStyle = '#ffc93c'; ctx.strokeStyle = '#072026'; ctx.lineWidth = Math.max(2, s * 0.05); ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.12); ctx.lineTo(s * 0.05, -s * 0.12); ctx.lineTo(s * 0.05, -s * 0.28); ctx.lineTo(s * 0.4, 0);
      ctx.lineTo(s * 0.05, s * 0.28); ctx.lineTo(s * 0.05, s * 0.12); ctx.lineTo(-s * 0.3, s * 0.12); ctx.closePath();
      ctx.fill(); ctx.shadowBlur = 0; ctx.stroke(); ctx.restore();
    }
    if (drag && drag.meet) { // and a small badge shows what they will do
      var mf = V.frogs[drag.meet.ids[1]], mc = center(mf.x, mf.y), side = mf.x >= V.w - 1 ? -1 : 1;
      moveBadge(ctx, drag.meet.key, mc[0] + side * s * 0.5, mc[1] - s * 0.55, s * (0.36 + 0.02 * Math.sin(t * 8)));
    }
    if (drag && drag.path.length) { // how long the line is, and what a line that long adds
      var dn = drag.path.length, dh = drag.path[dn - 1], dc = center(dh[0], dh[1]), plus = 0;
      if (S.goal !== 'glow' && !(S.eat && !S.eat[V.frogs[drag.id].c])) for (i = 0; i < Core.BITES.length; i++) if (dn >= Core.BITES[i][0]) plus = Core.BITES[i][1];
      var label = dn + (plus ? '  +' + plus : ''), fs = s * (dn >= Core.MIN ? 0.42 : 0.34);
      ctx.font = '700 ' + Math.round(fs) + 'px Fredoka, "Baloo 2", sans-serif';
      var half = ctx.measureText(label).width / 2 + 4, lx, ly;
      if (!drag.tag) drag.tag = [dc[0], dc[1]]; // the count glides along with the line
      var tk = 1 - Math.exp(-dt / 45); drag.tag[0] += (dc[0] - drag.tag[0]) * tk; drag.tag[1] += (dc[1] - drag.tag[1]) * tk;
      lx = Math.max(half, Math.min(W - half, drag.tag[0])); ly = Math.max(fs * 0.7, drag.tag[1] - s * 0.92);
      ctx.lineWidth = Math.max(2, fs * 0.2); ctx.strokeStyle = 'rgba(7, 32, 38, 0.85)'; ctx.lineJoin = 'round';
      ctx.strokeText(label, lx, ly); ctx.fillStyle = dn >= Core.MIN ? '#ffc93c' : '#ffffff'; ctx.fillText(label, lx, ly);
    }
    if (V.note) {
      var co = V.note, size = s * 0.42 * co.s;
      ctx.font = '700 ' + Math.round(size) + 'px Fredoka, "Baloo 2", sans-serif'; ctx.globalAlpha = Math.max(0, co.a);
      ctx.lineWidth = size * 0.2; ctx.strokeStyle = '#072026'; ctx.lineJoin = 'round';
      ctx.strokeText(co.text, W / 2, Math.max(size, V.oy - s * 0.35)); ctx.fillStyle = '#ffc93c'; ctx.fillText(co.text, W / 2, Math.max(size, V.oy - s * 0.35));
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (V.flash > 0) { ctx.fillStyle = 'rgba(255, 255, 255, ' + V.flash + ')'; ctx.fillRect(0, 0, W, H); }
    V.fireflies.forEach(function (f) {
      f.y -= f.sp * dt / 1000; if (f.y < -0.05) f.y = 1.05;
      var fx2 = (f.x + 0.03 * Math.sin(t * 0.8 + f.ph)) * W, fy = f.y * H, glow = (0.5 + 0.5 * Math.sin(t * 3 + f.ph)) * V.night;
      ctx.fillStyle = 'rgba(255, 230, 120, ' + (0.25 * glow) + ')'; ctx.beginPath(); ctx.arc(fx2, fy, 7, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(255, 244, 190, ' + glow + ')'; ctx.beginPath(); ctx.arc(fx2, fy, 2.2, 0, 6.283); ctx.fill();
    });
  }

  var lastT = 0;
  // The clock of a timed pond. It stops for the explanation cards, the settings menu and a hidden tab.
  function tickClock(dt) {
    if (V && V.daily === 'race' && S && !$('game').hidden) { window.FrogDaily.tick(V, S, timeUp); return; } // DAILY: real time, never paused
    if (!V || !V.timed || !V.clockOn || !S || S.over || $('game').hidden || !$('intro').hidden || !$('menu').hidden || !$('movesPanel').hidden || !$('helpPanel').hidden || document.hidden || V.hold || V.pick || document.querySelector('.dy-ask')) return; // V.pick: a saved bug is being chosen (BUGS)
    var was = Math.ceil(V.timeLeft);
    V.timeLeft = Math.max(0, V.timeLeft - dt / 1000);
    var now = Math.ceil(V.timeLeft);
    if (now !== was) showTime(now);
    if (V.timeLeft <= 0) timeUp();
  }
  function showTime(sec) {
    $('movesNum').textContent = sec;
    var m = $('moves'); m.classList.toggle('low', sec <= 10);
    if (sec <= 10 && sec > 0) { m.classList.remove('tick'); void m.offsetWidth; m.classList.add('tick'); Snd.sfx.tick(10 - sec); }
  }
  function timeUp() {
    if (S.over) return;
    if (window.FrogLives && !L.daily) window.FrogLives.fail(levelIndex, V); // LIVES
    S.over = 'lose'; S.timeUp = true; V.outOfTime = true; endLine(false); held = null;
    big(1);
    if (!busy) { busy = true; wait(700).then(loseFlow); } // otherwise the move that is playing ends first, then loseFlow
  }
  function frame(now) {
    var dt = Math.min(50, now - lastT || 16); lastT = now;
    stepClock(dt); settle(dt); idle(dt); glide(dt); tickClock(dt);
    if (V && !$('game').hidden) render(now / 1000, dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- input ----------
  function pointer(e) { var r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function frogNear(p) {
    var best = null, bd = V.cell * 0.72;
    V.frogs.forEach(function (o) { var c = center(o.x, o.y), d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (d < bd) { bd = d; best = o; } });
    return best;
  }
  stage.addEventListener('pointerdown', function (e) {
    Snd.start();
    if (V && V.party && S) { V.party = 2; A.scale = Math.max(A.scale, 2); return; } // a tap hurries the party along
    if (!S || S.over || drag || held) return;
    var p = pointer(e);
    if (V.pick) { window.FrogBugs.shut(); return; } // BUGS
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
    if (busy) { held = { pts: [p], up: false }; rush(); return; } // the last move hurries to its end, then this line starts
    var o = frogNear(p);
    if (o) beginLine(o, p);
  });
  stage.addEventListener('pointermove', function (e) {
    var all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    if (!all.length) all = [e];
    if (held && !held.up) { all.forEach(function (q) { if (held.pts.length < 900) held.pts.push(pointer(q)); }); return; }
    if (drag) all.forEach(function (q) { trace(pointer(q)); });
  });
  // A tap on a frog, not a line: it answers with a croak.
  function tapFrog(o) {
    if (busy) return;
    calm(o); Snd.sfx.croak(o.c); jump(o, o.x, o.y, 220, 0.25);
  }
  stage.addEventListener('pointerup', function () {
    if (held) { held.up = true; return; }
    endLine(true);
  });
  stage.addEventListener('pointercancel', function () { held = null; endLine(false); });
  // Keys: 1 to 4 pick a frog, the arrows draw its line, Enter sends it, Escape drops it.
  window.addEventListener('keydown', function (e) {
    if ($('game').hidden || !V || !S || S.over || busy) return;
    var d = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }[e.key], n = '1234'.indexOf(e.key);
    if (n >= 0 && n < V.frogs.length) { Snd.start(); endLine(false); beginLine(V.frogs[n]); return; }
    if (!drag) return;
    if (d !== undefined) { e.preventDefault(); var h = lineHead(); extendLine(h[0] + Core.DIRS[d][0], h[1] + Core.DIRS[d][1]); return; }
    if (e.key === 'Enter' || e.key === ' ') { if (!drag.path.length) return; e.preventDefault(); endLine(true); return; }
    if (e.key === 'Escape') endLine(false);
  });

  // ---------- buttons ----------
  function press(id, fn) { $(id).addEventListener('click', function () { Snd.start(); Snd.sfx.tap(); fn(); }); }
  press('btnHint', showHint);
  press('btnRestart', function () { if (V && V.daily) { var kind = V.daily; window.FrogDaily.sure(function () { window.FrogDaily.again(kind); }); } else giveUp(function () { if (window.FrogLives && !window.FrogLives.may(levelIndex)) showMap(-1); startLevel(levelIndex); }); }); // DAILY
  function giveUp(go) { if (window.FrogLives && !(V && V.daily)) window.FrogLives.sure(levelIndex, S, V, go); else go(); } // LIVES
  // Shuffle: the shapes trade pads so every frog has something to draw. Costs no move.
  function setShuffles(n) { $('shufN').textContent = n; $('btnShuffle').classList.toggle('empty', !(n > 0)); }
  $('btnShuffle').addEventListener('click', function () {
    Snd.start();
    if (!S || S.over || busy || drag || !$('intro').hidden) return;
    if (V.pick) window.FrogBugs.shut(); // BUGS
    var ev = Core.reshuffle(S);
    if (!ev) { Snd.sfx.bonk(); var b = $('btnShuffle'); b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); return; }
    Snd.sfx.tap(); menu(false); setShuffles(S.shuffles);
    act(ev);
  });
  function menu(open) { if (open && V && V.pick) window.FrogBugs.shut();  $('menu').hidden = !open; $('btnMenu').setAttribute('aria-expanded', String(open)); }
  press('btnMenu', function () { menu($('menu').hidden); });
  $('btnHint').addEventListener('click', function () { menu(false); });
  $('btnRestart').addEventListener('click', function () { menu(false); });
  stage.addEventListener('pointerdown', function () { menu(false); });
  // The list of team moves, built the first time it is opened.
  press('btnMoves', function () {
    menu(false);
    var box = $('movesList');
    if (!box.children.length) Object.keys(Core.DUOS).concat(['fight', 'smash']).forEach(function (k) {
      var d = Core.DUOS[k] || (k === 'fight' ? ['fight', 'Frog Fight', 'Any 3 Frogs'] : ['smash', 'Pond Smash', 'All 4 Frogs']), li = document.createElement('li'), cv = document.createElement('canvas');
      cv.width = cv.height = 96; moveBadge(cv.getContext('2d'), d[0], 48, 48, 40);
      (Core.DUOS[k] ? k.split('-') : []).forEach(function (c) { var im = document.createElement('img'); im.alt = ['Chef', 'Rockstar', 'King', 'Explorer'][c]; im.src = D.frogFace(+c); li.appendChild(im); });
      li.appendChild(cv); var tx = document.createElement('div'); tx.innerHTML = '<b>' + d[1] + '</b><span>' + d[2] + '</span>'; li.appendChild(tx); box.appendChild(li);
    });
    $('movesPanel').hidden = false;
  });
  // The ? button: what every bug does, the ones on this pond first. The words are the ones of the cards (INTRO_TEXT).
  function helpIcon(k) {
    var im = document.createElement('img'); im.alt = '';
    if (k === 'rock' || k === 'ice' || k === 'ice2') {
      var cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = cv.height = 96;
      if (k === 'rock') D.rock(x, 48, 48, 92); else { D.bug(x, 0, false, 48, 48, 66, 0, 0); D.ice(x, 48, 48, 88, k === 'ice' ? 1 : 2); }
      return cv;
    }
    im.src = k === 'lives' ? window.FrogLives.icon : k === 'sun' || k === 'crown' ? D.art(k) + VQ : PICKUPS[k] ? D.itemIcon(k, 96) : k === 'gold' ? D.crownIcon(96) : k === 'ring' ? D.frogFace(2) : k === 'team' ? D.frogFace(1) : k === 'mix' || k === 'saved' ? D.itemIcon(k === 'mix' ? 'rainbow' : 'bomb', 96) : k === 'quick' ? 'assets/jar.webp' + VQ : k === 'gift' ? 'assets/lotus.webp' + VQ : D.goalIcon({ mud: 'mud', baby: 'rescue', bud: 'lotus' }[k], 96);
    return im;
  }
  press('btnHelp', function () {
    if (!V || !S || !$('intro').hidden) return;
    menu(false);
    var box = $('helpList'), news = V.news || {}; box.textContent = '';
    function part(title, keys) {
      if (!keys.length) return;
      var h = document.createElement('li'); h.className = 'head'; h.textContent = title; box.appendChild(h);
      keys.forEach(function (k) {
        var li = document.createElement('li'), tx = document.createElement('div'), b = document.createElement('b'), sp = document.createElement('span');
        b.textContent = INTRO_TEXT[k][0]; sp.textContent = INTRO_TEXT[k][1]; tx.appendChild(b); tx.appendChild(sp);
        if (news[k] && !seen(k)) li.className = 'new';
        li.appendChild(helpIcon(k)); li.appendChild(tx); box.appendChild(li);
      });
    }
    function here(k) { return !!news[k]; }
    function away(k) { return !news[k]; }
    part('On this pond', BUGS.concat(PIECES).filter(here));
    part('Other bugs', BUGS.filter(away));
    part('Good to know', MORE);
    save.seen = save.seen || {}; Object.keys(news).concat(MORE).forEach(function (k) { save.seen[k] = 1; }); store();
    $('btnHelp').classList.remove('new');
    $('helpPanel').hidden = false; box.scrollTop = 0;
  });
  $('helpPanel').addEventListener('pointerdown', function (e) { e.stopPropagation(); if (e.target === $('helpPanel')) $('helpPanel').hidden = true; });
  press('btnHelpClose', function () { $('helpPanel').hidden = true; });
  $('movesPanel').addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  press('btnMovesClose', function () { $('movesPanel').hidden = true; });
  press('btnMap', function () { $('movesPanel').hidden = true; $('helpPanel').hidden = true; menu(false); if (V && V.banked && S && $('result').hidden && !$('game').hidden) { skipParty(); return; } if (V && V.daily) window.FrogDaily.sure(function () { leave(); window.FrogDaily.leave(); }); else giveUp(function () { showMap(-1); }); }); // DAILY
  press('btnToMap', function () { showMap(-1); });
  press('btnAgain', function () { startLevel(levelIndex); });
  press('btnNext', function () { showMap(levelIndex + 1); });
  press('btnSound', function () { save.sound = !save.sound; applyToggles(); store(); });
  press('btnMusic', function () { save.music = !save.music; applyToggles(); store(); });
  press('btnVoice', function () { save.voice = !save.voice; applyToggles(); store(); });
  function applyToggles() {
    $('btnSound').setAttribute('aria-pressed', String(save.sound)); $('btnMusic').setAttribute('aria-pressed', String(save.music));
    $('btnVoice').setAttribute('aria-pressed', String(save.voice));
    Snd.setSound(save.sound); Snd.setMusic(save.music); Snd.setVoice(save.voice);
  }
  applyToggles();

  // ---------- river map ----------
  // The map is a stretch of river bigger than the screen. Drag it with a finger (or
  // the mouse, or scroll) to look around, and tap a pond to play it.
  var MAP = D.art('map'), STOPS = FA.mapStops || [];
  var nodePos = [], world = { w: 0, h: 0, x: 0 }, cam = { x: 0, y: 0, vx: 0, vy: 0 }, mapDrag = null, mapMoved = false;
  var mapView = $('mapView'), river = $('river');
  // The map is one tall column: the islands stack upward, one screen wide each, and it scrolls up and down only.
  function viewTop() { return $('mapHead').offsetHeight; }       // the logo bar covers the top of the view
  function viewBottom() { return $('mapFoot').offsetHeight; }    // the play bar covers the bottom
  function camLo() { return -viewTop() + 10; }
  function camHi() { return Math.max(camLo(), world.h - mapView.clientHeight + viewBottom() - 10); }
  function camApply() { // held inside the ends of the river
    cam.x = 0; cam.y = Math.max(camLo(), Math.min(camHi(), cam.y)); camPlace();
  }
  // An island's picture is large and has 25 buttons on it, so only those within a screen or so of the view are kept.
  var mapIsles = [];
  function islesNear() {
    var h = mapView.clientHeight || 600;
    mapIsles.forEach(function (isl) {
      if (!isl.img) return;
      var near = isl.top < cam.y + h * 2.2 && isl.top + isl.h > cam.y - h * 1.2;
      if (near && !isl.on) { isl.on = true; isl.img.src = isl.pic; isl.nodes.forEach(function (b) { b.style.display = ''; }); } else if (!near && isl.on && (isl.top > cam.y + h * 6 || isl.top + isl.h < cam.y - h * 5)) { isl.on = false; isl.img.removeAttribute('src'); isl.nodes.forEach(function (b) { b.style.display = 'none'; }); }
    });
  }
  function camPlace() { // may sit a little past an end while it stretches and springs back
    river.style.transform = 'translate3d(' + world.x + 'px,' + (-cam.y) + 'px,0)';
    waterPlace(); islesNear();
  }
  // Past an end the map stretches less and less the further it is pulled, like a rubber band.
  function band(y) {
    var lo = camLo(), hi = camHi(), d = mapView.clientHeight || 600;
    var pull = function (o) { return d * 0.45 * (1 - 1 / (o * 0.55 / (d * 0.45) + 1)); };
    return y < lo ? lo - pull(lo - y) : y > hi ? hi + pull(y - hi) : y;
  }
  // The water: a picture that repeats, lying under the islands. It moves with the map and keeps flowing
  // slowly on its own, with a second layer of light glinting across it. assets.js water / waterShine
  // replace the pictures; waterTile is the size of one repeat on screen.
  var water = $('water'), flow = { t: 0 };
  var WT = FA.waterTile || 256, WS = Math.round(WT * 1.5);
  (function () {
    var v = window.FROG_VERSION ? '?v=' + window.FROG_VERSION : '';
    var w1 = water.children[0], w2 = water.children[1];
    w1.style.backgroundImage = 'url(' + (FA.water ? FA.water + v : 'assets/water.webp' + v) + ')'; w1.style.backgroundSize = WT + 'px ' + WT + 'px';
    w2.style.backgroundImage = 'url(' + (FA.waterShine ? FA.waterShine + v : 'assets/water-shine.webp' + v) + ')';
    if (FA.waterShine) water.classList.add('art'); w2.style.backgroundSize = WS + 'px ' + WS + 'px';
    w1.style.setProperty('--t', WT + 'px'); w2.style.setProperty('--t', WS + 'px');
  })();
  function wrap(a, t) { return ((a % t) + t) % t - t; }
  function waterPlace() {
    var t = flow.t, y = -cam.y;
    water.children[0].style.transform = 'translate3d(' + wrap(world.x + t * 0.004, WT) + 'px,' + wrap(y + t * 0.011, WT) + 'px,0)';
    water.children[1].style.transform = 'translate3d(' + wrap(world.x - t * 0.009, WS) + 'px,' + wrap(y + t * 0.02, WS) + 'px,0)';
  }
  function camOn(i) { var free = mapView.clientHeight - viewTop() - viewBottom(); return { x: 0, y: nodePos[i][1] - viewTop() - free * 0.55 }; }
  function deco(cls, x, y, size, src) {
    var el = document.createElement(src ? 'img' : 'div');
    el.className = 'deco ' + cls; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = el.style.height = size + 'px';
    if (src) { el.src = src; el.alt = ''; el.draggable = false; }
    river.appendChild(el);
    return el;
  }
  // Each island: a picture, its shape (width / height) and where its ponds sit, as [across, down] shares of
  // the picture, from the first pond to the last. assets.js islands lists them in order; without it the one
  // map picture repeats with mapStops.
  // The islands, from the first pond up: one long island for each part of PER ponds.
  function islandAt(first) {
    var list = FA.islands || [], it = list.length ? list[themeOf(first) % list.length] : null, left = PER - first % PER;
    if (it) return { pic: it.pic + VQ, shape: it.shape, stops: it.stops, stones: !!it.stones, cut: true, first: first, count: Math.min(it.stops.length, left) };
    return { pic: MAP, shape: FA.mapShape || 0.55, stops: STOPS.length ? STOPS : [[0.3, 0.85], [0.7, 0.68], [0.3, 0.5], [0.7, 0.32], [0.35, 0.15]], first: first, count: 5 };
  }
  var FINAL = 'Final Challenge'; // the last pond of every part of the map (L.tough), the one hard pond that is announced
  var CHAPTERS = ['Lily Shallows', 'Muddy Marsh', 'Frosty Pond', 'Lotus Garden', 'Frog King\u2019s Temple', 'Autumn Harvest', 'Mushroom Hollow', 'Rosy Glacier', 'Dragon Lanterns', 'Blossom Garden', 'Ember Swamp', 'Royal Palace'];
  // The pond Resume and the map point to: the last one played, or the one after it once that is won (save.at, set in
  // startLevel and bankWin). A save from before version 34 has no such note: then it is the first pond not won yet, never
  // just the last one open, because some phones have all ponds open.
  function resumeAt() {
    var n = Core.LEVELS.length, open = Math.min(save.unlocked, n), j = 0;
    if (save.at >= 0 && save.at < open) return save.at;
    while (j < open - 1 && save.stars[j]) j++;
    return j;
  }
  function starsIn(from, to) { var g = 0; for (var j = from; j < to; j++) g += save.stars[j] || 0; return g; }
  function buildMap() {
    var n = Core.LEVELS.length, vw = mapView.clientWidth || 360, i, k;
    var iw = Math.min(vw, 520), gap = Math.round(iw * 0.16), islands = [], placed = 0;
    for (k = 0; placed < n; k++) { var isl = islandAt(placed); isl.count = Math.min(isl.count, n - placed); placed += isl.count; isl.h = iw / isl.shape; islands.push(isl); }
    // the first island is at the bottom, the last at the top
    var y = 40; for (k = islands.length - 1; k >= 0; k--) { islands[k].top = y; y += islands[k].h + gap; }
    world.w = iw; world.h = y + 30; world.x = Math.round((vw - iw) / 2);
    river.textContent = ''; river.style.width = iw + 'px'; river.style.height = world.h + 'px';
    river.classList.add('art'); mapIsles = islands;
    nodePos = []; var onStone = [];
    islands.forEach(function (isl) { for (k = 0; k < isl.count; k++) onStone.push(isl.stones), nodePos.push([iw * isl.stops[k][0], isl.top + isl.h * isl.stops[k][1]]); });
    var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    var padPic = D.art('pad'), lotusPic = D.art('lotus');
    islands.forEach(function (isl, k) {
      if (isl.pic) {
        var im = document.createElement('img');
        im.className = 'island' + (isl.cut ? ' cut' : ''); im.alt = ''; isl.img = im; im.draggable = false;
        im.style.left = '0px'; im.style.top = isl.top + 'px'; im.style.width = iw + 'px'; im.style.height = isl.h + 'px';
        river.appendChild(im);
      }
      // a few lily pads and ripples in the water between islands
      var wy = isl.top + isl.h, wh = gap;
      for (var d = 0; d < 4 && k > 0; d++) {
        var dx = rnd() * iw, dy = wy + rnd() * wh;
        if (rnd() < 0.5) deco('ripple', dx, dy, 30 + rnd() * 30);
        else if (padPic) deco('leaf', dx, dy, 22 + rnd() * 18, rnd() < 0.8 ? padPic : lotusPic).style.transform = 'translate(-50%, -50%) rotate(' + Math.round(rnd() * 360) + 'deg)';
      }
      var a = nodePos[isl.first + isl.count - 1], b = nodePos[isl.first + isl.count];
      if (a && b && padPic) { // stepping pads across the water up to the next island
        for (var q = 1; q <= 4; q++) { var u = q / 5; deco('leaf step', a[0] + (b[0] - a[0]) * u + Math.sin(u * Math.PI) * iw * 0.12, a[1] + (b[1] - a[1]) * u, 28, padPic); }
      }
      // the chapter sign: every PER ponds a new part of the river, with its stars
      var ch = Math.floor(isl.first / PER);
      if (isl.first % PER === 0) {
        var last = Math.min(n, (ch + 1) * PER), sign = document.createElement('div');
        sign.className = 'chapter'; sign.style.top = (isl.top + isl.h + gap * 0.5) + 'px';
        sign.innerHTML = '<b></b><span><img alt="" src="' + (STAR || '') + '"><i></i></span>';
        sign.querySelector('b').textContent = CHAPTERS[ch] || ('Ponds ' + (ch * PER + 1) + '\u2013' + last);
        sign.querySelector('i').textContent = starsIn(ch * PER, last) + ' / ' + (last - ch * PER) * 3;
        river.appendChild(sign);
      }
    });
    var current = resumeAt();
    Core.LEVELS.forEach(function (lv, j) {
      var bt = document.createElement('button'), open = j < save.unlocked, got = save.stars[j] || 0;
      bt.type = 'button';
      bt.className = 'node' + (open ? '' : ' locked') + (j === current ? ' current' : '') + (lv.time ? ' timed' : '') + (lv.tough ? ' final' : '') + (onStone[j] ? ' stone' + (nodePos[j][0] < iw * 0.5 ? ' flip' : '') : '');
      bt.style.left = nodePos[j][0] + 'px'; bt.style.top = nodePos[j][1] + 'px';
      bt.setAttribute('aria-label', 'Pond ' + (j + 1) + ', ' + (lv.tough ? FINAL + ', ' : '') + lv.name + (open ? '' : ', locked'));
      bt.innerHTML = '<span class="pad">' + (j + 1) + '</span><span class="stars">' + starRow(got) + '</span><span class="name"></span>';
      bt.querySelector('.name').textContent = (lv.time ? '\u23F1 ' : '') + lv.name;
      if (lv.tough) {
        var tag = document.createElement('span'), top = document.createElement('img'); tag.className = 'finalTag'; tag.textContent = FINAL; bt.appendChild(tag);
        top.className = 'finalCrown'; top.alt = ''; top.draggable = false; top.src = 'assets/crown.webp' + VQ; bt.appendChild(top);
      }
      if (save.gold[j]) { var cr = document.createElement('img'); cr.className = 'crownBadge'; cr.alt = 'Golden Feast'; cr.src = D.crownIcon(30); bt.appendChild(cr); }
      if (open) bt.addEventListener('click', function () { Snd.start(); Snd.sfx.tap(); startLevel(j); });
      else bt.disabled = true;
      bt.addEventListener('focus', function () { // reached with the keyboard: bring it into view
        if (!bt.matches(':focus-visible')) return;
        var t = camOn(j); cam.y = t.y; cam.vx = cam.vy = 0; camApply();
      });
      river.appendChild(bt); bt.style.display = 'none';
      islands.forEach(function (isl) { if (j >= isl.first && j < isl.first + isl.count) (isl.nodes = isl.nodes || []).push(bt); });
    });
    // the bars over the map: stars for the whole river, and a big button for the next pond
    $('mapStars').textContent = starsIn(0, n) + ' / ' + n * 3;
    $('btnPlay').textContent = Core.LEVELS[current].tough ? 'Play ' + FINAL : 'Play pond ' + (current + 1);
    $('btnPlay').onclick = function () { Snd.start(); Snd.sfx.tap(); startLevel(current); };
    var mk = document.createElement('div'); mk.id = 'marker'; if (onStone[current]) mk.className = 'stone';
    var mi = document.createElement('img'); mi.alt = ''; mi.draggable = false; mi.src = D.frogIcon(0, 64); mk.appendChild(mi);
    river.appendChild(mk);
    return mk;
  }
  // travelTo: the pond to hop to and then start, or -1 to just show the map
  function showMap(travelTo) {
    if (window.FrogLog) window.FrogLog.away(); // LOG
    resetClock(); busy = true; S = null;
    $('game').hidden = true; $('title').hidden = true; $('map').hidden = false;
    var mk = buildMap(), n = Core.LEVELS.length;
    var at = travelTo > 0 ? travelTo - 1 : resumeAt(), t0 = camOn(at);
    mk.style.left = nodePos[at][0] + 'px'; mk.style.top = nodePos[at][1] + 'px';
    cam.y = t0.y; cam.vx = cam.vy = 0; camApply();
    if (travelTo > 0 && travelTo < n) {
      wait(350).then(function () {
        var t1 = camOn(travelTo);
        mk.classList.add('hop'); Snd.sfx.leap(4);
        mk.style.left = nodePos[travelTo][0] + 'px'; mk.style.top = nodePos[travelTo][1] + 'px';
        tw(cam, { y: t1.y }, 750, ease.io, camApply); // the view follows the frog
        return wait(700);
      }).then(function () { Snd.sfx.land(); return wait(550); }).then(function () { if (!$('map').hidden) startLevel(travelTo); });
    }
  }
  // Dragging the map. A press that moves more than a few pixels is a drag, not a tap on a pond.
  mapView.addEventListener('pointerdown', function (e) {
    Snd.start();
    A.tweens = A.tweens.filter(function (w) { return w.o !== cam; }); // taking hold stops the view where it is
    mapDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, lx: e.clientX, ly: e.clientY, t: performance.now(), trail: [] };
    mapMoved = false; cam.vx = cam.vy = 0; cam.wt = null;
  });
  window.addEventListener('pointermove', function (e) {
    if (!mapDrag || e.pointerId !== mapDrag.id) return;
    var dx = e.clientX - mapDrag.x, dy = e.clientY - mapDrag.y;
    if (!mapMoved && Math.hypot(dx, dy) < 8) return;
    if (!mapMoved) { mapDrag.y = e.clientY; mapDrag.cy = cam.y; dy = 0; } // no jump when the drag begins
    mapMoved = true; mapView.classList.add('dragging');
    var now = performance.now(), tr = mapDrag.trail;
    tr.push([now, e.clientY]); while (tr.length > 2 && now - tr[0][0] > 100) tr.shift();
    mapDrag.t = now;
    cam.vx = 0; cam.y = band(mapDrag.cy - dy); camPlace();
  });
  function mapRelease(e) {
    if (!mapDrag || e.pointerId !== mapDrag.id) return;
    var tr = mapDrag.trail, now = performance.now();
    cam.vx = cam.vy = 0;
    if (mapMoved && tr.length > 1 && now - mapDrag.t < 80) { // a flick: keep its speed (px a ms), within reason
      var a = tr[0], b = tr[tr.length - 1];
      cam.vy = Math.max(-3.2, Math.min(3.2, (a[1] - b[1]) / Math.max(16, b[0] - a[0])));
    }
    mapDrag = null; mapView.classList.remove('dragging');
  }
  var logoBack = 0;
  window.addEventListener('pointerup', mapRelease);
  window.addEventListener('pointercancel', mapRelease);
  mapView.addEventListener('click', function (e) { if (mapMoved) { mapMoved = false; e.stopPropagation(); e.preventDefault(); } }, true);
  mapView.addEventListener('wheel', function (e) { // a mouse wheel or trackpad eases there instead of jumping
    e.preventDefault(); cam.vx = cam.vy = 0;
    var step = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    cam.wt = Math.max(camLo(), Math.min(camHi(), (cam.wt == null ? cam.y : cam.wt) + step));
  }, { passive: false });
  function glide(dt) { // after a flick the map slides on and slows down; past an end it springs back
    if ($('map').hidden) return;
    flow.t += dt;
    if (mapDrag) { waterPlace(); return; }
    var lo = camLo(), hi = camHi(), k = dt / 16.7;
    if (cam.wt != null) {
      cam.y += (cam.wt - cam.y) * (1 - Math.pow(0.8, k));
      if (Math.abs(cam.wt - cam.y) < 0.5) { cam.y = cam.wt; cam.wt = null; }
    } else if (cam.vy) {
      cam.y += cam.vy * dt;
      cam.vy *= Math.pow(cam.y < lo || cam.y > hi ? 0.75 : 0.9965, dt); // much harder to slide past an end
      if (Math.abs(cam.vy) < 0.01) cam.vy = 0;
    }
    if (!cam.vy || cam.y < lo - 1 || cam.y > hi + 1) { // spring back inside the ends
      var edge = cam.y < lo ? lo : cam.y > hi ? hi : cam.y;
      if (edge !== cam.y && Math.abs(cam.vy) < 0.3) { cam.y += (edge - cam.y) * (1 - Math.pow(0.82, k)); if (Math.abs(edge - cam.y) < 0.5) cam.y = edge; }
    }
    camPlace();
  }
  function fitScreen() {
    var root = document.documentElement, vv = window.visualViewport;
    var tall = Math.round(vv ? vv.height : window.innerHeight);
    var probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top, 0px);visibility:hidden';
    document.body.appendChild(probe);
    var top = probe.offsetHeight; probe.remove();
    var home = window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
    var apple = /iPhone|iPad|iPod/.test(navigator.userAgent);
    if (home && !top && apple) { root.style.setProperty('--sat', '50px'); root.style.setProperty('--sab', '30px'); }
    // As a home screen app an iPhone reports a window one status bar shorter than the screen it
    // really draws on, which left a bare strip at the bottom. The screen's own size is the truth there.
    if (home && apple && window.screen) {
      var upright = window.innerHeight >= window.innerWidth, full = upright ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
      if (full > tall && full - tall < 140) tall = full;
    }
    root.style.setProperty('--vh', tall + 'px');
  }
  fitScreen();
  window.addEventListener('resize', function () { fitScreen(); if (!$('map').hidden) showMap(-1); else layout(); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fitScreen);
  window.addEventListener('orientationchange', function () { setTimeout(fitScreen, 300); });

  // ---------- the first screen ----------
  // The painted pond with the logo, the four frogs bobbing on lily pads, and buttons to play or see the map.
  function showTitle() {
    if (window.FrogLog) window.FrogLog.away(); // LOG
    resetClock(); busy = true; S = null;
    $('game').hidden = true; $('map').hidden = true; $('title').hidden = false;
    var n = Core.LEVELS.length;
    $('titlePlayWord').textContent = save.unlocked > 1 || save.at >= 0 ? 'Resume' : 'Play'; // nothing to resume on a first visit
    $('titlePlayPond').textContent = 'Pond ' + (resumeAt() + 1);
    $('titleStars').textContent = starsIn(0, n) + ' / ' + n * 3;
  }
  (function () {
    // Each frog has a trick of its own when touched. The moving parts are in style.css (.title-frog.act); each trick here
    // plays its sounds and gives back how long it lasts, in ms.
    var EXTRA = {
      explorer: '<img class="pose" alt="" draggable="false" src="assets/explorer-power.webp' + VQ + '">',
      king: '<img class="wink" alt="" draggable="false" src="assets/king-wink.webp' + VQ + '"><i class="gleam"></i>',
      chef: '<svg class="tongue" viewBox="0 0 384 384" aria-hidden="true"><path class="t1"/><path class="t2"/></svg>'
    };
    // The Chef's tongue, k = 0 (as painted) to 1 (all the way out), swinging by sway. In pixels of his picture.
    function tongue(f, k, sway) {
      var r = 11 + 7 * k, tx = 259 + 14 * k + sway * k, ty = 147 + 84 * k, mx = 254 + 6 * k + sway * k * 0.2, my = 143 + 42 * k;
      f.querySelector('.t1').setAttribute('d', 'M234 143Q246 136 255 136Q266 136 271 139Q' + (mx + 17 + 3 * k) + ' ' + my + ' ' + (tx + r) + ' ' + ty +
        'A' + r + ' ' + r * 1.15 + ' 0 0 1 ' + (tx - r) + ' ' + ty + 'Q' + (mx - 13 - 4 * k) + ' ' + my + ' 234 143Z');
      f.querySelector('.t2').setAttribute('d', 'M256 144Q' + mx + ' ' + my + ' ' + (tx - 1) + ' ' + (ty - 3));
    }
    var TRICKS = {
      rockstar: function () { Snd.sfx.leap(4); setTimeout(function () { Snd.sfx.land(); }, 480); return 750; }, // jumps
      king: function () { Snd.sfx.ready(); return 1000; }, // winks
      explorer: function () { Snd.sfx.shuffle(); return 1150; }, // pulls his goggles down, ready to fly
      chef: function (f) { // sticks his tongue right out
        var t0 = performance.now(), T = 1300; Snd.sfx.croak(0);
        (function step() {
          var t = Math.min(1, (performance.now() - t0) / T), out = t < 0.16 ? 1 - Math.pow(1 - t / 0.16, 3) : t > 0.84 ? Math.pow((1 - t) / 0.16, 2) : 1;
          tongue(f, out + (t > 0.16 && t < 0.4 ? Math.sin((t - 0.16) / 0.24 * Math.PI * 2) * 0.09 : 0), calmMotion ? 0 : Math.sin(t * 24) * 13);
          if (t < 1) requestAnimationFrame(step);
        })();
        return T;
      }
    };
    var box = $('titleFrogs'), who = [['explorer', 1], ['king', 0], ['chef', 2], ['rockstar', 3]];
    who.forEach(function (w, i) {
      var f = document.createElement('button'); f.type = 'button'; f.className = 'title-frog f' + i; f.setAttribute('aria-label', 'Frog');
      f.innerHTML = '<img class="lily" alt="" draggable="false" src="assets/pad.webp' + VQ + '"><span class="frog"><img class="plain" alt="" draggable="false" src="assets/' + w[0] + '-idle.webp' + VQ + '">' + (EXTRA[w[0]] || '') + '</span>';
      var busyTill = 0;
      f.addEventListener('click', function () {
        Snd.start(); if (performance.now() < busyTill) return; // let the trick finish
        busyTill = performance.now() + TRICKS[w[0]](f);
        f.classList.remove('act'); void f.offsetWidth; f.classList.add('act');
      });
      box.appendChild(f);
    });
    var g = $('titleGlints'); // little sparkles on the water
    for (var i = 0; i < 14; i++) {
      var s = document.createElement('i');
      s.style.left = (6 + ((i * 37) % 88)) + '%'; s.style.top = (56 + ((i * 23) % 36)) + '%';
      s.style.animationDelay = (-(i * 0.73) % 3.2).toFixed(2) + 's'; s.style.animationDuration = (2.4 + (i % 4) * 0.5) + 's';
      g.appendChild(s);
    }
  })();
  D.looks.count = Math.min((FA.ponds || []).length, Math.ceil(Core.LEVELS.length / PER)); D.looks.next = themeOf(resumeAt());
  press('btnTitlePlay', function () { startLevel(resumeAt()); });
  press('btnTitleMap', function () { showMap(-1); });
  press('btnHome', function () { showTitle(); });
  showTitle();
  if (document.fonts && document.fonts.load) { document.fonts.load('700 20px Fredoka'); document.fonts.load('500 16px Fredoka'); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!$('map').hidden) showMap(-1); });

  // For checks in the browser console.
  function leave() { if (window.FrogLog) window.FrogLog.away(); resetClock(); busy = true; S = null; $('game').hidden = true; $('map').hidden = true; $('title').hidden = true; } // DAILY, LOG
  window.FrogPond = { showMap: showMap, showTitle: showTitle, leave: leave, layout: layout, drop: dropBug, shout: function (t) { Snd.sfx.ready(); note(t); }, // DAILY
    introOpen: function () { return !$('intro').hidden; }, state: function () { return S; }, view: function () { return V; }, start: startLevel, draw: function (fid, path) { var ev = Core.draw(S, fid, path); if (!ev) return false; setMoves(S.moves); act(ev); return true; }, hint: showHint, line: function () { return drag; }, isBusy: function () { return busy; } };
})();
