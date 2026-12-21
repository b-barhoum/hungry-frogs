/* Hungry Frogs rules engine. No drawing here: every function works on a plain
   state object and returns a list of events that the screen plays back.
   Loaded by index.html as a plain script, and by sim.js in Node. */
(function (root) {
  'use strict';

  var DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left
  var LINE = DIRS.concat([[1, -1], [1, 1], [-1, 1], [-1, -1]]); // a drawn line may also step corner to corner
  var SMASH_MULT = 1; // a Pond Smash catches every bug once
  var DIAG = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];

  // Colours: 0 green, 1 yellow, 2 red, 3 blue.
  // A level: board size, rocks, frogs [colour,x,y], need (bugs that fill the jar),
  // moves, clump (chance a new bug copies a neighbour), set (bug colours fixed at
  // the start, [x, y, colour]), marks (how full the jar is, 0 to 1, when an item
  // drops), gold (how full when each golden firefly flies in), pre (items on the
  // board at the start), stars (moves left needed for 2 and 3 stars), tip (one line
  // shown until the first move).
  // need and stars were set by auto-playing each level with sim.js.
  var LEVELS = [
    { name: 'Reed Corner', w: 6, h: 6, rocks: [], frogs: [[0, 1, 4], [1, 4, 1], [2, 1, 1], [3, 4, 4]],
      need: 60, moves: 12, clump: 0.14, marks: [], gold: [], pre: [], stars: [6, 8], tutor: true,
      tip: 'Put your finger on the glowing frog, drag across the four shapes of its colour, then let go.' },
    { name: 'Stepping Stones', w: 6, h: 7, rocks: [], frogs: [[0, 0, 6], [1, 5, 0], [2, 1, 2], [3, 4, 5]],
      need: 90, moves: 8, clump: 0.14, marks: [], gold: [], pre: [], stars: [3, 5],
      tip: 'Draw across four or more shapes of a frog\u2019s colour, in any direction. A line of seven or more ends with a splash.' },
    { name: 'Painted Shallows', w: 6, h: 7, rocks: [], frogs: [[0, 2, 3], [1, 3, 3], [2, 1, 1], [3, 4, 5]],
      need: 115, moves: 9, clump: 0.14, marks: [[0.3, 'paint'], [0.65, 'paint']], gold: [], pre: [['paint', 4, 1]], stars: [4, 6],
      tip: 'A petal counts as any colour. Draw your line through it to set it off.' },
    { name: 'Huddle Cove', w: 7, h: 7, rocks: [], frogs: [[0, 2, 5], [1, 5, 2], [2, 2, 2], [3, 4, 4]],
      need: 150, moves: 10, clump: 0.14, marks: [[0.3, 'paint'], [0.6, 'moves']], gold: [], pre: [['moves', 3, 1]], stars: [4, 6],
      tip: 'End your line beside another frog for a high five. Three together start a fight. All four make a Pond Smash.' },
    { name: 'Golden Hour', w: 7, h: 8, rocks: [], frogs: [[0, 1, 6], [1, 5, 1], [2, 3, 3], [3, 3, 5]],
      need: 265, moves: 10, clump: 0.14, marks: [[0.2, 'star'], [0.5, 'paint'], [0.75, 'star']], gold: [0.08, 0.35, 0.6], pre: [['star', 4, 1]], stars: [4, 6],
      tip: 'Catch all three golden fireflies to finish with a Golden Feast. A firefly counts as any colour, so any frog can catch it.' },
    { name: 'Dragonfly Bend', w: 7, h: 8, rocks: [], frogs: [[0, 1, 1], [1, 5, 6], [2, 5, 1], [3, 1, 6]],
      need: 295, moves: 11, clump: 0.14, marks: [[0.25, 'fly'], [0.5, 'bounce'], [0.75, 'moves']], gold: [0.08, 0.35, 0.6], pre: [['bounce', 1, 4], ['bounce', 5, 3]], stars: [5, 7], tip: 'A bounce petal carries your line to the other petal, so one line can cross the pond.' },
    { name: 'Mossy Gate', w: 7, h: 8, rocks: [[3, 3], [3, 4]], frogs: [[0, 1, 6], [1, 5, 1], [2, 5, 5], [3, 1, 2]],
      need: 290, moves: 12, clump: 0.14, marks: [[0.18, 'paint'], [0.4, 'bounce'], [0.62, 'fly'], [0.82, 'moves']], gold: [0.08, 0.36, 0.62], pre: [], stars: [5, 7], tip: 'Stones block a line. Look for the route around them.' },
    { name: 'Heron Shadow', w: 7, h: 9, rocks: [[3, 4], [0, 4], [6, 4]], frogs: [[0, 2, 2], [1, 4, 2], [2, 2, 6], [3, 4, 6]],
      need: 300, moves: 12, clump: 0.14, marks: [[0.18, 'star'], [0.4, 'bounce'], [0.62, 'paint'], [0.82, 'moves']], gold: [0.08, 0.36, 0.62], pre: [], stars: [5, 7], tip: '' },
    { name: 'Lantern Reach', w: 7, h: 9, rocks: [[2, 2], [4, 2], [2, 6], [4, 6]], frogs: [[0, 3, 7], [1, 3, 1], [2, 1, 4], [3, 5, 4]],
      need: 315, moves: 13, clump: 0.14, marks: [[0.18, 'bounce'], [0.4, 'paint'], [0.62, 'star'], [0.82, 'bounce']], gold: [0.08, 0.36, 0.62], pre: [], stars: [5, 8], tip: '' },
    { name: 'Moonlit Deep', w: 7, h: 9, rocks: [[3, 4], [1, 2], [5, 6], [2, 6], [4, 2]], frogs: [[0, 1, 4], [1, 5, 4], [2, 3, 1], [3, 3, 7]],
      need: 340, moves: 14, clump: 0.14, marks: [[0.16, 'bounce'], [0.36, 'star'], [0.58, 'moves'], [0.8, 'bounce']], gold: [0.08, 0.36, 0.62], pre: [], stars: [6, 9], tip: '' }
  ];
  // Ponds 11 to 50 follow a recipe: the same seven-wide pond, with more stones and
  // a changing mix of pickups the further up the river you go. JARS holds each one's
  // jar size, set by auto-play with tune.js.
  var NAMES = ['Willow Bank', 'Cattail Run', 'Otter Slide', 'Pebble Ford', 'Misty Hollow', 'Fern Gully', 'Turtle Rock', 'Sunken Log', 'Minnow Pool', 'Heron Marsh',
    'Bramble Creek', 'Firefly Glade', 'Mudskipper Flat', 'Clover Bend', 'Driftwood Bay', 'Newt Nook', 'Rushing Weir', 'Lotus Court', 'Kingfisher Perch', 'Beaver Dam',
    'Thistle Brook', 'Glow Worm Cave', 'Slippery Steps', 'Midge Meadow', 'Old Mill Pond', 'Tadpole Deep', 'Echo Falls', 'Moss Garden', 'Starlit Shoal', 'Bulrush Maze',
    'Amber Shallows', 'Whisper Reeds', 'Crane Landing', 'Stonefly Rapids', 'Hidden Spring', 'Twilight Fen', 'Raincatcher Pool', 'Thunder Weir', 'Silver Source', 'Frog King\u2019s Pond'];
  var JARS = [350, 375, 375, 405, 285, 375, 390, 415, 380, 430, 415, 405, 395, 380, 370, 435, 345, 395, 390, 455, 410, 350, 420, 505, 430, 470, 405, 470, 265, 415, 460, 465, 260, 355, 445, 455, 260, 390, 340, 510];
  (function () {
    var kinds = ['paint', 'star', 'fly', 'bounce', 'moves'];
    var spots = [[[1, 1], [5, 6], [5, 1], [1, 6]], [[3, 1], [3, 6], [1, 4], [5, 3]], [[2, 2], [4, 5], [4, 2], [2, 5]], [[0, 3], [6, 4], [3, 0], [3, 7]]];
    for (var n = 10; n < 50; n++) {
      var k = n - 10, seed = 9001 + n * 7919, w = 7, h = k % 2 ? 9 : 8;
      var rnd = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      var frogs = spots[k % 4].map(function (q, c) { return [(c + k) % 4, q[0], q[1]]; }).sort(function (a, b) { return a[0] - b[0]; });
      var taken = {}, rocks = [], want = Math.min(7, 2 + Math.floor(k / 7));
      frogs.forEach(function (f) { taken[f[1] + ',' + f[2]] = true; });
      for (var guard = 0; rocks.length < want && guard < 200; guard++) { // stones come in mirrored pairs
        var x = Math.floor(rnd() * w), y = 1 + Math.floor(rnd() * (h - 2)), mx = w - 1 - x, my = h - 1 - y;
        if (taken[x + ',' + y] || taken[mx + ',' + my]) continue;
        taken[x + ',' + y] = true; rocks.push([x, y]);
        if ((mx !== x || my !== y) && rocks.length < want) { taken[mx + ',' + my] = true; rocks.push([mx, my]); }
      }
      var marks = [0.16, 0.36, 0.58, 0.8].map(function (at, i) { return [at, kinds[(k + i * 2 + Math.floor(rnd() * 2)) % kinds.length]]; });
      LEVELS.push({ name: NAMES[k], w: w, h: h, rocks: rocks, frogs: frogs, need: JARS[k] || 340 + k * 6, moves: 12 + k % 4, clump: 0.14,
        marks: marks, gold: [0.08, 0.36, 0.62], pre: [], stars: [5, 7], tip: '' });
    }
  })();

  function rnd(S) { // mulberry32, state kept in S.seed so a state can be copied
    S.seed = (S.seed + 0x6D2B79F5) | 0;
    var t = Math.imul(S.seed ^ (S.seed >>> 15), 1 | S.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function pick(S, arr) { return arr[Math.floor(rnd(S) * arr.length)]; }

  function at(S, x, y) { return S.grid[y * S.w + x]; }
  function put(S, x, y, v) { S.grid[y * S.w + x] = v; }
  function inside(S, x, y) { return x >= 0 && y >= 0 && x < S.w && y < S.h; }

  // A frog reaches the eight pads around it, corners included.
  function anyFrogTouches(S, x, y) {
    for (var i = 0; i < 8; i++) {
      var nx = x + DIAG[i][0], ny = y + DIAG[i][1];
      if (inside(S, nx, ny)) { var g = at(S, nx, ny); if (g && g.t === 'frog') return true; }
    }
    return false;
  }

  function newGame(index, seed) {
    var L = LEVELS[index];
    var S = {
      level: index, w: L.w, h: L.h, grid: new Array(L.w * L.h).fill(null), frogs: [], colors: [],
      jar: 0, need: L.need, moves: L.moves, crowns: 0, goldSent: 0, markIdx: 0, score: 0,
      n: 0, mult: 1, combo: 0, fired: {}, fights: 0, pairs: [], flames: 0, frenzyLeft: 0, over: null, seed: seed | 0, quiet: false
    };
    L.rocks.forEach(function (r) { put(S, r[0], r[1], { t: 'rock' }); });
    L.frogs.forEach(function (f, i) {
      S.frogs.push({ id: i, c: f[0], x: f[1], y: f[2], charge: 0 });
      S.colors.push(f[0]);
      put(S, f[1], f[2], { t: 'frog', id: i });
    });
    L.pre.forEach(function (p) { put(S, p[1], p[2], { t: 'item', k: p[0] }); });
    for (var y = 0; y < S.h; y++) for (var x = 0; x < S.w; x++) {
      if (!at(S, x, y)) put(S, x, y, { t: 'bug', c: bugColour(S, x, y), gold: false });
    }
    (L.set || []).forEach(function (b) { var g = at(S, b[0], b[1]); if (g && g.t === 'bug') g.c = b[2]; });
    openMoves(S, allBugs(S), S.frogs.length); // every frog starts with a line to draw
    if (!offers(S)) shuffle(S, null);
    S.pairs = pairsOf(S);
    return S;
  }

  // Choosing a bug's colour. Bugs are drawn to their own frog: a colour is more
  // likely within three pads of its frog (PULL), so no frog is left far from its food.
  // clump: chance of copying a neighbouring bug, which grows bigger patches.
  var TUNE = { pull: 1.5, near: 3, want: 3 }; // want: frogs the pond tries to keep a line on offer for
  function bugColour(S, x, y) {
    var L = LEVELS[S.level], w = [0, 0, 0, 0], total = 0, i;
    S.frogs.forEach(function (f) {
      var d = Math.max(Math.abs(x - f.x), Math.abs(y - f.y));
      var v = 1 + (d <= TUNE.near ? TUNE.pull : 0);
      w[f.c] = v; total += v;
    });
    if (rnd(S) < L.clump) {
      var near = [];
      for (i = 0; i < 4; i++) {
        var nx = x + DIRS[i][0], ny = y + DIRS[i][1];
        if (!inside(S, nx, ny)) continue;
        var g = at(S, nx, ny);
        if (g && g.t === 'bug' && w[g.c] > 0) near.push(g.c);
      }
      if (near.length) return pick(S, near);
    }
    var r = rnd(S) * total;
    for (i = 0; i < 4; i++) { r -= w[i]; if (r < 0) return i; }
    return S.colors[0];
  }

  // A frog's food is the bugs of its own colour, and anything wild: items (the
  // special bugs and petals) and golden fireflies count as any colour.
  function wild(g) { return g.t === 'item' || (g.t === 'bug' && g.gold); }
  function food(f, g) { return !!g && (wild(g) || (g.t === 'bug' && g.c === f.c)); }

  // The player's move is a line. It starts on a pad beside the frog and runs from
  // pad to pad in any of the eight directions, over food of that frog,
  // using no pad twice. It must be at least MIN pads long.
  var MIN = 4;
  function lineOk(S, f, path) {
    if (!path || path.length < MIN) return false;
    var seen = {}, px = f.x, py = f.y;
    for (var i = 0; i < path.length; i++) {
      var x = path[i][0], y = path[i][1], k = x + ',' + y;
      var hopOver = i > 0 && isBounce(at(S, px, py)) && isBounce(at(S, x, y));
      if (!inside(S, x, y) || (Math.max(Math.abs(x - px), Math.abs(y - py)) !== 1 && !hopOver) || seen[k] || !food(f, at(S, x, y))) return false;
      seen[k] = true; px = x; py = y;
    }
    return true;
  }
  // Bounce petals. A line that reaches one may carry on from any other, wherever it is.
  function isBounce(g) { return !!g && g.t === 'item' && g.k === 'bounce'; }
  function bounces(S) {
    var out = [];
    for (var y = 0; y < S.h; y++) for (var x = 0; x < S.w; x++) if (isBounce(at(S, x, y))) out.push([x, y]);
    return out;
  }
  // The pads a line can step to from (x, y): the eight around it, and from a bounce petal the other petals.
  function steps(S, x, y, B, home) {
    var out = [];
    for (var i = 0; i < 8; i++) out.push([x + LINE[i][0], y + LINE[i][1]]);
    if (!home && B.length > 1 && isBounce(at(S, x, y))) B.forEach(function (b) { if (b[0] !== x || b[1] !== y) out.push(b); });
    return out;
  }
  // How long a line the frog could draw from where it sits, counted up to cap.
  function reach(S, f, cap) {
    var seen = {}, best = 0, B = bounces(S);
    (function go(x, y, n) {
      if (n > best) best = n;
      var st = steps(S, x, y, B, n === 0);
      for (var i = 0; i < st.length && best < cap; i++) {
        var nx = st[i][0], ny = st[i][1], k = nx + ',' + ny;
        if (!inside(S, nx, ny) || seen[k] || !food(f, at(S, nx, ny))) continue;
        seen[k] = true; go(nx, ny, n + 1); seen[k] = false;
      }
    })(f.x, f.y, 0);
    return best;
  }
  // The longest line the frog could draw, as a list of pads. The search stops
  // after `budget` steps, so on a big patch it is the longest one found by then.
  function longest(S, f, budget) {
    var seen = {}, best = [], cur = [], left = budget || 4000, B = bounces(S);
    (function go(x, y) {
      if (cur.length > best.length) best = cur.slice();
      var st = steps(S, x, y, B, !cur.length);
      for (var i = 0; i < st.length && left > 0; i++) {
        var nx = st[i][0], ny = st[i][1], k = nx + ',' + ny;
        if (!inside(S, nx, ny) || seen[k] || !food(f, at(S, nx, ny))) continue;
        left--; seen[k] = true; cur.push([nx, ny]); go(nx, ny); cur.pop(); seen[k] = false;
      }
    })(f.x, f.y);
    return best;
  }
  function offers(S) { var n = 0; S.frogs.forEach(function (f) { if (reach(S, f, MIN) >= MIN) n++; }); return n; } // frogs that have a line to draw

  // Two neighbouring pads trade what they hold (a frog and a bug, or two frogs).
  function trade(S, ax, ay, bx, by) {
    var a = at(S, ax, ay), b = at(S, bx, by);
    put(S, ax, ay, b); put(S, bx, by, a);
    if (a && a.t === 'frog') { S.frogs[a.id].x = bx; S.frogs[a.id].y = by; }
    if (b && b.t === 'frog') { S.frogs[b.id].x = ax; S.frogs[b.id].y = ay; }
  }

  // The pond should always offer lines to draw. While fewer than `want` frogs have
  // one, one of these bugs ([bug, x, y]: bugs the player has not seen yet) changes
  // colour, if that gives a frog a line or brings one closer.
  function prospects(S) { // frogs with a line, then how long the lines on offer are
    var n = 0, near = 0;
    S.frogs.forEach(function (f) { var r = reach(S, f, MIN + 3); if (r >= MIN) n++; near += r * r; });
    return n * 1000 + near;
  }
  function openMoves(S, list, want) {
    if (!list.length) return;
    var have = prospects(S);
    for (var tries = 0; tries < 160 && have < want * 1000; tries++) {
      var g = list[Math.floor(rnd(S) * list.length)][0], was = g.c;
      g.c = S.colors[Math.floor(rnd(S) * S.colors.length)];
      if (g.c === was) continue;
      var now = prospects(S);
      if (now > have) have = now; else g.c = was;
    }
  }
  function allBugs(S) {
    var out = [];
    for (var y = 0; y < S.h; y++) for (var x = 0; x < S.w; x++) { var g = at(S, x, y); if (g && g.t === 'bug' && !g.gold) out.push([g, x, y]); }
    return out;
  }
  // When no frog has a line, a ripple crosses the pond and a few bugs change
  // colour, just enough to give some frogs one. Returns false if that did not work.
  function ripple(S, ev) {
    var list = allBugs(S), was = list.map(function (q) { return q[0].c; }), cells = [];
    openMoves(S, list, 2);
    list.forEach(function (q, i) { if (q[0].c !== was[i]) cells.push({ x: q[1], y: q[2], from: was[i], to: q[0].c }); });
    if (!offers(S)) { list.forEach(function (q, i) { q[0].c = was[i]; }); return false; }
    ev.push({ e: 'ripple', cells: cells });
    return true;
  }

  // If even that fails, the bugs swap pads until some frogs have a line.
  function shuffle(S, ev) {
    var pads = [], bugs = [], i, x, y, g;
    for (y = 0; y < S.h; y++) for (x = 0; x < S.w; x++) { g = at(S, x, y); if (g && g.t === 'bug') { pads.push([x, y]); bugs.push(g); } }
    for (var tries = 0; tries < 40; tries++) {
      for (i = bugs.length - 1; i > 0; i--) { var j = Math.floor(rnd(S) * (i + 1)), t = bugs[i]; bugs[i] = bugs[j]; bugs[j] = t; }
      pads.forEach(function (p, k) { put(S, p[0], p[1], bugs[k]); });
      openMoves(S, allBugs(S), 3);
      if (offers(S) >= 2) break;
    }
    if (ev) ev.push({ e: 'shuffle', cells: pads.map(function (p) { var b = at(S, p[0], p[1]); return { x: p[0], y: p[1], c: b.c, gold: b.gold }; }) });
  }

  function eat(S, x, y) { // take the bug on this pad into the jar
    var g = at(S, x, y);
    put(S, x, y, null);
    S.n++;
    S.jar += S.mult;
    var pts = (10 + 2 * Math.min(S.n - 1, 20)) * S.mult;
    S.score += pts;
    if (g.gold) S.crowns++;
    return { x: x, y: y, c: g.c, gold: g.gold, pts: pts, n: S.n, jar: Math.min(S.jar, S.need), crowns: S.crowns };
  }

  // Every bug within r pads of the frog, corners included, nearest first.
  // p: the middle of it, the frog itself or the pad of an item it set off.
  function blastAround(S, f, p, r, ev) {
    var hit = [];
    for (var by = p.y - r; by <= p.y + r; by++) for (var bx = p.x - r; bx <= p.x + r; bx++) {
      var b = inside(S, bx, by) && at(S, bx, by);
      if (b && b.t === 'bug') hit.push([bx, by, Math.max(Math.abs(bx - p.x), Math.abs(by - p.y)) * 10 + Math.abs(bx - p.x) + Math.abs(by - p.y)]);
    }
    hit.sort(function (a, b2) { return a[2] - b2[2]; });
    ev.push({ e: 'blast', f: f.id, x: p.x, y: p.y, r: r, cells: hit.map(function (q) { return eat(S, q[0], q[1]); }) });
  }
  // Every bug within r pads of p turns the frog's colour.
  function paintAround(S, f, p, r, ev) {
    var cells = [];
    for (var y = p.y - r; y <= p.y + r; y++) for (var x = p.x - r; x <= p.x + r; x++) {
      var g = inside(S, x, y) && at(S, x, y);
      if (!g || g.t !== 'bug') continue;
      g.fresh = false;
      if (g.c !== f.c) { cells.push({ x: x, y: y, from: g.c, to: f.c }); g.c = f.c; }
    }
    ev.push({ e: 'paint', f: f.id, x: p.x, y: p.y, c: f.c, r: r, cells: cells });
  }

  // p: where the item goes off. The frog's own pad if it landed on the item, or
  // the item's pad if the frog set it off from beside its trail.
  function useItem(S, f, k, ev, p) {
    p = p || f;
    if (k === 'bomb') { // the bomb beetle: every bug on the pads around it
      blastAround(S, f, p, 1, ev);
    } else if (k === 'rainbow') { // the rainbow bug: every bug of the frog's colour on the pond
      var all = [];
      for (var ry = 0; ry < S.h; ry++) for (var rx = 0; rx < S.w; rx++) {
        var rb = at(S, rx, ry);
        if (rb && rb.t === 'bug' && rb.c === f.c) all.push([rx, ry, Math.abs(rx - p.x) + Math.abs(ry - p.y)]);
      }
      all.sort(function (a, b) { return a[2] - b[2]; });
      ev.push({ e: 'rainbow', f: f.id, x: p.x, y: p.y, c: f.c, cells: all.map(function (q) { return eat(S, q[0], q[1]); }) });
    } else if (k === 'star') {
      S.mult++;
      ev.push({ e: 'star', f: f.id, x: p.x, y: p.y, mult: S.mult });
    } else if (k === 'moves') { // a dewdrop: two more moves
      S.moves += 2;
      ev.push({ e: 'moves', f: f.id, x: p.x, y: p.y, add: 2, moves: S.moves });
    } else if (k === 'paint') {
      paintAround(S, f, p, 1, ev);
    } else if (k === 'fly') {
      var got = [], reach = Math.max(S.w, S.h);
      for (var r = 1; r < reach; r++) for (var i = 0; i < 4; i++) {
        var x2 = p.x + DIRS[i][0] * r, y2 = p.y + DIRS[i][1] * r;
        if (!inside(S, x2, y2)) continue;
        var g2 = at(S, x2, y2);
        if (g2 && g2.t === 'bug') got.push(eat(S, x2, y2));
      }
      ev.push({ e: 'fly', f: f.id, x: p.x, y: p.y, cells: got });
    }
  }

  // In the finish and the Pond Smash, frogs eat every colour: the bug beside them first.
  function targetNear(S, f, x, y) {
    for (var i = 0; i < 4; i++) {
      var nx = x + DIRS[i][0], ny = y + DIRS[i][1];
      if (!inside(S, nx, ny)) continue;
      var g = at(S, nx, ny);
      if (g && g.t === 'bug') return [nx, ny];
    }
    return null;
  }

  // Everything the frog can eat from where it sits: bugs of its colour, and items,
  // joined to it side by side. It can also cross back over empty pads it has
  // already stood on during this meal (walked, keyed 'x,y').
  // Each entry is [x, y, hops from the frog, index of the pad before it, is it food].
  function trail(S, f, walked) {
    var seen = {}, todo = [[f.x, f.y, 0, -1, false]];
    seen[f.x + ',' + f.y] = true;
    for (var q = 0; q < todo.length; q++) {
      for (var i = 0; i < 4; i++) {
        var x = todo[q][0] + DIRS[i][0], y = todo[q][1] + DIRS[i][1], k = x + ',' + y;
        if (!inside(S, x, y) || seen[k]) continue;
        var g = at(S, x, y), isFood = !!food(f, g);
        if (!isFood && !(!g && walked && walked[k])) continue;
        seen[k] = true; todo.push([x, y, todo[q][2] + 1, q, isFood]);
      }
    }
    return todo;
  }
  // How the frog eats its trail. Nothing here is left to chance. It goes to every
  // piece of food itself, hopping pad to pad, never corner to corner. It finishes
  // on the furthest food (most hops away; a tie goes to the one furthest in a
  // straight line, then to the first one found). Side branches come first: the
  // frog hops out along each one and back again over the pads it has cleared.
  // Returns the pads to hop to, in order. Empty if there is no food.
  function plan(S, f, walked) {
    var T = trail(S, f, walked), best = 0, k, kids = [], has = [], way = [];
    function span(q) { return (q[0] - f.x) * (q[0] - f.x) + (q[1] - f.y) * (q[1] - f.y); }
    for (k = 1; k < T.length; k++) if (T[k][4] && (!best || T[k][2] > T[best][2] || (T[k][2] === T[best][2] && span(T[k]) > span(T[best])))) best = k;
    if (!best) return way;
    var onPath = {};
    for (k = best; k >= 0; k = T[k][3]) onPath[k] = true;
    for (k = 0; k < T.length; k++) { kids.push([]); has.push(T[k][4]); }
    for (k = T.length - 1; k > 0; k--) { kids[T[k][3]].unshift(k); if (has[k]) has[T[k][3]] = true; } // has: food here or further along
    (function walk(q) {
      var ks = kids[q].filter(function (c) { return has[c]; });
      ks.filter(function (c) { return !onPath[c]; }).forEach(function (c) { way.push(c); walk(c); way.push(q); });
      ks.filter(function (c) { return onPath[c]; }).forEach(function (c) { way.push(c); walk(c); });
    })(0);
    return way.map(function (q) { return [T[q][0], T[q][1]]; });
  }

  // Longer lines pay a bonus: [pads in the line, bonus bugs for the jar]. A line of
  // eight or more also leaves a bomb beetle behind, and ten or more a rainbow bug.
  var BITES = [[7, 4], [10, 10], [13, 18], [17, 30]];
  var CHARGE = 22; // bugs a frog eats along its trails to fill its power
  var CHAIN = [0, 0, 3, 6, 9, 12]; // bonus bugs for the second, third... trail set off by one move
  var FLAME = { min: 12, need: 3, moves: 3 }; // frenzy meter: bugs a move must eat for a flame, flames for a Frenzy, moves it lasts
  var PERFECT = [6, 8]; // a line of at least this many that is the frog's longest earns this bonus
  var HIGH_FIVE = 7; // charge each frog gains from a high five: a quarter of its ring

  // The frog lands on pad t. A bug of its colour is eaten, any other bug flits back
  // to the pad the frog left, an item is used. Returns the event it added.
  function hop(S, f, t, ev, far) {
    var g = at(S, t[0], t[1]), from = [f.x, f.y], e = { e: 'hop', f: f.id, from: from, to: t, far: !!far };
    put(S, from[0], from[1], null);
    if (g && g.t === 'item') {
      put(S, t[0], t[1], { t: 'frog', id: f.id }); f.x = t[0]; f.y = t[1];
      e.item = g.k; e.charge = f.charge; ev.push(e);
      useItem(S, f, g.k, ev);
      return e;
    }
    if (!g) e.back = true; // a cleared pad, crossed on the way back from a side branch
    if (g && g.t === 'bug' && g.c !== f.c && !g.gold) { // another colour: that bug flits back to where the frog was
      put(S, from[0], from[1], g);
      e.swap = { c: g.c, gold: g.gold };
    } else if (g && g.t === 'bug') {
      e.bug = eat(S, t[0], t[1]);
      if (!S.fired[f.id]) f.charge = Math.min(CHARGE, f.charge + 1); // a frog that has just used its power rests until the next move
    }
    put(S, t[0], t[1], { t: 'frog', id: f.id }); f.x = t[0]; f.y = t[1];
    e.charge = f.charge; ev.push(e);
    return e;
  }

  // The frog eats its way along its trail, hopping pad to pad, and stays on the
  // last pad. Returns how many hops it made.
  function collect(S, f, ev) {
    var n = 0, lead = null, hops = 0, visited = [], walked = {};
    S.combo++;
    var extra = CHAIN[Math.min(S.combo, CHAIN.length - 1)] * S.mult;
    if (S.combo > 1) {
      S.jar += extra; S.score += S.combo * 40;
      ev.push({ e: 'combo', f: f.id, x: f.x, y: f.y, n: S.combo, bonus: extra, bonusPts: S.combo * 40, jar: Math.min(S.jar, S.need) });
    }
    walked[f.x + ',' + f.y] = true;
    for (var guard = 0; guard < 60; guard++) {
      var way = plan(S, f, walked), changed = false;
      if (!way.length) break;
      for (var k = 0; k < way.length && !changed; k++) {
        var e = hop(S, f, way[k], ev, false);
        walked[way[k][0] + ',' + way[k][1]] = true;
        if (!lead) lead = e;
        hops++;
        if (e.bug) { n++; visited.push(way[k]); }
        if (e.item) changed = true; // an item changed the pond: look again from here
      }
      if (!changed) break;
    }
    var level = 0, bonus = 0; // n counts the bugs the frog hopped onto, not what an item caught
    for (var b = 0; b < BITES.length; b++) if (n >= BITES[b][0]) { level = b + 1; bonus = BITES[b][1] * S.mult; }
    if (lead) { lead.first = true; lead.level = level; } // the screen plays the frog's own moment before a big trail
    if (bonus) {
      S.jar += bonus; S.score += bonus * 50;
      ev.push({ e: 'bonus', f: f.id, x: f.x, y: f.y, n: n, level: level, bonus: bonus, bonusPts: bonus * 50, jar: Math.min(S.jar, S.need) });
    }
    if (level >= 2 && S.jar < S.need) { // a special bug appears where the trail began
      var free = visited.filter(function (q) { return !at(S, q[0], q[1]); });
      if (free.length) {
        var kind = level >= 3 ? 'rainbow' : 'bomb', spot = free[0];
        put(S, spot[0], spot[1], { t: 'item', k: kind });
        ev.push({ e: 'drop', k: kind, x: spot[0], y: spot[1], mark: -1, from: [f.x, f.y] });
      }
    }
    return hops;
  }

  // The tumble. Bugs and items slide down their column into the empty pads below
  // (frogs stay where they are and the bugs slip past them), then new bugs drop in
  // at the top. fresh collects the new bugs with the event entry that shows each
  // one. Returns how many pads changed.
  function tumble(S, ev, fresh) {
    var falls = [], cells = [], L = LEVELS[S.level], x, y, i;
    for (x = 0; x < S.w; x++) {
      var slots = [], pieces = [];
      for (y = S.h - 1; y >= 0; y--) {
        var g = at(S, x, y);
        if (g && g.t === 'rock') continue;
        slots.push(y);
        if (g) pieces.push([y, g]);
      }
      if (pieces.length === slots.length) continue;
      slots.forEach(function (sy) { put(S, x, sy, null); });
      for (i = 0; i < pieces.length; i++) {
        var pc = pieces[i][1];
        put(S, x, slots[i], pc);
        if (pc.t === 'frog') S.frogs[pc.id].y = slots[i]; // a frog drops with the shapes under it
        if (slots[i] !== pieces[i][0]) { falls.push(pc.t === 'frog' ? { x: x, from: pieces[i][0], to: slots[i], frog: pc.id } : { x: x, from: pieces[i][0], to: slots[i] }); }
      }
      if (!S.quiet) for (i = pieces.length; i < slots.length; i++) cells.push({ x: x, y: slots[i], c: 0, gold: false });
    }
    cells.forEach(function (c) {
      var b = { t: 'bug', c: bugColour(S, c.x, c.y), gold: false, fresh: true };
      c.c = b.c;
      put(S, c.x, c.y, b);
      fresh.push([b, c]);
    });
    if (cells.length && S.goldSent < L.gold.length && S.jar >= L.gold[S.goldSent] * S.need && S.jar < S.need) {
      // Send the golden firefly to a pad no frog is touching, so it has to be chased.
      var spots = cells.filter(function (c) { return !anyFrogTouches(S, c.x, c.y); });
      var s = pick(S, spots.length ? spots : cells);
      at(S, s.x, s.y).gold = true; s.gold = true; S.goldSent++;
    }
    if (falls.length || cells.length) ev.push({ e: 'tumble', falls: falls, cells: cells });
    return falls.length + cells.length;
  }

  function dropItems(S, ev) {
    var L = LEVELS[S.level], dropped = 0;
    while (S.markIdx < L.marks.length && S.jar >= Math.round(L.marks[S.markIdx][0] * S.need) && S.jar < S.need) {
      var k = L.marks[S.markIdx][1], calm = [], any = [];
      for (var y = 0; y < S.h; y++) for (var x = 0; x < S.w; x++) {
        var g = at(S, x, y);
        if (g && g.t === 'bug' && !g.gold) { any.push([x, y]); if (!anyFrogTouches(S, x, y)) calm.push([x, y]); }
      }
      S.markIdx++;
      if (!any.length) continue;
      var p = pick(S, calm.length ? calm : any);
      put(S, p[0], p[1], { t: 'item', k: k });
      ev.push({ e: 'drop', k: k, x: p[0], y: p[1], mark: S.markIdx - 1 });
      dropped++;
      if (k === 'bounce') { // its partner lands as far away as it can
        var rest = any.filter(function (q) { return q[0] !== p[0] || q[1] !== p[1]; }), far = null, fd = -1;
        rest.forEach(function (q) { var d = Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]); if (d > fd) { fd = d; far = q; } });
        if (far) { put(S, far[0], far[1], { t: 'item', k: k }); ev.push({ e: 'drop', k: k, x: far[0], y: far[1], mark: S.markIdx - 1 }); }
      }
    }
    return dropped;
  }

  // What follows a line. Full rings fire their powers, the pond tumbles, items
  // drop in, and that repeats until the pond is still; then frogs that have ended
  // up side by side meet. Last, the new bugs settle: a few may change colour so
  // that the pond offers enough lines, and the events that drop them in are changed
  // to match, so on screen they arrive that way.
  function settle(S, first, ev) {
    var order = [S.frogs[first]].concat(S.frogs.filter(function (f) { return f.id !== first; })), fresh = [];
    run(S, order, ev, fresh);
    var cellOf = new Map(fresh), woke = [];
    for (var y = 0; y < S.h; y++) for (var x = 0; x < S.w; x++) {
      var g = at(S, x, y);
      if (!g || g.t !== 'bug' || !g.fresh) continue;
      g.fresh = false;
      if (!g.gold) woke.push([g, x, y]);
    }
    if (S.jar < S.need && S.moves > 0) openMoves(S, woke, TUNE.want);
    woke.forEach(function (q) { if (cellOf.get(q[0])) cellOf.get(q[0]).c = q[0].c; });
  }
  function run(S, order, ev, fresh) {
    for (var round = 0; round < 40; round++) {
      var fired = 0;
      order.forEach(function (f) { if (ready(f) && !S.fired[f.id]) { fire(S, f, ev); fired++; } });
      var moved = tumble(S, ev, fresh);
      var dropped = S.quiet ? 0 : dropItems(S, ev);
      if (fired || moved || dropped) continue;
      // Everything is still. Frogs that have ended up side by side meet.
      var group = pack(S);
      if (group.length >= 4) { smash(S, group, ev); continue; } // all four together, in any shape
      if (group.length === 3 && S.fights < 2) { S.fights++; fight(S, group, ev); continue; }
      var now = pairsOf(S), met = now.filter(function (p) { return S.pairs.indexOf(p) < 0; });
      S.pairs = now;
      if (group.length === 2) met.forEach(function (p) {
        var a = S.frogs[+p.split('-')[0]], b = S.frogs[+p.split('-')[1]];
        a.charge = Math.min(CHARGE, a.charge + HIGH_FIVE); b.charge = Math.min(CHARGE, b.charge + HIGH_FIVE);
        S.score += 100;
        ev.push({ e: 'highfive', a: a.id, b: b.id, charge: [a.charge, b.charge], pts: 100 });
      });
      if (S.frogs.some(function (f) { return ready(f) && !S.fired[f.id]; })) continue; // a high five filled a ring
      break;
    }
  }

  // Frogs sitting side by side, as 'a-b' with the lower id first.
  function pairsOf(S) {
    var out = [];
    S.frogs.forEach(function (f) {
      [[1, 0], [0, 1]].forEach(function (d) {
        var g = inside(S, f.x + d[0], f.y + d[1]) && at(S, f.x + d[0], f.y + d[1]);
        if (g && g.t === 'frog') out.push(Math.min(f.id, g.id) + '-' + Math.max(f.id, g.id));
      });
    });
    return out.sort();
  }

  // A frog's power goes off by itself once it has eaten CHARGE bugs, once a move.
  // 0 the Chef: every bug within two pads. 1 the Rockstar: the bugs within two pads
  // turn his colour and he eats them. 2 the King: every bug in his row and the rows
  // above and below. 3 the Explorer: leaps to the biggest patch of his colour on the
  // pond and eats it, twice.
  function fire(S, f, ev) {
    S.fired[f.id] = true; f.charge = 0;
    ev.push({ e: 'power', f: f.id, c: f.c, x: f.x, y: f.y });
    if (f.c === 0) blastAround(S, f, f, 2, ev);
    else if (f.c === 1) { paintAround(S, f, f, 2, ev); if (plan(S, f).length) collect(S, f, ev); }
    else if (f.c === 2) {
      var got = [];
      for (var y = f.y - 1; y <= f.y + 1; y++) for (var x = 0; x < S.w; x++) {
        var b = inside(S, x, y) && at(S, x, y);
        if (b && b.t === 'bug') got.push([x, y, Math.abs(x - f.x) * 2 + Math.abs(y - f.y)]);
      }
      got.sort(function (a, b2) { return a[2] - b2[2]; });
      ev.push({ e: 'sweep', f: f.id, x: f.x, y: f.y, cells: got.map(function (q) { return eat(S, q[0], q[1]); }) });
    } else {
      for (var leap = 0; leap < 2; leap++) {
        var t = biggestPatch(S, f);
        if (!t) break;
        var e = hop(S, f, t, ev, true);
        e.first = true; e.level = 0;
        if (plan(S, f).length) collect(S, f, ev);
      }
    }
  }
  // The largest group of joined bugs of the frog's colour: the pad in it nearest the frog.
  function biggestPatch(S, f) {
    var seen = {}, best = null, bestN = 0;
    for (var y = 0; y < S.h; y++) for (var x = 0; x < S.w; x++) {
      var g = at(S, x, y);
      if (seen[x + ',' + y] || !g || g.t !== 'bug' || g.c !== f.c) continue;
      var todo = [[x, y]], near = null, nd = 1e9; seen[x + ',' + y] = true;
      for (var q = 0; q < todo.length; q++) {
        var d = Math.abs(todo[q][0] - f.x) + Math.abs(todo[q][1] - f.y);
        if (d < nd) { nd = d; near = todo[q]; }
        for (var i = 0; i < 4; i++) {
          var nx = todo[q][0] + DIRS[i][0], ny = todo[q][1] + DIRS[i][1], k = nx + ',' + ny, n = inside(S, nx, ny) && at(S, nx, ny);
          if (seen[k] || !n || n.t !== 'bug' || n.c !== f.c) continue;
          seen[k] = true; todo.push([nx, ny]);
        }
      }
      if (todo.length > bestN) { bestN = todo.length; best = near; }
    }
    return best;
  }

  // After a move: has the jar filled, are the moves gone, is anyone stuck?
  function ready(f) { return f.charge >= CHARGE; }
  function finish(S, ev) {
    if (S.jar >= S.need) S.over = 'win';
    else if (S.moves <= 0) S.over = 'lose';
    else if (!S.quiet && !offers(S)) { if (!ripple(S, ev)) shuffle(S, ev); }
    ev.push({ e: 'end', over: S.over, moves: S.moves, jar: Math.min(S.jar, S.need), score: S.score });
    return ev;
  }

  // The player's move: the frog follows the line that was drawn, eating as it
  // goes, and stays on the last pad. An item on the line goes off as the frog
  // lands on it. Returns the events to play, or null if the line is not allowed.
  function draw(S, fid, path) {
    if (S.over || S.moves <= 0) return null;
    var f = S.frogs[fid];
    if (!f || !lineOk(S, f, path)) return null;
    var ev = [], hot = S.frenzyLeft > 0, lead = null, eaten = [];
    var top = longest(S, f, 5000).length; // the longest line this frog had
    S.moves--; S.n = 0; S.mult = hot ? 2 : 1; S.combo = 0; S.fired = {}; S.fights = 0;
    path.forEach(function (t) {
      var e = hop(S, f, [t[0], t[1]], ev, false);
      if (!lead) lead = e;
      if (e.bug) eaten.push(t);
    });
    // The longer the line, the bigger the bonus, and a long one leaves a special bug behind.
    var level = 0, bonus = 0, len = path.length;
    for (var b = 0; b < BITES.length; b++) if (len >= BITES[b][0]) { level = b + 1; bonus = BITES[b][1] * S.mult; }
    var perfect = len >= top && len >= PERFECT[0]; // the frog's longest line, found
    if (perfect) bonus += PERFECT[1] * S.mult;
    lead.move = true; lead.first = true; lead.level = level; lead.drawn = true;
    if (bonus) {
      S.jar += bonus; S.score += bonus * 50;
      ev.push({ e: 'bonus', f: f.id, x: f.x, y: f.y, n: len, level: level, perfect: perfect, bonus: bonus, bonusPts: bonus * 50, jar: Math.min(S.jar, S.need) });
    }
    if (level >= 2 && S.jar < S.need) {
      var free = eaten.filter(function (q) { return !at(S, q[0], q[1]); });
      if (free.length) {
        var kind = level >= 3 ? 'rainbow' : 'bomb';
        put(S, free[0][0], free[0][1], { t: 'item', k: kind });
        ev.push({ e: 'drop', k: kind, x: free[0][0], y: free[0][1], mark: -1, from: [f.x, f.y] });
      }
    }
    // A big line ends with a splash of its own: the longer the line, the wider it reaches.
    if (level >= 1 && S.jar < S.need) {
      if (level === 3) useItem(S, f, 'fly', ev); // a wave along the frog's row and column
      blastAround(S, f, f, level >= 4 ? 3 : level >= 2 ? 2 : 1, ev);
    }
    settle(S, fid, ev);
    // On the last move a ring that filled too late still gets its power.
    for (var extra = 0; extra < 4 && S.moves <= 0 && S.jar < S.need && S.frogs.some(ready); extra++) { S.fired = {}; settle(S, fid, ev); }
    // The frenzy meter. A move that eats FLAME.min bugs or more lights a flame, a
    // smaller one puts them all out. FLAME.need flames start a Frenzy: every bug
    // counts double for the next FLAME.moves moves.
    if (S.jar < S.need) {
      if (hot) { S.frenzyLeft--; ev.push({ e: 'frenzy', on: S.frenzyLeft > 0, left: S.frenzyLeft }); }
      else if (S.n >= FLAME.min) {
        S.flames++;
        if (S.flames >= FLAME.need) { S.flames = 0; S.frenzyLeft = FLAME.moves; ev.push({ e: 'frenzy', on: true, start: true, left: S.frenzyLeft }); }
        else ev.push({ e: 'flame', n: S.flames });
      } else if (S.flames) { S.flames = 0; ev.push({ e: 'flame', n: 0 }); }
    }
    return finish(S, ev);
  }

  // What a line would catch before any new bugs arrive. Used by Hint and by the auto-player.
  function preview(S, fid, path) {
    var T = JSON.parse(JSON.stringify(S));
    T.quiet = true;
    var c0 = T.crowns, j0 = T.jar, ev = draw(T, fid, path);
    if (!ev) return null;
    return { jar: T.jar - j0, gold: T.crowns - c0 };
  }
  // The best line on the pond: each frog's longest, compared by what it would catch.
  // Returns { f, path }, or null if no frog has a line.
  function bestMove(S) {
    var best = null, bestV = -1e9;
    S.frogs.forEach(function (f) {
      var path = longest(S, f, 3000);
      if (path.length < MIN) return;
      var p = preview(S, f.id, path), v = p.jar + p.gold * 6;
      if (v > bestV) { bestV = v; best = { f: f.id, path: path }; }
    });
    return best;
  }

  // Rounds of every frog eating anything until the pond is clear. take(x, y)
  // removes the bug and returns what to report for it.
  function frenzy(S, take) {
    var rounds = [];
    for (var guard = 0; guard < 120; guard++) {
      var hops = [];
      for (var i = 0; i < S.frogs.length; i++) {
        var f = S.frogs[i], t = targetNear(S, f, f.x, f.y), far = false;
        if (!t) { // nothing in reach: leap to the nearest bug
          var bd = 1e9;
          for (var y = 0; y < S.h; y++) for (var x = 0; x < S.w; x++) {
            var g = at(S, x, y);
            if (g && g.t === 'bug') { var dd = Math.abs(x - f.x) + Math.abs(y - f.y); if (dd < bd) { bd = dd; t = [x, y]; far = true; } }
          }
        }
        if (!t) continue;
        var from = [f.x, f.y];
        put(S, f.x, f.y, null);
        var bug = take(t[0], t[1]);
        put(S, t[0], t[1], { t: 'frog', id: f.id }); f.x = t[0]; f.y = t[1];
        hops.push({ f: f.id, from: from, to: t, far: far, bug: bug });
      }
      if (!hops.length) break;
      rounds.push(hops);
    }
    return rounds;
  }

  // The finish: every frog eats anything, in rounds, until the pond is clear.
  function feast(S) {
    var golden = S.crowns >= 3, spare = S.moves;
    S.mult = golden ? 3 : 1;
    S.score += spare * 150;
    var rounds = frenzy(S, function (x, y) {
      var b = at(S, x, y), pts = 20 * S.mult;
      S.score += pts;
      return { x: x, y: y, c: b.c, gold: b.gold, pts: pts };
    });
    var L = LEVELS[S.level];
    var stars = 1 + (spare >= L.stars[0] ? 1 : 0) + (spare >= L.stars[1] ? 1 : 0);
    return { golden: golden, rounds: rounds, spare: spare, spareBonus: spare * 150, score: S.score, stars: stars };
  }

  // The biggest group of frogs that touch each other, as a list of frog ids.
  function pack(S) {
    var seen = {}, best = [];
    S.frogs.forEach(function (f0) {
      if (seen[f0.id]) return;
      var group = [], todo = [f0]; seen[f0.id] = true;
      while (todo.length) {
        var f = todo.pop(); group.push(f.id);
        for (var i = 0; i < 4; i++) {
          var nx = f.x + DIRS[i][0], ny = f.y + DIRS[i][1];
          if (!inside(S, nx, ny)) continue;
          var g = at(S, nx, ny);
          if (g && g.t === 'frog' && !seen[g.id]) { seen[g.id] = true; todo.push(S.frogs[g.id]); }
        }
      }
      if (group.length > best.length) best = group;
    });
    return best;
  }

  // Three frogs side by side: they fight. The scrap blasts every bug within
  // two pads of any of them, then each frog runs off a different way, up to three
  // pads, trading places with whatever sits where it stops.
  function fight(S, group, ev) {
    var cx = 0, cy = 0, got = [], seen = {}, used = {}, runs = [];
    group.forEach(function (id) { cx += S.frogs[id].x / group.length; cy += S.frogs[id].y / group.length; });
    group.forEach(function (id) {
      var f = S.frogs[id];
      for (var y = f.y - 2; y <= f.y + 2; y++) for (var x = f.x - 2; x <= f.x + 2; x++) {
        var k = x + ',' + y, g = inside(S, x, y) && at(S, x, y);
        if (seen[k] || !g || g.t !== 'bug') continue;
        seen[k] = true; got.push([x, y, Math.abs(x - cx) + Math.abs(y - cy)]);
      }
    });
    got.sort(function (a, b) { return a[2] - b[2]; });
    var cells = got.map(function (p) { return eat(S, p[0], p[1]); });
    group.forEach(function (id) {
      var f = S.frogs[id], dirs = [0, 1, 2, 3].filter(function (d) { return !used[d]; });
      dirs.sort(function (a, b) { // the way that leads most directly away from the middle of the scrap
        return (DIRS[b][0] * (f.x - cx) + DIRS[b][1] * (f.y - cy)) - (DIRS[a][0] * (f.x - cx) + DIRS[a][1] * (f.y - cy));
      });
      for (var i = 0; i < dirs.length; i++) {
        var d = DIRS[dirs[i]], to = null;
        for (var n = 1; n <= 3; n++) {
          var x = f.x + d[0] * n, y = f.y + d[1] * n, g = inside(S, x, y) ? at(S, x, y) : { t: 'rock' };
          if (g && (g.t === 'frog' || g.t === 'rock')) break;
          to = [x, y];
        }
        if (!to) continue;
        used[dirs[i]] = true;
        var there = at(S, to[0], to[1]), run = { f: id, from: [f.x, f.y], to: to };
        if (there) { run.swap = there.t === 'item' ? { k: there.k } : { c: there.c, gold: there.gold }; }
        trade(S, f.x, f.y, to[0], to[1]);
        runs.push(run);
        break;
      }
    });
    ev.push({ e: 'fight', frogs: group, x: cx, y: cy, cells: cells, runs: runs });
  }

  // All four frogs touching, in any shape: every bug on the pond is caught,
  // then the frogs spring apart to the four corners.
  function smash(S, group, ev) {
    var cx = 0, cy = 0;
    group.forEach(function (id) { cx += S.frogs[id].x / group.length; cy += S.frogs[id].y / group.length; });
    S.mult *= SMASH_MULT;
    var rounds = frenzy(S, function (x, y) { return eat(S, x, y); });
    S.mult /= SMASH_MULT;
    var corners = [[0, S.h - 1], [S.w - 1, 0], [0, 0], [S.w - 1, S.h - 1]], scatter = [];
    S.frogs.forEach(function (f, i) {
      var c = corners[i % 4], best = null, bd = 1e9;
      for (var y = 0; y < S.h; y++) for (var x = 0; x < S.w; x++) {
        var g = at(S, x, y), d = Math.abs(x - c[0]) + Math.abs(y - c[1]);
        if ((!g || (g.t === 'frog' && g.id === f.id)) && d < bd) { bd = d; best = [x, y]; }
      }
      if (!best) return;
      scatter.push({ f: f.id, from: [f.x, f.y], to: best });
      put(S, f.x, f.y, null); put(S, best[0], best[1], { t: 'frog', id: f.id }); f.x = best[0]; f.y = best[1];
    });
    ev.push({ e: 'smash', frogs: group, x: cx, y: cy, rounds: rounds, scatter: scatter });
  }

  root.FrogCore = {
    LEVELS: LEVELS, DIRS: DIRS, LINE: LINE, newGame: newGame, draw: draw, lineOk: lineOk, preview: preview, bestMove: bestMove,
    longest: longest, reach: reach, offers: offers, food: food, feast: feast, pack: pack, at: at, BITES: BITES, PERFECT: PERFECT, isBounce: isBounce, bounces: bounces,
    CHARGE: CHARGE, plan: plan, shuffle: shuffle, TUNE: TUNE, FLAME: FLAME, MIN: MIN
  };
})(typeof window !== 'undefined' ? window : globalThis);
