// Hard pieces for the base bodies: helmets, a gas mask, knee pads, a hood hanging down the back. Unlike clothes (costumes.js) they
// are solids of their own, closed, sunk into what they sit on; smooth.js rounds them, so only edges that fold more than `crisp` stay sharp; the export joins them to the figure.
// Every point of a solid follows the same bones in the same measure, so it keeps its shape in every pose.
// Heads: [side, up, forward] from the point between the ears at eye height, in cm on the 180 cm man, fitted to each head.
// To add one, write a function (body, garment) => [{ pts, idx, w, s }] and name it in GEAR: `w` its bone weights, `s` the skin
// point it hangs on. Keep parts that stand free 4.5 cm thick or more (0.8 mm at 32 mm): test/thin.mjs checks it.
import { HATS } from './gear-hats.js';
import { WILD_HATS } from './gear-hats-wild.js';
import { MASK, skull } from './patches.js';

const CM = 96.57 / 180, RAD = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t;

// An edge that is just over `crisp` in one place and just under it in the next ends in a dent: choose a number that no ring of edges comes near, on all three bodies.

// --- solids -------------------------------------------------------------------------------------------------------------------
/** Rings of points joined up, closed at both ends. Every ring has the same number of points. */
export function loft(rings) {
  const n = rings[0].length, idx = [], pts = rings.flat();
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; idx.push(a, b, b + n, a, b + n, a + n); }
  // each end closes on its middle, so a bent rim closes cleanly too
  for (const [o, flip] of [[0, 1], [(rings.length - 1) * n, 0]]) {
    const m = pts.push([0, 1, 2].map((q) => pts.slice(o, o + n).reduce((s, p) => s + p[q], 0) / n)) - 1;
    for (let i = 0; i < n; i++) { const a = o + i, b = o + (i + 1) % n; idx.push(...(flip ? [b, a, m] : [a, b, m])); }
  }
  // facing outwards, whichever way the rings run
  let v = 0; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [pts[idx[i]], pts[idx[i + 1]], pts[idx[i + 2]]]; v += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  if (v < 0) idx.reverse();
  return { pts, idx };
}
const flip = ({ pts, idx, crisp }) => ({ pts: pts.map(([x, y, z]) => [-x, y, z]), idx: idx.toReversed(), crisp });
/** A shape whose edges stay sharp from this many degrees on (CRISP in smooth.js if it does not say): lower for what is made of flat plates, higher for what is soft. */
export const crisp = (shape, degrees) => ({ ...shape, crisp: degrees });
/** A smooth curve through the values `v` given at `at` (rising), as a function; it never swings far past them. `even`: it goes on past both ends as in a mirror, as a line round the head does at the face and at the back. */
export function curve(at, v, even = false) {
  const last = at.length - 1, calm = (t, i) => { const m = 3 * Math.min(Math.abs(d(i - 1)), Math.abs(d(i))); return Math.max(-m, Math.min(m, t)); }, d = (i) => (v[i + 1] - v[i]) / (at[i + 1] - at[i] || 1), t = v.map((_, i) => (i === 0 ? (even ? 0 : d(0)) : i === last ? (even ? 0 : d(last - 1)) : calm((d(i - 1) * (at[i + 1] - at[i]) + d(i) * (at[i] - at[i - 1])) / (at[i + 1] - at[i - 1] || 1), i)));
  return (x) => {
    let i = 0; while (i < last - 1 && x > at[i + 1]) i++; const h = at[i + 1] - at[i], u = Math.min(1, Math.max(0, (x - at[i]) / h)), w = 1 - u;
    return v[i] * (1 + 2 * u) * w * w + v[i + 1] * (1 + 2 * w) * u * u + (t[i] * w - t[i + 1] * u) * h * u * w;
  };
}
/** `n` points on a smooth line through these, evenly spread; whatever each has more than its place (a radius) goes along. */
export function through(pts, n) {
  const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(...[0, 1, 2].map((q) => (pts[i][q] ?? 0) - (pts[i - 1][q] ?? 0)))); const by = pts[0].map((_, q) => curve(at, pts.map((p) => p[q])));
  return Array.from({ length: n }, (_, i) => by.map((f) => f((at.at(-1) * i) / (n - 1))));
}
/** A ball, or an egg with three half widths. */
export const ball = (o, r, n = 12) => { const [x, y, z] = [r].flat().length > 1 ? r : [r, r, r]; return crisp(loft([-80, ...Array.from({ length: n / 2 - 1 }, (_, i) => -90 + ((i + 1) * 360) / n), 80].map((a) => Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 * Math.PI, c = Math.cos(a * RAD); return [o[0] + Math.sin(t) * c * x, o[1] + Math.sin(a * RAD) * y, o[2] + Math.cos(t) * c * z]; }))), 180); };
/** The outline of a plate with round corners: half its width, bottom and top, the radius of the corners and points on each. Along the sides it has points close to the corners, so the
 *  sides stay straight, and `more` between those, for a plate that is not flat. */
export function rounded(x, lo, hi, r, n = 3, more = 0) {
  const a = Math.min(r * 0.4, (x - r) / 2), h = Math.min(r * 0.4, (hi - lo - 2 * r) / 4), side = (p, q) => Array.from({ length: more + 2 }, (_, i) => p.map((v, k) => lerp(v, q[k], i / (more + 1)))), turn = (sx, sy, from) => Array.from({ length: n + 1 }, (_, i) => { const t = (from + (i / n) * 90) * RAD; return [sx * (x - r) + r * Math.cos(t), (sy > 0 ? hi - r : lo + r) + r * Math.sin(t)]; });
  return [...turn(1, 1, 0), ...side([x - r - a, hi], [r + a - x, hi]), ...turn(-1, 1, 90), ...side([-x, hi - r - h], [-x, lo + r + h]), ...turn(-1, -1, 180), ...side([r + a - x, lo], [x - r - a, lo]), ...turn(1, -1, 270), ...side([x, lo + r + h], [x, hi - r - h])];
}
/** A plate made of outlines one before the other, bent back round what it lies on: `at` per ring [its size, how far forward]. */
const bent = (outline, at, bend = 0) => { const m = [0, 1].map((q) => (Math.min(...outline.map((p) => p[q])) + Math.max(...outline.map((p) => p[q]))) / 2); return loft(at.map(([k, z]) => outline.map((p) => { const [x, y] = p.map((v, q) => m[q] + (v - m[q]) * k); return [x, y, z - x * x * bend]; }))); };
/** The same with round corners (see rounded), `at` per ring [how far in from the outline, how far forward]. What is cut off its edge is as wide all round; further in the rings only get
 *  smaller, so the corners do not run to the middle in creases. `side`: how far out its middle is. */
export const slab = ([x, lo, hi, r], at, bend = 0, side = 0) => loft(at.map(([d, z]) => {
  const e = Math.min(d, r * 0.6), m = (lo + hi) / 2, h = (hi - lo) / 2, kx = (x - d) / (x - e), ky = (h - d) / (h - e); return rounded(x - e, lo + e, hi - e, r - e, 4, bend ? 1 : 0).map(([a, b]) => { const u = a * kx + side; return [u, m + (b - m) * ky, z - u * u * bend]; });
}));
/** Rings round the head: `dirs` in degrees (0 the face, 90 the ear, 180 the back) on one side; each row gives [height, distance] per direction. `n`: so many points all round instead, on a smooth curve through those. */
function round(dirs, rows, n) {
  if (n) { const all = Array.from({ length: n / 2 + 1 }, (_, i) => (i * 360) / n), was = dirs; rows = rows.map((row) => { const [y, r] = [0, 1].map((q) => curve(was, row.map((p) => p[q]), true)); return all.map((d) => [y(d), r(d)]); }); dirs = all; }
  return loft(rows.map((row) => {
    const half = dirs.map((d, i) => { const [y, r] = row[i]; return [Math.sin(d * RAD) * r, y, Math.cos(d * RAD) * r]; });
    return [...half, ...half.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])];
  }));
}
/** A cylinder with `n` sides along `d`, from `o`: [how far along, radius] per ring. */
function drum(o, d, n, rings) {
  const l = Math.hypot(...d), u = d.map((x) => x / l), a = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], k = a.reduce((s, x, i) => s + x * u[i], 0);
  let e = a.map((x, i) => x - u[i] * k); const m = Math.hypot(...e); e = e.map((x) => x / m); const g = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]];
  return loft(rings.map(([t, r]) => Array.from({ length: n }, (_, i) => { const x = ((i + 0.5) / n) * 2 * Math.PI, c = Math.cos(x) * r, s = Math.sin(x) * r; return o.map((v, q) => v + u[q] * t + e[q] * c + g[q] * s); })));
}
/** Solids given round the head, put on this body's head. */
function onHead(b, solids) {
  const { eye, k, wide, c, reach } = skull(b), i = b.skinNames.indexOf('head'), w = b.skinNames.map((_, n) => (n === i ? 1 : 0)), s = [0, c[1] + reach([0, 1, 0]), c[2]];
  return solids.map(({ pts, idx, crisp }) => ({ pts: pts.map(([x, y, z]) => [x * wide * CM, eye + y * k * CM, c[2] + z * wide * CM]), idx, crisp, w, s }));
}

// --- the gas mask of the hazmat suit ---------------------------------------------------------------------------------------------
/** A shield seen from the front, bent back round the face: `half` its right-hand outline from top to bottom, `at` per ring [size, how far forward]. */
const shield = (half, bend, at) => bent([...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])], at, bend);
function gasmask(b) {
  // a dark facepiece from brow to chin, narrowing downwards, with one wide window; a valve in front of the mouth and a canister on either cheek
  const face = crisp(shield(through(MASK, 13), 0.04, [[1, 7], [1, 13.4], [0.92, 14.4], [0.6, 14.4], [0.3, 14.4]]), 100);
  // the window: one pane, bent round the face
  const lo = curve([0, 2.6, 5.8, 7.4], [-3.5, -3.4, -2, 0.8]), hi = curve([0, 2.6, 5.8, 7.4], [8.8, 8.7, 7.6, 5.4]), half = [...[0, 2.2, 4.2, 5.8, 6.9, 7.4].map((x) => [x, hi(x)]), [7.5, 3.1], ...[7.4, 6.9, 5.8, 4.2, 2.2, 0].map((x) => [x, lo(x)])];
  const glass = crisp(shield(through(half, 19), 0.045, [[1, 12], [1, 14.6], [0.92, 15.4], [0.6, 15.4], [0.3, 15.4]]), 26);
  const valve = crisp(drum([0, -7.2, 12], [0, -0.3, 1], 16, [[0, 2.9], [3.2, 2.7], [4, 2]]), 30);
  const filter = crisp(drum([4.6, -6.4, 10.4], [0.8, -0.42, 0.5], 16, [[0, 2.4], [3, 2.4], [3.2, 4.1], [5.8, 4.1], [6.3, 3.5]]), 30);
  return onHead(b, [glass, face, valve, filter, flip(filter)]);
}

// --- helmets ------------------------------------------------------------------------------------------------------------------
// Solid right through, so hair under one needs no hiding, only trimming to fit (`rim` in GARMENTS, and patches.js).
const DIRS = [0, 30, 60, 90, 120, 150, 180];
/** A shell over the head: `rim` heights of its lower edge and `shell` its half widths per direction, `lip` how far the edge sticks out, `up` rows above it: [height, share of the width]. */
function shell(dirs, rim, wide, lip, thick, up, fold = 40) {
  const head = dirs.map((d) => 8 + 1.6 * Math.abs(Math.cos(d * RAD)));                       // just inside the skull: the underside slopes up to it, so the lip is thick at its root
  return crisp(round(dirs, [rim.map((y, i) => [y - 1.4, head[i]]), rim.map((y, i) => [y, wide[i] + lip[i]]), rim.map((y, i) => [y + thick, wide[i] + lip[i]]), rim.map((y, i) => [y + thick + 1.2, wide[i]]),
    ...up.map(([y, k], n) => rim.map((l, i) => [n ? y : Math.max(y, l + thick + 3), wide[i] * k]))], 24), fold);
}
function hardhat(b, { rim }) {
  const at = DIRS.map((d) => rim.find((p) => p[0] === d)[1]);
  const top = [[9, 13.6], [12, 13], [16.2, 9.8], [18.8, 4.6], [19.4, 0], [18.8, -4.6], [16.2, -9.6], [12, -12.8], [6.4, -13.6]];
  return onHead(b, [
    shell(DIRS, at, [13, 12.6, 11.8, 11.4, 11.8, 12.4, 12.8], [5, 4.2, 2.4, 1.8, 1.8, 2, 2.2], 2.1, [[11.6, 0.95], [15.4, 0.7], [17.8, 0.33]]),
    crisp(loft(through(top, 17).map(([y, z]) => { const l = Math.hypot(y - 6, z), u = (y - 6) / l, v = z / l; return [[-2.6, y - u * 3, z - v * 3], [-1.9, y + u * 0.6, z + v * 0.6], [1.9, y + u * 0.6, z + v * 0.6], [2.6, y - u * 3, z - v * 3]]; })), 40)]);
}
function soldier(b, { rim }) {
  const at = DIRS.map((d) => rim.find((p) => p[0] === d)[1]);
  // close round the ears with hardly any lip; a mount on the brow and a rail on either side
  const mount = crisp(slab([3.2, 8.6, 14, 1.2], [[0, 9], [0, 14.4], [0.8, 15.4], [1.8, 15.4]]), 28), wide = [13, 12.9, 12.6, 12.5, 12.6, 12.9, 13], out = curve(DIRS, wide);
  const rail = crisp(loft([50, 54, 66, 78, 90, 102, 114, 118].map((d, i) => { const y = 6 - (d - 50) * 0.016, o = i % 7 ? 1.4 : 0.8; return [[-1.4, -3], [-1.4, o * 0.6], [-0.9, o], [0.9, o], [1.4, o * 0.6], [1.4, -3]].map(([u, q]) => { const r = out(d) * 0.985 + q; return [Math.sin(d * RAD) * r, y + u, Math.cos(d * RAD) * r]; }); })), 40);
  return onHead(b, [shell(DIRS, at, wide, [0.9, 0.8, 0.7, 0.7, 0.7, 0.8, 0.9], 1.8, [[9, 0.97], [13.4, 0.8], [16.4, 0.52], [17.8, 0.2]], 55), mount, rail, flip(rail)]);
}
function fullface(b) {
  // Seen from the side an egg lying down: the chin well forward, the back full, the lower edge rising towards the neck.
  const dirs = [0, 20, 42, 66, 90, 115, 140, 162, 180], rows = [
    [[-12.4, 12.4], [-12.4, 11.8], [-12.2, 10.6], [-11.6, 9.4], [-10.8, 8.8], [-10, 8.8], [-9.2, 9], [-8.6, 9.2], [-8.4, 9.4]],
    [[-12.8, 16.6], [-12.8, 15.7], [-12.6, 13.2], [-12, 11.2], [-11.2, 10.4], [-10.4, 10.4], [-9.6, 11], [-9, 11.6], [-8.8, 12]],
    [[-9.4, 18.8], [-9.4, 17.8], [-9.2, 15], [-8.6, 12.7], [-8, 11.8], [-7.4, 11.9], [-6.6, 12.7], [-6, 13.6], [-5.8, 14.1]],
    [[-4, 18.6], [-4, 17.7], [-4, 15.5], [-3.6, 13.6], [-3.2, 12.9], [-2.8, 13.2], [-2, 14.2], [-1.6, 15.2], [-1.4, 15.7]],
    ...[[2.4, [17, 16.5, 15.2, 13.9, 13.3, 13.7, 14.8, 15.9, 16.4]], [7.8, [15.4, 15, 14, 12.9, 12.4, 12.8, 14, 15.2, 15.8]], [12.4, [12, 11.7, 10.9, 10, 9.6, 10, 11, 12.1, 12.6]], [15.4, [7, 6.9, 6.5, 6, 5.8, 6, 6.7, 7.3, 7.6]], [16.6, Array(9).fill(2.2)]].map(([y, r]) => r.map((x) => [y, x]))];
  /** The shell's half width in this direction, at this height. */
  const wide = (deg, y) => { const at = rows.slice(1).map((row) => [0, 1].map((q) => curve(dirs, row.map((p) => p[q]), true)(Math.abs(deg)))); return curve(at.map((p) => p[0]), at.map((p) => p[1]))(y); };
  // the visor: one tall window from temple to temple, a little proud of the shell all round
  const visor = crisp(loft([-80, -76, -66, -56, -46, -35, -23, -12, 0, 12, 23, 35, 46, 56, 66, 76, 80].map((d) => {
    const a = Math.abs(d), e = Math.max(0, (a - 46) / 34), lo = -4.8 + e * 3.6, hi = 8.6 - (a / 80) * 1 - e * e * 2.4, x = Math.sin(d * RAD), z = Math.cos(d * RAD);
    return [[0, -3], [0, 1.3], [0.25, 1.3], [0.5, 1.3], [0.75, 1.3], [1, 1.3], [1, -3]].map(([k, o]) => { const y = lerp(lo, hi, k), R = wide(d, y) + o; return [x * R, y, z * R]; });
  })), 40);
  const hinge = crisp(drum([10, 1.8, 0.6], [1, 0, 0.05], 16, [[0, 2.9], [4.2, 2.9], [4.7, 2.3]]), 30);
  const vent = crisp(slab([3.7, -10.4, -7.4, 1.45], [[0, 15], [0, 18.9], [0.5, 19.5]], 0.03), 28);
  return onHead(b, [crisp(round(dirs, rows, 32), 50), visor, hinge, flip(hinge), vent]);
}

// --- knee pads --------------------------------------------------------------------------------------------------------------------
function kneepads(b, g, { ahead }) {
  return ['l', 'r'].flatMap((s) => {
    const K = b.head['calf_' + s], at = (n) => b.skinNames.indexOf(n + s), w = b.skinNames.map((_, i) => (i === at('calf_') ? 0.75 : i === at('thigh_') ? 0.25 : 0));
    const z = ahead(K.x, K.y, 4 * CM), f = z / CM, put = ({ pts, idx, crisp }) => ({ pts: pts.map(([x, y, q]) => [K.x + x * CM, K.y + y * CM, q * CM]), idx, crisp, w, s: [K.x, K.y, b.head['calf_' + s].z + 4 * CM] });
    // a hard plate with a cut edge
    return [put(crisp(slab([g.wide, -g.high, g.high, 3.2], [[0, f - 7], [0, f + 0.6], [1.2, f + 1.9], [2.4, f + 2.1], [4, f + 2.2], [5.6, f + 2.2]], 0.03), 27))];
  });
}

// --- round the neck: a hood lying down the back, a jacket's collar -----------------------------------------------------------------
/** Where a neckline runs: distance from the middle of the neck and height, by direction (0 in front, 180 behind). */
function neckline(b) {
  const isNeck = b.skinNames.map((n) => /^(neck_01|head)$/.test(n)), z = b.head.neck_01.z, pts = [], neck = (v) => [0, 1, 2, 3].reduce((s, k) => s + (isNeck[b.si[v * 4 + k]] ? b.sw[v * 4 + k] : 0), 0);
  for (let t = 0; t < b.idx.length; t += 3) for (let k = 0; k < 3; k++) {
    const i = b.idx[t + k], j = b.idx[t + (k + 1) % 3], u = neck(i) - 0.349, v = neck(j) - 0.349; if (u * v >= 0) continue;
    const q = u / (u - v), p = [0, 1, 2].map((d) => lerp(b.pos[i * 3 + d], b.pos[j * 3 + d], q)); pts.push([Math.abs(Math.atan2(p[0], p[2] - z)) / RAD, Math.hypot(p[0], p[2] - z), p[1]]);
  }
  pts.sort((a, c) => a[0] - c[0]);
  return (deg) => { let i = 1; while (i < pts.length - 1 && deg > pts[i][0]) i++; const [a, c] = [pts[i - 1], pts[i]], t = Math.min(1, Math.max(0, (deg - a[0]) / (c[0] - a[0] || 1))); return [lerp(a[1], c[1], t), lerp(a[2], c[2], t)]; };
}
/** A roll of cloth round the back of the neck: per direction, the corners of its cross-section as [outwards, up] from the neckline. */
function rollNeck(b, dirs, sections) {
  const at = neckline(b), z = b.head.neck_01.z, w = b.skinNames.map((n) => (n === 'spine_03' ? 0.75 : n === 'neck_01' ? 0.25 : 0)), corner = sections[0].map((_, k) => [0, 1].map((q) => curve(dirs, sections.map((s) => s[k][q])))), line = [0, 1].map((q) => curve(dirs, dirs.map((d) => at(d)[q])));
  // the free ends are round, not cut off: the last slices shrink to their middle
  const a = dirs[0], half = [[a - 3, 0.45], [a - 2, 0.8], ...Array.from({ length: 13 }, (_, i) => [a + ((180 - a) * i) / 12, 1])].map(([deg, k]) => {
    const [r, y] = line.map((f) => f(Math.max(a, deg))), ring = corner.map((c) => c.map((f) => f(Math.max(a, deg)))), m = [0, 1].map((q) => ring.reduce((s, p) => s + p[q], 0) / ring.length);
    return ring.map((p) => { const [o, u] = p.map((x, q) => m[q] + (x - m[q]) * k), R = r + o * CM; return [Math.sin(deg * RAD) * R, y + u * CM, z + Math.cos(deg * RAD) * R]; });
  });
  const { pts, idx } = loft([...half, ...half.slice(0, -1).reverse().map((ring) => ring.map(([x, y, q]) => [-x, y, q]))]);
  return [{ pts, idx, crisp: 180, w, s: [0, b.head.neck_01.y, z - 6 * CM] }];
}
const hooddown = (b) => rollNeck(b, [28, 58, 95, 135, 180], [
  [[-1.4, -1], [1.6, -2.6], [3.4, -1.6], [3.4, 1.2], [1.6, 2.6], [-1, 2]],
  [[-1.6, -1], [2.6, -3], [5, -1.8], [5, 2], [2.6, 4], [-1, 3]],
  [[-1.6, -1], [3, -3], [6.6, -2], [7, 2.4], [4, 5], [-0.8, 4]],
  [[-1.8, -2], [3, -7], [8.6, -7], [9.4, 0.6], [6, 5], [-0.8, 4.4]],
  [[-1.8, -3], [3, -13], [7.6, -14.5], [10, -2], [6.8, 4.8], [-0.6, 4.6]]]);
const collar = (b) => rollNeck(b, [24, 55, 95, 138, 180], [
  [[-1, -3], [2, -6.4], [4.6, -5.6], [3.6, -1.4], [1.8, 1.4], [-1, 0.6]],
  [[-1, -2], [2.4, -3.4], [5, -2], [4, 1.6], [2.2, 3.8], [-0.6, 3]],
  [[-1, -2], [2.6, -2.6], [5, -1], [4.2, 2.6], [2.4, 4.8], [-0.4, 4]],
  [[-1, -2], [2.6, -3], [5, -1.6], [4.2, 2.8], [2.4, 5], [-0.4, 4.2]],
  [[-1, -2], [2.6, -3.4], [5, -2], [4.2, 2.8], [2.4, 5], [-0.4, 4.2]]]);

export { drum, flip, onHead, round };
export const GEAR = { hooddown, collar, gasmask, kneepads, hardhat, soldier, fullface, ...HATS, ...WILD_HATS };
