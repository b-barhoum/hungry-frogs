// Finds other layouts of each pond that are as hard as its own (LAYOUTS in core.js), by auto-playing them.
// Usage: node layouts.js [keep] [from] [to]   (ponds counted from 1). Prints one row a pond.
// A layout is tried on 60 games, and one that looks right on 140 more; it stays if its share of wins is within
// NEAR of the pond's target, the same targets as tune.js (or of what the pond's own layout gives, where that is easier).
require('./core.js');
const C = globalThis.FrogCore, { play } = require('./player.js'), { target } = require('./tune.js');
const KEEP = +process.argv[2] || 7, from = +process.argv[3] || 2, to = +process.argv[4] || C.LEVELS.length, NEAR = 0.07;
for (let lv = from - 1; lv < to; lv++) {
  const L = C.LEVELS[lv]; if (L.puzzle) continue;
  let own = 0, of = 0; for (let i = 0; i < 200; i++) { const S = play(lv, 500 + i * 7919 + lv * 17, 0); if (!S.smashed) { of++; if (S.over === 'win') own++; } }
  const goal = Math.max(target(lv), own / of), kept = [], rates = [];
  for (let t = 1; t <= 60 && kept.length < KEEP; t++) {
    const n = lv * 1000 + t; let w = 0, c = 0;
    const run = (a, b) => { for (let i = a; i < b; i++) { const S = play(lv, 77000 + i * 7919 + lv * 17, n); if (!S.smashed) { c++; if (S.over === 'win') w++; } } };
    run(0, 60); if (Math.abs(w / c - goal) > NEAR + 0.05) continue;
    run(60, 200); if (Math.abs(w / c - goal) > NEAR) continue;
    kept.push(n); rates.push(Math.round(100 * w / c));
  }
  console.log(JSON.stringify([lv + 1, kept]) + ', // goal ' + Math.round(goal * 100) + '%, got ' + rates.join(' '));
}
