// Hair. Each part carries a zone: 'crown' (left off under a hat), 'back' (shows under a hat: nape and sides) or
// 'long' (hangs below the head: tails, braids). See HAT in body.js for the room a hat leaves.
//
// A head of hair is a shell over the skull with no edge of its own: at the hairline it thins out into the skin, so
// there is no step and no brim. Its volume comes in a few broad clumps, a slow swell and dip round the head that
// turns a little as it rises towards the crown, rather than grooves.
import { P, TAU, ease, lerp, loft, pointOf, put, span, turn } from './kit.js';
import { HAT, hairline, headAt } from './body.js';

const { cos, sin, PI } = Math;
/** Piecewise straight through [x, y] pairs (x rising), flat beyond the ends. */
const table = (pts) => (x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
  return pts.at(-1)[1];
};

/** Points per ring, evenly round from the front; how far the hair is sunk into the skin where none grows. */
const N = 96, SINK = 0.4;
/** Outward unit normal of the surface swept by sections at(y), at angle a: it leans up where the head rounds over. */
function normalAt(at, a, y) {
  const e = 1e-3, p = pointOf(at(y), a), da = pointOf(at(y), a + e).map((c, i) => c - p[i]), dy = pointOf(at(y + e), a).map((c, i) => c - p[i]);
  const n = [dy[1] * da[2] - dy[2] * da[1], dy[2] * da[0] - dy[0] * da[2], dy[0] * da[1] - dy[1] * da[0]], l = Math.hypot(...n) || 1;
  return n.map((c) => -c / l);
}
/**
 * The hairline as points on the surface swept by sections base(y): where it passes z = edge(y), both sides, up to
 * where the two sides meet over the forehead. Closely spaced, so a distance to it is a distance to the line.
 */
const lines = new Map();
function hairlineOn(base, edge) {
  const known = lines.get(base)?.get(edge);
  if (known) return known;
  const pts = [], both = (p, x0) => pts.push(p, [2 * x0 - p[0], p[1], p[2]]);
  let last = PI;
  for (let y = 1; y < 20; y += 0.04) {
    const s = base(y), e = edge(y);
    if (e <= pointOf(s, PI)[2]) continue;
    // Where the two sides meet the line runs across the forehead along this section, from the last angle to the front.
    if (e >= pointOf(s, 0)[2]) { for (const a of span(0, last, 24)) both(pointOf(s, a), s.x); break; }
    let lo = 0, hi = PI;
    for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (pointOf(s, mid)[2] > e) lo = mid; else hi = mid; }
    both(pointOf(s, lo), s.x);
    last = lo;
  }
  if (!lines.has(base)) lines.set(base, new Map());
  lines.get(base).set(edge, pts);
  return pts;
}
/**
 * One ring of a head of hair at height y, on the surface swept by sections base(y). Behind the hairline (z = edge(y))
 * it stands thick(a, y) off it, square to the surface, so where the head rounds over the hair lies on it rather than
 * jutting out; in front of the hairline it is sunk SINK into skull(y); over `fade` (measured across the skin) behind the
 * hairline it eases from one to the other, so the hair thins out into the skin with no step. `lift(a)` raises points (a
 * hem's lock ends). `scale` and `dy` shrink and drop a ring about the middle of its section, to close a shell
 * underneath. `hang`: the hair falls straight from where the skull starts to turn under, as long hair does. `reach(a, y)`
 * carries the hair that much further past the hairline: a fringe. `grow` stands the whole ring that much further out
 * (a shell laid just over another, so the two never share a face). Loft a stack of these.
 */
function shellRing(y, thick, { base = headAt, skull = base, edge = hairline, fade = 3.2, scale = 1, dy = 0, lift, hang, reach, grow = 0 } = {}) {
  const s = base(y), line = hairlineOn(base, edge);
  return turn(N).map((a) => {
    const p = pointOf(s, a), t = thick(a, y), k = pointOf(skull(y), a);
    // Low on the back of the head the skull turns under: there the hair stands straight out, so it never overhangs the nape.
    // Long hair (`hang`) stands straight out wherever the skull turns under: it falls from the widest part of the head.
    const n0 = normalAt(base, a, y), dip = n0[1] < 0 ? (hang ? 0 : ease((y - 6) / 3)) : 1, l = Math.hypot(n0[0], n0[1] * dip, n0[2]);
    const n = [n0[0] / l, (n0[1] * dip) / l, n0[2] / l];
    // How far behind the hairline this point is: straight to the nearest point of it, signed by which side it is on.
    let d = Infinity;
    for (const h of line) d = Math.min(d, (p[0] - h[0]) ** 2 + (p[1] - h[1]) ** 2 + (p[2] - h[2]) ** 2);
    const w = ease(((p[2] < edge(y) ? 1 : -1) * Math.sqrt(d) + 0.3 + (reach ? reach(a, y) : 0)) / fade) ** 1.5; // feathered: slow to rise from the skin
    const out = p.map((c, i) => c + n[i] * (t + grow)), sunk = k.map((c, i) => c - n[i] * (SINK - grow)), q = sunk.map((c, i) => lerp(c, out[i], w));
    return [s.x + (q[0] - s.x) * scale, q[1] + dy + (lift ? lift(a) : 0), s.z + (q[2] - s.z) * scale];
  });
}
/**
 * Broad clumps: k swells round the head, from -1 to 1, turning by `twist` (radians per unit up) as they rise, so they
 * sweep round the head towards the crown like combed hair instead of running up it in ribs. They die away at the crown.
 */
const clumps = (k, twist, phase = 0) => (a, y) => cos(k * a + twist * y + phase) * ease((18.6 - y) / 2.5);

// --- crop: short back and sides, fuller on top, lying close at the front where the head rounds over ---
// Rows close together where the hairline crosses them, so its fade is smooth.
const NAPE = 3.4, CROWN_FROM = 9.6, ROWS = [...span(NAPE, 8.9, 10), CROWN_FROM, ...span(10.1, 17.7, 17)];
// Deep on top, close at the sides, and at the nape thinning to nothing (sunk at the bottom ring, so no ledge there).
const cropDepth = table([[NAPE, -SINK], [6.0, 0], [8.0, 0.55], [9.6, 0.95], [11, 1.2], [12.5, 1.45], [14.5, 1.55], [17.7, 1.45]]);
const cropClump = clumps(6, 0.2, 0.6);
const front = (a) => ((1 + cos(a)) / 2) ** 2;
// Short at the sides above the ears too, so the head keeps its shape from the front instead of mushrooming.
const side = (a, y) => Math.sin(a) ** 2 * ease((16.5 - y) / 3);
const cropT = (a, y) => { const t = cropDepth(y) * (1 - 0.3 * front(a) * ease((y - 12) / 3)) * (1 - 0.35 * side(a, y)); return t > 0 ? t * (1 + 0.32 * cropClump(a, y) * ease((y - 6.5) / 3)) : t; };
// Under a hat only the back shows: it thins from the ears up to HAT.under, and closes over the top out of sight.
const underHat = (y) => lerp(3, HAT.under, ease((y - CROWN_FROM) / (HAT.thin - CROWN_FROM)));
const capped = (thick) => (a, y) => Math.min(thick(a, y), underHat(y));
const cropBack = loft([...ROWS.map((y) => shellRing(y, capped(cropT))), [[0, 18.5, -0.4]]]);
// The crown is the same shell at full depth from where the back starts to thin, so bare-headed the two read as one.
const cropCrown = loft([shellRing(CROWN_FROM, cropT, { scale: 0.86 }), ...ROWS.filter((y) => y >= CROWN_FROM).map((y) => shellRing(y, cropT)), [[0, 19.5, -0.4]]]);

// --- bob: a soft, rounded head of hair cut level with the jaw, a little longer at the front than at the nape ---
// It follows the skull down to its widest; below that it hangs from the skull's section at BOB.hang, drawing in more
// and more towards the ends, which roll under. Round the sides and back it falls in locks: broad swells that taper and end
// at slightly different heights. In front the side hair thins onto the cheek, and a light fringe lies on the brow,
// thinning into the forehead. Under a hat a slimmer bob shows, thinning from the ears up like the crop's.
const BOB = { hang: 10.5, hem: 4.3, tilt: -0.1, from: 10.6 };
const bobDepth = table([[3, 1.7], [4.6, 1.95], [6.5, 2.25], [8.5, 2.35], [10.5, 2.25], [12.5, 2.05], [15, 1.8], [18, 1.6]]);
const bobClump = clumps(5, 0.2, 0.3);
/** The locks of the side and back hair: about three a side, below the temples, fading out above. */
const LOCK = { k: 10, phase: 0.9 };
const lock = (a) => cos(LOCK.k * a + LOCK.phase);
const lockWeight = (a, y) => ease((12 - y) / 3.5) * ease((Math.abs(Math.sin(a)) - 0.35) / 0.3 + (cos(a) < 0 ? 1 : 0));
// The fringe is the crown's hair falling forward over the brow, about half a unit deep: no deeper than the forehead
// leans back under it, so it faces forward with the forehead and never overhangs it. On top it grows to full depth.
const fringeThin = (a, y) => 1 - 0.72 * ((1 + cos(a + 0.12)) / 2) ** 3 * ease((17.6 - y) / 2.6);
// Each lock a low swell, with a groove between it and the next.
const lockShape = (a) => 0.1 * lock(a) - 0.3 * Math.max(0, -lock(a)) ** 3;
const bobT = (a, y) => bobDepth(y) * (1 + 0.15 * bobClump(a, y) * ease((y - 9) / 2)) * (1 + lockShape(a) * lockWeight(a, y)) * fringeThin(a, y);
// Where the side hair's front edge runs: hair from the crown falls over the temple, so the edge runs straight down
// from the brow past the temple to the jaw, a little ahead of the ear, not back round the hairline.
const curtain = table([[4, 2.3], [9, 2.6], [12, 3.1], [14, 3.5]]);
const bobEdge = (y) => Math.max(hairline(y), curtain(y));
// The section stops following the skull over a unit each side of BOB.hang, and the drawing in grows as the square of
// the drop, so the hair leaves the skull and curves in towards its ends without a kink. The hem's tilt (higher at the
// nape) comes in as gradually.
const soft = (d) => (d <= -1 ? 0 : d < 1 ? (d + 1) ** 2 / 4 : d);
const bobBase = (y) => {
  const s = headAt(y + soft(BOB.hang - y)), d2 = Math.max(0, BOB.hang - y) ** 2;
  return { ...s, y, rx: s.rx - 0.022 * d2, rz: s.rz - 0.026 * d2, rb: s.rb - 0.045 * d2, tilt: BOB.tilt * ease((BOB.hang - y) / (BOB.hang - BOB.hem)) };
};
// The skull a ring sinks into in front: never below the chin.
const bobSkull = (y) => headAt(Math.max(y, 2.6));
// In front the side hair thins onto the cheek over a gentle run, so its edge reads as hair, not as a cut slab.
const bobRing = (y, thick, o = {}) => shellRing(y, thick, { base: bobBase, skull: bobSkull, edge: bobEdge, fade: y < BOB.from ? 2.8 : 3.2, hang: true, ...o });
const BOB_ROWS = [BOB.hem, 4.9, 5.6, 6.4, 7.3, 8.3, 9.4, BOB.from, 11.1, 11.6, ...span(12.0, 14.4, 8), ...span(14.9, 17.7, 6)];
// Under a hat (zone 'back') the bob is slimmer, so it falls from under the hat's band instead of puffing out below it:
// at most hatBob(y) deep down to the jaw, thinning from the ears up to HAT.under like the crop's.
const hatBob = table([[BOB.hem, 1.2], [8.5, 1.3], [BOB.from, 1.1], [HAT.thin, HAT.under]]);
const bobUnder = (a, y) => Math.min(bobT(a, y), hatBob(y) * (1 + lockShape(a) * lockWeight(a, y)));
// Each lock ends a little lower than the dips beside it.
const tips = (a) => -0.6 * Math.max(0, lock(a)) ** 2 * lockWeight(a, BOB.hem);
// The ends roll under: one smooth curl of radius ROLL below the hem that turns in past the vertical, so the edge is a
// soft roll rather than a cut rim. Each lock's curl ends with it.
const ROLL = 0.6;
const hemOf = (thick, o = {}) => [110, 85, 60, 30].map((d) => {
  const f = (d * PI) / 180;
  return bobRing(BOB.hem - ROLL * Math.sin(f), (a) => thick(a, BOB.hem) - ROLL * (1 - cos(f)), { lift: tips, ...o });
});
const bobBack = loft([...hemOf(bobUnder), ...BOB_ROWS.map((y, i) => bobRing(y, bobUnder, { lift: i === 0 ? tips : null })), [[0, 18.6, -0.4]]]);
// Bare-headed the whole bob is the crown part, laid just over the slimmer back part. Swept from a parting over the left
// brow down across the forehead towards the right temple, where it joins the side hair, its fringe reaches that much
// further past the hairline: not at all on the left, about two units on the right, ending well above the brow.
const sweptFringe = (a, y) => { const b = a > PI ? a - TAU : a; return 2.2 * ease((0.85 - b) / 1.5) * ease((b + 1.5) / 0.35) * ease((y - 11.2) / 1.2); };
const onBrow = (y) => ({ edge: bobEdge, fade: y < BOB.from ? 2.8 : 2.4, reach: sweptFringe, grow: 0.04 });
const bobCrown = loft([...hemOf(bobT, { grow: 0.04 }), ...BOB_ROWS.map((y, i) => bobRing(y, bobT, { ...onBrow(y), lift: i === 0 ? tips : null })), [[0, 19.5, -0.5]]]);

// --- bun: sleek hair drawn back into a knot low on the back of the head ---
// The hair is a thin shell, combed smooth (thinner still under a hat), its broad clumps on the back of the head all
// fading towards the knot, and four faint grooves running in to it, so the hair reads as gathered into it. The knot is
// in zone 'back' and stays below HAT.thin, so a cap leaves it showing: one rounded knot that grows out of the hair,
// with two broad wraps turning round it.
const KNOT = [0, 7.9, -6.1];
const sleekDepth = table([[NAPE, -SINK], [5.4, 0], [7.0, 0.85], [8.6, 1.15], [11, 1.35]]);
const sleekClump = clumps(7, 0.1);
/** Four faint grooves in the back of the head, from over each temple and from the crown either side, running in to the knot. */
const GATHER = [0.45, PI - 0.45, 1.2, PI - 1.2];
const gathered = (a, y) => {
  const u = a - PI; // angle from the back
  const x = u * 5.6, v = y - KNOT[1], r = Math.hypot(x, v), psi = Math.atan2(v, x);
  const g = Math.max(...GATHER.map((p) => { const d = Math.abs(psi - p); return Math.exp(-((Math.min(d, TAU - d) / 0.11) ** 2)); }));
  return g * ease((r - 3.6) / 1.2) * ease((11 - r) / 3) * ease((2.0 - Math.abs(u)) / 0.6);
};
const sleekT = (a, y) => {
  const t = sleekDepth(y);
  return t > 0 ? t * (1 + 0.14 * sleekClump(a, y) * ease((y - 8) / 3) * (1 - ease((2.2 - Math.abs(a - PI)) / 0.6))) - 0.35 * gathered(a, y) * ease((y - 5.6) / 1.2) : t;
};
const bunBack = loft([...ROWS.map((y) => shellRing(y, capped(sleekT))), [[0, 18.5, -0.4]]]);
// Laid just over the back part, so the two never share a face.
// Over the knot it stays just under the back part up to 11, so the back hair shows as one piece round the knot.
const crownBun = (a, y) => sleekT(a, y) - 0.15 * ease((1.3 - Math.abs(a - PI)) / 0.4) * (1 - ease((y - 11.0) / 0.8));
const bunCrown = loft([shellRing(CROWN_FROM, sleekT, { scale: 0.86 }), ...ROWS.filter((y) => y >= CROWN_FROM).map((y) => shellRing(y, crownBun, { grow: 0.04 })), [[0, 19.4, -0.4]]]);
// Built along its own y axis (out of the head), then turned to point back and a little up. Its foot is buried in the
// hair and flares into it with no waist, its foot running down into the hair of the nape so nothing shows under it;
// it closes over a soft dome. Two broad wraps run diagonally round it: a twist of hair, a soft groove between them.
const KNOT_R = [[-2.0, 4.1], [-1.4, 4.0], [-0.7, 3.65], [-0.1, 3.4], [0.5, 3.35], [1.2, 3.3], [1.9, 2.95], [2.45, 2.25], [2.8, 1.3], [2.95, 0.45]];
const knotAt = table(KNOT_R);
const knot = put(loft([
  [[0, -2.2, -0.5]],
  ...span(-2.0, 2.95, 33).map((y) => Array.from({ length: 48 }, (_, i) => {
    const q = (i / 48) * TAU, wrap = (0.04 - 0.15 * Math.max(0, cos(2 * q + 2.0 * y)) ** 4) * ease((y + 0.4) / 0.6) * ease((2.75 - y) / 0.5);
    // Its own -z is down the head: the foot reaches down that way, deeper and wider, into the hair of the nape.
    const r = knotAt(y) * (1 + wrap), foot = 1 - ease((y + 0.3) / 1.4), dz = sin(q) < 0 ? 1 + 0.2 * foot : 1;
    return [r * cos(q), y, r * 0.95 * sin(q) * dz - 0.5 * foot];
  })),
  [[0, 3.0, 0]],
]), KNOT, [-84, 0, 0]);

export const ITEMS = {
  crop: { name: 'Crop', parts: [P('head', 'hair', cropBack, { zone: 'back' }), P('head', 'hair', cropCrown, { zone: 'crown' })] },
  bob: {
    name: 'Bob',
    clear: [['head', [-3.5, 8, -2], [3.5, 8, -2], 6.6]], // the hair over the ears and the nape
    parts: [P('head', 'hair', bobBack, { zone: 'back' }), P('head', 'hair', bobCrown, { zone: 'crown' })],
  },
  bun: {
    name: 'Bun',
    clear: [['head', [0, 7.9, -8.3], [0, 8.2, -10.2], 3.6]], // the knot
    parts: [P('head', 'hair', bunBack, { zone: 'back' }), P('head', 'hair', knot, { zone: 'back' }), P('head', 'hair', bunCrown, { zone: 'crown' })],
  },
};
