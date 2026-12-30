// The wacky hats for the base bodies: sombrero, viking helmet, crown, propeller cap, saucepan, traffic cone, tricorn, jester's cap, lampshade, rubber duck, cake.
// Closed solids on the head bone, made and measured like those in gear-hats.js (read its top first). Each is a silhouette first:
// a few big smooth shapes in two or three colours. What stands free (horns, points, blades, handle, corners, bells, bill, candles) is as thick as gear.js asks for.
import { ball, crisp, curve, drum, flip, loft, onHead, round, rounded, through } from './gear.js';
import { DIRS, band, brimmed, edge, oval, rows } from './gear-hats.js';
import { both, rope, snout, turned } from './mode-kit.js';

const RAD = Math.PI / 180, FINE = [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5, 180];
const UP = [0, 1, 0], MID = 1.2;      // MID: how far forward the middle of the skull is, for hats that are round and not oval
/** On a costume head with its eyes on top (the frog): these hats rest on the eyes, or they would swallow them. */
const clear = ({ giant }, shapes) => (giant?.up < 0 ? shapes.map((x) => ({ ...x, pts: x.pts.map(([x, y, z]) => [x, y + 8.6, z]) })) : shapes);
/** A soft tube, round at both ends, along a smooth line through `path`: `n` rings, `sides` round. Each point: [side, up, forward, radius]. */
const tube = (path, n, sides = 10) => { const P = through(path, n); return rope(P.map((p) => p.slice(0, 3)), P.map((p) => p[3]), sides, { ends: true }); };

function sombrero(b, g) {
  const at = oval(10.4, 13.8, 11.9), low = edge(g, FINE), all = (y, r) => FINE.map(() => [y, r]);
  // the brim lies flat first, then turns up all round and ends in a roll of braid: two halves, the ends of each inside the other
  const roll = (from) => crisp(rope(Array.from({ length: 21 }, (_, i) => { const a = (from + i * 11.25) * RAD; return [Math.sin(a) * 26.4, 10.4, Math.cos(a) * 26.4]; }), Array.from({ length: 21 }, (_, i) => (i % 20 ? 2.7 : 2)), 8), 180);
  return onHead(b, [
    crisp(brimmed(FINE, at, low, { mid: all(5.4, 19.5), out: all(9.8, 26.2), crown: [[14, 0.92], [22, 0.72], [28, 0.52], [30.4, 0.26]] }), 86),
    rows(FINE, (d) => at(d) * 1.04, low.map((y) => y + 1), [[17, 0.885], [17, 0.73]], 32), roll(-22.5), roll(157.5)]);
}

function viking(b) {
  const g = { rim: [[0, 5], [90, 4.2], [180, 2]] }, at = oval(11, 14.2, 12.2), low = edge(g);
  const arch = [[4.6, 13.6], [10, 14.1], [11.6, 12.8], [15.1, 9.4], [17.2, 4.4], [18, 0], [17.2, -3.8], [15.1, -8.1], [11.5, -11], [7, -12.1], [2.6, -11.6]];
  const horn = tube([[8, 9.4, 0, 4.7], [14, 10, 0, 4.6], [19, 12.6, 0.4, 4.2], [21.8, 17.4, 1, 3.7], [22, 23, 1.8, 3.1], [20.6, 28, 2.6, 2.3], [19.9, 29.8, 2.9, 1.3]], 13);
  return onHead(b, [
    crisp(rows(DIRS, at, low, [[low.map((y) => y + 5), 1], [11.4, 0.9], [15, 0.66], [17, 0.3]]), 50),
    band(DIRS, at, low, -0.4, 4.4, 1.09),
    // a ridge from the brow over the top to the nape
    crisp(loft(through(arch, 19).map(([y, z]) => { const l = Math.hypot(y - 5, z), u = (y - 5) / l, v = z / l; return [[-2.4, y - u * 3, z - v * 3], [-1.8, y + u, z + v], [1.8, y + u, z + v], [2.4, y - u * 3, z - v * 3]]; })), 40),
    ...both(horn)]);
}

function crown(b) {
  // six points, a bead on each; the wall dips between them, leans out a little and is as thick as a brim, down to the cap of red velvet inside
  const g = { rim: [[0, 5.2], [90, 4.8], [180, 3.8]] }, at = oval(10.8, 14, 12), all = Array.from({ length: 25 }, (_, i) => i * 7.5), low = edge(g, all), tips = [0, 60, 120, 180, -60, -120];
  const top = all.map((d) => 11.2 + 8.6 * (1 - Math.abs(((d + 30) % 60) - 30) / 30) ** 1.2), wall = (k, o) => all.map((d, i) => { const y = 9.4 + (top[i] - 9.4) * k; return [y, at(d) + (y - 9.4) * 0.16 + o]; });
  return onHead(b, [
    crisp(round(all, [low.map((y, i) => [y - 1.2, 8 + 1.6 * Math.abs(Math.cos(all[i] * RAD))]), low.map((y, i) => [y, at(all[i])]), wall(0, 0), wall(0.5, 0), wall(1, 0), wall(1, -4.6), wall(0.5, -4.6), wall(0, -4.6)]), 50),
    band(DIRS, at, edge(g), -0.2, 4, 1.09),
    ...tips.map((d) => { const r = at(Math.abs(d)) - 0.7; return ball([Math.sin(d * RAD) * r, 20.4, Math.cos(d * RAD) * r], 3.1); }),
    crisp(rows(DIRS, (d) => at(d) * 0.8, edge(g), [[12.4, 0.94], [16, 0.7], [17.6, 0.34]]), 100)]);
}

function propeller(b) {
  const g = { rim: [[0, 4.8], [90, 4.2], [180, 2.4]] }, at = oval(10.6, 13.9, 12), low = edge(g), dome = [[7.6, 1], [11.6, 0.9], [15, 0.64], [16.6, 0.3]];
  // every other panel is a wedge of its own that stands a little proud
  const arc = [-30, -22.5, -15, -7.5, 0, 7.5, 15, 22.5, 30], size = curve([4.6, ...dome.map((p) => p[0])], [1, ...dome.map((p) => p[1])]);
  const panel = (c) => crisp(loft([4.6, 7.6, 9.6, 11.6, 13.4, 15, 16, 16.6].map((y) => [...arc.map((a) => [a, 0.65]), ...arc.toReversed().map((a) => [a, -3])].map(([a, o]) => { const d = c + a, r = at(Math.abs(((d + 180) % 360) - 180)) * size(y) + o; return [Math.sin(d * RAD) * r, y + (o > 0 ? 0.5 : -1.5), Math.cos(d * RAD) * r]; }))), 40);
  // the blades: [along, half as wide, turned], narrow at the hub and round at the ends, flat with soft edges
  const blades = crisp(loft(through([[-17, 1.9, 34], [-16, 3.5, 34], [-13.6, 4.5, 34], [-7, 3.9, 30], [-2.6, 2.6, 10], [0, 2.4, 0], [2.6, 2.6, -10], [7, 3.9, -30], [13.6, 4.5, -34], [16, 3.5, -34], [17, 1.9, -34]].map(([x, w, turn]) => [x, 0, 0, w, turn]), 23).map(([x, , , w, turn]) => {
    const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD); return rounded(w, -1.95, 1.95, 1.4).map(([z, y]) => [x, 23 + y * c - z * s, z * c + y * s]);
  })), 180);
  return onHead(b, [
    rows(DIRS, at, low, dome), ...[0, 120, 240].map(panel), band(DIRS, at, low, -0.4, 3.8, 1.09),
    drum([0, 15, 0], UP, 14, [[0, 3.6], [1.6, 3.6], [2.6, 2.7], [6, 2.7]]), turned(blades, 24), drum([0, 23, 0], UP, 14, [[-2.8, 3], [2.4, 3], [3.4, 2.5], [4, 1.4]])]);
}

function saucepan(b, g) {
  // upside down: its rolled lip round the brow, its copper bottom on top, the handle sticking out at the side
  const way = [Math.sin(118 * RAD), 0.1, Math.cos(118 * RAD)], out = (t, r) => [way[0] * t, 9.6 + way[1] * t, MID + way[2] * t, r], pot = (rings) => crisp(drum([0, 0, MID], UP, 28, rings), 50);
  return onHead(b, clear(g, [
    pot([[5, 13.7], [18.6, 12.9]]), crisp(pot([[4.4, 13.6], [4.8, 14.7], [6.2, 15.1], [7.6, 14.7], [8, 13.6]]), 70), pot([[17.4, 13.5], [19.6, 13.5], [20.4, 12.7]]),
    tube([out(11, 2.7), out(20, 2.7)], 3), tube([out(20.6, 2.9), out(22, 3.2), out(27, 3.2), out(33, 3.3)], 8)]));
}

function cone(b) {
  const foot = (y, x) => rounded(x, -x, x, 3.6, 5).map(([x, z]) => [x, y, MID + z]), at = (y) => 12.7 - (y - 8) * 0.262, pot = (rings) => crisp(drum([0, 0, MID], UP, 24, rings), 40), slice = (a, c, o) => pot([[a, at(a) + o], [c, at(c) + o]]);
  return onHead(b, [
    pot([[7, at(7)], [44.4, at(44.4)], [45.4, at(44.4) - 1]]), slice(17, 24, 0.8), slice(30, 36, 0.8),
    crisp(loft([foot(5, 14.2), foot(8.7, 14.2), foot(9.5, 13.4)]), 20)]);
}

function tricorn(b, g) {
  // from above a triangle with one point in front: the brim is folded up all round, high in the middle of each side and low at the points, with braid along its edge
  const dirs = Array.from({ length: 25 }, (_, i) => i * 7.5), at = oval(10.4, 13.8, 11.9), low = edge(g, dirs), by = (list) => dirs.map((d) => curve([0, 12, 30, 60], list, true)(Math.abs(((d + 60) % 120) - 60)));
  const out = by([26, 22, 17.8, 15.5]), top = by([12.4, 13.6, 17, 19.6]), foot = by([6.6, 6, 5.4, 5.2]), row = (y, r) => dirs.map((_, i) => [y(i), r(i)]), wall = (y, r) => row((i) => top[i] + y, (i) => out[i] + r);
  return onHead(b, clear(g, [
    ...[round(dirs, [row((i) => low[i] - 1.2, (i) => 8 + 1.6 * Math.abs(Math.cos(dirs[i] * RAD))), row((i) => low[i], (i) => at(dirs[i])), row((i) => foot[i], (i) => out[i] * 0.86), wall(0, 0), wall(0, -4), row((i) => top[i] - 3.6, (i) => Math.min(out[i] - 4.6, at(dirs[i]))),
      ...[[18, 0.86], [22, 0.6], [23.4, 0.25]].map(([y, k]) => row(() => y, (i) => Math.min(out[i] - 5, at(dirs[i]) * k)))]),
    round(dirs, [row((i) => Math.max(top[i] - 6.4, 7.4), (i) => out[i] - 5.4), wall(-3.2, 0.5), wall(-0.4, 1.4), wall(1, 0.4), wall(1, -3.4), wall(-0.6, -4.6), wall(-4.2, -5.4)])].map((x) => crisp(x, 180))]));
}

function jester(b) {
  // a cap in two halves that runs out into three points, one to either side and one over the back, a bell on the end of each
  const g = { rim: [[0, 4.8], [90, 4.2], [180, 2.4]] }, at = oval(10.6, 13.9, 12), low = edge(g), dome = [[7.6, 1], [11.6, 0.92], [15, 0.7], [16.8, 0.34]], size = [8, 7.6, 6, 4.8, 3.7, 2.9], point = (path) => tube(path.map((p, i) => [...p, size[i]]), 9, 12);
  const side = point([[2, 8, 0], [8, 14, 0], [15, 19, 0], [21.4, 19.4, 0], [25.4, 15.4, 0], [26.5, 8.4, 0]]), back = point([[0, 8, -1], [0, 17, -2], [0, 24.6, -6.4], [0, 26.4, -13], [0, 22.6, -18], [0, 15.4, -19.7]]);
  const to = Array.from({ length: 13 }, (_, i) => i * 15), half = crisp(loft([[low.map((y) => y + 1), 1], ...dome].map(([y, k]) => to.map((d) => { const r = at(d) * k + 0.7; return [Math.sin(d * RAD) * r, (Array.isArray(y) ? curve(DIRS, y, true)(d) : y) + 0.4, Math.cos(d * RAD) * r]; }))), 45);
  return onHead(b, [
    rows(DIRS, at, low, dome), half, band(DIRS, at, low, -0.4, 4, 1.08), side, flip(side), back, ball([26.6, 6.6, 0], 4), ball([-26.6, 6.6, 0], 4), ball([0, 13.6, -19.8], 4)]);
}

function lampshade(b, g) {
  // pleated, with a trim round its foot and its top, and the knob that holds it on the lamp
  const pot = (list, fold = 0) => loft(list.map(([y, r]) => Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * 2 * Math.PI, k = r * (1 - fold * (1 - Math.cos(a * 10))); return [Math.sin(a) * k, y, MID + Math.cos(a) * k]; })));
  return onHead(b, clear(g, [
    pot([[5, 17], [10, 15], [17, 12.1], [25.4, 9.7]], 0.045), crisp(pot([[4.6, 17.2], [4.6, 18.4], [8.2, 17.2], [8.2, 14]]), 40), crisp(pot([[23.4, 9], [23.4, 11.4], [26.6, 10.8], [26.6, 7.6], [25, 7.2]]), 40),
    crisp(drum([0, 20, MID], UP, 14, [[0, 3], [7.4, 3], [8.2, 4], [10.2, 4.3], [12, 3.2], [12.9, 1.4]]), 80)]));
}

function duck(b, { giant }) {
  // its body is the hat: broad breast in front, tail up behind, the head over the brow
  const g = { rim: [[0, 4.8], [90, 4], [180, 2.6]] }, at = oval(11, 14, 12.6), low = edge(g);
  // a wing lies against the side, its tip free: [forward, up] all round it, thickest in the middle
  const around = through([[8.4, 9], [5, 5.4], [-3, 4.8], [-10, 8.4], [-13, 14], [-5, 14.6], [4, 13.6], [8.4, 9]], 17).slice(0, -1), wing = turned(crisp(loft([[-2.7, 0.6], [-1.6, 0.95], [0, 1.03], [1.6, 0.92], [2.7, 0.55], [3, 0.2]].map(([x, k]) => around.map(([z, y]) => [9.5 + x, 9.6 + (y - 9.6) * k, -2 + (z + 2) * k]))), 180), -7);
  return onHead(b, clear({ giant }, [
    crisp(rows(DIRS, at, low, [[low.map((y) => y + 4.6), [1.12, 1.12, 1.12, 1.12, 1.12, 1.16, 1.2]], [12.6, [1.1, 1.08, 1.04, 1.04, 1.08, 1.2, 1.3]], [17, [0.9, 0.86, 0.8, 0.78, 0.84, 1, 1.16]], [19.6, 0.44]]), 100),
    tube([[0, 11, -10, 6], [0, 16.4, -16.6, 4.8], [0, 21, -20, 3.2], [0, 23.4, -20.8, 1.6]], 9), wing, flip(wing), ball([0, 25.4, 5.4], [8.4, 8.2, 8.6], 16),
    // the bill: flat, broadest near its end and turned up a little
    crisp(snout([[9, 23.8, 4.6, 3.6], [14, 23.3, 4.5, 2.9], [17.6, 23.3, 4.9, 2.4], [20.4, 23.8, 4.3, 2.1], [21.6, 24.1, 2.6, 1.3]], 14), 180),
    ...both(ball([5.6, 28, 11.6], 2.1, 10))]));
}

function cake(b, g) {
  // on its plate; the icing runs over the edge in drips, long and short, with a round edge below
  const pot = (list) => crisp(drum([0, 0, MID], UP, 28, list), 50), three = (make) => [60, 180, -60].map((d) => make(Math.sin(d * RAD) * 8.6, MID + Math.cos(d * RAD) * 8.6)), long = [13, 15.2, 13.8, 15.8, 13.2, 14.8, 14], n = 84;
  const icing = (up, r, y) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI, drip = Math.round(i / 6) % 14, k = (0.5 + 0.5 * Math.cos(((i % 6) / 6) * 2 * Math.PI)) ** 0.65; return [Math.sin(a) * r, y ?? 18.6 - (18.6 - long[drip % 7]) * k + up, MID + Math.cos(a) * r]; });
  return onHead(b, clear(g, [
    pot([[7, 13.6], [21, 13.6]]), pot([[4.6, 14.6], [5.4, 16.2], [9, 16.2], [9.8, 15.4]]), crisp(loft([icing(0.4, 11.4), icing(0, 14.4), icing(1, 15.1), icing(0, 15.1, 21), icing(0, 14.6, 22.2), icing(0, 13.2, 22.8), icing(0, 6, 22.8)]), 180),
    ...three((x, z) => drum([x, 21, z], UP, 14, [[0, 3.15], [10, 3.15]])), ...three((x, z) => crisp(drum([x, 30, z], UP, 12, [[0, 2.8], [2.6, 4.1], [4.4, 3.9], [7, 2.3], [9.4, 1], [10, 0.4]]), 100))]));
}

export const WILD_HATS = { sombrero, viking, crown, propeller, saucepan, cone, tricorn, jester, lampshade, duck, cake };
