// Monsters and machines: zombie, robot, astronaut, skeleton and werewolf. Modes made with mode-kit.js; what each field does is at the top of modes.js.
import { CM, FOAM, RAD, bands, blowUp, both, crate, crisp, curve, dome, drum, egg, horn, joints, lerp, lock, loft, on, onFeet, onHead, pad, patch, rope, snout, stack, surface, trunk, twice } from './mode-kit.js';
import { stumps } from './limbs.js';
import { skull } from './patches.js';

const DARK = '#2b2f35', BONE = '#efe6cf', MEAT = '#a3282c';
const CUTOFFS = { bare: 'bottom', top: 7, leg: 1.42, ease: 1.3, hang: 0.5, legHang: 0.6, flare: 1.4, drop: 0.8, ragged: 3 };

// --- robot ------------------------------------------------------------------------------------------------------------------------------
/** Made of plates: every edge of a box and every rim stays sharp. What is round needs enough sides, or those show too. */
const plated = (shape) => crisp(shape, 30), box = (o, half, cut) => plated(crate(o, half, cut)), dial = (o, d, n, rings) => plated(drum(o, d, n, rings)), soft = (shape) => crisp(shape, 180);
const STEEL = '#8fa3ad', IRON = '#5b6b75', GLOW = '#59e0d2', AMBER = '#f2a93b', RED = '#d8432f';
/** How far forward a nose reaches, in the terms of onHead: what covers a face has to go past it. */
const noseOf = (b, cast) => { const { eye, k, wide, c } = skull(b); return Math.max(...[-2.6, -3.8, -5].map((y) => ((cast([0, eye + y * k * CM, 100], [0, 0, -1])?.[2] ?? -99) - c[2]) / (wide * CM))); };
/** Shapes for a head whose front comes forward `far` times as much. */
const forward = (shapes, far) => shapes.map((x) => ({ ...x, pts: x.pts.map(([x, y, z]) => [x, y, z > 0 ? z * far : z]) }));
const robotHead = (b, g, { cast }) => onHead(b, forward([
  box([0, 1, 0.6], [11.4, 13.4, 12.6], 1.8), box([0, 2.8, 12.6], [9.2, 5.6, 2], 1.2), ...twice((s) => dial([s * 4.3, 3, 13.4], [0, 0, 1], 18, [[0, s > 0 ? 3.4 : 2.7], [2.2, s > 0 ? 3.2 : 2.5], [2.6, 2]])),
  ...[-4.8, -1.6, 1.6, 4.8].map((x) => box([x, -7.4, 13], [1.1, 2.4, 1.5], 0.5)), ...both(dial([10.6, 1.4, 0.4], [1, 0, 0], 18, [[0, 4.4], [2, 4.4], [2.6, 3.4], [4.6, 1.8]])),
  rope([[0, 12, 0], [0.4, 19, 0], [-0.4, 25, 0]], 2.2, 10), egg([-0.4, 26.4, 0], [3.2, 3.2, 3.2]),
], Math.max(1, (noseOf(b, cast) + 0.8) / 13.2)));
function robotBody(b, g, { cast }) {
  const T = trunk(b), c = T.bulk(20, 46), h = T.bulk(-6, 10), S = surface(b, T, cast), out = (deg) => [6, 8, 10, 12, 14].map((y) => S.round(deg, y, 0.8)), v = [0, 90, 180].map((deg) => Math.max(...out(deg).map((p) => Math.abs(p[deg === 90 ? 0 : 2])))), w = Math.min(c.half + 0.6, 19);
  const full = Math.max(1, ...[30, 45, 60, 120, 135, 150].flatMap((deg) => out(deg).map(([x, , z]) => Math.hypot(x / v[1], z / (z > 0 ? v[0] : v[2]))))); v.forEach((x, i) => { v[i] = x * full; });      // an oval round what is worn there, which is squarer than one
  // both boxes are deeper than the waist between them
  const deep = (o, by) => { const front = Math.max(o.front + by, v[0] * 1.06 + 1.2), back = Math.max(o.back + by, v[2] * 1.06 + 1.2); return [(front + back) / 2, (front - back) / 2]; }, [d, m] = deep(c, 2), [dh, mh] = deep(h, 2.4), z = m + d;
  const chest = { spine_02: 0.5, spine_03: 0.5 }, at = [7, 34], tin = stack([[2, 0.98], [8.4, 0.98], [8.8, 1.06], [12.4, 1.06], [12.8, 0.98], [19, 0.98]].map(([y, k]) => [y, v[1] * k, v[0] * k, v[2] * k]), 28);      // the waist: a tin with a band round it, wide enough to hold the wearer
  return [
    ...T.put([box([0, 31, m], [w, 16.4, d], 2.2), box([-6.4, 34.6, z - 2], [6.6, 5.4, 3.6], 0.9), dial([at[0], at[1], z - 5], [0, 0, 1], 24, [[0, 6], [6, 6], [6.6, 5.2]]), rope([[at[0] + 1.6, at[1] - 1.6, z + 1.4], [at[0] - 3.2, at[1] + 3.2, z + 1.8]], [1.3, 0.9], 8, { ends: true }),
      ...[-10, -5, 0, 5, 10].map((x) => dial([x, 22.4, z - 5], [0, 0, 1], 16, [[0, 1.9], [6.2, 1.9], [6.8, 1.2]]))], chest, { lump: FOAM, least: 6 }),
    ...T.put([box([0, -1, mh], [Math.max(h.half + 1.4, v[1] * 1.06 + 1), 8, dh], 2)], 'pelvis', { lump: FOAM + 10, least: 6 }), ...T.bend([plated(tin)], { lump: FOAM + 11 }),
    ...T.put([dial([0, 45, -2.6], [0, 1, 0], 20, [[0, 9.4], [4, 9], [5, 8], [9, 7.6]])], { spine_03: 0.6, neck_01: 0.4 }, { lump: FOAM + 12 }),
  ];
}
/** Balls on the joints, as large as it takes to stand out of the sleeves. */
const robotJoints = (b, g, { cast }) => [['uptwist_', 'upperarm_', 7], ['upperarm_', 'lowerarm_', 6], ['thigh_', 'calf_', 7.4]].flatMap(([upper, lower, least]) => {
  const o = b.head[lower + 'l'].toArray(), wide = [1, -1].map((s) => { const p = cast(o, [0, 0, s]); return p ? Math.abs(p[2] - o[2]) / CM : 0; }), r = Math.max(least, (wide[0] + wide[1]) / 2 + 0.6);
  return joints(upper, lower, r)(b).map((x, i) => (lower === 'upperarm_' ? { ...x, w: on(b, { ['upperarm_' + 'lr'[i]]: 0.6, spine_03: 0.4 }) } : x));
}).map((x, i) => ({ ...x, lump: FOAM + 14 + i, least: 3 }));
const boxFeet = onFeet(() => [plated(loft([[-26, 7.4, 8], [-24.6, 8.4, 9.4], [-4, 9.2, 9.4], [3, 9.2, 7], [4.6, 8.2, 5.6]].map(([u, r, h]) => [[u, 0, -r], [u, 0, r], [u, h - 1.6, r], [u, h, r - 1.6], [u, h, 1.6 - r], [u, h - 1.6, -r]])))]);

// --- astronaut --------------------------------------------------------------------------------------------------------------------------
const SPACE = '#f1f0ea', GREY = '#8d979d', ORANGE = '#e8672c';
const helmet = (b) => onHead(b, [
  dome([[-13.4, 12, 11.6, 12], [-9, 15.4, 15, 14.8], [-2, 17.4, 16.8, 16.4], [5, 17.2, 16.6, 16], [11, 14.4, 13.8, 13.4], [15.6, 8.4, 8, 8], [17, 3, 3, 3]]),
  loft([[13, 1], [15.4, 1], [18.6, 0.86], [20.2, 0.5]].map(([z, k]) => Array.from({ length: 14 }, (_, i) => { const a = ((i + 0.5) / 14) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); return [c * 12.8 * k, 1.4 + s * 10.2 * k, z - (c * 12.8 * k) ** 2 * 0.036 - (s * 10.2 * k) ** 2 * 0.022]; }))),      // the visor
  drum([0, -15.6, -0.6], [0, 1, 0], 14, [[0, 12.4], [1, 13.6], [3.4, 13.6], [4.4, 12]]), ...both(drum([14.6, 1, 0], [1, 0, 0], 8, [[0, 4.6], [3, 4.4], [3.8, 3]])),
]);
const CHEST = { spine_02: 0.35, spine_03: 0.65 };
function lifePack(b) {
  const T = trunk(b), z = -T.bulk(20, 44).back;
  return T.put([crate([0, 29, z - 7], [15.6, 19, 9], 2.6), crate([0, 50, z - 7], [11, 3.6, 7], 1.8), ...both(drum([9.4, 12, z - 15.4], [0, 1, 0], 9, [[0, 3], [1.4, 4.4], [20, 4.4], [22, 2.6]]))], CHEST);
}
function chestPanel(b) {
  const T = trunk(b), f = T.bulk(20, 44).front + 2.6;
  return T.put([crate([0, 30, f], [9.4, 6.4, 3], 1.2), drum([-4.4, 31.6, f + 2], [0, 0, 1], 9, [[0, 2.7], [2.2, 2.6], [2.6, 2]]), ...[[2.6, 32.8], [6.4, 32.8], [2.6, 28], [6.4, 28]].map(([x, y]) => crate([x, y, f + 3], [1.4, 1.5, 1.4], 0.5))], CHEST, { lump: FOAM, least: 2 });
}
const moonFeet = onFeet(() => [pad([[-27, 6, 10], [-25, 8.4, 13], [-12, 9.6, 14.4], [-2, 10.4, 12.4], [5, 9.8, 10], [8, 7.4, 7]]), loft([[-28, 7], [-25.4, 9.6], [-2, 11.6], [6.4, 10.8], [9.6, 7.6]].map(([u, r]) => [[u, 0, -r], [u, 0, r], [u, 3, r], [u, 3, -r]]))]);

// --- skeleton ---------------------------------------------------------------------------------------------------------------------------
/** The skull, its own shape all the way: [up, front, side, back], with hollows for eyes and nose, a brow, cheekbones and temples. It is larger than the head inside, or the hollows would lay the face bare. */
const SKULL = [[-7.6, 11.4, 5.8, 3.4], [-6.8, 12.4, 6.4, 4.4], [-5.4, 12.8, 7, 5.6], [-3.8, 13, 8.4, 7.4], [-2.2, 13, 9.4, 8.8], [0, 13, 9.5, 9.8], [2.4, 13.2, 9.4, 10.4], [4.6, 13.5, 9.6, 10.7], [7.4, 12.8, 9.6, 10.4], [10, 10.8, 8.5, 9.2], [12, 7.9, 6.7, 7.1], [13.3, 4.6, 4, 4.2], [13.8, 1.6, 1.4, 1.5]], BIG = 1.18, SOCKET = [4.5, 1.2];
const skullShell = () => {
  const rows = [-7.6, -7.2, -6.4, -5.4, -4.5, -3.6, -2.7, -1.8, -0.8, 0.2, 1.2, 2.2, 3.2, 4.2, 5.2, 6.6, 8.2, 9.8, 11.2, 12.4, 13.3, 13.8], dirs = [...Array.from({ length: 23 }, (_, i) => (i - 11) * 6), ...Array.from({ length: 13 }, (_, i) => 81 + i * 16.5)], step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, hump = (u, v) => Math.exp(-(u * u + v * v));
  return soft(loft(rows.map((y) => {
    let i = 0; while (i < SKULL.length - 2 && y > SKULL[i + 1][0]) i++; const t = (y - SKULL[i][0]) / (SKULL[i + 1][0] - SKULL[i][0]), [front, side, back] = [1, 2, 3].map((q) => lerp(SKULL[i][q], SKULL[i + 1][q], t));
    return dirs.map((d) => {
      const s = Math.sin(d * RAD), c = Math.cos(d * RAD), r = 1 / Math.hypot(s / side, c / (c > 0 ? front : back)), x = Math.abs(s * r), face = c > 0 ? 1 : 0;
      const eye = Math.hypot((x - SOCKET[0]) / 3.3, (y - SOCKET[1] + (x - SOCKET[0]) * 0.14) / 3.1), nose = Math.hypot(x / lerp(2.1, 0.9, step(-5.6, -1.4, y)), (y + 3.5) / 2.3);
      return [s, c].map((v) => v * (r + face * (-2.9 * (1 - step(0.5, 1.15, eye)) - 1.5 * (1 - step(0.45, 1.2, nose)) + 0.7 * hump((x - 4.6) / 3, (y - 4.9) / 1.2) + 1 * hump((x - 7.6) / 2, (y + 2.4) / 1.4)) - 0.7 * hump((Math.abs(d) - 74) / 16, (y - 3.4) / 3))).reduce((p, v, q) => (q ? [p[0], y, v] : [v]), []);
    });
  })));
};
/** Points on the curve of the jaws, `r` in front and as far to the sides as teeth go. */
const jawAt = (d, r, y) => [Math.sin(d * RAD) * r * 0.62, y, 4.4 + Math.cos(d * RAD) * (r - 4.4)];
const skullHead = (b, g, { cast }) => {
  // a nose that sticks out further than the hollow for it is deep: the front of the skull comes forward
  const far = Math.max(1, (noseOf(b, cast) / BIG + 0.4) / 11.8), shapes = [
    skullShell(), soft(rope(curve([[-7.4, -3.6, 1.4], [-7.6, -7.4, 2], [-6.6, -10.4, 4.6], [-4.4, -11.5, 9.4], [0, -11.8, 11.6], [4.4, -11.5, 9.4], [6.6, -10.4, 4.6], [7.6, -7.4, 2], [7.4, -3.6, 1.4]], 2), [2.05, 1.95], 10, { ends: true, up: [0, 0.8, 0.6] })),
    ...twice((s) => egg([s * SOCKET[0], SOCKET[1], 8.3], [2.7, 2.6, 1.5])), egg([0, -3.7, 11], [1.4, 1.7, 0.7], 8),
    soft(loft([-80, -56, -28, 0, 28, 56, 80].map((d) => [[-10.6, 7], [-10.6, 11.2], [-6.6, 11.2], [-6.6, 7]].map(([y, r]) => jawAt(d, r, y))))),
    ...[[-7.7, 1.25], [-9.8, 1.05]].flatMap(([y, h]) => [-62, -37, -12.5, 12.5, 37, 62].map((d) => { const p = jawAt(d, 11.5, y); return soft(crate(p, [1.02, h, 0.95], 0.35)); })),
  ];
  return blowUp(b, onHead(b, forward(shapes, far)), BIG);
};
/** Ribs that lie on the body: from the spine out and down, round the side and up again to the breastbone. */
const cage = (b, g, { cast }) => {
  const T = trunk(b), S = surface(b, T, cast), way = [[173, 2.6], [150, 3], [120, 1.6], [92, 0], [66, -1.6], [42, -2.4], [22, -1.4], [8, 0.4]];
  const ribs = [[18.6, 0.8], [24, 0.95], [29.4, 1], [34.8, 1], [40, 0.8]].flatMap(([y, k]) => [1, -1].map((s) => rope(way.map(([d, h]) => S.round(d * s, y + h * k, 0.4)), way.map((_, i) => [1.5, 1.75 - i * 0.03]), 8, { ends: true, up: [0, 1, 0] })));
  const bone = (list) => rope(list.map((p) => p.slice(0, 3)), list.map((p) => p[3]), 10, { ends: true, up: [0, 0, 1] });
  const breast = bone([[17, [1.2, 1.2]], [21, [1.7, 1.4]], [27, [1.9, 1.5]], [33, [2, 1.5]], [38, [2.3, 1.6]], [42, [2.6, 1.6]]].map(([y, r]) => [0, y, S.front(0, y)[2] + 0.5, r]));
  const back = Array.from({ length: 23 }, (_, i) => { const y = 2 + i * 2, p = S.round(180, y, 0.3); return [0, y, p[2], i % 2 ? [2.7, 2.2] : [1.9, 1.7]]; });
  return T.bend([...ribs, breast, bone(back)]).map((x, i) => ({ ...x, lump: FOAM + i, least: 1.5 }));
};
/** The pelvis: a dished blade on either hip that runs down to the front, where the two meet, and the tail of the spine between them behind. */
const hipBone = (b, g, { cast }) => {
  const T = trunk(b), S = surface(b, T, cast), line = curve([[158, 4.6], [142, 8.4], [114, 10], [84, 9.4], [58, 6.4], [40, 2.6], [22, -2], [6, -3.6], [6, -6], [24, -6.2], [48, -3.4], [80, -1], [116, -0.4], [146, 0.6]], 2, true);
  const rise = (d, y) => Math.max(Math.min(1, (60 - d) / 25), lerp(0.25, 1.1, Math.min(1, Math.max(0, (y + 1) / 8))));      // proud along the crest and in front, flush with the thigh below
  const wing = (s) => patch((d, y, out) => S.round(d * s, y, out > 0 ? out * rise(d, y) : out), line, [88, 4.4], [[1, 0.2], [0.98, 1.3], [0.93, 1.9], [0.84, 1.9], [0.7, 1.4], [0.5, 1.1], [0.25, 1], [0.06, 1]], 3);
  const low = [8, 4.6, 1, -2.4, -5.4].map((y, i) => [...S.round(180, y, 0.4).slice(0, 3), [[2.6, 1.8], [3.8, 2], [3.4, 2], [2.4, 1.7], [1.3, 1.3]][i]]);
  return T.put([wing(1), wing(-1), egg([0, -4.8, S.front(0, -4.8)[2] + 0.2], [3, 2.2, 1.9]), rope(low.map((p) => p.slice(0, 3)), low.map((p) => p[3]), 10, { ends: true, up: [0, 0, 1] })], 'pelvis', { lump: FOAM + 12, least: 1.5 });
};

// --- werewolf ---------------------------------------------------------------------------------------------------------------------------
const FUR = '#7b5436', BELLY = '#b98d5e';
const wolfHead = (b) => onHead(b, [
  dome([[-11, 7, 8.4, 7.4], [-7, 11.4, 11.6, 10], [-1, 12.6, 11.4, 11.4], [5, 12.4, 10.6, 11], [10, 9.8, 8.6, 9.2], [13.8, 4, 3.6, 4]]), soft(snout([[7, -2.4, 6.8, 5.2], [12.6, -2.6, 5.4, 4.2], [17.6, -2.8, 4.3, 3.4], [21, -2.6, 3.4, 2.8], [22.8, -2.4, 1.8, 1.6]], 12)), egg([0, -0.2, 21.8], [2.4, 1.9, 1.8], 8),
  soft(snout([[6, -8.8, 5.6, 3.1], [12, -9.5, 4.5, 2.5], [16.6, -9.7, 3.5, 2.1], [19, -9.6, 2.4, 1.6], [20, -9.5, 1.2, 0.9]], 12)), soft(snout([[6, -6.4, 5, 2.8], [13.4, -6.7, 3.9, 2.6], [15.8, -6.8, 2.6, 1.8]], 12)),
  ...twice((s) => horn([s * 3.2, -4, 18], [s * 3.5, -9.4, 18.8], [1.4, 1.2], { up: [s, 0, 0.4] })), ...twice((s) => horn([s * 4.3, -4.2, 13], [s * 4.8, -8.6, 13.2], [1.4, 1.1], { up: [s, 0, 0] })), ...twice((s) => horn([s * 2.9, -9, 15.6], [s * 3.4, -5.2, 16.2], [1.2, 1.1], { up: [s, 0, 0.3] })),
  ...both(horn([6, 7.4, -0.8], [9.8, 21.4, -1.2], [4.7, 2.8], { n: 10, up: [0.25, 0, 1], bend: [0.5, 0, 0] })), ...twice((s) => egg([s * 4.2, 2.8, 10.9], [2.3, 2, 1.9], 8)), ...twice((s) => egg([s * 4, 2.8, 12.5], [0.9, 1.3, 0.8], 6)), ...both(rope([[1.8, 4.4, 12.6], [4.4, 5.9, 11.8], [6.8, 6.7, 9.6], [8, 6.8, 7.8]], [1.3, 1.7, 1.5, 1.1], 8, { ends: true })),
]);
/** Shaggy locks round the neck and over the shoulders, their tips turned out. */
const mane = (b) => onHead(b, [35, 65, 95, 125, 155, 180, -155, -125, -95, -65, -35].map((d, i) => { const s = Math.sin(d * RAD), c = Math.cos(d * RAD), l = i % 2 ? 1 : 1.12; return lock([[8, 0.6], [11, -3.6], [12.6, -8.4], [13.4 * l, -12.6 * l], [15.6 * l, -16 * l]].map(([r, y]) => [s * r, y, c * r * 0.92 - 1]), 4.7, 2.9, [s, 0, c]); })).map((x, i) => ({ ...x, lump: FOAM + i, least: 2 }));
const wolfTail = (b) => { const T = trunk(b), z = -T.bulk(-4, 6).back; return T.put([rope(curve([[0, 4, z + 4], [0, 1, z - 5], [2, -8, z - 13], [4, -19, z - 17], [5, -28, z - 17.4]], 2), [3.6, 3.9, 4.4, 5.3, 6.1, 6.4, 6, 4.4, 2.2], 12, { ends: true })], 'pelvis', { lump: FOAM + 14, least: 3 }); };
/** Tufts on the chest, the upper ones over the lower ones, each growing out of it. */
const chestFur = (b, g, { cast }) => { const T = trunk(b), S = surface(b, T, cast); return T.put([[0, 27.4, 3.5], [-3, 31.4, 3.7], [3, 31.4, 3.7], [-6.2, 35.4, 3.7], [6.2, 35.4, 3.7], [0, 36.6, 4.4]].map(([x, y, r]) => lock([[3.4, -3.2], [0.8, -1.1], [-2.6, 0.5], [-6.2, 1.2], [-9.4, 1.5]].map(([h, out], i) => S.front(x * (1 + i * 0.03), y + h, out)), r, 1.9, [0, 0, 1])), { spine_02: 0.4, spine_03: 0.6 }, { lump: FOAM + 15, least: 1 }); };
const wolfFeet = onFeet(() => [soft(pad([[-13, 5, 7], [-12, 6.2, 9], [-7, 7.9, 10.7], [0, 8.8, 9.4], [5, 8, 7.2], [7, 5, 4.6]])), ...[-5.4, 0, 5.4].map((v) => egg([5.4, 3.4, v], [4.6, 3.6, 3.2], 8)), ...[-5.4, 0, 5.4].map((v) => horn([7.4, 3.6, v], [15, 1.6, v * 1.1], 2.2, { bend: [0, 0.9, 0] }))]);

const PUFF = { neck: true, sleeve: 1.92, leg: 1.8, ease: 3.8, hang: 0.8, legHang: 0.8, flare: 0.8, drop: 3 }, BONES = (a, b, c, d) => [[0, a], [0.22, b], [0.74, c], [1, d]];
export const MONSTERS = { stump: stumps, robotHead, robotBody, robotJoints, boxFeet, steelCuffs: bands([[-3, 5.4], [-2, 6.6], [2, 6.6], [3, 5.4]], 2.4), helmet, lifePack, chestPanel, moonFeet, gloveRings: bands([[-2.4, 6], [-1.8, 7.2], [1.4, 7.2], [2, 6]], 2.6), skullHead, cage, hipBone, wolfHead, mane, wolfTail, chestFur, wolfFeet };
export const MONSTER_MODES = {
  zombie: { label: 'Zombie', slot: 'mode', limbs: { arm_l: 'half' }, ragged: 3, skin: '#86a65c', pose: 'shamble',
    parts: { stump: { solid: 'stump' }, shirt: { bare: 'top', neck: true, bottom: -1, sleeve: 0.62, ease: 1.4, hang: 0.7, flare: 1.4, ragged: 3 }, pants: CUTOFFS },
    colours: { stump: [MEAT, BONE, BONE, BONE, BONE], shirt: '#8b8577', pants: '#4f5a68' } },
  robot: { label: 'Robot', slot: 'mode', hides: ['hair', 'beard', 'over', 'top', 'back', 'bottom', 'feet', 'eyes'], hat: { size: 1.16, up: 2.6 }, hands: { long: 1.12, wide: 1.4, thick: 1.6, tip: 1.05, wrist: 1 }, skin: STEEL, pose: 'robot', cries: ['BEEP BOOP!', 'DOES NOT COMPUTE.', 'I AM NOT A TOASTER.', 'ERROR 404: HAT.', 'BZZT!'], sound: 'beep', boop: ['body', 2],
    parts: { head: { solid: 'robotHead' }, body: { solid: 'robotBody' }, joints: { solid: 'robotJoints' }, cuffs: { solid: 'steelCuffs' }, paws: { solid: 'boxFeet' }, limbs: { neck: true, sleeve: 1.96, leg: 1.96, ease: 1.6, hang: 0.4, legHang: 0.7, flare: 0.6, drop: 1 }, feet: { patch: 'shoe', top: 11, ease: 2, toe: 1.6, upper: [[0, 8.6], [0.3, 8.4], [0.54, 7], [0.72, 5.6], [1, 4.6]], vamp: [6, 6.6, 8.8, 9.2], spring: 0, arch: 0.4, sole: 2.4, welt: 0.4 } },
    colours: { head: [STEEL, DARK, GLOW, GLOW, IRON, IRON, IRON, IRON, AMBER, AMBER, IRON, RED], body: [STEEL, DARK, '#f4f1e6', RED, RED, AMBER, GLOW, AMBER, RED, STEEL, IRON, IRON], joints: IRON, cuffs: IRON, paws: IRON, limbs: '#a9bac2', hands: IRON, feet: IRON, 'feet.sole': DARK } },
  astronaut: { label: 'Astronaut', slot: 'mode', hides: ['head', 'eyes', 'hair', 'beard', 'over', 'top', 'back', 'bottom', 'feet'], hands: { long: 1.15, wide: 1.45, thick: 1.6, tip: 1.2, wrist: 1 }, skin: SPACE, pose: 'wave', cries: ['One small step…', 'Houston?', 'To infinity!', 'No Wi-Fi up here.', 'Is it lunch yet?'], sound: 'radio', boop: ['helmet', 1],
    parts: { helmet: { solid: 'helmet' }, pack: { solid: 'lifePack' }, panel: { solid: 'chestPanel' }, rings: { solid: 'gloveRings' }, paws: { solid: 'moonFeet' }, suit: PUFF, feet: { patch: 'shoe', tall: true, top: 23, ease: 4, toe: 3, upper: [[0, 9], [0.3, 8.8], [0.54, 8], [0.72, 7], [1, 6]], vamp: [8, 8.8, 11.4, 12], shaft: [[15, 4]], spring: 0, arch: 0.6, sole: 3, welt: 0.8 } },
    colours: { helmet: [SPACE, '#e9b13a', ORANGE, GREY, GREY], pack: [SPACE, GREY, ORANGE, ORANGE], panel: [GREY, RED, GLOW, AMBER, RED, SPACE], rings: ORANGE, paws: [SPACE, GREY], suit: SPACE, hands: GREY, feet: SPACE, 'feet.sole': GREY } },
  skeleton: { label: 'Skeleton', slot: 'mode', hides: ['hair', 'beard'], hat: { size: 1.2, up: 1.4 }, skin: BONE, frame: { waist: 0.70, hips: 0.84, shoulders: 0.94, chest: 0.86, girth: { upperarm_: BONES(0.62, 0.56, 0.6, 0.98), lowerarm_: BONES(0.92, 0.66, 0.72, 0.94), thigh_: BONES(0.6, 0.48, 0.5, 0.86), calf_: BONES(0.84, 0.56, 0.7, 0.94) } }, pose: 'disco', cries: ['Rattle rattle!', 'I need a sandwich.', 'No guts, no glory!', 'Spooky, scary!', 'Humerus!'], sound: 'rattle', boop: ['head', 0],
    parts: { head: { solid: 'skullHead' }, cage: { solid: 'cage', bare: 'top' }, hip: { solid: 'hipBone', bare: 'bottom' } }, colours: { head: [BONE, BONE, DARK, DARK, DARK, DARK, ...Array(12).fill(BONE)], cage: BONE, hip: BONE, trunk: '#34343c' } },
  werewolf: { label: 'Werewolf', slot: 'mode', hides: ['feet', 'hair', 'beard'], hat: { size: 1.12, up: 3 }, eyes: false, ragged: 3, frame: { shoulders: 1.16, arms: 1.06, chest: 1.12, girth: { upperarm_: [[0, 1.1], [1, 1.2]], lowerarm_: [[0, 1.3], [1, 1.2]] } }, hands: { long: 1.25, wide: 1.4, thick: 1.4, tip: 0.8 }, skin: FUR, pose: 'surrender', cries: ['AWOOOOO!', 'Who’s a good boy?', 'Grrrr.', 'Is that a full moon?', 'I had one bath.'], sound: 'howl', boop: ['head', 2],
    parts: { head: { solid: 'wolfHead' }, mane: { solid: 'mane' }, tail: { solid: 'wolfTail' }, chest: { solid: 'chestFur', bare: 'top' }, paws: { solid: 'wolfFeet' }, pants: { ...CUTOFFS, leg: 1.2 } },
    colours: { head: [FUR, BELLY, DARK, BELLY, '#6e1f26', ...Array(6).fill('#f6f0dc'), FUR, FUR, '#f4d23c', '#f4d23c', DARK, DARK, '#4b301d', '#4b301d'], mane: '#5f3f28', tail: FUR, chest: BELLY, paws: [FUR, FUR, FUR, FUR, DARK, DARK, DARK], pants: '#4d6a8f', tips: DARK } },
};
