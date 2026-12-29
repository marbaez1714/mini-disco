// What happens when a handle is dragged. grab(poser, handle, view) -> move(delta): the handle follows by `delta`
// (world units, in the plane facing the viewer) from where it started.
import * as THREE from 'three';
import { within } from './pose.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const rad = THREE.MathUtils.degToRad, clamp = THREE.MathUtils.clamp;

export const HANDLES = {
  head: { label: 'Head' }, hips: { label: 'Hips' },
  hand_l: { label: 'Left hand' }, hand_r: { label: 'Right hand' }, foot_l: { label: 'Left foot' }, foot_r: { label: 'Right foot' },
  elbow_l: { label: 'Left elbow', small: true }, elbow_r: { label: 'Right elbow', small: true },
  knee_l: { label: 'Left knee', small: true }, knee_r: { label: 'Right knee', small: true },
};
/** Where the limb of a hand or foot handle ends early (limbs.js), if it does; and whether a handle has nothing left to hold: the elbow or knee of a limb that ends above it. */
const cutOf = (body, h) => (/^(hand|foot)/.test(h) ? body.handed?.lost?.[(h.startsWith('hand') ? 'arm_' : 'leg_') + h.slice(-1)] : null);
export const noHandle = (body, h) => (/^(elbow|knee)/.test(h) ? body.handed?.lost?.[(h.startsWith('elbow') ? 'arm_' : 'leg_') + h.slice(-1)]?.level === 'none' : false);
/** Where each handle sits on the posed body. */
export function handleAt(poser, h) {
  const b = poser.body, H = b.data.head, M = b.data.marks, s = h.slice(-1);
  if (h === 'head') return b.carry('head', M.eye_l.clone().add(M.eye_r).multiplyScalar(0.5).add(V(0, 2.5, -2)));
  if (h === 'hips') return b.at('pelvis');
  const cut = cutOf(b, h); if (cut) return b.carry(cut.bone, V(...cut.o));      // on what is left of it
  if (h.startsWith('hand')) return b.carry('hand_' + s, H['hand_' + s].clone().lerp(M['tip_' + s], 0.38));
  if (h.startsWith('foot')) return b.carry('foot_' + s, H['foot_' + s].clone().lerp(M['ball_' + s], 0.45).add(V(0, -1.5, 0)));
  if (h.startsWith('elbow')) return b.at('lowerarm_' + s);
  return b.at('calf_' + s);
}
/** Bones that light up with a handle. */
export const BONES_OF = { head: ['head', 'neck_01', 'spine_03'], hips: ['pelvis'] };
for (const s of 'lr') BONES_OF['hand_' + s] = BONES_OF['elbow_' + s] = ['upperarm_' + s, 'lowerarm_' + s, 'hand_' + s], BONES_OF['foot_' + s] = BONES_OF['knee_' + s] = ['thigh_' + s, 'calf_' + s, 'foot_' + s];

const yawOnly = (q) => { const f = V(0, 0, 1).applyQuaternion(q); return Q().setFromAxisAngle(V(0, 1, 0), Math.atan2(f.x, f.z)); };
/** How far the ring turns a joint from rest, in degrees: past anything the library poses do. The hips turn all the way round. */
const MOST = { pelvis: Infinity, spine: 45, neck: 60, head: 75, clavicle: 60, foot: 90 }, MOST_LIMB = 165;
/** What happens when the ring round a body part is turned: turnPart(body, bone, axis) -> turn(angle), from where it started, about a
 *  world axis. It gives back the angle it got to: a joint stops at its limit, and never skips to the other side of it. */
export function turnPart(body, bone, axis) {
  const start = body.get(), from = body.turn(bone), up = body.bones[bone].parent.getWorldQuaternion(Q()).invert(), REST = Q(), STEP = rad(2);
  const bent = (a) => up.clone().multiply(Q().setFromAxisAngle(axis, a)).multiply(from).angleTo(REST);
  const most = Math.max(rad(MOST[bone.split('_')[0]] ?? MOST_LIMB), bent(0)) + 1e-4; let now = 0;
  return (angle) => {
    while (now !== angle) { const next = now + clamp(angle - now, -STEP, STEP); if (bent(next) > most) break; now = next; }
    body.set(start); body.aim(bone, Q().setFromAxisAngle(axis, now).multiply(from)); body.update();
    return now;
  };
}
const LIMITS = { spine_01: 22, spine_02: 22, spine_03: 22, neck_01: 38, head: 42 };
/** The ankle may only bend so far from the shin. */
function footLimit(body, s) {
  const b = body.bones['foot_' + s];
  within(b.quaternion, 55); b.updateMatrixWorld(true);
}

export function grab(poser, handle, view) {
  const body = poser.body, start = body.get(), s = handle.slice(-1), limbs = poser.limbs;
  const origin = handleAt(poser, handle);
  const floor = poser.ankle;
  // What stays put: feet on the floor, and hands resting low (on the floor or a knee).
  const feet = {}, hands = {};
  for (const k of 'lr') {
    const L = limbs['leg_' + k], A = limbs['arm_' + k];
    feet[k] = { at: body.at(L.end), turn: body.turn(L.end), down: body.at(L.end).y < floor + 1.2 && !cutOf(body, 'foot_' + k), pole: inFrame(body, L.root, poser.pole(L)) };
    hands[k] = { at: body.at(A.end), turn: body.turn(A.end), down: body.at(A.end).y < 9 && !cutOf(body, 'hand_' + k), pole: inFrame(body, A.root, poser.pole(A)) };
  }
  const restore = () => body.set(start);
  const worldPole = (limb, p) => p.clone().applyQuaternion(body.turn(limb.root));
  const plantFoot = (k) => { const L = limbs['leg_' + k]; poser.solve(L, feet[k].at, worldPole(L, feet[k].pole)); body.aim(L.end, feet[k].turn); };
  const plantHand = (k) => { const A = limbs['arm_' + k]; poser.reachArm(A, hands[k].at, worldPole(A, hands[k].pole)); body.aim(A.end, hands[k].turn); };

  const cut = cutOf(body, handle);
  if (cut) {
    // a stump follows by itself: near the body it swings, further down the elbow or knee bends for it as for a whole limb
    const L = limbs[(cut.kind === 'arm' ? 'arm_' : 'leg_') + s], end0 = body.at(L.end), pole = (cut.kind === 'arm' ? hands : feet)[s].pole, turn = body.bones[L.end].quaternion.clone();
    return (delta) => {
      restore(); const to = origin.clone().add(delta), S = body.at(L.up);
      if (cut.level === 'none') { body.aim(L.up, Q().setFromUnitVectors(origin.clone().sub(S).normalize(), to.sub(S).normalize()).multiply(body.turn(L.up))); body.update(); return; }
      const goal = end0.clone().add(delta);
      for (let i = 0; i < 6; i++) {
        restore(); const t = goal.clone(); if (L.kind === 'arm') { poser.keepOut(L, t, view, 1.6); poser.reachArm(L, t, worldPole(L, pole)); } else { poser.keepOut(L, t, view, 2.2); poser.solve(L, poser.comfy(L, body.at(L.up), t), worldPole(L, pole)); }
        body.bones[L.end].quaternion.copy(turn); body.update(); goal.add(to.clone().sub(handleAt(poser, handle)));
      }
    };
  }
  if (handle.startsWith('hand')) {
    const A = limbs['arm_' + s], wrist0 = body.at(A.end), handLocal = body.bones[A.end].quaternion.clone();
    return (delta) => {
      restore();
      const t = wrist0.clone().add(delta); t.y = Math.max(t.y, 3);
      poser.keepOut(A, t, view, 1.6);
      poser.reachArm(A, t, worldPole(A, hands[s].pole));
      body.bones[A.end].quaternion.copy(handLocal); body.update();
    };
  }
  if (handle.startsWith('foot')) {
    const L = limbs['leg_' + s], ankle0 = body.at(L.end), footLocal = body.bones[L.end].quaternion.clone();
    return (delta) => {
      restore();
      let t = ankle0.clone().add(delta);
      poser.keepOut(L, t, view, 2.2);
      t = poser.comfy(L, body.at(L.up), t);
      const flat = t.y < floor + 1.5;
      if (flat) t.y = floor;
      poser.solve(L, t, worldPole(L, feet[s].pole));
      if (flat) body.aim(L.end, yawOnly(feet[s].turn)); else body.bones[L.end].quaternion.copy(footLocal);
      footLimit(body, s); body.update();
    };
  }
  if (handle.startsWith('elbow') || handle.startsWith('knee')) {
    // Swing the elbow or knee round the line from shoulder to hand (hip to foot); the hand or foot stays put.
    const L = limbs[(handle.startsWith('elbow') ? 'arm_' : 'leg_') + s], end0 = body.at(L.end), endTurn = body.turn(L.end);
    return (delta) => {
      restore();
      const S = body.at(L.up), p = origin.clone().add(delta).sub(S);
      if (L.kind === 'arm') { poser.shrug(L, end0); poser.settleArm(L, end0, p); } else poser.solve(L, end0, p);
      body.aim(L.end, endTurn); if (L.kind === 'leg') footLimit(body, s); body.update();
    };
  }
  if (handle === 'hips') {
    return (delta) => {
      restore();
      const root = V(...start.root).add(delta);
      root.y = clamp(root.y, Math.min(12, start.root[1]), 75);
      // Feet on the floor stay there: the hips can only go as far as the legs reach.
      for (let i = 0; i < 4; i++) {
        body.bones.pelvis.position.copy(root); body.update();
        for (const k of 'lr') {
          if (!feet[k].down) continue;
          const L = limbs['leg_' + k], H = body.at(L.up), d = H.clone().sub(feet[k].at), far = (L.a + L.b) * 0.995;
          const near = Math.sqrt(L.a ** 2 + L.b ** 2 - 2 * L.a * L.b * Math.cos(Math.PI - L.maxFlex)) * 1.02;
          if (d.length() > far) root.addScaledVector(d.normalize(), far - d.length());
          else if (d.length() < near) root.addScaledVector(d.normalize(), near - d.length());
        }
      }
      body.bones.pelvis.position.copy(root); body.update();
      for (const k of 'lr') { if (feet[k].down) plantFoot(k); if (hands[k].down) plantHand(k); }
      body.update();
    };
  }
  // head: bend the upper spine, neck and head so the top of the head follows, each within its limit
  const CHAIN = [['spine_01', 0.12], ['spine_02', 0.2], ['spine_03', 0.22], ['neck_01', 0.22], ['head', 0.24]];
  return (delta) => {
    restore();
    const target = origin.clone().add(delta);
    for (let it = 0; it < 4; it++) {
      const now = handleAt(poser, 'head'), pivot = body.at('spine_02');
      const r = Q().setFromUnitVectors(now.clone().sub(pivot).normalize(), target.clone().sub(pivot).normalize());
      for (const [bone, f] of CHAIN) {
        body.aim(bone, Q().slerp(r, f).multiply(body.turn(bone)));
        within(body.bones[bone].quaternion, LIMITS[bone]); body.bones[bone].updateMatrixWorld(true);
      }
    }
    body.update();
  };
}
const inFrame = (body, bone, v) => v.clone().applyQuaternion(body.turn(bone).invert());
