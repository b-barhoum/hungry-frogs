/* Everything drawn on the canvas: frogs, bugs, items, pads, rocks.
   Each function draws one thing centred on (cx, cy) for a pad of size s. */
(function () {
  'use strict';
  var TAU = Math.PI * 2;
  var INK = '#072026';

  // Frog and bug colours: 0 green, 1 yellow, 2 red, 3 blue.
  var COL = [
    { main: '#3fcb3a', dark: '#1f7a1c', light: '#d3f7c6' },
    { main: '#ffcf1f', dark: '#c98a0a', light: '#fff3bd' },
    { main: '#ff4f45', dark: '#b8362b', light: '#ffd3cb' },
    { main: '#3aa2ff', dark: '#1a6fbd', light: '#d2ebff' }
  ];

  // Pictures named in assets.js. pic() returns a loaded image, or null to fall back to drawing.
  var ASSETS = window.FROG_ASSETS || { frogs: [{}, {}, {}, {}], bugs: [], items: {} }, cache = {};
  // An entry is a path, or [path, size] for a frog pose.
  function src(entry) { return Array.isArray(entry) ? entry[0] : entry || ''; }
  function pic(entry) {
    var path = src(entry);
    if (!path) return null;
    var im = cache[path];
    if (!im) { im = cache[path] = new Image(); im.src = path + (window.FROG_VERSION ? '?v=' + window.FROG_VERSION : ''); }
    return im.complete && im.naturalWidth ? im : null;
  }
  // Loading, in two goes. First what the first screen and a pond look like: the loading screen (index.html) waits for
  // that. Then the frogs' other poses (until one is in, the frog keeps its plain pose) and the islands of the map.
  // preload(step): step(done, all) is called as the first lot arrives.
  var looks = { next: 0, count: 1 }; // set by ui.js
  function preload(step) {
    var first = [], later = [], done = 0, LATER = ['jump', 'eat', 'power', 'celebrate', 'fight', 'five', 'fightCloud', 'pic', 'water', 'waterShine', 'marker'];
    (function walk(v, key) {
      if (key === 'day' || key === 'ponds' || key === 'islands' || key === 'map' || key === 'logo' || (key === 'bugs' && ASSETS.tokens)) return; // not drawn at the moment
      if (typeof v === 'string') { if (/\.(webp|png|jpe?g)$/.test(v)) (LATER.indexOf(key) >= 0 ? later : first).push(v); }
      else if (Array.isArray(v)) v.forEach(function (q) { walk(q, key); });
      else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { walk(v[k], k); });
    })(ASSETS, '');
    // Of the looks a pond can have (every 25 ponds another), the one to play next comes first, then its island and the look after
    // it. The map fetches the other islands when they come near (ui.js), and a pond its own picture.
    var P = ASSETS.ponds || [], I = ASSETS.islands || [], after = Math.min(looks.next + 1, looks.count - 1);
    if (P[looks.next]) { first.push(P[looks.next].pic); later.push(I[looks.next].pic, P[after].pic, I[after].pic); }
    first.push('assets/pad.webp');
    function one() { done++; step(done, first.length + 1); if (done === first.length + 1) later.forEach(pic); }
    var bg = new Image(); bg.onload = bg.onerror = one; bg.src = 'assets/title-bg.webp'; // the style sheet's own picture, under the same name
    first.forEach(function (path) {
      pic(path); var im = cache[path];
      if (im.complete && im.naturalWidth) one(); else { im.addEventListener('load', one); im.addEventListener('error', one); }
    });
  }
  function stamp(ctx, im, cx, cy, size) { ctx.drawImage(im, cx - size / 2, cy - size / 2, size, size); }

  function oval(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot || 0, 0, TAU); }
  function disc(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); }

  function pad(ctx, cx, cy, s, rot, bloom) {
    var r = s * 0.47, im = pic(ASSETS.pad);
    s *= ASSETS.padSize || 1; r *= ASSETS.padSize || 1;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    if (im) stamp(ctx, im, 0, 0, s * 0.98); else {
    ctx.fillStyle = 'rgba(4, 28, 34, 0.28)'; disc(ctx, 0, s * 0.05, r); ctx.fill();
    ctx.fillStyle = '#23795a';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, 0.22, TAU - 0.22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#31936c';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * 0.86, 0.3, TAU - 0.3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)'; ctx.lineWidth = Math.max(1, s * 0.02);
    for (var i = 0; i < 4; i++) { var a = 1 + i * 1.35; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75); ctx.stroke(); }
    }
    var lotus = bloom > 0 && pic(ASSETS.lotus);
    if (lotus) { // the pad turns into a pad in bloom
      var lb = bloom < 1 ? 1 + 0.2 * Math.sin(bloom * Math.PI) : 1;
      ctx.rotate(-rot); ctx.globalAlpha = Math.min(1, bloom * 1.6);
      stamp(ctx, lotus, 0, 0, s * 1.02 * (0.55 + 0.45 * bloom) * lb); ctx.globalAlpha = 1;
    } else if (bloom > 0) { // a lotus opens on the pad
      var b = bloom < 1 ? 1 + 0.25 * Math.sin(bloom * Math.PI) : 1, pr = r * 0.62 * bloom * b;
      for (var p = 0; p < 8; p++) {
        ctx.save(); ctx.rotate(p * TAU / 8);
        ctx.fillStyle = p % 2 ? '#ffd9ec' : '#ff9cc7'; oval(ctx, 0, -pr * 0.62, pr * 0.36, pr * 0.62); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#ffd23f'; disc(ctx, 0, 0, pr * 0.28); ctx.fill();
    }
    ctx.restore();
  }

  function rock(ctx, cx, cy, s) {
    var r = s * 0.42, im = pic(ASSETS.rock);
    if (im) { stamp(ctx, im, cx, cy, s * 0.95); return; }
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(4, 28, 34, 0.35)'; oval(ctx, 0, r * 0.22, r * 1.05, r * 0.85); ctx.fill();
    ctx.fillStyle = '#5c6f77'; oval(ctx, 0, r * 0.08, r, r * 0.86); ctx.fill();
    ctx.fillStyle = '#8a9da5'; oval(ctx, -r * 0.05, -r * 0.08, r * 0.9, r * 0.7); ctx.fill();
    ctx.fillStyle = '#aebfc5'; oval(ctx, -r * 0.3, -r * 0.3, r * 0.34, r * 0.2, -0.5); ctx.fill();
    ctx.fillStyle = '#6fae4c'; oval(ctx, r * 0.35, r * 0.28, r * 0.42, r * 0.2, 0.3); ctx.fill();
    ctx.restore();
  }

  function crown(ctx, cx, cy, r) {
    ctx.save(); ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(-r, r * 0.6); ctx.lineTo(-r, -r * 0.35); ctx.lineTo(-r * 0.45, r * 0.05); ctx.lineTo(0, -r * 0.7);
    ctx.lineTo(r * 0.45, r * 0.05); ctx.lineTo(r, -r * 0.35); ctx.lineTo(r, r * 0.6); ctx.closePath();
    ctx.fillStyle = '#ffc93c'; ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.16); ctx.strokeStyle = '#b8720a'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = '#fff4d6'; disc(ctx, 0, r * 0.22, r * 0.16); ctx.fill();
    ctx.restore();
  }

  // A beetle picture on a ring of its colour, so the four kinds are easy to tell
  // apart on the pads. Painted once per size and reused, which keeps big ponds smooth.
  // A plain token for each colour, so they can be told apart by shape as well:
  // 0 a green leaf, 1 a yellow star, 2 a red circle, 3 a blue drop. R: half its size.
  function tokenPath(x, c, R) {
    x.beginPath();
    if (c === 0) { // leaf, tip up and to the right
      x.moveTo(R * 0.8, -R * 0.84);
      x.quadraticCurveTo(R * 0.95, R * 0.62, -R * 0.8, R * 0.84);
      x.quadraticCurveTo(-R * 0.95, -R * 0.62, R * 0.8, -R * 0.84);
    } else if (c === 1) { // star
      for (var i = 0; i < 10; i++) {
        var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.5 : R * 1.06;
        if (i) x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr + R * 0.05); else x.moveTo(Math.cos(a) * rr, Math.sin(a) * rr + R * 0.05);
      }
    } else if (c === 2) { // circle
      x.arc(0, 0, R * 0.86, 0, TAU);
    } else { // drop
      x.moveTo(0, -R * 1.08);
      x.bezierCurveTo(R * 0.3, -R * 0.6, R * 0.76, -R * 0.2, R * 0.76, R * 0.26);
      x.arc(0, R * 0.26, R * 0.76, 0, Math.PI);
      x.bezierCurveTo(-R * 0.76, -R * 0.2, -R * 0.3, -R * 0.6, 0, -R * 1.08);
    }
    x.closePath();
  }
  function token(x, c, m, R) {
    var k = COL[c];
    x.save(); x.translate(m, m);
    x.lineJoin = 'round'; x.lineWidth = R * 0.16;
    x.fillStyle = 'rgba(4, 28, 34, 0.22)'; oval(x, 0, R * 0.98, R * 0.74, R * 0.2); x.fill(); // a soft shadow on the pad
    x.translate(0, R * 0.1); tokenPath(x, c, R); x.fillStyle = x.strokeStyle = k.dark; x.fill(); x.stroke(); // the under-side, a shade darker
    x.translate(0, -R * 0.15); tokenPath(x, c, R); x.fillStyle = x.strokeStyle = k.main; x.fill(); x.stroke();
    if (c === 0) { // the leaf's vein
      x.strokeStyle = k.dark; x.lineWidth = R * 0.1; x.lineCap = 'round';
      x.beginPath(); x.moveTo(-R * 0.42, R * 0.44); x.lineTo(R * 0.36, -R * 0.38); x.stroke();
    }
    x.restore();
  }

  var sprites = {}, spriteCount = 0;
  function bugSprite(c, s) {
    var im = ASSETS.tokens ? null : pic(ASSETS.bugs[c]);
    if (!im && !ASSETS.tokens) return null;
    var art = ASSETS.tokens && ASSETS.tokenPics ? pic(ASSETS.tokenPics[c]) : null; // a picture for the token, once it has loaded
    var px = Math.max(16, Math.round(s * Math.min(window.devicePixelRatio || 1, 2))), key = c + ':' + px + (art ? 'p' : '');
    if (sprites[key]) return sprites[key];
    if (spriteCount++ > 40) { sprites = {}; spriteCount = 0; }
    var cv = document.createElement('canvas'); cv.width = cv.height = px;
    var x = cv.getContext('2d'), k = COL[c], m = px / 2, B = ASSETS.bugSize || 1, u = px * B, R = u * 0.325; // B shrinks the whole bug inside its pad
    if (art) {
      var side = px * (ASSETS.tokenPicSize || 0.66);
      x.shadowColor = 'rgba(7, 32, 38, 0.45)'; x.shadowBlur = px * 0.05; x.shadowOffsetY = px * 0.025;
      x.drawImage(art, m - side / 2, m - side / 2, side, side);
      return (sprites[key] = cv);
    }
    if (ASSETS.tokens) { token(x, c, m, px * (ASSETS.tokenSize || 0.56) / 2); return (sprites[key] = cv); }
    x.fillStyle = 'rgba(7, 32, 38, 0.5)'; disc(x, m, m, R + u * 0.062); x.fill();
    x.fillStyle = k.main; disc(x, m, m, R + u * 0.04); x.fill();
    x.fillStyle = k.light; disc(x, m, m, R - u * 0.04); x.fill();
    x.drawImage(im, m - u * 0.345, m - u * 0.355, u * 0.69, u * 0.69);
    return (sprites[key] = cv);
  }

  // A bug. c: colour, gold: carries a crown, t: clock in seconds, ph: per-bug offset so they don't move in step.
  function bug(ctx, c, gold, cx, cy, s, t, ph) {
    var r = s * 0.235 * (ASSETS.bugSize || 1), k = COL[c], flap = 0.82 + 0.18 * Math.sin(t * 7 + ph);
    ctx.save(); ctx.translate(cx, cy + (gold ? Math.sin(t * 2 + ph) * s * 0.025 : 0)); // only the golden firefly hovers; the bugs sit still
    var firefly = gold && pic(ASSETS.goldBug);
    if (firefly) { // the golden firefly floats in a pale gold bubble
      var pulse = 0.5 + 0.5 * Math.sin(t * 4 + ph);
      var gg = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.4);
      gg.addColorStop(0, 'rgba(255, 224, 110, ' + (0.6 + 0.25 * pulse) + ')'); gg.addColorStop(1, 'rgba(255, 224, 110, 0)');
      ctx.fillStyle = gg; disc(ctx, 0, 0, r * 2.4); ctx.fill();
      ctx.globalAlpha = 0.55; ctx.fillStyle = '#fff6d0'; disc(ctx, 0, 0, r * 1.6); ctx.fill(); ctx.globalAlpha = 1; // a pale gold bubble: any frog can catch it
      ctx.lineWidth = Math.max(2.5, s * 0.07); ctx.strokeStyle = '#ffd23f'; disc(ctx, 0, 0, r * 1.6); ctx.stroke();
      stamp(ctx, firefly, 0, -s * 0.01, s * 0.74);
      ctx.restore(); return;
    }
    if (gold) {
      var gl = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.3);
      gl.addColorStop(0, 'rgba(255, 214, 80, ' + (0.75 + 0.2 * Math.sin(t * 4)) + ')'); gl.addColorStop(1, 'rgba(255, 214, 80, 0)');
      ctx.fillStyle = gl; disc(ctx, 0, 0, r * 2.3); ctx.fill();
    }
    var sprite = !gold && bugSprite(c, s);
    if (sprite) { ctx.drawImage(sprite, -s / 2, -s / 2, s, s); ctx.restore(); return; }
    ctx.fillStyle = 'rgba(4, 28, 34, 0.25)'; oval(ctx, 0, r * 1.05, r * 0.8, r * 0.28); ctx.fill();
    var im = pic(ASSETS.bugs[c]);
    if (im) stamp(ctx, im, 0, 0, s * 0.6);
    else if (c === 0) { // beetle
      ctx.fillStyle = k.dark; disc(ctx, 0, -r * 0.62, r * 0.5); ctx.fill();
      ctx.fillStyle = k.main; oval(ctx, 0, r * 0.1, r * 0.86, r * 0.98); ctx.fill();
      ctx.strokeStyle = k.dark; ctx.lineWidth = Math.max(1, r * 0.14);
      ctx.beginPath(); ctx.moveTo(0, -r * 0.75); ctx.lineTo(0, r * 1.02); ctx.stroke();
      ctx.fillStyle = k.light; oval(ctx, -r * 0.4, -r * 0.2, r * 0.18, r * 0.32, 0.3); ctx.fill();
    } else if (c === 1) { // bee
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      oval(ctx, -r * 0.55, -r * 0.75, r * 0.5 * flap, r * 0.36, -0.5); ctx.fill();
      oval(ctx, r * 0.55, -r * 0.75, r * 0.5 * flap, r * 0.36, 0.5); ctx.fill();
      ctx.fillStyle = k.main; oval(ctx, 0, r * 0.08, r * 1.02, r * 0.8); ctx.fill();
      ctx.save(); oval(ctx, 0, r * 0.08, r * 1.02, r * 0.8); ctx.clip();
      ctx.fillStyle = '#3b2a08'; ctx.fillRect(-r * 0.42, -r, r * 0.26, r * 2); ctx.fillRect(r * 0.14, -r, r * 0.26, r * 2);
      ctx.restore();
    } else if (c === 2) { // ladybird
      ctx.fillStyle = '#3a1512'; disc(ctx, 0, -r * 0.6, r * 0.5); ctx.fill();
      ctx.fillStyle = k.main; disc(ctx, 0, r * 0.08, r * 0.94); ctx.fill();
      ctx.strokeStyle = '#3a1512'; ctx.lineWidth = Math.max(1, r * 0.12);
      ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(0, r); ctx.stroke();
      ctx.fillStyle = '#3a1512';
      [[-0.45, -0.2], [0.45, -0.2], [-0.4, 0.5], [0.4, 0.5]].forEach(function (d) { disc(ctx, d[0] * r, d[1] * r, r * 0.17); ctx.fill(); });
    } else { // butterfly
      ctx.save(); ctx.scale(flap, 1);
      ctx.fillStyle = k.main;
      oval(ctx, -r * 0.62, -r * 0.3, r * 0.64, r * 0.56, -0.4); ctx.fill();
      oval(ctx, r * 0.62, -r * 0.3, r * 0.64, r * 0.56, 0.4); ctx.fill();
      oval(ctx, -r * 0.48, r * 0.5, r * 0.44, r * 0.4, 0.4); ctx.fill();
      oval(ctx, r * 0.48, r * 0.5, r * 0.44, r * 0.4, -0.4); ctx.fill();
      ctx.fillStyle = k.light;
      disc(ctx, -r * 0.62, -r * 0.3, r * 0.24); ctx.fill(); disc(ctx, r * 0.62, -r * 0.3, r * 0.24); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#12314f'; oval(ctx, 0, 0, r * 0.15, r * 0.85); ctx.fill();
    }
    if (gold) crown(ctx, 0, -r * 1.55, r * 0.6);
    ctx.restore();
  }

  function star(ctx, r) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.5 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath();
  }

  // An item: 'paint' flower, 'star' (doubles the move), 'fly' (dragonfly), and the two
  // special bugs a long trail leaves behind: 'bomb' (bomb beetle) and 'rainbow' (rainbow bug).
  function item(ctx, k, cx, cy, s, t) {
    var r = s * 0.3, pulse = 1 + 0.05 * Math.sin(t * 3), special = k === 'bomb' || k === 'rainbow';
    ctx.save(); ctx.translate(cx, cy); ctx.scale(pulse, pulse);
    var gl = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.5);
    gl.addColorStop(0, k === 'bomb' ? 'rgba(255, 170, 60, 0.8)' : 'rgba(255, 255, 255, 0.55)'); gl.addColorStop(1, k === 'bomb' ? 'rgba(255, 170, 60, 0)' : 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gl; disc(ctx, 0, 0, r * 1.5); ctx.fill();
    if (k === 'rainbow') { // a slowly turning ring of the four colours
      ctx.lineWidth = Math.max(2, s * 0.07);
      for (var q = 0; q < 4; q++) { ctx.strokeStyle = COL[q].main; ctx.beginPath(); ctx.arc(0, 0, s * 0.37, t * 1.2 + q * TAU / 4, t * 1.2 + (q + 1) * TAU / 4); ctx.stroke(); }
    }
    var im = pic(ASSETS.items[k]);
    if (im) {
      stamp(ctx, im, 0, 0, s * (k === 'moves' ? 1.06 : special ? 0.9 : 0.72));
      if (k === 'moves') { // how many it gives, on the bubble
        ctx.font = '700 ' + Math.round(s * 0.3) + 'px Fredoka, "Baloo 2", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        ctx.lineWidth = s * 0.09; ctx.strokeStyle = INK; ctx.strokeText('+2', 0, s * 0.27); ctx.fillStyle = '#ffffff'; ctx.fillText('+2', 0, s * 0.27);
      }
    }
    else if (special) {
      ctx.fillStyle = k === 'bomb' ? '#2b2f3a' : '#ffffff'; disc(ctx, 0, 0, r * 0.9); ctx.fill();
      ctx.fillStyle = k === 'bomb' ? '#ff9a3c' : COL[Math.floor(t * 3) % 4].main; star(ctx, r * 0.5); ctx.fill();
    } else if (k === 'paint') {
      for (var p = 0; p < 8; p++) {
        ctx.save(); ctx.rotate(p * TAU / 8);
        ctx.fillStyle = COL[p % 4].main; oval(ctx, 0, -r * 0.64, r * 0.32, r * 0.5); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#fff4d6'; disc(ctx, 0, 0, r * 0.36); ctx.fill();
    } else if (k === 'star') {
      star(ctx, r * 1.05); ctx.fillStyle = '#ffc93c'; ctx.fill();
      ctx.lineWidth = Math.max(1, r * 0.12); ctx.strokeStyle = '#b8720a'; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.fillStyle = INK; ctx.font = '700 ' + Math.round(r * 0.72) + 'px Fredoka, "Baloo 2", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('×2', 0, r * 0.1);
    } else if (k === 'bounce') { // a springy pink petal with a white curl
      for (var bp = 0; bp < 5; bp++) {
        ctx.save(); ctx.rotate(bp * TAU / 5 + Math.sin(t * 2) * 0.08);
        ctx.fillStyle = bp % 2 ? '#ff6fb1' : '#ff8fc4'; oval(ctx, 0, -r * 0.62, r * 0.42, r * 0.6); ctx.fill();
        ctx.restore();
      }
      ctx.lineWidth = Math.max(1, r * 0.1); ctx.strokeStyle = '#b3246c'; disc(ctx, 0, 0, r * 0.46); ctx.stroke();
      ctx.fillStyle = '#fff4d6'; disc(ctx, 0, 0, r * 0.44); ctx.fill();
      ctx.strokeStyle = '#ff4f9e'; ctx.lineWidth = Math.max(1.5, r * 0.13); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, r * 0.04, r * 0.22, Math.PI * 0.9, Math.PI * 2.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.2, -r * 0.2); ctx.lineTo(r * 0.24, r * 0.06); ctx.lineTo(r * 0.0, -r * 0.02); ctx.stroke();
    } else if (k === 'moves') { // a dewdrop bubble that carries two more moves
      var dg = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
      dg.addColorStop(0, '#ffffff'); dg.addColorStop(0.45, '#bfeff5'); dg.addColorStop(1, '#4fc3d1');
      ctx.fillStyle = dg; disc(ctx, 0, 0, r * 0.95); ctx.fill();
      ctx.lineWidth = Math.max(1, r * 0.1); ctx.strokeStyle = '#147a8c'; ctx.stroke();
      ctx.fillStyle = INK; ctx.font = '700 ' + Math.round(r * 0.95) + 'px Fredoka, "Baloo 2", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+2', 0, r * 0.1);
    } else { // dragonfly
      var flap = 0.8 + 0.2 * Math.sin(t * 10);
      ctx.rotate(-0.7);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      oval(ctx, -r * 0.1, -r * 0.62 * flap, r * 0.28, r * 0.62, 0.25); ctx.fill();
      oval(ctx, -r * 0.1, r * 0.62 * flap, r * 0.28, r * 0.62, -0.25); ctx.fill();
      oval(ctx, r * 0.3, -r * 0.5 * flap, r * 0.22, r * 0.5, -0.2); ctx.fill();
      oval(ctx, r * 0.3, r * 0.5 * flap, r * 0.22, r * 0.5, 0.2); ctx.fill();
      ctx.fillStyle = '#12b8a6'; oval(ctx, r * 0.1, 0, r * 1.05, r * 0.15); ctx.fill();
      ctx.fillStyle = '#0a7d72'; disc(ctx, -r * 0.92, 0, r * 0.24); ctx.fill();
    }
    ctx.restore();
  }

  // A frog. o: { c, z (height of the hop, 0 on the pad), sx, sy (squash), look [x,y],
  // blink 0..1, mouth 0..1, power 0..1 (glow before a big collection), pose,
  // charge 0..1 (how full its power is), ready (0..1 pulse when the power is full, else -1) }
  // Each colour is a character: 0 the Chef, 1 the Rockstar, 2 the King, 3 the Explorer.
  function frog(ctx, o, cx, cy, s) {
    var r = s * 0.36, k = COL[o.c], z = o.z || 0, lift = 1 + z * 0.28, pw = o.power || 0;
    ctx.fillStyle = 'rgba(4, 28, 34, ' + (0.32 - Math.min(0.2, z * 0.25)) + ')';
    oval(ctx, cx, cy + r * 0.85, r * (0.95 - Math.min(0.3, z * 0.3)), r * 0.3); ctx.fill();
    if (!o.plain && z < 0.3) {
      // The frog's home disc: a solid disc of its colour inside a white ring, with a soft
      // glow behind, so the four frogs read at a glance among the bugs. The white ring
      // fills with orange as the frog's power charges, and turns gold when it is ready.
      var R = s * 0.5, ch = Math.max(0, Math.min(1, o.charge || 0)), rdy = o.ready >= 0, beat = rdy ? o.ready : 0;
      ctx.globalAlpha = 1 - z / 0.3;
      var halo = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * (rdy ? 1.5 + 0.2 * beat : 1.32));
      halo.addColorStop(0, rdy ? 'rgba(255, 214, 70, 0.95)' : 'rgba(255, 255, 255, 0.6)'); halo.addColorStop(1, rdy ? 'rgba(255, 214, 70, 0)' : 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = halo; disc(ctx, cx, cy, R * 1.75); ctx.fill();
      ctx.fillStyle = INK; disc(ctx, cx, cy, R * 1.03); ctx.fill();
      ctx.fillStyle = '#ffffff'; disc(ctx, cx, cy, R * 0.97); ctx.fill();
      if (ch > 0.01) {
        ctx.fillStyle = rdy ? '#ffc93c' : '#ff8a1f';
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R * 0.97, -Math.PI / 2, -Math.PI / 2 + TAU * ch); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = INK; disc(ctx, cx, cy, R * 0.83); ctx.fill();
      var base = ctx.createLinearGradient(0, cy - R, 0, cy + R);
      base.addColorStop(0, k.main); base.addColorStop(1, k.dark);
      ctx.fillStyle = base; disc(ctx, cx, cy, R * 0.79); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)'; oval(ctx, cx, cy - R * 0.3, R * 0.6, R * 0.34); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (pw > 0) { // power-up glow
      var gy = cy - z * s * 0.85, gl = ctx.createRadialGradient(cx, gy, r * 0.5, cx, gy, r * (1.9 + 0.5 * pw));
      gl.addColorStop(0, 'rgba(255, 255, 255, ' + (0.75 * pw) + ')'); gl.addColorStop(0.5, k.main); gl.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.globalAlpha = pw * 0.8; ctx.fillStyle = gl; disc(ctx, cx, gy, r * (1.9 + 0.5 * pw)); ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.save(); ctx.translate(cx, cy - z * s * 0.85); if (o.rot) ctx.rotate(o.rot); ctx.scale((o.sx || 1) * lift, (o.sy || 1) * lift);

    var set = ASSETS.frogs[o.c] || {}, pose = o.pose || (z > 0.06 ? 'jump' : (o.mouth || 0) > 0.3 ? 'eat' : 'idle');
    if (!set[pose]) pose = { fight: 'power', five: 'jump' }[pose] || pose; // until those pictures are made
    var im = pic(set[pose]) || pic(set.idle);
    if (im) {
      if (o.flip < 0) ctx.scale(-1, 1);
      var entry = pic(set[pose]) ? set[pose] : set.idle, size = s * (Array.isArray(entry) ? entry[1] : ASSETS.frogSize || 1.1);
      stamp(ctx, im, 0, -s * 0.08, size); ctx.restore(); return;
    }

    ctx.lineWidth = Math.max(1.5, s * 0.035); ctx.strokeStyle = k.dark; ctx.lineJoin = 'round';
    if (o.c === 2) { ctx.fillStyle = '#8f1d33'; oval(ctx, 0, r * 0.5, r * 1.22, r * 0.72); ctx.fill(); } // the King's cape
    var kick = Math.min(1, z * 3.5); // back legs stretch out in the air
    ctx.fillStyle = k.dark;
    oval(ctx, -r * (0.92 + 0.1 * kick), r * (0.66 + 0.42 * kick), r * 0.36, r * (0.2 + 0.22 * kick), -0.3 - 0.5 * kick); ctx.fill();
    oval(ctx, r * (0.92 + 0.1 * kick), r * (0.66 + 0.42 * kick), r * 0.36, r * (0.2 + 0.22 * kick), 0.3 + 0.5 * kick); ctx.fill();
    ctx.fillStyle = k.main; oval(ctx, 0, r * 0.2, r * 1.02, r * 0.82); ctx.fill(); ctx.stroke();
    ctx.fillStyle = k.light; oval(ctx, 0, r * 0.5, r * 0.6, r * 0.38); ctx.fill();
    var ex = r * 0.48, ey = -r * 0.48, er = r * 0.42;

    // hats sit behind the eyes
    if (o.c === 0) { // chef's hat
      ctx.fillStyle = '#ffffff';
      disc(ctx, -r * 0.3, -r * 1.22, r * 0.3); ctx.fill(); disc(ctx, r * 0.3, -r * 1.22, r * 0.3); ctx.fill(); disc(ctx, 0, -r * 1.36, r * 0.34); ctx.fill();
      ctx.fillRect(-r * 0.42, -r * 1.14, r * 0.84, r * 0.42);
      ctx.fillStyle = '#d9e2e4'; ctx.fillRect(-r * 0.42, -r * 0.84, r * 0.84, r * 0.1);
    } else if (o.c === 2) { // crown
      crown(ctx, 0, -r * 1.02, r * 0.42);
    } else if (o.c === 3) { // pilot cap
      ctx.fillStyle = '#7a4a21'; ctx.beginPath(); ctx.arc(0, -r * 0.55, r * 0.72, Math.PI, 0); ctx.closePath(); ctx.fill();
    }

    ctx.fillStyle = k.main; ctx.strokeStyle = k.dark; ctx.lineWidth = Math.max(1.5, s * 0.035);
    disc(ctx, -ex, ey, er); ctx.fill(); ctx.stroke();
    disc(ctx, ex, ey, er); ctx.fill(); ctx.stroke();
    oval(ctx, 0, r * 0.02, r * 0.86, r * 0.5); ctx.fill(); // hides the outline where the eyes meet the body
    if (o.c === 1) { // star sunglasses
      ctx.fillStyle = '#1c1233';
      ctx.save(); ctx.translate(-ex, ey); star(ctx, er * 0.95); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(ex, ey); star(ctx, er * 0.95); ctx.fill(); ctx.restore();
      ctx.strokeStyle = '#1c1233'; ctx.lineWidth = Math.max(1.5, s * 0.04);
      ctx.beginPath(); ctx.moveTo(-ex + er * 0.5, ey); ctx.lineTo(ex - er * 0.5, ey); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'; disc(ctx, -ex - er * 0.2, ey - er * 0.25, er * 0.12); ctx.fill(); disc(ctx, ex - er * 0.2, ey - er * 0.25, er * 0.12); ctx.fill();
    } else if ((o.blink || 0) > 0.5) {
      ctx.strokeStyle = k.dark; ctx.lineWidth = Math.max(1.5, s * 0.04); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-ex, ey, er * 0.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(ex, ey, er * 0.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else {
      var lx = (o.look ? o.look[0] : 0) * er * 0.28, ly = (o.look ? o.look[1] : 0) * er * 0.28;
      ctx.fillStyle = '#ffffff'; disc(ctx, -ex, ey, er * 0.7); ctx.fill(); disc(ctx, ex, ey, er * 0.7); ctx.fill();
      ctx.fillStyle = INK; disc(ctx, -ex + lx, ey + ly, er * 0.38); ctx.fill(); disc(ctx, ex + lx, ey + ly, er * 0.38); ctx.fill();
      ctx.fillStyle = '#ffffff'; disc(ctx, -ex + lx - er * 0.12, ey + ly - er * 0.14, er * 0.12); ctx.fill(); disc(ctx, ex + lx - er * 0.12, ey + ly - er * 0.14, er * 0.12); ctx.fill();
    }
    if (o.c === 3) { // goggles pushed up on the cap
      ctx.strokeStyle = '#4a2c10'; ctx.lineWidth = Math.max(1.5, s * 0.03);
      ctx.fillStyle = '#c9efff';
      disc(ctx, -r * 0.2, -r * 1.02, r * 0.19); ctx.fill(); ctx.stroke();
      disc(ctx, r * 0.2, -r * 1.02, r * 0.19); ctx.fill(); ctx.stroke();
    }
    var m = o.mouth || 0;
    if (m > 0.05) {
      ctx.fillStyle = '#5a1420'; oval(ctx, 0, r * 0.3, r * 0.4, r * 0.3 * m); ctx.fill();
      ctx.fillStyle = '#ff8fa3'; oval(ctx, 0, r * (0.3 + 0.12 * m), r * 0.22, r * 0.14 * m); ctx.fill();
    } else {
      ctx.strokeStyle = k.dark; ctx.lineWidth = Math.max(1.5, s * 0.04); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.46, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    }
    ctx.restore();
  }

  function toImage(size, paint) {
    var c = document.createElement('canvas'), dpr = 2;
    c.width = c.height = size * dpr;
    var ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
    paint(ctx);
    return c.toDataURL('image/png');
  }

  // The pond behind the board. Fills the screen, and fades to the night picture as night goes 0 to 1.
  function cover(ctx, im, W, H) {
    var k = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
    ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
  }
  // The day and night ponds are painted once per screen size, with shade behind the
  // counters at the top and the buttons at the bottom, then reused every frame.
  var backs = {};
  function backdrop(im, W, H, name, which) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), key = name + (which || '') + W + 'x' + H + '@' + dpr;
    if (backs[name] && backs[name].key === key) return backs[name].cv;
    var cv = document.createElement('canvas'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var x = cv.getContext('2d'); x.scale(dpr, dpr);
    cover(x, im, W, H);
    var top = x.createLinearGradient(0, 0, 0, 200);
    top.addColorStop(0, 'rgba(5, 30, 38, 0.78)'); top.addColorStop(0.7, 'rgba(5, 30, 38, 0.5)'); top.addColorStop(1, 'rgba(5, 30, 38, 0)');
    x.fillStyle = top; x.fillRect(0, 0, W, 200);
    var low = x.createLinearGradient(0, H - 110, 0, H);
    low.addColorStop(0, 'rgba(5, 30, 38, 0)'); low.addColorStop(1, 'rgba(5, 30, 38, 0.6)');
    x.fillStyle = low; x.fillRect(0, H - 110, W, 110);
    backs[name] = { key: key, cv: cv };
    return cv;
  }
  function background(ctx, W, H, night, theme) {
    var own = theme !== null && theme !== undefined && pic(ASSETS.ponds[theme].pic);
    if (own) { ctx.drawImage(backdrop(own, W, H, 'pond', ASSETS.ponds[theme].pic), 0, 0, W, H); return true; }
    var dark = pic(ASSETS.night), day = night >= 1 && dark ? null : pic(ASSETS.day);
    if (!day && !(night >= 1 && dark)) return false;
    if (!(night >= 1 && dark)) ctx.drawImage(backdrop(day, W, H, 'day'), 0, 0, W, H);
    if (night > 0 && dark) { ctx.globalAlpha = Math.min(1, night); ctx.drawImage(backdrop(dark, W, H, 'night'), 0, 0, W, H); ctx.globalAlpha = 1; }
    else if (night > 0) { ctx.fillStyle = 'rgba(12, 14, 60, ' + (0.75 * night) + ')'; ctx.fillRect(0, 0, W, H); }
    return true;
  }
  // A water burst. grow 0..1 is how far it has opened.
  function splash(ctx, cx, cy, size, alpha) {
    var im = pic(ASSETS.splash);
    if (!im) return;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha)); stamp(ctx, im, cx, cy, size); ctx.globalAlpha = 1;
  }
  // The golden firefly on its own, for the one that flies up to the counter.
  function goldBug(ctx, cx, cy, r) {
    var im = pic(ASSETS.goldBug);
    if (im) stamp(ctx, im, cx, cy, r * 3); else crown(ctx, cx, cy, r);
  }

  // ---- pieces of the special ponds
  function mud(ctx, cx, cy, s, a) { // a muddy pad
    ctx.save(); ctx.translate(cx, cy); ctx.globalAlpha *= Math.max(0, Math.min(1, a));
    var im = pic(ASSETS.mud); if (im) { stamp(ctx, im, 0, 0, s * 1.08); ctx.restore(); return; }
    ctx.fillStyle = '#5b3a1e'; oval(ctx, 0, s * 0.02, s * 0.43, s * 0.39, 0.3); ctx.fill();
    ctx.fillStyle = '#7a5230'; oval(ctx, -s * 0.03, -s * 0.02, s * 0.36, s * 0.31, 0.3); ctx.fill();
    ctx.fillStyle = '#5b3a1e'; disc(ctx, s * 0.3, s * 0.27, s * 0.09); ctx.fill(); disc(ctx, -s * 0.33, s * 0.22, s * 0.07); ctx.fill(); disc(ctx, s * 0.25, -s * 0.3, s * 0.06); ctx.fill();
    ctx.fillStyle = 'rgba(255, 235, 200, 0.22)'; oval(ctx, -s * 0.14, -s * 0.15, s * 0.13, s * 0.06, -0.5); ctx.fill();
    ctx.restore();
  }
  function box(ctx, r, k) { // a square with round corners
    ctx.beginPath(); ctx.moveTo(-r + k, -r); ctx.lineTo(r - k, -r); ctx.quadraticCurveTo(r, -r, r, -r + k); ctx.lineTo(r, r - k);
    ctx.quadraticCurveTo(r, r, r - k, r); ctx.lineTo(-r + k, r); ctx.quadraticCurveTo(-r, r, -r, r - k); ctx.lineTo(-r, -r + k); ctx.quadraticCurveTo(-r, -r, -r + k, -r); ctx.closePath();
  }
  function ice(ctx, cx, cy, s, n) { // a block of ice over a shape; n: layers left
    var r = s * 0.42, im = pic(ASSETS.ice);
    ctx.save(); ctx.translate(cx, cy);
    if (im) { // the block has an open middle; thick ice is frosted over there as well
      if (n >= 2) { box(ctx, s * 0.36, s * 0.08); ctx.fillStyle = 'rgba(206, 238, 255, 0.5)'; ctx.fill(); }
      ctx.globalAlpha *= n >= 2 ? 1 : 0.72; stamp(ctx, im, 0, 0, s * (n >= 2 ? 1.02 : 0.94)); ctx.restore(); return;
    }
    box(ctx, r, r * 0.3);
    ctx.fillStyle = n >= 2 ? 'rgba(170, 222, 250, 0.86)' : 'rgba(196, 236, 255, 0.55)'; ctx.fill();
    ctx.strokeStyle = '#f2fbff'; ctx.lineWidth = Math.max(2, s * (n >= 2 ? 0.07 : 0.045)); ctx.stroke();
    if (n >= 2) { box(ctx, r * 0.72, r * 0.2); ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'; ctx.lineWidth = Math.max(1.5, s * 0.03); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'; ctx.lineWidth = Math.max(1.5, s * 0.035); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-r * 0.62, -r * 0.2); ctx.lineTo(-r * 0.2, -r * 0.62); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.1); ctx.lineTo(-r * 0.32, -r * 0.08); ctx.stroke();
    ctx.restore();
  }
  function baby(ctx, cx, cy, s, t, ph) { // a baby frog waiting to be rescued
    var r = s * 0.32, bob = Math.sin(t * 3 + (ph || 0)) * s * 0.02;
    ctx.save(); ctx.translate(cx, cy + bob);
    var im = pic(ASSETS.baby);
    if (im) {
      var hop = Math.sin(t * 6 + (ph || 0)) * 0.03, gl = ctx.createRadialGradient(0, 0, s * 0.2, 0, 0, s * 0.6);
      gl.addColorStop(0, 'rgba(255, 246, 190, 0.75)'); gl.addColorStop(1, 'rgba(255, 246, 190, 0)'); ctx.fillStyle = gl; disc(ctx, 0, 0, s * 0.6); ctx.fill();
      ctx.scale(1 + hop, 1 - hop); stamp(ctx, im, 0, -s * 0.02, s * 1.0); ctx.restore(); return;
    }
    ctx.fillStyle = 'rgba(4, 28, 34, 0.25)'; oval(ctx, 0, r * 1.05 - bob, r * 0.95, r * 0.3); ctx.fill();
    ctx.fillStyle = '#3f9d3a'; oval(ctx, 0, r * 0.2, r * 1.08, r * 0.92); ctx.fill();
    ctx.fillStyle = '#8be05f'; oval(ctx, 0, r * 0.12, r, r * 0.84); ctx.fill();
    ctx.fillStyle = '#d9f7a8'; oval(ctx, 0, r * 0.45, r * 0.6, r * 0.38); ctx.fill();
    [-1, 1].forEach(function (d) {
      ctx.fillStyle = '#3f9d3a'; disc(ctx, d * r * 0.5, -r * 0.6, r * 0.42); ctx.fill();
      ctx.fillStyle = '#ffffff'; disc(ctx, d * r * 0.5, -r * 0.62, r * 0.33); ctx.fill();
      ctx.fillStyle = '#1d2b36'; disc(ctx, d * r * 0.5, -r * 0.58, r * 0.17); ctx.fill();
      ctx.fillStyle = '#ffffff'; disc(ctx, d * r * 0.5 + r * 0.06, -r * 0.66, r * 0.06); ctx.fill();
      ctx.fillStyle = 'rgba(255, 120, 150, 0.55)'; disc(ctx, d * r * 0.68, r * 0.12, r * 0.14); ctx.fill();
    });
    ctx.strokeStyle = '#1d5b2a'; ctx.lineWidth = Math.max(1.5, s * 0.03); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.3, 0.25, Math.PI - 0.25); ctx.stroke();
    ctx.restore();
  }
  function bud(ctx, cx, cy, s, open, t) { // a lotus bud; open: 0 closed to 1 in bloom
    var r = s * 0.4, lotus = pic(ASSETS.lotus);
    ctx.save(); ctx.translate(cx, cy);
    if (open >= 1 && lotus) { stamp(ctx, lotus, 0, 0, s * 0.98); ctx.restore(); return; }
    var k = Math.max(0, Math.min(1, open)), pulse = k ? 1 : 1 + 0.04 * Math.sin(t * 3 + cx);
    ctx.scale(pulse, pulse);
    var im = pic(ASSETS.bud);
    if (im && lotus) { // the closed bud swells and gives way to the flower
      var a0 = ctx.globalAlpha;
      if (k > 0) { ctx.globalAlpha = a0 * Math.min(1, k * 1.6); stamp(ctx, lotus, 0, 0, s * (0.4 + 0.58 * k)); }
      if (k < 0.7) { ctx.globalAlpha = a0 * (1 - k / 0.7); stamp(ctx, im, 0, -s * 0.03, s * (0.98 + 0.4 * k)); }
      ctx.restore(); return;
    }
    ctx.fillStyle = 'rgba(255, 190, 220, 0.35)'; disc(ctx, 0, 0, r * 1.05); ctx.fill();
    for (var p = 0; p < 8; p++) { // petals swing out as it opens
      ctx.save(); ctx.rotate(p * TAU / 8 * k + (1 - k) * (p - 3.5) * 0.09);
      ctx.fillStyle = p % 2 ? '#ffd9ec' : '#ff8fc0';
      oval(ctx, 0, -r * (0.25 + 0.4 * k), r * (0.3 + 0.08 * k), r * (0.72 - 0.1 * k)); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#ff6fa8'; oval(ctx, 0, -r * 0.2 * (1 - k), r * 0.3 * (1 - k), r * 0.72 * (1 - k)); ctx.fill();
    if (k > 0.3) { ctx.fillStyle = '#ffd23f'; disc(ctx, 0, 0, r * 0.26 * k); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'; ctx.lineWidth = Math.max(1.5, s * 0.03);
    if (!k) { disc(ctx, 0, 0, r * 1.05); ctx.stroke(); }
    ctx.restore();
  }

  function sun(ctx, cx, cy, s, n, t) { // a sunflower: asleep, or awake (n) and about to burst
    var im = pic(n ? ASSETS.sun : ASSETS.sunBud), sway = Math.sin(t * (n ? 5 : 1.6) + cx) * (n ? 0.09 : 0.04), k = n ? 1.04 + 0.06 * Math.sin(t * 6) : 0.96;
    ctx.save(); ctx.translate(cx, cy);
    if (n) { ctx.fillStyle = 'rgba(255, 214, 70, ' + (0.3 + 0.14 * Math.sin(t * 6)) + ')'; disc(ctx, 0, 0, s * 0.62); ctx.fill(); }
    ctx.rotate(sway); ctx.scale(k, k);
    if (im) stamp(ctx, im, 0, 0, s * 1.02); else { ctx.fillStyle = n ? '#ffc928' : '#7fae4a'; disc(ctx, 0, 0, s * 0.36); ctx.fill(); ctx.fillStyle = '#7a4312'; disc(ctx, 0, 0, s * 0.18); ctx.fill(); }
    ctx.restore();
  }
  function bigCrown(ctx, cx, cy, s, t) { // the crown a frog wears, floating over its head
    var im = pic(ASSETS.crown);
    ctx.save(); ctx.translate(cx, cy + Math.sin(t * 3) * s * 0.03); ctx.rotate(Math.sin(t * 2) * 0.05);
    ctx.fillStyle = 'rgba(255, 220, 90, 0.28)'; oval(ctx, 0, 0, s * 0.46, s * 0.32); ctx.fill();
    if (im) stamp(ctx, im, 0, 0, s * 0.8); else crown(ctx, 0, 0, s * 0.25);
    ctx.restore();
  }

  window.FrogDraw = { sun: sun, bigCrown: bigCrown, preload: preload, looks: looks,
    mud: mud, ice: ice, baby: baby, bud: bud,
    goalIcon: function (kind, size) {
      return toImage(size, function (ctx) {
        if (kind === 'mud') mud(ctx, size / 2, size / 2, size * 1.05, 1);
        else if (kind === 'glow') { var gb = pic(ASSETS.goldBug); if (gb) stamp(ctx, gb, size / 2, size / 2, size * 0.98); else crown(ctx, size / 2, size / 2, size * 0.38); }
        else if (kind === 'rescue') { var bp = pic(ASSETS.baby); if (bp) stamp(ctx, bp, size / 2, size / 2, size * 0.98); else baby(ctx, size / 2, size * 0.56, size * 1.1, 0, 0); }
        else bud(ctx, size / 2, size / 2, size * 1.1, 0, 0);
      });
    },
    COL: COL, pad: pad, rock: rock, bug: bug, item: item, frog: frog, crown: crown, star: star,
    background: background, splash: splash, goldBug: goldBug,
    picture: function (name) { return pic(ASSETS[name]); }, // a loaded picture, or null
    frogPic: function (c) { return pic((ASSETS.frogs[c] || {}).idle); },
    art: function (name) { return src(ASSETS[name]); },
    itemIcon: function (k, size) { return src(ASSETS.items[k]) || toImage(size, function (ctx) { item(ctx, k, size / 2, size / 2, size * 1.25, 0); }); },
    tokenIcon: function (c, size) { return src((ASSETS.tokenPics || [])[c]) || toImage(size, function (ctx) { bug(ctx, c, false, size / 2, size / 2, size * 1.4, 0, 0); }); },
    frogFace: function (c) { return src((ASSETS.frogs[c] || {}).idle); },
    crownIcon: function (size) { return src(ASSETS.goldBug) || toImage(size, function (ctx) { crown(ctx, size / 2, size / 2 + size * 0.05, size * 0.38); }); },
    frogIcon: function (c, size) { return src(ASSETS.marker) || src((ASSETS.frogs[c] || {}).idle) || toImage(size, function (ctx) { frog(ctx, { c: c, sx: 1, sy: 1, plain: true }, size / 2, size / 2 + size * 0.12, size * 1.0); }); }
  };
})();
