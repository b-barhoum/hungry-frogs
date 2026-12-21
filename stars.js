// Works out the points for one, two and three stars on each pond by auto-playing it.
// A mixed player: the best line half the time, otherwise any frog's line, not always to its end.
// Usage: node stars.js [games] [from] [to]   (ponds counted from 1). Prints a POINTS list for core.js.
require('./core.js');
const C = globalThis.FrogCore;
const N = +process.argv[2] || 40, from = +process.argv[3] || 1, to = +process.argv[4] || C.LEVELS.length;
function rand(b) { b.s = (b.s * 1664525 + 1013904223) >>> 0; return b.s / 4294967296; }
function choose(S, box) {
  if (rand(box) < 0.5) return C.bestMove(S);
  const have = S.frogs.map(f => ({ f: f.id, path: C.longest(S, f, 600) })).filter(m => m.path.length >= C.MIN);
  if (!have.length) return null;
  const m = have[Math.floor(rand(box) * have.length)];
  m.path = m.path.slice(0, C.MIN + Math.floor(rand(box) * (m.path.length - C.MIN + 1)));
  return m;
}
const pct = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) * p)]; };
const out = [];
for (let lv = from - 1; lv < to; lv++) {
  const wins = [];
  for (let i = 0; i < N; i++) {
    const S = C.newGame(lv, 3000 + i * 7919 + lv * 131), box = { s: (i * 2654435761) >>> 0 };
    while (!S.over) { const m = choose(S, box); if (!m) break; C.draw(S, m.f, m.path); }
    if (S.over === 'win') { C.feast(S); wins.push(S.score); }
  }
  const r = x => Math.max(100, Math.round(x / 100) * 100);
  const p = wins.length ? [r(pct(wins, 0.15)), r(pct(wins, 0.45)), r(pct(wins, 0.75))] : [0, 0, 0];
  if (p[1] <= p[0]) p[1] = p[0] + 100; if (p[2] <= p[1]) p[2] = p[1] + 100;
  out.push(p);
  console.error('pond', lv + 1, 'wins', wins.length + '/' + N, 'points', p.join('/'));
}
console.log(JSON.stringify(out));
