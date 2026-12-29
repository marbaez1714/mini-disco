// The wacky hats for the base bodies: sombrero, viking helmet, crown, propeller cap, saucepan, traffic cone.
// Closed solids on the head bone, made and measured like those in gear-hats.js (read its top first). Each is a silhouette first: a few big
// flat facets in two or three colours. What stands free (horns, points, blades, handle, corners) is as thick as gear.js asks for.
import { drum, loft, onHead, round } from './gear.js';
import { DIRS, band, brimmed, edge, oval, rows } from './gear-hats.js';
import { both, rope, turned } from './mode-kit.js';

const RAD = Math.PI / 180, FINE = [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5, 180];
const UP = [0, 1, 0], MID = 1.2;      // MID: how far forward the middle of the skull is, for hats that are round and not oval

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

function saucepan(b, { giant }) {
  // upside down: its rolled lip round the brow, its copper bottom on top, the handle sticking out at the side
  const up = giant?.up < 0 ? 8.6 : 0;      // a costume head with its eyes on top (the frog): the pan rests on them, or it would swallow them
  const way = [Math.sin(118 * RAD), 0.1, Math.cos(118 * RAD)], out = (t) => [way[0] * t, 9.6 + up + way[1] * t, MID + way[2] * t], pot = (rings) => drum([0, up, MID], UP, 14, rings);
  return onHead(b, [
    pot([[5, 13.7], [18.6, 12.9]]), pot([[4.6, 13.9], [5.2, 14.9], [7.2, 14.9], [7.8, 13.9]]), pot([[17.4, 13.5], [19.6, 13.5], [20.4, 12.7]]),
    rope([out(11), out(20)], 2.7), rope([out(18.6), out(19.4), out(35), out(36)], [2.6, 3.3, 3.3, 2.7])]);
}

function cone(b) {
  const foot = (y, r, c) => [[r - c, r], [r, r - c], [r, c - r], [r - c, -r], [c - r, -r], [-r, c - r], [-r, r - c], [c - r, r]].map(([x, z]) => [x, y, MID + z]), at = (y) => 12.7 - (y - 8) * 0.262, slice = (a, c, o) => drum([0, 0, MID], UP, 12, [[a, at(a) + o], [c, at(c) + o]]);
  return onHead(b, [
    drum([0, 0, MID], UP, 12, [[7, at(7)], [44.4, at(44.4)], [45.4, at(44.4) - 1]]), slice(17, 24, 0.7), slice(30, 36, 0.7),
    loft([foot(5, 14.2, 3.4), foot(8.7, 14.2, 3.4), foot(9.5, 13.4, 3.1)])]);
}

export const WILD_HATS = { sombrero, viking, crown, propeller, saucepan, cone };
