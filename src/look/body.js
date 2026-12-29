// The person every outfit is put on, and the measurements a garment needs to fit it.
//
// A standing figure is 96 units tall. Bones (see ../rig.js), each with its own space:
//   hips                        pelvis; the hip joints are at (+-5.5, -2, 0)
//   spine   4.5 above hips      the waist; a top's foot and the belt are here
//   chest   9.5 above spine     ribs and shoulders; the shoulder joints are at (+-12, 14, 0)
//   head    18 above chest      chin near y 1, crown near 18, face to +z
//   armL/R, foreL/R, handL/R    run down -y: elbow at -15, wrist 13.5 below that
//   thighL/R, shinL/R, footL/R  knee at -20, ankle 19 below that, the ground 5 under the ankle
//
// The trunk has no skin of its own: a top and a bottom always cover it. What they must agree on is its dressed
// surface, given here as profiles (torsoAt, pelvisAt and the limbs in LIMB). Build a garment on those and whatever
// another module lays over it (a strap, a holster, an apron) fits without knowing which garment it is.
import { K, P, TAU, blob, both, bump, clamp, ease, inSection, lerp, lowerLimb, mirrored, pointOf, profile, put, pw, skin, solid, span, surface, twin, upperLimb } from './kit.js';

const { abs, cos, min } = Math;

// =================================================================================================
// MEASUREMENTS
// =================================================================================================
/** Bone lengths. */
export const LEN = { arm: 15, fore: 13.5, thigh: 20, shin: 19, ankle: 5 };
/** In chest space: the spine joint is SPINE below the chest bone, the hips bone HIPS below, the head bone NECK above. */
export const SPINE = 9.5, HIPS = 14, NECK = 18;
/** Where limbs join, in their parent's space (left side). */
export const JOINT = { shoulder: [12, 14, 0], hip: [5.5, -2, 0] };
/**
 * Radii the rig keeps apart (its capsules, ../rig.js). Anything on these bones that is fatter sinks into the body by
 * the difference when the limb rests against it: stay inside, or at most 0.5 over for a short cuff.
 */
export const ROOM = { arm: 4.4, fore: 3.9, hand: 3.1, thigh: 5.6, shin: 4.8, hips: 7.6, spine: 8.6, chest: 8.5, head: 7.4 };

// --- trunk: the dressed surface --------------------------------------------------------------------
/**
 * The trunk from the spine joint to the shoulders, in chest space (y from -SPINE to SHOULDER). A top is this surface,
 * or stands off it. Its first key is the waist: a top ends there in a ball (cap0: -WAIST) that fills the waistband.
 */
export const WAIST = 7.3, SHOULDER = 18.2;
export const TORSO = [
  K(-SPINE, 9.4, WAIST, { rb: WAIST + 0.1, e: 2.4 }), K(-7.7, 9.4, 7.2, { rb: 7.25, e: 2.4 }), K(-6.2, 10.0, 7.9, { z: 0.1, e: 2.4 }),
  K(-3, 10.2, 7.9, { rb: 7.7, z: 0.2, e: 2.45 }), K(2, 11.0, 8.2, { rb: 7.8, z: 0.3, e: 2.5 }), K(7, 11.8, 8.4, { rb: 8.0, z: 0.4, e: 2.5 }),
  K(11, 12.1, 8.1, { rb: 8.2, z: 0.2, e: 2.5 }), K(14, 12.0, 7.4, { rb: 8.0, z: -0.1, e: 2.5 }), K(16.2, 11.3, 6.7, { rb: 7.3, z: -0.2, e: 2.5 }),
  K(17.3, 9.9, 5.9, { rb: 6.5, z: -0.3, e: 2.4 }), K(SHOULDER, 7.5, 5.1, { rb: 5.6, z: -0.3, e: 2.3 }),
];
export const torsoAt = profile(TORSO);
/** torso.front(x, y, out), torso.back(x, y, out), torso.pt(angle, y, out): points on the torso, for plates and patches. */
export const torso = surface(torsoAt);

/**
 * The pelvis in hips space (y from -6.4 to 6.3, plus a rounded crotch). A bottom is this surface. Its top rim at 6.3
 * is the waistband a top's foot goes into. BELT is the band bottoms keep for a belt: [from, to, how proud].
 */
export const PELVIS = [K(-6.4, 7.6, 6.0, { rb: 6.6, e: 2.3 }), K(-3, 9.9, 7.2, { rb: 7.6, e: 2.3 }), K(1, 10.0, 7.4, { rb: 7.6, e: 2.3 }), K(4, 9.7, 7.4, { rb: 7.5, e: 2.35 }), K(6.3, 9.6, 7.4, { rb: 7.5, e: 2.4 })];
export const pelvisAt = profile(PELVIS), pelvisSkin = surface(pelvisAt);
export const BELT = [3.0, 6.1, 1.3];

// --- limbs: dressed and bare -----------------------------------------------------------------------
/**
 * Keys of each limb half in its own bone space, lowest first. LIMB is the dressed limb (a sleeve, a trouser leg):
 * garments use these radii at the joints so that any top meets any hand and any bottom any shoe. SKIN is the bare limb.
 * A sleeve stops at WRIST and a trouser leg at ANKLE (y in fore / shin space) so cuffs and boots know where to start.
 */
export const LIMB = {
  arm: [K(-LEN.arm, 3.75), K(-9, 4.0), K(-3.5, 4.4, 4.5), K(0, 4.4)],
  fore: [K(-12.4, 3.1), K(-7, 3.5), K(0, 3.75)],
  thigh: [K(-LEN.thigh, 4.6, 4.7), K(-12, 4.9, 5.1), K(-5, 5.25, 5.6), K(0, 5.3, 5.7)],
  shin: [K(-13.6, 3.7, 3.8), K(-12.5, 4.6, 4.75), K(-10.8, 4.75, 4.9), K(-8, 4.5, 4.65, { z: -0.1 }), K(-4, 4.5, 4.7, { z: -0.2 }), K(0, 4.6, 4.7)],
};
export const SKIN = {
  arm: [K(-LEN.arm, 3.0), K(-9, 3.4), K(-3.5, 3.7, 3.8), K(0, 3.7)],
  fore: [K(-LEN.fore + 0.6, 2.3, 2.5), K(-9, 2.8), K(-3.5, 3.2), K(0, 3.0)],
  thigh: [K(-LEN.thigh, 3.9, 4.0), K(-12, 4.4, 4.6), K(-5, 4.9, 5.2), K(0, 4.9, 5.2)],
  shin: [K(-LEN.shin, 2.7, 2.9), K(-14, 3.1, 3.4, { z: -0.3 }), K(-7, 3.9, 4.3, { z: -0.6 }), K(-2.5, 3.7, 3.9, { z: -0.2 }), K(0, 3.9, 4.0)],
};
export const WRIST = -12.4, ANKLE = -13.6;
/** Section of a dressed limb half at y: limbAt('fore')(-6). */
export const limbAt = (half) => profile(LIMB[half]);

// --- head ------------------------------------------------------------------------------------------
export const HEAD = [
  K(1.2, 2.9, 2.5, { z: 3.2, e: 2.25 }),
  K(2.6, 4.0, 3.8, { z: 2.3, rb: 5.2, e: 2.3 }),
  K(4.4, 4.9, 5.0, { z: 1.2, rb: 5.6, e: 2.3 }),
  K(6.4, 5.5, 6.0, { z: 0.3, rb: 6.5, e: 2.2 }),
  K(8.4, 5.9, 6.3, { rb: 7.0, e: 2.1 }),
  K(10.4, 6.15, 6.7, { rb: 7.3 }),
  K(12.2, 6.3, 6.9, { rb: 7.4 }),
  K(14.6, 6.1, 6.5, { rb: 7.2 }),
  K(16.6, 5.1, 5.4, { rb: 6.1 }),
  K(17.8, 3.4, 3.5, { rb: 4.2 }),
];
/** The bare skull at any height of the head bone (y from 1.2 to 17.8; it is domed 0.9 beyond each end). */
export const headAt = profile(HEAD);
/**
 * The face, as relief on the front of the skull: x across, y up. A calm, neutral adult: a soft brow, the cheekbones
 * just felt, a closed mouth that is only the meeting of the lips, a firm chin. No eye pits: the eyes are flecks.
 */
const features = (x, y) => {
  x = abs(x);
  return 1.0 * bump(x, y, 2.5, 11.3, 1.7, 0.9)    // a soft arch over each eye: its shadow is the eye
    + 0.35 * bump(x, y, 0, 10.6, 1.0, 1.2)        // the bridge between them, a little lower: the brows part there
    - 0.65 * bump(x, y, 2.8, 9.9, 1.8, 0.85)      // the eye sits in under the brow: a soft hollow, no pit
    + 0.45 * bump(x, y, 3.9, 7.8, 1.9, 1.5)       // cheekbone, felt rather than seen
    - 0.15 * bump(x, y, 3.7, 4.9, 1.6, 1.4)       // the cheek softening towards the jaw
    + 0.3 * bump(x, y, 0, 5.0, 1.9, 0.9)          // upper lip
    - 0.22 * bump(x, y, 0, 3.95, 1.5, 0.3)        // where the lips meet: a line, not a groove
    + 0.45 * bump(x, y, 0, 2.5, 2.3, 1.4);        // chin, blended into the jaw
};
const faceRel = (a, s) => features(pointOf(s, a)[0], s.y) * ease(cos(a) * 1.6);
/** face.front(x, y, out): a point on the face, features included: for eyes, glasses, masks, beards, scars. */
export const face = surface(headAt, faceRel);
/** Where the hair starts: at height y it grows behind z = hairline(y). Across the forehead, back at the temple, round the ear, down to the nape. */
export const hairline = (y) => (y < 8 ? lerp(-3.0, -2.0, (y - 3.4) / 4.6) : y < 10.6 ? lerp(-2.0, 0.6, (y - 8) / 2.6) : y < 13.2 ? lerp(0.6, 3.2, (y - 10.6) / 2.6) : lerp(3.2, 6.4, min(1, (y - 13.2) / 2)));
/**
 * Hats and hair share the scalp by this rule. A hat's rim sits at HAT.rim or higher and its inside is the skull grown
 * by HAT.room or more. Hair in zone 'back' is all that shows under a hat: above HAT.thin it stands no more than
 * HAT.under off the skull. Hair in zone 'crown' is left off under a hat and may be any size.
 */
export const HAT = { rim: 13.1, room: 1.1, thin: 12.6, under: 0.6 };
/** The ear is centred here (left); EYE is the middle of the left eye on the face. */
export const EAR = [5.8, 8.5, -0.5], EYE = [2.8, 9.55];
/** The jaw is everything below this height, split off at the mouth so a mod can take it away. */
export const MOUTH = 3.95;
/**
 * One ring of a head of hair at height y: sunk into the skull in front of the hairline, standing `thick` off it behind,
 * with a vertex pair on the hairline so that edge is clean. Every fourth point behind it is the groove between two
 * locks. `scale` and `dy` shrink and drop a ring, to close a shell underneath. Loft a stack of these.
 */
export function scalpRing(y, thick, { locks = 6, groove = 0.28, scale = 1, dy = 0 } = {}) {
  const s = headAt(y), d = hairline(y) - s.z, reach = pw(d / (d >= 0 ? s.rz : s.rb), s.e / 2), ah = Math.acos(clamp(reach, -1, 0.98));
  const at = (a, out) => { const q = pointOf(s, a, out); return [q[0] * scale, y + dy, s.z + (q[2] - s.z) * scale]; };
  // Where the hairline is past the front of the skull (over the crown) the hair goes all the way round.
  return [...span(-ah, ah, 3).map((a) => at(a, reach < 0.98 ? -0.8 : thick)), ...span(ah, TAU - ah, locks * 4).map((a, j) => at(a, thick * (j % 4 === 0 ? groove : j % 4 === 2 ? 1.08 : 1)))];
}

// --- what is body, per bone ------------------------------------------------------------------------
const within = (keys, pad = 0) => { const at = profile(keys), y0 = keys[0].y, y1 = keys.at(-1).y; return (x, y, z) => y > y0 - pad && y < y1 + pad && inSection(at(clamp(y, y0, y1)), x, z); };
const trunk = (x, y, z) => (y > -SPINE && y < SHOULDER && inSection(torsoAt(y), x, z))
  || (y + HIPS > -8 && y + HIPS < PELVIS.at(-1).y && inSection(pelvisAt(y + HIPS), x, z, y + HIPS > BELT[0] && y + HIPS < BELT[1] ? BELT[2] : 0));
const SOLID = {
  chest: trunk, spine: (x, y, z) => trunk(x, y - SPINE, z), hips: (x, y, z) => trunk(x, y - HIPS, z),
  head: within(HEAD, 0.6), arm: within(LIMB.arm, 3), fore: within(LIMB.fore, 0), thigh: within(LIMB.thigh, 4), shin: within(LIMB.shin, 0),
};
/**
 * inBody(bone) gives inside(x, y, z) in that bone's space: true inside the dressed body. For chest, spine and hips it
 * is the whole trunk, belt included, so a strap can run from shoulder to hip. Hand it to band(), or test a point.
 */
export const inBody = (bone) => SOLID[bone.replace(/[LR]$/, '')];

// =================================================================================================
// THE PERSON
// =================================================================================================
// The head is one surface cut at the mouth into skull and jaw, which round off inside each other.
const FACE_A = mirrored([0, 6, 12, 18, 24, 31, 38, 46, 56, 68, 84, 104, 128, 154, 180]);
const FACE_Y = [1.2, 1.8, 2.4, 3.0, 3.5, MOUTH, 4.4, 4.9, 5.5, 6.2, 7.0, 7.8, 8.5, 9.1, 9.7, 10.3, 10.9, 11.5, 12.2, 13.4, 15.4, 17.3];
const skull = skin(FACE_Y.filter((y) => y >= MOUTH).map(headAt), { angles: FACE_A, rel: faceRel, cap0: -3.2, tuck0: [0.92, 0.1], cap1: 0.9 });
const jaw = skin(FACE_Y.filter((y) => y <= MOUTH).map(headAt), { angles: FACE_A, rel: faceRel, cap0: -0.9, cap1: 2.2 });

// A straight nose from brow to tip, modest, rounded off underneath.
const NOSE_Z = face.front(0, 6.8)[2] - 0.5;
const nose = solid([
  K(6.2, 1.3, 1.7, { z: NOSE_Z, e: 2.0, tilt: 0.12, steps: 1 }), K(6.8, 1.45, 1.95, { z: NOSE_Z, e: 2.0, tilt: 0.08 }), K(8.1, 1.2, 1.6, { z: NOSE_Z }),
  K(9.3, 1.05, 1.2, { z: NOSE_Z }), K(10.2, 1.0, 0.9, { z: NOSE_Z }),
], { n: 14, cap1: 0.6, m: 3 });
const ear = put(blob(1.3, 2.0, 1.15, 10), EAR, [0, 0, -7]);
// On screen only: a dark fleck sunk in under the brow. It adds nothing to the print: it stays below the skin.
const eye = put(blob(0.95, 0.5, 0.7, 8, 2), [EYE[0], EYE[1], face.front(...EYE)[2] - 0.75], [0, 14, 0]);

// The neck stops inside the skull, clear of the hair, so a nodding head never uncovers its end.
const neck = solid([K(13, 4.3, 4.4, { z: -0.3 }), K(18, 4.0, 4.1, { z: -0.3, steps: 2 }), K(20.2, 3.9, 3.9, { z: -0.4, steps: 2 }), K(21.3, 3.35, 3.35)], { n: 14, steps: 1, cap1: 1.1 });

// Left hand, palm to the body (-x), thumb forward: relaxed, the fingers held together (so they print as one) and
// curling in towards the thigh from the knuckles down, slimmer at the tips; the thumb lies in along the front of the
// palm instead of standing out from it, so the hand reads as slightly cupped.
const palm = solid([
  K(-7.9, 1.15, 1.7, { e: 2.3, x: -2.3, z: 0.2 }), K(-7.0, 1.45, 2.25, { e: 2.5, x: -1.8, z: 0.1 }), K(-5.4, 1.7, 2.65, { rb: 2.6, e: 2.6, x: -0.95 }),
  K(-3.6, 1.9, 2.8, { rb: 2.65, e: 2.6, x: -0.35 }), K(-2.0, 2.0, 2.7, { rb: 2.6, e: 2.4 }), K(-0.8, 2.1, 2.6, { rb: 2.5, e: 2.2 }), K(0.3, 2.2, 2.5),
], { n: 14, steps: 2, cap0: -0.8, cap1: 1.5 });
const thumb = solid([
  K(-5.6, 0.95, 1.0, { z: 2.9, x: -1.7 }), K(-4.4, 1.25, 1.3, { z: 3.15, x: -1.15 }), K(-2.8, 1.4, 1.45, { z: 2.9, x: -0.55 }), K(-1.1, 1.35, 1.35, { z: 2.1, x: -0.15 }),
], { n: 10, steps: 2, cap0: -0.9, cap1: 0.9, m: 2 });

/** Always there. Zones 'jaw', 'earL' and 'earR' are what a mod may take away (see index.js). */
export const PERSON = [
  P('head', 'skin', skull), P('head', 'skin', jaw, { zone: 'jaw' }), P('head', 'skin', nose),
  ...twin('head', 'skin', ear).map((p, i) => ({ ...p, zone: i ? 'earR' : 'earL' })), ...twin('head', 'ink', eye, { eye: true }),
  P('chest', 'skin', neck),
  ...both('hand', 'skin', palm), ...both('hand', 'skin', thumb),
];

/** Skin for whatever an item leaves showing: list the names in the item's `bare`. Feet are added when no shoes are worn. */
export const bare = {
  arm: both('arm', 'skin', upperLimb(SKIN.arm)),
  fore: both('fore', 'skin', lowerLimb(SKIN.fore, { cap0: -1.2 })),
  thigh: both('thigh', 'skin', upperLimb(SKIN.thigh, { n: 20 })),
  shin: both('shin', 'skin', lowerLimb(SKIN.shin, { n: 20, cap0: -2.6 })),
  foot: both('foot', 'skin', solid([
    K(-5, 3.2, 7.6, { z: 2.4, rb: 5.6, e: 2.4, k: 0.12, hard: true, steps: 1 }), K(-3.6, 3.3, 7.8, { z: 2.4, rb: 5.7, e: 2.4, k: 0.12 }),
    K(-2.0, 3.1, 6.2, { z: 1.6, rb: 5.0, e: 2.3 }), K(-0.4, 2.9, 3.9, { z: 0.4, rb: 3.6 }), K(1.2, 2.6, 2.8),
  ], { n: 18, cap1: 1.4 })),
};
