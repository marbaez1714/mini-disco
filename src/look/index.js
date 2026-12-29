// The wardrobe in the Blend A look. Same API as ../wardrobe.js: WARDROBE, TYPES, BUILDS, COLORS, partsFor, gearFor,
// plus MODS. The app still uses ../wardrobe.js; this replaces it at integration.
//
// ITEM CONTRACT. Each garment module exports ITEMS = { id: item }, and an item is
//   name    what the picker calls it
//   parts   the solids: [{ bone, color, geo | wrap, eye?, zone? }], or a function (worn) => parts when the shape
//           depends on the other items worn (worn = { hair, hat, top, bottom, shoes, extra }, each an item or null).
//             bone   one of ../rig.js BONES; the solid is in that bone's space (body.js lists them)
//             color  a slot: 'skin', 'ink', 'hair', or '<type>' / '<type>:accent' / '<type>:dark' for the types
//                    hat, top, bottom, shoes, extra. The buyer picks the colours, never the item
//             geo    a closed outward-facing solid {pos, idx}; or wrap: cloth re-stretched in every pose (kit wrap())
//             eye    true for the two eye flecks, which blink on screen
//             zone   on hair: 'crown' | 'back' | 'long' (required); on the head: 'jaw', 'earL', 'earR'
//   bare    skin it leaves showing: any of 'arm', 'fore', 'thigh', 'shin', 'foot' (feet are bare without shoes anyway)
//   clear   capsules [bone, from, to, radius] the rig keeps hands and limbs out of. REQUIRED for hats and gear,
//           and for anything else that stands more than a unit or two off the body
//   hides   hats only: the hair zones it covers. Default ['crown']; a hood or helmet hides ['crown', 'back']
//   zone    hair only: a zone for all its parts that have none of their own
//   cover   tops only: solids lying over the body's surface (a collar) that straps should slip under
// Tops end at the spine joint; bottoms own the belt. Coats and skirts may hang `wrap` cloth below that.
//
// MODS. outfit.mods = { clown: true, zombie: { missing: ['foreL', 'jaw'] } } turns mods on, with options. A mod may have
//   parts    solids to add: a list or (options, worn) => list
//   replace  { type: item } worn instead of whatever the outfit has in that slot (the item follows the contract above)
//   recolor  { slot: slot } repaints: { skin: 'skin:dark' }. A bare type also catches its shades: { top: 'bottom' }
//   clear    more capsules
//   stump    (id) => parts that cap what options.missing took away. Missing ids, and what goes with each:
//              foreL/R  every part on that forearm and hand        handL/R  every part on that hand
//              shinL/R  every part on that shin and foot           jaw, earL, earR  the head parts in that zone
import { put } from './kit.js';
import { PERSON, bare } from './body.js';
import { ITEMS as hair } from './hair.js';
import { ITEMS as classicHats } from './hats.js';
import { ITEMS as wildHats } from './hats-wild.js';
import { ITEMS as top } from './tops.js';
import { ITEMS as bottom } from './bottoms.js';
import { ITEMS as shoes } from './shoes.js';
import { ITEMS as extra } from './gear.js';
import { MODS } from './mods.js';
import { B2 } from '../body2/flag.js';
import { warpCapsule, warpPos } from '../body2/warp.js';

export { MODS };
export const WARDROBE = {
  hair: { name: 'Hair', none: 'Shaved', items: hair },
  hat: { name: 'Hats', none: 'No hat', items: { ...classicHats, ...wildHats } },
  top: { name: 'Tops', items: top },
  bottom: { name: 'Bottoms', items: bottom },
  shoes: { name: 'Shoes', none: 'Barefoot', items: shoes },
  extra: { name: 'Gear', none: 'No gear', items: extra },
};
export const TYPES = Object.keys(WARDROBE);

/** How thick-set the body and clothes are. */
export const BUILDS = { slim: { name: 'Slim', girth: 0.92 }, average: { name: 'Average', girth: 1 }, stocky: { name: 'Stocky', girth: 1.15 } };

// --- colours: [id, name, main, accent]. Screen only: STL has no colour. ---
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

// --- builds ---
const THICKENS = /hips|spine|chest|arm|fore|thigh|shin/;
const sized = new Map();
function withGirth(p, g) {
  if (g === 1 || !THICKENS.test(p.bone) || (p.type === 'extra' && p.bone.startsWith('hand'))) return p;
  const key = p.geo ?? p.wrap, store = sized.get(g) ?? sized.set(g, new Map()).get(g);
  if (!store.has(key)) {
    const size = [g, 1, g];
    store.set(key, p.geo ? put(p.geo, [0, 0, 0], [0, 0, 0], size) : p.wrap.map((w) => ({ ...w, pos: w.pos.map((v, i) => v * size[i % 3]) })));
  }
  return p.geo ? { ...p, geo: store.get(key) } : { ...p, wrap: store.get(key) };
}

// --- body2: every part reshaped onto the new body (src/body2/warp.js), when it is on ---
const warped = new Map();
function onBody2(p) {
  if (!B2) return p;
  const key = p.geo ?? p.wrap;
  if (!warped.has(key)) warped.set(key, p.geo ? { pos: warpPos(p.bone, p.geo.pos), idx: p.geo.idx } : p.wrap.map((w) => ({ ...w, pos: warpPos(w.bone, w.pos) })));
  return p.geo ? { ...p, geo: warped.get(key) } : { ...p, wrap: warped.get(key) };
}

// --- mods ---
/** Bones and head zones that each missing id takes away, and the id itself for the stump. */
const GONE = { fore: (s) => ['fore' + s, 'hand' + s], hand: (s) => ['hand' + s], shin: (s) => ['shin' + s, 'foot' + s] };
const ZONES = ['jaw', 'earL', 'earR'];
function plan(outfit) {
  const on = Object.entries(outfit.mods ?? {}).filter(([id, o]) => o && MODS[id]).map(([id, o]) => ({ mod: MODS[id], opts: o === true ? {} : o }));
  const worn = Object.fromEntries(TYPES.map((t) => [t, on.reduce((item, { mod }) => (mod.replace && t in mod.replace ? mod.replace[t] : item), WARDROBE[t].items[outfit[t]] ?? null)]));
  const bones = new Set(), zones = new Set();
  for (const { opts } of on) for (const id of opts.missing ?? []) {
    if (ZONES.includes(id)) zones.add(id); else for (const b of GONE[id.slice(0, -1)]?.(id.slice(-1)) ?? []) bones.add(b);
  }
  return { on, worn, bones, zones };
}
const repaint = (color, map) => { const [type, shade] = color.split(':'); return map[color] ?? (map[type] && shade ? `${map[type].split(':')[0]}:${shade}` : map[type]) ?? color; };

/** Capsules [bone, from, to, radius] that the outfit's hat, gear and mods ask limbs to keep clear of. */
export function gearFor(outfit) {
  const { on, worn, bones } = plan(outfit);
  const caps = [...TYPES.flatMap((t) => worn[t]?.clear ?? []), ...on.flatMap(({ mod }) => mod.clear ?? [])].filter(([bone]) => !bones.has(bone));
  return B2 ? caps.map(warpCapsule) : caps;
}

/** All solids for an outfit: { hair: 'crop', hat: null, top, bottom, shoes, extra, build: 'average', mods? }. */
export function partsFor(outfit) {
  const { on, worn, bones, zones } = plan(outfit), hidden = new Set(worn.hat ? worn.hat.hides ?? ['crown'] : []);
  let out = [...PERSON];
  const skin = new Set(worn.shoes ? [] : ['foot']);
  for (const t of TYPES) {
    const item = worn[t];
    if (!item) continue;
    for (const p of typeof item.parts === 'function' ? item.parts(worn) : item.parts) {
      const zone = p.zone ?? item.zone;
      if (t !== 'hair' || !hidden.has(zone)) out.push({ ...p, type: t, ...(zone && { zone }) });
    }
    for (const b of item.bare ?? []) skin.add(b);
  }
  for (const b of skin) out.push(...bare[b]);
  for (const { mod, opts } of on) out.push(...(typeof mod.parts === 'function' ? mod.parts(opts, worn) : mod.parts ?? []).map((p) => ({ type: 'mod', ...p })));
  // What is missing goes, with whatever it was wearing or holding; the mod caps the end.
  out = out.filter((p) => !bones.has(p.bone) && !zones.has(p.zone)).map((p) => (p.wrap ? { ...p, wrap: p.wrap.filter((w) => !bones.has(w.bone)) } : p));
  // A stump on a bone that is itself gone (the hand's, when the forearm is missing too) would float: leave it off.
  for (const { mod, opts } of on) for (const id of opts.missing ?? []) out.push(...(mod.stump?.(id) ?? []).filter((p) => !bones.has(p.bone)).map((p) => ({ type: 'mod', ...p })));
  const paint = Object.assign({}, ...on.map(({ mod }) => mod.recolor));
  return out.map((p) => withGirth(onBody2({ ...p, color: repaint(p.color, paint) }), BUILDS[outfit.build ?? 'average'].girth));
}
