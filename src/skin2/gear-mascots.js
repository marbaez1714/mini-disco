// Animal suits and food: shark, chicken, frog, hot dog and the inflatable T. rex. Modes like the bear (gear-mascot.js), made with mode-kit.js; what
// each field of a mode does is at the top of modes.js.
import { eyes } from './eyes.js';
import { FOAM, RAD, bigHead, both, dome, egg, fin, leaned, lerp, loft, onFeet, onHead, pad, rope, snout, spike, stack, toe, trunk, twice } from './mode-kit.js';

const DARK = '#2b2f35', EYE = '#fbf7ef', TUFT = { neck: true, sleeve: 1.98, leg: 1.92, ease: 3.4, hang: 0.85, legHang: 0.7, flare: 1, drop: 4 };
const FEET = { patch: 'shoe', top: 11.5, ease: 3, toe: 3, upper: [[0, 9], [0.3, 8.8], [0.54, 8], [0.72, 7], [1, 6]], vamp: [7, 7.6, 9.4, 9.8], spring: 0, arch: 0.6, sole: 2.4, welt: 0.4 };
const BELLY = { top: 34, bottom: -1, ease: 4.6, hang: 1, over: 1.6, panel: [[-1, 6], [5, 9.5], [16, 11], [27, 8.5], [34, 5]], bare: 'top' };
const suited = { slot: 'mode', gaze: true, hides: ['feet', 'hair', 'beard'], eyes: { up: 1.6 } };

// --- shark ----------------------------------------------------------------------------------------------------------------------------
const sharkHead = bigHead(1.9, ({ gaze }) => [
  dome([[-11.6, 5, 5, 5], [-10, 8, 9, 8], [-5, 9, 11.4, 10.8], [1, 11, 11.8, 11.8], [7, 11, 10.4, 11], [11.4, 8.4, 7, 8.4], [14, 3, 2.6, 3]]),
  snout([[3, 3, 11, 9.4], [10, 3.6, 10.4, 8], [17, 5.2, 7.6, 5.6], [23, 7, 4.4, 3.4], [25.4, 7.8, 2, 1.6]], 12),      // the snout, turned up
  snout([[2, -8.4, 9, 4], [9, -8.8, 7.6, 3.4], [15, -8.2, 4.4, 2.2]]), snout([[3, -4.4, 9.2, 4.4], [11, -4, 8, 4], [16.4, -2.6, 5, 2.8]]),      // the jaw, and the dark between the two
  ...[-62, -40, -20, 0, 20, 40, 62].map((d) => { const x = Math.sin(d * RAD) * 8.4, z = 3.4 + Math.cos(d * RAD) * 14; return spike([x, -0.6, z - 1], [x * 0.94, -6, z - 0.6], 2, 4); }),
  ...eyes({ at: [9.4, 5.6, 8.6], size: [2.6, 3.4, 3.4], pupil: [1.4, 1.7, 1.7], out: [0.7, 0.1, 0.7], looks: [[10.9, 5.9, 10.6], [-10.9, 5.9, 10.6]] }, gaze),
]);
const FIN = [[0, 0], [2, 8], [-3, 17], [-10, 22], [-12.5, 21], [-11, 12], [-12, 0]];
const sharkFins = (b) => { const T = trunk(b), { back } = T.bulk(18, 40); return T.put([fin(FIN.map(([z, y]) => [z * 1.7 - back + 5, 13 + y * 1.6]), 3.4)], { spine_02: 0.5, spine_03: 0.5 }, { lump: FOAM, least: 3 }); };
const sharkTail = (b) => { const T = trunk(b), { back } = T.bulk(-4, 8), z = -back; return T.put([snout([[z + 6, 1, 10, 11], [z - 6, 2, 7.4, 8.4], [z - 20, 5, 4, 5.4]]), fin([[-9, 3], [-14, 12], [-24, 23], [-27, 22], [-22, 8], [-25, -8], [-22, -9], [-13, 0]].map(([u, y]) => [z + 1 + u * 1.65, 2 + y * 1.6]), 3.4)], 'pelvis', { lump: FOAM + 1, least: 3 }); };
const plainFeet = onFeet(() => [pad([[-10, 5.4, 8], [-7, 8, 11.6], [-1, 9.8, 12.6], [6, 9.4, 10.6], [11, 6.6, 6.8]])]);

// --- chicken --------------------------------------------------------------------------------------------------------------------------
const chickenHead = bigHead(1.8, ({ gaze }) => [
  dome([[-12, 6, 6.4, 6], [-10.6, 9, 9.6, 8.8], [-5, 11.4, 11.8, 10.8], [1, 12, 11.8, 11.4], [7, 11.4, 10.4, 10.6], [11.4, 8.6, 7.6, 8.2], [14, 3.4, 3, 3.4]]),
  egg([0, 15.4, 5.4], [2, 4, 4], 8), egg([0, 17.4, 0], [2.1, 5.2, 4.4], 8), egg([0, 15.6, -5.6], [2, 4.4, 4], 8),                                 // the comb
  snout([[9, -1, 5.4, 3.4], [14, -1.4, 4, 2.7], [19, -2.8, 1.2, 1]], 8), snout([[9, -4.8, 4.4, 2.2], [13, -5.4, 3, 1.6], [16, -6.2, 1.2, 0.9]], 8),      // the beak, open
  ...both(egg([2.4, -9.6, 11.4], [2, 3.6, 1.8], 8)),                                                                                                // wattles
  ...eyes({ at: [5, 4, 10.2], size: [3.1, 3.3, 2.6], pupil: [1.4, 1.4, 1.2], looks: [[4.2, 4.6, 12.4], [-6, 3, 12]] }, gaze),
]);
const FEATHER = [[2, -1], [-6, 6], [-14, 16], [-18, 25], [-22, 25], [-23, 17], [-18, 5], [-8, -5]];
const chickenTail = (b) => { const T = trunk(b), z = -T.bulk(-2, 8).back + 5; return T.put([-26, 0, 26].map((d, i) => leaned(fin(FEATHER.map(([u, y]) => [z + u * 1.6, 5 + y * (i === 1 ? 1.8 : 1.55)]), 3.6, 0), d, [0, 2, 0])), 'pelvis', { lump: FOAM, least: 3 }); };
/** Three long toes in front and one behind. */
const chickenFeet = onFeet(() => [rope([[-16, 5, 0], [-6, 4.6, 0], [6, 3.4, 0], [15, 2.6, 0]], [4.6, 4.2, 3.4, 1.8], 8), ...[1, -1].map((s) => rope([[-14, 5, s * 2], [-4, 4.2, s * 7], [8, 2.6, s * 13]], [4.4, 3.6, 1.8], 8))]);

// --- frog, also for the wizard who made a mistake --------------------------------------------------------------------------------------
export const FROG = ({ gaze }) => [
  dome([[-11.4, 6, 6, 6], [-10, 10, 10, 9], [-6, 13.4, 13.8, 11], [-1.6, 14.6, 15, 12], [3, 13.6, 14, 11.8], [7.4, 10.6, 11, 9.8], [10, 5, 5, 5]]),
  ...twice((s) => egg([s * 7, 9.6, 5.4], [5.2, 5.2, 5])), ...eyes({ at: [7.2, 10.4, 7.8], size: [3.9, 4, 3.2], pupil: [2.2, 1.3, 1], looks: [[6.2, 11, 10.3], [-8.2, 9.8, 10.3]] }, gaze),
  // a very wide mouth
  loft([-84, -64, -42, -21, 0, 21, 42, 64, 84].map((d) => { const R = (o) => 1 / Math.hypot(Math.sin(d * RAD) / (14.6 + o), Math.cos(d * RAD) / (14.2 + o)), y = -4.4 + (Math.abs(d) / 84) ** 2.4 * 4.4, t = Math.abs(d) > 80 ? 0.6 : 1; return [[y - t, -3], [y - t, 0.8], [y + t, 0.8], [y + t, -3]].map(([h, o]) => [Math.sin(d * RAD) * R(o), h, Math.cos(d * RAD) * R(o)]); })),
  ...both(egg([1.6, 0.4, 14], [0.8, 0.6, 0.9], 6)),
];
const frogHead = bigHead(1.75, FROG);
export const FROG_COLOURS = ['#5fae3f', '#5fae3f', '#5fae3f', EYE, EYE, DARK, DARK, '#3c1f24', DARK, DARK];
const frogFeet = onFeet(() => [pad([[-10, 5.4, 7], [-6, 8, 9], [0, 11.4, 7], [7, 14, 4.6], [11, 13.6, 3.6]]), toe(-11, 11, [6, 3, 3.6]), toe(0, 15, [6, 3, 3.6]), toe(11, 11, [6, 3, 3.6])]);

// --- hot dog ----------------------------------------------------------------------------------------------------------------------------
/** A dark hole in a costume that the wearer's own face looks out of. */
const hole = (b, wide = 10.4) => onHead(b, [egg([0, -0.6, 4.6], [wide, 13.4, 5.6], 12)]);
function hotdog(b) {
  const T = trunk(b), low = T.bulk(-6, 14), mid = T.bulk(14, 40), top = T.eyes + 27, x = Math.max(15.6, low.half * 0.86), f = Math.max(low.front, mid.front) + 3.4, k = Math.max(low.back, mid.back) + 2, y = T.eyes;
  const dog = stack([[-13, x * 0.42, f * 0.5, k * 0.5], [-10.6, x * 0.8, f * 0.86, k * 0.8], [-4, x, f, k], [6, x * 1.01, f, k], [16, x * 1.02, f, k], [25, x * 1.03, f, k], [34, x * 1.04, f, k], [48, x, f * 0.92, k * 1.05], [(36 + y) / 2, x * 0.98, f * 0.46 + 4, k * 0.5 + 10.5], [y - 12, x * 0.96, 8, 20], [y, x * 0.96, 7.4, 21], [y + 13, x * 0.94, 8, 20], [y + 21, x * 0.76, 6.4, 15], [top, x * 0.36, 1, 7]]);
  // the bun: half of it on either side, open in front. It stays on the shoulders when the head turns; enough rings to twist without creases
  const bun = loft([[-9, 0.55], [-5, 0.88], [6, 1], [14, 1.02], [22, 1.03], [30, 1.04], [37, 1.03], [44, 1.02], [52, 1], [y + 4, 0.92], [y + 9, 0.55]].map(([h, r]) => Array.from({ length: 10 }, (_, i) => { const a = ((i + 0.5) / 10) * 2 * Math.PI, back = h > 50 ? -7 : -3; return [x + 1.5 + Math.cos(a) * 8.6 * r, h, back + Math.sin(a) * (k + 1.5) * r]; })));
  const must = rope(Array.from({ length: 9 }, (_, i) => { const h = lerp(-4, 46, i / 8); return [i === 0 || i === 8 ? 0 : i % 2 ? 6.4 : -6.4, h, f * (h > 40 ? 0.93 : 1) - 0.4]; }), 2.4, 6);
  const suit = [dog, ...both(bun), must].flatMap((shape, i) => T.bend(shape, { lump: FOAM + i, free: true }, { chest: 46, head: i === 1 || i === 2 ? null : y - 12 }));
  return [...suit, ...hole(b).map((x) => ({ ...x, lump: FOAM + 4 }))];
}

// --- T. rex -----------------------------------------------------------------------------------------------------------------------------
function rex(b) {
  const T = trunk(b), low = T.bulk(-6, 20), y = T.eyes, x = low.half + 8, f = low.front + 9, k = low.back + 7;
  const body = stack([[-17, x * 0.5, f * 0.5, k * 0.5], [-13, x * 0.86, f * 0.8, k * 0.86], [-3, x * 1.04, f, k * 1.06], [12, x, f * 1.04, k], [28, x * 0.86, f * 0.92, k * 0.92], [42, x * 0.7, f * 0.7, k * 0.9], [y - 14, 14.6, 9, 18.5], [y, 13.8, 7.6, 18.5], [y + 13, 14, 8.4, 18], [y + 22, 13, 10, 16], [y + 31, 9, 7, 11]], 16);
  // an air-filled belly has a paler front, lying on it from low down up to the chest
  const plate = loft([[-13, 0.8, 0.86, 0.6], [-3, 1, 1.04, 0.95], [12, 1.04, 1, 1], [28, 0.92, 0.86, 0.9], [38, 0.78, 0.74, 0.6]].map(([h, fr, wd, k]) => [[-50, 1.3], [-25, 1.5], [0, 1.6], [25, 1.5], [50, 1.3], [50, -5], [0, -5], [-50, -5]].map(([a, o]) => [Math.sin(a * k * RAD) * (x * wd + o), h, Math.cos(a * k * RAD) * (f * fr + o)])));
  return T.bend([body, plate], { lump: FOAM, free: true }, { head: y - 14 }).concat(hole(b, 10).map((x) => ({ ...x, lump: FOAM + 2 })), T.bend([rope([[0, 2, -k * 0.5], [0, -4, -k - 8], [0, -10, -k - 24], [0, -9, -k - 40], [0, -3, -k - 54]], [x * 0.66, 12.4, 8.6, 5.6, 2.4], 10)], { lump: FOAM + 3 }));
}
const REX = ({ gaze }) => [
  snout([[-12, 0, 6, 6], [-9, 1, 11, 10.4], [0, 2, 12.6, 12], [9, 1.6, 11, 9.4], [18, 0.4, 9.4, 6.6], [27, 0.4, 8.6, 6], [31, 0, 5.6, 4]], 12),      // skull and upper jaw
  snout([[-2, -9.4, 9.4, 4.4], [10, -10.6, 8.2, 3.6], [22, -10.4, 6.4, 3], [26, -9.8, 3.6, 1.8]]), snout([[0, -6.4, 9.4, 4.6], [12, -6.4, 8, 4], [23, -6, 6, 3]]),      // lower jaw, and the mouth
  ...[-1, 1].flatMap((s) => [10, 16.4, 22.8].map((z) => spike([s * 7.4, -3.4, z], [s * 7.2, -8.8, z + 0.4], 2.4, 6))), ...[-1, 1].map((s) => spike([s * 3, -3.8, 28.6], [s * 3, -8.4, 28.8], 2, 4)),
  ...eyes({ at: [9.6, 9, 6.4], size: [3, 3.6, 3.6], pupil: [1.6, 1.8, 1.8], out: [0.7, 0.1, 0.7], looks: [[11.4, 9.6, 8.4], [-11.6, 8.4, 8.2]] }, gaze), ...both(egg([3, 5.4, 28.6], [1.1, 0.8, 1.2], 6)),
];
/** Its head stands on top of the neck that the wearer looks out of. */
const rexHead = (b, g) => onHead(b, REX(g).map(({ pts, idx }) => ({ pts: pts.map(([x, y, z]) => [x * 1.25, 31 + y * 1.25, z * 1.25 - 4]), idx }))).map((x) => ({ ...x, lump: undefined }));
const claws = onFeet(() => [pad([[-12, 6, 9], [-7, 9.4, 13], [0, 11, 13], [6, 10.6, 10.4], [10, 8, 7]]), ...[-7, 0, 7].map((v) => spike([6, 4.4, v], [v ? 18 : 21, 2, v * 1.25], 4.2, 7))]);

const GREY = '#6f8fa6', WHITE = '#f1efe8', GREEN = '#5fae3f', REXY = '#7a9b3c', PALE = '#d9dd9a';
export const MASCOTS = { sharkHead, sharkFins, sharkTail, plainFeet, chickenHead, chickenTail, chickenFeet, frogHead, frogFeet, hotdog, rex, rexHead, claws };
export const MASCOT_MODES = {
  shark: { label: 'Shark', ...suited, hat: { size: 1.9, up: 3.4 }, eyes: false, hands: { long: 1.4, wide: 1.85, thick: 1.8, tip: 1.05, wrist: 1 }, skin: GREY, pose: 'ninja', cries: ['CHOMP!', 'Dun dun… dun dun…', 'Just keep swimming.', 'Fish are friends!'], sound: 'growl', boop: ['head', 1],
    parts: { head: { solid: 'sharkHead' }, fins: { solid: 'sharkFins' }, tail: { solid: 'sharkTail' }, paws: { solid: 'plainFeet' }, belly: BELLY, suit: TUFT, feet: FEET },
    colours: { head: [GREY, GREY, WHITE, '#7a1f2b', ...Array(7).fill(EYE), EYE, EYE, DARK, DARK], fins: GREY, tail: GREY, paws: GREY, belly: WHITE, suit: GREY, feet: GREY, 'feet.sole': '#4c6577' } },
  chicken: { label: 'Chicken', ...suited, hat: { size: 1.8, up: 2.4 }, eyes: { size: 1.8, up: 2.4 }, hands: { long: 1.35, wide: 1.75, thick: 1.6, tip: 1.05, wrist: 1 }, skin: WHITE, pose: 'chicken', cries: ['BAWK!', 'Buk buk buk…', 'Why did I cross it?', 'COCK-A-DOODLE!'], sound: 'cluck', boop: ['head', 4],
    parts: { head: { solid: 'chickenHead' }, tail: { solid: 'chickenTail' }, paws: { solid: 'chickenFeet' }, suit: { ...TUFT, leg: 1.28, ease: 4.4, flare: 2.4, drop: 6 }, feet: { ...FEET, ease: 1.6, toe: 1.6 } },
    colours: { head: [WHITE, '#d8322f', '#d8322f', '#d8322f', '#f0932b', '#f0932b', '#d8322f', '#d8322f', EYE, EYE, DARK, DARK], tail: WHITE, paws: '#f0932b', suit: WHITE, legs: '#f0932b', feet: '#f0932b', 'feet.sole': '#c8741a' } },
  frog: { label: 'Frog', ...suited, hat: { size: 1.75, up: -1 }, eyes: false, hands: { long: 1.45, wide: 1.8, thick: 1.6, tip: 1.45, wrist: 1 }, skin: GREEN, pose: 'sumo', cries: ['RIBBIT!', 'Croak.', 'Got any flies?', 'Kiss me!'], sound: 'croak', boop: ['head', 0],
    parts: { head: { solid: 'frogHead' }, paws: { solid: 'frogFeet' }, belly: BELLY, suit: TUFT, feet: FEET },
    colours: { head: FROG_COLOURS, paws: GREEN, belly: '#e3e8a4', suit: GREEN, feet: GREEN, 'feet.sole': '#3e7a28' } },
  hotdog: { label: 'Hot dog', slot: 'mode', hides: ['head', 'hair', 'over', 'top', 'back'], pose: 'shrug', cries: ['Mustard?', "I'm a wiener!", 'Extra relish!', 'Do not lick.'], sound: 'squeak', boop: ['dog', 0],
    parts: { dog: { solid: 'hotdog' } }, colours: { dog: ['#b8482c', '#e3a75c', '#e3a75c', '#f4c62f', '#6e2417'] } },
  rex: { label: 'T. rex', slot: 'mode', gaze: true, hides: ['head', 'hair', 'over', 'top', 'back', 'bottom', 'feet'], frame: { arms: 0.52, legs: 0.86, girth: { upperarm_: [[0, 0.9], [1, 0.8]] } }, hands: { long: 0.9, wide: 1.1, thick: 1.2, tip: 1 }, skin: '', pose: 'trex', cries: ['RAWR!', "Can't reach!", 'Clap? I can’t.', 'Send coffee.', 'Who’s taller now?'], sound: 'roar', boop: ['head', 0],
    parts: { head: { solid: 'rexHead' }, body: { solid: 'rex' }, paws: { solid: 'claws' }, suit: { neck: true, sleeve: 1.9, leg: 1.92, ease: 3.8, hang: 1, legHang: 1, flare: 0.6, drop: 4 }, feet: FEET },
    colours: { head: [REXY, REXY, '#8a2432', ...Array(8).fill(EYE), EYE, EYE, DARK, DARK, DARK, DARK], body: [REXY, PALE, '#4e2a22', REXY], paws: [REXY, EYE, EYE, EYE], suit: REXY, feet: REXY, 'feet.sole': '#55702a', hands: REXY } },
};
