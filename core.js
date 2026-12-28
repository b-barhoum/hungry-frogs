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
  // The goal is shown as five small jars, so marks sit at 0.2, 0.4, 0.6 and 0.8: a jar fills, pops
  // and drops its pickup.
  // moves, clump (chance a new bug copies a neighbour), set (bug colours fixed at
  // the start, [x, y, colour]), marks (how full the jar is, 0 to 1, when an item
  // drops), gold (how full when each golden firefly flies in), pre (items on the
  // board at the start), stars (moves left needed for 2 and 3 stars), tip (one line
  // shown until the first move).
  // need and stars were set by auto-playing each level with sim.js.
  var LEVELS = [
    { name: 'Reed Corner', w: 6, h: 6, rocks: [], frogs: [[0, 1, 4], [1, 4, 1], [2, 1, 1], [3, 4, 4]],
      need: 60, moves: 12, clump: 0.14, marks: [], gold: [], pre: [], stars: [6, 8], tutor: true,
      tip: 'Put your finger on the glowing frog, drag across the three shapes of its colour, then let go.' },
    { name: 'Stepping Stones', w: 6, h: 7, rocks: [], frogs: [[0, 0, 6], [1, 5, 0], [2, 1, 2], [3, 4, 5]],
      need: 100, moves: 8, clump: 0.14, marks: [], gold: [], pre: [], stars: [3, 5],
      tip: 'Draw across three or more shapes of a frog\u2019s colour, in any direction. A line of five or more ends with a splash.' },
    { name: 'Painted Shallows', w: 6, h: 7, rocks: [], frogs: [[0, 2, 3], [1, 3, 3], [2, 1, 1], [3, 4, 5]],
      need: 125, moves: 9, clump: 0.14, marks: [[0.2, 'paint'], [0.4, 'paint'], [0.6, 'moves'], [0.8, 'paint']], gold: [], pre: [['paint', 4, 1]], stars: [4, 6],
      tip: 'A petal counts as any colour. Draw your line through it to set it off.' },
    { name: 'Huddle Cove', w: 7, h: 7, rocks: [], frogs: [[0, 2, 5], [1, 5, 2], [2, 2, 2], [3, 4, 4]],
      need: 165, moves: 10, clump: 0.14, marks: [[0.2, 'paint'], [0.4, 'moves'], [0.6, 'paint'], [0.8, 'moves']], gold: [], pre: [['moves', 3, 1]], stars: [4, 6],
      tip: 'End your line beside another frog for a high five. Three together start a fight. All four make a Pond Smash.' },
    { name: 'Golden Hour', w: 7, h: 8, rocks: [], frogs: [[0, 1, 6], [1, 5, 1], [2, 3, 3], [3, 3, 5]],
      need: 290, moves: 10, clump: 0.14, marks: [[0.2, 'star'], [0.4, 'paint'], [0.6, 'star'], [0.8, 'paint']], gold: [0.08, 0.35, 0.6], pre: [['star', 4, 1]], stars: [4, 6],
      tip: 'Catch all three golden fireflies to finish with a Golden Feast. A firefly counts as any colour, so any frog can catch it.' },
    { name: 'Dragonfly Bend', w: 7, h: 8, rocks: [], frogs: [[0, 1, 1], [1, 5, 6], [2, 5, 1], [3, 1, 6]],
      need: 320, moves: 11, clump: 0.14, marks: [[0.2, 'fly'], [0.4, 'paint'], [0.6, 'moves'], [0.8, 'fly']], gold: [0.08, 0.35, 0.6], pre: [['fly', 2, 4]], stars: [5, 7], tip: '' },
    { name: 'Mossy Gate', w: 7, h: 8, rocks: [[3, 3], [3, 4]], frogs: [[0, 1, 6], [1, 5, 1], [2, 5, 5], [3, 1, 2]],
      need: 315, moves: 12, clump: 0.14, marks: [[0.18, 'paint'], [0.4, 'star'], [0.62, 'fly'], [0.82, 'moves']], gold: [0.08, 0.36, 0.62], pre: [], stars: [5, 7], tip: 'Stones block a line. Look for the route around them.' },
    { name: 'Heron Shadow', w: 7, h: 9, rocks: [[3, 4], [0, 4], [6, 4]], frogs: [[0, 2, 2], [1, 4, 2], [2, 2, 6], [3, 4, 6]],
      need: 325, moves: 12, clump: 0.14, marks: [[0.18, 'star'], [0.4, 'star'], [0.62, 'paint'], [0.82, 'moves']], gold: [0.08, 0.36, 0.62], pre: [], stars: [5, 7], tip: '' },
    { name: 'Lantern Reach', w: 7, h: 9, rocks: [[2, 2], [4, 2], [2, 6], [4, 6]], frogs: [[0, 3, 7], [1, 3, 1], [2, 1, 4], [3, 5, 4]],
      need: 340, moves: 13, clump: 0.14, marks: [[0.18, 'fly'], [0.4, 'paint'], [0.62, 'star'], [0.82, 'moves']], gold: [0.08, 0.36, 0.62], pre: [], stars: [5, 8], tip: '' },
    { name: 'Moonlit Deep', w: 7, h: 9, rocks: [[3, 4], [1, 2], [5, 6], [2, 6], [4, 2]], frogs: [[0, 1, 4], [1, 5, 4], [2, 3, 1], [3, 3, 7]],
      need: 370, moves: 14, clump: 0.14, marks: [[0.2, 'paint'], [0.4, 'star'], [0.6, 'moves'], [0.8, 'fly']], gold: [0.08, 0.36, 0.62], pre: [], stars: [6, 9], tip: '' }
  ];
  // Ponds 11 to 50 follow a recipe: the same seven-wide pond, with more stones and
  // a changing mix of pickups the further up the river you go. JARS holds each one's
  // jar size, set by auto-play with tune.js.
  var NAMES = ['Willow Bank', 'Cattail Run', 'Otter Slide', 'Pebble Ford', 'Misty Hollow', 'Fern Gully', 'Turtle Rock', 'Sunken Log', 'Minnow Pool', 'Heron Marsh',
    'Bramble Creek', 'Firefly Glade', 'Mudskipper Flat', 'Clover Bend', 'Driftwood Bay', 'Newt Nook', 'Rushing Weir', 'Lotus Court', 'Kingfisher Perch', 'Beaver Dam',
    'Thistle Brook', 'Glow Worm Cave', 'Slippery Steps', 'Midge Meadow', 'Old Mill Pond', 'Tadpole Deep', 'Echo Falls', 'Moss Garden', 'Starlit Shoal', 'Bulrush Maze',
    'Amber Shallows', 'Whisper Reeds', 'Crane Landing', 'Stonefly Rapids', 'Hidden Spring', 'Twilight Fen', 'Raincatcher Pool', 'Thunder Weir', 'Silver Source', 'Frog King\u2019s Pond'];
  var JARS = [380, 410, 410, 440, 310, 410, 425, 450, 410, 470, 450, 440, 430, 410, 400, 470, 375, 430, 425, 495, 445, 380, 460, 550, 470, 510, 440, 510, 290, 450, 500, 505, 280, 385, 485, 495, 280, 425, 370, 555];
  (function () {
    var kinds = ['paint', 'star', 'fly', 'moves'];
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
      var marks = [0.2, 0.4, 0.6, 0.8].map(function (at, i) { return [at, kinds[(k + i * 2 + Math.floor(rnd() * 2)) % kinds.length]]; });
      LEVELS.push({ name: NAMES[k], w: w, h: h, rocks: rocks, frogs: frogs, need: JARS[k] || 340 + k * 6, moves: 12 + k % 4, clump: 0.14,
        marks: marks, gold: [0.08, 0.36, 0.62], pre: [], stars: [5, 7], tip: '' });
    }
  })();
  // Ponds 11 to 50 in order. A number after eat: how many colours have to be eaten. A star marks the last pond of each look (PER in
  // assets.js), where a casual player loses two or three times first. The screens call it the Final Challenge.
  // Ponds 1 to 25 only ask for a full bar (feedback: "At least the first 25 stages should just be nothing. Add these in slowly and
  // gradually"). After that one new thing every five ponds, first on an ordinary pond: 26 colours to eat, 31 a clock (TIMED),
  // 36 fireflies, 41 mud, 46 baby frogs. Lotus buds, ice, sunflowers and crowns wait for the ponds after 50.
  var ORDER = ('plain plain plain plain plain plain plain plain plain plain ' + 'plain plain plain plain plain* eat1 plain eat1 plain eat2 ' +
    'plain eat1 plain plain eat2 glow eat1 plain glow eat2 ' + 'mud plain glow mud eat2 rescue plain rescue mud rescue*').split(' ');

  // Pond types. mud: muddy pads, washed when the shape on them is caught (goal).
  // ice: frozen shapes, cracked by a line that passes beside them or by a splash.
  // rescue: baby frogs that must drop to the bottom (goal). lotus: buds that open
  // when a line ends beside them or a splash reaches them (goal). eat: a number
  // of each colour to eat (L.eat, by colour) instead of filling the jar.
  // glow: golden fireflies to catch (L.glow); two are out on the pond at a time.
  // On both the jar shows how far along the goal is.
  var TIPS = {
    eat: 'Eat as many of each colour as the goal says. Splashes and pickups count too.',
    glow: 'Catch the golden fireflies. Any frog can take one, with a line or a splash.',
    mud: 'Muddy pads! Catch the shape on a muddy pad to wash it. Wash them all to win.',
    ice: 'Frozen shapes cannot be eaten. Draw a line right beside the ice, or splash it, to crack it open.',
    rescue: 'Baby frogs are stuck! Clear the shapes under them so they drop to the bottom. Save them all to win.',
    lotus: 'A lotus bud opens when a line ends right beside it, or a splash reaches it. Open them all to win.'
  };
  function dress(L, kind, k, seed, ice) { // ice: [how many, layers], for the ponds after 50
    var taken = {};
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    L.rocks.forEach(function (r) { taken[r[0] + ',' + r[1]] = true; });
    L.frogs.forEach(function (f) { taken[f[1] + ',' + f[2]] = true; });
    L.pre.forEach(function (q) { taken[q[1] + ',' + q[2]] = true; });
    function many(n, y0, y1) {
      var out = [];
      for (var guard = 0; out.length < n && guard < 400; guard++) {
        var x = Math.floor(rnd() * L.w), y = y0 + Math.floor(rnd() * (y1 - y0 + 1)), key = x + ',' + y;
        if (taken[key]) continue;
        taken[key] = true; out.push([x, y]);
      }
      return out;
    }
    L.kind = kind;
    if (kind === 'plain' && !ice) return;
    L.tip = TIPS[kind];
    if (kind.slice(0, 3) === 'eat') {
      var cols = +kind[3] || 1; kind = L.kind = 'eat'; L.goal = 'eat'; L.tip = TIPS.eat; L.gold = []; L.eat = [0, 0, 0, 0];
      for (var ec = 0; ec < cols; ec++) L.eat[(2 + k + ec) % 4] = 30; // how many is set by NEEDS below
    }
    if (kind === 'glow') { L.goal = 'glow'; L.gold = []; L.glow = 5; }
    if (kind === 'ice') L.ice = many(Math.min(16, 8 + Math.floor(k / 3)), 1, L.h - 1).map(function (q, i) { return [q[0], q[1], k >= 8 && i % 2 === 0 ? 2 : 1]; });
    if (kind === 'rescue') { L.goal = 'rescue'; L.babies = many(Math.min(5, 3 + Math.floor(k / 12)), 0, 1); }
    if (kind === 'lotus') { L.goal = 'lotus'; L.buds = many(Math.min(8, 4 + Math.floor(k / 6)), 1, L.h - 2); }
    // What makes up for the extra job: two more moves, a smaller jar, and two pickups waiting on the pond.
    var extra = many(2, 2, L.h - 2);
    L.pre = L.pre.concat(extra.map(function (q, i) { return [i ? (k % 2 ? 'bomb' : 'fly') : 'moves', q[0], q[1]]; }));
    if (kind === 'mud') { L.goal = 'mud'; L.mud = many(Math.min(24, 12 + Math.floor(k / 2)), 0, L.h - 1); }
    if (L.goal === 'mud') L.spots = L.mud.concat(many(6, 0, L.h - 1));
    if (L.goal === 'rescue') L.spots = L.babies.concat(many(6, 0, 1));
    if (L.goal === 'lotus') L.spots = L.buds.concat(many(6, 1, L.h - 2));
    if (ice) L.ice = many(ice[0], 1, L.h - 1).map(function (q, i) { return [q[0], q[1], ice[1] > 1 && i % 2 === 0 ? 2 : 1]; });
    L.moves += kind === 'rescue' ? 2 : 1;
    L.need = Math.round(L.need * (kind === 'ice' ? 1 : 0.85) / 5) * 5;
  }
  for (var gi = 10; gi < 50; gi++) {
    var type = ORDER[gi - 10];
    LEVELS[gi].tough = type.indexOf('*') > 0;
    dress(LEVELS[gi], type.replace('*', ''), gi - 9, 5003 + gi * 977);
  }
  LEVELS.forEach(function (L, i) { if (i < 37) L.gold = []; }); // nor the golden fireflies that are a bonus: they follow pond 36, the first that is about them

  // No stones on the map's ponds (feedback: "the stones that block lines are just annoying and make the game feel bad"). The
  // daily ponds keep theirs: older scores and wins were made with them.
  LEVELS.forEach(function (L) { L.rocks = []; if (/^Stones/.test(L.tip)) L.tip = ''; });

  var GLOW = 10; // how much of the jar a firefly fills on a firefly pond, and a pad, baby or bud on theirs
  // Timed ponds race a clock instead of counting moves: from pond 31 on, about three in ten, never two in a row and never a Final Challenge.
  // L.time is in seconds; L.moves only sizes the finish of such a pond.
  // Set by tune.js so an ordinary player wins the share meant for that pond; 0 leaves it as it is.
  var NEEDS = [120, 125, 155, 205, 175, 170, 165, 205, 215, 315, 420, 480, 405, 440, 630, 440, 435, 525, 550, 640, 450, 560, 500, 530, 645, 135, 530, 155, 555, 390, 350, 180, 600, 370, 350, 58, 130, 800, 68, 230, 147, 720, 45, 158, 440, 34, 395, 38, 184, 52];
  var TASKS = { mud: 'mud', rescue: 'babies', lotus: 'buds' }; // where a level lists what its task is about
  var OUT = { rescue: 4, lotus: 6, mud: 14 }; // babies, buds and muddy pads on the pond at once; the next ones come when there is room
  function size(L, n) { // how much a pond asks for: shapes in the jar, shapes to eat in all, fireflies, or pads, babies or buds
    if (TASKS[L.goal] && !L.daily) { // the pond starts with as many as fit (L.spots has room for more), the rest come later
      L.many = Math.max(2, Math.round(n));
      L[TASKS[L.goal]] = L.spots.slice(0, Math.min(L.many, OUT[L.goal])); L.need = L.many * GLOW; return;
    }
    if (L.goal === 'eat') {
      var cols = L.eat.filter(Boolean).length, each = Math.max(10, Math.round(n / cols / 5) * 5);
      L.eat = L.eat.map(function (v) { return v ? each : 0; }); L.need = each * cols;
    } else if (L.goal === 'glow') { L.glow = Math.max(2, Math.round(n)); L.need = L.glow * GLOW; }
    else L.need = Math.round(n / 5) * 5;
  }
  LEVELS.forEach(function (L, i) { size(L, NEEDS[i] || (L.goal === 'glow' ? L.glow : L.goal === 'eat' ? 40 * L.eat.filter(Boolean).length : L.need)); });
  var TIMED = [31, 34, 37, 40, 43, 47];
  TIMED.forEach(function (n) { LEVELS[n - 1].time = 50; }); // the seconds are in FEWER below
  // A lucky bubble is two moves but only five seconds, so a pond that had a clock had more of them than its moves can take:
  // those keep their last one, and the others are another helper.
  LEVELS.forEach(function (L, i) {
    if (i < 8 || L.tough || L.time) return;
    var kinds = ['bomb', 'fly', 'rainbow'], n = i, last = -1;
    L.marks.forEach(function (m, k) { if (m[1] === 'moves') last = k; });
    L.marks = L.marks.map(function (m, k) { return m[1] === 'moves' && k !== last ? [m[0], kinds[n++ % 3]] : m; });
    L.pre = (L.pre || []).map(function (q) { return q[0] === 'moves' ? [kinds[n++ % 3]].concat(q.slice(1)) : q; });
  });
  // Rounds are a sixth shorter since frogs together pay a share of the jar: the bonuses do more of the work, and with the
  // old number of moves the jars had to grow until an ordinary line hardly showed.
  LEVELS.forEach(function (L, i) { if (i > 4) L.moves = Math.round(L.moves * 0.85); });
  [5, 6, 8].forEach(function (n) { LEVELS[n - 1].moves = 8; }); // easy ones are over before they drag
  // Seconds or moves for each pond (version 38). Between 15 and 50 moves on every pond that counts them. Set together with NEEDS.
  var LIMIT = { 1: 15, 2: 15, 3: 15, 4: 15, 5: 15, 6: 15, 7: 15, 8: 16, 9: 16, 10: 16, 11: 15, 12: 15, 13: 15, 14: 15, 15: 15, 16: 15, 17: 15, 18: 15, 19: 15, 20: 15, 21: 15, 22: 15, 23: 15, 24: 15, 25: 16, 26: 15, 27: 15, 28: 15, 29: 16, 30: 16, 31: 60, 32: 17, 33: 16, 34: 60, 35: 18, 36: 18, 37: 60, 38: 18, 39: 18, 40: 60, 41: 19, 42: 21, 43: 60, 44: 20, 45: 18, 46: 19, 47: 60, 48: 21, 49: 22, 50: 18 };
  Object.keys(LIMIT).forEach(function (n) { var L = LEVELS[n - 1]; if (L.time) L.time = LIMIT[n]; else L.moves = LIMIT[n]; });

  // Points for one, two and three stars on each pond, set by stars.js.
  var POINTS = [[5700, 7200, 8300], [5400, 6900, 8400], [8200, 10100, 13300], [11400, 15100, 18100], [8400, 13000, 15900], [11200, 13600, 15900], [10200, 13700, 16000], [11000, 13900, 19500], [10300, 14100, 19800], [17500, 20900, 25600], [24900, 35200, 41600], [27000, 37700, 45000], [23000, 30300, 36700], [25700, 35700, 41600], [38900, 51000, 58900], [28800, 36100, 42400], [23000, 34800, 41500], [33200, 42400, 49400], [36800, 48400, 54800], [34600, 51000, 59100], [29700, 37000, 42600], [36800, 45500, 52800], [31300, 40700, 47100], [33600, 43800, 53100], [35000, 45000, 56500], [20900, 26400, 31300], [33600, 43100, 49500], [25600, 31500, 41800], [35900, 45100, 53000], [35000, 49400, 63100], [24000, 30200, 37300], [31000, 37700, 48300], [41400, 47800, 57200], [26900, 32900, 38200], [39400, 47500, 57600], [58800, 73100, 84000], [19400, 24100, 29700], [51900, 67200, 78200], [58800, 67300, 79500], [26800, 34200, 42700], [48100, 56100, 64800], [49000, 59600, 66800], [39800, 44300, 50100], [52300, 64300, 73400], [42800, 51300, 63500], [53300, 59400, 64800], [27000, 34100, 38900], [57000, 74500, 83100], [48900, 61700, 70300], [50700, 61500, 69500]];
  LEVELS.forEach(function (L, i) { L.points = POINTS[i]; });

  // Twists: a surprise on about one pond in five, never two on a pond and never on a daily pond.
  // sun: sunflowers that stand on their pads like stones. A line passing beside one wakes it; after SUN_LINES lines it
  // bursts, catches every shape within SUN_REACH pads, SUN_MULT times over, and adds a bonus, and closes again.
  // both: sunflowers and a crown on one pond, from pond 226 on.
  // crown: one frog wears the crown. Its line counts CROWN_MULT times and adds a bonus, then the crown hops to the frog nearest to it.
  // They have to feel big or they are only in the way: these lines fill about three times as much as an ordinary one.
  var TWISTS = {}; // none on the first 50 ponds, they come later. A pond's number: 'sun' or 'crown'
  var SUNS = 2, SUN_LINES = 2, SUN_REACH = 3, SUN_MULT = 3, CROWN_MULT = 3; // what they add on top: sun and crown in EXTRA and JOB
  Object.keys(TWISTS).forEach(function (n) { // no lucky bubble on these ponds: with two more moves on top they could hardly be lost
    var L = LEVELS[n - 1]; L.twist = TWISTS[n];
    function calm(k) { return k === 'moves' ? 'paint' : k; }
    L.marks = L.marks.map(function (q) { return [q[0], calm(q[1])]; }); L.pre = L.pre.map(function (q) { return [calm(q[0])].concat(q.slice(1)); });
  });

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

  // Every try at a pond is laid out afresh (v27): the same goal, moves, pickups and number of stones, but the frogs,
  // stones, ice and goal pieces sit elsewhere. LAYOUTS lists, for each pond, the layouts that layouts.js found to be
  // as hard as the pond's own (which is number 0). The daily ponds are never moved.
  var LAYOUTS = [null, [1001, 1002, 1003, 1004, 1005, 1006, 1007], [2001, 2002, 2003, 2004, 2005, 2006, 2007], [3001, 3002, 3003, 3004, 3005, 3006, 3007], [4001, 4002, 4003, 4004, 4005, 4006, 4007], [5001, 5002, 5003, 5004, 5005, 5006, 5008], [6001, 6002, 6003, 6004, 6005, 6006, 6007], [7001, 7002, 7003, 7004, 7005, 7006, 7007], [8001, 8002, 8003, 8004, 8005, 8007, 8008], [9001, 9002, 9003, 9004, 9005, 9006, 9007], [10001, 10004, 10005, 10006, 10008, 10012], [11001, 11002, 11005, 11006, 11007, 11008, 11009], [12001, 12002, 12003, 12004, 12005, 12007, 12008], [13001, 13002, 13003, 13004, 13005, 13007, 13008], [14002, 14003, 14004, 14006, 14008, 14009, 14011], [15001, 15002, 15003, 15004, 15005, 15006, 15007], [16001, 16002, 16003, 16004, 16006, 16007, 16008], [17002, 17003, 17004, 17006, 17007, 17009, 17010], [18003, 18004, 18013, 18021, 18022, 18031], [19005, 19006, 19007, 19008, 19016, 19020, 19025], [20010, 20016, 20020, 20023, 20033, 20035, 20040], [21005, 21006, 21011, 21012, 21014, 21015, 21016], [22004, 22005, 22006, 22007, 22008, 22009, 22011], [23002, 23005, 23006, 23011, 23012, 23016, 23018], [24001, 24003, 24004, 24005, 24006, 24007, 24008], [25001, 25005, 25007, 25008, 25010, 25015, 25016], [26001, 26002, 26003, 26004, 26005, 26006, 26008], [27001, 27004, 27005, 27007, 27008, 27009, 27012], [28002, 28005, 28006, 28007, 28009, 28010, 28012], [29001, 29003, 29005, 29006, 29007, 29008, 29009], [30001, 30002, 30003, 30004, 30006, 30007, 30008], [31002, 31003, 31005, 31006, 31007, 31009, 31012], [32001, 32002, 32003, 32004, 32007, 32010, 32013], [33004, 33005, 33007, 33010, 33011, 33012, 33013], [34002, 34004, 34005, 34006, 34007, 34008, 34010], [35004, 35005, 35006, 35009, 35012, 35014], [36001, 36005, 36006, 36007, 36011, 36012, 36013], [37001, 37002, 37003, 37004, 37005, 37006, 37007], [38005, 38006, 38007, 38008, 38011, 38012, 38014], [39001, 39002, 39004, 39005, 39006, 39007], [40001, 40002, 40003, 40005, 40007, 40008, 40009], [41001, 41003, 41006, 41007, 41009, 41014], [42001, 42002, 42003, 42004, 42005, 42006, 42007], [43003, 43004, 43012, 43013, 43015, 43016], [44004, 44005, 44006, 44020, 44034, 44048], [45002, 45003, 45008, 45016, 45017, 45018, 45019], [46001, 46002, 46004, 46005, 46006, 46007, 46008], [47001, 47002, 47003, 47005, 47006, 47008, 47009], [48001, 48003, 48004, 48005, 48008, 48012, 48014], [49018, 49019, 49022, 49025, 49027, 49031]];
  var SPOTS = [[[1, 1], [5, 6], [5, 1], [1, 6]], [[3, 1], [3, 6], [1, 4], [5, 3]], [[2, 2], [4, 5], [4, 2], [2, 5]], [[0, 3], [6, 4], [3, 0], [3, 7]], [[1, 2], [5, 5], [4, 1], [2, 6]], [[0, 1], [6, 6], [5, 2], [1, 5]]];
  function relay(L, n) { // layout number n of a pond
    if (!n) return L;
    var seed = (n * 2654435761) >>> 0, used = {}, M = {}, k;
    function die() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    function spot(y0, y1) {
      for (var g = 0; g < 600; g++) {
        var x = Math.floor(die() * L.w), y = y0 + Math.floor(die() * (y1 - y0 + 1));
        if (!used[x + ',' + y]) { used[x + ',' + y] = true; return [x, y]; }
      }
      return null;
    }
    for (k in L) M[k] = L[k];
    for (k = 0; k < 8; k++) die();
    var from = L.w === 7 && L.h >= 8 ? SPOTS[Math.floor(die() * SPOTS.length)] : L.frogs.map(function (f) { return [f[1], f[2]]; });
    var mx = die() < 0.5, my = die() < 0.5, deal = [0, 1, 2, 3];
    for (k = 3; k > 0; k--) { var j = Math.floor(die() * (k + 1)), t = deal[k]; deal[k] = deal[j]; deal[j] = t; }
    M.frogs = L.frogs.map(function (f, i) {
      var p = from[deal[i]], x = mx ? L.w - 1 - p[0] : p[0], y = my ? L.h - 1 - p[1] : p[1];
      used[x + ',' + y] = true; return [f[0], x, y];
    });
    M.rocks = [];
    while (M.rocks.length < L.rocks.length) { // stones in mirrored pairs
      var a = spot(1, L.h - 2), b = [L.w - 1 - a[0], L.h - 1 - a[1]];
      M.rocks.push(a);
      if (M.rocks.length < L.rocks.length && !used[b[0] + ',' + b[1]]) { used[b[0] + ',' + b[1]] = true; M.rocks.push(b); }
    }
    function move(list, y0, y1) { return list && list.map(function (q) { var p = spot(y0, y1); return q.length > 2 ? p.concat(q.slice(2)) : p; }); }
    M.babies = move(L.babies, 0, 1); M.buds = move(L.buds, 1, L.h - 2); M.ice = move(L.ice, 1, L.h - 1);
    M.pre = L.pre.map(function (q) { return [q[0]].concat(spot(2, L.h - 2)); });
    M.mud = move(L.mud, 0, L.h - 1);
    return M;
  }

  // The ponds after 50 are in ponds.js, which hands them over one at a time, so that a change to them leaves this file, and with
  // it the score server, alone. P: { name, kind (as in ORDER), ice: [how many, layers], twist, time or moves, need (as in NEEDS),
  // points, layouts, tough }. The rest of the recipe is that of ponds 11 to 50.
  function addPond(P) {
    var n = LEVELS.length, k = n - 10, seed = 9001 + n * 7919, kinds = ['paint', 'star', 'fly', P.time ? 'moves' : 'bomb'];
    var die = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    var L = { name: P.name, w: 7, h: k % 2 ? 9 : 8, rocks: [], need: 400, moves: P.moves || 20, clump: 0.14, pre: [], stars: [5, 7], tip: '', tough: !!P.tough,
      frogs: SPOTS[k % SPOTS.length].map(function (q, c) { return [(c + k) % 4, q[0], q[1]]; }).sort(function (a, b) { return a[0] - b[0]; }),
      marks: [0.2, 0.4, 0.6, 0.8].map(function (at, i) { return [at, kinds[(k + i * 2 + Math.floor(die() * 2)) % 4]]; }), gold: [0.08, 0.36, 0.62] };
    LEVELS.push(L);
    dress(L, P.kind, k, 5003 + n * 977, P.ice);
    if (!L.goal) L.tip = '';
    var last = ['rainbow', 'fly', 'star'][n % 3], one = !P.time && !P.twist && !P.tough && n % 2; // a lucky bubble is worth two moves: one at most, on some ponds
    L.pre = L.pre.map(function (q) { return q[0] === 'moves' && !P.time ? [last].concat(q.slice(1)) : q; });
    if (one) L.marks[n % 4] = [L.marks[n % 4][0], 'moves'];
    L.moves = P.moves || 20; if (P.time) L.time = P.time;
    if (P.twist) L.twist = P.twist;
    size(L, P.need); L.points = P.points || [0, 0, 0]; LAYOUTS[n] = P.layouts || null;
    return L;
  }

  // seed: the shapes' colours. layout: which of the pond's layouts to use; left out, the seed picks one.
  function newGame(index, seed, layout) {
    var L = LEVELS[index], all = L.daily ? [0] : [0].concat(LAYOUTS[index] || []);
    if (layout === undefined) layout = all[(seed >>> 3) % all.length];
    L = relay(L, layout);
    var S = {
      level: index, w: L.w, h: L.h, grid: new Array(L.w * L.h).fill(null), frogs: [], colors: [],
      jar: 0, need: L.need, moves: L.moves, crowns: 0, goldSent: 0, markIdx: 0, score: 0,
      n: 0, mult: 1, combo: 0, fired: {}, fights: 0, lure: 0, pairs: [], over: null, seed: seed | 0, quiet: false,
      goal: L.goal || null, eat: L.eat ? L.eat.slice() : null, left: 0, total: 0, mud: null, layout: layout
    };
    L.rocks.forEach(function (r) { put(S, r[0], r[1], { t: 'rock' }); });
    L.frogs.forEach(function (f, i) {
      S.frogs.push({ id: i, c: f[0], x: f[1], y: f[2], charge: 0 });
      S.colors.push(f[0]);
      put(S, f[1], f[2], { t: 'frog', id: i });
    });
    L.pre.forEach(function (p) { put(S, p[1], p[2], { t: 'item', k: p[0] }); });
    (L.buds || []).forEach(function (b) { put(S, b[0], b[1], { t: 'bud' }); });
    if (L.daily) (L.babies || []).forEach(function (b) { put(S, b[0], b[1], { t: 'baby' }); });
    (L.ice || []).forEach(function (b) { put(S, b[0], b[1], { t: 'ice', n: b[2], c: bugColour(S, b[0], b[1]) }); });
    if (L.mud) { S.mud = new Array(L.w * L.h).fill(0); L.mud.forEach(function (m) { S.mud[m[1] * L.w + m[0]] = 1; }); }
    if (L.twist) twist(S, L.twist);
    if (!L.daily && L.babies) { // baby frogs start somewhere else on every try
      var free = [];
      for (var i = 0; i < S.w * BABY_ROWS; i++) if (!S.grid[i]) free.push({ x: i % S.w, y: Math.floor(i / S.w) });
      nursery(S, free, L.babies.length).forEach(function (c) { put(S, c.x, c.y, { t: 'baby' }); });
    }
    S.left = S.total = S.eat ? L.need : L.glow || (L[TASKS[S.goal]] || []).length;
    for (var y = 0; y < S.h; y++) for (var x = 0; x < S.w; x++) {
      if (!at(S, x, y)) put(S, x, y, { t: 'bug', c: bugColour(S, x, y), gold: false });
    }
    (L.set || []).forEach(function (b) { var g = at(S, b[0], b[1]); if (g && g.t === 'bug') g.c = b[2]; });
    openMoves(S, allBugs(S), S.frogs.length); // every frog starts with a line to draw
    if (!offers(S)) shuffle(S, null);
    glows(S, allBugs(S));
    S.pairs = pairsOf(S);
    S.shuffles = SHUFFLES;
    S.need = L.need;
    if (!L.daily && TASKS[S.goal]) { S.solo = true; S.credit = 0; S.left = S.total = L.many; S.need = S.total * GLOW; }
    return S;
  }
  // Where the next n baby frogs go, out of these free pads: by chance, in the top rows, each in a column without a baby if there is one,
  // and with at least three loose pads to fall through.
  var BABY_ROWS = 4;
  function nursery(S, cells, n) {
    var taken = {}, out = [];
    S.grid.forEach(function (g, i) { if (g && g.t === 'baby') taken[i % S.w] = true; });
    cells = cells.filter(function (c) {
      var under = 0; for (var y = c.y + 1; y < S.h; y++) if (!fixed(at(S, c.x, y))) under++;
      return c.y < BABY_ROWS && under >= 3;
    });
    while (out.length < n && cells.length) {
      var open = cells.filter(function (c) { return !taken[c.x]; }), c = pick(S, open.length ? open : cells);
      taken[c.x] = true; out.push(c); cells = cells.filter(function (q) { return q !== c; });
    }
    return out;
  }
  function twist(S, kind) {
    if (kind !== 'sun') S.crown = Math.floor(rnd(S) * S.frogs.length);
    if (kind === 'crown') return;
    var spots = [], suns = [];
    for (var y = 1; y < S.h - 1; y++) for (var x = 0; x < S.w; x++) { // on a free, clean pad, a step away from the frogs
      if (!at(S, x, y) && !(S.mud && S.mud[y * S.w + x]) && !anyFrogTouches(S, x, y)) spots.push([x, y]);
    }
    while (suns.length < SUNS && spots.length) {
      var p = pick(S, spots); suns.push(p); put(S, p[0], p[1], { t: 'sun', n: 0 });
      spots = spots.filter(function (q) { return Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])) > 2; });
    }
  }
  // The line has passed: sunflowers beside it wake up or burst.
  function shine(S, f, path, ev) {
    around(S, path, 1, 'sun').forEach(function (q) {
      var g = at(S, q[0], q[1]), burst = ++g.n >= SUN_LINES;
      if (burst) g.n = 0;
      ev.push({ e: 'sun', x: q[0], y: q[1], n: g.n, burst: burst });
      if (!burst) return;
      var mult = S.mult, base = S.base; S.mult += SUN_MULT - 1; S.base = (S.base || 1) + SUN_MULT - 1; // what it catches counts more, like a crown line
      blastAround(S, f, { x: q[0], y: q[1] }, SUN_REACH, ev);
      S.mult = mult; S.base = base;
      boon(S, 'sun', q[0], q[1], ev);
    });
  }
  // The frog with the crown has had its line: its share of the bar, and the crown hops on.
  function pass(S, f, ev) {
    var next = S.frogs.filter(function (g) { return g !== f; }).sort(function (a, b) {
      return Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y) || a.id - b.id;
    })[0];
    boon(S, 'crown', f.x, f.y, ev);
    if (!next) return;
    S.crown = next.id;
    ev.push({ e: 'crown', from: f.id, to: next.id });
  }
  // Firefly ponds: two golden fireflies are out until the last ones are caught, and a line of seven or more brings a third. spots: [bug, x, y] they may land on.
  function glows(S, spots) {
    var out = [];
    if (S.goal !== 'glow') return out;
    var here = S.grid.filter(function (g) { return g && g.t === 'bug' && g.gold; }).length;
    while (here < Math.min(2 + S.lure, S.left) && spots.length) {
      var calm = spots.filter(function (q) { return !anyFrogTouches(S, q[1], q[2]); }), q = pick(S, calm.length ? calm : spots);
      q[0].gold = true; here++; out.push(q);
      spots = spots.filter(function (o) { return o !== q; });
    }
    return out;
  }
  // A pickup handed out at the start (the win streak's gift). It lands near the middle, beside no frog. Returns its pad.
  function gift(S, kind) {
    var best = null, bd = 1e9;
    allBugs(S).forEach(function (q) {
      var d = Math.hypot(q[1] - (S.w - 1) / 2, q[2] - (S.h - 1) / 2) + (anyFrogTouches(S, q[1], q[2]) ? 50 : 0);
      if (d < bd) { bd = d; best = q; }
    });
    if (!best) return null;
    put(S, best[1], best[2], { t: 'item', k: kind });
    return [best[1], best[2]];
  }
  // Saved bugs (version 38): the player chooses the bug and it drops onto a random shape (feedback: "It's too easy to add them
  // where i pick"), up to SAVED_MAX of them a try. Costs no move.
  // Never in the daily modes.
  // Version 41, "the bug reward sucks, the bomb bug feels pretty useless": a saved bug (sv) adds SAVED_SHARE of the goal on top of what it
  // does, and a saved bomb clears the whole pond. The bugs a pond has of its own don't get this: about 20 bombs go off in a game.
  var SAVED_MAX = 3, SAVED_SHARE = 0.05;
  function goalSize(S) { return S.solo || S.goal === 'glow' ? S.total : S.eat ? LEVELS[S.level].eat.reduce(function (a, b) { return a + b; }, 0) : S.need; }
  function savedBonus(S, x, y, ev) { if (!done(S)) boon(S, 'saved', x, y, ev, S.solo || S.goal === 'glow' ? SAVED_SHARE * S.total : Math.round(SAVED_SHARE * goalSize(S))); }
  function canPlace(S, x, y) {
    var g = !S.over && !LEVELS[S.level].daily && (S.saved || 0) < SAVED_MAX && inside(S, x, y) && at(S, x, y);
    return !!g && g.t === 'bug' && !g.gold;
  }
  function place(S, x, y, kind) {
    if (!canPlace(S, x, y)) return false;
    put(S, x, y, { t: 'item', k: kind, sv: 1 }); S.saved = (S.saved || 0) + 1;
    return true;
  }
  // Where a saved bug may drop: shapes that are in reach of a line right now, so it is never wasted. A pond with no such shape
  // offers any shape at all.
  function spots(S) {
    var ok = {}, any = [], x, y, B = bounces(S);
    S.frogs.forEach(function (f) {
      var far = {}, q = [[f.x, f.y, 0]];
      function next(p, first) { return steps(S, p[0], p[1], B, first).filter(function (n) { return inside(S, n[0], n[1]) && food(f, at(S, n[0], n[1])); }); }
      (function go(cur) { // every line of MIN pads
        if (cur.length > MIN) { cur.slice(1).forEach(function (n) { ok[n] = true; }); return; }
        next(cur[cur.length - 1], cur.length === 1).forEach(function (n) { if (!cur.some(function (c) { return c[0] === n[0] && c[1] === n[1]; })) go(cur.concat([[n[0], n[1]]])); });
      })([[f.x, f.y]]);
      for (var h = 0; h < q.length; h++) next(q[h], !h).forEach(function (n) { // and pads further away than that
        var k = n[0] + ',' + n[1]; if (far[k]) return;
        far[k] = true; q.push([n[0], n[1], q[h][2] + 1]); if (q[h][2] + 1 >= MIN) ok[k] = true;
      });
    });
    for (y = 0; y < S.h; y++) for (x = 0; x < S.w; x++) if (canPlace(S, x, y)) any.push([x, y]);
    var good = any.filter(function (p) { return ok[p]; });
    return good.length ? good : any;
  }
  // Pieces that never move or fall.
  function fixed(g) { return !!g && (g.t === 'rock' || g.t === 'ice' || g.t === 'bud' || g.t === 'bloom' || g.t === 'sun'); }
  // n shapes go into the jar. c: the colour they count for on an "Eat 30 Red" pond. A firefly pond's jar only fills with fireflies.
  // A line's bonus counts like shapes of that frog's own colour (v27).
  function gain(S, n, c) {
    if (S.goal === 'glow') return 0;
    if (S.solo) return 0; // the task alone fills the bar: see did()
    if (S.eat) { n = Math.min(n, S.eat[c]); S.eat[c] -= n; S.left -= n; }
    S.jar += n;
    return n;
  }
  var LINE_JAR = [8, 30, 64, 110], MIX_JAR = 6; // what a long line (see BITES) and each pickup of a mix add to the jar of a daily pond
  // The Daily Challenge has shares of its own, and its long lines (see BITES) pay one too: when only a Pond Smash paid,
  // nearly every win had one in it. Here a smash and a fight pay about the same (a smash also catches the whole pond), and it takes several of anything.
  var CHALLENGE = { line: [0, 0.015, 0.05, 0.1], duo: 0.02, fight: 0.13, smash: 0.12 };
  // Quick streak, on ponds that count moves: a line started within QUICK_MS of getting the pond back fills the jar a
  // little more, and more again for each one after it. The screen does the timing (ui.js) and passes quick to draw();
  // nothing here reads a clock. The daily modes have no streak, and taking your time costs nothing.
  var QUICK_MS = 3000;
  function hurry(S, f, quick, ev) {
    var L = LEVELS[S.level]; S.streak = quick && !L.daily && !L.time ? (S.streak || 0) + 1 : 0;
    if (S.streak) boon(S, 'quick', f.x, f.y, ev, extra(S, 'quick', S.streak - 1));
  }
  function share(S, kind) { return LEVELS[S.level].daily === 'race' ? 0 : CHALLENGE[kind]; } // of the goal, on a daily pond only
  // Honest counting (version 38, feedback: "why does it say collect 1000 red ... then i collect like 2 lots of 7 red with some
  // bonuses and it adds up to 1000"). On the ponds of the map one shape counts as one, one pad as one, and every bonus adds a
  // number of them that the screen shows. Nothing pays a share of the goal any more, so a bigger goal is a harder pond.
  // EXTRA: in shapes, for the ponds that count shapes. JOB: in pads, babies, buds or fireflies, for the ponds that count those;
  // parts of one wait in S.credit. bugs: by how many pickups the line took, whatever kind, on top of what they catch themselves.
  // line: by how long the line is (BITES). pick: for each pickup a Pond Smash gathers. The daily modes keep their own rules.
  var EXTRA = { line: [1, 2, 4, 7], perfect: 1, chain: [0, 0, 1, 2, 3, 4], bugs: [0, 2, 6, 15, 30, 50, 80], quick: [1, 1, 2, 2], duo: 2, fight: 6, pick: 3, sun: 4, crown: 4 };
  var JOB = { line: [0, 0.3, 0.6, 1], bugs: [0, 1, 2, 4, 7, 10, 15], quick: [0.1, 0.15, 0.2, 0.25], duo: 0.3, fight: 1, pick: 1, sun: 3, crown: 8 };
  // What rains down after a Pond Smash has cleared the pond: baby frogs, lotus flowers, fireflies, water that washes pads, or
  // shapes (of every colour still asked for), and pick more for each pickup the frogs gathered. Feedback: "when i get the frog
  // smash it should clear the screen and drop extra frogs".
  // Version 40, "when im getting pond smash and collecting all the bonuses, are they going off?": both grow with the goal, so a smash is
  // as big an event on pond 300 as on pond 30. The rain is at least RAIN_SHARE of it, and every pickup the frogs gathered bursts into a
  // PICK_SHARE batch of its own (never less than pick in EXTRA and JOB), with its number on the screen.
  var RAIN = { rescue: 12, lotus: 14, mud: 24, glow: 12, eat: 20, plain: 80 }, RAIN_SHARE = 0.16, PICK_SHARE = 0.03;
  var BUGS_PTS = [0, 500, 3000, 10000, 25000, 60000, 100000];
  function extra(S, kind, n) {
    var v = (S.solo || S.goal === 'glow' ? JOB : EXTRA)[kind];
    return v === undefined ? 0 : v.length ? v[Math.min(v.length - 1, n)] : v;
  }
  function lineBonus(S, n) { // what a line of n shapes adds to the jar
    var b = 0, daily = LEVELS[S.level].daily;
    BITES.forEach(function (q, i) { if (n >= q[0]) b = daily === 'race' ? q[1] : daily ? Math.max(LINE_JAR[i], Math.round(CHALLENGE.line[i] * S.need)) : EXTRA.line[i]; });
    return b;
  }
  // A bonus: add is how many shapes, pads, babies, buds or fireflies it is worth (see EXTRA and JOB). A daily pond pays the share
  // of its goal in CHALLENGE instead. An eating pond spreads it over the colours that are still asked for.
  // bugs: how many pickups the line took, for kind 'bugs', which pays points as well.
  function boon(S, kind, x, y, ev, add, bugs) {
    var L = LEVELS[S.level], daily = !!L.daily, before = S.jar;
    var k = daily ? share(S, kind) : add === undefined ? extra(S, kind) : add;
    var pts = bugs ? BUGS_PTS[Math.min(BUGS_PTS.length - 1, bugs)] : 0; S.score += pts;
    if ((!k || done(S)) && !pts) return;
    if (S.solo) { help(S, kind, k, x, y, ev, bugs, pts); return; }
    if (S.goal === 'glow') { // paid in whole fireflies: what is over waits on the bar for the next one
      var n = Math.min(S.left, daily ? Math.max(kind === 'quick' ? 0 : 1, Math.round(k * S.total)) : Math.floor((S.credit = (S.credit || 0) + k) + 1e-6));
      S.left -= n; S.jar += n * GLOW;
      if (!daily) { var was = S.owed || 0; S.credit = Math.max(0, S.credit - n); S.owed = S.left ? Math.floor(Math.min(0.9, S.credit) * GLOW) : 0; S.jar += S.owed - was; }
    }
    else if (S.eat && daily) L.eat.forEach(function (all, c) { if (all) gain(S, Math.ceil(all * k), c); });
    else if (S.eat) {
      var open = S.eat.map(function (v, c) { return v ? c : -1; }).filter(function (c) { return c >= 0; });
      open.forEach(function (c) { gain(S, Math.ceil(k / open.length), c); });
    }
    else S.jar += daily ? Math.round(k * S.need) : k;
    var e = { e: 'boon', kind: kind, x: x, y: y, bonus: Math.min(S.jar, S.need) - Math.min(before, S.need), bonusPts: pts, jar: Math.min(S.jar, S.need) };
    if (bugs) e.n = bugs;
    if (S.goal === 'glow') { e.left = S.left; if (n) e.got = n; }
    if (kind === 'quick') e.streak = S.streak;
    if (e.bonus > 0 || pts || kind !== 'quick' && S.goal === 'glow') ev.push(tell(S, e));
  }
  // The same on a pond whose task is all that counts: k more pads are washed, buds opened or babies brought home (the pads
  // and buds nearest by, the lowest baby). What is too small for a whole one waits in S.credit, shows on the bar, and pays with the next.
  function help(S, kind, k, x, y, ev, bugs, pts) {
    var all = [], cells = [], before = S.jar, n;
    S.credit += k;
    S.grid.forEach(function (g, i) {
      var px = i % S.w, py = Math.floor(i / S.w), far = Math.hypot(px - x, py - y);
      if (S.goal === 'mud' ? S.mud[i] : g && g.t === (S.goal === 'rescue' ? 'baby' : 'bud')) all.push([px, py, S.goal === 'rescue' ? far - py * 100 : far]);
    });
    n = Math.min(S.left, all.length, Math.floor(S.credit + 1e-6));
    all.sort(function (a, b) { return a[2] - b[2]; }); all = all.slice(0, n); S.credit -= n;
    if (n && S.goal === 'mud') cells = all.map(function (q) { wash(S, q[0], q[1]); return { x: q[0], y: q[1], left: S.left }; });
    else if (n && S.goal === 'lotus') cells = open(S, all);
    else if (n) cells = all.map(function (q) { put(S, q[0], q[1], null); did(S); return { x: q[0], y: q[1], left: S.left }; });
    // A crown or a sunflower can be worth more of them than are on the pond: the rest counts at once, or the bar would run ahead of the sign.
    var over = LEVELS[S.level].twist ? Math.min(S.left, Math.floor(S.credit + 1e-6)) : 0;
    for (var o = 0; o < over; o++) { S.credit--; did(S); }
    tally(S);
    if (n) ev.push({ e: { mud: 'wash', lotus: 'bloom', rescue: 'saved' }[S.goal], cells: cells, left: S.left });
    var e = { e: 'boon', kind: kind, x: x, y: y, bonus: S.jar - before, bonusPts: pts || 0, jar: S.jar, left: S.left };
    if (n + over) e.got = n + over;
    if (bugs) e.n = bugs;
    if (kind === 'quick') e.streak = S.streak;
    if (e.bonus > 0 || pts) ev.push(e);
  }
  // The bar of such a pond: GLOW for each task done, and the part of the next one that is owed. Never full while one is left.
  function tally(S) { S.jar = Math.min(S.left ? S.need - 1 : S.need, Math.round((S.total - S.left + (S.left ? S.credit : 0)) * GLOW)); }
  // A pond asks for more babies or buds than it holds at once (OUT): the next ones come when there is room.
  function short(S) { // how many are missing from the pond
    if (!S.solo) return 0;
    var t = S.goal === 'rescue' ? 'baby' : 'bud', here = S.goal === 'mud' ? S.mud.filter(Boolean).length : S.grid.filter(function (g) { return g && g.t === t; }).length;
    return Math.min(OUT[S.goal], S.left) - here;
  }
  // New buds grow where shapes were, away from the frogs, once the pond is still. New mud splashes in under shapes.
  function sprout(S, ev) {
    var n = S.goal !== 'rescue' && !S.quiet ? short(S) : 0, cells = [], mud = S.goal === 'mud';
    for (; n > 0; n--) {
      var spots = allBugs(S).filter(function (q) { return mud ? !S.mud[q[2] * S.w + q[1]] : !q[0].gold && q[2] > 0 && q[2] < S.h - 1; }), calm = spots.filter(function (q) { return !anyFrogTouches(S, q[1], q[2]); });
      if (!spots.length) break;
      var q = pick(S, calm.length ? calm : spots);
      if (mud) S.mud[q[2] * S.w + q[1]] = 1; else put(S, q[1], q[2], { t: 'bud' });
      cells.push({ x: q[1], y: q[2] });
    }
    if (cells.length) ev.push({ e: 'sprout', cells: cells });
  }
  function tell(S, e) { if (S.eat) e.eat = S.eat.slice(); return e; } // what is still to eat, for the screen
  function done(S) { return S.jar >= S.need && !S.left; }
  // Version 38: on a mud, baby frog or lotus pond the task wins the pond, as eating and fireflies always did, and the bar
  // shows the task: S.solo, where S.jar counts GLOW for each pad, baby or bud and shapes add nothing. The Daily Challenge
  // keeps its old rule, the task and a full bar.
  function did(S) { S.left--; if (S.solo) tally(S); }
  function wash(S, x, y) { // a muddy pad comes clean
    var i = y * S.w + x;
    if (!S.mud || !S.mud[i]) return false;
    S.mud[i] = 0; did(S);
    return true;
  }
  // Ice on these pads loses a layer; the last layer frees the shape inside.
  function chip(S, pads) {
    var out = [];
    pads.forEach(function (q) {
      var g = at(S, q[0], q[1]);
      if (!g || g.t !== 'ice') return;
      g.n--;
      out.push({ x: q[0], y: q[1], n: g.n, c: g.c });
      if (g.n <= 0) put(S, q[0], q[1], { t: 'bug', c: g.c, gold: false });
    });
    return out;
  }
  function open(S, pads) { // lotus buds on these pads bloom
    var out = [];
    pads.forEach(function (q) {
      var g = at(S, q[0], q[1]);
      if (!g || g.t !== 'bud') return;
      if (S.solo) put(S, q[0], q[1], null); else g.t = 'bloom'; // on the river the flower floats off and its pad is free again
      did(S);
      out.push({ x: q[0], y: q[1], left: S.left });
    });
    return out;
  }
  // The pads within r of any of these pads that hold a piece of type t, each once.
  function around(S, pads, r, t) {
    var seen = {}, out = [];
    pads.forEach(function (p) {
      for (var y = p[1] - r; y <= p[1] + r; y++) for (var x = p[0] - r; x <= p[0] + r; x++) {
        var g = inside(S, x, y) && at(S, x, y);
        if (g && g.t === t && !seen[x + ',' + y]) { seen[x + ',' + y] = true; out.push([x, y]); }
      }
    });
    return out;
  }
  // A baby frog never waits on a big one: resting on a frog, it slips past to the pad below and the frog moves up a pad.
  // On the bottom pad that saves it (rescue), and the frog drops straight back.
  function slip(S, ev) {
    var falls = [];
    for (var x = 0; x < S.w; x++) {
      var slots = [], order = [];
      for (var y = S.h - 1; y >= 0; y--) { var g = at(S, x, y); if (!fixed(g)) { slots.push(y); order.push([g, y]); } }
      for (var i = 1; i < order.length; i++) { // from the bottom up, each baby as far down as frogs reach
        for (var k = i; k > 0 && order[k][0] && order[k][0].t === 'baby' && order[k - 1][0] && order[k - 1][0].t === 'frog'; k--) { var q = order[k]; order[k] = order[k - 1]; order[k - 1] = q; }
      }
      order.forEach(function (q, n) {
        if (q[1] === slots[n]) return;
        put(S, x, slots[n], q[0]);
        if (q[0].t === 'frog') { S.frogs[q[0].id].y = slots[n]; falls.push({ x: x, from: q[1], to: slots[n], frog: q[0].id }); }
        else falls.push({ x: x, from: q[1], to: slots[n] });
      });
    }
    if (falls.length) ev.push({ e: 'tumble', falls: falls, cells: [] });
    return falls.length;
  }
  // A baby frog with nothing loose under it has reached the bottom and hops away.
  function rescue(S, ev) {
    var cells = [];
    for (var x = 0; x < S.w; x++) for (var y = S.h - 1; y >= 0; y--) {
      var g = at(S, x, y);
      if (fixed(g)) continue;
      if (g && g.t === 'baby') { put(S, x, y, null); did(S); cells.push({ x: x, y: y, left: S.left }); }
      break;
    }
    if (cells.length) ev.push({ e: 'saved', cells: cells, left: S.left });
    return cells.length;
  }
  // How far the pond's own job is from done, for comparing moves.
  function potential(S) {
    var p = S.left * (S.eat ? 1 : S.goal === 'glow' ? 14 : 10);
    for (var y = 0; y < S.h; y++) for (var x = 0; x < S.w; x++) {
      var g = at(S, x, y);
      if (g && g.t === 'baby') p += (S.h - 1 - y) * 2;
      else if (g && g.t === 'ice') p += g.n;
    }
    return p;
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
  // using no pad twice. It must be at least MIN pads long: the frog and 3 of its colour (v24, was 4).
  // A line that short scores half points (SHORT_PTS), so longer lines still pay much better.
  var MIN = 3, SHORT = 4, SHORT_PTS = 0.5;
  var GOOD = 5; // the pond tries to keep lines of this many on offer after every refill (v27, was MIN)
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
  // The longest line from the frog, as pad numbers: looked for until it is cap long or budget steps are used up.
  // reach() and longest() below do the same with bounce petals on the pond. This one is quicker: it runs many times a move.
  function walk(S, f, cap, budget) {
    var W = S.w + 2, open = new Uint8Array(W * (S.h + 2)), best = [], cur = [], left = budget, x, y; // with a rim, so no step leaves the pond
    for (y = 0; y < S.h; y++) for (x = 0; x < S.w; x++) if (food(f, at(S, x, y))) open[(y + 1) * W + x + 1] = 1;
    var way = LINE.map(function (d) { return d[1] * W + d[0]; });
    (function go(p) {
      if (cur.length > best.length) best = cur.slice();
      for (var i = 0; i < 8 && left > 0 && best.length < cap; i++) {
        var q = p + way[i];
        if (!open[q]) continue;
        left--; open[q] = 0; cur.push(q); go(q); cur.pop(); open[q] = 1;
      }
    })((f.y + 1) * W + f.x + 1);
    return best.map(function (p) { return (Math.floor(p / W) - 1) * S.w + p % W - 1; });
  }
  // How long a line the frog could draw from where it sits, counted up to cap.
  function reach(S, f, cap) {
    var seen = {}, best = 0, B = bounces(S);
    if (B.length < 2) return walk(S, f, cap, 1e9).length;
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
    if (B.length < 2) return walk(S, f, 1e9, left).map(function (i) { return [i % S.w, Math.floor(i / S.w)]; });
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
  function prospects(S) { // frogs with a good line (GOOD shapes), then how long the lines on offer are
    var n = 0, near = 0, good = GOOD;
    S.frogs.forEach(function (f) { var r = reach(S, f, good + 3); if (r >= good) n++; near += r * r; });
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

  // The Shuffle button: the shapes trade pads, keeping the arrangement (of a few tried)
  // that gives the frogs the longest lines. A few per pond, and it costs no move.
  var SHUFFLES = 2;
  function reshuffle(S) {
    if (S.over || !(S.shuffles > 0)) return null;
    var pads = [], bugs = [], i, x, y, g, best = null, bestV = -1;
    for (y = 0; y < S.h; y++) for (x = 0; x < S.w; x++) { g = at(S, x, y); if (g && g.t === 'bug') { pads.push([x, y]); bugs.push(g); } }
    if (bugs.length < 2) return null;
    for (var tries = 0; tries < 10; tries++) {
      for (i = bugs.length - 1; i > 0; i--) { var j = Math.floor(rnd(S) * (i + 1)), t = bugs[i]; bugs[i] = bugs[j]; bugs[j] = t; }
      pads.forEach(function (p, k) { put(S, p[0], p[1], bugs[k]); });
      openMoves(S, allBugs(S), 4);
      var v = 0;
      S.frogs.forEach(function (f) { var r = Math.min(reach(S, f, 10), 10); v += r * r; });
      if (v > bestV) { bestV = v; best = pads.map(function (p) { var b = at(S, p[0], p[1]); return [b, b.c]; }); }
    }
    pads.forEach(function (p, k) { best[k][0].c = best[k][1]; put(S, p[0], p[1], best[k][0]); });
    S.shuffles--;
    return [{ e: 'shuffle', cells: pads.map(function (p) { var b = at(S, p[0], p[1]); return { x: p[0], y: p[1], c: b.c, gold: b.gold }; }), left: S.shuffles }];
  }

  // What one shape counts for on the bar while stars are lit. Two stars used to count each other as well and three made
  // it ten times, which left every other pickup looking like nothing. Now each star adds one; the points still go wild.
  function times(S) { return LEVELS[S.level].daily ? S.mult : Math.min(S.mult, (S.base || 1) + (S.stars || 0)); }
  function eat(S, x, y) { // take the bug on this pad into the jar
    var g = at(S, x, y);
    put(S, x, y, null);
    S.n++;
    gain(S, times(S), g.c);
    var pts = Math.round((10 + 2 * Math.min(S.n - 1, 20)) * S.mult * (S.short ? SHORT_PTS : 1));
    S.score += pts;
    if (g.gold) { S.crowns++; if (S.goal === 'glow' && S.left > 0) { S.left--; S.jar += GLOW; } }
    var out = { x: x, y: y, c: g.c, gold: g.gold, pts: pts, n: S.n, jar: Math.min(S.jar, S.need), crowns: S.crowns };
    if (wash(S, x, y)) { out.mud = true; out.left = S.left; }
    if (S.goal === 'glow') out.left = S.left;
    return tell(S, out);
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
    var ice = around(S, [[p.x, p.y]], r, 'ice'), buds = around(S, [[p.x, p.y]], r, 'bud');
    ev.push({ e: 'blast', f: f.id, x: p.x, y: p.y, r: r, cells: hit.map(function (q) { return eat(S, q[0], q[1]); }) });
    touch(S, ice, buds, ev);
  }
  function touch(S, ice, buds, ev) {
    var cracked = chip(S, ice), bloomed = open(S, buds);
    if (cracked.length) ev.push({ e: 'ice', cells: cracked });
    if (bloomed.length) ev.push({ e: 'bloom', cells: bloomed, left: S.left });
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
  // boost: how many other pickups the same line took (v24). Pickups taken together go off together,
  // each one stronger: wider blasts and paint, more colours for the rainbow, more lines for the dragonfly.
  // line: what the line itself caught, so a star can double it.
  function useItem(S, f, k, ev, p, boost, line) {
    p = p || f; boost = boost || 0;
    var n0 = ev.length, daily = LEVELS[S.level].daily;
    if (k === 'bomb') { // the bomb beetle: every bug within three pads (one in the daily modes), a saved one the whole pond
      blastAround(S, f, p, daily ? Math.min(3, 1 + boost) : p.sv ? Math.max(S.w, S.h) : Math.min(5, 3 + boost), ev);
    } else if (k === 'rainbow') { // the rainbow bug: every bug of the frog's colour on the pond, and one more colour per boost
      var cols = [f.c], count = [0, 0, 0, 0], ry, rx, rb;
      for (ry = 0; ry < S.h; ry++) for (rx = 0; rx < S.w; rx++) { rb = at(S, rx, ry); if (rb && rb.t === 'bug') count[rb.c]++; }
      for (var extra = 0; extra < boost; extra++) {
        var bc = -1; for (var c = 0; c < 4; c++) if (cols.indexOf(c) < 0 && (bc < 0 || count[c] > count[bc])) bc = c;
        if (bc >= 0) cols.push(bc);
      }
      var all = [];
      for (ry = 0; ry < S.h; ry++) for (rx = 0; rx < S.w; rx++) {
        rb = at(S, rx, ry);
        if (rb && rb.t === 'bug' && cols.indexOf(rb.c) >= 0) all.push([rx, ry, Math.abs(rx - p.x) + Math.abs(ry - p.y)]);
      }
      all.sort(function (a, b) { return a[2] - b[2]; });
      ev.push({ e: 'rainbow', f: f.id, x: p.x, y: p.y, c: f.c, cols: cols, cells: all.map(function (q) { return eat(S, q[0], q[1]); }) });
    } else if (k === 'star') { // everything counts double (or more) for the rest of the move, and the line just drawn too
      var add = 1 + boost; S.mult += add; S.stars = (S.stars || 0) + 1;
      var st = { e: 'star', f: f.id, x: p.x, y: p.y, mult: S.mult };
      if (line && (line.pts || line.jar)) {
        st.bonusPts = line.pts * add; st.bonus = gain(S, line.jar * (daily ? add : 1), f.c); tell(S, st);
        S.score += st.bonusPts; st.jar = Math.min(S.jar, S.need);
      }
      ev.push(st);
    } else if (k === 'moves') { // a dewdrop: two more moves, one more per boost
      var mv = 2 + boost; S.moves += mv;
      ev.push({ e: 'moves', f: f.id, x: p.x, y: p.y, add: mv, moves: S.moves });
    } else if (k === 'paint') {
      paintAround(S, f, p, daily ? Math.min(3, 1 + boost) : Math.min(4, 2 + boost), ev);
    } else if (k === 'fly') { // its row and column; boosted, the diagonals too, then the rows and columns beside it
      var got = [], reach = Math.max(S.w, S.h), dirs = boost >= 1 ? LINE : DIRS, lanes = boost >= 2 ? [-1, 0, 1] : [0];
      lanes.forEach(function (o) {
        for (var r = (o ? 0 : 1); r < reach; r++) for (var i = 0; i < 4; i++) {
          var x2 = p.x + DIRS[i][0] * r + (DIRS[i][0] ? 0 : o), y2 = p.y + DIRS[i][1] * r + (DIRS[i][1] ? 0 : o);
          if (!inside(S, x2, y2)) continue;
          var g2 = at(S, x2, y2);
          if (g2 && g2.t === 'bug') got.push(eat(S, x2, y2));
        }
      });
      if (boost >= 1) for (var r2 = 1; r2 < reach; r2++) for (var j = 4; j < 8; j++) {
        var x3 = p.x + dirs[j][0] * r2, y3 = p.y + dirs[j][1] * r2;
        if (!inside(S, x3, y3)) continue;
        var g3 = at(S, x3, y3);
        if (g3 && g3.t === 'bug') got.push(eat(S, x3, y3));
      }
      ev.push({ e: 'fly', f: f.id, x: p.x, y: p.y, cells: got, diag: boost >= 1, wide: boost >= 2 });
    }
    if (p.pk !== undefined && ev.length > n0) { ev[n0].pk = p.pk; ev[n0].boost = boost; } // the screen sends that pickup's icon back to go off
  }
  // The pickups a drawn line took go off when it ends, all together. Two or more make a combo:
  // each one is boosted and the jar gets a bonus. The star goes first so it doubles the rest.
  var MIX_BONUS = 4; // jar bonus per pickup in a combo
  var MIX_ORDER = ['star', 'paint', 'rainbow', 'fly', 'bomb', 'moves'];
  function fireItems(S, f, pocket, ev, line) {
    if (!pocket.length) return;
    var boost = pocket.length - 1;
    if (pocket.length >= 2) {
      var bonus = LEVELS[S.level].daily ? MIX_JAR * pocket.length * S.mult : 0, pts = MIX_BONUS * pocket.length * S.mult * 50;
      S.score += pts; bonus = gain(S, bonus, f.c);
      ev.push(tell(S, { e: 'mix', f: f.id, x: f.x, y: f.y, items: pocket.map(function (q) { return q.k; }), bonus: bonus, bonusPts: pts, jar: Math.min(S.jar, S.need) }));
    }
    pocket.slice().sort(function (a, b) { return MIX_ORDER.indexOf(a.k) - MIX_ORDER.indexOf(b.k); })
      .forEach(function (q) { useItem(S, f, q.k, ev, q, boost, line); if (q.sv) savedBonus(S, q.x, q.y, ev); });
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
  var BITES = [[5, 6], [7, 14], [10, 26], [13, 45]];
  var CHARGE = 22; // bugs a frog eats along its trails to fill its power
  var CHAIN = [0, 0, 3, 6, 9, 12]; // bonus bugs for the second, third... trail set off by one move
  var PERFECT = [6, 8]; // a line of at least this many that is the frog's longest earns this bonus
  var HIGH_FIVE = 7; // charge each frog gains from a high five: a quarter of its ring

  // The frog lands on pad t. A bug of its colour is eaten, any other bug flits back
  // to the pad the frog left, an item is used. Returns the event it added.
  function hop(S, f, t, ev, far, pocket) {
    var g = at(S, t[0], t[1]), from = [f.x, f.y], e = { e: 'hop', f: f.id, from: from, to: t, far: !!far };
    put(S, from[0], from[1], null);
    if (g && g.t === 'item') {
      put(S, t[0], t[1], { t: 'frog', id: f.id }); f.x = t[0]; f.y = t[1];
      e.item = g.k; e.charge = f.charge;
      if (wash(S, t[0], t[1])) { e.mud = true; e.left = S.left; }
      ev.push(e);
      if (pocket) { e.pk = pocket.length; var it = { k: g.k, x: t[0], y: t[1], pk: e.pk }; if (g.sv) it.sv = 1; pocket.push(it); } // a drawn line: it goes off when the line ends
      else { useItem(S, f, g.k, ev, g.sv ? { x: f.x, y: f.y, sv: 1 } : undefined); if (g.sv) savedBonus(S, f.x, f.y, ev); }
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
    var daily = LEVELS[S.level].daily, more = daily ? CHAIN[Math.min(S.combo, CHAIN.length - 1)] * S.mult : EXTRA.chain[Math.min(S.combo, EXTRA.chain.length - 1)] * times(S);
    if (S.combo > 1) {
      S.score += S.combo * 40; more = gain(S, more, f.c);
      ev.push(tell(S, { e: 'combo', f: f.id, x: f.x, y: f.y, n: S.combo, bonus: more, bonusPts: S.combo * 40, jar: Math.min(S.jar, S.need) }));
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
      var extraPts = bonus * 50; S.score += extraPts; bonus = gain(S, daily ? bonus : EXTRA.line[level - 1] * times(S), f.c);
      ev.push(tell(S, { e: 'bonus', f: f.id, x: f.x, y: f.y, n: n, level: level, bonus: bonus, bonusPts: extraPts, jar: Math.min(S.jar, S.need) }));
    }
    if (level >= 2 && !done(S)) { // a special bug appears where the trail began
      var free = visited.filter(function (q) { return !at(S, q[0], q[1]); });
      if (free.length) {
        var kind = level >= 3 ? 'rainbow' : 'bomb', spot = free[0];
        put(S, spot[0], spot[1], { t: 'item', k: kind });
        ev.push({ e: 'drop', k: kind, x: spot[0], y: spot[1], mark: -1, from: [f.x, f.y] });
      }
    }
    return hops;
  }

  // The tumble. Bugs and items slide down their column into the empty pads below, then new bugs drop in
  // at the top. A frog sinks SINK pads a line at most and everything else slips past it, so a climb is not
  // lost again with the next fall (version 31). fresh collects the new bugs with the event entry that shows each
  // one. Returns how many pads changed.
  var SINK = 1;
  function tumble(S, ev, fresh) {
    var falls = [], cells = [], L = LEVELS[S.level], x, y, i;
    for (x = 0; x < S.w; x++) {
      var slots = [], pieces = [];
      for (y = S.h - 1; y >= 0; y--) {
        var g = at(S, x, y);
        if (fixed(g)) continue;
        slots.push(y);
        if (g) pieces.push([y, g]);
      }
      if (pieces.length === slots.length) continue;
      slots.forEach(function (sy) { put(S, x, sy, null); });
      var column = [], rest = [], n = 0; // who ends up on which slot, counted from the bottom
      pieces.forEach(function (pc, k) {
        if (pc[1].t !== 'frog') { rest.push(pc); return; }
        var id = pc[1].id, from = slots.indexOf(pc[0]), to = Math.max(k, from - Math.max(0, SINK - (S.fell ? S.fell[id] : 0)));
        while (column[to]) to++;
        column[to] = pc; if (S.fell) S.fell[id] += from - to;
      });
      for (i = 0; i < slots.length; i++) {
        var pc = column[i] || rest[n++], sy = slots[i];
        if (!pc) { if (!S.quiet) cells.push({ x: x, y: sy, c: 0, gold: false }); continue; }
        put(S, x, sy, pc[1]);
        if (pc[1].t === 'frog') S.frogs[pc[1].id].y = sy;
        if (sy !== pc[0]) falls.push(pc[1].t === 'frog' ? { x: x, from: pc[0], to: sy, frog: pc[1].id } : { x: x, from: pc[0], to: sy });
      }
    }
    var babies = S.goal === 'rescue' && cells.length ? short(S) : 0; // the next babies come in at the top, with the new shapes
    if (babies > 0 && !L.daily) nursery(S, cells, babies).forEach(function (c) { c.baby = true; put(S, c.x, c.y, { t: 'baby' }); });
    else if (babies > 0) cells.filter(function (c) { return c.y < 2; }).sort(function (a, b) { return a.y - b.y; }).forEach(function (c) {
      if (babies > 0 && !cells.some(function (q) { return q.baby && q.x === c.x; })) { c.baby = true; put(S, c.x, c.y, { t: 'baby' }); babies--; }
    });
    var kin = cells.filter(function (c) { return !c.baby; });
    kin.forEach(function (c) {
      var b = { t: 'bug', c: bugColour(S, c.x, c.y), gold: false, fresh: true };
      c.c = b.c;
      put(S, c.x, c.y, b);
      fresh.push([b, c]);
    });
    if (kin.length && S.goldSent < L.gold.length && S.jar >= L.gold[S.goldSent] * S.need && !done(S)) {
      // Send the golden firefly to a pad no frog is touching, so it has to be chased.
      var spots = kin.filter(function (c) { return !anyFrogTouches(S, c.x, c.y); });
      var s = pick(S, spots.length ? spots : kin);
      at(S, s.x, s.y).gold = true; s.gold = true; S.goldSent++;
    }
    if (cells.length && !done(S)) glows(S, cells.map(function (c) { return [at(S, c.x, c.y), c.x, c.y]; })).forEach(function (q) { cells.forEach(function (c) { if (c.x === q[1] && c.y === q[2]) c.gold = true; }); });
    if (falls.length || cells.length) ev.push({ e: 'tumble', falls: falls, cells: cells });
    return falls.length + cells.length;
  }

  function dropItems(S, ev) {
    var L = LEVELS[S.level], dropped = 0;
    while (S.markIdx < L.marks.length && S.jar >= Math.round(L.marks[S.markIdx][0] * S.need) && !done(S)) {
      if (L.cap && S.grid.filter(function (g) { return g && g.t === 'item'; }).length >= L.cap) { S.markIdx++; continue; } // DAILY: a race has only so many pickups waiting at once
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
    if (!done(S) && S.moves > 0) { sprout(S, ev); woke = woke.filter(function (q) { return at(S, q[1], q[2]) === q[0]; }); openMoves(S, woke, TUNE.want); }
    woke.forEach(function (q) { if (cellOf.get(q[0])) cellOf.get(q[0]).c = q[0].c; });
  }
  function run(S, order, ev, fresh) {
    for (var round = 0; round < 40; round++) {
      if (S.join) { // see teamwork: fall, then smash, before any power can stir the pond
        S.join = false; tumble(S, ev, fresh);
        var four = pack(S); if (four.length >= 4) smash(S, four, ev);
        continue;
      }
      var fired = 0;
      order.forEach(function (f) { if (ready(f) && !S.fired[f.id]) { fire(S, f, ev); fired++; } });
      var moved = tumble(S, ev, fresh);
      var dropped = S.quiet ? 0 : dropItems(S, ev);
      var slipped = S.goal === 'rescue' ? slip(S, ev) : 0, saved = rescue(S, ev);
      if (fired || moved || dropped || slipped || saved) continue;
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

  // Frog teamwork. A line that ends right beside another frog sets off that pair's own move,
  // straight away and once a move. Three together fight, four make a Pond Smash.
  // By the two colours: [key, name, what it does]. All of them use pieces the game already has.
  var DUOS = {
    '0-1': ['plate', 'Hot Plate', 'Big Blast'],
    '0-2': ['banquet', 'Royal Feast', 'Clears 3 Rows'],
    '0-3': ['drop', 'Air Drop', '2 Bomb Beetles'],
    '1-2': ['encore', 'Encore', 'Paints a Big Patch'],
    '1-3': ['tour', 'World Tour', 'Every Yellow and Blue'],
    '2-3': ['flight', 'Royal Flight', 'Clears a Big Cross']
  };
  function duoOf(a, b) { return DUOS[Math.min(a.c, b.c) + '-' + Math.max(a.c, b.c)]; }
  // All four frogs together, touching at a corner or a side, if frog id sat on pad (x, y): enough for a Pond Smash.
  function allFour(S, id, x, y) {
    if (S.frogs.length < 4) return null;
    var got = [id], todo = [[x, y]];
    while (todo.length) {
      var p = todo.pop();
      S.frogs.forEach(function (g) { if (got.indexOf(g.id) < 0 && Math.max(Math.abs(g.x - p[0]), Math.abs(g.y - p[1])) === 1) { got.push(g.id); todo.push([g.x, g.y]); } });
    }
    return got.length === 4 ? got : null;
  }
  // The frogs that would be touching frog f if it sat on pad (x, y): f first, then the rest, joined side by side
  // (or all four, corners included).
  function crowd(S, f, x, y) {
    var four = allFour(S, f.id, x, y); if (four) return four;
    var got = [f.id], todo = [[x, y]];
    while (todo.length) {
      var p = todo.pop();
      S.frogs.forEach(function (g) {
        if (got.indexOf(g.id) < 0 && Math.abs(g.x - p[0]) + Math.abs(g.y - p[1]) === 1) { got.push(g.id); todo.push([g.x, g.y]); }
      });
    }
    return got;
  }
  // What a line would set off by where it ends: null, or { ids, n, name, text }. For the glow while drawing.
  function meets(S, fid, path) {
    if (!path || path.length < MIN) return null;
    var f = S.frogs[fid], end = path[path.length - 1], ids = crowd(S, f, end[0], end[1]);
    if (ids.length < 2) return null;
    if (ids.length > 2) return { ids: ids, n: ids.length, key: ids.length === 3 ? 'fight' : 'smash', name: ids.length === 3 ? 'Frog Fight' : 'Pond Smash', text: ids.length === 3 ? 'Big Brawl' : 'Clears the Pond' };
    var d = duoOf(f, S.frogs[ids[1]]);
    return { ids: ids, n: 2, key: d[0], name: d[1], text: d[2] };
  }
  // Would all four frogs touch once the pond has fallen? Tried out on a copy, without new shapes.
  function fallsTogether(S) {
    if (S.frogs.length < 4) return false;
    var T = JSON.parse(JSON.stringify(S)); T.quiet = true; tumble(T, [], []);
    return pack(T).length === 4;
  }
  // What the line drawn so far will set off, for the badge: like meets(), but it also knows when the fall will bring
  // all four together.
  function foresee(S, fid, path) {
    var m = meets(S, fid, path);
    if (!path || path.length < MIN || S.frogs.length < 4 || (m && m.key === 'smash')) return m;
    var T = JSON.parse(JSON.stringify(S)); T.quiet = true; T.topHint = path.length + 1; T.joined = false; // quiet: no new shapes
    if (!draw(T, fid, path) || !T.joined) return m;
    return { ids: [fid].concat(S.frogs.map(function (f) { return f.id; }).filter(function (i) { return i !== fid; })), n: 4, key: 'smash', name: 'Pond Smash', text: 'Clears the Pond' };
  }
  function sweepRows(S, f, ev) { // every bug in the frog's row and the rows above and below
    var got = [];
    for (var y = f.y - 1; y <= f.y + 1; y++) for (var x = 0; x < S.w; x++) {
      var b = inside(S, x, y) && at(S, x, y);
      if (b && b.t === 'bug') got.push([x, y, Math.abs(x - f.x) * 2 + Math.abs(y - f.y)]);
    }
    got.sort(function (a, b2) { return a[2] - b2[2]; });
    ev.push({ e: 'sweep', f: f.id, x: f.x, y: f.y, cells: got.map(function (q) { return eat(S, q[0], q[1]); }) });
  }
  function teamwork(S, f, ev) {
    var ids = crowd(S, f, f.x, f.y);
    // A frog about to drop in beside the others counts: the pond falls first, and all four make their Pond Smash.
    // Without this, two or three of them started a fight at once and were thrown apart before the last one landed.
    if (ids.length < 4 && fallsTogether(S)) { S.join = true; S.joined = true; return; }
    if (ids.length < 2) return;
    if (ids.length > 3) { smash(S, ids, ev); return; }
    if (ids.length === 3) { S.fights++; fight(S, ids, ev, true); return; }
    var g = S.frogs[ids[1]], d = duoOf(f, g), key = d[0];
    [f, g].forEach(function (o) { if (!S.fired[o.id]) o.charge = Math.min(CHARGE, o.charge + HIGH_FIVE); });
    S.score += 100;
    S.pairs.push(Math.min(f.id, g.id) + '-' + Math.max(f.id, g.id)); // they have met: no second high five this move
    ev.push({ e: 'highfive', a: f.id, b: g.id, charge: [f.charge, g.charge], pts: 100, duo: key, name: d[1], text: d[2] });
    boon(S, 'duo', f.x, f.y, ev);
    if (key === 'plate') blastAround(S, f, f, 2, ev);
    else if (key === 'banquet') sweepRows(S, f, ev);
    else if (key === 'flight') { useItem(S, f, 'fly', ev); useItem(S, g, 'fly', ev); }
    else if (key === 'encore') {
      paintAround(S, f, f, 2, ev);
    } else if (key === 'tour') {
      var all = [];
      for (var y = 0; y < S.h; y++) for (var x = 0; x < S.w; x++) { var b = at(S, x, y); if (b && b.t === 'bug' && (b.c === f.c || b.c === g.c)) all.push([x, y, Math.abs(x - f.x) + Math.abs(y - f.y)]); }
      all.sort(function (p, q) { return p[2] - q[2]; });
      ev.push({ e: 'rainbow', f: f.id, x: f.x, y: f.y, c: f.c, cols: [f.c, g.c], tour: true, cells: all.map(function (q) { return eat(S, q[0], q[1]); }) });
    } else for (var n = 0; n < 2; n++) { // two bomb beetles parachute in, well apart from the frogs
      var cap = LEVELS[S.level].cap, here = S.grid.filter(function (q) { return q && q.t === 'item'; }).length, list = allBugs(S);
      if (!list.length || (cap && here >= cap)) break;
      var calm = list.filter(function (q) { return !anyFrogTouches(S, q[1], q[2]); }), p = pick(S, calm.length ? calm : list);
      put(S, p[1], p[2], { t: 'item', k: 'bomb' });
      ev.push({ e: 'drop', k: 'bomb', x: p[1], y: p[2], mark: -1, from: [f.x, f.y] });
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
      sweepRows(S, f, ev);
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
    if (done(S)) S.over = 'win';
    else if (S.moves <= 0) S.over = 'lose';
    else if (!S.quiet && !offers(S)) {
      if (!ripple(S, ev)) shuffle(S, ev);
      if (!offers(S)) S.over = 'lose'; // nothing left to draw
    }
    ev.push({ e: 'end', over: S.over, moves: S.moves, jar: Math.min(S.jar, S.need), score: S.score, left: S.left });
    return ev;
  }

  // The player's move: the frog follows the line that was drawn, eating as it
  // goes, and stays on the last pad. An item on the line goes off as the frog
  // lands on it. Returns the events to play, or null if the line is not allowed.
  function draw(S, fid, path, quick) {
    if (S.over || S.moves <= 0) return null;
    var f = S.frogs[fid];
    if (!f || !lineOk(S, f, path)) return null;
    var ev = [], lead = null, eaten = [];
    var top = S.quiet && S.topHint ? S.topHint : longest(S, f, 5000).length; // the longest line this frog had
    S.moves--; S.n = 0; S.mult = S.base = S.crown === fid ? CROWN_MULT : 1; S.combo = 0; S.fired = {}; S.fights = 0; S.lure = 0; S.stars = 0; S.join = false; S.joined = false; S.fell = [0, 0, 0, 0]; // pads each frog has sunk in this move
   
    var specials = path.filter(function (t) { var g = at(S, t[0], t[1]); return !!g && g.t === 'item' && !isBounce(g); }).length; // how many pickups the line takes
    var pocket = [], line = { pts: 0, jar: 0 }, score0 = S.score, jar0 = S.jar;
    S.short = path.length < SHORT; // a three-shape line scores half
    path.forEach(function (t) {
      var e = hop(S, f, [t[0], t[1]], ev, false, pocket);
      if (!lead) lead = e;
      if (e.bug) eaten.push(t);
    });
    S.short = false;
    line.pts = S.score - score0; line.jar = S.jar - jar0;
    touch(S, around(S, path, 1, 'ice'), around(S, [[f.x, f.y]], 1, 'bud'), ev);
    fireItems(S, f, pocket, ev, line);
    // The longer the line, the bigger the bonus, and a long one leaves a special bug behind.
    var level = 0, bonus = 0, len = path.length;
    for (var b = 0; b < BITES.length; b++) if (len >= BITES[b][0]) { level = b + 1; bonus = lineBonus(S, len) * times(S); }
    var perfect = len >= top && len >= PERFECT[0]; // the frog's longest line, found
    if (perfect) bonus += (LEVELS[S.level].daily ? PERFECT[1] : EXTRA.perfect) * times(S);
    lead.move = true; lead.first = true; lead.level = level; lead.drawn = true;
    if (bonus) {
      var linePts = (BITES[Math.max(0, level - 1)][1] * (level ? 1 : 0) + (perfect ? PERFECT[1] : 0)) * S.mult * 50; S.score += linePts; bonus = gain(S, bonus, f.c);
      ev.push(tell(S, { e: 'bonus', f: f.id, x: f.x, y: f.y, n: len, level: level, perfect: perfect, bonus: bonus, bonusPts: linePts, jar: Math.min(S.jar, S.need) }));
    }
    hurry(S, f, quick, ev);
    if (level >= 2 && S.goal === 'glow') S.lure = 1;
    if (level >= 2 && !done(S)) {
      var free = eaten.filter(function (q) { return !at(S, q[0], q[1]); });
      if (free.length) {
        var kind = level >= 3 ? 'rainbow' : 'bomb';
        put(S, free[0][0], free[0][1], { t: 'item', k: kind });
        ev.push({ e: 'drop', k: kind, x: free[0][0], y: free[0][1], mark: -1, from: [f.x, f.y] });
      }
    }
    // A big line ends with a splash of its own: the longer the line, the wider it reaches.
    if (level >= 1 && !done(S)) {
      if (level === 3) useItem(S, f, 'fly', ev); // a wave along the frog's row and column
      blastAround(S, f, f, level >= 4 ? 3 : level >= 2 ? 2 : 1, ev);
    }
    if (!LEVELS[S.level].daily) {
      if (level && (S.solo || S.goal === 'glow')) boon(S, 'big', f.x, f.y, ev, extra(S, 'line', level - 1)); // shapes count nothing there
      if (specials) boon(S, 'bugs', f.x, f.y, ev, extra(S, 'bugs', specials), specials);
    }
    if (S.crown === fid) pass(S, f, ev);
    if (LEVELS[S.level].twist && LEVELS[S.level].twist !== 'crown') shine(S, f, path, ev);
    S.held = LEVELS[S.level].daily ? 0 : pocket.map(function (q) { return q.k; }); // they join a Pond Smash this line makes
    if (!done(S)) teamwork(S, f, ev);
    settle(S, fid, ev);
    // On the last move a ring that filled too late still gets its power.
    for (var late = 0; late < 4 && S.moves <= 0 && !done(S) && S.frogs.some(ready); late++) { S.fired = {}; settle(S, fid, ev); }
    return finish(S, ev);
  }

  // What a line would catch before any new bugs arrive. Used by Hint and by the auto-player.
  function preview(S, fid, path, top) {
    var T = JSON.parse(JSON.stringify(S));
    T.quiet = true; T.topHint = top || 0;
    var c0 = T.crowns, j0 = T.jar, p0 = potential(T), ev = draw(T, fid, path);
    if (!ev) return null;
    return { jar: T.jar - j0, gold: T.crowns - c0, goal: p0 - potential(T) };
  }
  // The best line on the pond: each frog's longest, compared by what it would catch.
  // Returns { f, path }, or null if no frog has a line.
  function bestMove(S) {
    var best = null, bestV = -1e9;
    S.frogs.forEach(function (f) {
      var path = longest(S, f, 3000);
      if (path.length < MIN) return;
      var cands = [path];
      if (S.left > 0) for (var n = MIN; n < path.length; n++) cands.push(path.slice(0, n)); // a shorter line ends somewhere else
      var full = S.jar >= S.need;
      cands.forEach(function (c) {
        var p = preview(S, f.id, c, path.length), v = (full ? 0 : p.jar + p.gold * 6) + p.goal * (full ? 10 : 2);
        if (v > bestV) { bestV = v; best = { f: f.id, path: c }; }
      });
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

  // The finish. With no moves left over the frogs eat the pond clear, in rounds. Every spare move is a
  // bomb beetle: the frogs run round lighting them, and each wave of bombs clears the whole pond, which
  // fills up again for the next. Up to three waves. A race has no spare moves.
  // Finishing with 40% of the moves left is always worth three stars.
  var PARTY = { bomb: 400, shape: 20, waves: [1, 4, 8], show: 12, early: 0.4 };
  function feast(S) {
    var L = LEVELS[S.level], golden = S.crowns >= 3, spare = L.daily === 'race' ? 0 : S.moves, waves = [], rounds = [], shown = Math.min(PARTY.show, spare), left = shown;
    S.mult = golden ? 3 : 1;
    function take(x, y) {
      var b = at(S, x, y), pts = PARTY.shape * S.mult;
      put(S, x, y, null); S.score += pts;
      return { x: x, y: y, c: b.c, gold: b.gold, pts: pts };
    }
    var many = PARTY.waves.filter(function (n) { return shown >= n; }).length;
    var items = []; // pickups still waiting go off with the first wave
    if (many) S.grid.forEach(function (g, i) { if (g && g.t === 'item') { items.push([i % S.w, Math.floor(i / S.w)]); S.grid[i] = null; } });
    for (var w = 0; w < many; w++) {
      var fill = [], bombs = [], size = Math.round(left / (many - w)), pads = [], x, y; left -= size;
      if (w) for (y = 0; y < S.h; y++) for (x = 0; x < S.w; x++) if (!at(S, x, y)) { var c = bugColour(S, x, y); put(S, x, y, { t: 'bug', c: c, gold: false }); fill.push({ x: x, y: y, c: c, gold: false }); }
      for (y = 0; y < S.h; y++) for (x = 0; x < S.w; x++) { var g = at(S, x, y); if (g && g.t === 'bug') pads.push([x, y]); }
      for (var n = 0; n < size && pads.length; n++) { // spread out: each on the pad furthest from the others
        var best = null, bd = -1;
        pads.forEach(function (p) {
          var d = 1e9; bombs.forEach(function (b) { d = Math.min(d, Math.hypot(b.x - p[0], b.y - p[1])); });
          if (!bombs.length) d = 50 - Math.hypot(p[0] - (w % 2 ? S.w - 2 : 1), p[1] - 1); // the first near a top corner
          if (d > bd) { bd = d; best = p; }
        });
        bombs.push({ x: best[0], y: best[1], f: S.frogs[n % S.frogs.length].id, cells: [] });
      }
      var pay = Math.round(PARTY.bomb * (spare / shown)); // spare moves past the twelve shown add to the others' worth
      bombs.forEach(function (b) { b.pts = pay; S.score += pay; });
      pads.forEach(function (p) { // every shape goes with the bomb nearest to it
        var by = bombs[0], d0 = 1e9; bombs.forEach(function (b) { var d = Math.hypot(b.x - p[0], b.y - p[1]); if (d < d0) { d0 = d; by = b; } });
        by.cells.push(take(p[0], p[1]));
      });
      waves.push({ fill: fill, bombs: bombs });
    }
    if (!many) rounds = frenzy(S, take);
    var top = L.points && L.points[2], budget = L.time ? L.time / 5 : L.moves, early = 0;
    if (top && L.daily !== 'race' && spare >= Math.ceil(budget * PARTY.early) && S.score < top) { early = top - S.score; S.score = top; }
    var stars = Math.max(1, L.points.filter(function (p) { return S.score >= p; }).length); // a win is always worth one
    return { golden: golden, rounds: rounds, waves: waves, items: items, spare: spare, early: early, score: S.score, stars: stars };
  }

  // The biggest group of frogs that touch each other, as a list of frog ids: side by side, or all four with corners.
  function pack(S) {
    var four = S.frogs.length ? allFour(S, 0, S.frogs[0].x, S.frogs[0].y) : null; if (four) return four;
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
  // drawn: the player's own line brought them together. Only then does it pay its share of the jar (boon): two fights in
  // three are frogs that tumbled together by chance, and paying those left the jars too big for an ordinary line.
  function fight(S, group, ev, drawn) {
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
          if (g && (g.t === 'frog' || g.t === 'baby' || fixed(g))) break;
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
    if (drawn) boon(S, 'fight', cx, cy, ev);
  }

  // All four frogs touching, in any shape. Ice shatters, buds open, mud is washed off, every bug on the pond is caught
  // and most of the jar fills with it. Then the frogs spring apart to the four corners.
  function smash(S, group, ev) {
    var cx = 0, cy = 0;
    group.forEach(function (id) { cx += S.frogs[id].x / group.length; cy += S.frogs[id].y / group.length; });
    var ice = [], buds = [], mud = [];
    S.grid.forEach(function (g, i) {
      var p = [i % S.w, Math.floor(i / S.w)];
      if (g && g.t === 'ice') { g.n = 1; ice.push(p); } else if (g && g.t === 'bud') buds.push(p);
    });
    touch(S, ice, buds, ev);
    var took = []; // the frogs gather every pickup on the pond, and each one makes the smash bigger
    if (!LEVELS[S.level].daily) S.grid.forEach(function (g, i) {
      if (!g || g.t !== 'item') return;
      took.push({ k: g.k, x: i % S.w, y: Math.floor(i / S.w) }); if (g.sv) took[took.length - 1].sv = 1; S.grid[i] = null;
      if (g.k === 'moves') S.moves += 2;
    });
    if (took.length) ev.push({ e: 'gather', items: took, moves: S.moves });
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
    if (S.mud) S.mud.forEach(function (m, i) { var x = i % S.w, y = Math.floor(i / S.w); if (wash(S, x, y)) mud.push({ x: x, y: y, left: S.left }); });
    if (mud.length) ev.push({ e: 'wash', cells: mud });
    var held = S.held || []; S.held = 0;
    if (LEVELS[S.level].daily) { boon(S, 'smash', cx, cy, ev); return; }
    if (S.goal === 'rescue') { // no baby is left behind
      var home = [];
      S.grid.forEach(function (g, i) { if (g && g.t === 'baby') { S.grid[i] = null; did(S); home.push({ x: i % S.w, y: Math.floor(i / S.w), left: S.left }); } });
      if (home.length) ev.push({ e: 'saved', cells: home, left: S.left });
    }
    rain(S, took.map(function (q) { return q.k; }).concat(held), ev);
    took.forEach(function (q) { if (q.sv) savedBonus(S, cx, cy, ev); });
  }

  // The rain after a Pond Smash. drops: the colours that fall, on a pond that counts shapes. bugs: the pickups the frogs gathered, and
  // each: how many of the drops come out of every one of them (they fall first).
  function rain(S, bugs, ev) {
    if (done(S)) return;
    var L = LEVELS[S.level], all = S.solo || S.goal === 'glow' ? S.total : S.eat ? Math.max.apply(null, L.eat) : S.need;
    var each = Math.max(extra(S, 'pick'), Math.round(all * PICK_SHARE)), n = Math.max(RAIN[S.goal || 'plain'], Math.round(all * RAIN_SHARE)) + each * bugs.length, before = S.jar, drops = [], i;
    if (S.solo) { n = Math.min(n, S.left); for (i = 0; i < n; i++) did(S); }
    else if (S.goal === 'glow') { n = Math.min(n, S.left); S.left -= n; S.jar += n * GLOW; }
    else if (S.eat) {
      var ask = S.eat.map(function (v, c) { return v ? c : -1; }).filter(function (c) { return c >= 0; }), sum = 0;
      ask.forEach(function (c) { var got = gain(S, n, c); sum += got; for (i = 0; i < got; i++) drops.push(c); });
      n = sum;
    }
    else { S.jar += n; for (i = 0; i < n; i++) drops.push(i % 4); }
    ev.push(tell(S, { e: 'rain', bugs: bugs, each: each, n: n, drops: drops, left: S.left, jar: Math.min(S.jar, S.need), from: before }));
  }

  root.FrogCore = { addPond: addPond, RAIN: RAIN, CROWN_MULT: CROWN_MULT, EXTRA: EXTRA, JOB: JOB, size: size, gift: gift, place: place, spots: spots, canPlace: canPlace, SAVED_MAX: SAVED_MAX, meets: meets, foresee: foresee, DUOS: DUOS, reshuffle: reshuffle, SHUFFLES: SHUFFLES,
    LAYOUTS: LAYOUTS, LEVELS: LEVELS, DIRS: DIRS, LINE: LINE, newGame: newGame, draw: draw, lineOk: lineOk, preview: preview, bestMove: bestMove,
    longest: longest, reach: reach, offers: offers, food: food, feast: feast, pack: pack, at: at, BITES: BITES, lineBonus: lineBonus, CHALLENGE: CHALLENGE, QUICK_MS: QUICK_MS, PERFECT: PERFECT, isBounce: isBounce, bounces: bounces,
    CHARGE: CHARGE, SHORT: SHORT, plan: plan, done: done, fixed: fixed, TIPS: TIPS, shuffle: shuffle, TUNE: TUNE, MIN: MIN
  };
})(typeof window !== 'undefined' ? window : globalThis);
