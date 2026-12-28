/* The two daily ponds, worked out from the date alone, so every player gets the same one.
   No drawing here. The page loads it after core.js, and the score server runs the same file
   to replay a race and work out its score for itself. */
(function (root) {
  'use strict';
  var Core = root.FrogCore, DAY = 86400000;
  var RACE_SECONDS = 60, TRIES = 3;

  // A day runs midnight to midnight in Sydney, for every player wherever they are.
  var clock = new Intl.DateTimeFormat('en-US', { timeZone: 'Australia/Sydney', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  function ahead(ms) { // how far Sydney is ahead of UTC at this moment, summer time included
    var p = {}; clock.formatToParts(new Date(ms)).forEach(function (q) { p[q.type] = +q.value; });
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
  }
  function dayOf(ms) { return new Date(ms + ahead(ms)).toISOString().slice(0, 10); }
  function dayNumber(day) { return Math.round(Date.parse(day + 'T00:00:00Z') / DAY); }
  function nextDay(ms) { // the moment the next day begins
    var wall = (dayNumber(dayOf(ms)) + 1) * DAY;
    return wall - ahead(wall - ahead(ms));
  }

  function seedFrom(text) { // FNV-1a, then a stir
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) | 0;
  }
  function dice(seed) { // mulberry32
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // From this day on the daily ponds have no stones (feedback: "take them out of everywhere"). A new day's pond, so no board ever
  // mixes scores made with and without them, and a version from before still plays the days before it the same. The rest of a
  // pond keeps its place. It has to be the day after the release or later.
  var CLEAR = '2026-12-28';
  // Picks free pads. Stones come in mirrored pairs so a pond looks laid out, not scattered.
  function board(w, h, rnd) {
    var taken = {}, B = { taken: taken };
    B.free = function (x, y) { return x >= 0 && y >= 0 && x < w && y < h && !taken[x + ',' + y]; };
    B.take = function (x, y) { taken[x + ',' + y] = true; };
    B.many = function (n, y0, y1) {
      var out = [];
      for (var g = 0; out.length < n && g < 500; g++) {
        var x = Math.floor(rnd() * w), y = y0 + Math.floor(rnd() * (y1 - y0 + 1));
        if (B.free(x, y)) { B.take(x, y); out.push([x, y]); }
      }
      return out;
    };
    B.pairs = function (n) {
      var out = [];
      for (var g = 0; out.length < n && g < 500; g++) {
        var x = Math.floor(rnd() * w), y = 1 + Math.floor(rnd() * (h - 2)), mx = w - 1 - x, my = h - 1 - y;
        if (!B.free(x, y) || !B.free(mx, my) || (mx === x && my === y)) continue;
        B.take(x, y); B.take(mx, my); out.push([x, y], [mx, my]);
      }
      return out;
    };
    B.frogs = function () { // one in each quarter of the pond, colours dealt out by the day
      var cols = [0, 1, 2, 3], out = [];
      for (var i = 3; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = cols[i]; cols[i] = cols[j]; cols[j] = t; }
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(function (q, i) {
        for (var g = 0; g < 100; g++) {
          var x = q[0] * 4 + Math.floor(rnd() * 3), y = q[1] * Math.ceil(h / 2) + Math.floor(rnd() * Math.floor(h / 2));
          if (B.free(x, y)) { B.take(x, y); out.push([cols[i], x, y]); return; }
        }
      });
      return out.sort(function (a, b) { return a[0] - b[0]; });
    };
    return B;
  }
  function shuffled(list, rnd) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // Daily Race: a minute, no target, highest score wins. A pickup lands every EVERY shapes caught.
  // The jar can never fill (BIG), so the pond never ends early. No dewdrops: a race is 60 seconds for everyone.
  // Never more than CAP waiting on the pond at once: without that, one huge combo pays for the next and scores run away.
  var BIG = 1000000, EVERY = 90, CAP = 2;
  function race(day) {
    var seed = seedFrom('race ' + day), rnd = dice(seed), w = 7, h = 8 + dayNumber(day) % 2, B = board(w, h, rnd);
    var frogs = B.frogs(), rocks = B.pairs(4), kinds = ['bomb', 'fly', 'star', 'paint', 'rainbow'], marks = [], bag = [];
    for (var i = 1; i <= 400; i++) {
      if (!bag.length) bag = shuffled(['bomb', 'fly', 'star', 'paint', 'bomb', 'fly', 'star', 'rainbow'], rnd);
      marks.push([EVERY * i / BIG, bag.pop()]);
    }
    var pre = B.many(2, 2, h - 2).map(function (q, n) { return [shuffled(kinds.slice(0, 4), rnd)[n], q[0], q[1]]; });
    var ice = B.many(4 + Math.floor(rnd() * 4), 1, h - 2).map(function (q) { return [q[0], q[1], 1]; });
    return { daily: 'race', day: day, seed: seed, name: 'Daily Race', w: w, h: h, rocks: day < CLEAR ? rocks : [], frogs: frogs, need: BIG, moves: 999, time: RACE_SECONDS,
      clump: 0.14, marks: marks, cap: CAP, gold: [], pre: pre, ice: ice, stars: [], points: [], tip: '' };
  }

  // Daily Challenge: a very hard pond, three tries. Every try starts from the same pond, so what you learn on the
  // first counts on the next. CHALLENGES (challenges.js, made by tune-challenge.js) holds the moves and
  // jar for each pond, its jar without stones and its fairer jar; every one of them has been beaten by the auto-player at least once.
  var JOBS = ['lotus', 'mud', 'rescue'];
  function challengePond(n) {
    var seed = seedFrom('challenge ' + n), rnd = dice(seed), w = 7, h = 9, B = board(w, h, rnd), job = JOBS[n % 3];
    var L = { daily: 'challenge', seed: seed, name: 'Daily Challenge', kind: job, goal: job, w: w, h: h, rocks: [], frogs: B.frogs(), need: 400, moves: 12,
      clump: 0.14, gold: [], pre: [], stars: [], points: [], tip: '' };
    L.rocks = B.pairs(4 + 2 * Math.floor(rnd() * 2));
    if (job === 'lotus') L.buds = B.many(7, 1, h - 2);
    if (job === 'rescue') L.babies = B.many(5, 0, 1);
    L.ice = B.many(job === 'mud' ? 6 : 7, 2, h - 2).map(function (q, i) { return [q[0], q[1], i % 3 === 0 ? 2 : 1]; });
    L.pre = B.many(1, 2, h - 2).map(function (q) { return [n % 2 ? 'bomb' : 'fly', q[0], q[1]]; });
    if (job === 'mud') L.mud = B.many(20, 0, h - 1);
    var k = shuffled(['paint', 'star', 'fly', 'bomb'], rnd);
    L.marks = [[0.2, k[0]], [0.4, k[1]], [0.6, k[2]], [0.8, k[3]]];
    return L;
  }
  // From this day on every jar is 15% smaller: practice players win about 20 first tries in 100 instead of 10. It starts with a new
  // day's pond, so nobody's three tries change halfway through.
  var EASIER = '2026-12-27';
  // From this day on the jars are set for ordinary players: about 35 in 100 of them should beat a pond within their three tries.
  // Before it about 1 in 12 did. It has to be the day after the release or later.
  var FAIRER = '2026-12-29';
  function challenge(day) {
    var table = root.FROG_CHALLENGES || [], n = table.length ? dayNumber(day) % table.length : dayNumber(day), row = table[n];
    var L = challengePond(row ? row[0] : n);
    if (day >= CLEAR) L.rocks = [];
    if (row) { L.moves = row[1]; L.need = day < EASIER ? row[2] : day < CLEAR ? Math.round(row[2] * 0.85 / 5) * 5 : day < FAIRER ? row[3] : row[4]; }
    L.day = day;
    return L;
  }

  // Core looks ponds up in LEVELS by name; the daily ones sit beside the fifty without being counted among them.
  function use(L) { Core.LEVELS[L.daily] = L; return L; }

  // Replays a race from its list of moves: [ms since the start, frog, pads as digits 'xyxy...'] or [ms, -1] for the
  // Shuffle button. Returns { score, over } or { error }.
  function replay(day, moves) {
    var L = use(race(day)), S = Core.newGame('race', L.seed), last = 0;
    if (!Array.isArray(moves) || moves.length > 300) return { error: 'moves' };
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i], t = m && m[0];
      if (typeof t !== 'number' || !(t >= last + (i ? 90 : 0)) || t > RACE_SECONDS * 1000 + 400) return { error: 'time' };
      last = t;
      if (m[1] === -1) { if (!Core.reshuffle(S)) return { error: 'shuffle' }; continue; }
      if (typeof m[2] !== 'string' || !/^(\d\d){1,63}$/.test(m[2]) || !(m[1] >= 0 && m[1] < 4 && m[1] % 1 === 0)) return { error: 'line' };
      if (!Core.draw(S, m[1], unpack(m[2]))) return { error: 'line' };
    }
    return { score: S.score, over: S.over, last: last };
  }
  // Replays a try at the challenge: [frog, pads] for a line, [-1] for the Shuffle button. Returns { won } or { error }.
  function replayTry(day, moves) {
    var L = use(challenge(day)), S = Core.newGame('challenge', L.seed);
    if (!Array.isArray(moves) || moves.length > 100) return { error: 'moves' };
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      if (Array.isArray(m) && m[0] === -1) { if (!Core.reshuffle(S)) return { error: 'shuffle' }; continue; }
      if (!Array.isArray(m) || typeof m[1] !== 'string' || !/^(\d\d){1,63}$/.test(m[1]) || !(m[0] >= 0 && m[0] < 4 && m[0] % 1 === 0)) return { error: 'line' };
      if (!Core.draw(S, m[0], unpack(m[1]))) return { error: 'line' };
    }
    return { won: S.over === 'win' };
  }
  function pack(path) { return path.map(function (q) { return '' + q[0] + q[1]; }).join(''); }
  function unpack(s) { var out = []; for (var i = 0; i < s.length; i += 2) out.push([+s[i], +s[i + 1]]); return out; }

  root.FrogDays = { RACE_SECONDS: RACE_SECONDS, TRIES: TRIES, dayOf: dayOf, dayNumber: dayNumber, nextDay: nextDay, race: race, challenge: challenge, challengePond: challengePond, use: use, replay: replay, replayTry: replayTry, pack: pack };
})(typeof window !== 'undefined' ? window : globalThis);
