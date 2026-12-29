// Fantasy hand props: sword, shield, wizard's staff, battle axe. Entries for PROPS in props.js, which explains how a prop is held;
// each has a few grips of its own to pick from.
// Units are those of props.js: the man's hand, [along the fingers, out of the palm, towards the thumb]; 1 is about 1.9 cm at life size and
// 0.33 mm in print. Free-standing parts are 2.6 thick or more, so they still print 0.8 mm thick from the smaller hands.
// Every solid has its own colour: PROP_COLOURS in colours.js lists them in the order they are made here.
import { ALONG, capped, fist, held, OUT, pinch, THUMB, V } from './ways.js';

// Solids of one prop overlap by 0.4 or more and never end in the same plane: faces that only just meet spoil the export.

// --- solids: closed, big flat facets -------------------------------------------------------------------------------------
/** Rings of points joined up, closed at both ends. Every ring has the same number of points and is convex. */
function loft(rings) {
  const n = rings[0].length, idx = [];
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; idx.push(a, b, b + n, a, b + n, a + n); }
  const top = (rings.length - 1) * n; for (let i = 1; i + 1 < n; i++) idx.push(0, i + 1, i, top, top + i, top + i + 1);
  return { pts: rings.flat(), idx };
}
/** A ring round the upright axis: `n` corners, `r` from the middle of a side. */
const round = (n, r, y) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * Math.PI, k = r / Math.cos(Math.PI / n); return V(Math.cos(a) * k, y, Math.sin(a) * k); });
const turned = (n, profile) => loft(profile.map(([y, r]) => round(n, r, y)));
/** A bar along a bent line in the x-y plane, `t` thick that way and `w` thick across, with mitred corners. */
function bar(line, t, w = t) {
  const at = line.map(([x, y]) => V(x, y, 0));
  return loft(at.map((p, i) => {
    const a = (at[i - 1] ? p.clone().sub(at[i - 1]) : at[1].clone().sub(p)).normalize(), b = (at[i + 1] ? at[i + 1].clone().sub(p) : a.clone()).normalize();
    const m = a.clone().add(b).normalize(), side = V(-m.y, m.x, 0).multiplyScalar(t / 2 / m.dot(a)), z = V(0, 0, w / 2);
    return [p.clone().add(side).add(z), p.clone().add(side).sub(z), p.clone().sub(side).sub(z), p.clone().sub(side).add(z)];
  }));
}
/** The same solid with its points moved. */
const moved = ({ pts, idx }, f) => ({ pts: pts.map(f), idx });

// --- sword and axe: held in the fist, the business end on the thumb's side ----------------------------------------------
/** A slice of the blade: `w` to each edge, `t` to each flat. The edge itself is EDGE wide, so it prints. */
const EDGE = 1.6;
const blade = (w, t, y) => [V(-w, y, -EDGE / 2), V(-w * 0.45, y, -t), V(w * 0.45, y, -t), V(w, y, -EDGE / 2), V(w, y, EDGE / 2), V(w * 0.45, y, t), V(-w * 0.45, y, t), V(-w, y, EDGE / 2)];
const box = (x, y0, y1, z) => loft([y0, y1].map((y) => [V(-x, y, -z), V(x, y, -z), V(x, y, z), V(-x, y, z)]));
const sword = [
  loft([blade(3.3, 1.4, 6), blade(3.1, 1.4, 34), blade(1.1, 1, 40)]),
  box(7, 5, 7.8, 1.7),
  turned(8, [[-5.4, 1.25], [5.6, 1.25]]),
  turned(8, [[-8.6, 1.3], [-7, 2.3], [-4.8, 1.75]]),
];

/** One half of the axe head, towards +x: narrow at the haft, a wide curved edge. */
function bit(s) {
  // each slice starts in its middle, as the ends are closed from the first point: so the cutting edge is as wide all along
  const slice = (x, mid, h, t) => [V(mid, 0, -t), V(x, h, -t), V(x, h, t), V(mid, 0, t), V(x, -h, t), V(x, -h, -t)].map((p) => V(p.x * s, p.y + 22, p.z));
  return loft([slice(-1, -1, 2.6, 1.6), slice(3.4, 3.4, 3, 1.6), slice(7.4, 9, 7.4, 1.35), slice(8.3, 10.4, 7.8, EDGE / 2)]);
}
const axe = [
  turned(8, [[-13, 1.45], [27.5, 1.45]]),
  bit(1), bit(-1),
  turned(8, [[17.6, 2.3], [26.4, 2.3]]),
];

// --- shield: a round board on a grip that goes round the hand ------------------------------------------------------------
// y out of the front of the shield, x along the grip; the fist is at the origin and the back of the board at BACK.
const BACK = 6.3, R = 13;      // room for the fist behind the board
const shield = [
  turned(16, [[BACK, R - 0.6], [BACK + 2.6, R]]),
  turned(16, [[BACK + 1.6, R - 2.4], [BACK + 3.5, R - 2.7], [BACK + 4.3, 5]]),
  turned(12, [[BACK + 3.4, 4], [BACK + 5.4, 3.5], [BACK + 6.6, 1.9]]),
  bar([[-7.4, BACK + 1], [-6.4, 0], [6.4, 0], [7.4, BACK + 1]], 2.7),
];
/** By its grip, the board facing `front`. */
const strapped = (front) => ({ palm }) => [0, 0.2, -0.2].map((d) => held(palm(1.35).add(V(d, 0, 0)), front, THUMB.clone()));

// --- wizard's staff ------------------------------------------------------------------------------------------------------
const WOOD = 1.45, CLAW = [[-3.9, 10.2], [-5.2, 5], [0, 0.4], [5.2, 5], [3.9, 10.2]];
/** `above`, `below`: how much of it there is on either side of the hand. */
const staff = ({ above, below }) => [
  turned(8, [[-below, WOOD], [above + 1, WOOD]]),
  ...[bar(CLAW, 2.7), turned(6, [[0.3, 1.7], [4.4, 3.4], [8.6, 3.4], [13, 0.9]])].map((s) => moved(s, (p) => V(p.x, p.y + above, p.z))),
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
    front: { label: 'Out in front', ways: strapped(ALONG.clone()), hold: { fingers: 'wrap', thumb: 'lock' } },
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
