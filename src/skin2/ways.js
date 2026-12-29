// Ways to lay a prop in the hand, for the named grips of props.js, props-everyday.js and props-fantasy.js.
//
// A grip is fixed: it says once where the prop lies in the hand, and it stays there whatever the pose. It is given in the hand's own terms,
// [along the fingers, out of the palm, towards the thumb], from the measures of the hand as it is (`places` in grip.js), so it fits any body.
// Each way gives a short list of places close to each other, the wanted one first: if a hand cannot close well on that one, the next is taken.
// That is settled once for each body (`settle` in props.js), never by the pose.
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const ALONG = V(1, 0, 0), OUT = V(0, 1, 0), THUMB = V(0, 0, 1);
export const about = (v, axis, deg) => v.clone().applyAxisAngle(axis, THREE.MathUtils.degToRad(deg));
/** Where a prop goes: `o` its origin, `y` its upright and `x` its sideways direction. `more`: anything its solids need to know. */
export const held = (o, y, x, more) => ({ o, y, x, z: x.clone().cross(y), ...more });
/** `x` made square to `y`. */
const square = (x, y) => x.clone().addScaledVector(y, -x.dot(y)).normalize();

/** A handle across the palm, in the fist. `r`: half its thickness; `at`: the height on the prop where the hand is; `lie`: how far its top slants
 *  towards the fingertips; `turn`: about itself, 0 with its x towards the fingertips; `flip`: its top out past the little finger instead of the thumb. */
export const fist = ({ r, at = 0, lie = 0, turn = 0, flip = false, more }) => ({ palm }) => [[0, 0], [8, 0], [-8, 0], [0, 0.8], [0, -0.8], [15, 0], [-15, 0], [8, 0.8], [-8, -0.8]].map(([a, d]) => {
  const y = about(THUMB, OUT, lie + a).multiplyScalar(flip ? -1 : 1), x = about(square(ALONG, y), y, turn);
  return held(palm(r).addScaledVector(y, -at - d), y, x, more);
});
/** The palm on the end of something that sticks straight out of it: a pommel, the head of a hammer. `end`: how far that end is from the prop's origin;
 *  `up`: 1 if it is the top that lies in the palm, -1 for the bottom; `x`: where its sideways direction points. */
export const capped = ({ end, up = 1, x = THUMB, along = 0, side = 0, more }) => ({ palm }) => [[0, 0, 0], [0.6, 0, 0], [0, 10, 0], [0, -10, 0], [0, 0, 0.6], [0, 0, -0.6], [1.2, 0, 0]].map(([a, tilt, z]) => {
  const y = about(OUT, THUMB, tilt).multiplyScalar(-up); return held(palm(0.25).addScaledVector(y, -up * end).add(V(along + a, 0, side + z)), y, square(x, y), more);
});
/** By its back, as a book is taken from a shelf: the edge on the side of -x in the palm, `end` from its origin, the rest straight out between the fingers and the thumb. */
export const backed = ({ end, along = 0, more }) => ({ palm }) => [[0, 0], [0.6, 0], [-0.6, 0], [0, 10], [0, -10], [1.2, 0]].map(([a, tilt]) => { const x = about(OUT, THUMB, tilt); return held(palm(0.25).addScaledVector(x, end).add(V(along + a, 0, 0)), THUMB.clone(), x, more); });
/** The handle of a walking stick in the fist, its shaft just past the forefinger. `r`: half the thickness of both; `lean`: 0 with the shaft along the
 *  fingers, as when the arm hangs down, 90 with it straight out of the palm, as when the hand rests on it. */
export const crook = ({ r, lean, more = { length: 1 } }) => ({ palm, wide }) => [0, 8, -8].flatMap((a) => [0, 0.4].map((d) => held(palm(r).setZ(wide[1] + r - 0.1 + d), about(ALONG, THUMB, lean + a).negate(), THUMB.clone().negate(), more)));
/** On the open hand, palm up. `foot`: how far below its origin it stands; `x`: where its sideways direction points; `along`: how far from the wrist its middle is. */
export const tray = ({ foot, x = ALONG, along = 6.4, side = 0, up = OUT, more }) => ({ pads }) => [0, 0.15, -0.15, 0.3].flatMap((d) => [0, -0.7, 0.7].map((a) => held(V(along + a, pads - 0.15 - d, side).addScaledVector(up, foot), up, square(x, up), more)));
/** Something flat between the fingers and the thumb, sticking out past the fingertips. `thick`: half its thickness, `far`: from its middle to the edge in the hand;
 *  `y`, `x`: its directions in the plane of the hand; `deep`: how far from the wrist that edge is; `near`: how much further it may be. */
export const pinch = ({ thick, far, deep = 5, y = THUMB, x = ALONG, side = 0, lift = 0, near = [0, 0.8, -0.8, 1.6], more }) => ({ pads }) => near.flatMap((d) => [0, 0.2, -0.3].map((h) => held(V(deep + d + far, pads + thick - 0.3 + lift - h, side), y, x, more)));
/** Flat against the palm with the fingertips hooked round its far edge. `far`: from its origin to that edge, along the fingers; `thick`: from its origin to the face in the palm. */
export const hugged = ({ far, thick, y, x, side = 0, edge = 9.3, more }) => ({ pads }) => [0, -0.5, 0.5, -1].flatMap((d) => [0, 0.2].map((h) => held(V(edge + d - far, pads + thick - 0.25 - h, side), y, x, more)));
/** Hanging from a bar that lies across the hand and is its own axle: the hand stays shut round the bar and the rest swings on it to hang down.
 *  `where`: 'palm' in the fist, 'root' deep in the fingers, 'hook' at their middle joints; `r`: half its thickness. */
export const hung = ({ r, where }) => (hand) => [0, 0.2, -0.2].map((d) => held(hand[where](r).add(V(d, 0, 0)), ALONG.clone().negate(), THUMB.clone()));

const REST = [-95, 125], SEAM = -140;      // how far it swings: towards the back of the hand, and past the palm; and where it goes from one end to the other
/** How a hung prop hangs now: the same grip turned about its bar. `up`: which way is up, in the hand's terms. It moves on smoothly with the hand, and
 *  when the bar is upright, so that nothing pulls it either way, it hangs along the fingers. */
export function swung(g, up) {
  const a = -up.dot(square(ALONG, g.x)), b = -up.dot(square(OUT, g.x)), pull = THREE.MathUtils.smoothstep(Math.hypot(a, b), 0, 0.35);
  let deg = THREE.MathUtils.radToDeg(Math.atan2(b, a)); if (deg < SEAM) deg += 360; deg = pull * THREE.MathUtils.clamp(deg, ...REST);
  return held(g.o, about(g.y, THUMB, deg), g.x);
}
