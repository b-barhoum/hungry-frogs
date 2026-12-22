// Picks a start (seed) and a jar for each puzzle pond: no single line may fill it, and the ordinary player
// in player.js, who doesn't plan ahead, should win its target share. Usage: node puzzles.js [seeds to try]
require('./core.js');
const C = globalThis.FrogCore, { play } = require('./player.js');
const TRY = +process.argv[2] || 30, TARGET = { 10: 0.6, 20: 0.5, 30: 0.45, 40: 0.4, 50: 0.35 };
for (const pond of Object.keys(TARGET).map(Number)) {
  const lv = pond - 1, L = C.LEVELS[lv], seed0 = L.seed, found = [];
  for (let k = 0; k < TRY; k++) {
    L.seed = seed0 + k * 977; L.need = 5000;
    const S0 = C.newGame(lv, 1); let one = 0;
    for (const f of S0.frogs) { const p = C.longest(S0, f, 3000); for (let n = C.MIN; n <= p.length; n++) { const S = C.newGame(lv, 1); C.draw(S, f.id, p.slice(0, n)); one = Math.max(one, S.jar); } }
    const T = []; for (let i = 0; i < 80; i++) T.push(play(lv, i * 7919 + 3).jar);
    T.sort((a, b) => b - a);
    const need = Math.floor(T[Math.floor(80 * TARGET[pond])] / 5) * 5, top = T[0];
    found.push({ pond, seed: L.seed, need, one, top, rate: T.filter(v => v >= need).length / 80, fit: need / Math.max(one, 1) - Math.max(0, need / top - 0.8) * 3 - Math.max(0, 90 - need) / 90 });
  }
  L.seed = seed0; found.sort((a, b) => b.fit - a.fit); console.log(found.slice(0, 3).map(f => JSON.stringify(f)).join('\n'));
}
