// CLOWN MODE: a big red nose, a white ruff lying on the shoulders of whatever top is worn, bright tufts of hair at
// the sides of the head, pom-pom buttons down the front, and huge clown shoes in place of the outfit's shoes.
// The ruff, the tufts and the pom-poms find the outside of what is worn (mods-util.js cast) and lie on it.
import { K, P, TAU, ball, both, blob, mirror, put, solid, sweep, outline, slabUnder } from './kit.js';
import { PERSON, face, headAt, torsoAt } from './body.js';
import { cast, dist, memo, near, partsOf, turnPoint } from './mods-util.js';

const { sin, cos, max, min, PI, hypot } = Math;
const D = PI / 180;

// =================================================================================================
// nose: a ball on the end of the nose, resting on the upper lip
// =================================================================================================
const NOSE = { at: [0, 7.0, face.front(0, 7.0)[2] + 1.55], r: 2.6 };
const nose = put(blob(NOSE.r, NOSE.r, NOSE.r, 14, 5), NOSE.at);

// =================================================================================================
// shoes: a long boat with a round toe as high as the ankle. No shaft: trousers break over it like a low shoe.
// =================================================================================================
const FOOT = { z: 1.5, e: 2.5, k: 0.1 };
const upper = solid([
  K(-3.6, 4.3, 9.6, { ...FOOT, rb: 6.6, hard: true, steps: 1 }), K(-2.0, 4.4, 9.6, { ...FOOT, rb: 6.6 }),
  K(-0.5, 4.1, 8.0, { ...FOOT, z: 1.3, rb: 5.9, k: 0.07 }), K(0.6, 3.6, 5.4, { z: 0.6, rb: 4.7, e: 2.3, steps: 1 }),
  K(1.4, 3.2, 3.7, { z: 0.1, rb: 3.55, e: 2.1, steps: 1 }), K(2.0, 2.7, 2.9),
], { n: 20, cap1: 1.2 });
// The toe: flat underneath, domed on top, turned out a little.
const TOE = { x: 1.4, z: 14.4 };
const toe = solid([
  K(-3.6, 5.6, 6.8, { ...TOE, rb: 6.4, e: 2.2, hard: true, steps: 1 }), K(-2.5, 6.2, 7.5, { ...TOE, rb: 7.0, e: 2.2 }),
  K(-0.8, 6.3, 7.6, { ...TOE, rb: 7.1, e: 2.1 }), K(0.9, 5.6, 6.8, { ...TOE, z: 14.2, rb: 6.4 }), K(2.0, 4.0, 5.0, { ...TOE, z: 14.0, rb: 4.6 }),
], { n: 24, cap1: 1.0 });
// One sole under both, standing a step out all round.
const SOLE = K(0, 6.2, 14.9, { x: 1.0, z: 7.4, rb: 13.4, e: 2.3, k: 0.16 });
const sole = slabUnder(outline(SOLE, 48, () => true), -5, -3.4);
// A fat bow on the instep.
const bowLoop = (s) => sweep([[0.3, 0.5, 5.6], [1.9 * s, 1.3, 5.5], [3.0 * s, 0.6, 5.0]], [[1.0, 0.75], [1.3, 0.8], [1.0, 0.7]], { side: [0, 1, 0], n: 10 });
const bow = [bowLoop(1), bowLoop(-1), put(blob(1.0, 0.9, 0.9, 10, 3), [0.3, 0.7, 5.8])];
const SHOES = {
  name: 'Clown shoes',
  clear: [['footL', [0.6, -1.5, 0], [1.4, -1.2, 16], 4.6], ['footR', [-0.6, -1.5, 0], [-1.4, -1.2, 16], 4.6]],
  parts: [
    ...both('foot', 'shoes', upper), ...both('foot', 'shoes', toe), ...both('foot', 'shoes:accent', sole),
    ...bow.flatMap((g) => both('foot', 'shoes:accent', g)),
  ],
};

// =================================================================================================
// ruff: lobes radiating from the neck, lying on whatever is worn on the shoulders
// =================================================================================================
const NECK = PERSON.find((p) => p.bone === 'chest').geo;
const LOBES = 22, CENTRE = [0, 15.2, -0.3];
/** The head's parts that sweep over the shoulders as it turns, in chest space, for every way it may turn. */
const sweptHead = memo((hair, hat) => {
  const hidden = new Set(hat ? hat.hides ?? ['crown'] : []);
  const solids = [...PERSON.filter((p) => p.bone === 'head' && !p.eye).map((p) => p.geo),
    ...partsOf(hair, {}).filter((p) => p.bone === 'head' && !hidden.has(p.zone ?? hair.zone) && p.geo).map((p) => p.geo),
    ...partsOf(hat, {}).filter((p) => p.bone === 'head' && p.geo).map((p) => p.geo)];
  // Lowest point the head reaches over each cell of the shoulders.
  const CELL = 0.6, low = new Map();
  const turns = [];
  for (let nod = -10; nod <= 20; nod += 5) for (const roll of [-24, -12, 0, 12, 24]) for (const yaw of [-40, -20, 0, 20, 40]) turns.push([nod, yaw, roll]);
  for (const g of solids) for (let i = 0; i < g.pos.length; i += 3) {
    const v = [g.pos[i], g.pos[i + 1], g.pos[i + 2]];
    if (v[1] > 9) continue; // the top of the head never comes down to the shoulders
    for (const t of turns) {
      const [x, y, z] = turnPoint(v, t), k = Math.round(x / CELL) * 1000 + Math.round(z / CELL), Y = y + 18;
      if (!(low.get(k) <= Y)) low.set(k, Y);
    }
  }
  return (x, z, r = 1.2) => {
    let m = 99;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const cx = Math.round(x / CELL) + i, cz = Math.round(z / CELL) + j;
      if (hypot(cx * CELL - x, cz * CELL - z) <= r) m = min(m, low.get(cx * 1000 + cz) ?? 99);
    }
    return m;
  };
});

/** The ruff for this top (and gear lying over the shoulders), kept below the head however it turns. */
const ruffFor = memo((top, extra, hair, hat) => {
  const worn = { top, extra, hair, hat };
  const under = [NECK, ...partsOf(top, worn).filter((p) => p.bone === 'chest' && p.geo).map((p) => p.geo),
    ...partsOf(extra, worn).filter((p) => p.bone === 'chest' && p.geo).map((p) => p.geo)];
  const head = sweptHead(hair, hat), lobes = [];
  for (let k = 0; k < LOBES; k++) {
    const f = (k / LOBES) * TAU, dx = sin(f), dz = cos(f), up = k % 2 ? 0.35 : -0.15;
    // Walk down from the neck: rays from outside towards the centre, ever lower, give the outside of what is worn.
    const reach = 6.0 + 1.0 * dz * dz; // longer to the front and back than over the shoulders, clear of a raised arm
    const raw = [];
    for (let el = 75; el >= -20; el -= 1.5) {
      const e = el * D, d = [dx * cos(e), sin(e), dz * cos(e)], o = CENTRE.map((c, i) => c + d[i] * 30);
      const hit = cast(under, o, d.map((v) => -v));
      if (!hit || hit.at[1] > 20.2 - 0.6 * dz) continue; // start at the foot of the neck
      if (!raw.length || dist(raw.at(-1).at, hit.at) > 0.15) raw.push({ at: hit.at, n: hit.normal });
    }
    if (raw.length < 4) continue;
    // Even steps along it, smoothed, so the lobe runs clean over a collar's edge.
    const cum = [0];
    for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + dist(raw[i - 1].at, raw[i].at));
    const total = min(reach, cum.at(-1)), steps = Math.max(3, Math.round(total / 0.8)), path = [];
    for (let s = 0; s <= steps; s++) {
      const L = (s / steps) * total; let i = 0;
      while (i < cum.length - 2 && cum[i + 1] < L) i++;
      const f = (L - cum[i]) / (cum[i + 1] - cum[i] || 1), mix = (a, b) => a.map((v, j) => v + (b[j] - v) * f);
      path.push({ at: mix(raw[i].at, raw[i + 1].at), n: mix(raw[i].n, raw[i + 1].n) });
    }
    for (let pass = 0; pass < 3; pass++) for (const key of ['at', 'n']) {
      const was = path.map((p) => p[key]);
      for (let i = 1; i < path.length - 1; i++) path[i][key] = was[i].map((v, j) => 0.25 * was[i - 1][j] + 0.5 * v + 0.25 * was[i + 1][j]);
    }
    for (const p of path) { const l = hypot(...p.n); p.n = p.n.map((v) => v / l); }
    const pts = [], sizes = [];
    for (const [i, { at, n }] of path.entries()) {
      const t = i / (path.length - 1), w = 1.3 + 0.95 * t;
      // Keep the top of the lobe below the lowest the chin or the back of the head comes, but let it stand as high as
      // a collar would there anyway: the garment under it meets the head just as soon.
      const want = 1.55 * (0.85 + 0.3 * t) + up * t, top = at[1] + 2 * want - 0.85, roof = max(head(at[0], at[2]) - 0.3, at[1] + 1.5);
      const h = top > roof ? max(1.05, (roof - at[1] + 0.85) / 2) : want;
      pts.push(at.map((v, j) => v + n[j] * (h - 0.85))); sizes.push([w, h]);
    }
    if (pts.length < 3) continue;
    const g = sweep(pts, sizes, { side: [dz, 0, -dx], n: 10 });
    lobes.push(g);
  }
  return lobes;
});

// =================================================================================================
// tufts: puffs over the ears, standing out of whatever hair is worn; left off where a hat comes down over them
// =================================================================================================
const TUFT_ROOT = [5.0, 10.8, -2.8];
const PUFFS = [
  [[0, 0.3, 0], [2.8, 1.6, 0.4], [4.4, 2.6, 1.0]],
  [[0, 0, -0.4], [3.2, 0.1, -0.9], [4.9, 0.4, -1.5]],
  [[0, -0.6, -0.2], [2.8, -1.6, -0.1], [4.2, -2.4, 0.5]],
  [[0, 0.2, -0.8], [2.6, 1.1, -2.4], [3.8, 1.9, -3.4]],
  [[0, -0.5, -1.0], [2.6, -1.2, -2.8], [3.7, -1.6, -3.9]],
];
const tuftsFor = memo((hair, hat) => {
  const hidden = new Set(hat ? hat.hides ?? ['crown'] : []);
  const hairs = partsOf(hair, {}).filter((p) => p.bone === 'head' && p.geo && !hidden.has(p.zone ?? hair.zone)).map((p) => p.geo);
  const hats = partsOf(hat, {}).filter((p) => p.bone === 'head' && p.geo).map((p) => p.geo);
  const skull = PERSON.filter((p) => p.bone === 'head' && !p.zone && !p.eye).map((p) => p.geo);
  // Where does the outside of the head lie, over the ear? A hat there hides the tufts.
  const o = [20, TUFT_ROOT[1], TUFT_ROOT[2]], hit = cast([...skull, ...hairs, ...hats], o, [-1, 0, 0]);
  if (!hit || hit.i >= skull.length + hairs.length) return [];
  const root = [hit.at[0] - 1.0, TUFT_ROOT[1], TUFT_ROOT[2]], out = [];
  for (const path of PUFFS) {
    const pts = path.map((p) => p.map((v, i) => v + root[i]));
    if (hats.length && pts.some((p) => near(hats, p, 2.6))) continue;
    out.push(sweep(pts, [[1.8, 1.7], [1.95, 1.8], [1.45, 1.4]], { side: [0, 1, 0], n: 12 }));
  }
  return out;
});

// =================================================================================================
// pom-poms down the front, on the outside of the top, wherever no strap or ruff is in the way
// =================================================================================================
const POMS = [[12.4, 'red'], [8.4, 'yellow'], [4.4, 'blue']], POM_R = 1.55;
const pomsFor = memo((top, extra) => {
  const worn = { top, extra };
  const tops = partsOf(top, worn).filter((p) => p.bone === 'chest' && p.geo).map((p) => p.geo);
  const gear = partsOf(extra, worn).filter((p) => p.bone === 'chest' && p.geo).map((p) => p.geo);
  const out = [];
  for (const [y, color] of POMS) {
    const hit = cast(tops, [0, y, 30], [0, 0, -1]);
    if (!hit) continue;
    const at = [0, y, hit.at[2] + POM_R * 0.45];
    if (gear.length && near(gear, at, POM_R + 2.4)) continue;
    out.push({ at, color });
  }
  return out;
});
const pom = blob(POM_R, POM_R, POM_R, 12, 4);

export const CLOWN = {
  name: 'CLOWN MODE',
  replace: { shoes: SHOES },
  clear: [
    ['head', [0, NOSE.at[1], NOSE.at[2]], [0, NOSE.at[1], NOSE.at[2] + 0.5], NOSE.r + 0.3], // the nose
    ['head', [6, 10.8, -3], [9.5, 10.8, -3.3], 2.8], ['head', [-6, 10.8, -3], [-9.5, 10.8, -3.3], 2.8], // the tufts
    ['chest', [-5, 17.6, 4.8], [5, 17.6, 4.8], 2.4], // the front of the ruff
    ['chest', [0, 4.4, 7.6], [0, 12.4, 7.6], 2.2], // the pom-poms
  ],
  parts: (opts, worn) => [
    P('head', 'red', nose),
    ...ruffFor(worn.top, worn.extra, worn.hair, worn.hat).map((g) => P('chest', 'white', g)),
    ...tuftsFor(worn.hair, worn.hat).flatMap((g) => [P('head', 'orange', g), P('head', 'orange', mirror(g))]),
    ...pomsFor(worn.top, worn.extra).map(({ at, color }) => P('chest', color, put(pom, at))),
  ],
};
