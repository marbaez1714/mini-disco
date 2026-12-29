// Gear. Every item needs `clear`: capsules [bone, from, to, radius] round whatever stands off the body, so the rig
// keeps hands and limbs out of it. Straps lie on the dressed body (body.js inBody), never on one particular garment;
// an item whose shape depends on what is worn with it gives `parts` as a function of the worn items (see index.js).
import { K, P, TUCKED, band, bandPiece, bend, contains, put, solid } from './kit.js';
import { SPINE, inBody } from './body.js';

// --- satchel: a soft pillow under a crisp flap on the left hip; the strap runs into the two top corners of the flap ---
// Built facing +z: wide along x, its outer face to the front and deeper behind, so that its ends run into the hip.
// Then bent to follow the hip, turned a quarter to face left and hung at BAG (spine space). The flap's lower edge is level with the belt's.
const BAG = [11.6, -1.7, 0], NB = 20, FLAP = [0.2, 5.0], LONG = 6.7;
const POUCH = { z: -2.5, rb: 1.6, e: 3.6 }, LID = { z: -2.5, rb: 2.6, e: 3.6 };
const hung = (g) => put(put(bend(g, 0.075), [0, 0, 0], [0, 90, 0]), BAG, [0, 0, 3]);
const bag = hung(solid([
  K(-4.4, 4.8, 4.6, { ...POUCH, e: 3 }), K(-3.8, 5.35, 5.3, { ...POUCH, e: 3.4 }), K(-2.8, 5.5, 5.5, POUCH),
  K(FLAP[0], 5.5, 5.5, POUCH), K(2.8, 5.5, 5.5, POUCH), K(3.8, 5.35, 5.3, { ...POUCH, e: 3.4 }), K(4.4, 4.8, 4.6, { ...POUCH, e: 3 }),
], { n: NB, steps: 1 }));
const flap = hung(solid([
  K(FLAP[0], LONG, 6.7, { ...LID, hard: true, steps: 1 }), K(3.4, LONG, 6.7, LID), K(4.4, LONG - 0.3, 6.45, { ...LID, e: 3.4 }), K(FLAP[1], LONG - 1, 5.6, { ...LID, e: 3 }),
], { n: NB }));

// The strap lies on whatever is under it, belt included. It is cut at the chest joint so that each length stays flat on
// its own part of the body: the lower lengths are a shade slimmer and slide inside the upper one, and they stop inside
// the flap instead of running on round the hip beneath it. Where a collar lies over it, it slips under the cloth.
const STRAP = [[-8.2, 17.2], [12, -11]], LAP = 1.4, trunk = inBody('chest');
const underFlap = (s) => s.at[0] > 6 && s.y + SPINE < BAG[1] + FLAP[1] - 0.4 && Math.abs(s.z - BAG[2]) < LONG - 3.2;
function strap(cover) {
  const over = cover.map(contains), tucked = (x, y, z) => over.some((inside) => inside(x, y, z));
  const proud = (p, n, w) => (p[1] > 6 && [-1.2, 0, 1.2].some((s) => [0.4, 0.9].some((d) => tucked(p[0] + n[0] * d + w[0] * s, p[1] + n[1] * d + w[1] * s, p[2] + n[2] * d))) ? TUCKED : 1.4);
  const high = band(...STRAP, trunk, { proud }), low = band(...STRAP, trunk, { width: 2.9, proud: 1.3 });
  return [
    P('chest', 'extra:accent', bandPiece(high, (s) => s.y > -LAP)),
    P('spine', 'extra:accent', bandPiece(low, (s) => s.y < LAP && s.z > 0 && !underFlap(s), SPINE)),
    P('spine', 'extra:accent', bandPiece(low, (s) => s.y < LAP && s.z <= 0 && !underFlap(s), SPINE)),
  ];
}
const straps = new Map();
const strapFor = (top) => { const key = top?.cover ?? null; if (!straps.has(key)) straps.set(key, strap(key ?? [])); return straps.get(key); };

export const ITEMS = {
  satchel: {
    name: 'Satchel',
    clear: [['spine', [12.2, 0.6, -5], [12.2, 0.6, 5], 3.9], ['spine', [12.2, -3.4, -5], [12.2, -3.4, 5], 3.7], ['chest', [-7, 15.5, 4.8], [-3, 10, 7.2], 2.6], ['chest', [-3, 10, 7.2], [5, -1, 7.3], 2.6]], // the bag twice, the strap across the chest twice
    parts: (worn) => [P('spine', 'extra', bag), P('spine', 'extra:accent', flap), ...strapFor(worn.top)],
  },
};
