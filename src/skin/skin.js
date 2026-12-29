// The skinned body at run time: one continuous mesh whose vertices follow up to four bones each.
// Display: skinnedMesh(rig) gives a THREE.SkinnedMesh on the rig's own bones (plus a few helpers).
// Export:  bodySolids(rig) skins the same vertices on the CPU (same maths as the GPU) and rebuilds
//          them as one clean, watertight solid that solid.js buildStl can union, cut and mount.
import * as THREE from 'three';
import { bindMatrices, skinBones, SKIN_BONES } from './bones.js';
import { solidify } from './mesh.js';
import DATA from './body-data.js';
export { BIND, HELPERS, SKIN_BONES, skinBones, bindMatrices } from './bones.js';

// --- the baked body ------------------------------------------------------------------------------------
const bytes = (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
let cached;
/** Decode the baked mesh: bind positions, triangles, and 4 bone indices + weights per vertex. */
export function loadBody(data = DATA) {
  if (cached && data === DATA) return cached;
  const q = new Uint16Array(bytes(data.pos).buffer), n = q.length / 3, pos = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) pos[i] = data.box[i % 3] + (q[i] / 65535) * data.box[3 + (i % 3)];
  const raw = bytes(data.idx), idx = data.wide ? new Uint32Array(raw.buffer) : Uint32Array.from(new Uint16Array(raw.buffer));
  const map = data.bones.map((b) => SKIN_BONES.indexOf(b)), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), b = bytes(data.skin);
  for (let v = 0; v < n; v++) {
    let sum = 0; for (let k = 0; k < 4; k++) sum += b[n * 4 + v * 4 + k];
    for (let k = 0; k < 4; k++) { si[v * 4 + k] = map[b[v * 4 + k]]; sw[v * 4 + k] = b[n * 4 + v * 4 + k] / (sum || 1); }
  }
  const body = { pos, idx, si, sw, count: n };
  if (data === DATA) cached = body;
  return body;
}

/** A THREE.SkinnedMesh of the body, bound to `rig`'s bones; posing the rig poses the mesh. */
export function skinnedMesh(rig, material = new THREE.MeshStandardMaterial({ color: '#d8c3a8', roughness: 0.7 }), body = loadBody()) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(body.pos, 3));
  g.setIndex(new THREE.BufferAttribute(body.idx, 1));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(body.si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(body.sw, 4));
  g.computeVertexNormals();
  const mesh = new THREE.SkinnedMesh(g, material), bones = skinBones(rig);
  mesh.bind(new THREE.Skeleton(bones, bindMatrices().map((m) => m.clone())), new THREE.Matrix4());
  mesh.frustumCulled = false; // its bounds move with the pose
  return mesh;
}

/** CPU skinning, the same sum the vertex shader does: p' = sum w_i (boneWorld_i * boneInverse_i) p. */
export function skinPositions(rig, body = loadBody(), out = new Float32Array(body.pos.length)) {
  const bones = skinBones(rig), inv = bindMatrices();
  rig.group.updateMatrixWorld(true);
  const M = bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, inv[i]).elements);
  const { pos, si, sw } = body;
  for (let v = 0, n = pos.length / 3; v < n; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    let X = 0, Y = 0, Z = 0;
    for (let k = 0; k < 4; k++) {
      const w = sw[v * 4 + k]; if (!w) continue;
      const e = M[si[v * 4 + k]];
      X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]);
    }
    out[v * 3] = X; out[v * 3 + 1] = Y; out[v * 3 + 2] = Z;
  }
  return out;
}

/** Lowest point of the posed body (to stand it on the floor). */
export function bodyLowest(rig, body = loadBody()) { const p = skinPositions(rig, body); let low = Infinity; for (let i = 1; i < p.length; i += 3) low = Math.min(low, p[i]); return low; }

/**
 * The posed body as solids for solid.js buildStl: one closed, non-overlapping piece, whatever the pose.
 * Folds at deep bends and limbs pressed into each other are merged by solidify. `h` is the rebuild grid.
 */
export function bodySolids(rig, { body = loadBody(), h = 0.3 } = {}) {
  const posed = { pos: skinPositions(rig, body), idx: body.idx }, s = solidify(posed, h);
  return [{ pos: s.pos, idx: s.idx, bone: 'hips', type: 'body', pockets: s.pockets, fixed: s.fixed }];
}
