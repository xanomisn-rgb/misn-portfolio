/* Plucked strings, synthesised (Karplus-Strong). Nothing plays until the visitor touches the string. */
const Sound = (() => {
  let ac, out, on = true, last = 0; const cache = new Map();
  function init(){
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) { on = false; return; }
    ac = new AC(); out = ac.createGain(); out.gain.value = .5;
    const len = ac.sampleRate * 1.9 | 0, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const e = Math.pow(1 - i / len, 3.2); lp += ((Math.random() * 2 - 1) - lp) * .32; d[i] = lp * e; } }
    const cv = ac.createConvolver(); cv.buffer = ir; const wet = ac.createGain(); wet.gain.value = .55;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16;
    out.connect(comp); out.connect(cv); cv.connect(wet); wet.connect(comp); comp.connect(ac.destination);
  }
  function string(f){
    const k = Math.round(f * 2); if (cache.has(k)) return cache.get(k);
    const sr = ac.sampleRate, n = sr * 2.1 | 0, b = ac.createBuffer(1, n, sr), d = b.getChannelData(0);
    const P = sr / f, N = Math.floor(P), fr = P - N, buf = new Float32Array(N + 1); let lp = 0;
    for (let i = 0; i <= N; i++) { lp += ((Math.random() * 2 - 1) - lp) * .42; buf[i] = lp; }
    let i0 = 0, prev = 0; const loss = f < 150 ? .9965 : f < 300 ? .9945 : .991;
    for (let i = 0; i < n; i++) { const a = buf[i0], j = (i0 + 1) % (N + 1), v = a * (1 - fr) + buf[j] * fr; d[i] = a * Math.min(1, i / 40); buf[i0] = loss * (.52 * v + .48 * prev); prev = v; i0 = j; }
    cache.set(k, b); return b;
  }
  const SC = [0, 2, 5, 7, 9];
  const note = (deg, root) => 98 * Math.pow(2, (SC[((deg % 5) + 5) % 5] + 12 * Math.floor(deg / 5) + root) / 12);
  function pluck(deg, root, vel, pan, when){
    if (!on || !ac) return; const now = ac.currentTime; if (!when && now - last < .035) return; last = now;
    const s = ac.createBufferSource(); s.buffer = string(note(deg, root)); const g = ac.createGain(); g.gain.value = Math.min(1, vel);
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 + 4200 * vel;
    let tail = g; if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-.8, Math.min(.8, pan || 0)); g.connect(p); tail = p; }
    s.connect(f); f.connect(g); tail.connect(out); s.start(now + (when || 0));
  }
  function thump(){
    if (!on || !ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(46, t + .16); g.gain.setValueAtTime(.34, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g); g.connect(out); o.start(t); o.stop(t + .32);
  }
  return { init, pluck, thump, chord(root){ [0, 2, 4, 5, 7, 9].forEach((d, i) => pluck(d, root, .34, (i - 2.5) / 4, .02 + i * .055)); }, toggle(){ on = !on; if (on) init(); return on; }, get on(){ return on; } };
})();
