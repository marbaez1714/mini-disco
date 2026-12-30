// Clothes for the base bodies. A garment is not a second mesh: the body's own skin is cut along the hems, the covered part
// is pushed out into cloth, and a ledge joins cloth to skin at every hem. So there is no skin left under the clothes to
// poke through, the result is one closed surface, and the cloth bends with the body's own weights.
// Shoes and hair are cut and joined the same way, but their shapes are placed by hand: see patches.js.
// Works from joints and cross-sections, not from point numbers, so one definition fits every body. See src/base/README.md.

import { shaped } from './cuts.js';
import { hangSkirt } from './drape.js';
import { EYE_WEAR, eyesOf, tidyEyes } from './eyes.js';
import { GEAR } from './gear.js';
import { PACKS } from './gear-packs.js';
import { LIMB_WEAR, sever, tidyLimbs } from './limbs.js';
import { blowUp } from './mode-kit.js';
import { MODES, MODE_SOLIDS } from './modes.js';
import { BEARDS, HAIR_MORE, SOFT, STRANDS, TAIL, fallHair, freeHair, resetHair } from './hair-more.js';
import { PATCHES, flat, size } from './patches.js';

const CM = 96.57 / 180;                    // app units per cm on the 180 cm man (every body shares this scale)

/**
 * All lengths in cm. Heights are measured from the hip joint line (the pelvis bone), `leg` and `sleeve` as a share of the
 * thigh or upper arm (0 at the top joint, 1 at the knee or elbow), and on from there as a share of the shin or forearm.
 *   top / bottom  where a garment on the trunk starts and stops (`neck: true`: up to the ring round the base of the neck)
 *   leg, sleeve   how far down the limb it reaches; past the knee or elbow, 2 is the ankle or wrist
 *   slot          one of SLOTS: only one garment of each is worn at a time
 *   also          a second slot it takes up
 *   ease          thickness of the cloth where it lies on the body
 *   hang          cloth always spans hollows (spine, seat, groin); 0 follows the waist in, 1 falls straight down from the
 *                 widest place above (chest, belly, seat)
 *   legHang       the same down each leg
 *   flare         extra width at the end of a sleeve or leg
 *   drop          how far the crotch hangs below the body's
 *   vest, bib, strap   hems of another shape: see cuts.js
 *   over          how far it stands off the garment under it, instead of STEP
 *   open, panel   a front opening, or the outline of a piece sewn on in front: [height, half width] points, on the man (an opening gets as much
 *                 wider or narrower as the trunk is)
 *   from          with `sleeve`: a cuff, from there down to the sleeve's end
 *   parts         several layers worn as one garment, outermost first; `joins` names the layer whose edge a patch shares without a ledge
 *   solid         a hard piece from gear.js, sunk into what it sits on. Headwear: `rim` is how high hair may come under it, by direction
 *                 [0 in front, 180 behind; cm above the eyes], `hides` leaves the hair out
 * Listed from the outside in: a garment higher up is worn over the ones below it.
 * With `patch` (patches.js) the shape is placed by hand instead. Shoes: `top` height of the opening above the floor, `ease`
 * how far they stand off the foot, `toe` the same in front, `upper` height of the shoe's body from heel to toe, `sole` its
 * thickness, `welt` how far it sticks out, `spring` how far its tip is off the floor, `arch` how far the sole lifts in front of the heel, `vamp` heights on top of the forefoot (tip and sides of the toe cap, front and sides of the instep), `tall` a boot (long legs end just below its top), `tucks` they go into it, so it has to stand above them in this list, `shaft` rows of points round the shin, from the top down. Hair: `rows` of points from the hairline up, one number per direction in `columns`
 * (0 the face, 90 the ear, 180 the back): thickness over the skull, or [height above the eyes, distance from the middle of the
 * head, and a direction of its own if need be]. `line`: a hairline of its own, [direction, height]; `pins`: which columns of the
 * first row are corners, sewn to the nearest point of the cut edge. `rise` is how far up each row is (0 hairline, 1 crown), `crown` the thickness there, `least` what a hand leaves of it.
 */
export const GARMENTS = {
  hazmat: { label: 'Hazmat suit', slot: 'outfit', parts: {
    mask: { solid: 'gasmask' },
    pads: { solid: 'kneepads', wide: 6.6, high: 7.4 },
    belt: { top: 11, bottom: 5, ease: 2, hang: 0, over: 2.4 },
    cuffs: { sleeve: 1.98, from: 1.62, ease: 2, flare: 1, over: 1.4 },
    hood: { patch: 'hood', joins: 'suit' },
    suit: { neck: true, sleeve: 1.8, leg: 1.8, ease: 2, hang: 0.3, legHang: 0.55, flare: 0.8, drop: 2.5 },
    boots: { patch: 'shoe', tall: true, top: 25, ease: 2, toe: 1.6, upper: [[0, 9], [0.3, 8.8], [0.54, 7.8], [0.72, 6.4], [1, 5.6]], vamp: [7.4, 8, 10.4, 11], shaft: [[14, 2]], spring: 0.7, arch: 1.8, sole: 3, welt: 0.9 } } },
  hardhat: { label: 'Hard hat', slot: 'head', solid: 'hardhat', rim: [[0, 5.8], [30, 5.6], [60, 4.9], [90, 4.3], [120, 3.7], [150, 3.2], [180, 3]] },
  fullface: { label: 'Motorcycle', slot: 'head', solid: 'fullface', hides: true },
  soldier: { label: 'Soldier', slot: 'head', solid: 'soldier', rim: [[0, 5.8], [30, 5.4], [60, 3.4], [90, -1.6], [120, -2.6], [150, -3], [180, -3.2]] },
  cap: { label: 'Baseball cap', slot: 'head', solid: 'cap', rim: [[0, 4.8], [30, 4.4], [54, 3], [90, 3], [180, 1]] },
  beanie: { label: 'Beanie', slot: 'head', solid: 'beanie', rim: [[0, 4], [30, 3.8], [60, 2.4], [90, 0], [120, -1.6], [180, -3]] },
  cowboy: { label: 'Cowboy hat', slot: 'head', solid: 'cowboy', rim: [[0, 5.2], [90, 5], [180, 3.8]] },
  wizard: { label: 'Wizard hat', slot: 'head', solid: 'wizard', rim: [[0, 5.2], [90, 4.8], [180, 3.8]] },
  knight: { label: 'Knight', slot: 'head', solid: 'knight', hides: true },
  chef: { label: "Chef's hat", slot: 'head', solid: 'chef', rim: [[0, 5], [30, 4.6], [54, 3], [90, 3], [180, 2]] },
  sombrero: { label: 'Sombrero', slot: 'head', solid: 'sombrero', rim: [[0, 5.2], [90, 5], [180, 3.8]] },
  viking: { label: 'Viking', slot: 'head', solid: 'viking', rim: [[0, 5], [30, 4.6], [54, 3], [90, 3], [180, 1]] },
  crown: { label: 'Crown', slot: 'head', solid: 'crown', rim: [[0, 5.2], [30, 4.8], [54, 3.4], [90, 3.4], [180, 2.6]] },
  propeller: { label: 'Propeller cap', slot: 'head', solid: 'propeller', rim: [[0, 4.8], [30, 4.4], [54, 3], [90, 3], [180, 1.2]] },
  saucepan: { label: 'Saucepan', slot: 'head', solid: 'saucepan', rim: [[0, 5], [180, 4]] },
  cone: { label: 'Traffic cone', slot: 'head', solid: 'cone', rim: [[0, 5], [180, 4]] },
  tricorn: { label: 'Tricorn', slot: 'head', solid: 'tricorn', rim: [[0, 5.2], [90, 5], [180, 3.8]] },
  jester: { label: "Jester's cap", slot: 'head', solid: 'jester', rim: [[0, 4.8], [30, 4.4], [54, 3], [90, 3], [180, 1.2]] },
  lampshade: { label: 'Lampshade', slot: 'head', solid: 'lampshade', rim: [[0, 5], [180, 4]] },
  duck: { label: 'Rubber duck', slot: 'head', solid: 'duck', rim: [[0, 4.8], [30, 4.4], [54, 3], [90, 3], [180, 1.6]] },
  cake: { label: 'Cake', slot: 'head', solid: 'cake', rim: [[0, 5], [180, 4]] },
  glasses: { label: 'Glasses', slot: 'eyes', solid: 'glasses' },
  backpack: { label: 'Backpack', slot: 'back', parts: {
    pack: { solid: 'backpack' },
    straps: { ease: 2.3, hang: 0, over: 1.9, strap: { front: [[0.67, 1.2], [0.65, 0.9], [0.68, 0.66], [0.8, 0.54], [1.1, 0.47]], back: [[0.67, 1.2], [0.65, 0.9], [0.68, 0.66], [0.8, 0.54], [1.1, 0.47]], wide: 4.8 } } } },
  jacket: { label: 'Open jacket', slot: 'over', parts: {
    collar: { solid: 'collar' },
    body: { neck: true, bottom: -5, sleeve: 1.88, ease: 2.2, hang: 0.85, flare: 1.2, over: 2, open: [[-5, 13.5], [30, 10.5], [44, 8.5], [52, 6]] } } },
  gilet: { label: 'Gilet', slot: 'over', parts: {
    collar: { solid: 'collar' },
    body: { top: 40, bottom: -5, ease: 2.4, hang: 0.85, over: 2, open: [[-5, 12.5], [30, 9.5], [44, 7.5], [52, 6]], vest: { neck: [[0, -0.3], [1, -0.3]], arm: [[0.54, 1.4], [0.62, 1.1], [0.72, 0.98], [0.9, 0.93], [1.2, 0.98]] } } } },
  coat: { label: 'Long coat', slot: 'over', parts: {
    collar: { solid: 'collar' },
    buttons: { solid: 'buttons', at: [[4.6, 17], [4.6, 0]] },
    belt: { top: 11, bottom: 5.5, ease: 2, hang: 0.7, over: 1.4 },
    body: { neck: true, bottom: -6.5, sleeve: 1.88, ease: 2.2, hang: 0.8, flare: 1.2, over: 2, open: [[20, -3], [24, 0.5], [40, 7.5], [52, 8]] },
    tail: { patch: 'skirt', joins: 'body', from: -6.5, leg: 0.8, ease: 3.8, flare: 3.4 } } },
  wellies: { label: 'Wellies', slot: 'feet', patch: 'shoe', tall: true, tucks: true, top: 38, ease: 2, toe: 1.7, upper: [[0, 9], [0.3, 8.8], [0.54, 7.8], [0.72, 6.4], [1, 5.6]], vamp: [7.4, 8, 10.4, 11], shaft: [[26, 2.2], [14, 2.2]], spring: 0.7, arch: 1.8, sole: 3, welt: 0.9 },
  dungarees: { label: 'Dungarees', slot: 'bottom', parts: {
    straps: { ease: 1.8, hang: 0, over: 1, strap: { front: [[0.62, 1.2], [0.56, 0.95], [0.5, 0.8]], back: [[0.62, 1.2], [0.56, 0.95], [0.26, 0.5], [0.26, 0.3]], wide: 5.4, low: 0.81, backLow: 0.27 } },
    bib: { bottom: 11, ease: 1.8, hang: 0.8, over: 1.2, bib: { high: 0.89, sides: [[0.25, 0.94], [0.6, 0.86], [0.74, 0.78], [0.89, 0.64]] } },
    legs: { top: 13, leg: 1.9, ease: 1.4, hang: 0.5, legHang: 0.7, flare: 0.4, drop: 1.4 } } },
  hoodie: { label: 'Hoodie', slot: 'top', parts: {
    hood: { solid: 'hooddown' },
    pocket: { top: 9.5, bottom: -1, ease: 2.4, hang: 0.8, over: 1.6, panel: [[-1, 12], [9.5, 7.5]] },
    body: { neck: true, bottom: -4.5, sleeve: 1.88, ease: 2.2, hang: 0.8, flare: 0.8 } } },
  tshirt: { label: 'T-shirt', slot: 'top', neck: true, bottom: -4, sleeve: 0.68, ease: 1.3, hang: 0.7, flare: 1.3 },
  longsleeve: { label: 'Long sleeves', slot: 'top', neck: true, bottom: -4, sleeve: 1.86, ease: 1.3, hang: 0.7, flare: 1.3 },
  vest: { label: 'Tank top', slot: 'top', bottom: -4, ease: 1.3, hang: 0.7, vest: { neck: [[0.85, -0.3], [0.88, 0.14], [0.93, 0.29], [1.01, 0.37], [1.2, 0.42]], backNeck: [[0.97, -0.3], [1, 0.14], [1.05, 0.31], [1.2, 0.42]], arm: [[0.56, 1.4], [0.64, 1.04], [0.74, 0.86], [0.9, 0.76], [1.2, 0.8]] } },
  shorts: { label: 'Shorts', slot: 'bottom', top: 7, leg: 0.74, ease: 1.2, hang: 0.5, legHang: 0.7, flare: 0.8, drop: 0.8 },
  trousers: { label: 'Trousers', slot: 'bottom', top: 7, leg: 1.9, ease: 1.2, hang: 0.5, legHang: 0.65, flare: 0.2, drop: 0.8 },
  skirt: { label: 'Skirt', slot: 'bottom', parts: {
    hips: { top: 7, bottom: -6.5, ease: 1.2, hang: 0.5 },
    hem: { patch: 'skirt', joins: 'hips', from: -6.5, leg: 0.9, ease: 1.6, flare: 3.4 } } },
  dress: { label: 'Dress', slot: 'top', also: 'bottom', parts: {
    bodice: { bottom: -6.5, ease: 1.3, hang: 0.3, vest: { neck: [[0.9, -0.3], [0.93, 0.14], [0.98, 0.31], [1.05, 0.4], [1.2, 0.44]], backNeck: [[1, -0.3], [1.03, 0.16], [1.08, 0.34], [1.2, 0.44]], arm: [[0.56, 1.4], [0.64, 1.04], [0.74, 0.9], [0.9, 0.82], [1.2, 0.88]] } },
    hem: { patch: 'skirt', joins: 'bodice', from: -6.5, leg: 0.9, ease: 1.8, flare: 4.5 } } },
  shoes: { label: 'Shoes', slot: 'feet', patch: 'shoe', top: 10.6, ease: 1.4, toe: 1.1, upper: [[0, 7.8], [0.3, 7.6], [0.54, 6.6], [0.72, 5], [1, 4.2]], vamp: [5.6, 6.2, 8.4, 8.8], spring: 0.7, arch: 1.3, sole: 2.4, welt: 0.6 },
  boots: { label: 'Ankle boots', slot: 'feet', patch: 'shoe', tall: true, top: 21, ease: 1.7, toe: 1.3, upper: [[0, 8.6], [0.3, 8.4], [0.54, 7.4], [0.72, 6], [1, 5.2]], vamp: [7, 7.6, 10, 10.6], shaft: [[14, 1.5]], spring: 0.7, arch: 1.8, sole: 3, welt: 0.8 },
  crop: { label: 'Short crop', slot: 'hair', patch: 'hair', least: 1.2, crown: 4.2, columns: [0, 24, 46, 64, 75, 88, 106, 124, 152, 180], rise: [0, 0.26, 0.52, 0.78], rows: [
    [2, 1.5, 1.4, 1.3, 1.2, 1.3, 1.3, 1.3, 1.3, 1.3],
    [5, 4, 2.6, 1.9, 1.6, 1.6, 1.6, 1.6, 1.6, 1.6],
    [6.4, 5.6, 4.4, 3.8, 3.4, 3, 2.6, 2.4, 2.3, 2.3],
    [5.4, 5.2, 4.9, 4.7, 4.6, 4.4, 4.2, 4, 3.8, 3.8]] },
  bob: { label: 'Bob', slot: 'hair', patch: 'hair', least: 1.2, crown: 1.6, line: [[0, 8.6], [14, 7.8], [30, 5.6], [48, 2], [59, -3], [66, -7.6], [90, -8], [120, -7], [150, -6.4], [180, -5.4]], pins: [3, 5], columns: [0, 13, 36, 54, 63, 72, 96, 120, 156, 180], rise: [0, 0.3, 0.56, 0.8], rows: [
    [[8.7, 11.8], [8, 12.9], [4.5, 12.7], [-0.6, 11.9], [-5, 11.5, 62], [-9.8, 11, 66], [-9.6, 11.2], [-7.6, 9.8], [-8, 11], [-5.8, 8.8]],
    [1.3, 3.2, [7.6, 12.8], [2.8, 12.7], [-1.2, 12.5], [-4, 12.2], [-4, 12.4], [-2.6, 10.8], [-3, 12.9], [-1.6, 10.2]],
    [1.6, 3.8, 4.2, 4, 3.8, 3.8, 4, 2.4, 4.4, 1.3],
    [2, 3.8, 4.3, 4.3, 4.2, 4.2, 4.3, 3.2, 4.3, 1.4]] },
  bun: { label: 'Bun', slot: 'hair', patch: 'hair', least: 1.2, crown: 1.7, columns: [0, 24, 46, 64, 75, 88, 106, 124, 152, 180], rise: [0, 0.28, 0.56, 0.84], rows: [
    [1.3, 1.3, 1.3, 1.2, 1.1, 1.3, 1.3, 1.3, 1.3, 1.3],
    [2.2, 2.2, 1.8, 1.6, 1.5, 1.5, 1.4, 1.4, 1.5, 1.5],
    [2.2, 2.2, 2, 1.9, 1.8, 1.7, 1.6, 1.6, 1.6, 1.6],
    [1.9, 1.9, 1.9, 1.9, 1.8, 1.8, 1.7, 1.7, 1.7, 1.7]],
    bun: { row: 3, tilt: 55, off: 0, sink: 7, sides: 8, rings: [[1.4, 4], [4.2, 5.7], [7.2, 4.2]], end: 8.8 } },
  ...HAIR_MORE, ...BEARDS,
  ...LIMB_WEAR,                              // no clothes: which limbs a zombie has lost (limbs.js)
  ...EYE_WEAR,                               // nor these: which way the eyes of a mascot look, and how large they are (eyes.js)
  ...MODES,                                  // last, so their pieces are laid over everything else
};
/** What is worn where, in the order the app shows it. */
export const SLOTS = { mode: 'Mode', outfit: 'Outfit', head: 'Headwear', eyes: 'Eyewear', back: 'Back', over: 'Jacket', top: 'Top', bottom: 'Bottom', feet: 'Feet', hair: 'Hair', beard: 'Beard' };
const HEM = 40;                            // degrees: the edge of a hem stays sharp from this fold on, all along it (`crisp`, see smooth.js). The cloth between the hems has no sharp edges at all
const SOLE = 52;                           // the same for the sole of a shoe, which runs round a narrow heel
const STOUT = 16.3;                        // half the width of the man's trunk 25 cm above the hips
const STEP = 1.1 * CM;                     // how far an outer garment stands off the one under it, at least
const SNAP = 0.16;                         // a hem this close to a corner of the body uses the corner instead of cutting a sliver

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const unit = (n) => { const l = size(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
/** Value at x on a line through [x, value] points. */
const along = (pts, x) => { let i = 1; while (i < pts.length - 1 && x > pts[i][0]) i++; const [a, b] = [pts[i - 1], pts[i]]; return lerp(a[1], b[1], Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])))); };

/** A garment that takes a second slot too (`also`: a dress is top and bottom in one) and one in that slot do not go together: the last one put on stays. */
const twice = (by, id) => { const { slot, also } = GARMENTS[id]; if (also) delete by[also]; for (const k in by) if (GARMENTS[by[k]].also === slot) delete by[k]; };
/** Keep only garments that exist, in wearing order; of two in the same slot, the one asked for last. An outfit goes with nothing else. */
export const tidy = (ids) => {
  let by = {};
  for (const id of Array.isArray(ids) ? ids : []) if (Object.hasOwn(GARMENTS, id)) { const { slot } = GARMENTS[id]; if (slot === 'outfit') by = {}; else delete by.outfit; by[slot] = id; twice(by, id); }
  tidyLimbs(by, GARMENTS[by.mode]?.limbs); tidyEyes(by, GARMENTS[by.mode]?.gaze);
  return Object.keys(GARMENTS).filter((id) => by[GARMENTS[id].slot] === id);
};
/** The layers to make for these garments, from the outside in, fitted to each other: {name: garment or part of one}. */
function layers(b, ids) {
  const L = {}, gaze = eyesOf(ids); ids = ids.filter((id) => !GARMENTS[id].limb && !EYE_WEAR[id]);
  for (const id of ids) { const { parts, ...g } = GARMENTS[id]; if (!parts) L[id] = g; else for (const [n, p] of Object.entries(parts)) L[`${id}.${n}`] = p.joins ? { ...p, joins: `${id}.${p.joins}` } : p; }
  // hair under a helmet: gone, or trimmed to fit (it is still being worn, so it comes back)
  const hat = Object.values(L).find((g) => g.hides || g.rim);
  if (hat) for (const n in L) if (L[n].patch === 'hair' || L[n].strand) { if (hat.hides) delete L[n]; else L[n] = { ...L[n], under: hat.rim, bun: undefined }; }
  // clown mode: its own shoes, a ruff where a collar was, no tiny hat on top of a real one, and only the nose on a helmet
  if (L['clown.nose']) {
    for (const n of ['shoes', 'boots', 'wellies', 'hoodie.hood', 'jacket.collar', 'gilet.collar', 'coat.collar']) delete L[n];
    if (ids.some((id) => GARMENTS[id].slot === 'head')) delete L['clown.hat']; if (hat?.hides) delete L['clown.grin'], delete L['clown.tufts'];
  }
  // the other modes: what they hide, and what still fits a giant head (see modes.js)
  const mode = ids.find((id) => GARMENTS[id].slot === 'mode'), M = GARMENTS[mode], of = (n) => ids.find((id) => n === id || n.startsWith(id + '.'));
  if (M?.gaze && gaze) L[`${mode}.head`] = { ...L[`${mode}.head`], gaze };
  if (mode && mode !== 'clown') {
    const covered = { any: ids.some((id) => ['top', 'over', 'bottom'].includes(GARMENTS[id].slot)), top: ids.some((id) => (/^(top|over)$/.test(GARMENTS[id].slot) || id === 'dungarees') && !M.hides?.includes(GARMENTS[id].slot)), bottom: ids.some((id) => (GARMENTS[id].slot === 'bottom' || GARMENTS[id].also === 'bottom') && !M.hides?.includes(GARMENTS[id].slot)), head: ids.some((id) => GARMENTS[id].slot === 'head') };
    for (const n in L) {
      const { slot, also } = GARMENTS[of(n)] ?? {}, fits = slot === 'head' ? M.hat : slot === 'eyes' ? M.eyes : undefined;
      if (slot === 'mode' ? covered[L[n].bare] : M.hides?.includes(slot) || M.hides?.includes(also) || fits === false || (fits && L[n].hides)) delete L[n];
      else if (fits) L[n] = { ...L[n], giant: fits };
      else if (M.ragged && slot !== 'mode' && (L[n].sleeve || L[n].leg) && !L[n].patch && !L[n].from) L[n] = { ...L[n], ragged: M.ragged, ...(L[n].sleeve > 0.4 && { sleeve: L[n].sleeve - 0.12 }), ...(L[n].leg > 0.4 && { leg: Math.min(L[n].leg - 0.2, 1.45) }) };
    }
  }
  if (L['hoodie.hood']) delete L['jacket.collar'], delete L['gilet.collar'], delete L['coat.collar'];           // the hood lies over the jacket
  if (L['coat.tail'] && Object.keys(L).filter((n) => L[n].patch === 'skirt').length > 1) { delete L['coat.tail']; L['coat.body'] = { ...L['coat.body'], bottom: -4.5 }; }      // over a skirt or dress the coat ends at the hips
  // a skirt is sewn on all round above where the legs part, however short the trunk is
  for (const n in L) if (L[n].patch === 'skirt') {
    let part = Infinity; for (let v = 0; v < b.count; v++) if (Math.abs(b.pos[v * 3]) < 0.5 * CM && b.pos[v * 3 + 1] > b.head.calf_l.y) part = Math.min(part, b.pos[v * 3 + 1]);
    const from = Math.max(L[n].from, (part - b.head.pelvis.y) / CM + 1.3), { joins } = L[n]; if (!(from > L[n].from)) continue;
    // and what is worn over it ends as far from that edge as it always does
    const up = from - L[n].from; L[n] = { ...L[n], from }; for (const o in L) if (L[o].bottom < 0) L[o] = { ...L[o], bottom: o === joins ? from : L[o].bottom + up };
  }
  // long legs end just below the top of a tall boot. One that they go into stays below the knee. The hem of a torn leg (`ragged`) may not cross the rim: it runs on into such a boot, and stays clear above any other, however short the shin
  const boot = Object.keys(L).find((n) => L[n].patch === 'shoe' && L[n].tall), k = b.head.calf_l.y, a = b.head.foot_l.y;
  if (boot) {
    if (L[boot].tucks) L[boot] = { ...L[boot], top: Math.min(L[boot].top, lerp(a, k, 0.75) / CM) };
    const { top, tucks } = L[boot]; for (const n in L) if (L[n].leg > 1) { const torn = L[n].ragged ?? 0, end = torn && !tucks ? top + torn + 2 : top - 1.5 - torn, leg = 1 + (k - end * CM) / (k - a); L[n] = { ...L[n], leg: torn && tucks ? leg : Math.min(L[n].leg, leg), tuck: tucks }; }
  }
  return L;
}

// --- cross-sections ---------------------------------------------------------------------------------------------------
/** The convex outline of [x, z] points, as x, z, x, z, ... */
function hullOf(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const out = [];
  for (let turn = 0; turn < 2; turn++, pts.reverse()) {
    const h = []; let n = 0;
    for (const p of pts) { while (n > 1 && (h[n - 1][0] - h[n - 2][0]) * (p[1] - h[n - 2][1]) - (h[n - 1][1] - h[n - 2][1]) * (p[0] - h[n - 2][0]) <= 0) n--; h[n++] = p; }
    for (let i = 0; i < n - 1; i++) out.push(h[i][0], h[i][1]);
  }
  return Float64Array.from(out);
}
/** Convex outlines of part of the body, one every `gap` units of height from y0 to y1. */
function outlines(pos, tris, y0, y1, gap = 1) {
  const out = []; for (let y = y0; y <= y1; y += gap) out.push({ y, pts: [] });
  for (const t of tris) {
    const p = pos[t[0] * 3 + 1], q = pos[t[1] * 3 + 1], r = pos[t[2] * 3 + 1], high = Math.max(p, q, r);
    for (let n = Math.max(0, Math.floor((Math.min(p, q, r) - y0) / gap) - 1); n < out.length && out[n].y < high; n++) for (let k = 0; k < 3; k++) {
      const { y, pts } = out[n], a = t[k] * 3, b = t[(k + 1) % 3] * 3, u = pos[a + 1] - y, v = pos[b + 1] - y;
      if (u * v < 0) { const s = u / (u - v); pts.push([lerp(pos[a], pos[b], s), lerp(pos[a + 2], pos[b + 2], s)]); }
    }
  }
  return out.map(({ y, pts }) => ({ y, hull: pts.length > 2 ? hullOf(pts) : new Float64Array(0) }));
}
/** Distance from (cx, cz) to the outline along the unit direction (dx, dz). */
function reach(hull, cx, cz, dx, dz) {
  const n = hull.length; if (!n) return 0;
  let far = 0, ax = hull[n - 2], az = hull[n - 1], u = dx * (az - cz) - dz * (ax - cx);
  for (let i = 0; i < n; i += 2) {
    const bx = hull[i], bz = hull[i + 1], v = dx * (bz - cz) - dz * (bx - cx);
    if (!(u > 1e-3 && v > 1e-3) && !(u < -1e-3 && v < -1e-3)) {                       // else both ends are on the same side of the line
      const ex = bx - ax, ez = bz - az, det = ex * dz - ez * dx, x = ax - cx, z = az - cz;
      if (Math.abs(det) >= 1e-9) { const r = (ex * z - ez * x) / det, s = (dx * z - dz * x) / det; if (s >= -1e-6 && s <= 1 + 1e-6 && r > far) far = r; }
    }
    ax = bx; az = bz; u = v;
  }
  return far;
}
/** How far out cloth lies at height y, seen along one direction from the middle of each slice: between the outline here (hang 0) and the
 *  widest one from here up to `top` (hang 1), and never inside the skin at `r`. */
function drape(slices, y, top, dx, dz, r, hang) {
  let own = 0, wide = 0;
  for (const s of slices) {
    if (s.y < y - 0.5 || (s.y > top && s.y > y + 0.5)) continue;
    const d = reach(s.hull, s.x, s.z, dx, dz); if (d > wide) wide = d; if (s.y <= y + 0.5 && d > own) own = d;
  }
  return lerp(Math.max(r, own), Math.max(r, wide), hang);
}

// --- what every garment needs to know about a body -----------------------------------------------------------------------
const measured = new WeakMap();
function measure(b) {
  if (measured.has(b)) return measured.get(b);
  const { pos, idx, si, sw, count, skinNames, head } = b, nB = skinNames.length;
  const has = (re) => skinNames.map((n, i) => (re.test(n) ? i : -1)).filter((i) => i >= 0);
  const armBones = has(/^(upperarm|uptwist|lowerarm|hand)_/), neckBones = has(/^(neck_01|head)$/);
  const W = new Float32Array(count * nB), exact = new Float64Array(nB), arms = { l: [], r: [] }, inArm = [];
  const share = (w, bones) => { let s = 0; for (const i of bones) s += w[i]; return s; };
  for (let v = 0; v < count; v++) {
    exact.fill(0); for (let k = 0; k < 4; k++) { W[v * nB + si[v * 4 + k]] += sw[v * 4 + k]; exact[si[v * 4 + k]] += sw[v * 4 + k]; }
    inArm.push(share(exact, armBones) > 0.5);
  }
  // asked for time and again: remembered on the list of weights itself
  const arm = (w) => (w.arm ??= share(w, armBones)), neck = (w) => (w.neck ??= share(w, neckBones));
  // the points of the skin: place, corrective, normal, weights
  const normals = new Float64Array(count * 3), points = [], trunk = [], legs = { l: [], r: [] };
  for (let t = 0; t < idx.length; t += 3) {
    const i = idx[t] * 3, j = idx[t + 1] * 3, k = idx[t + 2] * 3, ux = pos[j] - pos[i], uy = pos[j + 1] - pos[i + 1], uz = pos[j + 2] - pos[i + 2], vx = pos[k] - pos[i], vy = pos[k + 1] - pos[i + 1], vz = pos[k + 2] - pos[i + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const a of [i, j, k]) { normals[a] += x; normals[a + 1] += y; normals[a + 2] += z; }
  }
  for (let v = 0; v < count; v++) points.push({ p: [...pos.subarray(v * 3, v * 3 + 3)], c: [...b.corr.subarray(v * 3, v * 3 + 3)], n: unit([...normals.subarray(v * 3, v * 3 + 3)]), w: W.subarray(v * nB, v * nB + nB), mix: b.mix[v] });
  // the crotch: the lowest point on the centre line
  let crotch = Infinity; for (let v = 0; v < count; v++) if (Math.abs(pos[v * 3]) < 1e-3) crotch = Math.min(crotch, pos[v * 3 + 1]);
  for (let t = 0; t < idx.length; t += 3) {
    const T = [idx[t], idx[t + 1], idx[t + 2]]; if (T.every((v) => inArm[v])) arms[pos[T[0] * 3] >= 0 ? 'l' : 'r'].push(T.map((v) => points[v].p));
    if ((arm(points[T[0]].w) + arm(points[T[1]].w) + arm(points[T[2]].w)) / 3 > 0.4) continue;
    trunk.push(T);
    const x = pos[T[0] * 3] + pos[T[1] * 3] + pos[T[2] * 3];
    if (T.some((v) => pos[v * 3 + 1] < crotch)) legs[x > 0 ? 'l' : 'r'].push(T);
  }
  const chest = head.upperarm_l.y - 2 * CM, z0 = head.spine_02.z, shin = (s) => head['calf_' + s].y - Math.floor(head['calf_' + s].y - head['foot_' + s].y);
  const middle = (list, at) => { for (const s of list) [s.x, s.z] = at(s.y); return list; };
  /** The middle of a leg at height y. */
  const legAt = (s) => (y) => { const low = y < head['calf_' + s].y, a = head[(low ? 'calf_' : 'thigh_') + s], c = head[(low ? 'foot_' : 'calf_') + s], t = (y - a.y) / (c.y - a.y); return [lerp(a.x, c.x, t), lerp(a.z, c.z, t)]; };
  // the neckline: where the skin begins to follow the neck, evened out to one smooth line round it. Its height by direction, as a + b cos + c cos2
  const nz = head.neck_01.z, edges = [0, 0, 0].map(() => [0, 0, 0, 0]), way = (p) => { const x = p[0], z = p[2] - nz, c = z / (flat(x, z) || 1); return [1, c, 2 * c * c - 1]; };
  for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = points[idx[t + k]], c = points[idx[t + (k + 1) % 3]], u = neck(a.w) - 0.349, v = neck(c.w) - 0.349; if (u * v >= 0) continue;
    const p = a.p.map((x, i) => lerp(x, c.p[i], u / (u - v))), d = way(p); for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) edges[i][j] += d[i] * d[j]; edges[i][3] += d[i] * p[1]; }
  }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (j !== i) { const f = edges[j][i] / edges[i][i]; for (let k = i; k < 4; k++) edges[j][k] -= f * edges[i][k]; }
  const high = edges.map((e, i) => e[3] / e[i]), throat = (p) => { const d = way(p); return high[0] + high[1] * d[1] + high[2] * d[2] - p[1]; };
  const cuts = new Map();
  const m = {
    nB, points, arms, arm, /** How far below the neckline a point lies. */ throat, crotch, chest, z0, hips: head.pelvis.y, legAt: { l: legAt('l'), r: legAt('r') }, straight: new Map(), kept: new Map(),
    trunk: middle(outlines(pos, trunk, crotch, chest, 1), () => [0, z0]), legs: Object.fromEntries(['l', 'r'].map((s) => [s, middle(outlines(pos, legs[s], shin(s), crotch, 1), legAt(s))])),
    /** The outline of all but the arms at height y, seen from the middle. */
    outline: (y) => { if (!cuts.has(y)) cuts.set(y, outlines(pos, trunk, y, y)[0].hull); const hull = cuts.get(y); return (dx, dz) => reach(hull, 0, z0, dx, dz); },
  };
  const [belly] = outlines(pos, trunk, m.hips + 25 * CM, m.hips + 25 * CM); m.stout = Math.max(...belly.hull.filter((_, i) => i % 2 === 0)) / CM / STOUT;      // how wide the trunk is next to the man's
  measured.set(b, m);
  return m;
}

/** A long sleeve does not follow the hollow of the elbow or the swell of the forearm: how much to add at each place along the
 *  arm to make its outline run straight from one widest place to the next. */
function straight(arm, tris) {
  const N = 14, from = 0.45 * arm.elbow, step = (arm.end - from) / N, sum = new Float64Array(N + 1), of = new Float64Array(N + 1);
  for (const [P, Q, R] of tris) for (const [x, y] of [[1 / 3, 1 / 3], [0.6, 0.2], [0.2, 0.6], [0.2, 0.2]]) {
    const p = [P[0] + x * (Q[0] - P[0]) + y * (R[0] - P[0]), P[1] + x * (Q[1] - P[1]) + y * (R[1] - P[1]), P[2] + x * (Q[2] - P[2]) + y * (R[2] - P[2])], { S, d, start, along } = arm.part(p), a = along(p), i = Math.round((a - from) / step); if (i < 0 || i > N) continue;
    sum[i] += size(p[0] - S.x - d.x * (a - start), p[1] - S.y - d.y * (a - start), p[2] - S.z - d.z * (a - start)); of[i]++;
  }
  const at = [...sum.keys()].filter((i) => of[i]).map((i) => [from + i * step, sum[i] / of[i]]), top = [];
  for (const p of at) { while (top.length > 1 && (top.at(-1)[1] - top.at(-2)[1]) * (p[0] - top.at(-2)[0]) <= (p[1] - top.at(-2)[1]) * (top.at(-1)[0] - top.at(-2)[0])) top.pop(); top.push(p); }
  return (t) => (at.length < 3 || t < from ? 0 : Math.max(0, along(top, t) - along(at, t)) + 0.8 * CM * Math.exp(-(((t - arm.elbow) / (0.14 * arm.end)) ** 2)));
}

// --- a garment on a body: where it is, and where its cloth goes ---------------------------------------------------------------
function tailor(b, g) {
  const m = measure(b), H = b.head, sideOf = (p) => (p[0] >= 0 ? 'l' : 'r');
  const armOf = Object.fromEntries(['l', 'r'].map((s) => {
    const bone = (from, to, start) => { const S = H[from + s], d = H[to + s].clone().sub(S), len = d.length(); d.normalize(); return { S, d, len, start, along: (p) => start + (p[0] - S.x) * d.x + (p[1] - S.y) * d.y + (p[2] - S.z) * d.z }; };
    const upper = bone('upperarm_', 'lowerarm_', 0), fore = bone('lowerarm_', 'hand_', upper.len), E = fore.S, across = upper.d.clone().add(fore.d);
    const part = (p) => ((p[0] - E.x) * across.x + (p[1] - E.y) * across.y + (p[2] - E.z) * across.z > 0 ? fore : upper);      // which side of the elbow
    return [s, { elbow: upper.len, part, along: (p) => part(p).along(p), end: g.sleeve > 1 ? upper.len + (g.sleeve - 1) * fore.len : (g.sleeve ?? 0) * upper.len, from: g.from ? upper.len + (g.from - 1) * fore.len : 0, last: g.sleeve > 1 ? fore : upper }];
  }));
  const fill = g.sleeve > 1 ? Object.fromEntries(['l', 'r'].map((s) => { const key = s + g.sleeve; if (!m.straight.has(key)) m.straight.set(key, straight(armOf[s], m.arms[s])); return [s, m.straight.get(key)]; })) : null;
  const legEnd = Object.fromEntries(['l', 'r'].map((s) => [s, g.leg > 1 ? lerp(H['calf_' + s].y, H['foot_' + s].y, g.leg - 1) : lerp(H['thigh_' + s].y, H['calf_' + s].y, g.leg)])), top = m.hips + (g.top ?? 0) * CM, bottom = m.hips + (g.bottom ?? 0) * CM;
  const cut = g.vest || g.bib || g.strap ? shaped(b, g, { hips: m.hips, z0: m.z0, arm: m.arm, throat: m.throat, bottom }) : null;
  /** A torn hem (`ragged`) runs up and down. */
  const jag = g.ragged ? (p) => g.ragged * CM * Math.sin(p[0] * 1.2 + p[2] * 0.9) : () => 0;
  /** Half the width of the front opening, or of a panel, at height y. Without sleeves to hold it the opening stays in front of a narrow waist. */
  const half = (y) => {
    const w = along(g.open ?? g.panel, (y - m.hips) / CM) * CM * (g.open ? m.stout : 1); if (!cut) return w;
    const { hull } = m.trunk[Math.min(m.trunk.length - 1, Math.max(0, Math.round(y - m.trunk[0].y)))]; return Math.min(w, 0.8 * (reach(hull, 0, m.z0, 1, 0) || Infinity));
  };
  /** The front opening of a jacket, or a panel sewn on in front. */
  const front = (p) => {
    const x = Math.abs(p[0]) - half(p[1]);
    return g.open ? [p[2] < m.z0 && x < 0 ? 9 : x, 'open'] : [p[2] < m.z0 && x < 0 ? -9 : -x, 'open'];
  };
  /** Distance inside the garment, in units (negative: bare), and which hem is the nearest. `only`: from one of its two ends. */
  const edge = (p, w, only) => {
    if (cut) { if (only <= cut.ends || !g.open) return cut.edge(p, w, only); const z = front(p), a = only ? z : cut.edge(p, w); return z[0] < a[0] ? z : a; }      // an opening comes after the hems of its own
    const s = sideOf(p), arm = m.arm(w);
    if (arm > 0.5) {
      if (only === 3) return [9, 'none'];
      if (!g.sleeve) return [-9, 'none'];
      const t = armOf[s].along(p), out = armOf[s].end - t + jag(p), start = t - armOf[s].from; return g.from && (only ? only === 1 : start < out) ? [start, 'cuff'] : [out, 'sleeve'];
    }
    if (g.from) return [-9, 'none'];
    if (only === 3) return front(p);
    const up = g.neck ? [m.throat(p), 'neck'] : [top - p[1], 'top'];
    const down = g.leg ? [p[1] - legEnd[s] + jag(p), 'leg'] : [p[1] - bottom, 'bottom'];
    const [a, z] = [(only ? only === 1 : up[0] < down[0]) ? up : down, !only && (g.open || g.panel) && edge(p, w, 3)];
    return z && z[0] < a[0] ? z : a;
  };
  /** The cloth over a skin point `p` with weights `w` and normal `n`. `hem`: which hem it lies on, if any. */
  const cloth = (p, w, n, hem) => {
    const s = sideOf(p), arm = m.arm(w), e = g.ease * CM, q = [p[0] + n[0] * e, p[1] + n[1] * e, p[2] + n[2] * e];
    /** Out from (cx, cz), to where `target` says cloth lies in that direction. */
    const push = (cx, cz, target, k) => {
      const dx = p[0] - cx, dz = p[2] - cz, r = flat(dx, dz) || 1, now = ((q[0] - cx) * dx + (q[2] - cz) * dz) / r, by = Math.max(0, target(dx / r, dz / r, r) - now) * k;
      q[0] += (dx / r) * by; q[2] += (dz / r) * by;
    };
    if (arm > 0.5) {
      const a = armOf[s], { S, d, start, along: far } = a.part(p), t = far(p), f = (g.flare ?? 0) * CM * smooth(0.25, 1, t / a.end) + (fill ? fill[s](t) : 0);
      const x = p[0] - S.x - d.x * (t - start), y = p[1] - S.y - d.y * (t - start), z = p[2] - S.z - d.z * (t - start), l = size(x, y, z) || 1;
      q[0] += (x / l) * f; q[1] += (y / l) * f; q[2] += (z / l) * f;
    } else if (g.leg && p[1] < m.crotch) {
      const [cx, cz] = m.legAt[s](p[1]), f = (g.flare ?? 0) * CM * smooth(m.crotch, legEnd[s], p[1]), knee = H['calf_' + s].y;
      // down to the knee it narrows with the thigh; from there it falls straight, over the widest part of the calf
      const fall = (dx, dz, r) => (p[1] >= knee ? drape(m.legs[s], p[1], m.crotch - 1, dx, dz, r, g.legHang) : Math.max(drape(m.legs[s], knee, m.crotch - 1, dx, dz, 0, g.legHang), drape(m.legs[s], p[1], knee, dx, dz, r, 1)));
      const slim = (r, out) => (g.tuck ? lerp(out, r + e, smooth(knee, legEnd[s], p[1])) : out);                            // going into a boot it closes round the shin
      push(cx, cz, (dx, dz, r) => slim(r, fall(dx, dz, r) + e + f), 1);
      const gap = 0.7 * CM; if (Math.abs(q[0]) < gap || q[0] * p[0] < 0) q[0] = Math.sign(p[0]) * gap;      // the legs stay two legs
    } else if (p[1] < m.chest) {
      const under = (g.leg ? 1 : g.neck ? 0 : 0.15) * smooth(0.05, 0.5, -n[1]) * smooth(m.crotch + 6 * CM, m.crotch, p[1]);          // the underside of the crotch, which only trouser legs cover: a hem above it hangs straight past, that of a skirt or dress nearly so (quite straight, it slides off the raised knee of a hero landing)
      const off = (1 - smooth(0.2, 0.5, arm)) * (1 - under), y = Math.max(p[1], m.crotch + 1);
      push(0, m.z0, (dx, dz, r) => drape(m.trunk, y, g.neck ? m.chest : top, dx, dz, r, g.hang) + e, off);
      if (hem === 'bottom') { const dx = p[0], dz = p[2] - m.z0, r = flat(dx, dz) || 1, by = ((q[0] * dz - (q[2] - m.z0) * dx) / r) * off; q[0] -= (dz / r) * by; q[2] += (dx / r) * by; }      // straight out: in the fold between the legs the skin faces sideways, and the hem would double back
      q[1] -= (g.drop ?? 0) * CM * under;
    }
    if (hem === 'neck') { const x = p[0], z = p[2] - H.neck_01.z, l = flat(x, z) || 1; q[0] += (x / l) * CM; q[1] += m.throat(p); q[2] += (z / l) * CM; }      // the collar stands off the neck
    if (hem === 'open') { q[0] = Math.sign(p[0]) * half(p[1]); if (Math.abs(p[1] - bottom) < 0.01) q[1] = bottom; if (!g.neck && Math.abs(p[1] - top) < 0.01) q[1] = top; }
    // hems are cut straight: slide the edge onto its plane
    if (hem === 'top') q[1] = top; else if (hem === 'bottom') q[1] = bottom; else if (hem === 'leg') { if (!g.ragged) q[1] = legEnd[s]; }
    else if ((hem === 'sleeve' && !g.ragged) || hem === 'cuff') { const a = armOf[s], by = (hem === 'cuff' ? a.from : a.end) - a.last.along(q); for (let i = 0; i < 3; i++) q[i] += a.last.d.getComponent(i) * by; }
    return q;
  };
  // A long sleeve or leg follows the forearm or shin only: a turned hand or foot does not drag its hem along.
  const swap = [['hand_', 'lowerarm_', g.sleeve], ['foot_', 'calf_', g.leg]].flatMap(([from, to, far]) => (far > 1 ? ['l', 'r'].map((s) => [b.skinNames.indexOf(from + s), b.skinNames.indexOf(to + s)]) : []));
  const follow = (from) => { const w = new Array(m.nB); for (let i = 0; i < m.nB; i++) w[i] = from[i]; for (const [from, to] of swap) { w[to] += w[from]; w[from] = 0; } return w; };
  // Points round a covered knee or elbow, which must keep all their rings to bend round.
  const bends = [['lowerarm_', g.sleeve], ['calf_', g.leg]].flatMap(([n, far]) => (far > 1 ? ['l', 'r'].map((s) => b.skinNames.indexOf(n + s)) : []));
  const bend = (w) => bends.some((i) => w[i] > 0.03 && w[i] < 0.97);
  return { edge, cloth, follow, bend, ends: cut ? cut.ends + (g.open ? 1 : 0) : g.open || g.panel ? 3 : 2 };
}

// --- smoothing ------------------------------------------------------------------------------------------------------------
// Cloth keeps as many facets as the body under it, but without the small creases left by the muscles. First the
// shape: on a finely split copy the creases are eased out, hems along their own line only, so they stay straight and crisp.
// Then the facets: the unsplit triangles are laid on that shape and tidied (see planes). Bare skin is not touched.
const PASSES = 60, BLEND = 8;                // rounds of easing for the shape and for the skin weights
const FACET = 0.8 * CM;                        // cloth points closer than this are merged where the cloth is nearly flat. Not bigger: points left with many facets show as stars
const CALM = 24, SHIFT = 1.2 * CM, FOLDED = 0.5;      // rounds of easing the facets, how far a point may move for it, and when one by a hem counts as folded over (cosine)
const PULL = 0.2;                            // sleeve points whose bone weights differ more than this are never merged: they part when the arm moves
const THIN = 0.8 * CM;                       // easing never brings the cloth nearer to the skin than this
const KEEP = 3, GIVEN = 12;                  // how many shapes of each garment are remembered; numbers per point before its weights: place, skin under it, corrective, mix, in an arm?, held?
/** Are two lists the same to the last bit? */
const same = (a, b) => { if (a.length !== b.length) return false; const x = new Int32Array(a.buffer), y = new Int32Array(b.buffer); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; };
// Most of the time it takes to dress goes into this, so it works on flat lists of numbers, and one garment at a time: they do not touch each
// other here, so one that lies the same as before (only the hat was changed) is not worked out again.
// The order of every sum and of every choice between equals is part of the shape: mind it when changing something.
function soften(nodes, tris, kept) {
  const nB = nodes[0].w.length, step = GIVEN + nB, own = new Int32Array(nodes.length).fill(-1), cloths = new Map(), bare = [];
  tris.forEach(({ v, on }, t) => { if (!on) return; let g = cloths.get(on); if (!g) cloths.set(on, (g = { list: [], old: [] })); g.list.push(t); for (const i of v) if (own[i] < 0) own[i] = g.old.push(i) - 1; });
  for (const g of cloths.values()) g.own = g.list.length;
  // the ledges and patches next to it, which stay as they are, come after its own facets
  tris.forEach(({ v, on }, t) => { if (!on) for (const i of v) { if (own[i] < 0) (bare[i] ??= []).push(t); else { const { list } = cloths.get(nodes[i].on); if (list.at(-1) !== t) list.push(t); } } });
  for (const [on, g] of cloths) {
    const { list, old } = g, V = new Int32Array(list.length * 3), X = new Float64Array(old.length * step), before = kept.get(on) ?? [];
    list.forEach((t, n) => { const { v } = tris[t]; for (let k = 0; k < 3; k++) V[n * 3 + k] = nodes[v[k]].on === on ? own[v[k]] : -1; });
    old.forEach((i, n) => { const { p, s, c, w, mix, arm, hold } = nodes[i], o = n * step; for (let k = 0; k < 3; k++) { X[o + k] = p[k]; X[o + 3 + k] = s[k]; X[o + 6 + k] = c[k]; } X[o + 9] = mix; X[o + 10] = arm > 0.5 ? 1 : 0; X[o + 11] = hold ? 1 : 0; for (let k = 0; k < nB; k++) X[o + GIVEN + k] = w[k]; });
    g.new = before.find((x) => x.own === g.own && same(x.V, V) && same(x.X, X));
    if (!g.new) { g.new = { own: g.own, V, X, ...planes(ease(V, X, step, g.own), V, step, g.own) }; kept.set(on, [g.new, ...before].slice(0, KEEP)); }
    const { Y, F } = g.new;
    old.forEach((i, n) => { const o = n * step, at = nodes[i]; at.p = [Y[o], Y[o + 1], Y[o + 2]]; at.c = [Y[o + 6], Y[o + 7], Y[o + 8]]; at.mix = Y[o + 9]; for (let k = 0; k < nB; k++) at.w[k] = Y[o + GIVEN + k]; });
    for (let n = 0; n < g.own; n++) tris[list[n]].v = [old[F[n * 3]], old[F[n * 3 + 1]], old[F[n * 3 + 2]]];
  }
  // what is left, point by point
  const seen = new Uint8Array(tris.length), faces = [], to = new Int32Array(nodes.length).fill(-1), left = [], from = [], near = [], take = (t) => { if (!seen[t]) { seen[t] = 1; faces.push(tris[t]); } };
  nodes.forEach(({ on }, i) => { if (own[i] < 0) bare[i]?.forEach(take); else { const g = cloths.get(on), { at, ends } = g.new; for (let e = ends[own[i]]; e < ends[own[i] + 1]; e++) take(g.list[at[e]]); } });
  for (const t of faces) t.v = t.v.map((i) => { if (to[i] < 0) { to[i] = left.push(nodes[i]) - 1; from.push(i); near.push([]); } return to[i]; });
  const link = (a, c) => { if (!near[a].includes(c)) near[a].push(c); }; for (const { v, on, patch } of faces) if (on || patch) for (let k = 0; k < 3; k++) { const a = v[k], c = v[(k + 1) % 3]; link(a, c); link(c, a); }
  return { nodes: left, faces, near, from };
}
/** Eases one garment: the first `T` triangles of `V`, with `step` numbers per point in `X`. Returns the same numbers, eased. */
function ease(V, X, step, T) {
  // the copy: the points, and one more in the middle of each edge. Edges by their lower end; `sides`: 1 up, 2 down, 3 a triangle on either side
  const n0 = X.length / step, first = new Int32Array(n0).fill(-1), after = new Int32Array(T * 3), ends = new Int32Array(T * 6), sides = new Uint8Array(T * 3), mid = new Int32Array(T * 3); let E = 0;
  for (let t = 0; t < T * 3; t += 3) for (let k = 0; k < 3; k++) {
    const a = V[t + k], c = V[t + (k + 1) % 3], lo = a < c ? a : c, hi = a < c ? c : a; let e = first[lo]; while (e >= 0 && ends[e * 2 + 1] !== hi) e = after[e];
    if (e < 0) { e = E++; ends[e * 2] = lo; ends[e * 2 + 1] = hi; after[e] = first[lo]; first[lo] = e; }
    sides[e] |= a < c ? 1 : 2; mid[t + k] = e;
  }
  // what each point is eased towards: the points next to it, on a hem only those along the hem
  const N = n0 + E, room = new Int32Array(N + 1); for (let t = 0; t < T * 3; t++) { room[V[t] + 1] += 2; room[n0 + mid[t] + 1] += 6; } for (let i = 0; i < N; i++) room[i + 1] += room[i];
  const all = new Int32Array(room[N]), hem = new Int32Array(room[N]), nAll = new Int32Array(N), nHem = new Int32Array(N);
  const link = (to, n, a, c) => { const o = room[a], e = o + n[a]; for (let k = o; k < e; k++) if (to[k] === c) return; to[e] = c; n[a]++; };
  const side = (a, c, open) => { link(all, nAll, a, c); link(all, nAll, c, a); if (open) { link(hem, nHem, a, c); link(hem, nHem, c, a); } };
  for (let t = 0; t < T * 3; t += 3) {
    const a = V[t], c = V[t + 1], d = V[t + 2], x = n0 + mid[t], y = n0 + mid[t + 1], z = n0 + mid[t + 2], ox = sides[mid[t]] !== 3, oy = sides[mid[t + 1]] !== 3, oz = sides[mid[t + 2]] !== 3;
    side(a, x, ox); side(x, z, false); side(z, a, oz); side(x, c, ox); side(c, y, oy); side(y, x, false); side(z, y, false); side(y, d, oy); side(d, z, oz); side(x, y, false); side(y, z, false); side(z, x, false);
  }
  // most points have six next to them: those come first in `row`, and get a loop of their own
  const near = new Int32Array(room[N]), from = new Int32Array(N), many = new Int32Array(N), row = new Int32Array(N); let six = 0, rest = N, e = 0;
  for (let i = 0; i < N; i++) { const n = (many[i] = nHem[i] || nAll[i]), list = nHem[i] ? hem : all; from[i] = e; for (let k = 0; k < n; k++) near[e++] = list[room[i] + k]; if (n === 6) row[six++] = i; else row[--rest] = i; }
  let A = new Float64Array(N * 3), B = new Float64Array(N * 3); const S = new Float64Array(N * 3), D = new Float64Array(N * 4), hop = new Int32Array(near.length), half = (A, n) => { for (let e = 0; e < E; e++) for (let k = 0; k < n; k++) A[(n0 + e) * n + k] = (A[ends[e * 2] * n + k] + A[ends[e * 2 + 1] * n + k]) / 2; };
  for (let k = 0; k < near.length; k++) hop[k] = near[k] * 3;
  for (let i = 0; i < n0; i++) for (let k = 0; k < 3; k++) { A[i * 3 + k] = X[i * step + k]; S[i * 3 + k] = X[i * step + 3 + k]; } half(A, 3); half(S, 3);
  for (let i = 0; i < N; i++) { const o = i * 3, x = A[o] - S[o], y = A[o + 1] - S[o + 1], z = A[o + 2] - S[o + 2], l = size(x, y, z) || 1; D[i * 4] = x / l; D[i * 4 + 1] = y / l; D[i * 4 + 2] = z / l; D[i * 4 + 3] = Math.min(THIN, l); }
  const move = (A, B, by) => {
    for (let r = 0; r < six; r++) {
      const i = row[r], k = from[i], o = i * 3, a = hop[k], c = hop[k + 1], d = hop[k + 2], e = hop[k + 3], f = hop[k + 4], g = hop[k + 5], x = A[o], y = A[o + 1], z = A[o + 2];
      B[o] = x + ((A[a] + A[c] + A[d] + A[e] + A[f] + A[g]) / 6 - x) * by; B[o + 1] = y + ((A[a + 1] + A[c + 1] + A[d + 1] + A[e + 1] + A[f + 1] + A[g + 1]) / 6 - y) * by; B[o + 2] = z + ((A[a + 2] + A[c + 2] + A[d + 2] + A[e + 2] + A[f + 2] + A[g + 2]) / 6 - z) * by;
    }
    for (let r = six; r < N; r++) {
      const i = row[r], n = many[i], lo = from[i], hi = lo + n, o = i * 3, px = A[o], py = A[o + 1], pz = A[o + 2]; let x = 0, y = 0, z = 0;
      for (let k = lo; k < hi; k++) { const j = hop[k]; x += A[j]; y += A[j + 1]; z += A[j + 2]; }
      B[o] = px + (x / n - px) * by; B[o + 1] = py + (y / n - py) * by; B[o + 2] = pz + (z / n - pz) * by;
    }
  };
  for (let n = 0; n < PASSES; n++) {
    move(A, B, 0.5); move(B, A, -0.52);          // in, then back out: creases go, the size stays
    for (let i = 0; i < N; i++) {
      const o = i * 3, q = i * 4, dx = D[q], dy = D[q + 1], dz = D[q + 2], by = D[q + 3] - (dx * (A[o] - S[o]) + dy * (A[o + 1] - S[o + 1]) + dz * (A[o + 2] - S[o + 2]));
      if (by > 0) { A[o] += dx * by; A[o + 1] += dy * by; A[o + 2] += dz * by; }
    }
  }
  const Y = X.slice(); for (let i = 0; i < n0; i++) for (let k = 0; k < 3; k++) Y[i * step + k] = A[i * 3 + k];
  // the weights, corrective and mix, one at a time: most bones move only a small part of the cloth, or none. Beyond it all is 0 and stays so
  A = new Float64Array(N); B = new Float64Array(N); const list = new Int32Array(N), seen = new Uint8Array(N), upTo = new Int32Array(BLEND);
  for (let q = 6; q < step; q++) {
    if (q === 10 || q === 11) continue;
    for (let i = 0; i < n0; i++) A[i] = X[i * step + q]; half(A, 1);
    let n = 0; for (let i = 0; i < N; i++) if (A[i] !== 0) { seen[i] = 1; list[n++] = i; } if (!n) continue;
    for (let r = 0, m = 0; r < BLEND; r++) { for (const e = n; m < e; m++) { const i = list[m]; for (let k = room[i], to = k + nAll[i]; k < to; k++) { const j = all[k]; if (!seen[j]) { seen[j] = 1; list[n++] = j; } } } upTo[r] = n; }
    for (let r = 0; r < BLEND; r++) { for (let m = 0; m < upTo[r]; m++) { const i = list[m], lo = from[i], hi = lo + many[i], x = A[i]; let s = 0; for (let k = lo; k < hi; k++) s += A[near[k]]; B[i] = x + (s / (hi - lo) - x) * 0.5; } [A, B] = [B, A]; }
    for (let m = 0; m < n; m++) { const i = list[m]; if (i < n0) Y[i * step + q] = A[i]; A[i] = B[i] = seen[i] = 0; }
  }
  return Y;
}
/** Tidies the facets on the eased shape, for the surface that is drawn through them (smooth.js): points closer than FACET are merged, the same on the left and the right,
 *  then points where many facets meet hand some over to their neighbours, and `level` takes out what ripples are left. Hems and ledges keep all of their points.
 *  `Y`: its points; `V`: its `T` triangles, then those next to it (-1: a point that is not its own). Returns the new triangles `F`, and which are `at` each point. */
function planes(Y, V, step, T) {
  const N = Y.length / step, M = V.length / 3, P = new Float64Array(N * 3), F = V.slice(), at = Array.from({ length: N }, () => []), hem = new Uint8Array(N), hold = new Uint8Array(N);
  for (let i = 0; i < N; i++) { P[i * 3] = Y[i * step]; P[i * 3 + 1] = Y[i * step + 1]; P[i * 3 + 2] = Y[i * step + 2]; hold[i] = Y[i * step + 11]; }
  for (let t = 0; t < M; t++) for (let k = 0; k < 3; k++) { const i = F[t * 3 + k]; if (i < 0) continue; if (at[i].at(-1) !== t) at[i].push(t); if (t >= T) hem[i] = 1; }
  const len = (a, c) => size(P[a * 3] - P[c * 3], P[a * 3 + 1] - P[c * 3 + 1], P[a * 3 + 2] - P[c * 3 + 2]), longest = (i, j, k) => Math.max(len(i, j), len(j, k), len(k, i));
  // Q: which way each facet faces, and how large that is; the last two are for facets that are only tried
  const Q = new Float64Array((T + 2) * 4), face = (t, i, j, k) => {
    i *= 3; j *= 3; k *= 3; const ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2], wx = P[k] - P[i], wy = P[k + 1] - P[i + 1], wz = P[k + 2] - P[i + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
    t *= 4; Q[t] = x; Q[t + 1] = y; Q[t + 2] = z; return (Q[t + 3] = size(x, y, z));
  };
  for (let t = 0; t < T; t++) face(t, F[t * 3], F[t * 3 + 1], F[t * 3 + 2]);
  const angle = (t, u) => { t *= 4; u *= 4; return Math.acos(Math.max(-1, Math.min(1, (Q[t] * Q[u] + Q[t + 1] * Q[u + 1] + Q[t + 2] * Q[u + 2]) / (Q[t + 3] * Q[u + 3] || 1e-9)))); };
  const holds = (t, i) => F[t * 3] === i || F[t * 3 + 1] === i || F[t * 3 + 2] === i, across = (t, a, c) => { const l = at[a]; for (let n = 0; n < l.length; n++) if (l[n] !== t && holds(l[n], c)) return l[n]; return -1; };
  const drop = (l, t) => { const n = l.indexOf(t); if (n >= 0) l.splice(n, 1); };
  // the point across the body, looked up in a grid when it is needed
  const cell = (x) => Math.floor(x / (0.601 * CM)), slot = (x, y, z) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & 4095, heads = new Int32Array(4096).fill(-1), next = new Int32Array(N);
  for (let i = 0; i < N; i++) { const h = slot(cell(P[i * 3]), cell(P[i * 3 + 1]), cell(P[i * 3 + 2])); next[i] = heads[h]; heads[h] = i; }
  const twin = (i) => {
    let best = -1, d = 0.6 * CM; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], X = cell(-x), Y = cell(y), Z = cell(z);
    for (let u = X - 1; u <= X + 1; u++) for (let v = Y - 1; v <= Y + 1; v++) for (let w = Z - 1; w <= Z + 1; w++) for (let j = heads[slot(u, v, w)]; j >= 0; j = next[j]) { const l = size(P[j * 3] + x, P[j * 3 + 1] - y, P[j * 3 + 2] - z); if (l < d || (l === d && j < best)) { d = l; best = j; } }
    return best;
  };
  // is the sharpest fold at a point too sharp to merge it? Remembered until something moves there
  const fold = new Int8Array(N).fill(-1), sharp = (i) => {
    if (fold[i] >= 0) return fold[i]; fold[i] = 0;
    for (const t of at[i]) for (let k = 0; k < 3; k++) { const x = F[t * 3 + k]; if (x === i) continue; const u = across(t, i, x); if (u >= 0 && angle(t, u) > 0.9) return (fold[i] = 1); }
    return 0;
  };
  const seen = new Int32Array(N); let stamp = 0;
  const round = (i, out) => { let n = 0; stamp++; for (const t of at[i]) for (let k = 0; k < 3; k++) { const x = F[t * 3 + k]; if (x >= 0 && seen[x] !== stamp) { seen[x] = stamp; out[n++] = x; } } return n; };
  const ra = [], rc = [], last = new Int32Array(N); let merged = 0;          // last: the merge that last changed something at a point
  /** Point a moves onto point c, if the facets round it stay well shaped. */
  const merge = (a, c) => {
    if (a < 0 || c < 0 || hem[a] || hold[a] || !at[a].length || !at[c].length || !at[a].some((t) => holds(t, c)) || sharp(a)) return false;
    if (Y[a * step + 10]) { let d = 0; for (let i = a * step + GIVEN, j = c * step + GIVEN, e = i + step - GIVEN; i < e; i++, j++) d += Math.abs(Y[i] - Y[j]); if (d > PULL) return false; }
    round(c, rc); const own = stamp; let both = 0; for (const t of at[a]) for (let k = 0; k < 3; k++) { const x = F[t * 3 + k]; if (x !== a && x !== c && seen[x] === own) { both++; seen[x] = 0; } }
    if (both !== 2) return false;
    for (const t of at[a]) {
      if (holds(t, c)) continue;
      const i = F[t * 3], j = F[t * 3 + 1], k = F[t * 3 + 2], x = i === a ? c : i, y = j === a ? c : j, z = k === a ? c : k, big = longest(x, y, z), high = face(T, x, y, z) / big; if (!(angle(T, t) < 0.35 && high > 0.3 * FACET && big < 3 * FACET)) return false;
    }
    merged++; for (let n = round(a, ra) - 1; n >= 0; n--) { last[ra[n]] = merged; fold[ra[n]] = -1; }
    const stay = at[a]; at[a] = [];
    for (const t of stay) if (holds(t, c)) for (let k = 0; k < 3; k++) if (F[t * 3 + k] !== a) drop(at[F[t * 3 + k]], t);
    for (const t of stay) if (!holds(t, c)) { for (let k = 0; k < 3; k++) if (F[t * 3 + k] === a) F[t * 3 + k] = c; face(t, F[t * 3], F[t * 3 + 1], F[t * 3 + 2]); at[c].push(t); }
    return true;
  };
  // shortest first. From the second round on, what did not work before is only tried again where something has changed since
  for (let go = true, before = -1; go;) {
    go = false; const start = merged, L = [], from = [], to = [];
    for (let a = 0; a < N; a++) if (!hem[a]) for (let n = 0, e = round(a, ra); n < e; n++) { const c = ra[n]; if (c === a) continue; const l = len(a, c); if (l < FACET) { L.push(l); from.push(a); to.push(c); } }
    for (const n of L.map((_, i) => i).sort((x, y) => L[x] - L[y] || x - y)) { const a = from[n], c = to[n]; if ((last[a] > before || last[c] > before) && merge(a, c)) { go = true; merge(twin(a), twin(c)); } }
    before = start;
  }
  // a point where many facets meet shows as a star in the smooth surface: sides go over to the other diagonal where that leaves every point with nearer to six of them
  const live = new Uint8Array(T), like = (t, a, c) => { const u = across(t, a, c); return u < T ? u : -1; }; for (const l of at) for (const t of l) if (t < T) live[t] = 1;
  for (let n = 0, go = true; go && n < 6; n++) {
    go = false;
    for (let t = 0; t < T; t++) if (live[t]) for (let k = 0; k < 3; k++) {
      const a = F[t * 3 + k], c = F[t * 3 + (k + 1) % 3], p = F[t * 3 + (k + 2) % 3], u = like(t, a, c); if (u < 0 || (hold[a] && hold[c])) continue;
      let q = F[u * 3]; if (q === a || q === c) { q = F[u * 3 + 1]; if (q === a || q === c) q = F[u * 3 + 2]; }
      const A = at[a].length - 6, C = at[c].length - 6, B = at[p].length - 6, D = at[q].length - 6; if (A + C - B - D <= 2 || across(-1, p, q) >= 0) continue;      // the squares of these add up to less afterwards
      const e = T, f = T + 1, big = longest(a, q, p), wide = longest(q, c, p), high = Math.min(face(e, a, q, p) / big, face(f, q, c, p) / wide); if (angle(t, u) > 0.6 || angle(e, t) > 0.6 || angle(f, u) > 0.6 || angle(e, f) > 0.6 || high < 0.25 * Math.max(big, wide)) continue;
      F.set([a, q, p], t * 3); F.set([q, c, p], u * 3); face(t, a, q, p); face(u, q, c, p); drop(at[c], t); at[q].push(t); drop(at[a], u); at[p].push(u); go = true; break;
    }
  }
  const ends = new Int32Array(N + 1); at.forEach((l, i) => { ends[i + 1] = ends[i] + l.length; }); const out = Int32Array.from(at.flat());
  level(Y, F, step, T, hem, hold, ends, out, P);
  return { Y, F, at: out, ends };
}
/** Takes the last ripples out of the cloth between the hems, straightens the hems, and unfolds what is folded over next to them. */
function level(Y, F, step, T, hem, hold, ends, at, P) {
  const G = new Float64Array(T * 3), A = new Float64Array(T), live = [], beside = new Int32Array(T * 3).fill(-1), N = hem.length;
  const facing = () => { for (const t of live) { const i = F[t * 3] * 3, j = F[t * 3 + 1] * 3, k = F[t * 3 + 2] * 3, ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2], wx = P[k] - P[i], wy = P[k + 1] - P[i + 1], wz = P[k + 2] - P[i + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = size(x, y, z) || 1e-9; A[t] = l; G[t * 3] = x / l; G[t * 3 + 1] = y / l; G[t * 3 + 2] = z / l; } };
  const seen = new Uint8Array(T); for (const t of at) if (t < T && !seen[t]) { seen[t] = 1; live.push(t); }
  for (const t of live) for (let k = 0; k < 3; k++) { const a = F[t * 3 + k], c = F[t * 3 + (k + 1) % 3]; for (let e = ends[a]; e < ends[a + 1]; e++) { const u = at[e]; if (u !== t && u < T && (F[u * 3] === c || F[u * 3 + 1] === c || F[u * 3 + 2] === c)) beside[t * 3 + k] = u; } }
  // the ripples left by long facets and by the rings of the body: in towards the points around, then back out so that the cloth stays as wide. No point goes far, nor nearer to the skin than THIN
  const near = Array.from({ length: N }, () => []), B = new Float64Array(P); for (const t of live) for (let k = 0; k < 3; k++) { const a = F[t * 3 + k], c = F[t * 3 + (k + 1) % 3]; if (!near[a].includes(c)) near[a].push(c); if (!near[c].includes(a)) near[c].push(a); }
  for (let n = 0; n < 2 * CALM; n++) {
    for (let v = 0; v < N; v++) {
      const l = near[v]; if (hem[v] || !l.length) continue; const o = v * 3, f = n % 2 ? -0.52 : 0.5; let x = 0, y = 0, z = 0; for (const c of l) { x += P[c * 3]; y += P[c * 3 + 1]; z += P[c * 3 + 2]; }
      x = P[o] + (x / l.length - P[o]) * f - Y[v * step]; y = P[o + 1] + (y / l.length - P[o + 1]) * f - Y[v * step + 1]; z = P[o + 2] + (z / l.length - P[o + 2]) * f - Y[v * step + 2]; const far = size(x, y, z), by = far > SHIFT ? SHIFT / far : 1; x *= by; y *= by; z *= by;
      const i = v * step, dx = Y[i] - Y[i + 3], dy = Y[i + 1] - Y[i + 4], dz = Y[i + 2] - Y[i + 5], l0 = size(dx, dy, dz) || 1, up = Math.max(0, Math.min(THIN, l0) - l0 - (x * dx + y * dy + z * dz) / l0) / l0;
      B[o] = Y[i] + x + dx * up; B[o + 1] = Y[i + 1] + y + dy * up; B[o + 2] = Y[i + 2] + z + dz * up;
    }
    P.set(B);
  }
  // hems lose their wobble: in along the hem, then back out so that it stays as wide. Only those that run all the way round: a pocket or an open jacket has corners
  const along = new Int32Array(N * 2).fill(-1), many = new Uint8Array(N), join = (a, c) => { if (many[a] < 2) along[a * 2 + many[a]] = c; many[a]++; };
  for (const t of live) for (let k = 0; k < 3; k++) if (beside[t * 3 + k] < 0) { const a = F[t * 3 + k], c = F[t * 3 + (k + 1) % 3]; join(a, c); join(c, a); }
  const line = [], walked = new Uint8Array(N), straight = (v) => {
    if (many[v] !== 2) return false; const o = v * 3, a = along[v * 2] * 3, c = along[v * 2 + 1] * 3, ux = P[o] - P[a], uy = P[o + 1] - P[a + 1], uz = P[o + 2] - P[a + 2], wx = P[c] - P[o], wy = P[c + 1] - P[o + 1], wz = P[c + 2] - P[o + 2];
    return ux * wx + uy * wy + uz * wz > 0.2 * size(ux, uy, uz) * size(wx, wy, wz);
  };
  for (let v = 0; v < N; v++) if (many[v] && !walked[v]) {
    const loop = [v]; walked[v] = 1; for (let n = 0; n < loop.length; n++) for (let k = 0; k < Math.min(2, many[loop[n]]); k++) { const c = along[loop[n] * 2 + k]; if (!walked[c]) { walked[c] = 1; loop.push(c); } }
    if (loop.every(straight)) line.push(...loop);
  }
  const to = new Float64Array(line.length * 3); for (let n = 0; n < 6; n++) {
    line.forEach((v, i) => { for (let k = 0; k < 3; k++) to[i * 3 + k] = P[v * 3 + k] + ((P[along[v * 2] * 3 + k] + P[along[v * 2 + 1] * 3 + k]) / 2 - P[v * 3 + k]) * (n % 2 ? -0.52 : 0.5); });
    line.forEach((v, i) => { for (let k = 0; k < 3; k++) P[v * 3 + k] = to[i * 3 + k]; });
  }
  // a point just under a hem may be folded over by then: it goes to the middle of those round it, further from the hem each time
  for (let n = 0; n < 6; n++) {
    facing();
    for (let v = 0; v < N; v++) {
      if (hem[v] || hold[v]) continue; const o = v * 3; let x = 0, y = 0, z = 0, by = false, least = 1;
      for (let e = ends[v]; e < ends[v + 1]; e++) { const t = at[e]; if (t >= T) continue; for (let k = 0; k < 3; k++) by ||= hem[F[t * 3 + k]] > 0; x += G[t * 3] * A[t]; y += G[t * 3 + 1] * A[t]; z += G[t * 3 + 2] * A[t]; }
      if (!by) continue; const l = size(x, y, z) || 1e-9;
      for (let e = ends[v]; e < ends[v + 1]; e++) { const t = at[e] * 3; if (at[e] < T) least = Math.min(least, (G[t] * x + G[t + 1] * y + G[t + 2] * z) / l); }
      if (least > FOLDED) continue; let m = 0; x = y = z = 0;
      for (let e = ends[v]; e < ends[v + 1]; e++) { const t = at[e] * 3; if (at[e] < T) for (let k = 0; k < 3; k++) { const c = F[t + k] * 3; if (c === o) continue; const w = hem[F[t + k]] ? 1 / (1 + n) : 1; x += w * P[c]; y += w * P[c + 1]; z += w * P[c + 2]; m += w; } }
      P[o] = x / m; P[o + 1] = y / m; P[o + 2] = z / m;
    }
  }
  for (let v = 0; v < N; v++) for (let k = 0; k < 3; k++) Y[v * step + k] = P[v * 3 + k];
}

// --- dressing --------------------------------------------------------------------------------------------------------------
const cache = new WeakMap();
/** The body `b` (from loadBody) wearing `ids`: same fields, so it skins, draws and exports the same way. */
export function dress(b, ids) {
  ids = tidy(ids);
  if (!ids.length) return b;
  if (!cache.has(b)) cache.set(b, new Map());
  const done = cache.get(b), key = ids.join();
  const d = done.get(key) ?? make(b, ids); done.delete(key); done.set(key, d);      // the last ones worn are kept: each takes a few MB
  if (done.size > 24) done.delete(done.keys().next().value);
  return d;
}

/** The cloth above a skirt was eased up to the edge the skirt is sewn to, and the skirt hangs from there: that edge may not show as a fold. So it settles between the two, and the rings of cloth above it a little less each. */
function seam({ nodes, near, from }, rim) {
  const now = new Map(from.map((old, i) => [old, i])), by = new Map(rim.map((v) => [now.get(v), 1])); let ring = [...by.keys()];
  for (const k of [0.8, 0.55, 0.3]) { const next = []; for (const v of ring) for (const w of near[v]) if (nodes[w].on && !nodes[w].patch && !by.has(w)) { by.set(w, k); next.push(w); } ring = next; }
  for (let n = 0; n < 12; n++) for (const [v, p] of [...by].map(([v, k]) => { const l = near[v], { p } = nodes[v], to = (q) => p[q] + (l.reduce((t, w) => t + nodes[w].p[q], 0) / l.length - p[q]) * 0.5 * k; return [v, [to(0), p[1], to(2)]]; })) nodes[v].p = p;
}
/** For what goes under a long trouser leg: the height of its hem on either side. */
const fitHem = (b, g) => (g.leg > 1 && !g.ragged ? (s) => lerp(b.head['calf_' + s].y, b.head['foot_' + s].y, g.leg - 1) : null);

/** Finds the triangle that has the side from point a to point c, or nothing. `n`: how many points there are. */
function sides(tris, n) {
  const first = new Int32Array(n).fill(-1), after = new Int32Array(tris.length * 3);
  tris.forEach(({ v }, t) => { for (let k = 0; k < 3; k++) { after[t * 3 + k] = first[v[k]]; first[v[k]] = t * 3 + k; } });
  return (a, c) => { for (let e = first[a]; e >= 0; e = after[e]) { const t = tris[(e / 3) | 0]; if (t.v[(e + 1) % 3] === c) return t; } };
}
/** What a patch takes the place of is one piece: small bits cut off from it stay skin, small bits of skin left inside it go. */
function whole(tris, id, n) {
  const at = sides(tris, n);
  const pieces = (on) => {
    const seen = new Set(), out = [];
    for (const start of tris) if (start.on === on && !seen.has(start)) {
      const list = [start]; let shut = true; seen.add(start);
      for (const { v } of list) for (let k = 0; k < 3; k++) { const u = at(v[(k + 1) % 3], v[k]); if (!u) continue; if (u.on === on) { if (!seen.has(u)) { seen.add(u); list.push(u); } } else if (u.on !== id) shut = false; }
      out.push({ list, shut });
    }
    return out;
  };
  const mine = pieces(id), few = 0.12 * Math.max(...mine.map((x) => x.list.length), 0);
  for (const { list } of mine) if (list.length < few) for (const t of list) t.on = null;
  for (const { list, shut } of pieces(null)) if (shut && list.length < few) for (const t of list) t.on = id;
}

function make(b, worn) {
  const L = layers(b, worn), all = Object.keys(L), ids = all.filter((id) => !L[id].solid), rank = new Map(ids.map((id, i) => [id, i]));
  const m = measure(b), nB = m.nB, V = m.points.map(({ p, c, n, w, mix }) => ({ p: [...p], c, n, w, mix })), hems = Object.fromEntries(ids.map((id) => [id, new Map()]));      // hems: which of a garment's hems a point lies on
  let tris = []; for (let t = 0; t < b.idx.length; t += 3) tris.push({ v: [b.idx[t], b.idx[t + 1], b.idx[t + 2]], on: null, in: null });
  const fit = Object.fromEntries(ids.map((id) => [id, L[id].patch ? PATCHES[L[id].patch](b, L[id], { hem: ids.map((o) => fitHem(b, L[o])).find(Boolean), throat: m.throat, arm: m.arm, hips: m.hips, z0: m.z0, outline: m.outline }) : tailor(b, L[id])]));
  const mid3 = (A, B, t) => [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)], between = (A, B, t) => ({ p: mid3(A.p, B.p, t), c: mid3(A.c, B.c, t), n: unit(mid3(A.n, B.n, t)), w: A.w.map((x, i) => lerp(x, B.w[i], t)), mix: lerp(A.mix, B.mix, t) });
  const far = ({ p }, { p: q }) => size(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

  // From the outside in: cut the skin along this garment's hems, and claim what it covers that nothing outside it covers.
  // One end at a time, so that a narrow band (a belt) is found inside a big triangle too.
  const narrow = ids.some((id) => L[id].patch === 'skirt');      // 1.5 to 2 cm from the hem of a top to where a skirt is sewn on: the two may not go through the same corner
  for (const id of ids) for (let end = 1, ends = fit[id].ends ?? 1; end <= ends; end++) {
    const f = [], names = [], hem = hems[id], { edge } = fit[id]; for (const { p, w } of V) { const e = edge(p, w, ends > 1 ? end : 0); f.push(e[0]); names.push(e[1]); }
    const mine = (t) => (end === 1 ? !t.on : t.in === id);                          // the second hem only cuts what the first one left inside
    const cut = new Map();                                                          // the sides that a hem crosses, by their two ends
    for (const t of tris) if (mine(t)) for (let k = 0; k < 3; k++) { const a = t.v[k], c = t.v[(k + 1) % 3]; if (f[a] * f[c] < 0) cut.set(a < c ? a * 65536 + c : c * 65536 + a, -1); }
    for (const e of cut.keys()) {                                                   // a hem passing right by a corner goes through it
      const a = Math.floor(e / 65536), c = e % 65536, t = f[a] / (f[a] - f[c]), near = t < SNAP ? a : t > 1 - SNAP ? c : -1;
      if (near >= 0 && f[near] !== 0 && !(narrow && /^(bottom|skirt)$/.test(names[near]) && Math.abs(f[near]) > 0.7 * CM)) { hem.set(near, names[near]); f[near] = 0; }
    }
    for (let v = 0; v < f.length; v++) if (Math.abs(f[v]) < 0.12) { f[v] = 0; if (!hem.has(v)) hem.set(v, names[v]); }
    for (const e of cut.keys()) {
      const a = Math.floor(e / 65536), c = e % 65536; if (!(f[a] * f[c] < 0)) continue;
      const v = V.push(between(V[a], V[c], f[a] / (f[a] - f[c]))) - 1; hem.set(v, f[a] > 0 ? names[c] : names[a]); cut.set(e, v); f.push(0);
    }
    const next = [], split = (a, c) => (f[a] * f[c] < 0 ? cut.get(a < c ? a * 65536 + c : c * 65536 + a) ?? -1 : -1);
    for (const t of tris) {
      const [a, c, d] = t.v, x = split(a, c), y = split(c, d), z = split(d, a), n = (x >= 0) + (y >= 0) + (z >= 0), own = mine(t);
      const put = (t, v) => { const ok = own && f[v[0]] >= 0 && f[v[1]] >= 0 && f[v[2]] >= 0 && (f[v[0]] > 0 || f[v[1]] > 0 || f[v[2]] > 0); if (ok && end === ends) t.on ??= id; t.in = ok ? id : null; next.push(t); }, part = (...v) => put({ v, on: t.on, in: null }, v);
      if (n === 1) { const [i, j, k, u] = x >= 0 ? [a, c, d, x] : y >= 0 ? [c, d, a, y] : [d, a, c, z]; part(i, u, k); part(u, j, k); }
      else if (n === 2) {
        const [i, j, k, u, w] = x < 0 ? [a, c, d, y, z] : y < 0 ? [c, d, a, z, x] : [d, a, c, x, y];      // k is the corner on its own
        part(u, k, w); if (far(V[i], V[u]) <= far(V[j], V[w])) { part(i, j, u); part(i, u, w); } else { part(i, j, w); part(j, u, w); }
      } else put(t, t.v);
    }
    tris = next; if (L[id].patch && end === ends) whole(tris, id, V.length);
  }

  // Where each layer lies over each point, from the inside out.
  const lists = () => Object.fromEntries(ids.map((id) => [id, new Array(V.length)])), laid = lists(), inside = lists(), below = Object.fromEntries(ids.map((id, i) => [id, ids.slice(i + 1).reverse()]));
  const place = (v, on) => {
    const { p, w, n } = V[v]; if (!on) return p;
    if (laid[on][v]) return laid[on][v];
    const q = fit[on].cloth(p, w, n, hems[on].get(v));
    for (const under of below[on]) {
      if (!(inside[under][v] ??= !(fit[under].edge(p, w)[0] < 0))) continue;
      const u = place(v, under), d = fit[on].out?.(p) ?? (Math.abs(n[1]) > 0.8 ? n : unit([p[0], 0, p[2] - m.z0]));
      const by = (L[on].over ? L[on].over * CM : STEP) - (d[0] * (q[0] - u[0]) + d[1] * (q[1] - u[1]) + d[2] * (q[2] - u[2]));
      if (by > 0) { q[0] += d[0] * by; q[1] += d[1] * by; q[2] += d[2] * by; if (q === p) { skin = null; for (const id of ids) inside[id][v] = undefined; } }      // a patch lies on the skin's own points, and takes them along
    }
    return (laid[on][v] = q);
  };
  let skin; const made = lists(), bare = new Array(V.length), nodes = [];
  /** The point of layer `on` at corner v, as facet `t` of it has it. */
  const use = (v, on, t) => {
    const list = on ? made[on] : bare, i = v + (apart.get(v)?.get(t) ?? 0) * V.length; if (list[i] !== undefined) return list[i];
    const { p, w, c, mix } = V[v], patch = on && L[on].patch ? on : null, cloth = on && !patch && fit[on], turned = cloth ? cloth.follow(w) : w; list[i] = nodes.length;
    return nodes.push({ p: [...place(v, on)], s: p, c, w: turned, hold: !!cloth && cloth.bend(turned), arm: m.arm(w), mix, on: patch ? null : on, patch, least: on ? 0.5 * CM * (ids.length - rank.get(on)) : 0, lump: 0 }) - 1;
  };
  let faces = [], hung, falls;
  /** Take out what `id` covers and sew its own shape to the cut edge, one loop of it at a time. */
  function sew(id) {
    const next = new Map(), mine = new Set(), other = new Map(); let left = faces.filter((t) => t.on !== id);
    for (const { v, on } of tris) if (on === id) for (let k = 0; k < 3; k++) { const a = v[k], c = v[(k + 1) % 3], o = side(c, a)?.on; if (o !== id) { next.set(a, c); other.set(a, o); } }
    const tools = {
      tag: (x) => { hung = x; }, falls: (x) => { falls = x; },
      at: (i) => nodes[i].p, /** The points of all clothes on the trunk. */ trunk: () => nodes.filter((n) => n.on && !n.patch && n.arm < 0.5).map((n) => n.p), face: (...v) => left.push({ v, on: null, patch: id, crisp: fit[id].crisp }), rim: (...v) => left.push({ v, on: null, patch: id, crisp: HEM }), sole: (...v) => left.push({ v, on: null, patch: id, tint: id + '.sole', crisp: SOLE }),
      add: (p, { w, c, mix, s, least = Infinity, lump = 0 }) => nodes.push({ p, s, c, w, hold: false, arm: 0, mix, on: null, patch: id, least, lump }) - 1,
      skinAt: ([x, y, z]) => {
        if (!skin) { skin = new Float64Array(V.length * 3); V.forEach(({ p }, i) => { skin[i * 3] = p[0]; skin[i * 3 + 1] = p[1]; skin[i * 3 + 2] = p[2]; }); }
        let best = 0, d = Infinity, room = Infinity;                                  // `room`: d squared and a little more, to look closer only at what may be nearer
        for (let i = 0; i < skin.length; i += 3) { const u = skin[i] - x, v = skin[i + 1] - y, w = skin[i + 2] - z; if (u * u + v * v + w * w < room) { const l = size(u, v, w); if (l < d) { d = l; room = l * l * (1 + 1e-9); best = i / 3; } } }
        return V[best];
      },
    }, loops = [];
    for (const start of next.keys()) {
      if (mine.has(start)) continue;
      const loop = []; for (let i = start; !mine.has(i); i = next.get(i)) { mine.add(i); loop.push(i); }
      const o = other.get(start), inside = !!o, joined = inside && L[id].joins === o;
      const edge = loop.map((i) => use(i, joined ? o : inside ? id : null)); for (const i of edge) { nodes[i].patch = id; nodes[i].least = Infinity; }      // the cut edge stays above the floor too
      if (fit[id].sew) loops.push({ edge, joined }); else fit[id].build(edge, { inside, ...tools });
    }
    fit[id].sew?.(loops, tools);
    return left;
  }
  const side = sides(tris, V.length);
  // Where a hem comes back to a corner it already goes through, the cloth on either side has a point of its own there, or its ledges would share a side.
  const apart = new Map(), met = new Map();                                            // apart: corner -> facet -> which of those points, if not the first
  for (const t of tris) if (t.on && !L[t.on].patch) for (let k = 0; k < 3; k++) {
    const a = t.v[k], other = side(t.v[(k + 1) % 3], a)?.on, key = a * 256 + rank.get(t.on); if (other === t.on || L[other]?.patch || (other && rank.get(other) < rank.get(t.on))) continue;
    const n = met.get(key) ?? 0; met.set(key, n + 1); if (!n || new Set(tris.filter((x) => x.v.includes(a)).map((x) => x.on)).size > 2) continue;
    if (!apart.has(a)) apart.set(a, new Map()); for (let x = t; x?.on === t.on; x = side(a, x.v[(x.v.indexOf(a) + 2) % 3])) apart.get(a).set(x, n);
  }
  for (const t of tris) { const { v, on } = t; faces.push({ v: L[on]?.patch ? v : [use(v[0], on, t), use(v[1], on, t), use(v[2], on, t)], on }); }
  // The ledge at each hem: from the edge of the cloth in to what is under it.
  for (const t of tris) if (t.on) for (let k = 0; k < 3; k++) {
    const { v, on } = t, a = v[k], c = v[(k + 1) % 3], other = side(c, a)?.on;
    if (other === on || (L[on].patch && (!other || L[on].joins === other)) || L[other]?.joins === on || (other && rank.get(other) < rank.get(on))) continue;       // once per edge, from the outer side
    const A = use(a, on, t), C = use(c, on, t), D = use(a, other), E = use(c, other); faces.push({ v: [C, A, D], on: null, part: on, crisp: HEM }, { v: [C, D, E], on: null, part: on, crisp: HEM });
  }
  // Where three layers meet at one point (a jacket's edge crossing the hem of a T-shirt) the ledges leave a small gap: close it.
  const fans = new Map(), two = new Array(V.length); for (const { v, on } of tris) for (const i of v) { const x = (two[i] ??= [on]); if (x.length < 3 && !x.includes(on)) x.push(on); }
  for (const { v, on } of tris) for (let k = 0; k < 3; k++) { const i = v[k]; if (two[i].length < 3) continue; if (!fans.has(i)) fans.set(i, new Map()); fans.get(i).set(v[(k + 1) % 3], { to: v[(k + 2) % 3], on }); }
  for (const [v, fan] of fans) {
    if ([...fan.values()].some((x) => L[x.on]?.patch)) continue;
    const round = [], first = fan.keys().next().value; let i = first; do { const x = fan.get(i); round.push(x.on); i = x.to; } while (i !== first);
    for (let go = true; go && round.length > 1;) { go = false; for (let n = 0; n < round.length; n++) if (round[n] === round[(n + 1) % round.length]) { round.splice(n, 1); go = true; break; } else if (round.length > 2 && round[n] === round[(n + 2) % round.length]) { const m = (n + 1) % round.length; round.splice(m, 1); go = true; break; } }
    for (let n = 1; n + 1 < round.length; n++) faces.push({ v: [use(v, round[0]), use(v, round[n]), use(v, round[n + 1])], on: null, part: round[0], crisp: HEM });
  }
  for (const id of ids) if (L[id].patch) faces = sew(id);
  // hard pieces: closed solids of their own, every point of one carried alike (lump: which one it is, from 2 up; 1 is a bun)
  let piece = 2;
  /** How far forward the figure reaches, clothes and all, near (x, y). It looks at seven spots of every facet. On a large one none of them may be near: then it finds
   *  the back of the figure, or nothing, and what counts is where the front is at (x, y) itself. */
  const ahead = (x, y, r) => {
    let z = -Infinity; const R = r + 1e-6;
    for (const { v } of faces) {
      const A = nodes[v[0]].p, B = nodes[v[1]].p, C = nodes[v[2]].p; if ((A[0] > x + R && B[0] > x + R && C[0] > x + R) || (A[0] < x - R && B[0] < x - R && C[0] < x - R) || (A[1] > y + R && B[1] > y + R && C[1] > y + R) || (A[1] < y - R && B[1] < y - R && C[1] < y - R)) continue;
      for (const [u, v, k] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]]) if (flat(u * A[0] + v * B[0] + k * C[0] - x, u * A[1] + v * B[1] + k * C[1] - y) < r) z = Math.max(z, u * A[2] + v * B[2] + k * C[2]);
    }
    const front = cast([x, y, 1e3], [0, 0, -1])?.[2] ?? z; return front - z > r ? front : z;
  };
  /** Where a ray from `o` along `d` first meets the figure, clothes and all. */
  const cast = (o, d) => {
    let far = Infinity;
    for (const { v } of faces) {
      const [A, B, C] = v.map((i) => nodes[i].p), e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2]; if (Math.abs(det) < 1e-9) continue;
      const s = [o[0] - A[0], o[1] - A[1], o[2] - A[2]], x = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det; if (x < 0 || x > 1) continue;
      const q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], y = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det, t = (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / det; if (y >= 0 && x + y <= 1 && t > 0 && t < far) far = t;
    }
    return far < Infinity ? o.map((x, i) => x + d[i] * far) : null;
  };
  const solidsOf = (g) => { const made = (GEAR[g.solid] ?? PACKS[g.solid] ?? STRANDS[g.solid] ?? MODE_SOLIDS[g.solid])(b, g, { ahead, cast }); return g.giant ? blowUp(b, made, g.giant.size ?? 1, g.giant.up) : made; };
  for (const id of all) if (L[id].solid) for (const { pts, idx, w, s, lump = piece, least = Infinity, free = false, crisp = L[id].crisp } of solidsOf(L[id])) {
    const o = nodes.length; pts.forEach((p, i) => nodes.push({ p, s: s[0].length ? s[i] : s, c: [0, 0, 0], w: w[0].length ? w[i] : w, hold: false, arm: 0, mix: 1, on: null, patch: id, least, lump, free }));
    for (let i = 0; i < idx.length; i += 3) faces.push({ v: [idx[i] + o, idx[i + 1] + o, idx[i + 2] + o], on: null, patch: id, crisp }); piece++;
  }
  const soft = soften(nodes, faces, m.kept); if (hung) seam(soft, hung.rim);
  const count = soft.nodes.length, list = (n = 1) => new Float32Array(count * n);
  const pos = list(3), corr = list(3), si = new Uint16Array(count * 4), sw = list(4), mix = list(), cloth = list(), sink = list(3), least = list(), lump = new Uint8Array(count), main = new Uint8Array(count), boned = new Uint8Array(count), top = [0, 0, 0, 0];
  soft.nodes.forEach((n, v) => {
    // the four bones that carry it most, the most first
    const { p, s, c, w } = n; let sum = 0; top.fill(-1);
    for (let i = 0; i < nB; i++) { const x = w[i]; if (!(x > 0) || (top[3] >= 0 && !(x > w[top[3]]))) continue; let k = 3; while (k > 0 && (top[k - 1] < 0 || x > w[top[k - 1]])) { top[k] = top[k - 1]; k--; } top[k] = i; }
    for (const i of top) if (i >= 0) sum += w[i];
    for (let k = 0; k < 4; k++) { const i = top[k]; si[v * 4 + k] = i < 0 ? top[0] : i; sw[v * 4 + k] = i < 0 ? 0 : w[i] / sum; }
    for (let q = 0; q < 3; q++) { pos[v * 3 + q] = p[q]; corr[v * 3 + q] = c[q]; sink[v * 3 + q] = s[q] - p[q]; }
    mix[v] = n.mix; cloth[v] = n.on || n.patch ? 1 : 0; least[v] = n.least; lump[v] = n.lump; main[v] = si[v * 4]; boned[v] = n.free ? 1 : 0;      // boned: on the bones alone, see follow in bend.js
  });
  // points keep their order, but some of those before may be gone
  const now = (hung || falls) && new Map(soft.from.map((old, i) => [old, i])), drapes = hung && { ...hung, ...Object.fromEntries(['grid', 'inner'].map((k) => [k, hung[k].map((row) => row.map((v) => now.get(v)))])), low: now.get(hung.low), rim: hung.rim.map((v) => now.get(v)), under: ids.filter((id) => L[id].leg && !L[id].patch) };
  if (falls) falls = Object.fromEntries(Object.entries(falls).map(([k, rows]) => [k, rows.map((row) => row.map((v) => now.get(v)))]));
  const idx = new Uint32Array(soft.faces.length * 3); soft.faces.forEach(({ v }, t) => { idx[t * 3] = v[0]; idx[t * 3 + 1] = v[1]; idx[t * 3 + 2] = v[2]; });
  const d = { ...b, count, parts: soft.faces.map((t) => t.tint ?? t.on ?? t.patch ?? t.part ?? ''), crisp: soft.faces.map((t) => t.crisp ?? L[t.on ?? t.patch ?? t.part]?.crisp ?? (t.on ? 180 : undefined)), idx, pos, corr, si, sw, mix, cloth, sink, least, lump, boned, press: list(), near: soft.near, drape: drapes, falls, main };
  return b.lost ? sever(d, b.lost) : d;
}

const still = new WeakMap(), handsOf = new WeakMap();
/** What pressCloth needs to know of a dressed body that is the same in every pose, looked up once. */
function atRest(b, d) {
  if (still.has(d)) return still.get(d);
  const free = freeHair(d), firm = (v) => (d.lump[v] && (d.lump[v] < SOFT || d.lump[v] >= TAIL || d.least[v] === Infinity)) || free.has(v), on = (v) => b.names[d.main[v]] ?? '';      // hair with a way of its own to give way (hair-more.js), and solids that never said how far they give way (no `least`): a foam suit is not hair
  const soft = [], arm = [], bun = [], hair = [], points = new Set(), sides = new Map(), body = [];
  for (let v = 0; v < d.count; v++) { if (d.cloth[v] && !firm(v)) { soft.push(v); arm.push('lr'.indexOf(/^(?:(?:upper|lower)arm|hand)_([lr])/.exec(on(v))?.[1])); } if (d.lump[v] === 1) bun.push(v); }
  for (let t = 0; t < d.idx.length; t += 3) {
    const v = [d.idx[t], d.idx[t + 1], d.idx[t + 2]]; if (!v.some((x) => on(x) === 'head' || free.has(x))) body.push(...v);
    if (v.every((x) => d.cloth[x] && !firm(x) && on(x) === 'head')) { hair.push(...v); v.forEach((x, k) => { const y = v[(k + 1) % 3]; points.add(x); sides.set(Math.min(x, y) * 65536 + Math.max(x, y), [x, y]); }); }
  }
  const pieces = piecesOf(d, (v) => d.lump[v] > 1 && !firm(v)), from = new Int32Array(d.count + 1); d.near.forEach((l, v) => { from[v + 1] = from[v] + l.length; });
  const s = { pieces, loose: d.drape ? [d.drape.low, ...d.drape.grid.flat(), ...d.drape.inner.flat()] : [], soft, arm, bun, hair: Int32Array.from(hair), points: [...points], sides: [...sides.values()].flat(), body: Int32Array.from(body), from, near: Int32Array.from(d.near.flat()), beyond: new Uint8Array(d.count), facets: new Float64Array(body.length * 6) };
  still.set(d, s); return s;
}
/** The solids that give way, each with those of the same part that touch it (a buckle and its plate, the dials on a robot's chest): the points of every such group, and where they sink to by themselves. */
function piecesOf(d, gives) {
  const solids = new Map(), all = []; for (let t = 0; t < d.idx.length; t++) { const v = d.idx[t]; if (!gives(v)) continue; const key = `${d.parts[(t / 3) | 0]} ${d.lump[v]}`; if (!solids.has(key)) solids.set(key, { part: d.parts[(t / 3) | 0], on: new Set() }); solids.get(key).on.add(v); }
  for (const { part, on } of solids.values()) {
    const mine = { part, on: [...on], boxes: [boxOf(d.pos, [...on].map((v) => v * 3))] }, touch = (a, b) => [0, 1, 2].every((k) => a[k] <= b[k + 3] && b[k] <= a[k + 3]);
    for (let i = all.length - 1; i >= 0; i--) if (all[i].part === part && all[i].boxes.some((a) => mine.boxes.some((b) => touch(a, b)))) { const [other] = all.splice(i, 1); mine.on.push(...other.on); mine.boxes.push(...other.boxes); }
    all.push(mine);
  }
  return all.map(({ on }) => ({ on, sink: on.map((v) => [...d.sink.subarray(v * 3, v * 3 + 3)]) }));
}
/** The points of either hand of the bare body, as places in a list of coordinates. */
function handsAt(b) {
  if (!handsOf.has(b)) { const hands = [[], []]; for (let v = 0; v < b.count; v++) { const m = /^hand_([lr])/.exec(b.names[b.main[v]]); if (m) hands['lr'.indexOf(m[1])].push(v * 3); } handsOf.set(b, hands.map((h) => Int32Array.from(h))); }
  return handsOf.get(b);
}
/** The box round points of `P`, as [low x, y, z, high x, y, z]; `at`: their places in it. */
const boxOf = (P, at, from = 0, to = at.length) => { let a = Infinity, b = Infinity, c = Infinity, d = -Infinity, e = -Infinity, f = -Infinity; for (let n = from; n < to; n++) { const i = at[n], x = P[i], y = P[i + 1], z = P[i + 2]; if (x < a) a = x; if (x > d) d = x; if (y < b) b = y; if (y > e) e = y; if (z < c) c = z; if (z > f) f = z; } return [a, b, c, d, e, f]; };
/** How far (x, y, z) is from a box, squared. */
const away = (box, x, y, z) => { const u = Math.max(box[0] - x, 0, x - box[3]), v = Math.max(box[1] - y, 0, y - box[4]), w = Math.max(box[2] - z, 0, z - box[5]); return u * u + v * v + w * w; };
const ASIDE = 2 * CM;                         // the most a piece of its own moves aside; from there on what touches it goes into it
const THICK = 0.55;                          // hair keeps this much of its thickness, whatever rests on it
const BUNCH = 12;                            // points of a hand looked at together

/**
 * Loose cloth gives way under a hand resting on it (hands on hips would sink into the shirt otherwise). Fills `d.press`: how
 * far each cloth point moves in towards the skin, 0 to 1. `lay` skins the dressed mesh, `skin` is the posed bare body.
 * This runs on every frame of a drag: whatever does not depend on the pose is in `atRest`, and what is far from everything is left out early.
 */
export function pressCloth(b, d, skin, lay, carry) {
  // the skirt is hung from where its points are before the floor stops them, always starting afresh: bend.js reads `sink` too, and the last pose must not count
  if (d.drape) d.sink.set(d.drape.sink ??= d.sink.slice());
  const { pieces, loose, soft, arm, bun, hair, points, sides, body, from, near, beyond, facets } = atRest(b, d), { press, least } = d; resetHair(d);
  for (const { on, sink } of pieces) on.forEach((v, i) => d.sink.set(sink[i], v * 3));
  for (const v of loose) d.cloth[v] = 0;
  press.fill(0); const out = lay(), hang = d.drape && hangSkirt(b, d, out, carry); for (const v of loose) d.cloth[v] = 1;
  press.fill(1); const under = lay(); press.fill(0);
  let any = false;                                                                      // is anything pressed at all?
  const hands = handsAt(b).map((at, i) => { if (d.lost?.['arm_' + 'lr'[i]]) at = []; const bunches = []; for (let n = 0; n < at.length; n += BUNCH) bunches.push(boxOf(skin, at, n, Math.min(n + BUNCH, at.length))); return { at, bunches, box: boxOf(skin, at) }; }), wide = 11 * CM, wide2 = wide * wide * (1 + 1e-9);
  for (let n = 0; n < soft.length; n++) {
    const v = soft[n], i = v * 3, sx = under[i], sy = under[i + 1], sz = under[i + 2], nx = out[i] - sx, ny = out[i + 1] - sy, nz = out[i + 2] - sz;
    // a hand counts up to 11 cm aside of the way out, and from 5 cm behind the skin up to the cloth
    const room = (Math.max(25 * CM * CM, nx * nx + ny * ny + nz * nz) + wide2) * (1 + 1e-9); let len = 0, keep = 0;
    for (let s = 0; s < 2; s++) if (s !== arm[n] && away(hands[s].box, sx, sy, sz) <= room) {
      if (!len) { keep = len = size(nx, ny, nz); if (len <= least[v]) break; }
      const { at, bunches } = hands[s];
      for (let g = 0; g < bunches.length; g++) if (away(bunches[g], sx, sy, sz) <= room) for (let k = g * BUNCH, e = Math.min(k + BUNCH, at.length); k < e; k++) {
        const h = at[k], x = skin[h] - sx, y = skin[h + 1] - sy, z = skin[h + 2] - sz, along = (x * nx + y * ny + z * nz) / len;
        if (along >= keep || along < -5 * CM) continue;
        const aside = x * x + y * y + z * z - along * along, a = Math.max(least[v], along - 0.3 * CM); if (aside > wide2 || a >= keep) continue;
        const far = Math.sqrt(Math.max(0, aside)); if (far > wide) continue;
        keep = Math.min(keep, lerp(a, len, smooth(5 * CM, wide, far)));
      }
    }
    if (keep < len) { press[v] = 1 - keep / len; any = true; }
  }
  // Hair rests on a shoulder, a sleeve or a hand instead of sinking in: it gives way towards the head, up to where they meet.
  if (hair.length) {
    let ax = Infinity, ay = Infinity, az = Infinity, bx = -Infinity, by = -Infinity, bz = -Infinity;
    for (const v of points) { const x = out[v * 3], y = out[v * 3 + 1], z = out[v * 3 + 2]; if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; if (z < az) az = z; if (z > bz) bz = z; }
    for (let v = 0, i = 0; v < d.count; v++, i += 3) { const x = out[i], y = out[i + 1], z = out[i + 2]; beyond[v] = (x < ax ? 1 : 0) | (x > bx ? 2 : 0) | (y < ay ? 4 : 0) | (y > by ? 8 : 0) | (z < az ? 16 : 0) | (z > bz ? 32 : 0); }
    // what is near it: per facet a corner, two sides, the way it faces, and the box round it. Sorted into layers by height
    const LAYERS = 16, first = new Int32Array(LAYERS).fill(-1), after = [], which = [], layer = (y) => Math.min(LAYERS - 1, Math.max(0, Math.floor(((y - ay) / (by - ay)) * LAYERS))), box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; let o = 0;
    for (let t = 0; t < body.length; t += 3) {
      const p = body[t], q = body[t + 1], r = body[t + 2]; if (beyond[p] & beyond[q] & beyond[r]) continue;
      for (let k = 0; k < 3; k++) { const A = out[p * 3 + k], B = out[q * 3 + k], C = out[r * 3 + k], lo = Math.min(A, B, C) - 0.01, hi = Math.max(A, B, C) + 0.01; facets[o + k] = A; facets[o + 3 + k] = B - A; facets[o + 6 + k] = C - A; facets[o + 12 + k] = lo; facets[o + 15 + k] = hi; if (lo < box[k]) box[k] = lo; if (hi > box[3 + k]) box[3 + k] = hi; }
      const ex = facets[o + 3], ey = facets[o + 4], ez = facets[o + 5], gx = facets[o + 6], gy = facets[o + 7], gz = facets[o + 8]; facets[o + 9] = ey * gz - ez * gy; facets[o + 10] = ez * gx - ex * gz; facets[o + 11] = ex * gy - ey * gx;
      for (let l = layer(facets[o + 13]), e = layer(facets[o + 16]); l <= e; l++) { after.push(first[l]); first[l] = which.push(o) - 1; } o += 18;
    }
    /** Where the way out from the head at S, along D, first enters the body: 0 to 1. */
    const enters = (Sx, Sy, Sz, Dx, Dy, Dz) => {
      const x0 = Math.min(Sx, Sx + Dx), x1 = Math.max(Sx, Sx + Dx), y0 = Math.min(Sy, Sy + Dy), y1 = Math.max(Sy, Sy + Dy), z0 = Math.min(Sz, Sz + Dz), z1 = Math.max(Sz, Sz + Dz); let free = 1;
      if (x0 > box[3] || x1 < box[0] || y0 > box[4] || y1 < box[1] || z0 > box[5] || z1 < box[2]) return free;
      for (let l = layer(y0), e = layer(y1); l <= e; l++) for (let n = first[l]; n >= 0; n = after[n]) {
        const f = which[n]; if (x0 > facets[f + 15] || x1 < facets[f + 12] || y0 > facets[f + 16] || y1 < facets[f + 13] || z0 > facets[f + 17] || z1 < facets[f + 14]) continue;
        const n0 = facets[f + 9], n1 = facets[f + 10], n2 = facets[f + 11], det = -(Dx * n0 + Dy * n1 + Dz * n2); if (det < 1e-9) continue;
        const r0 = Sx - facets[f], r1 = Sy - facets[f + 1], r2 = Sz - facets[f + 2], t = (r0 * n0 + r1 * n1 + r2 * n2) / det; if (t < 0 || t >= free) continue;
        const m0 = r1 * Dz - r2 * Dy, m1 = r2 * Dx - r0 * Dz, m2 = r0 * Dy - r1 * Dx, a = (facets[f + 6] * m0 + facets[f + 7] * m1 + facets[f + 8] * m2) / det, c = -(facets[f + 3] * m0 + facets[f + 4] * m1 + facets[f + 5] * m2) / det;
        if (a >= -1e-6 && c >= -1e-6 && a + c <= 1 + 1e-6) free = t;
      }
      return free;
    };
    const give = (v, free) => { const i = v * 3, len = size(out[i] - under[i], out[i + 1] - under[i + 1], out[i + 2] - under[i + 2]), low = Math.max(Math.min(least[v], 0.4 * CM), d.lump[v] ? 0 : THICK * len); if (len > low) { press[v] = Math.max(press[v], Math.min(1 - free, 1 - low / len)); any = true; } };
    // looked at from its points, the middle of its sides and the middle of its facets
    if (o) {
      for (const v of points) { const i = v * 3, x = under[i], y = under[i + 1], z = under[i + 2], free = enters(x, y, z, out[i] - x, out[i + 1] - y, out[i + 2] - z); if (free < 1) give(v, free); }
      for (let n = 0; n < sides.length; n += 2) {
        const i = sides[n] * 3, j = sides[n + 1] * 3, x = 0.5 * under[i] + 0.5 * under[j], y = 0.5 * under[i + 1] + 0.5 * under[j + 1], z = 0.5 * under[i + 2] + 0.5 * under[j + 2];
        const free = enters(x, y, z, 0.5 * out[i] + 0.5 * out[j] - x, 0.5 * out[i + 1] + 0.5 * out[j + 1] - y, 0.5 * out[i + 2] + 0.5 * out[j + 2] - z); if (free < 1) { give(sides[n], free); give(sides[n + 1], free); }
      }
      const T = 1 / 3, mid = (P, i, j, k) => T * P[i] + T * P[j] + T * P[k];
      for (let t = 0; t < hair.length; t += 3) {
        const i = hair[t] * 3, j = hair[t + 1] * 3, k = hair[t + 2] * 3, x = mid(under, i, j, k), y = mid(under, i + 1, j + 1, k + 1), z = mid(under, i + 2, j + 2, k + 2), free = enters(x, y, z, mid(out, i, j, k) - x, mid(out, i + 1, j + 1, k + 1) - y, mid(out, i + 2, j + 2, k + 2) - z);
        if (free < 1) for (let n = 0; n < 3; n++) give(hair[t + n], free);
      }
    }
  }
  // A piece of its own keeps its shape: all of it moves aside, the way and as far as the point that is pressed most asks for, but no further than ASIDE.
  for (const { on, sink } of pieces) {
    let far = 0; const way = [0, 0, 0]; on.forEach((v, i) => { if (!press[v]) return; const [x, y, z] = sink[i].map((c) => c * press[v]); far = Math.max(far, size(x, y, z)); way[0] += x; way[1] += y; way[2] += z; });
    if (!far) continue; const l = size(...way) || 1, k = Math.min(far, ASIDE) / l; for (const v of on) { d.sink.set([way[0] * k, way[1] * k, way[2] * k], v * 3); press[v] = 1; }
  }
  // A bun moves as one piece: into the head, as far as the floor or a hand asks for.
  let deep = 0;
  if (bun.length) {
    const mid = [0, 1, 2].map((q) => bun.reduce((s, v) => s + out[v * 3 + q], 0) / bun.length), far = (p, i) => size(p[i] - mid[0], p[i + 1] - mid[1], p[i + 2] - mid[2]), i = bun[0] * 3;
    const wide = Math.max(...bun.map((v) => far(out, v * 3))), way = size(out[i] - under[i], out[i + 1] - under[i + 1], out[i + 2] - under[i + 2]);
    for (const v of bun) { const y = out[v * 3 + 1], up = under[v * 3 + 1] - y; if (y < 0 && up > 0) deep = Math.max(deep, -y / up); }
    for (const { at, box } of hands) if (away(box, ...mid) < wide * wide * (1 + 1e-9)) for (const h of at) deep = Math.max(deep, (wide - far(skin, h)) / way);
    deep = Math.min(1, deep);
  }
  const fall = fallHair(b, d, out, under, carry), whole = () => { for (const v of bun) press[v] = deep; hang?.(); fall?.(); };
  if (!any) return whole();
  // The dent spreads into the cloth around it: no lumps between one pressed point and the next.
  const hit = press.slice(), dent = [], seen = new Uint8Array(d.count); let now = hit;
  for (let v = 0; v < d.count; v++) if (hit[v] > 0 || from[v] === from[v + 1]) { seen[v] = 1; dent.push(v); }
  for (let n = 0, m = 0; n < 2; n++) for (const e = dent.length; m < e; m++) for (let k = from[dent[m]]; k < from[dent[m] + 1]; k++) if (!seen[near[k]]) { seen[near[k]] = 1; dent.push(near[k]); }
  for (let n = 0; n < 2; n++) {
    const next = new Float32Array(d.count);
    for (const v of dent) { if (!d.cloth[v]) continue; let s = 0; for (let k = from[v]; k < from[v + 1]; k++) s += now[near[k]]; s = (now[v] + s / (from[v + 1] - from[v])) / 2; next[v] = Math.max(hit[v], s); }
    now = next;
  }
  press.set(now); whole();
}
