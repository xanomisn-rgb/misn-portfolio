/* Everything heard is synthesised. Nothing exists until the visitor turns sound on. */
{
let ac, master, beds = [], noiseBuf, live = {}, on = false, current = 0;

const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
const filt = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
const osc = (type, f, to, det = 0) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(); return o; };
const noise = to => { const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true; n.loopStart = Math.random(); n.connect(to); n.start(0, Math.random() * 3); return n; };
const lfo = (rate, depth, param) => osc('sine', rate, (() => { const g = ac.createGain(); g.gain.value = depth; g.connect(param); return g; })());

function build() {
  ac = new (window.AudioContext || window.webkitAudioContext)();
  master = ac.createGain(); master.gain.value = 0;
  const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const bed = () => { const g = gain(0, master); beds.push(g); return g; };
  let b, g;

  // Blackout: night air and engines out of step with each other
  b = bed(); g = gain(.05, filt('lowpass', 420, .5, b)); noise(g); lfo(.07, .025, g.gain);
  const eng = gain(.10, filt('lowpass', 210, .8, b)); osc('sawtooth', 73, eng); osc('sawtooth', 74.4, eng); osc('sawtooth', 110.2, eng); lfo(.05, .05, eng.gain);
  live.servo = gain(0, filt('bandpass', 340, 3, b)); osc('sawtooth', 114, live.servo);

  // Phosphor: mains hum, valve hiss, an echo that rises when the bearing is true
  b = bed(); g = gain(.09, b); osc('sine', 50, g); osc('sine', 100, g); g = gain(.012, filt('highpass', 3800, .4, b)); noise(g);
  live.echo = gain(0, b); osc('sine', 587, live.echo); osc('sine', 590.5, live.echo);

  // Tracer: inside the aircraft
  b = bed(); g = gain(.12, filt('lowpass', 300, .7, b)); osc('sawtooth', 58, g); osc('sawtooth', 58.9, g); osc('sawtooth', 87.3, g); g = gain(.06, filt('bandpass', 700, .5, b)); noise(g);
  live.write = gain(0, filt('bandpass', 2300, 6, b)); noise(live.write);

  // Ember: fire
  b = bed(); g = gain(.14, filt('lowpass', 190, .6, b)); noise(g); lfo(.19, .06, g.gain); g = gain(.03, filt('bandpass', 900, .5, b)); noise(g); live.fire = b;

  // Signal: open water
  b = bed(); g = gain(.07, filt('lowpass', 560, .4, b)); noise(g); lfo(.11, .045, g.gain);
  live.key = gain(0, filt('lowpass', 1400, .6, b)); osc('sine', 640, live.key); osc('sine', 1280, gain(.12, live.key));

  // Dawn: surf
  b = bed(); g = gain(.15, filt('lowpass', 900, .3, b)); noise(g); lfo(.13, .10, g.gain); g = gain(.05, filt('lowpass', 170, .5, b)); noise(g);

  // Flash: what is left of hearing
  b = bed(); g = gain(.010, b); osc('sine', 5200, g); osc('sine', 5216, g);

  // Vigil: held breath
  b = bed(); g = gain(.050, filt('lowpass', 900, .3, b)); [110, 164.8, 220, 246.9, 329.6].forEach((f, i) => { const v = gain(.7 / (1 + i * .5), g); osc('sine', f, v, i * 2 - 4); lfo(.04 + i * .013, .28 / (1 + i * .5), v.gain); });
}

const ramp = (p, v, t = .25) => p.setTargetAtTime(v, ac.currentTime, t);
function mix() { beds.forEach((g, i) => ramp(g.gain, i === current ? 1 : 0, .7)); }

function crackle(strength) {
  if (!on || current !== 3) return;
  const n = ac.createBufferSource(); n.buffer = noiseBuf;
  const e = ac.createGain(), f = filt('bandpass', 1200 + Math.random() * 3800, 2, e); e.connect(live.fire); n.connect(f);
  const t = ac.currentTime; e.gain.setValueAtTime(strength, t); e.gain.exponentialRampToValueAtTime(.0004, t + .02 + Math.random() * .05);
  n.start(t, Math.random() * 3, .09);
}
function shutter() {
  if (!on || current !== 4) return;
  const n = ac.createBufferSource(); n.buffer = noiseBuf; const e = ac.createGain(), f = filt('bandpass', 2600, 1.4, e); e.connect(master); n.connect(f);
  const t = ac.currentTime; e.gain.setValueAtTime(.10, t); e.gain.exponentialRampToValueAtTime(.0004, t + .035); n.start(t, Math.random() * 3, .05);
}

// loose glass: short inharmonic rings, more of them the faster the pieces move
function ring(v) {
  const t = ac.currentTime, f = 1700 * Math.pow(2, Math.random() * 1.7), e = ac.createGain(), pan = ac.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - .8; e.connect(pan); pan.connect(master);
  [1, 2.76, 5.4].forEach((m, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m; g.gain.value = 1 / (1 + i * 2.2); o.connect(g); g.connect(e); o.start(t); o.stop(t + 1.3); });
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v, t + .003); e.gain.exponentialRampToValueAtTime(.0002, t + .35 + Math.random() * .8);
}

window.SOUND = {
  get on() { return on; },
  toggle() { if (!ac) build(); on = !on; ac.resume(); ramp(master.gain, on ? .62 : 0, .4); mix(); return on; },
  scene(i) { current = i; if (ac) mix(); },
  live(s) { // called once per frame with the state of the scene
    if (!on) return;
    ramp(live.servo.gain, Math.min(.05, s.speed * .05), .12);
    ramp(live.echo.gain, s.echo * .035, .12);
    ramp(live.write.gain, Math.min(.05, s.speed * .06), .1);
    if (s.glass > .03 && Math.random() < Math.min(.22, s.glass * .30)) ring(.004 + Math.random() * .014);
    if (current === 3 && Math.random() < .12 + Math.min(.4, s.speed * .4)) crackle(.03 + Math.random() * .10);
  },
  key(down) { if (!on) return; ramp(live.key.gain, down ? .055 : 0, .006); shutter(); },
};
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : on && ac.resume(); });
}
