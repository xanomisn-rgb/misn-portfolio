{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const V = { add: (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

// asp: photo height / width. body: half width of the body on the photo. size: span in the swarm.
const MOTHS = [
  { id: 'luna', name: 'Luna moth', by: 'Arizona State University', key: 1455642221, asp: .928, body: .075, size: .46, scale: [.62, .78, .5] },
  { id: 'atlas', name: 'Atlas moth', by: 'Yale Peabody Museum', key: 1039055062, asp: .672, body: .045, size: .62, scale: [.85, .38, .2] },
  { id: 'io', name: 'Io moth', by: 'Yale Peabody Museum', key: 3899082301, asp: .678, body: .13, size: .36, scale: [.95, .45, .38] },
  { id: 'tiger', name: 'Garden tiger moth', by: 'Arizona State University', key: 2816205309, asp: .538, body: .1, size: .34, scale: [.95, .6, .25] },
  { id: 'cecropia', name: 'Cecropia moth', by: 'Arizona State University', key: 1455624316, asp: .751, body: .085, size: .5, scale: [.75, .5, .38] },
  { id: 'witch', name: 'White witch', by: 'Yale Peabody Museum', key: 1065086442, asp: .646, body: .06, size: .7, scale: [.85, .8, .62] },
  { id: 'royal', name: 'Splendid royal moth', by: 'Arizona State University', key: 1455647394, asp: .726, body: .075, size: .46, scale: [.8, .42, .25] },
  { id: 'clifden', name: 'Clifden nonpareil', by: 'Yale Peabody Museum', key: 1039079103, asp: .673, body: .085, size: .42, scale: [.7, .68, .85] },
];
// One mood per stop. moon: x, y, radius in screen heights. foc: the crowd falls back. hide: it leaves. dark: the lamp dies.
const L_ = [.46, .28, .09], R_ = [-.42, .28, .09];
const MOODS = [
  { id: 'open', tint: [.062, .102, .092], lamp: [1.0, .80, .56], moon: [.52, .27, .085] },
  { id: 'luna', tint: [.070, .150, .098], lamp: [.97, .93, .78], moon: R_, foc: 1 },
  { id: 'atlas', tint: [.190, .060, .038], lamp: [1.0, .74, .50], moon: L_, foc: 1 },
  { id: 'io', tint: [.180, .056, .088], lamp: [1.0, .80, .66], moon: R_, foc: 1 },
  { id: 'dust', tint: [.120, .050, .030], lamp: [1.0, .84, .66], moon: R_, foc: 1, hide: 1 },
  { id: 'tiger', tint: [.135, .072, .020], lamp: [1.0, .82, .52], moon: L_, foc: 1 },
  { id: 'echo', tint: [.012, .034, .034], lamp: [1.0, .84, .62], moon: L_, dark: 1 },
  { id: 'cecropia', tint: [.150, .066, .050], lamp: [1.0, .84, .68], moon: R_, foc: 1 },
  { id: 'witch', tint: [.110, .108, .082], lamp: [1.0, .90, .72], moon: L_, foc: 1 },
  { id: 'sheet', tint: [.130, .100, .060], lamp: [1.0, .85, .62], moon: L_, foc: 1, hide: 1 },
  { id: 'royal', tint: [.050, .110, .125], lamp: [1.0, .84, .66], moon: R_, foc: 1 },
  { id: 'clifden', tint: [.078, .080, .155], lamp: [.96, .86, .80], moon: L_, foc: 1 },
  { id: 'shutter', tint: [.030, .034, .052], lamp: [1.0, .78, .52], moon: L_, hide: .8 },
  { id: 'roost', tint: [.090, .070, .048], lamp: [1.0, .82, .60], moon: [.62, .30, .08], foc: 1, hide: 1 },
  { id: 'dark', tint: [.045, .062, .085], lamp: [1.0, .80, .56], moon: [.36, .07, .275] },
];
const at = Object.fromEntries(MOODS.map((m, i) => [m.id, i]));
const LAST = MOODS.length - 1, D = 11, HH = 3.5, F = D / HH; // camera distance, half height at the focal plane

// ---- DOM
const caps = $$('section').map(s => ({ el: $('.cap', s), h: $('h1,h2', s), sec: s, right: s.classList.contains('right') }));
$('nav').innerHTML = MOTHS.map(m => `<a href="#${m.id}" aria-label="${m.name}"><img alt="" src="${PHOTOS[m.id]}"></a>`).join('');
$('#plates ul').innerHTML = MOTHS.map(m => `<li><img alt="${m.name}" src="${PHOTOS[m.id]}"><a href="https://www.gbif.org/occurrence/${m.key}" target="_blank" rel="noopener">${m.name}, ${m.by}, CC0</a></li>`).join('')
  + `<li><img alt="The Moon" src="${PHOTOS.moon}"><a href="https://svs.gsfc.nasa.gov/4720" target="_blank" rel="noopener">Moon, NASA Scientific Visualization Studio</a></li>`;
const links = $$('nav a'), plates = $('#plates');
$('#credits').onclick = () => plates.showModal(); $('#shut').onclick = () => plates.close();
plates.addEventListener('click', e => { if (e.target === plates) plates.close(); });

// ---- Input: the pointer is the lamp
const ptr = { x: .3, y: .12, tx: .3, ty: .12, seen: -1e9 };
let lit = true, chosen = false, L = 0, M = 0, ember = 0, startle = 0, sound = null, seen = 0;
const aim = (x, y) => { ptr.tx = x / innerWidth * 2 - 1; ptr.ty = 1 - y / innerHeight * 2; ptr.seen = performance.now(); };
addEventListener('pointermove', e => aim(e.clientX, e.clientY), { passive: true });
addEventListener('touchmove', e => aim(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
function setLamp(on, byHand = true) { if (on === lit) return; lit = on; if (byHand) chosen = true; if (!on) ember = 1; startle = 1; $('#lamp').setAttribute('aria-pressed', on); sound?.on && sound.tink(on); }
$('#lamp').onclick = () => setLamp(!lit);
// Press and hold carries the lamp behind the wing; a tap does what the room does
let hold = 0, down = null, tap = () => setLamp(!lit);
addEventListener('pointerdown', e => { if (e.button || e.target.closest?.('button,a,dialog')) return; aim(e.clientX, e.clientY); down = { t: performance.now(), x: e.clientX, y: e.clientY }; });
for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, e => { const d = down; down = null; if (d && k === 'pointerup' && performance.now() - d.t < 280 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12) tap(); });
addEventListener('contextmenu', e => { if (down && !e.target.closest?.('a')) e.preventDefault(); });
$('#sound').onclick = e => { try { sound ||= new NightSound(); sound.set(!sound.on); e.currentTarget.setAttribute('aria-pressed', sound.on); } catch { e.currentTarget.hidden = true; } };

// ---- GL
const cv = $('#night'), gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
if (!gl) { caps.forEach(c => { c.el.style.cssText = 'position:static;opacity:1;visibility:visible;padding:20vh 5vw 0'; }); }
else start();

function start() {
  document.documentElement.classList.add('gl');
  const half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const prog = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
    return { p, u };
  };
  let cur;
  const use = p => { cur = p; gl.useProgram(p.p); };
  const set = o => { for (const k in o) { const q = cur.u[k]; if (!q) continue; const [l, t] = q, v = o[k];
    if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v);
    else if (t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(l, false, v); else gl.uniform1i(l, v); } };
  const bind = (unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); };
  const P = { moth: prog(GLSL.mothV, GLSL.mothF), occ: prog(GLSL.mothV, GLSL.mothOcc), type: prog(GLSL.typeV, GLSL.typeF), sky: prog(GLSL.quad, GLSL.skyF), lamp: prog(GLSL.lampV, GLSL.lampF),
    dust: prog(GLSL.dustV, GLSL.dustF), shaft: prog(GLSL.quad, GLSL.shaftF), blur: prog(GLSL.quad, GLSL.blurF), down: prog(GLSL.quad, GLSL.downF), lens: prog(GLSL.quad, GLSL.lensF),
    wing: prog(GLSL.quad, GLSL.wingF), cloth: prog(GLSL.quad, GLSL.clothF), cast: prog(GLSL.castV, GLSL.castF), ink: prog(GLSL.inkV, GLSL.inkF) };

  // wing mesh
  const GX = 36, GY = 6, vtx = [], idx = [];
  for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) vtx.push(i / GX * 2 - 1, j / GY * 2 - 1);
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const a = j * (GX + 1) + i, b = a + GX + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const wingVao = gl.createVertexArray(), none = gl.createVertexArray(); gl.bindVertexArray(wingVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vtx), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);

  const texture = (src, mip = true) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mip && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
  const tex = {}; let ioImg;
  const load = id => { const im = new Image(); im.src = PHOTOS[id]; if (id === 'io') ioImg = im; return im.decode().then(() => { tex[id] = texture(im); }); };

  // ---- Targets
  let W = 0, H = 0, scale = 1, rt = {}, asp = 1, tall = false;
  const target = (w, h) => { w = Math.max(2, w | 0); h = Math.max(2, h | 0); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const into = r => { gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.f : null); gl.viewport(0, 0, r ? r.w : W, r ? r.h : H); };
  const full = () => { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const strip = () => { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 1.75) * scale, w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    asp = innerWidth / innerHeight; tall = asp < 1;
    if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; for (const k in rt) { gl.deleteTexture(rt[k].t); gl.deleteFramebuffer(rt[k].f); }
      rt = { scene: target(W, H), occ: target(W / 3, H / 3), sh: target(W / 3, H / 3), sh2: target(W / 3, H / 3), cast: target(W / 2, H / 2), trail: target(W, H) }; into(rt.trail); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      for (let i = 1; i <= 5; i++) { rt['a' + i] = target(W >> i, H >> i); rt['b' + i] = target(W >> i, H >> i); } }
    setType(); perch();
  }

  // ---- Type: read each heading's own layout, redraw it as a texture
  const type = caps.map(() => null); let typeIn = 0, typeReady = false;
  function setType() {
    const k = Math.min(devicePixelRatio || 1, 2);
    caps.forEach((c, i) => {
      const cs = getComputedStyle(c.h), fs = parseFloat(cs.fontSize), pad = fs * .3, lines = $$('.l', c.h);
      const rs = lines.map(l => l.getBoundingClientRect()), x0 = Math.min(...rs.map(r => r.left)) - pad, y0 = Math.min(...rs.map(r => r.top)) - pad * .2,
        x1 = Math.max(...rs.map(r => r.right)) + pad, y1 = Math.max(...rs.map(r => r.bottom)) + pad * .2;
      const cn = document.createElement('canvas'); cn.width = Math.ceil((x1 - x0) * k); cn.height = Math.ceil((y1 - y0) * k); const g = cn.getContext('2d'); g.scale(k, k); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = fs * .004; g.lineJoin = 'round'; g.textBaseline = 'alphabetic';
      lines.forEach((l, n) => { const s = getComputedStyle(l.firstElementChild || l); g.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; if ('letterSpacing' in g) g.letterSpacing = s.letterSpacing;
        const m = g.measureText(l.textContent), r = rs[n], a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent; const tx = r.left - x0, ty = r.top - y0 + (r.height - a - d) / 2 + a; g.fillText(l.textContent, tx, ty); g.strokeText(l.textContent, tx, ty); /* the stroke keeps the hairlines alive in haze */ });
      if (type[i]) gl.deleteTexture(type[i].t); type[i] = { t: texture(cn), rect: [x0, y0, x1 - x0, y1 - y0] };
    });
  }

  // ---- Swarm
  const rnd = (a, b) => a + Math.random() * (b - a), N = innerWidth < 700 ? 24 : 40;
  const swarm = Array.from({ length: N }, (_, i) => { const m = MOTHS[i % MOTHS.length], a = rnd(0, 6.28), r = rnd(1.5, 5); return { m, p: [Math.cos(a) * r, Math.sin(a) * r, rnd(-6, 1)], v: [0, 0, 0], u: [0, 0, 1], f: [0, 1, 0],
    R: 1.3 + 4.3 * ((i * .618) % 1), spd: rnd(1.2, 2.6), hs: m.size * rnd(.9, 1.35), ph: rnd(0, 6.28), hz: rnd(5.5, 9.5), ax: V.norm([rnd(-.8, .8), rnd(-.8, .8), Math.random() < .5 ? 1 : -1]), s: rnd(0, 99), pen: i % 5 < 2, fade: rnd(.3, 1), flap: 0, fv: 0 }; });
  function fly(dt, t, lamp, focus, moonW, dark) {
    const C = [lamp[0], lamp[1], -.8 - focus * 3.2], edge = HH * asp + 1.5, seek = lit || dark > .5;
    for (const q of swarm) {
      const push = [0, 0, 0]; for (const o of swarm) { if (o === q) continue; const dx = q.p[0] - o.p[0], dy = q.p[1] - o.p[1], dz = (q.p[2] - o.p[2]) * .5, r2 = dx * dx + dy * dy + dz * dz; if (r2 < 1.7) { const k = (1.7 - r2) * 1.5; push[0] += dx * k; push[1] += dy * k; push[2] += dz * k; } }
      const n = [Math.sin(t * .9 + q.s) + Math.sin(t * 2.3 + q.s * 3), Math.cos(t * 1.1 + q.s * 2) + Math.sin(t * 1.9 + q.s), Math.sin(t * .8 + q.s * 5) * .7];
      let want, up;
      if (seek) { const c = V.sub(C, q.p), r = V.len(c) || 1, dl = [c[0] / r, c[1] / r, c[2] / r], R = q.R * (1 + focus * .75) * (1 - hold * .5 * (1 - focus)), tan = V.norm(V.cross(q.ax, dl));
        want = V.add(V.add([tan[0] * q.spd, tan[1] * q.spd, tan[2] * q.spd], dl, clamp((r - R) * 1.1, -2, 3.4)), n, .55);
        const tl = V.norm(V.sub(lamp, q.p)); up = V.norm([tl[0], tl[1], tl[2] + .75]); }
      else { const tm = V.norm(V.sub([moonW[0], moonW[1] + 1.2, -15], q.p)); want = V.add([tm[0] * .75 + .15 * Math.sin(q.s), .62 + .4 * tm[1], -.28 + .5 * Math.sin(q.s * 7) * .4], n, .42); up = V.norm([tm[0], tm[1] + .35, tm[2]]); }
      const k = 1 - Math.exp(-dt * (seek ? 2.3 : 1.1)), sp = calm ? .35 : 1;
      want = V.add(want, push); want[2] -= Math.max(0, q.p[2] + 2.6) * 2.2 * focus; q.v = V.add(q.v, V.sub(want, q.v), k); q.p = V.add(q.p, q.v, dt * sp);
      if (!seek && (q.p[1] > HH + 2.2 || q.p[2] < -13)) { q.p = [rnd(-edge, edge), -HH - rnd(1.2, 4), rnd(-6, 1.5)]; q.v = [0, .6, 0]; q.fade = 0; }
      q.fade = Math.min(1, q.fade + dt * .7);
      const g = 1 - Math.exp(-dt * 3.6); q.u = V.norm(V.add(q.u, V.sub(up, q.u), g));
      const f = V.norm(V.add(V.norm(q.v), [0, 1, 0], .45)); q.f = V.norm(V.add(q.f, V.sub(f, q.f), g));
      q.ph += dt * q.hz * 6.28 * (calm ? .12 : .62) * (1 + startle * .5); q.fv = Math.abs(Math.cos(q.ph)); q.flap = .34 + .82 * Math.sin(q.ph);
    }
  }
  const basis = (f, u) => { const r = V.norm(V.cross(f, u)), ff = V.cross(u, r); return [...r, ...ff, ...u]; };

  // ---- Particles: 0..DUST drift, the rest are scales knocked off wings
  const DUST = 420, SHED = 260, pa = new Float32Array((DUST + SHED) * 8), pv = new Float32Array((DUST + SHED) * 3); let shedAt = 0;
  for (let i = 0; i < DUST; i++) pa.set([rnd(-8, 8), rnd(-4.5, 4.5), rnd(-5, 5), rnd(.006, .02), 1, .95, .85, rnd(.25, 1)], i * 8);
  const dustVao = gl.createVertexArray(), dustBuf = gl.createBuffer(); gl.bindVertexArray(dustVao); gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf); gl.bufferData(gl.ARRAY_BUFFER, pa, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
  const shed = (p, c, s) => { const i = DUST + shedAt++ % SHED; pa.set([p[0] + rnd(-s, s), p[1] + rnd(-s, s) * .5, p[2] + rnd(-.2, .2), rnd(.008, .024), ...c, 1.6], i * 8); pv.set([rnd(-.5, .5), rnd(-.3, .5), rnd(-.3, .5)], i * 3); };
  function drift(dt, t, lamp, lv) {
    for (let i = 0; i < DUST + SHED; i++) { const o = i * 8, j = i * 3, x = pa[o], y = pa[o + 1], dx = x - lamp[0], dy = y - lamp[1], w = Math.exp(-(dx * dx + dy * dy) * .7) * dt;
      pv[j] += lv[0] * w * .5; pv[j + 1] += lv[1] * w * .5 + w * .35; const d = Math.exp(-dt * 1.4); pv[j] *= d; pv[j + 1] *= d; pv[j + 2] *= d;
      pa[o] += (pv[j] + .10 * Math.sin(y * .9 + t * .3 + i)) * dt; pa[o + 1] += (pv[j + 1] + .08 * Math.cos(x * .8 + t * .24 + i) - (i < DUST ? 0 : .22)) * dt; pa[o + 2] += pv[j + 2] * dt;
      if (i < DUST) { if (pa[o] > 9) pa[o] = -9; if (pa[o] < -9) pa[o] = 9; if (pa[o + 1] > 4.8) pa[o + 1] = -4.8; if (pa[o + 1] < -4.8) pa[o + 1] = 4.8; } else pa[o + 7] = Math.max(0, pa[o + 7] - dt * .42); }
  }

  // ---- Frame
  let last = 0, T = 0, pos = 0, ps = [0, 0], lamp = [0, 0, 1.1], prevLamp = [0, 0, 1.1], shake = 0, slow = 0, frames = 0;
  const hero = MOTHS.map(() => ({ ph: 0, flap: .2, fv: 0 }));
  const stop = () => { const step = caps[0].sec.offsetHeight, s = clamp(scrollY / step, 0, LAST), i = Math.floor(s); return i + smooth(.22, .78, s - i); };
  pos = stop();

  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, .05); T += dt;
    if (raw > .001 && raw < .2 && ++frames > 40) { slow = mix(slow, raw, .04); if (slow > .027 && scale > .5) { scale *= .8; slow = .016; frames = 0; resize(); } }
    pos = mix(pos, stop(), 1 - Math.exp(-dt * 3.4));
    const i0 = Math.min(Math.floor(pos), LAST - 1), fr = pos - i0, A = MOODS[i0], B = MOODS[i0 + 1], tint = mix3(A.tint, B.tint, fr), lampHue = mix3(A.lamp, B.lamp, fr);
    const end = smooth(LAST - .6, LAST - .1, pos), par = k => mix(A[k] || 0, B[k] || 0, smooth(.12, .88, fr)), focus = par('foc'), hide = par('hide'), dark = par('dark'), room = id => smooth(.5, .1, Math.abs(pos - at[id]));
    const wDust = room('dust'), wSheet = room('sheet'), wShut = room('shutter'), wRoost = room('roost'), wEcho = room('echo');
    const mo = mix3(A.moon, B.moon, fr); if (tall) { mo[0] *= .52 * asp / .5; mo[2] = Math.min(mo[2], asp * .40); if (i0 === LAST - 1) mo[1] = mix(mo[1], .16, fr); } else mo[0] *= Math.min(1, asp / 1.6);

    // The last stop puts the lamp out by itself, once.
    if (end > .6 && lit && !frame.out) { frame.out = true; setLamp(false, false); } if (end < .3 && frame.out) { frame.out = false; if (!lit) setLamp(true, false); }

    // An untouched lamp wanders
    const idle = now - ptr.seen > 6000; if (idle) { ptr.tx = (tall ? .45 : .34) * Math.sin(T * .37 + .9) + (tall ? 0 : .12); ptr.ty = .30 * Math.sin(T * .53 + .4) + .1; }
    const ease = 1 - Math.exp(-dt * (idle ? 1.2 : 11)); ptr.x = mix(ptr.x, ptr.tx, ease); ptr.y = mix(ptr.y, ptr.ty, ease);
    const flick = 1 - .05 * Math.max(0, Math.sin(T * 13) * Math.sin(T * 7.3) * Math.sin(T * 3.1));
    L = mix(L, lit ? 1 : 0, 1 - Math.exp(-dt * (lit ? 3.2 : 6))); M = mix(M, lit ? 0 : 1, 1 - Math.exp(-dt * (lit ? 2.6 : 1.15))); ember *= Math.exp(-dt * 1.1); hold = mix(hold, down && now - down.t > 200 ? 1 : 0, 1 - Math.exp(-dt * 4.5)); if (typeReady) typeIn = Math.min(1, typeIn + dt * .9); startle *= Math.exp(-dt * 1.3); seen = Math.min(1, seen + dt * .8);

    const Mo = M * (1 - dark), cam = [ptr.x * .32, ptr.y * .2, D], z = 1.1 - 2.5 * hold * focus, k = (D - z) / F;
    prevLamp = lamp; lamp = [cam[0] + ptr.x * k * asp, cam[1] + ptr.y * k, z]; const lv = [(lamp[0] - prevLamp[0]) / Math.max(dt, .004), (lamp[1] - prevLamp[1]) / Math.max(dt, .004)];
    shake = Math.min(1, shake * Math.exp(-dt * 1.6) + Math.hypot(...lv) * dt * .05);
    const lampS = [ptr.x * asp / 2, ptr.y / 2], I = L * flick * seen * (1 - dark) * (1 + hold * .25), lampCol = lampHue.map(c => c * I * 3.0), proj = [F / asp, F];
    const moonW = [mo[0] * 2 * HH * (D + 15) / D, mo[1] * 2 * HH * (D + 15) / D, -15], moonDir = V.norm(moonW), moonCol = [.40, .50, .72].map(c => c * Mo * mix(1.7, 1.25, end));

    tap = wEcho > .5 ? () => ping(lamp) : wShut > .5 ? () => { wipe = 1; sound?.on && sound.tink(true); } : () => setLamp(!lit);
    fly(dt, T, mix3(lamp, [0, .3, 1.1], dark), focus, moonW, dark); echo(dt, wEcho, lamp); rub(wDust, lamp);
    document.body.classList.toggle('day', wSheet * L > .5);

    // ---- Collect what is visible, back to front
    const list = [];
    for (const q of swarm) { const near = q.p[2]; if (near > D - 1.5 || hide > .985) continue;
      list.push({ z: near, id: q.m.id, m: q.m, p: q.p, hs: q.hs, R: basis(q.f, q.u), flap: q.flap, curl: -.42 * Math.cos(q.ph), blur: clamp(Math.abs(near + .4) - 1.1, 0, 9) * .85 + focus * 2.2, fade: q.fade * (1 - focus * .25) * (1 - hide) * smooth(D - 1.5, D - 4, near), detail: 0, soft: .30, mute: Math.max(focus, .75 * end * Mo) }); }
    MOTHS.forEach((m, n) => {
      const k = at[m.id], rel = pos - k, a = Math.abs(rel); if (a > .98) return; const h = hero[n], side = caps[k].right ? -1 : 1, go = smooth(.02, .30, a);
      const maxH = tall ? HH * .92 : HH * 1.34, hs = Math.min(maxH / 2 / m.asp * 1.0, HH * asp * (tall ? .84 : .50)) * (m.id === 'io' || m.id === 'tiger' ? .92 : 1);
      const home = tall ? [0, HH * .30, 0] : [side * HH * asp * .40, HH * .07, 0];
      const e = calm ? 0 : a * a, p = rel < 0 ? [home[0] - side * a * 2.4, home[1] - e * 2.6, -15 * Math.pow(a, 1.35)] : [home[0] + side * e * 9, home[1] + e * 7, 7.2 * a * a];
      p[1] += .06 * Math.sin(T * .8 + n);
      const d = V.sub(lamp, p), close = Math.exp(-(d[0] * d[0] + d[1] * d[1]) * .18) * L, u = V.norm([clamp(d[0] * .075 * L + side * -.10, -.42, .42) + go * side * .3, clamp(d[1] * .07 * L, -.32, .32) - go * .25, 1]);
      const roll = side * -.13 + .03 * Math.sin(T * .43 + n) - side * go * .35, f = V.norm([Math.sin(roll), Math.cos(roll), 0]);
      const beat = clamp(go + shake * close * 1.3 + startle * .9); h.ph += dt * 6.28 * mix(.11, calm ? .5 : 5.2, beat); h.fv = Math.abs(Math.cos(h.ph)) * beat;
      h.flap = mix(h.flap, .16 + .10 * Math.sin(h.ph) * (1 - beat) + beat * (.18 + .72 * Math.sin(h.ph)), 1 - Math.exp(-dt * 26));
      if (beat > .25 && Math.random() < beat * dt * 60) for (let s = 0; s < 2; s++) shed(p, m.scale, hs * .7);
      list.push({ z: p[2], id: m.id, m, p, hs, R: basis(f, u), flap: h.flap, curl: -.3 * Math.cos(h.ph) * beat + .10, blur: clamp(Math.abs(p[2]) - .5, 0, 12) * .62, fade: rel < 0 ? smooth(.98, .45, a) : smooth(7.6, 5, p[2]), detail: 1, soft: .15, fv: h.fv });
    });
    caps.forEach((c, i) => { const a = Math.abs(pos - i), v = smooth(.46, .08, a) * typeIn; c.a = v; c.el.style.opacity = v; c.el.style.visibility = v > .01 ? 'visible' : 'hidden'; if (v > .003) list.push({ z: i ? -.95 : -1.2, type: i, a: v, blur: (1 - v) * 3 }); });
    if (wRoost > .01) roost(dt, lamp, I, Mo, wRoost, list);
    list.push({ z: lamp[2], lamp: 1 }); list.sort((a, b) => a.z - b.z);
    drift(dt, T, lamp, lv);

    const view = [innerWidth, innerHeight], mothU = { uCam: cam, uProj: proj, uLamp: lamp, uLampCol: lampCol, uMoonDir: moonDir, uMoonCol: moonCol, uFill: tint.map(c => c * (.34 + .3 * Mo)), uEcho: wEcho, 'uPing[0]': pings.flatMap(p => [...p.p, p.r]), uFog: tint.map(c => c * (.10 + .20 * I)), uTex: 0, uTime: T };
    const moth = q => { bind(0, tex[q.id]); set({ uPos: q.p, uRot: q.R, uShape: [q.hs, q.m.asp, q.m.body, 1], uFlap: [q.flap, q.curl], uBlur: q.blur, uAsp: q.m.asp, uFade: q.fade, uDetail: q.detail, uSoft: q.soft, uMute: q.mute || 0 }); gl.bindVertexArray(wingVao); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0); };
    const word = (q, occ) => { const y = type[q.type], sh = [-ptr.x * 7, ptr.y * 5]; use(P.type); bind(0, y.t); set({ uTex: 0, uRect: [y.rect[0] + sh[0], y.rect[1] + sh[1], y.rect[2], y.rect[3]], uView: view, uLampS: lampS, uL: I, uM: Mo, uA: q.a, uBlur: q.blur, uOcc: occ, uInk: q.type === at.sheet ? L : 0, uLampCol: lampHue, uTint: tint }); strip(); };

    // Shadow casters
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); into(rt.occ); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const q of list) { if (q.type != null) word(q, 1); else if (q.id) { use(P.occ); set(mothU); moth({ ...q, fade: q.fade * Math.exp(-Math.abs(q.z - z) * .16) }); } }

    if (wSheet > .005) theatre(dt, lamp, cam, proj);
    if (wShut > .01) expose(dt, cam, proj, lampS, lampHue, I);

    // Scene
    into(rt.scene); gl.disable(gl.BLEND); use(P.sky); bind(0, tex.moon); set({ uMoonTex: 0, uView: view, uLampS: lampS, uT: T, uL: I, uM: Mo, uTint: tint, uLampCol: lampHue, uMoon: mo, 'uRing[0]': pings.flatMap(p => { const k = F / D / 2; return [(p.p[0] - cam[0]) * k, (p.p[1] - cam[1]) * k, p.r * k, p.r > 0 ? Math.exp(-p.r * .13) * wEcho : 0]; }) }); full(); gl.enable(gl.BLEND);
    if (wShut > .01) { gl.blendColor(wShut, wShut, wShut, wShut); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE); use(P.blur); bind(0, rt.trail.t); set({ uTex: 0, uD: [0, 0] }); full(); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    if (wDust > .005) { use(P.wing); bind(0, tex.io); bind(1, rubTex); set({ uTex: 0, uRub: 1, uView: view, uLampS: lampS, uEye: tall ? [.74, .637 + .16 * .36 / .678] : [.614, .637 + .03 * .36 / .678], uAsp: .678, uL: I, uM: Mo, uA: wDust, uZoom: 1 + hold * 1.6, uT: T, uLampCol: lampHue }); full(); }
    if (wSheet > .005) { use(P.cloth); bind(0, rt.cast.t); set({ uTex: 0, uView: view, uLampS: lampS, uLampCol: lampHue, uL: L * flick * seen, uM: M, uA: wSheet, uT: T, uHold: hold }); full(); }
    let last_ = null;
    for (const q of list) {
      if (q.type != null) { word(q, 0); last_ = null; }
      else if (q.lamp) { use(P.lamp); last_ = null; set({ uC: [ptr.x, ptr.y], uS: [.62 / asp, .62], uLampCol: lampHue, uL: I * 1.6 * (1 - wSheet * .85) + wEcho * .035, uEmber: ember * seen }); strip(); }
      else { if (last_ !== 1) { use(P.moth); set(mothU); last_ = 1; } moth(q); }
    }
    gl.blendFunc(gl.ONE, gl.ONE); use(P.dust); set({ uCam: cam, uProj: proj, uLamp: lamp, uLampCol: lampCol, uMoonCol: moonCol, uH: H }); gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pa); gl.bindVertexArray(dustVao); gl.drawArrays(gl.POINTS, 0, DUST + SHED);
    gl.disable(gl.BLEND);

    // Haze, bloom, lens
    into(rt.sh); use(P.shaft); bind(0, rt.occ.t); set({ uTex: 0, uView: view, uLampS: lampS, uL: I, uT: T }); full();
    use(P.blur); for (const [s, d, x, y] of [['sh', 'sh2', 1, 0], ['sh2', 'sh', 0, 1]]) { into(rt[d]); bind(0, rt[s].t); set({ uTex: 0, uD: [x / rt[s].w, y / rt[s].h] }); full(); }
    let src = rt.scene; for (let i = 1; i <= 5; i++) { use(P.down); into(rt['a' + i]); bind(0, src.t); set({ uTex: 0, uFirst: i === 1 ? 1 : 0 }); full(); src = rt['a' + i];
      if (i === 2 || i === 4 || i === 5) { use(P.blur); for (const [s, d, x, y] of [['a', 'b', 1, 0], ['b', 'a', 0, 1]]) { into(rt[d + i]); bind(0, rt[s + i].t); set({ uTex: 0, uD: [x / rt[s + i].w, y / rt[s + i].h] }); full(); } } }
    into(null); use(P.lens); bind(0, rt.scene.t); bind(1, rt.a2.t); bind(2, rt.a4.t); bind(3, rt.a5.t); bind(4, rt.sh.t);
    set({ uTex: 0, uB1: 1, uB2: 2, uB3: 3, uShaft: 4, uView: view, uLampCol: lampHue, uTint: tint, uT: T, uHaze: mix(.85, .42, focus) * (1 - Math.max(wDust, wSheet, wShut * .75) * .8) }); full();

    // The row of moths brightens where the lamp passes
    links.forEach((a, n) => { const r = a.box, dx = (ptr.x * .5 + .5) * innerWidth - r[0], dy = (.5 - ptr.y * .5) * innerHeight - r[1], g = Math.max(smooth(.6, .1, Math.abs(pos - at[MOTHS[n].id])) * seen, Math.exp(-(dx * dx + dy * dy) / 9000) * I); if (Math.abs((a.g ?? -1) - g) > .004) { a.g = g; a.style.setProperty('--g', g.toFixed(3)); } });
    $('#credits').style.cssText = `visibility:${end > .02 ? 'visible' : 'hidden'};opacity:${(end * .75).toFixed(2)}`;

    if (sound?.on) { const near = list.filter(q => q.id && q.z > -5).map(q => ({ v: q.fv ?? Math.abs(q.curl) * 2.2, near: q.detail ? 1 : .8 / (1 + V.len(V.sub(q.p, lamp)) + Math.max(0, -q.z)), x: clamp(q.p[0] / 6, -1, 1) })).sort((a, b) => b.near - a.near).slice(0, 4); sound.frame(I, Mo, near); }
  }

  // Echo: rings of sound. Moths flash as one passes, then bolt.
  let nextPing = 0, wipe = 0;
  const pings = Array.from({ length: 4 }, () => ({ p: [0, 0, 0], r: 0 }));
  function ping(o) { const p = pings.reduce((a, b) => (a.r === 0 ? a : b.r === 0 || b.r > a.r ? b : a)); p.p = [o[0], o[1], .4]; p.r = .01; nextPing = T + 3.4; sound?.on && sound.ping(clamp(o[0] / 6, -1, 1)); }
  function echo(dt, w, o) {
    if (w > .6 && T > nextPing) ping(o);
    for (const p of pings) { if (!p.r) continue; const was = p.r; p.r += dt * 5.2; if (p.r > 17) { p.r = 0; continue; }
      for (const q of swarm) { const d = V.sub(q.p, p.p), l = V.len(d); if (l > was && l <= p.r && l < 6) { const k = 4.6 * Math.exp(-l * .22); q.v = [q.v[0] + d[0] / l * k, q.v[1] + d[1] / l * k - k * .5, q.v[2] + d[2] / l * k * .3]; } } }
  }

  // Dust: the wing remembers where it was touched
  const RW = 320, RH = 200, rubCn = document.createElement('canvas'); rubCn.width = RW; rubCn.height = RH; const rg = rubCn.getContext('2d'); let rubTex, rubAt = null, rubbed = false;
  const wipeWing = () => { rg.globalCompositeOperation = 'source-over'; rg.fillStyle = '#000'; rg.fillRect(0, 0, RW, RH); if (rubTex) gl.deleteTexture(rubTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); rubTex = texture(rubCn, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); rubbed = false; };
  const tone = document.createElement('canvas'); tone.width = 64; tone.height = 44; let tones;
  function rub(w, lamp) {
    if (!rubTex) wipeWing(); if (w < .01) { if (rubbed) wipeWing(); rubAt = null; return; } if (w < .8) return;
    const x = (ptr.x * .5 + .5) * RW, y = (.5 - ptr.y * .5) * RH, r = RH * .062; const from = rubAt || [x, y], far = Math.hypot(x - from[0], y - from[1]); rubAt = [x, y]; if (far < .25 || hold > .3) return;
    rg.globalCompositeOperation = 'lighter'; const n = Math.ceil(far / 3);
    for (let i = 0; i < n; i++) { const k = i / n, cx = mix(from[0], x, k), cy = mix(from[1], y, k), g = rg.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,0)'); rg.fillStyle = g; rg.fillRect(cx - r, cy - r, r * 2, r * 2); }
    bind(1, rubTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, rubCn); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); rubbed = true;
    const e = tall ? .74 : .614, px = clamp((e + ptr.x * asp / 2 * .36) * 64 | 0, 0, 63), py = clamp((.65 - ptr.y / 2 * .36 / .678) * 44 | 0, 0, 43), o = (py * 64 + px) * 4, c = [tones[o] / 255, tones[o + 1] / 255, tones[o + 2] / 255].map(v => v * v * 1.6 + .04);
    for (let i = 0; i < Math.min(6, 1 + far); i++) shed([lamp[0], lamp[1], .6], c, .32);
  }

  // Sheet: the moths live between the lamp and the cloth; what you see is only their shadow
  const guests = Array.from({ length: 13 }, (_, i) => ({ m: MOTHS[i % MOTHS.length], s: i * 2.4, z: i < 5 ? -.04 : -rnd(.9, 2.5), still: i < 5, home: [((i * .618) % 1 - .5) * 1.5, ((i * .381 + .2) % 1 - .5) * 1.25], ph: i, hs: .62 * (i < 5 ? 1.15 : .72) }));
  function theatre(dt, lamp, cam, proj) {
    into(rt.cast); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.DST_COLOR, gl.ZERO); use(P.cast);
    const lz = lit || L > .5 ? -4.6 + 1.3 * hold : -9, lp = [ptr.x * HH * asp, ptr.y * HH, lz]; set({ uCam: [0, 0, D], uProj: proj, uLamp: lp, uTex: 0 });
    for (const g of guests) { const t = T * (calm ? .3 : 1) + g.s; let p, flap;
      if (g.still) { const d = Math.hypot(lp[0] - g.home[0] * HH * asp * 1.2, lp[1] - g.home[1] * HH), k = Math.exp(-d * d * .5) * L; p = [g.home[0] * HH * asp * 1.2, g.home[1] * HH * 1.25, g.z]; g.ph += dt * (1 + k * 22); flap = .10 + .06 * Math.sin(g.ph) + k * .5 * (1 + Math.sin(g.ph)); }
      else { const r = 1.0 + .75 * Math.sin(t * .31 + g.s); p = [lp[0] * .62 + Math.cos(t * .62) * r * 1.7 + g.home[0] * 1.6, lp[1] * .62 + Math.sin(t * .81) * r * 1.1 + g.home[1] * 1.4, g.z + .35 * Math.sin(t * .7)]; g.ph += dt * (calm ? 4 : 23); flap = .3 + .75 * Math.sin(g.ph); }
      const a = g.still ? g.s : Math.sin(t * .5) * 1.1 + g.s, near = (p[2] - lz) / -lz; bind(0, tex[g.m.id]);
      set({ uPos: p, uRot: basis([Math.sin(a) * (g.still ? .4 : 1), Math.abs(Math.cos(a)) + .2, 0].map((v, i, A) => v / Math.hypot(...A)), V.norm([.2 * Math.sin(t), .2 * Math.cos(t * .8), 1])), uShape: [g.hs, g.m.asp, g.m.body, 1], uFlap: [flap, -.2], uBlur: g.still ? 0 : clamp((1 - near) * 5.2, 0, 5), uAsp: g.m.asp, uFade: g.still ? 1 : .9 }); gl.bindVertexArray(wingVao); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0); }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  // Shutter: wingtips and lamp write into a plate that fades slowly
  const inkVao = gl.createVertexArray(), inkBuf = gl.createBuffer(), ink = new Float32Array((N * 12 + 1) * 6 * 7); gl.bindVertexArray(inkVao); gl.bindBuffer(gl.ARRAY_BUFFER, inkBuf); gl.bufferData(gl.ARRAY_BUFFER, ink, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
  let lampWas = null;
  function expose(dt, cam, proj, lampS, hue, I) {
    into(rt.trail); const keep = wipe ? 0 : Math.exp(-dt * .17); wipe = 0; gl.blendColor(keep, keep, keep, keep); gl.blendFunc(gl.ZERO, gl.CONSTANT_ALPHA); use(P.lamp); set({ uC: [0, 0], uS: [1, 1], uL: 0, uEmber: 0, uLampCol: hue }); strip();
    let n = 0; const seg = (a, b, w, c, k) => { let dx = (b[0] - a[0]) * asp, dy = b[1] - a[1]; const l = Math.hypot(dx, dy); if (l < 1e-5 || l > .5) return; const nx = -dy / l * w / asp, ny = dx / l * w, v = (p, e) => { ink.set([p[0] + nx * e, p[1] + ny * e, e, c[0], c[1], c[2], k], n); n += 7; }; v(a, -1); v(a, 1); v(b, -1); v(b, -1); v(a, 1); v(b, 1); };
    const SUB = 6; // wingbeats are faster than frames, so trace between them
    for (const q of swarm) { if (!q.pen) continue; const R = basis(q.f, q.u), p0 = q.p0 || q.p, h0 = q.ph0 ?? q.ph, far = V.len(V.sub(q.p, p0)) > 1; q.tip ||= [];
      for (let j = 1; j <= SUB; j++) { const e = j / SUB, h = mix(h0, q.ph, e), c0 = mix3(p0, q.p, e), fl = .34 + .82 * Math.sin(h), c = Math.cos(fl), s = Math.sin(fl), fwd = .34 + .42 * Math.cos(h);
        [-1, 1].forEach((g, i) => { const o = [g * c * .9, fwd, s * .9], p = [0, 1, 2].map(k => c0[k] + q.hs * (R[k] * o[0] + R[3 + k] * o[1] + R[6 + k] * o[2])), w = D - p[2], t = w > 1 && !far ? [(p[0] - cam[0]) * proj[0] / w, (p[1] - cam[1]) * proj[1] / w] : null;
          if (t && q.tip[i]) seg(q.tip[i], t, .0042 + .0022 * Math.abs(p[2] + .8), q.m.scale, .62 * I * q.fade / (1 + Math.abs(p[2] + .8) * .4)); q.tip[i] = t; }); }
      q.p0 = q.p; q.ph0 = q.ph; }
    const lw = [ptr.x, ptr.y]; if (lampWas) seg(lampWas, lw, .011, hue, 1.1 * I); lampWas = lw;
    gl.blendFunc(gl.ONE, gl.ONE); use(P.ink); gl.bindBuffer(gl.ARRAY_BUFFER, inkBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ink.subarray(0, n)); gl.bindVertexArray(inkVao); if (n) gl.drawArrays(gl.TRIANGLES, 0, n / 7); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  // Roost: rows of folded wings that open to the lamp
  let perches = [];
  function perch() {
    const c = caps[at.roost], boxes = [c.h, $('p', c.el)].map(e => e.getBoundingClientRect()), u = innerHeight / (2 * HH), step = tall ? 1.02 : 1.42, w = HH * asp, out = [];
    let r = 0; for (let y = HH - .75; y > -HH + .95; y -= step * .80, r++) for (let x = -w + step * (r % 2 ? .95 : .45); x < w - .25; x += step) {
      const sx = innerWidth / 2 + x * u, sy = innerHeight / 2 - y * u, m = step * u * .42; if (boxes.some(b => sx > b.left - m && sx < b.right + m && sy > b.top - m * .7 && sy < b.bottom + m * .7)) continue;
      const n = out.length; out.push({ p: [x, y, 0], m: MOTHS[(n * 3 + r) % MOTHS.length], o: 0, v: 0, roll: Math.sin(n * 7.1) * .22, s: n * 1.7, hs: step * .46 }); }
    perches = out;
  }
  function roost(dt, lamp, I, moon, w, list) {
    for (const q of perches) { const dx = lamp[0] - q.p[0], dy = lamp[1] - q.p[1], d2 = dx * dx + dy * dy, want = Math.max(Math.exp(-d2 * mix(.26, .07, hold)) * Math.min(1, I), moon * .16);
      for (let k = 0; k < 2; k++) { q.v += ((want - q.o) * 70 - q.v * 8.5) * dt / 2; q.o += q.v * dt / 2; }
      const flap = mix(1.44, .10, clamp(q.o, 0, 1.12)) + .035 * Math.sin(T * 2.1 + q.s) * q.o, u = V.norm([dx * .06 * q.o, dy * .06 * q.o, 1]);
      list.push({ z: q.p[2] - .001 * q.s, id: q.m.id, m: q.m, p: q.p, hs: q.hs, R: basis([Math.sin(q.roll), Math.cos(q.roll), 0], u), flap, curl: .1, blur: 0, fade: w, detail: .5, soft: .55, fv: Math.min(1, Math.abs(q.v) * .3) }); }
  }

  const boxes = () => links.forEach(a => { const r = a.getBoundingClientRect(); a.box = [r.left + r.width / 2, r.top + r.height / 2]; });
  let wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { resize(); boxes(); }, 80); });
  cv.addEventListener('webglcontextlost', () => setTimeout(() => location.reload(), 400));
  const fonts = Promise.race([Promise.all([document.fonts.load('400 120px "Viaoda Libre"')]), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  fonts.then(() => { if (W) setType(); typeReady = true; });
  Promise.all([...MOTHS.map(m => load(m.id)), load('moon')]).then(() => { tone.getContext('2d').drawImage(ioImg, 0, 0, 64, 44); tones = tone.getContext('2d').getImageData(0, 0, 64, 44).data; resize(); boxes(); document.fonts.addEventListener?.('loadingdone', setType); last = performance.now(); requestAnimationFrame(frame); });
}
}
