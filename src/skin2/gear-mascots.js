// Animal suits and food: shark, chicken, frog, hot dog and the inflatable T. rex. Modes like the bear (gear-mascot.js), made with mode-kit.js; what
// each field of a mode does is at the top of modes.js.
import { eyes } from './eyes.js';
import { FOAM, RAD, bigHead, both, crisp, curve, dome, egg, fin, horn, leaned, lerp, loft, onFeet, onHead, pad, patch, plushBelly, rope, snout, stack, surface, toe, trunk, twice } from './mode-kit.js';

const DARK = '#2b2f35', EYE = '#fbf7ef', TUFT = { neck: true, sleeve: 1.98, leg: 1.92, ease: 3.4, hang: 0.85, legHang: 0.7, flare: 1, drop: 4 };
const FEET = { patch: 'shoe', top: 11.5, ease: 3, toe: 3, upper: [[0, 9], [0.3, 8.8], [0.54, 8], [0.72, 7], [1, 6]], vamp: [7, 7.6, 9.4, 9.8], spring: 0, arch: 0.6, sole: 2.4, welt: 0.4 };
const BELLY = { solid: 'softbelly', bare: 'top' };
/** Soft all over, and a fin from a few points of its outline. */
const soft = (shape) => crisp(shape, 180), flap = (outline, t) => soft(fin(curve(outline, 3, true), t));
const suited = { slot: 'mode', gaze: true, hides: ['feet', 'hair', 'beard'], eyes: { up: 1.6 } };

// --- shark ----------------------------------------------------------------------------------------------------------------------------
/** The underside of the shark's snout, where its teeth are. */
const LIP = [[3, 3, 11, 9.4], [10, 3.6, 10.4, 8], [17, 5.2, 7.6, 5.6], [23, 7, 4.4, 3.4]], under = (x, z) => { const i = z < 10 ? 0 : z < 17 ? 1 : 2, t = (z - LIP[i][0]) / (LIP[i + 1][0] - LIP[i][0]), [, y, w, h] = LIP[i].map((v, q) => lerp(v, LIP[i + 1][q], t)); return y - h * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)); };
const sharkHead = bigHead(1.9, ({ gaze }) => [
  dome([[-11.6, 5, 5, 5], [-10, 8, 9, 8], [-5, 9, 11.4, 10.8], [1, 11, 11.8, 11.8], [7, 11, 10.4, 11], [11.4, 8.4, 7, 8.4], [14, 3, 2.6, 3]]),
  snout([[3, 3, 11, 9.4], [10, 3.6, 10.4, 8], [17, 5.2, 7.6, 5.6], [23, 7, 4.4, 3.4], [25.4, 7.7, 2.6, 2.1], [26.6, 8, 1.2, 1]], 12),      // the snout, turned up
  soft(snout([[2, -8.4, 9, 4], [9, -8.8, 7.8, 3.4], [14.4, -8.3, 5.2, 2.6], [17, -8, 3.2, 1.8], [18, -7.9, 1.6, 1]], 12)), soft(snout([[3, -4.4, 9.2, 4.4], [11, -4, 8, 4], [15.4, -2.9, 5.4, 3], [17, -2.4, 3, 1.8]], 12)),      // the jaw, and the dark between the two
  ...[-60, -38, -18, 0, 18, 38, 60].map((d) => { const s = Math.sin(d * RAD), c = Math.cos(d * RAD), x = s * 9, z = 3.4 + c * 14.6, y = under(x, z); return horn([x * 0.94, y + 1.8, z - c * 0.6], [x, y - 3.9, z + c * 0.9], [1.75, 1.1], { up: [s, 0, c] }); }),
  ...eyes({ at: [9.4, 5.6, 8.6], size: [2.6, 3.4, 3.4], pupil: [1.4, 1.7, 1.7], out: [0.7, 0.1, 0.7], looks: [[10.9, 5.9, 10.6], [-10.9, 5.9, 10.6]] }, gaze),
]);
const FIN = [[0, 0], [1.4, 8], [-3, 16.6], [-9.4, 21.6], [-12.4, 20.6], [-11.4, 12], [-12, 0]];
const sharkFins = (b) => { const T = trunk(b), { back } = T.bulk(18, 40); return T.put([flap(FIN.map(([z, y]) => [z * 1.7 - back + 5, 13 + y * 1.6]), 3.4)], { spine_02: 0.5, spine_03: 0.5 }, { lump: FOAM, least: 3 }); };
const sharkTail = (b) => { const T = trunk(b), { back } = T.bulk(-4, 8), z = -back; return T.put([snout([[z + 6, 1, 10, 11], [z - 6, 2, 7.4, 8.4], [z - 14, 3.6, 5.2, 6.6], [z - 21, 5, 4, 5.4]], 12), flap([[-9, 3], [-14, 12], [-23, 22], [-26.4, 21], [-22, 8], [-24.6, -7], [-21.6, -8.6], [-13, -1]].map(([u, y]) => [z + 1 + u * 1.65, 2 + y * 1.6]), 3.4)], 'pelvis', { lump: FOAM + 1, least: 3 }); };
const plainFeet = onFeet(() => [soft(pad([[-11, 5, 7], [-10, 6.4, 9], [-7, 8.2, 11.8], [-1, 9.8, 12.6], [6, 9.4, 10.6], [10.4, 7, 7.4], [12, 4, 4.6]]))]);

// --- chicken --------------------------------------------------------------------------------------------------------------------------
const chickenHead = bigHead(1.8, ({ gaze }) => [
  dome([[-12, 6, 6.4, 6], [-10.6, 9, 9.6, 8.8], [-5, 11.4, 11.8, 10.8], [1, 12, 11.8, 11.4], [7, 11.4, 10.4, 10.6], [11.4, 8.6, 7.6, 8.2], [14, 3.4, 3, 3.4]]),
  egg([0, 15.4, 5.4], [2, 4, 4], 8), egg([0, 17.4, 0], [2.1, 5.2, 4.4], 8), egg([0, 15.6, -5.6], [2, 4.4, 4], 8),                                 // the comb
  soft(snout([[9, -1, 5.4, 3.4], [14, -1.4, 4.1, 2.8], [18, -2.4, 2.1, 1.7], [19.8, -3, 1, 0.9]], 10)), soft(snout([[9, -4.8, 4.4, 2.2], [13, -5.4, 3.1, 1.7], [16, -6.1, 1.6, 1.1], [17, -6.4, 0.8, 0.7]], 10)),      // the beak, open
  ...both(egg([2.4, -9.6, 11.4], [2, 3.6, 1.8], 8)),                                                                                                // wattles
  ...eyes({ at: [5, 4, 10.2], size: [3.1, 3.3, 2.6], pupil: [1.4, 1.4, 1.2], looks: [[4.2, 4.6, 12.4], [-6, 3, 12]] }, gaze),
]);
const FEATHER = [[2, -1], [-6, 6], [-14, 16], [-18, 25], [-22, 25], [-23, 17], [-18, 5], [-8, -5]];
const chickenTail = (b) => { const T = trunk(b), z = -T.bulk(-2, 8).back + 5; return T.put([-26, 0, 26].map((d, i) => leaned(flap(FEATHER.map(([u, y]) => [z + u * 1.6, 5 + y * (i === 1 ? 1.8 : 1.55)]), 3.6), d, [0, 2, 0])), 'pelvis', { lump: FOAM, least: 3 }); };
/** Three long toes in front and one behind. */
const chickenFeet = onFeet(() => [rope([[-16, 5, 0], [-6, 4.6, 0], [5, 3.6, 0], [11, 2.9, 0], [14.6, 2.5, 0]], [4.6, 4.2, 3.4, 2.7, 1.9], 10, { ends: true }), ...[1, -1].map((s) => rope([[-14, 5, s * 2], [-4, 4.2, s * 7], [4, 3.1, s * 11], [7.4, 2.5, s * 12.7]], [4.4, 3.6, 2.8, 1.9], 10, { ends: true }))]);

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
const frogFeet = onFeet(() => [soft(pad([[-11, 5, 6], [-10, 6.4, 7.6], [-6, 8.4, 9.2], [0, 11.4, 7.4], [7, 14, 4.8], [11, 13.8, 3.8], [12.4, 11, 2.6]])), toe(-11, 11, [6, 3, 3.6]), toe(0, 15, [6, 3, 3.6]), toe(11, 11, [6, 3, 3.6])]);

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
function rex(b, g, { cast }) {
  const T = trunk(b), low = T.bulk(-6, 20), y = T.eyes, x = low.half + 8, f = low.front + 9, k = low.back + 7;
  const body = stack([[-17, x * 0.5, f * 0.5, k * 0.5], [-13, x * 0.86, f * 0.8, k * 0.86], [-3, x * 1.04, f, k * 1.06], [12, x, f * 1.04, k], [28, x * 0.86, f * 0.92, k * 0.92], [42, x * 0.7, f * 0.7, k * 0.9], [y - 14, 14.6, 9, 18.5], [y, 13.8, 7.6, 18.5], [y + 13, 14, 8.4, 18], [y + 22, 13, 10, 16], [y + 31, 9, 7, 11]], 16);
  // an air-filled belly has a paler front, lying on it from low down up to the chest
  const S = surface(b, T, cast), GIRTH = [[-17, 0.5, 0.5], [-13, 0.86, 0.8], [-3, 1.04, 1], [12, 1, 1.04], [28, 0.86, 0.92], [42, 0.7, 0.7]], EVEN = curve(GIRTH, 6);      // of the stack above: half its width and its front
  const at = (deg, h, out) => { let i = 0; while (i < EVEN.length - 2 && h > EVEN[i + 1][0]) i++; const [p, q] = [EVEN[i], EVEN[i + 1]], t = (h - p[0]) / (q[0] - p[0]), a = deg * RAD, [u, z] = [Math.sin(a) * x * lerp(p[1], q[1], t), Math.cos(a) * f * lerp(p[2], q[2], t)]; return [u + Math.sin(a) * out, h, (h > 20 ? Math.max(z, S.front(u, h)[2]) : z) + Math.cos(a) * out]; };
  const plate = patch(at, Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * 2 * Math.PI, v = Math.sin(a); return [Math.cos(a) * 50 * (1 - 0.12 * v), 12 + v * 25]; }), [0, 12], [[1, 0.2], [0.98, 1.1], [0.93, 1.6], [0.8, 1.8], [0.55, 1.9], [0.3, 1.9], [0.08, 1.9]], 5);
  return T.bend([body, plate], { lump: FOAM, free: true }, { head: y - 14 }).concat(hole(b, 10).map((x) => ({ ...x, lump: FOAM + 2 })), T.bend([rope([[0, 2, -k * 0.5], [0, -4, -k - 8], [0, -10, -k - 24], [0, -9, -k - 40], [0, -4, -k - 50]], [x * 0.66, 12.4, 8.6, 5.8, 3.6], 12, { ends: true })], { lump: FOAM + 3 }));
}
const REX = ({ gaze }) => [
  snout([[-12, 0, 6, 6], [-9, 1, 11, 10.4], [0, 2, 12.6, 12], [9, 1.6, 11, 9.4], [18, 0.4, 9.4, 6.6], [27, 0.4, 8.6, 6], [31, 0, 6, 4.4], [32.6, -0.2, 3.4, 2.6]], 12),      // skull and upper jaw
  soft(snout([[-2, -9.4, 9.4, 4.4], [10, -10.6, 8.2, 3.6], [21, -10.4, 6.6, 3], [25.6, -10, 4.6, 2.3], [27.4, -9.8, 2.4, 1.3]], 12)), soft(snout([[0, -6.4, 9.4, 4.6], [12, -6.4, 8, 4], [21, -6.1, 6, 3.2], [23.6, -6, 3.6, 2]], 12)),      // lower jaw, and the mouth
  ...[-1, 1].flatMap((s) => [[10, -3.8], [16.4, -2.8], [22.8, -2.2]].map(([z, y]) => horn([s * 7.2, y, z], [s * 7.6, y - 6, z + 0.4], [2, 1.5], { up: [s, 0, 0] }))), ...[-1, 1].map((s) => horn([s * 3, -3, 28.2], [s * 3, -8, 29], [1.7, 1.3], { up: [0, 0, 1] })),
  ...eyes({ at: [9.6, 9, 6.4], size: [3, 3.6, 3.6], pupil: [1.6, 1.8, 1.8], out: [0.7, 0.1, 0.7], looks: [[11.4, 9.6, 8.4], [-11.6, 8.4, 8.2]] }, gaze), ...both(egg([3, 5.4, 28.6], [1.1, 0.8, 1.2], 6)),
];
/** Its head stands on top of the neck that the wearer looks out of. */
const rexHead = (b, g) => onHead(b, REX(g).map(({ pts, idx, crisp }) => ({ pts: pts.map(([x, y, z]) => [x * 1.25, 31 + y * 1.25, z * 1.25 - 4]), idx, crisp }))).map((x) => ({ ...x, lump: undefined }));
const claws = onFeet(() => [soft(pad([[-13, 5.4, 8], [-12, 7, 10], [-7, 9.6, 13.2], [0, 11, 13], [6, 10.6, 10.4], [10, 8, 7.2], [11.6, 5, 4.6]])), ...[-7, 0, 7].map((v) => horn([5, 4.6, v], [v ? 17.6 : 20.6, 1.8, v * 1.25], 4.2, { n: 10, bend: [0, 1, 0] }))]);

const GREY = '#6f8fa6', WHITE = '#f1efe8', GREEN = '#5fae3f', REXY = '#7a9b3c', PALE = '#d9dd9a';
export const MASCOTS = { sharkHead, sharkFins, sharkTail, plainFeet, chickenHead, chickenTail, chickenFeet, frogHead, frogFeet, softbelly: plushBelly, hotdog, rex, rexHead, claws };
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
