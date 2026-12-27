// Works out the points for one, two and three stars on each pond by auto-playing it.
// The casual player the goals are set for (person in tune.js). A win early enough gets its three stars anyway (feast in core.js).
// Usage: node stars.js [games] [from] [to]   (ponds counted from 1). Prints a POINTS list for core.js.
require('./core.js');
const C = globalThis.FrogCore, { play } = require('./player.js'), { person } = require('./tune.js');
const N = +process.argv[2] || 40, from = +process.argv[3] || 1, to = +process.argv[4] || C.LEVELS.length;
const pct = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) * p)]; };
const out = [];
for (let lv = from - 1; lv < to; lv++) {
  const wins = []; C.LEVELS[lv].points = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    const S = play(lv, 3000 + i * 7919 + lv * 131, undefined, person(lv));
    if (S.over === 'win') { C.feast(S); wins.push(S.score); }
  }
  const r = x => Math.max(100, Math.round(x * 0.85 / 100) * 100);
  const p = wins.length ? [r(pct(wins, 0.04)), r(pct(wins, 0.2)), r(pct(wins, 0.45))] : [0, 0, 0];
  if (p[1] <= p[0]) p[1] = p[0] + 100; if (p[2] <= p[1]) p[2] = p[1] + 100;
  out.push(p);
  console.error('pond', lv + 1, 'wins', wins.length + '/' + N, 'points', p.join('/'));
}
console.log(JSON.stringify(out));
