// Body2: the app's figure reshaped to the body measured from docs/body2/a (see docs/body2/SWITCH-PLAN.md).
//
// Every part is still built by src/look/ on the old body, in its bone's space. warp(bone, geo) then moves each
// point to the same place on the new body: along a limb by the fraction of its length, across it by mapping the old
// bare and dressed sections onto the new ones (piecewise linear, so what was between skin and cloth stays between,
// and anything beyond the cloth keeps its distance). The trunk maps by height, with the neck kept as an inner column
// so collars and the neck itself are not squeezed by the shoulders. The head, hands and feet scale as a whole.
// The new sections are the measurements in docs/body2/app/fit.json (src/body2/measure_app.py), lightly smoothed.
import { LIMB, PELVIS, SKIN, TORSO } from '../look/body.js';
import { profile } from '../look/kit.js';

const { abs, sign, min, max, hypot } = Math;
const lerp = (a, b, t) => a + (b - a) * t;

// --- the two skeletons, rest pose, joint positions in world space ------------------------------------------------
// OLD is the body the wardrobe was designed on (src/look/body.js: LEN, JOINT, SPINE, NECK), which every part is
// built in. RIG is src/rig.js without body2: its later adult proportions (arm 17.5, shin 21.5...) never reached the
// wardrobe, which is why parts part at the joints there. NEW is docs/body2/a/joints.json, the head pivot raised so
// the eyes land at 89.5.
export const NEW = {
  hipY: 53.12, spine: 4.38, chest: 8.8, head: [0, 16.5, 2.6], shoulder: [9.87, 11.3, 0.985], hip: [5.7, -2, -0.41],
  arm: [13.96, 15.04], leg: [23.14, 24.11],
};
NEW.ankle = NEW.hipY + NEW.hip[1] - NEW.leg[0] - NEW.leg[1]; // ground under the ankle: 3.87
const OLD = { hipY: 46, spine: 4.5, chest: 9.5, head: [0, 18, 0], shoulder: [12, 14, 0], hip: [5.5, -2, 0], arm: [15, 13.5], leg: [20, 19], ankle: 5 };
const RIG = { hipY: 52, spine: 4.5, chest: 9, head: [0, 16.5, 0], shoulder: [9.5, 12.5, 0], hip: [4.7, -2, 0], arm: [17.5, 14.5], leg: [23.5, 21.5], ankle: 5 };
const originY = (S) => ({ hips: S.hipY, spine: S.hipY + S.spine, chest: S.hipY + S.spine + S.chest });

// --- piecewise linear helpers --------------------------------------------------------------------------------
/** y at x on a polyline of [x, y] pairs, the end slopes carried on. */
function poly(pts, x) {
  let i = 0;
  while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
  const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}
/** Rows [key, ...values] → values at key, interpolated, clamped at the ends. */
function table(rows) {
  return (k) => {
    if (k <= rows[0][0]) return rows[0].slice(1);
    if (k >= rows.at(-1)[0]) return rows.at(-1).slice(1);
    let i = 0;
    while (k > rows[i + 1][0]) i++;
    const a = rows[i], b = rows[i + 1], t = (k - a[0]) / (b[0] - a[0]);
    return a.slice(1).map((v, j) => lerp(v, b[j + 1], t));
  };
}
/** A distance from a centre through control pairs [old, new] (rising), from 0, slope 1 past the last. */
function radial(d, ctl) {
  let po = 0, pn = 0;
  for (const [o, n] of ctl) {
    if (d <= o) return pn + ((d - po) * (n - pn)) / (o - po);
    po = o; pn = n;
  }
  return pn + (d - po);
}
/** Map x (symmetric) and z (front and back of a centre) through matched old/new sections. */
function across(x, z, layers) {
  // layers: list of { o: [rx, rf, rb, z, x], n: [...] }, innermost first; the first one's centre is the centre.
  const zo = layers[0].o[3], zn = layers[0].n[3], xo = layers[0].o[4] ?? 0, xn = layers[0].n[4] ?? 0;
  const X = layers.map((l) => [l.o[0], l.n[0]]);
  const F = layers.map((l) => [l.o[3] + l.o[1] - zo, l.n[3] + l.n[1] - zn]);
  const B = layers.map((l) => [zo - (l.o[3] - l.o[2]), zn - (l.n[3] - l.n[2])]);
  const ok = (c) => c.every(([o, n], i) => o > 0 && n > 0 && (i === 0 || (o > c[i - 1][0] && n > c[i - 1][1])));
  const pick = (c) => (ok(c) ? c : [c.at(-1)]); // a layer that crosses another is dropped: the outermost wins
  const dz = z - zo, dx = x - xo;
  return [xn + sign(dx) * radial(abs(dx), pick(X)), dz >= 0 ? zn + radial(dz, pick(F)) : zn - radial(-dz, pick(B))];
}
const sec = (s) => [s.rx, s.rz, s.rb, s.z, s.x];

// --- trunk: hips, spine and chest ------------------------------------------------------------------------------
// Old height (world) to new height.
// Landmarks: crotch, hip joints, hips, spine (waist), chest, shoulder joints, top of the torso, top of the neck.
const TRUNK_Y = [[30, 37.2], [39.6, 46.8], [44, 51.12], [46, 53.12], [50.5, 57.5], [60, 66.3], [74, 77.6], [78.2, 82.0], [81.3, 85.1], [100, 101]];
// New dressed trunk by new height: [y, rx, front, back, centre z]. Jeans below 51, the polo above, the shoulders to
// the arm's ball (the hanging sleeve left out), the trapezius down to the neck.
const TRUNK_NEW = table([
  [44.5, 9.6, 5.0, 5.6, 1.8], [46, 9.4, 4.8, 6.0, 1.9], [48.5, 9.1, 4.8, 6.6, 1.8], [51, 8.8, 4.9, 7.1, 1.9],
  [53, 8.7, 5.4, 7.0, 1.7], [55, 8.3, 5.7, 6.2, 1.5], [57.5, 8.1, 5.5, 6.0, 1.6], [61, 8.0, 5.6, 5.6, 1.5],
  [66.3, 7.8, 6.1, 5.1, 1.0], [70.5, 8.0, 6.3, 5.3, 1.1], [73.3, 9.6, 6.0, 5.4, 1.0], [76, 11.4, 5.2, 5.3, 0.9],
  [77.6, 11.7, 4.5, 5.0, 1.0], [79.8, 11.0, 4.2, 4.6, 0.8], [81.0, 8.4, 4.3, 3.8, 0.7], [82.0, 6.2, 4.4, 3.4, 1.0], [83.0, 5.0, 4.5, 3.2, 1.1],
]);
const torsoAt = profile(TORSO), pelvisAt = profile(PELVIS);
const O_Y = originY(OLD), N_Y = originY(NEW);
const TRUNK_NEW_X = (y) => [...TRUNK_NEW(y), 0];
const trunkOld = (y) => sec(y >= O_Y.spine ? torsoAt(y - O_Y.chest) : pelvisAt(y - O_Y.hips));
// The neck (src/look/body.js, on the chest bone): old keys, and the new neck by new height.
const NECK_OLD = profile([{ y: 13, rx: 4.3, rz: 4.4, rb: 4.4, z: -0.3 }, { y: 18, rx: 4.0, rz: 4.1, rb: 4.1, z: -0.3 }, { y: 20.2, rx: 3.9, rz: 3.9, rb: 3.9, z: -0.4 }, { y: 21.3, rx: 3.35, rz: 3.35, rb: 3.35, z: 0 }].map((k) => ({ x: 0, e: 2, tilt: 0, k: 0, ...k })));
// Near its top the neck shrinks as the head does (0.7), so a nodding head still hides its end.
const NECK_NEW = table([[77.6, 3.8, 3.6, 3.6, 0.8], [82.5, 3.55, 3.35, 3.35, 1.3], [85.1, 2.6, 2.5, 2.5, 2.3]]);
const NECK_FROM = O_Y.chest + 13, NECK_FADE = 3; // the neck control fades in over 3 below where the old neck starts

// Tabulated per 0.05 of old height: the matched sections, so warping a part is cheap.
const T0 = 28, T1 = 102, TS = 0.05, TRUNK = [];
for (let y = T0; y <= T1 + 1e-9; y += TS) {
  const yn = poly(TRUNK_Y, y), to = trunkOld(y), tn = TRUNK_NEW_X(yn);
  const layers = [{ o: to, n: tn }];
  const w = min(1, max(0, (y - (NECK_FROM - NECK_FADE)) / NECK_FADE));
  if (w > 0) {
    const no = sec(NECK_OLD(y - O_Y.chest)), nn = [...NECK_NEW(yn), 0], k = to.map((v, i) => (i < 3 ? tn[i] / v : 0));
    // At w = 0 the neck just shrinks with the trunk; at w = 1 it is the new neck.
    const n = no.map((v, i) => (i < 3 ? lerp(v * k[i], nn[i], w) : i === 3 ? lerp(tn[3] + (v - to[3]), nn[3], w) : 0));
    layers.unshift({ o: no, n });
  }
  TRUNK.push({ yn, layers });
}
function trunkPoint(bone, [x, y, z]) {
  const yo = y + O_Y[bone], f = min(TRUNK.length - 1.001, max(0, (yo - T0) / TS)), i = Math.floor(f), t = f - i;
  const a = TRUNK[i], b = TRUNK[i + 1];
  const mix = a.layers.length === b.layers.length ? a.layers.map((l, j) => ({ o: l.o.map((v, k) => lerp(v, b.layers[j].o[k], t)), n: l.n.map((v, k) => lerp(v, b.layers[j].n[k], t)) })) : (t < 0.5 ? a : b).layers;
  const [nx, nz] = across(x, z, mix);
  return [nx, poly(TRUNK_Y, yo) - N_Y[bone], nz];
}

// --- limbs: arm, fore, thigh, shin ---------------------------------------------------------------------------
// New bare sections by fraction of the bone's length from its top joint: [t, rx, front, back, centre z, centre x]
// (x: the measured middle of the limb, inward of the bone line for the thigh and arm); and how far
// the dressed limb (sleeve, trouser leg) stands off it. Matching rows meet at each joint.
const LIMBS = {
  // The thigh's top stays inside the hips (pelvis front 6.8, side 8.8 at the hip joints), or it draws briefs on the
  // trousers. top: how much of the shoulder ball above the joint stays (body2's deltoid tops out about 2.6 over the joint).
  arm: { old: OLD.arm[0], len: NEW.arm[0], d: 0.6, top: 0.62, bare: [[0, 3.3, 3.5, 3.5, 0.4, -0.4], [0.3, 3.0, 3.4, 3.2, 0.5, -0.5], [0.6, 2.9, 3.4, 3.0, 0.6, -0.5], [0.85, 2.75, 3.3, 2.8, 0.7, -0.5], [1, 2.6, 3.1, 2.7, 0.8, -0.5]] },
  fore: { old: OLD.arm[1], len: NEW.arm[1], d: 0.6, bare: [[0, 2.6, 3.1, 2.7, 0.8, -0.5], [0.2, 2.5, 2.7, 2.4, 0.4, -0.3], [0.4, 2.3, 2.35, 2.1, 0.15, -0.1], [0.6, 1.95, 2.0, 1.85, 0.05, 0], [0.8, 1.7, 1.75, 1.7, 0.1, 0], [1, 1.6, 1.6, 1.6, 0.15, 0]] },
  thigh: { old: OLD.leg[0], len: NEW.leg[0], d: 0.45, top: 0.85, bare: [[0, 3.6, 4.2, 4.8, 1.6, -1.2], [0.15, 4.1, 4.6, 4.7, 1.45, -1.1], [0.3, 4.4, 4.9, 4.5, 1.3, -1.0], [0.5, 4.3, 4.6, 4.5, 1.3, -0.6], [0.7, 3.7, 3.9, 3.9, 0.9, -0.45], [0.85, 3.2, 3.9, 3.0, -0.2, -0.3], [1, 2.9, 3.7, 3.0, -0.9, 0]] },
  shin: { old: OLD.leg[1], len: NEW.leg[1], d: 0.45, bare: [[0, 2.9, 3.7, 3.0, -0.9, 0], [0.2, 3.0, 3.5, 3.2, -1.6, 0.3], [0.4, 3.0, 3.2, 3.1, -1.5, 0.4], [0.6, 2.4, 2.6, 2.5, -1.0, 0.4], [0.8, 1.9, 2.3, 2.2, -0.6, 0.4], [1, 1.7, 2.2, 2.2, -0.3, 0.3]] },
};
for (const [half, L] of Object.entries(LIMBS)) {
  const skin = profile(SKIN[half]), cloth = profile(LIMB[half]), bare = table(L.bare);
  L.at = [];
  for (let i = 0; i <= 100; i++) {
    const t = i / 100, y = -t * L.old, b = bare(t);
    L.at.push([{ o: sec(skin(y)), n: b }, { o: sec(cloth(y)), n: [b[0] + L.d, b[1] + L.d, b[2] + L.d, b[3], b[4]] }]);
  }
  const ratio = (l) => (l[1].n[0] + l[1].n[1] + l[1].n[2]) / (l[1].o[0] + l[1].o[1] + l[1].o[2]);
  L.k0 = L.top ?? ratio(L.at[0]); L.k1 = ratio(L.at[100]);
}
function limbPoint(half, [x, y, z]) {
  const L = LIMBS[half], t = min(1, max(0, -y / L.old)), f = t * 100, i = min(99, Math.floor(f)), u = f - i;
  const layers = L.at[i].map((l, j) => ({ o: l.o.map((v, k) => lerp(v, L.at[i + 1][j].o[k], u)), n: l.n.map((v, k) => lerp(v, L.at[i + 1][j].n[k], u)) }));
  const [nx, nz] = across(x, z, layers);
  const ny = y > 0 ? y * L.k0 : y < -L.old ? -L.len + (y + L.old) * L.k1 : (y / L.old) * L.len;
  return [nx, ny, nz];
}

// --- head, hands, feet: whole --------------------------------------------------------------------------------
const HEAD = 0.7; // the new head is 0.7 of the old in every direction (width 8.9, chin to crown 12.3)
const HAND = [0.75, 1, 0.68], FOOT = [0.8, NEW.ankle / OLD.ankle, 0.92];

/** A point in an old bone's space, moved to the same place on the new body in that bone's space. */
export function warpPoint(bone, p) {
  const kind = bone.replace(/[LR]$/, '');
  if (kind in O_Y) return trunkPoint(kind, p);
  // Right-hand bones carry mirrored parts: their inside (towards the body's middle) is +x, so mirror the map too.
  if (kind in LIMBS) { if (!bone.endsWith('R')) return limbPoint(kind, p); const q = limbPoint(kind, [-p[0], p[1], p[2]]); return [-q[0], q[1], q[2]]; }
  if (kind === 'head') return p.map((v) => v * HEAD);
  if (kind === 'hand') return p.map((v, i) => v * HAND[i]);
  if (kind === 'foot') return p.map((v, i) => v * FOOT[i]);
  return p;
}
/** How big a sphere of radius r at p ends up: the mean of its reach along x and both ways along z. */
export function warpRadius(bone, p, r) {
  const c = warpPoint(bone, p), go = (d) => hypot(...warpPoint(bone, p.map((v, i) => v + d[i] * r)).map((v, i) => v - c[i]));
  return (go([1, 0, 0]) + go([0, 0, 1]) + go([0, 0, -1])) / 3;
}
export const warpPos = (bone, pos) => {
  const out = new Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    const q = warpPoint(bone, [pos[i], pos[i + 1], pos[i + 2]]);
    out[i] = q[0]; out[i + 1] = q[1]; out[i + 2] = q[2];
  }
  return out;
};
// The rig's own capsules and handles are in RIG's bone spaces: bring them to OLD's first.
const R_Y = originY(RIG);
const RIG_TO_OLD = [[RIG.hipY - 10, O_Y.hips - 10], [RIG.hipY + RIG.hip[1], O_Y.hips + OLD.hip[1]], [R_Y.hips, O_Y.hips], [R_Y.spine, O_Y.spine], [R_Y.chest, O_Y.chest],
  [R_Y.chest + RIG.shoulder[1], O_Y.chest + OLD.shoulder[1]], [R_Y.chest + RIG.head[1], O_Y.chest + OLD.head[1]], [R_Y.chest + RIG.head[1] + 20, O_Y.chest + OLD.head[1] + 20]];
const RIG_LEN = { arm: RIG.arm[0] / OLD.arm[0], fore: RIG.arm[1] / OLD.arm[1], thigh: RIG.leg[0] / OLD.leg[0], shin: RIG.leg[1] / OLD.leg[1] };
function rigToOld(bone, [x, y, z]) {
  const kind = bone.replace(/[LR]$/, '');
  if (kind in O_Y) return [x, poly(RIG_TO_OLD, y + R_Y[kind]) - O_Y[kind], z];
  if (kind in RIG_LEN) return [x, y / RIG_LEN[kind], z];
  return [x, y, z];
}
/** A point in a bone's space of the rig without body2, on the new body. */
export const warpRigPoint = (bone, p) => warpPoint(bone, rigToOld(bone, p));
/** A rig capsule [bone, from, to, radius] (src/rig.js), on the new body. */
export const warpRigCapsule = ([bone, a, b, r]) => warpCapsule([bone, rigToOld(bone, a), rigToOld(bone, b), r]);
/** A capsule [bone, from, to, radius] on the old body, on the new one. */
export const warpCapsule = ([bone, a, b, r]) => [bone, warpPoint(bone, a), warpPoint(bone, b), (warpRadius(bone, a, r) + warpRadius(bone, b, r)) / 2];
