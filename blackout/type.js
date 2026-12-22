/* The words are not laid over the pictures. Each composition is drawn into the geometry of its light:
   red channel = the name of the light, green channel = the sentence. The shaders decide what is seen. */
{
const FACE = '"Imbue","Bodoni MT Condensed","Bodoni 72",Didot,"Times New Roman",serif';
const RED = 'rgb(255,0,0)', GREEN = 'rgb(0,255,0)', D = Math.PI / 180;

function pen(ctx) {
  const set = (size, wt) => { ctx.font = `${wt} ${size}px ${FACE}`; };
  const measure = (str, size, wt = 400, track = 0) => { set(size, wt); let s = 0; for (const c of str) s += ctx.measureText(c).width + track * size; return s; };
  // walk a string along any curve: at(distance) -> [x, y, angle, scale]
  const run = (str, size, at, col, wt = 400, track = 0) => {
    ctx.fillStyle = col; ctx.textBaseline = 'alphabetic'; let s = 0;
    for (const c of str) {
      set(size, wt); const w = ctx.measureText(c).width, k = at(s)[3] ?? 1, [x, y, a, z = 1] = at(s + w * k / 2);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(z, z); ctx.fillText(c, -w / 2, 0); ctx.restore();
      s += (w + track * size) * z;
    }
    return s;
  };
  const glyph = (c, x, y, size, col, a = 0, wt = 330) => { set(size, wt); ctx.fillStyle = col; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.textAlign = 'center'; ctx.fillText(c, 0, 0); ctx.restore(); };
  // straight run from a to b whose size grows from k0 to k1: lettering painted on a receding wall
  const wall = (str, size, x0, y0, x1, y1, k0, k1, col, wt = 420) => {
    const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), total = measure(str, size, wt), fit = L / (total * (k0 + k1) / 2);
    run(str, size * fit, s => { const t = Math.min(1.1, s / L); return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, a, k0 + (k1 - k0) * t]; }, col, wt);
  };
  return { set, measure, run, glyph, wall };
}

const SET = {
  /* spokes from the lamp mouth: the beam has to turn to read them */
  crew({ measure, run }, w, h, on) {
    const [mx, my] = on(.592, .482), r1 = h * .17, tall = w < h * .85;
    const spoke = (str, deg, max, col, wt, shift = 0, track = 0, r0 = h * .17) => {
      const a = deg * D, room = Math.min((mx - w * .035) / Math.cos(a), (my - h * .035) / Math.sin(a)) - r0;
      const size = Math.min(max, room / measure(str, 1000, wt, track) * 1000), len = measure(str, size, wt, track), off = size * .27 + shift * size;
      const ex = mx - Math.cos(a) * (r0 + len) - Math.sin(a) * off, ey = my - Math.sin(a) * (r0 + len) + Math.cos(a) * off;
      run(str, size, s => [ex + Math.cos(a) * s, ey + Math.sin(a) * s, a], col, wt, track);
    };
    if (tall) {
      const a = 60 * D, len = Math.min((mx - w * .16) / Math.cos(a), (my - h * .27) / Math.sin(a)) - r1 * .8, size = len / measure('Blackout', 1000, 330, -.03) * 1000, off = size * .27, r = r1 * .8 + len;
      run('Blackout', size, s => [mx - Math.cos(a) * (r - s) - Math.sin(a) * off, my - Math.sin(a) * (r - s) + Math.cos(a) * off, a], RED, 330, -.03);
      ['On 1 September 1939', 'Britain put out its lights,', 'and the war began', 'to supply its own.'].forEach((l, i) => run(l, h * .043, s => [w * .06 + s, h * (.075 + i * .047), 0], GREEN, 430)); return;
    }
    spoke('Blackout', 39, h * .29, RED, 330, 0, -.03);
    spoke('On 1 September 1939', 74, h * .066, GREEN, 430, -.52, 0, h * .20); spoke('Britain put out its lights,', 74, h * .066, GREEN, 430, .52, 0, h * .20);
    spoke('and the war began', 14, h * .072, GREEN, 430, -.52, 0, h * .40); spoke('to supply its own.', 14, h * .072, GREEN, 430, .52, 0, h * .40);
  },
  /* letters hang from the trace, one to an echo */
  radar({ glyph, run, measure }, w, h) {
    for (const g of TYPE.echo(w / h)) glyph(g.c, g.x * w, g.y * h, g.s * h, RED);
    const tall = w < h * .85, lines = tall ? ['In 1940 the coast', 'watched raids gather', 'over France as ripples', 'on a glowing line.'] : ['In 1940 the coast watched raids gather', 'over France as ripples on a glowing line.'], z = tall ? h * .046 : h * .064;
    lines.forEach((l, i) => run(l, z, s => [w * .04 + s, h * (tall ? .79 : .865) + i * z * 1.08 + Math.sin(s / w * 9 + i) * h * .006, 0], GREEN, 430));
  },
  /* written along the track of the aircraft */
  berlin({ run, measure }, w, h) {
    const tall = w < h * .85, f = (x, k) => h * (.60 + k) + Math.sin(x / w * (tall ? 4.4 : 5.2) + .4) * h * (tall ? .035 : .125);
    const track = (str, size, x0, x1, k, col, wt) => { const n = measure(str, size, wt), z = Math.min(1, (x1 - x0) / n * .93); let x = x0; const pts = [[0, x0]]; let s = 0; while (x < x1 + w) { const nx = x + w / 200, dy = f(nx, k) - f(x, k); s += Math.hypot(w / 200, dy); x = nx; pts.push([s, x]); }
      run(str, size * z, d => { let i = 1; while (i < pts.length - 1 && pts[i][0] < d) i++; const [s0, a0] = pts[i - 1], [s1, a1] = pts[i], X = a0 + (a1 - a0) * (d - s0) / (s1 - s0); return [X, f(X, k), Math.atan((f(X + 2, k) - f(X - 2, k)) / 4)]; }, col, wt); };
    track('Tracer', h * .66, w * .06, w * .99, .06, RED, 330);
    if (tall) ['Over Berlin in September 1941,', 'a bomber’s open shutter', 'wrote searchlights and flak', 'across the streets below.'].forEach((l, i) => track(l, h * .042, w * .06, w * .96, .135 + i * .046, GREEN, 430));
    else ['Over Berlin in September 1941, a bomber’s open shutter', 'wrote searchlights and flak across the streets below.'].forEach((l, i) => track(l, h * .070, w * .07, w * .97, .155 + i * .076, GREEN, 430));
  },
  /* walls among the walls */
  stal({ glyph, wall }, w, h, on) {
    const base = on(.5, .668)[1], tall = w < h * .85, z = tall ? Math.min(w * .62, h * .5) : Math.min(h * .84, w * .52);
    // two letters stand on the roofs, three between the walls
    const roof = (u, v, k, c, a) => { const [x, y] = on(u, v), s = Math.min(z * k, (y - h * .035) / (c === 'E' ? .72 : .5)); glyph(c, Math.max(x, s * .26 + w * .02), y, s, RED, a * D, 360); };
    if (tall) [['E', .13, -1.5, .9], ['m', .37, 0, .8], ['b', .58, 3.2, .95], ['e', .75, 0, .8], ['r', .92, -4.5, .8]].forEach(([c, x, a, k], i) => glyph(c, x * w, base - z * [.34, .02, .10, .30, .12][i], z * k, RED, a * D, 360));
    else { roof(.095, .338, .92, 'E', -1.5); roof(.679, .364, .86, 'e', 0); roof(.878, .512, .92, 'r', -4.5); glyph('m', w * .335, base + z * .02, z * .93, RED, 0, 360); glyph('b', w * .545, base + z * .02, z * 1.02, RED, 3.2 * D, 360); }
    const L = tall ? ['By 2 February 1943', 'five months of battle had', 'left Stalingrad a line of walls.'] : ['By 2 February 1943 five months', 'of battle had left Stalingrad', 'a line of walls.'];
    [[.30, .82, .28], [.24, .895, .42], [.17, .985, .36]].forEach(([x, y, n], i) => tall ? wall(L[i], h * .05, w * .06, h * (.842 + i * .046), w * (.70 + i * .11), h * (.842 + i * .046), 1, 1, GREEN) : wall(L[i], h * .06, x * w, y * h, (x + n * Math.min(1, 1.34 * h / w)) * w, y * h, 1, 1, GREEN));
  },
  /* rings around the lens; the keyed letters ride the outermost */
  wren({ run, measure }, w, h, on, text) {
    const [cx, cy] = on(.166, .368), tall = w < h * .85, u = tall ? h * .62 : Math.min(h, cx * .97 / .66, cy * .97 / .415);
    const ring = (str, r, size, from, col, wt, track = 0) => run(str, size, s => { const a = from * D + s / r; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, a + Math.PI / 2]; }, col, wt, track);
    if (tall) {
      const lines = ['When radio had to stay silent,', 'a Wren with an Aldis lamp', 'could still speak to a ship.'];
      lines.forEach((l, i) => run(l, h * .046, s => [w * .06 + s, h * (.80 + i * .05), 0], GREEN, 430));
      const z = Math.min(h * .24, w * .88 / measure(text.length > 4 ? text : 'Signal', 1000, 330, -.02) * 1000); run(text, z, s => [w * .05 + s, h * .205, 0], RED, 330, -.02);
    } else {
      ring('When radio had to stay silent, a Wren', u * .345, u * .064, 136, GREEN, 430); ring('with an Aldis lamp could still speak to a ship.', u * .265, u * .050, 122, GREEN, 430);
      ring(text, u * .435, u * .32, 106, RED, 330);
    }
  },
  /* the name is a break in the cloud; the date is stencilled on the hull */
  omaha({ run, measure, wall }, w, h, on) {
    const tall = w < h * .85, z = Math.min(h * .72, w * .94 / measure('Dawn', 1000, 330, -.01) * 1000), n = measure('Dawn', z, 330, -.01), base = tall ? h * .40 : h * .475;
    run('Dawn', z, s => [(w - n) / 2 + s, base, 0], RED, 330, -.01);
    if (tall) { run('On 6 June 1944', h * .05, s => [w * .06 + s, h * .845, 0], GREEN, 430); run('the ramps went down', h * .05, s => [w * .06 + s, h * .895, 0], GREEN, 430); run('off Omaha Beach.', h * .05, s => [w * .06 + s, h * .945, 0], GREEN, 430); return; }
    const b = on(.198, .487), a0 = on(.03, .575), ax = Math.max(a0[0], w * .035), a = [ax, a0[1] + (b[1] - a0[1]) * (ax - a0[0]) / (b[0] - a0[0])], c = on(.612, .492), e = on(.612, .575), cut = (p, q, m) => { const t = Math.min(1, (h * m - p[1]) / (q[1] - p[1])); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }, d = cut(c, on(.965, .705), .86), f = cut(e, on(.80, .745), .94);
    wall('On 6 June 1944', 60, ...a, ...b, 1.35, .72, GREEN); wall('the ramps went down', 60, ...c, ...d, .62, 1.5, GREEN); wall('off Omaha Beach.', 60, ...e, ...f, .7, 1.4, GREEN);
  },
  /* white on white: only the shadow can be read */
  valve({ run, measure }, w, h) {
    const tall = w < h * .85, z = tall ? w * .86 / measure('Flash', 1000, 420, .035) * 1000 : Math.min(h * .80, w * .42); run('Flash', z, s => [w * .045 + s, tall ? h * .70 : h * .86, 0], RED, 420, .035);
    const L = tall ? ['At Hiroshima on 6 August 1945', 'the heat scorched a gas tank', 'everywhere except in the', 'shadow of its valve.'] : ['At Hiroshima on 6 August 1945 the heat', 'scorched a gas tank everywhere except', 'in the shadow of its valve.'], q = tall ? h * .042 : h * .062;
    L.forEach((l, i) => run(l, q, s => [w * .05 + s, (tall ? h * .79 : h * .115) + i * q * 1.12, 0], GREEN, 430));
  },
  vigil({ run }, w, h) {
    const tall = w < h * .85, L = tall ? ['Some seventy million people died:', 'each light is ten thousand of them,', 'and the six hundred white ones', 'are the Jews of Europe.'] : ['Some seventy million people died: each light is ten thousand', 'of them, and the six hundred white ones are the Jews of Europe.'], q = tall ? Math.min(h * .044, w * .078) : Math.min(h * .066, w * .042);
    L.forEach((l, i) => run(l, q, s => [w * .05 + s, h * (tall ? .10 : .125) + i * q * 1.14, 0], GREEN, 430));
  },
};

window.TYPE = {
  draw(name, w, h, rect, text = '') {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'lighter';
    SET[name](pen(x), w, h, (u, v) => [(rect[0] + u * rect[2]) * w, (rect[1] + v * rect[3]) * h], text); return c;
  },
  // echo letters: x, baseline y, size and the top of the glyph, in fractions of the screen
  echo(asp) {
    const g = asp < .85
      ? [['P', .10, .47, .25], ['h', .27, .38, .17], ['o', .42, .50, .20], ['s', .55, .40, .15], ['p', .68, .46, .23], ['h', .80, .34, .15], ['o', .90, .43, .15], ['r', .965, .32, .13]]
      : [['P', .062, .70, .62], ['h', .168, .50, .40], ['o', .262, .74, .50], ['s', .345, .52, .36], ['p', .432, .62, .56], ['h', .522, .44, .34], ['o', .592, .62, .34], ['r', .952, .50, .52]];
    return g.map(([c, x, y, s]) => ({ c, x, y, s, top: y - s * ('Ph'.includes(c) ? .70 : .47) }));
  },
  // seven thousand positions that spell a word, for the lights to stand in
  points(word, asp, n) {
    const h = 420, w = Math.round(h * asp), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }), { measure, run } = pen(x);
    const z = Math.min(h * .80, w * .9 / measure(word, 1000, 420) * 1000), m = measure(word, z, 420); run(word, z, s => [(w - m) / 2 + s, h * (asp < .85 ? .58 : .74), 0], '#fff', 420);
    const d = x.getImageData(0, 0, w, h).data, on = []; for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 120) on.push(i);
    const out = new Float32Array(n * 2); for (let k = 0; k < n; k++) { const i = on[Math.floor((k + Math.random()) / n * on.length)] ?? 0; out[k * 2] = ((i % w) + Math.random()) / w * 2 - 1; out[k * 2 + 1] = 1 - ((i / w | 0) + Math.random()) / h * 2; }
    for (let k = n - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); for (const o of [0, 1]) { const t = out[k * 2 + o]; out[k * 2 + o] = out[j * 2 + o]; out[j * 2 + o] = t; } }
    return out;
  },
};
}
