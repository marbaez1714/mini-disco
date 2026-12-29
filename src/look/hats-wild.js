// The wacky hats. Same contract as hats.js (see index.js); merged into the Hats picker after hats.js.
// Check with: node test/look.mjs wild [ids]   and look with: node test/look.mjs wild --page
//
// Each hat forces its iconic colours and leaves one part on 'hat' so the picker still does something.
// Everything is one lump with the head: a dome over the skull (grown by HAT.room or more, rim at HAT.rim or higher)
// that the rest is fused to. Free-standing bits (horns, candles, blades, bells) are 3 units thick or more.
import { K, P, TAU, D, ball, blob, extrude, loft, mirror, put, pw, solid, span, turn, lerp, clamp, ease, pointOf, curve } from './kit.js';
import { HAT, headAt, face } from './body.js';

const { sin, cos, abs, hypot, max, min, PI } = Math;
const RIM = HAT.rim;

// =================================================================================================
// helpers
// =================================================================================================
const unit = (v) => { const l = hypot(...v) || 1; return v.map((c) => c / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, k = 1) => a.map((c, i) => c + b[i] * k);

/** A dome over the skull grown by d, from y0 up: the base most hats are fused to. */
function scalp(d, { y0 = RIM, n = 24, rel, lift = 0.3 } = {}) {
  const ys = [y0, 14.2, 15.4, 16.4, 17.2, 17.8].filter((y) => y >= y0);
  const secs = ys.map((y) => { const s = headAt(y); return { ...s, rx: s.rx + d, rz: s.rz + d, rb: s.rb + d }; });
  return skinRings(secs, { n, rel, cap1: 0.9 + d + lift });
}
/** skin() without importing it twice: rings of sections, domed on top. */
function skinRings(secs, { n = 24, rel, cap1 = 0 }) {
  const ring = (s, k = 1, dy = 0) => turn(n).map((a) => { const q = pointOf({ ...s, rx: s.rx * k, rz: s.rz * k, rb: s.rb * k }, a, rel ? rel(a, s) * k : 0); return [q[0], q[1] + dy, q[2]]; });
  const rings = secs.map((s) => ring(s));
  if (cap1) { const s = secs.at(-1); for (const t of [0.35, 0.7, 1.05, 1.35]) rings.push(ring(s, cos(t), cap1 * sin(t))); rings.push([[s.x, s.y + cap1, s.z]]); }
  return loft(rings);
}
/** A closed tube: grid[i][j], i round a loop and j round a closed profile. Brims, bands, trims. */
function torus(grid) {
  const N = grid.length, M = grid[0].length, idx = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const a = i * M + j, b = ((i + 1) % N) * M + j, c = ((i + 1) % N) * M + ((j + 1) % M), d = i * M + ((j + 1) % M);
    idx.push(a, b, c, a, c, d);
  }
  return put({ pos: grid.flat(2), idx });
}
/** torus() round the y axis: fn(a) gives the closed profile at angle a as points [x, y, z]. */
const lathe = (n, fn) => torus(turn(n).map(fn));
/** Point at angle a (0 = front, a quarter turn = the figure's left), r out, height y. */
const polar = (a, r, y, z0 = 0) => [sin(a) * r, y, z0 + cos(a) * r];
/**
 * kit sweep() with a choice of ends: dome0 / dome1 false leave that end flat. `side` may be one vector per point.
 * sizes [half width along side, half thickness], or one pair per point.
 */
function pipe(path, sizes, { n = 10, side = [0, 0, 1], e = 2, m = 3, dome0 = true, dome1 = true } = {}) {
  const size = (i) => (Array.isArray(sizes[0]) ? sizes[min(i, sizes.length - 1)] : sizes);
  const sideAt = (i) => (Array.isArray(side[0]) ? side[min(i, side.length - 1)] : side);
  const frames = path.map((p, i) => {
    const t = unit(path[min(i + 1, path.length - 1)].map((c, k) => c - path[max(i - 1, 0)][k])), sd = sideAt(i);
    const w = unit(sd.map((c, k) => c - t[k] * dot(sd, t)));
    return { p, t, w, v: cross(t, w) };
  });
  const ringAt = ({ p, w, v }, [a, b], k = 1, off = 0, t = [0, 0, 0]) => Array.from({ length: n }, (_, i) => {
    const q = (i / n) * TAU, c = pw(cos(q), 2 / e) * a * k, s = pw(sin(q), 2 / e) * b * k;
    return p.map((x, d) => x + w[d] * c + v[d] * s + t[d] * off);
  });
  const dome = (f, sz, dir) => {
    const h = min(...sz), out = [];
    for (let j = 1; j < m; j++) { const q = (j / m) * PI / 2; out.push(ringAt(f, sz, cos(q), h * sin(q) * dir, f.t)); }
    out.push([f.p.map((x, d) => x + f.t[d] * h * dir)]);
    return out;
  };
  const last = frames.length - 1;
  return loft([...(dome0 ? dome(frames[0], size(0), -1).reverse() : []), ...frames.map((f, i) => ringAt(f, size(i))), ...(dome1 ? dome(frames[last], size(last), 1) : [])]);
}
/** Smooth path through control points, k points per span. */
const smooth = (pts, count) => Array.from({ length: count + 1 }, (_, i) => curve(pts, i / count));
/** Lay a solid built facing +z (y up) at `at`, facing n. */
function orient(g, at, n, up = [0, 1, 0]) {
  const Z = unit(n), X = unit(cross(abs(dot(up, Z)) > 0.98 ? [0, 0, 1] : up, Z)), Y = cross(Z, X), pos = [];
  for (let i = 0; i < g.pos.length; i += 3) { const [x, y, z] = [g.pos[i], g.pos[i + 1], g.pos[i + 2]]; pos.push(...[0, 1, 2].map((k) => at[k] + X[k] * x + Y[k] * y + Z[k] * z)); }
  return put({ pos, idx: [...g.idx] });
}
/** Point at angle a and height y on a section s, pushed out by o (a flat ring round a crown). */
const flareOf = (s, a, y, o) => { const q = pointOf(s, a, o); return [q[0], y, q[2]]; };
const mirrorPath = (path) => path.map(([x, y, z]) => [-x, y, z]);
const sombCrownSec = K(0, 8.15, 8.6, { rb: 9.0 }), jestSec = K(0, 7.9, 8.4, { rb: 9.0 });
/** A five-pointed star relief, `depth` deep, facing +z. */
const star = (ro, ri, depth) => extrude(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, r = i % 2 ? ri : ro; return [sin(a) * r, cos(a) * r]; }), depth);
/** Outward normal of the bare skull at angle a, height y (flat in y). */
const skullOut = (a, y) => { const s = headAt(y), q = pointOf(s, a); return unit([q[0] - s.x, 0, q[2] - s.z]); };
/**
 * A chin strap lying on the face: from the hat at the temple, in front of the ear, across the point of the chin
 * (below the mouth, clear of the neck) and up the other side. 2.4 thick, 1.6 of it proud: printable even alone.
 */
function chinStrap(top = 14.2) {
  const left = [[73, top], [71, 12.2], [67, 10], [63, 7.8], [57, 5.6], [47, 3.7], [31, 2.45], [15, 2.05], [0, 1.95]];
  const keys = [...left, ...left.slice(0, -1).reverse().map(([a, y]) => [-a, y])];
  const pts = keys.map(([a, y]) => face.pt(a * D, y, 0.4)), side = keys.map(([a, y]) => skullOut(a * D, y));
  return pipe(smooth(pts, 40), [1.2, 1.5], { n: 8, side: smooth(side, 40).map(unit), e: 2.6 });
}

// =================================================================================================
// viking helmet: a riveted iron dome with a leather band and a ridge, and two big curling horns
// =================================================================================================
const VIK = [K(RIM, 7.8, 8.3, { rb: 8.9 }), K(15, 7.9, 8.4, { rb: 8.95 }), K(17.4, 7.1, 7.5, { rb: 7.9 }), K(19.4, 5.2, 5.5, { rb: 5.8 }), K(20.4, 3.0, 3.2, { rb: 3.4 })];
const vikDome = solid(VIK, { n: 28, cap1: 1.0 });
const vikBand = solid(span(RIM, 16.2, 4).map((y) => K(y, 9.15, 9.65, { rb: 10.25 })), { n: 28, steps: 1 });
const vikRidge = (() => {
  // front to back over the top, on the dome's midline
  const at = (t) => { const a = lerp(0.29, PI - 0.29, t); const y = 14.5 + sin(a) * 7.3; return [0, y, cos(a) * (a < PI / 2 ? 8.6 : 9.1) * (0.35 + 0.65 * abs(cos(a)))]; };
  const pts = span(0, 1, 16).map(at);
  return pipe(pts, [1.7, 1.2], { n: 8, side: [1, 0, 0], e: 3 });
})();
const vikRivets = [-60, -30, 30, 60, 120, 150, 210, 240].map((deg) => orient(blob(0.95, 0.95, 0.9, 8, 2), pointOf(K(14.65, 9.15, 9.65, { rb: 10.25 }), deg * D, 0.3), polar(deg * D, 1, 0)));
const vikHorn = pipe(smooth([[5.2, 16.2, -0.4], [9, 16.8, 0], [12.6, 18.6, 0.8], [14.8, 22, 1.8], [15, 25.6, 2.6], [13.8, 28.6, 3.4]], 14),
  span(0, 1, 14).map((t) => { const r = lerp(3.0, 1.6, t ** 0.8); return [r, r]; }), { n: 12 });

// =================================================================================================
// pirate tricorn: a felt crown with its brim pinned up into three walls, gold piping, a skull on the front
// =================================================================================================
const TRI = [K(RIM, 7.5, 8.0, { rb: 8.5 }), K(16, 7.6, 8.1, { rb: 8.6 }), K(18.6, 6.9, 7.3, { rb: 7.7 }), K(20.2, 4.9, 5.2, { rb: 5.5 })];
const triCrown = solid(TRI, { n: 24, cap1: 1.2 });
const triR = (a) => 13.4 + 3.6 * cos(3 * a), triH = (a) => RIM + 4.2 + 2.6 * (1 - cos(3 * a)) / 2;
const triBrim = lathe(54, (a) => {
  const R = triR(a), H = triH(a);
  const wall = span(H - 0.6, 15, 2).map((y) => [R - 2.7, y]), floor = span(R - 2.7, 6, 4).slice(1).map((r) => [r, 15]);
  return [[6, RIM + 0.15], [R, RIM + 0.15], [R + 0.5, H - 0.6], [R + 0.1, H], [R - 2.3, H], ...wall, ...floor].map(([r, y]) => polar(a, r, y));
});
const triTrim = lathe(54, (a) => {
  const R = triR(a), H = triH(a);
  return [[R - 4.2, max(H - 2.4, 15.7)], [R + 1.0, H - 1.5], [R + 1.8, H - 0.4], [R + 1.0, H + 1.1], [R - 3.4, H + 1.3], [R - 4.2, H + 0.3]].map(([r, y]) => polar(a, r, y));
});
const SKULL_AT = [0, 18.7, 7.1], SKULL_N = unit([0, 0.45, 1]);
const triSkull = orient(blob(2.0, 2.2, 1.6, 10), SKULL_AT, SKULL_N);
const triBones = [-1, 1].map((s) => pipe([add(SKULL_AT, [-3.1 * s, -2.2, -0.9]), add(SKULL_AT, [0, -0.6, 0.3]), add(SKULL_AT, [3.1 * s, 1.3, -1.1])], [0.85, 0.85], { n: 8, side: SKULL_N }));

// =================================================================================================
// chef's toque: a pleated band and a big puff of a top
// =================================================================================================
const chefBand = solid([K(RIM, 7.6, 8.1, { rb: 8.6 }), K(15.5, 7.8, 8.3, { rb: 8.8 }), K(18.6, 8.2, 8.6, { rb: 9.0 })], { n: 48, steps: 2, rel: (a, s) => 0.7 * cos(12 * a) });
const chefPuff = solid([K(17.6, 7.9, 8.3, { rb: 8.7 }), K(19.6, 10.2, 10.5, { rb: 10.7 }), K(22.6, 11.2, 11.5, { rb: 11.6 }), K(25.0, 10.4, 10.7, { rb: 10.8 }), K(26.4, 7.8, 8.0)],
  { n: 48, steps: 2, cap1: 2.2, rel: (a, s) => 1.0 * (0.5 + 0.5 * cos(8 * a)) * ease((s.y - 17.8) / 2) });
const chefTrim = solid([K(RIM, 8.5, 9.0, { rb: 9.5, hard: true }), K(15.0, 8.5, 9.0, { rb: 9.5, hard: true })], { n: 48, steps: 1 });

// =================================================================================================
// propeller beanie: a puffed six-panel beanie, a stalk and a chunky two-blade propeller
// =================================================================================================
const propDome = scalp(1.25, { n: 36, rel: (a, s) => 1.25 * abs(sin(3 * a)) ** 0.5 * ease((s.y - RIM) / 1.5) });
const propBand = solid([K(RIM, 8.7, 9.3, { rb: 9.8, hard: true }), K(14.8, 8.7, 9.3, { rb: 9.8, hard: true })], { n: 36, steps: 1 });
const PROP_Y = 24.2;
const propStalk = pipe([[0, 19.4, -0.3], [0, PROP_Y, -0.3]], [1.6, 1.6], { n: 10, dome0: false });
const propHub = put(ball(2.3, 1), [0, PROP_Y, -0.3]);
const blade = (s) => pipe(span(0, 1, 5).map((t) => [s * lerp(1.2, 11, t), PROP_Y, -0.3]), span(0, 1, 5).map((t) => [lerp(1.9, 2.5, sin(t * PI) ** 0.5), 1.5]),
  { n: 12, side: [0, 0.38 * s, 0.92], e: 3 });

// =================================================================================================
// traffic cone: orange, two white bands, a square foot on the head
// =================================================================================================
const CONE_TOP = 37;
const CONE = span(RIM, CONE_TOP, 6).map((y) => { const r = lerp(9.6, 2.3, (y - RIM) / (CONE_TOP - RIM)); return K(y, r, r, { z: -0.4 }); });
const coneAt = (y) => lerp(9.6, 2.3, (y - RIM) / (CONE_TOP - RIM));
const coneBody = solid(CONE, { n: 28, steps: 1, cap1: 2.3 });
const coneBand = (y0, y1) => lathe(28, (a) => [[y0, -1.5], [y0, 1.3], [y1, 1.3], [y1, -1.5]].map(([y, o]) => polar(a, coneAt(y) + o, y, -0.4)));
const coneFoot = solid([K(RIM, 11.4, 11.4, { e: 4, z: -0.4, hard: true }), K(14.6, 11.4, 11.4, { e: 4, z: -0.4 }), K(15.4, 10.6, 10.6, { e: 4, z: -0.4, hard: true })], { n: 32, steps: 1 });

// =================================================================================================
// crown: a gold band rising into eight points with pearls, jewels round it, a velvet cap and a cross on top
// =================================================================================================
const CROWN_SEC = K(0, 8.0, 8.5, { rb: 9.0 });
const crownCap = solid([K(RIM, 7.5, 8.0, { rb: 8.5 }), K(16, 7.6, 8.1, { rb: 8.6 }), K(18.6, 7.2, 7.6, { rb: 8.0 }), K(20.4, 5.0, 5.3, { rb: 5.6 })],
  { n: 24, cap1: 1.5, rel: (a, s) => 0.6 * (0.5 - 0.5 * cos(8 * a)) * ease((s.y - 16.5) / 2) });
const tooth = (a) => 1 - abs(((((a / TAU) * 8) % 1) + 1) % 1 * 2 - 1); // 1 at each point, 0 between
const crownH = (a) => 17.2 + 5.0 * tooth(a + TAU / 16) ** 1.2;
const flare = (a, y, out) => { const q = pointOf(CROWN_SEC, a, out + (y - RIM) * 0.12); return [q[0], y, q[2]]; };
const crownBand = lathe(64, (a) => [...[-2.2, -1.4, -0.6, 0.2, 1.0].map((o) => flare(a, RIM + 0.15, o)), flare(a, crownH(a), 1.0), flare(a, crownH(a), -2.2)]);
const crownPearls = turn(8).map((a) => put(blob(1.75, 1.75, 1.75, 10, 3), flare(a - TAU / 16, crownH(a - TAU / 16) + 0.5, -0.6)));
const crownJewels = turn(8).map((a) => { const at = flare(a - TAU / 16, 15.3, 0.9); return orient(blob(1.5, 1.7, 1.2, 8), at, [sin(a - TAU / 16), 0, cos(a - TAU / 16)]); });
const crownOrb = put(ball(2.2, 1), [0, 22.4, 0]);
const crownCross = put(extrude([[-1.5, -3], [1.5, -3], [1.5, -1.5], [3, -1.5], [3, 1.5], [1.5, 1.5], [1.5, 3], [-1.5, 3], [-1.5, 1.5], [-3, 1.5], [-3, -1.5], [-1.5, -1.5]], 3), [0, 26.4, 0]);


// =================================================================================================
// wizard hat: a tall cone whose tip flops back, a wide wavy brim, a band, stars in relief
// =================================================================================================
const WIZ_PATH = smooth([[0, RIM, -0.4], [0, 21, -0.6], [0, 29, -1.4], [0, 35.5, -3.4], [0.4, 39.4, -7.2], [0.8, 40.4, -11.4]], 14);
const WIZ_R = WIZ_PATH.map((_, i) => lerp(9.2, 1.6, (i / (WIZ_PATH.length - 1)) ** 0.85));
const wizCone = pipe(WIZ_PATH, WIZ_R.map((r) => [r, r]), { n: 24, side: [1, 0, 0], dome0: false });
const wizBand = pipe(WIZ_PATH.slice(1, 5), WIZ_R.slice(1, 5).map((r) => [r + 1.3, r + 1.3]), { n: 24, side: [1, 0, 0], dome0: false, dome1: false });
const wizDroop = (a) => 1.8 + 0.9 * sin(3 * a + 0.6);
const wizBrim = lathe(48, (a) => {
  const yb = (r) => RIM + 0.15 - wizDroop(a) * clamp((r - 9) / 7) ** 2, R = 16.5;
  const rs = [7, 9.5, 12.5, R];
  return [...rs.map((r) => [r, yb(r)]), [R + 0.6, yb(R) + 1.5], ...rs.slice().reverse().map((r) => [r, yb(r) + 3])].map(([r, y]) => polar(a, r, y, -0.4));
});
const wizStars = [[2, 40], [4, -50], [5, 25], [6, 150], [7, -15], [9, 85], [10, -100], [4, -150]].map(([i, deg]) => {
  const c = WIZ_PATH[i], t = unit(WIZ_PATH[i + 1].map((v, k) => v - WIZ_PATH[i - 1][k])), h = [sin(deg * D), 0, cos(deg * D)];
  const dir = unit(h.map((v, k) => v - t[k] * dot(h, t)));
  return orient(star(2.7, 1.2, 2.4), add(c, dir, WIZ_R[i] + 0.1), dir, t);
});

// =================================================================================================
// sombrero: a tall crown, a huge brim curling up at the edge, a zigzag band and pompoms round the rim
// =================================================================================================
const SOMB_R = 18.5, sombY = (r) => RIM + 0.3 + 2.8 * clamp((r - 9) / (SOMB_R - 9)) ** 2.2;
const sombCrown = solid([K(RIM, 8.0, 8.5, { rb: 9.0 }), K(17, 8.2, 8.6, { rb: 9.0 }), K(22, 7.5, 7.8, { rb: 8.0 }), K(25.2, 6.5, 6.7, { rb: 6.9 })], { n: 32, cap1: 1.6 });
const sombBrim = lathe(48, (a) => {
  const rs = [7, 9.5, 12.5, 15.5, SOMB_R];
  return [...rs.map((r) => [r, sombY(r)]), ...rs.slice().reverse().map((r) => [r, sombY(r) + 3])].map(([r, y]) => polar(a, r, y));
});
const sombBead = lathe(48, (a) => turn(6).map((q) => polar(a, SOMB_R + 0.4 + sin(q) * 1.9, sombY(SOMB_R) + 1.5 + cos(q) * 1.9)));
const sombZig = (a) => 1 - abs(((((a / TAU) * 12) % 1) + 1) % 1 * 2 - 1);
const sombBand = lathe(84, (a) => { const top = 18.4 + 1.6 * sombZig(a); return [...[-1.5, 1.3].map((o) => flareOf(sombCrownSec, a, 15.6, o)), flareOf(sombCrownSec, a, 16.9, 1.3), flareOf(sombCrownSec, a, 17.7, 1.3), flareOf(sombCrownSec, a, top, 1.3), flareOf(sombCrownSec, a, top, -1.5)]; });
const sombPoms = turn(12).map((a) => put(blob(1.9, 1.9, 1.9, 8, 2), polar(a, SOMB_R + 1.6, sombY(SOMB_R) + 0.6)));

// =================================================================================================
// jester cap: a cap and three floppy points, each ending in a bell
// =================================================================================================
const jestCap = scalp(1.6, { n: 28 });
const jestHem = lathe(60, (a) => { const top = 15.2 + 1.5 * (1 - abs(((((a / TAU) * 12) % 1) + 1) % 1 * 2 - 1)); return [...[-1.4, 1.3].map((o) => flareOf(jestSec, a, RIM, o)), flareOf(jestSec, a, top, 1.3), flareOf(jestSec, a, top, -1.4)]; });
const JEST_TIP = (path) => path.at(-1);
const JEST = {
  L: smooth([[2.5, 17.5, -0.5], [7, 20.8, -0.5], [11.5, 21.8, 0], [15, 19.3, 0.5], [16.4, 15.4, 0.5], [16.4, 12.6, 0.5]], 12),
  B: smooth([[0, 18, -1.5], [0, 22.4, -5], [0, 23.4, -10], [0, 20.4, -14.4], [0, 16.4, -16], [0, 13.8, -16]], 12),
};
const jestPoint = (path) => pipe(path, path.map((_, i) => { const r = lerp(3.8, 1.7, (i / (path.length - 1)) ** 0.7); return [r, r * 0.9]; }), { n: 10, side: [0, 0, 1] });
const jestBell = (path) => { const t = JEST_TIP(path); return put(blob(2.4, 2.5, 2.4, 12), [t[0], t[1] - 1.9, t[2]]); };
const jestRight = mirrorPath(JEST.L);

// =================================================================================================
// saucepan: upside down, a rolled lip, a long handle out to the side
// =================================================================================================
const PAN = { r: 9.1, z: -0.4, top: 22.6 };
const panPot = solid([K(RIM, PAN.r, PAN.r, { z: PAN.z, hard: true }), ...span(14.5, 21.6, 3).map((y) => K(y, PAN.r, PAN.r, { z: PAN.z })), K(PAN.top - 0.3, PAN.r - 0.5, PAN.r - 0.5, { z: PAN.z }), K(PAN.top, PAN.r - 1.4, PAN.r - 1.4, { z: PAN.z, hard: true })], { n: 32, steps: 1 });
const panLip = lathe(32, (a) => turn(8).map((q) => polar(a, PAN.r + 0.2 + sin(q) * 1.3, RIM + 1.3 + cos(q) * 1.3, PAN.z)));
const panHandle = pipe(smooth([[7.5, 16.4, PAN.z], [12, 16.7, PAN.z], [18, 17.4, PAN.z], [24, 18.4, PAN.z], [26.5, 18.8, PAN.z]], 8),
  smooth([[2.0, 1.6], [2.0, 1.6], [2.1, 1.6], [2.8, 1.7], [2.8, 1.7]], 8), { n: 12, side: [0, 0, 1], e: 3 });
const panRivets = [-1, 1].map((s) => orient(blob(1.0, 1.0, 0.9, 8, 2), [PAN.r + 1.6, 16.4, PAN.z + 1.0 * s], [0, 1, 0], [1, 0, 0]));

// =================================================================================================
// lampshade: a ribbed frustum with a scalloped fringe, a top trim and a finial
// =================================================================================================
const LAMP = { r0: 13, r1: 8, top: 25, z: -0.3 }, lampAt = (y) => lerp(LAMP.r0, LAMP.r1, (y - RIM) / (LAMP.top - RIM));
const lampShade = solid(span(RIM, LAMP.top, 4).map((y, i) => K(y, lampAt(y), lampAt(y), { z: LAMP.z, ...(i === 0 || i === 4 ? { hard: true } : {}) })),
  { n: 64, steps: 1, rel: (a) => 1.3 * max(0, cos(8 * a)) ** 10 });
const lampFringe = lathe(96, (a) => {
  const s = 1.6 * abs(sin(6 * a)) ** 0.7, y1 = RIM + 2.2;
  return [[11.4, RIM + 0.4], [11.4, RIM - s], [lampAt(RIM) + 1.3, RIM - s], [lampAt(y1) + 1.3, y1], [lampAt(y1) - 1.5, y1]].map(([r, y]) => polar(a, r, y, LAMP.z));
});
const lampTrim = lathe(64, (a) => [[LAMP.top - 1.8, -1.5], [LAMP.top - 1.8, 1.3], [LAMP.top + 0.5, 1.3], [LAMP.top + 0.5, -1.5]].map(([y, o]) => polar(a, lampAt(min(y, LAMP.top)) + o, y, LAMP.z)));
const lampFinial = [pipe([[0, LAMP.top - 0.6, LAMP.z], [0, LAMP.top + 2.4, LAMP.z]], [1.6, 1.6], { n: 10, dome0: false }), put(ball(2.2, 1), [0, LAMP.top + 3.6, LAMP.z])];

// =================================================================================================
// rubber duck: sitting on a swim cap
// =================================================================================================
const duckCap = scalp(1.3, { n: 28 });
const duckBody = put(blob(6.6, 4.8, 8.6, 16, 5), [0, 22.4, -1.2]);
const duckTail = pipe(smooth([[0, 22.6, -6.5], [0, 25.2, -9.4], [0, 27.4, -10.6]], 6), smooth([[3.2, 2.6], [2.4, 2.0], [1.8, 1.6]], 6), { n: 10, side: [1, 0, 0] });
const duckHead = put(blob(4.4, 4.3, 4.4, 14, 4), [0, 29.2, 4.0]);
const duckBeak = put(blob(2.7, 1.2, 2.8, 12, 3), [0, 28.2, 8.0], [-8, 0, 0]);
const duckEyes = [-1, 1].map((s) => { const n = unit([s * 0.62, 0.3, 0.72]); return orient(blob(0.95, 0.95, 0.9, 8, 2), add([0, 29.2, 4.0], n, 4.25), n); });
const duckWings = [-1, 1].map((s) => put(blob(1.6, 3.0, 4.6, 10, 3), [s * 5.9, 23.2, -1.6], [10, s * 8, s * -12]));

// =================================================================================================
// birthday cake: on a board, white icing dripping down, five chunky candles with flames
// =================================================================================================
const CAKE = { r: 10, z: -0.3, top: 21 };
const cakeBoard = solid([K(RIM, 11.6, 11.6, { z: CAKE.z, hard: true }), K(RIM + 1.4, 11.6, 11.6, { z: CAKE.z, hard: true })], { n: 32, steps: 1 });
const cakeBody = solid([K(RIM + 1.2, CAKE.r, CAKE.r, { z: CAKE.z, hard: true }), ...span(16.5, CAKE.top, 2).map((y, i) => K(y, CAKE.r, CAKE.r, { z: CAKE.z, ...(i === 2 ? { hard: true } : {}) }))], { n: 32, steps: 1 });
const cakeIcing = (() => {
  const n = 54, drip = (a) => 2.6 * max(0, cos(9 * a)) ** 2 + 0.9 * max(0, cos(9 * a + PI)) ** 4, y0 = (a) => CAKE.top - 0.6 - drip(a);
  const R = (r, y) => turn(n).map((a) => polar(a, r, typeof y === 'function' ? y(a) : y, CAKE.z));
  return loft([R(CAKE.r - 1, y0), R(CAKE.r + 1.3, y0), R(CAKE.r + 1.3, CAKE.top + 0.6), R(CAKE.r + 0.6, CAKE.top + 1.3), R(CAKE.r - 1.2, CAKE.top + 1.3)]);
})();
const CANDLES = turn(5).map((a) => polar(a + 0.3, 5.6, 0, CAKE.z));
const cakeCandles = CANDLES.map((c) => pipe([[c[0], CAKE.top + 0.6, c[2]], [c[0], 27.6, c[2]]], [1.65, 1.65], { n: 12, dome0: false, dome1: false }));
const cakeStripes = CANDLES.map((c) => pipe(span(0, 1, 12).map((t) => [c[0] + sin(t * 2.2 * TAU) * 1.55, lerp(CAKE.top + 1.6, 27, t), c[2] + cos(t * 2.2 * TAU) * 1.55]), [0.65, 0.65], { n: 6 }));
const cakeFlames = CANDLES.map((c) => put(blob(1.6, 2.5, 1.6, 10, 3), [c[0], 29.4, c[2]]));
const cakeRosettes = turn(10).map((a) => put(blob(1.4, 1.1, 1.4, 8, 2), polar(a, 8.4, CAKE.top + 1.6, CAKE.z)));

// =================================================================================================
const ring = (bone, y, r, h = 3) => [bone, [0, y, 0], [0, y + h, 0], r];

export const ITEMS = {
  viking: {
    name: 'Viking helmet', hides: ['crown'],
    clear: [ring('head', 15, 10.6, 3), ['head', [7, 16.5, 0], [12.5, 18.5, 1], 3.6], ['head', [12.5, 18.5, 1], [14.6, 27, 2.8], 3.4],
      ['head', [-7, 16.5, 0], [-12.5, 18.5, 1], 3.6], ['head', [-12.5, 18.5, 1], [-14.6, 27, 2.8], 3.4]],
    parts: [P('head', 'silver', vikDome), P('head', 'hat', vikBand), P('head', 'hat', vikRidge), ...vikRivets.map((g) => P('head', 'silver', g)),
      P('head', 'white', vikHorn), P('head', 'white', mirror(vikHorn))],
  },
  tricorn: {
    name: 'Pirate tricorn', hides: ['crown'],
    clear: [ring('head', 16, 9.2, 4), ...[0, 120, 240].map((d) => ['head', polar(d * D, 3, 16.5), polar(d * D, 15.5, 16.5), 4.4]),
      ...[60, 180, 300].map((d) => ['head', polar((d - 30) * D, 10.5, 17), polar((d + 30) * D, 10.5, 17), 4.2])],
    parts: [P('head', 'hat', triCrown), P('head', 'hat', triBrim), P('head', 'gold', triTrim), P('head', 'white', triSkull), ...triBones.map((g) => P('head', 'white', g))],
  },
  chef: {
    name: "Chef's toque", hides: ['crown'],
    clear: [ring('head', 15, 10, 4), ring('head', 21, 12.2, 3)],
    parts: [P('head', 'white', chefBand), P('head', 'white', chefPuff), P('head', 'hat', chefTrim)],
  },
  propeller: {
    name: 'Propeller beanie', hides: ['crown'],
    clear: [ring('head', 15, 10, 3), ['head', [-11.5, PROP_Y, -0.3], [11.5, PROP_Y, -0.3], 3.4], ring('head', 20, 2.6, 4)],
    parts: [P('head', 'hat', propDome), P('head', 'hat:accent', propBand), P('head', 'yellow', propStalk), P('head', 'yellow', propHub),
      P('head', 'red', blade(1)), P('head', 'blue', blade(-1))],
  },
  cone: {
    name: 'Traffic cone', hides: ['crown'],
    clear: [['head', [0, 16, -0.4], [0, 31, -0.4], 9.6], ['head', [0, 31, -0.4], [0, 37, -0.4], 4.5],
      ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => ['head', [8.6 * sx, 14.3, -0.4 + 8.6 * sz], [8.6 * sx, 14.3, -0.4 - 8.6 * sz], 3.2]),
      ...[1, -1].map((sz) => ['head', [-8.6, 14.3, -0.4 + 8.6 * sz], [8.6, 14.3, -0.4 + 8.6 * sz], 3.2])],
    parts: [P('head', 'orange', coneBody), P('head', 'white', coneBand(21, 24.5)), P('head', 'white', coneBand(28, 30.6)), P('head', 'hat', coneFoot)],
  },
  crown: {
    name: 'Crown', hides: ['crown'],
    clear: [ring('head', 15, 11, 5), ring('head', 22, 3.2, 5)],
    parts: [P('head', 'hat', crownCap), P('head', 'gold', crownBand), ...crownPearls.map((g) => P('head', 'white', g)),
      ...crownJewels.map((g, i) => P('head', ['red', 'blue', 'green', 'blue'][i % 4], g)), P('head', 'gold', crownOrb), P('head', 'gold', crownCross)],
  },
  wizard: {
    name: 'Wizard hat', hides: ['crown'],
    clear: [['head', [0, 15, -0.4], [0, 26, -0.8], 9.8], ['head', [0, 26, -0.8], [0, 37, -4], 5.5], ['head', [0, 37, -4], [0.8, 40, -11], 3.2],
      ...turn(12).map((a) => ['head', polar(a, 10, 14.2, -0.4), polar(a, 16.4, 13.2, -0.4), 2.8])],
    parts: [P('head', 'hat', wizCone), P('head', 'hat', wizBrim), P('head', 'hat:accent', wizBand), ...wizStars.map((g) => P('head', 'yellow', g))],
  },
  sombrero: {
    name: 'Sombrero', hides: ['crown'],
    clear: [ring('head', 16, 9.6, 8), ...turn(12).map((a) => ['head', polar(a, 9.5, 15.2), polar(a, SOMB_R + 1.4, 17.2), 3.3])],
    parts: [P('head', 'hat', sombCrown), P('head', 'hat', sombBrim), P('head', 'red', sombBead), P('head', 'red', sombBand), ...sombPoms.map((g) => P('head', 'green', g))],
  },
  jester: {
    name: 'Jester cap', hides: ['crown'],
    clear: [ring('head', 15, 10, 3), ...[JEST.L, jestRight, JEST.B].flatMap((p) => [0, 4, 8].map((i) => ['head', p[i], p[i + 4], 4.2])),
      ...[JEST.L, jestRight, JEST.B].map((p) => { const t = JEST_TIP(p); return ['head', t, [t[0], t[1] - 2.4, t[2]], 3.2]; })],
    parts: [P('head', 'hat', jestCap), P('head', 'gold', jestHem), P('head', 'red', jestPoint(JEST.L)), P('head', 'yellow', jestPoint(jestRight)), P('head', 'hat', jestPoint(JEST.B)),
      ...[JEST.L, jestRight, JEST.B].map((p) => P('head', 'gold', jestBell(p)))],
  },
  saucepan: {
    name: 'Saucepan', hides: ['crown'],
    clear: [['head', [0, 15, PAN.z], [0, 20.6, PAN.z], 10.8], ['head', [9, 16.5, PAN.z], [26.5, 18.8, PAN.z], 3.6]],
    parts: [P('head', 'silver', panPot), P('head', 'silver', panLip), P('head', 'hat', panHandle), ...panRivets.map((g) => P('head', 'silver', g))],
  },
  lampshade: {
    name: 'Lampshade', hides: ['crown'],
    clear: [['head', [0, 16, LAMP.z], [0, 22, LAMP.z], 11.5], ...turn(12).map((a, i, l) => ['head', polar(a, 12.6, 13.2, LAMP.z), polar(a + TAU / l.length, 12.6, 13.2, LAMP.z), 2.6]),
      ['head', [0, 25, LAMP.z], [0, 28, LAMP.z], 3.4]],
    parts: [P('head', 'hat', lampShade), P('head', 'hat:accent', lampFringe), P('head', 'hat:accent', lampTrim), ...lampFinial.map((g) => P('head', 'gold', g))],
  },
  duck: {
    name: 'Rubber duck', hides: ['crown'],
    clear: [ring('head', 15, 9.6, 3), ['head', [0, 22.4, -4], [0, 23, 2], 8.0], ['head', [0, 28.6, 3.6], [0, 28.4, 8.6], 4.8], ['head', [0, 24, -8], [0, 27, -10.5], 3.4]],
    parts: [P('head', 'hat', duckCap), P('head', 'yellow', duckBody), P('head', 'yellow', duckTail), P('head', 'yellow', duckHead), P('head', 'orange', duckBeak),
      ...duckEyes.map((g) => P('head', 'black', g)), ...duckWings.map((g) => P('head', 'yellow', g))],
  },
  cake: {
    name: 'Birthday cake', hides: ['crown'],
    clear: [['head', [0, 15, CAKE.z], [0, 21, CAKE.z], 12.2], ['head', [0, 23, CAKE.z], [0, 29, CAKE.z], 8.2]],
    parts: [P('head', 'white', cakeBoard), P('head', 'hat', cakeBody), P('head', 'white', cakeIcing), ...cakeRosettes.map((g) => P('head', 'white', g)),
      ...cakeCandles.map((g, i) => P('head', ['blue', 'pink', 'green', 'purple', 'orange'][i], g)),       ...cakeFlames.map((g) => P('head', 'yellow', g))],
  },
};
