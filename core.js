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
  // Ponds 11 to 50 in order. A number after eat: how many colours have to be eaten. A star marks a tough pond.
  var ORDER = ('plain lotus ice mud eat2* rescue glow eat1 ice* puzzle ' + 'glow eat1 lotus mud rescue* eat2 plain ice eat3* puzzle ' +
    'mud glow eat4 lotus ice* rescue eat2 plain mud* puzzle ' + 'eat2 ice rescue glow lotus* mud eat3 plain eat4* puzzle').split(' ');

  // Pond types. mud: muddy pads, washed when the shape on them is caught (goal).
  // ice: frozen shapes, cracked by a line that passes beside them or by a splash.
  // rescue: baby frogs that must drop to the bottom (goal). lotus: buds that open
  // when a line ends beside them or a splash reaches them (goal). puzzle: a fixed
  // pond with no new shapes and three moves. eat: a number of each colour to eat (L.eat,
  // by colour) instead of filling the jar.
  // glow: golden fireflies to catch (L.glow); two are out on the pond at a time.
  // On both the jar shows how far along the goal is.
  var TIPS = {
    eat: 'Eat as many of each colour as the goal says. Splashes and pickups count too.',
    glow: 'Catch the golden fireflies. Any frog can take one, with a line or a splash.',
    mud: 'Muddy pads! Catch the shape on a muddy pad to wash it. Wash them all and fill the jar.',
    ice: 'Frozen shapes cannot be eaten. Draw a line right beside the ice, or splash it, to crack it open.',
    rescue: 'Baby frogs are stuck! Clear the shapes under them so they drop to the bottom. Save them all and fill the jar.',
    lotus: 'A lotus bud opens when a line ends right beside it, or a splash reaches it. Open them all and fill the jar.',
    puzzle: 'Puzzle pond: no new shapes arrive and you have just three moves. Plan every line.'
  };
  function dress(L, kind, k, seed) {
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
    if (kind === 'plain') return;
    L.tip = TIPS[kind];
    if (kind === 'puzzle') {
      var kinds = ['bomb', 'fly', 'star', 'paint'];
      L.puzzle = true; L.seed = 7001 + k * 131; L.moves = 3; L.marks = []; L.gold = []; L.stars = [1, 2]; L.need = 0;
      L.pre = L.pre.concat(many(3, 1, L.h - 2).map(function (q, i) { return [kinds[(k + i) % 4], q[0], q[1]]; }));
      return;
    }
    if (kind.slice(0, 3) === 'eat') {
      var cols = +kind[3] || 1; kind = L.kind = 'eat'; L.goal = 'eat'; L.tip = TIPS.eat; L.gold = []; L.eat = [0, 0, 0, 0];
      for (var ec = 0; ec < cols; ec++) L.eat[(2 + k + ec) % 4] = 30; // how many is set by NEEDS below
    }
    if (kind === 'glow') { L.goal = 'glow'; L.gold = []; L.glow = 5; }
    if (kind === 'ice') L.ice = many(Math.min(16, 8 + Math.floor(k / 3)), 1, L.h - 1).map(function (q, i) { return [q[0], q[1], k >= 8 && i % 2 === 0 ? 2 : 1]; });
    if (kind === 'rescue') { L.goal = 'rescue'; L.babies = many(Math.min(5, 3 + Math.floor(k / 12)), 0, 1); }
    if (kind === 'lotus') { L.goal = 'lotus'; L.buds = many(Math.min(8, 4 + Math.floor(k / 6)), 1, L.h - 2); }
    if (kind !== 'ice' && k >= 20) L.ice = many(3, 2, L.h - 2).map(function (q) { return [q[0], q[1], 1]; });
    // What makes up for the extra job: two more moves, a smaller jar, and two pickups waiting on the pond.
    var extra = many(2, 2, L.h - 2);
    L.pre = L.pre.concat(extra.map(function (q, i) { return [i ? (k % 2 ? 'bomb' : 'fly') : 'moves', q[0], q[1]]; }));
    if (kind === 'mud') { L.goal = 'mud'; L.mud = many(Math.min(24, 12 + Math.floor(k / 2)), 0, L.h - 1); }
    L.moves += kind === 'rescue' ? 2 : 1;
    L.need = Math.round(L.need * (kind === 'ice' ? 1 : 0.85) / 5) * 5;
  }
  for (var gi = 10; gi < 50; gi++) {
    var type = ORDER[gi - 10];
    LEVELS[gi].tough = type.indexOf('*') > 0;
    dress(LEVELS[gi], type.replace('*', ''), gi - 9, 5003 + gi * 977);
  }
  dress(LEVELS[4], 'glow', 0, 511); dress(LEVELS[6], 'eat1', 0, 711);
  dress(LEVELS[5], 'mud', 0, 611); dress(LEVELS[7], 'ice', 0, 811); dress(LEVELS[8], 'rescue', 0, 911); dress(LEVELS[9], 'puzzle', 0, 1011);

  // Puzzle ponds: the start and the jar, picked by puzzles.js so that no single line fills it. [pond, seed, jar]
  [[10, 10909, 95], [20, 41529, 190], [30, 11575, 140], [40, 12885, 160], [50, 49367, 195]].forEach(function (q) { var L = LEVELS[q[0] - 1]; L.seed = q[1]; L.need = q[2]; });

  // Timed ponds: every ordinary pond from 11 on, and 7 and 9, race a clock instead of counting moves. Tough and puzzle
  // ponds keep their moves, so there is time to think, and so do the first ponds.
  // L.time is in seconds; L.moves only sizes the finish of such a pond.
  // Set by tune.js so an ordinary player wins the share meant for that pond; 0 leaves it as it is.
  var NEEDS = [90, 150, 230, 320, 17, 979, 255, 582, 990, 0, 919, 1581, 1091, 1219, 702, 1268, 35, 302, 1560, 0, 51, 424, 956, 1211, 1400, 417, 986, 1340, 1065, 0, 1334, 28, 613, 856, 1074, 1440, 387, 1137, 1288, 0, 419, 919, 945, 27, 1216, 1106, 452, 1197, 811, 0];
  function size(L, n) { // how much a pond asks for: shapes in the jar, shapes to eat in all, or fireflies
    if (L.goal === 'eat') {
      var cols = L.eat.filter(Boolean).length, each = Math.max(10, Math.round(n / cols / 5) * 5);
      L.eat = L.eat.map(function (v) { return v ? each : 0; }); L.need = each * cols;
    } else if (L.goal === 'glow') { L.glow = Math.max(2, Math.round(n)); L.need = L.glow * GLOW; }
    else if (!L.puzzle) L.need = Math.round(n / 5) * 5;
  }
  var GLOW = 10; // how much of the jar a firefly fills on a firefly pond
  LEVELS.forEach(function (L, i) { size(L, NEEDS[i] || (L.goal === 'glow' ? L.glow : L.goal === 'eat' ? 40 * L.eat.filter(Boolean).length : L.need)); });
  LEVELS.forEach(function (L, i) { if (!L.puzzle && !L.tough && (i > 9 || i === 6 || i === 8)) L.time = i < 10 ? 75 : i < 20 ? 70 : i < 30 ? 65 : 60; });
  // Rounds are a sixth shorter since frogs together pay a share of the jar: the bonuses do more of the work, and with the
  // old number of moves the jars had to grow until an ordinary line hardly showed.
  LEVELS.forEach(function (L, i) { if (i > 4 && !L.puzzle) L.moves = Math.round(L.moves * 0.85); });
  [5, 6, 8].forEach(function (n) { LEVELS[n - 1].moves = 8; }); // easy ones are over before they drag

  // Points for one, two and three stars on each pond, set by stars.js.
  var POINTS = [[7000, 7300, 7800], [5300, 6500, 7200], [6800, 7900, 9300], [10200, 12700, 14500], [16800, 21300, 26600], [15400, 20700, 24500], [14200, 16400, 18800], [13200, 16800, 20100], [15200, 21800, 26600], [2900, 3300, 4800], [16900, 23800, 28200], [18700, 23500, 29800], [14800, 20500, 23700], [16700, 22600, 27300], [22700, 28900, 32300], [19100, 24600, 29000], [19700, 25300, 29400], [13200, 16900, 19900], [29600, 32700, 37000], [4700, 6100, 11500], [17500, 20800, 24400], [17100, 21000, 24100], [12300, 17800, 22500], [17700, 25700, 29700], [25100, 27200, 30200], [14900, 17600, 20300], [15600, 20700, 24800], [17700, 25000, 30800], [24600, 29400, 34000], [3500, 4200, 5100], [16300, 20600, 26600], [17900, 20000, 24400], [15300, 18000, 21900], [12400, 17000, 19700], [20900, 23800, 26500], [17000, 24100, 28600], [12400, 14700, 17300], [15900, 20000, 25500], [21700, 26700, 29400], [3600, 4200, 4600], [12700, 16300, 19400], [13400, 18500, 21500], [12400, 16500, 20300], [15800, 19000, 22200], [21200, 24000, 27700], [13500, 15800, 20300], [14300, 15700, 17500], [15700, 21700, 27500], [19600, 21100, 23700], [6600, 6800, 6900]];
  LEVELS.forEach(function (L, i) { L.points = POINTS[i]; });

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
  // as hard as the pond's own (which is number 0). Puzzle ponds and the daily ponds are never moved.
  var LAYOUTS = [null, [1001, 1002, 1003, 1004, 1005, 1006, 1007], [2001, 2002, 2003, 2004, 2005, 2006, 2007], [3001, 3002, 3003, 3004, 3005, 3006, 3007], [4001, 4002, 4003, 4004, 4005, 4006, 4007], [5003, 5004, 5005, 5007, 5009, 5010, 5013], [6001, 6002, 6003, 6004, 6005, 6006, 6007], [7001, 7002, 7003, 7004, 7005, 7006, 7007], [8001, 8002, 8003, 8004, 8005, 8006, 8007], null, [10001, 10002, 10003, 10004, 10005, 10006, 10007], [11002, 11004, 11005, 11006, 11010, 11013, 11014], [12001, 12002, 12003, 12004, 12005, 12006, 12007], [13001, 13002, 13003, 13004, 13006, 13008, 13009], [14002, 14004, 14005, 14006, 14007, 14008, 14011], [15001, 15002, 15003, 15004, 15005, 15006, 15007], [16001, 16002, 16003, 16004, 16005, 16009, 16010], [17001, 17002, 17003, 17004, 17005, 17006, 17007], [18003, 18004, 18013, 18018, 18021, 18023, 18027], null, [20011, 20012, 20013, 20014, 20022, 20023, 20032], [21001, 21002, 21003, 21005, 21006, 21007, 21008], [22001, 22003, 22004, 22005, 22006, 22007, 22008], [23002, 23003, 23004, 23009, 23010, 23012, 23013], [24001, 24003, 24004, 24005, 24016, 24017, 24019], [25001, 25002, 25003, 25004, 25005, 25007, 25008], [26006, 26009, 26015, 26018, 26019, 26024, 26030], [27001, 27002, 27003, 27004, 27005, 27006, 27008], [28002, 28008, 28010, 28011, 28017, 28018, 28019], null, [30004, 30006, 30013, 30035, 30036, 30039, 30041], [31001, 31002, 31003, 31004, 31005, 31010, 31011], [32001, 32003, 32004, 32005, 32006, 32007, 32008], [33003, 33004, 33005, 33007, 33012, 33014, 33016], [34001, 34002, 34004, 34005, 34006, 34007, 34010], [35004, 35009, 35010, 35017, 35018, 35019, 35020], [36001, 36002, 36005, 36006, 36007, 36008, 36009], [37001, 37002, 37003, 37004, 37005, 37006, 37007], [38004, 38005, 38006, 38010, 38011, 38012, 38013], null, [40001, 40003, 40004, 40005, 40008, 40009, 40010], [41001, 41003, 41004, 41007, 41008, 41009, 41010], [42001, 42003, 42004, 42005, 42006, 42007, 42008], [43008, 43012, 43013, 43014, 43015, 43016, 43017], [44003, 44006, 44007, 44008, 44011, 44020, 44026], [45002, 45005, 45007, 45008, 45009, 45016, 45017], [46001, 46002, 46003, 46004, 46005, 46008, 46009], [47003, 47004, 47005, 47006, 47007, 47008, 47013], [48005, 48007, 48011, 48014, 48016, 48018, 48019], null];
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

  // seed: the shapes' colours. layout: which of the pond's layouts to use; left out, the seed picks one.
  function newGame(index, seed, layout) {
    var L = LEVELS[index], all = L.puzzle || L.daily ? [0] : [0].concat(LAYOUTS[index] || []);
    if (L.puzzle) seed = L.seed; // a puzzle pond is the same every time
    if (layout === undefined) layout = all[(seed >>> 3) % all.length];
    L = relay(L, layout);
    var S = {
      level: index, w: L.w, h: L.h, grid: new Array(L.w * L.h).fill(null), frogs: [], colors: [],
      jar: 0, need: L.need, moves: L.moves, crowns: 0, goldSent: 0, markIdx: 0, score: 0,
      n: 0, mult: 1, combo: 0, fired: {}, fights: 0, lure: 0, pairs: [], over: null, seed: seed | 0, quiet: false,
      goal: L.goal || null, eat: L.eat ? L.eat.slice() : null, left: 0, total: 0, mud: null, noRefill: !!L.puzzle, layout: layout
    };
    L.rocks.forEach(function (r) { put(S, r[0], r[1], { t: 'rock' }); });
    L.frogs.forEach(function (f, i) {
      S.frogs.push({ id: i, c: f[0], x: f[1], y: f[2], charge: 0 });
      S.colors.push(f[0]);
      put(S, f[1], f[2], { t: 'frog', id: i });
    });
    L.pre.forEach(function (p) { put(S, p[1], p[2], { t: 'item', k: p[0] }); });
    (L.buds || []).forEach(function (b) { put(S, b[0], b[1], { t: 'bud' }); });
    (L.babies || []).forEach(function (b) { put(S, b[0], b[1], { t: 'baby' }); });
    (L.ice || []).forEach(function (b) { put(S, b[0], b[1], { t: 'ice', n: b[2], c: bugColour(S, b[0], b[1]) }); });
    if (L.mud) { S.mud = new Array(L.w * L.h).fill(0); L.mud.forEach(function (m) { S.mud[m[1] * L.w + m[0]] = 1; }); }
    S.left = S.total = S.eat ? L.need : L.glow || (L[{ mud: 'mud', rescue: 'babies', lotus: 'buds' }[S.goal]] || []).length;
    for (var y = 0; y < S.h; y++) for (var x = 0; x < S.w; x++) {
      if (!at(S, x, y)) put(S, x, y, { t: 'bug', c: bugColour(S, x, y), gold: false });
    }
    (L.set || []).forEach(function (b) { var g = at(S, b[0], b[1]); if (g && g.t === 'bug') g.c = b[2]; });
    openMoves(S, allBugs(S), S.frogs.length); // every frog starts with a line to draw
    if (!offers(S)) shuffle(S, null);
    glows(S, allBugs(S));
    S.pairs = pairsOf(S);
    S.shuffles = L.puzzle ? 0 : SHUFFLES;
    if (L.puzzle && !L.need) LEVELS[index].need = L.need = Math.max(20, Math.round(solve(S) * 0.6));
    S.need = L.need;
    return S;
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
  // The most a puzzle pond gives up in its moves, trying every order of the frogs' longest lines.
  function solve(S0) {
    var best = 0;
    (function go(S) {
      if (S.jar > best) best = S.jar;
      if (S.moves <= 0) return;
      S.frogs.forEach(function (f) {
        var path = longest(S, f, 3000);
        if (path.length < MIN) return;
        var T = JSON.parse(JSON.stringify(S));
        T.need = 1e9; T.over = null;
        if (draw(T, f.id, path)) go(T);
      });
    })(JSON.parse(JSON.stringify(S0)));
    return best;
  }
  // Pieces that never move or fall.
  function fixed(g) { return !!g && (g.t === 'rock' || g.t === 'ice' || g.t === 'bud' || g.t === 'bloom'); }
  // n shapes go into the jar. c: the colour they count for on an "Eat 30 Red" pond. A firefly pond's jar only fills with fireflies.
  // A line's bonus counts like shapes of that frog's own colour (v27).
  function gain(S, n, c) {
    if (S.goal === 'glow') return 0;
    if (S.eat) { n = Math.min(n, S.eat[c]); S.eat[c] -= n; S.left -= n; }
    S.jar += n;
    return n;
  }
  // Frogs together pay a share of the whole goal, so they mean as much on pond 40 as on pond 4. Tough ponds and the
  // Daily Challenge pay HARD of that, so they take a few. A race counts points only and pays none of this.
  // Careful: shares add up. With lines and mixes paid this way too, no jar was ever big enough to lose to.
  var SHARE = { duo: 0.03, fight: 0.15, smash: 0.6 }, HARD = 0.5;
  var LINE_JAR = [8, 30, 64, 110], MIX_JAR = 6; // what a long line (see BITES) and each pickup of a mix add to the jar
  // The Daily Challenge has shares of its own, and its long lines (see BITES) pay one too: when only a Pond Smash paid,
  // nearly every win had one in it. Here a smash and a fight pay about the same (a smash also catches the whole pond), and it takes several of anything.
  var CHALLENGE = { line: [0, 0.015, 0.05, 0.1], duo: 0.02, fight: 0.13, smash: 0.12 };
  // Quick streak, on ponds that count moves: a line started within QUICK_MS of getting the pond back fills the jar a
  // little more, and more again for each one after it. The screen does the timing (ui.js) and passes quick to draw();
  // nothing here reads a clock. The daily modes and puzzle ponds have no streak, and taking your time costs nothing.
  var QUICK = [0.01, 0.015, 0.02, 0.025], QUICK_MS = 3000;
  function hurry(S, f, quick, ev) {
    var L = LEVELS[S.level]; S.streak = quick && !L.daily && !L.time && !S.noRefill ? (S.streak || 0) + 1 : 0;
    if (S.streak) boon(S, 'quick', f.x, f.y, ev);
  }
  function share(S, kind) {
    var L = LEVELS[S.level];
    if (kind === 'quick') return QUICK[Math.min(QUICK.length, S.streak) - 1] * (L.tough ? HARD : 1);
    return L.daily === 'race' || S.noRefill ? 0 : L.daily ? CHALLENGE[kind] : SHARE[kind] * (L.tough ? HARD : 1);
  }
  function lineBonus(S, n) { // what a line of n shapes adds to the jar
    var b = 0, daily = LEVELS[S.level].daily;
    BITES.forEach(function (q, i) { if (n >= q[0]) b = daily === 'race' ? q[1] : daily ? Math.max(LINE_JAR[i], Math.round(CHALLENGE.line[i] * S.need)) : LINE_JAR[i]; });
    return b;
  }
  // Frogs together: this share of the goal at once, whatever the goal is. A firefly pond counts it in fireflies, and an
  // eating pond in every colour that is still asked for.
  function boon(S, kind, x, y, ev) {
    var k = share(S, kind), before = S.jar, L = LEVELS[S.level];
    if (!k || done(S)) return;
    if (S.goal === 'glow') { var n = Math.min(S.left, Math.max(kind === 'quick' ? 0 : 1, Math.round(k * S.total))); S.left -= n; S.jar += n * GLOW; }
    else if (S.eat) L.eat.forEach(function (all, c) { if (all) gain(S, Math.ceil(all * k), c); });
    else S.jar += Math.round(k * S.need);
    var e = { e: 'boon', kind: kind, x: x, y: y, bonus: Math.min(S.jar, S.need) - Math.min(before, S.need), bonusPts: 0, jar: Math.min(S.jar, S.need) };
    if (S.goal === 'glow') e.left = S.left;
    if (kind === 'quick') e.streak = S.streak;
    if (e.bonus > 0 || kind !== 'quick' && S.goal === 'glow') ev.push(tell(S, e));
  }
  function tell(S, e) { if (S.eat) e.eat = S.eat.slice(); return e; } // what is still to eat, for the screen
  function done(S) { return S.jar >= S.need && !S.left; }
  function wash(S, x, y) { // a muddy pad comes clean
    var i = y * S.w + x;
    if (!S.mud || !S.mud[i]) return false;
    S.mud[i] = 0; S.left--;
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
      g.t = 'bloom'; S.left--;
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
      if (g && g.t === 'baby') { put(S, x, y, null); S.left--; cells.push({ x: x, y: y, left: S.left }); }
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
    var n = 0, near = 0, good = S.noRefill ? MIN : GOOD;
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

  function eat(S, x, y) { // take the bug on this pad into the jar
    var g = at(S, x, y);
    put(S, x, y, null);
    S.n++;
    gain(S, S.mult, g.c);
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
    var n0 = ev.length;
    if (k === 'bomb') { // the bomb beetle: every bug on the pads around it
      blastAround(S, f, p, Math.min(3, 1 + boost), ev);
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
      var add = 1 + boost; S.mult += add;
      var st = { e: 'star', f: f.id, x: p.x, y: p.y, mult: S.mult };
      if (line && (line.pts || line.jar)) {
        st.bonusPts = line.pts * add; st.bonus = gain(S, line.jar * add, f.c); tell(S, st);
        S.score += st.bonusPts; st.jar = Math.min(S.jar, S.need);
      }
      ev.push(st);
    } else if (k === 'moves') { // a dewdrop: two more moves, one more per boost
      var mv = 2 + boost; S.moves += mv;
      ev.push({ e: 'moves', f: f.id, x: p.x, y: p.y, add: mv, moves: S.moves });
    } else if (k === 'paint') {
      paintAround(S, f, p, Math.min(3, 1 + boost), ev);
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
      var bonus = MIX_JAR * pocket.length * S.mult, pts = MIX_BONUS * pocket.length * S.mult * 50;
      S.score += pts; bonus = gain(S, bonus, f.c);
      ev.push(tell(S, { e: 'mix', f: f.id, x: f.x, y: f.y, items: pocket.map(function (q) { return q.k; }), bonus: bonus, bonusPts: pts, jar: Math.min(S.jar, S.need) }));
    }
    pocket.slice().sort(function (a, b) { return MIX_ORDER.indexOf(a.k) - MIX_ORDER.indexOf(b.k); })
      .forEach(function (q) { useItem(S, f, q.k, ev, q, boost, line); });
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
      if (pocket) { e.pk = pocket.length; pocket.push({ k: g.k, x: t[0], y: t[1], pk: e.pk }); } // a drawn line: it goes off when the line ends
      else useItem(S, f, g.k, ev);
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
      S.score += S.combo * 40; extra = gain(S, extra, f.c);
      ev.push(tell(S, { e: 'combo', f: f.id, x: f.x, y: f.y, n: S.combo, bonus: extra, bonusPts: S.combo * 40, jar: Math.min(S.jar, S.need) }));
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
      var extraPts = bonus * 50; S.score += extraPts; bonus = gain(S, bonus, f.c);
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
        if (fixed(g)) continue;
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
      if (!S.quiet && !S.noRefill) for (i = pieces.length; i < slots.length; i++) cells.push({ x: x, y: slots[i], c: 0, gold: false });
    }
    cells.forEach(function (c) {
      var b = { t: 'bug', c: bugColour(S, c.x, c.y), gold: false, fresh: true };
      c.c = b.c;
      put(S, c.x, c.y, b);
      fresh.push([b, c]);
    });
    if (cells.length && S.goldSent < L.gold.length && S.jar >= L.gold[S.goldSent] * S.need && !done(S)) {
      // Send the golden firefly to a pad no frog is touching, so it has to be chased.
      var spots = cells.filter(function (c) { return !anyFrogTouches(S, c.x, c.y); });
      var s = pick(S, spots.length ? spots : cells);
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
    if (!done(S) && S.moves > 0) openMoves(S, woke, TUNE.want);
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
  // The frogs that would be touching frog f if it sat on pad (x, y): f first, then the rest, joined side by side.
  function crowd(S, f, x, y) {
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
  // Would all four frogs touch once the pond has fallen? Rocks stay, everything over a gap drops, as in tumble().
  function fallsTogether(S) {
    if (S.frogs.length < 4) return false;
    var spots = S.frogs.map(function (f) {
      var gaps = 0, slots = [];
      for (var q = S.h - 1; q >= 0; q--) { var g = at(S, f.x, q); if (fixed(g)) continue; slots.push(q); if (q > f.y && !g) gaps++; }
      return [f.x, slots[slots.indexOf(f.y) - gaps]];
    });
    var got = [0], todo = [0];
    while (todo.length) {
      var p = spots[todo.pop()];
      spots.forEach(function (q, i) { if (got.indexOf(i) < 0 && Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) === 1) { got.push(i); todo.push(i); } });
    }
    return got.length === 4;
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
    S.moves--; S.n = 0; S.mult = 1; S.combo = 0; S.fired = {}; S.fights = 0; S.lure = 0; S.join = false; S.joined = false;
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
    for (var b = 0; b < BITES.length; b++) if (len >= BITES[b][0]) { level = b + 1; bonus = lineBonus(S, len) * S.mult; }
    var perfect = len >= top && len >= PERFECT[0]; // the frog's longest line, found
    if (perfect) bonus += PERFECT[1] * S.mult;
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
    if (!done(S)) teamwork(S, f, ev);
    settle(S, fid, ev);
    // On the last move a ring that filled too late still gets its power.
    for (var extra = 0; extra < 4 && S.moves <= 0 && !done(S) && S.frogs.some(ready); extra++) { S.fired = {}; settle(S, fid, ev); }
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
    boon(S, 'smash', cx, cy, ev);
  }

  root.FrogCore = { size: size, gift: gift, meets: meets, foresee: foresee, DUOS: DUOS, reshuffle: reshuffle, SHUFFLES: SHUFFLES,
    LAYOUTS: LAYOUTS, LEVELS: LEVELS, DIRS: DIRS, LINE: LINE, newGame: newGame, draw: draw, lineOk: lineOk, preview: preview, bestMove: bestMove,
    longest: longest, reach: reach, offers: offers, food: food, feast: feast, pack: pack, at: at, BITES: BITES, lineBonus: lineBonus, CHALLENGE: CHALLENGE, QUICK_MS: QUICK_MS, PERFECT: PERFECT, isBounce: isBounce, bounces: bounces,
    CHARGE: CHARGE, SHORT: SHORT, plan: plan, done: done, fixed: fixed, TIPS: TIPS, shuffle: shuffle, TUNE: TUNE, MIN: MIN
  };
})(typeof window !== 'undefined' ? window : globalThis);
