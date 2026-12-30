// More headwear and eyewear for the base bodies: baseball cap, beanie, cowboy hat, wizard hat, knight's helmet, chef's hat, glasses.
// Closed solids on the head bone, like the helmets in gear.js (read its top first). [side, up, forward] in cm on the 180 cm man, from the
// middle of the head at eye height: the skull is 8.5 to the side, 12 in front, 9 behind and 12.8 up, and trimmed hair adds 1.2 to that.
// `rim` in GARMENTS is the lower edge of a hat by direction; hair under it is trimmed. A hat without a brim gives hair a lower `rim` than its own
// edge, or a bob would stick out over it. Brims and peaks stand free, so they are as thick as gear.js asks for.
import { ball, crisp, curve, drum, flip, loft, onHead, round, slab, through } from './gear.js';

const RAD = Math.PI / 180, DIRS = [0, 30, 60, 90, 120, 150, 180], N = 24, WIDE = 32;      // N, WIDE: points round a crown and round a brim. With fewer the flats of their edges show
/** Distance to an oval round the head, by direction: half its width, its front and its back. A little square, as foreheads are. */
const oval = (side, front, back) => (d) => { const s = Math.sin(d * RAD) / side, c = Math.abs(Math.cos(d * RAD)) / (d < 90 ? front : back); return (s ** 2.4 + c ** 2.4) ** (-1 / 2.4); };
/** The garment's `rim` in these directions. */
const edge = ({ rim }, dirs = DIRS) => dirs.map((d) => { let i = 1; while (i < rim.length - 1 && d > rim[i][0]) i++; const [a, b] = [rim[i - 1], rim[i]], t = (d - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; });
/** One height or size for all directions, or a list of them. */
const each = (x, i) => (Array.isArray(x) ? x[i] : x);
/** Rows round the head as [height, share of the oval]; the first is just inside the skull, so the underside closes on the head. Smooth all round, its edges sharp. */
const rows = (dirs, at, low, list, n = N) => crisp(round(dirs, [low.map((y, i) => [y - 0.9, 8 + 1.6 * Math.abs(Math.cos(dirs[i] * RAD))]), low.map((y, i) => [y, at(dirs[i])]), ...list.map(([y, k]) => dirs.map((d, i) => [each(y, i), at(d) * each(k, i)]))], n), 45);

function cap(b) {
  const at = oval(10.2, 13.7, 11.5), low = edge({ rim: [[0, 4.8], [90, 4.2], [180, 2]] });
  const crown = rows(DIRS, at, low, [[low.map((y) => y + 4), 1], [[11.4, 11.2, 10.8, 10.4, 10.2, 10, 9.8], [0.96, 0.95, 0.93, 0.91, 0.9, 0.9, 0.9]], [[14.6, 14.5, 14.2, 13.8, 13.5, 13.2, 13], [0.74, 0.72, 0.69, 0.67, 0.66, 0.66, 0.66]], [15.7, 0.3]]);
  // the peak: from temple to temple, each slice from inside the crown to its edge. It droops to the sides, and both ends run out inside the crown
  const slice = (t) => {
    const a = t * 64, end = Math.abs(t) === 1, c = Math.cos(t * 90 * RAD), R = at(Math.abs(a)) - 3.6, y = curve(DIRS, low, true)(Math.abs(a)) + 1.9, root = [Math.sin(a * RAD) * R, y, Math.cos(a * RAD) * R], x = 9.7 * Math.sin(t * 90 * RAD);
    const out = [x, y - 1.2 * c - x * x * 0.02 * Math.min(1, 3 * c), 5.6 + 16 * Math.max(0, c) ** 0.75];
    return [[0, -1.9], [0.5, -1.9], [0.94, -1.8], [1, -1.2], [1, 1.2], [0.94, 1.8], [0.5, 2.1], [0, 1.9]].map(([u, h]) => root.map((v, q) => v + (out[q] - v) * u + (q === 1 ? h * (end ? 0.6 : 1) : 0)));
  };
  return onHead(b, [crown, crisp(loft([-1, -0.94, -0.84, -0.7, -0.54, -0.36, -0.18, 0, 0.18, 0.36, 0.54, 0.7, 0.84, 0.94, 1].map(slice)), 100), ball([0, 15.4, 0], [2, 1.5, 2], 10)]);
}

function beanie(b, g) {
  const at = oval(11.2, 14.2, 12.4), low = edge(g);
  return onHead(b, [
    ...[rows(DIRS, at, low.map((y) => y + 3), [[low.map((y) => y + 7), 0.92], [12, 0.87], [15.2, 0.64], [16.8, 0.28]]),
    rows(DIRS, at, low, [[low.map((y) => y + 0.8), 1.04], [low.map((y) => y + 5), 1.04], [low.map((y) => y + 5.8), 0.97]])].map((x) => crisp(x, 180)),
    ball([0, 19, 0], [4.9, 4.7, 4.9], 14)]);
}

/** A hat's brim and crown in one: `mid` and `out` [height, distance] of the brim's middle and edge per direction, then rows of the crown. The brim is THICK at its edge, square to its slope. */
const THICK = 4.5;
function brimmed(dirs, at, low, { mid, out, crown }) {
  const side = (row, k) => row.map(([y, r], i) => { const u = out[i][0] - mid[i][0], v = out[i][1] - mid[i][1], l = Math.hypot(u, v), t = (k * THICK) / 2; return [y + (t * v) / l, r - (t * u) / l]; });
  return crisp(round(dirs, [low.map((y, i) => [y - 1.2, 8 + 1.6 * Math.abs(Math.cos(dirs[i] * RAD))]), side(mid, -1.15), side(out, -1), side(out, 1), side(mid, 1.15),
    low.map((y, i) => [y + 4, at(dirs[i])]), ...crown.map(([y, k]) => dirs.map((d, i) => [each(y, i), at(d) * each(k, i)]))], WIDE), 65);
}
/** A band round the foot of a crown. */
const band = (dirs, at, low, from, to, k = 1.05) => rows(dirs, at, low.map((y) => y + from), [[low.map((y) => y + from), k], [low.map((y) => y + to), k * 0.99], [low.map((y) => y + to), 0.9]], WIDE);

function cowboy(b, g) {
  const at = oval(10.2, 13.8, 11.8), low = edge(g);
  return onHead(b, [
    // the brim rolls up at the sides and dips in front and behind; the crown is creased from front to back and pinched in front
    brimmed(DIRS, at, low, { mid: [[5.8, 18.4], [6, 17.2], [6.4, 15.4], [6.8, 14.6], [6.3, 14.8], [5.5, 15.8], [5, 16.6]], out: [[4.6, 23.4], [5.8, 22], [8.8, 19.6], [10.8, 18.4], [9, 18.8], [5.4, 20.4], [3.9, 21.6]],
      crown: [[12, [0.95, 0.9, 0.93, 0.95, 0.96, 0.96, 0.96]], [[15.6, 18, 18.8, 18.4, 18.2, 17.6, 16.6], [0.74, 0.66, 0.68, 0.74, 0.78, 0.8, 0.82]], [[16.1, 17.6, 17.9, 17.6, 17.5, 17.1, 16.7], [0.63, 0.54, 0.52, 0.55, 0.58, 0.63, 0.71]], [[15, 14.9, 14.9, 14.9, 14.9, 14.9, 15], [0.5, 0.36, 0.26, 0.24, 0.27, 0.38, 0.56]]] }),
    band(DIRS, at, low, 3.6, 6.8)]);
}

function wizard(b, g) {
  const at = oval(10.3, 13.8, 11.9), low = edge(g), dirs = DIRS;
  const brim = brimmed(dirs, at, low, { mid: low.map((y, i) => [y + 0.8, at(dirs[i]) + 4.5]), out: [[5.8, 23.6], [5.2, 23], [4.3, 21.4], [3.9, 20.4], [4.2, 20.6], [4.8, 21.2], [5.2, 21.6]], crown: [[8.6, 0.9]] });
  // the cone: ovals along a line that leans back and then folds over to one side: [across, up, forward, size, tilt back in degrees]
  const cone = crisp(loft(through([[0, 6, 0, 1, 0], [0, 15, -0.2, 0.74, 3], [0.2, 22, -0.8, 0.52, 8], [0.8, 28, -2.2, 0.36, 24], [2.2, 31.6, -5.2, 0.28, 58], [4.2, 32, -9.6, 0.21, 96], [4.6, 31.7, -10.8, 0.13, 100]], 14).map(([x, y, z, k, tilt]) => Array.from({ length: 16 }, (_, i) => {
    const d = i * 22.5, r = at(d > 180 ? 360 - d : d) * k, X = Math.sin(d * RAD) * r, Z = Math.cos(d * RAD) * r, c = Math.cos(tilt * RAD), s = Math.sin(tilt * RAD); return [x + X, y + Z * s, z + Z * c];
  }))), 180);
  return onHead(b, [brim, cone, band(dirs, at, low, 3.4, 7, 1.02)]);
}

function knight(b) {
  // A great helm: a bucket with a flat top, down over the chin, its front coming to a low ridge
  const dirs = [0, 28, 60, 90, 120, 150, 180], size = [16.6, 15, 12.6, 11.9, 12.2, 12.9, 13.2], low = [-13.2, -12.8, -11.8, -10.8, -10, -9.4, -9.2];
  const front = curve(dirs, size, true), wide = (d) => front(Math.abs(d));
  const pail = crisp(round(dirs, [low.map((y) => [y, 9]), low.map((y, i) => [y, size[i]]), size.map((r) => [2, r]), size.map((r) => [11.4, r * 0.95]), size.map((r) => [15.6, r * 0.72])], WIDE), 27);
  /** A strip bent round the front from temple to temple, from height `lo` to `hi`, `o` proud of the shell and running out into it at its ends. */
  const strip = (lo, hi, o) => crisp(loft([-84, -76, -68, -58, -48, -38, -28, -18, -9, 0, 9, 18, 28, 38, 48, 58, 68, 76, 84].map((d) => [[lo, -3], [lo, 1], [hi, 1], [hi, -3]].map(([y, q]) => { const r = wide(d) + (q > 0 ? 0.1 + (o - 0.1) * Math.min(1, (84 - Math.abs(d)) / 20) : q); return [Math.sin(d * RAD) * r, y, Math.cos(d * RAD) * r]; }))), 40);
  const bar = crisp(loft([[-13, 0], [-5, 0], [3, 0], [11, -0.8]].map(([y, z]) => [[-2.2, y, 13], [-2.2, y, 16.2 + z], [-1.5, y, 18.2 + z], [1.5, y, 18.2 + z], [2.2, y, 16.2 + z], [2.2, y, 13]])), 25);
  // the slit for the eyes: dark, between two bars that stand proud
  return onHead(b, [pail, strip(1.6, 4.2, 1.4), strip(-3.8, -1.2, 1.4), bar, strip(-1.4, 1.8, 0.2)]);
}

function chef(b) {
  const g = { rim: [[0, 5], [90, 4.4], [180, 3]] };
  // eight soft pleats, deepest where it is widest
  const at = oval(10.4, 13.8, 11.8), low = edge(g), dirs = Array.from({ length: 33 }, (_, i) => i * 5.625), lower = edge(g, dirs), fold = (k, deep) => dirs.map((d) => k * (1 + deep * Math.cos(d * 8 * RAD)));
  const puff = rows(dirs, (d) => at(d) * 0.98, lower.map((y) => y + 7), [[13.4, fold(0.9, 0.02)], [15.4, fold(1.08, 0.05)], [18.4, fold(1.22, 0.06)], [22, fold(1.28, 0.06)], [25.4, fold(1.2, 0.05)], [28, fold(0.98, 0.03)], [29.6, fold(0.6, 0)]], 0);
  return onHead(b, [crisp(puff, 180), rows(DIRS, at, low, [[13, 1.03], [13.6, 0.96]])]);
}

function glasses(b) {
  // two thick frames sunk into the face, a bridge, and short arms lying against the temples
  const frame = crisp(slab([3.7, -3.2, 3.2, 2], [[0, 7], [0, 13.1], [0.4, 13.6], [1.6, 13.6]], 0.04, 4.1), 32), lens = crisp(slab([2.6, -2.1, 2.1, 1.3], [[0, 9], [0, 13.9], [0.3, 14.3], [1, 14.3]], 0.04, 4.1), 32);
  const arm = crisp(loft(through([[6.6, 10.8], [8.1, 9], [8.8, 5], [8.6, 0]], 9).map(([x, z]) => [[x - 2.4, 0, z], [x + 0.6, 0, z], [x + 0.9, 0.4, z], [x + 0.9, 2, z], [x + 0.6, 2.4, z], [x - 2.4, 2.4, z]])), 50);
  const bridge = crisp(loft([-1.6, 0, 1.6].map((x) => [[x, -0.4, 9], [x, -0.4, 13.2], [x, 0, 13.6], [x, 1.6, 13.6], [x, 2, 13.2], [x, 2, 9]])), 50);
  return onHead(b, [frame, flip(frame), lens, flip(lens), bridge, arm, flip(arm)]);
}

export { DIRS, band, brimmed, edge, oval, rows };
export const HATS = { cap, beanie, cowboy, wizard, knight, chef, glasses };
