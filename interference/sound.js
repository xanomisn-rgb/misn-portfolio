// A drone tuned to the colour in view, and a hiss of grains when something is worn away.
const Sound = (() => {
  let ctx, master, voices = [], filter, grit, gritBand, pan, on = false;

  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0;
    const squeeze = ctx.createDynamicsCompressor(); master.connect(squeeze).connect(ctx.destination);

    const len = ctx.sampleRate * 4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
    }
    const hall = ctx.createConvolver(); hall.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = .55; hall.connect(wet).connect(master);

    pan = ctx.createStereoPanner(); pan.connect(master); pan.connect(hall);
    filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 500; filter.Q.value = 2.5;
    filter.connect(pan);

    [[.5, 'sine', .30, 0], [1, 'sawtooth', .055, -5], [1, 'sawtooth', .055, 6], [1.5, 'triangle', .09, 3], [2.25, 'sine', .05, -4], [4, 'sine', .018, 7]].forEach(([ratio, type, level, cents], i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      o.type = type; o.detune.value = cents; g.gain.value = level;
      l.frequency.value = .05 + i * .031; lg.gain.value = level * .45;   // slow beating between partials
      l.connect(lg).connect(g.gain); o.connect(g).connect(filter); o.start(); l.start();
      voices.push([o, ratio]);
    });

    const nb = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), n = nb.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() < .035 ? Math.random() * 2 - 1 : (Math.random() * 2 - 1) * .07;
    const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true;
    gritBand = ctx.createBiquadFilter(); gritBand.type = 'bandpass'; gritBand.frequency.value = 3800; gritBand.Q.value = .8;
    grit = ctx.createGain(); grit.gain.value = 0;
    src.connect(gritBand).connect(grit).connect(pan); src.start();
  }

  return {
    toggle() {
      if (!ctx) build();
      on = !on;
      ctx.resume();
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(on ? .5 : 0, ctx.currentTime, on ? 1.1 : .35);
      return on;
    },
    // pitch in Hz, x -1..1, light and wear 0..1
    set(pitch, x, light, wear) {
      if (!on) return;
      const t = ctx.currentTime;
      for (const [o, r] of voices) o.frequency.setTargetAtTime(pitch * r * (1 - wear * .06), t, .5);
      filter.frequency.setTargetAtTime(240 + light * 1300 * (1 - wear * .75), t, .25);
      pan.pan.setTargetAtTime(x * .55, t, .3);
      grit.gain.setTargetAtTime(wear * .30, t, .10);
      gritBand.frequency.setTargetAtTime(2400 + light * 2600, t, .2);
    },
    hush(h) { if (ctx && on) h ? ctx.suspend() : ctx.resume(); }
  };
})();
