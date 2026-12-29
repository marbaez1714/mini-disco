// "Blend A": halfway between "Smooth and simple" and "Tabletop sculpt". Soft splined volumes and clean
// silhouettes, plus the few details that still read at 8 mm: a face, a collar, a belt and buckle, pocket
// flaps, locks of hair, a boot with a sole and a cuff, a thumb, and a fold or two where cloth really bunches.
//
// Layout: 1 kit, 2 body, 3 garments. Everything is built from sections (K) through a spline, so a new
// garment is a list of keys plus, at most, a relief function, a hoop or a plate laid on its surface.
//
// Rules that keep it from clipping (test/clip.mjs):
//  - a joint is one surface cut in two: the far half ends in a full ball on the pivot, the near half in a
//    smaller dome that stays inside that ball however far the joint bends. Both halves share a ring at the joint;
//  - whatever is worn over something else is on the same bone as what it covers, with at least 0.4 to spare;
//  - nothing hangs below the belt from the upper body: the jacket stops at the waist, where the body bends,
//    and its foot is a ball on that joint. A longer coat needs skirts that follow the thighs (`wrap`);
//  - forearms, hands and gear stay inside the capsules the rig keeps apart (src/rig.js, and `clear` below);
//  - a detail that would cut the cloth under it into patches (placket, buckle) is relief in that cloth's own mesh,
//    with mesh columns on its edges; a part that is half covered has a mesh row or column on the edge of its cover.
import { extrude, loft, mirror, put } from '../src/geo.js';

const { sin, cos, abs, hypot, exp, sign, min, max, round, PI } = Math;
const TAU = PI * 2, D = PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const ease = (t) => { const c = clamp(t); return c * c * (3 - 2 * c); };
const pw = (v, p) => sign(v) * abs(v) ** p;
const bump = (x, y, x0, y0, sx, sy) => exp(-(((x - x0) / sx) ** 2) - ((y - y0) / sy) ** 2);

// =================================================================================================
// 1. KIT
// =================================================================================================
// A section is a superellipse across the y axis: rx to the side, rz to the front, rb to the back.
// e = 2 is an ellipse, more is boxier. k widens the front and narrows the back. Angle 0 faces front (+z).
const FIELDS = ['y', 'rx', 'rz', 'rb', 'x', 'z', 'e', 'tilt', 'k'];
const K = (y, rx, rz = rx, o = {}) => ({ x: 0, z: 0, e: 2, tilt: 0, k: 0, rb: rz, ...o, y, rx, rz });

/** Point of a section at angle a, pushed `off` out along the section's own normal. */
function pointOf(s, a, off = 0) {
  const p = 2 / s.e, cs = cos(a), sn = sin(a), c = pw(cs, p), w = pw(sn, p), rz = c >= 0 ? s.rz : s.rb, pz = c * rz;
  const q = [s.x + w * s.rx * (1 + s.k * c), s.y + pz * s.tilt, s.z + pz];
  if (off) { const nx = pw(sn, 2 - p) / s.rx, nz = pw(cs, 2 - p) / rz, l = hypot(nx, nz) || 1; q[0] += (nx / l) * off; q[2] += (nz / l) * off; }
  return q;
}
const turn = (n) => Array.from({ length: n }, (_, i) => (i / n) * TAU);
/** A ring of points on a section. `off(a, s)` is relief: how far each point stands out. */
const ringOf = (s, angles, off) => angles.map((a) => pointOf(s, a, off ? off(a, s) : 0));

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

/**
 * Skin finished sections into a solid. cap0 / cap1 round the first / last end over that (signed) height; 0 leaves it
 * flat and crisp. For joints: the far half gets a full ball (cap = its radius, `lead` adds a ring so the ball leaves
 * the wall without a shading kink); the near half tucks in first, tuck = [scale, drop], and gets a lower dome.
 * `angles` (a list, or a function of the section) replaces the even ring of n points; `off(a, s)` adds relief.
 */
function skin(secs, { n = 16, angles, off, cap0 = 0, cap1 = 0, m = 3, tuck0, tuck1, lead0, lead1 } = {}) {
  const even = turn(n), A = (s) => (typeof angles === 'function' ? angles(s) : angles ?? even), shrink = (s, c) => ({ ...s, rx: s.rx * c, rz: s.rz * c, rb: s.rb * c });
  const dome = (end, h, tuck, lead) => {
    const k = tuck ? min(m, 2) : m, out = [], turns = Array.from({ length: k - 1 }, (_, j) => ((j + 1) / k) * PI / 2), fixed = A(end); // a tucked dome is never seen
    let s = end;
    if (tuck) { s = { ...shrink(s, tuck[0]), y: s.y + sign(h) * tuck[1] }; out.push(ringOf(s, fixed)); }
    if (lead) turns.unshift(0.14);
    for (const t of turns) out.push(ringOf({ ...shrink(s, cos(t)), y: s.y + h * sin(t) }, fixed, off && !tuck ? (a) => off(a, end) * cos(t) : null));
    out.push([[s.x, s.y + h, s.z]]);
    return out;
  };
  const rings = secs.map((s) => ringOf(s, A(s), off));
  if (cap0) rings.unshift(...dome(secs[0], cap0, tuck0, lead0).reverse());
  if (cap1) rings.push(...dome(secs.at(-1), cap1, tuck1, lead1));
  return loft(rings);
}
const solid = (keys, o = {}) => skin(spline(keys, o.steps ?? 2), o);
const blob = (rx, ry, rz, n = 10, m = 3) => skin([K(0, rx, rz)], { n, m, cap0: -ry, cap1: ry });

/** Read a splined profile at any height (keys rise in y). */
function profile(keys, steps = 6) {
  const secs = spline(keys, steps);
  return (y) => {
    let i = 0;
    while (i < secs.length - 2 && secs[i + 1].y < y) i++;
    const a = secs[i], b = secs[i + 1], t = clamp((y - a.y) / (b.y - a.y)), o = {};
    for (const f of FIELDS) o[f] = lerp(a[f], b[f], t);
    return { ...o, y };
  };
}
const span = (y0, y1, count) => Array.from({ length: count + 1 }, (_, i) => lerp(y0, y1, i / count));
/** Heights from y0 to y1 about `step` apart, closer inside each [from, to, step] of `fine` (where folds are). */
function levels(y0, y1, step, fine = []) {
  const ys = span(y0, y1, max(1, round(abs(y1 - y0) / step))).filter((y) => y === y0 || y === y1 || !fine.some(([a, b]) => y > a - 0.3 && y < b + 0.3));
  for (const [a, b, st] of fine) ys.push(...span(a, b, max(1, round((b - a) / st))));
  return [...new Set(ys.map((y) => round(y * 1e3) / 1e3))].sort((p, q) => p - q);
}
const lift = (s, dy, grow = 0) => ({ ...s, y: s.y + dy, rx: s.rx + grow, rz: s.rz + grow, rb: s.rb + grow });

/** Angle at which a section passes x, on its front. */
const angleAt = (s, x) => Math.asin(pw(clamp((x - s.x) / s.rx, -1, 1), s.e / 2));
/** Points on a profile: by angle, or straight in front of / behind x. `off(a, s)` is the relief the solid was skinned with. */
function surface(at, off) {
  const pt = (a, y, out = 0) => { const s = at(y); return pointOf(s, a, out + (off ? off(a, s) : 0)); };
  return { at, pt, front: (x, y, out = 0) => pt(angleAt(at(y), x), y, out), back: (x, y, out = 0) => pt(PI - angleAt(at(y), x), y, out) };
}
/** Is (x, z) inside the section? `grow` is a number, or the relief off(a, s) the solid was skinned with. */
function inSection(s, x, z, grow = 0) {
  const dz = z - s.z, rz = dz >= 0 ? s.rz : s.rb;
  const g = typeof grow === 'function' ? grow(Math.atan2(pw((x - s.x) / s.rx, s.e / 2), pw(dz / rz, s.e / 2)), s) : grow;
  return abs((x - s.x) / (s.rx + g)) ** s.e + abs(dz / (rz + g)) ** s.e < 1;
}
/**
 * An even ring of n angles whose front few are swapped for points at exactly +-x for each x in `xs`, on every section.
 * That puts mesh columns on the edges of something raised down the front: a placket, a buckle.
 */
const seamed = (n, xs, { drop = 1, mid = false } = {}) => (s) => {
  const a = xs.map((x) => angleAt(s, x));
  return [...(mid ? [0] : []), ...a, ...turn(n).slice(drop, n - drop + 1), ...a.map((v) => TAU - v).reverse()];
};

/** A band round a profile: rows of [y, how far out]. `boss(x, row)` raises part of its front. Belts, cuffs, hat bands. */
const hoop = (at, rows, { n = 24, angles, boss } = {}) => loft(rows.map(([y, out], j) => {
  const s = at(y);
  return ringOf(s, angles ? angles(s) : turn(n), boss ? (a) => out + (cos(a) > 0 ? boss(pointOf(s, a)[0], j) : 0) : () => out);
}));

/**
 * Cloth folds as relief for skin(): each {y, h: height, at: degrees round the limb where it is deepest,
 * spread: how fast it fades round the limb, w: half thickness, slant}.
 * Beside a joint, put one about 2.3 from it on each half: clear of the joint line while the limb is nearly straight,
 * and swallowed whole by the bend from about 70 degrees on. A crease that cuts across a fold looks torn.
 */
const rolls = (folds) => (a, s) => folds.reduce((sum, f) => {
  const d = a - (f.at ?? 0) * D, t = (s.y - f.y - (f.slant ?? 0) * sin(d)) / (f.w ?? 0.9);
  return sum + f.h * exp(-t * t) * ((1 + cos(d)) / 2) ** (f.spread ?? 1.5);
}, 0);

/** A raised panel lying on a surface: map(u, v) gives the surface, h how proud it stands, depth how far it is buried. */
function plate(map, { nu = 4, nv = 4, h = 1.3, depth = 2.4, eu = 0.1, ev = 0.1, from = [0, null, 0] } = {}) {
  const steps = (n, e) => [0, ...Array.from({ length: n + 1 }, (_, i) => e + ((1 - 2 * e) * i) / n), 1];
  const U = steps(nu, eu), V = steps(nv, ev), pos = [], idx = [], w = V.length, e = 1e-3;
  const normal = (u, v) => {
    const g = (a, b) => map(clamp(a), clamp(b));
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
 * A flat strap round a body, in the tilted plane through A and B (x, y). `inside(x, y, z)` says what is body.
 * Returns its cross-sections in order, starting at the B end, each {y, ring}; loft a run of them to get a length of strap.
 */
function sash(inside, A, B, { width = 3.2, proud = 1.3, sunk = 2.2, segs = 44 } = {}) {
  const L = hypot(B[0] - A[0], B[1] - A[1]), U = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], N = [-U[1], U[0]];
  const C = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], at = (u, z, s) => [C[0] + U[0] * u + N[0] * s, C[1] + U[1] * u + N[1] * s, z];
  // Each edge of the strap finds the body for itself, so the strap lies flat on a slope.
  const edge = (s) => {
    const hits = Array.from({ length: segs }, (_, i) => {
      const f = (i / segs) * TAU, du = cos(f), dz = sin(f), isIn = (r) => inside(...at(du * r, dz * r, s));
      let lo = 0, hi = 0.5;
      while (isIn(hi) && hi < 60) { lo = hi; hi += 0.5; }
      for (let k = 0; k < 20; k++) { const mid = (lo + hi) / 2; if (isIn(mid)) lo = mid; else hi = mid; }
      return [du * lo, dz * lo];
    });
    return hits.map((h, i) => {
      const p = hits[(i - 1 + segs) % segs], q = hits[(i + 1) % segs];
      let nu = q[1] - p[1], nz = p[0] - q[0];
      const l = hypot(nu, nz) * sign(nu * h[0] + nz * h[1] || 1);
      return [h, [nu / l, nz / l]];
    });
  };
  // Two faces across the top, and sides split at the body's surface: every face is then wholly in view or wholly
  // buried, so a strap that runs half under a collar or a bag still shows as one unbroken strip.
  const lo = edge(-width / 2), mid = edge(0), hi = edge(width / 2), on = ([q, v], d, s) => at(q[0] + v[0] * d, q[1] + v[1] * d, s);
  return mid.map((c, i) => ({ y: C[1] + U[1] * c[0][0], ring: [
    on(lo[i], -sunk, -width / 2), on(lo[i], 0.05, -width / 2), on(lo[i], proud, -width / 2), on(c, proud, 0), on(hi[i], proud, width / 2), on(hi[i], 0.05, width / 2), on(hi[i], -sunk, width / 2)] }));
}

const P = (bone, color, geo, extra) => ({ bone, color, geo, type: color === 'skin' || color === 'ink' ? undefined : color.split(':')[0], ...extra });
/** Same piece on both sides; authored for the figure's left (+x). */
const both = (bone, color, geo, extra) => [P(bone + 'L', color, geo, extra), P(bone + 'R', color, mirror(geo), extra)];
/** Two copies on one centred bone. */
const twin = (bone, color, geo, extra) => [P(bone, color, geo, extra), P(bone, color, mirror(geo), extra)];

/**
 * A limb is two halves, each running down -y from its own bone, keys lowest first. The upper one ends in a tucked
 * dome at the joint below and a ball at the joint above; the lower one starts with the ball the joint turns on.
 * Give both the same n and the same section at the joint. `fine` lists [from, to, step] where folds need more rows.
 */
const NEAR = { tuck: [0.9, 0.1], dome: 0.82 };
function upperLimb(keys, { n = 18, folds, fine, step = 2.6 }) {
  const at = profile(keys), y0 = keys[0].y, r0 = keys[0].rx, r1 = keys.at(-1).rx;
  return skin(levels(y0, 0, step, fine).map(at), { n, off: folds && rolls(folds), cap0: -r0 * NEAR.dome, tuck0: NEAR.tuck, cap1: r1, m: 4 });
}
function lowerLimb(keys, { n = 18, folds, fine, step = 2.6, cap0 = 0 }) {
  const at = profile(keys), y0 = keys[0].y;
  return skin(levels(y0, 0, step, fine).map(at), { n, off: folds && rolls(folds), cap0, cap1: keys.at(-1).rx, lead1: true, m: 4 });
}

// =================================================================================================
// 2. BODY
// =================================================================================================
// --- head: the head bone sits at the base of the skull; chin near y 1, crown near 18, face to +z ---
const HEAD = [
  K(1.2, 2.9, 2.5, { z: 3.2, e: 2.25 }),
  K(2.6, 4.0, 3.8, { z: 2.3, rb: 5.2, e: 2.3 }),
  K(4.4, 4.9, 5.0, { z: 1.2, rb: 5.6, e: 2.3 }),
  K(6.4, 5.5, 6.0, { z: 0.3, rb: 6.5, e: 2.2 }),
  K(8.4, 5.9, 6.3, { rb: 7.0, e: 2.1 }),
  K(10.4, 6.15, 6.7, { rb: 7.3 }),
  K(12.2, 6.3, 6.9, { rb: 7.4 }),
  K(14.6, 6.1, 6.5, { rb: 7.2 }),
  K(16.6, 5.1, 5.4, { rb: 6.1 }),
  K(17.8, 3.4, 3.5, { rb: 4.2 }),
];
const headAt = profile(HEAD);
/** The face, as relief on the front of the skull: x across, y up. Few features, each a full printable step. */
const features = (x, y) => {
  x = abs(x);
  return 1.2 * bump(x, y, 1.6, 11.4, 3.8, 1.05)    // brow
    - 1.45 * bump(x, y, 2.8, 9.6, 1.8, 1.1)        // eye socket
    + 0.9 * bump(x, y, 4.1, 7.4, 1.6, 1.4)         // cheekbone
    - 0.45 * bump(x, y, 3.4, 4.6, 1.5, 1.4)        // hollow of the cheek, which draws the jaw
    + 0.5 * bump(x, y, 0, 5.0, 1.9, 0.9)           // upper lip
    - 0.7 * bump(x, y, 0, 3.95, 1.6, 0.45)         // mouth
    + 0.7 * bump(x, y, 0, 2.3, 1.9, 1.0);          // chin
};
const faceOff = (a, s) => features(pointOf(s, a)[0], s.y) * ease(cos(a) * 1.6);
const FACE_A = [0, 6, 12, 18, 24, 31, 38, 46, 56, 68, 84, 104, 128, 154];
const FACE_Y = [1.2, 1.8, 2.4, 3.0, 3.5, 3.95, 4.4, 4.9, 5.5, 6.2, 7.0, 7.8, 8.5, 9.1, 9.7, 10.3, 10.9, 11.5, 12.2, 13.4, 15.4, 17.3];
const head = skin(FACE_Y.map(headAt), { angles: [...FACE_A, 180, ...FACE_A.slice(1).reverse().map((a) => 360 - a)].map((a) => a * D), off: faceOff, cap0: -0.9, cap1: 0.9 });
const face = surface(headAt, faceOff);

// A straight wedge from brow to tip, cut off flat underneath.
const NOSE_Z = face.front(0, 6.8)[2] - 0.5;
const nose = solid([
  K(6.0, 1.3, 2.5, { z: NOSE_Z, e: 2.2, tilt: 0.16, steps: 1 }), K(6.6, 1.5, 2.95, { z: NOSE_Z, e: 2.2, tilt: 0.1 }), K(8.1, 1.15, 2.45, { z: NOSE_Z, e: 2.2 }),
  K(9.6, 0.9, 2.0, { z: NOSE_Z }), K(10.9, 0.8, 1.6, { z: NOSE_Z }),
], { n: 10, cap1: 0.5, m: 2 });
const ear = put(blob(1.3, 2.0, 1.15, 10), [5.8, 8.5, -0.5], [0, 0, -7]);
// On screen only: a dark fleck sunk in each socket. It adds nothing to the print.
const EYE = [2.8, 9.55];
const eye = put(blob(0.95, 0.5, 0.7, 8, 2), [EYE[0], EYE[1], face.front(...EYE)[2] - 0.3], [0, 14, 0]);

// The neck stops inside the skull, clear of the hair, so a nodding head never uncovers its end.
const neck = solid([K(13, 4.3, 4.4, { z: -0.3 }), K(18, 4.0, 4.1, { z: -0.3, steps: 2 }), K(20.2, 3.9, 3.9, { z: -0.4, steps: 2 }), K(21.3, 3.1, 3.1)], { n: 14, steps: 1, cap1: 1.1 });

// --- hand: left hand, palm to the body (-x), thumb forward; a mitten with the fingers curling in ---
const palm = solid([
  K(-8.0, 1.5, 2.2, { e: 2.5, x: -0.9 }), K(-6.9, 1.9, 2.7, { e: 2.7, x: -0.7 }), K(-5.2, 2.1, 3.0, { rb: 2.9, e: 2.8, x: -0.35 }), K(-3.4, 2.2, 3.1, { rb: 2.9, e: 2.7, x: -0.1 }),
  K(-2.0, 2.2, 2.9, { rb: 2.8, e: 2.5 }), K(-0.8, 2.2, 2.7, { rb: 2.6, e: 2.2 }), K(0.3, 2.2, 2.5),
], { n: 12, steps: 1, cap0: -0.8, cap1: 1.5 });
const thumb = solid([
  K(-5.5, 1.0, 1.1, { z: 3.7, x: -0.75 }), K(-4.3, 1.4, 1.4, { z: 3.75, x: -0.6 }), K(-2.7, 1.5, 1.5, { z: 3.2, x: -0.35 }), K(-1.1, 1.4, 1.4, { z: 2.2, x: -0.1 }),
], { n: 8, steps: 1, cap0: -0.9, cap1: 0.9, m: 2 });
const hands = [...both('hand', 'skin', palm), ...both('hand', 'skin', thumb)];

// --- bare limbs, for outfits that leave them showing (shirt sleeves, shorts, no shoes) ---
const ARM = 15, FORE = 13.5, THIGH = 20, SHIN = 19;
export const bare = {
  arm: both('arm', 'skin', upperLimb([K(-ARM, 3.0), K(-9, 3.4), K(-3.5, 3.7, 3.8), K(0, 3.7)], {})),
  fore: both('fore', 'skin', lowerLimb([K(-FORE + 0.6, 2.3, 2.5), K(-9, 2.8), K(-3.5, 3.2), K(0, 3.0)], { cap0: -1.2 })),
  thigh: both('thigh', 'skin', upperLimb([K(-THIGH, 3.9, 4.0), K(-12, 4.4, 4.6), K(-5, 4.9, 5.2), K(0, 4.9, 5.2)], { n: 20 })),
  shin: both('shin', 'skin', lowerLimb([K(-SHIN, 2.7, 2.9), K(-14, 3.1, 3.4, { z: -0.3 }), K(-7, 3.9, 4.3, { z: -0.6 }), K(-2.5, 3.7, 3.9, { z: -0.2 }), K(0, 3.9, 4.0)], { n: 20, cap0: -2.6 })),
  foot: both('foot', 'skin', solid([
    K(-5, 3.2, 7.6, { z: 2.4, rb: 5.6, e: 2.4, k: 0.12, hard: true, steps: 1 }), K(-3.6, 3.3, 7.8, { z: 2.4, rb: 5.7, e: 2.4, k: 0.12 }),
    K(-2.0, 3.1, 6.2, { z: 1.6, rb: 5.0, e: 2.3 }), K(-0.4, 2.9, 3.9, { z: 0.4, rb: 3.6 }), K(1.2, 2.6, 2.8),
  ], { n: 18, cap1: 1.4 })),
};

// =================================================================================================
// 3. GARMENTS
// =================================================================================================
// --- crop hair: the skull pushed out by a printable step behind a hairline that sweeps from the temple,
// round the ear, down to the nape. Broad locks run down it, parted by grooves that reach the hem. ---
const hairline = (y) => (y < 8 ? lerp(-3.0, -2.0, (y - 3.4) / 4.6) : y < 10.6 ? lerp(-2.0, 0.6, (y - 8) / 2.6) : lerp(0.6, 3.2, min(1, (y - 10.6) / 2.6)));
/** `thick(y)` is how far the hair stands off the scalp; under a hat it thins towards the crown. */
function cropHair({ thick = () => 1.7, locks = 6, groove = 0.3 } = {}) {
  const ringAt = (y, scale = 1, dy = 0) => {
    const s = headAt(y), d = hairline(y) - s.z, ah = Math.acos(clamp(pw(d / (d >= 0 ? s.rz : s.rb), s.e / 2), -1, 1));
    const at = (a, out) => { const q = pointOf(s, a, out); return [q[0] * scale, y + dy, s.z + (q[2] - s.z) * scale]; };
    // Each ring has a vertex pair on the hairline, so that edge is clean; every fourth one behind it is a groove.
    return [...span(-ah, ah, 3).map((a) => at(a, -0.8)), ...span(ah, TAU - ah, locks * 4).map((a, j) => at(a, thick(y) * (j % 4 === 0 ? groove : j % 4 === 2 ? 1.08 : 1)))];
  };
  return loft([[[0, 2.7, -1.0]], ringAt(3.4, 0.5, -0.7), ringAt(3.4, 0.88, -0.4), ...[3.4, 4.5, 5.8, 7.1, 8.4, 9.7, 11, 12.3, 13.6, 15.2, 16.6, 17.6].map((y) => ringAt(y)), [[0, 18.5, -0.4]]]);
}
const hairUnderCap = cropHair({ thick: (y) => lerp(1.7, 0.6, ease((y - 9.6) / 3)) });

// --- peaked cap: a straight band, a soft crown that overhangs it, a stiff bill ---
const CAP_RIM = 13.1, CAP = { z: 0.2 };
const CROWN = [
  K(CAP_RIM, 7.4, 7.9, { ...CAP, rb: 8.4, hard: true, steps: 1 }), K(15.3, 7.45, 7.95, { ...CAP, rb: 8.4, hard: true }), K(16.5, 8.45, 9.0, { ...CAP, rb: 9.3, tilt: 0.03 }),
  K(18.0, 8.5, 9.0, { ...CAP, rb: 9.2, tilt: 0.05 }), K(19.5, 7.4, 7.8, { ...CAP, rb: 8.0, tilt: 0.06, steps: 3 }), K(20.4, 4.9, 5.2, { ...CAP, rb: 5.4, tilt: 0.06 }),
];
const capCrown = solid(CROWN, { n: 24, cap1: 0.45, m: 2 });
const capBand = hoop(profile(CROWN), [[CAP_RIM - 0.2, 0.05], [CAP_RIM, 0.4], [15.2, 0.4], [15.4, 0.05]], { n: 24 });
const billOutline = Array.from({ length: 17 }, (_, i) => {
  const a = PI * (1 - i / 16);
  return [6.5 * pw(cos(a), 2 / 2.3), 10.6 * pw(sin(a), 2 / 2.3)];
});
const capBill = put(extrude(billOutline, 2.4, (x) => 0.013 * x * x), [0, 14.25, 2.6], [100, 0, 0]);

// --- jacket: one profile from the waist to the neck, in chest space (the spine bone is 9.5 lower, the hips 14).
// It is cut at the chest joint into two parts that round off inside each other, and its foot is a ball centred on
// the spine joint that just fills the waistband, so no gap opens behind the belt however the body bends. ---
const SPINE = 9.5, HIPS = 14, TOP = 19.5, NT = 28, FOOT_R = 7.3;
const TORSO = [
  K(-SPINE, 9.4, FOOT_R, { rb: FOOT_R + 0.1, e: 2.4 }), K(-7.7, 9.4, 7.2, { rb: 7.25, e: 2.4 }), K(-6.2, 10.0, 7.9, { z: 0.1, e: 2.4 }),
  K(-3, 10.2, 7.9, { rb: 7.7, z: 0.2, e: 2.45 }), K(2, 11.0, 8.2, { rb: 7.8, z: 0.3, e: 2.5 }), K(7, 11.8, 8.4, { rb: 8.0, z: 0.4, e: 2.5 }),
  K(11, 12.1, 8.1, { rb: 8.2, z: 0.2, e: 2.5 }), K(14, 12.0, 7.4, { rb: 8.0, z: -0.1, e: 2.5 }), K(16.2, 11.3, 6.7, { rb: 7.3, z: -0.2, e: 2.5 }),
  K(17.3, 9.9, 5.9, { rb: 6.5, z: -0.3, e: 2.4 }), K(18.2, 7.5, 5.1, { rb: 5.6, z: -0.3, e: 2.3 }),
  // the neckline: a low stand that dips at the throat
  K(18.9, 5.6, 4.8, { rb: 5.3, z: -0.3, e: 2.2, tilt: -0.08 }), K(TOP, 4.9, 4.5, { rb: 4.9, z: -0.3, e: 2.1, tilt: -0.16 }),
];
const torsoAt = profile(TORSO), torso = surface(torsoAt);
// Relief that is part of the cloth itself. The front edge is a raised strip from the collar down into the belt...
const PLACKET = { half: 1.45, proud: 1.25, top: 11.4 };
const torsoRing = seamed(NT, [PLACKET.half - 0.15, PLACKET.half + 0.15]);
const placket = (chestY) => (a, s) => (cos(a) > 0 && abs(pointOf(s, a)[0]) < PLACKET.half ? PLACKET.proud * ease((PLACKET.top - chestY(s)) / 1.4) * ease((chestY(s) + SPINE - 0.2) / 1.2) : 0);
// ...and where the jacket blouses over the belt there are a few broad gathers at the sides and back, gone by the ribs.
const GATHERS = [4, 7, 10, 13].flatMap((k) => [k, NT - k]).map((k) => (k * 360) / NT); // on mesh columns
const gathers = (a, s) => {
  const y = s.y - SPINE, fade = ease((y + 9.4) / 1.6) * (1 - ease((y + 7.4) / 5.2));
  const near = (g) => { const d = ((((a / D - g) % 360) + 540) % 360 - 180) / 9; return exp(-d * d); };
  return fade && 1.35 * fade * GATHERS.reduce((m, g) => max(m, near(g)), 0);
};
const waistOff = (a, s) => gathers(a, s) + placket((q) => q.y - SPINE)(a, s);
const chest = skin([0, 3, 6, 8.8, 10.4, 11.6, 13, 14.4, 15.6, 16.5, 17.3, 17.9, 18.4, 18.9, TOP].map(torsoAt), { angles: torsoRing, off: placket((q) => q.y), cap0: -5, tuck0: [0.88, 0.4], m: 3 });
const waist = skin(levels(-SPINE, 0, 1.36).map((y) => lift(torsoAt(y), SPINE)), { angles: torsoRing, off: waistOff, cap0: -FOOT_R, cap1: 5.5, lead1: true, m: 3 });

// A fall collar, open at the throat: two leaves that meet behind the neck. T is its fold at the neck, B its outer
// edge, which stands a unit off the jacket so the satchel strap can pass under it.
const collar = (() => {
  const T = [[1.2, 14.9, 6.5], [4.1, 17.7, 4.1], [4.9, 19.3, 0.0], [3.8, 19.9, -3.7], [0, 20.2, -5.1]];
  const B = [[4.8, 11.0, 9.3], [7.6, 14.4, 7.2], [7.9, 19.0, 0.5], [6.0, 17.4, -6.5], [0, 16.2, -8.4]];
  const along = (pts, t) => {
    const n = pts.length - 1, i = min(n - 1, Math.floor(t * n)), f = t * n - i, at = (k) => pts[clamp(k, 0, n)], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
  };
  return plate((u, v) => {
    const s = 1 - abs(u - 0.5) * 2, k = u < 0.5 ? 1 : -1, t = along(T, s), b = along(B, s), q = t.map((c, i) => lerp(c, b[i], v)), m = sin(v * PI) * 0.6;
    return [q[0] * k * (1 + m * 0.07), q[1] + m, q[2] + m * (q[2] > 0 ? 0.6 : -0.6)];
  }, { nu: 16, nv: 3, eu: 0.03, ev: 0.12, h: 1.3, depth: 2.6, from: [0, 12, 0] });
})();
// A flap over each breast pocket.
const pocketFlap = plate((u, v) => torso.front(lerp(4.4, 9.6, u), lerp(5.4 - 1.3 * (1 - abs(u - 0.5) * 2), 8.5, v)), { nu: 4, nv: 2, eu: 0.12, ev: 0.14, h: 1.4, depth: 2.2 });

// --- arms: sleeve and forearm are one surface cut at the elbow. Folds only inside the elbow. ---
const NL = 16;
const sleeve = upperLimb([K(-ARM, 3.75), K(-9, 4.0), K(-3.5, 4.4, 4.5), K(0, 4.4)], { n: NL, step: 3, fine: [[-13.9, -11.5, 0.6], [-10.2, -8.2, 1]], folds: [
  { y: -12.7, h: 1.3, at: 0, spread: 2.2, w: 0.75 }, { y: -9.2, h: 0.9, at: 20, spread: 3, w: 0.8, slant: 0.5 }] });
const foreSleeve = lowerLimb([K(-12.4, 3.2, 3.2, { hard: true }), K(-7, 3.5), K(0, 3.75)], { n: NL, step: 3, fine: [[-3.5, -1.1, 0.6]], folds: [
  { y: -2.3, h: 1.3, at: 0, spread: 2.2, w: 0.75 }] });
// The cuff closes under the sleeve as a shallow cone, so a bent wrist never shows inside it.
const cuff = solid([K(-13.9, 2.9), K(-13.2, 4.3, 4.3, { hard: true }), K(-10.9, 4.3, 4.3, { hard: true }), K(-10.6, 3.95)], { n: NL, steps: 1 });

// --- trousers: hips space. The waistband's rim is the one hard edge; the jacket goes into it. ---
const PELVIS = [K(-6.4, 7.6, 6.0, { rb: 6.6, e: 2.3 }), K(-3, 9.9, 7.2, { rb: 7.6, e: 2.3 }), K(1, 10.0, 7.4, { rb: 7.6, e: 2.3 }), K(4, 9.7, 7.4, { rb: 7.5, e: 2.35 }), K(6.3, 9.6, 7.4, { rb: 7.5, e: 2.4 })];
const pelvisAt = profile(PELVIS), BELT = [3.0, 6.1, 1.3];
const pelvis = solid(PELVIS, { n: 22, cap0: -2.4 });
// The buckle is a boss on the belt itself: a frame 1.4 proud with a sunk middle.
const BUCKLE = [2.55, 1.15];
const belt = hoop(pelvisAt, [[BELT[0] - 0.1, 0.2], [BELT[0] + 0.25, BELT[2]], [3.95, BELT[2]], [5.15, BELT[2]], [BELT[1] - 0.25, BELT[2]], [BELT[1] + 0.1, 0.2]], {
  angles: seamed(32, [BUCKLE[1] - 0.15, BUCKLE[1] + 0.15, BUCKLE[0] - 0.15, BUCKLE[0] + 0.15], { drop: 2, mid: true }),
  boss: (x, j) => (abs(x) > BUCKLE[0] ? 0 : j === 0 || j === 5 ? 1.2 : abs(x) < BUCKLE[1] && (j === 2 || j === 3) ? 0.15 : 1.4),
});
const thigh = upperLimb([K(-THIGH, 4.6, 4.7), K(-12, 4.9, 5.1), K(-5, 5.25, 5.6), K(0, 5.3, 5.7)], { n: 20, step: 4, fine: [[-18.9, -16.5, 0.6], [-14.1, -12.1, 1]], folds: [
  { y: -17.7, h: 1.3, at: 180, spread: 2.2, w: 0.75 }, { y: -13.1, h: 0.9, at: 160, spread: 3, w: 0.8, slant: 0.5 }] });
// The leg blouses a little where it is tucked into the boot.
const trouser = lowerLimb([K(-13.6, 3.7, 3.8, { hard: true }), K(-12.5, 4.6, 4.75), K(-10.8, 4.75, 4.9), K(-8, 4.5, 4.65, { z: -0.1 }), K(-4, 4.5, 4.7, { z: -0.2 }), K(0, 4.6, 4.7)], { n: 20, step: 3.2, fine: [[-3.5, -1.1, 0.6], [-13.6, -10.8, 1.4]], folds: [
  { y: -2.3, h: 1.3, at: 180, spread: 2.2, w: 0.75 }] });

// --- work boots: a shaft with a padded cuff on the shin, the foot and its sole on the foot bone ---
const SHAFT = [K(-SHIN, 3.3, 3.6), K(-17.2, 3.8, 4.05), K(-15, 4.05, 4.25), K(-12.6, 4.1, 4.25)];
const shaftAt = profile(SHAFT);
// Rows of the shaft sit where the foot and the cuff cover it, so the band that shows between them is whole faces.
const bootShaft = skin([-SHIN, -17.9, -16.1, -14.4, -12.6].map(shaftAt), { n: 18, cap0: -3.3 });
const bootCuff = hoop(shaftAt, [[-16.0, 0.2], [-15.6, 1.25], [-13.3, 1.25], [-12.9, 0.5]], { n: 18 });
const FOOT = { z: 1.5, e: 2.5, k: 0.1 };
const sole = solid([K(-5, 4.7, 9.3, { ...FOOT, rb: 7.3 }), K(-2.9, 4.7, 9.3, { ...FOOT, rb: 7.3 })], { n: 20, steps: 1 });
const boot = solid([
  K(-3.4, 3.75, 8.2, { ...FOOT, rb: 6.3, hard: true, steps: 1 }), K(-1.8, 3.8, 8.2, { ...FOOT, rb: 6.3 }),
  K(-0.5, 3.75, 7.1, { ...FOOT, z: 1.3, rb: 5.7, k: 0.07 }), K(0.5, 3.6, 5.2, { z: 0.6, rb: 4.6, e: 2.3, steps: 1 }),
  K(1.4, 3.2, 3.6, { z: 0.1, rb: 3.5, e: 2.1, steps: 1 }), K(2.0, 2.7, 2.9),
], { n: 20, cap1: 1.2 });

// --- satchel: a soft pillow under a crisp flap, on the left hip; the strap runs into the two top corners of the flap ---
// It is built lying along x with its outer face to +z, deeper behind than in front so that its ends run into the hip,
// then bent to follow the hip and stood on the figure's left. The flap's lower edge is level with the belt's.
const BAG = [11.6, -1.7, 0], BAG_TURN = [0, 0, 3], NB = 20;
const hang = (g, bend = 0.075) => put({ pos: g.pos.map((v, i) => (i % 3 === 0 ? g.pos[i + 2] - bend * v * v : i % 3 === 2 ? g.pos[i - 2] : v)), idx: g.idx }, BAG, BAG_TURN);
const POUCH = { z: -2.5, rb: 1.6, e: 3.6 }, LID = { z: -2.5, rb: 2.6, e: 3.6 };
const bag = hang(solid([
  K(-4.4, 4.8, 4.6, { ...POUCH, e: 3 }), K(-3.8, 5.35, 5.3, { ...POUCH, e: 3.4 }), K(-2.8, 5.5, 5.5, POUCH),
  K(0.2, 5.5, 5.5, POUCH), K(2.8, 5.5, 5.5, POUCH), K(3.8, 5.35, 5.3, { ...POUCH, e: 3.4 }), K(4.4, 4.8, 4.6, { ...POUCH, e: 3 }),
], { n: NB, steps: 1 }));
const bagFlap = hang(solid([
  K(0.2, 6.3, 6.7, { ...LID, hard: true, steps: 1 }), K(3.4, 6.3, 6.7, LID), K(4.4, 6.0, 6.45, { ...LID, e: 3.4 }), K(5.0, 5.3, 5.6, { ...LID, e: 3 }),
], { n: NB }));
/** Room the rig keeps between the bag and the arm that hangs beside it: capsules [bone, from, to, radius]. */
const clear = [['spine', [12.2, 0.6, -5], [12.2, 0.6, 5], 3.9], ['spine', [12.2, -3.4, -5], [12.2, -3.4, 5], 3.7]];

// The strap lies on whatever is under it, gathers and belt included. It is cut at the chest joint so that each length
// stays flat on its own part of the body; the lower lengths are a shade slimmer and slide inside the upper one,
// and they stop inside the flap of the bag instead of running on round the hip beneath it.
const inBody = (x, y, z) => (y > 0 && y < TOP && inSection(torsoAt(y), x, z))
  || (y <= 0 && y > -SPINE && inSection(lift(torsoAt(y), SPINE), x, z, gathers))
  || (y + HIPS > -8 && y + HIPS < 6.3 && inSection(pelvisAt(y + HIPS), x, z, y + HIPS > BELT[0] && y + HIPS < BELT[1] ? BELT[2] : 0));
const STRAP = [[-8.2, 17.2], [12, -11]], LAP = 1.4;
const strapHigh = loft(sash(inBody, ...STRAP).filter((r) => r.y > -LAP).map((r) => r.ring));
const underFlap = ([x, y, z]) => x > 6 && y + SPINE < BAG[1] + 4.6 && abs(z - BAG[2]) < 5.2; // chest space in, like the strap
const strapLow = (front) => {
  const rings = sash(inBody, ...STRAP, { width: 2.9, proud: 1.15 }), run = front ? rings : [rings[0], ...rings.slice(1).reverse()]; // from the hip upwards
  return put(loft(run.slice(run.findIndex((r) => !underFlap(r.ring[3])) - 1, run.findIndex((r) => r.y > LAP)).map((r) => r.ring)), [0, SPINE, 0]);
};

export default {
  name: 'Blend A', crease: 40, clear,
  parts: [
    P('head', 'skin', head), P('head', 'skin', nose), ...twin('head', 'skin', ear), ...twin('head', 'ink', eye, { eye: true }),
    P('head', 'hair', hairUnderCap), P('head', 'hat', capCrown), P('head', 'hat:accent', capBand), P('head', 'hat:accent', capBill),
    P('chest', 'skin', neck), P('chest', 'top', chest), P('spine', 'top', waist),
    P('chest', 'top:accent', collar), ...twin('chest', 'top', pocketFlap),
    ...both('arm', 'top', sleeve), ...both('fore', 'top', foreSleeve), ...both('fore', 'top:accent', cuff), ...hands,
    P('hips', 'bottom', pelvis), P('hips', 'bottom:accent', belt),
    ...both('thigh', 'bottom', thigh), ...both('shin', 'bottom', trouser),
    ...both('shin', 'shoes', bootShaft), ...both('shin', 'shoes:accent', bootCuff), ...both('foot', 'shoes', boot), ...both('foot', 'shoes:accent', sole),
    P('spine', 'extra', bag), P('spine', 'extra:accent', bagFlap), P('chest', 'extra:accent', strapHigh), P('spine', 'extra:accent', strapLow(true)), P('spine', 'extra:accent', strapLow(false)),
  ],
};
