/* Runs before the game's own files, only inside the iPhone app. It joins the page to the app around it:
   progress kept in the app as well, vibration with its own switch in settings, sound that comes back after a call,
   the sound clips, which a page inside an app can't fetch, and a bubble when a newer version is out. The game's own files stay as they are on the website. */
(function () {
  'use strict';
  var shell = window.ReactNativeWebView;
  function tell(m) { if (shell) shell.postMessage(JSON.stringify(m)); }

  // ---------- did it open well? ----------
  // Until the title screen stands, any error in a script and any missing game file makes this version a broken one, and
  // the app goes back to the version before it (src/App.js). Later errors don't count: by then the game is running.
  var state = 'opening';
  function broken(why) { if (state !== 'opening') return; state = 'broken'; tell({ t: 'broken', why: String(why).slice(0, 300) }); }
  window.addEventListener('error', function (e) {
    var el = e.target;
    if (el && el !== window && el.tagName) { if (el.tagName === 'SCRIPT') broken('missing ' + el.src); } // a picture alone is no reason
    else broken(e.message + ' ' + e.filename + ':' + e.lineno);
  }, true);
  window.FrogAppOpened = function () { // called by index.html when the loading screen goes
    if (state !== 'opening') return;
    var play = document.getElementById('btnTitlePlay');
    // style.css loads before this file can listen, so its colours show whether it came.
    if (!getComputedStyle(document.documentElement).getPropertyValue('--ink')) return broken('no style sheet');
    if (!window.FrogPond || !window.FrogCore || !window.FrogDaily || !play || !play.offsetWidth) return broken('no title screen');
    state = 'fine'; tell({ t: 'fine' });
  };

  // ---------- progress ----------
  var kept = window.FROG_SAVES || {}, set = Storage.prototype.setItem, drop = Storage.prototype.removeItem, OURS = 'frogpond.';
  try {
    Object.keys(kept).forEach(function (k) { set.call(localStorage, k, kept[k]); });
    for (var i = 0; i < localStorage.length; i++) { // something only the page knows: hand it over
      var k = localStorage.key(i);
      if (k.indexOf(OURS) === 0 && kept[k] === undefined) tell({ t: 'save', k: k, v: localStorage.getItem(k) });
    }
  } catch (e) { /* the page can't save; the app still does */ }
  Storage.prototype.setItem = function (k, v) {
    k = String(k); v = String(v);
    if (this === window.localStorage && k.indexOf(OURS) === 0) tell({ t: 'save', k: k, v: v });
    return set.call(this, k, v);
  };
  Storage.prototype.removeItem = function (k) {
    if (this === window.localStorage && String(k).indexOf(OURS) === 0) tell({ t: 'save', k: String(k), v: null });
    return drop.call(this, k);
  };

  // ---------- sound clips ----------
  var clips = window.FROG_CLIPS || {}, realFetch = window.fetch;
  window.fetch = function (url, o) {
    var m = /^assets\/([^?]+)/.exec(String(url)), b = m && clips[m[1]];
    if (!b) return realFetch.call(window, url, o);
    var s = atob(b), a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return Promise.resolve(new Response(a.buffer, { status: 200 }));
  };

  // ---------- pictures ----------
  // Pictures the game draws come from pictures.js instead of from files: an iPhone refuses to copy a picture file out of a
  // canvas, and the goal pictures (mud, buds, babies, fireflies) are made that way. Without this those ponds stay empty.
  var pics = window.FROG_PICTURES || {}, RealImage = window.Image, srcOf = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  window.Image = function (w, h) {
    var im = new RealImage(w, h);
    Object.defineProperty(im, 'src', { get: function () { return srcOf.get.call(im); }, set: function (v) { srcOf.set.call(im, pics[v] || v); } });
    return im;
  };
  window.Image.prototype = RealImage.prototype;
  // And if a picture still can't be copied, the pond goes on without that small picture.
  var copy = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toDataURL = function () {
    try { return copy.apply(this, arguments); }
    catch (e) { window.FROG_COPY_FAILED = String(e); return 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='; }
  };

  // ---------- sound after a call, an alarm or a trip to another app ----------
  var Ctx = window.AudioContext || window.webkitAudioContext, made = [];
  if (Ctx) {
    var Own = function (o) { var c = o ? new Ctx(o) : new Ctx(); made.push(c); return c; };
    Own.prototype = Ctx.prototype;
    window.AudioContext = window.webkitAudioContext = Own;
  }
  function each(fn) { made.forEach(function (c) { try { var p = fn(c); if (p && p.catch) p.catch(function () { /* the next tap tries again */ }); } catch (e) { /* same */ } }); }
  function wakeSound() { each(function (c) { return c.state !== 'running' && c.state !== 'closed' ? c.resume() : null; }); }
  document.addEventListener('touchend', wakeSound, true); // iOS may only allow it from a touch
  window.FrogApp = { wake: wakeSound, rest: function () { each(function (c) { return c.suspend(); }); } };

  // ---------- talking to the app (friends.js: alerts, invites, sharing) ----------
  // ask: a message to the app. hear: one from the app, kept until the game listens. Build 7 knows none of these and stays quiet;
  // window.FROG_SHELL, set by newer builds, says what the app around the page can do.
  var ear = null, unheard = [];
  if (window.FROG_SHELL && window.FROG_SHELL.share) window.FrogApp.share = function (text, link) { tell({ t: 'share', text: link ? text + ' ' + link : text }); }; // FrogShare in daily.js (version 38) looks for this
  window.FrogApp.ask = tell;
  window.FrogApp.hear = function (m) { if (ear) ear(m); else unheard.push(m); };
  window.FrogApp.listen = function (fn) { ear = fn; unheard.splice(0).forEach(function (m) { setTimeout(function () { fn(m); }, 0); }); };

  // ---------- vibration ----------
  var KEY = 'frogpond.feel', on = true, lastAt = 0, lastRank = 0;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* on */ }
  var RANK = { tick: 1, soft: 1, no: 2, click: 3, double: 3, thud: 4, jar: 5, lost: 6, won: 6, smash: 7 };
  function feel(what) { // a stronger one may follow at once; a weaker one waits its turn, so they never run into a buzz
    if (!on) return;
    var t = performance.now();
    if (t - lastAt < (RANK[what] > lastRank ? 15 : lastRank > 3 ? 160 : 45)) return;
    lastAt = t; lastRank = RANK[what];
    tell({ t: 'feel', v: what });
  }
  // The game already marks every moment with a sound, so the feel follows the sounds, heard or not.
  function pathNow() { var d = window.FrogPond && window.FrogPond.line(); return d ? d.path : null; }
  function inResult() { return !document.getElementById('result').hidden; }
  var ON = {
    tick: function () { if (pathNow()) feel('tick'); }, // a shape joins or leaves the line; the clock and the bar use this sound too
    ready: function () {
      var p = pathNow(); if (!p) return;
      var big = window.FrogCore.BITES.some(function (b) { return b[0] === p.length; });
      feel(big ? 'click' : 'double'); // the line reached a bigger ending, or it now ends beside another frog
    },
    starPop: function () { feel(inResult() ? 'click' : 'jar'); },
    crown: function () { feel('click'); },
    clap: function () { feel('thud'); },
    boom: function () { feel('thud'); },
    fly: function () { feel('thud'); },
    smash: function () { feel('smash'); },
    bonk: function () { feel('no'); },
    tap: function () { feel('soft'); },
    win: function () { feel('won'); },
    lose: function () { feel('lost'); }
  };
  function wrap(sfx) {
    Object.keys(ON).forEach(function (name) {
      var play = sfx[name]; if (!play) return;
      sfx[name] = function () { try { ON[name](); } catch (e) { /* never in the way of the game */ } return play.apply(this, arguments); };
    });
  }
  function addSwitch() {
    var voice = document.getElementById('btnVoice'); if (!voice) return;
    var b = document.createElement('button');
    b.id = 'btnFeel'; b.type = 'button'; b.className = voice.className;
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4h6a1.500 1.500 0 0 1 1.500 1.500v13A1.500 1.500 0 0 1 15 20H9a1.500 1.500 0 0 1-1.500-1.500v-13A1.500 1.500 0 0 1 9 4zM4.300 8.500v7M19.700 8.500v7M1.800 10.500v3M22.200 10.500v3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Buzz</span>';
    b.setAttribute('aria-label', 'Vibration');
    function show() { b.setAttribute('aria-pressed', String(on)); }
    b.addEventListener('click', function () {
      on = !on; show();
      try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* ignore */ }
      window.FrogAudio.start(); window.FrogAudio.sfx.tap(); // felt at once when it is switched on
    });
    show();
    // Four in one row are too narrow for their names, so the switches stand two by two.
    var row = document.createElement('div'); row.className = voice.parentNode.className;
    voice.parentNode.after(row); row.appendChild(voice); row.appendChild(b);
  }

  // ---------- a newer build ----------
  // The app calls this when a newer version of the game is on the phone, or when people can install a newer build
  // (src/App.js decides which, and what the button does). The bubble sits on the title screen, in the
  // red frog's mouth, and never stops anyone from playing. Closed, it stays away until the next day.
  var CLOSED = 'frogpond.update', bubble = null;
  function today() { return new Date().toDateString(); }
  window.FrogApp.update = function (build) {
    var mark = build + ' ' + today();
    try { if (localStorage.getItem(CLOSED) === mark) return; } catch (e) { /* show it */ }
    if (bubble) return;
    bubble = document.createElement('div');
    bubble.id = 'appUpdate'; bubble.setAttribute('role', 'status');
    bubble.innerHTML = '<style>' +
      '#appUpdate { position: absolute; left: 0; right: 0; bottom: calc(50% + 14px); margin: 0 auto; z-index: 3; width: max-content; max-width: calc(100% - 32px); box-sizing: border-box; padding: 10px 14px 12px; text-align: center; color: var(--brown); background: #fff6dc; border: 4px solid var(--ink); border-radius: 22px; box-shadow: 0 5px 0 var(--ink), 0 14px 22px rgba(0, 10, 30, 0.35); animation: cardIn 0.35s cubic-bezier(0.3, 1.5, 0.5, 1); }' +
      '#appUpdate::after { content: ""; position: absolute; left: 36%; bottom: -13px; width: 18px; height: 18px; background: #fff6dc; border: solid var(--ink); border-width: 0 4px 4px 0; border-radius: 0 0 5px 0; transform: rotate(45deg); }' +
      '#appUpdate b { display: block; padding: 0 26px; font-family: var(--font-display); font-weight: 700; font-size: 19px; line-height: 1.2; }' +
      '#appUpdate .go { position: relative; z-index: 1; margin-top: 7px; padding: 6px 28px; font-size: 18px; border-radius: 18px; animation: none; }' +
      '#appUpdate .shut { position: absolute; right: -4px; top: -4px; width: 44px; height: 44px; padding: 0; background: none; border: 0; color: inherit; }' +
      '</style><b>New update available</b><button type="button" class="play-btn go">Update</button>' +
      '<button type="button" class="shut" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg></button>';
    bubble.querySelector('.go').addEventListener('click', function () { window.FrogAudio.sfx.tap(); tell({ t: 'update' }); });
    bubble.querySelector('.shut').addEventListener('click', function () {
      window.FrogAudio.sfx.tap();
      try { localStorage.setItem(CLOSED, mark); } catch (e) { /* it comes back at the next start */ }
      bubble.remove(); bubble = null;
    });
    document.getElementById('title').appendChild(bubble);
  };

  window.FrogAppReady = function () { wrap(window.FrogAudio.sfx); addSwitch(); tell({ t: 'shown' }); }; // called by index.html once every file has run
})();
