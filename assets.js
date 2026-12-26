/* Picture files for the game. Every entry is a path to an image, relative to
   index.html, for example 'assets/king-idle.webp'. Leave an entry as '' and the
   game draws that thing itself, so pictures can be swapped one at a time.
   Use PNG or WebP with a see-through background, square, trimmed close to the
   art, about 384 pixels for frogs and 256 for everything else.

   Frogs are listed by colour: 0 green (the Chef), 1 yellow (the Rockstar),
   2 red (the King), 3 blue (the Explorer). Poses: idle on the pad, jump in
   the air, eat with the mouth open, power for the moment before a big
   collection, celebrate at the finish, fight for the face-off, five for the high
   five (facing right, the palm 0.84 across and 0.20 down). A missing pose falls back to idle.

   A frog pose can also be [path, size]. Size is the picture's height in pads;
   poses with effects around the frog need more room than a plain standing frog. */
window.FROG_ASSETS = {
  frogs: [
    { idle: 'assets/chef-idle.webp', jump: '', eat: ['assets/chef-eat.webp', 1.3], power: ['assets/chef-power.webp', 1.3], celebrate: ['assets/chef-power.webp', 1.3], fight: ['assets/chef-fight.webp', 1.65], five: ['assets/chef-five.webp', 1.75] },
    { idle: 'assets/rockstar-idle.webp', jump: '', eat: '', power: ['assets/rockstar-power.webp', 1.4], celebrate: ['assets/rockstar-celebrate.webp', 1.3], fight: ['assets/rockstar-fight.webp', 1.65], five: ['assets/rockstar-five.webp', 1.75] },
    { idle: 'assets/king-idle.webp', jump: '', eat: '', power: ['assets/king-power.webp', 1.25], celebrate: ['assets/king-power.webp', 1.25], fight: ['assets/king-fight.webp', 1.65], five: ['assets/king-five.webp', 1.75] },
    { idle: 'assets/explorer-idle.webp', jump: ['assets/explorer-jump.webp', 1.3], eat: '', power: ['assets/explorer-power.webp', 1.5], celebrate: ['assets/explorer-jump.webp', 1.3], fight: ['assets/explorer-fight.webp', 1.65], five: ['assets/explorer-five.webp', 1.75] }
  ],
  bugSize: 0.64,              // bugs drawn at this share of their old size, so the frogs stand out
  tokens: true,               // true: plain flat shapes (leaf, star, circle, drop) stand in for the bug pictures below
  tokenSize: 0.56,            // how much of its pad a token covers
  tokenPics: ['assets/token-green.webp', 'assets/token-yellow.webp', 'assets/token-red.webp', 'assets/token-blue.webp'], // pictures for the tokens: clover, star, gem, drop. Leave one as '' for the flat shape
  tokenPicSize: 0.7,          // how much of its pad a token picture covers
  padSize: 0.92,              // and the pads a touch smaller, so water shows between them
  fightCloud: 'assets/fight-cloud.webp', // three frogs brawling
  mud: 'assets/mud-patch.webp', ice: 'assets/ice-block.webp', baby: 'assets/baby-frog.webp', bud: 'assets/lotus-bud.webp', // pieces of the special ponds
  frogSize: 1.27,             // height of a plain pose, in pads
  bugs: ['assets/bug-green.webp', 'assets/bug-yellow.webp', 'assets/bug-red.webp', 'assets/bug-blue.webp'],
  goldBug: 'assets/firefly-gold.webp',   // the golden firefly
  items: { paint: 'assets/item-paint.webp', star: 'assets/item-star.webp', fly: 'assets/item-dragonfly.webp', moves: 'assets/item-moves.webp', // moves: the lucky bubble
    bomb: 'assets/item-bomb.webp',       // the bomb beetle a trail of five leaves behind
    rainbow: 'assets/item-rainbow.webp' }, // the rainbow bug a trail of eight leaves behind
  pad: 'assets/pad-soft.webp',           // a paler copy of the lily pad, so the bugs stand out on it
  lotus: 'assets/lotus.webp',            // the pad in bloom
  rock: 'assets/rock.webp',
  sun: 'assets/sunflower.webp', sunBud: 'assets/sunflower-bud.webp', crown: 'assets/crown.webp', // the twists
  splash: 'assets/splash.webp',          // water burst for landings, Splash and Pond Smash
  day: 'assets/bg-day.jpg',              // pond backgrounds, upright, about 720 by 1280
  night: 'assets/bg-night2.jpg',
  jar: 'assets/jar.webp',
  star: 'assets/star.webp',
  logo: 'assets/logo.webp',
  marker: 'assets/king-sit.webp',        // the frog that travels the river map
  // The river map. Ponds sit on its tree stumps, listed here from the first pond
  // to the last as [across, down] shares of the picture. The picture repeats for more ponds.
  map: 'assets/map.webp',
  mapShape: 720 / 1307,
  mapStops: [[0.388, 0.785], [0.285, 0.553], [0.786, 0.583], [0.754, 0.295], [0.285, 0.187]],
  // The pond behind the board, one look for every 25 ponds, in the same order as the islands. dusk: how much it is darkened under the shapes, 0 to 1.
  ponds: [
    { pic: 'assets/bg-day.jpg', dusk: 0.1 },    // flower pond
    { pic: 'assets/bg-pond-2.jpg', dusk: 0.1 }, // marsh
    { pic: 'assets/bg-pond-3.jpg', dusk: 0.16 }, // frost
    { pic: 'assets/bg-pond-4.jpg', dusk: 0.2 }, // lotus garden at night
    { pic: 'assets/bg-pond-5.jpg', dusk: 0.1 }  // temple
  ],
  // The painted islands, one look for every 25 ponds. small: a shorter one for the last five of them.
  // From the first pond up. Each: picture (cut out), width / height, and its stones
  // as [across, down] shares of the picture, first pond first.
  islands: [
    { pic: 'assets/island-1.webp', shape: 1152 / 2048, stones: true,
      stops: [[0.550, 0.807], [0.426, 0.735], [0.530, 0.643], [0.596, 0.554], [0.447, 0.473], [0.569, 0.386], [0.408, 0.325], [0.520, 0.251], [0.626, 0.166], [0.520, 0.089]],
      small: { pic: 'assets/island-1-short.webp', shape: 1152 / 1245, stones: true, stops: [[0.540, 0.683], [0.416, 0.564], [0.520, 0.413], [0.626, 0.273], [0.520, 0.146]] } },
    { pic: 'assets/island-2.webp', shape: 1152 / 2048, stones: true, // muddy swamp
      stops: [[0.553, 0.807], [0.430, 0.735], [0.532, 0.643], [0.598, 0.553], [0.448, 0.473], [0.572, 0.386], [0.412, 0.325], [0.524, 0.250], [0.628, 0.165], [0.522, 0.089]],
      small: { pic: 'assets/island-2-short.webp', shape: 1152 / 1243, stones: true, stops: [[0.545, 0.682], [0.422, 0.563], [0.524, 0.412], [0.628, 0.272], [0.522, 0.147]] } },
    { pic: 'assets/island-3.webp', shape: 1152 / 2048, stones: true, // frozen pond
      stops: [[0.552, 0.808], [0.429, 0.735], [0.529, 0.645], [0.598, 0.555], [0.449, 0.474], [0.575, 0.390], [0.412, 0.326], [0.522, 0.254], [0.633, 0.167], [0.522, 0.090]],
      small: { pic: 'assets/island-3-short.webp', shape: 1152 / 1247, stones: true, stops: [[0.545, 0.685], [0.422, 0.565], [0.522, 0.417], [0.633, 0.274], [0.522, 0.148]] } },
    { pic: 'assets/island-4.webp', shape: 1152 / 2048, stones: true, // lotus garden at night
      stops: [[0.552, 0.807], [0.429, 0.734], [0.532, 0.643], [0.597, 0.553], [0.448, 0.473], [0.571, 0.387], [0.413, 0.325], [0.521, 0.252], [0.628, 0.166], [0.521, 0.089]],
      small: { pic: 'assets/island-4-short.webp', shape: 1152 / 1247, stones: true, stops: [[0.541, 0.683], [0.418, 0.563], [0.521, 0.414], [0.628, 0.273], [0.521, 0.146]] } },
    { pic: 'assets/island-5.webp', shape: 1152 / 2048, stones: true, // the frog king's temple
      stops: [[0.559, 0.814], [0.431, 0.743], [0.535, 0.660], [0.596, 0.568], [0.459, 0.501], [0.568, 0.404], [0.427, 0.343], [0.543, 0.271], [0.656, 0.186], [0.541, 0.130]],
      small: { pic: 'assets/island-5-short.webp', shape: 1152 / 1251, stones: true, stops: [[0.567, 0.696], [0.439, 0.579], [0.543, 0.443], [0.656, 0.304], [0.541, 0.213]] } }
  ],
  water: 'assets/water-art.webp',       // one square of water that repeats under the islands
  waterShine: 'assets/water-art.webp',  // a second, fainter layer drifting the other way
  waterTile: 380
};
