// More headwear and eyewear for the base bodies: baseball cap, beanie, cowboy hat, wizard hat, knight's helmet, chef's hat, glasses.
// Closed solids on the head bone, like the helmets in gear.js (read its top first). [side, up, forward] in cm on the 180 cm man, from the
// middle of the head at eye height: the skull is 8.5 to the side, 12 in front, 9 behind and 12.8 up, and trimmed hair adds 1.2 to that.
// `rim` in GARMENTS is the lower edge of a hat by direction; hair under it is trimmed. A hat without a brim gives hair a lower `rim` than its own
// edge, or a bob would stick out over it. Brims and peaks stand free, so they are as thick as gear.js asks for.
import { drum, flip, loft, onHead, round } from './gear.js';

const RAD = Math.PI / 180, DIRS = [0, 30, 60, 90, 120, 150, 180];
/** Distance to an oval round the head, by direction: half its width, its front and its back. A little square, as foreheads are. */
const oval = (side, front, back) => (d) => { const s = Math.sin(d * RAD) / side, c = Math.abs(Math.cos(d * RAD)) / (d < 90 ? front : back); return (s ** 2.4 + c ** 2.4) ** (-1 / 2.4); };
/** The garment's `rim` in these directions. */
const edge = ({ rim }, dirs = DIRS) => dirs.map((d) => { let i = 1; while (i < rim.length - 1 && d > rim[i][0]) i++; const [a, b] = [rim[i - 1], rim[i]], t = (d - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; });
/** One height or size for all directions, or a list of them. */
const each = (x, i) => (Array.isArray(x) ? x[i] : x);
/** Rows round the head as [height, share of the oval]; the first is just inside the skull, so the underside closes on the head. */
const rows = (dirs, at, low, list) => round(dirs, [low.map((y, i) => [y - 1.2, 8 + 1.6 * Math.abs(Math.cos(dirs[i] * RAD))]), low.map((y, i) => [y, at(dirs[i])]), ...list.map(([y, k]) => dirs.map((d, i) => [each(y, i), at(d) * each(k, i)]))]);

function cap(b) {
  const at = oval(10.2, 13.7, 11.5), low = edge({ rim: [[0, 4.8], [90, 4.2], [180, 2]] });
  const crown = rows(DIRS, at, low, [[low.map((y) => y + 4), 1], [[11.4, 11.2, 10.8, 10.4, 10.2, 10, 9.8], [0.96, 0.95, 0.93, 0.91, 0.9, 0.9, 0.9]], [[14.6, 14.5, 14.2, 13.8, 13.5, 13.2, 13], [0.74, 0.72, 0.69, 0.67, 0.66, 0.66, 0.66]], [15.7, 0.3]]);
  // the peak: a curved wedge, lower at the sides
  const peak = loft([-9.4, -7.6, -4, 0, 4, 7.6, 9.4].map((x) => { const d = x * x, y = -d * 0.028, tip = 21.4 - d * 0.075, root = 9 - d * 0.05; return [[x, 2.4 + y, root], [x, 7.2 + y, root], [x, 6.7 + y, tip - 1.4], [x, 5.4 + y, tip], [x, 1.9 + y, tip - 0.6]]; }));
  return onHead(b, [crown, peak, drum([0, 14.8, 0], [0, 1, 0], 6, [[0, 1.8], [1.5, 1.8], [2, 1.2]])]);
}

function beanie(b, g) {
  const at = oval(11.2, 14.2, 12.4), low = edge(g);
  return onHead(b, [
    rows(DIRS, at, low.map((y) => y + 3), [[low.map((y) => y + 7), 0.92], [12, 0.87], [15.2, 0.64], [16.8, 0.28]]),
    rows(DIRS, at, low, [[low.map((y) => y + 0.8), 1.04], [low.map((y) => y + 5), 1.04], [low.map((y) => y + 5.8), 0.97]]),
    drum([0, 14.6, 0], [0, 1, 0], 8, [[0, 2.6], [1.6, 4.2], [4.4, 4.9], [7.2, 4.2], [8.8, 2.2]])]);
}

/** A hat's brim and crown in one: `mid` and `out` [height, distance] of the brim's middle and edge per direction, then rows of the crown. The brim is THICK at its edge, square to its slope. */
const THICK = 4.5;
function brimmed(dirs, at, low, { mid, out, crown }) {
  const side = (row, k) => row.map(([y, r], i) => { const u = out[i][0] - mid[i][0], v = out[i][1] - mid[i][1], l = Math.hypot(u, v), t = (k * THICK) / 2; return [y + (t * v) / l, r - (t * u) / l]; });
  return round(dirs, [low.map((y, i) => [y - 1.2, 8 + 1.6 * Math.abs(Math.cos(dirs[i] * RAD))]), side(mid, -1.15), side(out, -1), side(out, 1), side(mid, 1.15),
    low.map((y, i) => [y + 4, at(dirs[i])]), ...crown.map(([y, k]) => dirs.map((d, i) => [each(y, i), at(d) * each(k, i)]))]);
}
/** A band round the foot of a crown. */
const band = (dirs, at, low, from, to, k = 1.05) => rows(dirs, at, low.map((y) => y + from), [[low.map((y) => y + from), k], [low.map((y) => y + to), k * 0.99], [low.map((y) => y + to), 0.9]]);

function cowboy(b, g) {
  const at = oval(10.2, 13.8, 11.8), low = edge(g);
  return onHead(b, [
    // the brim rolls up at the sides and dips in front and behind; the crown is creased from front to back and pinched in front
    brimmed(DIRS, at, low, { mid: [[5.8, 18.4], [6, 17.2], [6.4, 15.4], [6.8, 14.6], [6.3, 14.8], [5.5, 15.8], [5, 16.6]], out: [[4.6, 23.4], [5.8, 22], [8.8, 19.6], [10.8, 18.4], [9, 18.8], [5.4, 20.4], [3.9, 21.6]],
      crown: [[12, [0.95, 0.9, 0.93, 0.95, 0.96, 0.96, 0.96]], [[15.6, 18, 18.8, 18.4, 18.2, 17.6, 16.6], [0.74, 0.66, 0.68, 0.74, 0.78, 0.8, 0.82]], [[15, 14.9, 14.9, 14.9, 14.9, 14.9, 15], [0.5, 0.36, 0.26, 0.24, 0.27, 0.38, 0.56]]] }),
    band(DIRS, at, low, 3.6, 6.8)]);
}

function wizard(b, g) {
  const at = oval(10.3, 13.8, 11.9), low = edge(g), dirs = DIRS;
  const brim = brimmed(dirs, at, low, { mid: low.map((y, i) => [y + 0.8, at(dirs[i]) + 4.5]), out: [[5.8, 23.6], [5.2, 23], [4.3, 21.4], [3.9, 20.4], [4.2, 20.6], [4.8, 21.2], [5.2, 21.6]], crown: [[8.6, 0.9]] });
  // the cone: ovals along a line that leans back and then folds over to one side: [across, up, forward, size, tilt back in degrees]
  const cone = loft([[0, 6, 0, 1, 0], [0, 15, -0.2, 0.74, 3], [0.2, 22, -0.8, 0.52, 8], [0.8, 28, -2.2, 0.36, 24], [2.2, 31.6, -5.2, 0.28, 58], [4.2, 32, -9.6, 0.22, 96]].map(([x, y, z, k, tilt]) => Array.from({ length: 12 }, (_, i) => {
    const d = i * 30, r = at(d > 180 ? 360 - d : d) * k, X = Math.sin(d * RAD) * r, Z = Math.cos(d * RAD) * r, c = Math.cos(tilt * RAD), s = Math.sin(tilt * RAD); return [x + X, y + Z * s, z + Z * c];
  })));
  return onHead(b, [brim, cone, band(dirs, at, low, 3.4, 7, 1.02)]);
}

function knight(b) {
  // A great helm: a bucket with a flat top, down over the chin, its front coming to a low ridge
  const dirs = [0, 28, 60, 90, 120, 150, 180], size = [16.6, 15, 12.6, 11.9, 12.2, 12.9, 13.2], low = [-13.2, -12.8, -11.8, -10.8, -10, -9.4, -9.2];
  const wide = (d) => { const a = Math.abs(d); let i = 1; while (i < dirs.length - 1 && a > dirs[i]) i++; return size[i - 1] + (size[i] - size[i - 1]) * (a - dirs[i - 1]) / (dirs[i] - dirs[i - 1]); };
  const pail = round(dirs, [low.map((y) => [y, 9]), low.map((y, i) => [y, size[i]]), size.map((r) => [2, r]), size.map((r) => [11.4, r * 0.95]), size.map((r) => [15.6, r * 0.78])]);
  /** A strip bent round the front from temple to temple, from height `lo` to `hi`, `o` proud of the shell and running out into it at its ends. */
  const strip = (lo, hi, o) => loft([-82, -60, -28, 0, 28, 60, 82].map((d) => [[lo, -3], [lo, o], [hi, o], [hi, -3]].map(([y, q]) => { const r = wide(d) + (Math.abs(d) > 80 ? Math.min(q, 0.2) : q); return [Math.sin(d * RAD) * r, y, Math.cos(d * RAD) * r]; })));
  const bar = loft([[-13, 0], [-5, 0], [3, 0], [11, -0.8]].map(([y, z]) => [[-2.2, y, 13], [-2.2, y, 16.2 + z], [-1.5, y, 18.2 + z], [1.5, y, 18.2 + z], [2.2, y, 16.2 + z], [2.2, y, 13]]));
  // the slit for the eyes: dark, between two bars that stand proud
  return onHead(b, [pail, strip(1.6, 4.2, 1.4), strip(-3.8, -1.2, 1.4), bar, strip(-1.4, 1.8, 0.2)]);
}

function chef(b) {
  const g = { rim: [[0, 5], [90, 4.4], [180, 3]] };
  const at = oval(10.4, 13.8, 11.8), low = edge(g), dirs = [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5, 180], lower = edge(g, dirs), fold = (k) => dirs.map((_, i) => k * (i % 2 ? 0.92 : 1.04));
  const puff = rows(dirs, (d) => at(d) * 0.98, lower.map((y) => y + 7), [[13.4, 0.9], [17, fold(1.22)], [22, fold(1.34)], [26.6, fold(1.2)], [29.4, 0.72]]);
  return onHead(b, [puff, rows(DIRS, at, low, [[13, 1.03], [13.6, 0.96]])]);
}

function glasses(b) {
  // two thick frames sunk into the face, a bridge, and short arms lying against the temples
  const pane = (w, h, c, z) => [[w - c, -h], [w, c - h], [w, h - c], [w - c, h], [c - w, h], [-w, h - c], [-w, c - h], [c - w, -h]].map(([x, y]) => [4.1 + x, y, z - (x + 4.1) ** 2 * 0.04]);
  const frame = loft([pane(3.7, 3.2, 1, 7), pane(3.7, 3.2, 1, 13.5)]), lens = loft([pane(2.5, 2, 0.7, 9), pane(2.5, 2, 0.7, 13.9)]);
  const arm = loft([[6.6, 10.8], [8.1, 9], [8.8, 5], [8.6, 0]].map(([x, z]) => [[x - 2.4, 0, z], [x + 0.9, 0, z], [x + 0.9, 2.4, z], [x - 2.4, 2.4, z]]));
  const bridge = loft([-1.6, 1.6].map((x) => [[x, -0.4, 9], [x, -0.4, 13.6], [x, 2, 13.6], [x, 2, 9]]));
  return onHead(b, [frame, flip(frame), lens, flip(lens), bridge, arm, flip(arm)]);
}

export { DIRS, band, brimmed, edge, oval, rows };
export const HATS = { cap, beanie, cowboy, wizard, knight, chef, glasses };
