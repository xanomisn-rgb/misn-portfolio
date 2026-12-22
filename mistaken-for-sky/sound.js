// Generated night: air, crickets, a filament, and wings that beat in time with the ones on screen.
window.NightSound = class {
  constructor() {
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)();
    const out = this.out = c.createGain(); out.gain.value = 0;
    const comp = c.createDynamicsCompressor(); out.connect(comp).connect(c.destination);

    const len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let a = 0, b = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; a = .985 * a + .015 * w; b = .9 * b + .1 * w; d[i] = a * 5 + b * .5; }
    const noise = () => { const n = c.createBufferSource(); n.buffer = buf; n.loop = true; n.start(0, Math.random() * 3); return n; };
    const gain = (v, to = out) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const filt = (type, f, q, to) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
    const osc = (f, to, type = 'sine') => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };

    this.air = gain(.16); this.airF = filt('lowpass', 420, .4, this.air); noise().connect(this.airF);
    this.hum = gain(0); osc(100, gain(.5, this.hum)); osc(200.4, gain(.22, this.hum)); osc(301, gain(.08, this.hum), 'triangle');

    // moonlight: an open fifth, slightly out of true
    this.moon = gain(0); const mf = filt('lowpass', 900, .5, this.moon);
    [73.4, 110.2, 146.6, 220.6, 329.2].forEach((f, i) => { const g = gain(.16 / (1 + i * .5), mf); osc(f, g); osc(f * 1.003, g); osc(.05 + i * .023, gain(.05, g.gain)); });

    this.wings = [-.6, .6, -.25, .3].map(p => {
      const pan = c.createStereoPanner(); pan.pan.value = p; pan.connect(out);
      const g = gain(0, pan); noise().connect(filt('bandpass', 170, .8, g)); return { g, pan };
    });
    this.crickets = gain(.02);
    this.next = [0, .7, 1.6]; this.pitch = [4180, 4560, 3890]; this.osc = osc;
  }
  chirp(i, t) {
    const c = this.c, p = c.createStereoPanner(); p.pan.value = [-.8, .7, .2][i]; p.connect(this.crickets);
    const g = c.createGain(); g.gain.value = 0; g.connect(p); const o = c.createOscillator(); o.frequency.value = this.pitch[i]; o.connect(g);
    const n = 3 + (Math.random() * 3 | 0);
    for (let k = 0; k < n; k++) { const s = t + k * .058; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(1, s + .012); g.gain.linearRampToValueAtTime(0, s + .04); }
    o.start(t); o.stop(t + n * .058 + .05);
  }
  ping(x) { // a bat's sweep, brought down to where people can hear it
    const c = this.c, t = c.currentTime, p = c.createStereoPanner(); p.pan.value = x; p.connect(this.out);
    [[0, .09], [.34, .03], [.62, .014], [.97, .007]].forEach(([d, v]) => { const g = c.createGain(), o = c.createOscillator(); g.connect(p); o.connect(g); g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(v, t + d + .006); g.gain.exponentialRampToValueAtTime(1e-4, t + d + .13);
      o.frequency.setValueAtTime(7200, t + d); o.frequency.exponentialRampToValueAtTime(1900, t + d + .1); o.start(t + d); o.stop(t + d + .15); });
  }
  tink(on) {
    const c = this.c, t = c.currentTime;
    [2310, 3470, 5230].forEach((f, i) => { const g = c.createGain(); g.connect(this.out); g.gain.setValueAtTime(.05 / (i + 1), t); g.gain.exponentialRampToValueAtTime(1e-4, t + (on ? .5 : .16));
      const o = c.createOscillator(); o.frequency.value = f * (on ? 1 : .72); o.connect(g); o.start(t); o.stop(t + .55); });
  }
  set(on) { this.on = on; if (on) this.c.resume(); this.out.gain.setTargetAtTime(on ? .85 : 0, this.c.currentTime, on ? .9 : .25); }
  // beats: [{v: wing speed 0..1, near: 0..1, x: -1..1}]
  frame(lamp, moon, beats) {
    if (!this.on) return; const t = this.c.currentTime, to = (p, v, k = .4) => p.setTargetAtTime(v, t, k);
    to(this.hum.gain, lamp * .035, .1); to(this.moon.gain, moon * .15, 1.6); to(this.crickets.gain, .012 + moon * .022, 1.2);
    to(this.airF.frequency, 340 + 160 * Math.sin(t * .13) + moon * 180, 1);
    this.wings.forEach((w, i) => { const b = beats[i]; to(w.g.gain, b ? b.v * b.near * .55 : 0, .012); if (b) to(w.pan.pan, b.x, .1); });
    this.next.forEach((n, i) => { if (t > n) { this.chirp(i, t + .02); this.next[i] = t + (.7 + Math.random() * 1.5) * (1 + i * .3); } });
  }
};
