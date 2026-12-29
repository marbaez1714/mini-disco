// Body proportions: a body reshaped at rest, before it is dressed or posed. Clothes, hair, grips and poses all measure the body they
// are given, so they fit the new one as they fit the three it comes from. A shape is {id: percent of the body's own}; what is not
// in it is 100. Every bone has a map of its own (the trunk one map for all, by height), and a point follows them by its skin weights,
// so nothing tears where they meet. The soles stay on the floor.
import * as THREE from 'three';

/** The sliders, in the order they are shown: [least, most] in percent. */
export const SHAPE = {
  height: { label: 'Height', range: [80, 120] }, build: { label: 'Build', range: [80, 130] }, head: { label: 'Head', range: [80, 130] },
  shoulders: { label: 'Shoulders', range: [80, 125] }, waist: { label: 'Waist', range: [80, 140] }, hips: { label: 'Hips', range: [80, 130] },
  arms: { label: 'Arm length', range: [85, 120] }, legs: { label: 'Leg length', range: [80, 120] }, hands: { label: 'Hands', range: [80, 130] }, feet: { label: 'Feet', range: [80, 130] },
};
/** Only what differs from the body as it was made, within the sliders' ends. */
export const tidyShape = (s) => Object.fromEntries(Object.entries(SHAPE).flatMap(([id, { range: [lo, hi] }]) => { const v = Math.round(Math.min(hi, Math.max(lo, s?.[id] ?? 100))); return Number.isFinite(v) && v !== 100 ? [[id, v]] : []; }));
export const sameShape = (a, b) => Object.keys(SHAPE).every((id) => (a?.[id] ?? 100) === (b?.[id] ?? 100));

const lerp = (a, b, t) => a + (b - a) * t, ease = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
/** A smooth line through [place, value] points, level beyond the first and the last. */
const curve = (at) => (y) => { let i = 0; while (i < at.length - 2 && y > at[i + 1][0]) i++; const [[a, u], [b, v]] = [at[i], at[i + 1]]; return lerp(u, v, ease((y - a) / (b - a))); };

/** The body `b` in the build of a costume (`frame` of a mode): the same measures as the sliders, but as shares (0.5 is half) and as far as they like, and `chest`, how
 *  deep the chest is; `girth`: { 'upperarm_': [[0 to 1 along the bone, times as thick], ...] } for the parts of the limbs. Made once for each. */
export function framed(b, frame) {
  if (!frame) return b; if (!frames.has(b)) frames.set(b, new Map()); const done = frames.get(b), key = JSON.stringify(frame);
  if (!done.has(key)) done.set(key, reshape(b, Object.fromEntries(Object.entries(frame).filter(([id]) => id in SHAPE).map(([id, k]) => [id, k * 100])), undefined, frame)); return done.get(key);
}
const frames = new WeakMap();
/** The body `b` (from loadBody) in this shape: a new body of the same kind, or `b` itself when nothing changes. `soles`: how far the feet
 *  went down, if `b` is a dressed body that has to go along with its bare one. */
export function reshape(b, shape, soles, frame) {
  const own = frame ? shape : tidyShape(shape); if (!frame && !Object.keys(own).length) return b;
  const girth = (n) => { const at = frame?.girth?.[n]; return at ? curve(at) : () => 1; }, chest = frame?.chest ?? 1;
  const { height, build: g, head: skull, shoulders, waist, hips, arms, legs, hands, feet } = Object.fromEntries(Object.keys(SHAPE).map((id) => [id, (own[id] ?? 100) / 100]));
  const H = b.head, V = (...a) => new THREE.Vector3(...a), map = {};
  // the trunk: wider or narrower by height, about a line up its middle
  const at = [H.thigh_l.y, lerp(H.spine_01.y, H.spine_02.y, 0.7), H.upperarm_l.y - 3, H.neck_01.y], neck = Math.sqrt(g) * skull ** 0.4;
  const wide = curve([hips * g, waist * g, shoulders * g ** 0.4].map((v, i) => [at[i], v])), deep = curve([hips ** 0.7 * g, waist * g, shoulders ** 0.3 * g ** 0.8 * chest, neck].map((v, i) => [at[i], v]));
  const middle = curve([H.pelvis, H.spine_02, H.spine_03, H.neck_01].map((p) => [p.y, p.z]));
  // from the chest up to the neck: the neck keeps its own width, and what lies beyond it spreads out as far as the shoulder joint goes
  const joint = H.upperarm_l.x, inner = 0.35 * joint, slope = (joint * wide(at[2]) - inner * neck) / (joint - inner), rise = curve([[at[2], 0], [at[3], 1]]);
  const across = (x) => Math.sign(x) * (Math.min(Math.abs(x), inner) * neck + Math.max(0, Math.abs(x) - inner) * slope);
  const trunk = (p) => { const z = middle(p.y); return V(lerp(p.x * wide(p.y), across(p.x), rise(p.y)), p.y, z + (p.z - z) * deep(p.y)); };
  for (const n of ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'clavicle_l', 'clavicle_r']) map[n] = trunk;
  /** Everything about one joint by the same amount. */
  const whole = (joint, to, k) => (p) => p.clone().sub(joint).multiplyScalar(k).add(to);
  /** A bone from joint `a` (now at `to`) to joint `c`: `long` times as long, and as thick as `thick` says along it (0 to 1). */
  const limb = (a, c, to, long, thick) => { const d = c.clone().sub(a), l = d.length(); d.divideScalar(l); return (p) => { const q = p.clone().sub(a), t = q.dot(d); return q.addScaledVector(d, -t).multiplyScalar(thick(ease(t / l))).addScaledVector(d, t * long).add(to); }; };
  map.head = whole(H.head, trunk(H.head), skull);
  for (const s of 'lr') {
    // upper and lower part, then the hand or foot: thinner builds keep most of their wrists and ankles, which break first in print
    const chain = (up, lo, end, long, top, size) => {
      const [A, B, C] = [H[up + s], H[lo + s], H[end + s]], last = g ** 0.6 * Math.sqrt(size), thick = girth(up), thin = girth(lo);
      map[up + s] = limb(A, B, trunk(A), long, (t) => lerp(top * g, g, t) * thick(t)); const b1 = map[up + s](B);
      map[lo + s] = limb(B, C, b1, long, (t) => lerp(g, last, t) * thin(t)); map[end + s] = whole(C, map[lo + s](C), size);
    };
    chain('upperarm_', 'lowerarm_', 'hand_', arms, 1, hands); chain('thigh_', 'calf_', 'foot_', legs, hips, feet);
    map['uptwist_' + s] = map['upperarm_' + s];
  }
  const { count, si, sw, skinNames } = b, pos = new Float32Array(count * 3), maps = skinNames.map((n) => map[n]), p = V(); let was = Infinity, low = Infinity;
  for (let v = 0; v < count; v++) {
    p.fromArray(b.pos, v * 3); const q = V(); let sum = 0;
    for (let k = 0; k < 4; k++) { const w = sw[v * 4 + k]; if (w) { q.addScaledVector(maps[si[v * 4 + k]](p), w); sum += w; } }
    q.divideScalar(sum); if (Math.abs(p.x) < 1e-3) q.x = p.x;      // the middle stays the middle: clothes look for it
    q.toArray(pos, v * 3); was = Math.min(was, p.y); low = Math.min(low, q.y);
  }
  const down = soles ?? was - low, place = (q) => { q.y += down; return q.multiplyScalar(height); };
  for (let i = 0; i < pos.length; i += 3) place(p.fromArray(pos, i)).toArray(pos, i);
  if (soles !== undefined) return { ...b, pos };
  const each = (o, bone) => Object.fromEntries(Object.entries(o).map(([k, q]) => [k, place(map[bone(k)](q))]));
  const head = each(H, (k) => k), out = { ...b, pos, head, tail: each(b.tail, (k) => k), marks: each(b.marks, (k) => (/^(eye|head)/.test(k) ? 'head' : (/^(ball|toe)/.test(k) ? 'foot_' : 'hand_') + k.at(-1))) };
  // how far the hips have come out towards the hands, in degrees of the arm: standing, the arms hang that much further out (retarget.js)
  const beside = (d) => { let x = 0; for (let v = 0; v < count; v++) if (/^(pelvis|thigh)/.test(b.names[b.main[v]])) x = Math.max(x, d.pos[v * 3]); return x - d.head.upperarm_l.x; };
  out.spread = (b.spread ?? 0) + THREE.MathUtils.radToDeg(Math.max(0, beside(out) - beside(b)) / head.upperarm_l.distanceTo(head.hand_l));
  out.lift = (b.lift ?? 0) + head.pelvis.y - H.pelvis.y; out.soles = down; return out;
}
