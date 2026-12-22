// The auto-player that sets the game's difficulty: an ordinary person, not an expert.
// Three moves in ten are the best on the pond, three go for the job or a meeting with another frog,
// and the rest are any frog's line, often stopping short.
const C = globalThis.FrogCore;
function rand(b) { b.s = (b.s * 1664525 + 1013904223) >>> 0; return b.s / 4294967296; }
function choose(S, box) {
  const dice = rand(box);
  if (dice < 0.3) return C.bestMove(S);
  const have = S.frogs.map(f => ({ f: f.id, c: f.c, path: C.longest(S, f, 500) })).filter(m => m.path.length >= C.MIN);
  if (!have.length) return null;
  if (dice < 0.6) {
    const eat = S.eat ? have.filter(m => S.eat[m.c] > 0) : [], pool = eat.length ? eat : have;
    const m = pool.reduce((a, b) => (b.path.length > a.path.length ? b : a));
    if (S.eat && eat.length) return m;
    for (const o of pool) for (let n = o.path.length; n >= C.MIN; n--) if (C.meets(S, o.f, o.path.slice(0, n))) return { f: o.f, path: o.path.slice(0, n) };
    return m;
  }
  const m = have[Math.floor(rand(box) * have.length)], least = Math.max(C.MIN, Math.ceil(m.path.length * 0.5));
  m.path = m.path.slice(0, least + Math.floor(rand(box) * (m.path.length - least + 1)));
  return m;
}
function play(lv, seed) { // one whole game; returns the finished state
  const S = C.newGame(lv, seed), box = { s: (seed * 2654435761) >>> 0 };
  while (!S.over) { const m = choose(S, box); if (!m) break; C.draw(S, m.f, m.path); }
  return S;
}
module.exports = { play };
