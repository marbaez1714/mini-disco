// "Blend B": between "Smooth and simple" and "Tabletop sculpt". Smooth splined volumes and a clean silhouette,
// carrying only the details that still read at 8 mm: a modelled face, collar and lapels, belt and buckle,
// pocket flaps, hair in broad locks, boots with welt, heel and cuff, a hand with its own thumb, and a few
// shallow folds where cloth really bunches (inside the elbow, behind the knee, over the belt).
// Layout: kit (reusable modelling helpers), body (head, face, neck, hands, bare limbs), garments.
// Same skeleton, outfit and colour slots as the current figure (see src/wardrobe.js).
import { ball, extrude, loft, mirror, put } from '../src/geo.js';

const { sin, cos, abs, hypot, exp, min, max, sign, PI } = Math;
const TAU = PI * 2, D = PI / 180;

// =================================================================================================
// --- kit -----------------------------------------------------------------------------------------
// =================================================================================================
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { const c = min(1, max(0, t)); return c * c * (3 - 2 * c); };
const pw = (v, p) => sign(v) * abs(v) ** p;
const bump = (x, y, x0, y0, sx, sy) => exp(-(((x - x0) / sx) ** 2) - ((y - y0) / sy) ** 2);
const span = (a, b, count) => Array.from({ length: count + 1 }, (_, i) => lerp(a, b, i / count));
const unit = (v) => { const l = hypot(...v) || 1; return v.map((c) => c / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// --- sections --------------------------------------------------------------------------------------
// A section is a superellipse across the y axis: rx to the side, rz to the front, rb to the back.
// e = 2 is an ellipse, more is boxier. k widens the front and narrows the back. Angle 0 is the front (+z), 90° is +x.
const FIELDS = ['y', 'rx', 'rz', 'rb', 'x', 'z', 'e', 'tilt', 'k'];
const K = (y, rx, rz = rx, o = {}) => ({ x: 0, z: 0, e: 2, tilt: 0, k: 0, rb: rz, ...o, y, rx, rz });
const grow = (s, d) => ({ ...s, rx: s.rx + d, rz: s.rz + d, rb: s.rb + d });
const lift = (s, dy, d = 0) => ({ ...grow(s, d), y: s.y + dy });

function pointOf(s, a) {
  const p = 2 / s.e, c = pw(cos(a), p), w = pw(sin(a), p), pz = c * (c >= 0 ? s.rz : s.rb);
  return [s.x + w * s.rx * (1 + s.k * c), s.y + pz * s.tilt, s.z + pz];
}
function normalOf(s, a) { const p = pointOf(s, a - 1e-3), q = pointOf(s, a + 1e-3); return unit([-(q[2] - p[2]), 0, q[0] - p[0]]); }
/** n even angles, or a list of degrees from the front round to the back, mirrored: detail packed where it is needed. */
const around = (n) => (Array.isArray(n) ? [...n, ...n.slice(1, -1).reverse().map((d) => 360 - d)].map((d) => d * D) : Array.from({ length: n }, (_, i) => (i / n) * TAU));
/** A ring of points round a section. `rel(a, y, p)` pushes each point out along the surface normal: relief, folds. */
function ringOf(s, angles, rel) {
  return angles.map((a) => {
    const p = pointOf(s, a), d = rel ? rel(a, s.y, p) : 0;
    if (!d) return p;
    const n = normalOf(s, a);
    return [p[0] + n[0] * d, p[1], p[2] + n[2] * d];
  });
}
/** Point straight in front of (x, y) on a section, pushed out by d: for laying panels on a body. */
const frontOf = (prof) => (x, y, d = 0) => {
  const s = grow(prof(y), d), f = max(0, 1 - abs((x - s.x) / s.rx) ** s.e) ** (1 / s.e);
  return [x, y, s.z + s.rz * f];
};

/** Catmull-Rom through the keys. A `hard` key keeps its corner; `steps` on a key sets how finely the next span is cut. */
function spline(keys, steps = 3) {
  const out = [], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  let from = 0;
  for (let end = 1; end < keys.length; end++) {
    if (!keys[end].hard && end < keys.length - 1) continue;
    const run = keys.slice(from, end + 1);
    for (let i = 0; i < run.length - 1; i++) {
      const p0 = run[i - 1], p1 = run[i], p2 = run[i + 1], p3 = run[i + 2], m = p1.steps ?? steps;
      for (let s = 0; s < m; s++) {
        const o = {};
        for (const f of FIELDS) o[f] = cr(p0 ? p0[f] : 2 * p1[f] - p2[f], p1[f], p2[f], p3 ? p3[f] : 2 * p2[f] - p1[f], s / m);
        out.push(o);
      }
    }
    from = end;
  }
  out.push({ ...keys.at(-1) });
  return out;
}
/** Read a splined profile at any height (keys rise in y). */
function profile(keys, steps = 6) {
  const secs = spline(keys, steps);
  return (y) => {
    let i = 0;
    while (i < secs.length - 2 && secs[i + 1].y < y) i++;
    const a = secs[i], b = secs[i + 1], t = min(1, max(0, (y - a.y) / (b.y - a.y))), o = {};
    for (const f of FIELDS) o[f] = lerp(a[f], b[f], t);
    return { ...o, y };
  };
}
/** Heights from y0 to y1 every `step`, cut finer round each [centre, half range, step] in `dense` (where a fold sits). */
function ladder(y0, y1, step, dense = []) {
  const ys = [...span(y0, y1, Math.max(1, Math.round((y1 - y0) / step)))];
  for (const [c, h, s] of dense) for (let y = c - h; y <= c + h + 1e-6; y += s) if (y > y0 && y < y1) ys.push(y);
  ys.sort((a, b) => a - b);
  return ys.filter((y, i) => i === 0 || y - ys[i - 1] > 0.2 || i === ys.length - 1);
}
const along = (keys, ys) => { const at = profile(keys); return ys.map(at); };

/**
 * Skin finished sections. cap0 / cap1 round the first / last end over that (signed) height; 0 leaves it flat and crisp.
 * A joint is one surface cut in two. The far half keeps a full ball on its end (`lead` adds a ring so the ball
 * leaves the wall without a shading kink). The near half tucks its end in first, tuck = [scale, drop], so its
 * rim stays crisp and its own ball stays out of sight inside the other one.
 */
function skin(secs, { n = 16, cap0 = 0, cap1 = 0, m = 3, tuck0, tuck1, lead0, lead1, rel } = {}) {
  const A = around(n), shrink = (s, c) => ({ ...s, rx: s.rx * c, rz: s.rz * c, rb: s.rb * c });
  const dome = (s, h, tuck, lead) => {
    const out = [], turns = Array.from({ length: m - 1 }, (_, j) => ((j + 1) / m) * PI / 2);
    if (tuck) { s = { ...shrink(s, tuck[0]), y: s.y + sign(h) * tuck[1] }; out.push(ringOf(s, A)); }
    if (lead) turns.unshift(0.14);
    for (const t of turns) out.push(ringOf({ ...shrink(s, cos(t)), y: s.y + h * sin(t) }, A, tuck ? null : rel));
    out.push([[s.x, s.y + h, s.z]]);
    return out;
  };
  const rings = secs.map((s) => ringOf(s, A, rel));
  if (cap0) rings.unshift(...dome(secs[0], cap0, tuck0, lead0).reverse());
  if (cap1) rings.push(...dome(secs.at(-1), cap1, tuck1, lead1));
  return loft(rings);
}
const solid = (keys, o = {}) => skin(spline(keys, o.steps ?? 2), o);
const blob = (rx, ry, rz, n = 10, m = 3) => skin([K(0, rx, rz)], { n, m, cap0: -ry, cap1: ry });

// --- cloth -----------------------------------------------------------------------------------------
// Relief functions (a, y) -> how far out; add them with `sum`. Kept broad and shallow: one roll, one soft undercut.
const sum = (...fs) => (a, y, p) => fs.reduce((s, f) => s + f(a, y, p), 0);
/** Cross-section of one fold: a soft rise from above, a rounded crest, a short tuck under it. */
const ridge = (t) => (t >= 0 ? exp(-((t / 1.3) ** 2)) : 1.3 * exp(-((t / 0.6) ** 2)) - 0.3 * exp(-((t / 1.6) ** 2)));
/** Folds lying round a limb: {y, h, at: degrees where it is deepest, spread: how fast it fades round, w: width, tx, tz: slant}. */
const rings = (list) => (a, y) => list.reduce((s, f) => {
  const t = (y - f.y - (f.tx ?? 0) * sin(a) - (f.tz ?? 0) * cos(a)) / (f.w ?? 1);
  return s + f.h * ((1 + cos(a - (f.at ?? 0) * D)) / 2) ** (f.spread ?? 2) * ridge(t);
}, 0);
/** Folds running up from a cinch: {at: degrees, h, w: degrees wide, y0: where it starts (deepest), y1: where it has faded}. */
const pleats = (list) => (a, y) => list.reduce((s, f) => {
  const d = ((((a / D - f.at) % 360) + 540) % 360) - 180, fade = y < f.y0 ? ease((y - f.y0 + 0.7) / 0.7) : ease((f.y1 - y) / (f.y1 - f.y0));
  return s + f.h * exp(-((d / f.w) ** 2)) * fade;
}, 0);

// --- free forms ------------------------------------------------------------------------------------
/** An oval section [half width along `side`, half thickness] carried along a path; both ends domed. Fingers, thumbs, locks. */
function sweep(path, sizes, { n = 10, side = [0, 0, 1], e = 2, m = 3 } = {}) {
  const size = (i) => (Array.isArray(sizes[0]) ? sizes[min(i, sizes.length - 1)] : sizes);
  const frames = path.map((p, i) => {
    const t = unit(path[min(i + 1, path.length - 1)].map((c, d) => c - path[max(i - 1, 0)][d]));
    const w = unit(side.map((c, d) => c - t[d] * dot(side, t)));
    return { p, t, w, v: cross(t, w) };
  });
  const ringAt = ({ p, w, v }, [a, b], k = 1, off = 0, t = [0, 0, 0]) => Array.from({ length: n }, (_, i) => {
    const q = (i / n) * TAU, c = pw(cos(q), 2 / e) * a * k, s = pw(sin(q), 2 / e) * b * k;
    return p.map((x, d) => x + w[d] * c + v[d] * s + t[d] * off);
  });
  const dome = (f, sz, dir) => {
    const h = min(...sz), out = [];
    for (let j = 1; j < m; j++) { const q = (j / m) * PI / 2; out.push(ringAt(f, sz, cos(q), h * sin(q) * dir, f.t)); }
    out.push([f.p.map((x, d) => x + f.t[d] * h * dir)]);
    return out;
  };
  const last = frames.length - 1;
  return loft([...dome(frames[0], size(0), -1).reverse(), ...frames.map((f, i) => ringAt(f, size(i))), ...dome(frames[last], size(last), 1)]);
}

/** Smooth curve through points at t = 0..1. */
function curve(pts, t) {
  const n = pts.length - 1, i = min(n - 1, Math.floor(t * n)), f = t * n - i;
  const at = (k) => pts[min(n, max(0, k))], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
}

/** A raised panel lying on a surface: map(u, v) gives the surface, h how proud it stands (number or (u, v) => h), depth how far it is buried. */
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
  return put({ pos, idx }); // put() turns it outward
}

/**
 * A flat band round a body in the tilted plane through A and B (x, y): a strap. `inside(x, y, z)` is what it lies on;
 * `proud` may be a function of the point it lies on, to tuck it under something.
 * Returns its cross-sections in loop order with their centre heights, so it can be cut into pieces for different bones.
 */
function band(A, B, inside, { width, proud, sunk, segs }) {
  const L = hypot(B[0] - A[0], B[1] - A[1]), U = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], N = [-U[1], U[0]];
  const C = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], at = (u, z, s) => [C[0] + U[0] * u + N[0] * s, C[1] + U[1] * u + N[1] * s, z];
  const hits = Array.from({ length: segs }, (_, i) => {
    const f = (i / segs) * TAU, du = cos(f), dz = sin(f), hit = (r) => inside(...at(du * r, dz * r, 0));
    let lo = 0, hi = 0.5;
    while (hit(hi) && hi < 60) { lo = hi; hi += 0.5; }
    for (let k = 0; k < 20; k++) { const mid = (lo + hi) / 2; if (hit(mid)) lo = mid; else hi = mid; }
    return [du * lo, dz * lo];
  });
  return hits.map((h, i) => {
    const p = hits[(i - 1 + segs) % segs], q = hits[(i + 1) % segs];
    let nu = q[1] - p[1], nz = p[0] - q[0];
    const l = hypot(nu, nz) * sign(nu * h[0] + nz * h[1] || 1);
    nu /= l; nz /= l;
    const top = typeof proud === 'function' ? proud(at(h[0], h[1], 0), [U[0] * nu, U[1] * nu, nz], [N[0], N[1], 0]) : proud;
    return { y: at(h[0], h[1], 0)[1], z: h[1], ring: [[-sunk, -width / 2], [top, -width / 2], [top, width / 2], [-sunk, width / 2]].map(([d, s]) => at(h[0] + nu * d, h[1] + nz * d, s)) };
  });
}
/** The run of a band's sections (cyclic) that pass keep({y, z}), as one solid, moved by dy. */
function bandPiece(secs, keep, dy = 0) {
  const n = secs.length, start = secs.findIndex((s, i) => keep(s) && !keep(secs[(i - 1 + n) % n])), out = [];
  for (let k = 0; k < n; k++) { const s = secs[(start + k) % n]; if (!keep(s)) break; out.push(s.ring.map(([x, y, z]) => [x, y + dy, z])); }
  return loft(out);
}

/** Point-in-solid test for a closed mesh (ray along +x, count crossings). */
function contains({ pos, idx }) {
  return (x, y, z) => {
    let n = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const ay = pos[a + 1] - y, az = pos[a + 2] - z, by = pos[b + 1] - y, bz = pos[b + 2] - z, cy = pos[c + 1] - y, cz = pos[c + 2] - z;
      const u = by * cz - bz * cy, v = cy * az - cz * ay, w = ay * bz - az * by;
      if ((u < 0 || v < 0 || w < 0) && (u > 0 || v > 0 || w > 0)) continue;
      const d = u + v + w;
      if (d && (u * pos[a] + v * pos[b] + w * pos[c]) / d > x) n++;
    }
    return n % 2 === 1;
  };
}
/** Outline of a section in x/z, only the part where keep(z), in order round from `a0` (radians). */
const outline = (s, n, keep, a0 = 0) => around(n).map((a) => pointOf(s, a + a0)).filter(([, , z]) => keep(z)).map(([x, , z]) => [x, z]);
/** A flat slab under a footprint from y0 to y1. */
const slabUnder = (pts, y0, y1) => put(extrude(pts.map(([x, z]) => [x, -z]), y1 - y0), [0, (y0 + y1) / 2, 0], [-90, 0, 0]);

const P = (bone, color, geo, extra) => ({ bone, color, geo, type: color === 'skin' || color === 'ink' ? undefined : color.split(':')[0], ...extra });
const both = (bone, color, geo, extra) => [P(bone + 'L', color, geo, extra), P(bone + 'R', color, mirror(geo), extra)];
const twin = (bone, color, geo, extra) => [P(bone, color, geo, extra), P(bone, color, mirror(geo), extra)];

// =================================================================================================
// --- body ----------------------------------------------------------------------------------------
// =================================================================================================
// Head bone sits at the base of the skull: chin near y 1, crown near 18, face to +z.
// A plain head profile, then the face laid on as broad relief: brow, sockets, cheekbones, jaw, chin.
const HEAD = [
  K(1.3, 3.0, 2.8, { z: 3.0, e: 2.4 }),
  K(2.6, 4.4, 4.0, { z: 2.0, e: 2.5 }),
  K(4.4, 5.1, 5.1, { z: 1.0, rb: 5.0, e: 2.2 }),
  K(6.4, 5.6, 5.9, { z: 0.2, rb: 6.4, e: 2.05 }),
  K(8.0, 5.95, 5.95, { rb: 6.9, e: 2.05 }),
  K(9.3, 6.1, 6.05, { rb: 7.15, e: 2.1 }),
  K(10.5, 6.25, 6.55, { rb: 7.3 }),
  K(11.4, 6.3, 6.9, { rb: 7.38 }),
  K(12.4, 6.3, 6.9, { rb: 7.4 }),
  K(14.6, 6.1, 6.6, { rb: 7.2 }),
  K(16.6, 5.1, 5.4, { rb: 6.1 }),
  K(17.8, 3.4, 3.5, { rb: 4.2 }),
];
const headAt = profile(HEAD);
const face = (x, y) => {
  x = abs(x);
  return 0.85 * bump(x, y, 2.1, 11.3, 2.5, 0.75)   // brow over each eye
    - 1.5 * bump(x, y, 2.6, 9.4, 1.45, 0.95)       // eye socket
    + 1.1 * bump(x, y, 4.0, 7.9, 1.3, 0.9)         // cheekbone
    - 0.45 * bump(x, y, 4.6, 5.4, 1.1, 1.0)        // hollow under it
    + 0.6 * bump(x, y, 0, 4.6, 2.2, 1.2)           // mouth barrel
    - 0.75 * bump(x, y, 0, 4.35, 1.6, 0.32)        // mouth
    + 0.35 * bump(x, y, 0, 3.6, 1.2, 0.45)         // lower lip
    + 0.95 * bump(x, y, 0, 2.0, 1.7, 0.8);         // chin
};
const FACE = [0, 7, 14, 21, 28, 36, 45, 55, 66, 80, 98, 122, 150, 180];
const head = skin([1.3, 1.8, 2.3, 2.8, 3.3, 3.8, 4.3, 4.8, 5.4, 6.0, 6.6, 7.2, 7.8, 8.4, 8.9, 9.4, 9.9, 10.4, 10.9, 11.4, 11.9, 12.5, 13.6, 15.0, 16.6, 17.8].map(headAt),
  { n: FACE, cap0: -0.9, cap1: 0.9, rel: (a, y, p) => face(p[0], y) * ease(cos(a) * 1.7 - 0.1) });

// A straight wedge from the brow to the tip, cut off flat underneath, wings at its base.
const nose = solid([
  K(6.2, 1.6, 2.35, { z: 5.6, e: 2.3, tilt: 0.22, steps: 1 }), K(6.9, 1.6, 3.05, { z: 5.6, e: 2.2, tilt: 0.1 }), K(8.3, 1.1, 2.3, { z: 5.6, e: 2.2 }),
  K(9.6, 0.85, 1.75, { z: 5.6 }), K(10.8, 0.85, 1.25, { z: 5.6 }),
], { n: 12, cap1: 0.5, m: 2 });
const ear = put(blob(1.35, 1.9, 1.2, 10), [5.75, 8.4, -0.6], [0, 12, -7]);
// Painted, not printed: they sit low in the sockets.
const eye = put(ball(1, 1), [2.6, 9.35, 4.35], [0, 16, 0], [1.05, 0.55, 0.7]);
const NECK = [K(13, 4.4, 4.5, { z: -0.3 }), K(18, 4.0, 4.1, { z: -0.2, rb: 3.9 }), K(21.5, 3.8, 4.0, { z: -0.1, rb: 3.3 })];
const neck = skin(along(NECK, ladder(13, 21.5, 0.9, [[19.4, 1.6, 0.6]])), { n: 14, cap1: 1.6 });

// Left hand, palm towards the body (-x), thumb forward (+z). The fingers are one curled block; the thumb is its own.
const palm = solid([
  K(-5.0, 1.9, 2.9, { rb: 2.7, e: 2.6, z: 0.1 }), K(-3.6, 2.2, 3.15, { rb: 2.9, e: 2.7, z: 0.1 }), K(-1.8, 2.2, 3.0, { rb: 2.7, e: 2.6 }),
  K(-0.4, 2.0, 2.6, { rb: 2.4, e: 2.3 }), K(0.6, 1.9, 2.2),
], { n: 12, steps: 1, cap0: -1.2, cap1: 1.6 });
const fingers = sweep([[0.2, -3.4, 0.05], [0.4, -5.6, 0.05], [0.0, -7.4, 0.05], [-1.0, -8.3, 0.05], [-2.0, -8.0, 0.05]], [[2.85, 1.4], [2.85, 1.4], [2.75, 1.35], [2.7, 1.3], [2.6, 1.25]], { n: 10, e: 2.6 });
const thumb = sweep([[-0.7, -0.6, 1.4], [-1.1, -2.6, 3.2], [-1.5, -4.6, 3.95], [-1.9, -6.0, 3.7]], [[1.55, 1.45], [1.5, 1.4], [1.4, 1.3], [1.3, 1.2]], { n: 8, side: [1, 0, 0] });

// =================================================================================================
// --- garments ------------------------------------------------------------------------------------
// =================================================================================================
// --- hair: cropped, in a few broad locks ----------------------------------------------------------
// The skull pushed out by a printable step behind a hairline that sweeps from the temple, round the ear,
// down to the nape. Locks swell the step and hang a little lower at their tips; all of it fades out under the cap.
const LOCKS = 8, NAPE = 4.6;
const hairline = (y) => (y < 8 ? lerp(-2.6, -2.0, (y - 4.2) / 3.8) : y < 10.6 ? lerp(-2.0, 0.6, (y - 8) / 2.6) : lerp(0.6, 3.2, min(1, (y - 10.6) / 2.6)));
const lockAt = (a, y) => (0.5 + 0.5 * cos(LOCKS * (a - PI) + 0.15 * (y - 5) * sign(sin(a)))) ** 2 * ease((0.3 - cos(a)) / 0.9);
function hairRing(y, scale = 1, dy = 0) {
  const s = headAt(y), d = hairline(y) - s.z, ah = Math.acos(pw(d / (d >= 0 ? s.rz : s.rb), s.e / 2));
  const fade = 1 - ease((y - 10.5) / 2.5), thick = lerp(0.85, 0.75, ease((y - 10) / 3.5));
  const at = (a, out, tip) => {
    const [x, , z] = pointOf(s, a), r = hypot(x, z - s.z) || 1;
    return [x * (1 + out / r) * scale, y + dy - tip, s.z + (z - s.z) * (1 + out / r) * scale];
  };
  return [...span(-ah, ah, 3).map((a) => at(a, -0.8, 0)),
    ...span(ah, TAU - ah, 26).map((a, i, all) => {
      const edge = min(1, i / 3, (all.length - 1 - i) / 3), l = lockAt(a, y) * edge;
      return at(a, thick + 1.3 * l * fade, y <= NAPE ? 0.9 * l : 0);
    })];
}
const hair = loft([[[0, NAPE - 0.6, -0.6]], hairRing(NAPE, 0.5, -0.8), hairRing(NAPE, 0.87, -0.45), ...ladder(NAPE, 14.2, 1.3).map((y) => hairRing(y))]);

// --- peaked cap -------------------------------------------------------------------------------------
const CAP = { z: 0.2 };
const capCrown = solid([
  K(13.3, 7.8, 8.3, { ...CAP, rb: 8.9, hard: true }), K(15.3, 8.05, 8.55, { ...CAP, rb: 9.15, tilt: 0.02 }),
  K(17.2, 7.95, 8.45, { ...CAP, rb: 8.9, tilt: 0.05 }), K(18.6, 7.0, 7.5, { ...CAP, rb: 7.8, tilt: 0.06, steps: 3 }), K(19.5, 4.6, 5.0, { ...CAP, rb: 5.2, tilt: 0.06 }),
], { n: 24, cap1: 0.45, m: 2 });
const capBand = solid([K(12.8, 8.5, 9.0, { ...CAP, rb: 9.6 }), K(13.1, 8.9, 9.4, { ...CAP, rb: 10.0 }), K(14.4, 9.0, 9.5, { ...CAP, rb: 10.1 }), K(14.9, 8.5, 9.0, { ...CAP, rb: 9.6 })], { n: 24, steps: 1 });
const billOutline = Array.from({ length: 21 }, (_, i) => {
  const a = PI * (1 - i / 20);
  return [7.0 * pw(cos(a), 2 / 2.3), 9.0 * pw(sin(a), 2 / 2.3)];
});
const capBill = put(extrude(billOutline, 2.6, (x) => 0.016 * x * x), [0, 15.2, 3.6], [99, 0, 0]);

// --- jacket ---------------------------------------------------------------------------------------
// One jacket profile from hem to neck, in chest space (world height minus 60), cinched at the belt.
// It is cut at the chest joint into two parts that round off inside each other, so the join is invisible at rest.
const TORSO = [
  K(-14.6, 11.9, 9.0, { rb: 8.9, e: 2.4 }), K(-12.6, 11.4, 8.6, { rb: 8.4, e: 2.4 }), K(-10.2, 10.7, 8.0, { rb: 7.7, z: 0.1, e: 2.45 }),
  K(-7.5, 10.5, 7.8, { rb: 7.5, z: 0.1, e: 2.45 }), K(-4.6, 10.9, 8.0, { rb: 7.7, z: 0.2, e: 2.45 }), K(-1, 11.1, 8.1, { rb: 7.7, z: 0.2, e: 2.45 }),
  K(2, 11.5, 8.4, { rb: 7.8, z: 0.3, e: 2.5 }), K(7, 12.0, 8.35, { rb: 8.0, z: 0.3, e: 2.5 }),
  K(11, 12.2, 8.3, { rb: 8.2, z: 0.2, e: 2.5 }), K(14, 12.1, 7.6, { rb: 8.0, z: -0.1, e: 2.5 }), K(16.2, 11.4, 6.8, { rb: 7.3, z: -0.2, e: 2.5 }),
  K(17.1, 10.0, 6.0, { rb: 6.5, z: -0.3, e: 2.4, tilt: 0.05 }), K(17.7, 7.8, 5.2, { rb: 5.5, z: -0.3, e: 2.3, tilt: 0.14 }),
];
const torsoAt = profile(TORSO), torsoFront = frontOf(torsoAt), SPINE = 9.5, HEM = -14.6, TOP = 17.7, NT = 28;
const BELT = [-9.2, -5.8];
const chest = skin([...span(0, 11, 5), 12.5, 14, 15.2, 16.1, 16.7, 17.2, TOP].map(torsoAt), { n: NT, cap0: -6, tuck0: [0.85, 0.5], cap1: 0.4, m: 3 });
// Below the joint: cloth bloused over the belt in a soft roll and a few folds at the sides and back.
const blouse = sum(
  rings([{ y: BELT[1] + 0.55, h: 0.9, spread: 0, w: 0.9 }]),
  pleats([90, 140, 180, 220, 270].map((at) => ({ at, h: 1.0, w: 11, y0: BELT[1] + 0.3, y1: -1.2 }))),
);
const waist = skin(ladder(HEM, 0, 1.8, [[BELT[1] + 1, 1.4, 0.45]]).map((y) => lift(torsoAt(y), SPINE)), { n: NT, cap1: 6, lead1: true, m: 3, rel: blouse });
const belt = skin([[-9.35, 0.3], [-9.2, 1.0], [-9.0, 1.35], [-6.0, 1.35], [-5.8, 1.0], [-5.65, 0.3]].map(([y, d]) => lift(torsoAt(y), SPINE, d)), { n: NT });
const buckle = plate((u, v) => { const q = torsoFront(lerp(-2.4, 2.4, u), lerp(-8.85, -6.15, v), 1.35); return [q[0], q[1] + SPINE, q[2]]; },
  { nu: 4, nv: 4, eu: 0.12, ev: 0.14, h: (u, v) => (abs(u - 0.5) < 0.24 && abs(v - 0.5) < 0.24 ? 0.25 : 1.4), depth: 2.4 });

// A turned-down collar whose points lie on the chest as short lapels.
const collar = (() => {
  const T = [[2.6, 14.8, 7.0], [2.4, 17.4, 2.9], [3.6, 18.6, 0], [2.6, 18.8, -3.0], [0, 18.9, -3.5]];
  const B = [[5.2, 10.8, 9.0], [7.4, 13.9, 6.0], [7.6, 16.0, 0.6], [6.4, 15.5, -5.9], [0, 14.6, -8.1]];
  return plate((u, v) => {
    const s = 1 - abs(u - 0.5) * 2, k = u < 0.5 ? 1 : -1, t = curve(T, s), b = curve(B, s), q = t.map((c, i) => lerp(c, b[i], v)), m = sin(v * PI) * 0.7;
    return [q[0] * k * (1 + m * 0.07), q[1] + m, q[2] + m * (q[2] > 0 ? 0.6 : -0.6)];
  }, { nu: 16, nv: 3, eu: 0.02, ev: 0.1, h: 1.3, depth: 2.2, from: [0, 12, 0] });
})();
const pocketFlap = plate((u, v) => torsoFront(lerp(4.4, 9.8, u), lerp(5.5 - 1.3 * (1 - abs(u - 0.5) * 2), 8.6, v)), { nu: 6, nv: 2, h: 1.45, ev: 0.16 });

// Sleeves: one surface cut at the elbow, a soft fold each side of the crease on the inside.
const NL = 18, TUCK = [0.92, 0.12];
const ARM = [K(-15, 4.0), K(-9, 4.15), K(-3.5, 4.45, 4.5), K(0, 4.4)];
const sleeve = skin(along(ARM, ladder(-15, 0, 3.2, [[-11.8, 1.6, 0.8]])), { n: NL, cap0: -4, tuck0: TUCK, cap1: 4.4, m: 3, rel: rings([{ y: -11.8, h: 1.25, at: 0, spread: 2.5, w: 1.1, tz: 0.5 }]) });
const FORE = [K(-12.6, 3.65), K(-7, 3.8), K(0, 4.0)];
const foreSleeve = skin(along(FORE, ladder(-12.6, 0, 3.2, [[-3.0, 1.6, 0.8]])), { n: NL, cap1: 4, lead1: true, m: 3, rel: rings([{ y: -3.0, h: 1.2, at: 0, spread: 2.5, w: 1.1, tz: -0.4 }]) });
const cuff = solid([K(-13.1, 4.35), K(-12.8, 4.9), K(-10.2, 4.9), K(-9.9, 4.35)], { n: NL, steps: 1 });

// --- trousers ---------------------------------------------------------------------------------------
const pelvis = solid([
  K(-7, 8.0, 6.5, { rb: 7.2, e: 2.3 }), K(-3.5, 10.9, 7.2, { rb: 8.0, e: 2.3 }), K(-1, 11.2, 7.3, { rb: 7.9, e: 2.3 }),
  K(2, 10.4, 7.1, { rb: 7.4, e: 2.3 }), K(5.5, 9.3, 6.6, { rb: 6.6, e: 2.3 }), K(8, 8.6, 6.2, { e: 2.3 }),
], { n: 20, cap0: -2.4, cap1: 1.5 });
const THIGH = [K(-20, 4.7, 4.8), K(-12, 5.0, 5.2), K(-5, 5.4, 5.8), K(0, 5.5, 5.9)];
const thigh = skin(along(THIGH, ladder(-20, 0, 3.6, [[-16.2, 1.6, 0.8]])), { n: 18, cap0: -4.7, tuck0: TUCK, cap1: 5.5, m: 3, rel: rings([{ y: -16.2, h: 1.1, at: 180, spread: 2, w: 1.2 }]) });
// Tucked into the boot, a little fuller just above it.
const TROUSER = [K(-13.0, 4.3, 4.4), K(-11.8, 4.9, 5.0), K(-10.6, 5.1, 5.2), K(-8, 4.65, 4.8, { z: -0.1 }), K(-4, 4.6, 4.8, { z: -0.2 }), K(0, 4.7, 4.8)];
const trouser = skin(along(TROUSER, ladder(-13, 0, 3.0, [[-3.2, 1.6, 0.8]])), { n: 18, cap1: 4.7, lead1: true, m: 3, rel: rings([{ y: -3.2, h: 1.15, at: 180, spread: 2, w: 1.2 }]) });

// --- work boots -------------------------------------------------------------------------------------
const bootShaft = solid([K(-19.0, 3.3, 3.5), K(-16.5, 3.75, 3.95), K(-13.8, 4.6, 4.8)], { n: NL, steps: 1, cap0: -3.0 });
const bootCuff = solid([K(-14.0, 4.9, 5.1), K(-13.6, 5.95, 6.15), K(-11.6, 5.95, 6.15), K(-11.2, 5.3, 5.5)], { n: NL, steps: 1 });
const FOOT = { z: 1.5, e: 2.5, k: 0.1 };
const upper = solid([
  K(-3.0, 3.95, 8.6, { ...FOOT, rb: 6.6, hard: true, steps: 1 }), K(-1.6, 3.95, 8.6, { ...FOOT, rb: 6.6 }),
  K(-0.4, 3.9, 7.5, { ...FOOT, z: 1.3, rb: 6.0, k: 0.07 }), K(0.6, 3.8, 5.5, { z: 0.6, rb: 5.0, e: 2.3 }),
  K(1.8, 3.55, 4.2, { z: 0.1, rb: 4.0, e: 2.1 }), K(3, 3.2, 3.5),
], { n: 18, cap1: 2 });
const welt = solid([
  K(-3.55, 4.5, 9.1, { ...FOOT, rb: 7.1 }), K(-3.3, 5.15, 9.8, { ...FOOT, rb: 7.8 }), K(-2.35, 5.15, 9.8, { ...FOOT, rb: 7.8 }), K(-2.05, 4.4, 9.0, { ...FOOT, rb: 7.0 }),
], { n: 20, steps: 1 });
// Heel and tread under the welt, with a gap under the arch.
const TREAD = K(0, 4.7, 9.3, { ...FOOT, rb: 7.3 });
const heel = slabUnder(outline(TREAD, 32, (z) => z < -1.0), -5, -3.3);
const tread = slabUnder(outline(TREAD, 32, (z) => z > 2.9, -PI), -5, -3.3);

// --- satchel ----------------------------------------------------------------------------------------
// On the left hip: a soft pillow under a crisp flap with a tab, hung from a strap over the right shoulder.
const BAG = [14.4, -1.2, -1.0], BAG_TURN = [0, -6, 5], NB = 20;
const POUCH = { x: -1.2, e: 3.6 };
const bag = put(solid([
  K(-5, 3.1, 5.2, { ...POUCH, e: 3 }), K(-4.4, 3.8, 5.85, { ...POUCH, e: 3.4, steps: 1 }), K(-3.2, 4.0, 6.0, { ...POUCH, steps: 1 }),
  K(3.2, 4.0, 6.0, { ...POUCH, steps: 1 }), K(4.4, 3.8, 5.85, { ...POUCH, e: 3.4 }), K(5, 3.1, 5.2, { ...POUCH, e: 3 }),
], { n: NB }), BAG, BAG_TURN);
const flap = put(solid([
  K(0.3, 3.9, 7.0, { x: 0.2, e: 3.6, hard: true, steps: 1 }), K(3.8, 3.9, 7.0, { x: 0.2, e: 3.6 }), K(5, 3.6, 6.7, { x: 0.2, e: 3.4 }), K(5.7, 2.9, 6.0, { x: 0.2, e: 3 }),
], { n: NB }), BAG, BAG_TURN);
const tab = put(solid([K(-1.4, 1.5, 1.5, { x: 3.9, e: 3 }), K(4.6, 1.5, 1.5, { x: 3.9, e: 3 })], { n: 12, steps: 1, cap0: -0.6, m: 2 }), BAG, BAG_TURN);

// The strap lies on the jacket, over the belt and under the collar; it is cut at the chest joint so each half follows its bone.
const inJacket = (x, y, z) => {
  if (y < HEM || y > TOP) return false;
  const over = y > BELT[0] - 0.4 && y < BELT[1] + 0.4 ? 1.4 : 0;
  const s = grow(torsoAt(min(y, TOP)), over), dz = z - s.z;
  return abs((x - s.x) / s.rx) ** s.e + abs(dz / (dz >= 0 ? s.rz : s.rb)) ** s.e < 1;
};
const underCollar = contains(collar), TUCKED = -0.3;
const STRAP = [[-8.1, 17.3], [12.4, -8.8]];
const strapLoop = band(...STRAP, inJacket, { width: 3.2, sunk: 2.2, segs: 64,
  // Where the collar lies over it, the strap slips right under the cloth and out of sight.
  proud: (p, n, w) => (p[1] > 9 && [-1, 0, 1].some((s) => [0.4, 0.8].some((d) => underCollar(p[0] + n[0] * d + w[0] * s, p[1] + n[1] * d + w[1] * s, p[2] + n[2] * d))) ? TUCKED : 1.3) });
// The two ends on the spine bone are a hair slimmer, so where they overlap the chest piece they stay inside it.
const strapEnds = band(...STRAP, inJacket, { width: 3.0, proud: 1.2, sunk: 2.2, segs: 64 });
const strapChest = bandPiece(strapLoop, (s) => s.y > -4.5);
const strapFront = bandPiece(strapEnds, (s) => s.y < -2.5 && s.z > 0, SPINE), strapBack = bandPiece(strapEnds, (s) => s.y < -2.5 && s.z <= 0, SPINE);

export default {
  name: 'Blend B', crease: 36,
  // Limbs keep clear of the satchel (bone, from, to, radius), as the wardrobe's satchel asks.
  clear: [['spine', [14.4, -1.2, -5.5], [14.4, -1.2, 3.5], 6.4]],
  parts: [
    P('head', 'skin', head), P('head', 'skin', nose), ...twin('head', 'skin', ear), ...twin('head', 'ink', eye, { eye: true }),
    P('head', 'hair', hair), P('head', 'hat', capCrown), P('head', 'hat:accent', capBand), P('head', 'hat:accent', capBill),
    P('chest', 'skin', neck), P('chest', 'top', chest), P('spine', 'top', waist), P('chest', 'top:accent', collar), ...twin('chest', 'top', pocketFlap),
    P('spine', 'bottom:accent', belt), P('spine', 'bottom:accent', buckle),
    ...both('arm', 'top', sleeve), ...both('fore', 'top', foreSleeve), ...both('fore', 'top:accent', cuff),
    ...both('hand', 'skin', palm), ...both('hand', 'skin', fingers), ...both('hand', 'skin', thumb),
    P('hips', 'bottom', pelvis), ...both('thigh', 'bottom', thigh), ...both('shin', 'bottom', trouser),
    ...both('shin', 'shoes', bootShaft), ...both('shin', 'shoes', bootCuff),
    ...both('foot', 'shoes', upper), ...both('foot', 'shoes:accent', welt), ...both('foot', 'shoes:accent', heel), ...both('foot', 'shoes:accent', tread),
    P('spine', 'extra', bag), P('spine', 'extra:accent', flap), P('spine', 'extra', tab),
    P('chest', 'extra:accent', strapChest), P('spine', 'extra:accent', strapFront), P('spine', 'extra:accent', strapBack),
  ],
};
