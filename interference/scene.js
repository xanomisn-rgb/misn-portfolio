// Interference: an endless fall. Every insect is made of insects; the one you press becomes the next world.
{
const $ = s => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const spin = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// roll: resting turn on a wide screen, then on a tall one. size: half length at rest, in half-viewports.
const KIND = [
  { key: 'euglossini',    name: 'Euglossini',    deep: '#05302a', glow: '#1c8a6c', ink: '#fff0dc', hz: 98,    size: .80, roll: [-.10, -.10] },
  { key: 'chrysura',      name: 'Chrysura',      deep: '#06283a', glow: '#1f7f9c', ink: '#ffe3da', hz: 73.4,  size: .98, roll: [.16, -1.2] },
  { key: 'augochlorella', name: 'Augochlorella', deep: '#2f0d3c', glow: '#8d3a92', ink: '#ffefc4', hz: 82.4,  size: .88, roll: [-.35, -1.2] },
  { key: 'exaerete',      name: 'Exaerete',      deep: '#4a0b16', glow: '#c23a34', ink: '#ffe9d2', hz: 98,    size: .98, roll: [-.28, -1.3] },
  { key: 'chrysis',       name: 'Chrysis',       deep: '#4d1a08', glow: '#d9682a', ink: '#ffeccf', hz: 110,   size: .92, roll: [.10, -1.05] },
  { key: 'ceratochrysis', name: 'Ceratochrysis', deep: '#5a3204', glow: '#d0902a', ink: '#fff6dd', hz: 123.5, size: .96, roll: [-.12, 1.2] },
];
for (const k of KIND) for (const c of ['deep', 'glow', 'ink']) k[c] = rgb(k[c]);
const POEM = [['Every colour', 'is a crowd.'], ['There is no', 'blue here,'], ['only layers thinner', 'than a wavelength.'], ['Tilt them and', 'red turns gold.'], ['Grind them and', 'the colour goes.'], ['Nothing is lost', 'but the order.']];
$('#poem').textContent = POEM.flat().join(' ');

const canvas = $('#stage'), world = $('#world');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });

// ---------------------------------------------------------------- loading
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const jpg = s => image('data:image/jpeg;base64,' + s), pending = {};
window.SPECIMEN = async (key, w, h, p, m) => pending[key]({ w, h, photo: await jpg(p), map: await jpg(m) });
window.CROWD = async (n, p, a) => pending.crowd({ n, photo: await jpg(p), alpha: await jpg(a) });
const load = key => new Promise((ok, no) => { pending[key] = ok; const s = document.createElement('script'); s.src = `img/${key}.js`; s.onerror = no; document.head.append(s); });

function flat() {
  document.documentElement.classList.add('flat');
  KIND.forEach(async k => { const d = await load(k.key); d.photo.alt = k.name; world.append(d.photo); });
}

function start() {
  // -------------------------------------------------------------- gl helpers
  const shader = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = (vs, fs) => {
    const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
    return { p, u };
  };
  const shared = {};
  const use = (prog, vals) => {
    gl.useProgram(prog.p);
    let unit = 0;
    for (const k in prog.u) {
      const [loc, type] = prog.u[k], v = vals[k] ?? shared[k];
      if (type === gl.SAMPLER_2D || type === gl.SAMPLER_2D_ARRAY) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(type === gl.SAMPLER_2D ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY, v); gl.uniform1i(loc, unit++); }
      else if (type === gl.FLOAT) gl.uniform1f(loc, v);
      else if (type === gl.FLOAT_VEC2) gl.uniform2fv(loc, v);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(loc, v);
      else gl.uniform4fv(loc, v);
    }
  };
  const smooth = target => {
    gl.generateMipmap(target);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  const texture = (src, premul) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!premul);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    smooth(gl.TEXTURE_2D); return t;
  };
  const P = {
    flow: program(FULL_VS, FLOW_FS), field: program(FULL_VS, FIELD_FS), lift: program(FULL_VS, LIFT_FS), type: program(QUAD_VS, TYPE_FS),
    shadow: program(QUAD_VS, SHADOW_FS), body: program(QUAD_VS, BODY_FS), crowd: program(CROWD_VS, CROWD_FS),
  };
  const bare = gl.createVertexArray();
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const canFloat = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const FW = 192, FH = 128, BW = 480, BH = 300;
  const surface = (w, h) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (canFloat) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return { t, f };
  };
  const air = [surface(FW, FH), surface(FW, FH)], field = surface(BW, BH);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  // -------------------------------------------------------------- the crowd inside each insect
  const STEP = .0215, GRAIN = .0285;        // spacing and half size of an insect, relative to the one it belongs to
  const crowds = [], bodies = [];
  let sprites;
  function gatherCrowd({ n, photo, alpha }) {
    const px = img => { const c = document.createElement('canvas'); c.width = n; c.height = n * KIND.length; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
    const a = px(photo), m = px(alpha), size = n * n * 4;
    for (let i = 3; i < a.length; i += 4) a[i] = m[i - 3];
    sprites = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, sprites);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA, n, n, KIND.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(a.buffer));
    smooth(gl.TEXTURE_2D_ARRAY); shared.uCrowd = sprites;

    KIND.forEach((_, k) => {
      const list = [];
      for (let row = 0, y = -1; y < 1; y += STEP * .87, row++) for (let x = -1 + (row % 2) * STEP / 2; x < 1; x += STEP) {
        const u = x + (Math.random() - .5) * STEP * .7, v = y + (Math.random() - .5) * STEP * .7;
        const sum = [0, 0, 0, 0]; let c = 0;
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
          const X = Math.floor((u + 1) / 2 * n) + i, Y = Math.floor((v + 1) / 2 * n) + j; if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
          const o = k * size + (Y * n + X) * 4; for (let q = 0; q < 4; q++) sum[q] += a[o + q] / 255; c++;
        }
        if (!c || sum[3] / c < .42) continue;
        const t = sum.slice(0, 3).map(s => Math.pow(s / sum[3], .72)), g = (t[0] + t[1] + t[2]) / 3;
        list.push({ x: u, y: -v, r: GRAIN * (.82 + Math.random() * .42), a: Math.random() * Math.PI * 2, k: (k + 1 + Math.floor(Math.random() * (KIND.length - 1))) % KIND.length, t: t.map(s => clamp(g + (s - g) * 1.35)) });
      }
      list.sort(() => Math.random() - .5);
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list.flatMap(p => [p.x, p.y, p.r, p.a, ...p.t, p.k])), gl.STATIC_DRAW);
      for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(null); crowds[k] = { list, vao };
    });
  }

  // -------------------------------------------------------------- letters
  const EM = 340, cut = new Map();
  function letters(lines) {                 // one texture per letter, or per verse
    const id = lines.join('\n'); if (cut.has(id)) return cut.get(id);
    const c = document.createElement('canvas'), x = c.getContext('2d'), single = id.length === 1, em = single ? EM : 170, lead = em * .88, pad = 10;
    const dress = () => { x.font = `400 ${em}px "Playfair Display Cut", Didot, Georgia, serif`; if ('letterSpacing' in x) x.letterSpacing = single ? '0px' : -em * .04 + 'px'; x.fillStyle = '#fff'; };
    dress(); const m = lines.map(l => x.measureText(l)), L = Math.max(...m.map(t => t.actualBoundingBoxLeft)), w = Math.max(...m.map(t => t.actualBoundingBoxRight));
    const up = m[0].actualBoundingBoxAscent, dn = m.at(-1).actualBoundingBoxDescent;
    c.width = Math.ceil(L + w + pad * 2); c.height = Math.ceil(up + dn + lead * (lines.length - 1) + pad * 2);
    dress(); lines.forEach((l, i) => x.fillText(l, L + pad, up + pad + i * lead));
    const v = { t: texture(c, true), w: c.width / em / 2, h: c.height / em / 2 }; cut.set(id, v); return v;
  }

  // -------------------------------------------------------------- viewport
  let W, H, half = [1, 1], tall = false, quality = 1;
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return;
    const d = Math.min(devicePixelRatio || 1, 1.5) * quality;
    canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
    half = [W / H, 1]; tall = W / H < .85;
  }
  const rest = k => KIND[k].size * (tall ? Math.min(half[0] * 1.25, .74) / .9 : Math.min(1, half[0] / 1.5) * .92);

  // -------------------------------------------------------------- levels
  let verse = 0;
  const level = (k, word) => ({ k, word: word || KIND[k].name, jig: (Math.random() - .5) * .16, seed: Math.random() * 6.283, verse: verse++ % POEM.length, goal: -1, child: null, parent: null, sx: 0, sy: 0, sr: GRAIN });
  const roll = L => KIND[L.k].roll[tall ? 1 : 0] + L.jig;
  function aim(L, i, now) {
    if (L.goal === i) return; const p = crowds[L.k].list[i];
    L.goal = i; L.child = level(p.k); verse--; L.child.verse = (L.verse + 1) % POEM.length; L.child.parent = L;
    if (now) { L.sx = p.x; L.sy = p.y; L.sr = p.r; }
  }
  const nearest = (L, x, y) => { let b = 0, d = 1e9; crowds[L.k].list.forEach((p, i) => { const e = (p.x - x) ** 2 + (p.y - y) ** 2; if (e < d) { d = e; b = i; } }); return b; };
  function above(L) {                       // rising past the first insect: it always belonged to a larger one
    if (L.parent) return L.parent;
    const k = (L.k + 1 + Math.floor(Math.random() * 5)) % 6, list = crowds[k].list, p = level(k);
    const own = list.map((q, i) => [Math.hypot(q.x, q.y) + Math.random() * .4, i]).filter(([, i]) => list[i].k === L.k).sort((a, b) => a[0] - b[0]);
    aim(p, own[0][1], true); p.verse = (L.verse + 5) % 6; p.child = L; L.parent = p; return p;
  }
  // The camera for a level at depth u: 0 is the insect whole, 1 is the chosen one whole.
  function camera(L, u) {
    const p = crowds[L.k].list[L.goal], s0 = rest(L.k), s1 = rest(p.k), lock = step(.20, .42, u);
    const x = mix(L.sx, p.x, lock), y = mix(L.sy, p.y, lock), r = mix(L.sr, p.r, lock);
    const s = s0 * Math.pow(s1 / r / s0, u), a0 = roll(L), a = a0 + wrap(roll(L.child) - p.a - a0) * step(.18, .97, u);
    const g0 = spin(x * s0, y * s0, a0), w = 1 - step(.30, .92, u), g = [g0[0] * w, g0[1] * w], b = spin(g[0], g[1], -a);
    return { s, a, g, g0, c: [x - b[0] / s, y - b[1] / s], zoom: s / s0, size: s * p.r, turn: a + p.a, near: s * p.r / s1 };
  }

  // -------------------------------------------------------------- hand
  const hand = { x: .4, y: .25, px: .4, py: .25, seen: -1e9, down: false, at: 0 }, lamp = { x: .4, y: .25 }, tilt = [0, 0];
  let L, u = 0, v = 0, mouth = 0, drift = 0, wear = 0, touched = false, key = 0;
  const touches = new Map(); let pinch = 0;
  const at = e => [(e.clientX / W * 2 - 1) * half[0], 1 - e.clientY / H * 2];
  const wake = () => { hand.seen = performance.now(); touched = true; drift = 0; };
  addEventListener('pointermove', e => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) v = clamp(v + Math.log(d / pinch) * .55, -.6, .6); pinch = d; wake(); return; }
    [hand.x, hand.y] = at(e); hand.seen = performance.now();
  }, { passive: true });
  world.addEventListener('pointerdown', e => {
    if (e.button) return; try { world.setPointerCapture(e.pointerId); } catch { }
    if (e.pointerType === 'touch') { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size > 1) { hand.down = false; pinch = 0; return; } }
    [hand.x, hand.y] = at(e); if (e.pointerType !== 'mouse') { hand.px = hand.x; hand.py = hand.y; lamp.x = hand.x; lamp.y = hand.y; }
    hand.down = true; wake(); v = Math.max(v, .10);
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { touches.delete(e.pointerId); pinch = 0; hand.down = false; });
  addEventListener('blur', () => { hand.down = false; key = 0; touches.clear(); });
  world.addEventListener('wheel', e => { e.preventDefault(); wake(); v = clamp(v + clamp(e.deltaY * (e.deltaMode ? 30 : 1) * (e.ctrlKey ? -6 : 1), -160, 160) * .00075, -.55, .55); }, { passive: false });
  world.addEventListener('contextmenu', e => e.preventDefault());
  const KEYS = { ArrowDown: 1, ArrowRight: 1, Enter: 1, ' ': 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1, Escape: -1 };
  world.addEventListener('keydown', e => { const d = KEYS[e.key]; if (d) { e.preventDefault(); key = d; wake(); } });
  world.addEventListener('keyup', e => { if (KEYS[e.key]) key = 0; });
  $('#sound').addEventListener('click', e => e.currentTarget.setAttribute('aria-pressed', Sound.toggle()));
  document.addEventListener('visibilitychange', () => Sound.hush(document.hidden));

  // -------------------------------------------------------------- drawing
  function glyph(id, c, em, turn, fade, ink, soft, film = 1) {
    if (fade < .004) return; const g = letters(id);
    use(P.type, { uTex: g.t, uPlace: [...c, g.w * em, g.h * em], uTurn: turn, uGrow: 1, uFade: fade, uInk: ink, uSoft: soft, uFilm: film });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // A name stands around its insect like the hours of a clock, each letter at its own depth.
  function halo(L, centre, from, k, front) {
    const word = L.word, n = word.length, ink = KIND[L.k].ink;
    const em = Math.min(tall ? half[0] * .62 : .80, 7.4 / n) * (tall ? 1 : Math.min(1, half[0] / 1.45)), ax = half[0] - em * (tall ? .37 : .38), ay = 1 - em * .46;
    for (let i = 0; i < n; i++) {
      const z = .55 + .75 * ((Math.sin(L.seed + i * 2.4) + 1) / 2); if ((z > 1.12) !== front) continue;
      const t = Math.PI * .80 - (i + .0) / n * Math.PI * 2 - clock * .012, cs = Math.cos(t), sn = Math.sin(t);
      // superellipse: letters keep to the edge of the frame
      const q = Math.pow(Math.pow(Math.abs(cs), 2.7) + Math.pow(Math.abs(sn), 2.7), -1 / 2.7), K = Math.pow(k, z);
      const x = cs * q * ax + tilt[0] * (z - .9) * -.10, y = sn * q * ay + tilt[1] * (z - .9) * -.10;
      const fade = step(.26, .85, K) * (1 - step(1.6, 3.6, K));
      glyph([word[i]], [centre[0] + (x - from[0]) * K, centre[1] + (y - from[1]) * K], em * K, Math.sin(clock * .2 + i * 1.9) * .05 + (K - 1) * .10 * (i % 2 ? 1 : -1), fade, ink, front ? .8 : 0);
    }
  }
  function body(k, c, len, turn, p, fade, open) {
    const b = bodies[k]; if (!b || fade < .004) return false;
    const hs = b.ratio > 1 ? [len, len / b.ratio] : [len * b.ratio, len], vals = { uPhoto: b.photo, uMap: b.map, uPlace: [...c, ...hs], uTurn: turn, uGrow: 1, uP: p, uRatio: b.ratio, uOpen: open };
    const [lx, ly] = spin(c[0] - lamp.x, c[1] - lamp.y, -turn);
    use(P.shadow, { ...vals, uGrow: 1.6, uCast: [-clamp(lx, -1, 1) * .13, clamp(ly, -1, 1) * .13 - .05], uTight: .07, uFade: .55 * fade * (1 - step(0, .6, p)) }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    use(P.body, { ...vals, uFade: fade }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return true;
  }

  // -------------------------------------------------------------- frame
  let settled = Infinity, last = performance.now(), slow = 12, judged = 0, before = 0, was = 1, steady = false, clock = 0, said = null, count = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = now - last, dt = Math.min(raw / 1000, .05); last = now; clock += dt * (calm ? .15 : 1);
    if (raw < 200) slow = mix(slow, raw, .04);
    // Trade sharpness for speed only where it buys speed.
    if (now > Math.max(settled, judged) + 2500 && !steady) {
      if (before && slow > before * .85) { quality = was; steady = true; resize(); }
      else if (slow > 24 && quality > .62) { before = slow; was = quality; quality *= .8; judged = now; resize(); }
      else if (before) before = 0;
    }
    if (canvas.clientWidth !== W || canvas.clientHeight !== H) resize();

    // Fall. It slows where an insect is whole, and rests there if let go.
    const edge = Math.min(u, 1 - u), pace = .32 + .68 * step(0, .22, edge), quiet = now - hand.seen > 9000 && !calm;
    const push = hand.down ? 1 : key;
    if (push) v += (push * .34 * pace - v) * (1 - Math.exp(-dt * 4));
    else if (drift) v += (drift * pace - v) * (1 - Math.exp(-dt * 2));
    else {
      v *= Math.exp(-dt * 1.9);
      if (Math.abs(v) < .10) { if (u < .16) v += (-u * 1.1 - v) * (1 - Math.exp(-dt * 3)); else if (u > .70) v += ((1.02 - u) * .9 - v) * (1 - Math.exp(-dt * 3)); }
      if (quiet) drift = .13;
    }
    if (drift && touched && !quiet) drift = 0;
    u += v * dt;
    if (u >= 1) {                           // the chosen one is the world now
      L = L.child; u -= 1; mouth = 0; if (L.goal < 0) { const q = spin(hand.x, hand.y, -roll(L)), s = rest(L.k); aim(L, nearest(L, q[0] / s, q[1] / s), true); }
      if (drift) { drift = 0; v = 0; u = 0; hand.seen = Math.max(hand.seen, now - 4600); }   // drifting alone, it stops to look
    } else if (u < 0) { if (v < -.03) { L = above(L); u += 1; mouth = 0; } else { u = 0; v = 0; } }

    // Steer: until the surface breaks, the fall goes wherever the light is.
    if (v > 0 && u < .17 && (hand.down || wear > .02 || u < .02)) {
      const s = rest(L.k) * Math.pow(rest(crowds[L.k].list[L.goal].k) / L.sr / rest(L.k), u), a = roll(L), g = spin(L.sx * rest(L.k), L.sy * rest(L.k), a);
      const q = spin((hand.x - g[0]) / s, (hand.y - g[1]) / s, -a); aim(L, nearest(L, L.sx + q[0], L.sy + q[1]), u < .004);
    }
    { const p = crowds[L.k].list[L.goal], e = 1 - Math.exp(-dt * 9); L.sx += (p.x - L.sx) * e; L.sy += (p.y - L.sy) * e; L.sr += (p.r - L.sr) * e; }

    const A = KIND[L.k], C = KIND[L.child.k], cam = camera(L, u), over = step(.42, .90, u);
    const blend = c => A[c].map((x, i) => mix(x, C[c][i], over)), hush = 1 - .45 * step(.10, .34, u) * (1 - step(.62, .95, u));
    const deep = blend('deep').map(x => x * hush), glow = blend('glow').map(x => x * hush);

    const idle = now - hand.seen > 4500 && !hand.down, to = idle ? [Math.sin(clock * .31) * Math.min(half[0] * .6, .62), Math.sin(clock * .43 + 1) * .44] : [hand.x, hand.y];
    const ease = 1 - Math.exp(-dt * (idle ? 1.1 : 11)); lamp.x += (to[0] - lamp.x) * ease; lamp.y += (to[1] - lamp.y) * ease;
    const te = 1 - Math.exp(-dt * 3.2); tilt[0] += (clamp(lamp.x / half[0], -1, 1) - tilt[0]) * te; tilt[1] += (clamp(lamp.y, -1, 1) - tilt[1]) * te;
    const vx = (hand.x - hand.px) / Math.max(dt, .008), vy = (hand.y - hand.py) / Math.max(dt, .008); hand.px = hand.x; hand.py = hand.y;
    const rub = step(.9, 5.5, Math.hypot(vx, vy)) * .5 * (dt * 60); wear = Math.min(1.15, wear * Math.exp(-dt * .62) + rub);

    // The light opens a surface only once you have arrived, and it closes again as you rise away.
    mouth = clamp(mouth + dt * (v < -.04 && u < .5 ? -3.5 : 1.1));
    const OPEN = (tall ? .20 : .27) * mouth * mouth * (3 - 2 * mouth);
    Object.assign(shared, { uHalf: half, uLamp: [lamp.x, lamp.y], uTilt: tilt, uTime: clock, uDt: dt, uGlow: glow, uTravel: u * .6 + L.seed, uOpen: 0 });
    gl.bindVertexArray(bare); gl.disable(gl.BLEND);
    if (canFloat) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, air[1].f); gl.viewport(0, 0, FW, FH);
      use(P.flow, { uFlow: air[0].t, uStroke: [hand.x, hand.y, clamp(vx, -5, 5), clamp(vy, -5, 5)], uRub: rub }); gl.drawArrays(gl.TRIANGLES, 0, 3);
      air.reverse();
    }
    shared.uFlow = air[0].t;
    gl.bindFramebuffer(gl.FRAMEBUFFER, field.f); gl.viewport(0, 0, BW, BH);
    use(P.field, { uDeep: deep, uHeart: [cam.g[0] * over, cam.g[1] * over] }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    use(P.lift, { uField: field.t }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);

    // Outermost first: the old name, the crowd, the old skin, the verse, then the next insect and its name.
    const say = step(.29, .39, u) * (1 - step(.56, .66, u));
    halo(L, cam.g, cam.g0, cam.zoom, false);
    const skin = step(.02, .26, u), ready = !!bodies[L.k], heavy = step(.52, .80, u) * (bodies[L.child.k] ? 1 : 0), part = step(.60, 1, u);
    const crowd = crowds[L.k], base = { uCam: [...cam.c, cam.s, cam.a], uGoal: cam.g, uP: ready ? skin : 1, uPart: part, uChosen: L.goal, uHide: heavy, uOwn: step(.36, .74, u), uOpen: OPEN, uFade: 1 - step(.86, .98, u), uDim: 1 - .44 * say };
    if (base.uFade > .004) {
      gl.bindVertexArray(crowd.vao);
      if (cam.size > .035) { use(P.crowd, { ...base, uShade: 1 }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, crowd.list.length); }
      use(P.crowd, { ...base, uShade: 0 }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, crowd.list.length);
      gl.bindVertexArray(bare);
    }
    if (skin < 1) { const o = spin(-cam.c[0] * cam.s, -cam.c[1] * cam.s, cam.a); body(L.k, o, cam.s, cam.a, skin, 1, OPEN); }
    halo(L, cam.g, cam.g0, cam.zoom, true);
    halo(L.child, cam.g, [0, 0], cam.near, false);
    if (heavy > 0) body(L.child.k, cam.g, cam.size, cam.turn, 0, heavy, 0);
    halo(L.child, cam.g, [0, 0], cam.near, true);

    if (say > 0) { const t = letters(POEM[L.verse]), grow = Math.exp((u - .46) * 3.2), fit = Math.min(half[0] * .74 / t.w, .74 / t.h, 1.05); glyph(POEM[L.verse], [tilt[0] * -.03, tilt[1] * -.03], fit * grow, 0, say, [1, .97, .92], 0, 0); }

    const here = u < .08 ? L : u > .92 ? L.child : null; if (here && here !== said) { said = here; $('#here').textContent = KIND[here.k].name; }
    Sound.set(mix(A.hz, C.hz, over), clamp(lamp.x / half[0], -1, 1), Math.exp(-(lamp.x ** 2 + lamp.y ** 2)), clamp(Math.max(step(.05, .4, u) * (1 - step(.6, .95, u)) * .75, Math.min(1, wear) * .5, Math.abs(v) * 1.2)));
  }

  resize(); addEventListener('resize', resize);
  const face = document.fonts.load('400 100px "Playfair Display Cut"', 'Interference').catch(() => {});
  Promise.all([load('crowd'), face]).then(async ([sheet]) => {
    gatherCrowd(sheet);
    for (const ch of new Set(['Interference', ...KIND.map(k => k.name)].join(''))) letters([ch]);
    POEM.forEach(letters);
    // Arrive mid-fall, among the crowd, heading for the first insect.
    const first = level(0, 'Interference'); L = above(first); first.verse = 1; L.verse = 0; aim(first, nearest(first, .1, .1), true); first.child.verse = 2;
    u = calm ? .999 : .40; drift = .15; hand.seen = performance.now();
    requestAnimationFrame(t => { last = t; frame(t); });
    for (const i of [0, 1, 2, 3, 4, 5]) try { const d = await load(KIND[i].key); bodies[i] = { photo: texture(d.photo), map: texture(d.map), ratio: d.w / d.h }; } catch (e) { console.error('Could not load', KIND[i].key, e); }
    settled = performance.now(); slow = 12;
  }).catch(e => { console.error(e); flat(); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
}

if (gl) try { start(); } catch (e) { console.error(e); flat(); } else flat();
}
