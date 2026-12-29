// film.js: a film is ONE pure function draw(ctx, t). Nothing here remembers the previous frame, so any instant can be
// drawn on its own, averaged with its neighbours for true motion blur, and seeked in the preview.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, u) => Array.isArray(a) ? a.map((v, i) => mix(v, b[i], u)) : a + (b - a) * u;
export const logmix = (a, b, u) => a * (b / a) ** u;                  // zoom: equal ratios read as equal speed
export const TAU = Math.PI * 2;
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };   // seeded: never Math.random

/* ---------- the curves a spec may name ---------- */
export const bezier = (x1, y1, x2, y2) => {
  const f = (a, b, u) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
  return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; f(x1, x2, m) < x ? lo = m : hi = m; } return f(y1, y2, (lo + hi) / 2); };
};
const E1 = 1 - 2 ** -9;
export const curve = {
  linear: (u) => clamp(u),
  start: (u) => (1 - 2 ** (-9 * clamp(u))) / E1,                      // hit: a third of the way in one frame, then a long brake
  drop: bezier(.42, 0, .25, 1),                                       // weight: gathers, peaks, brakes longer than it gathered
  move: bezier(.42, 0, .36, 1),                                       // camera and long travel
  sine: (u) => .5 - .5 * Math.cos(Math.PI * clamp(u)),
  leave: (u) => clamp(u) ** 2.6,                                      // exits accelerate and are gone at top speed
  push: (u) => { u = clamp(u); return 1 - (1 - u) ** 4 * (1 + 4 * u); }, // shove and coast: overlap several so a list never stops
  pop: (u) => { u = clamp(u); return u < .3 ? 1.17 * Math.sin((u / .3) * Math.PI / 2) : 1 + .17 * (1 - curve.sine((u - .3) / .7)); }, // over in 3 f, home in 7, no wobble
  spread: (u) => { u = clamp(u); return u < .6 ? 1.1 * (u / .6) ** 2.2 : 1 + .1 * (1 - curve.sine((u - .6) / .4)); },             // liquid: fastest when it stops, recoils 10 %
};
/** damped spring from 0 to 1, t in seconds. hz = how quick, damp 1 = no overshoot, .6 = visible */
export const spring = (t, hz = 3, damp = .72) => {
  if (t <= 0) return 0; const w = hz * TAU, k = Math.exp(-damp * w * t);
  if (damp >= 1) return 1 - k * (1 + w * t); const wd = w * Math.sqrt(1 - damp * damp);
  return 1 - k * (Math.cos(wd * t) + (damp * w / wd) * Math.sin(wd * t));
};
/** progress of a move that starts at `at` and lasts `dur` seconds */
export const go = (t, at, dur, ease = curve.drop) => (typeof ease === 'string' ? curve[ease] : ease)((t - at) / dur);
/** keyed value: [[t, v], [t, v, 'drop'], …]; a key's curve is how the value ARRIVES at it; { log: true } for zoom */
export const track = (keys, { log = false } = {}) => (t) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) {
    const [a, v] = keys[i - 1], [b, w, c = 'move'] = keys[i], u = (typeof c === 'string' ? curve[c] : c)((t - a) / (b - a));
    return log ? logmix(v, w, u) : mix(v, w, u);
  }
  return keys.at(-1)[1];
};
/** a camera path with its corners rounded: the keyed path averaged under a Gaussian (sigma seconds) */
export const smooth = (fn, sigma = .12, n = 6) => { const w = []; let sum = 0; for (let i = -n; i <= n; i++) { const g = Math.exp(-((i / n * 2.4) ** 2) / 2); w.push([i / n * 2.4 * sigma, g]); sum += g; }
  return (t) => { let out = null; for (const [d, g] of w) { const v = fn(t + d); out = out === null ? mul(v, g / sum) : add(out, mul(v, g / sum)); } return out; }; };
const mul = (v, k) => Array.isArray(v) ? v.map((x) => x * k) : v * k, add = (a, b) => Array.isArray(a) ? a.map((x, i) => x + b[i]) : a + b;
export const grid = (bpm, offset = 0) => (n) => offset + n * 60 / bpm;  // const b = grid(80); b(4) = the fourth beat in seconds

/* ---------- drawing ---------- */
export const at = (g, x, y, s, r, fn) => { g.save(); g.translate(x, y); if (r) g.rotate(r); if (s !== 1) Array.isArray(s) ? g.scale(...s) : g.scale(s, s); fn(); g.restore(); };
export const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); };
/** a box by its centre with continuous (squircle-like) corners */
export const box = (g, x, y, w, h, r) => {
  r = Math.min(r, w / 2, h / 2); const k = Math.min(r * 1.28, w / 2, h / 2), L = x - w / 2, T = y - h / 2, R = x + w / 2, B = y + h / 2, c = k * mix(.36, .4477, clamp((r * 1.28 / Math.min(w / 2, h / 2) - 1) / .28));   // full radius = a true circle or pill
  g.beginPath(); g.moveTo(L + k, T); g.lineTo(R - k, T); g.bezierCurveTo(R - c, T, R, T + c, R, T + k); g.lineTo(R, B - k); g.bezierCurveTo(R, B - c, R - c, B, R - k, B);
  g.lineTo(L + k, B); g.bezierCurveTo(L + c, B, L, B - c, L, B - k); g.lineTo(L, T + k); g.bezierCurveTo(L, T + c, L + c, T, L + k, T); g.closePath();
};
/** fill the current path over a soft two-part shadow: contact + ambient. One light for the whole film: shadows fall the same way */
export const fillShadow = (g, color, { y = 24, blur = 60, a = .16, tint = '60,40,24', contact = true } = {}) => {
  g.save(); g.fillStyle = color; const s = Math.abs(g.getTransform().a);
  if (a > .003) { g.shadowColor = `rgba(${tint},${a})`; g.shadowBlur = blur * s; g.shadowOffsetY = y * s; g.fill(); if (contact) { g.shadowColor = `rgba(${tint},${a * .7})`; g.shadowBlur = blur * .16 * s; g.shadowOffsetY = y * .14 * s; g.fill(); } }
  g.shadowColor = 'transparent'; g.fill(); g.restore();
};
/** additive light with a soft edge; only things that ARE light get one */
export const glow = (g, x, y, r, rgb, a = .5) => { const f = g.createRadialGradient(x, y, 0, x, y, r); for (const [p, k] of [[0, 1], [.25, .72], [.5, .32], [.75, .08], [1, 0]]) f.addColorStop(p, `rgba(${rgb},${a * k})`); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); };
/** liquid: the outline round several balls [[x, y, r], …] that merge when close. Builds a path; then fill or clip it */
export const liquid = (g, balls, cell = 7) => {
  balls = balls.filter((b) => b[2] > .5); g.beginPath(); if (!balls.length) return;
  const x0 = Math.min(...balls.map((b) => b[0] - b[2] * 1.7)) - cell, y0 = Math.min(...balls.map((b) => b[1] - b[2] * 1.7)) - cell;
  const nx = Math.ceil((Math.max(...balls.map((b) => b[0] + b[2] * 1.7)) - x0) / cell) + 2, ny = Math.ceil((Math.max(...balls.map((b) => b[1] + b[2] * 1.7)) - y0) / cell) + 2;
  const F = new Float32Array(nx * ny);
  for (const [bx, by, r] of balls) { const R = r * 1.7, q = R * R, k = (1 - 1 / 2.89) ** 3;             // field = 1 exactly at r for a lone ball
    for (let j = Math.max(0, Math.floor((by - R - y0) / cell)); j < Math.min(ny, (by + R - y0) / cell + 1); j++) for (let i = Math.max(0, Math.floor((bx - R - x0) / cell)); i < Math.min(nx, (bx + R - x0) / cell + 1); i++) {
      const dx = x0 + i * cell - bx, dy = y0 + j * cell - by, d = 1 - (dx * dx + dy * dy) / q; if (d > 0) F[j * nx + i] += d * d * d / k; } }
  const next = new Map(), P = (i, j, e) => { const v = (a, b) => F[b * nx + a]; if (e === 0) { const a = v(i, j), b = v(i + 1, j); return [x0 + (i + (1 - a) / (b - a)) * cell, y0 + j * cell]; } const a = v(i, j), b = v(i, j + 1); return [x0 + i * cell, y0 + (j + (1 - a) / (b - a)) * cell]; };
  const id = (i, j, e) => (j * nx + i) * 2 + e, T = [[], [[3, 2]], [[2, 1]], [[3, 1]], [[1, 0]], [[1, 0], [3, 2]], [[2, 0]], [[3, 0]], [[0, 3]], [[0, 2]], [[0, 3], [2, 1]], [[0, 1]], [[1, 3]], [[1, 2]], [[2, 3]], []];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = (F[j * nx + i] > 1 ? 8 : 0) | (F[j * nx + i + 1] > 1 ? 4 : 0) | (F[(j + 1) * nx + i + 1] > 1 ? 2 : 0) | (F[(j + 1) * nx + i] > 1 ? 1 : 0); if (!c || c === 15) continue;
    const e = [[i, j, 0], [i + 1, j, 1], [i, j + 1, 0], [i, j, 1]]; for (const [a, b] of T[c]) next.set(id(...e[a]), [id(...e[b]), P(...e[a])]);
  }
  while (next.size) { const s = next.keys().next().value; let k = s; const pts = []; while (next.has(k)) { const [n, p] = next.get(k); next.delete(k); pts.push(p); k = n; } if (pts.length < 3) continue;
    const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = pts.length; g.moveTo(...m(pts[n - 1], pts[0])); for (let i = 0; i < n; i++) g.quadraticCurveTo(...pts[i], ...m(pts[i], pts[(i + 1) % n])); g.closePath(); }
};

/* ---------- type ---------- */
export const font = (g, { size, family = 'Geist', weight = 600, track = -.03, color = '#17130F', align = 'left', italic }) => { g.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${family}`; g.letterSpacing = `${(track * size).toFixed(2)}px`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; };
const lay = (g, s, o) => { font(g, { ...o, align: 'left' }); const ch = [...s], xs = ch.map((_, i) => g.measureText(ch.slice(0, i).join('')).width), w = g.measureText(s).width; return { ch, xs, w, x0: o.align === 'center' ? -w / 2 : o.align === 'right' ? -w : 0 }; };
export const text = (g, s, x, y, o) => { font(g, o); g.fillText(s, x, y); };
export const width = (g, s, o) => { font(g, o); return g.measureText(s).width; };
/** a line that rises letter by letter out of its own mask at `t0`, and leaves upward at `t1`. No fades */
export const roll = (g, s, x, y, o, t, t0, t1 = 1e9, { gap = .022, dur = .42, ease = curve.start, out = .26 } = {}) => {
  if (t < t0 || t > t1 + out + s.length * gap * .5) return; const L = lay(g, s, o), H = o.size;
  g.save(); g.beginPath(); g.rect(x + L.x0 - H * .3, y - H * .98, L.w + H * .6, H * 1.26); g.clip();
  L.ch.forEach((c, i) => { const a = ease((t - t0 - i * gap) / dur), b = curve.leave((t - t1 - i * gap * .5) / out); if (a > 0 && b < 1) g.fillText(c, x + L.x0 + L.xs[i], y + H * 1.25 * (1 - a) - H * 1.25 * b); }); g.restore();
};
/** one odometer wheel: `v` is a float digit; draws it and its neighbour under the caller's mask. base 6 for tens of seconds */
export const wheel = (g, v, x, y, o, base = 10) => { font(g, { ...o, align: 'center' }); const d = Math.floor(v), f = v - d, H = o.size * 1.06, m = (n) => ((n % base) + base) % base; g.fillText(m(d), x, y - f * H); if (f > 1e-4) g.fillText(m(d + 1), x, y + (1 - f) * H); };
/** a row of wheels and fixed marks: parts = [4.2, ':', { v: 5.8, base: 6 }, 0]; every digit gets the same width so nothing jitters */
export const wheels = (g, parts, x, y, o) => { font(g, o); const dw = g.measureText('0').width, w = parts.map((p) => typeof p !== 'string' ? dw : g.measureText(p).width), W = w.reduce((a, b) => a + b, 0); let cx = x - (o.align === 'center' ? W / 2 : o.align === 'right' ? W : 0);
  g.save(); g.beginPath(); g.rect(cx - 9, y - o.size * .86, W + 18, o.size * 1.02); g.clip(); parts.forEach((p, i) => { if (typeof p !== 'string') wheel(g, p.v ?? p, cx + w[i] / 2, y, o, p.base); else { font(g, { ...o, align: 'center' }); g.fillText(p, cx + w[i] / 2, y); } cx += w[i]; }); g.restore(); return W; };
/** when each letter of a typed line lands: a human rhythm, slower after spaces */
export const keysOf = (s, t0, cps = 16, seed = 1) => { let t = t0; return [...s].map((c, i, a) => { const k = t; t += (.55 + .9 * hash(seed * 97 + i)) * (a[i] === ' ' ? 1.5 : 1) / cps; return k; }); };
export const typed = (g, s, x, y, o, t, times, { caret = '#D9652B', hold = 1e9 } = {}) => { const L = lay(g, s, o); let n = 0; while (n < times.length && times[n] <= t) n++;
  for (let i = 0; i < n; i++) { const u = clamp((t - times[i]) / .07); g.save(); g.beginPath(); g.rect(x + L.x0 + L.xs[i] - 9, y - o.size, o.size * 1.3, o.size * 1.3); g.clip(); g.fillText(L.ch[i], x + L.x0 + L.xs[i], y + o.size * .5 * (1 - curve.start(u))); g.restore(); }
  if (caret && t < hold) { const last = n ? times[n - 1] : t, on = t - last < .35 ? 1 : .5 + .5 * Math.sign(Math.cos((t - last - .35) * TAU / 1)); g.fillStyle = caret; if (on > .5) g.fillRect(x + L.x0 + (n ? (L.xs[n] ?? L.w) : 0) + o.size * .05, y - o.size * .82, o.size * .075, o.size * 1.02); } };

/* ---------- assets ---------- */
export const fonts = (list) => Promise.all(Object.entries(list).map(async ([family, src]) => { const f = new FontFace(family, `url(${src})`, { weight: '100 900' }); document.fonts.add(await f.load()); }));
export const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('missing image ' + src)); i.src = src; });
/** numbered JPEGs + track.json rendered by plate.py. draw(g, t, W, H) and project([x, y, z], t) → [px, py, depth] */
export class Plate {
  constructor(dir) { this.dir = dir; this.cache = new Map(); }
  async load() { const r = await fetch(`${this.dir}/track.json`); if (r.ok) this.info = await r.json(); else { console.warn(`${this.dir} is not rendered yet: run its plate_*.py`); this.info = { fps: 30, start: 0, end: -1, P: {} }; } return this; }
  frame(t) { return Math.round(clamp(t * this.info.fps, this.info.start, this.info.end)); }
  async ready(t, pad = .02) { if (this.info.end < 0) return; const a = t * this.info.fps; if (a < this.info.start - pad * 30 || a > this.info.end + 1) return; await this.load1(this.frame(t)); await this.load1(Math.min(this.info.end, this.frame(t) + 1)); }      // the next one too: the blur of this film frame can reach into it
  async load1(f) { if (this.cache.has(f)) return; const src = (n) => `${this.dir}/${String(n).padStart(5, '0')}.jpg`; let i = null; try { i = await image(src(f)); } catch { for (let d = 1; d < 400 && !i; d++) if (f - d >= this.info.start) i = await image(src(f - d)).catch(() => null); }   // not rendered yet: show the nearest earlier frame while looking
    this.cache.set(f, i); if (!this.keep && this.cache.size > 12) this.cache.delete(this.cache.keys().next().value); }
  draw(g, t, W, H) { if (this.info.end < 0) { g.fillStyle = '#C9C4BC'; g.fillRect(0, 0, W, H); return; } const i = this.cache.get(this.frame(t)); if (i) { g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, W, H); } }
  project([x, y, z], t, W, H) { const f = clamp(t * this.info.fps, this.info.start, this.info.end), a = Math.floor(f), b = Math.min(this.info.end, a + 1), u = f - a;
    const q = (k) => { const P = this.info.P[k], r = (i) => P[i] * x + P[i + 1] * y + P[i + 2] * z + P[i + 3], w = r(8); return [r(0) / w * W, r(4) / w * H, w]; }; return mix(q(a), q(b), u); }
}
