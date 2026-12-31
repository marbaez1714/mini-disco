// Everyday props and tools for props.js: hammer, wrench, book, torch, toolbox, umbrella. They are made of the
// building blocks in solids.js; the grips are made of the ways in ways.js. Same units and rules as there: a prop is a few closed
// solids, given in its own terms [x sideways, y upright, z = x cross y] round its grip. 2.4 units print as 0.8 mm: nothing that
// stands free is thinner. The order of the solids is the order of the colours in colours.js.
import * as THREE from 'three';
import { corners, cushion, hose, loft, moved, oblong, round, rounded, slab, spun, tube } from './solids.js';
import { about, ALONG, backed, capped, crook, fist, hugged, hung, OUT, pinch, THUMB, tray, V } from './ways.js';

// --- the props ------------------------------------------------------------------------------------------------------------
// Hammer: the face of its head towards +x, the claw towards -x. Its slices: [x, y, half its height, half its width, how round its corners are (none: it is a circle), how far it leans].
const HEAD = [[-6, 8.7, 0.85, 1.75, 0.35, 42], [-5, 9.65, 1, 1.8, 0.45, 34], [-3.9, 10.3, 1.25, 1.8, 0.6, 20], [-2.7, 10.65, 1.55, 1.8, 0.7, 8], [-1.6, 10.8, 1.75, 1.8, 0.75], [0.9, 10.8, 1.75, 1.8, 0.9], [1.8, 10.8, 1.55, 1.55], [2.5, 10.8, 1.5, 1.5], [3, 10.8, 2.2, 2.2], [4.7, 10.8, 2.2, 2.2], [5.1, 10.8, 1.85, 1.85]];
const disc = (r) => Array.from({ length: 24 }, (_, i) => { const t = (i + 0.5) * Math.PI / 12; return [Math.cos(t) * r, Math.sin(t) * r]; });      // point for point like `corners`
const hammer = [
  spun(12, [[-5.55, 0.9], [-5.2, 1.45], [-4.7, 1.6], [-4, 1.52], [-3.1, 1.3], [-2.4, 1.25], [11.5, 1.25]]),
  loft(HEAD.map(([x, y, h, w, r, lean = 0]) => (r ? corners(h, w, r) : disc(h)).map(([a, b]) => { const t = THREE.MathUtils.degToRad(lean); return V(x - Math.sin(t) * a, y + Math.cos(t) * a, b); }))),
];

// Wrench: an open jaw at the top, a ring at the bottom, flat in the palm.
const turned = (list, deg, y) => list.map(([a, b]) => { const p = V(a, b).applyAxisAngle(V(0, 0, 1), THREE.MathUtils.degToRad(deg)); return [p.x, p.y + y]; });
const ring = (n, r, y, from = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + from) / n) * 2 * Math.PI; return [Math.cos(a) * r, y + Math.sin(a) * r]; });
// the outline of its jaw and handle, and how round each corner of that is; the ring closes it at the bottom
const JAW = [[1.6, -3.6, 0], [3.8, -1.5, 2.6], [4.2, 1.2, 2.6], [3.7, 3.6, 0.7], [1.3, 3.6, 0.6], [1.3, 0.3, 0.7], [-1.3, 0.3, 0.7], [-1.3, 3.6, 0.6], [-3.7, 3.6, 0.7], [-4.2, 1.2, 2.6], [-3.8, -1.5, 2.6], [-1.6, -3.6, 0]], RING = -7.6, EYE = ring(24, 3.6, RING, 6), at = EYE.findIndex(([x]) => x < -1.9), eye = EYE.slice(at, EYE.length - at + 1);
const LINE = [...turned(JAW, -15, 10.6), [-1.35, 5.6], [-1.35, RING + 4.2], ...eye, [1.35, RING + 4.2], [1.35, 5.6]], BENDS = [1.5, ...JAW.slice(1, -1).map((p) => p[2]), 1.5, 3, 3, ...eye.map(() => 0), 3, 3];
const wrench = [slab(rounded(LINE, BENDS, true), 2.6, 0.45, [ring(6, 1.45, RING)])];

// Book: spine towards -x, upright along y. A cover round a block of pages that stands back a little on three sides.
const BW = 4.5, BH = 6.2, BT = 1.4;
const SPINE = Array.from({ length: 9 }, (_, i) => { const t = (1 - i / 4) * Math.PI / 2; return [-BW + 0.75 * (1 - Math.cos(t)), Math.sin(t) * BT]; }), EDGE = 0.9;      // its back is a little round
const cover = slab([[BW, -BT], [BW, -BT + EDGE], [-BW + 1.1, -BT + EDGE], [-BW + 1.1, BT - EDGE], [BW, BT - EDGE], [BW, BT], ...SPINE], 2 * BH, 0.2);
const book = [
  { ...cover, pts: cover.pts.map((p) => V(p.x, p.z, -p.y)) },
  loft([-BH + 0.5, BH - 0.5].map((y) => [V(-BW + 0.6, y, -BT + 0.6), V(BW - 0.5, y, -BT + 0.6), V(BW - 0.5, y, BT - 0.6), V(-BW + 0.6, y, BT - 0.6)])),
];

// Torch: the light at the top.
const torch = [
  spun(16, [[-6.4, 1.25], [-6, 1.6], [4.6, 1.6]]),
  spun(20, [[4.2, 1.65], [4.8, 1.75], [5.4, 2.05], [6.1, 2.5], [6.8, 2.8], [9, 2.8], [9.3, 2.5]]),
  spun(20, [[8.6, 2.1], [9.6, 2.1], [9.8, 1.9]]),
  { ...cushion([0, 0], 0.75, 1.1, 0.5, [[-1, 0], [-2.1, 0], [-2.35, 0.25]], 2) },      // the switch, for the thumb
];

// Toolbox: hangs from the bar of its handle, which is at the origin, like the bag. The bar goes into a bracket at either end.
const box = (x, z, y, r) => corners(x, z, r, 0, 4).map(([a, b]) => V(a, y, b)), side = (x, z) => loft([-10.7, -7.9].map((y) => oblong(1, 0.6, y).map((p) => p.add(V(x, 0, z)))));
const EYE_R = 1.65, bracket = slab([[EYE_R, -7], ...Array.from({ length: 11 }, (_, i) => [Math.cos(i * Math.PI / 10) * EYE_R, Math.sin(i * Math.PI / 10) * EYE_R]), [-EYE_R, -7]], 2.1, 0.25);
const toolbox = [
  loft([box(6.7, 3.1, -15.6, 0.7), box(7, 3.4, -15.2, 0.9), box(7, 3.4, -8.8, 0.9)]),
  loft([box(7.5, 3.9, -9.3, 1.1), box(7.5, 3.9, -7.8, 1.1), box(5.7, 2.1, -5.4, 0.6)]),
  tube(1.2, 6.2),
  ...[-4.4, 4.4].flatMap((x) => [side(x, 3.8), side(x, -3.8)]),
  ...[-1, 1].map((s) => moved(bracket, (p) => V(5.4 * s + p.z, p.y, p.x))),
];

// Umbrella, rolled up: a hooked handle on the shaft of the walking stick. A short one is smaller in all its parts, or the cloth would fold up into its strap.
// The folds run straight down: twisted ones break up into splinters.
const FOLDS = 5, star = (r, y, deep = 0.15) => Array.from({ length: FOLDS * 5 }, (_, i) => { const a = (i / (FOLDS * 5)) * 2 * Math.PI, k = r * (1 - deep + deep * Math.cos(FOLDS * a)); return V(Math.cos(a) * k, y, Math.sin(a) * k); });
const umbrella = ({ length: l }) => {
  const k = Math.min(1, l / 32), NECK = Math.min(-4, -9.2 * k), LOW = -l + 5.6 * k;
  const mid = (NECK - l + 5 * k) / 2;
  return [
    loft([star(1.25, NECK + 0.9, 0), star(1.75, NECK + 0.6, 0.04), star(2.55, NECK - 0.6 * k, 0.1), star(3.05, NECK - 2 * k), star(3.1, NECK - 3.2 * k), star(2.2, LOW + 1.8 * k), star(1.95, LOW + 0.4 * k, 0.12), star(1.6, LOW - 0.6 * k, 0.06), star(1.2, LOW - 1.1 * k, 0)], 100),
    hose(rounded([[0, NECK - 1], [0, 0], [10.3, 0], [10.3, -4.4]], 2.6), 1.3, { ends: [0, 0.6] }),
    spun(20, [[mid - 1.2 * k, 2.65], [mid + 1.2 * k, 2.65]]),
    spun(12, [[-l, 1.2], [-l + 6 * k, 1.2]]),
  ];
};

// --- the grips: see PROPS in props.js -------------------------------------------------------------------------------------
const flat = [10, 3, -4, -12].map((lean) => ({ as: 'flat', lean })), spread = [14, 5, -5, -14].map((lean) => ({ as: 'wrap', lean }));
export const EVERYDAY = {
  hammer: { label: 'Hammer', solids: () => hammer, room: 0.25, grips: {
    ready: { label: 'Ready', ways: fist({ r: 1.25, at: -0.5, lie: 20 }), hold: { fingers: 'wrap', thumb: 'meet' } },
    choked: { label: 'Choked up', ways: fist({ r: 1.25, at: 4, lie: 2 }), hold: { fingers: 'wrap', thumb: { line: [0, 1, 0] } } },
    claw: { label: 'Claw first', ways: fist({ r: 1.25, at: -0.5, lie: 35, turn: 180 }), hold: { fingers: 'wrap', thumb: 'lock' } },
    head: { label: 'By the head', ways: capped({ end: 12.6 }), hold: { fingers: spread, thumb: 'meet' } },
  } },
  wrench: { label: 'Wrench', solids: () => wrench, room: 0.25, grips: {
    ready: { label: 'Ready', ways: fist({ r: 1.3, lie: 20 }), hold: { fingers: ['flat', 'wrap', 'wrap', 'wrap'], thumb: { line: [0, 1, 0] } } },
    end: { label: 'By the end', ways: fist({ r: 1.3, at: -3, lie: 5, turn: 90 }), hold: { fingers: 'wrap', thumb: 'lock' } },
    ring: { label: 'Ring first', ways: fist({ r: 1.3, at: 2, lie: 25, flip: true }), hold: { fingers: 'wrap', thumb: 'meet' } },
    open: { label: 'On the palm', ways: pinch({ thick: 1.3, far: 1.6, y: about(THUMB, OUT, 25), x: about(ALONG, OUT, 25) }), hold: { fingers: flat, thumb: 'meet' } },
  } },
  book: { label: 'Book', solids: () => book, room: 0.25, grips: {
    edge: { label: 'By the edge', ways: pinch({ thick: BT, far: BW }), hold: { fingers: flat, thumb: 'meet' } },
    hugged: { label: 'At the side', ways: hugged({ far: BW, thick: BT, y: THUMB, x: ALONG.clone().negate(), side: -3.4 }), hold: { fingers: 'curl', thumb: { line: [1, 0, 0] } } },
    spine: { label: 'By the spine', ways: backed({ end: BW }), hold: { fingers: spread, thumb: 'meet' } },
    tray: { label: 'On the palm', ways: pinch({ thick: BT, far: 1.2 }), hold: { fingers: 'flat', thumb: 'meet' } },
  } },
  torch: { label: 'Torch', solids: () => torch, room: 0.25, grips: {
    point: { label: 'Pointing it', ways: fist({ r: 1.6, at: -1.5, lie: 45 }), hold: { fingers: [{ as: 'flat', lean: 14 }, 'wrap', 'wrap', 'wrap'], thumb: { on: [0, 0, -2.3] } } },
    over: { label: 'Overhand', ways: fist({ r: 1.6, at: -2.4, turn: 180, flip: true }), hold: { fingers: 'wrap', thumb: { on: [0, -6.4, 0] } } },
    head: { label: 'By the head', ways: fist({ r: 1.6, at: 1.5, lie: 10 }), hold: { fingers: 'wrap', thumb: 'lock' } },
    candle: { label: 'Like a candle', ways: capped({ end: 6.4, up: -1, along: 1.5 }), hold: { fingers: spread, thumb: 'meet' } },
  } },
  toolbox: { label: 'Toolbox', upright: true, solids: () => toolbox, room: 0.2, grips: {
    fist: { label: 'In the fist', ways: hung({ r: 1.2, where: 'palm' }), swings: () => [tube(1.2, 6.2)], hold: { fingers: 'curl', thumb: 'lock' } },
    fingers: { label: 'In the fingers', ways: hung({ r: 1.2, where: 'root' }), swings: () => [tube(1.2, 6.2)], hold: { fingers: 'hook', thumb: 'meet' } },
    hugged: { label: 'At the side', ways: hugged({ far: 15.6, thick: 3.4, y: ALONG.clone().negate(), x: THUMB, side: -4.4 }), hold: { fingers: 'curl', thumb: { line: [0, 1, 0] } } },
    under: { label: 'From below', ways: tray({ foot: 15.6, x: THUMB }), hold: { fingers: 'flat', thumb: 'meet' } },
  } },
  umbrella: { label: 'Umbrella', upright: true, solids: umbrella, room: 0.4, grips: {
    down: { label: 'By the crook', stands: 'length', ways: crook({ r: 1.3, lean: 5, more: { length: 1, least: 10.5 } }), hold: { fingers: 'wrap', thumb: { line: [1, 0, 0] } } },
    lean: { label: 'Leaning on it', stands: 'length', ways: crook({ r: 1.3, lean: 80, more: { length: 1, least: 10.5 } }), hold: { fingers: [{ lay: [0, -1, 0] }, 'wrap', 'wrap', 'wrap'], thumb: 'meet' } },
    point: { label: 'Pointing it', ways: fist({ r: 1.3, at: -5.4, lie: 30, flip: true, more: { length: 0.95, least: 36 } }), hold: { fingers: 'wrap', thumb: 'lock' } },
    middle: { label: 'By the middle', ways: fist({ r: 2.1, at: -19, lie: 5, more: { length: 0.95, least: 36 } }), hold: { fingers: spread, thumb: 'meet' } },
  } },
};
