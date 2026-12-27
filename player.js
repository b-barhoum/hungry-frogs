// The auto-player that sets the game's difficulty. Version 38: a keen player, since good players found ponds easy that the old one
// often lost. Its keen share of the moves (0.7 from pond 25 on) are the best it can see: it tries every frog's long line, shorter ones that end somewhere
// useful, and lines that go out of their way through as many pickups as they can, and takes the one that does most for the
// goal. The other moves are an ordinary person's: a frog's long line, for the job if there is one, often stopping short.
// How keen grows along the map: friends who have just started draw almost any line, and nobody is still that new on pond 30.
const C = globalThis.FrogCore, keen = lv => (lv < 5 ? 0 : lv < 10 ? 0.35 : lv < 24 ? 0.6 : 0.7);
function rand(b) { b.s = (b.s * 1664525 + 1013904223) >>> 0; return b.s / 4294967296; }
// The line of this frog that takes the most pickups, and is the longest of those.
function treats(S, f) {
  if (!S.grid.some(g => g && g.t === 'item')) return null;
  const seen = {}, cur = []; let best = null, bestV = 0, left = 1500;
  (function go(x, y, items) {
    const v = items * 6 + cur.length;
    if (items && cur.length >= C.MIN && v > bestV) { bestV = v; best = cur.slice(); }
    for (let d = 0; d < 8 && left > 0; d++) {
      const nx = x + [1, -1, 0, 0, 1, 1, -1, -1][d], ny = y + [0, 0, 1, -1, 1, -1, 1, -1][d], k = ny * S.w + nx;
      if (nx < 0 || ny < 0 || nx >= S.w || ny >= S.h || seen[k]) continue;
      const g = C.at(S, nx, ny); if (!g || !C.food(f, g)) continue;
      left--; seen[k] = 1; cur.push([nx, ny]); go(nx, ny, items + (g.t === 'item' ? 1 : 0)); cur.pop(); seen[k] = 0;
    }
  })(f.x, f.y, 0);
  return best && C.lineOk(S, f, best) ? best : null;
}
function worth(S, f, path, top) { // what the line does for the goal, and a little for frogs and pickups made ready
  const T = JSON.parse(JSON.stringify(S)); T.quiet = true; T.topHint = top;
  const j = T.jar, l = T.left, m = T.moves, per = S.eat ? 0 : S.need / Math.max(1, S.total || 1);
  if (!C.draw(T, f.id, path)) return -1e9;
  if (T.over === 'win') return 1e6;
  return (S.eat ? l - T.left : S.solo || S.goal === 'glow' ? (l - T.left) * per * 0.7 + (T.jar - j) * 0.3 : T.jar - j) + (T.moves - m + 1) * 6 * (S.solo || S.goal === 'glow' ? 2 : 1) + path.length * 0.2;
}
function sharp(S) {
  let best = null, bestV = -1e9;
  S.frogs.forEach(f => {
    const long = C.longest(S, f, 1500); if (long.length < C.MIN) return;
    const tries = [long], t = treats(S, f); if (t) tries.push(t);
    for (let n = long.length - 1; n >= C.MIN && n > long.length - (S.left && !S.eat ? 6 : 3); n--) tries.push(long.slice(0, n));
    tries.forEach(p => { const v = worth(S, f, p, long.length); if (v > bestV) { bestV = v; best = { f: f.id, path: p }; } });
  });
  return best;
}
// skill: the share of keen moves. Below 0 it is the share of a beginner's moves instead, and the rest are an ordinary person's.
function choose(S, box, skill) {
  if (rand(box) < (skill === undefined ? keen(S.level) : skill)) return sharp(S);
  const have = S.frogs.map(f => ({ f: f.id, c: f.c, path: C.longest(S, f, 500) })).filter(m => m.path.length >= C.MIN);
  if (!have.length) return null;
  const eat = S.eat ? have.filter(m => S.eat[m.c] > 0) : [], pool = eat.length ? eat : have;
  if (skill < 0 && rand(box) < -skill) { // a beginner: any frog, and the first few shapes they see
    const b = have[Math.floor(rand(box) * have.length)], n = C.MIN + Math.floor(3 * rand(box) * rand(box) + (rand(box) < 0.15 ? 3 : 0));
    b.path = b.path.slice(0, Math.max(C.MIN, Math.min(n, b.path.length))); return b;
  }
  if (rand(box) < 0.5) return pool.reduce((a, b) => (b.path.length > a.path.length ? b : a));
  const m = pool[Math.floor(rand(box) * pool.length)], least = Math.max(C.MIN, Math.ceil(m.path.length * 0.5));
  m.path = m.path.slice(0, least + Math.floor(rand(box) * (m.path.length - least + 1)));
  return m;
}
// One whole game; returns the finished state. layout: see newGame. On a timed pond the clock runs: a line costs 2.5 to 5
// seconds of looking, the time to draw it and the time the shapes take to land; a Pond Smash holds the clock.
// Without a clock, four lines in ten start fast enough for the quick streak.
function play(lv, seed, layout, skill) {
  const S = C.newGame(lv, seed, layout), box = { s: (seed * 2654435761) >>> 0 }, L = C.LEVELS[lv];
  let t = L.daily ? 0 : L.time || 0; S.clock = 0; S.lines = 0;
  if (t) S.moves = 999;
  while (!S.over) {
    const m = choose(S, box, skill); if (!m) break;
    const ev = C.draw(S, m.f, m.path, !t && !L.daily && rand(box) < 0.4); S.lines++;
    if (ev.some(e => e.e === 'smash')) S.smashed = true;
    const spent = 2.5 + 2.5 * rand(box) + 0.55 + 0.07 * m.path.length; S.clock += spent;
    if (t) { t += 5 * ev.reduce((n, e) => n + (e.e === 'moves' ? 1 : e.e === 'gather' ? e.items.filter(q => q.k === 'moves').length : 0), 0) - spent; if (t <= 0 && !S.over) S.over = 'lose'; }
  }
  if (t) S.moves = Math.max(0, Math.floor(t / 5)); // what is left of the clock, as the finish counts it
  return S;
}
module.exports = { play, choose, sharp, keen };
