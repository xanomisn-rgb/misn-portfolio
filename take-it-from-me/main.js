(() => {
'use strict';
const $ = s => document.querySelector(s);
const cv = $('#stage'), gl = cv.getContext('webgl2', { alpha:false, antialias:false, powerPreference:'high-performance' });
/* lists for the "Whose hands?" page */
$('#held').append(...Object.entries(HANDS).map(([k, h]) => { const li = document.createElement('li'), im = document.createElement('img'), a = document.createElement('a'), p = document.createElement('p'); im.src = 'img/' + k + '.webp'; im.alt = ''; im.loading = 'lazy'; im.width = h.w; im.height = h.h; a.href = h.url; a.textContent = h.name; a.target = '_blank'; a.rel = 'noopener'; p.textContent = h.from + '. ' + h.of + '. ' + h.at + '.'; li.append(im, a, p); return li; }));
$('#told').append(...SOURCES.map(([t, by, url]) => { const li = document.createElement('li'), a = document.createElement('a'), p = document.createElement('p'); a.href = url; a.textContent = t; a.target = '_blank'; a.rel = 'noopener'; p.textContent = by; li.append(a, p); return li; }));
/* no WebGL: the same words and hands, as an ordinary page */
if (!gl) { const box = document.createElement('section'); box.id = 'tales'; for (const f of FIGS) { const h = document.createElement('h3'), p = document.createElement('p'); h.textContent = f.name; p.textContent = f.text; const d = document.createElement('div'); d.append(h, p); box.append(d); } $('#in').prepend(box); document.documentElement.classList.add('plain'); return; }
const still = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2, D2R = Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);

/* ---------- stage size ---------- */
let W = 0, H = 0, VH = 0, SEL = 0, U = 0, R = 8, R0 = 8, port = false, dpr = 1, quality = 1, short = false;
const N = 1100, COTTON = [.945, .895, .795];

/* ---------- GL helpers ---------- */
function prog(v, f){
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
  return { p, u, a: k => gl.getAttribLocation(p, k) };
}
const pWeave = prog(SH.quadV, SH.weaveF), pCloth = prog(SH.quadV, SH.clothF), pHand = prog(SH.handV, SH.handF), pHandSh = prog(SH.handV, SH.handShF), pCord = prog(SH.cordV, SH.cordF), pCordSh = prog(SH.cordV, SH.cordShF), pWarp = prog(SH.warpV, SH.warpF);
const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
function tex(min, mag){ const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min || gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag || gl.LINEAR); return t; }
function target(){ const t = tex(), f = gl.createFramebuffer(); return { t, f, w:0, h:0, size(w, h){ if (this.w === w && this.h === h) return; this.w = w; this.h = h; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } }; }
let mask0 = target(), mask1 = target(); const shade = target(), weave = target();
function vao(p, buf, attrs, stride, idx){ const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, buf); let o = 0; for (const [k, n] of attrs) { const l = p.a(k); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride * 4, o * 4); } o += n; } if (idx) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bindVertexArray(null); return v; }
const bQuad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bQuad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
const bUnit = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bUnit); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
const vQuad = vao(pCloth, bQuad, [['a', 2]], 2), vHand = vao(pHand, bUnit, [['a', 2]], 2), vHandSh = vao(pHandSh, bUnit, [['a', 2]], 2);
const FINE = 3, NV = N * FINE, cordV = new Float32Array((NV + 1) * 2 * 11), cordI = new Uint16Array(NV * 6), bCord = gl.createBuffer(), bCordI = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, bCord); gl.bufferData(gl.ARRAY_BUFFER, cordV.byteLength, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bCordI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cordI.byteLength, gl.DYNAMIC_DRAW);
const CA = [['p', 2], ['n', 2], ['k', 3], ['c', 4]], vCord = vao(pCord, bCord, CA, 11, bCordI), vCordSh = vao(pCordSh, bCord, CA, 11, bCordI);
const meshV = new Float32Array(4096 * 4 * 6), bMesh = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bMesh); gl.bufferData(gl.ARRAY_BUFFER, meshV.byteLength, gl.DYNAMIC_DRAW); const vMesh = vao(pWarp, bMesh, [['a', 4]], 4);

/* ---------- hands ---------- */
const tx = {}, grid = {}, GRID = 96;
async function loadHand(k){
  let im;
  try { const r = await fetch('img/' + k + '.webp'); if (!r.ok) throw 0; im = await createImageBitmap(await r.blob()); }
  catch (e) { im = new Image(); im.src = 'img/' + k + '.webp'; await im.decode(); }
  const t = tex(gl.LINEAR_MIPMAP_LINEAR); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); gl.generateMipmap(gl.TEXTURE_2D);
  const h = HANDS[k], gw = h.w >= h.h ? GRID : Math.max(8, Math.round(GRID * h.w / h.h)), gh = h.w >= h.h ? Math.max(8, Math.round(GRID * h.h / h.w)) : GRID, c = document.createElement('canvas'); c.width = gw; c.height = gh; const x = c.getContext('2d', { willReadFrequently:true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, gw, gh);
  const d = x.getImageData(0, 0, gw, gh).data, a = new Uint8Array(gw * gh); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] > 70 ? 1 : 0;
  grid[k] = { a, w:gw, h:gh }; tx[k] = t;
}

/* A hand on the stage: where it rests, how far it has reached in, and what is tugging at it. */
function makeHand(c){
  const h = HANDS[c.h], P = h.pts[c.p], s = c.size * U / Math.max(h.w, h.h), f = c.flip ? -1 : 1, rot = c.to === undefined ? c.rot : c.to - (c.flip ? 180 - h.dir : h.dir), a = rot * D2R, co = Math.cos(a), si = Math.sin(a);
  const lx = (P[0] - .5) * h.w * s * f, ly = (P[1] - .5) * h.h * s, X = c.px !== undefined ? c.px : c.x * W, Y = c.py !== undefined ? c.py : c.y * H;
  const o = { h:c.h, d:h, s, f, rot, cx:X - (lx * co - ly * si), cy:Y - (lx * si + ly * co), ax:X, ay:Y, prog:0, vprog:0, progT:0, reach:0, vreach:0, reachT:0, dx:0, dy:0, vx:0, vy:0, gx:0, gy:0, qx:0, qy:0, held:false, seed:Math.random() * 100, sp:c.sp || 0, lift:0, live:{} };
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [u, v] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) { const qx = u * h.w * s * f, qy = v * h.h * s, x = o.cx + qx * co - qy * si, y = o.cy + qx * si + qy * co; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const m = 50, fr = c.from;
  o.enter = fr === 'l' ? [-(x1 + m), 0] : fr === 'r' ? [W - x0 + m, 0] : fr === 't' ? [0, -(y1 + m)] : fr === 'b' ? [0, H - y0 + m] : [fr[0] * U * 1.1, fr[1] * U * 1.1];
  return o;
}
function pose(o, rest, t){
  const L = o.live; let x = o.cx, y = o.cy, r = o.rot, s = o.s;
  if (!rest) {
    const p = o.prog;
    if (o.was) { x = mix(o.was.x, x, p); y = mix(o.was.y, y, p); r = mix(o.was.r, r, p); s = mix(o.was.s, s, clamp(p, 0, 1.2)); }
    else { x += o.enter[0] * (1 - p); y += o.enter[1] * (1 - p); r += (1 - p) * 7 * o.f; }
    x += o.reach * o.toC[0] + o.dx + o.gx; y += o.reach * o.toC[1] + o.dy + o.gy;
    r += o.dx * .012 * o.f;
    if (!still.matches) { const q = t * .001 + o.seed; x += Math.sin(q * .83) * 2.6; y += Math.sin(q * .61 + 2) * 3.2; r += Math.sin(q * .47 + 1) * .5; }
  }
  const a = r * D2R; L.x = x; L.y = y; L.s = s; L.r = r; L.c = Math.cos(a); L.n = Math.sin(a);
}
function handPoint(o, P){
  const L = o.live, x = (P[0] - .5) * o.d.w * L.s * o.f, y = (P[1] - .5) * o.d.h * L.s; let a = P[2]; if (o.f < 0) a = 180 - a; a = (a + L.r) * D2R;
  return { x:L.x + x * L.c - y * L.n, y:L.y + x * L.n + y * L.c, tx:Math.cos(a), ty:Math.sin(a), hw:P[3] * o.d.w * L.s };
}
function hitHand(o, x, y){
  const L = o.live, dx = x - L.x, dy = y - L.y, u = (dx * L.c + dy * L.n) * o.f / (o.d.w * L.s) + .5, v = (-dx * L.n + dy * L.c) / (o.d.h * L.s) + .5; if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
  const g = grid[o.h]; return !!(g && g.a[(v * g.h | 0) * g.w + (u * g.w | 0)]);
}

/* ---------- the handwriting ---------- */
function writing(words){
  const raw = [], dots = []; let x = 0;
  for (const ch of words) { if (ch === ' ') { x += .78; continue; } if (ch === 'i') dots.push([x + .46, 1.55]); const g = GLYPH[ch]; for (const [a, b] of g.p) raw.push([x + a, b]); x += g.w * .96; }
  const pts = []; for (let i = 0; i < raw.length - 1; i++) { const a = raw[Math.max(0, i - 1)], b = raw[i], c = raw[i + 1], d = raw[Math.min(raw.length - 1, i + 2)];
    const d1 = Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), .5) || 1e-3, d2 = Math.pow(Math.hypot(c[0] - b[0], c[1] - b[1]), .5) || 1e-3, d3 = Math.pow(Math.hypot(d[0] - c[0], d[1] - c[1]), .5) || 1e-3;
    const m = [0, 1].map(k => { let m1 = i ? (b[k] - a[k]) / d1 - (c[k] - a[k]) / (d1 + d2) + (c[k] - b[k]) / d2 : (c[k] - b[k]) / d2, m2 = i < raw.length - 2 ? (c[k] - b[k]) / d2 - (d[k] - b[k]) / (d2 + d3) + (d[k] - c[k]) / d3 : (c[k] - b[k]) / d2; return [m1 * d2, m2 * d2]; });
    for (let j = 0; j < 14; j++) { const t = j / 14, t2 = t * t, t3 = t2 * t; pts.push([0, 1].map(k => (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m[k][0] + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m[k][1])); } }
  pts.push(raw[raw.length - 1]); return { pts, w:x, dots };
}
const LINES = [writing('take iT'), writing('from me')];
function even(pts, n){ const l = [0]; for (let i = 1; i < pts.length; i++) l.push(l[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const T = l[l.length - 1], o = []; let j = 1; for (let i = 0; i < n; i++) { const d = T * i / (n - 1); while (j < l.length - 1 && l[j] < d) j++; const k = (d - l[j - 1]) / ((l[j] - l[j - 1]) || 1); o.push([mix(pts[j - 1][0], pts[j][0], k), mix(pts[j - 1][1], pts[j][1], k)]); } return { o, T }; }

/* round off hairpins that a cord this thick could not make */
function ease({ o, T }){ const d = T / o.length, n = clamp(Math.round(1.5 * R * R / (d * d)), 2, 40); for (let k = 0; k < n; k++) { let a = o[0]; for (let i = 1; i < o.length - 1; i++) { const p = o[i], q = o[i + 1], c = [(a[0] + 2 * p[0] + q[0]) / 4, (a[1] + 2 * p[1] + q[1]) / 4]; a = p; o[i] = c; } } return o; }

/* ---------- a figure, laid out for this window ---------- */
const RING = { gilt:1.75, dogon:1.9, silver:1.25, athena:1.1, iron:1.1, lincolnL:.6 };
function scene(idx){
  const fig = FIGS[idx], L = port ? fig.port : fig.land, sc = { idx, fig, L, hands:[], holds:[], items:[], pieces:[] };
  if (fig.ring) ring(sc); else {
    L.hands.forEach(c => { if (c.ref !== undefined) { sc.holds.push({ o:sc.holds[c.ref].o, p:c.p }); return; } const o = makeHand(c); sc.hands.push(o); sc.holds.push({ o, p:c.p }); });
    sc.items = fig.path.map(i => Object.assign({ dx:0, dy:0, vx:0, vy:0 }, i));
  }
  sc.hands.forEach(o => pose(o, true, 0));
  const hp = sc.holds.map(h => handPoint(h.o, h.o.d.pts[h.p])), cx = hp.reduce((a, p) => a + p.x, 0) / hp.length, cy = hp.reduce((a, p) => a + p.y, 0) / hp.length; sc.cx = cx; sc.cy = cy;
  sc.hands.forEach(o => { o.toC = [(cx - o.ax) * .5, (cy - o.ay) * .5]; });
  /* which side of each finger the string arrives from */
  const n = sc.items.length, near = sc.items.map(it => it.i !== undefined ? hp[it.i] : it.t === 'pt' ? xy(sc, it, hp) : { x:cx, y:cy });
  sc.items.forEach((it, k) => { if (it.t === 'loop') { const p = hp[it.i], a = near[(k + n - 1) % n], b = near[(k + 1) % n]; let dx = 0, dy = 0; for (const q of [a, b]) { const l = Math.hypot(q.x - p.x, q.y - p.y) || 1; dx += (q.x - p.x) / l; dy += (q.y - p.y) / l; } it.sgn = (-p.ty * dx + p.tx * dy) > 0 ? -1 : 1; const o = sc.holds[it.i].o, nx = -p.ty * it.sgn, ny = p.tx * it.sgn, edge = g => { let d = 4; while (d < p.hw * 2.3 + 12 && hitHand(o, p.x + nx * g * d, p.y + ny * g * d)) d += 2; return d > p.hw * .45 && d < p.hw * 2.3 + 12 ? d : p.hw; }; it.far = edge(1); it.nigh = edge(-1); } if (it.t === 'back' || it.t === 'u') it.out = hp[it.i].y > cy ? 1 : -1; });
  /* share the nodes out along the loop */
  let fixed = 0; const len = [];
  sc.items.forEach((it, k) => { const c = it.t === 'loop' ? 24 : it.t === 'u' ? 11 : it.t === 'script' ? 0 : 1; sc.pieces.push({ kind:it.t, it, k, n:c }); fixed += c; sc.pieces.push({ kind:'seg', k, n:0 }); });
  const ev = sc.items.map(it => ends(sc, it, hp)); let tot = 0;
  const clear = (it, p, q) => { if (it.t !== 'back' && it.t !== 'u') return 0; const o = sc.holds[it.i].o, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; let e = 0; for (let d = 0; d < l * .6; d += 4) if (hitHand(o, p[0] + (q[0] - p[0]) * d / l, p[1] + (q[1] - p[1]) * d / l)) e = d; return e && e + R * 1.8; };
  sc.pieces.forEach(p => { if (p.kind === 'seg') { const b = (p.k + 1) % n; p.Da = clear(sc.items[p.k], ev[p.k].X, ev[b].E); p.Db = clear(sc.items[b], ev[b].E, ev[p.k].X); } });
  sc.pieces.forEach((p, j) => { if (p.kind === 'seg') { const a = ev[p.k].X, b = ev[(p.k + 1) % n].E; p.len = Math.hypot(a[0] - b[0], a[1] - b[1]); } else if (p.kind === 'script') p.len = even(line(sc, p.it), 40).T * 1.35; else p.len = 0; tot += p.len; });
  let left = N - fixed; const vari = sc.pieces.filter(p => p.kind === 'seg' || p.kind === 'script'); vari.forEach(p => { p.n = Math.max(4, Math.round((N - fixed) * p.len / tot)); left -= p.n; });
  vari.sort((a, b) => b.n - a.n); let q = 0; while (left !== 0) { const p = vari[q++ % vari.length]; if (left > 0) { p.n++; left--; } else if (p.n > 4) { p.n--; left++; } }
  let i0 = 0; sc.pieces.forEach((p, j) => { p.i0 = i0; i0 += p.n; p.a = new Float32Array(7); p.vd = [0, 1]; p.t0 = -1e9; p.pull = null; if (p.kind === 'script') p.pts = ease(even(line(sc, p.it), p.n)); });
  sc.TX = new Float32Array(N); sc.TY = new Float32Array(N); sc.TZ = new Float32Array(N); sc.TW = new Float32Array(N).fill(1); sc.piece = new Uint16Array(N); sc.fr = new Float32Array(N);
  sc.pieces.forEach((p, j) => { for (let i = 0; i < p.n; i++) { sc.piece[p.i0 + i] = j; sc.fr[p.i0 + i] = p.n > 1 ? i / (p.kind === 'seg' ? p.n : p.n - 1) : 0; } });
  aim(sc); sc.RX = sc.TX.slice(); sc.RY = sc.TY.slice();
  return sc;
}
function line(sc, it){ const [x0, y0, w] = sc.L.script, g = LINES[it.l], k = (it.l && sc.L.w2 || w) * W / g.w, y = (y0 + (it.l ? sc.L.two : 0)) * H, p = g.pts.map(q => [x0 * W + q[0] * k, y - q[1] * Math.min(k, H * .15)]); return it.l ? p.reverse() : p; }
function xy(sc, it, hp){
  if (typeof it.f === 'function') { const p = it.f({ mid:(a, b, k, s) => [(hp[a].x + hp[b].x) / 2, (hp[a].y + hp[b].y) / 2 + s * k * U] }); return { x:p[0], y:p[1] }; }
  const L = sc.L; if (sc.fig.clock) return { x:L.cx[it.f[0]] * W, y:(it.f[1] === 't' ? L.ct : L.cb) * H };
  const q = it.f[0] ? L.pr : L.pl; return { x:q[0] * W, y:q[1] * H + it.f[1] * R * 1.15 };
}
/* Where a stretch of string enters and leaves a hold, and the way round it. */
function ends(sc, it, hp){
  if (it.t === 'script') { const p = line(sc, it); return { E:p[0], X:p[p.length - 1] }; }
  if (it.t === 'pt') { const p = xy(sc, it, hp), q = [p.x + it.dx, p.y + it.dy]; return { E:q, X:q }; }
  const p = hp[it.i], st = U * .042;
  if (it.t === 'back') { const sp = sc.holds[it.i].o.sp * U, q = sp ? [p.x + it.k * sp, p.y] : [p.x, p.y + it.k * st * it.out]; return { E:q, X:q, D:sp ? U * .05 : Math.max(U * .06, p.hw * 1.3 + 14) }; }
  if (it.t === 'u') { const sp = sc.holds[it.i].o.sp * U; return { E:[p.x + it.a * sp, p.y], X:[p.x + it.b * sp, p.y], D:U * .05, p, sp }; }
  const nx = -p.ty * it.sgn, ny = p.tx * it.sgn, r = (it.nigh || p.hw) + R * .45, F = (it.far || p.hw) + R * .3, off = it.k * st, pi = R * 1.05;
  return { E:[p.x - nx * r + p.tx * (off + pi), p.y - ny * r + p.ty * (off + pi)], X:[p.x - nx * r + p.tx * (off - pi), p.y - ny * r + p.ty * (off - pi)], p, nx, ny, r, F, off, pi };
}
/* Fill TX/TY/TZ: where every node of the string should be, given the hands and whatever is being pulled. */
const CAP = [.3, .55, .75, .89, .97, 1];
function aim(sc){
  const { TX, TY, TZ, TW, items, pieces, fig } = sc, n = items.length, hp = sc.holds.map(h => handPoint(h.o, h.o.d.pts[h.p])), ev = items.map(it => ends(sc, it, hp)); sc.ev = ev; sc.hp = hp;
  for (const pc of pieces) {
    const k = pc.k, a = ev[k];
    if (pc.kind === 'seg') {
      const b = ev[(k + 1) % n], A = a.X, B = b.E, ia = items[k], ib = items[(k + 1) % n], hidden = ia.t === 'back' && ib.t === 'back' && sc.holds[ia.i].o === sc.holds[ib.i].o, len = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
      const za = fig.ring ? .1 + .85 * k / n : fig.z ? fig.z[k] : ia.z !== undefined ? ia.z : .5, zb = fig.ring ? za : fig.z ? fig.z[k] : ib.z !== undefined ? ib.z : .5; pc.A = A; pc.B = B; pc.hidden = hidden; pc.L = len;
      const Da = a.D && !hidden ? Math.min(pc.Da || a.D, len * .6) : 0, Db = b.D && !hidden ? Math.min(pc.Db || b.D, len * .6) : 0, pl = pc.pull;
      for (let i = 0; i < pc.n; i++) {
        const u = i / pc.n, j = pc.i0 + i; let x, y, z = hidden ? -1 : mix(za, zb, u);
        if (pl) { if (u < pl.f) { const q = u / pl.f; x = mix(A[0], pl.x, q); y = mix(A[1], pl.y, q); } else { const q = (u - pl.f) / (1 - pl.f); x = mix(pl.x, B[0], q); y = mix(pl.y, B[1], q); } if (!hidden) z += .15; }
        else { x = mix(A[0], B[0], u); y = mix(A[1], B[1], u); }
        if (Da) z = mix(-1, z, sm(Da, Da * 1.3, u * len)); if (Db) z = mix(-1, z, sm(Db, Db * 1.3, (1 - u) * len));
        TX[j] = x; TY[j] = y; TZ[j] = z;
      }
    } else if (pc.kind === 'loop') {
      for (let i = 0; i < pc.n; i++) { const j = pc.i0 + i, q = i < 11 ? mix(-a.r, a.F - R, i / 10) : i < 17 ? a.F - R + R * CAP[i - 11] : i === 17 ? a.F - R * .4 : mix(a.F - R, -a.r, (i - 18) / 5), al = a.off + a.pi * (1 - i / 11.5) - (i < 17 ? .24 : -.1) * a.F * Math.sqrt(Math.max(0, 1 - q * q / (q < 0 ? a.r * a.r : a.F * a.F))); TX[j] = a.p.x + a.nx * q + a.p.tx * al; TY[j] = a.p.y + a.ny * q + a.p.ty * al; TZ[j] = i < 17 ? .62 + .3 * Math.sin(i / 16 * Math.PI) : i === 23 ? .3 : -1; TW[j] = i > 10 && i < 17 ? Math.sqrt(1 - CAP[i - 11] ** 2) + .02 : i === 17 ? .4 : 1; }
    } else if (pc.kind === 'u') {
      for (let i = 0; i < pc.n; i++) { const f = i / (pc.n - 1) * Math.PI, j = pc.i0 + i; TX[j] = mix(a.E[0], a.X[0], (1 - Math.cos(f)) / 2); TY[j] = a.p.y + pc.it.out * Math.sin(f) * a.sp * .7; TZ[j] = -1; }
    } else if (pc.kind === 'script') {
      const pl = pc.pull, S = pc.pts, s0 = S[0], s1 = S[pc.n - 1]; pc.A = s0; pc.B = s1; pc.L = 1000;
      for (let i = 0; i < pc.n; i++) { const u = i / (pc.n - 1), j = pc.i0 + i; let x = S[i][0], y = S[i][1];
        if (pl) { const e = clamp(pl.amt * 2.3 - Math.abs(u - pl.f) * 1.7, 0, 1), ee = e * e * (3 - 2 * e), g = Math.exp(-Math.pow((u - pl.f) / .035, 2)), q = u < pl.f ? u / pl.f : (u - pl.f) / (1 - pl.f || 1), qx = u < pl.f ? mix(s0[0], pl.x, q) : mix(pl.x, s1[0], q), qy = u < pl.f ? mix(s0[1], pl.y, q) : mix(pl.y, s1[1], q); x = mix(x + pl.dx * g, qx, ee); y = mix(y + pl.dy * g, qy, ee); }
        TX[j] = x; TY[j] = y; TZ[j] = .25 + .5 * u; }
    } else { const j = pc.i0; TX[j] = a.E[0]; TY[j] = a.E[1]; TZ[j] = pc.kind === 'back' ? -1 : pc.it.z; }
  }
  /* in the last figure the string passes behind the laughing face */
  if (fig.ring) { const o = sc.hands[0], L = o.live; for (let i = 0; i < N; i++) { const v = ((TX[i] - L.x) * -L.n + (TY[i] - L.y) * L.c) / (o.d.h * L.s) + .5; if (v < .345 && Math.abs(TX[i] - L.x) < o.d.w * L.s * .36 && hitHand(o, TX[i], TY[i])) TZ[i] = -.4; } }
}
/* The last figure: everyone holds a point of an eleven-pointed star. */
function ring(sc){
  const L = sc.L, n = L.hands.length, c = [L.c[0] * W, L.c[1] * H], r = [L.r[0] * W, L.r[1] * H], P = [];
  const sh = HANDS.smile, sz = L.big * U, ss = sz / sh.h, ly = (port ? .905 : .93) * H, half = (sh.pts.r[0] - sh.pts.l[0]) * sh.w * ss / 2;
  sc.hands.push(makeHand({ h:'smile', p:'l', px:c[0] - half, py:ly, size:L.big, rot:0, from:'b' })); P.push(sc.hands[0], sc.hands[0]);
  for (let k = 2; k < n; k++) {
    const [h, p] = L.hands[k].split('.'), a = Math.PI / 2 - Math.PI / n + TAU * k / n, x = c[0] + r[0] * Math.cos(a), y = c[1] + r[1] * Math.sin(a), A = Math.atan2(c[1] - y, c[0] - x) / D2R, d = HANDS[h].dir, wr = v => ((v + 540) % 360) - 180, r0 = wr(A - d), r1 = wr(A - (180 - d)), fl = Math.abs(r1) < Math.abs(r0);
    const o = makeHand({ h, p, px:x, py:y, size:L.size * (RING[h] || 1), rot:fl ? r1 : r0, flip:fl, from:[-Math.cos(A * D2R), -Math.sin(A * D2R)] }); sc.hands.push(o); P.push(o);
  }
  const order = [1, 0]; for (let k = 2; k < n; k++) order.push(k);
  sc.holds = order.map((k, i) => ({ o:P[k], p:L.hands[i === 0 ? 0 : i === 1 ? 1 : k].split('.')[1] })); sc.holds[0] = { o:P[0], p:'r' }; sc.holds[1] = { o:P[0], p:'l' };
  for (let k = 0; k < n; k++) sc.items.push(Object.assign({ dx:0, dy:0, vx:0, vy:0 }, { t:'loop', i:k * sc.fig.ring % n, k:0 }));
}

/* ---------- the string itself ---------- */
let X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), VX = new Float32Array(N), VY = new Float32Array(N), C = new Float32Array(N * 3); const QX = new Float32Array(N), QY = new Float32Array(N);
for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) C[i * 3 + k] = COTTON[k];
let cur = null, next = null, leaving = [], flight = 9, lastT = 0, now = 0;
/* When the string changes hands, find the way round the loop that moves it least. */
function regrip(sc){
  let best = 1e30, bs = 0, bd = 1; const T = sc.RX, V = sc.RY;
  for (const d of [1, -1]) for (let s = 0; s < N; s += 8) { let e = 0; for (let i = 0; i < N; i += 12) { const j = ((s + d * i) % N + N) % N, a = X[i] - T[j], b = Y[i] - V[j]; e += a * a + b * b; } if (e < best) { best = e; bs = s; bd = d; } }
  const nx = new Float32Array(N), ny = new Float32Array(N), nz = new Float32Array(N), nu = new Float32Array(N), nv = new Float32Array(N), nc = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const j = ((bs + bd * i) % N + N) % N; nx[j] = X[i]; ny[j] = Y[i]; nz[j] = Z[i]; nu[j] = VX[i]; nv[j] = VY[i]; nc[j * 3] = C[i * 3]; nc[j * 3 + 1] = C[i * 3 + 1]; nc[j * 3 + 2] = C[i * 3 + 2]; }
  X = nx; Y = ny; Z = nz; VX = nu; VY = nv; C = nc;
}
function stain(sc, col){
  const at = pull ? pull.main : pick(sc), b = col.map(v => Math.min(1, v * 1.18 + .05));
  for (const it of at.on) { const p = sc.pieces[it.j], c = p.i0 + Math.round(it.f * p.n); for (let q = -42; q <= 42; q++) { const i = (c + q + N * 2) % N, w = .94 * (1 - sm(18, 42, Math.abs(q) + Math.random() * 9)); for (let k = 0; k < 3; k++) C[i * 3 + k] = mix(C[i * 3 + k], b[k], w); } }
}
function step(dt){
  const { TX, TY, TZ } = cur; flight += dt;
  if (flight < 1.9) {
    const sub = Math.max(1, Math.ceil(dt * 260)), h = dt / sub, slack = 1 - sm(.2, .5, flight), k = 9 + 470 * sm(.2, .55, flight), c = 2.4 + 2 * .24 * Math.sqrt(k) + 22 * sm(1.1, 1.9, flight), kap = 15000, g = 1500 * slack;
    for (let s = 0; s < sub; s++) { for (let i = 0; i < N; i++) { const a = i ? i - 1 : N - 1, b = i < N - 1 ? i + 1 : 0; const lx = X[a] + X[b] - 2 * X[i] - (TX[a] + TX[b] - 2 * TX[i]) * (1 - slack), ly = Y[a] + Y[b] - 2 * Y[i] - (TY[a] + TY[b] - 2 * TY[i]) * (1 - slack); VX[i] += (k * (TX[i] - X[i]) - c * VX[i] + kap * lx) * h; VY[i] += (k * (TY[i] - Y[i]) - c * VY[i] + kap * ly + g) * h; } for (let i = 0; i < N; i++) { X[i] += VX[i] * h; Y[i] += VY[i] * h; } }
  } else { const e = Math.exp(-14 * dt); for (let i = 0; i < N; i++) { QX[i] = (X[i] - (cur.PX ? cur.PX[i] : TX[i])) * e; QY[i] = (Y[i] - (cur.PY ? cur.PY[i] : TY[i])) * e; X[i] = TX[i] + QX[i]; Y[i] = TY[i] + QY[i]; VX[i] = VY[i] = 0; } }
  if (!cur.PX) { cur.PX = new Float32Array(N); cur.PY = new Float32Array(N); } cur.PX.set(TX); cur.PY.set(TY);
  const zt = 1 - Math.exp(-dt * 12); for (let i = 0; i < N; i++) Z[i] = flight > 1.9 ? TZ[i] : mix(Z[i], TZ[i], zt);
}
/* ringing strings */
const MODES = 6;
function pluck(j, f, h, dir, quiet){
  const p = cur.pieces[j]; if (!p || p.hidden || (p.kind !== 'seg' && p.kind !== 'script')) return; f = clamp(f, .06, .94);
  if (p.kind === 'script') { p.a.fill(0); for (let m = 3; m <= MODES; m++) p.a[m] = h * .5 * Math.sin(m * Math.PI * f); p.vd = [.3, .95]; }
  else { for (let m = 1; m <= MODES; m++) p.a[m] = 2 * h / (m * m * Math.PI * Math.PI * f * (1 - f)) * Math.sin(m * Math.PI * f); if (dir) p.vd = dir; else { const x = p.B[0] - p.A[0], y = p.B[1] - p.A[1], l = p.L || 1; p.vd = [-y / l, x / l]; } }
  p.t0 = now; p.w = TAU * clamp(4400 / (p.L + 60), 4.5, 11);
  if (!quiet) Sound.pluck(Math.round(mix(11, 0, sm(U * .1, U * 1.7, p.kind === 'script' ? U * (1.6 - f) : p.L))), cur.fig.root, clamp(.12 + h / 46, .1, .8), (mix(p.A[0], p.B[0], f) / W - .5) * 1.6);
}

/* ---------- pulling ---------- */
let pull = null, held = null, auto = null, wheelAmt = 0, wheelT = 0, coolT = 0, taken = 0;
const thr = () => Math.min(W, H) * (port ? .3 : .215);
function cross(sc, g){
  if (g.v) { const e = sc.ev[g.v[0]].E; return { x:e[0], y:e[1], on:[{ j:g.v[0] * 2 + 1, f:.02 }], v:g.v }; }
  const a = sc.pieces[g.s[0] * 2 + 1]; if (g.s.length < 2) return { x:(a.A[0] + a.B[0]) / 2, y:(a.A[1] + a.B[1]) / 2, on:[{ j:g.s[0] * 2 + 1, f:.5 }] };
  const b = sc.pieces[g.s[1] * 2 + 1], x1 = a.A[0], y1 = a.A[1], x2 = a.B[0], y2 = a.B[1], x3 = b.A[0], y3 = b.A[1], x4 = b.B[0], y4 = b.B[1], d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4) || 1e-6, t = clamp(((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d, .08, .92), s = clamp(-((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / d, .08, .92);
  return { x:mix(x1, x2, t), y:mix(y1, y2, t), on:[{ j:g.s[0] * 2 + 1, f:t }, { j:g.s[1] * 2 + 1, f:s }] };
}
const grabs = sc => (sc.fig.grab || []).map(g => Object.assign(cross(sc, g), { d:g.d }));
function pick(sc){ const g = grabs(sc); if (g.length) return g[0]; const j = sc.pieces.findIndex(p => p.kind === 'script'), p = sc.pieces[j], i = p.n * .52 | 0; return { x:p.pts[i][0], y:p.pts[i][1], on:[{ j, f:i / (p.n - 1) }], d:[.12, 1] }; }
function nearest(x, y){ let b = 1e9, bi = -1; for (let i = 0; i < N; i++) { const pc = cur.pieces[cur.piece[i]]; if (pc.hidden || cur.TZ[i] < -.3 || (pc.kind !== 'seg' && pc.kind !== 'script')) continue; const d = (X[i] - x) ** 2 + (Y[i] - y) ** 2; if (d < b) { b = d; bi = i; } } return { d:Math.sqrt(b), i:bi }; }
function startPull(main, twin, to){
  pull = { main, twin, dx:0, dy:0, amt:0, to:to === undefined ? after(cur.idx, 1) : to }; if (!next || next.idx !== pull.to) { if (next) leaving.push(...next.hands); next = scene(pull.to); next.hands.forEach(o => { o.hide = cur.hands.some(q => q.h === o.h); }); }
}
function movePull(dx, dy){
  const l = Math.hypot(dx, dy) || 1, m = Math.min(W, H) * .5, k = m * Math.tanh(l / m) / l; pull.dx = dx * k; pull.dy = dy * k; pull.amt = l * k / thr();
  const put = (g, s) => { if (g.v) { g.v.forEach(i => { const it = cur.items[i]; it.dx = pull.dx * s; it.dy = pull.dy * s; }); return; } g.on.forEach(o => { cur.pieces[o.j].pull = { f:o.f, x:g.x + pull.dx * s, y:g.y + pull.dy * s, dx:pull.dx * s, dy:pull.dy * s, amt:pull.amt }; }); };
  put(pull.main, 1); if (pull.twin) put(pull.twin, -1);
}
function letGo(){
  if (!pull) return; const back = (g, s) => { if (g.v) return; g.on.forEach(o => { const p = cur.pieces[o.j], h = Math.hypot(pull.dx, pull.dy); if (p.kind === 'script') { flight = Math.max(.56, Math.min(flight, .56)); } else if (h > 1) { pluck(o.j, o.f, h, [pull.dx * s / h, pull.dy * s / h], true); if (cur.PX) for (let i = p.i0; i < p.i0 + p.n; i++) { const u = cur.fr[i], q = u < o.f ? u / o.f : (1 - u) / (1 - o.f); cur.PX[i] -= pull.dx * s * q; cur.PY[i] -= pull.dy * s * q; X[i] -= pull.dx * s * q; Y[i] -= pull.dy * s * q; } } p.pull = null; }); };
  if (pull.amt > .04) Sound.pluck(3, cur.fig.root, clamp(pull.amt * .7, .1, .7), 0);
  back(pull.main, 1); if (pull.twin) back(pull.twin, -1); pull = null;
}
const after = (i, d) => { let k = i + d; if (k >= FIGS.length) k = 1; if (k < 0) k = 0; return k; };

/* ---------- handing over ---------- */
let dyeA = hex(FIGS[0].dye), dyeB = dyeA, dyeT = 9, dyeO = [0, 0], front = 1e5;
function go(idx, origin){
  if (!cur) return; const old = cur; if (idx === old.idx) { letGo(); return; } auto = null;
  const g = pull ? pull.main : pick(old), O = origin || (pull && !g.v ? [g.x + pull.dx, g.y + pull.dy] : [g.x, g.y]);
  stain(old, hex(old.fig.dye)); const sc = next && next.idx === idx ? next : scene(idx); if (next && next !== sc) leaving.push(...next.hands); next = null; pull = null; held = null;
  sc.hands.forEach(o => { const q = old.hands.find(q => q.h === o.h && q.f === o.f); o.hide = false; if (q) { o.was = { x:q.live.x, y:q.live.y, r:q.live.r, s:q.live.s }; o.prog = 0; o.seed = q.seed; q.gone = true; } o.progT = 1; o.reachT = .62; });
  old.hands.forEach(o => { if (!o.gone) { o.progT = 0; o.held = false; leaving.push(o); } });
  cur = sc; regrip(sc); dyeA = hex(old.fig.dye); dyeB = hex(sc.fig.dye); dyeO = O; dyeT = 0; [mask0, mask1] = [mask1, mask0];
  if (still.matches) { leaving = []; sc.hands.forEach(o => { o.prog = 1; o.vprog = 0; o.reachT = 0; o.was = null; }); dyeT = 9; sc.hands.forEach(o => pose(o, false, now)); aim(sc); X.set(sc.TX); Y.set(sc.TY); Z.set(sc.TZ); flight = 9; }
  else { flight = 0; for (let i = 0; i < N; i++) { VX[i] = VX[i] * .3 + Math.sin(i * .061 + idx) * 210; VY[i] = VY[i] * .3 + Math.cos(i * .083 + idx * 2) * 150; } }
  taken++; Sound.thump(); setTimeout(() => Sound.chord(sc.fig.root), still.matches ? 0 : 430); coolT = now + 900; wheelAmt = 0;
  ui(sc); story(sc, true);
}
function autoPull(to){ if (!cur || pull || held || now < coolT - 350) return; if (still.matches) { go(to); return; } const g = grabs(cur), m = g[0] || pick(cur); startPull(m, g[1], to); auto = { t:0, d:m.d || [0, 1] }; }

/* ---------- words poured between the strings ---------- */
const box = $('#story'), CELL = 9; let words = [], occ = null, ow = 0, oh = 0, storyY = 0, dirty = 0;
const rule = document.createElement('canvas').getContext('2d'); const FACE = '"Alegreya Sans", "Trebuchet MS", sans-serif', WT = 500;
function crowd(sc){
  ow = Math.ceil(W / CELL) + 1; oh = Math.ceil(H / CELL) + 1; if (!occ || occ.length !== ow * oh) occ = new Uint8Array(ow * oh); else occ.fill(0);
  const dot = (x, y, m) => { const a = Math.max(0, (x - m) / CELL | 0), b = Math.min(ow - 1, (x + m) / CELL | 0), c = Math.max(0, (y - m) / CELL | 0), d = Math.min(oh - 1, (y + m) / CELL | 0); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) occ[j * ow + i] = 1; };
  const { TX, TY, TZ } = sc; for (let i = 0; i < N; i++) { const j = (i + 1) % N, l = Math.hypot(TX[j] - TX[i], TY[j] - TY[i]), n = Math.max(1, Math.ceil(l / 6)); for (let q = 0; q < n; q++) dot(mix(TX[i], TX[j], q / n), mix(TY[i], TY[j], q / n), R + (port ? 9 : 14)); }
  if (!sc.L.story.over) for (const o of sc.hands) { const g = grid[o.h], L = o.live; if (!g) continue; for (let v = 0; v < g.h; v++) for (let u = 0; u < g.w; u++) if (g.a[v * g.w + u]) { const x = ((u + .5) / g.w - .5) * o.d.w * L.s * o.f, y = ((v + .5) / g.h - .5) * o.d.h * L.s; dot(L.x + x * L.c - y * L.n, L.y + x * L.n + y * L.c, 12); } }
}
function gap(y0, y1, sx){
  const a = Math.max(0, y0 / CELL | 0), b = Math.min(oh - 1, y1 / CELL | 0), hit = i => { for (let j = a; j <= b; j++) if (occ[j * ow + i]) return true; return false; }; let s = clamp(sx / CELL | 0, 0, ow - 1);
  if (hit(s)) { let k = 1, m = ow * .03 | 0; for (; k < m; k++) { if (s - k >= 0 && !hit(s - k)) { s -= k; break; } if (s + k < ow && !hit(s + k)) { s += k; break; } } if (k >= m) return null; }
  let l = s, r = s; while (l > 0 && !hit(l - 1)) l--; while (r < ow - 1 && !hit(r + 1)) r++; return [Math.max(l * CELL, 18), Math.min((r + 1) * CELL, W - 18)];
}
function pour(sc, list, fs, y0, y1){
  const S = sc.L.story, MX = S.max * (port ? clamp(W / 390, 1, 1.75) : clamp(U / 842, 1, 1.4)), lh = fs * 1.3, sp = fs * .235, out = []; let even_ = 0, last = 9, lines = 0, i = 0, y = y0; const minW = Math.min(MX * .5, fs * 7);
  while (i < list.length) { if (y + lh > y1) return null; const g = gap(y + fs * .12, y + lh - fs * .1, S.x * W); if (g) { let [l, r] = g; let mx = MX; if (S.even && !i) { let t = 0, q = 0; do t += list[q].u * fs + sp; while (++q < list.length && !list[q].br); const av = Math.min(mx, r - l); even_ = t > av ? t / Math.ceil(t / av) * 1.08 : 0; } if (even_) mx = Math.min(mx, even_); if (r - l > mx) { const c = clamp(S.x * W, l + mx / 2, r - mx / 2); l = c - mx / 2; r = c + mx / 2; } if (r - l >= minW) { let w = 0, k = i; while (k < list.length && !(k > i && list[k].br) && w + list[k].u * fs + (k > i ? sp : 0) <= r - l) { w += list[k].u * fs + (k > i ? sp : 0); k++; } if (k > i) { let x = S.al === 'c' ? (l + r - w) / 2 : l; for (let q = i; q < k; q++) { out.push([x, y]); x += list[q].u * fs + sp; } last = k - i; lines++; i = k; } } } y += lh; }
  out.end = y; out.lone = last < 2 && lines > 2; return out;
}
function fit(sc, list){
  const S = sc.L.story, a = S.y0 * H, b = Math.min(S.y1 * H, H - 6); let best = null, fs;
  for (fs = Math.min(S.fs[0], S.fs[0] * (port ? clamp(W / 390, 1, 1.45) : clamp(U / 800, .72, 1.25))); fs >= S.fs[1] - .01; fs -= .5) { best = pour(sc, list, fs, a, b); if (best) break; }
  if (!best) { for (fs = S.fs[1]; fs >= 13.5 && !best; fs -= .5) best = pour(sc, list, fs, a, b); if (!best) { fs = 14; best = pour(sc, list, fs, a, 1e5) || []; } }
  if (best.lone) for (let f = fs - .5; f >= Math.max(S.fs[1], fs - 4); f -= .5) { const q = pour(sc, list, f, a, b); if (q && !q.lone) { best = q; fs = f; break; } }
  if (S.bot || S.va) { const free = b - best.end; if (free > 4) for (let k = S.bot ? 1 : S.va; k > .05; k -= .1) { const q = pour(sc, list, fs, a + free * k, b); if (q && (best.lone || !q.lone)) { best = q; break; } } }
  return { best, fs };
}
function story(sc, fresh){
  sc.hands.forEach(o => { o.keep = Object.assign({}, o.live); pose(o, true, 0); }); const hold = cur; aim(sc); crowd(sc);
  if (fresh) {
    [...box.children].forEach(e => { e.classList.add('out'); setTimeout(() => e.remove(), 420); }); rule.font = `${WT} 100px ${FACE}`;
    words = sc.fig.text.replace('\n', ' \n').split(' ').map(w => { const br = w[0] === '\n'; if (br) w = w.slice(1); const e = document.createElement('span'); e.textContent = w; return { e, br, u:rule.measureText(w).width / 100, x:0, y:0, vx:0, vy:0, tx:0, ty:0, on:false }; });
    const f = document.createDocumentFragment(); words.forEach(w => { f.append(w.e, ' '); }); box.append(f);
  }
  const { best, fs } = fit(sc, words); words.forEach((w, i) => { const p = best[i] || [0, H]; w.tx = p[0]; w.ty = p[1]; if (fresh) { w.x = p[0]; w.y = p[1] + 14; w.vx = w.vy = 0; } w.fs = fs; w.e.style.fontSize = fs + 'px'; }); sc.fs = fs;
  sc.hands.forEach(o => { Object.assign(o.live, o.keep); }); aim(sc); cur = hold; dirty = 1;
}
function repour(){ /* the string moved: let the text find its new edges at the same size */
  crowd(cur); const S = cur.L.story, a = S.y0 * H, b = H - 6; const q = pour(cur, words, cur.fs, Math.min(...words.map(w => w.ty)), b) || pour(cur, words, cur.fs, a, b); if (q) words.forEach((w, i) => { w.tx = q[i][0]; w.ty = q[i][1]; }); dirty = 1;
}
function moveWords(dt){
  if (!dirty) return; let busy = 0; const show = front;
  for (const w of words) {
    if (!w.on && (Math.hypot(w.tx - dyeO[0], w.ty - dyeO[1]) < show - 110 || dyeT > 2.6)) { w.on = true; w.e.classList.add('on'); }
    if (still.matches) { w.x = w.tx; w.y = w.ty; } else if (w.on) { w.vx += ((w.tx - w.x) * 130 - w.vx * 17) * dt; w.vy += ((w.ty - w.y) * 130 - w.vy * 17) * dt; w.x += w.vx * dt; w.y += w.vy * dt; }
    if (!w.on || Math.abs(w.tx - w.x) + Math.abs(w.ty - w.y) + Math.abs(w.vx) + Math.abs(w.vy) > .2) busy = 1;
    w.e.style.transform = `translate(${w.x.toFixed(1)}px,${w.y.toFixed(1)}px)`;
  }
  dirty = busy;
}

/* ---------- lettering that fills the gaps ---------- */
let atlas = null; const GL_ = {};
function letters(){
  const set = [...new Set(FIGS.flatMap(f => [...(f.land.disp || []), ...(f.port.disp || [])]).map(d => d.t).join('').replace(/ /g, ''))], px = 400, cw = 640, ch = 420, cols = 4, rows = Math.ceil(set.length / cols), c = document.createElement('canvas'); c.width = cols * cw; c.height = rows * ch; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff';
  x.font = `${px}px "Dela Gothic One", "Arial Black", sans-serif`; const cap = x.measureText('H').actualBoundingBoxAscent, fs = px * (ch - 40) / cap; x.font = `${fs}px "Dela Gothic One", "Arial Black", sans-serif`; const cp = x.measureText('H').actualBoundingBoxAscent;
  set.forEach((g, i) => { const m = x.measureText(g), l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight, w = l + r, X0 = (i % cols) * cw, Y0 = (i / cols | 0) * ch, k = Math.min(1, (cw - 24) / w); x.save(); x.translate(X0 + 12, Y0 + 20 + cp); x.scale(k, 1); x.fillText(g, l, 0); x.restore(); GL_[g] = { u0:(X0 + 12) / c.width, u1:(X0 + 12 + w * k) / c.width, v0:(Y0 + 16) / c.height, v1:(Y0 + 24 + cp) / c.height, w:w / cp }; });
  if (atlas) gl.deleteTexture(atlas); atlas = tex(gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); gl.generateMipmap(gl.TEXTURE_2D);
}
let wander = false; const COLS = 96, lo = new Float32Array(COLS + 1), hi = new Float32Array(COLS + 1);
function letterMesh(sc){
  let n = 0; const push = (x, y, u, v) => { meshV[n++] = x; meshV[n++] = y; meshV[n++] = u; meshV[n++] = v; };
  if (sc.fig.script) { const [x0, y0, w] = sc.L.script, g = LINES[0], k = w * W / g.w, G = GL_.I, u = (G.u0 + G.u1) / 2, v = (G.v0 + G.v1) / 2, r = Math.max(R * 1.25, k * .13); for (const d of g.dots) { const x = x0 * W + d[0] * k, y = y0 * H - d[1] * Math.min(k, H * .15); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, b = (i + 1) / 20 * TAU; push(x, y, u, v); push(x + Math.cos(a) * r, y + Math.sin(a) * r, u, v); push(x + Math.cos(b) * r, y + Math.sin(b) * r, u, v); } } }
  for (const d of sc.L.disp || []) {
    const vert = d.ax === 'y', A = vert ? sc.TY : sc.TX, B = vert ? sc.TX : sc.TY, SA = vert ? H : W, SB = vert ? W : H, a0 = (vert ? d.y : d.x)[0] * SA, a1 = (vert ? d.y : d.x)[1] * SA, [s0, s1] = d.seed, i0 = vert ? 1 : 0, i1 = vert ? 0 : 1;
    const top = (d.top !== undefined ? d.top : .012) * SB, bot = (d.bot !== undefined ? d.bot : .988) * SB, m = R + (port ? 5 : 8);
    for (let c = 0; c <= COLS; c++) { const a = mix(a0, a1, c / COLS), k = clamp((a / SA - s0[i0]) / ((s1[i0] - s0[i0]) || 1), 0, 1), sd = wander && d.mid ? clamp(d.mid[c], top, bot) : mix(s0[i1], s1[i1], k) * SB; let u = top, w = bot;
      for (let i = 0; i < N; i++) { const j = i < N - 1 ? i + 1 : 0, p = A[i], q = A[j]; if ((p <= a) === (q <= a)) continue; const t = (a - p) / (q - p), b = mix(B[i], B[j], t), sl = (B[j] - B[i]) / (q - p), mm = m * Math.min(3.2, Math.sqrt(1 + sl * sl)); if (b < sd) { if (b + mm > u) u = b + mm; } else if (b - mm < w) w = b - mm; }
      lo[c] = u; hi[c] = Math.max(u, w); if (!d.mid) d.mid = new Float32Array(COLS + 1); if (!wander || w - u > R * 2) d.mid[c] = (u + w) / 2; }
    const at = (arr, a) => { const q = clamp((a - a0) / (a1 - a0), 0, 1) * COLS, c = Math.min(COLS - 1, q | 0); return mix(arr[c], arr[c + 1], q - c); };
    const ch = [...d.t]; if (!vert) {
      let w = ch.map(c => c === ' ' ? .28 : GL_[c].w * (c === 'I' ? 1.25 : 1)); const tot = a1 - a0; let xs; for (let it = 0; it < 4; it++) { const s = w.reduce((a, b) => a + b); xs = [a0]; w.forEach((v, i) => xs.push(xs[i] + v / s * tot)); if (it < 3) w = ch.map((c, i) => { const mid = (xs[i] + xs[i + 1]) / 2, h = Math.max(8, at(hi, mid) - at(lo, mid)); return (c === ' ' ? .28 : GL_[c].w * (c === 'I' ? 1.25 : 1)) * Math.pow(h, .3); }); }
      const g = Math.max(2, R * .5); ch.forEach((c, i) => { if (c === ' ') return; const G = GL_[c], x0 = xs[i] + g / 2, x1 = xs[i + 1] - g / 2, K = 12; for (let k = 0; k < K; k++) { const xa = mix(x0, x1, k / K), xb = mix(x0, x1, (k + 1) / K), ua = mix(G.u0, G.u1, k / K), ub = mix(G.u0, G.u1, (k + 1) / K), ta = at(lo, xa), tb = at(lo, xb), ba = at(hi, xa), bb = at(hi, xb); if (ba - ta < 7 && bb - tb < 7) continue; push(xa, ta, ua, G.v0); push(xb, tb, ub, G.v0); push(xa, ba, ua, G.v1); push(xa, ba, ua, G.v1); push(xb, tb, ub, G.v0); push(xb, bb, ub, G.v1); } });
    } else {
      const s = ch.reduce((a, c) => a + GL_[c].w, 0); let acc = 0; for (const c of ch) { const G = GL_[c], f0 = acc / s, f1 = (acc + G.w) / s; acc += G.w; const K = 26; for (let k = 0; k < K; k++) { const ya = mix(a0, a1, k / K), yb = mix(a0, a1, (k + 1) / K), la = at(lo, ya), ha = at(hi, ya), lb = at(lo, yb), hb = at(hi, yb), g = 3, va = mix(G.v0, G.v1, k / K), vb = mix(G.v0, G.v1, (k + 1) / K); if (ha - la < 20) continue; const xa0 = mix(la, ha, f0) + g, xa1 = mix(la, ha, f1) - g, xb0 = mix(lb, hb, f0) + g, xb1 = mix(lb, hb, f1) - g; push(xa0, ya, G.u0, va); push(xa1, ya, G.u1, va); push(xb0, yb, G.u0, vb); push(xb0, yb, G.u0, vb); push(xa1, ya, G.u1, va); push(xb1, yb, G.u1, vb); } }
    }
  }
  return n / 4;
}

/* ---------- drawing ---------- */
const order = Array.from({ length:N }, (_, i) => i), qz = new Float32Array(N); let backs = 0; const OX = new Float32Array(N), OY = new Float32Array(N), UX = new Float32Array(N), UY = new Float32Array(N), LN = new Float32Array(N);
function cord(){
  for (const p of cur.pieces) { const age = (now - p.t0) / 1000; p.ring = age < 2.4 && p.a[1] + p.a[3] !== 0 && !still.matches; if (p.ring) { p.am = p.am || new Float32Array(MODES + 1); for (let m = 1; m <= MODES; m++) p.am[m] = p.a[m] * Math.cos(p.w * m * age) * Math.exp(-age * (2.1 + m * 1.25)); } }
  for (let i = 0; i < N; i++) { let x = X[i], y = Y[i]; const p = cur.pieces[cur.piece[i]]; if (p.ring) { const u = cur.fr[i]; let s = 0; for (let m = 1; m <= MODES; m++) s += p.am[m] * Math.sin(m * Math.PI * u); x += s * p.vd[0]; y += s * p.vd[1]; } OX[i] = x; OY[i] = y; }
  for (let k = 0; k < 4; k++) { const fx = OX[0], fy = OY[0]; let ax = OX[N - 1], ay = OY[N - 1]; for (let i = 0; i < N; i++) { const x = OX[i], y = OY[i], bx = i < N - 1 ? OX[i + 1] : fx, by = i < N - 1 ? OY[i + 1] : fy; OX[i] = (ax + 2 * x + bx) / 4; OY[i] = (ay + 2 * y + by) / 4; ax = x; ay = y; } }
  /* a smooth curve through the nodes, so tight bends stay round */
  for (let i = 0; i < N; i++) { const b = i < N - 1 ? i + 1 : 0; LN[i] = Math.hypot(OX[b] - OX[i], OY[b] - OY[i]) || 1e-3; }
  for (let i = 0; i < N; i++) { const a = i ? i - 1 : N - 1, b = i < N - 1 ? i + 1 : 0, la = LN[a], lb = LN[i], ax = (OX[i] - OX[a]) / la, ay = (OY[i] - OY[a]) / la; let x = ax * lb + (OX[b] - OX[i]) / lb * la, y = ay * lb + (OY[b] - OY[i]) / lb * la; let l = Math.hypot(x, y); if (l < .15 * (la + lb)) { x = ax; y = ay; l = 1; } UX[i] = x / l; UY[i] = y / l; }
  const full = flight > 1, wk = full ? 1 : sm(.5, 1, flight); let s = 0, o = 0, lx = OX[0], ly = OY[0];
  for (let q = 0; q <= N; q++) { const i = q % N, b = (i + 1) % N, L = LN[i], x0 = OX[i], y0 = OY[i], x1 = OX[b], y1 = OY[b], p0 = UX[i] * L, r0 = UY[i] * L, p1 = UX[b] * L, r1 = UY[b] * L, w0 = mix(1, cur.TW[i], wk), w1 = mix(1, cur.TW[b], wk), c0 = i * 3, c1 = b * 3;
    for (let k = 0; k < (q < N ? FINE : 1); k++) { const t = k / FINE, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2, x = h0 * x0 + h1 * p0 + h2 * x1 + h3 * p1, y = h0 * y0 + h1 * r0 + h2 * y1 + h3 * r1, g = 6 * t2 - 6 * t, g1 = 3 * t2 - 4 * t + 1, g3 = 3 * t2 - 2 * t; let dx = g * (x0 - x1) + g1 * p0 + g3 * p1, dy = g * (y0 - y1) + g1 * r0 + g3 * r1; const d = Math.hypot(dx, dy) || 1, w = mix(w0, w1, t) / d; dx *= w; dy *= w; s += Math.hypot(x - lx, y - ly) / R; lx = x; ly = y; const z = mix(Z[i], Z[b], t);
      for (let sd = -1; sd < 2; sd += 2) { cordV[o] = x; cordV[o + 1] = y; cordV[o + 2] = -dy; cordV[o + 3] = dx; cordV[o + 4] = sd; cordV[o + 5] = s; cordV[o + 6] = z; cordV[o + 7] = mix(C[c0], C[c1], t); cordV[o + 8] = mix(C[c0 + 1], C[c1 + 1], t); cordV[o + 9] = mix(C[c0 + 2], C[c1 + 2], t); cordV[o + 10] = 1; o += 11; } } }
  for (let i = 0; i < N; i++) qz[i] = (Z[i] + Z[(i + 1) % N]) / 2; order.sort((a, b) => qz[a] - qz[b]); backs = 0; let k = 0; for (const i of order) { if (qz[i] < 0) backs += FINE; for (let j = 0; j < FINE; j++) { const a = (i * FINE + j) * 2; cordI[k++] = a; cordI[k++] = a + 1; cordI[k++] = a + 2; cordI[k++] = a + 2; cordI[k++] = a + 1; cordI[k++] = a + 3; } }
  gl.bindBuffer(gl.ARRAY_BUFFER, bCord); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cordV); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bCordI); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, cordI);
}
function drawHands(p, all, grow, ox, oy, lod){
  gl.uniform2f(p.u.uRes, W, VH); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(p.u.uI, 0);
  for (const o of all) { if (o.hide || !tx[o.h]) continue; const L = o.live, w = o.d.w * L.s * o.f * grow, h = o.d.h * L.s * grow; gl.uniform4f(p.u.uM, L.c * w, L.n * w, -L.n * h, L.c * h); gl.uniform2f(p.u.uT, L.x + ox * (1 + o.lift * .8), L.y + oy * (1 + o.lift * .8)); if (p.u.uLift) gl.uniform1f(p.u.uLift, o.lift); if (p.u.uLod) gl.uniform1f(p.u.uLod, lod); gl.bindTexture(gl.TEXTURE_2D, tx[o.h]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
}
function draw(){
  const all = [...leaving, ...cur.hands, ...(next ? next.hands : [])], pw = cv.width, ph = cv.height; cord();
  /* lettering */
  if (atlas) { gl.bindFramebuffer(gl.FRAMEBUFFER, mask1.f); gl.viewport(0, 0, mask1.w, mask1.h); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const n = letterMesh(cur); if (n) { gl.useProgram(pWarp.p); gl.uniform2f(pWarp.u.uRes, W, VH); gl.bindBuffer(gl.ARRAY_BUFFER, bMesh); gl.bufferSubData(gl.ARRAY_BUFFER, 0, meshV.subarray(0, n * 4)); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.uniform1i(pWarp.u.uI, 0); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(vMesh); gl.drawArrays(gl.TRIANGLES, 0, n); } }
  /* shadows */
  gl.bindFramebuffer(gl.FRAMEBUFFER, shade.f); gl.viewport(0, 0, shade.w, shade.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
  gl.useProgram(pHandSh.p); gl.bindVertexArray(vHandSh); drawHands(pHandSh, all, 1.24, U * .016, U * .024, 5.2);
  gl.useProgram(pCordSh.p); gl.bindVertexArray(vCordSh); gl.uniform2f(pCordSh.u.uRes, W, VH); gl.uniform1f(pCordSh.u.uR, R); gl.uniform1f(pCordSh.u.uW, 2.5); gl.uniform1f(pCordSh.u.uMode, 0); gl.uniform2f(pCordSh.u.uOff, R * .55, R * .95); gl.drawElements(gl.TRIANGLES, NV * 6, gl.UNSIGNED_SHORT, 0);
  gl.uniform1f(pCordSh.u.uMode, 1); gl.uniform1f(pCordSh.u.uW, 2.1); gl.uniform2f(pCordSh.u.uOff, R * .3, R * .5); gl.drawElements(gl.TRIANGLES, NV * 6, gl.UNSIGNED_SHORT, 0);
  /* cloth */
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, pw, ph); gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.useProgram(pCloth.p); let u = pCloth.u;
  gl.uniform2f(u.uRes, pw, ph); gl.uniform1f(u.uDpr, dpr); gl.uniform2f(u.uO, dyeO[0], dyeO[1]); gl.uniform1f(u.uP, front); gl.uniform1f(u.uSel, SEL); gl.uniform1f(u.uJ, port ? 2.4 : 5); gl.uniform1f(u.uH, VH); gl.uniform3fv(u.uA, dyeA); gl.uniform3fv(u.uB, dyeB);
  [mask0.t, mask1.t, shade.t, weave.t].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.uniform1i(u.uM0, 0); gl.uniform1i(u.uM1, 1); gl.uniform1i(u.uSh, 2); gl.uniform1i(u.uW, 3); gl.bindVertexArray(vQuad); gl.drawArrays(gl.TRIANGLES, 0, 3);
  /* string behind, hands, string in front; all tucked under the hem */
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.round((SEL + 1) * dpr), pw, ph);
  const rope = (from, n) => { if (!n) return; gl.useProgram(pCord.p); const q = pCord.u; gl.uniform2f(q.uRes, W, VH); gl.uniform2f(q.uOff, 0, 0); gl.uniform1f(q.uR, R); gl.uniform1f(q.uW, 1.42); gl.uniform1f(q.uDpr, dpr); gl.uniform2f(q.uPx, pw, ph); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shade.t); gl.uniform1i(q.uSh, 1); gl.bindVertexArray(vCord); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, from * 12); };
  rope(0, backs); gl.useProgram(pHand.p); gl.uniform2f(pHand.u.uPx, pw, ph); gl.uniform3fv(pHand.u.uDye, dyeB); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shade.t); gl.uniform1i(pHand.u.uSh, 1); gl.bindVertexArray(vHand); drawHands(pHand, all, 1, 0, 0, 0); rope(backs, NV - backs);
  gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(null);
}

/* ---------- every frame ---------- */
function spring(o, k, v, t, st, dm, dt){ o[v] += ((t - o[k]) * st - o[v] * dm) * dt; o[k] += o[v] * dt; }
let slow = 0, frames = 0, wasSlow = 0, lockQ = false, cost = 0, repourT = 0, wasMoving = false;
function frame(ms){
  requestAnimationFrame(frame); if (!cur) return; const t0 = performance.now(); const raw = Math.min(100, ms - lastT); lastT = ms; const dt = Math.min(raw, 34) / 1000; now = ms;
  frames++; if (frames > 50 && !lockQ && document.visibilityState === 'visible') { slow = slow ? mix(slow, raw, .03) : raw; if (frames > 220 && slow > 29) { if (wasSlow && slow > wasSlow * .86) { quality = 1; lockQ = true; } else { wasSlow = slow; quality = Math.max(.62, quality * .8); lockQ = quality <= .62; } frames = 0; slow = 0; resize(true); } }
  dyeT += dt; const far = Math.hypot(Math.max(dyeO[0], W - dyeO[0]), Math.max(dyeO[1], VH - dyeO[1])) + 260, e = clamp((dyeT - .1) / 2.3, 0, 1); front = e >= 1 ? 1e5 : e <= 0 ? 0 : far * (1 - Math.pow(1 - e, 2.2)) * (.35 + .65 * e) + 20 * Math.min(1, e * 20);
  if (auto) { auto.t += dt / .62; const q = auto.t < 1 ? auto.t * auto.t * (3 - 2 * auto.t) : 1, l = thr() * 1.02 * q; movePull(auto.d[0] * l, auto.d[1] * l); if (auto.t >= 1) { const to = pull.to; auto = null; go(to); } }
  if (wheelAmt && ms - wheelT > 260 && !auto) { wheelAmt *= Math.exp(-dt * 7); if (Math.abs(wheelAmt) < .02) wheelAmt = 0; if (pull && pull.wheel) { if (!wheelAmt) letGo(); else movePull(pull.wheel[0] * thr() * Math.abs(wheelAmt), pull.wheel[1] * thr() * Math.abs(wheelAmt)); } }
  const amt = pull ? clamp(pull.amt, 0, 1) : 0;
  if (next) { const g = sm(.06, 1, amt); next.hands.forEach(o => { o.progT = g * .5; }); if (!pull && next.hands.every(o => o.prog < .02)) next = null; }
  cur.hands.forEach(o => { if (o.reachT && flight > .3) o.reachT = 0; });
  let moving = !!pull;
  for (const o of [...leaving, ...cur.hands, ...(next ? next.hands : [])]) {
    const mine = cur.hands.includes(o); if (mine) { spring(o, 'prog', 'vprog', o.progT, 70, 13.5, dt); spring(o, 'reach', 'vreach', o.reachT, o.reachT ? 60 : 105, o.reachT ? 14 : 11, dt); } else spring(o, 'prog', 'vprog', o.progT, o.progT ? 60 : 26, 11, dt);
    if (o.held) { o.vx = (o.qx - o.dx) * 22; o.vy = (o.qy - o.dy) * 22; o.dx += o.vx * dt; o.dy += o.vy * dt; moving = true; } else { spring(o, 'dx', 'vx', 0, 150, 9, dt); spring(o, 'dy', 'vy', 0, 150, 9, dt); if (Math.abs(o.dx) + Math.abs(o.dy) > 1.5) moving = true; }
    const pu = mine && pull ? .07 : 0; o.gx = mix(o.gx, pu * (pull ? pull.dx : 0), 1 - Math.exp(-dt * 9)); o.gy = mix(o.gy, pu * (pull ? pull.dy : 0), 1 - Math.exp(-dt * 9)); o.lift = mix(o.lift, o.held ? 1 : o.over ? .45 : 0, 1 - Math.exp(-dt * 10)); if (o.was && o.prog > .995 && Math.abs(o.vprog) < .02) o.was = null; pose(o, false, ms);
  }
  leaving = leaving.filter(o => o.prog > .015);
  for (const it of cur.items) if (!(pull && [pull.main, pull.twin].some(g => g && g.v && g.v.some(i => cur.items[i] === it)))) { if (it.dx || it.dy) { spring(it, 'dx', 'vx', 0, 700, 9, dt); spring(it, 'dy', 'vy', 0, 700, 9, dt); if (Math.abs(it.dx) + Math.abs(it.dy) + Math.abs(it.vx) + Math.abs(it.vy) < .3) it.dx = it.dy = it.vx = it.vy = 0; } }
  wander = moving && flight > 1.4; R += (R0 * (cur.L.thin || 1) - R) * (1 - Math.exp(-dt * 5)); aim(cur); step(dt); if ((moving || wasMoving) && flight > 1.4 && ms - repourT > 45) { repourT = ms; repour(); wasMoving = moving; } moveWords(dt); hint(); draw(); cost = mix(cost, performance.now() - t0, .05);
}

/* ---------- hands on the string ---------- */
let px = 0, py = 0, down = false, mvT = 0; const tag = $('#tag');
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function overHand(x, y){ if (y > H) return null; for (let i = cur.hands.length - 1; i >= 0; i--) if (hitHand(cur.hands[i], x, y)) return cur.hands[i]; return null; }
function label(o, x, y){
  if (!o) { tag.hidden = true; tag.o = null; return; } if (tag.o !== o) { tag.o = o; const d = o.d; tag.replaceChildren(...[['b', d.name], ['span', d.from], ['span', d.of + ', ' + d.at]].map(([t, s]) => { const e = document.createElement(t); e.textContent = s; return e; })); tag.hidden = false; }
  const w = tag.offsetWidth, h = tag.offsetHeight; tag.style.transform = `translate(${clamp(x + 20, 10, W - w - 10)}px,${clamp(y + 22 + h > H ? y - h - 18 : y + 22, 10, H - h - 6)}px)`;
}
cv.addEventListener('pointerdown', e => {
  if (!cur || e.button) return; Sound.init(); [px, py] = at(e); if (py > H) return; down = true; cv.setPointerCapture(e.pointerId); if (auto) return; if (pull) letGo();
  const touch = e.pointerType !== 'mouse', near = grabs(cur).map((g, i) => ({ g, i, d:Math.hypot(g.x - px, g.y - py) })).sort((a, b) => a.d - b.d)[0], n = nearest(px, py), o = overHand(px, py), all = grabs(cur);
  if (near && near.d < (touch ? 64 : 48)) { startPull(near.g, all[1 - near.i]); pull.from = [px, py]; }
  else if (n.d < (touch ? 40 : 24) || (!o && n.d < (touch ? 110 : 80))) { const j = cur.piece[n.i], f = clamp(cur.fr[n.i], .06, .94), p = cur.pieces[j]; startPull({ x:p.kind === 'script' ? p.pts[n.i - p.i0][0] : mix(p.A[0], p.B[0], f), y:p.kind === 'script' ? p.pts[n.i - p.i0][1] : mix(p.A[1], p.B[1], f), on:[{ j, f }] }); pull.from = [px, py]; pull.main.lead = [px - pull.main.x, py - pull.main.y]; }
  else if (o) { held = o; o.held = true; o.qx = o.dx; o.qy = o.dy; o.from = [px - o.dx, py - o.dy]; label(o, px, py); }
  cv.classList.toggle('grabbing', !!(pull || held));
});
cv.addEventListener('pointermove', e => {
  if (!cur) return; const [x, y] = at(e), ox = px, oy = py; px = x; py = y;
  if (down && pull && pull.from) { const l = pull.main.lead || [0, 0], k = clamp(Math.hypot(x - pull.from[0], y - pull.from[1]) / 30, 0, 1); movePull(x - pull.from[0] + l[0] * k, y - pull.from[1] + l[1] * k); label(null);
    const met = next && pull.amt > .55 && next.holds.some(h => !h.o.hide && Math.hypot(...(q => [q.x - x, q.y - y])(handPoint(h.o, h.o.d.pts[h.p]))) < U * .07); if (pull.amt >= 1 || met) { cv.classList.remove('grabbing'); go(pull.to, [x, y]); } return; }
  if (held) { const m = U * .34, dx = x - held.from[0], dy = y - held.from[1], l = Math.hypot(dx, dy) || 1, k = m * Math.tanh(l / m) / l; held.qx = dx * k; held.qy = dy * k; label(held, x, y); return; }
  if (down && !pull) return; if (e.pointerType === 'mouse' || down) strum(ox, oy, x, y);
  const near = grabs(cur).some(g => Math.hypot(g.x - x, g.y - y) < 48) || nearest(x, y).d < 24, o = near ? null : overHand(x, y); cur.hands.forEach(q => q.over = q === o); if (e.pointerType === 'mouse') label(o, x, y); cv.classList.toggle('can', !!(near || o));
});
function strum(x0, y0, x1, y1){
  const v = Math.hypot(x1 - x0, y1 - y0); if (v < 1.5 || v > 500 || flight < 1.2) return;
  cur.pieces.forEach((p, j) => { if (p.pull || p.hidden || now - p.t0 < 130) return; if (p.kind === 'seg') { const a = p.A, b = p.B, d = (x0 - x1) * (a[1] - b[1]) - (y0 - y1) * (a[0] - b[0]); if (Math.abs(d) < 1e-6) return; const t = ((x0 - a[0]) * (a[1] - b[1]) - (y0 - a[1]) * (a[0] - b[0])) / d, u = -((x0 - x1) * (y0 - a[1]) - (y0 - y1) * (x0 - a[0])) / d; if (t >= 0 && t <= 1 && u > .03 && u < .97) { const i = p.i0 + Math.min(p.n - 1, u * p.n | 0); if (cur.TZ[i] > -.2) { const s = Math.sign((x1 - x0) * -(b[1] - a[1]) + (y1 - y0) * (b[0] - a[0])) || 1; pluck(j, u, s * clamp(4 + v * .3, 4, 22)); } } }
    else if (p.kind === 'script' && now - p.t0 > 260) { for (let i = p.i0; i < p.i0 + p.n; i += 2) if (Math.abs(X[i] - x1) < 9 && Math.abs(Y[i] - y1) < 9) { pluck(j, cur.fr[i], clamp(3 + v * .2, 3, 11)); break; } } });
}
function up(){ down = false; if (held) { held.held = false; held = null; } if (pull && pull.from) letGo(); cv.classList.remove('grabbing'); }
cv.addEventListener('pointerup', e => { up(); if (e.pointerType !== 'mouse') { const [x, y] = at(e), o = overHand(x, y); label(o, x, y); clearTimeout(tag.off); tag.off = setTimeout(() => label(null), 3200); } }); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', e => { if (!down && e.pointerType === 'mouse') label(null); });
cv.addEventListener('wheel', e => {
  e.preventDefault(); if (!cur || now < coolT + 250 || auto || (pull && pull.from) || held) return; wheelT = now; const d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode ? 24 : 1); wheelAmt = clamp(wheelAmt + d / 620, -1.1, 1.1); const to = after(cur.idx, wheelAmt < 0 ? -1 : 1); if (to === cur.idx) { wheelAmt = 0; return; }
  if (still.matches) { if (Math.abs(wheelAmt) >= 1) go(to); return; } if (!pull || pull.to !== to) { if (pull) letGo(); const g = grabs(cur), m = g[0] || pick(cur); startPull(m, g[1], to); pull.wheel = m.d || [0, 1]; } movePull(pull.wheel[0] * thr() * Math.abs(wheelAmt), pull.wheel[1] * thr() * Math.abs(wheelAmt)); if (Math.abs(wheelAmt) >= 1) go(to);
}, { passive:false });

/* ---------- the hem: names, dyes, buttons ---------- */
const who = $('#who'), dots = $('#dyes'), hintEl = $('#hint');
FIGS.forEach((f, i) => { const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', f.dye); b.setAttribute('aria-label', f.name); b.title = f.name; b.addEventListener('click', () => { Sound.init(); go(i); }); dots.append(b); });
function ui(sc){
  const f = sc.fig; $('#name').textContent = f.name; $('#also').textContent = short ? f.text : f.also; document.documentElement.style.setProperty('--dye', f.dye); [...dots.children].forEach((b, i) => i === sc.idx ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); $('#back').disabled = sc.idx === 0; label(null);
  try { history.replaceState(null, '', '#' + f.id); } catch (e) {}
}
function hint(){ const on = cur.idx === 1 && taken < 3 && flight > 2 && !pull; if (on) { const g = grabs(cur)[0]; hintEl.style.transform = `translate(${g.x}px,${g.y}px)`; } if (hintEl.hidden === on) hintEl.hidden = !on; }
$('#take').addEventListener('click', () => { if (!cur) return; Sound.init(); autoPull(after(cur.idx, 1)); }); $('#back').addEventListener('click', () => { if (!cur) return; Sound.init(); autoPull(after(cur.idx, -1)); });
$('#sound').addEventListener('click', e => { const on = Sound.toggle(); e.currentTarget.textContent = on ? 'Sound on' : 'Sound off'; e.currentTarget.setAttribute('aria-pressed', on); if (on && cur) Sound.pluck(4, cur.fig.root, .5, 0); });
$('#hands').addEventListener('click', () => who.showModal()); $('#shut').addEventListener('click', () => who.close()); who.addEventListener('click', e => { if (e.target === who) who.close(); });
addEventListener('keydown', e => { if (!cur || who.open || e.metaKey || e.ctrlKey || e.altKey) return; const btn = e.target.closest && e.target.closest('button'); if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || (e.key === ' ' && !btn)) { e.preventDefault(); Sound.init(); autoPull(after(cur.idx, 1)); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); Sound.init(); if (cur.idx) autoPull(after(cur.idx, -1)); } });
addEventListener('hashchange', () => { const i = FIGS.findIndex(f => '#' + f.id === location.hash); if (i >= 0 && cur && i !== cur.idx) go(i); });

/* ---------- size and start ---------- */
function resize(soft){
  W = innerWidth; VH = innerHeight; port = W / VH < .86; short = !port && VH < 480; document.documentElement.classList.toggle('short', short); if (cur) $('#also').textContent = short ? cur.fig.text : cur.fig.also; SEL = $('#hem').offsetHeight; H = VH - SEL; U = port ? Math.min(H * .8, W * 1.35) : Math.min(H, W * .62); R0 = clamp(U * (port ? .0088 : .0104), 3.8, 10.5); R = R0 * (cur ? cur.L.thin || 1 : 1); dpr = Math.min(devicePixelRatio || 1, 2) * quality; cv.width = Math.round(W * dpr); cv.height = Math.round(VH * dpr);
  const mk = Math.min(1.5, dpr); mask0.size(W * mk | 0, VH * mk | 0); mask1.size(W * mk | 0, VH * mk | 0); shade.size(W >> 1, VH >> 1); weave.size(cv.width, cv.height);
  gl.bindFramebuffer(gl.FRAMEBUFFER, weave.f); gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.useProgram(pWeave.p); gl.uniform2f(pWeave.u.uRes, cv.width, cv.height); gl.uniform1f(pWeave.u.uDpr, dpr); gl.uniform1f(pWeave.u.uPitch, port ? 2.8 : 4.2); gl.bindVertexArray(vQuad); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  if (cur && !soft) { const sc = scene(cur.idx); leaving = []; next = null; pull = null; auto = null; held = null; sc.hands.forEach(o => { o.prog = o.progT = 1; pose(o, false, now); }); cur = sc; aim(sc); X.set(sc.TX); Y.set(sc.TY); Z.set(sc.TZ); flight = 9; dyeT = 9; story(sc, false); words.forEach(w => { w.x = w.tx; w.y = w.ty; }); }
}
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => resize(false), 90); });
function open(){
  const i = Math.max(0, FIGS.findIndex(f => '#' + f.id === location.hash)), sc0 = (port ? FIGS[i].port : FIGS[i].land), sc = (R = R0 * (sc0.thin || 1), scene(i)); cur = sc; dyeA = dyeB = hex(sc.fig.dye); dyeO = [W / 2, H / 2]; dyeT = still.matches ? 9 : 1.1;
  for (let k = 0; k < N; k++) { const a = k / N * TAU; X[k] = W * .5 + Math.cos(a) * W * .34 + Math.sin(a * 5) * 40; Y[k] = -H * .35 + Math.sin(a) * H * .2 + Math.cos(a * 7) * 30; Z[k] = .5; } regrip(sc);
  sc.hands.forEach(o => { o.progT = 1; if (still.matches) { o.prog = 1; } }); if (still.matches) { sc.hands.forEach(o => pose(o, false, 0)); aim(sc); X.set(sc.TX); Y.set(sc.TY); Z.set(sc.TZ); flight = 9; } else flight = 0;
  ui(sc); story(sc, true); draw(); document.documentElement.classList.add('ready', 'on');
}
resize(true); requestAnimationFrame(t => { lastT = t; frame(t); });
const need = Math.max(0, FIGS.findIndex(f => '#' + f.id === location.hash)), first = new Set((port ? FIGS[need].port : FIGS[need].land).hands.map(c => typeof c === 'string' ? c.split('.')[0] : c.h).filter(Boolean));
document.documentElement.style.setProperty('--dye', FIGS[need].dye); /* dyed cloth, not a black canvas, while things arrive */
const soon = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]).catch(() => {});
const body = document.fonts.load('500 24px "Alegreya Sans"', 'Pull'), show = document.fonts.load('100px "Dela Gothic One"', 'CRADLE');
Promise.all([soon(body, 900), soon(show, need ? 2500 : 0), ...[...first].map(k => loadHand(k).catch(() => {}))]).then(() => {
  letters(); open(); body.then(remeasure).catch(() => {}); show.then(letters).catch(() => {});
  Object.keys(HANDS).filter(k => !first.has(k)).reduce((p, k) => p.then(() => loadHand(k).catch(() => {})), Promise.resolve());
});
/* the text face arrived after the first line was set */
function remeasure(){ rule.font = `${WT} 100px ${FACE}`; const u = words.map(w => rule.measureText(w.e.textContent).width / 100); if (u.some((v, i) => Math.abs(v - words[i].u) > .004)) { words.forEach((w, i) => w.u = u[i]); story(cur, false); } }
})();
