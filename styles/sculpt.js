// "Tabletop sculpt": a heroic wargaming miniature. Realistic build, a few details cut deep so a wash finds them.
// Cloth is modelled with mesh rows or columns that run along each fold, so the creases stay crisp on few triangles.
import { ball, extrude, loft, mirror, put, tube } from '../src/geo.js';

const { sin, cos, abs, hypot, PI, min, max } = Math;
const D = PI / 180, TAU = PI * 2;
const P = (bone, color, geo, extra) => ({ bone, color, geo, ...extra });
const both = (bone, color, geo, extra) => [P(bone + 'L', color, geo, extra), P(bone + 'R', color, mirror(geo), extra)];
const twin = (bone, color, geo, extra) => [P(bone, color, geo, extra), P(bone, color, mirror(geo), extra)];
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };
const bump = (x, y, x0, y0, sx, sy) => Math.exp(-(((x - x0) / sx) ** 2) - ((y - y0) / sy) ** 2);

/** Smooth curve through points at t = 0..1. */
function spline(pts, t) {
  const n = pts.length - 1, i = min(n - 1, Math.floor(t * n)), f = t * n - i;
  const at = (k) => pts[min(n, max(0, k))], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
}

/** A body form. Keys are [y, half width, depth in front, depth behind], lowest first; `p` above 2 squares it off. */
function form(keys, p = 2) {
  const at = (y) => {
    let i = 0;
    while (i < keys.length - 2 && y > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1], h = b[0] - a[0], t = min(1, max(0, (y - a[0]) / h));
    const slope = (k, j) => { const q = keys[max(0, j - 1)], r = keys[min(keys.length - 1, j + 1)]; return ((r[k] - q[k]) / (r[0] - q[0])) * h; };
    return [1, 2, 3].map((k) => (2 * t ** 3 - 3 * t * t + 1) * a[k] + (t ** 3 - 2 * t * t + t) * slope(k, i) + (3 * t * t - 2 * t ** 3) * b[k] + (t ** 3 - t * t) * slope(k, i + 1));
  };
  /** Point at angle a (0 = front, + = figure's left), pushed out by `off`. */
  const pt = (a, y, off = 0) => {
    const [rx, zf, zb] = at(y), s = sin(a), c = cos(a), rz = c > 0 ? zf : zb;
    const r = 1 / ((abs(s) / rx) ** p + (abs(c) / rz) ** p) ** (1 / p), nx = s / rx, nz = c / rz, l = hypot(nx, nz);
    return [s * r + (nx / l) * off, y, c * r + (nz / l) * off];
  };
  /** Point straight in front of (x, y). */
  const front = (x, y, off = 0) => { const [rx, zf] = at(y); return [x, y, zf * max(0, 1 - (abs(x) / rx) ** p) ** (1 / p) + off]; };
  return { at, pt, front };
}

/** A raised panel lying on a surface: map(u, v) gives the surface, h how proud it stands, depth how far it is buried. */
function plate(map, { nu = 4, nv = 4, h = 1.3, depth = 2.4, eu = 0.1, ev = 0.1, from = [0, null, 0] } = {}) {
  const steps = (n, e) => [0, ...Array.from({ length: n + 1 }, (_, i) => e + ((1 - 2 * e) * i) / n), 1];
  const U = steps(nu, eu), V = steps(nv, ev), pos = [], idx = [], w = V.length, e = 1e-3;
  const normal = (u, v) => {
    const g = (a, b) => map(min(1, max(0, a)), min(1, max(0, b)));
    const a = g(u - e, v), b = g(u + e, v), c = g(u, v - e), d = g(u, v + e), o = map(u, v);
    const s = b.map((q, i) => q - a[i]), t = d.map((q, i) => q - c[i]);
    const n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], l = hypot(...n) || 1;
    const out = n.reduce((q, k, i) => q + k * (o[i] - (from[i] ?? o[i])), 0) < 0 ? -1 : 1;
    return n.map((k) => (k / l) * out);
  };
  for (const top of [1, 0]) U.forEach((u, i) => V.forEach((v, j) => {
    const edge = i === 0 || j === 0 || i === U.length - 1 || j === V.length - 1, q = map(u, v), n = normal(u, v);
    const H = typeof h === 'function' ? h(u, v) : h, d = top ? (edge ? H * 0.62 : H) : -depth;
    pos.push(...q.map((c, k) => c + n[k] * d));
  }));
  const N = U.length * w, quad = (a, b, c, d) => idx.push(a, b, c, a, c, d);
  for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < w - 1; j++) {
    const a = i * w + j, b = a + w;
    quad(a, b, b + 1, a + 1); quad(N + a, N + a + 1, N + b + 1, N + b);
  }
  for (let i = 0; i < U.length - 1; i++) { const a = i * w, b = a + w, c = a + w - 1, d = c + w; quad(a, N + a, N + b, b); quad(c, d, N + d, N + c); }
  for (let j = 0; j < w - 1; j++) { const c = (U.length - 1) * w + j; quad(j, j + 1, N + j + 1, N + j); quad(c, N + c, N + c + 1, c + 1); }
  const g = { pos, idx };
  return put(g); // put() turns it outward
}

// --- cloth ------------------------------------------------------------------------------------------------
/**
 * A trouser leg or sleeve with ball ends. Folds run round it: {y, h: height, at: angle where deepest,
 * spread: how fast it fades round the limb, tx, tz: slant}. Each one rolls over and is cut in sharply beneath.
 */
function sleeve(shape, { top, bottom, folds = [], n = 20, low = 0.1, end }) {
  const rows = [];
  for (const q of [28, 52, 74]) rows.push({ y: top * cos(q * D), flat: sin(q * D) });
  const cloth = [];
  for (const f of folds) {
    const amp = (a) => f.h * mix(low, 1, ((1 + cos(a - (f.at ?? 0) * D)) / 2) ** (f.spread ?? 1.5));
    for (const [dy, k] of [[1.7, 0.1], [0.75, 0.82], [-0.15, 1], [-0.95, -0.25]]) cloth.push({ y: f.y + dy * (f.w ?? 1), tx: f.tx ?? 0, tz: f.tz ?? 0, off: (a) => amp(a) * k });
  }
  const last = end ? end[0][0] : bottom, all = [{ y: 0 }, ...cloth, { y: last }];
  all.forEach((r, i) => {
    const q = all[i - 1];
    if (q && q.y - r.y > 2.4) {
      const m = Math.round((q.y - r.y) / 1.9);
      for (let k = 1; k < m; k++) { const t = k / m; rows.push({ y: mix(q.y, r.y, t), tx: mix(q.tx ?? 0, r.tx ?? 0, t), tz: mix(q.tz ?? 0, r.tz ?? 0, t) }); }
    }
    rows.push(r);
  });
  if (end) for (const [y, off] of end.slice(1)) rows.push({ y, off: () => off });
  else { const R = shape.at(bottom)[0]; for (const q of [74, 52, 28]) rows.push({ y: bottom - R * cos(q * D), flat: sin(q * D), from: bottom }); }
  return loft([[[0, top, 0]], ...rows.map((r) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU, y = r.y + (r.tx ?? 0) * sin(a) + (r.tz ?? 0) * cos(a);
    if (r.flat) { const q = shape.pt(a, r.from ?? 0); return [q[0] * r.flat, r.y, q[2] * r.flat]; }
    const q = shape.pt(a, y, r.off?.(a) ?? 0);
    return q;
  })), ...(end ? [] : [[[0, bottom - shape.at(bottom)[0], 0]]])]);
}

/** Body cloth. Folds run up and down it: {a: angle, lean: degrees per unit height, h, from, to, w}; deepest at `from`. */
function drape(shape, rows, folds, step = 10) {
  const F = folds.map((f) => ({ w: 12, lean: 0, ...f })).sort((p, q) => p.a - q.a), cols = [];
  F.forEach((f) => { for (const [k, o] of [[-1, -0.3], [-0.35, 0.9], [0.2, 1], [0.75, -0.3]]) cols.push({ a: f.a + k * f.w, lean: f.lean, f, o }); });
  const full = [];
  cols.forEach((c, i) => {
    full.push(c);
    const d = cols[i + 1] ?? { ...cols[0], a: cols[0].a + 360 }, gap = d.a - c.a, m = Math.ceil(gap / step);
    if (gap > step * 1.3) for (let k = 1; k < m; k++) full.push({ a: mix(c.a, d.a, k / m), lean: mix(c.lean, d.lean, k / m) });
  });
  const y0 = rows[0].ref ?? rows[0].y;
  return loft(rows.map((r) => (r.tip ? [[0, r.y, 0]] : full.map((c) => {
    const env = c.f ? ease((c.f.to - r.y) / (c.f.to - c.f.from)) * c.f.h * c.o : 0;
    return shape.pt((c.a + c.lean * 8 * Math.tanh((r.y - y0) / 8)) * D, r.ref ?? r.y, env * (r.fade ?? 1) + (r.off ?? 0));
  }).map((q) => [q[0], r.y, q[2]]))));
}
const range = (a, b, n) => Array.from({ length: n }, (_, i) => ({ y: mix(a, b, i / (n - 1)) }));

// --- head ----------------------------------------------------------------------------------------------------
const skull = form([[0.5, 2.5, 5.7, 1.6], [1.3, 3.6, 6.5, 2.6], [3, 4.7, 6.5, 4.2], [5.4, 5.5, 6.5, 6], [8.4, 6, 6.6, 7], [11, 6.3, 7, 7.3], [14, 6.2, 6.6, 7.2], [17, 4.4, 4.8, 5.2]], 2.35);
const relief = (x, y) => {
  x = abs(x);
  return 1.1 * bump(x, y, 1.8, 11.5, 3.6, 1.05)   // brow
    - 1.7 * bump(x, y, 2.75, 9.3, 1.7, 1.15)      // eye socket
    + 1.15 * bump(x, y, 4.1, 7.1, 1.5, 1.2)       // cheekbone
    - 0.9 * bump(x, y, 3.9, 4.3, 1.3, 1.5)        // hollow under it
    + 0.5 * bump(x, y, 0, 4.9, 2, 0.7)           // upper lip
    - 1.05 * bump(x, y, 0, 3.95, 2.3, 0.45)       // mouth
    + 0.55 * bump(x, y, 0, 3.1, 1.6, 0.6)          // lower lip
    - 0.55 * bump(x, y, 0, 2.35, 2, 0.4)
    + 1.35 * bump(x, y, 0, 1.3, 1.9, 0.85);        // chin
};
const FACE = [0, 5, 10, 15, 20, 25, 31, 37, 44, 52, 61, 72, 86, 102, 120, 140, 160];
const faceAngles = [...FACE, 180, ...FACE.slice(1).reverse().map((a) => 360 - a)];
const head = loft([...[0.5, 1, 1.6, 2.1, 2.5, 3.05, 3.5, 3.95, 4.4, 4.9, 5.6, 6.3, 7, 7.7, 8.4, 9, 9.6, 10.2, 10.8, 11.4, 12.2, 13.4, 15.2, 17].map((y) => faceAngles.map((d) => {
  const q = skull.pt(d * D, y), w = ease(cos(d * D) * 1.6);
  return [q[0], y, q[2] + relief(q[0], y) * w];
})), [[0, 18.2, 0]]]);
const nose = loft([[10.6, 0.9, 6.9, 7.5], [9.2, 0.95, 6.4, 7.8], [7.4, 1.3, 6.6, 8.8], [6.3, 1.8, 6.7, 9.4], [5.4, 1.6, 6.6, 8.8]].map(([y, w, z0, z1]) =>
  [[-w * 1.15, y, z0 - 2.4], [-w * 1.15, y, z0], [-w * 0.45, y, z1], [w * 0.45, y, z1], [w * 1.15, y, z0], [w * 1.15, y, z0 - 2.4]].reverse()));
const ear = put(ball(1, 2), [6.5, 8.3, -0.6], [0, 18, -6], [1.5, 2.2, 1.6]);
const scalp = form([[3.6, 5, 2, 6.2], [5.5, 6, 3, 7.4], [9, 7, 3.6, 8.5], [13, 7.2, 5, 8.7], [15.5, 6.2, 5, 7.6]], 2.2);
const hair = drape(scalp, [{ y: 3.7, off: -1.6, ref: 3.7 }, { y: 3.9 }, ...range(5, 14.5, 7)],
  [...[62, 82, 102, 122, 142, 162, 182, 202, 222, 242, 262, 282, 298]].map((a, i) => ({ a, h: 0.95, from: -12, to: 22, w: 8, lean: i < 6.5 ? 0.8 : -0.8 })), 14);

const crownForm = form([[13.4, 7.5, 8, 8.5], [14.8, 7.9, 8.2, 9], [16.6, 8.1, 8.4, 9.3], [18.6, 6.9, 7, 8], [19.9, 4.2, 4.4, 5], [20.4, 2, 2.2, 2.4]], 2.15);
const crown = drape(crownForm, [{ y: 14, off: -1 }, { y: 14.6, off: -0.1, fade: 0 }, { y: 15.3, fade: 0.35 }, { y: 16.1, fade: 0.8 }, { y: 16.9, fade: 1.1 }, { y: 17.7, fade: 1.3 }, { y: 18.5 }, { y: 19.3 }, { y: 19.9 }, { y: 20.3 }, { y: 20.5, tip: true }],
  [25, 80, 130, 180, 230, 280, 335].map((a) => ({ a, h: 1.1, from: 13, to: 19.6, w: 10, lean: a < 180 ? 1.2 : -1.2 })), 12);
const bandForm = form([[12.2, 7.4, 8, 8.5], [15.4, 7.5, 8, 8.7]], 2.15);
const hatband = loft([[12.1, -0.9], [12.3, 0.2], [12.9, 0.6], [14.9, 0.6], [15.3, 0]].map(([y, o]) => Array.from({ length: 36 }, (_, i) => bandForm.pt(i * 10 * D, y === 12.1 ? 12.2 : y, o))));
/** Bill: a thick crescent, arched from side to side and dipping forward. */
const bill = (() => {
  const rows = [[0, 1.5], [0.55, 1.5], [0.86, 1.35], [1, 0.75]], n = 14, ringAt = (u) => {
    const a = mix(-62, 62, u) * D, reach = 4.9 * cos((u - 0.5) * PI) ** 0.55;
    const point = (v, up) => { const q = bandForm.pt(a, 13, -2.2 + v * (reach + 2.2)), drop = 0.24 * v * reach + 0.024 * q[0] ** 2; return [q[0], 14 - drop + up, q[2]]; };
    return [...rows.map(([v, t]) => point(v, t)), ...[...rows].reverse().map(([v, t]) => point(v, -t))];
  };
  return loft(Array.from({ length: n + 1 }, (_, i) => ringAt(mix(0.02, 0.98, i / n))));
})();

// --- jacket ------------------------------------------------------------------------------------------------------
// Chest bone space; the spine bone is 9.5 lower.
const body = form([[-6.4, 8.6, 6.6, 6.4], [-4.4, 10, 7.8, 7.5], [0, 10.4, 8.1, 7.8], [5, 11.2, 8.8, 8.3], [10, 11.6, 8.6, 8.4], [13, 12, 7.6, 7.8], [15, 11.5, 6.4, 6.9], [16.8, 9, 5.3, 6], [18.4, 5.2, 4.4, 4.8]], 2.45);
const chest = drape(body, [{ y: -6.6, ref: -6.4, off: -1.6, fade: 0.4 }, { y: -6.2, ref: -6.2 }, { y: -5.3 }, { y: -4.2 }, { y: -2.8 }, { y: -1.2 }, ...range(0.6, 12.6, 8), { y: 13.8 }, { y: 14.8 }, { y: 15.8 }, { y: 16.8 }, { y: 17.7 }, { y: 18.4 }], [
  { a: 27, h: 1.2, from: -5, to: 2.5, lean: 0.8, w: 10 }, { a: 50, h: 1.5, from: -5, to: 4, lean: 1.2, w: 10 }, { a: 78, h: 1.7, from: -5, to: 9, lean: 0.4 }, { a: 106, h: 1.5, from: -5, to: 7, lean: -0.8 },
  { a: 134, h: 1.6, from: -5, to: 10, lean: -1.6 }, { a: 163, h: 1.4, from: -5, to: 5, lean: -0.8 },
  { a: 193, h: 1.5, from: -5, to: 7, lean: 0.4 }, { a: 224, h: 1.7, from: -5, to: 11, lean: 1.6 },
  { a: 254, h: 1.5, from: -5, to: 7, lean: 0.8 }, { a: 282, h: 1.7, from: -5, to: 9, lean: -0.4 }, { a: 310, h: 1.5, from: -5, to: 4, lean: -1.2 }, { a: 333, h: 1.2, from: -5, to: 2.5, lean: -0.8, w: 10 },
], 9);
// Spine bone space: what shows when the body bends, then the skirt below the belt.
const trunk = form([[0, 8.7, 6.7, 6.6], [4, 8.9, 6.8, 6.7], [11, 9.6, 7.2, 6.9]], 2.45);
const core = drape(trunk, [{ y: -2 , ref: 0 }, { y: 0 }, { y: 2 }, { y: 4 }, { y: 6 }, { y: 8 }, { y: 10 }, { y: 11.4, ref: 11, off: -2.5 }], [90, 135, 180, 225, 270].map((a) => ({ a, h: 1.1, from: 0, to: 30 })), 12);
const skirtForm = form([[-8.2, 11.6, 9.5, 9.6], [-5, 11, 8.8, 9], [-1, 9.8, 7.5, 7.6], [2, 8.7, 6.6, 6.6]], 2.35);
const skirt = drape(skirtForm, [{ y: -5.6, ref: -8.2, off: -3.4, fade: 0.5 }, { y: -8, ref: -8.2, off: -1.9, fade: 0.8 }, { y: -8.2, off: -0.5 }, { y: -7.6, off: 0.1 }, { y: -6.2 }, { y: -4.4 }, { y: -2.6 }, { y: -1 }, { y: 0.4 }, { y: 2 }],
  [[30, 1], [62, 1.4], [98, 1.4], [132, 1.5], [166, 1.2], [203, 1.3], [236, 1.5], [268, 1.4], [300, 1.4], [331, 1]].map(([a, h]) => ({ a, h, from: -9, to: 3, w: 12 })), 9);
const beltForm = form([[0, 9, 7.2, 7], [5, 9, 7.2, 7]], 2.4);
const belt = loft([[0.7, 0], [1, 1], [3.6, 1], [3.9, 0]].map(([y, o]) => Array.from({ length: 40 }, (_, i) => beltForm.pt(i * 9 * D, y, o))));
const buckle = plate((u, v) => beltForm.front(mix(-2.9, 2.9, u), mix(0, 4.6, v), 0.9), { nu: 4, nv: 4, eu: 0.12, ev: 0.14, h: (u, v) => (abs(u - 0.5) < 0.24 && abs(v - 0.5) < 0.24 ? 0.3 : 1.5) });

const patch = (f, x0, x1, y0, y1, h, o) => plate((u, v) => f.front(mix(x0, x1, u), mix(y0, y1, v)), { h, ...o });
const placket = patch(body, -1.2, 2, -5.6, 14.2, 1.2, { nu: 1, nv: 12, eu: 0.16, ev: 0.02 });
const pocket = patch(body, 3.9, 9.3, 0.6, 6.6, 1.2);
const flap = plate((u, v) => body.front(mix(3.5, 9.7, u), mix(5.5 - 1.2 * (1 - abs(u - 0.5) * 2), 8.3, v)), { nu: 6, nv: 2, h: 2.3, ev: 0.14 });
const button = (f, x, y, proud) => put(ball(1, 1), f.front(x, y, proud), [0, 0, 0], [1.1, 1.1, 1]);
const collar = (() => {
  const T = [[1.1, 15.2, 6.6], [4.4, 17.9, 4.4], [5.7, 19.4, 0.2], [4.3, 20.1, -4], [0, 20.3, -5.7]];
  const B = [[4.8, 10.9, 9], [7.9, 13.9, 6], [8.7, 16.2, 0.6], [6.6, 15.5, -5.8], [0, 14.6, -8]];
  return plate((u, v) => {
    const s = 1 - abs(u - 0.5) * 2, k = u < 0.5 ? 1 : -1, t = spline(T, s), b = spline(B, s), q = t.map((c, i) => mix(c, b[i], v)), m = sin(v * PI) * 0.7;
    return [q[0] * k * (1 + m * 0.07), q[1] + m, q[2] + m * (q[2] > 0 ? 0.6 : -0.6)];
  }, { nu: 22, nv: 4, eu: 0.02, ev: 0.1, h: 1, depth: 2.2, from: [0, 12, 0] });
})();
const yoke = plate((u, v) => body.pt(mix(112, 248, u) * D, mix(9.6 - 1.6 * (1 - abs(u - 0.5) * 2), 15, v)), { nu: 14, nv: 3, eu: 0.02, h: 1.25, depth: 2.6 });
const skirtPocket = plate((u, v) => skirtForm.pt(mix(34, 66, u) * D, mix(-5.6, -1, v)), { nu: 5, nv: 2, h: 1.7, depth: 3 });
const skirtEdge = patch(skirtForm, -1.2, 2, -8.1, 1.4, 1.3, { nu: 1, nv: 5, eu: 0.16, ev: 0.04 });

// --- limbs --------------------------------------------------------------------------------------------------------
const upperArm = form([[-15, 4.35, 4.45, 4.5], [-8, 4.1, 4.3, 4.3], [-4, 4.5, 4.8, 4.8], [0, 4.1, 4.6, 4.6]]);
const lowerArm = form([[-13.5, 3.6, 3.6, 3.6], [-8, 3.8, 3.8, 3.8], [-3, 4.3, 4.3, 4.4], [0, 4, 4, 4.1]]);
const arm = sleeve(upperArm, { top: 3, bottom: -15, low: 0, folds: [
  { y: -7, h: 1.1, at: 60, spread: 2.6, tz: 2.4, tx: -0.6 }, { y: -12, h: 1.5, at: 0, spread: 1.4, tz: -1.1, tx: 0.8 }] });
const fore = sleeve(lowerArm, { top: 4, bottom: -11.5, low: 0, folds: [
  { y: -3, h: 1.5, at: 15, spread: 1.4, tz: 0.9, tx: 0.7 }, { y: -6.9, h: 1.2, at: 110, spread: 1.8, tz: 1.1, tx: -0.8, w: 0.9 }], end: [[-9.2], [-9.8, 0], [-11, -0.6]] });
const cuffForm = form([[-13, 4.1, 4.2, 4.2], [-8, 4.4, 4.5, 4.5]]);
const cuff = loft([[-12.9, -1.5], [-13.1, -0.6], [-12.7, 0.3], [-9.8, 0.5], [-9.1, 0.1], [-9, -1]].map(([y, o]) => Array.from({ length: 20 }, (_, i) => cuffForm.pt(i * 18 * D, y, o))));

const thighForm = form([[-20, 4.9, 5.2, 5], [-12, 4.8, 5.1, 5.1], [-4, 5.4, 6, 6.2], [0, 5.3, 6.1, 6.4]], 2.1);
const shinForm = form([[-14, 4.5, 4.5, 4.8], [-9, 4.4, 4.2, 5.1], [-4, 4.5, 4.6, 5.2], [0, 4.5, 4.6, 4.6]], 2.1);
const thigh = sleeve(thighForm, { top: 5.3, bottom: -20, n: 22, low: 0, folds: [
  { y: -6.6, h: 1.1, at: -50, spread: 2.4, tx: 2.4, tz: 1 }, { y: -13, h: 1.2, at: 70, spread: 2.6, tx: -1.8, tz: 1.4 }, { y: -17.6, h: 1.3, at: 170, spread: 1, tx: 0.4, tz: 0.9 }] });
const shin = sleeve(shinForm, { top: 4.5, n: 22, low: 0.1, folds: [
  { y: -3.3, h: 1.4, at: 180, spread: 1.2, tz: -1, tx: 0.5 }, { y: -9.2, h: 1.3, at: -35, spread: 1.2, tx: 1.2, tz: -0.5 }, { y: -12.5, h: 1.4, at: 70, spread: 0.6, tx: -0.6, tz: 0.5 }],
  end: [[-14.1], [-14.6, -0.9], [-14.8, -2]] });

// --- boots ---------------------------------------------------------------------------------------------------------
const PRINT = [[0, -5.6], [2.6, -5], [3.4, -2.4], [3.3, 1], [4.3, 5], [3.7, 8.4], [0.4, 10.3], [-2.8, 9], [-3.8, 5.4], [-3.1, 1], [-3.2, -2.4], [-2.6, -5], [0, -5.6]];
const outline = (n, grow = 0) => Array.from({ length: n }, (_, i) => {
  const [x, z] = spline(PRINT, i / n), r = hypot(x, z - 2);
  return [x * (1 + grow / r), z + ((z - 2) * grow) / r];
});
const layer = (n, rows) => loft(rows.map(([y, grow]) => outline(n, grow).map(([x, z]) => [x, y, z])));
const welt = layer(32, [[-3.9, -0.2], [-3.6, 0.1], [-2.5, 0.1], [-2.1, -0.3]]);
const tread = (keep, y0, y1) => { const q = outline(48, -0.25).filter(([, z]) => keep(z)); return put(extrude(q.map(([x, z]) => [x, -z]), y1 - y0), [0, (y0 + y1) / 2, 0], [-90, 0, 0]); };
const upper = (() => {
  const base = outline(28, -1.1), keys = [[-3, 1, 1, 1], [-1.6, 1.03, 0.99, 1], [-0.5, 1.03, 0.91, 0.98], [0.5, 1.04, 0.76, 0.96], [1.5, 1.1, 0.6, 0.94], [2.6, 1.16, 0.5, 0.92], [3.6, 0.9, 0.38, 0.72], [4.2, 0.45, 0.2, 0.4]];
  return loft([...keys.map(([y, sx, f, b]) => base.map(([x, z]) => [x * mix(sx, sx * 0.97, ease(z / 9)), y, z * (z > 0 ? f : b)])), [[0, 4.4, 0]]]);
})();
const lace = (y, z, w = 2.1) => tube([[-w, y - 0.1, z - 1.2], [-w * 0.6, y, z], [w * 0.6, y, z], [w, y - 0.1, z - 1.2]], 0.95, 6);
const shaftForm = form([[-19, 4, 4.3, 4.4], [-13, 4.3, 4.4, 4.7]], 2.1);
const boot = loft([...[[-22.6, 0.45], [-21.4, 0.75], [-20.2, 0.94]].map(([y, k]) => Array.from({ length: 20 }, (_, i) => { const q = shaftForm.pt(i * 18 * D, -19); return [q[0] * k, y, q[2] * k]; })),
  ...[[-18.6, 0], [-17.7, 0.1], [-16.2, 0], [-15.9, 1], [-14.6, 1.2], [-13.2, 0.9], [-12.4, -0.6]].map(([y, o]) => Array.from({ length: 20 }, (_, i) => shaftForm.pt(i * 18 * D, y, o)))]);

// --- hands ----------------------------------------------------------------------------------------------------------
// Left hand, palm towards the body (-x), thumb forward. Fingers half curled, so nothing is thin.
const palm = loft([[2, 1.9, 2, 0], [0.4, 2.4, 2.6, 0], [-1.4, 2.6, 3.2, 0.1], [-3.4, 2.6, 3.6, 0.1], [-5, 2.3, 3.5, 0], [-6, 1.5, 2.8, 0]].map(([y, rx, rz, z]) =>
  Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * TAU, q = 1 / ((abs(sin(a)) / rx) ** 2.6 + (abs(cos(a)) / rz) ** 2.6) ** (1 / 2.6); return [sin(a) * q + 0.2, y, cos(a) * q + z]; })));
const finger = (z, len) => tube([[1, -2.6, z * 0.9], [1.5, -4.2, z], [0.9, -6.4 - len, z], [-1, -7.7 - len, z * 0.95], [-2.5, -6.5 - len, z * 0.9], [-2.6, -5, z * 0.85]], [1.1, 1.35, 1.3, 1.3, 1.2, 0.8], 7);
const thumb = tube([[-0.4, 0, 1.6], [-0.8, -1.8, 3.5], [-1.3, -4.2, 4.5], [-1.9, -6.2, 4.1], [-2.1, -7, 3.7]], [1.3, 1.6, 1.45, 1.25, 0.6], 8);

// --- satchel ---------------------------------------------------------------------------------------------------------
// Built facing +z, then turned to sit on the left hip.
const bagForm = form([[-6, 6, 2.6, 2.6], [-4.6, 6.8, 3.3, 3], [0, 6.6, 3.1, 3], [4, 6.2, 2.6, 2.8], [5, 5.8, 2.2, 2.4]], 4.5);
const bag = loft([[-6.2, -1], [-5.9, -0.2], [-4.6, 0], [-2, 0], [1, 0], [3.6, 0], [4.7, -0.1], [5.1, -0.9]].map(([y, o]) => Array.from({ length: 28 }, (_, i) => bagForm.pt(i * (360 / 28) * D, min(5, max(-6, y)), o)).map((q) => [q[0], y, q[2]])));
const FLAP = [[0, 4.4, -3.2], [0, 5.5, -1.6], [0, 5.6, 1], [0, 4.4, 2.9], [0, 1.8, 3.3], [0, -1.6, 3.5]];
const bagFlap = plate((u, v) => { const x = mix(-1, 1, u), q = spline(FLAP, v * (1 - 0.1 * x ** 4)); return [x * 7, q[1], q[2] - 0.5 * x ** 4]; }, { nu: 8, nv: 10, eu: 0.06, ev: 0.05, h: 1.3, depth: 1.6, from: [0, 0, -0.5] });
const bagStrap = plate((u, v) => [mix(-1.2, 1.2, u), mix(-5, 3.8, v), 4.4 - 0.5 * ease((-v + 0.3) / 0.3)], { nu: 1, nv: 5, eu: 0.15, ev: 0.06, h: 1, depth: 2, from: [0, 0, 0] });
const bagBuckle = plate((u, v) => [mix(-2.1, 2.1, u), mix(-3.6, 0, v), 5], { nu: 4, nv: 4, h: (u, v) => (abs(u - 0.5) < 0.22 && abs(v - 0.5) < 0.22 ? 0.2 : 1.4), depth: 2, from: [0, 0, 0] });
const sling = (g) => put(g, [12.6, -7, -4], [0, 80, 3]);

/** Flat strap lying on the jacket, from the bag over the right shoulder and back. */
const strap = (() => {
  const line = [], side = (k) => (t) => {
    const x = mix(11.2, -6.6, t), y = mix(-9.4, 15.7, t ** 0.93), [rx, zf, zb] = body.at(max(-4, y)), p = 2.45;
    const z = (k > 0 ? zf : zb) * max(0.02, 1 - min(1, abs(x) / (rx + 0.4)) ** p) ** (1 / p);
    return [x, y, k * (z + mix(1.7, 0.6, ease(t * 2)))];
  };
  const N = 12, F = 0.16; // the loop leaves the body at the hip and drops to the bag
  line.push([12.6, -13, 0.4], [12.2, -10.6, 1.6], [11.4, -8, 3.6]);
  for (let i = 0; i <= N; i++) line.push(side(1)(mix(F, 1, i / N)));
  line.push([-7, 17, 3.2], [-7.1, 17.5, 0], [-7, 17, -3.2]);
  for (let i = N; i >= 0; i--) line.push(side(-1)(mix(F, 1, i / N)));
  line.push([11.4, -8, -6], [12.2, -10.6, -7.6], [12.6, -13, -8.2]);
  // Taut webbing bridges hollows.
  let L = line;
  for (let k = 0; k < 2; k++) L = L.map((q, i) => (i && i < L.length - 1 ? q.map((c, d) => (d === 2 && abs(q[2]) > abs((L[i - 1][2] + L[i + 1][2]) / 2) ? c : (L[i - 1][d] + 2 * c + L[i + 1][d]) / 4)) : q));
  const unit = (v) => { const l = hypot(...v) || 1; return v.map((c) => c / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const ACROSS = unit([0.82, 0.58, 0]); // the strap loop lies in one slanted plane; its width runs across that plane
  return loft(L.map((q, i) => {
    const t = unit(L[min(L.length - 1, i + 1)].map((c, d) => c - L[max(0, i - 1)][d]));
    const w = unit(ACROSS.map((c, d) => c - t[d] * ACROSS.reduce((s, a, k) => s + a * t[k], 0))), n = cross(t, w);
    const mid = [1, 5, 0], s = n.reduce((a, c, d) => a + c * (q[d] - mid[d]), 0) < 0 ? -1 : 1;
    return [[-1.9, -2], [-1.9, 0.5], [-1.4, 1], [1.4, 1], [1.9, 0.5], [1.9, -2]].map(([a, b]) => q.map((c, d) => c + w[d] * a * s + n[d] * b * s));
  }));
})();

const pelvisForm = form([[-7.4, 3.5, 3.6, 3.8], [-5, 7.6, 5.8, 6.2], [-2, 9.6, 6.8, 7.2], [2, 9.8, 7, 7.2], [5.4, 9, 6.6, 6.6]], 2.2);
const pelvis = loft([-7.4, -6.2, -5, -3.4, -1.6, 0.6, 3, 5.4].map((y) => Array.from({ length: 28 }, (_, i) => pelvisForm.pt((i / 28) * TAU, y))));
const neck = form([[12, 4.2, 4, 4.4], [22, 4, 3.9, 4.2]]);

export default {
  name: 'Tabletop sculpt', crease: 32,
  parts: [
    P('head', 'skin', head), P('head', 'skin', nose), ...twin('head', 'skin', ear),
    ...twin('head', 'ink', put(ball(1, 1), [2.65, 9.2, 5.3], [0, 14, 0], [1.05, 0.5, 0.9]), { eye: true }),
    P('head', 'hair', hair), P('head', 'hat', crown), P('head', 'hat:accent', hatband), P('head', 'hat:accent', bill),
    P('chest', 'skin', loft([12, 15, 18, 22].map((y) => Array.from({ length: 18 }, (_, i) => neck.pt(i * 20 * D, y))))),
    P('chest', 'top', chest), P('chest', 'top', placket), ...twin('chest', 'top', pocket), ...twin('chest', 'top', flap),
    ...[-2.6, 3.2, 9].map((y) => P('chest', 'top:accent', button(body, 0.4, y, 1.2))),
    P('chest', 'top', yoke), P('chest', 'top:accent', collar),
    P('spine', 'top', core), P('spine', 'top', skirt), P('spine', 'top', skirtEdge), P('spine', 'top', mirror(skirtPocket)),
    P('spine', 'bottom:accent', belt), P('spine', 'bottom:accent', buckle),
    ...both('arm', 'top', arm), ...both('fore', 'top', fore), ...both('fore', 'top:accent', cuff),
    ...both('hand', 'skin', palm), ...both('hand', 'skin', thumb), ...[[-2.7, -0.6], [-0.9, 0], [0.9, 0.1], [2.7, -0.3]].flatMap(([z, l]) => both('hand', 'skin', finger(z, l))),
    P('hips', 'bottom', pelvis), ...both('thigh', 'bottom', thigh), ...both('shin', 'bottom', shin),
    ...both('shin', 'shoes', boot), ...both('shin', 'shoes:accent', lace(-17.6, 4.5, 2)),
    ...both('foot', 'shoes', upper), ...both('foot', 'shoes:accent', welt), ...both('foot', 'shoes:accent', tread((z) => z < -1.2, -5, -3.2)), ...both('foot', 'shoes:accent', tread((z) => z > 1.8, -5, -3.2)),
    ...both('foot', 'shoes:accent', lace(0.6, 6.3)), ...both('foot', 'shoes:accent', lace(2.3, 4.7)),
    P('spine', 'extra', sling(bag)), P('spine', 'extra', sling(bagFlap)), P('spine', 'extra:accent', sling(bagStrap)), P('spine', 'extra:accent', sling(bagBuckle)),
    P('chest', 'extra:accent', strap),
  ],
};
