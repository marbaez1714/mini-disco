// Tiny solid-modelling kit. Every function returns a closed, outward-facing,
// welded mesh {pos:[x,y,z,...], idx:[a,b,c,...]} so any part can be unioned for printing.
import * as THREE from 'three';
import { ConvexHull } from 'three/examples/jsm/math/ConvexHull.js';

const TAU = Math.PI * 2;

export function volume({ pos, idx }) {
  let v = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    v += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1])
       - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c])
       + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  return v / 6;
}

function outward(g) {
  if (volume(g) < 0) for (let i = 0; i < g.idx.length; i += 3) [g.idx[i + 1], g.idx[i + 2]] = [g.idx[i + 2], g.idx[i + 1]];
  return g;
}

/** A ring of n points round the y axis. `turn` is in steps, so .5 puts a flat face forward. */
export function ring(y, rx, rz = rx, { n = 6, x = 0, z = 0, turn = 0.5, tilt = 0 } = {}) {
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + turn) / n) * TAU, px = Math.sin(a) * rx, pz = Math.cos(a) * rz;
    return [x + px, y + pz * tilt, z + pz];
  });
}

/** Skin a stack of equal-sized rings and cap both ends. A one-point ring is a tip. */
export function loft(rings) {
  const pos = [], idx = [], start = [];
  for (const r of rings) { start.push(pos.length / 3); for (const p of r) pos.push(...p); }
  for (let k = 0; k < rings.length - 1; k++) {
    const A = rings[k], B = rings[k + 1], a0 = start[k], b0 = start[k + 1], n = Math.max(A.length, B.length);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (A.length === 1) idx.push(a0, b0 + j, b0 + i);
      else if (B.length === 1) idx.push(a0 + i, a0 + j, b0);
      else idx.push(a0 + i, a0 + j, b0 + i, a0 + j, b0 + j, b0 + i);
    }
  }
  const cap = (k, flip) => {
    const r = rings[k], n = r.length;
    if (n < 3) return;
    const c = pos.length / 3;
    pos.push(...[0, 1, 2].map((d) => r.reduce((s, p) => s + p[d], 0) / n));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (flip) idx.push(c, start[k] + j, start[k] + i); else idx.push(c, start[k] + i, start[k] + j);
    }
  };
  cap(0, true); cap(rings.length - 1, false);
  return outward({ pos, idx });
}

/** Shorthand: stack([y, rx, rz?, opts?], ...) */
export const stack = (n, ...rows) => loft(rows.map(([y, rx, rz, o]) => (rx === 0 ? [[o?.x ?? 0, y, o?.z ?? 0]] : ring(y, rx, rz ?? rx, { n, ...o }))));

function weld(bg) {
  const p = bg.attributes.position, map = new Map(), pos = [], idx = [], at = [];
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)], key = v.map((c) => Math.round(c * 1e4)).join();
    if (!map.has(key)) { map.set(key, pos.length / 3); pos.push(...v); }
    at.push(map.get(key));
  }
  const src = bg.index ? bg.index.array : at.keys();
  for (const i of src) idx.push(at[i]);
  const out = [];
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]];
    if (a !== b && b !== c && a !== c) out.push(a, b, c);
  }
  return outward({ pos, idx: out });
}

export const ball = (r = 1, detail = 0) => weld(new THREE.IcosahedronGeometry(r, detail));
export const gem = (r = 1) => weld(new THREE.OctahedronGeometry(r, 0));
export const box = (w, h, d) => weld(new THREE.BoxGeometry(w, h, d));

/** Box with its corners cut, as seen from the front. */
export function slab(w, h, d, cut = 0.25) {
  const x = w / 2, y = h / 2, c = Math.min(w, h) * cut;
  return extrude([[-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c]], d);
}

/** Push a 2D outline (no holes) to a depth centred on z = 0. `zAt` bends it. */
export function extrude(poly, depth, zAt = () => 0) {
  const n = poly.length, pos = [], idx = [];
  const area = THREE.ShapeUtils.area(poly.map(([x, y]) => new THREE.Vector2(x, y)));
  const pts = area < 0 ? [...poly].reverse() : poly;
  for (const s of [-1, 1]) for (const [x, y] of pts) pos.push(x, y, zAt(x, y) + (s * depth) / 2);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts.map(([x, y]) => new THREE.Vector2(x, y)), [])) {
    idx.push(a, c, b, a + n, b + n, c + n);
  }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, j, i + n, j, j + n, i + n); }
  return outward({ pos, idx });
}

/** Closed hoop in the xz plane. */
export function hoop(R, r, n = 10, sides = 5, squash = 1) {
  const pos = [], idx = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < sides; k++) {
    const a = ((i + 0.5) / n) * TAU, b = (k / sides) * TAU, q = R + Math.cos(b) * r;
    pos.push(Math.sin(a) * q, Math.sin(b) * r * squash, Math.cos(a) * q);
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < sides; k++) {
    const a = i * sides + k, b = i * sides + ((k + 1) % sides), c = ((i + 1) % n) * sides + k, d = ((i + 1) % n) * sides + ((k + 1) % sides);
    idx.push(a, c, b, b, c, d);
  }
  return outward({ pos, idx });
}

/** Round bar through a list of points. */
export function tube(points, radii, n = 6) {
  const P = points.map((p) => new THREE.Vector3(...p)), R = [].concat(radii);
  let side = new THREE.Vector3(1, 0, 0);
  return loft(P.map((p, i) => {
    const t = new THREE.Vector3().subVectors(P[Math.min(i + 1, P.length - 1)], P[Math.max(i - 1, 0)]).normalize();
    if (Math.abs(side.dot(t)) > 0.95) side = new THREE.Vector3(0, 0, 1);
    side = side.clone().addScaledVector(t, -side.dot(t)).normalize();
    const up = new THREE.Vector3().crossVectors(t, side), r = R[Math.min(i, R.length - 1)];
    if (r === 0) return [p.toArray()];
    return Array.from({ length: n }, (_, k) => {
      const a = (k / n) * TAU;
      return p.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).toArray();
    });
  }));
}

/** Move a part: at = position, rot = degrees, size = number or [x,y,z]. Mirrored sizes stay outward-facing. */
export function put(g, at = [0, 0, 0], rot = [0, 0, 0], size = 1) {
  const s = Array.isArray(size) ? size : [size, size, size];
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot.map(THREE.MathUtils.degToRad))),
    new THREE.Vector3(...s),
  );
  return bake(g, m);
}

export function bake(g, m) {
  const pos = new Array(g.pos.length), v = new THREE.Vector3();
  for (let i = 0; i < g.pos.length; i += 3) {
    v.fromArray(g.pos, i).applyMatrix4(m);
    pos[i] = v.x; pos[i + 1] = v.y; pos[i + 2] = v.z;
  }
  return outward({ pos, idx: [...g.idx] });
}

export const mirror = (g) => put(g, [0, 0, 0], [0, 0, 0], [-1, 1, 1]);

/** Faceted three.js geometry for the screen. */
export function toBuffer(g) {
  const p = new Float32Array(g.idx.length * 3);
  g.idx.forEach((v, i) => { p[i * 3] = g.pos[v * 3]; p[i * 3 + 1] = g.pos[v * 3 + 1]; p[i * 3 + 2] = g.pos[v * 3 + 2]; });
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.BufferAttribute(p, 3));
  b.computeVertexNormals();
  return b;
}

/** Tightest convex skin round a cloud of points [x,y,z,...]. */
export function shrinkWrap(flat) {
  const pts = [];
  for (let i = 0; i < flat.length; i += 3) pts.push(new THREE.Vector3(flat[i], flat[i + 1], flat[i + 2]));
  const pos = [], idx = [], at = new Map();
  for (const face of new ConvexHull().setFromPoints(pts).faces) {
    const loop = []; let e = face.edge;
    do { const p = e.head().point; if (!at.has(p)) { at.set(p, pos.length / 3); pos.push(p.x, p.y, p.z); } loop.push(at.get(p)); e = e.next; } while (e !== face.edge);
    for (let k = 1; k < loop.length - 1; k++) idx.push(loop[0], loop[k], loop[k + 1]);
  }
  return outward({ pos, idx });
}
