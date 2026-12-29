// "Smooth and simple": a board-game piece of a person. Soft volumes lofted through splined sections,
// with a hard edge only where a garment stops: hem, cuff, collar, cap bill, boot sole.
// Same skeleton, outfit and colour slots as the current figure (see src/wardrobe.js).
import { extrude, loft, mirror, put } from '../src/geo.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const pw = (v, p) => Math.sign(v) * Math.abs(v) ** p;

// --- kit ----------------------------------------------------------------------------------------
// A section is a superellipse across the y axis: rx to the side, rz to the front, rb to the back.
// e = 2 is an ellipse, more is boxier. k widens the front and narrows the back.
const FIELDS = ['y', 'rx', 'rz', 'rb', 'x', 'z', 'e', 'tilt', 'k'];
const K = (y, rx, rz = rx, o = {}) => ({ x: 0, z: 0, e: 2, tilt: 0, k: 0, rb: rz, ...o, y, rx, rz });

function pointOf(s, a) {
  const p = 2 / s.e, c = pw(Math.cos(a), p), w = pw(Math.sin(a), p), pz = c * (c >= 0 ? s.rz : s.rb);
  return [s.x + w * s.rx * (1 + s.k * c), s.y + pz * s.tilt, s.z + pz];
}
const ringOf = (s, n) => Array.from({ length: n }, (_, i) => pointOf(s, (i / n) * TAU));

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
 * Skin finished sections. cap0 / cap1 round the first / last end over that (signed) height; 0 leaves it flat and crisp.
 * A joint is one surface cut in two. The far half keeps a full ball on its end (`lead` adds a ring so the ball
 * leaves the wall without a shading kink). The near half tucks its end in first, tuck = [scale, drop], so its
 * rim stays crisp and its own ball stays out of sight inside the other one.
 */
function skin(secs, { n = 16, cap0 = 0, cap1 = 0, m = 3, tuck0, tuck1, lead0, lead1 } = {}) {
  const shrink = (s, c) => ({ ...s, rx: s.rx * c, rz: s.rz * c, rb: s.rb * c });
  const dome = (s, h, tuck, lead) => {
    const out = [], turns = Array.from({ length: m - 1 }, (_, j) => ((j + 1) / m) * Math.PI / 2);
    if (tuck) { s = { ...shrink(s, tuck[0]), y: s.y + Math.sign(h) * tuck[1] }; out.push(ringOf(s, n)); }
    if (lead) turns.unshift(0.14);
    for (const t of turns) out.push(ringOf({ ...shrink(s, Math.cos(t)), y: s.y + h * Math.sin(t) }, n));
    out.push([[s.x, s.y + h, s.z]]);
    return out;
  };
  const rings = secs.map((s) => ringOf(s, n));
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
    const a = secs[i], b = secs[i + 1], t = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y))), o = {};
    for (const f of FIELDS) o[f] = lerp(a[f], b[f], t);
    return { ...o, y };
  };
}
const span = (y0, y1, count) => Array.from({ length: count + 1 }, (_, i) => lerp(y0, y1, i / count));
const lift = (s, dy, grow = 0) => ({ ...s, y: s.y + dy, rx: s.rx + grow, rz: s.rz + grow, rb: s.rb + grow });

const P = (bone, color, geo) => ({ bone, color, geo, type: color === 'skin' ? undefined : color.split(':')[0] });
const both = (bone, color, geo) => [P(bone + 'L', color, geo), P(bone + 'R', color, mirror(geo))];
const twin = (bone, color, geo) => [P(bone, color, geo), P(bone, color, mirror(geo))];

// --- head ---------------------------------------------------------------------------------------
// Head bone sits at the base of the skull: chin near y 1, crown near 18, face to +z.
// The front depth alone carries the face: chin, a flat cheek plane, a recess at eye level, the brow.
const HEAD = [
  K(1.3, 2.9, 2.5, { z: 2.9, e: 2.3 }),
  K(2.6, 4.1, 3.8, { z: 2.0, e: 2.3 }),
  K(4.4, 5.0, 5.1, { z: 1.0, rb: 5.0, e: 2.25 }),
  K(6.4, 5.6, 6.0, { z: 0.2, rb: 6.4, e: 2.15 }),
  K(8.0, 5.95, 6.0, { rb: 6.9, e: 2.1, steps: 1 }),
  K(8.7, 6.05, 5.75, { rb: 7.05, e: 2.1, steps: 1 }),
  K(9.3, 6.12, 5.65, { rb: 7.15, e: 2.1, steps: 1 }),
  K(9.9, 6.2, 6.2, { rb: 7.25, steps: 1 }),
  K(10.5, 6.27, 7.0, { rb: 7.3, steps: 1 }),
  K(11.1, 6.3, 7.3, { rb: 7.38, steps: 1 }),
  K(12.2, 6.3, 7.05, { rb: 7.4 }),
  K(14.6, 6.1, 6.6, { rb: 7.2 }),
  K(16.6, 5.1, 5.4, { rb: 6.1, steps: 1 }),
  K(17.8, 3.4, 3.5, { rb: 4.2 }),
];
const headAt = profile(HEAD);
const head = solid(HEAD, { n: 32, cap0: -0.9, cap1: 0.9 });

// A straight wedge from brow to tip, cut off flat underneath.
const nose = solid([
  K(6.3, 1.3, 2.7, { z: 5.5, e: 2.2, tilt: 0.16, steps: 1 }), K(6.9, 1.4, 3.0, { z: 5.5, e: 2.2, tilt: 0.1 }), K(8.3, 1.1, 2.45, { z: 5.5, e: 2.2 }),
  K(9.5, 0.85, 1.95, { z: 5.5 }), K(10.5, 0.7, 1.6, { z: 5.5 }),
], { n: 10, cap1: 0.5, m: 2 });
const ear = put(blob(1.3, 1.9, 1.15, 10), [5.65, 8.4, -0.6], [0, 0, -7]);

// Cropped hair: the skull pushed out by one printable step, behind a hairline that sweeps from the
// temple, round the ear, down to the nape. Each ring has a vertex pair on the line, so the edge is clean.
const hairline = (y) => (y < 8 ? lerp(-2.6, -2.0, (y - 4.2) / 3.8) : y < 10.6 ? lerp(-2.0, 0.6, (y - 8) / 2.6) : lerp(0.6, 3.2, Math.min(1, (y - 10.6) / 2.6)));
function hairRing(y, scale = 1, dy = 0) {
  const s = headAt(y), d = hairline(y) - s.z, ah = Math.acos(pw(d / (d >= 0 ? s.rz : s.rb), s.e / 2));
  const thick = lerp(1.25, 0.85, ease((y - 10) / 3.5));
  const at = (a, out) => {
    const [x, , z] = pointOf(s, a), r = Math.hypot(x, z - s.z) || 1;
    return [x * (1 + out / r) * scale, y + dy, s.z + (z - s.z) * (1 + out / r) * scale];
  };
  return [...span(-ah, ah, 3).map((a) => at(a, -0.8)), ...span(ah, TAU - ah, 20).map((a) => at(a, thick))];
}
const hair = loft([[[0, 3.1, -0.6]], hairRing(4.2, 0.5, -0.95), hairRing(4.2, 0.87, -0.55), ...span(4.2, 14.2, 10).map((y) => hairRing(y))]);

const capCrown = solid([
  K(13.3, 7.8, 8.3, { z: 0.2, rb: 8.9, hard: true }), K(15.6, 7.9, 8.4, { z: 0.2, rb: 8.9, tilt: 0.02 }),
  K(17.8, 7.7, 8.2, { z: 0.2, rb: 8.6, tilt: 0.05 }), K(19.3, 6.9, 7.4, { z: 0.2, rb: 7.7, tilt: 0.06, steps: 3 }), K(20.2, 4.6, 5.0, { z: 0.2, rb: 5.2, tilt: 0.06 }),
], { n: 32, cap1: 0.45, m: 2 });
const billOutline = Array.from({ length: 21 }, (_, i) => {
  const a = Math.PI * (1 - i / 20);
  return [6.6 * pw(Math.cos(a), 2 / 2.3), 10 * pw(Math.sin(a), 2 / 2.3)];
});
const capBill = put(extrude(billOutline, 3, (x) => 0.013 * x * x), [0, 15.1, 3], [95, 0, 0]);

// --- torso --------------------------------------------------------------------------------------
// One jacket profile from hem to neck, in chest space (world height minus 60). It is cut at the
// chest joint into two parts that round off inside each other, so the join is invisible at rest.
const TORSO = [
  K(-17, 11.3, 8.6, { e: 2.35 }), K(-13, 11.1, 8.4, { rb: 8.5, e: 2.35 }), K(-8, 10.7, 7.9, { z: 0.1, e: 2.4 }),
  K(-3, 10.9, 7.9, { rb: 7.7, z: 0.2, e: 2.45 }), K(2, 11.5, 8.4, { rb: 7.8, z: 0.3, e: 2.5 }), K(7, 12.0, 8.7, { rb: 8.0, z: 0.4, e: 2.5 }),
  K(11, 12.2, 8.3, { rb: 8.2, z: 0.2, e: 2.5 }), K(14, 12.1, 7.6, { rb: 8.0, z: -0.1, e: 2.5 }), K(16.2, 11.4, 6.8, { rb: 7.3, z: -0.2, e: 2.5 }),
  K(17.3, 10.0, 6.0, { rb: 6.5, z: -0.3, e: 2.4 }), K(18.2, 7.6, 5.2, { rb: 5.5, z: -0.3, e: 2.3 }),
];
const torsoAt = profile(TORSO), SPINE = 9.5, HEM = -17, TOP = 18.2, NT = 28;
const chest = skin([...span(0, 11, 5), 12.5, 14, 15.2, 16.2, 16.8, 17.3, 17.8, TOP].map(torsoAt), { n: NT, cap0: -6, tuck0: [0.85, 0.5], cap1: 0.5, m: 3 });
const waist = skin(span(HEM + 0.4, 0, 7).map((y) => lift(torsoAt(y), SPINE)), { n: NT, cap1: 6, lead1: true, m: 3 });
const hem = skin([HEM, HEM + 3.4].map((y) => lift(torsoAt(y), SPINE, 1.1)), { n: NT });
const collar = solid([K(15, 7.3, 6.7, { z: -0.3, tilt: -0.05 }), K(17.5, 6.2, 5.8, { z: -0.3, tilt: -0.09 }), K(19.4, 5.5, 5.3, { z: -0.3, tilt: -0.18 })], { n: 24 });
const neck = solid([K(13, 4.4, 4.5, { z: -0.3 }), K(18, 4.0, 4.2, { z: -0.3 }), K(21.5, 3.9, 4.1, { z: -0.2 })], { n: 16, cap1: 1.6 });

const inTorso = (x, y, z) => {
  if (y < HEM || y > TOP) return false;
  const s = torsoAt(y), dz = z - s.z;
  return Math.abs((x - s.x) / s.rx) ** s.e + Math.abs(dz / (dz >= 0 ? s.rz : s.rb)) ** s.e < 1;
};
/** A flat band round the torso in the tilted plane through A and B (x, y): the satchel strap. */
function sash(A, B, width, proud, sunk, segs) {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), U = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], N = [-U[1], U[0]];
  const C = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], at = (u, z, s) => [C[0] + U[0] * u + N[0] * s, C[1] + U[1] * u + N[1] * s, z];
  const hits = Array.from({ length: segs }, (_, i) => {
    const f = (i / segs) * TAU, du = Math.cos(f), dz = Math.sin(f), inside = (r) => inTorso(...at(du * r, dz * r, 0));
    let lo = 0, hi = 0.5;
    while (inside(hi) && hi < 60) { lo = hi; hi += 0.5; }
    for (let k = 0; k < 20; k++) { const mid = (lo + hi) / 2; if (inside(mid)) lo = mid; else hi = mid; }
    return [du * lo, dz * lo];
  });
  const pos = [], idx = [];
  hits.forEach((h, i) => {
    const p = hits[(i - 1 + segs) % segs], q = hits[(i + 1) % segs];
    let nu = q[1] - p[1], nz = p[0] - q[0];
    const l = Math.hypot(nu, nz) * Math.sign(nu * h[0] + nz * h[1] || 1);
    nu /= l; nz /= l;
    for (const [d, s] of [[-sunk, -width / 2], [proud, -width / 2], [proud, width / 2], [-sunk, width / 2]]) pos.push(...at(h[0] + nu * d, h[1] + nz * d, s));
    const a = i * 4, b = ((i + 1) % segs) * 4;
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; idx.push(a + k, a + j, b + k, a + j, b + j, b + k); }
  });
  return put({ pos, idx });   // put() turns it outward-facing
}
const strap = sash([-7.8, 17.4], [12.2, -10], 3.2, 1.3, 2.2, 56);

// Satchel on the left hip: a soft pillow under a crisp flap.
const BAG = [12.6, -6.1, -0.9], BAG_TURN = [0, 0, 4], NB = 20;
const bag = put(solid([
  K(-5, 1.9, 5.2, { e: 3 }), K(-4.4, 2.6, 5.85, { e: 3.4, steps: 1 }), K(-3.2, 2.8, 6.0, { e: 3.6, steps: 1 }),
  K(3.2, 2.8, 6.0, { e: 3.6, steps: 1 }), K(4.4, 2.6, 5.85, { e: 3.4 }), K(5, 1.9, 5.2, { e: 3 }),
], { n: NB }), BAG, BAG_TURN);
const flap = put(solid([
  K(0.3, 3.9, 6.9, { e: 3.6, hard: true, steps: 1 }), K(3.8, 3.9, 6.9, { e: 3.6 }), K(5, 3.6, 6.6, { e: 3.4 }), K(5.7, 2.8, 5.9, { e: 3 }),
], { n: NB }), BAG, BAG_TURN);

// --- arms ---------------------------------------------------------------------------------------
// A limb is one surface cut at the joint, so a straight one shows no seam and a bent one a round elbow or knee.
const NL = 20, TUCK = [0.92, 0.12];
const sleeve = solid([K(-15, 4.0), K(-9, 4.15), K(-3.5, 4.45, 4.5), K(0, 4.4)], { n: NL, cap0: -4, tuck0: TUCK, cap1: 4.4, m: 4 });
const foreSleeve = solid([K(-12.6, 3.65, 3.65, { hard: true }), K(-7, 3.8), K(0, 4.0)], { n: NL, cap1: 4, lead1: true, m: 4 });
const cuff = solid([K(-13.1, 4.8), K(-9.9, 4.85)], { n: NL, steps: 1 });
// Thumb side forward, as a swelling on a mitten.
const hand = solid([
  K(-8, 2.0, 2.4, { e: 2.5 }), K(-6.8, 2.4, 3.0, { e: 2.7 }), K(-5, 2.5, 3.5, { rb: 3.4, e: 2.8 }), K(-3.4, 2.5, 4.0, { rb: 3.4, e: 2.7 }),
  K(-2.2, 2.5, 3.8, { rb: 3.1, e: 2.5 }), K(-1, 2.5, 3.0, { rb: 2.8, e: 2.2 }), K(0.3, 2.5, 2.7),
], { n: 16, cap0: -0.9, cap1: 1.8 });

// --- legs ---------------------------------------------------------------------------------------
const pelvis = solid([K(-6.2, 8.0, 6.5, { rb: 7.2, e: 2.3 }), K(-3, 10.0, 7.4, { rb: 8.0, e: 2.3 }), K(2, 10.2, 7.5, { rb: 7.9, e: 2.3 }), K(7, 9.5, 7.0, { e: 2.3 })], { n: 24, cap0: -2.4, cap1: 2.2 });
const thigh = solid([K(-20, 4.7, 4.8), K(-12, 5.0, 5.2), K(-5, 5.4, 5.8), K(0, 5.5, 5.9)], { n: 22, cap0: -4.7, tuck0: TUCK, cap1: 5.5, m: 4 });
const trouser = solid([K(-14.3, 4.75, 5.0, { hard: true }), K(-10, 4.5, 4.65, { z: -0.1 }), K(-5, 4.6, 4.8, { z: -0.2 }), K(0, 4.7, 4.8)], { n: 22, cap1: 4.7, lead1: true, m: 4 });
const bootShaft = solid([K(-19, 4.05, 4.4), K(-15, 4.0, 4.2), K(-11, 3.9, 4.0)], { n: NL, steps: 1, cap0: -3.6 });
const FOOT = { z: 1.5, e: 2.5, k: 0.1 };
const sole = solid([K(-5, 4.5, 9.2, { ...FOOT, rb: 7.2 }), K(-2.7, 4.5, 9.2, { ...FOOT, rb: 7.2 })], { n: 24, steps: 1 });
const boot = solid([
  K(-3.2, 3.95, 8.6, { ...FOOT, rb: 6.6, hard: true, steps: 1 }), K(-1.7, 3.95, 8.6, { ...FOOT, rb: 6.6 }),
  K(-0.4, 3.9, 7.5, { ...FOOT, z: 1.3, rb: 6.0, k: 0.07 }), K(0.6, 3.8, 5.5, { z: 0.6, rb: 5.0, e: 2.3 }),
  K(1.8, 3.55, 4.2, { z: 0.1, rb: 4.0, e: 2.1 }), K(3, 3.2, 3.5),
], { n: 24, cap1: 2 });

export default {
  name: 'Smooth and simple', crease: 40,
  parts: [
    P('head', 'skin', head), P('head', 'skin', nose), ...twin('head', 'skin', ear),
    P('head', 'hair', hair), P('head', 'hat', capCrown), P('head', 'hat:accent', capBill),
    P('chest', 'skin', neck), P('chest', 'top', chest), P('spine', 'top', waist),
    P('spine', 'top:accent', hem), P('chest', 'top:accent', collar),
    ...both('arm', 'top', sleeve), ...both('fore', 'top', foreSleeve), ...both('fore', 'top:accent', cuff),
    ...both('hand', 'skin', hand),
    P('hips', 'bottom', pelvis), ...both('thigh', 'bottom', thigh), ...both('shin', 'bottom', trouser),
    ...both('shin', 'shoes', bootShaft), ...both('foot', 'shoes', boot), ...both('foot', 'shoes:accent', sole),
    P('spine', 'extra', bag), P('spine', 'extra:accent', flap), P('chest', 'extra:accent', strap),
  ],
};
