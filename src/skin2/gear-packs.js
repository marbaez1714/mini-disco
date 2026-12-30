// Things carried on the back, and buttons: closed solids like those in gear.js, sunk a little into the back and carried by the chest as one piece.
// Their straps are cloth (a `strap` in GARMENTS, see cuts.js), so they lie on the shoulders in every pose.
// Lengths in cm on the 180 cm man, heights from the hip joints; everything shrinks with the length of the trunk.
import { crisp, loft, slab } from './gear.js';

const CM = 96.57 / 180, TRUNK = 42.9;      // the man's hip joints to his shoulder joints

/** An upright box seen from behind, soft as a stuffed bag: half its width, bottom, top and the radius of its corners; from how deep to how deep; how round its edges are. */
const box = (size, from, to, e) => { const { pts, idx } = slab(size, [[e * 0.6, from], [e * 0.15, from + e * 0.5], [0, from + e], [0, (from + to) / 2], [0, to - e], [e * 0.15, to - e * 0.5], [e * 0.5, to - e * 0.13], [e, to], [e * 1.6, to + 0.2]]); return crisp({ pts: pts.map(([x, y, z]) => [x, y, -z]), idx: idx.toReversed() }, 180); };

function backpack(b) {
  const hips = b.head.pelvis.y, k = (b.head.upperarm_l.y - hips) / CM / TRUNK, U = k * CM, arm = b.skinNames.map((n) => /^(upperarm|uptwist|lowerarm|hand)_/.test(n));
  // the back between the shoulder blades, where the pack lies
  let back = Infinity; for (let v = 0; v < b.count; v++) if (!arm[b.si[v * 4]] && Math.abs(b.pos[v * 3]) < 12 * U && b.pos[v * 3 + 1] > hips + 24 * U && b.pos[v * 3 + 1] < hips + 44 * U) back = Math.min(back, b.pos[v * 3 + 2]);
  const w = b.skinNames.map((n) => (n === 'spine_03' ? 0.7 : n === 'spine_02' ? 0.3 : 0)), s = [0, hips + 28 * U, back + 8 * U];
  return [
    box([15.5, 7, 47, 6], -4, 15, 4),                                                                          // the sack
    box([16.7, 34.5, 51, 6], -2, 17, 5),                                                                     // the lid over its top
    box([11.5, 11, 27, 4.4], 11, 19.4, 3),                                                                     // a pocket low down
  ].map((x) => ({ ...x, pts: x.pts.map(([x, y, z]) => [x * U, hips + y * U, back + z * U]), w, s }));
}

/** Big round buttons on the front of a coat, `at`: [out to the side, height], on both sides. Each goes along with the bit of trunk it sits on. */
function buttons(b, g, { ahead }) {
  const hips = b.head.pelvis.y, k = (b.head.upperarm_l.y - hips) / CM / TRUNK, U = k * CM, up = ['pelvis', 'spine_01', 'spine_02'].map((n) => [n, b.head[n].y]);
  return g.at.flatMap(([x, y]) => [x, -x].map((x) => {
    const h = hips + y * U, z = ahead(x * U, h, 2 * CM), i = up.findLastIndex((p) => p[1] <= h), j = Math.max(0, i), ring = (r, d) => Array.from({ length: 14 }, (_, n) => { const a = (n / 14) * 2 * Math.PI; return [x * U + Math.cos(a) * r * CM, h + Math.sin(a) * r * CM, z + d * CM]; });
    return { ...loft([ring(2.3, -2.5), ring(2.3, 0.7), ring(1.7, 1.3)]), w: b.skinNames.map((n) => +(n === up[j][0])), s: [x * U, h, z - 6 * CM] };
  }));
}
export const PACKS = { backpack, buttons };
