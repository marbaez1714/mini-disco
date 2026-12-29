// "Fine facets": still flat-shaded and proud of it, but every plane is placed by hand.
// Most parts are skins over a short list of cross-sections. A section names its own corner points, so an
// edge can follow a brow, a jaw or a cloth fold instead of running round the part like a hoop.
import { mirror, put, shrinkWrap, volume } from '../src/geo.js';

const RAD = Math.PI / 180;
const P = (bone, color, geo, extra) => ({ bone, color, geo, ...extra });
/** Same piece on both sides; authored for the figure's left (+x is the outside). */
const both = (bone, color, geo, extra) => [P(bone + 'L', color, geo, extra), P(bone + 'R', color, mirror(geo), extra)];
const twin = (bone, color, geo, extra) => [P(bone, color, geo, extra), P(bone, color, mirror(geo), extra)];

// --- modelling helpers ---------------------------------------------------------------------------------
/** Skin equal-sized sections and cap the ends (or join them up). Each quad is split along its outer ridge, so forms stay full. */
function skin(rings, { loop = false } = {}) {
  const pos = rings.flat(2), n = rings[0].length, idx = [], K = rings.length;
  const p = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  const det = (i, j, k) => { const [a, b, c] = [p(i), p(j), p(k)]; return a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); };
  const build = (sign) => {
    idx.length = 0;
    for (let k = 0; k < (loop ? K : K - 1); k++) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, l = (k + 1) % K, [a, b, c, d] = [k * n + i, k * n + j, l * n + i, l * n + j];
      const one = det(a, b, c) + det(b, d, c), two = det(a, b, d) + det(a, d, c);
      if ((one - two) * sign >= 0) idx.push(a, b, c, b, d, c); else idx.push(a, b, d, a, d, c);
    }
    if (!loop) for (const [k, flip] of [[0, true], [K - 1, false]]) {
      const c = K * n + (flip ? 0 : 1);
      for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + ((i + 1) % n); if (flip) idx.push(c, b, a); else idx.push(c, a, b); }
    }
  };
  if (!loop) for (const r of [rings[0], rings[K - 1]]) pos.push(...[0, 1, 2].map((d) => r.reduce((s, q) => s + q[d], 0) / n));
  build(1);
  const sign = Math.sign(volume({ pos, idx })); build(sign);
  if (sign < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  return { pos, idx };
}
/** Left-right symmetric section. Corners [x, z, lift] run from the middle of the front to the middle of the back. */
const sym = (y, half) => [...half, ...half.slice(1, -1).reverse().map(([x, z, d]) => [-x, z, d])].map(([x, z, d = 0]) => [x, y + d, z]);
/** Corner angles for limbs, from the front round the outside: broad front and back planes, tighter sides. */
const ARM = [-20, 22, 60, 95, 130, 162, 200, 238, 272, 308], LEG = [-19, 19, 50, 80, 112, 144, 178, 214, 248, 282, 314];
/** Reach of a limb section [front, back, outside, inside] in one direction. */
const reachOf = ([f, b, o, i], deg) => { const s = Math.sin(deg * RAD), c = Math.cos(deg * RAD); return [s * (s > 0 ? o : i), c * (c > 0 ? f : b)]; };
/** Limb from sections, top down: [y, reach, {tz, tx, turn}]. tz/tx tip a section; turn swings its corners, so long
 *  planes meet in diamonds and not in hoops; `guide` shapes the limb without adding an edge there.
 *  {fold: [[degrees, y], ...], high} is a cloth fold: the edge follows that line, swells, and drops away in a short step. */
const limb = (angles, rows) => {
  const body = rows.filter(Array.isArray), point = (deg, y, size, grow = 0) => { const [x, z] = reachOf(size.map((v) => v + grow), deg); return [x, y, z]; };
  const sizeAt = (y) => { const k = Math.max(1, body.findIndex((r) => r[0] <= y)), [a, b] = [body[k - 1], body[k]], t = (a[0] - y) / (a[0] - b[0]); return a[1].map((v, i) => v + (b[1][i] - v) * t); };
  return skin(rows.flatMap((row) => {
    if (Array.isArray(row)) {
      const [y, size, { tz = 0, tx = 0, turn = 0, guide } = {}] = row;
      return guide ? [] : [angles.map((deg) => { const p = point(deg + turn, y, size); p[1] += p[2] * tz + p[0] * tx; return p; })];
    }
    const { fold, high = 1.3 } = row, from = fold[0][0], to = fold.at(-1)[0], line = [...fold, [from + 360, fold[0][1]]];
    const at = angles.map((deg) => {
      const d = from + ((((deg - from) % 360) + 360) % 360), k = line.findIndex((p) => p[0] >= d), [a, b] = [line[Math.max(0, k - 1)], line[Math.max(1, k)]];
      return [deg, a[1] + ((b[1] - a[1]) * (d - a[0])) / (b[0] - a[0]), d < to ? Math.sin(((d - from) / (to - from)) * Math.PI) ** 0.7 : 0];
    });
    return [at.map(([deg, y, swell]) => point(deg, y, sizeAt(y), high * swell)), at.map(([deg, y, swell]) => point(deg, y - 0.5 - 0.6 * swell, sizeAt(y - 0.5 - 0.6 * swell), -0.2 * swell))];
  }));
};
const hull = (...pts) => shrinkWrap(pts.flat());
/** Box with every corner cut. */
const block = (w, h, d, c = 0.6) => {
  const p = [], [x, y, z] = [w / 2, h / 2, d / 2];
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const e of [-1, 1]) p.push([a * (x - c), b * y, e * (z - c)], [a * x, b * (y - c), e * (z - c)], [a * (x - c), b * (y - c), e * z]);
  return hull(...p);
};

// --- head ------------------------------------------------------------------------------------------------
// Corners: centre, nose wing, eye, cheekbone, temple, ear, back corner, back, centre back.
const head = skin([
  sym(0.4, [[0, 3.4], [1.5, 3.2], [2.5, 2.4], [3.1, 1.4], [3.4, 0.2], [3.4, -1.2], [2.9, -2.8], [1.6, -3.7], [0, -4]]),
  sym(1.1, [[0, 6.9], [1.8, 6.6], [3, 5.2, 0.2], [4.1, 3.2, 0.7], [4.9, 1, 1.5], [5.1, -1.2, 2.4], [4.4, -3.6, 2.2], [2.4, -5, 1.6], [0, -5.4, 1.4]]),
  sym(3.1, [[0, 7.3], [1.8, 7], [3.3, 5.6, 0.2], [4.8, 3.6, 0.5], [5.6, 1.2, 0.9], [5.8, -1.2, 1.4], [5, -4.2, 1.2], [2.8, -5.9, 0.8], [0, -6.3, 0.6]]),
  sym(4.5, [[0, 6.5], [2, 6.1, -0.1], [3.5, 5.4], [5, 3.9, 0.3], [5.9, 1.6, 0.5], [6.1, -1, 0.8], [5.3, -4.6, 0.7], [3, -6.4, 0.5], [0, -6.8, 0.4]]),
  sym(6.1, [[0, 7.4, 0.1], [1.7, 6.8, -0.3], [3.5, 5.9, -0.1], [5.2, 4.4, 0.2], [6.1, 2, 0.2], [6.3, -0.8, 0.2], [5.5, -5, 0.2], [3.1, -6.8], [0, -7.2]]),
  sym(7.3, [[0, 10.2], [1.6, 7.5, -0.2], [3.4, 6.5, 0.3], [5.4, 4.9, 0.6], [6.3, 2.3, 0.6], [6.4, -0.8], [5.6, -5.1], [3.2, -7], [0, -7.4]]),
  sym(8.9, [[0, 9.3], [1.2, 7], [3.2, 6.4, -0.3], [5.4, 4.9], [6.3, 2.3], [6.4, -0.8], [5.6, -5.1], [3.2, -7], [0, -7.4]]),
  sym(10.3, [[0, 8.3, 0.1], [1.2, 6.5], [3.2, 5.9, 0.1], [5.2, 4.5], [6.1, 2], [6.4, -0.8], [5.6, -5.1], [3.2, -7], [0, -7.4]]),
  sym(11.6, [[0, 8.1], [1.6, 8, -0.1], [3.6, 7.3, 0.1], [5.5, 5.3, -0.3], [6.2, 2.4], [6.4, -0.8], [5.6, -5.1], [3.2, -7], [0, -7.4]]),
  sym(13.6, [[0, 7.5], [1.8, 7.3], [3.7, 6.3], [5.3, 4.5], [6, 2], [6.2, -0.8], [5.4, -4.8], [3, -6.6], [0, -7]]),
  sym(16.4, [[0, 5], [1.2, 4.9], [2.5, 4.2], [3.6, 3], [4.1, 1.3], [4.2, -0.8], [3.6, -3.4], [2, -4.8], [0, -5]]),
]);
const eye = put(block(1.9, 1.3, 1.4, 0.3), [2.9, 9.75, 5.6], [0, 14, 0]);
const ear = put(hull([0, 2.2, 0.9], [0, 2.4, -1.2], [0, -2, 0.7], [0, -2.2, -0.6], [1.7, 1.7, -0.6], [1.9, 1.5, -2], [1.4, -0.8, -1.4], [0.9, -1.7, -0.4], [0.2, 0.8, -2.4], [0.2, -1, -1.8], [1, 0.6, 1]), [6, 8.6, -0.9], [0, 8, 4]);
// Cropped hair: tapers to a nape point, with sideburn and a couple of chopped planes.
const hair = skin([
  sym(3.2, [[0, -3], [2, -3.2], [3.4, -3.4], [4.2, -3.6], [4.6, -4.1], [4.2, -5.2], [2.4, -6.6, -0.4], [0, -7.1, -0.7]]),
  sym(5.6, [[0, -2], [3, -2], [5, -2.2], [6, -2.6, 0.6], [6.3, -3.7, 0.2], [5.7, -5.7], [3.2, -7.8, -0.3], [0, -8.3, -0.6]]),
  sym(8.8, [[0, -1], [3.6, 0], [5.6, 0.4], [6.7, 0.3, 1], [7.2, -2.8, 0.4], [6.5, -6, -0.4], [3.7, -8.4, 0.3], [0, -9, -0.4]]),
  sym(10.6, [[0, 1], [3.6, 2], [5.6, 2.8, -0.9], [6.8, 2.3, -1.1], [7.3, -1.8, 0.4], [6.7, -6, -0.2], [3.8, -8.5, 0.2], [0, -9.1, -0.3]]),
  sym(13.4, [[0, 2], [3.6, 3], [5.6, 3.4], [6.9, 2.4], [7.3, -1.6], [6.6, -5.8], [3.7, -8.1], [0, -8.6]]),
]);

// Cap: a stiff band, then a soft crown that overhangs it and slumps to the back.
const capRing = (y, w, f, b, o = {}) => sym(y, [[0, f, o.f], [w * 0.4, f * 0.94, o.f], [w * 0.76, f * 0.66, (o.f ?? 0) * 0.6], [w * 0.97, f * 0.24], [w, -b * 0.2], [w * 0.8, -b * 0.66, (o.b ?? 0) * 0.6], [w * 0.42, -b * 0.95, o.b], [0, -b, o.b]]);
const cap = skin([
  capRing(12.4, 7.3, 8, 8.6), capRing(14.6, 7.3, 8, 8.6), capRing(15.2, 8.2, 8.8, 9.6, { f: 0.5, b: -0.6 }), capRing(17, 8.5, 8.9, 10, { f: 1.3, b: -1 }),
  capRing(19, 6.6, 7, 7.6, { f: 0.9, b: -0.9 }), capRing(20, 3, 3.2, 3.6, { f: 0.2, b: -0.3 }),
]);
// Peak: a bent plate swept from temple to temple.
const peak = skin([-66, -48, -28, -10, 10, 28, 48, 66].map((deg) => {
  const s = Math.sin(deg * RAD), c = Math.cos(deg * RAD), out = 8.2 + 5 * Math.max(0.1, c * c), drop = -1.5 * s * s;
  const at = (r, y) => [s * r * 0.94, 14.1 + y + drop, c * r + 0.2];
  return [at(5.5, 1.4), at(8.4, 1.4), at(out, 0), at(out + 0.1, -0.9), at(out - 1.5, -2), at(8, -1.7), at(5.5, -1.7)];
}));
const button = put(block(3.2, 2, 3.2, 0.6), [0, 20.1, 0]);

const HEAD = [
  P('head', 'skin', head), ...twin('head', 'skin', ear), ...twin('head', 'ink', eye, { eye: true }),
  P('head', 'hair', hair), P('head', 'hat', cap), P('head', 'hat:accent', peak), P('head', 'hat', button),
];

// --- jacket ------------------------------------------------------------------------------------------------
// Corners: centre, placket edge, breast, front corner, side front, side, back corner, shoulder blade, spine.
const chest = skin([
  sym(-5, [[0, 5], [1.8, 5], [4.6, 4.8], [7, 4], [8.2, 2], [8.4, -0.4], [7.2, -3.6], [4, -5], [0, -5]]),
  sym(-3.2, [[0, 8], [1.8, 8], [5, 7.7, 0.4], [8.6, 6.2, -0.2], [10.6, 2.8, 0.5], [10.8, -0.8, -0.3], [9, -5.4, 0.3], [4.8, -7.6], [0, -7.4]]),
  sym(0.6, [[0, 8.5], [1.8, 8.5], [5.2, 8.3, 0.5], [9, 6.6, -0.4], [11.1, 2.9, 0.7], [11.3, -0.9, -0.2], [9.5, -5.8], [5, -8], [0, -7.7]]),
  sym(5.4, [[0, 8.9], [1.9, 9], [5.6, 9.3, -0.6], [9.6, 7.3, 0.3], [11.7, 3], [11.9, -1], [10.2, -6.2], [5.4, -8.7], [0, -8.2]]),
  sym(9.2, [[0, 8.9], [1.9, 9], [5.8, 9.3], [10, 7, 0.6], [11.9, 3], [12.1, -1], [10.5, -6.4], [5.6, -9.2], [0, -8.5]]),
  sym(12.6, [[0, 8], [1.9, 8], [5.6, 7.8], [9.8, 5.8], [12.2, 2.6], [12.4, -1], [10.6, -5.8], [5.6, -8.5], [0, -8.1]]),
  sym(15.5, [[0, 6.9], [1.9, 6.8], [4.8, 6], [8.6, 4.2, 0.2], [11.9, 1.8, 0.1], [12.2, -1.2, 0.1], [9.8, -4.6, 0.2], [4.8, -6.8, 0.2], [0, -7, 0.2]]),
  sym(17.8, [[0, 4.8, -0.8], [1.6, 4.7, -0.7], [3.4, 4, -0.4], [4.9, 2.6], [5.7, 0.8], [5.7, -1.2], [4.8, -3.2], [2.7, -4.8, 0.2], [0, -5.2, 0.2]]),
]);
const spine = skin([
  sym(-6, [[0, 8.3], [1.8, 8.3], [5.4, 7.9], [9, 6.4], [11, 2.8], [11.2, -0.9], [9.4, -5.8], [5, -8], [0, -8.1]]),
  sym(-3.4, [[0, 9.2], [1.8, 9.2], [5.7, 9.1], [9.8, 7.2, 0.5], [12, 3, -0.5], [12.2, -1, 0.5], [10.4, -6.4, -0.4], [5.5, -9.1, 0.5], [0, -8.9]]),
  // One fold pulls up from the belly round to the small of the back.
  sym(0.2, [[0, 9, 0.8], [1.8, 9, 0.4], [5.5, 8.7, -1.2], [9.4, 7, -0.8], [11.6, 3, 0.2], [11.8, -1, 1], [10, -6, 0.8], [5.2, -8.4, -0.2], [0, -8.2, -1]]),
  sym(1.2, [[0, 9.1, 0.6], [1.8, 9.1, 0.3], [5.7, 9.2, -1.2], [9.8, 7.4, -0.8], [12.3, 3.1, 0.2], [12.7, -1, 1], [10.9, -6.8, 0.8], [5.7, -9.4, -0.2], [0, -8.7, -1]]),
  sym(2.6, [[0, 8.9], [1.8, 8.9], [5.4, 8.6, 0.8], [9.2, 7, 0.4], [11.4, 3, 1], [11.6, -1, 1.2], [9.8, -6, 1], [5.2, -8.4, 0.4], [0, -8]]),
  sym(6, [[0, 8.6], [1.8, 8.6], [5.3, 8.4, -0.4], [9, 6.9, 0.4], [11.2, 2.9, -0.4], [11.4, -1, 0.4], [9.7, -6, -0.4], [5.1, -8.4, 0.3], [0, -7.9]]),
  sym(8, [[0, 7.7], [1.8, 7.7], [4.9, 7.3], [8.4, 6], [10.3, 2.6], [10.5, -0.8], [8.8, -5.2], [4.7, -7.4], [0, -7.2]]),
  sym(10.4, [[0, 5], [1.8, 5], [4.4, 4.8], [7, 4], [8.2, 2], [8.4, -0.6], [7.2, -3.6], [4, -5], [0, -5]]),
]);
const hem = skin([[-8, 0.2], [-7.4, 0.9], [-5.2, 1.1], [-4.4, 0.4]].map(([y, g]) => sym(y, [[0, 9 + g], [2, 9 + g], [5.6, 8.6 + g], [9.4 + g * 0.6, 6.9 + g * 0.7], [11.6 + g, 3], [11.8 + g, -1], [9.9 + g * 0.7, -6.1 - g * 0.6], [5.2, -8.6 - g], [0, -8.6 - g]])));
// Fold-over collar with two points, open at the throat.
const collar = skin([22, 34, 62, 95, 130, 160, 200, 230, 265, 298, 326, 338].map((deg) => {
  const s = Math.sin(deg * RAD), c = Math.cos(deg * RAD), front = Math.max(0, c), tip = Math.max(0, (c - 0.75) * 4);
  const at = (r, y) => [s * r * 1.04, y, c * r * 0.98 - 0.2];
  return [at(3.6, 15), at(3.6, 19.4 - front * 1.6), at(5.2, 20 - front * 1.7), at(6.3, 19.2 - front * 1.6), at(7.7 + tip * 0.5, 16.3 - front * 0.9 - tip * 1.5), at(6.6 + tip * 0.6, 14.8 - front * 0.6 - tip * 1.2)];
}));
const neck = skin([
  sym(12, [[0, 3.6], [2.4, 3.1], [4, 0.6], [3.6, -2.6], [0, -4]]), sym(17, [[0, 3.6], [2.4, 3.2], [4.1, 0.4], [3.6, -2.8], [0, -4.2]]),
  sym(20, [[0, 3.5], [2.3, 3.1], [3.9, 0.2], [3.4, -2.8], [0, -4.1]]), sym(22.4, [[0, 2.2], [1.6, 2], [2.6, 0], [2.2, -2], [0, -2.8]]),
]);
const placket = (rows) => skin(rows.map(([y, z, w = 1.8]) => [[-w, y, z - 2], [-w, y, z + 0.6], [-w + 0.6, y, z + 1.3], [w - 0.6, y, z + 1.3], [w, y, z + 0.6], [w, y, z - 2]]));
const flap = (w, h, d) => hull([-w, h, 0], [w, h, 0], [-w, h, -d], [w, h, -d], [-w, 0.8, -d], [w, 0.8, -d], [0, -0.6, -d], [-w, 0.8, 0.3], [w, 0.8, 0.3], [0, -0.6, 0.3]);

const upperArm = limb(ARM, [
  [3.2, [1.8, 1.8, 1.8, 1.8]], [2, [3.6, 3.7, 3.6, 3.3]], [-0.2, [4.6, 4.8, 4.8, 4]], [-4, [4.9, 4.9, 5.3, 4.1], { turn: 18, tx: 0.1 }],
  [-8.2, [4.7, 4.5, 4.5, 4], { tx: -0.1 }], { fold: [[-120, -13.4], [-70, -13], [-20, -12], [30, -10.6], [85, -9.4]], high: 1.2 }, [-13.4, [4.1, 4.6, 4.2, 4], { guide: true }],
  [-15.6, [4, 4.7, 4.3, 4.1]], [-17.6, [3.3, 3.7, 3.3, 3.2]], [-18.8, [1.7, 1.9, 1.7, 1.7]],
]);
const foreArm = limb(ARM, [
  [3.8, [1.7, 2, 1.7, 1.7]], [2.4, [3.3, 3.9, 3.4, 3.3]], [0, [4.2, 5.2, 4.4, 4.2]], { fold: [[-90, -1.4], [-40, -1.6], [10, -2.6], [60, -4.2], [125, -5.2]], high: 1.2 }, [-3, [4.3, 4.6, 4.9, 4.3], { guide: true }],
  [-7, [4.2, 4.1, 4.3, 3.9], { tx: 0.1, turn: 18 }], [-10.2, [3.8, 3.8, 3.8, 3.6]], [-12, [3, 3, 3, 3]],
]);
const cuff = limb(ARM, [[-9.4, [4, 3.9, 4, 3.8]], [-9.9, [4.9, 4.8, 4.8, 4.5]], [-12.2, [4.7, 4.5, 4.5, 4.3]], [-12.9, [4, 3.8, 3.8, 3.6]]]);

// --- hands: palm to the thigh, thumb forward -------------------------------------------------------------
// Corners: front (index side), back-of-hand front, back-of-hand rear, little-finger side, palm rear, palm front.
const handRow = (y, f, b, o, i, x = 0, tilt = 0) => [[0.2, f], [o * 0.75, f * 0.72], [o, 0.2], [o * 0.8, -b * 0.7], [0, -b], [-i * 0.85, -b * 0.6], [-i, 0.2], [-i * 0.8, f * 0.7]].map(([px, z]) => [x + px, y + z * tilt, z]);
const palm = skin([
  handRow(1.8, 1.7, 1.6, 1.5, 1.4), handRow(0.2, 2.8, 2.7, 2.4, 2.3), handRow(-1.8, 3.2, 3, 2.6, 2.4), handRow(-4.2, 3.9, 3.5, 2.7, 2.3, 0.1, -0.06),
  handRow(-5.3, 3.8, 3.3, 2.4, 2.4, -0.2, -0.08), handRow(-7.4, 3.4, 2.9, 1.9, 2.1, -1.3, -0.12), handRow(-8.9, 2.4, 2, 1.2, 1.4, -2.2, -0.12),
]);
const thumb = skin([[0, -1, 0.8, 1.7], [0.2, -2.6, 3.2, 1.9], [-0.5, -4.6, 4.9, 1.7], [-1.2, -6.4, 5.2, 1.5], [-1.7, -7.4, 5, 0.8]].map(([x, y, z, r], k) => [0, 60, 120, 180, 240, 300].map((deg) => {
  const s = Math.sin(deg * RAD) * r, c = Math.cos(deg * RAD) * r, lean = k < 3 ? 0.6 : 0.2;
  return [x + s, y + c * lean, z + c * (k < 3 ? 0.8 : 1)];
})));

// --- trousers ------------------------------------------------------------------------------------------------
const hips = skin([
  sym(6, [[0, 5.8], [2, 5.8], [5, 5.4], [7.6, 3.6], [8.4, 0], [7.2, -4], [3.6, -6], [0, -6]]),
  sym(3, [[0, 7], [2, 7], [5.6, 6.4], [8.8, 4.2], [9.7, 0], [8.2, -4.8], [4.2, -7.4], [0, -7.2]]),
  sym(-1, [[0, 7.2], [2, 7.2], [6, 6.6], [9.4, 4.2], [10.3, -0.2], [8.8, -5.2], [4.6, -8.2], [0, -7.2]]),
  sym(-4.4, [[0, 6.4], [2, 6.4], [5.6, 6], [8.8, 3.8], [9.6, -0.4], [8, -5.2], [4.4, -7.8], [0, -6.2]]),
  sym(-7, [[0, 4.8], [1.6, 4.8], [3.8, 4.4], [5.8, 2.6], [6.2, -0.4], [5.4, -3.6], [3, -5.4], [0, -4.8]]),
  sym(-8.6, [[0, 2.2], [1, 2.2], [2, 2], [2.8, 1], [3, -0.4], [2.6, -1.8], [1.5, -2.6], [0, -2.6]]),
]);
const thigh = limb(LEG, [
  [4.2, [2.2, 2.2, 2.2, 2]], [2.2, [4.6, 4.6, 4.2, 3.8]], [-1.4, [5.6, 6, 5.5, 4.7], { tx: 0.14 }], { fold: [[-90, -6.8], [-40, -6.4], [10, -5.2], [60, -3.8], [100, -3]], high: 1.2 }, [-6, [5.8, 5.6, 5.6, 4.9], { guide: true }],
  [-10, [5.5, 4.9, 5.2, 4.8], { turn: 16, tz: 0.06 }], { fold: [[75, -11.8], [130, -13.4], [180, -15.2], [230, -16.4], [275, -16.6]] }, [-16.4, [4.9, 4.3, 4.6, 4.5], { guide: true }],
  [-19.8, [5.3, 4.4, 4.75, 4.55], { tz: -0.2 }], [-22.2, [4.3, 3.8, 3.8, 3.6]], [-24, [2, 1.8, 1.8, 1.8]],
]);
const shin = limb(LEG, [
  [3.9, [2, 1.8, 1.9, 1.8]], [2.3, [4.2, 3.6, 3.8, 3.6]], [0.4, [5.3, 4.4, 4.75, 4.55], { tz: -0.2 }], { fold: [[75, -5.4], [130, -4.6], [180, -3.2], [230, -2], [280, -1.8]] }, [-3.4, [4.6, 4.8, 4.7, 4.5], { guide: true }],
  [-7.6, [4.2, 5.8, 4.9, 4.8], { tx: 0.06, turn: 16 }], { fold: [[-120, -12.6], [-60, -12.6], [-10, -11.8], [45, -10.4], [100, -9.4]] }, [-11.4, [4.3, 5, 4.6, 4.4], { guide: true }],
  [-14.6, [4.6, 4.9, 4.8, 4.6]], [-15.8, [4.1, 4.1, 4.1, 3.9]],
]);

// --- boots ------------------------------------------------------------------------------------------------
const shaft = limb(LEG, [
  [-12.8, [4.4, 4.4, 4.4, 4.2]], [-13.6, [5.6, 5.9, 5.7, 5.4], { tz: 0.1 }], [-15.6, [5.5, 5.8, 5.6, 5.3], { tz: 0.1 }], [-16.4, [4.7, 4.9, 4.8, 4.6], { tz: 0.08 }],
  [-19, [4.5, 4.8, 4.3, 4.1], { turn: 14 }], [-21, [3.8, 3.8, 3.4, 3.4]], [-22.4, [1.8, 1.8, 1.8, 1.8]],
]);
// Upper: arches along the foot, heel to toe. [z, half width out, half width in, height, side height, shift]
const upper = skin([[-5.6, 2, 2, 1.6, -0.4, 0], [-4.6, 3.3, 3.2, 3, 0.4, 0], [-1, 3.7, 3.5, 3.6, 0.6, 0], [2.6, 3.8, 3.5, 3.2, 0.2, 0], [4.6, 4, 3.6, 1.4, -0.6, 0], [6.2, 4.2, 3.7, 0.3, -1, -0.1], [7, 4, 3.6, 0.7, -0.7, -0.2], [9.2, 3.1, 3.1, -0.1, -1.2, -0.5], [10.4, 1.7, 1.9, -1.6, -2.2, -0.7]].map(([z, o, i, h, s, x]) => [
  [x + o * 0.9, -3.6, z], [x + o, (s - 3.6) / 2, z], [x + o * 0.86, s, z], [x + o * 0.42, h, z], [x - i * 0.42, h, z], [x - i * 0.86, s, z], [x - i, (s - 3.6) / 2, z], [x - i * 0.9, -3.6, z]]));
const outline = [[0, 11.6], [2, 11], [3.8, 8.8], [4.7, 5.8], [4.3, 2], [3.9, -1], [4, -4], [2.6, -6.4], [0, -7], [-2.6, -6.4], [-4, -4], [-3.8, -1], [-3.9, 2], [-4.3, 5.8], [-4, 9], [-2.4, 11.2]];
const plate = (y0, y1, g, keep, spring = 0) => hull(...outline.filter(([, z]) => keep(z)).flatMap(([x, z]) => [[y0, g - 0.4], [y0 + 0.5, g], [y1, g]].map(([y, e]) => [x * (1 + e / 5), y + (z > 8.5 ? spring : 0), z + Math.sign(z) * e])));
const welt = plate(-3.8, -2.2, 0, () => true), forefoot = plate(-5, -2.8, -0.25, (z) => z > 1, 0.5), heel = plate(-5, -2.8, -0.2, (z) => z < 0);
const lace = (y, z, rx) => put(block(4.6, 1.8, 2, 0.5), [0, y, z], [rx, 0, 0]);

// --- satchel ----------------------------------------------------------------------------------------------------
const bag = hull(...[[-5.2, 6.2, 1.6], [-4.2, 7, 2.4], [0, 7, 3.2], [4.6, 6.2, 3]].flatMap(([y, z, x]) => [[x, y, z - 1], [x - 0.9, y, z], [x, y, 1 - z], [x - 0.9, y, -z], [-3, y, z], [-3, y, -z]]));
// Flap: folds over the top and hangs to a soft point on the outside face.
const lid = skin([[-7.8, 0.92, -0.6], [-7, 1, 0], [-2.4, 1.02, -0.9], [2.4, 1.02, -0.9], [7, 1, 0], [7.8, 0.92, -0.6]].map(([z, g, low]) => [[-3, 3], [-3, 5.6], [0.6, 6.1], [3.4, 5], [4.6, 2.2], [4.9, -0.8 + low], [2.6, -1 + low], [2, 3]].map(([x, y]) => [x * g, 2 + (y - 2) * g, z])));
const buckle = put(block(1.8, 4, 3.2, 0.5), [5.1, -1.8, 0]);
const hang = (g) => put(g, [12.2, -6, 0.4], [0, 0, 4]);

/** A taut strap: cut the jacket with a slanted plane, stretch a band round the cut. */
function strap(solids, centre, across, up, width, proud) {
  const len = (v) => Math.hypot(...v), unit = (v) => v.map((c) => c / len(v)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const u = unit(across), n = unit(cross(u, up)), v = cross(n, u), pts = [];
  for (const [g, dy] of solids) for (let t = 0; t < g.idx.length; t += 3) {
    const tri = [0, 1, 2].map((k) => { const i = g.idx[t + k] * 3; return [g.pos[i] - centre[0], g.pos[i + 1] + dy - centre[1], g.pos[i + 2] - centre[2]]; });
    for (let k = 0; k < 3; k++) { const a = tri[k], b = tri[(k + 1) % 3], da = dot(a, n), db = dot(b, n); if (da * db < 0) { const f = da / (da - db), q = a.map((c, d) => c + (b[d] - c) * f); pts.push([dot(q, u), dot(q, v)]); } }
  }
  const N = 22, reach = Array.from({ length: N }, (_, i) => {
    // Support lines of the cut outline give the taut shape.
    const a = (i / N) * 2 * Math.PI, d = [Math.cos(a), Math.sin(a)]; let r = Infinity;
    for (let k = -30; k <= 30; k++) { const b = a + (k * Math.PI) / 62, e = [Math.cos(b), Math.sin(b)], h = Math.max(...pts.map((p) => p[0] * e[0] + p[1] * e[1])); r = Math.min(r, h / (d[0] * e[0] + d[1] * e[1])); }
    return [d, r];
  });
  return skin(reach.map(([d, r]) => [[r - 2, -width / 2], [r + proud - 0.5, -width / 2], [r + proud, -width / 2 + 0.6], [r + proud, width / 2 - 0.6], [r + proud - 0.5, width / 2], [r - 2, width / 2]]
    .map(([q, w]) => [0, 1, 2].map((k) => centre[k] + u[k] * d[0] * q + v[k] * d[1] * q + n[k] * w))), { loop: true });
}
const sling = strap([[chest, 0], [spine, -9.5]], [2, 4, 0], [10, -13.5, 0], [0, 0, 1], 3.4, 1.3);

const BODY = [
  P('chest', 'skin', neck), P('chest', 'top', chest), P('spine', 'top', spine), P('spine', 'top:accent', hem), P('chest', 'top:accent', collar),
  P('chest', 'top', placket([[-3, 7.8], [0.6, 8.5], [5.4, 8.9], [9.2, 8.9], [12.6, 8], [14.6, 7]])), P('spine', 'top', placket([[-5, 8.8], [-1.8, 9.4], [1.6, 8.9], [5.2, 8.8], [7.6, 8]])),
  P('chest', 'top', put(flap(2.9, 3, 2.4), [6.2, 7.4, 9.8], [2, 13, 0])), P('spine', 'top', put(flap(3.4, 3.4, 2.6), [-7.3, -3.2, 9.1], [0, -27, 0])),
  ...both('arm', 'top', upperArm), ...both('fore', 'top', foreArm), ...both('fore', 'top:accent', cuff), ...both('hand', 'skin', palm), ...both('hand', 'skin', thumb),
  P('hips', 'bottom', hips), ...both('thigh', 'bottom', thigh), ...both('shin', 'bottom', shin),
  ...both('shin', 'shoes', shaft), ...both('foot', 'shoes', upper), ...[welt, forefoot, heel].flatMap((g) => both('foot', 'shoes:accent', g)), ...both('foot', 'shoes:accent', lace(2.4, 4, 50)),
  P('spine', 'extra', hang(bag)), P('spine', 'extra:accent', hang(lid)), P('spine', 'extra', hang(buckle)), P('chest', 'extra:accent', sling),
];

export default { name: 'Fine facets', crease: 0, parts: [...HEAD, ...BODY] };
