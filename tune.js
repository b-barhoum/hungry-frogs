// Sets how much each pond asks for (NEEDS in core.js) so that the ordinary player in player.js wins its target share.
// Usage: node tune.js [games] [from] [to]   (ponds counted from 1). Puzzle ponds work theirs out when they start.
require('./core.js');
const C = globalThis.FrogCore, { play } = require('./player.js');
const TOUGH = [0, 0.55, 0.5, 0.45, 0.4], EASY = [0.96, 0.92, 0.87, 0.82, 0.77]; // by island
// Tries with a Pond Smash in them are left out: a smash nearly always wins, and it should add to the wins, not make
// every other try harder.
// The share of tries an ordinary player should win on pond lv (counted from 0).
function target(lv) { const isle = Math.floor(lv / 10); return C.LEVELS[lv].tough ? TOUGH[isle] : lv < 5 ? 0.98 : EASY[isle]; }
module.exports = { target };
const N = +process.argv[2] || 60, from = +process.argv[3] || 1, to = +process.argv[4] || C.LEVELS.length;
if (require.main === module) for (let lv = from - 1; lv < to; lv++) {
  const L = C.LEVELS[lv], goal = target(lv);
  const run = need => { C.size(L, need); let w = 0, spare = 0, n = 0; for (let i = 0; i < N; i++) { const S = play(lv, 500 + i * 7919 + lv * 17, 0); if (S.smashed) continue; n++; if (S.over === 'win') { w++; spare += S.moves; } } return { rate: w / n, spare: w ? spare / w : 0 }; };
  if (L.puzzle) { const r = run(0); console.log(JSON.stringify({ lv: lv + 1, need: 0, kind: L.kind, rate: r.rate, spare: r.spare })); continue; }
  let lo = L.goal === 'glow' ? 5 : L.need * 0.4, hi = L.goal === 'glow' ? L.glow * 1.3 : L.need * 1.2, best = null; // never more than half as big again as today's: past that an ordinary line hardly shows
  while (hi - lo > (L.goal === 'glow' ? 1 : 20)) {
    const mid = (lo + hi) / 2, r = run(mid);
    if (!best || Math.abs(r.rate - goal) <= Math.abs(best.rate - goal)) best = { need: Math.round(mid), rate: r.rate, spare: r.spare };
    if (r.rate >= goal) lo = mid; else hi = mid;
  }
  console.log(JSON.stringify({ lv: lv + 1, kind: L.kind || 'plain', tough: !!L.tough, target: goal, moves: L.moves, ...best }));
}
