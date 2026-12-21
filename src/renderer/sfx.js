// Soft marimba-like sounds, made live with Web Audio (no sound files).
// pop: one gentle "ting" for the side notification. hello: two warm notes when the pet arrives.
// yay: a short happy run of three notes when a reminder is done.
(function () {
  let ctx = null;
  let master = null;

  function audio() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.22;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 5200;
      master.connect(lp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // A wooden bar: a round fundamental that rings a little, plus a quick bright 4th partial for the "tock".
  function note(at, freq, vol = 1, ring = 0.55) {
    const c = audio();
    const t = c.currentTime + at;
    const partials = [
      [1, 1, ring],
      [3.93, 0.22, 0.09],
      [9.2, 0.05, 0.03],
    ];
    for (const [mul, amp, dur] of partials) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = freq * mul;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * amp, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  const safe = (fn) => () => {
    try {
      fn();
    } catch (e) {
      /* sound is optional */
    }
  };

  // notes from a major pentatonic scale, so every sound feels friendly
  const G5 = 784;
  const C6 = 1046.5;
  const D6 = 1174.7;
  const E6 = 1318.5;
  const G6 = 1568;

  window.Sfx = {
    pop: safe(() => note(0, E6, 0.8, 0.45)),
    hello: safe(() => {
      note(0, G5, 0.85);
      note(0.14, C6, 0.9, 0.7);
    }),
    // three slow falling notes, a little sad
    sad: safe(() => {
      note(0, E6, 0.6, 0.6);
      note(0.26, C6, 0.6, 0.6);
      note(0.52, 880, 0.65, 0.95); // A5
    }),
    yay: safe(() => {
      note(0, C6, 0.7, 0.35);
      note(0.09, E6, 0.7, 0.35);
      note(0.18, G6, 0.75, 0.6);
      note(0.18, D6, 0.25, 0.4);
    }),
  };
})();
