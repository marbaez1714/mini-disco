// The standing pose, made from the classic 16-bone rig's: each new bone takes its old counterpart's world turn (corrected
// for the two rest poses), then arms and legs are re-solved so hands and feet land where the old pose put them.
// The pose library itself is library.js, written straight onto these bodies.
import * as THREE from 'three';
import { HIP_Y, makePose, Rig } from '../rig.js';
import { poses, posesLater } from './library.js';
import { frameTurn } from './pose.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();

/** Rest-to-rest corrections, per side: new rest frame -> old rest frame (the old rig's limbs hang straight down). */
function corrections(poser) {
  const { head: H, tail: T, marks: M } = poser.body.data, out = {};
  for (const s of 'lr') {
    const x = s === 'l' ? 1 : -1, arm = poser.limbs['arm_' + s], leg = poser.limbs['leg_' + s], down = V(0, -1, 0);
    out['upperarm_' + s] = frameTurn(arm.u0, arm.h0, down, V(-1, 0, 0));
    out['lowerarm_' + s] = frameTurn(arm.l0, arm.h0, down, V(-1, 0, 0));
    out['thigh_' + s] = frameTurn(leg.u0, leg.h0, down, V(1, 0, 0));
    out['calf_' + s] = frameTurn(leg.l0, leg.h0, down, V(1, 0, 0));
    // hand: along the middle finger, palm normal (the old figure's palm faces the thigh, turned 35 degrees back)
    const wrist = H['hand_' + s], d = M['tip_' + s].clone().sub(wrist).normalize();
    const n = V().crossVectors(M['knuckle5_' + s].clone().sub(M['knuckle2_' + s]), M['tip_' + s].clone().sub(wrist)).multiplyScalar(x).normalize();
    if (n.y > 0) n.negate();
    const c35 = Math.cos(THREE.MathUtils.degToRad(35)), s35 = Math.sin(THREE.MathUtils.degToRad(35));
    out['hand_' + s] = frameTurn(d, n, down, V(-x * c35, 0, -s35));
    // foot: toes forward, sole down
    const f = M['ball_' + s].clone().sub(H['foot_' + s]); f.y = 0;
    out['foot_' + s] = frameTurn(f, V(0, 1, 0), V(0, 0, 1), V(0, 1, 0));
  }
  return out;
}

/** Where a limb should reach on this body. The old rig's limbs have other lengths, so a limb that was straight there
 *  would arrive bent here: a (nearly) straight limb keeps its straightness, a bent one keeps its hand or foot place. */
function reach(poser, limb, from, oldTop, oldMid, oldEnd) {
  const b = poser.body, full = b.at(limb.up).distanceTo(b.at(limb.lo)) + b.at(limb.lo).distanceTo(b.at(limb.end));
  const span = oldEnd.clone().sub(oldTop), ratio = span.length() / (oldTop.distanceTo(oldMid) + oldMid.distanceTo(oldEnd));
  const straight = from.clone().add(span.normalize().multiplyScalar(full * Math.min(ratio, 0.998)));
  return oldEnd.clone().lerp(straight, THREE.MathUtils.smoothstep(ratio, 0.86, 0.97));
}

export function retargeter(poser) {
  const body = poser.body, fix = corrections(poser), old = new Rig(), sideOf = { l: 'L', r: 'R' };
  const offset = V(...body.restRoot).sub(V(0, HIP_Y, 0));
  /** Old-rig pose -> new pose (not yet stood on the floor). */
  return (oldPose) => {
    old.set(oldPose);
    const W = (n) => old.turn(n), mix = (a, b) => W(a).slerp(W(b), 0.5);
    body.set(body.rest());
    body.bones.pelvis.position.copy(old.at('hips').add(offset.clone().applyQuaternion(W('hips')))); body.update();
    body.aim('pelvis', W('hips')); body.aim('spine_01', mix('hips', 'spine')); body.aim('spine_02', W('spine'));
    body.aim('spine_03', W('chest')); body.aim('neck_01', mix('chest', 'head')); body.aim('head', W('head'));
    for (const s of 'lr') {
      const S = sideOf[s], arm = poser.limbs['arm_' + s], leg = poser.limbs['leg_' + s];
      // arm: shrug for where the hand is, then reach the old wrist, the elbow bent the old way
      const wrist = old.at('hand' + S), hA = V(-1, 0, 0).applyQuaternion(W('arm' + S));
      poser.shrug(arm, wrist);
      const dA = wrist.clone().sub(body.at(arm.up)).normalize();
      poser.settleArm(arm, reach(poser, arm, body.at(arm.up), old.at('arm' + S), old.at('fore' + S), wrist), V().crossVectors(dA, hA));
      body.aim(arm.end, W('hand' + S).multiply(fix['hand_' + s]));
      const ankle = old.at('foot' + S), hL = V(1, 0, 0).applyQuaternion(W('thigh' + S)), dL = ankle.clone().sub(body.at(leg.up)).normalize();
      poser.solve(leg, reach(poser, leg, body.at(leg.up), old.at('thigh' + S), old.at('shin' + S), ankle), V().crossVectors(dL, hL));
      body.aim(leg.end, W('foot' + S).multiply(fix['foot_' + s]));
    }
    return body.get();
  };
}

/** Stand a pose on the floor: the lowest point of the body at y = 0. */
export function land(body, pose) {
  body.set(pose);
  const low = body.lowest();
  body.bones.pelvis.position.y -= low; body.update();
  return body.get();
}

/** What bake-library.mjs made of `library` when the app was built. */
export function baked(body, { list, at }) {
  const s = atob(at), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  const F = new Float64Array(u.buffer), size = 3 + body.names.length * 4, pose = (i) => { const f = Array.from(F.subarray(i * size, i * size + size)); return { root: f.slice(0, 3), q: Object.fromEntries(body.names.map((n, k) => [n, f.slice(3 + k * 4, 7 + k * 4)])) }; };
  return { list: list.map(({ hands, ...p }, i) => ({ ...p, pose: { ...pose(i + 1), ...(hands ? { hands } : {}) } })), stand: pose(0) };
}

/** The library (library.js): [{id, name, group, pose}], and the standing pose. */
export function library(poser) { const list = poses(poser); return { list, stand: standing(poser) }; }
/** The same for a body whose proportions have just changed: only the standing pose at once, the others as they are asked for. `poser` is
 *  kept for this alone, as its body moves. */
export const libraryLater = (poser) => ({ list: posesLater(poser), stand: standing(poser) });
function standing(poser) {
  const to = retargeter(poser), body = poser.body;
  // Standing: the library's stand, but with the arms hanging closer to the body (hands by the thighs, as polo-man).
  // The hands hang in line with the forearms (the rest hand is bent out at the wrist, so it flared).
  const out = 8 + (body.data.spread ?? 0);
  body.set(to(makePose({ armL: [0, 0, out], armR: [0, 0, out], elbowL: 8, elbowR: 8, thighL: [0, 8, 2], thighR: [0, 8, 2] })));
  for (const s of 'lr') {
    const tip = body.carry('hand_' + s, body.data.marks['tip_' + s]), wrist = body.at('hand_' + s);
    const along = wrist.clone().sub(body.at('lowerarm_' + s)).normalize();
    body.aim('hand_' + s, new THREE.Quaternion().setFromUnitVectors(tip.sub(wrist).normalize(), along).multiply(body.turn('hand_' + s)));
    // ... and the palms turn in towards the thighs (the knuckle line swings from side-on to front-to-back)
    const x = s === 'l' ? 1 : -1, across = body.carry('hand_' + s, body.data.marks['knuckle2_' + s]).sub(body.carry('hand_' + s, body.data.marks['knuckle5_' + s]));
    const want = V(-0.35 * x, 0, 1), flat = (v) => v.addScaledVector(along, -v.dot(along)).normalize();
    flat(across); flat(want);
    const turn = Math.atan2(V().crossVectors(across, want).dot(along), across.dot(want)), max = THREE.MathUtils.degToRad(50);
    body.aim('hand_' + s, Q().setFromAxisAngle(along, THREE.MathUtils.clamp(turn, -max, max)).multiply(body.turn('hand_' + s)));
  }
  return land(body, body.get());
}
