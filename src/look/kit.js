// The modelling kit every garment is built with. Read this file and body.js; nothing else is needed to add an item.
//
// HOW A PART IS MADE
//   A part is a closed solid {pos, idx} pinned to one bone: P(bone, colour slot, solid). Nearly all of them are
//   sections (K) put through a spline and skinned: solid(keys) or skin(sections). Detail is then either relief in
//   that skin (`rel`: folds, pleats, a placket), a hoop round it (belt, cuff, hat band), a plate laid on it (collar,
//   pocket flap), a band round it (strap) or a sweep along a path (thumb, horn, lock of hair).
//   Bone space: y up along the bone, +z the figure's front, +x its left. Limb bones run down -y from their joint.
//
// PRINT RULES (1 unit is about 0.09 mm at 8 mm scale)
//   - every step that is meant to show is at least 1.2 units; nothing free-standing is thinner than 3;
//   - no slot narrower than 4: lay a thing on the body (fused) or stand it well off, never 1 unit away;
//   - parts overlap freely, they are unioned at export, but each one must be closed and outward-facing.
//
// CLIPPING RULES (test/look.mjs measures them)
//   - a joint is one surface cut in two: the far half ends in a full ball on the pivot, the near half in a smaller
//     tucked dome inside that ball (upperLimb / lowerLimb do this). Both halves share n and their ring at the joint;
//   - what covers something is on the same bone as what it covers, with at least 0.4 to spare;
//   - a top ends at the spine joint in a ball (see body.js WAIST); below that only `wrap` cloth may hang;
//   - forearms, hands, shins and whatever they wear stay inside the rig's capsules (body.js ROOM), and anything
//     that stands off the head or trunk (hat, bag) declares `clear` capsules so the rig keeps hands out of it;
//   - a detail that would cut the cloth under it into patches (placket, buckle) is relief in that cloth's own mesh,
//     with mesh columns on its edges (`seamed`); a part that is half covered gets a mesh row on the cover's edge;
//   - a fold beside a joint sits about 2.3 from it: clear of the joint line while the limb is nearly straight and
//     swallowed whole by the bend from 70 degrees on. A crease that cuts across a fold looks torn.
import { ball, box, extrude, loft, mirror, put, tube } from '../geo.js';

/** From ../geo.js: loft(rings) skins rings of equal size (a 1-point ring is a tip); put(g, at, degrees, size); mirror(g) flips x. */
export { ball, box, extrude, loft, mirror, put, tube };

const { sin, cos, abs, hypot, exp, sign, min, max, round, PI } = Math;
export const TAU = PI * 2, D = PI / 180;

// =================================================================================================
// numbers
// =================================================================================================
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
/** Smooth step from 0 at t <= 0 to 1 at t >= 1. */
export const ease = (t) => { const c = clamp(t); return c * c * (3 - 2 * c); };
/** Signed power: keeps the sign of v. */
export const pw = (v, p) => sign(v) * abs(v) ** p;
/** A soft hill of height 1 at (x0, y0), sx wide and sy tall. Add several for a face. */
export const bump = (x, y, x0, y0, sx, sy) => exp(-(((x - x0) / sx) ** 2) - ((y - y0) / sy) ** 2);
/** count + 1 evenly spaced numbers from a to b. */
export const span = (a, b, count) => Array.from({ length: count + 1 }, (_, i) => lerp(a, b, i / count));
const unit = (v) => { const l = hypot(...v) || 1; return v.map((c) => c / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Smooth curve through points, t from 0 to 1. */
export function curve(pts, t) {
  const n = pts.length - 1, i = min(n - 1, Math.floor(t * n)), f = t * n - i;
  const at = (k) => pts[clamp(k, 0, n)], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
}

// =================================================================================================
// sections
// =================================================================================================
// A section is a superellipse across the y axis: rx to the side, rz to the front, rb to the back.
// e = 2 is an ellipse, more is boxier. k widens the front and narrows the back. tilt raises the front (y per unit z).
// Angles are radians round the section: 0 faces front (+z), a quarter turn is +x (the figure's left).
const FIELDS = ['y', 'rx', 'rz', 'rb', 'x', 'z', 'e', 'tilt', 'k'];
/** One section: K(y, rx, rz = rx, { rb = rz, x, z, e, tilt, k }). In a list of keys also { hard, steps } (see spline). */
export const K = (y, rx, rz = rx, o = {}) => ({ x: 0, z: 0, e: 2, tilt: 0, k: 0, rb: rz, ...o, y, rx, rz });
/** The same section d wider all round. */
export const grow = (s, d) => ({ ...s, rx: s.rx + d, rz: s.rz + d, rb: s.rb + d });
/** The same section dy higher and d wider: moves a profile into another bone's space. */
export const lift = (s, dy, d = 0) => ({ ...grow(s, d), y: s.y + dy });

/** Point of a section at angle a, pushed `out` along the section's own normal. */
export function pointOf(s, a, out = 0) {
  const p = 2 / s.e, cs = cos(a), sn = sin(a), c = pw(cs, p), w = pw(sn, p), rz = c >= 0 ? s.rz : s.rb, pz = c * rz;
  const q = [s.x + w * s.rx * (1 + s.k * c), s.y + pz * s.tilt, s.z + pz];
  if (out) { const nx = pw(sn, 2 - p) / s.rx, nz = pw(cs, 2 - p) / rz, l = hypot(nx, nz) || 1; q[0] += (nx / l) * out; q[2] += (nz / l) * out; }
  return q;
}
/** n evenly spaced angles. */
export const turn = (n) => Array.from({ length: n }, (_, i) => (i / n) * TAU);
/** Angles from a list of degrees running from the front (0) to the back (180), mirrored: packs points where detail is. */
export const mirrored = (degrees) => [...degrees, ...degrees.slice(1, -1).reverse().map((d) => 360 - d)].map((d) => d * D);
/** A ring of points on a section. `rel(a, s)` is relief: how far each point stands out. */
export const ringOf = (s, angles, rel) => angles.map((a) => pointOf(s, a, rel ? rel(a, s) : 0));
/** Angle at which a section passes x, on its front. */
export const angleAt = (s, x) => Math.asin(pw(clamp((x - s.x) / s.rx, -1, 1), s.e / 2));
/** Is (x, z) inside the section? `more` is a number, or the relief rel(a, s) the solid was skinned with. */
export function inSection(s, x, z, more = 0) {
  const dz = z - s.z, rz = dz >= 0 ? s.rz : s.rb;
  const g = typeof more === 'function' ? more(Math.atan2(pw((x - s.x) / s.rx, s.e / 2), pw(dz / rz, s.e / 2)), s) : more;
  return abs((x - s.x) / (s.rx + g)) ** s.e + abs(dz / (rz + g)) ** s.e < 1;
}

/** Catmull-Rom through the keys. A `hard` key keeps its corner; `steps` on a key sets how finely the next span is cut. */
export function spline(keys, steps = 3) {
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
/** Turn keys (rising in y) into at(y): the section at any height. Beyond the ends it repeats the end section. */
export function profile(keys, steps = 6) {
  const secs = spline(keys, steps);
  return (y) => {
    let i = 0;
    while (i < secs.length - 2 && secs[i + 1].y < y) i++;
    const a = secs[i], b = secs[i + 1], t = clamp((y - a.y) / (b.y - a.y)), o = {};
    for (const f of FIELDS) o[f] = lerp(a[f], b[f], t);
    return { ...o, y };
  };
}
/** Heights from y0 up to y1 about `step` apart, closer inside each [from, to, step] of `fine` (where folds are). */
export function levels(y0, y1, step, fine = []) {
  const ys = span(y0, y1, max(1, round(abs(y1 - y0) / step))).filter((y) => y === y0 || y === y1 || !fine.some(([a, b]) => y > a - 0.3 && y < b + 0.3));
  for (const [a, b, st] of fine) ys.push(...span(a, b, max(1, round((b - a) / st))));
  return [...new Set(ys.map((y) => round(y * 1e3) / 1e3))].sort((p, q) => p - q);
}
/**
 * Points on a profile, for laying things on it: pt(a, y, out) by angle, front(x, y, out) and back(x, y, out) straight
 * before or behind x. `rel` is the relief the solid was skinned with, if the thing should ride on that too.
 */
export function surface(at, rel) {
  const pt = (a, y, out = 0) => { const s = at(y); return pointOf(s, a, out + (rel ? rel(a, s) : 0)); };
  return { at, pt, front: (x, y, out = 0) => pt(angleAt(at(y), x), y, out), back: (x, y, out = 0) => pt(PI - angleAt(at(y), x), y, out) };
}

// =================================================================================================
// solids from sections
// =================================================================================================
/**
 * Skin finished sections (lowest first) into a solid. cap0 / cap1 round the first / last end over that signed height;
 * 0 leaves the end flat and crisp. For joints: the far half gets a full ball (cap = its radius; `lead` adds a ring so
 * the ball leaves the wall without a shading kink), the near half tucks in first, tuck = [scale, drop], under a lower dome.
 * `n` points per ring, or `angles`: a list, or a function of the section. `rel(a, s)` adds relief. `m` rings per dome.
 */
export function skin(secs, { n = 16, angles, rel, cap0 = 0, cap1 = 0, m = 3, tuck0, tuck1, lead0, lead1 } = {}) {
  const even = turn(n), A = (s) => (typeof angles === 'function' ? angles(s) : angles ?? even), shrink = (s, c) => ({ ...s, rx: s.rx * c, rz: s.rz * c, rb: s.rb * c });
  const dome = (end, h, tuck, lead) => {
    const k = tuck ? min(m, 2) : m, out = [], turns = Array.from({ length: k - 1 }, (_, j) => ((j + 1) / k) * PI / 2), fixed = A(end); // a tucked dome is never seen
    let s = end;
    if (tuck) { s = { ...shrink(s, tuck[0]), y: s.y + sign(h) * tuck[1] }; out.push(ringOf(s, fixed)); }
    if (lead) turns.unshift(0.14);
    for (const t of turns) out.push(ringOf({ ...shrink(s, cos(t)), y: s.y + h * sin(t) }, fixed, rel && !tuck ? (a) => rel(a, end) * cos(t) : null));
    out.push([[s.x, s.y + h, s.z]]);
    return out;
  };
  const rings = secs.map((s) => ringOf(s, A(s), rel));
  if (cap0) rings.unshift(...dome(secs[0], cap0, tuck0, lead0).reverse());
  if (cap1) rings.push(...dome(secs.at(-1), cap1, tuck1, lead1));
  return loft(rings);
}
/** Keys straight to a solid: solid(keys, { steps = 2, ...skin options }). */
export const solid = (keys, o = {}) => skin(spline(keys, o.steps ?? 2), o);
/** An egg: half sizes rx, ry, rz. */
export const blob = (rx, ry, rz, n = 10, m = 3) => skin([K(0, rx, rz)], { n, m, cap0: -ry, cap1: ry });

/**
 * An even ring of n angles whose front few are swapped for points at exactly +-x for each x in `xs`, on every section.
 * That puts mesh columns on the edges of something raised down the front (a placket, a buckle). Pass it as `angles`.
 * `drop` is how many of the even angles each side of the front make room; `mid` adds one at the very front.
 */
export const seamed = (n, xs, { drop = 1, mid = false } = {}) => (s) => {
  const a = xs.map((x) => angleAt(s, x));
  return [...(mid ? [0] : []), ...a, ...turn(n).slice(drop, n - drop + 1), ...a.map((v) => TAU - v).reverse()];
};
/** A band round a profile: rows of [y, how far out]. `boss(x, row)` raises part of its front. Belts, cuffs, hat bands. */
export const hoop = (at, rows, { n = 24, angles, boss } = {}) => loft(rows.map(([y, out], j) => {
  const s = at(y);
  return ringOf(s, angles ? angles(s) : turn(n), boss ? (a) => out + (cos(a) > 0 ? boss(pointOf(s, a)[0], j) : 0) : () => out);
}));

// --- limbs -----------------------------------------------------------------------------------------
const NEAR = { tuck: [0.9, 0.1], dome: 0.82 };
/**
 * A limb is two halves, each running down -y from its own bone, keys lowest first. upperLimb ends in a tucked dome
 * at the joint below (its first key) and a ball at the joint above; lowerLimb starts with the ball its joint turns on
 * (its last key) and ends flat, or domed by cap0. Give both the same n and the same section at the joint.
 * `folds` is a list for rolls(); `fine` lists [from, to, step] where those folds need more rows.
 */
export function upperLimb(keys, { n = 18, folds, fine, step = 2.6 } = {}) {
  const at = profile(keys), r0 = keys[0].rx, r1 = keys.at(-1).rx;
  return skin(levels(keys[0].y, 0, step, fine).map(at), { n, rel: folds && rolls(folds), cap0: -r0 * NEAR.dome, tuck0: NEAR.tuck, cap1: r1, m: 4 });
}
export function lowerLimb(keys, { n = 18, folds, fine, step = 2.6, cap0 = 0 } = {}) {
  const at = profile(keys);
  return skin(levels(keys[0].y, 0, step, fine).map(at), { n, rel: folds && rolls(folds), cap0, cap1: keys.at(-1).rx, lead1: true, m: 4 });
}

// =================================================================================================
// cloth: relief functions rel(a, s) for skin(), surface() and inSection()
// =================================================================================================
/** Add relief functions together (falsy ones are skipped). */
export const sum = (...fs) => (a, s) => fs.reduce((t, f) => t + (f ? f(a, s) : 0), 0);
/** Cross-section of one fold, t in fold widths from its crest: a soft rise from above (t > 0), a short tuck under it. */
export const ridge = (t) => (t >= 0 ? exp(-((t / 1.3) ** 2)) : 1.3 * exp(-((t / 0.6) ** 2)) - 0.3 * exp(-((t / 1.6) ** 2)));
/**
 * Folds lying round a limb: each {y, h: height, at: degrees round the limb where it is deepest, spread: how fast it
 * fades round the limb, w: width, tx, tz: slant, flip: tuck on top instead of underneath}. See the fold rule above.
 */
export const rolls = (folds) => (a, s) => folds.reduce((t, f) => {
  const u = (s.y - f.y - (f.tx ?? 0) * sin(a) - (f.tz ?? 0) * cos(a)) / (f.w ?? 0.6);
  return t + f.h * ((1 + cos(a - (f.at ?? 0) * D)) / 2) ** (f.spread ?? 2) * ridge(f.flip ? -u : u);
}, 0);
/**
 * Folds running up from a cinch: each {at: degrees, h, w: degrees wide, y0: where it starts and is deepest, y1: where
 * it has faded out}. Put `at` on a mesh column (a multiple of 360 / n) or the crest is cut off.
 */
export const pleats = (list) => (a, s) => list.reduce((t, f) => {
  const d = ((((a / D - f.at) % 360) + 540) % 360) - 180, fade = s.y < f.y0 ? ease((s.y - f.y0 + 0.7) / 0.7) : ease((f.y1 - s.y) / (f.y1 - f.y0));
  return t + f.h * exp(-((d / f.w) ** 2)) * fade;
}, 0);

// =================================================================================================
// things laid on a surface
// =================================================================================================
/**
 * A raised panel: map(u, v) gives the surface it lies on (u, v from 0 to 1), h how proud it stands (a number or
 * (u, v) => h), depth how far it is buried. nu x nv faces, with a bevelled rim eu / ev wide. `from` is a point it
 * faces away from, null on an axis to ignore. Collars, pocket flaps, patches. Keep the map on the body: fused.
 */
export function plate(map, { nu = 4, nv = 4, h = 1.3, depth = 2.4, eu = 0.1, ev = 0.1, from = [0, null, 0] } = {}) {
  const steps = (n, e) => [0, ...Array.from({ length: n + 1 }, (_, i) => e + ((1 - 2 * e) * i) / n), 1];
  const U = steps(nu, eu), V = steps(nv, ev), pos = [], idx = [], w = V.length, e = 1e-3;
  const normal = (u, v) => {
    const g = (a, b) => map(clamp(a), clamp(b));
    const a = g(u - e, v), b = g(u + e, v), c = g(u, v - e), d = g(u, v + e), o = map(u, v);
    const n = cross(b.map((q, i) => q - a[i]), d.map((q, i) => q - c[i])), l = hypot(...n) || 1;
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

/** How far a band dips into the cloth where something lies over it. */
export const TUCKED = -0.3;
/**
 * A flat band round a body in the tilted plane through A and B (each [x, y]): a strap, a sash, a bandolier.
 * `inside(x, y, z)` says what it lies on (body.js inBody). `proud` is how far it stands off that, a number or
 * proud(p, n, w): p the point it lies on, n the way out, w the way across; return TUCKED to slip it under a collar.
 * Returns its cross-sections in loop order from the B end, each { y, z, at: [x, y, z], ring }; cut the loop into
 * lengths, one per bone, with bandPiece. Each edge finds the body for itself, the top has two faces across and the
 * sides are split at the body's surface: every face is wholly in view or wholly buried, whatever half covers it.
 */
export function band(A, B, inside, { width = 3.2, proud = 1.5, sunk = 2.2, segs = 44 } = {}) {
  const L = hypot(B[0] - A[0], B[1] - A[1]), U = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], N = [-U[1], U[0]];
  const C = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], at = (u, z, s) => [C[0] + U[0] * u + N[0] * s, C[1] + U[1] * u + N[1] * s, z];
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
  const lo = edge(-width / 2), mid = edge(0), hi = edge(width / 2), on = ([q, v], d, s) => at(q[0] + v[0] * d, q[1] + v[1] * d, s);
  return mid.map((c, i) => {
    const p = on(c, 0, 0), top = typeof proud === 'function' ? proud(p, [U[0] * c[1][0], U[1] * c[1][0], c[1][1]], [N[0], N[1], 0]) : proud, skirt = min(0.05, top - 0.2);
    return { y: p[1], z: p[2], at: p, ring: [
      on(lo[i], -sunk, -width / 2), on(lo[i], skirt, -width / 2), on(lo[i], top, -width / 2), on(c, top, 0), on(hi[i], top, width / 2), on(hi[i], skirt, width / 2), on(hi[i], -sunk, width / 2)] };
  });
}
/** The run of a band's cross-sections (the loop is cyclic) that pass keep(section), as one solid, moved up by dy. */
export function bandPiece(secs, keep, dy = 0) {
  const n = secs.length, start = secs.findIndex((s, i) => keep(s) && !keep(secs[(i - 1 + n) % n])), out = [];
  for (let k = 0; k < n; k++) { const s = secs[(start + k) % n]; if (!keep(s)) break; out.push(s.ring.map(([x, y, z]) => [x, y + dy, z])); }
  return loft(out);
}
/** Point-in-solid test for a closed mesh: contains(geo)(x, y, z). Slow; for a few hundred questions about a small solid. */
export function contains({ pos, idx }) {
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

// =================================================================================================
// free forms
// =================================================================================================
/**
 * An oval carried along a path of points, both ends domed: thumbs, fingers, horns, feathers, ruff lobes, ribs, locks.
 * `sizes` is [half width along `side`, half thickness], or one such pair per path point. e > 2 squares the oval off.
 */
export function sweep(path, sizes, { n = 10, side = [0, 0, 1], e = 2, m = 3 } = {}) {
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
/** Outline [x, z] of a section, only the part where keep(z), in order round from angle a0: a heel, a tread, a toe cap. */
export const outline = (s, n, keep, a0 = 0) => turn(n).map((a) => pointOf(s, a + a0)).filter(([, , z]) => keep(z)).map(([x, , z]) => [x, z]);
/** A flat slab under an outline, from y0 up to y1. Heel and tread: two of them leave a gap under the arch. */
export const slabUnder = (pts, y0, y1) => put(extrude(pts.map(([x, z]) => [x, -z]), y1 - y0), [0, (y0 + y1) / 2, 0], [-90, 0, 0]);
/** Curl a solid that was built along x back towards -z, by k per unit squared: a bag or pouch then hugs a round body. */
export const bend = (g, k) => put({ pos: g.pos.map((v, i) => (i % 3 === 2 ? v - k * g.pos[i - 2] ** 2 : v)), idx: g.idx });

// =================================================================================================
// parts
// =================================================================================================
/** One part: a solid on a bone in a colour slot. `extra`: { eye, zone }. */
export const P = (bone, color, geo, extra) => ({ bone, color, geo, ...extra });
/** The same piece on both sides; model it for the figure's left (+x). */
export const both = (bone, color, geo, extra) => [P(bone + 'L', color, geo, extra), P(bone + 'R', color, mirror(geo), extra)];
/** Two mirrored copies on one centred bone. */
export const twin = (bone, color, geo, extra) => [P(bone, color, geo, extra), P(bone, color, mirror(geo), extra)];
/**
 * Cloth stretched round rings on several bones and re-stretched in every pose: skirts, coat tails, capes. Each ring is
 * [bone, section] or [bone, points]. It is a convex hull, so it cannot wrinkle or cinch; hang it from under a belt.
 */
export const wrap = (color, rings, n = 16) => ({ bone: rings[0][0], color, wrap: rings.map(([bone, r]) => ({ bone, pos: (Array.isArray(r) ? r : ringOf(r, turn(n))).flat() })) });
