// The figure on screen: meshes pinned to a display rig that chases the real pose with springs.
// The real pose is never touched, so what you let go of is what stays and what exports.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toBuffer } from './geo.js';
import { BONES, Rig } from './rig.js';
import { drape } from './solid.js';
import { COLORS, partsFor } from './wardrobe.js';

// Colours an item may fix for itself (a traffic cone is orange whatever you pick). Screen only.
export const FIXED = {
  ink: '#2a2540', white: '#fffaf0', black: '#24262a', silver: '#b8bec4', gold: '#d9a733', red: '#c8352c',
  orange: '#ef7a22', yellow: '#f1cd3a', green: '#4f9a4a', blue: '#3a6fc2', pink: '#e98bb0', purple: '#7a4fa8', brown: '#6b4a32',
};
export function colorOf(slot, colors) {
  if (FIXED[slot]) return FIXED[slot];
  const [type, shade] = slot.split(':'), [, , main, accent] = COLORS[type].find((c) => c[0] === colors[type]) ?? COLORS[type][0];
  if (shade === 'accent') return accent;
  return shade === 'dark' ? '#' + new THREE.Color(main).offsetHSL(0, 0.04, -0.09).getHexString() : main;
}

const buffers = new WeakMap();
// Smooth shading, with a hard edge wherever the surface turns more than this: hems, cuffs, soles, brims.
const CREASE = THREE.MathUtils.degToRad(40);
function bufferFor(part) {
  if (!buffers.has(part.geo)) {
    const b = toCreasedNormals(toBuffer(part.geo), CREASE), c = new THREE.Vector3();
    if (part.eye) { b.computeBoundingBox(); b.boundingBox.getCenter(c); b.translate(-c.x, -c.y, -c.z); }
    buffers.set(part.geo, { b, c });
  }
  return buffers.get(part.geo);
}

export class Figure {
  constructor() {
    this.rig = new Rig();
    this.group = new THREE.Group();
    this.group.add(this.rig.group);
    this.meshes = []; this.eyes = []; this.mats = new Map(); this.lit = new Set();
    this.vel = Object.fromEntries(BONES.map((b) => [b, new THREE.Vector3()]));
    this.rootVel = new THREE.Vector3();
    this.hop = { y: 0, v: 0, spin: 0 }; this.squash = { s: 0, v: 0 };
    this.look = { x: 0, y: 0 }; this.time = 0; this.clay = 0;
  }
  material(slot, glow) {
    const key = slot + (glow ? '+' : '');
    if (!this.mats.has(key)) this.mats.set(key, new THREE.MeshStandardMaterial({ roughness: 0.74, metalness: 0 }));
    return this.mats.get(key);
  }
  dress(outfit, colors) {
    this.colors = colors; this.parts = partsFor(outfit);
    for (const m of this.meshes) m.removeFromParent();
    for (const m of this.cloth ?? []) m.geometry.dispose();
    this.eyes = []; this.cloth = [];
    this.meshes = this.parts.map((p) => {
      if (p.wrap) return this.hang(p);
      const { b, c } = bufferFor(p), m = new THREE.Mesh(b, this.material(p.color));
      m.castShadow = m.receiveShadow = true; m.position.copy(c); m.userData = p;
      if (p.eye) { m.userData = { ...p, home: c.clone() }; this.eyes.push(m); }
      this.rig.bones[p.bone].add(m);
      return m;
    });
    this.paint();
  }
  hang(p) {
    const most = p.wrap.reduce((s, w) => s + w.pos.length / 3, 0) * 6, b = new THREE.BufferGeometry();
    for (const a of ['position', 'normal']) b.setAttribute(a, new THREE.BufferAttribute(new Float32Array(most * 3), 3));
    const m = new THREE.Mesh(b, this.material(p.color));
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData = p;
    this.rig.group.add(m); this.cloth.push(m);
    return m;
  }
  /** Re-hang skirts and coat tails round the legs. */
  rehang() {
    if (!this.cloth.length) return;
    this.rig.group.updateMatrixWorld(true);
    const back = this.rig.group.matrixWorld.clone().invert(), v = new THREE.Vector3();
    for (const m of this.cloth) {
      const g = drape(this.rig, m.userData), { position: P, normal: N } = m.geometry.attributes;
      // Face normals, then smooth ones per corner, kept only where the cloth bends gently (same crease as the rest).
      const faces = [], smooth = Array.from({ length: g.pos.length / 3 }, () => new THREE.Vector3());
      for (let i = 0; i < g.idx.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromArray(g.pos, g.idx[i + k] * 3).applyMatrix4(back));
        const f = new THREE.Vector3().crossVectors(v.copy(b).sub(a), c.clone().sub(a));
        for (let k = 0; k < 3; k++) smooth[g.idx[i + k]].add(f);
        faces.push([a, b, c, f.normalize()]);
      }
      for (const s of smooth) s.normalize();
      faces.forEach(([a, b, c, f], j) => [a, b, c].forEach((p, k) => {
        const s = smooth[g.idx[j * 3 + k]], use = s.dot(f) > Math.cos(CREASE) ? s : f;
        P.setXYZ(j * 3 + k, p.x, p.y, p.z); N.setXYZ(j * 3 + k, use.x, use.y, use.z);
      }));
      m.geometry.setDrawRange(0, g.idx.length); P.needsUpdate = N.needsUpdate = true; m.geometry.boundingSphere = m.geometry.boundingBox = null;
    }
  }
  paint() {
    for (const m of this.meshes) {
      const slot = m.userData.color, glow = this.lit.has(m.userData.bone), mat = (m.material = this.material(slot, glow));
      mat.color.set(this.clay ? '#ddd3c2' : colorOf(slot, this.colors));
      mat.emissive.copy(mat.color); mat.emissiveIntensity = glow ? 0.38 : 0;
    }
  }
  light(bones) { this.lit = new Set(bones); this.paint(); }
  setClay(on) { this.clay = on; this.paint(); }
  jump(v = 70) { this.hop.v = v; }
  shake(amount = 5) { for (const b of BONES) this.vel[b].set((Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount); }
  snap(pose) { this.rig.set(pose); this.rehang(); }
  /** A little life on letting go, even after a slow careful drag. */
  kick(bones) { for (const b of bones) { const v = this.vel[b]; if (v.length() < 1.8) (v.lengthSq() ? v : v.set(Math.random() - 0.5, 0, Math.random() - 0.5)).setLength(1.8); } }
  /** @param held true while being dragged: follow the hand exactly, but remember the speed for a wobble on release. */
  update(dt, pose, { held = false, calm = false } = {}) {
    dt = Math.min(dt, 0.05); this.time += dt;
    const { bones, group } = this.rig, K = calm ? 900 : 260, D = calm ? 60 : 17;
    const t = new THREE.Quaternion(), e = new THREE.Quaternion(), w = new THREE.Vector3();
    for (const n of BONES) {
      const q = bones[n].quaternion, vel = this.vel[n];
      t.fromArray(pose.q[n]); if (t.dot(q) < 0) t.set(-t.x, -t.y, -t.z, -t.w);
      const error = () => { e.copy(q).invert().premultiply(t); if (e.w < 0) e.set(-e.x, -e.y, -e.z, -e.w); const s = Math.hypot(e.x, e.y, e.z); return w.set(e.x, e.y, e.z).multiplyScalar(s < 1e-6 ? 2 : (2 * Math.atan2(s, e.w)) / s); };
      if (held) {
        error(); vel.lerp(w.multiplyScalar(0.45 / dt).clampLength(0, 5), 0.35); q.copy(t);
      } else for (let k = 0; k < 4; k++) {
        error(); vel.addScaledVector(w, (K * dt) / 4).multiplyScalar(Math.exp((-D * dt) / 4));
        const a = (vel.length() * dt) / 4;
        if (a > 1e-7) q.premultiply(e.setFromAxisAngle(w.copy(vel).normalize(), a)).normalize();
      }
    }
    const p = bones.hips.position, goal = new THREE.Vector3(...pose.root);
    if (held) { this.rootVel.set(0, 0, 0); p.copy(goal); }
    else for (let k = 0; k < 4; k++) {
      this.rootVel.addScaledVector(w.copy(goal).sub(p), (K * dt) / 4).multiplyScalar(Math.exp((-D * 1.3 * dt) / 4));
      p.addScaledVector(this.rootVel, dt / 4);
    }
    // Hops, landings and breathing happen on the outside, like a toy being bounced.
    const h = this.hop, s = this.squash;
    if (h.v || h.y > 0) {
      h.v -= 420 * dt; h.y += h.v * dt;
      if (h.y <= 0) { s.v = Math.max(-3.2, h.v * 0.028); h.y = 0; h.v = 0; }
    }
    s.v += (-s.s * 300 - s.v * 13) * dt; s.s += s.v * dt;
    const breath = calm || held ? 0 : Math.sin(this.time * 2.1) * 0.004, sy = 1 + (calm ? 0 : s.s) + breath;
    group.position.y = h.y; group.scale.set(1 - (sy - 1) * 0.6, sy, 1 - (sy - 1) * 0.6);
    // Eyes follow the pointer a little. No blinking.
    for (const m of this.eyes) {
      const { home } = m.userData;
      m.position.set(home.x + this.look.x * 0.45, home.y + this.look.y * 0.25, home.z);
    }
    this.rehang(); group.updateMatrixWorld(true);
  }
}
