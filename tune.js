// Sets how much each pond asks for (NEEDS in core.js), so that the player described at person() wins its target share.
// It plays a pond with a goal four times too big (the jars' and fireflies' marks moved to match), sees how far each game gets
// by the end of its moves, takes the size that the right share of games reaches, and checks and corrects it with fresh games.
// Every bonus is a plain number (EXTRA, JOB in core.js), so a bigger goal is a harder pond.
// Usage: node tune.js [games] [from] [to] [rounds] [step]   (ponds counted from 1).
require('./core.js');
const C = globalThis.FrogCore, { play } = require('./player.js');
// Who the goals are for: an ordinary casual player who is still a beginner at first. person(lv) is the skill for player.js on pond
// lv (counted from 0): 80% of a beginner's moves (three to five shapes, any frog) on pond 1, 2% less every pond, none from pond 41.
// Feedback on ponds set for the casual player alone: "I finished pond 6 with 3 moves left and i made some pretty good
// connections. Still too hard for a beginner".
function person(lv) { return -Math.max(0, 0.8 - 0.02 * lv); }
// The share of tries that player should win. Feedback: "Most people are going to play casually", "gradually harder like 1% every
// 5 levels", every tenth pond clearly harder and the last pond of every 25 (tough) hard. 96% on ponds 1 to 9 and 80% on 10, then 93%
// and 1% less every 5 ponds, and 20 points less on ponds 20, 30 and 40.
function target(lv) { return C.LEVELS[lv].tough ? 0.3 : lv < 9 ? 0.96 : lv === 9 ? 0.8 : 0.95 - 0.01 * Math.floor(lv / 5) - (lv % 10 === 9 ? 0.2 : 0); }
function reached(S) { // how much was done, in what size() counts
  const L = C.LEVELS[S.level];
  if (S.eat) { const cols = L.eat.filter(Boolean).length; return cols * Math.min(...L.eat.map((n, c) => (n ? n - S.eat[c] : 1e9))); }
  return L.goal ? S.total - S.left + (S.credit || 0) : S.jar;
}
function fit(lv, games, rounds) {
  const L = C.LEVELS[lv], goal = target(lv), few = L.goal === 'glow' || !!L.many, marks = L.marks, gold = L.gold, BIG = 4;
  let last, need = L.goal === 'glow' ? L.glow : L.many || L.need;
  for (let r = 0; r < rounds; r++) {
    C.size(L, need * BIG); L.marks = marks.map(q => [q[0] / BIG, q[1]]); L.gold = gold.map(q => q / BIG);
    const all = []; last = all;
    for (let i = 0; i < games; i++) all.push(reached(play(lv, 900 + r * 50000 + i * 7919 + lv * 17, undefined, person(lv))));
    all.sort((a, b) => a - b);
    need = Math.max(3, Math.round(all[Math.floor((all.length - 1) * (1 - goal))]));
  }
  L.marks = marks; L.gold = gold;
  // The end of a pond plays a little differently (fewer pads left to wash, one colour left to eat): correct for what the
  // check finds, and keep the best of a few.
  let best = null;
  for (let k = 0; k < 6; k++) {
    C.size(L, need);
    let won = 0, lines = 0, spare = 0;
    for (let i = 0; i < games; i++) { const S = play(lv, 7000 + k * 90000 + i * 7919 + lv * 17, undefined, person(lv)); lines += S.lines; if (S.over === 'win') { won++; spare += S.moves; } }
    const rate = won / games, at = q => last[Math.round((games - 1) * (1 - Math.min(0.99, Math.max(0.01, q))))];
    if (!best || Math.abs(rate - goal) < Math.abs(best.rate - goal)) best = { lv: lv + 1, kind: L.kind || 'plain', limit: L.time ? L.time + 's' : L.moves, need: few ? need : L.need, target: goal, rate: +rate.toFixed(2), lines: +(lines / games).toFixed(1), spare: +(spare / Math.max(1, won)).toFixed(1) };
    if (Math.abs(rate - goal) < 0.012) break;
    need = Math.max(3, Math.round(need * at(goal) / at(rate)));
  }
  return best;
}
module.exports = { target, fit, person };
const N = +process.argv[2] || 100, from = +process.argv[3] || 1, to = +process.argv[4] || C.LEVELS.length, step = +process.argv[6] || 1, only = (process.argv[7] || '').split(',').filter(Boolean).map(Number);
if (require.main === module) for (let lv = from - 1; lv < to; lv += step) if (!only.length || only.includes(lv + 1)) console.log(JSON.stringify(fit(lv, N, +process.argv[5] || 2)));
