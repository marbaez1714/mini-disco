// ZOMBIE MODE: grey-green skin, sunken eyes, tears in the clothes (ribs showing through the top), and caps for
// whatever options.missing took away: a ragged rim, red meat and a white bone end, all one rounded solid with the limb.
import { K, P, TAU, blob, both, loft, plate, pointOf, put, sweep, twin, mirror } from './kit.js';
import { EYE, EAR, LIMB, MOUTH, SKIN, face, headAt, torsoAt, limbAt } from './body.js';
import { cast, memo, near, partsOf } from './mods-util.js';

const { sin, cos, abs, sqrt, max, min, PI } = Math;
const D = PI / 180;

/** Skin colour while a zombie. FIXED in src/figure.js has no grey-green yet; 'green' stands in. */
export const ROT = 'green';

// =================================================================================================
// stumps
// =================================================================================================
/** A ring of n points round the y axis at height y, radius r, each pushed down by drop(a). */
const ringAt = (y, r, n, drop = () => 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [sin(a) * r, y - drop(a), cos(a) * r]; });
/** Seven torn teeth round the rim, each a different length. */
const TEETH = [1.0, 0.55, 1.25, 0.7, 1.1, 0.5, 0.9];
const torn = (a) => { const f = ((a / TAU) * TEETH.length) % TEETH.length, i = Math.floor(f), t = f - i; return TEETH[i] * (1 - abs(2 * t - 1)) ** 0.8 * 1.3; };
/**
 * The end of a limb cut off at height c (bone space, the limb running down -y) where it is r round:
 * a ragged rim in the limb's own colour, a dome of meat inside it and a stub of bone with a knob on the end.
 */
function stumpEnd(bone, c, r, rim, { bone: br = min(1.55, r * 0.42), long = 1 } = {}) {
  const n = 28;
  const lip = loft([
    ringAt(c + 1.0, r - 0.45, n), ringAt(c - 0.15, r + 0.2, n), ringAt(c - 0.45, r + 0.15, n, torn),
    ringAt(c - 0.7, r * 0.7, n, (a) => torn(a) * 0.5), [[0, c - 0.6, 0]],
  ]);
  const meat = put(blob(r * 0.84, r * 0.6, r * 0.84, 14, 4), [0, c - r * 0.32, 0]);
  const shaft = sweep([[0, c - 0.5, 0], [0.15, c - r * 0.75 - 1.2 * long, 0.1], [0.25, c - r * 0.75 - 2.2 * long, 0.15]], [br, br], { side: [0, 0, 1], n: 10 });
  const knob = put(blob(br * 1.3, br * 1.05, br * 1.2, 10, 3), [0.3, c - r * 0.75 - 2.4 * long, 0.15]);
  return [P(bone, rim, lip), P(bone, 'red', meat), P(bone, 'white', shaft), P(bone, 'white', knob)];
}
/** Lowest point of the given parts on a bone, or null. */
const lowest = (parts, bone) => {
  let y = null;
  for (const p of parts) if (p.bone === bone && p.geo) for (let i = 1; i < p.geo.pos.length; i += 3) if (y === null || p.geo.pos[i] < y) y = p.geo.pos[i];
  return y;
};
const MIRROR = (parts) => parts.map((p) => ({ ...p, geo: mirror(p.geo) }));
function limbStump(kind, side, worn) {
  const L = side === 'L' ? 'L' : 'R', flip = side === 'R' ? MIRROR : (x) => x;
  const top = partsOf(worn?.top, worn ?? {}), bottom = partsOf(worn?.bottom, worn ?? {}).filter((p) => p.geo);
  if (kind === 'fore') { // the elbow, at the end of the upper arm
    const sleeved = (lowest(top, 'armL') ?? 0) < -14 || (lowest(top, 'armR') ?? 0) < -14;
    return flip(stumpEnd('arm' + L, -15, sleeved ? LIMB.arm[0].rx : SKIN.arm[0].rx, sleeved ? 'top' : 'skin'));
  }
  if (kind === 'hand') { // the wrist: skin coming out of the cuff, or the end of the bare forearm
    const cuff = lowest(top, 'foreL') ?? lowest(top, 'foreR');
    return flip(cuff != null && cuff < -11 ? stumpEnd('fore' + L, cuff, 2.6, 'skin', { long: 0.8 }) : stumpEnd('fore' + L, -12.9, 2.45, 'skin', { long: 0.8 }));
  }
  if (kind === 'shin') { // the knee, at the end of the thigh
    const legged = (lowest(bottom, 'thighL') ?? 0) < -19 || (lowest(bottom, 'thighR') ?? 0) < -19;
    return flip(stumpEnd('thigh' + L, -20, legged ? LIMB.thigh[0].rx : SKIN.thigh[0].rx, legged ? 'bottom' : 'skin', { bone: 1.7, long: 1.1 }));
  }
  return [];
}

// --- jaw: the upper teeth over raw meat where the jaw was ---
const TEETH_Y = MOUTH - 0.55;
const teeth = Array.from({ length: 8 }, (_, i) => {
  const x = -2.45 + (i * 4.9) / 7, z = face.front(x, MOUTH)[2] + 0.15 - 0.08 * x * x;
  return put(blob(0.62, 0.8 + (i % 3 === 1 ? 0.15 : 0), 0.7, 8, 3), [x, TEETH_Y - (i % 3 === 1 ? 0.15 : 0), z]);
});
const gullet = put(blob(3.9, 1.7, 3.6, 16, 4), [0, MOUTH - 1.3, 1.9]);
const jawStump = () => [P('head', 'red', gullet), ...teeth.map((g) => P('head', 'white', g))];

// --- ears: a raw wound where the ear was ---
const earWound = put(blob(1.25, 1.75, 1.15, 12, 3), [EAR[0] - 0.4, EAR[1], EAR[2]], [0, 0, -7]);
const earNub = put(blob(0.75, 0.9, 0.7, 8, 3), [EAR[0] + 0.45, EAR[1] + 0.3, EAR[2] - 0.2]);
const earStump = (side) => { const parts = [P('head', 'red', earWound), P('head', 'white', earNub)]; return side === 'R' ? MIRROR(parts) : parts; };

// =================================================================================================
// eyes: a dark socket painted round each eye, and a pale dead eye in it
// =================================================================================================
/** Square to disc, so a plate can be round without a degenerate centre. */
const disc = (u, v) => { const a = 2 * u - 1, b = 2 * v - 1; return [a * sqrt(1 - (b * b) / 2), b * sqrt(1 - (a * a) / 2)]; };
const socket = plate((u, v) => { const [a, b] = disc(u, v); return face.front(EYE[0] + a * 1.95, EYE[1] + 0.1 + b * 1.35); }, { nu: 8, nv: 6, h: 0.3, depth: 0.8, eu: 0.08, ev: 0.08, from: [EYE[0], EYE[1], 0] });
const deadEye = put(blob(1.0, 0.56, 0.72, 8, 2), [EYE[0], EYE[1], face.front(...EYE)[2] - 0.18], [0, 14, 0]);

// =================================================================================================
// tears: a ragged rim of cloth round what shows through, lying on the outside of the garment
// =================================================================================================
/**
 * Points on the outside of the given solids, found by rays in towards the axis of a profile `at`:
 * pt(a, y, out) is the outside at angle a and height y, pushed out `out` along the profile's normal. null if missed.
 */
function outside(at, solids) {
  const cache = new Map();
  const off = (a, y) => {
    const k = `${a.toFixed(4)},${y.toFixed(3)}`;
    if (!cache.has(k)) {
      const s = at(y), o = pointOf(s, a, 12), i = pointOf(s, a, -2), d = i.map((v, j) => v - o[j]), l = Math.hypot(...d);
      const hit = cast(solids, o, d.map((v) => v / l));
      cache.set(k, hit ? { out: 12 - hit.t, i: hit.i } : null);
    }
    return cache.get(k);
  };
  return { off, pt: (a, y, out = 0) => { const h = off(a, y); return pointOf(at(y), a, (h ? h.out : 0) + out); } };
}
/** Is the patch round (a0, y0) on one smooth solid, with nothing in `avoid` near it? */
function smooth(surf, a0, y0, da, dy, avoid, worn) {
  const seen = new Set(); let lo = 99, hi = -99;
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    const a = a0 + (i / 3) * da * 1.2, y = y0 + (j / 3) * dy * 1.2, h = surf.off(a, y);
    if (!h) return false;
    seen.add(h.i); lo = min(lo, h.out); hi = max(hi, h.out);
    if (avoid.length && near(avoid, surf.pt(a, y), 2.6)) return false;
  }
  return seen.size === 1 && hi - lo < 1.1;
}
/** A tear at (a0, y0), da radians and dy high (half sizes): the ragged rim, and what shows through it. */
function tear(bone, surf, a0, y0, da, dy, { rim, inside, ribs = 0, gash = false }) {
  const at = (x, y, out) => surf.pt(a0 + x * da, y0 + y * dy, out);
  const edge = (t) => 1 - 0.2 * torn(t * TAU * 1.0 + 0.4) / 1.3; // the inner edge, ragged
  const half = (k) => plate((u, v) => {
    const t = (k + u * 0.54) % 1, f = t * TAU, rr = 1 - v * (1 - 0.74 * edge(t));
    return at(sin(f) * rr, cos(f) * rr, 0);
  }, { nu: 18, nv: 2, h: 1.35, depth: 1.6, eu: 0.02, ev: 0.12 });
  const out = [P(bone, rim, half(0)), P(bone, rim, half(0.5))];
  out.push(P(bone, inside, plate((u, v) => { const [x, y] = disc(u, v); return at(x * 0.86, y * 0.86, 0); }, { nu: 6, nv: 6, h: 0.45, depth: 1.6 })));
  for (let k = 0; k < ribs; k++) {
    const y = -0.5 + k * (1 / max(1, ribs - 1)), w = sqrt(max(0, 1 - y * y * 0.9)) * 0.86;
    const path = [-1, -0.5, 0, 0.5, 1].map((x) => at(x * w, y * 0.62 - x * 0.1, 0.95));
    out.push(P(bone, 'white', sweep(path, [0.62, 0.62], { side: [0, 1, 0], n: 8 })));
  }
  if (gash) {
    const path = [-0.8, -0.3, 0.2, 0.75].map((x) => at(x, -x * 0.35, 0.65));
    out.push(P(bone, 'red', sweep(path, [[0.5, 0.45], [0.75, 0.5], [0.75, 0.5], [0.45, 0.45]], { side: [0, 1, 0], n: 8 })));
  }
  return out;
}
const CHEST_SPOTS = [[-32, 2.7], [32, 2.7], [-150, 7.5], [150, 7.5], [-38, 13.5], [38, 13.5]];
const tearsFor = memo((top, bottom, extra) => {
  const worn = { top, bottom, extra }, out = [];
  const tp = partsOf(top, worn), gear = partsOf(extra, worn).filter((p) => p.geo);
  const on = (parts, bone, colors) => parts.filter((p) => p.bone === bone && p.geo && colors.test(p.color)).map((p) => p.geo);
  // Ribs through the front of the top, or wherever on the chest is smooth and free of straps.
  const chest = on(tp, 'chest', /^top/);
  if (chest.length) {
    const surf = outside(torsoAt, chest), avoid = gear.filter((p) => p.bone === 'chest').map((p) => p.geo);
    const spot = CHEST_SPOTS.find(([a, y]) => smooth(surf, a * D, y, 17 * D, 2.25, avoid));
    if (spot) out.push(...tear('chest', surf, spot[0] * D, spot[1], 17 * D, 2.25, { rim: 'top', inside: 'red', ribs: 3 }));
  }
  // A rip on the outside of the right sleeve, and on the front of the left trouser leg.
  const sleeve = on(tp, 'armR', /^top/);
  if (sleeve.length) {
    const surf = outside(limbAt('arm'), sleeve), avoid = gear.filter((p) => p.bone === 'armR').map((p) => p.geo);
    if (smooth(surf, -90 * D, -7, 34 * D, 2.2, avoid)) out.push(...tear('armR', surf, -90 * D, -7, 34 * D, 2.2, { rim: 'top', inside: 'skin', gash: true }));
  }
  const leg = on(partsOf(bottom, worn), 'thighL', /^bottom/);
  if (leg.length) {
    const surf = outside(limbAt('thigh'), leg), avoid = gear.filter((p) => p.bone === 'thighL').map((p) => p.geo);
    if (smooth(surf, 8 * D, -10, 32 * D, 2.6, avoid)) out.push(...tear('thighL', surf, 8 * D, -10, 32 * D, 2.6, { rim: 'bottom', inside: 'skin', gash: true }));
  }
  return out;
});

// =================================================================================================
let seen = null; // the worn items of the outfit being built: parts() runs before stump() for the same outfit
export const ZOMBIE = {
  name: 'ZOMBIE MODE',
  recolor: { skin: ROT, 'skin:dark': ROT, 'skin:accent': ROT },
  parts: (opts, worn) => {
    seen = worn;
    return [...twin('head', 'purple', socket), ...twin('head', 'white', deadEye, { eye: true }), ...tearsFor(worn.top, worn.bottom, worn.extra)];
  },
  stump: (id, worn = seen) => {
    const kind = id.slice(0, -1), side = id.slice(-1);
    if (id === 'jaw') return jawStump();
    if (kind === 'ear') return earStump(side);
    return limbStump(kind, side, worn);
  },
};
