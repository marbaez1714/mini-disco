// Bones the skinned body follows: the rig's own bones, the bind pose the body is modelled in, and a few
// helper bones that are driven by the rig (never posed by hand).
import * as THREE from 'three';
import { BONES, makePose, Rig } from '../rig.js';

/** The pose the body is modelled in: arms 40 degrees out (A-pose), legs a little apart. */
export const BIND = makePose({ armL: [0, 0, 40], armR: [0, 0, 40], thighL: [0, 0, 5], thighR: [0, 0, 5] });

/**
 * Helper bones carry part of a joint's turn so the skin across it keeps its volume (no pinching or
 * candy-wrapper twist). 'half' turns a fraction k of the way from its parent to the child bone;
 * 'twist' takes only the child's twist about the limb (the forearm rolls with the hand);
 * 'swing' follows a fraction of where the child points, ignoring its twist: the collarbone, pivoting at the
 * breastbone, lifts the top of the shoulder when the arm goes up (the rig has no collarbone of its own).
 */
export const HELPERS = [];
for (const s of 'LR') HELPERS.push(
  { name: 'shoulder' + s, parent: 'chest', of: 'arm' + s, mode: 'half', k: 0.5 },
  { name: 'clavicle' + s, parent: 'chest', of: 'arm' + s, mode: 'swing', k: 0.25, at: [s === 'L' ? 1.4 : -1.4, 11, 2] },
  { name: 'elbow' + s, parent: 'arm' + s, of: 'fore' + s, mode: 'half', k: 0.5 },
  { name: 'wrist' + s, parent: 'fore' + s, of: 'hand' + s, mode: 'twist', k: 1 },
  { name: 'hip' + s, parent: 'hips', of: 'thigh' + s, mode: 'half', k: 0.5 },
  { name: 'knee' + s, parent: 'thigh' + s, of: 'shin' + s, mode: 'half', k: 0.5 },
);
export const SKIN_BONES = [...BONES, ...HELPERS.map((h) => h.name)];

const ID = new THREE.Quaternion(), tmp = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0), d0 = new THREE.Vector3(), d1 = new THREE.Vector3();
/** Set a helper's local turn from its child bone's local turn. */
function drive(out, child, bindInv, def) {
  if (def.mode === 'swing') {
    d0.copy(DOWN).applyQuaternion(tmp.copy(bindInv).invert()); d1.copy(DOWN).applyQuaternion(child);
    return out.copy(ID).slerp(tmp.setFromUnitVectors(d0, d1), def.k);
  }
  tmp.copy(child).multiply(bindInv); // the child's turn away from the bind pose, in the parent's frame
  if (tmp.w < 0) tmp.set(-tmp.x, -tmp.y, -tmp.z, -tmp.w);
  if (def.mode === 'twist') { const l = Math.hypot(tmp.y, tmp.w); if (l < 1e-6) tmp.identity(); else tmp.set(0, tmp.y / l, 0, tmp.w / l); }
  return out.copy(ID).slerp(tmp, def.k);
}
class Helper extends THREE.Bone {
  constructor(def, child) {
    super();
    this.name = def.name; this.def = def; this.child = child;
    this.bindInv = new THREE.Quaternion().fromArray(BIND.q[def.of]).invert();
    if (def.at) this.position.fromArray(def.at); else this.position.copy(child.position);
  }
  // Every matrix update (rig.set, the figure's springs, the renderer) re-reads the child, so helpers never lag.
  updateMatrix() { drive(this.quaternion, this.child.quaternion, this.bindInv, this.def); super.updateMatrix(); }
}

/** Give a rig its helper bones (once). Returns all skin bones in SKIN_BONES order. */
export function skinBones(rig) {
  if (!rig.helpers) {
    rig.helpers = {};
    for (const d of HELPERS) { const h = new Helper(d, rig.bones[d.of]); rig.bones[d.parent].add(h); rig.helpers[d.name] = h; }
    rig.group.updateMatrixWorld(true);
  }
  return SKIN_BONES.map((n) => rig.bones[n] ?? rig.helpers[n]);
}

let inverses;
/** World matrices of every skin bone in the bind pose, and their inverses (the skeleton's boneInverses). */
export function bindMatrices() {
  if (!inverses) {
    const rig = new Rig(), bones = skinBones(rig);
    rig.set(BIND);
    inverses = bones.map((b) => b.matrixWorld.clone().invert());
    inverses.world = bones.map((b) => b.matrixWorld.clone());
  }
  return inverses;
}
