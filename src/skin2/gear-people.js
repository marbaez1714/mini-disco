// People, more or less: baby, garden gnome, muscle and the wizard who made a mistake. Modes made with mode-kit.js; what each field does is at the top
// of modes.js. The first three have a build of their own (`frame`), so their heads, hats and hands are those of that build.
import { FROG, FROG_COLOURS } from './gear-mascots.js';
import { crisp } from './gear.js';
import { CM, FOAM, RAD, bands, bigHead, both, crate, drum, egg, leaned, loft, onHead, onFeet, rope, snout, stack, trunk, twice } from './mode-kit.js';
import { skull } from './patches.js';

const DARK = '#2b2f35', WHITE = '#f6f1e6';
/** Cloth, hair and flesh: round all over, their ends too. */
const soft = (shape) => crisp(shape, 110), hard = (shape) => crisp(shape, 35);
/** Ovals round a line that leans: [up, half width, front, back, how far forward its middle is]. */
const cone = (list, n = 16) => loft(list.map(([y, x, f, k, z = 0]) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * Math.PI, s = Math.sin(a); return [Math.cos(a) * x, y, z + s * (s > 0 ? f : k)]; })));

// --- baby -------------------------------------------------------------------------------------------------------------------------------
const PINK = '#f3a9bb', BLUE = '#6fb7dd';
const bonnet = (b) => onHead(b, [
  snout([[5.6, 1.6, 10.4, 13.6], [4.4, 1.6, 11.2, 14.6], [-3, 1.8, 11.2, 14.2], [-8.6, 2, 8.6, 11], [-11.4, 2, 4, 5.6]], 16),
  soft(rope(Array.from({ length: 45 }, (_, i) => { const a = (-68 + i * (316 / 44)) * RAD, wave = Math.cos((i / 2) * Math.PI), k = 1.07 + wave * 0.055; return [Math.cos(a) * 11.4 * k, 1.6 + Math.sin(a) * 14.6 * k, 6 - wave * 0.4]; }), 1.9, 8)),
]);
const ribbon = (b) => onHead(b, [...twice((s) => leaned(egg([s * 4.6, -14.4, 8.4], [4.4, 2.7, 2]), s * 14, [0, -14.4, 0])), egg([0, -14.4, 9], [2, 2, 2.2])]).map((x, i) => ({ ...x, lump: FOAM + 6 + i, least: 1 }));
const dummy = (b) => onHead(b, [soft(snout([[9.6, -6.8, 4.6, 3.2], [13, -6.8, 4.7, 3.3], [14, -6.8, 4.3, 2.9], [14.5, -6.8, 3, 1.8]], 14)), egg([0, -6.8, 15], [2, 2, 1.8]), rope(Array.from({ length: 17 }, (_, i) => { const a = i * 22.5 * RAD; return [Math.sin(a) * 3, -9.4 - Math.cos(a) * -2.8, 16.6]; }), 1.2, 8)]);
const nappy = (b) => {
  const T = trunk(b), h = T.bulk(-6, 8), x = h.half + 1.6, f = h.front + 3.4, k = h.back + 4.6;
  return T.put([stack([[-13.4, x * 0.3, f * 0.36, k * 0.36], [-12.6, x * 0.5, f * 0.6, k * 0.6], [-10, x * 0.78, f * 0.87, k * 0.89], [-6.5, x * 0.95, f * 0.97, k * 0.98], [-2, x * 1.02, f, k], [3, x * 1.01, f * 0.99, k * 0.97], [6.6, x * 0.98, f * 0.94, k * 0.9], [8, x * 0.96, f * 0.9, k * 0.84]], 20), ...twice((s) => crisp(crate([s * x * 0.56, 4.4, f * 0.84], [2.6, 2, 2], 0.8), 40))], 'pelvis', { lump: FOAM + 10, least: 3 });
};

// --- garden gnome -----------------------------------------------------------------------------------------------------------------------
const gnomeHat = (b) => onHead(b, [cone([[4.4, 9, 12, 9.6], [4.6, 11.4, 14.4, 12.4], [8.4, 11.2, 14, 12.2], [16, 9.2, 11.4, 10.4, -0.4], [26, 6.4, 7.6, 7.2, -1.4], [36, 3.6, 4.2, 4, -3.4], [44, 1.2, 1.4, 1.4, -6]]), cone([[3.4, 9, 12, 9.6], [3.4, 12, 15, 13], [7.4, 12, 14.8, 12.9], [7.8, 10, 12, 10]])]);
function whiskers(b, g, { ahead }) {
  // it lies on the belly, as far out as that sticks, and ends above the belt, or it would push the buckle off
  const { eye, k, wide, c } = skull(b), short = Math.min(1, (eye - trunk(b).hips - 13 * CM) / (40 * k * CM)), out = ([full, x, f, back, z]) => { const y = full * short; const h = eye + y * k * CM, on = y < -14 ? (ahead(0, h, 3 * CM) - c[2]) / (wide * CM) + 1.5 : -99; return [y, x, f, back, Math.max(z, on)]; };
  return onHead(b, [soft(cone([[-1.6, 9.4, 3, 6, 4.6], [-6, 11.6, 9, 7, 6], [-12, 12.8, 9, 8, 8], [-19, 12.4, 6, 9, 8], [-26, 10, 5, 8, 8], [-34, 6, 3.6, 6, 8], [-39, 2.8, 2, 4, 8], [-41, 1, 0.9, 1.8, 8]].map(out), 18)),
  ...twice((s) => rope([[s * 0.6, -4.4, 15.6], [s * 4.6, -5.4, 15.4], [s * 8.8, -4.2, 12.8], [s * 11.4, -1.6, 10.4]], [2, 2.7, 2.2, 0.8], 10)).map(soft), egg([0, -1.6, 14.8], [3.3, 3, 3.2], 12), ...both(soft(rope([[1.4, 1.7, 12.4], [2.6, 2.3, 12.2], [5, 2.9, 11.3], [7.2, 2.3, 9.2], [8.2, 1.7, 8]], [0.7, 1.4, 1.6, 1.2, 0.6], 8))),
  ]).map((x, i) => ({ ...x, lump: FOAM + i, least: i < 3 ? 1.5 : Infinity }));
}
const buckle = (y, size = 1) => (b, g, { ahead }) => { const T = trunk(b), z = ahead(0, T.hips + y * T.U, 2 * CM) / T.U; return T.put([hard(crate([0, y, z + 0.4], [4.6 * size, 3.6 * size, 2], 0.8)), hard(crate([0, y, z + 1.6], [2.4 * size, 1.7 * size, 1.7], 0.5))], { pelvis: 0.5, spine_01: 0.5 }, { lump: FOAM + 12, least: 1 }); };
/** Half of a boot seen from the front, from the middle of the sole up: [share of its half width, share of its height]. The sole is flat with a sharp edge, the rest is round. */
const BOOT = [[0.45, 0], [0.86, 0], [1, 0.3], [0.94, 0.64], [0.66, 0.91]];
const bootFeet = onFeet(() => [loft([[-12, 6, 9.4], [-9.6, 7.2, 10.6], [-6.4, 8.3, 11.2], [-2.6, 8.9, 11], [1.4, 8.7, 10.4], [4.8, 7.8, 9.8], [7.4, 6.4, 9], [9.4, 4.6, 7.9], [10.6, 2.6, 6.6]].map(([u, r, h]) => [...BOOT, [0, 1], ...BOOT.toReversed().map(([x, y]) => [-x, y])].map(([x, y]) => [u, y * h, x * r])))]);

// --- muscle -----------------------------------------------------------------------------------------------------------------------------
const TAN = '#d08a52';
const beef = (b, g, { ahead }) => {
  const T = trunk(b), z = (x, y) => ahead(x * T.U, T.hips + y * T.U, 2 * CM) / T.U, w = T.bulk(30, 40).half;
  // a muscle: a low pad with round corners that follows the body under it, so it grows out of the skin and is not a ball stuck on it. [share of its size, share of its height]
  const lump = (x, y, [rx, ry, high]) => {
    // the skin there as one smooth surface through nine of its points: its own facets would show as creases
    const at = [-0.8, 0, 0.8], skin = at.map((u) => at.map((v) => z(x + u * rx, y + v * ry))), mix = (t, l) => { const q = t / 0.8; return (l[0] * q * (q - 1)) / 2 + l[1] * (1 - q * q) + (l[2] * q * (q + 1)) / 2; };
    return soft(loft([[0.86, -1], [1, -0.3], [0.97, 0.22], [0.84, 0.62], [0.6, 0.88], [0.28, 1]].map(([k, up]) => Array.from({ length: 16 }, (_, i) => {
      const a = ((i + 0.5) / 16) * 2 * Math.PI, side = (v) => Math.sign(v) * Math.abs(v) ** 0.75 * k, u = side(Math.cos(a)), v = side(Math.sin(a)); return [x + u * rx, y + v * ry, mix(u, skin.map((l) => mix(v, l))) + up * high];
    }))));
  };
  return [...T.put([...twice((s) => lump(s * w * 0.42, 34, [w * 0.4, 7, 3.6]))], { spine_02: 0.3, spine_03: 0.7 }, { lump: FOAM, least: 1.5 }), ...T.bend([23.4, 16.6, 9.8].flatMap((y) => [1, -1].map((s) => lump(s * 4.5, y, [4.2, 3.2, 2.2]))), { lump: FOAM + 2, least: 1 })];
};
const sweat = (b) => onHead(b, [soft(cone([[4.6, 7.6, 10.4, 7.6], [4.5, 8.8, 12.3, 9.6], [5.3, 9.6, 13.1, 10.4], [6.6, 9.7, 13.1, 10.5], [7.9, 9.4, 12.7, 10.2], [8.7, 8.6, 11.6, 9.3], [8.6, 7.4, 10, 7.4]], 18))]);
const smirk = (b) => onHead(b, [...both(soft(rope([[0.9, 2.4, 12.4], [2, 2.8, 12.4], [4.4, 3.4, 11.8], [6.4, 2.9, 10], [7.4, 2.3, 8.8]], [0.7, 1.4, 1.6, 1.3, 0.6], 8))), ...twice((s) => soft(rope([[s * 0.2, -4.6, 12.6], [s * 1.8, -4.6, 12.5], [s * 3.6, -5.1, 11.9], [s * 5.4, -6.3, 10.7], [s * 6.4, -7.2, 9.8]], [1.4, 1.7, 1.7, 1.2, 0.5], 8)))]);

const LEGS = { bare: 'bottom', top: 7, leg: 0.3, ease: 1.3, hang: 0.4, legHang: 0.4, flare: 0.4, drop: 0.6 };
// (the frog's head sits a little forward, or a heavy chin comes through it)
export const PEOPLE = { bonnet, ribbon, dummy, nappy, gnomeHat, whiskers, gnomeBuckle: buckle(8), champion: buckle(6, 1.5), bootFeet, beef, sweat, smirk, sweatbands: (b) => bands([[-3.4, 5.4], [-3, 6.2], [-1.8, 6.7], [0, 6.8], [1.8, 6.7], [3, 6.2], [3.4, 5.4]], 5)(b).map(soft), croak: (b, g) => bigHead(1.34, FROG)(b, g).map((x) => ({ ...x, pts: x.pts.map(([p, q, r]) => [p, q, r + 1.4 * CM]) })) };
export const PEOPLE_MODES = {
  baby: { label: 'Baby', slot: 'mode', hides: ['bottom', 'feet', 'hair', 'beard'], frame: { head: 1.85, arms: 0.7, legs: 0.6, shoulders: 0.84, waist: 1.24, hips: 1.04, chest: 1.04, hands: 0.92, feet: 0.9, girth: { lowerarm_: [[0, 1.16], [0.4, 1.24], [1, 1]], calf_: [[0, 1.1], [0.4, 1.12], [1, 1]] } }, skin: '#eab694', pose: 'sit', cries: ['WAAAAH!', 'Goo goo.', 'Ga ga?', 'I did a poo.', 'Again! Again!'], sound: 'waah', boop: ['dummy', 0],
    parts: { bonnet: { solid: 'bonnet', bare: 'head' }, ribbon: { solid: 'ribbon', bare: 'head' }, dummy: { solid: 'dummy' }, nappy: { solid: 'nappy' } }, colours: { bonnet: [PINK, WHITE], ribbon: PINK, dummy: [BLUE, '#f4d35e', '#f4d35e'], nappy: [WHITE, BLUE, BLUE] } },
  gnome: { label: 'Garden gnome', slot: 'mode', hides: ['hair', 'beard', 'feet'], frame: { head: 1.42, arms: 0.8, legs: 0.56, waist: 1.42, hips: 1.16, shoulders: 1.02, chest: 1.16, hands: 1.16, feet: 1.12 }, skin: '#e6a985', pose: 'hips', cries: ['Get off my lawn!', 'Gone fishing.', 'Mind the tulips!', 'Hee hee hee!', 'I saw that.'], sound: 'giggle', boop: ['beard', 3],
    parts: { hat: { solid: 'gnomeHat', bare: 'head' }, beard: { solid: 'whiskers' }, buckle: { solid: 'gnomeBuckle', bare: 'top' }, belt: { bare: 'top', top: 11, bottom: 5, ease: 2, hang: 0.7, over: 1.6 }, paws: { solid: 'bootFeet' }, tunic: { bare: 'top', neck: true, bottom: -6, sleeve: 1.84, ease: 1.8, hang: 0.9, flare: 1.6 }, pants: { bare: 'bottom', top: 7, leg: 1.8, ease: 1.3, hang: 0.5, legHang: 0.6, flare: 0.2, drop: 0.8 }, feet: { patch: 'shoe', tall: true, top: 21, ease: 2, toe: 1.6, upper: [[0, 8.6], [0.3, 8.4], [0.54, 7.4], [0.72, 6.4], [1, 5.6]], vamp: [7, 7.6, 10, 10.6], shaft: [[14, 1.8]], spring: 0.4, arch: 1, sole: 2.6, welt: 0.6 } },
    colours: { hat: ['#cf2f2b', '#a52320'], beard: [WHITE, WHITE, WHITE, '#e2846a', WHITE, WHITE], buckle: ['#e5b840', DARK], belt: '#3d2a1e', paws: '#5a3b26', tunic: '#2f6fb4', pants: '#5d7a3a', feet: '#5a3b26', 'feet.sole': DARK } },
  muscle: { label: 'Muscle', slot: 'mode', hides: ['beard'], frame: { head: 0.86, shoulders: 1.46, chest: 1.42, waist: 0.94, hips: 0.84, arms: 1.04, legs: 0.72, hands: 1.2, girth: { upperarm_: [[0, 1.4], [0.5, 2], [1, 1.24]], lowerarm_: [[0, 1.3], [0.3, 1.72], [1, 1.1]], thigh_: [[0, 0.86], [1, 0.76]], calf_: [[0, 0.76], [1, 0.9]] } }, skin: TAN, pose: 'flex', cries: ['GAINS!', 'Never skip leg day. Oops.', 'Do you even lift?', 'SUN’S OUT!', 'Bro.'], sound: 'flex', boop: ['beef', 0],
    parts: { band: { solid: 'sweat', bare: 'head' }, smirk: { solid: 'smirk' }, wrists: { solid: 'sweatbands' }, beef: { solid: 'beef', bare: 'top' }, champion: { solid: 'champion', bare: 'top' }, belt: { bare: 'top', top: 10, bottom: 3, ease: 1.8, hang: 0.3, over: 1.6 }, trunks: LEGS },
    colours: { band: '#d8322f', smirk: '#4a2d1c', wrists: '#d8322f', beef: TAN, champion: ['#e9bd3f', '#d8322f'], belt: DARK, trunks: '#d8322f' } },
  oops: { label: "Wizard's mistake", slot: 'mode', gaze: true, hides: ['hair', 'beard'], hat: { size: 1.3, up: 8.6 }, eyes: false, hands: { long: 1.2, wide: 1.3, thick: 1.25, tip: 1.5 }, skin: '#5fae3f', pose: 'shrug', cries: ['Ribbit?', 'Abraca… oops.', 'I meant to do that.', 'Undo! UNDO!', 'Flies, please.'], sound: 'croak', boop: ['head', 0],
    parts: { hat: { solid: 'wizard', bare: 'head', rim: [[0, 5.2], [90, 4.8], [180, 3.8]], giant: { size: 1.3, up: 8.6 } }, head: { solid: 'croak' },
      belt: { bare: 'any', top: 9, bottom: 4, ease: 1.8, hang: 0.4, over: 1.2 }, robe: { bare: 'any', neck: true, bottom: -6.5, sleeve: 1.84, ease: 1.6, hang: 0.5, flare: 5 }, hem: { bare: 'any', patch: 'skirt', joins: 'robe', from: -6.5, leg: 1.3, ease: 2, flare: 5 } },
    colours: { belt: '#d9b34a', robe: '#4b4a94', hem: '#4b4a94', hat: ['#4b4a94', '#4b4a94', '#d9b34a'], head: FROG_COLOURS } },
};
