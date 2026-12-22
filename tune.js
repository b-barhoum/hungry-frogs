// Sets how much each pond asks for (NEEDS in core.js) so that the ordinary player in player.js wins its target share.
// Usage: node tune.js [games] [from] [to]   (ponds counted from 1). Puzzle ponds work theirs out when they start.
require('./core.js');
const C = globalThis.FrogCore, { play } = require('./player.js');
const N = +process.argv[2] || 60, from = +process.argv[3] || 1, to = +process.argv[4] || C.LEVELS.length;
const TOUGH = [0, 0.55, 0.5, 0.45, 0.4], EASY = [0.95, 0.88, 0.82, 0.76, 0.7]; // by island
for (let lv = from - 1; lv < to; lv++) {
  const L = C.LEVELS[lv], isle = Math.floor(lv / 10), target = L.tough ? TOUGH[isle] : lv < 5 ? 0.98 : EASY[isle];
  const run = need => { C.size(L, need); let w = 0, spare = 0; for (let i = 0; i < N; i++) { const S = play(lv, 500 + i * 7919 + lv * 17); if (S.over === 'win') { w++; spare += S.moves; } } return { rate: w / N, spare: w ? spare / w : 0 }; };
  if (L.puzzle) { const r = run(0); console.log(JSON.stringify({ lv: lv + 1, need: 0, kind: L.kind, rate: r.rate, spare: r.spare })); continue; }
  let lo = L.goal === 'glow' ? 2 : 20, hi = L.goal === 'glow' ? 30 : 1200, best = null;
  while (hi - lo > (L.goal === 'glow' ? 1 : 12)) {
    const mid = (lo + hi) / 2, r = run(mid);
    if (!best || Math.abs(r.rate - target) <= Math.abs(best.rate - target)) best = { need: Math.round(mid), rate: r.rate, spare: r.spare };
    if (r.rate >= target) lo = mid; else hi = mid;
  }
  console.log(JSON.stringify({ lv: lv + 1, kind: L.kind || 'plain', tough: !!L.tough, target, moves: L.moves, ...best }));
}
