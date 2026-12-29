// The wacky hats for the base bodies: sombrero, viking helmet, crown, propeller cap, saucepan, traffic cone, tricorn, jester's cap, lampshade, rubber duck, cake.
// Closed solids on the head bone, made and measured like those in gear-hats.js (read its top first). Each is a silhouette first: a few big
// flat facets in two or three colours. What stands free (horns, points, blades, handle, corners, bells, bill, candles) is as thick as gear.js asks for.
import { drum, flip, loft, onHead, round } from './gear.js';
import { DIRS, band, brimmed, edge, oval, rows } from './gear-hats.js';
import { both, egg, fin, rope, snout, turned } from './mode-kit.js';

const RAD = Math.PI / 180, FINE = [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5, 180];
const UP = [0, 1, 0], MID = 1.2;      // MID: how far forward the middle of the skull is, for hats that are round and not oval
/** On a costume head with its eyes on top (the frog): these hats rest on the eyes, or they would swallow them. */
const clear = ({ giant }, shapes) => (giant?.up < 0 ? shapes.map(({ pts, idx }) => ({ pts: pts.map(([x, y, z]) => [x, y + 8.6, z]), idx })) : shapes);

function sombrero(b, g) {
  const at = oval(10.4, 13.8, 11.9), low = edge(g, FINE), all = (y, r) => FINE.map(() => [y, r]);
  // the brim lies flat first, then turns up all round and ends in a roll of braid
  const roll = (from) => rope(Array.from({ length: 11 }, (_, i) => { const a = (from + i * 22.5) * RAD; return [Math.sin(a) * 26.4, 10.4, Math.cos(a) * 26.4]; }), 2.7);
  return onHead(b, [
    brimmed(FINE, at, low, { mid: all(5.4, 19.5), out: all(9.8, 26.2), crown: [[14, 0.92], [22, 0.72], [28, 0.52], [30.4, 0.26]] }),
    rows(FINE, at, low.map((y) => y + 3.4), [[7.4, 1.04], [17, 0.92], [17, 0.76]]), roll(-22.5), roll(157.5)]);
}

function viking(b) {
  const g = { rim: [[0, 5], [90, 4.2], [180, 2]] }, at = oval(11, 14.2, 12.2), low = edge(g);
  const arch = [[4.6, 13.6], [10, 14.1], [11.6, 12.8], [15.1, 9.4], [17.2, 4.4], [18, 0], [17.2, -3.8], [15.1, -8.1], [11.5, -11], [7, -12.1], [2.6, -11.6]];
  const horn = rope([[8, 9.4, 0], [14, 10, 0], [19, 12.6, 0.4], [21.8, 17.4, 1], [22, 23, 1.8], [20.6, 28, 2.6], [20.2, 29, 2.8]], [4.7, 4.6, 4.2, 3.7, 3.2, 2.7, 1.7]);
  return onHead(b, [
    rows(DIRS, at, low, [[low.map((y) => y + 5), 1], [11.4, 0.9], [15, 0.66], [17, 0.3]]),
    band(DIRS, at, low, -0.4, 4.4, 1.09),
    // a ridge from the brow over the top to the nape
    loft(arch.map(([y, z]) => { const l = Math.hypot(y - 5, z), u = (y - 5) / l, v = z / l; return [[-2.4, y - u * 3, z - v * 3], [-1.8, y + u, z + v], [1.8, y + u, z + v], [2.4, y - u * 3, z - v * 3]]; })),
    ...both(horn)]);
}

function crown(b) {
  // six points with blunt tops, a bead on each: from bead to bead the wall dips in a V. As thick as a brim, down to the cap of red velvet inside
  const g = { rim: [[0, 5.2], [90, 4.8], [180, 3.8]] }, at = oval(10.8, 14, 12), dirs = [0, 6, 30, 54, 66, 90, 114, 126, 150, 174, 180], low = edge(g, dirs);
  const wall = (dip, tip, out) => dirs.map((d) => [d % 60 === 30 ? dip : tip, at(d) + out]), tips = [0, 60, 120, 180, -60, -120];
  return onHead(b, [
    round(dirs, [low.map((y, i) => [y - 1.2, 8 + 1.6 * Math.abs(Math.cos(dirs[i] * RAD))]), low.map((y, i) => [y, at(dirs[i])]), wall(9.6, 9.6, 0), wall(11.6, 19.6, 1.6), wall(11.6, 19.6, -3.1), wall(9.6, 9.6, -4.6)]),
    band(DIRS, at, edge(g), -0.2, 4, 1.09),
    ...tips.map((d) => { const r = at(Math.abs(d)) - 0.7; return drum([Math.sin(d * RAD) * r, 20.4, Math.cos(d * RAD) * r], UP, 6, [[-2.8, 2], [-1.1, 3.1], [1.1, 3.1], [2.8, 1.7]]); }),
    rows(DIRS, (d) => at(d) * 0.8, edge(g), [[12.4, 0.94], [16, 0.7], [17.6, 0.34]])]);
}

function propeller(b) {
  const g = { rim: [[0, 4.8], [90, 4.2], [180, 2.4]] }, at = oval(10.6, 13.9, 12), low = edge(g), dome = [[7.6, 1], [11.6, 0.9], [15, 0.64], [16.6, 0.3]];
  // every other panel is a wedge of its own that stands a little proud
  const panel = (c) => loft([[4.6, 1], ...dome].map(([y, k]) => [[-30, 0.7], [0, 0.7], [30, 0.7], [30, -3], [0, -3], [-30, -3]].map(([a, o]) => { const d = c + a, r = at(Math.abs(((d + 180) % 360) - 180)) * k + o; return [Math.sin(d * RAD) * r, y + (o > 0 ? 0.4 : -1.5), Math.cos(d * RAD) * r]; })));
  const blades = loft([[-16, 2.8, 32], [-14.4, 4.3, 32], [-7, 3.9, 30], [-2.2, 2.4, 0], [2.2, 2.4, 0], [7, 3.9, -30], [14.4, 4.3, -32], [16, 2.8, -32]].map(([x, w, turn]) => { const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD); return [[w - 1, -2.3], [w, 0], [w - 1, 2.3], [1 - w, 2.3], [-w, 0], [1 - w, -2.3]].map(([z, y]) => [x, 23 + y * c - z * s, z * c + y * s]); }));
  return onHead(b, [
    rows(DIRS, at, low, dome), ...[0, 120, 240].map(panel), band(DIRS, at, low, -0.4, 3.6, 1.07),
    drum([0, 15, 0], UP, 6, [[0, 3.6], [1.6, 3.6], [2.6, 2.7], [6, 2.7]]), turned(blades, 24), drum([0, 23, 0], UP, 6, [[-2.8, 3], [2.8, 3], [3.9, 1.8]])]);
}

function saucepan(b, g) {
  // upside down: its rolled lip round the brow, its copper bottom on top, the handle sticking out at the side
  const way = [Math.sin(118 * RAD), 0.1, Math.cos(118 * RAD)], out = (t) => [way[0] * t, 9.6 + way[1] * t, MID + way[2] * t], pot = (rings) => drum([0, 0, MID], UP, 14, rings);
  return onHead(b, clear(g, [
    pot([[5, 13.7], [18.6, 12.9]]), pot([[4.6, 13.9], [5.2, 14.9], [7.2, 14.9], [7.8, 13.9]]), pot([[17.4, 13.5], [19.6, 13.5], [20.4, 12.7]]),
    rope([out(11), out(20)], 2.7), rope([out(18.6), out(19.4), out(35), out(36)], [2.6, 3.3, 3.3, 2.7])]));
}

function cone(b) {
  const foot = (y, r, c) => [[r - c, r], [r, r - c], [r, c - r], [r - c, -r], [c - r, -r], [-r, c - r], [-r, r - c], [c - r, r]].map(([x, z]) => [x, y, MID + z]), at = (y) => 12.7 - (y - 8) * 0.262, slice = (a, c, o) => drum([0, 0, MID], UP, 12, [[a, at(a) + o], [c, at(c) + o]]);
  return onHead(b, [
    drum([0, 0, MID], UP, 12, [[7, at(7)], [44.4, at(44.4)], [45.4, at(44.4) - 1]]), slice(17, 24, 0.7), slice(30, 36, 0.7),
    loft([foot(5, 14.2, 4), foot(8.7, 14.2, 4), foot(9.5, 13.4, 3.7)])]);
}

function tricorn(b, g) {
  // from above a triangle with one point in front: the brim is folded up all round, high in the middle of each side and low at the points, with braid along its edge
  const dirs = [0, 12, 30, 60, 90, 108, 120, 132, 150, 180], at = oval(10.4, 13.8, 11.9), low = edge(g, dirs), by = (list) => dirs.map((d) => list[[0, 12, 30, 60].indexOf(Math.abs(((d + 60) % 120) - 60))]);
  const out = by([26, 22, 17.8, 15.5]), top = by([12.4, 13.6, 17, 19.6]), foot = by([6.6, 6, 5.4, 5.2]), row = (y, r) => dirs.map((_, i) => [y(i), r(i)]), wall = (y, r) => row((i) => top[i] + y, (i) => out[i] + r);
  return onHead(b, clear(g, [
    round(dirs, [row((i) => low[i] - 1.2, (i) => 8 + 1.6 * Math.abs(Math.cos(dirs[i] * RAD))), row((i) => low[i], (i) => at(dirs[i])), row((i) => foot[i], (i) => out[i] * 0.86), wall(0, 0), wall(0, -4), row((i) => top[i] - 3.6, (i) => Math.min(out[i] - 4.6, at(dirs[i]))),
      ...[[18, 0.86], [22, 0.6], [23.4, 0.25]].map(([y, k]) => row(() => y, (i) => Math.min(out[i] - 5, at(dirs[i]) * k)))]),
    round(dirs, [row((i) => Math.max(top[i] - 6.4, 7.4), (i) => out[i] - 5.4), wall(-3.2, 0.5), wall(-0.4, 1.4), wall(1, 0.4), wall(1, -3.4), wall(-0.6, -4.6), wall(-4.2, -5.4)])]));
}

function jester(b) {
  // a cap in two halves that runs out into three points, one to either side and one over the back, a bell on the end of each
  const g = { rim: [[0, 4.8], [90, 4.2], [180, 2.4]] }, at = oval(10.6, 13.9, 12), low = edge(g), dome = [[7.6, 1], [11.6, 0.92], [15, 0.7], [16.8, 0.34]];
  const side = rope([[2, 8, 0], [8, 14, 0], [15, 19, 0], [21.4, 19.4, 0], [25.4, 15.4, 0], [26.5, 8.4, 0]], [8, 7.6, 6, 4.8, 3.7, 2.9], 8), back = rope([[0, 8, -1], [0, 17, -2], [0, 24.6, -6.4], [0, 26.4, -13], [0, 22.6, -18], [0, 15.4, -19.7]], [8, 7.6, 6, 4.8, 3.7, 2.9], 8);
  const half = loft([[low.map((y) => y + 1), 1], ...dome].map(([y, k]) => DIRS.map((d, i) => { const r = at(d) * k + 0.6; return [Math.sin(d * RAD) * r, (Array.isArray(y) ? y[i] : y) + 0.3, Math.cos(d * RAD) * r]; })));
  const bell = (x, y, z) => egg([x, y, z], [4, 4, 4], 8);
  return onHead(b, [
    rows(DIRS, at, low, dome), half, band(DIRS, at, low, -0.4, 4, 1.08), side, flip(side), back, bell(26.6, 6.6, 0), bell(-26.6, 6.6, 0), bell(0, 13.6, -19.8)]);
}

function lampshade(b, g) {
  // pleated, with a trim round its foot and its top, and the knob that holds it on the lamp
  const pot = (list, fold = 1) => loft(list.map(([y, r]) => Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * 2 * Math.PI, k = i % 2 ? r * fold : r; return [Math.sin(a) * k, y, MID + Math.cos(a) * k]; })));
  return onHead(b, clear(g, [
    pot([[5, 17.2], [10, 15.2], [17, 12.2], [25.4, 9.8]], 0.88), pot([[4.6, 17.2], [4.6, 18.4], [8.2, 17.2], [8.2, 14]]), pot([[23.4, 9.4], [23.4, 11.4], [26.6, 10.8], [26.6, 7.6], [25, 7.2]]),
    drum([0, 20, MID], UP, 8, [[0, 3], [7.4, 3], [8, 4.1], [11, 4.1], [12.6, 2]])]));
}

function duck(b, { giant }) {
  // its body is the hat: broad breast in front, tail up behind, the head over the brow
  const g = { rim: [[0, 4.8], [90, 4], [180, 2.6]] }, at = oval(11, 14, 12.6), low = edge(g);
  const wing = turned(fin([[8, 9.6], [5, 5.6], [-3, 4.8], [-10, 8.4], [-13, 14], [-5, 14.8], [4, 14]], 2.7, 9.5), -7);
  return onHead(b, clear({ giant }, [
    rows(DIRS, at, low, [[low.map((y) => y + 4.6), [1.12, 1.12, 1.12, 1.12, 1.12, 1.16, 1.2]], [12.6, [1.1, 1.08, 1.04, 1.04, 1.08, 1.2, 1.3]], [17, [0.9, 0.86, 0.8, 0.78, 0.84, 1, 1.16]], [19.6, 0.44]]),
    rope([[0, 11, -10], [0, 16.4, -17], [0, 21.6, -20]], [6, 4.8, 3.2]), wing, flip(wing), egg([0, 25.4, 5.4], [8.4, 8.2, 8.6]),
    snout([[10, 23.8, 5, 3.6], [16, 23.4, 4.8, 3.1], [19.6, 24, 3.6, 2.9]], 8),
    ...both(drum([4.4, 27.6, 10], [0.62, 0.24, 0.75], 6, [[0, 1.9], [2.2, 1.9], [2.8, 1.2]]))]));
}

function cake(b, g) {
  // on its plate; the icing runs over the edge in drips, long and short
  const pot = (list) => drum([0, 0, MID], UP, 14, list), three = (make) => [60, 180, -60].map((d) => make(Math.sin(d * RAD) * 8.6, MID + Math.cos(d * RAD) * 8.6));
  const drips = [13, 15.2, 13.8, 15.8, 13.2, 14.8, 14].flatMap((y) => [y, y, 18.6, 18.6]), icing = (y, r) => drips.map((lo, i) => { const a = ((i + 0.5) / 28) * 2 * Math.PI; return [Math.sin(a) * r, y ?? lo, MID + Math.cos(a) * r]; });
  return onHead(b, clear(g, [
    pot([[7, 13.6], [21, 13.6]]), pot([[4.6, 14.6], [5.4, 16.2], [9, 16.2], [9.8, 15.4]]), loft([icing(null, 11.4), icing(null, 15.1), icing(21.4, 15.1), icing(22.8, 13.8)]),
    ...three((x, z) => drum([x, 21, z], UP, 6, [[0, 3.15], [10, 3.15]])), ...three((x, z) => drum([x, 30, z], UP, 6, [[0, 2.8], [2.8, 4.2], [5.8, 3.2], [9.6, 0.9]]))]));
}

export const WILD_HATS = { sombrero, viking, crown, propeller, saucepan, cone, tricorn, jester, lampshade, duck, cake };
