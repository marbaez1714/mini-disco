// Hard pieces for the base bodies: helmets, a gas mask, knee pads, a hood hanging down the back. Unlike clothes (costumes.js) they
// are solids of their own, closed and with big flat facets, sunk into what they sit on; the export joins them to the figure.
// Every point of a solid follows the same bones in the same measure, so it keeps its shape in every pose.
// Heads: [side, up, forward] from the point between the ears at eye height, in cm on the 180 cm man, fitted to each head.
// To add one, write a function (body, garment) => [{ pts, idx, w, s }] and name it in GEAR: `w` its bone weights, `s` the skin
// point it hangs on. Keep parts that stand free 4.5 cm thick or more (0.8 mm at 32 mm): test/thin.mjs checks it.
import { HATS } from './gear-hats.js';
import { WILD_HATS } from './gear-hats-wild.js';
import { MASK, skull } from './patches.js';

const CM = 96.57 / 180, RAD = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t;

// --- solids -------------------------------------------------------------------------------------------------------------------
/** Rings of points joined up, closed at both ends. Every ring has the same number of points. `flat`: ends made of plates (see plate). */
export function loft(rings, flat) {
  const n = rings[0].length, idx = [], pts = rings.flat();
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; idx.push(a, b, b + n, a, b + n, a + n); }
  const plates = [[0, 3, 4], [0, 4, 7], [0, 1, 2], [0, 2, 3], [7, 4, 5], [7, 5, 6]], last = (rings.length - 1) * n;
  if (flat) for (const [a, b, c] of plates) idx.push(a, c, b, last + a, last + b, last + c);
  // each end closes on its middle, so a bent rim closes cleanly too
  else for (const [o, flip] of [[0, 1], [(rings.length - 1) * n, 0]]) {
    const m = pts.push([0, 1, 2].map((q) => pts.slice(o, o + n).reduce((s, p) => s + p[q], 0) / n)) - 1;
    for (let i = 0; i < n; i++) { const a = o + i, b = o + (i + 1) % n; idx.push(...(flip ? [b, a, m] : [a, b, m])); }
  }
  // facing outwards, whichever way the rings run
  let v = 0; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [pts[idx[i]], pts[idx[i + 1]], pts[idx[i + 2]]]; v += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  if (v < 0) idx.reverse();
  return { pts, idx };
}
const flip = ({ pts, idx }) => ({ pts: pts.map(([x, y, z]) => [-x, y, z]), idx: idx.toReversed() });
/** Rings round the head: `dirs` in degrees (0 the face, 90 the ear, 180 the back) on one side; each row gives [height, distance] per direction. */
const round = (dirs, rows) => loft(rows.map((row) => {
  const half = dirs.map((d, i) => { const [y, r] = row[i]; return [Math.sin(d * RAD) * r, y, Math.cos(d * RAD) * r]; });
  return [...half, ...half.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])];
}));
/** A cylinder with `n` sides along `d`, from `o`: [how far along, radius] per ring. */
function drum(o, d, n, rings) {
  const l = Math.hypot(...d), u = d.map((x) => x / l), a = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], k = a.reduce((s, x, i) => s + x * u[i], 0);
  let e = a.map((x, i) => x - u[i] * k); const m = Math.hypot(...e); e = e.map((x) => x / m); const g = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]];
  return loft(rings.map(([t, r]) => Array.from({ length: n }, (_, i) => { const x = ((i + 0.5) / n) * 2 * Math.PI, c = Math.cos(x) * r, s = Math.sin(x) * r; return o.map((v, q) => v + u[q] * t + e[q] * c + g[q] * s); })));
}
/** An eight-cornered plate seen from the front: half its width, its bottom and top, how much the corners are cut, how far forward; bent back round the face. */
const plate = (x, lo, hi, cut, z, bend = 0) => [[x - cut, lo], [x, lo + cut], [x, hi - cut], [x - cut, hi]].flatMap((p) => [p]).concat([[-x + cut, hi], [-x, hi - cut], [-x, lo + cut], [-x + cut, lo]]).map(([a, b]) => [a, b, z - a * a * bend]);

/** Solids given round the head, put on this body's head. */
function onHead(b, solids) {
  const { eye, k, wide, c, reach } = skull(b), i = b.skinNames.indexOf('head'), w = b.skinNames.map((_, n) => (n === i ? 1 : 0)), s = [0, c[1] + reach([0, 1, 0]), c[2]];
  return solids.map(({ pts, idx }) => ({ pts: pts.map(([x, y, z]) => [x * wide * CM, eye + y * k * CM, c[2] + z * wide * CM]), idx, w, s }));
}

// --- the gas mask of the hazmat suit ---------------------------------------------------------------------------------------------
/** A shield seen from the front, bent back round the face: `half` its right-hand outline from top to bottom, `at` per ring [size, how far forward]. */
const shield = (half, bend, at) => loft(at.map(([k, z]) => { const m = (half[0][1] + half.at(-1)[1]) / 2, pts = half.map(([x, y]) => [x * k, m + (y - m) * k]); return [...pts, ...pts.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z - x * x * bend]); }));
function gasmask(b) {
  // a dark facepiece from brow to chin, narrowing downwards, with one wide window; a valve in front of the mouth and a canister on either cheek
  const face = shield(MASK, 0.04, [[1, 7], [1, 13.4], [0.92, 14.4], [0.3, 14.4]]);
  // the window: five flat upright panes
  const glass = loft([[-7.4, 0.8, 5.4], [-5.8, -2, 7.6], [-2.6, -3.4, 8.7], [2.6, -3.4, 8.7], [5.8, -2, 7.6], [7.4, 0.8, 5.4]].map(([x, lo, hi]) => { const z = 15.4 - x * x * 0.045; return [[x, lo, z - 3.4], [x, lo, z - 0.7], [x * 0.94, lo + 0.8, z], [x * 0.94, hi - 0.8, z], [x, hi, z - 0.7], [x, hi, z - 3.4]]; }));
  const valve = drum([0, -7.2, 12], [0, -0.3, 1], 8, [[0, 2.9], [3.2, 2.7], [4, 2]]);
  const filter = drum([4.6, -6.4, 10.4], [0.8, -0.42, 0.5], 8, [[0, 2.4], [3, 2.4], [3.2, 4.1], [5.8, 4.1], [6.3, 3.5]]);
  return onHead(b, [glass, face, valve, filter, flip(filter)]);
}

// --- helmets ------------------------------------------------------------------------------------------------------------------
// Solid right through, so hair under one needs no hiding, only trimming to fit (`rim` in GARMENTS, and patches.js).
const DIRS = [0, 30, 60, 90, 120, 150, 180];
/** A shell over the head: `rim` heights of its lower edge and `shell` its half widths per direction, `lip` how far the edge sticks out, `up` rows above it: [height, share of the width]. */
function shell(dirs, rim, wide, lip, thick, up) {
  const head = dirs.map((d) => 8 + 1.6 * Math.abs(Math.cos(d * RAD)));                       // just inside the skull: the underside slopes up to it, so the lip is thick at its root
  return round(dirs, [rim.map((y, i) => [y - 1.4, head[i]]), rim.map((y, i) => [y, wide[i] + lip[i]]), rim.map((y, i) => [y + thick, wide[i] + lip[i]]), rim.map((y, i) => [y + thick + 1.2, wide[i]]),
    ...up.map(([y, k], n) => rim.map((l, i) => [n ? y : Math.max(y, l + thick + 3), wide[i] * k]))]);
}
function hardhat(b, { rim }) {
  const at = DIRS.map((d) => rim.find((p) => p[0] === d)[1]);
  const top = [[9, 13.6], [12, 13], [16.2, 9.8], [18.8, 4.6], [19.4, 0], [18.8, -4.6], [16.2, -9.6], [12, -12.8], [6.4, -13.6]];
  return onHead(b, [
    shell(DIRS, at, [13, 12.6, 11.8, 11.4, 11.8, 12.4, 12.8], [5, 4.2, 2.4, 1.8, 1.8, 2, 2.2], 2.1, [[11.6, 0.95], [15.4, 0.7], [17.8, 0.33]]),
    loft(top.map(([y, z]) => { const l = Math.hypot(y - 6, z), u = (y - 6) / l, v = z / l; return [[-2.6, y - u * 3, z - v * 3], [-1.9, y + u * 0.6, z + v * 0.6], [1.9, y + u * 0.6, z + v * 0.6], [2.6, y - u * 3, z - v * 3]]; }))]);
}
function soldier(b, { rim }) {
  const at = DIRS.map((d) => rim.find((p) => p[0] === d)[1]);
  // close round the ears with hardly any lip; a mount on the brow and a rail on either side
  const mount = loft([plate(3.2, 8.6, 14, 1, 9), plate(3.2, 8.6, 14, 1, 14.4), plate(2.2, 9.6, 13, 0.7, 15.4)], true);
  const rail = loft([[7, 4.6, 8], [7, 7.4, 8], [-7.4, 6.2, 8], [-7.4, 3.4, 8]].map((p) => p).reduce((R, [z, y]) => (R[0].push([9, y, z]), R[1].push([13.6, y, z]), R[2].push([14.2, y + (y > (z > 0 ? 6 : 5) ? -0.6 : 0.6), z * 0.86]), R), [[], [], []]));
  return onHead(b, [shell(DIRS, at, [13, 12.9, 12.6, 12.5, 12.6, 12.9, 13], [0.9, 0.8, 0.7, 0.7, 0.7, 0.8, 0.9], 1.8, [[9, 0.97], [13.4, 0.8], [16.4, 0.52], [17.8, 0.2]]), mount, rail, flip(rail)]);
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
  const wide = (deg, y) => {
    const a = Math.abs(deg); let i = 1; while (i < dirs.length - 1 && a > dirs[i]) i++; const u = (a - dirs[i - 1]) / (dirs[i] - dirs[i - 1]), at = (r) => [0, 1].map((q) => lerp(rows[r][i - 1][q], rows[r][i][q], u));
    let r = 2; while (r < rows.length - 1 && y > at(r)[0]) r++; const [p, q] = [at(r - 1), at(r)]; return lerp(p[1], q[1], Math.min(1, Math.max(0, (y - p[0]) / (q[0] - p[0]))));
  };
  // the visor: one tall window from temple to temple, a little proud of the shell all round
  const visor = loft([-80, -66, -46, -23, 0, 23, 46, 66, 80].map((d) => {
    const a = Math.abs(d), e = Math.max(0, (a - 46) / 34), lo = -4.8 + e * 3.6, hi = 8.6 - (a / 80) * 1 - e * e * 2.4, mid = (lo + hi) / 2, x = Math.sin(d * RAD), z = Math.cos(d * RAD);
    return [[lo, -3], [lo, 0.9], [mid, 1], [hi, 0.9], [hi, -3]].map(([y, o]) => { const R = wide(d, y) + o; return [x * R, y, z * R]; });
  }));
  const hinge = drum([10, 1.8, 0.6], [1, 0, 0.05], 8, [[0, 2.9], [4.2, 2.9], [4.7, 2.3]]);
  const vent = shield([[0, -7.4], [3, -7.6], [3.8, -8.9], [2.8, -10.2], [0, -10.4]], 0.03, [[1, 15], [1, 19], [0.7, 19.5], [0.3, 19.5]]);
  return onHead(b, [round(dirs, rows), visor, hinge, flip(hinge), vent]);
}

// --- knee pads --------------------------------------------------------------------------------------------------------------------
function kneepads(b, g, { ahead }) {
  return ['l', 'r'].flatMap((s) => {
    const K = b.head['calf_' + s], at = (n) => b.skinNames.indexOf(n + s), w = b.skinNames.map((_, i) => (i === at('calf_') ? 0.75 : i === at('thigh_') ? 0.25 : 0));
    const z = ahead(K.x, K.y, 4 * CM), f = z / CM, put = ({ pts, idx }) => ({ pts: pts.map(([x, y, q]) => [K.x + x * CM, K.y + y * CM, q * CM]), idx, w, s: [K.x, K.y, b.head['calf_' + s].z + 4 * CM] });
    return [put(loft([plate(g.wide, -g.high, g.high, 2.6, f - 7, 0), plate(g.wide, -g.high, g.high, 2.6, f + 1, 0.03), plate(g.wide - 2, -g.high + 2, g.high - 2, 2, f + 2.8, 0.03)], true))];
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
  const at = neckline(b), z = b.head.neck_01.z, w = b.skinNames.map((n) => (n === 'spine_03' ? 0.75 : n === 'neck_01' ? 0.25 : 0)), half = dirs.map((deg, i) => { const [r, y] = at(deg); return sections[i].map(([o, u]) => { const R = r + o * CM; return [Math.sin(deg * RAD) * R, y + u * CM, z + Math.cos(deg * RAD) * R]; }); });
  const { pts, idx } = loft([...half, ...half.slice(0, -1).reverse().map((ring) => ring.map(([x, y, q]) => [-x, y, q]))]);
  return [{ pts, idx, w, s: [0, b.head.neck_01.y, z - 6 * CM] }];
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
