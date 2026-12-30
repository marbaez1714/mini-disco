// The skinned body: one continuous mesh on a 20-bone skeleton. Three bodies, modelled by hand in src/base/bases.
// Every bone's rest frame is the world frame, so a pose is just the pelvis position and one local turn per bone:
//   {root: [x, y, z], q: {bone: [x, y, z, w]}, hands: {l: 'fist', r: 'point'}}, `hands` only where one is not at rest (SHAPES in grip.js)
// Skinning mixes dual quaternions (elbows, knees, wrists and ankles keep their volume when bent) with linear blending
// where a limb meets the trunk (dual quaternions balloon the shoulder when an arm goes overhead). The mix is per vertex,
// from how much it follows the trunk. Then bend.js lets the skin settle, so joints bend without creases or dents.
// It is all worked out here, once per pose: the screen, the export and the poses share the very same shape.
// Add &lbs=1 to the address to see plain linear blending, unsettled.
import * as THREE from 'three';
import BASE_MALE from './looks/Male.js';
import BASE_FEMALE from './looks/Female.js';
import BASE_HEAVY from './looks/Heavy.js';
import { easeArms, follow, unfold } from './bend.js';
import { GARMENTS, dress, pressCloth, tidy } from './costumes.js';
import { without } from './limbs.js';
import { colours } from './colours.js';
import { makeRoom } from './fit.js';
import { curlToes } from './gear-clown.js';
import { withHands } from './hands.js';
import { grasp, shapeHands } from './props.js';
import { calm, smootherOf } from './smooth.js';
import { framed, reshape, sameShape, tidyShape } from './shape.js';

export const LOOK_KEY = 'mini-muster-skin-look';
/** Every body there is, baked from Blender by src/base/bases/bake.py: flat-shaded, in clay grey. */
export const LOOKS = {
  Male: { data: BASE_MALE, label: 'Male' }, Female: { data: BASE_FEMALE, label: 'Female' }, Heavy: { data: BASE_HEAVY, label: 'Heavyweight' },
};
/** Which body to show: &look=<id> in the address, else the last choice (BODY=<id> for the tests). */
export const LOOK = (() => {
  const ok = (id) => (id && Object.hasOwn(LOOKS, id) ? id : null);
  try { const m = /[?&]look=([A-Za-z0-9]+)(&|$)/.exec(location.search); return ok(m?.[1]) ?? ok(localStorage.getItem(LOOK_KEY)) ?? 'Male'; } catch { return ok(globalThis.process?.env?.BODY) ?? 'Male'; }
})();
const DATA = LOOKS[LOOK].data;
/** The proportions a new Body starts with: the body's own (SHAPE='{"legs":110}' for the tests, see shape.js). */
const START = (() => { try { return JSON.parse(globalThis.process?.env?.SHAPE ?? '{}'); } catch { return {}; } })();

const bytes = (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
export const LBS = (() => { try { return /[?&]lbs=1(&|$)/.test(location.search); } catch { return false; } })();

let decoded;
/** The baked mesh: bind positions, triangles, 4 bone indices + weights per vertex, rest joints. */
export function loadBody() {
  if (decoded) return decoded;
  const d = DATA, q = new Uint16Array(bytes(d.pos).buffer), n = q.length / 3, pos = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) pos[i] = d.box[i % 3] + (q[i] / 65535) * d.box[3 + (i % 3)];
  const idx = Uint32Array.from(new Uint16Array(bytes(d.idx).buffer)), b = bytes(d.skin), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) { si[i] = b[i]; sw[i] = b[n * 4 + i] / 255; }
  const V = (a) => new THREE.Vector3(...a);
  const corr = d.corr ? Float32Array.from(new Int16Array(bytes(d.corr).buffer), (v) => v / 1000) : new Float32Array(n * 3);
  decoded = {
    pos, corr, idx, si, sw, count: n, names: d.bones, parent: d.parent, hand: d.hand,
    head: Object.fromEntries(d.bones.map((k, i) => [k, V(d.head[i])])), tail: Object.fromEntries(d.bones.map((k, i) => [k, V(d.tail[i])])),
    marks: Object.fromEntries(Object.entries(d.marks).map(([k, p]) => [k, V(p)])),
  };
  // The bone each vertex follows most: for picking and for telling limbs from the trunk.
  decoded.main = new Uint8Array(n).map((_, v) => si[v * 4]);
  // Ridges that were made for flat facets are eased out, but not on hands, feet and face, which props, the floor and the scale go by.
  const EASE = { hand: 0, head: 0, foot: 0 };
  decoded.pos = calm(pos, idx, (v) => { let s = 0; for (let k = 0; k < 4; k++) s += sw[v * 4 + k] * (EASE[d.bones[si[v * 4 + k]].split('_')[0]] ?? 1); return s > 0.98 ? 1 : s; });
  // Upper-arm twist helpers (the game-engine rig has none): driven by the upper arm (its swing and half its roll), they
  // take half the upper arm's weight near the shoulder, so rolling the arm no longer wrings the shoulder.
  decoded.skinNames = [...d.bones]; decoded.twist = {};
  for (const s of 'lr') {
    const U = d.bones.indexOf('upperarm_' + s), T = decoded.skinNames.push('uptwist_' + s) - 1;
    const S = decoded.head['upperarm_' + s], dir = decoded.head['lowerarm_' + s].clone().sub(S), L2 = dir.lengthSq();
    decoded.head['uptwist_' + s] = S.clone(); decoded.twist[s] = { index: T, dir: dir.clone().normalize() };
    for (let v = 0; v < n; v++) {
      let j = -1; for (let k = 0; k < 4; k++) if (si[v * 4 + k] === U && sw[v * 4 + k] > 0) j = k;
      if (j < 0) continue;
      const t = ((pos[v * 3] - S.x) * dir.x + (pos[v * 3 + 1] - S.y) * dir.y + (pos[v * 3 + 2] - S.z) * dir.z) / L2;
      const e = Math.min(1, Math.max(0, (t - 0.15) / 0.45)), m = sw[v * 4 + j] * 0.5 * (1 - e * e * (3 - 2 * e));
      if (m < 0.01) continue;
      // a free slot, or else the weakest other influence gives way
      let free = -1, low = Infinity;
      for (let k = 0; k < 4; k++) { if (k === j) continue; const w = sw[v * 4 + k]; if (w === 0) { free = k; break; } if (w < low) { low = w; free = k; } }
      sw[v * 4 + free] = m; si[v * 4 + free] = T; sw[v * 4 + j] -= m;
      let sum = 0; for (let k = 0; k < 4; k++) sum += sw[v * 4 + k];
      for (let k = 0; k < 4; k++) sw[v * 4 + k] /= sum;
    }
  }
  // Dual quaternions (1) out on the limbs, linear blending (0) wherever a vertex also follows the trunk.
  const trunk = new Set(['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'clavicle_r'].map((k) => d.bones.indexOf(k)));
  let mix = new Float32Array(n).map((_, v) => {
    let t = 0; for (let k = 0; k < 4; k++) if (trunk.has(si[v * 4 + k])) t += sw[v * 4 + k];
    const x = Math.min(1, t / 0.3); return LBS ? 0 : 1 - x * x * (3 - 2 * x);
  });
  // Spread the change over a few rings of the mesh, so there is no seam where one method hands over to the other.
  const nb = Array.from({ length: n }, () => new Set());
  for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { nb[idx[t + k]].add(idx[t + (k + 1) % 3]); nb[idx[t + (k + 1) % 3]].add(idx[t + k]); }
  for (let pass = 0; pass < 6; pass++) {
    const next = new Float32Array(n);
    for (let v = 0; v < n; v++) { let s = mix[v]; for (const w of nb[v]) s += mix[w]; next[v] = s / (nb[v].size + 1); }
    mix = next;
  }
  decoded.mix = mix;
  return decoded;
}

// --- colours: one per vertex, plus a small picture of the face laid on from the front ------------------------------
// The bones lit up while a limb is pointed at or held: one number per bone, blended by the skin weights.
export const GLOW = { value: new Array(32).fill(0) };
const paintShader = (face) => (sh) => {
  sh.uniforms.glow = GLOW;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest;\nattribute vec4 bone;\nattribute vec4 share;\nvarying vec3 vRest;\nvarying float vGlow;\nuniform float glow[32];')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
  vRest = rest;
  vGlow = glow[int(bone.x)] * share.x + glow[int(bone.y)] * share.y + glow[int(bone.z)] * share.z + glow[int(bone.w)] * share.w;`);
  const f = (v) => v.toFixed(3);
  if (face) sh.uniforms.facePic = { value: face.map };
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;\nvarying float vGlow;\n${face ? 'uniform sampler2D facePic;' : ''}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
  {
    ${face ? `vec2 fuv = (vRest.xy - vec2(${f(face.box[0])}, ${f(face.box[1])})) / ${f(face.box[2])};
    if (vRest.z > 1.4 && all(greaterThan(fuv, vec2(0.0))) && all(lessThan(fuv, vec2(1.0)))) { vec4 p = texture2D(facePic, fuv); diffuseColor.rgb = mix(diffuseColor.rgb, p.rgb, p.a * clamp((vRest.z - 1.4) / 1.4, 0.0, 1.0)); }` : ''}
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.72, 0.26), clamp(vGlow, 0.0, 1.0) * 0.55);
  }`);
};
/** Colours for the screen: the dressed man in his clothes, the plain one in bare resin grey. */
function paint(d, n) {
  const rgb = bytes(d.color), col = new Float32Array(n * 3), c = new THREE.Color();
  for (let v = 0; v < n; v++) c.setRGB(rgb[v * 3] / 255, rgb[v * 3 + 1] / 255, rgb[v * 3 + 2] / 255, THREE.SRGBColorSpace).toArray(col, v * 3);
  if (!d.face) return { col, face: null };
  const map = new THREE.DataTexture(bytes(d.face.rgba), d.face.size, d.face.size, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
  return { col, face: { map, box: d.face.box } };
}

// --- the body ------------------------------------------------------------------------------------------------------
const Q = () => new THREE.Quaternion();
const RAISE_FROM = THREE.MathUtils.degToRad(60), RAISE_TO = THREE.MathUtils.degToRad(130);
/** The same pose, wherever the whole figure stands (dropping it to the floor does not bend anything). */
function same(a, b) {
  for (let i = 0; i < a.R.length; i++) if (a.R[i] !== b.R[i]) return false;
  const [p, q] = [a.M[0], b.M[0]];
  return a.M.every((m, i) => [12, 13, 14].every((k) => Math.abs(m[k] - p[k] - (b.M[i][k] - q[k])) < 1e-7));
}
/** three's own computeVertexNormals, for an indexed mesh, in plain numbers: this runs on every frame of a drag. */
function normals(g) {
  const { position: { array: P }, normal: at } = g.attributes, N = at.array, idx = g.index.array; N.fill(0);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = P[c] - P[b], uy = P[c + 1] - P[b + 1], uz = P[c + 2] - P[b + 2], vx = P[a] - P[b], vy = P[a + 1] - P[b + 1], vz = P[a + 2] - P[b + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
  }
  for (let i = 0; i < N.length; i += 3) { const x = N[i], y = N[i + 1], z = N[i + 2], l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); N[i] = x * l; N[i + 1] = y * l; N[i + 2] = z * l; }
  at.needsUpdate = true;
}
/** The build that comes with these clothes, if any. */
const frameOf = (ids) => ids.map((id) => GARMENTS[id].frame).find(Boolean);
export class Body {
  /** `wearing`: clothes it is made for, if they bring a build of their own (`frame` of a mode); it does not put them on. */
  constructor(shape = START, wearing = []) {
    this.shape = tidyShape(shape);              // its proportions, see reshape
    this.base = framed(loadBody(), frameOf(tidy(wearing)));      // the body as it was made, or in the build that comes with a costume
    const b = (this.data = reshape(this.base, this.shape));        // the bare body: what poses are worked out on
    this.handed = b;                            // the same with the hands of a costume (hands.js): what is dressed, and what holds props
    this.worn = b; this.wearing = [];           // what is drawn and exported: the same, or dressed (see wear)
    this.names = b.names; this.group = new THREE.Group(); this.bones = {};
    b.names.forEach((n, i) => {
      const bone = new THREE.Bone(); bone.name = n;
      const p = b.parent[i] < 0 ? null : b.names[b.parent[i]];
      bone.position.copy(b.head[n]); if (p) bone.position.sub(b.head[p]);
      (p ? this.bones[p] : this.group).add(bone); this.bones[n] = bone;
    });
    for (const s of 'lr') {
      const t = new THREE.Bone(); t.name = 'uptwist_' + s;
      t.position.copy(b.head['upperarm_' + s]).sub(b.head['clavicle_' + s]); this.bones['clavicle_' + s].add(t); this.bones[t.name] = t;
    }
    this.grips = null;                          // how the hands hold their props: set by holdAll (props.js)
    this.hands = {};                            // the shapes the pose gives to empty hands
    this.skinNames = b.skinNames; this.raised = [0, 0]; this.settled = new WeakMap();
    this.group.updateMatrixWorld(true);
    this.restRoot = b.head.pelvis.toArray();
  }
  /** Give the body other proportions (shape.js). It keeps its clothes, refitted, and the turn of every joint; whatever was worked out on
   *  the old one (a Poser, poses that touch something) has to be made again. `quick`: for while a slider moves. The clothes are only
   *  stretched along, and skin and cloth settle as they did on the body as it was made; call it again without `quick` afterwards. */
  reshape(shape, quick = false) {
    if (sameShape(shape, this.shape) && quick === !!this.quick) return this;
    if (quick && !this.quick) {                 // what the quick way starts from: the body as it was made, dressed and in this pose
      this.reshape({}); this.figure(); const made = this.worn, move = (d) => this.settled.get(d)?.move ?? new Float32Array(d.pos.length); this.quick = { made, bare: move(this.data), dressed: move(made) };
    }
    const { made } = this.quick ?? {}; if (!quick) this.quick = null;
    this.shape = tidyShape(shape); const b = this.build();
    if (!quick) return this.wear(this.wearing);
    this.gloved(); const was = this.worn; this.worn = made === this.base ? b : reshape(made, this.shape, b.soles ?? 0);
    if (this.mesh && this.worn.idx !== was.idx) { this.mesh.geometry.dispose(); this.mesh.geometry = this.geometry(); } return this;
  }
  /** Drive the twist helpers from the upper arms: all of the swing, half of the roll about the arm. */
  derive() {
    for (const s of 'lr') {
      const q = this.bones['upperarm_' + s].quaternion, d0 = this.data.twist[s].dir;
      const swing = Q().setFromUnitVectors(d0, d0.clone().applyQuaternion(q)), roll = swing.clone().invert().multiply(q);
      this.bones['uptwist_' + s].quaternion.copy(swing.multiply(Q().slerp(roll, 0.5)));
      // how far the arm points overhead, in the chest's frame (rest frames are the world's, so it is the local chain)
      const dir = d0.clone().applyQuaternion(q).applyQuaternion(this.bones['clavicle_' + s].quaternion);
      const up = THREE.MathUtils.smoothstep(Math.acos(THREE.MathUtils.clamp(-dir.y, -1, 1)), RAISE_FROM, RAISE_TO);
      this.raised[s === 'l' ? 0 : 1] = up;
    }
  }
  /** The bare body anew, from what it is based on and its shape, and the bones to fit it. */
  build() {
    const b = (this.data = reshape(this.base, this.shape));
    b.names.forEach((n, i) => { if (b.parent[i] >= 0) this.bones[n].position.copy(b.head[n]).sub(b.head[b.names[b.parent[i]]]); });
    for (const s of 'lr') this.bones['uptwist_' + s].position.copy(b.head['upperarm_' + s]).sub(b.head['clavicle_' + s]);
    this.restRoot = b.head.pelvis.toArray(); this.grips = this.room = null; this.update(); return b;
  }
  gloved() { this.handed = without(withHands(this.data, this.wearing.map((id) => GARMENTS[id]).find((g) => g.hands)), this.wearing); }
  /** Put these clothes on (ids from costumes.js, none for the bare body). Poses and the floor stay the bare body's. A costume with a build of its own changes
   *  `data` too: then a Poser has to measure it again, and poses are those of another body. */
  wear(ids) {
    const was = this.worn; this.wearing = tidy(ids); const base = framed(loadBody(), frameOf(this.wearing)); if (base !== this.base) { this.base = base; this.build(); } this.gloved(); this.worn = dress(this.handed, this.wearing); this.moved = this.stale = true;
    if (this.mesh && this.worn !== was) { this.mesh.geometry.dispose(); this.mesh.geometry = this.geometry(); }
    return this;
  }
  /** What is drawn: the worn mesh with a corner of its own for every colour that meets there, so colours stop sharply at a hem.
   *  `from`: which point of the smooth mesh (smooth.js) each drawn one is. */
  geometry() {
    const b = this.worn, fine = smootherOf(b), tint = colours(b), g = new THREE.BufferGeometry(), clay = this.paint.col, idx = new Uint32Array(fine.idx.length), from = [], col = [], at = new Map(), c = new THREE.Color();
    for (let i = 0; i < idx.length; i++) {
      const v = fine.idx[i], t = fine.of((i / 3) | 0), own = tint?.[t] ?? ''; let set = at.get(own); if (!set) { if (own) c.set(own); at.set(own, set = { rgb: own && c.toArray(), of: new Int32Array(fine.count).fill(-1) }); }      // each colour's own corners
      if (set.of[v] < 0) { set.of[v] = from.push(v) - 1; const w = b.idx[t * 3], o = w * 3 < clay.length ? w * 3 : 0; if (own) col.push(...set.rgb); else col.push(clay[o], clay[o + 1], clay[o + 2]); }
      idx[i] = set.of[v];
    }
    const rest = fine.put(b.pos), { si, sw } = fine.bones(b.si, b.sw);
    const pick = (a, n) => { const out = new Float32Array(from.length * n); from.forEach((v, i) => { for (let k = 0; k < n; k++) out[i * n + k] = a[v * n + k]; }); return new THREE.BufferAttribute(out, n); };
    g.setIndex(new THREE.BufferAttribute(from.length < 65535 ? Uint16Array.from(idx) : idx, 1));
    g.setAttribute('position', pick(rest, 3).setUsage(THREE.DynamicDrawUsage));             // where the skin is now: see draw
    g.setAttribute('rest', pick(rest, 3)); g.setAttribute('bone', pick(si, 4)); g.setAttribute('share', pick(sw, 4));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(from.length * 3), 3).setUsage(THREE.DynamicDrawUsage)); normals(g);
    this.from = Uint32Array.from(from); return g;
  }
  /** A three.js mesh of the whole body, painted for the screen. It follows the bones by itself. */
  makeMesh() {
    const { face } = (this.paint = paint(DATA, this.data.count)), g = this.geometry();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, flatShading: !!DATA.flat });
    mat.onBeforeCompile = paintShader(face);
    const mesh = (this.mesh = new THREE.Mesh(g, mat));
    this.set(this.rest());
    mesh.updateMatrixWorld = (force) => { THREE.Mesh.prototype.updateMatrixWorld.call(mesh, force); this.draw(); };      // just before every drawing
    mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  }
  rest() { return { root: [...this.restRoot], q: Object.fromEntries(this.names.map((n) => [n, [0, 0, 0, 1]])) }; }
  set(pose) {
    this.bones.pelvis.position.fromArray(pose.root); this.hands = { ...pose.hands };
    for (const n of this.names) this.bones[n].quaternion.fromArray(pose.q[n] ?? [0, 0, 0, 1]);
    this.update();
    return this;
  }
  get() { return { root: this.bones.pelvis.position.toArray(), q: Object.fromEntries(this.names.map((n) => [n, this.bones[n].quaternion.toArray()])), ...(this.hands.l || this.hands.r ? { hands: { ...this.hands } } : {}) }; }
  /** World position of a bone's joint, or of a point given in the bone's (rest-aligned) frame relative to the joint. */
  at(name, local) { return (local ? local.clone() : new THREE.Vector3()).applyMatrix4(this.bones[name].matrixWorld); }
  /** World position of a rest-pose point carried by a bone. */
  carry(name, restPoint) { return this.at(name, restPoint.clone().sub(this.data.head[name])); }
  turn(name) { return this.bones[name].getWorldQuaternion(Q()); }
  aim(name, world) {
    const b = this.bones[name];
    b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(world)).normalize();
    if (name.startsWith('upperarm')) this.derive();
    (name.startsWith('upperarm') ? b.parent : b).updateMatrixWorld(true); this.moved = this.stale = true;
  }
  update() { this.derive(); this.group.updateMatrixWorld(true); this.moved = this.stale = true; }
  /** After a move: let the clothes give way under the hands. */
  settle() {
    if (!this.moved || this.worn === this.data || this.quick) return;
    pressCloth(this.data, this.worn, this.skin(), () => this.lay(this.worn), (bone, p) => this.carry(bone, p)); this.moved = false;
  }
  /** Bring the mesh on screen up to date with the bones. `shown`: the figure as it was last drawn. */
  draw() {
    if (!this.stale) return;
    const g = this.mesh.geometry, to = g.attributes.position.array, P = this.fitted(() => { this.settle(); return this.held(); }), S = this.surface(P).pos, { from } = this; this.stale = false; this.shown = P;
    for (let i = 0; i < from.length; i++) { const v = from[i] * 3, o = i * 3; to[o] = S[v]; to[o + 1] = S[v + 1]; to[o + 2] = S[v + 2]; }
    g.attributes.position.needsUpdate = true; normals(g);
  }

  /** The posed skin: skinned, settled (bend.js), cloth pressed flat on the floor. Returns posed positions,
   *  of the bare body, its hands in the shapes of the pose, or, with `skin(body.worn)`, of the dressed one, its hands at rest. */
  skin(data = this.data, out) {
    this.update();
    if (data === this.data) return shapeHands(data, this.hands, this.lay(data, out), this);
    if (data !== this.worn) return this.lay(data, out);
    return this.fitted(() => { this.settle(); return this.lay(data, out); });
  }
  /** The figure as it is drawn and exported: posed, dressed, and its hands closed round the props that holdAll last gave them. Poses are
   *  worked out on `skin()`, whose hands hold nothing. */
  figure() { this.update(); return this.fitted(() => { this.settle(); return this.held(); }); }
  held() { const { worn } = this, P = grasp(this, worn, this.lay(worn)); if (worn.tips) for (let i = 1; i < P.length; i += 3) if (P[i] < 0) P[i] = 0; return P; }      // a plush hand on the floor is pressed flat, like cloth
  /** The figure as it is seen and printed: its facets made into smooth surfaces (smooth.js), { pos, idx, of }: `of(t)` is the facet that triangle t came from. `P`: the points of the worn mesh, from figure() or skin(body.worn).
   *  Nothing bulges through the floor that did not go through it. */
  surface(P = this.figure(), d = this.worn) {
    const s = smootherOf(d), pos = s.put(P); let low = 0; for (let i = 1; i < P.length; i += 3) if (P[i] < low) low = P[i];
    for (let i = 1; i < pos.length; i += 3) if (pos[i] < low) pos[i] = low; return { pos, idx: s.idx, of: s.of };
  }
  /** Run `fn` with the bones where the dressed figure is drawn: moved over for a helmet or knee pads (fit.js), if it wears any.
   *  Props and anything else that touches the dressed figure belong in here. The pose is as it was afterwards. */
  fitted(fn) {
    if (this.fitting || this.worn === this.data || this.quick) return fn();
    const at = [...this.bones.pelvis.position.toArray(), ...this.names.flatMap((n) => this.bones[n].quaternion.toArray())], { moved, stale } = this;
    const put = (root, q) => { this.bones.pelvis.position.fromArray(root); this.names.forEach((n, i) => this.bones[n].quaternion.fromArray(q(n, i))); this.derive(); this.group.updateMatrixWorld(true); };
    const back = () => put(at.slice(0, 3), (n, i) => at.slice(3 + i * 4, 7 + i * 4));
    if (this.room?.worn !== this.worn || at.some((x, i) => x !== this.room.at[i])) {
      this.room = { worn: this.worn, at, to: makeRoom(this) ? this.get() : null }; back(); Object.assign(this, { moved, stale });
    }
    const { to } = this.room; if (!to) return fn();
    put(to.root, (n) => to.q[n]); this.fitting = true;
    try { return fn(); } finally { this.fitting = false; back(); }
  }
  lay(data, out = new Float32Array(data.pos.length)) {
    const at = this.frames(), { cloth, press, count } = data;
    if (LBS) this.blend(data, at, press, out);
    else if (this.quick) { const move = data === this.data ? this.quick.bare : this.quick.dressed; this.blend(data, at, press, out); for (let i = 0; i < out.length; i++) out[i] += move[i]; }
    else {
      // how the skin settles is worked out once per pose, on cloth no hand has pressed yet
      let s = this.settled.get(data);
      if (!s || !same(s, at)) this.settled.set(data, s = { ...at, ...this.settleSkin(data, at) });
      const moved = s.M[0].some((x, i) => x !== at.M[0][i]), P = moved || press?.some((x) => x > 0) ? this.blend(data, at, press) : s.skinned;
      for (let i = 0; i < out.length; i++) out[i] = P[i] + s.move[i];
    }
    if (cloth && !this.quick) curlToes(this, data, out);
    if (cloth) for (let v = 0; v < count; v++) if (cloth[v] && out[v * 3 + 1] < 0) out[v * 3 + 1] = 0;      // cloth someone sits or kneels on is pressed flat on the floor
    return out;
  }
  /** The skinned shape, and how far each point moves from there as the skin settles. Clothes first go where the skin under them goes. */
  settleSkin(data, at) {
    const skinned = this.blend(data, at); if (data === this.data) return { skinned, move: easeArms(data, skinned, unfold(data, skinned, at.R), this.raised) };
    this.lay(this.data); const move = follow(this.data, data, this.settled.get(this.data).move);
    const more = unfold(data, skinned.map((x, i) => x + move[i]), at.R); for (let i = 0; i < move.length; i++) move[i] += more[i];
    return { skinned, move };
  }
  /** Every bone's move from rest: matrices M, and dual quaternions as turns R and duals D. */
  frames() {
    const nB = this.skinNames.length, R = new Float64Array(nB * 4), D = new Float64Array(nB * 4), M = [], q = Q(), t = new THREE.Vector3(), s = new THREE.Vector3();
    this.skinNames.forEach((n, i) => {
      // bind inverse is a pure translation by -head, since every rest frame is the world frame
      const m = new THREE.Matrix4().copy(this.bones[n].matrixWorld).multiply(new THREE.Matrix4().makeTranslation(this.data.head[n].clone().negate()));
      M.push(m.elements); m.decompose(t, q, s);
      R.set([q.x, q.y, q.z, q.w], i * 4);
      // dual part 0.5 * (t, 0) * r
      D.set([0.5 * (q.w * t.x + t.y * q.z - t.z * q.y), 0.5 * (q.w * t.y + t.z * q.x - t.x * q.z), 0.5 * (q.w * t.z + t.x * q.y - t.y * q.x), -0.5 * (t.x * q.x + t.y * q.y + t.z * q.z)], i * 4);
    });
    return { R, D, M };
  }
  /** Skinning: each point follows its bones. */
  blend({ pos: rest, corr, si, sw, count, sink, mix }, { R, D, M }, press, out = new Float32Array(rest.length)) {
    const [rl, rr] = this.raised;
    for (let v = 0; v < count; v++) {
      const c = rest[v * 3] > 0 ? rl : rr;
      let x = rest[v * 3] + corr[v * 3] * c, y = rest[v * 3 + 1] + corr[v * 3 + 1] * c, z = rest[v * 3 + 2] + corr[v * 3 + 2] * c; const k = mix[v], p = press?.[v];
      if (p) { x += sink[v * 3] * p; y += sink[v * 3 + 1] * p; z += sink[v * 3 + 2] * p; }
      let X = 0, Y = 0, Z = 0;
      for (let j = 0; j < 4; j++) { const w = sw[v * 4 + j]; if (!w) continue; const e = M[si[v * 4 + j]]; X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); }
      if (k > 0) {
        let rx = 0, ry = 0, rz = 0, rw = 0, dx = 0, dy = 0, dz = 0, dw = 0;
        const b0 = si[v * 4] * 4;
        for (let j = 0; j < 4; j++) {
          let w = sw[v * 4 + j]; if (!w) continue;
          const b = si[v * 4 + j] * 4;
          if (R[b0] * R[b] + R[b0 + 1] * R[b + 1] + R[b0 + 2] * R[b + 2] + R[b0 + 3] * R[b + 3] < 0) w = -w;
          rx += w * R[b]; ry += w * R[b + 1]; rz += w * R[b + 2]; rw += w * R[b + 3]; dx += w * D[b]; dy += w * D[b + 1]; dz += w * D[b + 2]; dw += w * D[b + 3];
        }
        const l = Math.sqrt(rx * rx + ry * ry + rz * rz + rw * rw); rx /= l; ry /= l; rz /= l; rw /= l; dx /= l; dy /= l; dz /= l; dw /= l;
        // p + 2 r.xyz x (r.xyz x p + rw p) + 2 (rw d.xyz - dw r.xyz + r.xyz x d.xyz)
        const cx = ry * z - rz * y + rw * x, cy = rz * x - rx * z + rw * y, cz = rx * y - ry * x + rw * z;
        const qx = x + 2 * (ry * cz - rz * cy) + 2 * (rw * dx - dw * rx + ry * dz - rz * dy);
        const qy = y + 2 * (rz * cx - rx * cz) + 2 * (rw * dy - dw * ry + rz * dx - rx * dz);
        const qz = z + 2 * (rx * cy - ry * cx) + 2 * (rw * dz - dw * rz + rx * dy - ry * dx);
        X += (qx - X) * k; Y += (qy - Y) * k; Z += (qz - Z) * k;
      }
      out[v * 3] = X; out[v * 3 + 1] = Y; out[v * 3 + 2] = Z;
    }
    return out;
  }
  /** Lowest point of the posed body, clothes left out: of what there is of it, if limbs are gone, with their stumps. */
  lowest() {
    const p = this.skin(), { lost, gone } = this.handed; let lo = Infinity; for (let i = 1, v = 0; i < p.length; i += 3, v++) if (p[i] < lo && !gone?.[v]) lo = p[i];
    for (const { bone, solids } of Object.values(lost ?? {})) { const e = this.bones[bone].matrixWorld.elements, { x, y, z } = this.data.head[bone]; for (const { pts } of solids) for (const q of pts) lo = Math.min(lo, e[1] * (q[0] - x) + e[5] * (q[1] - y) + e[9] * (q[2] - z) + e[13]); }
    return lo;
  }
}
