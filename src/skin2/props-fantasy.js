// Fantasy hand props: sword, shield, wizard's staff, battle axe. Entries for PROPS in props.js, which explains how a prop is held;
// each has a few grips of its own to pick from.
// Units are those of props.js: the man's hand, [along the fingers, out of the palm, towards the thumb]; 1 is about 1.9 cm at life size and
// 0.33 mm in print. Free-standing parts are 2.6 thick or more, so they still print 0.8 mm thick from the smaller hands.
// Every solid has its own colour: PROP_COLOURS in colours.js lists them in the order they are made here.
import { hose, loft, moved, rounded, spun } from './solids.js';
import { ALONG, capped, fist, held, OUT, pinch, THUMB, V } from './ways.js';

// Solids of one prop overlap by 0.4 or more and never end in the same plane: faces that only just meet spoil the export.

// --- sword and axe: held in the fist, the business end on the thumb's side ----------------------------------------------
/** A slice of the blade: `w` to each edge, `t` to each flat. The edge itself is EDGE wide, so it prints. */
const EDGE = 1.6;
const blade = (w, t, y) => [V(-w, y, -EDGE / 2), V(-w * 0.45, y, -t), V(w * 0.45, y, -t), V(w, y, -EDGE / 2), V(w, y, EDGE / 2), V(w * 0.45, y, t), V(-w * 0.45, y, t), V(-w, y, EDGE / 2)];
const box = (x, y0, y1, z) => loft([y0, y1].map((y) => [V(-x, y, -z), V(x, y, -z), V(x, y, z), V(-x, y, z)]));
const FLATS = 14;      // degrees: the ridges along a blade are faint folds, and stay
const sword = [
  loft([blade(3.3, 1.4, 6), blade(3.1, 1.4, 34), blade(2.35, 1.25, 37.6), blade(1, 0.95, 40.2)], FLATS),
  box(7, 5, 7.8, 1.7),
  spun(12, [[-5.4, 1.25], [5.6, 1.25]]),
  spun(16, [[-8.75, 0.5], [-8.6, 1.2], [-8.1, 1.85], [-7.3, 2.28], [-6.5, 2.3], [-5.7, 1.95], [-5.1, 1.5], [-4.6, 1.3]]),
];

/** One half of the axe head, towards +x: narrow at the haft, a wide curved edge. Each slice from the haft outwards: [x at its ends, x in its middle, half its height, half its thickness];
 *  it is flat up to the last but one, where the edge is ground. */
const HEAD = [[-1, -1, 2.6, 1.6], [2, 2, 2.65, 1.6], [3.6, 3.7, 3.1, 1.58], [4.8, 5.1, 3.95, 1.54], [5.9, 6.6, 5.2, 1.48], [6.8, 7.9, 6.5, 1.42], [7.5, 9, 7.4, 1.35], [8.3, 10.4, 7.8, EDGE / 2]], DOWN = 8;
function bit(s) {
  const wide = DOWN + 1, n = HEAD.length * wide, last = HEAD.length - 1, pts = [], idx = [], quad = (a, b, c, d) => idx.push(a, b, c, a, c, d);
  for (const z of [1, -1]) for (const [x, mid, h, t] of HEAD) for (let i = 0; i < wide; i++) { const v = 1 - 2 * i / DOWN; pts.push(V((x + (mid - x) * (1 - v * v)) * s, h * v + 22, t * z)); }
  const at = (z, k, i) => z * n + k * wide + i;
  for (let k = 0; k < last; k++) { for (let i = 0; i < DOWN; i++) { quad(at(0, k, i), at(0, k, i + 1), at(0, k + 1, i + 1), at(0, k + 1, i)); quad(at(1, k, i), at(1, k + 1, i), at(1, k + 1, i + 1), at(1, k, i + 1)); } quad(at(0, k, 0), at(0, k + 1, 0), at(1, k + 1, 0), at(1, k, 0)); quad(at(0, k, DOWN), at(1, k, DOWN), at(1, k + 1, DOWN), at(0, k + 1, DOWN)); }
  for (let i = 0; i < DOWN; i++) { quad(at(0, 0, i), at(1, 0, i), at(1, 0, i + 1), at(0, 0, i + 1)); quad(at(0, last, i), at(0, last, i + 1), at(1, last, i + 1), at(1, last, i)); }
  return { pts, idx, crisp: FLATS };
}
const axe = [
  spun(12, [[-13, 1.2], [-12.7, 1.45], [27.2, 1.45], [27.5, 1.2]]),
  bit(1), bit(-1),
  spun(16, [[17.6, 2], [17.9, 2.3], [26.1, 2.3], [26.4, 2]]),
];

// --- shield: a round board on a grip that goes round the hand ------------------------------------------------------------
// y out of the front of the shield, x along the grip; the fist is at the origin and the back of the board at BACK.
const BACK = 6.3, R = 13;      // room for the fist behind the board
const shield = [
  spun(32, [[BACK, R - 0.9], [BACK + 0.4, R - 0.45], [BACK + 2.2, R], [BACK + 2.6, R - 0.4]]),
  spun(32, [[BACK + 1.6, R - 2.4], [BACK + 3.5, R - 2.7], [BACK + 3.8, 9], [BACK + 4.1, 7], [BACK + 4.3, 5]]),
  spun(20, [[BACK + 3.4, 4], [BACK + 4.6, 3.95], [BACK + 5.4, 3.5], [BACK + 6.1, 2.65], [BACK + 6.5, 1.6], [BACK + 6.65, 0.5]]),
  hose(rounded([[-7.4, BACK + 1], [-6.6, 0], [6.6, 0], [7.4, BACK + 1]], 2.4), 1.35),
];
/** By its grip, the board facing `front`. */
const strapped = (front) => ({ palm }) => [0, 0.2, -0.2].map((d) => held(palm(1.35).add(V(d, 0, 0)), front, THUMB.clone()));

// --- wizard's staff ------------------------------------------------------------------------------------------------------
const WOOD = 1.45, CLAW = [[-3.9, 10.2], [-5.2, 5], [0, 0.4], [5.2, 5], [3.9, 10.2]];
const ARMS = rounded(CLAW, [0, 2.6, 2.4, 2.6, 0]), PRONG = ARMS.map(([, y]) => 1.38 - 0.16 * Math.max(0, (y - 5) / 5.2));
/** `above`, `below`: how much of it there is on either side of the hand. The stone is cut: its facets stay. */
const staff = ({ above, below }) => [
  spun(12, [[-below, WOOD], [above + 1, WOOD]]),
  ...[hose(ARMS, PRONG, { ends: [0.9, 0.9] }), spun(6, [[0.3, 1.7], [4.4, 3.4], [8.6, 3.4], [13, 0.9]], { crisp: 20 })].map((s) => moved(s, (p) => V(p.x, p.y + above, p.z))),
];

// --- the grips: see PROPS in props.js ------------------------------------------------------------------------------------------
const SPREAD = [14, 5, -5, -14].map((lean) => ({ as: 'wrap', lean }));
export const FANTASY = {
  sword: { label: 'Sword', solids: () => sword, room: 0.12, grips: {
    ready: { label: 'Ready', ways: fist({ r: 1.25, lie: 20 }), hold: { fingers: 'wrap', thumb: { line: [0, 1, 0] } } },
    fencing: { label: 'Fencing', ways: fist({ r: 1.25, at: 1.6, lie: 38, turn: 90 }), hold: { fingers: [{ lay: [0, 1, 0] }, 'wrap', 'wrap', 'wrap'], thumb: 'meet' } },
    reversed: { label: 'Reversed', ways: fist({ r: 1.25, lie: 8, flip: true }), hold: { fingers: 'wrap', thumb: 'lock' } },
    rest: { label: 'Leaning on it', ways: capped({ end: 8.6, up: -1 }), hold: { fingers: SPREAD, thumb: 'meet' } },
  } },
  shield: { label: 'Shield', solids: () => shield, room: 0.25, grips: {
    arm: { label: 'On the forearm', ways: strapped(OUT.clone().negate()), hold: { fingers: 'wrap', thumb: { line: [1, 0, 0] } } },
    front: { label: 'Out in front', ways: strapped(ALONG.clone()), hold: { fingers: ['wrap', 'curl', 'curl', 'wrap'], thumb: 'lock' } },
    push: { label: 'Pushing', ways: strapped(OUT.clone()), hold: { fingers: [14, 5, -5, -14].map((lean) => ({ as: 'curl', lean })), thumb: 'meet' } },
    rim: { label: 'By the rim', ways: pinch({ thick: -BACK, far: R - 0.6, y: OUT, x: ALONG, deep: 8, lift: -0.2, near: [0] }), hold: { fingers: [10, 3, -4, -12].map((lean) => ({ as: 'flat', lean })), thumb: 'meet' } },
  } },
  staff: { label: 'Wizard staff', upright: true, solids: staff, room: 0.2, grips: {
    down: { label: 'Arm down', stands: 'below', ways: fist({ r: WOOD, lie: 52, flip: true, more: { above: 0.85, below: 1 } }), hold: { fingers: SPREAD, thumb: 'meet' } },
    upright: { label: 'Upright', stands: 'below', ways: fist({ r: WOOD, lie: 10, more: { above: 0.95, below: 0.9 } }), hold: { fingers: 'wrap', thumb: { line: [0, 1, 0] } } },
    top: { label: 'Near the top', stands: 'below', ways: fist({ r: WOOD, more: { above: 0.3, below: 1.3 } }), hold: { fingers: SPREAD, thumb: 'lock' } },
    point: { label: 'Pointing it', ways: fist({ r: WOOD, lie: 45, more: { above: 1.1, below: 0.6 } }), hold: { fingers: [{ lay: [0, 1, 0] }, 'wrap', 'wrap', 'wrap'], thumb: 'meet' } },
  } },
  axe: { label: 'Battle axe', solids: () => axe, room: 0.12, grips: {
    end: { label: 'By the end', ways: fist({ r: 1.45, at: -7, lie: 15 }), hold: { fingers: 'wrap', thumb: 'lock' } },
    high: { label: 'Near the head', ways: fist({ r: 1.45, at: 9, lie: 30 }), hold: { fingers: 'wrap', thumb: { line: [0, 1, 0] } } },
    down: { label: 'Head down', ways: fist({ r: 1.45, at: 6, lie: 0, flip: true }), hold: { fingers: SPREAD, thumb: 'meet' } },
    rest: { label: 'Leaning on it', ways: capped({ end: 27.5 }), hold: { fingers: SPREAD, thumb: 'meet' } },
  } },
};
