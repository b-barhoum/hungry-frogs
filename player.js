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
// One whole game; returns the finished state. layout: see newGame. On a timed pond the clock runs: a line costs 2.5 to 5
// seconds of looking, the time to draw it and the time the shapes take to land; a Pond Smash holds the clock.
// quick: the share of lines on a moves pond that start fast enough for the quick streak (0 unless asked).
function play(lv, seed, layout, quick) {
  const S = C.newGame(lv, seed, layout), box = { s: (seed * 2654435761) >>> 0 }, L = C.LEVELS[lv];
  let t = L.daily ? 0 : L.time || 0; S.clock = 0; S.lines = 0;
  if (t) S.moves = 999;
  while (!S.over) {
    const m = choose(S, box); if (!m) break;
    const ev = C.draw(S, m.f, m.path, quick ? rand(box) < quick : false); S.lines++;
    if (ev.some(e => e.e === 'smash')) S.smashed = true;
    const spent = 2.5 + 2.5 * rand(box) + 0.55 + 0.07 * m.path.length; S.clock += spent;
    if (t) { t += 5 * ev.reduce((n, e) => n + (e.e === 'moves' ? 1 : e.e === 'gather' ? e.items.filter(q => q.k === 'moves').length : 0), 0) - spent; if (t <= 0 && !S.over) S.over = 'lose'; }
  }
  if (t) S.moves = Math.max(0, Math.floor(t / 5)); // what is left of the clock, as the finish counts it
  return S;
}
module.exports = { play };
