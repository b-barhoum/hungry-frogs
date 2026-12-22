/* Sets the moves and jar for the Daily Challenge ponds by playing them many times.
     node tune-challenge.js [from] [to]      prints one row a pond: [pond, moves, jar]
   Run it again when lines, points or pickups change, and put the rows in challenges.js.
   The player it aims at picks the best line half the time and any good line the other half. It should win about
   one try in ten: very hard, and three tries give a fair chance. A pond nobody ever beat is left out. */
require('./core.js'); require('./daily-level.js');
var C = globalThis.FrogCore, D = globalThis.FrogDays, GAMES = 60, GOAL = 0.1;
function dice(a) { return function () { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
function play(L, rnd, sharp) {
  var S = C.newGame('challenge', L.seed);
  for (var guard = 0; !S.over && guard < 60; guard++) {
    var m = rnd() < sharp ? C.bestMove(S) : null;
    if (!m) {
      var c = S.frogs.map(function (f) { return { f: f.id, path: C.longest(S, f, 600) }; }).filter(function (q) { return q.path.length >= C.MIN; });
      if (!c.length) break;
      m = c[Math.floor(rnd() * c.length)];
      m.path = m.path.slice(0, Math.max(C.MIN, Math.ceil(m.path.length * (0.6 + 0.4 * rnd()))));
    }
    if (!C.draw(S, m.f, m.path)) break;
  }
  return S;
}
function rate(L, sharp, games, salt) {
  var wins = 0, jars = [], jobs = 0;
  for (var g = 0; g < games; g++) { var S = play(L, dice(salt + g * 7919), sharp); if (S.over === 'win') wins++; if (!S.left) jobs++; jars.push(S.jar); }
  return { win: wins / games, jobs: jobs / games, jars: jars.sort(function (a, b) { return a - b; }) };
}
function tune(n) {
  var L = D.use(D.challengePond(n)), best = null, moves, r;
  for (moves = 10; moves <= 16; moves++) { // enough moves that the job alone gets done now and then
    L.moves = moves; L.need = 1e6; r = rate(L, 0.5, 24, 11);
    if (r.jobs >= 0.3) break;
  }
  if (moves > 16) return null;
  var lo = 100, hi = r.jars[r.jars.length - 1] * 2; L.need = r.jars[Math.floor(r.jars.length * 0.6)];
  for (var i = 0; i < 6; i++) {
    r = rate(L, 0.5, GAMES, 101);
    if (r.win > 0 && (!best || Math.abs(r.win - GOAL) < Math.abs(best.win - GOAL))) best = { need: L.need, win: r.win };
    if (Math.abs(r.win - GOAL) <= 0.034) break;
    if (r.win > GOAL) lo = L.need; else hi = L.need;
    L.need = Math.round((lo + hi) / 10) * 5;
  }
  return best && best.win >= 0.04 && best.win <= 0.2 ? { row: [n, moves, best.need], win: best.win } : null;
}
if (require.main === module) {
  var from = +process.argv[2] || 0, to = +process.argv[3] || 9;
  for (var n = from; n <= to; n++) { var t = tune(n); if (t) console.log(JSON.stringify(t.row) + ', // ' + Math.round(t.win * 100) + '%'); else console.error('skipped', n); }
}
module.exports = { play: play, rate: rate };
