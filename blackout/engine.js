/* Blackout. One dark space, eight lights, no page.
   Each light is painted live into a full-screen picture, and that picture is hung in the void as broken glass.
   The camera flies a curve between standpoints; only from a standpoint do the pieces close. */
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const NAMES = ['crew', 'radar', 'berlin', 'stal', 'wren', 'omaha', 'valve', 'vigil'], TITLES = ['Blackout', 'Phosphor', 'Tracer', 'Ember', 'Signal', 'Dawn', 'Flash', 'Vigil'];
const GLOW = [[.80, .90, 1], [.36, 1, .80], [1, .94, .84], [1, .46, .16], [1, .88, .68], [1, .83, .60], [1, 1, .98], [1, .62, .30]];
const N = NAMES.length, F = 1.5, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement, acts = $$('main section'), canvas = $('#light');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/* ---------- GL plumbing ---------- */
let W = 1, H = 1, scale = Math.min(devicePixelRatio || 1, 1.25), hdr, ms = 0, prog = {}, tex = {}, type = {}, fb = {}, world, emberBuf, emberVao, wordBuf, wordVao, bare, shards = [];
function compile(vs, fs) {
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); }
  return { p, u };
}
function target(w, h) {
  w = Math.max(2, w | 0); h = Math.max(2, h | 0);
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, hdr ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  return { t, f, w, h };
}
function picture(img) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
function pass(P, to, set) {
  gl.useProgram(P.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height);
  if (P.u.uRes) gl.uniform2f(P.u.uRes, to ? to.w : canvas.width, to ? to.h : canvas.height);
  set && set(P.u); gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function msaa(w, h) {
  const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, hdr ? gl.RGBA16F : gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
  gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
  return { f, c, d, w, h };
}
function resize(force) {
  W = innerWidth; H = innerHeight; const w = Math.round(W * scale), h = Math.round(H * scale);
  if (!gl || (!force && canvas.width === w && canvas.height === h && fb.main)) return;
  const reshaped = !fb.main || Math.abs(canvas.width / canvas.height - w / h) > .01; canvas.width = w; canvas.height = h;
  for (const k in fb) { gl.deleteFramebuffer(fb[k].f); gl.deleteTexture(fb[k].t); }
  if (world) { gl.deleteFramebuffer(world.f); gl.deleteRenderbuffer(world.c); gl.deleteRenderbuffer(world.d); }
  fb = { s0: target(w, h), s1: target(w, h), main: target(w, h), a1: target(w / 4, h / 4), b1: target(w / 4, h / 4), a2: target(w / 14, h / 14), b2: target(w / 14, h / 14), m0: target(w / 2, h / 2), m1: target(w / 2, h / 2), sh: target(w / 4, h / 4) };
  world = msaa(w, h);
  if (reshaped) { for (const k in type) gl.deleteTexture(type[k]); type = {}; shards.forEach(s => { gl.deleteBuffer(s.buf); gl.deleteVertexArray(s.vao); }); shards = NAMES.map((n, i) => shatter(i)); gl.bindBuffer(gl.ARRAY_BUFFER, wordBuf); gl.bufferData(gl.ARRAY_BUFFER, TYPE.points('Vigil', W / H, 7000), gl.STATIC_DRAW); }
}
function words(name) {
  if (type[name] && !(name === 'wren' && key.dirty)) return type[name];
  const w = Math.round(W * Math.min(1.25, scale)), h = Math.round(H * Math.min(1.25, scale)), c = TYPE.draw(name, w, h, rect(name), name === 'wren' ? key.shown || '' : ''); key.dirty = false;
  const t = type[name] || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); if (name === 'valve') gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, name === 'valve' ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return type[name] = t;
}

/* ---------- where each photograph stands ---------- */
function rect(name) {
  const p = PLATES[name]; if (!p) return [0, 0, 1, 1];
  const ar = p.w / p.h, tall = W / H < .85; let w, h, x, y;
  switch (name) {
    case 'crew': if (tall) { w = Math.max(W * 1.35, H * .5 * ar); h = w / ar; x = W * .60 - w * .592; } else { h = Math.min(H * .94, W * .66 / ar); w = h * ar; x = W * 1.015 - w; } y = H - h * .985; break;
    case 'radar': if (tall) { w = W * 1.55; h = w / ar; x = W * .5 - w * .50; y = H * .20; } else { w = Math.min(W * .92, H * 1.03 * ar); h = w / ar; x = W * 1.02 - w; y = H - h; } break;
    case 'berlin': w = Math.max(W * 1.12, H * 1.12 * ar); h = w / ar; x = (W - w) / 2; y = (H - h) / 2; break;
    case 'stal': w = Math.max(W * 1.05, H * .66 * ar); h = w / ar; x = tall ? W * .5 - w * .36 : (W - w) / 2; y = H - h * lerp(.955, .85, clamp((W / H - 1.4) * 2.8)); break;
    case 'wren': if (tall) { w = W * 1.42; h = w / ar; x = W * .02; y = H * .10; } else { h = Math.min(H * 1.14, W * .74); w = h * ar; x = W * .985 - w; y = Math.min(H * -.05, H - h * .93); } break;
    case 'omaha': w = Math.max(W * 1.08, H * 1.06 * ar); h = w / ar; x = tall ? W * .5 - w * .41 : (W - w) * .5; y = H * (tall ? -.02 : -.02 - clamp((W / H - 1.33) * .27, 0, .13)); break;
    case 'valve': if (tall) { w = W * 1.08; h = w / ar; x = W * -.05; y = H * .12; } else { w = Math.min(W * .54, H * 1.06); h = w / ar; x = W * .955 - w; y = (H - h) * .46; } break;
  }
  return [x / W, y / H, w / W, h / H];
}

/* ---------- the fracture: cracks run outward from each picture's own light ---------- */
const HIT = [[.592, .482], [.375, .50], [.50, .42], [.66, .60], [.166, .368], [.50, .205], [.73, .55], [.5, .5]];
const seeded = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function shatter(i) {
  const R = rect(NAMES[i]), asp = W / H, rnd = seeded(41 + i * 17), hx = clamp(R[0] + HIT[i][0] * R[2], .08, .92) * 2 - 1, hy = 1 - clamp(R[1] + HIT[i][1] * R[3], .08, .92) * 2;
  const A = asp < .85 ? 11 : 15, rings = [.07, .20, .38, .62, .95, 1.4, 2.0, 2.9, 4.4], g = [], out = [];
  const spin = rnd() * 6; const ang = Array.from({ length: A }, (_, k) => spin + (k + (rnd() - .5) * .62) / A * Math.PI * 2);
  rings.forEach((r, j) => g.push(ang.map(a => { const q = r * (1 + (rnd() - .5) * .34), b = a + (rnd() - .5) * (.20 / (1 + j * .35)); return [hx + Math.cos(b) * q / asp, hy + Math.sin(b) * q]; })));
  const add = poly => {
    const c = [0, 1].map(k => poly.reduce((s, p) => s + p[k], 0) / poly.length); if (poly.every(p => p[0] > 1.32) || poly.every(p => p[0] < -1.32) || poly.every(p => p[1] > 1.32) || poly.every(p => p[1] < -1.32)) return;
    let inr = 9; poly.forEach((p, k) => { const q = poly[(k + 1) % poly.length], ex = (q[0] - p[0]) * asp, ey = q[1] - p[1]; inr = Math.min(inr, Math.abs(ex * (c[1] - p[1]) - ey * (c[0] - p[0]) * asp) / (Math.hypot(ex, ey) || 1)); });
    const r1 = rnd(), r2 = rnd(), far = Math.hypot(c[0], c[1]), d = i === 7 ? 5 : clamp(6.4 - 2.7 * far + (rnd() - .5) * 3.4, 1.9, 7.6);
    poly.forEach((p, k) => { const q = poly[(k + 1) % poly.length]; for (const [v, e] of [[c, inr], [p, 0], [q, 0]]) out.push(v[0], v[1], e, r1, c[0], c[1], d, r2); });
  };
  for (let k = 0; k < A; k += 3) add([[hx, hy], ...[0, 1, 2, 3].filter(m => k + m <= A).map(m => g[0][(k + m) % A])]);
  for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < A; k++) {
    const a = g[j][k], b = g[j][(k + 1) % A], c = g[j + 1][(k + 1) % A], d = g[j + 1][k], z = rnd();
    if (z < .26) { add([a, b, c]); add([a, c, d]); } else if (z < .48) { add([a, b, d]); add([b, c, d]); } else add([a, b, c, d]);
  }
  const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
  for (const k of [0, 1]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 32, k * 16); } gl.bindVertexArray(null);
  return { vao, buf, n: out.length / 8, hx, hy };
}

/* ---------- standpoints and the flight between them ---------- */
const V = { add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k] };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qax = (x, y, z, d) => { const h = d * Math.PI / 360, s = Math.sin(h); return [x * s, y * s, z * s, Math.cos(h)]; };
const qrot = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = b.map(v => -v); d = -d; } if (d > .9995) return a.map((v, i) => lerp(v, b[i], t)); const o = Math.acos(d), s = Math.sin(o), p = Math.sin((1 - t) * o) / s, q = Math.sin(t * o) / s; return a.map((v, i) => v * p + b[i] * q); };
const mat = (q, p) => { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, p[0], p[1], p[2], 1]; };
const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const TURN = [[0, 0, 0], [58, 6, 22], [80, -84, -20], [30, -6, -34], [-38, 14, 18], [-84, -4, -12], [-118, 50, 46], [-150, 0, 0]];
const ST = []; TURN.forEach(([y, p, r], i) => { const q = qmul(qmul(qax(0, 1, 0, y), qax(1, 0, 0, p)), qax(0, 0, 1, r)), f = qrot(q, [0, 0, -1]); ST.push({ q, f, p: i ? V.add(V.add(ST[i - 1].p, ST[i - 1].f, 9.5), f, 9.5) : [0, 0, 0] }); }); ST.forEach(s => s.m = mat(s.q, s.p));
const bez = (a, b, c, d, t) => a.map((_, i) => { const u = 1 - t; return u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]; });
const cam = { p: [0, 0, 0], q: [0, 0, 0, 1], v: null };
// where the lamp must be held for each picture to close
const FOCUS = [[.36, .36], [.46, .50], [.52, .44], [.60, .56], [.34, .42], [.50, .26], [.62, .42], [.5, .6]];

/* ---------- pointer: a hand, or the ghost of one ---------- */
const P = { x: .4, y: .4, tx: .4, ty: .4, px: .4, py: .4, vx: 0, vy: 0, last: -99, held: false };
addEventListener('pointermove', e => { P.tx = e.clientX / W; P.ty = e.clientY / H; P.last = now; }, { passive: true });
const GHOST = [
  t => { const R = rect('crew'), c = t * .105 % 3, k = c | 0, a = (W / H < .85 ? 60 + 11 * Math.sin(t * .34) : lerp([39, 74, 14][k], [74, 14, 39][k], ease(.6, 1, c - k))) * Math.PI / 180, r = .46; return [R[0] + .592 * R[2] - Math.cos(a) * r * H / W, R[1] + .482 * R[3] - Math.sin(a) * r]; },
  t => [.44 + .42 * Math.sin(t * .26), .60 + .28 * Math.sin(t * .15)],
  t => [.5 + .44 * Math.sin(t * .42), .60 + .17 * Math.sin((.5 + .44 * Math.sin(t * .42)) * 5.2 + .4) + .07 * Math.sin(t * 1.7)],
  t => [.52 + .36 * Math.sin(t * .23), .52 + .32 * Math.sin(t * .37)],
  t => [.36 + .1 * Math.sin(t * .2), .45],
  t => [.50 + .36 * Math.sin(t * .17), .29 + .17 * Math.sin(t * .29 - 1.2)],
  t => [.46 + .36 * Math.sin(t * .31), .40 + .27 * Math.sin(t * .47 + .5)],
  t => [.5 + .36 * Math.sin(t * .19), .60 + .22 * Math.sin(t * .27)],
];

/* ---------- lamp key ---------- */
const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..' };
const READ = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
const key = { down: false, level: 0, t: 0, code: '', text: '', mine: false, last: -99, auto: 0 };
const UNIT = .20, WORD = 'SIGNAL';
const tape = []; { let t = .8; [...WORD].forEach((ch, i) => { [...MORSE[ch]].forEach(m => { const d = m === '.' ? UNIT : UNIT * 3; tape.push([t, t + d, m, i]); t += d + UNIT; }); t += UNIT * 2.4; }); tape.end = t + 2.6; }
function showKey() { const t = [...key.text].map((c, i) => i ? c.toLowerCase() : c).join(''); if (t !== key.shown) { key.shown = t; key.dirty = true; } }
function press(d) {
  if (d === key.down || (d && near !== 4)) return;
  if (d && !key.mine) { key.mine = true; key.text = ''; key.code = ''; }
  if (!d) key.code = (key.code + (now - key.t < .26 ? '.' : '-')).slice(-5);
  key.down = d; key.t = key.last = now; SOUND.key(d); showKey();
}
addEventListener('pointerdown', e => { P.tx = e.clientX / W; P.ty = e.clientY / H; P.last = now; if (!e.target.closest('button,a,dialog') && e.button === 0) { P.held = true; press(true); } });
for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, () => { P.held = false; press(false); });
addEventListener('contextmenu', e => { if (near === 4 && key.down) e.preventDefault(); });
addEventListener('keydown', e => { if (e.code === 'Space' && near === 4 && !e.target.closest('button,dialog')) { e.preventDefault(); if (!e.repeat) press(true); } });
addEventListener('keyup', e => { if (e.code === 'Space') press(false); });
function runKey(dt, t) {
  if (key.mine) {
    if (!key.down && key.code && now - key.last > .62) { const c = READ[key.code]; if (c) key.text = (key.text + c).slice(-6); key.code = ''; showKey(); }
    if (!key.down && now - key.last > 7) { key.mine = false; key.text = key.code = ''; key.auto = 0; showKey(); }
  } else {
    key.auto += dt; const a = key.auto % tape.end; let lit = false, code = '', text = '', ch = 0;
    for (const [s, e, m, i] of tape) { if (a >= s) { if (i !== ch) { ch = i; code = ''; } text = WORD.slice(0, i); if (a >= e) code += m; else lit = true; } }
    const lastEnd = tape[tape.length - 1][1]; if (a > lastEnd + .5) { text = WORD; code = ''; } if (a < .8) text = '';
    if (calm) { lit = true; text = WORD; code = ''; }
    if (lit !== key.ghost) { key.ghost = lit; SOUND.key(lit); }
    if (text !== key.text || code !== key.code) { key.text = text; key.code = code; showKey(); }
  }
  const want = key.mine ? key.down : key.ghost; key.level += ((want ? 1 : 0) - key.level) * (1 - Math.exp(-dt * (want ? 26 : 13)));
}

/* ---------- radar echoes, each one reaching for its letter ---------- */
const echoData = new Float32Array(32); let echoSum = 0;
function runEchoes(t, base) {
  echoSum = 0; const asp = W / H; TYPE.echo(asp).forEach((e, i) => { const d = (P.x - e.x) * asp * 2.0, k = .16 + .84 * Math.exp(-d * d), a = Math.max(.02, e.top - base) * k; echoSum += a * k; echoData.set([e.x, a, asp < .85 ? .020 : .0085, 1.8 + i * .83], i * 4); });
}

/* ---------- embers and ash ---------- */
const NE = 1500, NA = 700, pts = new Float32Array((NE + NA) * 4), sim = [];
for (let i = 0; i < NE + NA; i++) sim.push({ x: Math.random() * 2, y: Math.random(), vx: 0, vy: 0, l: Math.random(), k: Math.random(), ash: i >= NE });
function runEmbers(dt, t, inn) {
  const asp = W / H, gx = P.x * asp, gy = P.y, vx = P.vx * asp, vy = P.vy;
  sim.forEach((e, i) => {
    const dx = e.x - gx, dy = e.y - gy, near = Math.exp(-(dx * dx + dy * dy) * 9);
    const sw = Math.sin(e.y * 7 + t * .7 + e.k * 9) * .5 + Math.sin(e.x * 5 - t * .43) * .5;
    if (e.ash) { e.vx += ((.035 + sw * .035) - e.vx) * dt * 1.6 + vx * near * dt * 1.6; e.vy += ((.035 + e.k * .05) - e.vy) * dt * 1.5 + vy * near * dt * 1.6; }
    else { e.vx += ((.05 + sw * .085) - e.vx) * dt * 1.8 + vx * near * dt * 3; e.vy += ((-.07 - e.k * .15) - e.vy) * dt * 1.4 + vy * near * dt * 3; e.l -= dt * (.10 + e.k * .16); }
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.ash) { if (e.y > 1.05) { e.y = -.04; e.x = Math.random() * asp; } if (e.x > asp + .05) e.x = -.04; if (e.x < -.05) e.x = asp + .04; }
    else if (e.l <= 0 || e.y < -.05) { e.l = .6 + Math.random() * .4; e.y = .60 + Math.random() * .20; const c = Math.random(); e.x = asp * (c < .35 ? P.x + (Math.random() - .5) * .22 : c < .7 ? .66 + (Math.random() - .5) * .3 : .30 + (Math.random() - .5) * .24); e.vx = e.vy = 0; }
    const f = e.ash ? .55 * inn : Math.min(1, e.l * 1.6) * (.55 + .45 * Math.sin(t * (4 + e.k * 7) + e.k * 40)) * inn * (.55 + near * .8);
    pts[i * 4] = e.x; pts[i * 4 + 1] = e.y; pts[i * 4 + 2] = e.ash ? -(.0035 + e.k * .004) : .004 + e.k * e.k * .010; pts[i * 4 + 3] = f;
  });
}

/* ---------- travel: thrust, reach, settle ---------- */
let now = 0, T = -.25, aim = 0, seat = 0, thrust = 0, idle = 9, near = -1, brk = 0, beamAng = 3.9, day = 0, word = 1, arrived = 0; const lag = [.3, .3, .3, .3], ign = new Array(N).fill(0); ign[0] = .42;
const fly = i => { aim = clamp(i, 0, N - 1); idle = 9; thrust = 0; };
addEventListener('wheel', e => { if (e.target.closest('dialog')) return; e.preventDefault(); if (e.ctrlKey) return; thrust = clamp(thrust + e.deltaY * (e.deltaMode ? 16 : 1) * .0011, -1.1, 1.1); idle = 0; }, { passive: false });
addEventListener('keydown', e => { const d = { ArrowDown: 1, PageDown: 1, ArrowRight: 1, ArrowUp: -1, PageUp: -1, ArrowLeft: -1 }[e.key]; if (d && !$('dialog[open]')) { e.preventDefault(); fly(Math.round(aim) + d); } if (e.key === 'Home') fly(0); if (e.key === 'End') fly(N - 1); });
const lure = { on: $('#on'), back: $('#back') }, LURE = [[.955, .10, .035, .93], [.80, .075, .035, .07], [.93, .83, .06, .08], [.33, .13, .05, .92], [.94, .82, .05, .93], [.93, .83, .06, .07], [.93, .10, .05, .93], [.5, .5, .05, .93]];
lure.on.addEventListener('click', () => fly(Math.round(aim) + 1)); lure.back.addEventListener('click', () => fly(Math.round(aim) - 1)); $$('#lights button').forEach((b, i) => b.addEventListener('click', () => fly(i)));
function settle(i) {
  near = i; root.dataset.scene = NAMES[i]; SOUND.scene(i); press(false); key.auto = 0; key.mine = false; key.text = key.code = ''; key.ghost = false; showKey(); arrived = 0;
  acts.forEach((a, k) => a.hidden = k !== i); $$('#lights button').forEach((b, k) => k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  const L = LURE[i], tall = W / H < .85, set = (el, x, y, j) => { el.style.left = (tall ? clamp(x, .10, .90) : x) * 100 + '%'; el.style.top = y * 100 + '%'; if (TITLES[j]) { el.setAttribute('aria-label', TITLES[j]); el.style.setProperty('--c', `rgb(${GLOW[j].map(v => Math.round(v * 255))})`); el.querySelector('span').textContent = TITLES[j]; } el.classList.toggle('l', x > .5); };
  set(lure.on, L[0], L[1], i + 1); set(lure.back, L[2], L[3], i - 1);
  if (gl && (i === 2 || i === 6)) for (const m of [fb.m0, fb.m1]) { gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
}

/* ---------- frame ---------- */
const DUR = [3.2, 2.4, 3.4, 3.0, 1.6, 3.6, 3.2, 3.4];
let prevT = 0, slow = 0, frames = 0, tick = 0;
function frame(msec) {
  requestAnimationFrame(frame);
  const raw = Math.min(.1, (msec - prevT) / 1000 || .016); prevT = msec; const dt = raw; now += dt; tick++;
  if (++frames > 80 && !document.hidden) { slow = slow * .96 + (raw > .042 ? 1 : 0) * .04; if (slow > .7 && scale > .72) { scale = Math.max(.72, scale * .86); slow = 0; frames = 0; resize(); } }
  step(dt);
}
function step(dt) {
  // thrust pushes the aim along; a nudge leans and settles back, a real push carries through to the next standpoint
  idle += dt; aim = clamp(aim + thrust * dt, 0, N - 1); thrust *= Math.exp(-dt * 2.2); if (idle > .3) { const goal = clamp(aim > seat ? Math.ceil(aim - .11) : Math.floor(aim + .11), 0, N - 1); aim = lerp(aim, goal, 1 - Math.exp(-dt * 2.4)); if (Math.abs(aim - goal) < .01) seat = goal; }
  const gap = aim - T, sp = clamp(gap * 1.5, -.30, .30); T = Math.abs(gap) < .0006 ? aim : T + sp * dt * (calm ? 60 : 1); if (calm && Math.abs(aim - T) < .6) T = aim;
  const i = clamp(Math.round(T), 0, N - 1); if (i !== near) settle(i);
  const t = calm ? 12 + now * .15 : now, off = T - i, coh = 1 - ease(.015, .12, Math.abs(off)); arrived = coh > .9 ? arrived + dt : 0; root.classList.toggle('held', coh > .75);
  ign.forEach((v, k) => { const d = Math.abs(T - k); ign[k] = d > .9 && now > 1 ? 0 : d < .84 ? Math.min(1, Math.max(v, .22) + dt / DUR[k]) : v; if (calm && d < .6) ign[k] = 1; });
  if (now - P.last > 5) { const g = GHOST[i](t), k = 1 - Math.exp(-dt * 1.8); P.tx = lerp(P.tx, g[0], k); P.ty = lerp(P.ty, g[1], k); }
  P.px = P.x; P.py = P.y; const f = 1 - Math.exp(-dt * (i === 2 ? 9 : 5)); P.x = lerp(P.x, P.tx, f); P.y = lerp(P.y, P.ty, f); P.vx = lerp(P.vx, (P.x - P.px) / dt, .3); P.vy = lerp(P.vy, (P.y - P.py) / dt, .3);
  const speed = Math.hypot(P.vx * W / H, P.vy), hold = P.held && i !== 4 && i !== 7; brk = lerp(brk, hold ? .30 : 0, 1 - Math.exp(-dt * (hold ? 2.2 : 3.4)));
  word = lerp(word, i === 7 && (P.held || arrived < 4.2) ? 1.05 : -.05, 1 - Math.exp(-dt * (P.held ? 1.6 : .75)));
  if (i === 1) runEchoes(t, W / H < .85 ? .10 : .105); if (i === 4) runKey(dt, t);
  SOUND.live({ speed: speed + Math.abs(sp) * 2, glass: Math.max(brk > .01 && P.held ? brk * 2.4 : 0, Math.abs(sp) * 1.6), echo: i === 1 ? clamp(echoSum * 1.6) : 0 });
  if (gl) render(i, t, dt, coh, speed);
}

/* ---------- one picture ---------- */
function paint(i, to, t, dt) {
  const name = NAMES[i], asp = W / H, inn = ign[i], R = rect(name), K = [0, 0, 0, 0], K2 = [0, 0, 0, 0], mine = i === near;
  if (i === 0) {
    const mx = (R[0] + .592 * R[2]) * asp, my = R[1] + .482 * R[3]; let a = Math.atan2(P.y - my, P.x * asp - mx); if (a > 0) a = a > Math.PI / 2 ? a - 2 * Math.PI : 0;
    a = clamp(a, -Math.PI + .14, -Math.PI + 1.30); if (mine || beamAng > 1) beamAng = beamAng > 1 ? a : beamAng + (a - beamAng) * (1 - Math.exp(-dt * 3.4)); K[0] = Math.cos(beamAng); K[1] = Math.sin(beamAng);
    const l1 = 1 - Math.exp(-dt * 1.5), l2 = 1 - Math.exp(-dt * .9); lag[0] = lerp(lag[0], P.x, l1); lag[1] = lerp(lag[1], P.y, l1); lag[2] = lerp(lag[2], P.x, l2); lag[3] = lerp(lag[3], P.y, l2); K2.splice(0, 4, ...lag);
  }
  if (i === 1) K[0] = asp < .85 ? .10 : .105;
  if (i === 4) K[0] = mine ? key.level : .35;
  if (i === 5) { day = lerp(day, clamp(1.05 - P.y * 1.15), 1 - Math.exp(-dt * 1.4)); K[0] = day; }
  if (i === 7) { K[0] = asp < .85 ? .44 : .42; K[1] = 1 - clamp(word * 1.15 + .1); }
  const T0 = words(name);
  const common = (u, w = 0) => {
    u.uT && gl.uniform1f(u.uT, t % 900); u.uIn && gl.uniform1f(u.uIn, inn); u.uAsp && gl.uniform1f(u.uAsp, asp); u.uP && gl.uniform2f(u.uP, P.x, P.y); u.uPq && gl.uniform2f(u.uPq, P.px, P.py);
    u.uV && gl.uniform2f(u.uV, P.vx * asp, P.vy); u.uR && gl.uniform4fv(u.uR, R); u.uK && gl.uniform4fv(u.uK, w || K); u.uK2 && gl.uniform4fv(u.uK2, K2);
    u.uTex && gl.uniform1i(u.uTex, 0); u.uDep && gl.uniform1i(u.uDep, 1); u.uMem && gl.uniform1i(u.uMem, 2); u.uType && gl.uniform1i(u.uType, 3); u.uE && gl.uniform4fv(u.uE, echoData);
  };
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  if (mine && (i === 2 || i === 6)) { // light that stays where it fell
    bind(2, fb.m0.t); const k = i === 2 ? [ease(.05, .3, inn) * dt * 60 * .42, Math.exp(-dt * .30), Math.exp(-dt * .34), 0] : [ease(.35, .6, inn) * dt * 2.6, Math.exp(-dt * .13), 0, 0];
    pass(i === 2 ? prog.trail : prog.burn, fb.m1, u => common(u, k)); [fb.m0, fb.m1] = [fb.m1, fb.m0];
  }
  if (tex[name]) { bind(0, tex[name][0]); bind(1, tex[name][1]); } bind(2, fb.m0.t); bind(3, T0);
  pass(prog[name], to, common);
  if (i === 3 || i === 7) {
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    if (i === 3) {
      runEmbers(dt, t, ease(.1, .8, inn)); gl.useProgram(prog.ember.p); gl.uniform2f(prog.ember.u.uRes, to.w, to.h); gl.uniform1f(prog.ember.u.uPx, 1);
      gl.bindVertexArray(emberVao); gl.bindBuffer(gl.ARRAY_BUFFER, emberBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pts); gl.drawArrays(gl.POINTS, 0, NE + NA);
    } else {
      const u = prog.lights.u; gl.useProgram(prog.lights.p); common(u); gl.uniform2f(u.uRes, to.w, to.h); gl.uniform1f(u.uHz, K[0] - .16); gl.uniform1f(u.uCols, asp < .85 ? 50 : 100); gl.uniform1f(u.uWord, word); gl.bindVertexArray(wordVao);
      for (const m of [1, 0]) { gl.uniform1f(u.uMir, m); gl.drawArrays(gl.POINTS, 0, 7000); }
    }
    gl.disable(gl.BLEND);
  }
}

/* ---------- the space around the pictures ---------- */
function render(i, t, dt, coh, speed) {
  const asp = W / H, a = clamp(Math.floor(T), 0, N - 1), h = T - a, b = a + 1, lead = T < 0;
  if (T < 0) { const s = ST[0], k = -T; cam.p = V.add(V.add(s.p, s.f, -15 * k), [0, 1, 0], -1.4 * k * k); cam.q = qmul(s.q, qax(0, 0, 1, 26 * k * k)); }
  else if (h < 1e-5 || b >= N) { cam.p = ST[a].p; cam.q = ST[a].q; }
  else { const A = ST[a], B = ST[b], e = h; cam.p = bez(A.p, V.add(A.p, A.f, 9), V.add(B.p, B.f, -9), B.p, e); cam.q = slerp(A.q, B.q, ease(.20, .74, h)); }
  // the hand moves the head: away from the focus, the pieces part
  const fx = (P.x - FOCUS[i][0]) * asp, fy = P.y - FOCUS[i][1], fl = Math.hypot(fx, fy), am = (i === 7 ? 0 : calm ? 0 : i === 6 ? .08 : .11) * ease(.16, .95, fl), br = calm ? 0 : .010, right = qrot(cam.q, [1, 0, 0]), up = qrot(cam.q, [0, 1, 0]);
  cam.p = V.add(V.add(cam.p, right, fx / (fl + .01) * am + Math.sin(t * .37) * br), up, -fy / (fl + .01) * am + Math.cos(t * .29) * br);
  const cq = [-cam.q[0], -cam.q[1], -cam.q[2], cam.q[3]], ip = qrot(cq, cam.p.map(v => -v)), view = mat(cq, ip), n = .04, fr = 70, proj = [F / asp, 0, 0, 0, 0, F, 0, 0, 0, 0, (fr + n) / (n - fr), -1, 0, 0, 2 * fr * n / (n - fr), 0], vp = mul(proj, view);
  const show = []; if (h < .62 || b >= N) show.push([a, h]); if (b < N && h > .16 && !lead) show.push([b, 1 - h]);
  show.sort((p, q) => q[1] - p[1]); show.forEach(([k, d], m) => { const to = k % 2 ? fb.s1 : fb.s0; if (show.length < 2 || k === i || (tick & 1)) paint(k, to, t, dt); });
  const tr = 1 - coh, G = GLOW[i], G2 = GLOW[clamp(h > .5 ? b : a, 0, N - 1)], lx = P.x * 2 - 1, ly = 1 - P.y * 2;
  // glow of the plate ahead, seen through the dark
  const sun = (k, D) => { const s = ST[k], q = shards[k]; return V.add(s.p, qrot(s.q, [q.hx * asp / F * D, q.hy / F * D, -D])); }, near1 = lead || (h > .22 && b < N), sk = lead ? 0 : near1 ? b : a, fp = sun(sk, 10), c = [0, 1, 3].map(r => vp[r] * fp[0] + vp[4 + r] * fp[1] + vp[8 + r] * fp[2] + vp[12 + r]), seen = c[2] > .5 && near1 ? (lead ? ease(.02, .16, -T) : ease(.22, .40, h) * ease(.90, .60, h)) : 0, sx = c[0] / (c[2] || 1), sy = c[1] / (c[2] || 1);
  gl.useProgram(prog.void.p); gl.bindFramebuffer(gl.FRAMEBUFFER, world.f); gl.viewport(0, 0, world.w, world.h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
  { const u = prog.void.u; gl.uniform2f(u.uRes, world.w, world.h); gl.uniform2f(u.uP, P.x, P.y); gl.uniform1f(u.uAsp, asp); gl.uniform1f(u.uT, t % 900); gl.uniform1f(u.uTrav, tr); gl.uniform3fv(u.uGlow, G); gl.uniform3fv(u.uGlowB, GLOW[sk]); gl.uniform2f(u.uFar, sx * .5 + .5, .5 - sy * .5); gl.uniform1f(u.uFarA, seen); gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
  const S = prog.shard; gl.useProgram(S.p); gl.uniform1f(S.u.uAsp, asp); gl.uniform1f(S.u.uF, F); gl.uniform1f(S.u.uT, calm ? 0 : t % 900); gl.uniform2f(S.u.uLamp, lx, ly); gl.uniform1i(S.u.uImg, 0); gl.uniform2f(S.u.uSun, clamp(sx, -4, 4), clamp(sy, -4, 4)); const aimDir = qrot(cam.q, [lx * asp / F, ly / F, -1]);
  for (const [k, d] of show) {
    bind(0, (k % 2 ? fb.s1 : fb.s0).t); const dd = lead ? -T : d; gl.uniformMatrix4fv(S.u.uM, false, mul(vp, ST[k].m)); gl.uniform1f(S.u.uBrk, (k === 7 ? .4 : 1) * ease(.02, .75, dd) * .95 + (k === i ? brk : 0)); gl.uniform1f(S.u.uCoh, k === i ? coh * (1 - brk * 2.2) : 0);
    gl.uniform1f(S.u.uShow, k === b && !lead ? ease(.16, .42, h) : lead ? 1 - T * 5 : 1); gl.uniform3fv(S.u.uGlow, GLOW[k]); gl.bindVertexArray(shards[k].vao);
    const s = ST[k], iq = [-s.q[0], -s.q[1], -s.q[2], s.q[3]], al = Math.hypot(...aimDir); gl.uniform3fv(S.u.uEye, qrot(iq, V.add(cam.p, s.p, -1))); gl.uniform3fv(S.u.uDir, qrot(iq, aimDir).map(v => v / al));
    const whole = k === i ? coh * clamp(1 - brk * 9) : 0; if (whole > .01 && k !== 7) { gl.uniform1f(S.u.uBack, 1); gl.uniform1f(S.u.uShow, whole); gl.drawArrays(gl.TRIANGLES, 0, shards[k].n); gl.uniform1f(S.u.uShow, 1); }
    gl.uniform1f(S.u.uBack, 0); gl.drawArrays(gl.TRIANGLES, 0, shards[k].n);
  }
  if (tr > .01 || brk > .01) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); const D = prog.dust; gl.useProgram(D.p); gl.uniformMatrix4fv(D.u.uV, false, vp); gl.uniform3fv(D.u.uCam, cam.p); gl.uniform1f(D.u.uPx, world.h); gl.uniform1f(D.u.uAsp, asp); gl.uniform1f(D.u.uT, t % 900); gl.uniform1f(D.u.uTrav, Math.max(tr, brk * 2)); gl.uniform2f(D.u.uP, P.x, P.y); gl.uniform3fv(D.u.uGlow, G2); gl.bindVertexArray(bare); gl.drawArrays(gl.POINTS, 0, 1300); gl.disable(gl.BLEND); gl.depthMask(true); }
  gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, world.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb.main.f); gl.blitFramebuffer(0, 0, world.w, world.h, 0, 0, world.w, world.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  // lens
  const white = i === 6 ? coh * (1 - brk * 2) : 0;
  bind(0, fb.main.t); pass(prog.down, fb.a1, u => { gl.uniform1i(u.uTex, 0); gl.uniform1f(u.uTh, i === 6 || (b === 6 && h > .2) ? .86 : lerp(.52, .30, tr)); });
  const blur = (p, q, r) => { bind(0, p.t); pass(prog.blur, q, u => { gl.uniform1i(u.uTex, 0); gl.uniform2f(u.uDir, r, 0); }); bind(0, q.t); pass(prog.blur, p, u => { gl.uniform1i(u.uTex, 0); gl.uniform2f(u.uDir, 0, r); }); };
  const sh = tr * (lead || h > .5 ? 1 : ease(.0, .3, h)) * (h > .5 ? lerp(1, .5, ease(.6, .9, h)) : 1) * (c[2] > .5 ? 1 : 0) * (lead ? 1 : ease(1.6, .7, Math.max(Math.abs(sx), Math.abs(sy)))); if (sh > .01) { bind(0, fb.a1.t); pass(prog.shaft, fb.sh, u => { gl.uniform1i(u.uTex, 0); gl.uniform2f(u.uSun, sx * .5 + .5, sy * .5 + .5); }); blur(fb.sh, fb.b1, 1); }
  blur(fb.a1, fb.b1, 1.3); bind(0, fb.a1.t); pass(prog.down, fb.a2, u => { gl.uniform1i(u.uTex, 0); gl.uniform1f(u.uTh, -.5); }); blur(fb.a2, fb.b2, 1); blur(fb.a2, fb.b2, 1.9);
  bind(0, fb.main.t); bind(1, fb.a1.t); bind(2, fb.a2.t); bind(3, fb.sh.t); const open = ease(0, .7, now);
  pass(prog.lens, null, u => { gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uB1, 1); gl.uniform1i(u.uB2, 2); gl.uniform1i(u.uB3, 3); gl.uniform1f(u.uSh, sh * (i === 6 ? .55 : 1.15)); gl.uniform3fv(u.uTint, GLOW[sk]); gl.uniform1f(u.uCh, 0.006 + .014 * tr); gl.uniform1f(u.uT, t % 97); gl.uniform1f(u.uExp, open); gl.uniform1f(u.uWhite, white); gl.uniform1f(u.uGr, lerp(1, .55, white)); });
}

/* ---------- interface ---------- */
const snd = $('#sound'); snd.addEventListener('click', () => snd.setAttribute('aria-pressed', SOUND.toggle()));
const dlg = $('#plates'); $('#credits').addEventListener('click', () => dlg.showModal()); dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('.shut')) dlg.close(); });
$$('#plates [data-plate]').forEach(i => { i.src = PLATES[i.dataset.plate].src; });
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { resize(); near >= 0 && settle(near); }, 120); });

function fallback(err) { if (err) console.error(err); root.classList.add('still'); acts.forEach((a, i) => { a.hidden = false; if (PLATES[NAMES[i]]) a.style.backgroundImage = `url(${PLATES[NAMES[i]].src})`; }); }
async function start() {
  if (!gl) return fallback();
  try {
    hdr = !!gl.getExtension('EXT_color_buffer_float'); ms = Math.min(2, hdr ? Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [0])) : gl.getParameter(gl.MAX_SAMPLES));
    await Promise.race([Promise.all([document.fonts.load('330 200px Imbue'), document.fonts.load('430 40px Imbue')]), new Promise(r => setTimeout(r, 3500))]).catch(() => 0);
    const Z = SHADERS; bare = gl.createVertexArray();
    for (const k in Z.F) prog[k] = compile(Z.VERT, Z.F[k]);
    Object.assign(prog, { ember: compile(Z.EMBER_V, Z.EMBER_F), lights: compile(Z.VIGIL_V, Z.VIGIL_F), void: compile(Z.VERT, Z.VOID), dust: compile(Z.DUST_V, Z.DUST_F), shard: compile(Z.SHARD_V, Z.SHARD_F), down: compile(Z.VERT, Z.DOWN), blur: compile(Z.VERT, Z.BLUR), lens: compile(Z.VERT, Z.LENS), shaft: compile(Z.VERT, Z.SHAFT) });
    emberVao = gl.createVertexArray(); gl.bindVertexArray(emberVao); emberBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, emberBuf); gl.bufferData(gl.ARRAY_BUFFER, pts.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    wordVao = gl.createVertexArray(); gl.bindVertexArray(wordVao); wordBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, wordBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    await Promise.all(Object.keys(PLATES).map(async k => { const [a, b] = await Promise.all([load(PLATES[k].src), load(PLATES[k].depth)]); tex[k] = [picture(a), picture(b)]; }));
    resize(true);
  } catch (err) { return fallback(err); }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
  root.classList.add('ready'); requestAnimationFrame(frame);
}
window.BLACKOUT = { fly, P, step, jump(x) { T = aim = x; }, get state() { return { T, near, scale, hdr, ms, err: gl && gl.getError(), key: key.shown }; } };
start();
}
