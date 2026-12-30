// CLOWN MODE: laid over whatever the figure wears (`clown` in GARMENTS, costumes.js). A big red nose, a painted grin, tufts of hair over the ears, a
// hat far too small with a daisy in it, a ruff, pom-poms down the front, and enormous shoes. All closed solids like those in gear.js.
// They are made last and look for the outside of what is worn (`ahead`, `cast`), so the nose also goes on the front of a helmet.
// Their lumps are SOFT, so hands are not kept away from them: wool gives way (`least`), the nose and the hat stay as they are. Only the toes are hard.
// Lengths in cm on the 180 cm man. Keep what stands free 4 cm thick or more.
import * as THREE from 'three';
import { crisp, drum, flip, loft } from './gear.js';
import { SOFT, face } from './hair-more.js';
import { feet, skull } from './patches.js';

const CM = 96.57 / 180, RAD = Math.PI / 180, TRUNK = 42.9, LUMP = SOFT + 20;      // LUMP: their lumps, from here up, each piece its own
const only = (b, name) => b.skinNames.map((n) => +(n === name));
const lerp = (a, b, t) => a + (b - a) * t, soft = (shape) => crisp(shape, 180);
/** A ball along `d`. */
const ball = (o, r, d = [0, 0, 1], n = 10) => soft(drum(o, d, n, [-0.94, -0.6, 0, 0.6, 0.94].map((t) => [t * r, Math.sqrt(1 - t * t) * r])));
const CURLS = Array.from({ length: 20 }, (_, i) => { const y = 1 - (2 * i + 1) / 20, a = i * 2.39996, k = Math.sqrt(1 - y * y); return [k * Math.cos(a), y, k * Math.sin(a)]; });
/** A ball of wool: round curls all over, evenly spread. `knobs`: how much they stand out. */
const wool = (o, r, d, knobs) => {
  const { pts, idx } = drum(o, d, 18, Array.from({ length: 9 }, (_, i) => { const a = ((i + 0.55) / 9.1) * Math.PI; return [-Math.cos(a) * r, Math.sin(a) * r]; }));
  return soft({ pts: pts.map((p) => { const u = p.map((x, q) => (x - o[q]) / r), l = Math.hypot(...u) || 1, near = Math.max(...CURLS.map((c) => c.reduce((s, x, q) => s + x * u[q], 0) / l)), k = 1 + knobs * (2 * Math.cos(Math.min(1, Math.acos(Math.min(1, near)) / 0.5) * Math.PI / 2) - 1); return p.map((x, q) => o[q] + (x - o[q]) * k); }), idx });
};

function nose(b, g, { ahead }) {
  const { nose: y, U } = face(b), h = y + 1.5 * U, z = ahead(0, h, 1.6 * U), r = 3.7 * U, o = [0, h, z + 0.3 * r];
  return [{ ...ball(o, r, [0, 0, 1], 12), w: only(b, 'head'), s: [0, h, z - 4 * U], lump: LUMP }];
}

/** The grin, from cheek to cheek, with a dot at either end. */
function grin(b) {
  const F = face(b), { U, c } = F, at = (x, y, o) => { const deg = Math.atan2(x, 11) / RAD, r = Math.max(F.wide(deg, y), F.wide(deg, y - 0.8 * U)) + o * U; return [Math.sin(deg * RAD) * r, y, c[2] + Math.cos(deg * RAD) * r]; };
  const rings = [-6.4, -5.4, -3.8, -2, 0, 2, 3.8, 5.4, 6.4].map((x) => { const t = Math.abs(x) / 6.4, y = F.mouth + (-1.7 + 4.4 * t ** 2) * U, h = lerp(1.7, 0.9, t) * U; return [at(x, y - h, -2.5), at(x, y - h, 0.7), at(x, y, 1.3), at(x, y + h, 0.7), at(x, y + h, -2.5)]; });
  const dot = ball(at(6.6, F.mouth + 3.1 * U, 0), 1.7 * U, [0.5, 0, 0.9], 8), w = only(b, 'head'), s = [0, F.mouth, c[2] + 5 * U];
  return [loft(rings), dot, flip(dot)].map((x, i) => ({ ...x, w, s, lump: LUMP + 1 + i }));
}

function tufts(b, g, { cast }) {
  const { eye, k, wide, c } = skull(b), U = k * CM, R = wide * CM, w = only(b, 'head');
  // [back, up, how far out, size]: a cloud over each ear
  const puffs = [[-1.5, 3.2, 1.6, 5.2], [-0.5, 8.2, 2.6, 4.4], [-5.5, 6, 1.4, 4.6], [-4, -0.8, 0.8, 3.8], [-1.5, 4.6, 6.6, 4]];
  return puffs.flatMap(([z, y, out, r], i) => {
    const h = eye + y * U, d = c[2] + z * R, x = Math.min(cast([60 * CM, h, d], [-1, 0, 0])?.[0] ?? 9 * R, 13 * R), p = wool([x + out * R, h, d], r * R, [1, 0.3, 0], 0.09), s = [x - 4 * R, h, d];
    return [{ ...p, w, s, lump: LUMP + 4 + i * 2, least: 2 * U }, { ...flip(p), w, s: [-s[0], h, d], lump: LUMP + 5 + i * 2, least: 2 * U }];
  });
}

/** A top hat for a much smaller head, perched on one side, with a daisy growing out of it. */
function hat(b, g, { cast }) {
  const { k, c } = skull(b), U = k * CM, d = [0.42, 0.9, 0.1], l = Math.hypot(...d), u = d.map((x) => x / l), far = c.map((x, i) => x + u[i] * 60 * CM), on = cast(far, u.map((x) => -x)) ?? c, w = only(b, 'head'), s = on.map((x, i) => x - u[i] * 4 * U);
  const up = (t, side = 0) => on.map((x, i) => x + (u[i] * t + [u[1], -u[0], 0][i] * side) * U), rings = (list) => list.map(([t, r]) => [t * U, r * U]);
  const stalk = loft([[8, 0, 1.7], [15, 0.4, 1.6], [20, 1.8, 1.6], [24, 4.2, 1.6]].map(([t, o, r]) => Array.from({ length: 8 }, (_, i) => { const a = i * 45 * RAD, p = up(t, o + Math.cos(a) * r); return [p[0], p[1], p[2] + Math.sin(a) * r * U]; })));
  const head = up(24, 4.4), look = [0.35, 0.25, 0.9], n = Math.hypot(...look), f = look.map((x) => x / n), petals = soft(drum(head.map((x, i) => x - f[i] * 1.6 * U), f, 36, rings([[0, 3], [0.8, 5.6], [1.9, 6], [3, 5.6], [3.8, 4]])));
  petals.pts.forEach((p, i) => { if (i < 180) for (let q = 0; q < 3; q++) p[q] = lerp(head[q], p[q], lerp(0.72, 1, Math.sqrt(Math.abs(Math.cos(((i % 36) + 0.5) / 36 * 6 * Math.PI))))); });      // six round petals
  return [drum(up(-3), u, 16, rings([[0, 4], [2.6, 8], [5.4, 8], [5.6, 4.9]])), drum(up(0), u, 16, rings([[0, 4.8], [14.4, 5.8], [15.2, 5]])), drum(up(0), u, 16, rings([[2, 5], [2, 5.9], [6.6, 6.2], [6.6, 5]])), stalk, petals, ball(head.map((x, i) => x + f[i] * 2.2 * U), 2.3 * U, f, 8)]
    .map((x, i) => ({ ...x, w, s, lump: LUMP + 14 + i }));
}

/** A pleated ruff round the neck, lying on the shoulders of whatever is worn. */
const PLEATS = 14, FOLD = 4;      // FOLD: points in a pleat, so that it is a wave and not a zigzag
function ruff(b, g, { cast }) {
  const N = b.head.neck_01, z0 = N.z, U = (b.head.upperarm_l.y - b.head.pelvis.y) / TRUNK, y0 = b.marks.eye_l.y - 21 * U, n = PLEATS * FOLD, pts = [], idx = [];
  const w = b.skinNames.map((x) => (x === 'spine_03' ? 0.75 : x === 'neck_01' ? 0.25 : 0));
  const wave = (i) => -Math.cos((i / FOLD) * 2 * Math.PI), lay = Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI, y = cast([Math.sin(a) * 13 * U, y0 + 20 * U, z0 + Math.cos(a) * 13 * U], [0, -1, 0])?.[1] ?? -Infinity; return Math.min(y0 + 1 * U, Math.max(y0 - 5.5 * U, y)); });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, y = [-2, -1, 0, 1, 2].reduce((s, k) => s + lay[(i + n + k) % n] * (3 - Math.abs(k)), 0) / 9, up = wave(i), r = 15.5 + up * 0.8;
    for (const [d, h] of [[4, y0 - 1.6 * U], [10, lerp(y0, y, 0.6) + (up * 1.3 - 1.4) * U], [r, y + (up * 2.1 - 0.4) * U], [r, y + (up * 2.1 + 3.6) * U], [10, lerp(y0, y, 0.6) + (up * 1.3 + 3.4) * U], [4, y0 + 3 * U]]) pts.push([Math.sin(a) * d * U, h, z0 + Math.cos(a) * d * U]);
    for (let k = 0; k < 6; k++) { const A = i * 6 + k, B = i * 6 + (k + 1) % 6, C = ((i + 1) % n) * 6 + (k + 1) % 6, D = ((i + 1) % n) * 6 + k; idx.push(A, C, B, A, D, C); }
  }
  let v = 0; for (let i = 0; i < idx.length; i += 3) { const [p, q, r] = [pts[idx[i]], pts[idx[i + 1]], pts[idx[i + 2]]]; v += p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0]); }
  if (v < 0) idx.reverse();
  return [{ pts, idx, w, s: [0, y0 - 3 * U, z0], lump: LUMP + 20, crisp: 180 }];
}

function pompoms(b, g, { ahead }) {
  const hips = b.head.pelvis.y, U = (b.head.upperarm_l.y - hips) / TRUNK, bones = ['pelvis', 'spine_01', 'spine_02', 'spine_03'];
  return [33, 21.5, 10].map((y, i) => {
    const h = hips + y * U, r = 3.8 * U, z = ahead(0, h, 2 * U), on = bones.findLast((n) => b.head[n].y <= h) ?? 'pelvis';
    return { ...wool([0, h, z + 0.35 * r], r, [0, 0, 1], 0.08), w: only(b, on), s: [0, h, z - 5 * U], lump: LUMP + 21 + i, least: 2 * U };
  });
}

/** The toe of a clown shoe: a balloon on the end of it, flat underneath, and a bow on the instep. Seen from the heel: [how far past the toes, half its width, height]. */
const BULB = [[-9, 4, 6], [-7, 6.4, 9.4], [-2, 8.4, 12.6], [5, 9.2, 13.6], [11, 8, 11.6], [14.6, 5.4, 8.2], [16.6, 3, 5]];
function toes(b) {
  return ['l', 'r'].flatMap((s) => {
    const F = feet(b)[s], w = only(b, 'foot_' + s), mid = F.sides(lerp(F.u0, F.u1, 0.75)).reduce((p, q) => p + q) / 2, hub = F.to(F.u1, 3 * CM, mid);
    const at = (u, y, v) => F.to(F.u1 + u * CM, y * CM, mid + v * CM), bulb = soft(loft(BULB.map(([u, r, h]) => [[-0.72, 0], [0.72, 0], [1, 0.3], [0.94, 0.66], [0.55, 0.95], [0, 1.02], [-0.55, 0.95], [-0.94, 0.66], [-1, 0.3]].map(([x, y]) => at(u, y * h, x * r)))));
    const loop = (x) => soft(loft([[0, 1.3], [1.7, 2.1], [3.4, 3], [5.2, 3.5], [6.6, 3.5], [7.5, 2.5]].map(([v, r]) => [[-0.8, -1], [0.8, -1], [1.05, -0.7], [1.05, 0.7], [0.8, 1], [-0.8, 1], [-1.05, 0.7], [-1.05, -0.7]].map(([p, q]) => at(-11 + p * Math.min(r, 2), 10.6 + q * r, v * x)))));
    return [bulb, loop(1), loop(-1), ball(at(-11, 10.8, 0), 2.6 * CM, [0, 1, 0], 8)].map((x) => ({ ...x, w, s: hub }));
  });
}

const toesOf = new WeakMap(), HINGE = -5, GIVE = 0.4 * CM, STEP = 4, MOST = 130;      // GIVE: how much of a toe the floor may take; STEP, MOST: degrees
/** The toes are longer than the feet the poses were made for. Where one would go through the floor it bends at the ball of the foot, up or down,
 *  whichever is less, instead of being cut flat. `P`: the posed points of the dressed figure `d`. */
export function curlToes(body, d, P) {
  if (!toesOf.has(d)) {
    // the points that bend, per foot: of a clown shoe only the balloon, the first of its four pieces; of any other foot all of them
    const by = new Map(), feetOf = { l: new Set(), r: new Set() }; d.parts?.forEach((p, t) => { if (p === 'clown.toes' || p?.endsWith('.paws')) for (let k = 0; k < 3; k++) { const v = d.idx[t * 3 + k], l = d.lump[v]; if (!by.has(l)) by.set(l, { on: new Set(), all: p !== 'clown.toes' }); by.get(l).on.add(v); } });
    [...by.keys()].sort((p, q) => p - q).forEach((l, i) => { const { on, all } = by.get(l); if (all || i % 4 === 0) for (const v of on) feetOf[i < by.size / 2 ? 'l' : 'r'].add(v); });
    toesOf.set(d, ['l', 'r'].filter((s) => feetOf[s].size).map((s) => { const F = feet(body.data)[s], a = F.to(0, 0, 0), b = F.to(0, 0, 1), mid = F.sides(lerp(F.u0, F.u1, 0.75)).reduce((p, q) => p + q) / 2; return { on: [...feetOf[s]], bone: 'foot_' + s, hub: new THREE.Vector3(...F.to(F.u1 + HINGE * CM, 3 * CM, mid)), side: new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]) }; }));
  }
  for (const { on, bone, hub, side } of toesOf.get(d)) {
    const o = body.carry(bone, hub), n = side.clone().applyQuaternion(body.turn(bone)).normalize(), p = new THREE.Vector3(), at = (v) => p.fromArray(P, v * 3).sub(o);
    const low = (deg) => { let y = Infinity; for (const v of on) y = Math.min(y, at(v).applyAxisAngle(n, deg * RAD).y); return y + o.y; };
    let best = 0; if (low(0) < -GIVE) { let high = low(0); for (let a = STEP; a <= MOST; a += STEP) { const [i, y] = [a, -a].map((x) => [x, low(x)]).sort((p, q) => q[1] - p[1])[0]; if (y > high) { high = y; best = i; } if (y >= -GIVE) break; } }
    if (best) for (const v of on) at(v).applyAxisAngle(n, best * RAD).add(o).toArray(P, v * 3);
  }
}

/** The rolled edge of a glove round either wrist, over the end of a sleeve. The gloves themselves are the figure's own hands grown fatter: hands.js. */
function cuffs(b) {
  return ['l', 'r'].map((s, i) => {
    const w = b.head['hand_' + s], e = b.head['lowerarm_' + s], d = w.clone().sub(e).normalize(), U = b.marks['tip_' + s].distanceTo(w) / 27.5, o = w.clone().addScaledVector(d, -1.5 * U).toArray();
    return { ...drum(o, d.toArray(), 12, [[-3.4, 5], [-2.4, 7], [0, 7.8], [2.4, 7], [3.4, 5]].map(([t, r]) => [t * U, r * U])), w: only(b, 'lowerarm_' + s), s: o, lump: LUMP + 24 + i };
  });
}

export const CLOWN = { nose, grin, tufts, tinyhat: hat, ruff, pompoms, toes, cuffs };
/** CLOWN MODE for GARMENTS. Its shoes take the place of the ones that are worn, for as long as it lasts. */
export const CLOWN_MODE = { label: 'Clown mode', slot: 'mode', pose: 'juggle', cries: ['HONK!', 'Honk honk!', 'MEEP!', 'AROOGA!', 'Parp.'], sound: 'honk', boop: ['nose', 0], hands: { long: 1.25, wide: 1.5, thick: 1.55, tip: 1.15 }, parts: {
  nose: { solid: 'nose' }, grin: { solid: 'grin' }, tufts: { solid: 'tufts' }, hat: { solid: 'tinyhat' }, ruff: { solid: 'ruff' }, pompoms: { solid: 'pompoms' }, toes: { solid: 'toes' }, cuffs: { solid: 'cuffs' },
  shoes: { patch: 'shoe', top: 11.5, ease: 2.2, toe: 5, upper: [[0, 8.6], [0.3, 8.4], [0.54, 7.8], [0.72, 7], [1, 6]], vamp: [7, 7.6, 9.4, 9.8], spring: 0, arch: 1.3, sole: 2.8, welt: 1 } } };
