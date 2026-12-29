// A small kit for writing poses straight onto the app's bodies (used by library.js).
// Everything is given in the body's own terms (feet on the floor, "palm on the hip", "wrist at 0.9 of the arm's reach"),
// so one pose fits all three bodies. Directions are [out, up, forward]: `out` points away from the body on either side.
import * as THREE from 'three';
import { frameTurn, perp } from './pose.js';
import { shapeHands } from './props.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rad = THREE.MathUtils.degToRad;
const turn = ([x = 0, y = 0, z = 0]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(x), rad(y), rad(z), 'YXZ'));
const SPINE = ['spine_01', 'spine_02', 'spine_03'];
const TRUNK = ['pelvis', ...SPINE, 'neck_01', 'head'];

export class Kit {
  constructor(poser) {
    this.poser = poser; const b = this.body = poser.body, { head: H, marks: M, pos, main, count } = b.data;
    this.u = (H.thigh_l.y / 50.3 + H.spine_03.y / 69.1) / 2;                       // size next to the man
    this.wide = H.thigh_l.x - 5.5 * this.u;                                        // wider hips stand wider
    this.leg = poser.limbs.leg_l.a + poser.limbs.leg_l.b; this.arm = poser.limbs.arm_l.a + poser.limbs.arm_l.b;
    this.short = {};                                                               // how far any hand or foot fell short of its spot (for the checks)
    this.verts = {}; for (let v = 0; v < count; v++) (this.verts[b.names[main[v]]] ??= []).push(v);
    this.H = {}; this.F = {}; this.hands({});
    for (const s of 'lr') {
      const f = M['ball_' + s].clone().sub(H['foot_' + s]); f.y = 0;
      this.F[s] = { fix: frameTurn(f, V(0, 1, 0), V(0, 0, 1), V(0, 1, 0)), sole: this.verts['foot_' + s].map((v) => V(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]).sub(H['foot_' + s])) };
    }
  }
  /** The shapes of the hands ('flat', 'fist' or 'point', at rest without one): after the trunk and before the arms, which go by them. */
  hands(shapes) {
    const { data } = this.body, { head: H, marks: M, hand } = data, P = shapeHands(data, shapes, data.pos.slice()), at = (v) => V().fromArray(P, v * 3); this.body.hands = { ...shapes };
    for (const s of 'lr') {
      const x = s === 'l' ? 1 : -1, w = H['hand_' + s], k2 = M['knuckle2_' + s], k5 = M['knuckle5_' + s], knuckles = k2.clone().add(k5).multiplyScalar(0.5), end = (i) => hand[s].fingers[i][3].reduce((a, v) => a.add(at(v)), V()).divideScalar(hand[s].fingers[i][3].length);
      const tip = !shapes[s] ? M['tip_' + s] : shapes[s] === 'flat' ? end(1).add(end(2)).multiplyScalar(0.5) : shapes[s] === 'point' ? end(0) : knuckles;
      const d = tip.clone().sub(w).normalize(), n = V().crossVectors(k5.clone().sub(k2), tip.clone().sub(w)).multiplyScalar(x).normalize();
      if (n.y > 0) n.negate();
      const mid = knuckles.clone().sub(w).multiplyScalar(0.8), skin = this.verts['hand_' + s].map((v) => at(v).sub(w)); let thick = 0;
      for (const p of skin) if (p.distanceTo(mid) < 3.2) thick = Math.max(thick, p.clone().sub(mid).dot(n));
      this.H[s] = { d, n, palm: mid.clone().addScaledVector(n, thick), tip: tip.clone().sub(w), wrist: V(), skin };
    }
    return this;
  }
  side(s) { const x = s === 'l' ? 1 : -1; return (v) => V(v[0] * x, v[1], v[2]); }
  limb(kind, s) { return this.poser.limbs[kind + '_' + s]; }

  // --- trunk: degrees [lean forward, turn to its left, tip to its right] ---------------------------------------------
  /** `pelvis` in the world, `spine` spread over the back on top of it, `look` where the head ends up in the world. */
  trunk({ pelvis = [0, 0, 0], spine = [0, 0, 0], look = [0, 0, 0] } = {}) {
    const b = this.body; b.set(b.rest()); this.hands({});
    b.aim('pelvis', turn(pelvis)); this.bend(spine); this.look(look); return this;
  }
  bend(spine) { for (const n of SPINE) this.body.bones[n].quaternion.copy(turn(spine.map((a) => a / 3))); this.body.update(); return this; }
  look(a) {
    const b = this.body, chest = b.turn('spine_03'), want = turn(a);
    b.aim('neck_01', chest.clone().slerp(want, 0.45)); b.aim('head', want); return this;
  }

  // --- legs ----------------------------------------------------------------------------------------------------------
  footTurn(s, out = 0, pitch = 0, roll = 0) { const x = s === 'l' ? 1 : -1; return turn([pitch, out * x, roll * x]).multiply(this.F[s].fix); }
  low(s, q) { return Math.min(...this.F[s].sole.map((p) => p.clone().applyQuaternion(q).y)); }
  /** Feet on the floor: l / r = {x, z, turn (toes out), pitch (heel up), up, knee, free}. The hips go as high as the legs allow, less `drop`. */
  feet({ l, r, drop = 0, at, straight = 0.996 }) {
    const b = this.body, P = b.bones.pelvis, plan = {}; let hip = Infinity, n = 0; const mid = V();
    for (const [s, f] of [['l', l], ['r', r]]) if (f) {
      const q = this.footTurn(s, f.turn ?? 10, f.pitch ?? 0, f.roll ?? 0), x = s === 'l' ? 1 : -1;
      const a = V(((f.x ?? 8) * this.u + this.wide) * x, (f.up ?? 0) * this.u - this.low(s, q), (f.z ?? 0) * this.u);
      plan[s] = { q, a, f }; if (!f.free) { mid.add(a); n++; }
    }
    mid.divideScalar(n || 1);
    P.position.set(at ? at[0] * this.u : mid.x, 0, at ? at[1] * this.u : mid.z + 1.2 * this.u); b.update();
    for (const s in plan) if (!plan[s].f.free) {
      const o = b.at('thigh_' + s), L = this.leg * straight, h2 = (plan[s].a.x - o.x) ** 2 + (plan[s].a.z - o.z) ** 2;
      hip = Math.min(hip, plan[s].a.y - o.y + Math.sqrt(Math.max(1, L * L - h2)));
    }
    P.position.y = hip - drop * this.u; b.update();
    for (const s in plan) this.step(s, plan[s]);
    return this;
  }
  step(s, { q, a, f }) {
    const pole = f.knee ? this.side(s)(f.knee) : V(0, 0, 1).applyQuaternion(turn([0, (f.turn ?? 10) * (s === 'l' ? 1 : -1) * 0.8, 0]));
    this.short['foot_' + s] = this.poser.solve(this.limb('leg', s), a, pole).distanceTo(a); this.body.aim('foot_' + s, q);
  }
  /** One foot to the floor from where the hips are now. */
  foot(s, f) {
    const q = this.footTurn(s, f.turn ?? 10, f.pitch ?? 0, f.roll ?? 0), x = s === 'l' ? 1 : -1;
    this.step(s, { q, f, a: V(((f.x ?? 8) * this.u + this.wide) * x, (f.up ?? 0) * this.u - this.low(s, q), (f.z ?? 0) * this.u) }); return this;
  }
  /** Where the kneecap of a straight leg looks that points along `line`: ahead, brought along with the leg from hanging down. */
  kneecap(L, line) { const q = this.body.turn('pelvis'), hang = L.u0.clone().applyQuaternion(q); return V(0, 0, 1).applyQuaternion(q).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(hang, line)); }
  /** A leg by the directions of its thigh and shin. `toe`: 0 square to the shin, 60 pointed. `knee`: where the kneecap of a straight leg looks, if not where it would by itself. */
  kick(s, thigh, shin, { toe = 10, knee } = {}) {
    const L = this.limb('leg', s), m = this.side(s), u = m(thigh).normalize(), l = m(shin).normalize(), S = this.body.at(L.up);
    const end = S.clone().addScaledVector(u, L.a).addScaledVector(l, L.b), line = end.clone().sub(S).normalize();
    const cap = knee ? m(knee) : this.kneecap(L, line);
    let pole = perp(u, line); if (pole.length() < 0.12 || pole.clone().normalize().dot(this.kneecap(L, line)) < -0.3) pole = perp(cap, line);      // a knee does not bend backwards, nor the leg turn round for it
    this.poser.solve(L, end, pole);
    let fwd = perp(pole.clone().normalize(), l); if (fwd.length() < 0.2) fwd = perp(cap, l); fwd.normalize();
    const c = Math.cos(rad(toe)), n = Math.sin(rad(toe));
    const f = fwd.clone().multiplyScalar(c).addScaledVector(l, n), up = l.clone().multiplyScalar(-c).addScaledVector(fwd, n);
    this.body.aim(L.end, frameTurn(V(0, 0, 1), V(0, 1, 0), f, up).multiply(this.F[s].fix)); return this;
  }
  /** The lowest point of these bones. */
  lowest(...bones) { const p = this.body.skin(); let lo = Infinity; for (const n of bones) for (const v of this.verts[n] ?? []) lo = Math.min(lo, p[v * 3 + 1]); return lo; }
  /** Try `make(x)`, x from `from` to `to`, for the x where what it returns turns from below 0 to above. */
  fit(from, to, make) { for (let i = 0; i < 9; i++) { const x = (from + to) / 2; if (make(x) < 0) from = x; else to = x; } make(to); return this; }
  /** Drop (or lift) everything so the lowest point of these bones is on the floor. */
  sit(...bones) {
    this.body.bones.pelvis.position.y -= this.lowest(...bones); this.body.update(); return this;
  }

  // --- arms ----------------------------------------------------------------------------------------------------------
  handTurn(s, fingers, palm, palmFirst) { const h = this.H[s]; return palmFirst ? frameTurn(h.n, h.d, palm, fingers) : frameTurn(h.d, h.n, fingers, palm); }
  /** Solve the arm so the wrist is at `at()` (asked again once the shoulder has followed), elbow towards `elbow`. */
  reach(s, at, elbow) {
    const L = this.limb('arm', s), P = this.poser;
    let t; for (let i = 0; i < 3; i++) { t = at(this.body.at(L.up)); if (!i) P.shrug(L, t); P.settleArm(L, t, elbow(t)); }
    this.short['hand_' + s] = this.body.at(L.end).distanceTo(t);
  }
  finish(s, fingers, palm) {
    const L = this.limb('arm', s), m = this.side(s), fore = this.body.at(L.end).sub(this.body.at(L.lo)).normalize();
    this.body.aim(L.end, this.handTurn(s, fingers ? m(fingers) : fore, m(palm))); return this;
  }
  /** An arm by the directions of its upper arm and forearm. The hand follows the forearm unless `fingers` says otherwise. */
  bendArm(s, upper, fore, palm = [-1, 0, 0], fingers) {
    const L = this.limb('arm', s), m = this.side(s), u = m(upper).normalize(), f = m(fore).normalize();
    this.reach(s, (S) => S.clone().addScaledVector(u, L.a).addScaledVector(f, L.b), () => u); return this.finish(s, fingers, palm);
  }
  /** The wrist at `to` from the shoulder (1 = a straight arm). */
  hand(s, to, palm = [-1, 0, 0], { elbow = [0.4, -0.6, -0.7], fingers } = {}) {
    const m = this.side(s), v = m(to).multiplyScalar(this.arm);
    this.reach(s, (S) => S.clone().add(v), () => m(elbow)); return this.finish(s, fingers, palm);
  }
  /** Arm hanging at ease. */
  relax(s, out = 0.24, fwd = 0.06) { return this.hand(s, V(out, -0.96, fwd).setLength(0.975).toArray(), [-1, 0, 0.15], { elbow: [0.35, 0, -1] }); }
  /** Put the hand's `part` (palm, tip or wrist) at a world point, the hand turned as given. `floor`: lying on the floor there. */
  place(s, point, { palm, fingers, part = 'palm', elbow = [0.6, -0.5, -0.6], palmFirst = true, floor = false }) {
    const m = this.side(s), q = this.handTurn(s, m(fingers), m(palm), palmFirst), t = point.clone().sub(this.H[s][part].clone().applyQuaternion(q));
    if (floor) t.y = -Math.min(...this.H[s].skin.map((p) => p.clone().applyQuaternion(q).y));
    this.reach(s, () => t, () => m(elbow)); this.body.aim('hand_' + s, q); return this;
  }
  /** Lean on the floor: the palm lies as far from the shoulder, the way `dir` points, as the arm reaches when it is `straight` (1 = quite). */
  lean(s, dir, { straight = 0.985, palm = [0, -1, 0], fingers = [0.1, 0, 1], elbow = [0.6, 0.1, -0.8] } = {}) {
    const m = this.side(s), q = this.handTurn(s, m(fingers), m(palm), true), wrist = -Math.min(...this.H[s].skin.map((p) => p.clone().applyQuaternion(q).y)), way = m(dir).setY(0).normalize();
    for (let i = 0; i < 4; i++) {      // the shoulder comes along
      const S = this.body.at('upperarm_' + s), far = Math.sqrt(Math.max(0, (this.arm * straight) ** 2 - (S.y - wrist) ** 2)); this.place(s, S.addScaledVector(way, far).setY(0), { palm, fingers, elbow, part: 'wrist', floor: true });
    }
    return this;
  }
  /** Kneel on both knees from where the hips are now, the shins flat behind: l / r = [how far the thigh leans out, and forward (back if the hips are low)]. */
  knees(lean, { toe = 70 } = {}) {
    for (const s in lean) { const [out, fwd] = lean[s], L = this.limb('leg', s), down = Math.min(1, Math.max(0.2, (this.body.at(L.up).y - 3.6 * this.u) / L.a)), left = Math.sqrt(1 - down * down), l = Math.hypot(out, fwd) || 1, k = left > l ? 1 : left / l; this.kick(s, [out * k, -down, left > l ? -Math.sqrt(left * left - out * out) : fwd * k], [0.05, -0.02, -1], { toe }); }
    return this;
  }
  /** Where a line from inside the resting body comes out of its skin, on that same bit of skin as it is now. */
  skin(bones, from, dir) {
    const { pos, idx, main } = this.body.data, names = this.body.names, set = new Set(bones), d = dir.clone().normalize(), ray = new THREE.Ray(from, d), hit = V(); let far = 0, spot;
    const A = V(), B = V(), C = V();
    for (let i = 0; i < idx.length; i += 3) {
      if (![0, 1, 2].every((k) => set.has(names[main[idx[i + k]]]))) continue;
      A.fromArray(pos, idx[i] * 3); B.fromArray(pos, idx[i + 1] * 3); C.fromArray(pos, idx[i + 2] * 3);
      if (ray.intersectTriangle(A, B, C, false, hit)) { const l = hit.distanceTo(from); if (l > far) { far = l; spot = [i, THREE.Triangle.getBarycoord(hit, A, B, C, V())]; } }
    }
    if (!far) throw new Error('no skin there: ' + bones);
    const now = this.body.skin(), p = V(), [i, w] = spot;
    [w.x, w.y, w.z].forEach((k, j) => p.addScaledVector(A.fromArray(now, idx[i + j] * 3), k)); return p;
  }
  /** Lay a palm (or fingertips) on the body. `from` and `dir` are on the resting body; `fingers`, `elbow` too (`world`: elbow in the world). */
  touch(s, bone, from, dir, fingers, { part = 'palm', gap = 0.7, palm, elbow = [0.8, -0.2, -0.6], over = TRUNK } = {}) {
    const m = this.side(s), q = this.body.turn(bone), d = m(dir).normalize(), p = this.skin(over, from, d).addScaledVector(d.clone().applyQuaternion(q), gap);
    const h = this.handTurn(s, m(fingers).applyQuaternion(q), (palm ? m(palm) : d.clone().negate()).applyQuaternion(q), !palm);
    const t = p.sub(this.H[s][part].clone().applyQuaternion(h));
    this.reach(s, () => t, () => m(elbow)); this.body.aim('hand_' + s, h); return this;
  }
  /** Named places on the resting body, inside it: `h` up from the joint, in the man's units. */
  in(bone, h = 0, out = 0, fwd = 0) { const p = this.body.data.head[bone].clone(); return p.add(V(out, h, fwd).multiplyScalar(this.u)); }
  onHip(s, { fingers = [-0.1, -0.45, 1], ...o } = {}) { return this.touch(s, 'pelvis', this.in('pelvis', 6), [1, 0, 0.12], fingers, { gap: 1.1, elbow: [1, 0.1, -0.75], ...o }); }
  onKnee(s, h = -15, { fingers = [-0.15, -1, 0], dir = [0, 0, 1], ...o } = {}) { const L = this.limb('leg', s), x = s === 'l' ? 1 : -1; return this.touch(s, L.up, this.body.data.head[L.up].clone().lerp(this.body.data.head[L.lo], -h / 21), dir, fingers, { over: [L.up, L.lo, 'pelvis'], elbow: [1, -0.1, -0.3], ...o }); }

  /** Turn the whole figure round, last of all. */
  spin(deg) { const p = this.body.bones.pelvis; p.quaternion.premultiply(turn([0, deg, 0])); p.position.applyQuaternion(turn([0, deg, 0])); this.body.update(); return this; }
  /** Lowest point on the floor, and the pose. */
  done() { const b = this.body; b.bones.pelvis.position.y -= b.lowest(); b.update(); return b.get(); }
}
export { turn, V };
