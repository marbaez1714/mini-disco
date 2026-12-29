// Monsters and machines: zombie, robot, astronaut, skeleton and werewolf. Modes made with mode-kit.js; what each field does is at the top of modes.js.
import { CM, FOAM, RAD, bands, both, crate, dome, drum, egg, joints, lerp, loft, on, onFeet, onHead, pad, rope, snout, spike, trunk, twice } from './mode-kit.js';
import { stumps } from './limbs.js';

const DARK = '#2b2f35', BONE = '#efe6cf', MEAT = '#a3282c';
const CUTOFFS = { bare: 'bottom', top: 7, leg: 1.42, ease: 1.3, hang: 0.5, legHang: 0.6, flare: 1.4, drop: 0.8, ragged: 3 };

// --- robot ------------------------------------------------------------------------------------------------------------------------------
const STEEL = '#8fa3ad', IRON = '#5b6b75', GLOW = '#59e0d2', AMBER = '#f2a93b', RED = '#d8432f';
const robotHead = (b) => onHead(b, [
  crate([0, 1, 0.6], [11.4, 13.4, 12.6], 1.8), crate([0, 2.8, 12.6], [9.2, 5.6, 2], 1.2), ...twice((s) => drum([s * 4.3, 3, 13.4], [0, 0, 1], 10, [[0, s > 0 ? 3.4 : 2.7], [2.2, s > 0 ? 3.2 : 2.5], [2.6, 2]])),
  ...[-4.8, -1.6, 1.6, 4.8].map((x) => crate([x, -7.4, 13], [1.1, 2.4, 1.5], 0.5)), ...both(drum([10.6, 1.4, 0.4], [1, 0, 0], 10, [[0, 4.4], [2, 4.4], [2.6, 3.4], [4.6, 1.8]])),
  rope([[0, 12, 0], [0.4, 19, 0], [-0.4, 25, 0]], [2.2, 1.5, 1.5], 7), egg([-0.4, 26.4, 0], [3.2, 3.2, 3.2]),
]);
function robotBody(b) {
  const T = trunk(b), c = T.bulk(20, 46), h = T.bulk(-6, 10), w = Math.min(c.half + 0.6, 19), d = (c.front + c.back) / 2 + 2, m = (c.front - c.back) / 2, dh = (h.front + h.back) / 2 + 1.6, z = m + d;
  const chest = { spine_02: 0.5, spine_03: 0.5 }, dial = [7, 34];
  return [
    ...T.put([crate([0, 31, m], [w, 16.4, d], 2.2), crate([-6.4, 34.6, z - 2], [6.6, 5.4, 3.6], 0.9), drum([dial[0], dial[1], z - 5], [0, 0, 1], 12, [[0, 6], [6, 6], [6.6, 5.2]]), rope([[dial[0] + 1.6, dial[1] - 1.6, z + 1.4], [dial[0] - 3.2, dial[1] + 3.2, z + 1.8]], [1.3, 0.9], 5),
      ...[-10, -5, 0, 5, 10].map((x) => drum([x, 22.4, z - 5], [0, 0, 1], 8, [[0, 1.9], [6.2, 1.9], [6.8, 1.2]]))], chest, { lump: FOAM, least: 6 }),
    ...T.put([crate([0, -1, (h.front - h.back) / 2], [h.half + 0.6, 8, dh], 2)], 'pelvis', { lump: FOAM + 10, least: 6 }), ...T.bend([drum([0, 5, m], [0, 1, 0], 12, [[0, w * 0.76], [3, w * 0.8], [6, w * 0.76], [11, w * 0.76]])], { lump: FOAM + 11 }),
    ...T.put([drum([0, 45, -2.6], [0, 1, 0], 10, [[0, 9.4], [4, 9], [5, 8], [9, 7.6]])], { spine_03: 0.6, neck_01: 0.4 }, { lump: FOAM + 12 }),
  ];
}
const robotJoints = (b) => [...joints('uptwist_', 'upperarm_', 8)(b).map((x, i) => ({ ...x, w: on(b, { ['upperarm_' + 'lr'[i]]: 0.6, spine_03: 0.4 }) })), ...joints('upperarm_', 'lowerarm_', 6.6)(b), ...joints('thigh_', 'calf_', 8.4)(b)].map((x, i) => ({ ...x, lump: FOAM + 14 + i, least: 3 }));
const boxFeet = onFeet(() => [loft([[-26, 7.4, 8], [-24.6, 8.4, 9.4], [-4, 9.2, 9.4], [3, 9.2, 7], [4.6, 8.2, 5.6]].map(([u, r, h]) => [[u, 0, -r], [u, 0, r], [u, h - 1.6, r], [u, h, r - 1.6], [u, h, 1.6 - r], [u, h - 1.6, -r]]))]);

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
const skullHead = (b) => onHead(b, [
  dome([[-6, 10.8, 7.4, 6], [-3, 12.6, 9.2, 8.8], [2, 12.8, 9.6, 10], [7, 12.4, 9.4, 10], [11, 9.4, 7.6, 8], [13.8, 3.6, 3, 3]]), snout([[3, -6.6, 7.4, 3.6], [9, -7.4, 6.8, 4.2], [12.8, -7.8, 5.2, 4]], 10),
  ...twice((s) => egg([s * 4.2, 1.4, 11.2], [3.3, 3.4, 2.8])), spike([0, -2.8, 11.2], [0, 1, 13.4], 1.9, 3),
  loft([-54, -28, 0, 28, 54].map((d) => [[-8.1, 8], [-8.1, 12.9], [-6.9, 12.9], [-6.9, 8]].map(([y, r]) => [Math.sin(d * RAD) * r * 0.56, y, Math.cos(d * RAD) * r * 0.42 + 8.1]))),
  ...[-3.2, -1.1, 1.1, 3.2].map((x) => crate([x, -7.5, 13 - x * x * 0.1], [0.75, 2.2, 0.9], 0.3)),
]);
/** Points round the trunk at height y, from one angle to another (0 in front), `off` outside it. */
const round = (T, y, from, to, off, n = 7) => { const { half, front, back } = T.bulk(y - 2.4, y + 2.4); return Array.from({ length: n }, (_, i) => { const a = lerp(from, to, i / (n - 1)) * RAD, s = Math.sin(a), c = Math.cos(a); return [s * (half + off), y, c * ((c > 0 ? front : back) + off)]; }); };
const cage = (b) => { const T = trunk(b), W = [[21, 0.86], [27, 0.96], [33, 1], [39, 0.94]]; return [...W.flatMap(([y, k]) => T.bend([1, -1].map((s) => rope(round(T, y, 4 * s, 176 * s, 0.9, 9).map(([x, h, z]) => [x * k, h + (z < 0 ? 2.4 : 0) + Math.abs(x) * 0.06, z]), 2.1, 6)))), ...T.bend([rope([18, 26, 34, 42].map((y) => [0, y, T.bulk(y - 2, y + 2).front + 0.7]), [1.7, 2.3, 2.6, 2.3], 6), rope([46, 38, 30, 20, 10, 2].map((y) => [0, y, -T.bulk(y - 2, y + 2).back - 0.4]), 2.4, 6)])].map((x, i) => ({ ...x, lump: FOAM + i, least: 1.5 })); };
const hipBone = (b) => { const T = trunk(b), h = T.bulk(-4, 6); return T.put([...both(egg([h.half * 0.56, 4, h.front * 0.4], [h.half * 0.5, 6.4, h.front * 0.86])), egg([0, -2.4, h.front * 0.5], [5.4, 3.4, h.front * 0.7])], 'pelvis', { lump: FOAM + 12, least: 1.5 }); };

// --- werewolf ---------------------------------------------------------------------------------------------------------------------------
const FUR = '#7b5436', BELLY = '#b98d5e';
const wolfHead = (b) => onHead(b, [
  dome([[-11, 7, 8.4, 7.4], [-7, 11.4, 11.6, 10], [-1, 12.6, 11.4, 11.4], [5, 12.4, 10.6, 11], [10, 9.8, 8.6, 9.2], [13.8, 4, 3.6, 4]]), snout([[7, -2.4, 6.4, 5], [12.6, -2.6, 5.2, 4], [18, -2.8, 4, 3.1], [21.6, -2.4, 2.6, 2]]), egg([0, -0.4, 21.6], [2.4, 1.9, 1.8], 8),
  snout([[6, -8.6, 5.4, 3], [12, -9.4, 4.2, 2.4], [17.4, -9.6, 2.6, 1.7]]), snout([[6, -6.4, 5, 2.8], [15.6, -6.8, 3.4, 2.4]]),
  ...twice((s) => spike([s * 3.1, -4.4, 17.2], [s * 3.1, -9, 17.8], 1.5, 4)), ...twice((s) => spike([s * 3.9, -4.2, 12.6], [s * 3.9, -7.8, 13], 1.3, 4)), ...twice((s) => spike([s * 2.6, -8.4, 14.6], [s * 2.8, -4.6, 15], 1.2, 4)),
  ...both(spike([6.4, 9, -0.6], [9.6, 21, -1.6], 4.4, 6)), ...twice((s) => egg([s * 4.2, 2.8, 10.9], [2.3, 2, 1.9], 8)), ...twice((s) => egg([s * 4, 2.8, 12.5], [0.9, 1.3, 0.8], 6)), ...both(rope([[1.6, 4.4, 12.8], [4.4, 5.8, 12], [7.8, 6.8, 8.6]], [1.4, 1.7, 1.2], 6)),
]);
/** Shaggy tufts round the neck and over the shoulders. */
const mane = (b) => onHead(b, [35, 65, 95, 125, 155, 180, -155, -125, -95, -65, -35].map((d, i) => { const s = Math.sin(d * RAD), c = Math.cos(d * RAD), l = i % 2 ? 1 : 1.12; return spike([s * 8, -3, c * 7.4 - 1], [s * 14.6 * l, -14.4 * l, c * 13.4 * l - 1], 5, 6); })).map((x, i) => ({ ...x, lump: FOAM + i, least: 2 }));
const wolfTail = (b) => { const T = trunk(b), z = -T.bulk(-4, 6).back; return T.put([rope([[0, 4, z + 4], [0, 1, z - 5], [2, -8, z - 13], [4, -19, z - 17], [5, -30, z - 17]], [3.6, 4.4, 6.2, 6, 1.6], 8)], 'pelvis', { lump: FOAM + 14, least: 3 }); };
const chestFur = (b, g, { ahead }) => { const T = trunk(b); return T.put([[0, 40, 5], [-5, 37, 4.6], [5, 37, 4.6], [-2.6, 33, 4.4], [2.8, 33, 4.4], [0, 28, 4]].map(([x, y, r]) => { const z = ahead(x * T.U, T.hips + y * T.U, 2 * CM) / T.U; return spike([x, y, z - 1.4], [x * 1.1, y - 8, z + 2.4], r, 6); }), { spine_02: 0.4, spine_03: 0.6 }, { lump: FOAM + 15, least: 1 }); };
const wolfFeet = onFeet(() => [pad([[-12, 5.4, 8], [-7, 7.6, 10.4], [0, 8.8, 9.4], [5, 8, 7]]), ...[-5.4, 0, 5.4].map((v) => egg([5.4, 3.4, v], [4.6, 3.6, 3.2], 8)), ...[-5.4, 0, 5.4].map((v) => spike([8, 3.2, v], [15, 1.6, v * 1.1], 2.2, 5))]);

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
  skeleton: { label: 'Skeleton', slot: 'mode', hides: ['hair', 'beard'], skin: BONE, frame: { waist: 0.70, hips: 0.84, shoulders: 0.94, chest: 0.86, girth: { upperarm_: BONES(0.62, 0.56, 0.6, 0.98), lowerarm_: BONES(0.92, 0.66, 0.72, 0.94), thigh_: BONES(0.6, 0.48, 0.5, 0.86), calf_: BONES(0.84, 0.56, 0.7, 0.94) } }, pose: 'disco', cries: ['Rattle rattle!', 'I need a sandwich.', 'No guts, no glory!', 'Spooky, scary!', 'Humerus!'], sound: 'rattle', boop: ['head', 0],
    parts: { head: { solid: 'skullHead' }, cage: { solid: 'cage', bare: 'top' }, hip: { solid: 'hipBone', bare: 'bottom' } }, colours: { head: [BONE, BONE, DARK, DARK, DARK, DARK, BONE, BONE, BONE, BONE], cage: BONE, hip: BONE, trunk: '#34343c' } },
  werewolf: { label: 'Werewolf', slot: 'mode', hides: ['feet', 'hair', 'beard'], hat: { size: 1.12, up: 3 }, eyes: false, ragged: 3, frame: { shoulders: 1.16, arms: 1.06, chest: 1.12, girth: { upperarm_: [[0, 1.1], [1, 1.2]], lowerarm_: [[0, 1.3], [1, 1.2]] } }, hands: { long: 1.25, wide: 1.4, thick: 1.4, tip: 0.8 }, skin: FUR, pose: 'surrender', cries: ['AWOOOOO!', 'Who’s a good boy?', 'Grrrr.', 'Is that a full moon?', 'I had one bath.'], sound: 'howl', boop: ['head', 2],
    parts: { head: { solid: 'wolfHead' }, mane: { solid: 'mane' }, tail: { solid: 'wolfTail' }, chest: { solid: 'chestFur', bare: 'top' }, paws: { solid: 'wolfFeet' }, pants: { ...CUTOFFS, leg: 1.2 } },
    colours: { head: [FUR, BELLY, DARK, BELLY, '#6e1f26', ...Array(6).fill('#f6f0dc'), FUR, FUR, '#f4d23c', '#f4d23c', DARK, DARK, '#4b301d', '#4b301d'], mane: '#5f3f28', tail: FUR, chest: BELLY, paws: [FUR, FUR, FUR, FUR, DARK, DARK, DARK], pants: '#4d6a8f', tips: DARK } },
};
