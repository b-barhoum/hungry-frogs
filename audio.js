/* All sound is made in the browser with WebAudio: no audio files.
   FrogAudio.sfx.<name>() plays an effect; FrogAudio.music runs the loop. */
(function () {
  'use strict';
  var ac = null, sfxOut = null, musicOut = null, musicTone = null, MUSIC_VOL = 0.55;
  var soundOn = true, musicOn = true;
  var PENTA = [0, 2, 4, 7, 9]; // major pentatonic steps

  function start() { // must be called from a tap or key press
    primeVoice();
    if (ac) loadClips();
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ac = new AC();
      var comp = ac.createDynamicsCompressor();
      comp.connect(ac.destination);
      sfxOut = ac.createGain(); sfxOut.gain.value = soundOn ? 0.9 : 0; sfxOut.connect(comp);
      musicTone = ac.createBiquadFilter(); musicTone.type = 'lowpass'; musicTone.frequency.value = 3800; musicTone.Q.value = 0.4; musicTone.connect(comp);
      musicOut = ac.createGain(); musicOut.gain.value = musicOn ? MUSIC_VOL : 0; musicOut.connect(musicTone);
      music.begin();
    } catch (e) { ac = null; }
  }

  function hz(semis) { return 261.63 * Math.pow(2, semis / 12); } // semitones above middle C
  function penta(i) { return PENTA[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5); }

  function tone(o) { // {f, f2, type, at, dur, vol, out}
    if (!ac) return;
    var t = ac.currentTime + (o.at || 0), osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(g); g.connect(o.out || sfxOut);
    osc.start(t); osc.stop(t + o.dur + 0.03);
  }

  var noiseBuf = null;
  function noise(o) { // {at, dur, vol, f, q, f2, out}
    if (!ac) return;
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var t = ac.currentTime + (o.at || 0), src = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf;
    flt.type = 'bandpass'; flt.frequency.setValueAtTime(o.f || 1200, t); flt.Q.value = o.q || 1;
    if (o.f2) flt.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.15, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(flt); flt.connect(g); g.connect(o.out || sfxOut);
    src.start(t); src.stop(t + o.dur + 0.03);
  }

  function buzz(ms) { try { if (soundOn && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not supported */ } }

  var sfx = {
    // n: how many bugs this move so far, so a chain climbs the scale. c: frog colour picks the starting note.
    eat: function (n, c) {
      var step = Math.min(n - 1, 19) + [0, 1, 2, 3][c || 0];
      var f = hz(penta(step));
      tone({ f: f, type: 'triangle', dur: 0.16, vol: 0.22 });
      tone({ f: f * 2, type: 'sine', dur: 0.09, vol: 0.08 });
      noise({ dur: 0.035, vol: 0.05, f: 3000, q: 0.7 });
      buzz(6);
    },
    leap: function (steps) {
      noise({ dur: 0.12 + 0.03 * steps, vol: 0.07, f: 500, f2: 1800, q: 0.8 });
      tone({ f: 170, f2: 300, type: 'sine', dur: 0.1, vol: 0.12 });
    },
    land: function () {
      tone({ f: 520, f2: 130, type: 'sine', dur: 0.11, vol: 0.2 });
      noise({ dur: 0.07, vol: 0.06, f: 900, q: 0.6 });
    },
    croak: function (c) {
      var f = [98, 110, 123, 87][c || 0];
      tone({ f: f, f2: f * 1.25, type: 'sawtooth', dur: 0.07, vol: 0.07 });
      tone({ f: f * 1.1, f2: f * 1.5, type: 'sawtooth', dur: 0.09, vol: 0.07, at: 0.09 });
    },
    bonk: function () { tone({ f: 150, f2: 90, type: 'triangle', dur: 0.12, vol: 0.16 }); },
    paint: function () {
      for (var i = 0; i < 6; i++) tone({ f: hz(penta(5 + i)), type: 'sine', dur: 0.22, vol: 0.12, at: i * 0.035 });
      noise({ dur: 0.3, vol: 0.05, f: 2500, f2: 6000, q: 2 });
    },
    star: function () {
      tone({ f: hz(24), type: 'sine', dur: 0.5, vol: 0.16 });
      tone({ f: hz(31), type: 'sine', dur: 0.6, vol: 0.14, at: 0.07 });
      tone({ f: hz(36), type: 'triangle', dur: 0.5, vol: 0.06, at: 0.12 });
    },
    fly: function () {
      noise({ dur: 0.28, vol: 0.14, f: 500, f2: 5000, q: 3 });
      tone({ f: 320, f2: 1500, type: 'sawtooth', dur: 0.24, vol: 0.06 });
      buzz(20);
    },
    drop: function () {
      tone({ f: 1400, f2: 600, type: 'sine', dur: 0.3, vol: 0.1 });
      tone({ f: hz(19), type: 'triangle', dur: 0.3, vol: 0.16, at: 0.34 });
      tone({ f: hz(24), type: 'triangle', dur: 0.4, vol: 0.14, at: 0.42 });
    },
    crown: function (n) { // 1, 2, 3: one note more each time
      var notes = [12, 16, 19, 24];
      for (var i = 0; i < n; i++) tone({ f: hz(notes[i]), type: 'triangle', dur: 0.35, vol: 0.18, at: i * 0.09 });
      if (n >= 3) tone({ f: hz(24), type: 'sine', dur: 0.9, vol: 0.16, at: 0.3 });
      buzz(25);
    },
    callout: function (level) {
      [0, 4, 7].forEach(function (s, i) { tone({ f: hz(12 + s + level * 2), type: 'triangle', dur: 0.3, vol: 0.1, at: i * 0.02 }); });
    },
    buzz: function (n) { tone({ f: 170 + 14 * (n % 5), f2: 130, type: 'sawtooth', dur: 0.14, vol: 0.012 }); },
    arrive: function () { tone({ f: hz(penta(12 + Math.floor(Math.random() * 4))), type: 'sine', dur: 0.05, vol: 0.025 }); },
    tick: function (i) { tone({ f: hz(penta(8 + (i % 8))), type: 'square', dur: 0.05, vol: 0.05 }); },
    card: function () {
      noise({ dur: 0.35, vol: 0.08, f: 300, f2: 2400, q: 1 });
      [0, 7, 12].forEach(function (s, i) { tone({ f: hz(s), type: 'triangle', dur: 0.5, vol: 0.14, at: 0.05 + i * 0.05 }); });
    },
    bloom: function (i) { tone({ f: hz(penta(5 + (i % 12))), type: 'sine', dur: 0.35, vol: 0.07 }); },
    win: function () {
      [0, 4, 7, 12, 16].forEach(function (s, i) { tone({ f: hz(12 + s), type: 'triangle', dur: 0.4, vol: 0.16, at: i * 0.09 }); });
      tone({ f: hz(24), type: 'sine', dur: 1.1, vol: 0.14, at: 0.5 });
    },
    starPop: function (i) { tone({ f: hz(19 + i * 4), type: 'triangle', dur: 0.35, vol: 0.2 }); },
    lose: function () {
      tone({ f: hz(7), type: 'triangle', dur: 0.4, vol: 0.14 });
      tone({ f: hz(3), type: 'triangle', dur: 0.6, vol: 0.14, at: 0.22 });
    },
    power: function (c) { // a frog winds up before a big collection
      var base = [0, 4, 7, 9][c || 0];
      [0, 4, 7, 12].forEach(function (st, i) { tone({ f: hz(base + st), type: 'triangle', dur: 0.14, vol: 0.13, at: i * 0.05 }); });
      noise({ dur: 0.3, vol: 0.05, f: 600, f2: 3000, q: 1.5 });
    },
    splash: function () {
      tone({ f: 160, f2: 55, type: 'sine', dur: 0.35, vol: 0.4 });
      noise({ dur: 0.5, vol: 0.16, f: 1800, f2: 400, q: 0.6 });
      [0, 7, 12].forEach(function (st, i) { tone({ f: hz(12 + st), type: 'triangle', dur: 0.4, vol: 0.12, at: 0.05 + i * 0.05 }); });
      buzz(40);
    },
    smash: function () {
      tone({ f: 130, f2: 32, type: 'sine', dur: 0.8, vol: 0.55 });
      tone({ f: 65, f2: 30, type: 'triangle', dur: 0.6, vol: 0.3 });
      noise({ dur: 0.9, vol: 0.25, f: 3000, f2: 250, q: 0.5 });
      [0, 4, 7, 12, 16, 19, 24].forEach(function (st, i) { tone({ f: hz(st), type: 'triangle', dur: 0.5, vol: 0.13, at: 0.12 + i * 0.045 }); });
      buzz(120);
    },
    boom: function () { // the bomb beetle and the Chef's power
      tone({ f: 150, f2: 45, type: 'sine', dur: 0.4, vol: 0.45 });
      noise({ dur: 0.45, vol: 0.2, f: 2400, f2: 300, q: 0.5 });
      buzz(60);
    },
    rainbow: function () { // the rainbow bug: a run up the scale
      [0, 2, 4, 7, 9, 12, 14, 16].forEach(function (st, i) { tone({ f: hz(12 + st), type: 'triangle', dur: 0.22, vol: 0.11, at: i * 0.045 }); });
      noise({ dur: 0.5, vol: 0.04, f: 3000, f2: 6000, q: 2 });
    },
    ready: function () { // a frog's power has filled
      [7, 12, 19].forEach(function (st, i) { tone({ f: hz(st), type: 'sine', dur: 0.25, vol: 0.14, at: i * 0.07 }); });
    },
    shuffle: function () { noise({ dur: 0.45, vol: 0.09, f: 900, f2: 2600, q: 1.2 }); tone({ f: hz(7), f2: hz(14), type: 'sine', dur: 0.3, vol: 0.08 }); },
    chain: function (n) { // a chain grows: two quick notes, higher each time
      tone({ f: hz(penta(8 + 2 * Math.min(n, 8))), type: 'triangle', dur: 0.12, vol: 0.14 });
      tone({ f: hz(penta(10 + 2 * Math.min(n, 8))), type: 'triangle', dur: 0.16, vol: 0.12, at: 0.07 });
    },
    tumble: function () { noise({ dur: 0.18, vol: 0.05, f: 1400, f2: 500, q: 0.9 }); },
    clap: function () { noise({ dur: 0.07, vol: 0.2, f: 2200, q: 0.7 }); tone({ f: hz(19), type: 'triangle', dur: 0.14, vol: 0.12, at: 0.02 }); }, // a high five
    fight: function () { // a scuffle: three low thumps under a rattle
      noise({ dur: 0.5, vol: 0.08, f: 500, f2: 1800, q: 0.8 });
      for (var k = 0; k < 3; k++) tone({ f: 140 - 14 * k, f2: 70, type: 'triangle', dur: 0.12, vol: 0.2, at: 0.1 + k * 0.17 });
    },
    flame: function (n) { noise({ dur: 0.16, vol: 0.06, f: 900, f2: 3200, q: 1 }); tone({ f: hz(penta(9 + n)), type: 'triangle', dur: 0.2, vol: 0.13, at: 0.03 }); },
    fizzle: function () { noise({ dur: 0.3, vol: 0.06, f: 3000, f2: 500, q: 0.8 }); tone({ f: hz(7), f2: hz(0), type: 'sine', dur: 0.25, vol: 0.08 }); },
    frenzy: function () { // the meter is full: a quick run up and a whoosh
      for (var k = 0; k < 5; k++) tone({ f: hz(penta(10 + k)), type: 'triangle', dur: 0.14, vol: 0.14, at: k * 0.06 });
      noise({ dur: 0.5, vol: 0.09, f: 700, f2: 4200, q: 0.9, at: 0.1 });
    },
    tap: function () { tone({ f: 660, type: 'sine', dur: 0.05, vol: 0.08 }); }
  };

  // Background loop: chill house. A soft kick on every beat, hats between the
  // beats, a clap on two and four, a deep bass that answers the kick, warm chords
  // that swell between the kicks, a few short chord stabs and a sparse melody
  // with an echo. Everything goes through a low-pass filter so nothing is sharp.
  var music = (function () {
    var BARS = [ // two bars each
      { bass: -22, chord: [-7, -3, 0, 4] },  // D minor 9
      { bass: -17, chord: [-7, -1, 4, 9] },  // G 13
      { bass: -24, chord: [-8, -5, -1, 2] }, // C major 9
      { bass: -15, chord: [-5, -1, 0, 4] }   // A minor 9
    ];
    var LEAD = [4, 7, 9, 12, 14, 16];
    var STABS = [3, 6, 11]; // sixteenths of the bar where a chord stab falls
    var CALM = 116, LIVELY = 122;
    var step = 0, nextT = 0, timer = null, bpm = CALM, lively = false, duck = 1, lastLead = 2;
    function keys(note, at, vol, dur, attack) { // soft electric piano
      var f = hz(note);
      tone({ f: f, type: 'sine', dur: dur, vol: vol, at: at, out: musicOut, attack: attack || 0.012 });
      tone({ f: f * 1.004, type: 'sine', dur: dur * 0.9, vol: vol * 0.5, at: at, out: musicOut, attack: attack || 0.012 });
      if (!attack) tone({ f: f * 2, type: 'sine', dur: dur * 0.35, vol: vol * 0.22, at: at, out: musicOut, attack: 0.006 });
    }
    function schedule() {
      if (!ac) return;
      while (nextT < ac.currentTime + 0.3) {
        var six = 60 / bpm / 4, i = step % 16, barN = Math.floor(step / 16), bar = BARS[Math.floor(barN / 2) % 4];
        var at = Math.max(0, nextT - ac.currentTime), beat = i % 4;
        if (beat === 0) tone({ f: 112, f2: 43, type: 'sine', dur: 0.24, vol: 0.32 * duck, at: at, out: musicOut }); // kick, four to the bar
        if (i === 4 || i === 12) { // clap on two and four
          noise({ dur: 0.1, vol: 0.055 * duck, f: 1700, q: 0.9, at: at, out: musicOut });
          noise({ dur: 0.08, vol: 0.035 * duck, f: 2300, q: 0.9, at: at + 0.013, out: musicOut });
        }
        if (beat === 2) noise({ dur: 0.05, vol: 0.05 * duck, f: 8000, q: 1.5, at: at, out: musicOut }); // hat between the beats
        else if (i % 2) noise({ dur: 0.02, vol: (lively ? 0.024 : 0.011) * duck, f: 9000, q: 2, at: at, out: musicOut }); // shaker
        if (beat === 2) tone({ f: hz(bar.bass), type: 'triangle', dur: six * 1.8, vol: 0.2 * duck, at: at, out: musicOut, attack: 0.015 }); // bass answers the kick
        if (i === 15 && barN % 2) tone({ f: hz(bar.bass + 12), type: 'triangle', dur: six * 0.9, vol: 0.11 * duck, at: at, out: musicOut, attack: 0.01 });
        if (i === 11 && barN % 2 === 0) tone({ f: hz(bar.bass + 7), type: 'triangle', dur: six * 0.9, vol: 0.09 * duck, at: at, out: musicOut, attack: 0.01 });
        if (beat === 1) bar.chord.forEach(function (n) { keys(n, at, 0.03 * duck, six * 3.1, 0.11); }); // the pad swells after each kick
        if (STABS.indexOf(i) >= 0 && (barN % 4 !== 3 || i !== 11)) bar.chord.slice(1).forEach(function (n, j) { keys(n + 12, at + j * 0.006, 0.034 * duck, 0.24); });
        if (beat !== 0 && i % 2 === 0 || i === 3 || i === 11) {
          if (Math.random() < (barN % 4 < 2 ? 0.2 : 0.34)) { // a melody that moves by small steps, with an echo
            lastLead = Math.max(0, Math.min(LEAD.length - 1, lastLead + Math.floor(Math.random() * 3) - 1));
            keys(LEAD[lastLead], at, 0.055 * duck, 0.5);
            keys(LEAD[lastLead], at + six * 3, 0.022 * duck, 0.4);
            keys(LEAD[lastLead], at + six * 6, 0.01 * duck, 0.35);
          }
        }
        nextT += six; step++;
      }
    }
    return {
      begin: function () { if (timer) return; nextT = ac.currentTime + 0.1; timer = setInterval(schedule, 80); },
      setLively: function (on) { // the finish, a Frenzy and the Pond Smash: a touch faster and brighter
        lively = on; bpm = on ? LIVELY : CALM;
        if (musicTone) musicTone.frequency.setTargetAtTime(on ? 5200 : 3800, ac.currentTime, 0.3);
      },
      setDuck: function (v) { duck = v; }
    };
  })();

    // A cheer in a bright cartoon voice, spoken by the phone itself. Quiet when sound is off.
    // An iPhone only lets a page speak once it has spoken during a touch, so the first
    // touch says nothing, silently (primeVoice), and the cheers after it are allowed.
    var voiceReady = false, voice = null;
    function pickVoice() {
      try {
        var all = window.speechSynthesis.getVoices() || [];
        voice = all.filter(function (v) { return /^en/i.test(v.lang) && /Samantha|Karen|Daniel|Google US English/i.test(v.name); })[0] || all.filter(function (v) { return /^en/i.test(v.lang); })[0] || null;
      } catch (e) { voice = null; }
    }
    function primeVoice() {
      if (voiceReady || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      voiceReady = true;
      try {
        pickVoice();
        if (window.speechSynthesis.addEventListener) window.speechSynthesis.addEventListener('voiceschanged', pickVoice);
        var u = new SpeechSynthesisUtterance(' '); u.volume = 0;
        window.speechSynthesis.speak(u);
      } catch (e) { /* no voice on this device */ }
    }
    // Recorded cheers: assets/voice-1.mp3 to voice-5.mp3, played like any other sound, so
    // they work where the phone will not speak. clip(n) is true if that recording played.
    var clips = {}, VOICE_VOL = 0.525;
    function loadClips() {
      if (!ac || clips.asked) return;
      clips.asked = true;
      [1, 2, 3, 4, 5].forEach(function (n) {
        try {
          fetch('assets/voice-' + n + '.mp3' + (window.FROG_VERSION ? '?v=' + window.FROG_VERSION : '')).then(function (r) { return r.ok ? r.arrayBuffer() : null; }).then(function (buf) {
            if (buf) ac.decodeAudioData(buf, function (d) { clips[n] = d; }, function () { /* this one stays silent */ });
          }).catch(function () { /* this one stays silent */ });
        } catch (e) { /* no fetch here */ }
      });
    }
    function clip(n) {
      if (!ac || !clips[n]) return false;
      if (!soundOn) return true;
      try {
        if (clips.playing) { try { clips.playing.stop(); } catch (e) { /* already over */ } }
        var src = ac.createBufferSource(), g = ac.createGain();
        src.buffer = clips[n]; g.gain.value = VOICE_VOL; src.connect(g); g.connect(sfxOut || ac.destination);
        src.start(); clips.playing = src;
      } catch (e) { return false; }
      return true;
    }
    function say(text, n) {
      if (n && clip(n)) return;
      try {
        if (!soundOn || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
        var u = new SpeechSynthesisUtterance(text);
        if (!voice) pickVoice();
        if (voice) u.voice = voice;
        u.pitch = 1.6; u.rate = 1.1; u.volume = 1; u.lang = voice ? voice.lang : 'en-US';
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        if (window.speechSynthesis.speaking) window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      } catch (e) { /* no voice on this device */ }
    }
    // A rising run of bright notes and a chord on top; bigger lines get a longer run.
    function fanfare(level) {
      var n = 3 + Math.min(4, level) * 2;
      for (var i = 0; i < n; i++) tone({ f: hz(penta(5 + i)), type: 'triangle', dur: 0.16, vol: 0.2, at: i * 0.055 });
      [0, 4, 7, 12].forEach(function (s2) { tone({ f: hz(12 + s2), type: 'square', dur: 0.5, vol: 0.07, at: n * 0.055 }); });
      tone({ f: 90, f2: 45, type: 'sine', dur: 0.3, vol: 0.4 });
    }
  window.FrogAudio = {
    start: start, sfx: sfx, music: music,
    say: say, fanfare: fanfare, primeVoice: primeVoice, loadClips: loadClips,
    setSound: function (on) { soundOn = on; if (sfxOut) sfxOut.gain.value = on ? 0.9 : 0; },
    hush: function (on) { if (sfxOut) sfxOut.gain.setTargetAtTime(!soundOn ? 0 : on ? 0.12 : 0.9, ac.currentTime, 0.02); }, // effects drop low while a waiting move hurries the last one along
    setMusic: function (on) { musicOn = on; if (musicOut) musicOut.gain.value = on ? MUSIC_VOL : 0; }
  };
})();
