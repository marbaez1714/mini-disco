// One plain colour per part, only to tell the parts apart on screen: an STL has no colours. Bare skin stays clay grey.
// By garment (costumes.js), or one part of a garment. A list is for hard pieces made of several solids, in the order gear.js makes them.
import { onTip } from './hands.js';
import { MODES } from './modes.js';

const DARK = '#34393f';
const COLOURS = {
  hazmat: '#e3c23a', 'hazmat.mask': ['#8fb4c4', DARK, '#565d65', '#7b838b', '#7b838b'], 'hazmat.pads': DARK, 'hazmat.belt': DARK, 'hazmat.cuffs': '#3f84a6', 'hazmat.boots': '#4a5a3a', 'hazmat.boots.sole': DARK,
  hardhat: '#f0a92e', fullface: ['#c23b32', DARK, '#8b9096', '#8b9096', DARK], soldier: ['#66724a', '#474f35', '#474f35', '#474f35'],
  cap: ['#3f6fae', '#2f4f80', '#2f4f80'], beanie: ['#b8443c', '#8f332e', '#e6dfd0'], cowboy: ['#a9794a', '#5a3b26'], wizard: ['#4b4a94', '#4b4a94', '#d9b34a'],
  knight: ['#a3abb3', '#7d868f', '#7d868f', '#7d868f', DARK], chef: ['#f3f1ea', '#dcd8cc'], glasses: ['#3a3230', '#3a3230', '#9cc3d4', '#9cc3d4', '#3a3230', '#3a3230', '#3a3230'],
  sombrero: ['#e0b85c', '#c23b32', '#c23b32', '#c23b32'], viking: ['#a3abb3', '#a9772f', '#a9772f', '#efe6cf', '#efe6cf'],
  crown: ['#e2b23a', '#e2b23a', ...Array(6).fill('#f3ead2'), '#a8283c'], propeller: ['#d8433a', '#2f6fb4', '#2f6fb4', '#2f6fb4', '#2f6fb4', '#f2c230', '#f2c230', '#f2c230'],
  saucepan: ['#a3abb3', '#a3abb3', '#b8683c', '#a3abb3', DARK], cone: ['#ee6b1f', '#f6f2ea', '#f6f2ea', '#ee6b1f'],
  tricorn: ['#46505e', '#d9b34a'], jester: ['#c8323a', '#2f8f6b', '#f2c230', '#2f8f6b', '#c8323a', '#c8323a', '#f2c230', '#f2c230', '#f2c230'],
  lampshade: ['#efdcae', '#b8443c', '#b8443c', '#c79a3c'], duck: ['#f7cf3a', '#f7cf3a', '#f7cf3a', '#f7cf3a', '#f7cf3a', '#f07c2a', DARK, DARK],
  cake: ['#e98ba6', '#fbf7ef', '#fbf7ef', ...Array(3).fill('#e98ba6'), ...Array(3).fill('#f2b32e')],
  'backpack.pack': ['#4f7d4a', '#3d6239', '#3d6239'], 'backpack.straps': '#3b4046',
  jacket: '#7b5a3c', 'jacket.collar': '#654930',
  gilet: '#8a3540', 'gilet.collar': '#6f2a33',
  coat: '#b59a6b', 'coat.collar': '#97804f', 'coat.belt': '#6b5636', 'coat.buttons': '#6b5636',
  hoodie: '#7a68a6', 'hoodie.hood': '#66558f', 'hoodie.pocket': '#66558f', tshirt: '#cf6a4c', longsleeve: '#4f86b8',
  vest: '#6f9e8c', dungarees: '#31456b', dress: '#b8506e',
  shorts: '#c0a470', trousers: '#40527c', skirt: '#64406a', shoes: '#4a4f57', 'shoes.sole': '#c9c6bd', boots: '#6b3f2a', 'boots.sole': DARK, wellies: '#4f6b3f', 'wellies.sole': DARK,
  crop: '#54372a', bob: '#54372a', bun: '#54372a', ponytail: '#54372a', long: '#54372a', afro: '#54372a', mohawk: '#54372a', sweep: '#54372a',
  'clown.nose': '#e0242c', 'clown.grin': '#e0242c', 'clown.tufts': '#f26a1b', 'clown.hat': ['#5b3fa8', '#5b3fa8', '#f2c230', '#3f9b46', '#fbf7ef', '#f2c230'], 'clown.ruff': '#fbf7ef', 'clown.pompoms': ['#e0242c', '#2f8fd8', '#58b947'],
  'clown.cuffs': '#fbf7ef', 'clown.shoes': '#e0242c', 'clown.shoes.sole': '#f2c230', 'clown.toes': ['#e0242c', '#f2c230', '#f2c230', '#2f8fd8'],
  fullbeard: '#54372a', shortbeard: '#54372a', moustache: '#54372a',
};
// clown mode: greasepaint on the face, and clothes in two halves, each half as loud as it goes
const PAINT = '#f6f2ea', MOTLEY = { top: ['#f2c230', '#d8398a'], bottom: ['#2fa7a0', '#f07c2a'], over: ['#7b4fc0', '#58b947'] };
const HALVES = { tshirt: 'top', longsleeve: 'top', hoodie: 'top', vest: 'top', dress: 'top', shorts: 'bottom', trousers: 'bottom', skirt: 'bottom', dungarees: 'bottom', jacket: 'over', gilet: 'over', coat: 'over' };
const WHITE = '#fbf7ef';                      // the clown's gloves
const GLOVES = '#4f9bbd';                     // the hands of the hazmat suit
// Hand props: one colour, or a list by solid in the order the prop makes them.
export const PROP_COLOURS = { mug: '#d9574a', phone: '#2f3439', stick: '#9a6a40', bag: '#5b9c6a',
  sword: ['#b9c0c6', '#c79a3c', '#6b3f2a', '#c79a3c'], shield: ['#8b9096', '#b5402f', '#c79a3c', '#6b3f2a'], staff: ['#7b5a3c', '#7b5a3c', '#4fb0c4'], axe: ['#7b5a3c', '#b9c0c6', '#b9c0c6', '#565d65'],
  hammer: ['#b8642f', '#8b9096'], wrench: '#a3abb3', book: ['#8a3f4a', '#efe8d6'], torch: ['#d8a02c', DARK, '#f7efb5', '#b8443c'], toolbox: ['#c23b32', '#a02f28', DARK, '#c9c6bd', '#c9c6bd', '#c9c6bd', '#c9c6bd', DARK, DARK], umbrella: ['#2f7f86', '#9a6a40', DARK, '#565d65'],
  pan: ['#3d434a', '#b0703f', '#a3abb3', '#5d656d'], firstaid: ['#f1eee6', '#2f8f7f', '#c23b32', '#c23b32', '#2f8f7f', '#2f8f7f', '#2f8f7f', '#a3abb3', '#a3abb3'],
};

/** The mode a dressed body is in, if any. */
const modeOf = ({ parts }) => { const p = parts?.find((p) => Object.hasOwn(MODES, p.split('.')[0])); return p && MODES[p.split('.')[0]]; };
/** The colour of the hands of a dressed body, '' for bare skin. */
export const handColour = (d) => (d.parts?.includes('hazmat.suit') ? GLOVES : d.parts?.includes('clown.nose') ? WHITE : modeOf(d)?.colours?.hands ?? modeOf(d)?.skin ?? '');
/** The colour of every triangle of a dressed body, '' for bare skin. */
export function colours(d) {
  const { parts, idx, lump, main, names, pos } = d, known = {}; if (!parts) return null;
  const glove = parts.includes('hazmat.suit') ? names.map((n) => /^(hand|lowerarm)/.test(n)) : [];
  const clown = parts.includes('clown.nose'), mode = modeOf(d), hand = names.map((n) => /^hand/.test(n)), head = names.indexOf('head');
  return parts.map((part, t) => {
    const v = idx[t * 3]; if (!part && mode && !clown) {
      const n = names[main[v]], c = mode.colours; if (c.legs && /^(calf|foot)/.test(n)) return c.legs; if (c.trunk && /^(pelvis|spine|clavicle|neck)/.test(n)) return c.trunk;
      if (!hand[main[v]] || !hand[main[idx[t * 3 + 1]]] || !hand[main[idx[t * 3 + 2]]]) return mode.skin ?? '';
      return mode.colours.tips && d.tips && onTip(d.tips, ...[0, 1, 2].map((q) => (pos[v * 3 + q] + pos[idx[t * 3 + 1] * 3 + q] + pos[idx[t * 3 + 2] * 3 + q]) / 3)) ? mode.colours.tips : mode.colours.hands ?? mode.skin ?? '';
    }
    if (!part && clown && [0, 1, 2].some((k) => /^hand/.test(names[main[idx[t * 3 + k]]]))) return WHITE; if (!part) return clown && [0, 1, 2].every((k) => main[idx[t * 3 + k]] === head) ? PAINT : glove[main[v]] ? GLOVES : '';
    if (clown) { const half = MOTLEY[HALVES[part.split('.')[0]]]; if (half) return half[+(pos[v * 3] + pos[idx[t * 3 + 1] * 3] + pos[idx[t * 3 + 2] * 3] > 0)]; }
    const { c, nr } = (known[part] ??= { c: COLOURS[part] ?? mode?.colours?.[part.slice(part.indexOf('.') + 1)] ?? COLOURS[part.split('.')[0]], nr: new Map() });
    if (Array.isArray(c) && !nr.has(lump[v])) nr.set(lump[v], nr.size);      // its pieces in the order they were made
    if (!Array.isArray(c)) return c ?? ''; const i = nr.get(lump[v]); return c[i] ?? c[/\.(paws|stump)$/.test(part) ? i % c.length : 0] ?? '';
  });
}
