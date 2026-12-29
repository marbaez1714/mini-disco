// Everything the figure is made of. Each item is a list of closed solids pinned to bones.
// A standing body is 96 units tall, so at 8 mm scale one unit is about 0.09 mm. Anything meant to
// show in resin needs a step of at least 1.2 units, and nothing free-standing is thinner than 5.
import { box, extrude, mirror, put, ring, slab, stack, tube, ball } from '../../src/geo.js';

const P = (bone, color, geo, extra) => ({ bone, color, geo, ...extra });
/** Same piece on both sides; authored for the figure's left (+x). */
const both = (bone, color, geo, extra) => [P(bone + 'L', color, geo, extra), P(bone + 'R', color, mirror(geo), extra)];
/** Two copies on one centred bone. */
const twin = (bone, color, geo, extra) => [P(bone, color, geo, extra), P(bone, color, mirror(geo), extra)];
/** Cloth stretched round rings on several bones, recalculated for every pose. Skirts and coat tails. */
const wrap = (color, rings) => ({ bone: 'hips', color, wrap: rings.map(([bone, points]) => ({ bone, pos: points.flat() })) });

/** A limb segment with rounded ends, so joints stay closed however far they bend. */
const limb = (len, r0, r1, n = 6) => stack(n, [r0 * 0.82, r0 * 0.5], [r0 * 0.2, r0], [-len + r1 * 0.1, r1], [-len - r1 * 0.75, r1 * 0.55]);
/** Plain band, for cuffs, hems and belts. */
const band = (y0, y1, rx, rz = rx, n = 8, o) => stack(n, [y0, rx, rz, o], [y1, rx, rz, o]);

// --- the person -------------------------------------------------------------------------------------
const nose = put(extrude([[0, 3.2], [2.5, -0.2], [2.2, -1.2], [0, -1.2], [-1.5, -1.2], [-1.5, 3.2]], 2.5), [0, 7.2, 6], [0, -90, 0]);
const PERSON = [
  P('head', 'skin', stack(8, [1, 3.3, 3.8, { z: 1.2 }], [4, 4.9, 5.7, { z: 0.9 }], [8.5, 6.2, 6.8, { z: 0.2 }], [13.5, 6.2, 7], [16.6, 4.7, 5.5], [18, 2, 2.4])),
  P('head', 'skin', nose),
  P('head', 'skin', put(stack(4, [-0.9, 5.2, 1.5], [0.9, 5.4, 2]), [0, 11.4, 6])),
  // Flush with the face: a little life on screen, nothing at all in the print.
  ...twin('head', 'ink', put(box(1.7, 1.2, 1.2), [2.55, 9.5, 6.05], [0, 10, 0]), { eye: true }),
  P('chest', 'skin', stack(8, [13, 4.2], [21, 3.7])),
  ...both('hand', 'skin', stack(6, [1.6, 1.8], [0, 2.8, 2.9], [-3.2, 2.9, 3.6], [-6.2, 2.5, 3], [-7.6, 1.4, 1.8])),
];

/** Skin for whatever the clothes leave bare. */
const bare = {
  fore: both('fore', 'skin', limb(13.5, 3.1, 2.7)),
  shin: both('shin', 'skin', limb(19, 4, 3)),
  foot: both('foot', 'skin', stack(8, [-5, 2.9, 6, { z: 2.2 }], [-3, 3, 6.1, { z: 2.2 }], [-0.6, 2.8, 4, { z: 0.8 }], [2, 2.7])),
};
const bareThigh = both('thigh', 'skin', limb(20, 4.8, 4));

// --- clothes ---------------------------------------------------------------------------------------------
// `bare` lists skin the item leaves showing. Hair pieces can be for under a hat or only without one.
const NO_HAT = { when: 'nohat' }, HAT = { when: 'hat' };
const crown = (r = 1) => stack(8, [12.9, 7.3 * r, 7.9 * r, { z: -0.3 }], [16.6, 6.1 * r, 6.7 * r, { z: -0.3 }], [19.6, 2.6, 3.1, { z: -0.3 }]);
const nape = stack(8, [4.4, 5.4, 4.2, { z: -3.2 }], [8.5, 7.3, 5.8, { z: -2.2 }], [14, 7.3, 6.6, { z: -1.2 }]);

const pelvis = (color, g = 0) => P('hips', color, stack(8, [5.4, 9.3 + g, 6.8 + g], [0, 10 + g, 7.5 + g], [-4, 9 + g, 6.9 + g], [-7.4, 4.8, 4.8]));
const belt = P('hips', 'bottom:accent', band(3.4, 6, 10.5, 8));
const sleeves = (g) => [...both('arm', 'top', limb(15, 3.9 + g, 3.4 + g)), ...both('fore', 'top', limb(12, 3.4 + g, 3.2 + g))];
const cuffs = (r) => both('fore', 'top:accent', band(-12.6, -9.8, r, r, 6));
/** Waist on the hips, hem on the thighs. */
const tails = (color, waist, hip, hem, at) => wrap(color, [
  ['hips', ring(4.6, ...waist, { n: 8 })], ['hips', ring(-3, ...hip, { n: 8 })],
  ...['L', 'R'].flatMap((s) => [['thigh' + s, ring(at, ...hem, { n: 6 })], ['thigh' + s, ring(at + 2, ...hem, { n: 6 })]]),
]);

export const WARDROBE = {
  hair: {
    name: 'Hair', none: 'Shaved',
    items: {
      crop: { name: 'Crop', parts: [P('head', 'hair', nape), P('head', 'hair', crown(), NO_HAT)] },
      bob: { name: 'Bob', parts: [
        P('head', 'hair', stack(8, [1.6, 8.8, 5.6, { z: -3 }], [7, 9.4, 6.4, { z: -2.6 }], [14, 8, 7, { z: -1.4 }])),
        P('head', 'hair', crown(1.1), NO_HAT),
      ] },
      bun: { name: 'Bun', parts: [
        P('head', 'hair', nape), P('head', 'hair', crown(), NO_HAT),
        P('head', 'hair', put(ball(4.8), [0, 18.4, -7.6]), NO_HAT),
        P('head', 'hair', put(ball(4), [0, 7, -9.4]), HAT),
      ] },
    },
  },
  hat: {
    name: 'Hats', none: 'No hat',
    items: {
      cap: { name: 'Peaked cap', parts: [
        P('head', 'hat', stack(8, [12.4, 7.7, 8.3], [16.6, 7.5, 8.1], [20.4, 4.2, 4.8])),
        P('head', 'hat:accent', put(extrude([[-6, 0], [6, 0], [5.4, 7.5], [3, 10.4], [-3, 10.4], [-5.4, 7.5]], 3.4), [0, 13.6, 4], [98, 0, 0])),
      ] },
      hardhat: { name: 'Hard hat', parts: [
        P('head', 'hat', stack(8, [12.4, 10.2, 11.6, { z: 0.6 }], [14.8, 9.8, 11.2, { z: 0.6 }])),
        P('head', 'hat', stack(8, [13, 8.4, 9.2], [17.6, 7.8, 8.6], [21.6, 4, 4.8])),
        P('head', 'hat:accent', put(stack(4, [0, 2, 8.6], [3.2, 1.6, 5]), [0, 19.6, 0])),
      ] },
      brim: { name: 'Wide brim', parts: [
        P('head', 'hat', stack(10, [12.2, 14, 14.4], [15.4, 13.6, 14])),
        P('head', 'hat', stack(8, [13, 7.8, 8.5], [20.6, 6.9, 7.6], [22, 5, 5.6])),
        P('head', 'hat:accent', band(14.2, 17.2, 8.7, 9.4)),
      ] },
    },
  },
  top: {
    name: 'Tops',
    items: {
      shirt: { name: 'Work shirt', bare: ['fore'], parts: [
        P('chest', 'top', stack(8, [-3, 9.5, 6.8], [6, 11, 7.5], [12.6, 11.6, 6.8], [16.8, 6.6, 5.2])),
        P('spine', 'top', stack(8, [-4, 9.6, 7.1], [3, 9.4, 6.9], [11, 9.7, 6.9])),
        P('chest', 'top:accent', stack(8, [15.4, 5.6, 5.4], [18.2, 5, 4.8])),
        ...both('arm', 'top', stack(6, [3.4, 2], [0.8, 4.3], [-8.8, 5])),
        ...both('arm', 'skin', limb(15, 3.5, 3.1)),
      ] },
      jacket: { name: 'Jacket', bare: [], parts: [
        P('chest', 'top', stack(8, [-3, 11, 8.3], [6, 12.4, 8.9], [12.8, 12.7, 8], [17, 7, 6])),
        P('spine', 'top', stack(8, [-5, 11.6, 9], [3, 11.2, 8.6], [11, 11.2, 8.4])),
        P('spine', 'top:accent', band(-7.4, -4, 12, 9.4)),
        P('chest', 'top:accent', stack(8, [15, 7.2, 6.6], [20, 6, 5.8])),
        ...sleeves(0.9), ...cuffs(4.8),
      ] },
      coat: { name: 'Long coat', bare: [], parts: [
        P('chest', 'top', stack(8, [-3, 10.6, 8], [6, 12, 8.6], [12.8, 12.6, 7.8], [17, 7, 6])),
        P('spine', 'top', stack(8, [-5, 11.2, 8.7], [3, 10.6, 8.1], [11, 10.8, 8.1])),
        P('spine', 'top:accent', band(-3.4, -0.4, 11.7, 9.2)),
        ...twin('chest', 'top:accent', put(extrude([[0, 0], [1.2, 0], [6, 10], [4.4, 14.6], [0.4, 9]], 3), [0.4, 2, 7.3], [-5, 8, 0])),
        tails('top', [11, 8.6], [12, 9.8], [8, 8.8], -17),
        ...sleeves(0.9),
      ] },
    },
  },
  bottom: {
    name: 'Bottoms',
    items: {
      trousers: { name: 'Trousers', bare: [], parts: [
        pelvis('bottom'), belt,
        ...both('thigh', 'bottom', limb(20, 5.4, 4.6)),
        ...both('shin', 'bottom', stack(6, [3.6, 2.4], [0.9, 4.6], [-17, 4.4], [-18.6, 4.1])),
      ] },
      shorts: { name: 'Cargo shorts', bare: ['shin'], parts: [
        pelvis('bottom'), belt,
        ...both('thigh', 'bottom', stack(6, [4.4, 2.6], [1, 5.5], [-15.4, 6.4], [-16.4, 6])),
        ...both('thigh', 'bottom:accent', put(box(3, 7, 7), [6, -9.5, 0])),
        ...bareThigh,
      ] },
      skirt: { name: 'Knee skirt', bare: ['shin'], parts: [
        pelvis('bottom', -0.4), belt, ...bareThigh,
        tails('bottom', [9.8, 7.4], [11, 8.8], [7, 8], -18),
      ] },
    },
  },
  shoes: {
    name: 'Shoes', none: 'Barefoot',
    items: {
      shoes: { name: 'Shoes', parts: [
        ...both('foot', 'shoes:accent', band(-5, -3, 3.4, 7.1, 8, { z: 2.4 })),
        ...both('foot', 'shoes', stack(8, [-3.6, 3.2, 6.8, { z: 2.3 }], [-1.2, 3.1, 5, { z: 1.2 }], [2.2, 3.3, 3.4])),
      ] },
      boots: { name: 'Work boots', parts: [
        ...both('foot', 'shoes:accent', band(-5, -2.4, 4.2, 8, 8, { z: 2.4 })),
        ...both('foot', 'shoes', stack(8, [-3, 3.9, 7.6, { z: 2.3 }], [-0.2, 3.8, 6, { z: 1.4 }], [2.6, 4, 4.2])),
        ...both('shin', 'shoes', stack(8, [-19.6, 3.6], [-17.6, 5], [-13.6, 5.2])),
        ...both('shin', 'shoes', band(-14.4, -11.4, 6)),
      ] },
      tall: { name: 'Tall boots', parts: [
        ...both('foot', 'shoes:accent', band(-5, -3, 3.6, 7.2, 8, { z: 2.4 })),
        ...both('foot', 'shoes', stack(8, [-3.6, 3.4, 6.9, { z: 2.3 }], [-1, 3.4, 5.2, { z: 1.2 }], [2, 3.6, 3.8])),
        ...both('shin', 'shoes', stack(8, [-20, 3.4], [-17.4, 4.4], [-9, 5.4], [-3.4, 5.7], [-2.4, 5])),
      ] },
    },
  },
  extra: {
    name: 'Gear', none: 'No gear',
    items: {
      backpack: { name: 'Backpack', clear: [['chest', [-3.5, 5, -11.4], [3.5, 5, -11.4], 6.4]], parts: [
        P('chest', 'extra', put(slab(15, 17, 8.4, 0.18), [0, 4.6, -11.4])),
        P('chest', 'extra:accent', put(slab(16.6, 6, 9.8, 0.2), [0, 12, -11.6])),
        ...twin('chest', 'extra', tube([[6.6, 12, -9], [6.8, 16.6, -3], [6.8, 15, 5], [7, 7, 8.4], [7.6, 0, 7.4], [8.6, -1.6, -6]], 1.9, 5)),
      ] },
      satchel: { name: 'Satchel', clear: [['spine', [12.4, -6, -3.5], [12.4, -6, 4.3], 5.4]], parts: [
        P('spine', 'extra', put(box(6, 10, 13), [12.4, -6, 0.4], [0, 0, 4])),
        P('spine', 'extra:accent', put(box(7.4, 4.6, 14.4), [12.6, -2.6, 0.4], [0, 0, 4])),
        P('chest', 'extra:accent', tube([[11.6, -8, 1], [9, -1, 7], [1, 7, 8.9], [-6, 14, 6.4], [-7, 17, 0]], 1.8, 5)),
        P('chest', 'extra:accent', tube([[11.6, -8, -1], [9, -1, -6.6], [1, 7, -8.8], [-6, 14, -6.4], [-7, 17, 0]], 1.8, 5)),
      ] },
      case: { name: 'Hand case', clear: [['handR', [0, -12.6, -5.5], [0, -12.6, 6.3], 5.6]], parts: [
        P('handR', 'extra', put(box(5.6, 11, 17), [0, -12.6, 0.4])),
        P('handR', 'extra:accent', put(box(6.8, 2.6, 18.2), [0, -10.4, 0.4])),
        P('handR', 'extra:accent', put(box(3.4, 4.4, 8), [0, -5.8, 0.4])),
      ] },
    },
  },
};

/** How thick-set the body and clothes are. */
export const BUILDS = { slim: { name: 'Slim', girth: 0.92 }, average: { name: 'Average', girth: 1 }, stocky: { name: 'Stocky', girth: 1.15 } };

// --- colours --------------------------------------------------------------------------------------------------
// [id, name, main, accent]. Screen only: STL has no colour.
const CLOTH = [
  ['brick', 'Brick', '#a94f38', '#5b3a30'], ['mustard', 'Mustard', '#cf9a36', '#5d4630'],
  ['olive', 'Olive', '#75803f', '#4b4a2d'], ['denim', 'Denim', '#527a9e', '#c9b48a'],
  ['navy', 'Navy', '#34466b', '#8fa3b8'], ['stone', 'Stone', '#9a9c94', '#55595a'],
  ['bone', 'Bone', '#e6dcc6', '#8a6a48'], ['coal', 'Coal', '#3c4247', '#8d9498'],
];
export const COLORS = {
  skin: [
    ['s1', 'Porcelain', '#f3d3bd'], ['s2', 'Peach', '#e5b694'], ['s3', 'Honey', '#cf986c'], ['s4', 'Caramel', '#b07a4e'],
    ['s5', 'Chestnut', '#8a5834'], ['s6', 'Cocoa', '#5f3b25'], ['s7', 'Primer grey', '#b4b8b4'], ['s8', 'Alien', '#8fae7a'],
  ],
  hair: [
    ['h1', 'Black', '#2c2a2e'], ['h2', 'Brown', '#5a3b28'], ['h3', 'Auburn', '#8f4527'], ['h4', 'Blond', '#d2a857'],
    ['h5', 'Grey', '#9a9a98'], ['h6', 'White', '#e8e4da'], ['h7', 'Teal', '#2f7f83'], ['h8', 'Plum', '#70466f'],
  ],
  hat: CLOTH, top: CLOTH, bottom: CLOTH, shoes: CLOTH, extra: CLOTH,
};
export const TYPES = Object.keys(WARDROBE);

const THICKENS = /hips|spine|chest|arm|fore|thigh|shin/;
const sized = new Map();
function withGirth(p, g) {
  if (g === 1 || !THICKENS.test(p.bone) || p.type === 'extra' && p.bone.startsWith('hand')) return p;
  const key = p.geo ?? p.wrap, store = sized.get(g) ?? sized.set(g, new Map()).get(g);
  if (!store.has(key)) {
    const size = [g, 1, g];
    store.set(key, p.geo ? put(p.geo, [0, 0, 0], [0, 0, 0], size) : p.wrap.map((w) => ({ ...w, pos: w.pos.map((v, i) => v * size[i % 3]) })));
  }
  return p.geo ? { ...p, geo: store.get(key) } : { ...p, wrap: store.get(key) };
}

/** Capsules [bone, from, to, radius] that the outfit's gear asks limbs to keep clear of. */
export const gearFor = (outfit) => TYPES.flatMap((t) => WARDROBE[t].items[outfit[t]]?.clear ?? []);

/** All solids for an outfit: {hair:'crop', hat:null, ..., build:'average'}. */
export function partsFor(outfit) {
  const hatted = outfit.hat ? 'hat' : 'nohat', out = [...PERSON], skin = new Set(outfit.shoes ? [] : ['foot']);
  for (const t of TYPES) {
    const item = WARDROBE[t].items[outfit[t]];
    if (!item) continue;
    out.push(...item.parts.filter((p) => !p.when || p.when === hatted).map((p) => ({ ...p, type: t })));
    for (const b of item.bare ?? []) skin.add(b);
  }
  for (const b of skin) out.push(...bare[b]);
  return out.map((p) => withGirth(p, BUILDS[outfit.build].girth));
}
