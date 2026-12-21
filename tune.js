// Sets each level's jar size from auto-played games. Prints the values to put into core.js.
// Usage: node tune.js [games per level]
require('./core.js');
const C = globalThis.FrogCore;
const N = +process.argv[2] || 400;
const target = [0.97, 0.96, 0.95, 0.94, 0.93, 0.92, 0.9, 0.88, 0.86, 0.84]; // share of casual games that should win
const CASUAL = 0.7; // a casual player draws the best line this often, and some shorter line the rest of the time
function rand(b) { b.s = (b.s * 1664525 + 1013904223) >>> 0; return b.s / 4294967296; }
function choose(S, box, style) {
  if (style === 'keen' || rand(box) < CASUAL) return C.bestMove(S);
  const have = S.frogs.map(f => ({ f: f.id, path: C.longest(S, f, 600) })).filter(m => m.path.length >= C.MIN);
  if (!have.length) return null;
  const m = have[Math.floor(rand(box) * have.length)];
  m.path = m.path.slice(0, C.MIN + Math.floor(rand(box) * (m.path.length - C.MIN + 1)));
  return m;
}
function total(lv, seed, style, need, moves) { // shapes caught in the level's moves if the jar never filled
  const S = C.newGame(lv, seed), box = { s: seed ^ 0x9e3779b9 };
  S.need = need; S.moves = moves; let hit = -1;
  while (S.moves > 0) {
    S.over = null;
    const m = choose(S, box, style);
    if (!m) break;
    C.draw(S, m.f, m.path);
    if (hit < 0 && S.jar >= need) hit = moves - S.moves; // moves used when the jar filled
  }
  return { jar: S.jar, hit };
}
const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
const from = +process.argv[3] || 0, to = Math.min(C.LEVELS.length, +process.argv[4] || C.LEVELS.length);
for (let lv = 10; lv < 50; lv++) target[lv] = 0.92 - 0.2 * (lv - 10) / 39; // the later ponds ask for more
for (let lv = from; lv < to; lv++) {
  const L = C.LEVELS[lv]; let need = L.need;
  for (let pass = 0; pass < 3; pass++) {
    const T = []; for (let i = 0; i < N; i++) T.push(total(lv, 500 + i * 7919 + lv * 17, 'casual', need, L.moves).jar);
    need = Math.round(pct(T, 1 - target[lv]));
  }
  const K = []; for (let i = 0; i < N; i++) { const r = total(lv, 900 + i * 104729 + lv, 'keen', need, L.moves); if (r.hit > 0) K.push(L.moves - r.hit); }
  const Cc = []; for (let i = 0; i < N; i++) { const r = total(lv, 300 + i * 15485863 + lv, 'casual', need, L.moves); if (r.hit > 0) Cc.push(L.moves - r.hit); }
  console.log(`L${lv + 1} need ${need} moves ${L.moves} | keen win ${(100 * K.length / N).toFixed(0)}% spare p30/p50/p75 ${pct(K, .3)}/${pct(K, .5)}/${pct(K, .75)} | casual win ${(100 * Cc.length / N).toFixed(0)}% spare p50/p75 ${pct(Cc, .5)}/${pct(Cc, .75)}`);
}
