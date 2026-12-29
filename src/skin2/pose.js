// Posing the skinned body by dragging: analytic two-bone IK for arms and legs, the hips moving over planted feet,
// the head bending the neck and upper spine, joint limits, and hands and feet kept out of the trunk.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const rad = THREE.MathUtils.degToRad, clamp = THREE.MathUtils.clamp;
const SIDES = { l: 1, r: -1 };

/** Rotation taking the frame (a0, b0) to (a1, b1): a exactly, b as near as it can while staying square to a. */
function frameTurn(a0, b0, a1, b1) {
  const m = (a, b) => { const x = a.clone().normalize(), y = b.clone().addScaledVector(x, -b.dot(x)).normalize(); return new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)); };
  return Q().setFromRotationMatrix(m(a1, b1).multiply(m(a0, b0).transpose()));
}
const perp = (v, d) => v.clone().addScaledVector(d, -v.dot(d));
/** Cap a turn at `deg` degrees. */
export function within(q, deg) {
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  const a = 2 * Math.acos(clamp(q.w, -1, 1)), max = rad(deg);
  return a > max ? q.copy(Q().slerp(q, max / a)) : q;
}

export class Poser {
  constructor(body) { this.body = body; this.measure(); }
  /** What it needs to know about the body: again after body.reshape. */
  measure() {
    const { body } = this;
    const H = body.data.head, M = body.data.marks;
    this.limbs = {};
    for (const s in SIDES) {
      for (const [kind, up, lo, end, root] of [['arm', 'upperarm_', 'lowerarm_', 'hand_', 'spine_03'], ['leg', 'thigh_', 'calf_', 'foot_', 'pelvis']]) {
        const L = { kind, side: s, x: SIDES[s], up: up + s, lo: lo + s, end: end + s, root };
        const S = H[L.up], Mi = H[L.lo], E = H[L.end];
        L.a = S.distanceTo(Mi); L.b = Mi.distanceTo(E);
        L.u0 = Mi.clone().sub(S).normalize(); L.l0 = E.clone().sub(Mi).normalize();
        L.h0 = V().crossVectors(L.u0, L.l0).normalize(); // the hinge, from the slight bend of the rest pose
        L.maxFlex = rad(kind === 'arm' ? 150 : 155);
        this.limbs[kind + '_' + s] = L;
      }
    }
    // How high the ankle stands over a flat sole, and how far the shoulder sits from its clavicle's root.
    const pos = body.data.pos, main = body.data.main, names = body.names;
    let sole = Infinity; for (let v = 0; v < body.data.count; v++) if (names[main[v]] === 'foot_l') sole = Math.min(sole, pos[v * 3 + 1]);
    this.ankle = H.foot_l.y - sole;
    this.eyeRest = (M.eye_l.y + M.eye_r.y) / 2;
    this.capsules = this.fitCapsules();
  }

  // --- obstacles: capsules fitted to the rest mesh -------------------------------------------------------------------
  fitCapsules() {
    const { pos, main, count, head } = this.body.data, names = this.body.names, out = [];
    const trunk = new Set(['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head']);
    // The trunk, slice by slice: a capsule lying left-right through each slice (wide and flat, like a torso).
    // In the rest (A-) pose the arms stand clear of the trunk, so each side of a slice is walked outwards from the
    // middle until the first gap: what is reached is trunk. Where the arm joins (the width jumps), the width is held.
    const prev = { 1: Infinity, [-1]: Infinity };
    const { lift = 0 } = this.body.data;            // how much higher the hips are than on the body as it was made (shape.js)
    for (let y = 43 + lift; y < 96 + Math.max(0, lift * 2); y += 2.5) {
      const pts = [];
      for (let v = 0; v < count; v++) { const py = pos[v * 3 + 1]; if (py >= y && py < y + 2.5) pts.push(v); }
      const reach = (sgn) => {
        const xs = pts.map((v) => pos[v * 3] * sgn).filter((x) => x > -1).sort((a, b) => a - b); let x = xs[0] ?? 0;
        for (const n of xs) { if (n - x > 2.2) break; x = n; }
        if (y > 50 + lift && x > prev[sgn] + 2.5) x = prev[sgn];
        return (prev[sgn] = x);
      };
      const xr = reach(1), xl = reach(-1);
      let x0 = -xl, x1 = xr, z0 = Infinity, z1 = -Infinity; const votes = {};
      for (const v of pts) {
        const px = pos[v * 3], pz = pos[v * 3 + 2]; if (px < x0 - 0.01 || px > x1 + 0.01) continue;
        z0 = Math.min(z0, pz); z1 = Math.max(z1, pz);
        if (trunk.has(names[main[v]])) votes[names[main[v]]] = (votes[names[main[v]]] ?? 0) + 1;
      }
      if (!(x1 > x0) || !Object.keys(votes).length) continue;
      const r = (z1 - z0) / 2, w = Math.max(0, (x1 - x0) / 2 - r), c = V((x0 + x1) / 2, y + 1.25, (z0 + z1) / 2);
      const bone = Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0];
      out.push({ bone, a: c.clone().add(V(-w, 0, 0)).sub(head[bone]), b: c.clone().add(V(w, 0, 0)).sub(head[bone]), r: r * 0.92, trunk: true });
    }
    // Thighs and shins: along the bone, as thick as the typical vertex is from it.
    for (const s in SIDES) for (const [bone, next] of [['thigh_' + s, 'calf_' + s], ['calf_' + s, 'foot_' + s]]) {
      const A = head[bone], B = head[next], d = B.clone().sub(A), L = d.length(); d.normalize(); const ds = [];
      for (let v = 0; v < count; v++) if (names[main[v]] === bone) { const p = V(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]).sub(A), t = p.dot(d); if (t > L * 0.2 && t < L * 0.85) ds.push(p.addScaledVector(d, -t).length()); }
      ds.sort((a, b) => a - b);
      out.push({ bone, a: d.clone().multiplyScalar(L * (bone.startsWith('thigh') ? 0.3 : 0.05)), b: d.clone().multiplyScalar(L * 0.95), r: ds[Math.floor(ds.length * 0.5)] * 0.95, leg: s });
    }
    return out;
  }
  world(c) { return { a: this.body.at(c.bone, c.a), b: this.body.at(c.bone, c.b), r: c.r, c }; }
  obstacles(limb) {
    return this.capsules.filter((c) => c.trunk || (c.leg && !(limb.kind === 'leg' && c.leg === limb.side))).map((c) => this.world(c));
  }
  /** Push a hand or foot target out of the trunk (and legs), towards the viewer, so it rests on the surface. */
  keepOut(limb, p, view, margin) {
    const obs = this.obstacles(limb);
    for (let pass = 0; pass < 3; pass++) for (const o of obs) {
      const q = closestOnSeg(p, o.a, o.b), d = p.clone().sub(q), r = o.r + margin;
      if (d.lengthSq() >= r * r) continue;
      const along = d.dot(view), gap = r * r - (d.lengthSq() - along * along);
      p.addScaledVector(view, Math.sqrt(Math.max(gap, 0)) - along + 0.01);
    }
    return p;
  }
  /** How far an arm's upper arm and forearm sink into the trunk (0 when clear). */
  sinkArm(limb) {
    const S = this.body.at(limb.up), M = this.body.at(limb.lo), E = this.body.at(limb.end), obs = this.obstacles(limb);
    let sum = 0;
    for (const [A, B, t0, t1, r] of [[S, M, 0.55, 1, 2.9], [M, E, 0, 0.8, 2.3]]) for (let i = 0; i <= 4; i++) {
      const p = A.clone().lerp(B, t0 + ((t1 - t0) * i) / 4);
      for (const o of obs) { const dep = o.r + r - p.distanceTo(closestOnSeg(p, o.a, o.b)); if (dep > 0.4) sum += dep - 0.4; }
    }
    return sum;
  }

  /** How far a limb is turned round its own length, in degrees from rest (+ is outwards): at the shoulder or hip, and at the wrist or ankle.
   *  Folded right up, a turn round the limb is the same as one of the whole limb: then `root` says nothing and is left out. */
  turned(limb) {
    const { body } = this, top = limb.kind === 'arm' ? 'clavicle_' + limb.side : 'pelvis', deg = THREE.MathUtils.radToDeg;
    const twist = (a, b, axis) => { const q = body.turn(a).invert().multiply(body.turn(b)), t = -limb.x * deg(2 * Math.atan2(V(q.x, q.y, q.z).dot(axis), q.w)); return ((t + 540) % 360 + 360) % 360 - 180; };
    const raised = deg(limb.u0.clone().applyQuaternion(body.turn(top).invert().multiply(body.turn(limb.up))).angleTo(limb.u0));
    return { ...(raised < 115 ? { root: twist(top, limb.up, limb.u0) } : {}), end: twist(limb.lo, limb.end, limb.l0) };
  }

  // --- two-bone IK ----------------------------------------------------------------------------------------------------
  /** Where the elbow or knee points now: square to the root-to-end line, from the limb's own hinge. */
  pole(limb) {
    const S = this.body.at(limb.up), E = this.body.at(limb.end), d = E.sub(S).normalize();
    const h = limb.h0.clone().applyQuaternion(this.body.turn(limb.up));
    return V().crossVectors(d, h).normalize();
  }
  /** A fallback pole for when the wanted one lines up with the limb: elbows drop, knees go forward. */
  spare(limb) { return (limb.kind === 'arm' ? V(0.25 * limb.x, -1, -0.4) : V(0.1 * limb.x, 0.2, 1)).applyQuaternion(this.body.turn(limb.root)); }

  /** Put the end of a limb at `target`, its middle joint bending towards `pole` (world). Returns where it reached. */
  solve(limb, target, pole) {
    const body = this.body, S = body.at(limb.up), { a, b } = limb;
    const d = target.clone().sub(S); let dist = d.length(); d.divideScalar(dist || 1);
    const near = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(Math.PI - limb.maxFlex));
    dist = clamp(dist, near, (a + b) * 0.9995);
    let p = perp(pole, d);
    if (p.length() < 0.35) p.addScaledVector(perp(this.spare(limb), d).normalize(), (0.35 - p.length()) * 3);
    if (p.lengthSq() < 1e-8) p = perp(V(0, 0, 1), d);
    p.normalize();
    const cos = clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1), sin = Math.sqrt(1 - cos * cos);
    const M = S.clone().addScaledVector(d, a * cos).addScaledVector(p, a * sin), E = S.clone().addScaledVector(d, dist);
    const h = V().crossVectors(p, d);
    body.aim(limb.up, frameTurn(limb.u0, limb.h0, M.clone().sub(S), h));
    body.aim(limb.lo, frameTurn(limb.l0, limb.h0, E.clone().sub(M), h));
    return E;
  }

  /** Keep a limb's direction from its root (in the trunk's frame) where a body can put it. */
  comfy(limb, S, target) {
    const toLocal = this.body.turn(limb.root).invert(), d = target.clone().sub(S), len = d.length(), u = d.clone().normalize().applyQuaternion(toLocal);
    let x = u.x * limb.x, { y, z } = u;
    if (limb.kind === 'arm') {
      // Across the body only in front of it: a hand taken across is brought forward, not stopped at the side.
      x = Math.max(x, -0.85);
      if (x < -0.1) z = Math.max(z, 0.25 + 0.6 * (-0.1 - x));
      z = Math.max(z, y > 0.3 ? -0.25 : -0.75);    // not far behind the back, least of all when raised
    } else {
      x = Math.max(x, z > 0.4 ? -0.45 : -0.25);
      z = Math.max(z, -0.55);
      if (z < 0.3) y = Math.min(y, -0.3);           // legs rise in front or to the side, not up the back
    }
    return S.clone().add(V(x * limb.x, y, z).normalize().applyQuaternion(toLocal.invert()).multiplyScalar(len));
  }

  /** The collarbone follows the arm: up when it is raised, forward when it reaches forward or across, back behind. */
  shrug(limb, target, dir) {
    const body = this.body, cl = 'clavicle_' + limb.side, chest = body.turn('spine_03');
    body.bones[cl].quaternion.identity(); body.bones[cl].updateMatrixWorld(true);
    // from where the hand is going, or (once the arm is solved) from where the upper arm points
    const u = (dir ? dir.clone() : target.clone().sub(body.at(limb.up))).normalize().applyQuaternion(chest.clone().invert());
    const raise = Math.acos(clamp(-u.y, -1, 1)), lift = rad(4) + Math.max(0, raise - rad(75)) * 0.42;
    // forward when reaching forward (more across the body), back when the arm swings behind
    const fwd = (u.z >= 0 ? u.z * rad(10) : u.z * rad(20)) + Math.max(0, -u.x * limb.x) * rad(18);
    const q = Q().setFromAxisAngle(V(0, 1, 0), -fwd * limb.x).multiply(Q().setFromAxisAngle(V(0, 0, 1), lift * limb.x));
    body.bones[cl].quaternion.copy(q); body.bones[cl].updateMatrixWorld(true);
  }

  /** Reach a hand: shoulder shrug, limits, IK, then swivel the elbow if the arm would pass through the trunk. */
  reachArm(limb, target, pole) {
    for (let i = 0; i < 2; i++) this.shrug(limb, target);
    const t = this.comfy(limb, this.body.at(limb.up), target);
    // A hand raised above the shoulder takes its elbow out to the side, whatever way it pointed before.
    const chest = this.body.turn(limb.root), up = t.clone().sub(this.body.at(limb.up)).normalize().applyQuaternion(chest.clone().invert()).y;
    const k = clamp((up - 0.15) / 0.55, 0, 1);
    if (k > 0) pole = pole.clone().normalize().lerp(V(limb.x, 0, 0.15).normalize().applyQuaternion(chest), k * k * (3 - 2 * k));
    this.solve(limb, t, pole);
    const toChest = chest.clone().invert(), lift = () => this.body.at(limb.lo).sub(this.body.at(limb.up)).normalize().applyQuaternion(toChest).y - Math.max(up, -0.35);
    if (this.sinkArm(limb) >= 0.05 || lift() > 0.1) {
      const d = t.clone().sub(this.body.at(limb.up)).normalize();
      let best = { cost: Infinity };
      // square to the arm first, or a pole nearly along it flips the elbow when the shoulder settles
      const square = perp(pole, d); pole = (square.length() > 0.35 ? square : perp(this.spare(limb), d)).normalize();
      const tryAt = (ang) => {
        const p = pole.clone().applyAxisAngle(d, ang);
        this.solve(limb, t, p);
        // clear of the trunk first, then near where the elbow was, and no higher than the hand or the chest needs
        const cost = this.sinkArm(limb) * 2 + Math.abs(ang) * 0.6 + Math.max(0, lift()) * 7;
        if (cost < best.cost) best = { cost, p, ang };
      };
      for (let k = -12; k <= 12; k++) tryAt(k * rad(15));
      for (let h = 7.5; h > 0.9; h /= 2) { const c = best.ang; tryAt(c - rad(h)); tryAt(c + rad(h)); }     // then finely, so the elbow glides
      pole = best.p;
    }
    this.settleArm(limb, t, pole);
  }
  /** Second pass: set the collarbone from where the upper arm really points (a bent arm swung back has its hand by
   *  the hip, but its elbow behind), then re-solve so the hand stays on its target. */
  settleArm(limb, t, pole) {
    this.solve(limb, t, pole);
    this.shrug(limb, null, this.body.at(limb.lo).sub(this.body.at(limb.up)));
    this.solve(limb, t, pole);
  }
}

export function closestOnSeg(p, a, b) {
  const ab = b.clone().sub(a), l = ab.lengthSq();
  return l < 1e-9 ? a.clone() : a.clone().addScaledVector(ab, clamp(p.clone().sub(a).dot(ab) / l, 0, 1));
}

// --- whole-pose helpers --------------------------------------------------------------------------------------------
const swap = (n) => (n.endsWith('_l') ? n.slice(0, -2) + '_r' : n.endsWith('_r') ? n.slice(0, -2) + '_l' : n);
/** The pose seen in a mirror: left and right swap. (The skeleton is symmetric and every rest frame is the world's.) */
export function mirror(p) {
  const q = {};
  for (const n in p.q) { const [x, y, z, w] = p.q[n]; q[swap(n)] = [x, -y, -z, w]; }
  return { root: [-p.root[0], p.root[1], p.root[2]], q, ...(p.hands ? { hands: { l: p.hands.r, r: p.hands.l } } : {}) };
}
export const copyPose = (p) => ({ root: [...p.root], q: Object.fromEntries(Object.entries(p.q).map(([k, v]) => [k, [...v]])), ...(p.hands ? { hands: { ...p.hands } } : {}) });
export const samePose = (a, b, near = 1e-4, turn = 1e-5) => ['l', 'r'].every((s) => (a.hands?.[s] ?? '') === (b.hands?.[s] ?? '')) && a.root.every((v, i) => Math.abs(v - b.root[i]) < near) && Object.keys(a.q).every((k) => a.q[k].every((v, i) => Math.abs(v - b.q[k][i]) < turn));
/** One of the library's poses, also as an earlier version of the app worked it out (that differs by a few thousandths of a unit). */
export const likePose = (a, b) => samePose(a, b, 5e-3, 1e-3);
export { frameTurn, perp, SIDES };
