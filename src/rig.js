// The skeleton, joint limits, and "grab it and it follows" solving.
// A pose is plain data: {root:[x,y,z], q:{bone:[x,y,z,w]}}. A standing body is 96 units tall,
// faces +z, stands on y = 0, and its own left is +x.
// Real adult proportions, about seven and a half heads tall: crown 96, eyes 89.5, chin 83.5, neck 82, shoulders 78,
// elbows 60.5, wrists 46, hips 50, knees 27, ankles 5. Shoulder joints 19 apart, hip joints 9.4 apart.
import * as THREE from 'three';
import { B2 } from './body2/flag.js';
import { NEW, warpRigCapsule as warpCapsule, warpRigPoint as warpPoint } from './body2/warp.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const rad = THREE.MathUtils.degToRad;
const clamp = THREE.MathUtils.clamp;

// With body2 on (?body=2) the joints are body2's (src/body2/warp.js NEW); the numbers above are the old body's.
export const ANKLE = B2 ? NEW.ankle : 5, HIP_Y = B2 ? NEW.hipY : 52;
export const ARM = B2 ? NEW.arm : [17.5, 14.5], LEG = B2 ? NEW.leg : [23.5, 21.5];
const REACH = ARM[0] + ARM[1];
export const SKELETON = {
  hips: [null, [0, 0, 0]],
  spine: ['hips', [0, 4.5, 0]],
  chest: ['spine', [0, 9, 0]],
  head: ['chest', [0, 16.5, 0]],
};
if (B2) Object.assign(SKELETON, { spine: ['hips', [0, NEW.spine, 0]], chest: ['spine', [0, NEW.chest, 0]], head: ['chest', NEW.head] });
const SHOULDER = B2 ? NEW.shoulder : [9.5, 12.5, 0], HIP = B2 ? NEW.hip : [4.7, -2, 0];
for (const [s, x] of [['L', 1], ['R', -1]]) Object.assign(SKELETON, {
  ['arm' + s]: ['chest', [SHOULDER[0] * x, SHOULDER[1], SHOULDER[2]]],
  ['fore' + s]: ['arm' + s, [0, -ARM[0], 0]],
  ['hand' + s]: ['fore' + s, [0, -ARM[1], 0]],
  ['thigh' + s]: ['hips', [HIP[0] * x, HIP[1], HIP[2]]],
  ['shin' + s]: ['thigh' + s, [0, -LEG[0], 0]],
  ['foot' + s]: ['shin' + s, [0, -LEG[1], 0]],
});
export const BONES = Object.keys(SKELETON);

export class Rig {
  constructor() {
    /** Extra capsules [bone, from, to, radius] that limbs must keep clear of, and how thick-set the body is: set from the outfit. */
    this.gear = []; this.girth = 1;
    this.group = new THREE.Group();
    this.bones = {};
    for (const [name, [parent, at]] of Object.entries(SKELETON)) {
      const b = new THREE.Bone(); // a plain Object3D that a SkinnedMesh can also follow
      b.name = name; b.position.fromArray(at);
      (parent ? this.bones[parent] : this.group).add(b);
      this.bones[name] = b;
    }
  }
  set(pose) {
    this.bones.hips.position.fromArray(pose.root);
    for (const n of BONES) this.bones[n].quaternion.fromArray(pose.q[n]);
    this.group.updateMatrixWorld(true);
    return this;
  }
  get() {
    const q = {};
    for (const n of BONES) q[n] = this.bones[n].quaternion.toArray();
    return { root: this.bones.hips.position.toArray(), q };
  }
  at(name, local) { return (local ? V(...local) : V()).applyMatrix4(this.bones[name].matrixWorld); }
  turn(name) { return this.bones[name].getWorldQuaternion(Q()); }
  /** Set a bone's world rotation. */
  aim(name, world) {
    const b = this.bones[name];
    b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(world)).normalize();
    b.updateMatrixWorld(true);
  }
}

// --- handles: what people can grab -----------------------------------------------------------
export const HANDLES = {
  head: { bone: 'head', at: [0, 7, 0], label: 'Head' },
  chest: { bone: 'chest', at: [0, 9, 0], label: 'Chest' },
  hips: { bone: 'hips', at: [0, 0, 0], label: 'Hips' },
};
for (const [s, side] of [['L', 'Left'], ['R', 'Right']]) Object.assign(HANDLES, {
  ['elbow' + s]: { bone: 'fore' + s, at: [0, 0, 0], label: `${side} elbow` },
  ['hand' + s]: { bone: 'hand' + s, at: [0, -4, 0], label: `${side} hand` },
  ['knee' + s]: { bone: 'shin' + s, at: [0, 0, 0], label: `${side} knee` },
  ['foot' + s]: { bone: 'foot' + s, at: [0, -2, 2], label: `${side} foot` },
});
if (B2) for (const h of Object.values(HANDLES)) h.at = warpPoint(h.bone, h.at);
/** Which handle a clicked body part belongs to. */
export const HANDLE_OF = { head: 'head', chest: 'chest', spine: 'chest', hips: 'hips' };
for (const s of 'LR') Object.assign(HANDLE_OF, {
  ['arm' + s]: 'elbow' + s, ['fore' + s]: 'hand' + s, ['hand' + s]: 'hand' + s,
  ['thigh' + s]: 'knee' + s, ['shin' + s]: 'foot' + s, ['foot' + s]: 'foot' + s,
});
/** Bones that light up, reset and mirror together with a handle. */
export const LIMB_OF = { head: ['head'], chest: ['spine', 'chest'], hips: ['hips'] };
for (const s of 'LR') {
  LIMB_OF['elbow' + s] = LIMB_OF['hand' + s] = ['arm' + s, 'fore' + s, 'hand' + s];
  LIMB_OF['knee' + s] = LIMB_OF['foot' + s] = ['thigh' + s, 'shin' + s, 'foot' + s];
}

// --- limits ----------------------------------------------------------------------------------
function within(q, deg) {
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  const a = 2 * Math.acos(clamp(q.w, -1, 1)), max = rad(deg);
  return a > max ? q.copy(Q().slerp(q, max / a)) : q;
}
const LIMIT = { head: 62, spine: 38, chest: 38, handL: 75, handR: 75, footL: 64, footR: 64 };
const limitBone = (rig, n) => { if (LIMIT[n]) within(rig.bones[n].quaternion, LIMIT[n]); rig.bones[n].updateMatrixWorld(true); };

/** Keep a limb direction (in its parent's space) somewhere a toy's limb can go. */
function comfy(d, kind, side) {
  const out = side === 'L' ? 1 : -1;
  let x = d.x * out, { y, z } = d;
  if (kind === 'arm') {
    // Arms go anywhere except straight through the body.
    const inner = z > 0 ? -0.2 - 0.6 * Math.min(1, z * 1.6) : -0.12;
    x = Math.max(x, inner);
    z = Math.max(z, -0.8);
  } else {
    x = Math.max(x, z > 0.5 ? -0.5 : -0.3);
    z = Math.max(z, -0.82);
    // Legs swing up the front or the side, not up through the back.
    if (z < 0.25 && x < 0.5) y = Math.min(y, 0.1);
  }
  return d.set(x * out, y, z).normalize();
}

const LIMBS = {
  arm: { parts: ['arm', 'fore', 'hand'], a: ARM[0], b: ARM[1], bend: -1, max: 148, pole: V(0, 0, -1), roam: 95 },
  leg: { parts: ['thigh', 'shin', 'foot'], a: LEG[0], b: LEG[1], bend: 1, max: 150, pole: V(0, 0, 1), roam: 60 },
};

/** Two-bone reach. The bend direction lives in the upper bone's own roll, so joints never flip. */
export function reach(rig, kind, side, target) {
  const L = LIMBS[kind], [up, lo] = L.parts.map((p) => p + side);
  const S = rig.at(up), to = target.clone().sub(S), parentQ = rig.bones[up].parent.getWorldQuaternion(Q());
  const dist = clamp(to.length(), 0.5, (L.a + L.b) * 0.9995);
  const inner = Math.acos(clamp((L.a ** 2 + L.b ** 2 - dist ** 2) / (2 * L.a * L.b), -1, 1));
  const flex = Math.min(Math.PI - inner, rad(L.max));
  const bendQ = Q().setFromAxisAngle(V(1, 0, 0), L.bend * flex);
  const end = V(0, -L.b, 0).applyQuaternion(bendQ).add(V(0, -L.a, 0)).normalize();
  const dir = comfy(to.normalize().applyQuaternion(parentQ.clone().invert()), kind, side);

  const local = rig.bones[up].quaternion.clone();
  local.premultiply(Q().setFromUnitVectors(end.clone().applyQuaternion(local), dir));
  // Ease the elbow or knee back if it has wandered round to somewhere unnatural.
  const flat = (v) => v.addScaledVector(dir, -v.dot(dir));
  const now = flat(L.pole.clone().applyQuaternion(local));
  const natural = flat(L.pole.clone().applyQuaternion(Q().setFromUnitVectors(V(0, -1, 0), dir)));
  if (now.lengthSq() > 1e-4 && natural.lengthSq() > 1e-4) {
    const off = Math.atan2(V().crossVectors(natural, now).dot(dir), natural.dot(now));
    const extra = Math.abs(off) - rad(L.roam);
    if (extra > 0) local.premultiply(Q().setFromAxisAngle(dir, -Math.sign(off) * extra * 0.25 * clamp((1 - dir.y) * 1.5, 0, 1)));
  }
  rig.bones[up].quaternion.copy(local).normalize();
  rig.bones[lo].quaternion.copy(bendQ);
  rig.bones[up].updateMatrixWorld(true);
}

/** Swing the whole limb so its middle joint goes to the target. */
function swing(rig, kind, side, target) {
  const up = LIMBS[kind].parts[0] + side, b = rig.bones[up];
  const dir = comfy(target.clone().sub(rig.at(up)).normalize().applyQuaternion(b.parent.getWorldQuaternion(Q()).invert()), kind, side);
  b.quaternion.premultiply(Q().setFromUnitVectors(V(0, -1, 0).applyQuaternion(b.quaternion), dir)).normalize();
  b.updateMatrixWorld(true);
}

/** Turn a knee around the hip-to-ankle line, leaving the foot where it is. */
function swivel(rig, side, target) {
  const S = rig.at('thigh' + side), E = rig.at('foot' + side), K = rig.at('shin' + side);
  const axis = E.sub(S).normalize(), flat = (v) => v.sub(S).addScaledVector(axis, -v.dot(axis));
  const a = flat(K), b = flat(target.clone());
  if (a.lengthSq() < 0.5 || b.lengthSq() < 0.5) return;
  let t = Math.atan2(V().crossVectors(a, b).dot(axis), a.dot(b));
  const q = rig.turn('thigh' + side).premultiply(Q().setFromAxisAngle(axis, t));
  const local = rig.bones.hips.getWorldQuaternion(Q()).invert().multiply(q);
  if (V(0, 0, 1).applyQuaternion(local).z < -0.1) return; // no backwards knees
  rig.aim('thigh' + side, q);
}

// Keep hands outside the body so they rest on hips and cheeks instead of sinking in.
const KEEP_OUT = [['head', [0, 7, 0.8], 8.5], ['chest', [0, 8, 0], 10], ['chest', [0, 0, 0], 10], ['hips', [0, 0, 0], 10.5]].map((k) => {
  if (!B2) return k;
  const [bone, at, , r] = warpCapsule([k[0], k[1], k[1], k[2]]); return [bone, at, r];
});
// A hand that would be hidden behind the body from where you are looking lands on the side you can see.
function keepOut(rig, p) {
  for (const [bone, at, r] of KEEP_OUT) {
    const d = p.clone().sub(rig.at(bone, at)), along = d.dot(grab.view), gap = r * r - (d.lengthSq() - along * along);
    const exit = gap > 0 ? Math.sqrt(gap) - along : 0;
    if (exit > 0) p.addScaledVector(grab.view, exit);
  }
  return p;
}
/** Let the shin hang straight down from wherever the thigh is, foot level. */
function dangle(rig, side) {
  // Roll the thigh so the knee folds downwards, more so the further it is raised.
  const q = rig.turn('thigh' + side), y = V(0, 1, 0).applyQuaternion(q), z = V(0, 1, 0).addScaledVector(y, -y.y), raised = clamp((z.length() - 0.1) / 0.4, 0, 1);
  if (raised > 0) {
    z.normalize();
    const folded = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z));
    rig.aim('thigh' + side, q.slerp(folded, raised));
  }
  const down = V(0, -1, 0).applyQuaternion(rig.turn('thigh' + side).invert());
  rig.bones['shin' + side].quaternion.setFromAxisAngle(V(1, 0, 0), clamp(Math.atan2(-down.z, -down.y), 0, rad(150)));
  rig.bones['shin' + side].updateMatrixWorld(true);
}

// --- collision: limbs slide off the body and each other instead of passing through -------------------------
// Rough capsules round each bone [from, to, radius], in bone space, sized for an average build in clothes.
const BODY = [
  ['hips', [-3.4, -1, 0], [3.4, -1, 0], 6.6], ['spine', [-2.8, 1, 0], [2.8, 1, 0], 6.8], ['spine', [-3, 7.5, 0], [3, 7.5, 0], 7],
  ['chest', [-3.6, 2.5, 0.3], [3.6, 2.5, 0.3], 7.2], ['chest', [-3.6, 9, 0.3], [3.6, 9, 0.3], 7.2], ['head', [0, 4.5, 0.8], [0, 9.5, 0.8], 6],
];
const SEGS = {
  arm: [['arm', [0, -8, 0], [0, -17.5, 0], 3.4], ['fore', [0, 0, 0], [0, -14.5, 0], 2.9], ['hand', [0, -1.5, 0.3], [0, -7.5, 0.3], 2.3]],
  leg: [['thigh', [0, -10, 0], [0, -23.5, 0], 4.8], ['shin', [0, 0, 0], [0, -21.5, 0], 3.8], ['foot', [0, -3, -1.5], [0, -3, 7.5], 2.5]],
};
if (B2) { BODY.splice(0, BODY.length, ...BODY.map(warpCapsule)); for (const k in SEGS) SEGS[k] = SEGS[k].map(warpCapsule); }
const TOL = 0.6; // overlap allowed before anything moves: limbs may touch, not sink
/** Closest points between segments ab and cd. */
function closest(a, b, c, d) {
  const u = V().subVectors(b, a), v = V().subVectors(d, c), w = V().subVectors(a, c);
  const A = u.dot(u), B = u.dot(v), C = v.dot(v), D = u.dot(w), E = v.dot(w), den = A * C - B * B;
  let s = den > 1e-9 ? clamp((B * E - C * D) / den, 0, 1) : 0, t = C > 1e-9 ? clamp((B * s + E) / C, 0, 1) : 0;
  s = A > 1e-9 ? clamp((B * t - D) / A, 0, 1) : 0;
  return [a.clone().addScaledVector(u, s), c.clone().addScaledVector(v, t), s];
}
/** A capsule in world space; body and limbs fatten with the build, gear does not. */
const world = (rig, side, fixed) => ([bone, a, b, r]) => {
  const n = bone + (side ?? ''), g = fixed ? 1 : rig.girth ?? 1, wide = (p) => [p[0] * g, p[1], p[2] * g];
  return { n, a: rig.at(n, wide(a)), b: rig.at(n, wide(b)), r: r * g };
};
/** What a limb must keep clear of. */
function obstacles(rig, kind, side) {
  const other = side === 'L' ? 'R' : 'L', out = BODY.map(world(rig));
  if (kind === 'arm') out.push(...SEGS.arm.map(world(rig, other)), ...SEGS.leg.map(world(rig, 'L')), ...SEGS.leg.map(world(rig, 'R')));
  else out.push(...SEGS.leg.map(world(rig, other)), ...SEGS.arm.slice(1).map(world(rig, 'L')), ...SEGS.arm.slice(1).map(world(rig, 'R')));
  // Gear the outfit carries (a bag at the hip, a case in one hand), never the limb's own.
  const own = new Set(LIMBS[kind].parts.map((p) => p + side));
  out.push(...(rig.gear ?? []).filter(([bone]) => !own.has(bone)).map(world(rig, '', true)));
  return out;
}
/** Swing one limb about its root joint until it no longer sinks into anything. */
function contact(rig, kind, side) {
  const segs = kind === 'arm' ? SEGS.arm : SEGS.leg, obs = obstacles(rig, kind, side);
  let worst = null;
  // Gear held by this limb (a case in the hand) swings with it and must clear things too.
  const held = (rig.gear ?? []).filter(([bone]) => LIMBS[kind].parts.some((p) => p + side === bone)).map(world(rig, '', true));
  for (const seg of [...segs.map(world(rig, side)), ...held]) {
    // The upper arm only minds the head and the other arm: its shoulder end lives inside the chest.
    for (const o of obs) {
      if (seg.n.startsWith('arm') && /hips|spine|chest/.test(o.n)) continue;
      if (seg.n.startsWith('thigh') && /hips|spine|chest|head/.test(o.n)) continue;
      const [p, q] = closest(seg.a, seg.b, o.a, o.b), depth = seg.r + o.r - p.distanceTo(q);
      if (depth > TOL && (!worst || depth > worst.depth)) worst = { p, q, depth };
    }
  }
  return worst;
}
function clear(rig, kind, side) {
  const up = LIMBS[kind].parts[0] + side;
  for (let i = 0; i < 8; i++) {
    const S = rig.at(up), worst = contact(rig, kind, side);
    if (!worst) return;
    const n = worst.p.clone().sub(worst.q), arm = worst.p.clone().sub(S);
    if (n.lengthSq() < 1e-6) n.copy(arm).normalize(); else n.normalize();
    const axis = V().crossVectors(arm, n), lever = axis.length();
    if (lever < 1e-3) return;
    // Turning by θ about arm × n moves the contact θ·lever along n.
    const angle = Math.min(rad(25), (worst.depth - TOL * 0.5) / lever);
    rig.aim(up, rig.turn(up).premultiply(Q().setFromAxisAngle(axis.divideScalar(lever), angle)));
  }
}
/** How deep the worst sinking limb is, 0 if none. */
export const sinking = (rig) => Math.max(0, ...['L', 'R'].flatMap((s) => ['arm', 'leg'].map((k) => contact(rig, k, s)?.depth ?? 0)));
/** Pull limbs out of the body and each other. `only` is the limb being handled, if any; planted feet stay put. */
export function unclip(rig, only) {
  const limbs = only ? [only] : ['armL', 'armR', 'legL', 'legR'].filter((l) => !(l.startsWith('leg') && onFloor(rig, l.at(-1))));
  for (let pass = 0; pass < 2; pass++) for (const l of limbs) clear(rig, l.slice(0, -1), l.at(-1));
  rig.group.updateMatrixWorld(true);
}

const onFloor = (rig, s) => rig.at('foot' + s).y < ANKLE + 1.2;
const handDown = (rig, s) => rig.at('hand' + s).y < 8;
const yawOnly = (q) => { const f = V(0, 0, 1).applyQuaternion(q); return Q().setFromAxisAngle(V(0, 1, 0), Math.atan2(f.x, f.z)); };

/** Start a grab. Returns move(delta): the part follows by that much from where it began. */
export function grab(rig, handle) {
  const start = rig.get(), side = handle.at(-1), kind = handle.slice(0, -1);
  const origin = rig.at(HANDLES[handle].bone, HANDLES[handle].at);
  const feet = {}, hands = {};
  for (const s of 'LR') {
    feet[s] = { at: rig.at('foot' + s), turn: rig.turn('foot' + s), down: onFloor(rig, s) };
    hands[s] = { at: rig.at('hand' + s), turn: rig.turn('hand' + s), down: handDown(rig, s) };
  }
  // Reaching past arm's length tips the body a little, unless the body has been posed on purpose.
  const loose = ['spine', 'chest'].every((b) => Math.abs(start.q[b][3]) > 0.9995), shoulder = /hand/.test(handle) && rig.at('arm' + side);
  const lean = (p) => {
    for (const b of ['spine', 'chest']) rig.bones[b].quaternion.fromArray(start.q[b]);
    rig.group.updateMatrixWorld(true);
    const over = p.distanceTo(shoulder) - REACH;
    if (!loose || over <= 0) return;
    const base = rig.at('spine'), r = Q().setFromUnitVectors(shoulder.clone().sub(base).normalize(), p.clone().sub(base).normalize());
    within(r, Math.min(16, over * 0.8));
    const half = Q().slerp(r, 0.5);
    for (const b of ['spine', 'chest']) rig.aim(b, rig.turn(b).premultiply(half));
  };
  const foot = (s, at, turn) => { reach(rig, 'leg', s, at); rig.aim('foot' + s, turn); limitBone(rig, 'foot' + s); };

  const limb = /hand|elbow/.test(kind) ? 'arm' + side : /foot|knee/.test(kind) ? 'leg' + side : null;
  const move = (delta) => {
    const to = origin.clone().add(delta);
    rig.bones.hips.position.fromArray(start.root); rig.group.updateMatrixWorld(true);
    if (kind === 'hand') {
      const p = hands[side].at.clone().add(delta);
      p.y = Math.max(p.y, 4.5);
      lean(p);
      reach(rig, 'arm', side, keepOut(rig, p));
    } else if (kind === 'foot') {
      const p = feet[side].at.clone().add(delta), flat = p.y < ANKLE + 3;
      if (flat) p.y = ANKLE;
      foot(side, p, flat ? yawOnly(feet[side].turn) : feet[side].turn);
    } else if (kind === 'elbow') {
      to.y = Math.max(to.y, 5);
      swing(rig, 'arm', side, to);
    } else if (kind === 'knee') {
      to.y = Math.max(to.y, 5);
      const bent = 2 * Math.acos(clamp(Math.abs(start.q['shin' + side][3]), 0, 1));
      if (feet[side].down && bent < rad(28)) {
        // A straight standing leg has no knee to swing, so lift it.
        rig.set(start); swing(rig, 'leg', side, to); dangle(rig, side);
        rig.aim('foot' + side, yawOnly(feet[side].turn)); limitBone(rig, 'foot' + side);
      } else if (feet[side].down) { swivel(rig, side, to); rig.aim('foot' + side, feet[side].turn); limitBone(rig, 'foot' + side); } else swing(rig, 'leg', side, to);
    } else if (handle === 'hips') {
      const p = V(...start.root).add(delta);
      p.y = clamp(p.y, 12, 95); p.x = clamp(p.x, -45, 45); p.z = clamp(p.z, -45, 45);
      rig.set(start); rig.bones.hips.position.copy(p); rig.group.updateMatrixWorld(true);
      for (const s of 'LR') {
        if (feet[s].down) foot(s, feet[s].at, feet[s].turn);
        if (hands[s].down) { reach(rig, 'arm', s, hands[s].at); rig.aim('hand' + s, hands[s].turn); limitBone(rig, 'hand' + s); }
      }
    } else if (handle === 'chest') {
      rig.set(start);
      const pivot = rig.at('spine'), r = Q().setFromUnitVectors(origin.clone().sub(pivot).normalize(), to.clone().sub(pivot).normalize());
      const half = Q().slerp(r, 0.5);
      for (const b of ['spine', 'chest']) { rig.aim(b, rig.turn(b).premultiply(half)); limitBone(rig, b); }
    } else if (handle === 'head') {
      rig.set(start);
      // Roll the head like a trackball, always from the side you can see.
      const r = Q(), l = delta.length();
      if (l > 1e-3) r.setFromAxisAngle(V().crossVectors(grab.view, delta).normalize(), Math.min(l / 11, rad(115))); // short of wrapping round the far side
      rig.aim('head', rig.turn('head').premultiply(r)); limitBone(rig, 'head');
    }
  };
  // If the body itself is pushed into a limb that cannot move (planted feet), stop short instead.
  let ok = V();
  const allowed = Math.max(TOL * 3, sinking(rig) + 0.1);
  return (delta) => {
    move(delta); unclip(rig, limb);
    if (handle !== 'hips' || sinking(rig) <= allowed) { ok = delta.clone(); return; }
    let lo = 0, hi = 1;
    for (let i = 0; i < 6; i++) { const t = (lo + hi) / 2; move(ok.clone().lerp(delta, t)); unclip(rig, limb); if (sinking(rig) <= allowed) lo = t; else hi = t; }
    ok.lerp(delta, lo); move(ok); unclip(rig, limb);
  };
}
grab.view = V(0, 0, 1); // direction from the figure to the camera, kept current by the stage

/** Axis for the twist ring: the chest twists about the spine, everything else turns in the plane you see. */
export const twistAxis = (rig, handle) => (handle === 'chest' ? V(0, 1, 0).applyQuaternion(rig.turn('spine')) : grab.view.clone());
export const CAN_TWIST = (h) => !/elbow|knee/.test(h);

export function twist(rig, handle) {
  const start = rig.get(), bone = HANDLES[handle].bone, axis = twistAxis(rig, handle);
  // Stop before the far side, where the joint limit would flip to the opposite extreme.
  const most = handle === 'hips' ? Infinity : handle === 'chest' ? rad(178) : rad(176 - LIMIT[bone]);
  return (angle) => {
    rig.set(start); angle = clamp(angle, -most, most);
    const r = Q().setFromAxisAngle(axis, angle);
    if (handle === 'chest') for (const b of ['spine', 'chest']) { rig.aim(b, rig.turn(b).premultiply(Q().slerp(r, 0.5))); limitBone(rig, b); }
    else { rig.aim(bone, rig.turn(bone).premultiply(r)); limitBone(rig, bone); }
    unclip(rig, /hand/.test(handle) ? 'arm' + handle.at(-1) : /foot/.test(handle) ? 'leg' + handle.at(-1) : null);
    return angle;
  };
}

// --- whole-pose helpers ------------------------------------------------------------------------
const flipQ = ([x, y, z, w]) => [x, -y, -z, w];
const swap = (n) => (n.endsWith('L') ? n.slice(0, -1) + 'R' : n.endsWith('R') ? n.slice(0, -1) + 'L' : n);
export function flipPose(p) {
  const q = {};
  for (const n of BONES) q[swap(n)] = flipQ(p.q[n]);
  return { root: [-p.root[0], p.root[1], p.root[2]], q };
}
export function copyAcross(p, handle) {
  const q = { ...p.q };
  for (const n of LIMB_OF[handle]) q[swap(n)] = flipQ(p.q[n]);
  return { root: [...p.root], q };
}
export const isSided = (h) => /[LR]$/.test(h);

const euler = ([x = 0, y = 0, z = 0]) => Q().setFromEuler(new THREE.Euler(rad(x), rad(y), rad(z), 'YXZ')).toArray();
/** Write poses in degrees: arms/legs [forward-, turn, outward+], elbows and knees as one bend number. */
export function makePose(o = {}) {
  const q = {};
  for (const n of BONES) q[n] = euler([]);
  for (const n of ['hips', 'spine', 'chest', 'head']) if (o[n]) q[n] = euler(o[n]);
  for (const s of 'LR') {
    const m = s === 'L' ? 1 : -1, sided = ([x = 0, y = 0, z = 0]) => euler([x, y * m, z * m]);
    for (const n of ['arm', 'hand', 'thigh', 'foot']) if (o[n + s]) q[n + s] = sided(o[n + s]);
    if (o['elbow' + s]) q['fore' + s] = euler([-o['elbow' + s]]);
    if (o['knee' + s]) q['shin' + s] = euler([o['knee' + s]]);
  }
  return { root: [0, HIP_Y, 0], q };
}
export const clonePose = (p) => ({ root: [...p.root], q: Object.fromEntries(Object.entries(p.q).map(([k, v]) => [k, [...v]])) });
