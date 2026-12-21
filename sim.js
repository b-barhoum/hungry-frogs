// Auto-plays every level many times to check that it can be won and how hard it is.
// Usage: node sim.js [games per level]
require('./core.js');
const C = globalThis.FrogCore;
const N = +process.argv[2] || 600;

function rand(seedBox) { seedBox.s = (seedBox.s * 1664525 + 1013904223) >>> 0; return seedBox.s / 4294967296; }

// A keen player draws the best line on the pond. A casual one does that seven times
// in ten; otherwise any frog's line, and not always to its end.
function choose(S, box, style) {
  if (style === 'keen' || rand(box) < 0.7) return C.bestMove(S);
  const have = S.frogs.map(f => ({ f: f.id, path: C.longest(S, f, 600) })).filter(m => m.path.length >= C.MIN);
  if (!have.length) return null;
  const m = have[Math.floor(rand(box) * have.length)];
  m.path = m.path.slice(0, C.MIN + Math.floor(rand(box) * (m.path.length - C.MIN + 1)));
  return m;
}
function play(level, seed, style) {
  const S = C.newGame(level, seed), box = { s: seed ^ 0x9e3779b9 };
  let powers = 0, frenzies = 0, ripples = 0, lens = 0, n = 0;
  while (!S.over) {
    const m = choose(S, box, style);
    const ev = C.draw(S, m.f, m.path);
    lens += m.path.length; n++;
    powers += ev.filter(e => e.e === 'power').length; frenzies += ev.filter(e => e.e === 'frenzy' && e.start).length;
    ripples += ev.filter(e => e.e === 'ripple' || e.e === 'shuffle').length;
  }
  const used = C.LEVELS[level].moves - S.moves;
  return { win: S.over === 'win', spare: S.moves, jar: S.jar, used, crowns: S.crowns, powers, frenzies, ripples, len: lens / n };
}

function pct(a, p) { const s = a.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) * p)]; }
const avg = (R, k) => (R.reduce((a, r) => a + r[k], 0) / R.length);

for (let lv = 0; lv < C.LEVELS.length; lv++) {
  const L = C.LEVELS[lv];
  const row = [String(lv + 1).padStart(2), ('need ' + L.need + ' in ' + L.moves).padEnd(15)];
  for (const style of ['keen', 'casual']) {
    const R = [];
    for (let i = 0; i < N; i++) R.push(play(lv, 1000 + i * 7919 + lv * 31, style));
    const wins = R.filter(r => r.win);
    const perMove = R.reduce((a, r) => a + r.jar / r.used, 0) / R.length;
    const s2 = wins.filter(r => r.spare >= L.stars[0]).length, s3 = wins.filter(r => r.spare >= L.stars[1]).length;
    row.push(style + ' win ' + (100 * wins.length / N).toFixed(0).padStart(3) + '%  ' + perMove.toFixed(1) + '/move  line ' + avg(R, 'len').toFixed(1) + '  spare p25/50/75 ' +
      (wins.length ? [pct(wins.map(r => r.spare), .25), pct(wins.map(r => r.spare), .5), pct(wins.map(r => r.spare), .75)].join('/') : '-') +
      '  2*' + (100 * s2 / N).toFixed(0) + '% 3*' + (100 * s3 / N).toFixed(0) + '%  feast ' +
      (100 * wins.filter(r => r.crowns >= 3).length / Math.max(1, wins.length)).toFixed(0) + '%  powers ' + avg(R, 'powers').toFixed(1) + '  frenzy ' + avg(R, 'frenzies').toFixed(2) + '  ripples ' + avg(R, 'ripples').toFixed(2));
  }
  console.log(row.join(' | '));
}
