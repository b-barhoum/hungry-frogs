/* Picture files for the game. Every entry is a path to an image, relative to
   index.html, for example 'assets/king-idle.webp'. Leave an entry as '' and the
   game draws that thing itself, so pictures can be swapped one at a time.
   Use PNG or WebP with a see-through background, square, trimmed close to the
   art, about 384 pixels for frogs and 256 for everything else.

   Frogs are listed by colour: 0 green (the Chef), 1 yellow (the Rockstar),
   2 red (the King), 3 blue (the Explorer). Poses: idle on the pad, jump in
   the air, eat with the mouth open, power for the moment before a big
   collection, celebrate at the finish. A missing pose falls back to idle.

   A frog pose can also be [path, size]. Size is the picture's height in pads;
   poses with effects around the frog need more room than a plain standing frog. */
window.FROG_ASSETS = {
  frogs: [
    { idle: 'assets/chef-idle.webp', jump: '', eat: ['assets/chef-eat.webp', 1.3], power: ['assets/chef-power.webp', 1.3], celebrate: ['assets/chef-power.webp', 1.3] },
    { idle: 'assets/rockstar-idle.webp', jump: '', eat: '', power: ['assets/rockstar-power.webp', 1.4], celebrate: ['assets/rockstar-celebrate.webp', 1.3] },
    { idle: 'assets/king-idle.webp', jump: '', eat: '', power: ['assets/king-power.webp', 1.25], celebrate: ['assets/king-power.webp', 1.25] },
    { idle: 'assets/explorer-idle.webp', jump: ['assets/explorer-jump.webp', 1.3], eat: '', power: ['assets/explorer-power.webp', 1.5], celebrate: ['assets/explorer-jump.webp', 1.3] }
  ],
  bugSize: 0.64,              // bugs drawn at this share of their old size, so the frogs stand out
  tokens: true,               // true: plain flat shapes (leaf, star, circle, drop) stand in for the bug pictures below
  tokenSize: 0.56,            // how much of its pad a token covers
  tokenPics: ['assets/token-green.webp', 'assets/token-yellow.webp', 'assets/token-red.webp', 'assets/token-blue.webp'], // pictures for the tokens: clover, star, gem, drop. Leave one as '' for the flat shape
  tokenPicSize: 0.7,          // how much of its pad a token picture covers
  padSize: 0.92,              // and the pads a touch smaller, so water shows between them
  frogSize: 1.27,             // height of a plain pose, in pads
  bugs: ['assets/bug-green.webp', 'assets/bug-yellow.webp', 'assets/bug-red.webp', 'assets/bug-blue.webp'],
  goldBug: 'assets/firefly-gold.webp',   // the golden firefly
  items: { paint: 'assets/item-paint.webp', star: 'assets/item-star.webp', fly: 'assets/item-dragonfly.webp',
    bomb: 'assets/item-bomb.webp',       // the bomb beetle a trail of five leaves behind (a stand-in made from the red beetle)
    rainbow: 'assets/item-rainbow.webp' }, // the rainbow bug a trail of eight leaves behind (a stand-in made from the green beetle)
  pad: 'assets/pad-soft.webp',           // a paler copy of the lily pad, so the bugs stand out on it
  lotus: 'assets/lotus.webp',            // the pad in bloom
  rock: 'assets/rock.webp',
  splash: 'assets/splash.webp',          // water burst for landings, Splash and Pond Smash
  day: 'assets/bg-day.jpg',              // pond backgrounds, upright, about 720 by 1280
  night: 'assets/bg-night.jpg',
  jar: 'assets/jar.webp',
  star: 'assets/star.webp',
  logo: 'assets/logo.webp',
  marker: 'assets/king-sit.webp',        // the frog that travels the river map
  // The river map. Ponds sit on its tree stumps, listed here from the first pond
  // to the last as [across, down] shares of the picture. The picture repeats for more ponds.
  map: 'assets/map.webp',
  mapShape: 720 / 1307,
  mapStops: [[0.388, 0.785], [0.285, 0.553], [0.786, 0.583], [0.754, 0.295], [0.285, 0.187]]
};
