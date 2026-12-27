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
    { pic: 'assets/bg-pond-5.jpg', dusk: 0.1 }, // temple
    // from here on the same five paintings in other colours (made with art/looks.py)
    { pic: 'assets/bg-pond-6.jpg', dusk: 0.1 }, // autumn
    { pic: 'assets/bg-pond-7.jpg', dusk: 0.06 }, // purple mushroom marsh
    { pic: 'assets/bg-pond-8.jpg', dusk: 0.2 }, // rose frost
    { pic: 'assets/bg-pond-9.jpg', dusk: 0.08 }, // red lanterns
    { pic: 'assets/bg-pond-10.jpg', dusk: 0.1 }, // pink blossom
    { pic: 'assets/bg-pond-11.jpg', dusk: 0.06 }, // ember swamp
    { pic: 'assets/bg-pond-12.jpg', dusk: 0.12 } // royal purple and gold
  ],
  // The painted islands, one for every 25 ponds: a theme is one long island (feedback: "Put the levels on the same theme all on
  // one, 25 per island"). From the first pond up. Each: picture (cut out), width / height, and its 25 stones as [across, down]
  // shares of the picture, first pond first. Made from the ten-stone paintings with art/long.py.
  islands: [
    { pic: 'assets/isle-1.webp', shape: 900 / 3603, stones: true,
      stops: [[0.55, 0.8949], [0.4259, 0.8629], [0.5295, 0.822], [0.5949, 0.7825], [0.4454, 0.7465], [0.5671, 0.7079], [0.406, 0.6808], [0.5577, 0.6448], [0.4426, 0.6062], [0.6092, 0.5791], [0.503, 0.5463], [0.4, 0.5085], [0.5089, 0.4676], [0.585, 0.4281], [0.4451, 0.3921], [0.5715, 0.3535], [0.4663, 0.3126], [0.3978, 0.2731], [0.5442, 0.2371], [0.42, 0.1985], [0.5805, 0.1714], [0.4182, 0.1443], [0.5265, 0.1115], [0.6279, 0.0737], [0.52, 0.0395]] },
    { pic: 'assets/isle-2.webp', shape: 900 / 3603, stones: true,
      stops: [[0.553, 0.8949], [0.4297, 0.8629], [0.5307, 0.822], [0.5953, 0.7821], [0.4441, 0.7465], [0.5672, 0.7079], [0.407, 0.6808], [0.5596, 0.6453], [0.4425, 0.6067], [0.6081, 0.5795], [0.502, 0.5463], [0.401, 0.5085], [0.5078, 0.4676], [0.5839, 0.4276], [0.4426, 0.3921], [0.571, 0.3535], [0.4678, 0.3126], [0.3993, 0.2727], [0.5467, 0.2371], [0.4205, 0.1985], [0.58, 0.1714], [0.4191, 0.1443], [0.5285, 0.111], [0.6293, 0.0732], [0.522, 0.0395]] },
    { pic: 'assets/isle-3.webp', shape: 900 / 3600, stones: true,
      stops: [[0.552, 0.8951], [0.4287, 0.8628], [0.5277, 0.8228], [0.5953, 0.7828], [0.4451, 0.7467], [0.5702, 0.7094], [0.407, 0.681], [0.5589, 0.6449], [0.4401, 0.6077], [0.6095, 0.5791], [0.5057, 0.5472], [0.398, 0.5085], [0.5029, 0.4685], [0.5824, 0.4285], [0.4427, 0.3925], [0.573, 0.3552], [0.4719, 0.3152], [0.4005, 0.2751], [0.547, 0.2392], [0.4191, 0.2018], [0.5815, 0.1734], [0.4177, 0.1449], [0.5257, 0.1129], [0.6341, 0.0742], [0.522, 0.04]] },
    { pic: 'assets/isle-4.webp', shape: 900 / 3598, stones: true,
      stops: [[0.552, 0.8946], [0.4287, 0.8622], [0.5307, 0.8218], [0.5943, 0.7818], [0.4441, 0.7462], [0.5662, 0.708], [0.408, 0.6804], [0.5596, 0.6448], [0.4433, 0.6066], [0.6069, 0.579], [0.5045, 0.5465], [0.4005, 0.5082], [0.5084, 0.4678], [0.5837, 0.4278], [0.4436, 0.3922], [0.571, 0.354], [0.467, 0.3135], [0.3997, 0.2735], [0.5464, 0.2379], [0.4215, 0.1996], [0.579, 0.1721], [0.4201, 0.1445], [0.5256, 0.1121], [0.6293, 0.0738], [0.521, 0.0396]] },
    { pic: 'assets/isle-5.webp', shape: 900 / 3561, stones: true,
      stops: [[0.559, 0.8967], [0.4303, 0.8649], [0.5321, 0.8275], [0.5899, 0.7862], [0.4505, 0.7561], [0.557, 0.7125], [0.4155, 0.6852], [0.5551, 0.6551], [0.4561, 0.6114], [0.6047, 0.584], [0.4965, 0.5517], [0.3875, 0.5135], [0.4981, 0.4763], [0.5756, 0.4349], [0.4508, 0.4048], [0.5685, 0.3612], [0.4643, 0.3239], [0.4027, 0.2826], [0.5392, 0.2524], [0.4296, 0.2089], [0.5705, 0.1815], [0.4292, 0.1541], [0.5443, 0.1218], [0.6563, 0.0835], [0.541, 0.0584]] },
    { pic: 'assets/isle-6.webp', shape: 900 / 3603, stones: true,
      stops: [[0.55, 0.8949], [0.4259, 0.8629], [0.5295, 0.822], [0.5949, 0.7825], [0.4454, 0.7465], [0.5671, 0.7079], [0.406, 0.6808], [0.5577, 0.6448], [0.4426, 0.6062], [0.6092, 0.5791], [0.503, 0.5463], [0.4, 0.5085], [0.5089, 0.4676], [0.585, 0.4281], [0.4451, 0.3921], [0.5715, 0.3535], [0.4663, 0.3126], [0.3978, 0.2731], [0.5442, 0.2371], [0.42, 0.1985], [0.5805, 0.1714], [0.4182, 0.1443], [0.5265, 0.1115], [0.6279, 0.0737], [0.52, 0.0395]] },
    { pic: 'assets/isle-7.webp', shape: 900 / 3603, stones: true,
      stops: [[0.553, 0.8949], [0.4297, 0.8629], [0.5307, 0.822], [0.5953, 0.7821], [0.4441, 0.7465], [0.5672, 0.7079], [0.407, 0.6808], [0.5596, 0.6453], [0.4425, 0.6067], [0.6081, 0.5795], [0.502, 0.5463], [0.401, 0.5085], [0.5078, 0.4676], [0.5839, 0.4276], [0.4426, 0.3921], [0.571, 0.3535], [0.4678, 0.3126], [0.3993, 0.2727], [0.5467, 0.2371], [0.4205, 0.1985], [0.58, 0.1714], [0.4191, 0.1443], [0.5285, 0.111], [0.6293, 0.0732], [0.522, 0.0395]] },
    { pic: 'assets/isle-8.webp', shape: 900 / 3600, stones: true,
      stops: [[0.552, 0.8951], [0.4287, 0.8628], [0.5277, 0.8228], [0.5953, 0.7828], [0.4451, 0.7467], [0.5702, 0.7094], [0.407, 0.681], [0.5589, 0.6449], [0.4401, 0.6077], [0.6095, 0.5791], [0.5057, 0.5472], [0.398, 0.5085], [0.5029, 0.4685], [0.5824, 0.4285], [0.4427, 0.3925], [0.573, 0.3552], [0.4719, 0.3152], [0.4005, 0.2751], [0.547, 0.2392], [0.4191, 0.2018], [0.5815, 0.1734], [0.4177, 0.1449], [0.5257, 0.1129], [0.6341, 0.0742], [0.522, 0.04]] },
    { pic: 'assets/isle-9.webp', shape: 900 / 3598, stones: true,
      stops: [[0.552, 0.8946], [0.4287, 0.8622], [0.5307, 0.8218], [0.5943, 0.7818], [0.4441, 0.7462], [0.5662, 0.708], [0.408, 0.6804], [0.5596, 0.6448], [0.4433, 0.6066], [0.6069, 0.579], [0.5045, 0.5465], [0.4005, 0.5082], [0.5084, 0.4678], [0.5837, 0.4278], [0.4436, 0.3922], [0.571, 0.354], [0.467, 0.3135], [0.3997, 0.2735], [0.5464, 0.2379], [0.4215, 0.1996], [0.579, 0.1721], [0.4201, 0.1445], [0.5256, 0.1121], [0.6293, 0.0738], [0.521, 0.0396]] },
    { pic: 'assets/isle-10.webp', shape: 900 / 3603, stones: true,
      stops: [[0.55, 0.8949], [0.4259, 0.8629], [0.5295, 0.822], [0.5949, 0.7825], [0.4454, 0.7465], [0.5671, 0.7079], [0.406, 0.6808], [0.5577, 0.6448], [0.4426, 0.6062], [0.6092, 0.5791], [0.503, 0.5463], [0.4, 0.5085], [0.5089, 0.4676], [0.585, 0.4281], [0.4451, 0.3921], [0.5715, 0.3535], [0.4663, 0.3126], [0.3978, 0.2731], [0.5442, 0.2371], [0.42, 0.1985], [0.5805, 0.1714], [0.4182, 0.1443], [0.5265, 0.1115], [0.6279, 0.0737], [0.52, 0.0395]] },
    { pic: 'assets/isle-11.webp', shape: 900 / 3603, stones: true,
      stops: [[0.553, 0.8949], [0.4297, 0.8629], [0.5307, 0.822], [0.5953, 0.7821], [0.4441, 0.7465], [0.5672, 0.7079], [0.407, 0.6808], [0.5596, 0.6453], [0.4425, 0.6067], [0.6081, 0.5795], [0.502, 0.5463], [0.401, 0.5085], [0.5078, 0.4676], [0.5839, 0.4276], [0.4426, 0.3921], [0.571, 0.3535], [0.4678, 0.3126], [0.3993, 0.2727], [0.5467, 0.2371], [0.4205, 0.1985], [0.58, 0.1714], [0.4191, 0.1443], [0.5285, 0.111], [0.6293, 0.0732], [0.522, 0.0395]] },
    { pic: 'assets/isle-12.webp', shape: 900 / 3561, stones: true,
      stops: [[0.559, 0.8967], [0.4303, 0.8649], [0.5321, 0.8275], [0.5899, 0.7862], [0.4505, 0.7561], [0.557, 0.7125], [0.4155, 0.6852], [0.5551, 0.6551], [0.4561, 0.6114], [0.6047, 0.584], [0.4965, 0.5517], [0.3875, 0.5135], [0.4981, 0.4763], [0.5756, 0.4349], [0.4508, 0.4048], [0.5685, 0.3612], [0.4643, 0.3239], [0.4027, 0.2826], [0.5392, 0.2524], [0.4296, 0.2089], [0.5705, 0.1815], [0.4292, 0.1541], [0.5443, 0.1218], [0.6563, 0.0835], [0.541, 0.0584]] }
  ],
  water: 'assets/water-art.webp',       // one square of water that repeats under the islands
  waterShine: 'assets/water-art.webp',  // a second, fainter layer drifting the other way
  waterTile: 380
};
