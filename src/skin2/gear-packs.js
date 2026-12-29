// Things carried on the back, and buttons: closed solids like those in gear.js, sunk a little into the back and carried by the chest as one piece.
// Their straps are cloth (a `strap` in GARMENTS, see cuts.js), so they lie on the shoulders in every pose.
// Lengths in cm on the 180 cm man, heights from the hip joints; everything shrinks with the length of the trunk.
import { loft } from './gear.js';

const CM = 96.57 / 180, TRUNK = 42.9;      // the man's hip joints to his shoulder joints

/** An upright box with cut corners, seen from behind: half its width, bottom and top, how much its corners are cut, at each depth. */
const box = (rows) => loft(rows.map(([x, lo, hi, cut, z]) => [[x - cut, lo], [x, lo + cut], [x, hi - cut], [x - cut, hi], [-x + cut, hi], [-x, hi - cut], [-x, lo + cut], [-x + cut, lo]].map(([a, b]) => [a, b, -z])));

function backpack(b) {
  const hips = b.head.pelvis.y, k = (b.head.upperarm_l.y - hips) / CM / TRUNK, U = k * CM, arm = b.skinNames.map((n) => /^(upperarm|uptwist|lowerarm|hand)_/.test(n));
  // the back between the shoulder blades, where the pack lies
  let back = Infinity; for (let v = 0; v < b.count; v++) if (!arm[b.si[v * 4]] && Math.abs(b.pos[v * 3]) < 12 * U && b.pos[v * 3 + 1] > hips + 24 * U && b.pos[v * 3 + 1] < hips + 44 * U) back = Math.min(back, b.pos[v * 3 + 2]);
  const w = b.skinNames.map((n) => (n === 'spine_03' ? 0.7 : n === 'spine_02' ? 0.3 : 0)), s = [0, hips + 28 * U, back + 8 * U];
  return [
    box([[13, 9, 45, 4, -4], [15.5, 7, 47, 4, 1], [15.5, 7, 46, 4, 11], [13, 9.5, 43, 4, 15]]),              // the sack
    box([[14.5, 38, 50.5, 3, -2], [16.6, 36, 51, 3, 1], [16.6, 34, 49.5, 3, 12.5], [13.5, 36, 46, 3, 17]]),   // the lid over its top
    box([[11.5, 11, 27, 3, 11], [11.5, 11, 27, 3, 17.4], [9.5, 13, 25, 3, 19.4]]),                              // a pocket low down
  ].map(({ pts, idx }) => ({ pts: pts.map(([x, y, z]) => [x * U, hips + y * U, back + z * U]), idx, w, s }));
}

/** Big round buttons on the front of a coat, `at`: [out to the side, height], on both sides. Each goes along with the bit of trunk it sits on. */
function buttons(b, g, { ahead }) {
  const hips = b.head.pelvis.y, k = (b.head.upperarm_l.y - hips) / CM / TRUNK, U = k * CM, up = ['pelvis', 'spine_01', 'spine_02'].map((n) => [n, b.head[n].y]);
  return g.at.flatMap(([x, y]) => [x, -x].map((x) => {
    const h = hips + y * U, z = ahead(x * U, h, 2 * CM), i = up.findLastIndex((p) => p[1] <= h), j = Math.max(0, i), ring = (r, d) => Array.from({ length: 8 }, (_, n) => { const a = ((n + 0.5) / 8) * 2 * Math.PI; return [x * U + Math.cos(a) * r * CM, h + Math.sin(a) * r * CM, z + d * CM]; });
    return { ...loft([ring(2.3, -2.5), ring(2.3, 0.7), ring(1.7, 1.3)]), w: b.skinNames.map((n) => +(n === up[j][0])), s: [x * U, h, z - 6 * CM] };
  }));
}
export const PACKS = { backpack, buttons };
