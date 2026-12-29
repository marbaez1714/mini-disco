// Props: one in each hand, or none. A prop is a few closed solids with big flat facets. It is laid in the palm here, sunk in a little,
// so prop and hand print as one piece; then the fingers and thumb close round it (grip.js).
// Everything is worked out in the hand's own terms, [along the fingers, out of the palm, towards the thumb], in units of
// the man's hand (his fingertips are 11.4 from the wrist), so one entry fits both hands and all three bodies. The props themselves are
// drawn in units of their own, SIZE of those: change it to make every prop larger or smaller.
//
// Every prop has a few grips (`grips` in its entry), each with a name and a hold of its own: a mug by its handle, round its side, from above, on the
// palm. The user picks one, and what a hand holds is written 'mug:rim', the prop and its grip ('mug' alone is its first grip). A grip is fixed: the
// prop lies in the hand in one place, and neither it nor the fingers move when the figure is posed. Only this follows the pose:
//   - a bag or a toolbox hung from its handle swings on it to hang down (`swings`); the hand stays shut round the handle as it is;
//   - a stick, umbrella or staff held to stand on (`stands`) is a little longer or shorter, so that it reaches the floor;
//   - what goes through the floor is cut off there.
// If it goes through the body in some pose, it stays where it is and `body.crowded` says so: the panel then suggests another grip (`fitting`).
//
// To add a prop, add an entry to PROPS: the app's buttons and the tests pick it up. Keep every part 2.4 or thicker (0.8 mm on the 32 mm man; only the
// walls of the mug, phone and bag are thinner): test/thin.mjs checks it. A hand is
// about 7.5 wide in a prop's own units: leave a handle that long. A grip has a `label`, `ways` (where the prop lies in the hand, see ways.js) and a
// `hold`: what each finger and the thumb do on it, in the prop's own terms and without angles (the list is at the top of grip.js).
// `upright`: it is best kept that way up, so a hand that takes it starts with a grip that does; `room`: how much of the prop may be inside the body before it counts as in the way.
import * as THREE from 'three';
import { FANTASY } from './props-fantasy.js';
import { everyday } from './props-everyday.js';
import { more } from './props-more.js';
import { applyGrips, close, feels, handShape, places, skin, weld } from './grip.js';
import { SOFT } from './hair-more.js';
import { about, ALONG, crook, fist, held, hugged, hung, OUT, swung, THUMB, tray, V } from './ways.js';
import { web } from './web.js';

export const HANDS = { l: 'Left', r: 'Right' };

// --- solids: closed, a few points each -----------------------------------------------------------------------------------
/** Rings of points joined up, closed at both ends. Every ring has the same number of points and is convex. */
function loft(rings) {
  const n = rings[0].length, idx = [];
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; idx.push(a, b, b + n, a, b + n, a + n); }
  const top = (rings.length - 1) * n; for (let i = 1; i + 1 < n; i++) idx.push(0, i + 1, i, top, top + i, top + i + 1);
  return { pts: rings.flat(), idx };
}
/** A ring round the upright axis: `n` corners, `r` from the middle of a side. */
const round = (n, r, y) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * Math.PI, k = r / Math.cos(Math.PI / n); return V(Math.cos(a) * k, y, Math.sin(a) * k); });
const oblong = (x, z, y) => [V(-x, y, -z), V(x, y, -z), V(x, y, z), V(-x, y, z)];
/** A bar along a bent line in the x-y plane, `t` thick that way and `w` thick across, with mitred corners. */
function bar(line, t, w = t) {
  const at = line.map(([x, y]) => V(x, y, 0));
  return loft(at.map((p, i) => {
    const a = (at[i - 1] ? p.clone().sub(at[i - 1]) : at[1].clone().sub(p)).normalize(), b = (at[i + 1] ? at[i + 1].clone().sub(p) : a.clone()).normalize();
    const m = a.clone().add(b).normalize(), side = V(-m.y, m.x, 0).multiplyScalar(t / 2 / m.dot(a)), z = V(0, 0, w / 2);
    return [p.clone().add(side).add(z), p.clone().add(side).sub(z), p.clone().sub(side).sub(z), p.clone().sub(side).add(z)];
  }));
}

/** A round bar along the x axis: the axle of what swings, so it lies the same in the hand whichever way it hangs. */
const tube = (r, half) => loft([-half, half].map((x) => round(8, r, 0).map((p) => V(x, p.x, p.z))));

// --- the first props ------------------------------------------------------------------------------------------------------
const SIZE = 1;

// Mug: 0 to TALL upright, its handle towards +x. Two fingers go through the handle: LOOP is the middle of its bar, between ARMS up and down.
const TALL = 7.8, WIDE = 2.6, LOOP = WIDE + 2.95, ARMS = [1.3, 6.6], EAR = 1.5;
const mug = [
  loft([round(12, WIDE - 0.35, 0), round(12, WIDE, TALL), round(12, WIDE - 1.35, TALL), round(12, WIDE - 1.5, TALL - 1.8)]),
  bar([[WIDE - 1, ARMS[1]], [LOOP, ARMS[1]], [LOOP, ARMS[0]], [WIDE - 1, ARMS[0]]], EAR, 1.7),
];
/** By its handle, the first two fingers through it. */
const byEar = ({ palm, between }) => [[0, 0], [10, 0], [-10, 0], [0, 15], [0, -15], [10, 15], [-10, 15], [20, 0]].map(([a, b]) => {
  const y = about(THUMB, OUT, a), x = about(about(ALONG, OUT, a), y, b).negate();
  return held(palm(EAR / 2).addScaledVector(THUMB, between).addScaledVector(x, -LOOP).addScaledVector(y, -(ARMS[0] + ARMS[1]) / 2), y, x);
});

// Phone: x across, y along, z out of the screen; its back is at 0.
const card = (x, y, z, cut) => [[-x + cut, -y], [x - cut, -y], [x, -y + cut], [x, y - cut], [x - cut, y], [-x + cut, y], [-x, y - cut], [-x, -y + cut]].map(([a, b]) => V(a, b, z));
const PW = 2.6, PH = 5.1, PT = 2.1, phone = [loft([card(PW, PH, 0, 0.9), card(PW, PH, PT, 0.9), card(PW - 0.75, PH - 0.9, PT, 0.5), card(PW - 0.75, PH - 0.9, PT - 0.5, 0.5)])];
/** Its back on the fingers. `turn`: from along the fingers (0) to across the hand (90); `up`: how far it is pushed up along itself; `along`: how far from the wrist it lies. */
const onFingers = ({ turn, up = 0, along = 7.1 }) => ({ pads }) => [0, 8, -8].flatMap((a) => [0, 0.2].map((d) => { const z = about(OUT, THUMB, -4), y = about(about(ALONG, THUMB, -4), z, -turn - a); return { ...held(V(along, pads - 0.1 - d, 0).addScaledVector(y, up), y, y.clone().cross(z)), z }; }));

// Walking stick: its handle along x, the shaft down from the origin.
const CANE = 1.45;
const stick = ({ length }) => [
  loft([round(6, CANE - 0.05, -length), round(6, CANE - 0.05, 0.4)]),
  loft([[-1.9, CANE - 0.35], [-1.2, CANE], [8, CANE], [9, CANE - 0.35]].map(([x, r]) => round(6, r, 0).map((p) => V(x, p.x, p.z)))),
];

// Shopping bag: the strap's top bar is at the origin and the bag hangs below it.
const DROP = 5.6, DEEP = 12;
const bag = [
  loft([oblong(5.8, 2.5, -DROP - DEEP), oblong(6.6, 3, -DROP), oblong(5.3, 1.65, -DROP), oblong(5.2, 1.55, -DROP - 1.6)]),
  tube(1.1, 5.9),
  ...[-1, 1].map((s) => bar([[5.1 * s, -DROP - 3], [4.9 * s, 0.8]], 2, 2.2)),
];

// --- the props and their grips --------------------------------------------------------------------------------------------
const SPREAD = [14, 5, -5, -14].map((lean) => ({ as: 'wrap', lean })), axle = () => [tube(1.1, 5.9)];
export const PROPS = {
  mug: { label: 'Mug', upright: true, solids: () => mug, room: 0.22, grips: {
    handle: { label: 'By the handle', ways: byEar, hold: { fingers: ['curl', 'curl', 'wrap', 'wrap'], thumb: { on: [LOOP - 1, ARMS[1] + EAR / 2, 0] } } },      // the first two fingers through it, the thumb on top
    side: { label: 'Round the side', ways: fist({ r: WIDE, at: 2.9, turn: 90 }), hold: { fingers: [{ as: 'wrap', lean: 8 }, 'wrap', { as: 'wrap', lean: -4 }, { as: 'wrap', lean: -10 }], thumb: 'meet' } },
    rim: { label: 'From above', ways: tray({ foot: -TALL, up: OUT.clone().negate(), x: THUMB.clone().negate(), along: 6.6 }), hold: { fingers: SPREAD, thumb: 'meet' } },
    palm: { label: 'On the palm', ways: tray({ foot: 0, along: 6.4, x: V(0.7, 0, -0.7) }), hold: { fingers: [12, 4, -4, -12].map((lean) => ({ as: 'flat', lean })), thumb: 'meet' } },
  } },
  phone: { label: 'Phone', solids: () => phone, room: 0.3, grips: {
    read: { label: 'Reading', ways: onFingers({ turn: 70, up: 1.5 }), hold: { fingers: 'wrap', thumb: { on: [-0.6, 0, PT - 0.5] } } },
    call: { label: 'On a call', ways: onFingers({ turn: 28, along: 6.6 }), hold: { fingers: 'wrap', thumb: { line: [0, 1, 0] } } },
    photo: { label: 'Taking a photo', ways: onFingers({ turn: 0, along: 10.4 }), hold: { fingers: [10, 3, -4, -12].map((lean) => ({ as: 'flat', lean })), thumb: 'meet' } },
    selfie: { label: 'Selfie', ways: onFingers({ turn: 90, up: 3.4 }), hold: { fingers: [{ as: 'flat', lean: 10 }, 'wrap', 'wrap', 'wrap'], thumb: { line: [0, 1, 0] } } },
  } },
  stick: { label: 'Stick', upright: true, solids: stick, room: 0.5, grips: {
    handle: { label: 'By the handle', stands: 'length', ways: crook({ r: CANE, lean: 5 }), hold: { fingers: 'wrap', thumb: { line: [1, 0, 0] } } },      // the thumb along the top of it
    lean: { label: 'Leaning on it', stands: 'length', ways: crook({ r: CANE, lean: 80 }), hold: { fingers: [{ lay: [0, -1, 0] }, 'wrap', 'wrap', 'wrap'], thumb: 'meet' } },
    shaft: { label: 'By the shaft', stands: 'length', ways: fist({ r: CANE, at: -6.3, turn: 180, more: { length: 1 } }), hold: { fingers: 'wrap', thumb: 'lock' } },
    point: { label: 'Pointing it', ways: fist({ r: CANE, at: -5.6, lie: 40, flip: true, more: { length: 0.95 } }), hold: { fingers: SPREAD, thumb: 'meet' } },
  } },
  bag: { label: 'Bag', upright: true, solids: () => bag, room: 0.2, grips: {
    fingers: { label: 'In the fingers', ways: hung({ r: 1.1, where: 'root' }), swings: axle, hold: { fingers: 'hook', thumb: { line: [1, 0, 0] } } },
    fist: { label: 'In the fist', ways: hung({ r: 1.1, where: 'palm' }), swings: axle, hold: { fingers: 'wrap', thumb: 'lock' } },
    hugged: { label: 'At the side', ways: hugged({ far: DROP + DEEP, thick: 2.6, y: ALONG.clone().negate(), x: THUMB, side: -3.6 }), hold: { fingers: 'curl', thumb: { line: [0, 1, 0] } } },
    under: { label: 'From below', ways: tray({ foot: DROP + DEEP, x: THUMB }), hold: { fingers: 'flat', thumb: 'meet' } },
  } },
  ...FANTASY,
  ...everyday({ loft, round, bar, tube }),
  ...more({ loft, round }),
};
/** What a hand holds, 'mug:rim', taken apart: { id, way, prop, grip }; null if it is empty or not known. A prop without a grip we know has its first one. */
export function heldAs(what) {
  if (typeof what !== 'string') return null; const [id, w] = what.split(':'); if (!Object.hasOwn(PROPS, id)) return null;
  const { grips } = PROPS[id], way = w && Object.hasOwn(grips, w) ? w : Object.keys(grips)[0]; return { id, way, prop: PROPS[id], grip: grips[way] };
}
/** Every grip of every prop, as a hand holds it. */
export const GRIPS = Object.keys(PROPS).flatMap((id) => Object.keys(PROPS[id].grips).map((way) => `${id}:${way}`));
/** What is in each hand, from anything read back from the address or storage: {l, r}, each '' or 'prop:grip'. */
export const tidyHold = (h) => Object.fromEntries(Object.keys(HANDS).map((s) => { const x = heldAs(h?.[s]); return [s, x ? `${x.id}:${x.way}` : '']; }));

// --- the hand and the body in the way ----------------------------------------------------------------------------------------
const known = new WeakMap();
/** The bare body with the hands that hold things: those of a costume, and both of them even where one is gone. */
const holders = (body) => body.handed.whole ?? body.handed;
/** Measured once per body: both hands, how long a stick should be, and the grips as they are settled on its hands, see `settle`. */
const measure = (body) => measured(holders(body));
function measured(b) {
  if (known.has(b)) return known.get(b);
  const { head: H, tail: T, marks: M, names, main, pos, count } = b, at = (v) => V().fromArray(pos, v * 3), of = (n) => { const i = names.indexOf(n), l = []; for (let v = 0; v < count; v++) if (main[v] === i) l.push(at(v)); return l; };
  const hands = {};
  for (const s in HANDS) {
    const w = H['hand_' + s], tip = M['tip_' + s].clone().sub(w), k2 = M['knuckle2_' + s], k5 = M['knuckle5_' + s];
    const d = tip.clone().normalize(), n = k5.clone().sub(k2).cross(tip).normalize(); if (n.y > 0) n.negate();
    const c = k2.clone().sub(k5); c.addScaledVector(d, -c.dot(d)).addScaledVector(n, -c.dot(n)).normalize();
    const scale = tip.length() / 11.41; let skin = -Infinity;
    for (const p of of('hand_' + s)) { p.sub(w).divideScalar(scale); const x = p.dot(d); if (x > 5.9 && x < 8 && p.dot(c) < 2.1) skin = Math.max(skin, p.dot(n)); }
    hands[s] = { d, n, c, scale, lift: skin + 0.88 };          // the man's palm is at -0.88
  }
  const arm = H.upperarm_l.distanceTo(H.lowerarm_l) + H.lowerarm_l.distanceTo(H.hand_l);
  const m = { hands, settled: new Map(), places: places(b, hands.l), long: (H.upperarm_l.y - arm - 7 * hands.l.scale) / hands.l.scale / SIZE }; known.set(b, m); return m;
}
const SLICES = 7, CUT = 7, SPARE = 1e-6, sliced = new WeakMap();      // SPARE: room for rounding wherever a quick look saves the exact one
/** Every part of the bare or dressed figure but the hands, as ovals across its bone, measured on the figure at rest; and by themselves the
 *  hard pieces it wears (gear.js: a helmet, knee pads, buttons). Loose hair and the draped cloth of a skirt (`lump` from SOFT up) give way.
 *  A part is { n: its bone, axes: along the bone and across it both ways, from, step: where the slices are along it, cuts: CUT numbers for each, the
 *  middle and half the size of the oval both ways, the smaller half (0 if there is nothing) and 1 / both halves, box: the middle and half the size of it all }. */
function slices(d, { head: H, tail: T }) {
  if (sliced.has(d)) return sliced.get(d);
  const { names, main, pos, idx, lump } = d, out = { parts: [], hard: [] }, of = names.map(() => []), loose = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const a = main[idx[t]], b = main[idx[t + 1]], c = main[idx[t + 2]], i = a === b || a === c ? a : b === c ? b : -1, k = lump?.[idx[t]]; if (i >= 0) of[i].push(t);      // it is of the bone that two of its corners are of
    if (k > 1 && k < SOFT) if (loose.has(k)) loose.get(k).push(t); else loose.set(k, [t]);
  }
  const oval = (list, n, tris) => {
    if (!tris.length) return;
    const h = H[n], u = T[n].clone().sub(h).normalize(), e = V(1, 0, 0).addScaledVector(u, -u.x); if (e.length() < 0.3) e.set(0, 0, 1).addScaledVector(u, -u.z); e.normalize();
    const axes = [u, e, u.clone().cross(e)], P = new Float64Array(tris.length * 9), cuts = new Float64Array(SLICES * CUT), lo = new Float64Array(SLICES * 2).fill(Infinity), hi = new Float64Array(SLICES * 2).fill(-Infinity); let from = Infinity, to = -Infinity;
    tris.forEach((t, i) => { for (let j = 0; j < 3; j++) { const v = idx[t + j] * 3, x = pos[v] - h.x, y = pos[v + 1] - h.y, z = pos[v + 2] - h.z; axes.forEach((a, k) => { P[i * 9 + j * 3 + k] = x * a.x + y * a.y + z * a.z; }); from = Math.min(from, P[i * 9 + j * 3]); to = Math.max(to, P[i * 9 + j * 3]); } });
    const step = (to - from) / SLICES;
    for (let t = 0; t < P.length; t += 9) {
      const last = Math.min(SLICES - 1, (Math.max(P[t], P[t + 3], P[t + 6]) - from) / step + 0.5);
      for (let k = Math.max(0, Math.floor((Math.min(P[t], P[t + 3], P[t + 6]) - from) / step - 0.5)); k <= last; k++) for (let j = 0, h = from + (k + 0.5) * step; j < 3; j++) {
        const a = t + j * 3, b = t + (j + 1) % 3 * 3; if ((P[a] < h) === (P[b] < h)) continue;
        const f = (h - P[a]) / (P[b] - P[a]); for (let q = 0, o = k * 2; q < 2; q++, o++) { const x = P[a + q + 1] + (P[b + q + 1] - P[a + q + 1]) * f; if (x < lo[o]) lo[o] = x; if (x > hi[o]) hi[o] = x; }
      }
    }
    const all = [Infinity, Infinity, -Infinity, -Infinity];
    for (let k = 0, o = 0; k < SLICES; k++, o += 2) if (hi[o] > lo[o] && hi[o + 1] > lo[o + 1]) {
      const x = (hi[o] - lo[o]) / 2, y = (hi[o + 1] - lo[o + 1]) / 2; cuts.set([(lo[o] + hi[o]) / 2, (lo[o + 1] + hi[o + 1]) / 2, x, y, Math.min(x, y), 1 / x, 1 / y], k * CUT);
      all[0] = Math.min(all[0], lo[o]); all[1] = Math.min(all[1], lo[o + 1]); all[2] = Math.max(all[2], hi[o]); all[3] = Math.max(all[3], hi[o + 1]);
    }
    if (all[0] < all[2]) list.push({ n, axes, from, step, cuts, box: [from + step * SLICES / 2, (all[0] + all[2]) / 2, (all[1] + all[3]) / 2, step * SLICES / 2 + SPARE, (all[2] - all[0]) / 2 + SPARE, (all[3] - all[1]) / 2 + SPARE] });
  };
  names.forEach((n, i) => { if (!n.startsWith('hand')) oval(out.parts, n, of[i]); });
  for (const [k, tris] of loose) oval(out.hard, names[main[lump.indexOf(k)]], tris);
  sliced.set(d, out); return out;
}
/** The parts of the figure where they are now: { n, at: where the bone is, its three axes, from, step, the length; then its box, the middle
 *  in the world, half its size, and how far it reaches from the middle; then the cuts }. */
const CUTS = 22, set = (to, i, { x, y, z }) => { to[i] = x; to[i + 1] = y; to[i + 2] = z; };
function placed(body, list) {
  const o = V(), q = new THREE.Quaternion(), size = V(), a = V();
  return list.map(({ n, axes, from, step, cuts, box }) => {
    const at = new Float64Array(CUTS + SLICES * CUT); body.bones[n].matrixWorld.decompose(o, q, size); set(at, 0, o); at[12] = from; at[13] = step; at[14] = step * SLICES;
    axes.forEach((x, k) => { set(at, 3 + k * 3, a.copy(x).applyQuaternion(q)); o.addScaledVector(a, box[k]); at[18 + k] = box[3 + k]; }); set(at, 15, o); at[21] = Math.hypot(box[3], box[4], box[5]); at.set(cuts, CUTS);
    return { n, at };
  });
}
/** The figure in the way of what it holds, as it is posed now. */
function surroundings(body) {
  const bare = placed(body, slices(body.handed?.stub ?? body.data, body.data).parts); if (body.worn === body.data) return { bare };
  return { bare, firm: [...bare, ...placed(body, slices(body.worn, body.data).hard)] };
}
/** How deep a point is inside the figure (0 outside), going by the ovals of the first `count` of these parts; any number from 4 up will do for more than 4. */
function depth(parts, count, px, py, pz) {
  let deep = 0;
  for (let i = 0; i < count && deep < 4; i++) {
    const a = parts[i], x = px - a[0], y = py - a[1], z = pz - a[2], h = a[3] * x + a[4] * y + a[5] * z - a[12], end = Math.min(h, a[14] - h); if (end <= deep) continue;
    const c = CUTS + Math.floor(h / a[13]) * CUT; if (c >= CUTS + SLICES * CUT || a[c + 4] === 0) continue;
    const e = a[6] * x + a[7] * y + a[8] * z - a[c], f = a[9] * x + a[10] * y + a[11] * z - a[c + 1], g = e * a[c + 5], k = f * a[c + 6]; if (g * g + k * k > 1 + SPARE) continue;
    const s = Math.abs(e / a[c + 2]), t = Math.abs(f / a[c + 3]), m = Math.max(s, t), r = m && Math.sqrt((s / m) * (s / m) + (t / m) * (t / m)) * m; if (r < 1) deep = Math.max(deep, Math.min(end, (1 - r) * a[c + 4]));      // r: exactly what Math.hypot(s, t) gives
  }
  return deep;
}
const once = (f) => { const known = new WeakMap(); return (s) => { let x = known.get(s); if (!x) known.set(s, x = f(s)); return x; }; };
const long = (a, b) => { const x = a.x - b.x, y = a.y - b.y, z = a.z - b.z; return Math.sqrt(x * x + y * y + z * z); };
/** How a solid is felt: `rows`: how many rows of points there are on each facet, `count`: how many points on all of them, `box`: its middle and half its size. */
const extent = once(({ pts, idx }) => {
  const rows = new Uint8Array(idx.length / 3), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; let count = 0;
  for (let i = 0; i < rows.length; i++) { const a = pts[idx[i * 3]], b = pts[idx[i * 3 + 1]], c = pts[idx[i * 3 + 2]], n = rows[i] = Math.min(14, Math.ceil(Math.max(long(a, b), long(b, c), long(c, a)) / 3.5)); for (let u = 0; u < n; u++) count += Math.max(1, Math.min(n - u, Math.ceil(n / 4))); }
  for (const { x, y, z } of pts) { lo[0] = Math.min(lo[0], x); lo[1] = Math.min(lo[1], y); lo[2] = Math.min(lo[2], z); hi[0] = Math.max(hi[0], x); hi[1] = Math.max(hi[1], y); hi[2] = Math.max(hi[2], z); }
  return { rows, count, box: [...lo.map((x, k) => (x + hi[k]) / 2), ...lo.map((x, k) => (hi[k] - x) / 2 + SPARE)] };
});
/** Points spread over a solid, a little under its surface: 3 numbers each. */
const feelers = once((solid) => {
  const { pts, idx } = solid, { rows, count } = extent(solid), out = new Float64Array(count * 3), f = 1 / pts.length; let mx = 0, my = 0, mz = 0, o = 0; for (const { x, y, z } of pts) { mx += x; my += y; mz += z; } mx *= f; my *= f; mz *= f;
  for (let i = 0; i < rows.length; i++) {
    const a = pts[idx[i * 3]], b = pts[idx[i * 3 + 1]], c = pts[idx[i * 3 + 2]], n = rows[i], most = Math.ceil(n / 4);
    for (let u = 0; u < n; u++) for (let v = 0, s = (u + 0.5) / n; v < Math.max(1, Math.min(n - u, most)); v++) {
      const t = (v + 0.33) / n; let x = a.x + (b.x - a.x) * s, y = a.y + (b.y - a.y) * s, z = a.z + (b.z - a.z) * s; x += (c.x - x) * t; y += (c.y - y) * t; z += (c.z - z) * t;
      out[o++] = x + (mx - x) * 0.06; out[o++] = y + (my - y) * 0.06; out[o++] = z + (mz - z) * 0.06;
    }
  }
  return out;
});
/** How badly a grip would print, 0 if it is sound: fingers or thumb off it, sunk in deeper than it takes, or too little of the hand fused to it. */
const FUSED = 22, poor = (body, grip) => (grip.poor ??= (() => { const { fingers, thumb } = grip.feel(), deep = -Math.min(...fingers, thumb), on = fingers.filter((x) => x < 0.35).length; return Math.max(0, 3 - on) + Math.max(0, 3 - grip.done.filter(Boolean).length) / 5 + Math.max(0, thumb - 0.35) + Math.max(0, deep - 0.65) + Math.max(0, FUSED - sum(weld(holders(body), measure(body).hands.l, grip))) / 10; })()), sum = ({ palm, fingers, thumb }) => fingers.reduce((a, b) => a + b, palm + thumb);
/** A prop as it lies in the hands of this body in one of its grips, and how they close on it: { g, near, grip }. `least`: a stick not held to stand on is never shorter, however low the hands of this body hang. Settled once: the first of the
 *  grip's `ways` that would print well, or else the best of them. `near`: the prop as the hand feels it. */
function settle(body, { id, way, prop, grip: { ways, hold, swings } }) {
  const m = measure(body), key = `${id}:${way}`; if (m.settled.has(key)) return m.settled.get(key);
  let best = null;
  ways(m.places).forEach((g, i) => {
    if (best?.bad === 0) return; for (const k of ['length', 'above', 'below']) if (g[k]) g[k] = Math.max(g[k] * m.long, g.least ?? 0);
    const solids = (swings ?? prop.solids)(g), grip = close(holders(body), m.hands.l, () => solids.map(({ pts, idx }) => ({ pts: pts.map((p) => put(g, p)), idx })), inHand(hold, g), `${key}#${i}`), worth = poor(body, grip), bad = worth && worth + 0.02 * i;      // a sound one always wins, or else the nearest to the wanted one
    if (!best || bad < best.bad) best = { g, grip, bad };
  });
  m.settled.set(key, best); return best;
}
/** A point of a prop in the hand's terms. */
const put = ({ o, x, y, z }, p) => { const a = p.x * SIZE, b = p.y * SIZE, c = p.z * SIZE; return V(o.x + x.x * a + y.x * b + z.x * c, o.y + x.y * a + y.y * b + z.y * c, o.z + x.z * a + y.z * b + z.z * c); };
/** From the terms of hand `s` to the world, as it is posed now; `up`: which way is up in its terms. */
function frame(body, s) {
  const { scale, lift, d, n, c } = measure(body).hands[s], q = body.turn('hand_' + s), w = body.at('hand_' + s), [D, N, C] = [d, n, c].map((a) => a.clone().applyQuaternion(q));
  return { scale, up: V(D.y, N.y, C.y), world: (p) => { const x = p.x * scale, y = (p.y + lift) * scale, z = p.z * scale; return p.set(w.x + D.x * x + N.x * y + C.x * z, w.y + D.y * x + N.y * y + C.y * z, w.z + D.z * x + N.z * y + C.z * z); } };
}
/** How long the part of a stick below the hand is to stand on the floor, `reach` away along it: within these shares of its own length. Further off it is as long as it was. */
const SHORT = 0.75, LONGER = 1.15, standing = (own, reach) => (reach < own * LONGER ? Math.max(own * SHORT, reach) : own * Math.max(1, 2 * LONGER - reach / own));
/** What hand `s` holds in the body as it is posed now: `solids`, closed, [{pos, idx}] in the world, the `grip` of the hand on it, and its webbing.
 *  `crowded`: whether too much of it is inside the figure or under the floor; `around`: the figure, from `surroundings`. */
function hold(body, s, what, around, quick = false) {
  const { prop, grip: { swings, stands } } = what, { g: fixed, grip } = settle(body, what), { scale, up, world } = frame(body, s); let g = swings ? swung(fixed, up) : fixed;
  if (stands) { const fall = g.y.dot(up), high = world(g.o.clone()).y, reach = fall > 0.25 ? high / fall / scale / SIZE : Infinity; g = { ...g, [stands]: standing(g[stands], reach) }; }
  const solids = prop.solids(g), out = []; let all = 0, gone = 0;
  solids.forEach((solid, part) => {
    const F = feelers(solid), p = V(); for (let i = 0; i < F.length; i += 3) { world(p.copy(put(g, V(F[i], F[i + 1], F[i + 2])))); all++; if (p.y < 0 ? !stands : inside(around, s, p)) gone++; }
    const at = solid.pts.map((q) => world(put(g, q))), { pts, idx } = cutOff(at, solid.idx), vol = volume(pts, idx), pos = new Float32Array(pts.length * 3); pts.forEach((q, i) => set(pos, i * 3, q));
    if (Math.abs(vol) > 0.05) out.push({ pos, idx: Uint32Array.from(vol < 0 ? idx.toReversed() : idx), vol: Math.abs(vol), part });
  });
  const under = out.some(({ pos }) => pos.some((v, i) => i % 3 === 1 && v < 0));
  return { solids: under ? attached(out, world(V(6, 1.5, 0)), 6.5 * scale) : out, grip, lean: 1 - g.y.dot(up), crowded: gone > prop.room * all, web: quick && grip.web === undefined ? [] : webbing(body, measure(body), grip, world) };
}
/** Whether a point is in the figure, the arm of hand `s` left out: how a prop lies along that is up to its grip. Cloth gives way, hard pieces do not. */
const inside = ({ bare, firm }, s, { x, y, z }) => { const list = firm ?? bare, own = 'lowerarm_' + s; for (const p of list) if (p.n !== own) { const a = p.at, dx = x - a[15], dy = y - a[16], dz = z - a[17]; if (dx * dx + dy * dy + dz * dz < a[21] * a[21]) { near1[0] = a; if (depth(near1, 1, x, y, z) > 0.3) return true; } } return false; };
const near1 = [null];
/** How far under the floor a prop is cut off. A hair under it: the export then trims it flat at the floor itself, and does so cleanly only if no face lies there yet. */
const UNDER = -0.02;
/** A closed solid without what is further under the floor than that. Every loop where it is cut is closed with a fan of its own, so it stays closed. */
function cutOff(at, idx) {
  if (at.every((p) => p.y >= UNDER)) return { pts: at, idx };
  const pts = at.map((p) => p.clone()), out = [], cut = new Map(), next = new Map(), low = at.map((p) => p.y < UNDER);
  const on = (a, b) => { const [i, j] = a < b ? [a, b] : [b, a], k = i * at.length + j; if (!cut.has(k)) { const p = at[i].clone().lerp(at[j], (at[i].y - UNDER) / (at[i].y - at[j].y)); p.y = UNDER; cut.set(k, pts.push(p) - 1); } return cut.get(k); };
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]], n = v.filter((i) => low[i]).length; if (n === 3) continue; if (!n) { out.push(...v); continue; }
    const k = v.findIndex((i) => low[i] === (n === 1)), [a, b, c] = [v[k], v[(k + 1) % 3], v[(k + 2) % 3]], p = on(a, b), q = on(c, a);      // `a` is by itself on its side
    if (n === 1) { out.push(p, b, c, p, c, q); next.set(q, p); } else { out.push(a, p, q); next.set(p, q); }
  }
  while (next.size) {      // each edge along the floor, as the skin above runs along it; the cap takes it the other way
    const loop = [], first = next.keys().next().value; for (let i = first; next.has(i);) { loop.push(i); const j = next.get(i); next.delete(i); i = j; }
    const mid = pts.push(loop.reduce((c, i) => c.add(pts[i]), V()).divideScalar(loop.length)) - 1; loop.forEach((i, k) => out.push(loop[(k + 1) % loop.length], i, mid));
  }
  return { pts, idx: out };
}
/** The pieces of a prop that goes through the floor which still hang together, above it, with the one in the hand (nearest to `palm`, within `reach`): the floor can cut off
 *  the middle, and the rest would lie about loose. */
function attached(solids, palm, reach) {
  const all = solids.flatMap((s) => split(s)).map((s) => { const lo = [Infinity, 0, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const i of s.idx) for (let d = 0; d < 3; d++) { const v = s.pos[i * 3 + d]; lo[d] = Math.min(lo[d], d === 1 ? Math.max(0, v) : v); hi[d] = Math.max(hi[d], v); } return { s, lo, hi }; }).filter(({ hi }) => hi[1] > 0.05);
  const c = palm.toArray(), far = ({ lo, hi }) => Math.hypot(...c.map((v, d) => Math.max(lo[d] - v, 0, v - hi[d]))), near = all.toSorted((a, b) => far(a) - far(b))[0], on = new Set(near && far(near) < reach ? [near] : []);
  for (const a of on) for (const b of all) if (!on.has(b) && a.lo.every((v, d) => v < b.hi[d] && b.lo[d] < a.hi[d]) && (dips(a.s, b.s) || dips(b.s, a.s))) on.add(b);
  return all.filter((a) => on.has(a)).map((a) => a.s);
}
/** Whether an edge of solid `a` is in solid `b` anywhere above the floor. */
function dips(a, b) {
  for (let t = 0; t < a.idx.length; t++) {
    const i = a.idx[t] * 3, j = a.idx[t % 3 === 2 ? t - 2 : t + 1] * 3; if (i > j) continue;      // every edge once
    for (let k = 0; k <= 12; k++) { const [x, y, z] = [0, 1, 2].map((d) => a.pos[i + d] + (a.pos[j + d] - a.pos[i + d]) * (k / 12)); if (y > 0.05 && within(b, x, y, z)) return true; }
  }
  return false;
}
/** Whether a point is in a closed solid: a line up from it comes out once more often than it goes in. */
function within({ pos, idx }, x, y, z) {
  let odd = false;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], side = (i, j) => (pos[j] - pos[i]) * (z - pos[i + 2]) - (pos[j + 2] - pos[i + 2]) * (x - pos[i]), u = side(b, c), v = side(c, a), w = side(a, b), all = u + v + w;
    if (all && (u > 0) === (v > 0) && (v > 0) === (w > 0) && (u * pos[a + 1] + v * pos[b + 1] + w * pos[c + 1]) / all > y) odd = !odd;
  }
  return odd;
}
const points = (pos) => Array.from({ length: pos.length / 3 }, (_, i) => V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
/** A solid as its separate pieces, without the slivers. */
function split(solid) {
  const { pos, idx } = solid, root = Int32Array.from({ length: pos.length / 3 }, (_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let t = 0; t < idx.length; t += 3) { root[find(idx[t])] = find(idx[t + 1]); root[find(idx[t + 1])] = find(idx[t + 2]); }
  const parts = new Map(); for (let t = 0; t < idx.length; t += 3) { const k = find(idx[t]); if (!parts.has(k)) parts.set(k, []); parts.get(k).push(idx[t], idx[t + 1], idx[t + 2]); }
  return parts.size < 2 ? [solid] : [...parts.values()].map((v) => ({ ...solid, idx: Uint32Array.from(v), vol: volume(points(pos), v) })).filter((x) => x.vol > 0.05);
}
/** Which grips of a prop have room in hand `s` as the figure is posed now, by their names, in their order; of a prop that is best kept `upright`, those that do so first. */
export function fitting(body, s, id) {
  const work = () => { const around = surroundings(body); const of = (way) => ({ way, ...hold(body, s, heldAs(`${id}:${way}`), around, true) }), list = Object.keys(PROPS[id].grips).map(of).filter((x) => !x.crowded); if (PROPS[id].upright) list.sort((a, b) => Math.round(a.lean * 2) - Math.round(b.lean * 2)); return list.map((x) => x.way); }; return body.fitted ? body.fitted(work) : work();
}
/** For pictures: a prop by itself, upright, and which way its top points in the hand's terms in this grip. */
export function onShow(body, held) { const what = heldAs(held), { g } = settle(body, what); return { solids: what.prop.solids(g).map(({ pts, idx }) => ({ pts, idx: volume(pts, idx) < 0 ? idx.toReversed() : idx })), top: g.y }; }
/** The webbing between the hand and what it holds (web.js), in the world, as one more solid; none if there is nothing to fill. */
function webbing(body, m, grip, world) {
  const w = web(holders(body), m.hands.l, grip); if (!w) return [];
  const pos = new Float32Array(w.pos.length), at = []; for (let i = 0; i < pos.length; i += 3) { const p = world(V(w.pos[i], w.pos[i + 1], w.pos[i + 2])); p.y = Math.max(UNDER, p.y); at.push(p); set(pos, i, p); }
  const vol = volume(at, w.idx); return [{ pos, idx: Uint32Array.from(vol < 0 ? w.idx.toReversed() : w.idx), vol: Math.abs(vol), part: WEB }];
}
/** Whether a hand still lacks its webbing: it was held `quick`ly. */
export const unwebbed = (body) => ['l', 'r'].some((s) => body.grips?.[s] && body.grips[s].web === undefined);
/** The `part` of the webbing among the solids in a hand: it has the colour of the hand. */
export const WEB = 'web';
/** A hold in the hand's own terms: `on` a point of the prop as it lies there, `lay` a direction of the prop, `line` the same either way
 *  round, whichever runs on from the hand. */
function inHand(hold, g) {
  if (!hold) return hold;
  const dir = ([a, b, c]) => V().addScaledVector(g.x, a).addScaledVector(g.y, b).addScaledVector(g.z, c).normalize(), point = ([a, b, c]) => dir0(g, a * SIZE, b * SIZE, c * SIZE).add(g.o), AHEAD = V(0.6, 0, 0.8);
  const one = (x) => { if (!x || typeof x !== 'object') return x; const { on, lay, line, ...rest } = x; if (on) return { ...rest, on: point(on) }; if (lay) return { ...rest, lay: dir(lay) }; if (!line) return rest; const d = dir(line); return { ...rest, lay: d.dot(AHEAD) < 0 ? d.negate() : d }; };
  return { fingers: Array.isArray(hold.fingers) ? hold.fingers.map(one) : one(hold.fingers), thumb: one(hold.thumb) };
}
const dir0 = (g, a, b, c) => V().addScaledVector(g.x, a).addScaledVector(g.y, b).addScaledVector(g.z, c);
/** Close the hands of the posed figure P (positions of `data`, bare or dressed) round what they hold: see Body.figure. An empty hand takes the shape its pose gives it. */
export function grasp(body, data, P) {
  const b = holders(body), { hands } = measured(b), of = (s) => body.grips?.[s] ?? handShape(b, hands.l, body.hands[s]);
  return applyGrips(body, data, P, { l: of('l'), r: of('r') }, hands);
}
/** The bare hands `b` in the shapes {l, r} of a pose, whatever is held: on posed positions P, or at rest without a `body`. */
export function shapeHands(b, shapes, P, body = { turn: () => new THREE.Quaternion() }) {
  if (!shapes.l && !shapes.r) return P; const { hands } = measured(b), of = (s) => handShape(b, hands.l, shapes[s]);
  return applyGrips(body, b, P, { l: of('l'), r: of('r') }, hands, b);
}
/** For the tests: how much of hand `s` is fused to what it holds, in square units, webbing included (see weld in grip.js). */
export const welded = (body, s) => (body.grips[s] ? weld(holders(body), measure(body).hands.l, body.grips[s], body.grips[s].web) : null);
/** For the tests: hand `s` and its webbing in the hand's own terms, and how far any place there is from the prop. */
export const joint = (body, s) => { const g = body.grips[s]; return g ? { skin: skin(holders(body), measure(body).hands.l, g), web: g.web, prop: feels(g), grip: g } : null; };
const volume = (at, idx) => { let v = 0; const p = V(); for (let i = 0; i < idx.length; i += 3) v += p.crossVectors(at[idx[i]], at[idx[i + 1]]).dot(at[idx[i + 2]]); return v / 6; };
/** Everything held right now, as {l: solids, r: solids}, with the bones where the dressed figure is drawn (body.fitted).
 *  Notes how the hands grip it in body.grips, so ask for it before body.figure(), and in body.crowded for which hand it is in the way of the body or the floor.
 *  `quick`: for while something moves. It leaves out webbing that is not worked out yet (see `unwebbed`). */
export function holdAll(body, what, quick = false) {
  const work = () => {
    const out = { l: [], r: [] }, around = what.l || what.r ? surroundings(body) : null; body.grips = { l: null, r: null }; body.crowded = { l: false, r: false };
    for (const s in HANDS) { const w = heldAs(what[s]); if (!w || body.handed?.lost?.['arm_' + s]) continue; const { solids, grip, web, crowded } = hold(body, s, w, around, quick); out[s] = [...solids, ...web]; body.grips[s] = grip; body.crowded[s] = crowded; }
    return out;
  };
  return body.fitted ? body.fitted(work) : work();
}
