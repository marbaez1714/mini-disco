// The review poses, made the way a person would: by dragging handles from the standing pose.
// Used by the screenshots (docs/skin/poses.png) and test/skin2.mjs, which checks each exports as one closed piece.
import * as THREE from 'three';
import { grab, handleAt } from './drag.js';
import { land } from './retarget.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Pull `handle` by `delta` (in a few steps, like a mouse would), as seen from `view`, then stand the result on the floor. */
export function drive(poser, pose, handle, delta, view = [0, 0, 1], steps = 6) {
  const body = poser.body; body.set(pose);
  const move = grab(poser, handle, V(...view).normalize()), d = V(...delta);
  for (let i = 1; i <= steps; i++) {
    move(d.clone().multiplyScalar(i / steps));
    const low = body.lowest(); if (low < 0) { body.bones.pelvis.position.y -= low; body.update(); }
  }
  return land(body, body.get());
}
/** Drag a handle to a point given relative to a bone's joint (world axes). */
function dragTo(poser, pose, handle, bone, offset, view) {
  poser.body.set(pose);
  const target = poser.body.at(bone).add(V(...offset)), delta = target.sub(handleAt(poser, handle));
  return drive(poser, pose, handle, delta.toArray(), view);
}

export function recipes(poser, lib) {
  /** What the Bend slider does: turn a bone about its own x axis, on top of its current turn. */
  const tune = (q, bone, deg) => { const b = poser.body; b.set(q); b.bones[bone].quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), THREE.MathUtils.degToRad(deg))); b.update(); return land(b, b.get()); };
  const stand = lib.stand, run = lib.list.find((p) => p.id === 'run').pose, side = [1, 0, 0];
  const go = (p, ...steps) => steps.reduce((q, s) => (typeof s === 'function' ? s(q) : drive(poser, q, ...s)), p);
  return {
    'Arms raised': go(stand, ['hand_l', [4, 72, 0]], ['hand_r', [-4, 72, 0]]),
    // squat down, lean in by the head, then chin up a little with the neck's Bend slider, and rest the hands on the knees
    'Deep squat': go(stand, ['hips', [0, -33, -8], side], ['head', [0, -4, 13], side], (q) => tune(q, 'neck_01', -14),
      (q) => dragTo(poser, q, 'hand_l', 'calf_l', [0, 1, 3], [0, 1, 0]), (q) => dragTo(poser, q, 'hand_r', 'calf_r', [0, 1, 3], [0, 1, 0])),
    Running: run,
    'Reaching across': go(stand, ['hand_r', [26, 20, 0]], ['hand_r', [0, 0, 14], side]),
  };
}
