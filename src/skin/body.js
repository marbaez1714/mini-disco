// The mannequin as ONE signed distance field, in the bind pose (arms 40 degrees out, legs a little apart).
// Proportions follow the rig's landmarks (src/rig.js): crown 96, eyes 89.5, chin 82.4, shoulders 78, hips 50,
// knees 27, ankles 5; about seven heads, the usual miniature head size. Limbs are modelled along their own bones,
// so the same numbers work whatever the bind angles are. Left side only; the right is its mirror image.
// The look is a plain, sturdy adult, clothes-ready: soft features that read at 8 mm (1 unit is about 0.09 mm),
// nothing hollow, no anatomy a garment would have to hide.
import { bindMatrices, SKIN_BONES } from './bones.js';
import { blend, both, capsule, ellipsoid, inFrame, loft, meet, mirror, move, relief, roundCone, smin, sphere, within } from './sdf.js';

const W = bindMatrices().world, frame = (bone) => W[SKIN_BONES.indexOf(bone)].elements;
const inBone = (bone, f) => inFrame(f, frame(bone));
/** Bind-pose world position of a bone's joint. */
export const joint = (bone) => { const e = frame(bone); return [e[12], e[13], e[14]]; };

// --- trunk (world space: the hips, spine and chest bones are only moved up in the bind pose) ---------------
// Cross sections up the body: [y, half width, front, back]. Bones run at z = 0.
const trunkLoft = loft([
  [44.4, 3.4, 2.1, 2.4], [46, 6.4, 3.3, 4.1], [48, 8.1, 4.0, 4.75], [50, 8.55, 4.3, 5.0], [52.5, 8.45, 4.5, 4.9], [55, 8.05, 4.6, 4.4],
  [58, 7.7, 4.65, 4.0], [61, 7.6, 4.75, 4.0], [64, 7.85, 4.9, 4.25], [67, 8.35, 5.0, 4.6], [70, 8.8, 4.95, 4.85], [73, 9.0, 4.8, 4.95],
  [75.5, 8.5, 4.4, 4.75], [77.5, 6.9, 3.75, 4.2], [79, 4.6, 2.95, 3.4],
], 1.5);
const trunk = relief(blend(1.9,
  blend(2.2, trunkLoft, ellipsoid([0, 49.4, -2.55], [7.3, 4.3, 3.0]), ellipsoid([0, 59.5, 2.2], [5.2, 5.2, 2.6])), // seat (one, no cleft), belly
  ellipsoid([0, 72.4, 1.75], [7.4, 4.2, 3.0]),               // chest: one broad plane across both sides, no mounds
  both(ellipsoid([5.9, 69.0, -1.9], [2.0, 4.4, 2.4])),       // lats: a hint of taper, no wings
  both(roundCone([2.6, 79.4, -1.7], [7.7, 77.6, -0.6], 1.75, 1.3)),  // trapezius: a low, gentle slope from neck to shoulder
), 0.8, [
  [1, both(capsule([1.5, 76.4, 2.95], [8.1, 78.0, 1.05], 0.45))], // collarbones
]);

// --- neck and head (head bone at the top of the neck, y 82) ----------------------------------------------
// Head-local landmarks: chin 0.4, mouth 2.9, nose base 4.3, eyes 7.5, brow 8.4, crown 14.
const H = (x, y, z) => [x, y + 82, z];
const skull = blend(1.0,
  ellipsoid(H(0, 9.0, -0.6), [4.7, 4.8, 5.35]),      // cranium
  ellipsoid(H(0, 11.0, -0.6), [4.3, 2.85, 4.9]),     // top of the cranium: a round dome, not an egg; crown at 96
  move(loft([                                        // face and jaw: [y, half width, front, back, 0, centre z]; widest at the cheekbones
    [0.55, 1.6, 1.25, 1.5, 0, 2.5], [1.35, 2.55, 1.85, 2.6, 0, 2.15], [2.5, 3.25, 3.2, 3.4, 0, 1.05], [3.9, 3.9, 3.6, 4.0, 0, 0.65],
    [5.5, 4.38, 3.85, 4.45, 0, 0.4], [7.2, 4.42, 4.0, 4.8, 0, 0.25], [9.0, 4.55, 4.25, 5.0, 0, 0.15], [10.8, 4.5, 4.2, 5.1, 0, 0.05],
  ], 0.9, { front: 2.35 }), [0, 82, 0]),
  both(ellipsoid(H(2.6, 2.1, -0.1), [0.95, 1.25, 1.7])),  // angle of the jaw: a soft jawline wider than the neck
  both(ellipsoid(H(2.35, 5.2, 2.7), [1.75, 1.8, 1.5])),   // cheeks: full and round, rolling into the side of the face, no cheekbone edge
  both(ellipsoid(H(2.45, 3.5, 2.0), [1.45, 1.6, 1.6])),   // lower cheeks filled: no hollow under the cheekbone
  both(ellipsoid(H(2.75, 7.35, 2.6), [1.15, 1.1, 1.4])),  // outer corner of the eye filled, so the brow casts no slanted shadow
  ellipsoid(H(0, 3.6, 3.1), [1.8, 1.3, 1.5]),             // the round of the mouth over the teeth, filling up to the nose: no dip under it
  ellipsoid(H(0, 1.3, 3.45), [1.65, 1.0, 0.7]),           // chin: broad and blunt
);
const features = relief(skull, 0.4, [
  // Brow and nose as one shape, so nothing touches at a single point and leaves a tunnel. The brow is a soft
  // horizontal ledge: its shadow is what reads as the eyes at this size.
  [1, blend(0.5,
    both(ellipsoid(H(1.15, 8.42, 4.05), [1.6, 0.8, 0.8])),               // brow ledge over each eye, fading out before the temple
    roundCone(H(0, 7.7, 4.32), H(0, 5.1, 4.72), 0.5, 0.55),              // bridge: low and soft at the top, so the nose reads short
    ellipsoid(H(0, 5.7, 4.3), [0.85, 1.35, 0.6]),                        // body of the nose: a little broad
    sphere(H(0, 4.82, 4.75), 0.52),                                     // round tip, with only a little underside to cast shadow
    both(sphere(H(0.58, 4.6, 4.38), 0.42)))],                            // nostril wings
  [1, both(ellipsoid(H(1.75, 7.45, 3.9), [0.8, 0.45, 0.4]))],           // eyes: barely there, never a socket
  [1, ellipsoid(H(0, 3.15, 4.34), [1.25, 0.3, 0.38])],                  // upper lip: wide and flat, so the mouth reads relaxed, not pursed
  [1, ellipsoid(H(0, 2.6, 4.11), [1.15, 0.27, 0.36])],                  // lower lip, set back under the upper: the closed mouth is the step between them
  [1, both(ellipsoid(H(4.35, 6.45, -0.9), [0.5, 1.6, 0.95]))],          // ears, small and close to the head
  [-1, both(ellipsoid(H(4.82, 6.6, -0.75), [0.2, 0.9, 0.48]))],         // ear hollows
], 2);
// The closed mouth: one shallow, soft line between the lips (about 0.05 mm wide at 8 mm), with a tighter fillet
// than the rest of the face so it is not smoothed away.
const face = relief(features, 0.2, [[-1, capsule(H(-1.1, 2.88, 4.71), H(1.1, 2.88, 4.71), 0.27)]], 1);
const neck = blend(1.2, roundCone([0, 75.6, -0.5], [0, 83.4, -0.8], 4.4, 3.35), both(capsule(H(2.6, 4.6, -1.1), [1.0, 77.0, 2.5], 0.7)));
const headNeck = (x, y, z) => smin(neck(x, y, z), face(x, y, z), 1.3);
const axial = (x, y, z) => smin(trunk(x, y, z), headNeck(x, y, z), 1.8);

// --- arm (left; along the arm bone, -y down the arm, +x the outer side, +z the front) ---------------------
const armShape = blend(1.0,
  loft([
    [2.6, 2.0, 2.2, 2.2, -0.6], [0, 2.65, 2.65, 2.75, -0.2], [-3, 2.65, 2.6, 2.7, 0], [-7, 2.6, 2.65, 2.75, 0.1], [-11, 2.55, 2.8, 2.65, 0],
    [-14.5, 2.4, 2.45, 2.5, 0], [-17.5, 2.35, 2.3, 2.6, 0], [-19.5, 2.7, 2.6, 2.5, 0.1], [-22.5, 2.6, 2.5, 2.35, 0.1],
    [-26.5, 2.2, 2.25, 2.05, 0.05], [-30, 1.75, 2.05, 1.8, 0], [-32, 1.45, 1.95, 1.75, 0], [-32.8, 1.4, 1.9, 1.7, 0],
  ], 0.8),
  ellipsoid([0.2, -3.0, 0.0], [2.65, 4.4, 2.9]),     // deltoid, wrapping the shoulder joint
  sphere([0, -17.6, -2.05], 0.9),                     // point of the elbow
  ellipsoid([0.9, -20.0, 0.9], [1.7, 3.9, 1.7]),      // forearm muscle
);
// Hand: wrist at the origin, palm facing in (-x), thumb forward (+z). A mitten: the fingers fused into one
// gently curled block with shallow grooves, and a separate thumb.
const FINGERS = [[1.38, 3.35, 0.6], [0.46, 3.75, 0.62], [-0.46, 3.5, 0.6], [-1.32, 2.95, 0.55]];
const hand = blend(0.6,
  loft([                                                                                         // palm: from wrist width out to the knuckles
    [-0.3, 0.95, 1.6, 1.5, 0, 0.05], [-1.6, 1.0, 1.95, 1.85, -0.05, 0.05], [-3.4, 0.98, 2.2, 2.05, -0.1, 0.05],
    [-5.0, 0.85, 2.15, 2.0, -0.15, 0.05], [-5.6, 0.75, 2.05, 1.9, -0.2, 0.05],
  ], 0.7),
  blend(0.8, ...FINGERS.flatMap(([z, L, r]) => [                                                 // fingers, fused
    capsule([-0.15, -5.0, z], [-0.35, -5.0 - 0.6 * L, z], r),
    capsule([-0.35, -5.0 - 0.6 * L, z], [-0.85, -5.0 - L, z * 0.96], r * 0.94),
  ])),
  roundCone([-0.65, -1.5, 1.7], [-0.95, -3.9, 2.75], 0.76, 0.66), roundCone([-0.95, -3.9, 2.75], [-1.25, -5.35, 2.85], 0.66, 0.56), // thumb
  ellipsoid([-0.5, -2.6, 1.4], [0.9, 1.75, 1.05]),                                               // ball of the thumb
);
const [S, E] = [joint('armL'), joint('handL')];
const armAt = inBone('armL', armShape), handAt = inBone('handL', hand);
const armL = within((x, y, z) => smin(armAt(x, y, z), handAt(x, y, z), 0.9), capsule(S, [E[0] + (E[0] - S[0]) * 0.36, E[1] + (E[1] - S[1]) * 0.36, 0], 5.8));

// --- leg (left; along the thigh bone, -y down the leg) --------------------------------------------------------
const legShape = blend(1.0,
  loft([
    [3, 3.25, 3.05, 3.4, -0.9], [0, 4.5, 4.3, 4.8, -0.55], [-3, 4.6, 4.6, 4.7, -0.35], [-7.5, 4.4, 4.6, 4.35, -0.1], [-12.5, 4.0, 4.2, 3.9, -0.05],
    [-17.5, 3.5, 3.6, 3.3, -0.2], [-21, 3.1, 3.15, 2.95, -0.2], [-23.5, 2.9, 2.9, 2.75, -0.05], [-26, 2.75, 2.7, 2.8, 0],
    [-29, 2.95, 2.65, 3.5, 0], [-32, 3.05, 2.6, 3.8, -0.05], [-36, 2.75, 2.45, 3.2, 0], [-40, 2.25, 2.2, 2.3, 0], [-43.5, 2.1, 2.1, 2.15, 0],
    [-45.5, 2.15, 2.25, 2.25, 0],
  ], 1.0),
  ellipsoid([0, -23.0, 2.3], [1.5, 1.7, 0.95]),       // kneecap
  ellipsoid([0, -23.6, 0], [3.05, 2.5, 2.7]),         // knee
  ellipsoid([-1.6, -19.8, 1.0], [1.9, 3.2, 1.9]),     // inner thigh muscle above the knee
  ellipsoid([-0.9, -31.5, -1.75], [1.9, 5.0, 2.05]),  // calf, inner
  ellipsoid([1.0, -30.5, -1.55], [1.8, 4.4, 1.95]),   // calf, outer
);
// Foot: ankle at the origin, sole flat at y = -5 (where the poses plant it), toes along +z. Plain and a little
// chunky, like a simple shoe: one rounded toe box, no separate toes.
const foot = meet(blend(1.0,
  ellipsoid([0, -3.2, -1.4], [1.95, 1.9, 2.15]),      // heel
  ellipsoid([0, -1.4, 0.2], [2.1, 2.4, 2.3]),         // ankle
  ellipsoid([0.05, -3.05, 3.0], [2.4, 1.95, 4.2]),    // instep
  ellipsoid([-0.1, -3.7, 6.9], [2.6, 1.4, 2.4]),      // ball
  ellipsoid([-0.15, -3.85, 8.8], [2.35, 1.2, 1.95]),  // toe box
), (x, y) => -5 - y, 0.5);
const [Hj, A] = [joint('thighL'), joint('footL')];
const legAt = inBone('thighL', legShape), footAt = inBone('footL', foot);
const legL = within((x, y, z) => smin(legAt(x, y, z), footAt(x, y, z), 1.0), capsule(Hj, [A[0], A[1], A[2] + 4], 8));

const armR = mirror(armL), legR = mirror(legL);
/** Each body region on its own, for skin weights: which bone chain a point belongs to. */
export const REGIONS = { axial, armL, armR, legL, legR };
const K = { arm: 1.9, leg: 2.5 };
/** The whole body: every limb blends into the trunk but never into another limb. */
export function field(x, y, z) {
  const a = axial(x, y, z);
  return Math.min(smin(a, armL(x, y, z), K.arm), smin(a, armR(x, y, z), K.arm), smin(a, legL(x, y, z), K.leg), smin(a, legR(x, y, z), K.leg));
}
/** Bind-pose bounds to polygonise in. */
export const BOX = [[-40, -1, -7.5], [40, 97, 13]];
