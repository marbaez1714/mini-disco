// "Lived-in": a natural build with some weight to it, clothes that hang and bunch. Jacket worn open over a tee,
// sleeves pushed up, baggy trousers stacked over work boots, a flat cap. Fine folds, seams and straps; a tired slouch.
import * as THREE from 'three';
import { ball, bake, box, extrude, loft, mirror, put, tube } from '../src/geo.js';
import { HIP_Y, SKELETON } from '../src/rig.js';

// ---- sculpting kit (shared by the fresh-* samples) ------------------------------------------
// Everything is modelled in rest-pose world space (standing, soles on y = 0, facing +z, own left +x),
// then moved into its bone's space. At rest every bone is unrotated, so that is just a shift.
const TAU = Math.PI * 2, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const AT = {};
for (const [n, [par, at]] of Object.entries(SKELETON)) AT[n] = par ? AT[par].map((v, i) => v + at[i]) : [0, HIP_Y, 0];
const parts = [], clear = [];
const local = (g, bone) => put(g, AT[bone].map((v) => -v));
/** One solid on one bone. */
const add = (bone, color, g, more = {}) => { parts.push({ bone, color, geo: local(g, bone), ...more }); return g; };
/** A left-side solid on a limb bone, and its mirror on the right. */
const pair = (base, color, g, more = {}) => { const l = local(g, base + 'L'); parts.push({ bone: base + 'L', color, geo: l, ...more }, { bone: base + 'R', color, geo: mirror(l), ...more }); return g; };
/** A left-side solid on a middle bone, and its mirror. */
const both = (bone, color, g, more = {}) => { add(bone, color, g, more); add(bone, color, mirror(g), more); return g; };
/** Keep-out capsule for the rig, given in world rest space. */
const keep = (bone, a, b, r) => clear.push([bone, a.map((v, i) => v - AT[bone][i]), b.map((v, i) => v - AT[bone][i]), r]);

/** A cross-section: superellipse of half-width w (x) and half-depth d (front) / back, at height t along the axis.
 *  p = 2 is an ellipse, higher is boxier. axis 'z' lays it in the xy plane (d = up, back = down). */
function sec(t, w, d, o = {}) {
  const { x = 0, y = 0, z = 0, p = 2, n = 16, back = d, axis = 'y', tilt = 0, lean = 0, phase = 0, px = p } = o;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + phase) / n) * TAU, c = Math.sin(a), s = Math.cos(a);
    const u = Math.sign(c) * Math.abs(c) ** (2 / px) * w, v = Math.sign(s) * Math.abs(s) ** (2 / p) * (s >= 0 ? d : back);
    const along = t + v * tilt + u * lean;
    out.push(axis === 'y' ? [x + u, along, z + v] : [x + u, y + v, along]);
  }
  return out;
}

/** Loft a list of sections [t, w, d, opts], with optional rounded ends: start / end = dome length. */
function shape(rows, o = {}) {
  const { n = 16, axis = 'y', steps = 3 } = o;
  let R = rows.map(([t, w, d = w, r = {}]) => ({ t, w, d, ...r }));
  const dome = (r, dir, h, st) => Array.from({ length: st }, (_, k) => {
    const a = (((k + 1) / st) * Math.PI) / 2, c = Math.cos(a);
    return { ...r, t: r.t + dir * h * Math.sin(a), w: r.w * c, d: r.d * c, back: (r.back ?? r.d) * c, tip: k + 1 === st };
  });
  if (o.start) R = [...dome(R[0], Math.sign(R[0].t - R[1].t), o.start, o.startSteps ?? steps).reverse(), ...R];
  if (o.end) { const L = R.at(-1); R = [...R, ...dome(L, Math.sign(L.t - R.at(-2).t), o.end, o.endSteps ?? steps)]; }
  return loft(R.map((r) => (r.tip ? [axis === 'y' ? [r.x ?? 0, r.t, r.z ?? 0] : [r.x ?? 0, r.y ?? 0, r.t]] : sec(r.t, r.w, r.d, { n, axis, ...r }))));
}

/** Ellipsoid blob. */
const blob = (at, size, rot = [0, 0, 0], detail = 1) => put(ball(1, detail), at, rot, size);

/** Flat plate: an outline in (x, z) pushed up by `thick` from height y. */
const plate = (poly, y, thick) => put(extrude(poly, thick), [0, y + thick / 2, 0], [90, 0, 0]);

/** Nearest (or farthest) hit of a ray on a set of solids: {p, n}. */
function cast(meshes, o, d, far = false) {
  let best = null;
  const e1 = V3(), e2 = V3(), h = V3(), s = V3(), q = V3(), A = V3(), B = V3(), C = V3();
  for (const m of meshes) for (let i = 0; i < m.idx.length; i += 3) {
    A.fromArray(m.pos, m.idx[i] * 3); B.fromArray(m.pos, m.idx[i + 1] * 3); C.fromArray(m.pos, m.idx[i + 2] * 3);
    e1.subVectors(B, A); e2.subVectors(C, A); h.crossVectors(d, e2);
    const a = e1.dot(h); if (Math.abs(a) < 1e-9) continue;
    const f = 1 / a; s.subVectors(o, A); const u = f * s.dot(h); if (u < 0 || u > 1) continue;
    q.crossVectors(s, e1); const v = f * d.dot(q); if (v < 0 || u + v > 1) continue;
    const t = f * e2.dot(q);
    if (t > 1e-6 && (!best || (far ? t > best.t : t < best.t))) best = { t, n: V3().crossVectors(e1, e2).normalize() };
  }
  return best && { p: o.clone().addScaledVector(d, best.t), n: best.n };
}
/** Where a ray from far out along -dir first meets the surface. */
const hitFrom = (meshes, at, dir) => cast(meshes, V3(...at).addScaledVector(V3(...dir).normalize(), 60), V3(...dir).normalize().negate());

/** Put a detail built facing +z (its base on z = 0) onto a surface hit, sunk by `sink`. */
function stick(g, hit, { up = [0, 1, 0], sink = 0, spin = 0 } = {}) {
  const z = hit.n.clone().normalize(), y = V3(...up); y.addScaledVector(z, -y.dot(z)).normalize();
  if (spin) y.applyAxisAngle(z, (spin * Math.PI) / 180);
  const x = V3().crossVectors(y, z), p = hit.p.clone().addScaledVector(z, -sink);
  return bake(g, new THREE.Matrix4().makeBasis(x, y, z).setPosition(p));
}

/** A strap lying on a surface: path = [{p, n}], cross-section w wide, standing `out` proud and sunk `inn`. */
function band(path, { w = 3, out = 1.3, inn = 1.2, bevel = 0.35 } = {}) {
  const rings = path.map((k, i) => {
    const t = path[Math.min(i + 1, path.length - 1)].p.clone().sub(path[Math.max(i - 1, 0)].p).normalize();
    const n = k.n.clone().normalize(), s = V3().crossVectors(t, n).normalize(), hw = w / 2, b = Math.min(bevel, hw * 0.4);
    const P = (a, c) => k.p.clone().addScaledVector(s, a).addScaledVector(n, c).toArray();
    return [P(hw, out - b), P(hw - b, out), P(-hw + b, out), P(-hw, out - b), P(-hw, -inn), P(hw, -inn)];
  });
  return loft(rings);
}
/** Smooth the normals (and a little of the points) along a path. */
function soften(path, k = 2) {
  return path.map((_, i) => {
    const n = V3(), p = V3(); let c = 0;
    for (let j = Math.max(0, i - k); j <= Math.min(path.length - 1, i + k); j++) { n.add(path[j].n); p.add(path[j].p); c++; }
    return { p: path[i].p.clone().lerp(p.divideScalar(c), 0.5), n: n.normalize() };
  });
}
/** Cut a path into runs by which bone each point belongs to, and put each run on its bone. */
function bandOnBones(path, boneOf, color, opts) {
  let run = [], cur = null;
  const flush = () => { if (run.length > 1) add(cur, color, band(run, opts)); };
  for (const k of path) {
    const b = boneOf(k.p);
    if (b !== cur && run.length) { run.push(k); flush(); run = [run.at(-2), k]; }
    else run.push(k);
    cur = b;
  }
  flush();
}
/** Points on the outside of `meshes` around a loop: rays from c in the plane spanned by a and b, angles in degrees. */
function loopOn(meshes, c, a, b, from, to, step = 6) {
  const out = [];
  for (let t = from; t <= to + 1e-9; t += step) {
    const r = (t * Math.PI) / 180, d = a.clone().multiplyScalar(Math.cos(r)).addScaledVector(b, Math.sin(r)).normalize();
    const h = cast(meshes, c, d, true); if (h) out.push(h);
  }
  return out;
}
// ---------------------------------------------------------------------------------------------
/** Scale about a point. */
const grow = (g, at, s) => put(put(g, at.map((v) => -v)), at, [0, 0, 0], s);
/** A box-ish pad facing +z, base sunk `inn`, standing `out` proud: w x h, corners rounded by p. */
const pad = (w, h, out, inn = 1, p = 4, n = 12) => shape([[-inn, w / 2, h / 2, { p }], [out, w / 2, h / 2, { p }]], { axis: 'z', n });
/** An outline (x, y) laid on the front of `meshes`: its face follows the surface `out` proud, its back sinks `inn`.
 *  Built as a ring with a fan to the middle (the outline must be star-shaped round its centre). */
function onFront(poly, meshes, out = 1.3, inn = 1.6, sub = 2) {
  const pts = [];
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; for (let k = 0; k < sub; k++) pts.push([p[0] + ((q[0] - p[0]) * k) / sub, p[1] + ((q[1] - p[1]) * k) / sub]); });
  const zOf = (x, y) => hitFrom(meshes, [x, y, 0], [0, 0, 1])?.p.z ?? 0, zs = pts.map(([x, y]) => zOf(x, y));
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return loft([pts.map(([x, y], i) => [x, y, zs[i] - inn]), pts.map(([x, y], i) => [x, y, zs[i] + out]), [[cx, cy, zOf(cx, cy) + out]]]);
}

/** A realistic head on the head bone: skull with nose, brow, cheeks, lips, ears and eye flecks placed on its surface.
 *  cy = chin height, h = chin to crown, w/d/back = half-width, front and back depth. Returns the skull (world space). */
function face(o = {}) {
  const { cy = 84, h = 12.2, w = 4.5, d = 4.6, back = 5.5, z = 0, jaw = 1, chin = 3.4, nose = 1, brow = 0.5, ear = 1, lip = 1, skin = 'skin', n = 24, eyeY = 0.43, extra } = o;
  const Y = (f) => cy + f * h;
  const R = [[0, 0.42 * jaw, 0.40, 0.27, chin], [0.1, 0.74 * jaw, 0.64, 0.47, chin * 0.55], [0.23, 0.9 * (0.8 + 0.2 * jaw), 0.88, 0.76, chin * 0.25],
    [0.38, 0.97, 0.98, 0.95, 0.1], [0.55, 1, 1, 1, 0], [0.73, 0.97, 0.91, 0.98, -0.1], [0.9, 0.79, 0.69, 0.8, -0.2]];
  const skull = add('head', skin, shape(R.map(([f, a, b, c, dz]) => [Y(f), w * a, d * b, { back: back * c, z: z + dz, p: f < 0.2 ? 2.35 : 2.1 }]), { n, start: 0.5, end: h * 0.11 }));
  const at = (x, f, dir = [0, 0, 1], zz = 0) => hitFrom([skull], [x, Y(f), zz], dir);
  // Nose: bridge, tip and wings.
  const zb = at(0, 0.5).p.z, zm = at(0, 0.36).p.z, zt = at(0, 0.28).p.z;
  add('head', skin, shape([[Y(0.53), 0.48 * nose, 0.3, { z: zb - 0.15 }], [Y(0.4), 0.58 * nose, 0.62 * nose, { z: zm + 0.1 }], [Y(0.3), 0.78 * nose, 0.9 * nose, { z: zt + 0.55 * nose }]], { n: 12, end: 0.55 * nose }));
  both('head', skin, blob([0.72 * nose, Y(0.285), zt + 0.25 * nose], [0.55 * nose, 0.45 * nose, 0.62 * nose]));
  // Brow ridge, cheekbones, lips, chin.
  const bp = [-0.86, -0.5, -0.16, 0.16, 0.5, 0.86].map((u) => { const k = at(u * w, 0.53); return k.p.clone().addScaledVector(k.n, -0.1).toArray(); });
  add('head', skin, tube(bp, [brow * 0.6, brow, brow * 0.8, brow * 0.8, brow, brow * 0.6], 8));
  for (const s of [1, -1]) {
    const e = at(s * 0.37 * w, eyeY); add('head', 'ink', stick(blob([0, 0, 0], [0.62, 0.34, 0.5], [0, 0, s * -6]), e, { sink: 0.3 }), { eye: true });
    const ea = hitFrom([skull], [s * w, Y(0.43), -0.25 * back + z], [s, 0, 0]);
    add('head', skin, put(blob([0, 0, 0], [0.6 * ear, 1.6 * ear, 1.05 * ear]), ea.p.clone().add(V3(s * 0.15, 0, -0.1)).toArray(), [0, s * -18, s * 6]));
  }
  if (lip) {
    const u = at(0, 0.165), l = at(0, 0.11);
    add('head', skin, stick(blob([0, 0, 0], [1.2 * lip, 0.36, 0.55]), u, { sink: 0.25 }));
    add('head', skin, stick(blob([0, 0, 0], [1.0 * lip, 0.38, 0.55]), l, { sink: 0.28 }));
  }
  return skull;
}

/** A slim left hand hanging from the wrist at (x, y): palm, four fingers with real gaps, a thumb. s scales it, curl bends the fingers in. */
function hand(o = {}) {
  const { x = 12, y = 45.5, s = 1, curl = 0.9, color = 'skin', spread = 1 } = o;
  pair('hand', color, blob([x, y, 0], [1.5 * s, 1.6 * s, 1.85 * s]));
  pair('hand', color, shape([[y + 0.3, 1.15 * s, 1.75 * s, { x }], [y - 1.6 * s, 1.25 * s, 2.25 * s, { x }], [y - 3.7 * s, 1.2 * s, 2.4 * s, { x: x - 0.1 }]], { n: 14, start: 0.6, end: 0.6 }));
  for (const [zf, L] of [[1.6, 0.88], [0.53, 1.0], [-0.53, 0.96], [-1.58, 0.78]]) {
    const z = zf * s * spread, y1 = y - 3.6 * s, len = 4.9 * s * L;
    pair('hand', color, shape([[y1, 1.1 * s, 0.62 * s, { x: x - 0.1, z }], [y1 - len * 0.5, 1.08 * s, 0.6 * s, { x: x - 0.1 - curl * 0.35, z: z * 1.02 }], [y1 - len, 0.98 * s, 0.55 * s, { x: x - 0.1 - curl, z: z * 1.03 }]], { n: 10, end: 0.55 * s }));
  }
  pair('hand', color, tube([[x - 0.2, y - 0.9 * s, 1.3 * s], [x - 0.6, y - 2.7 * s, 2.45 * s], [x - 1.1, y - 4.2 * s, 2.75 * s]], [1.15 * s, 1.1 * s, 1.05 * s], 10));
  pair('hand', color, blob([x - 1.1, y - 4.2 * s, 2.75 * s], [1.05 * s, 1.05 * s, 1.05 * s]));
}

/** A curved cap bill, hinge at the origin, reaching forward along +z: half-width w, length len, thickness t, bend = droop at the sides. */
function bill(w, len, t, bend = 0.8, m = 9) {
  const rings = [];
  for (const zf of [-0.35, 0, 0.3, 0.55, 0.75, 0.88, 0.96]) {
    const zz = zf * len, hw = zf <= 0 ? w : w * Math.sqrt(1 - zf * zf), r = [];
    const c = (x) => bend * (x / w) ** 2, th = t * (1 - Math.max(0, zf) * 0.12);
    for (let i = 0; i < m; i++) { const x = -hw + (2 * hw * i) / (m - 1); r.push([x, th / 2 - c(x), zz]); }
    for (let i = m - 1; i >= 0; i--) { const x = -hw + (2 * hw * i) / (m - 1); r.push([x, -th / 2 - c(x), zz]); }
    rings.push(r);
  }
  return loft(rings);
}

/** Point on a superellipse at angle a (0 = front): [u, v]. */
const sePt = (a, w, d, back, p = 2) => { const c = Math.sin(a), s = Math.cos(a); return [Math.sign(c) * Math.abs(c) ** (2 / p) * w, Math.sign(s) * Math.abs(s) ** (2 / p) * (s >= 0 ? d : back)]; };
/** An open-fronted garment: each row [y, w, d, {back, gap (half-angle of the front opening, degrees), th (cloth depth), x, z, tilt, p}]
 *  is a C-shaped band round the body; the solid is that band swept down the rows. */
function openShell(rows, m = 18) {
  const rings = rows.map(([y, w, d, o = {}]) => {
    const { back = d, gap = 20, from = gap, to = 360 - gap, th = 1.4, x = 0, z = 0, tilt = 0, p = 2 } = o, g0 = (from * Math.PI) / 180, g1 = (to * Math.PI) / 180, out = [], inn = [];
    for (let i = 0; i < m; i++) {
      const a = g0 + ((g1 - g0) * i) / (m - 1);
      const [u, v] = sePt(a, w, d, back, p), [ui, vi] = sePt(a, w - th, d - th, back - th, p);
      out.push([x + u, y + v * tilt, z + v]); inn.push([x + ui, y + vi * tilt, z + vi]);
    }
    return [...out, ...inn.reverse()];
  });
  const pos = [], idx = [], n = 2 * m;
  for (const r of rings) for (const q of r) pos.push(...q);
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = k * n, b = (k + 1) * n; idx.push(a + i, a + j, b + i, a + j, b + j, b + i); }
  for (const [k, up] of [[0, -1], [rings.length - 1, 1]]) {
    const r = rings[k], tris = THREE.ShapeUtils.triangulateShape(r.map((q) => new THREE.Vector2(q[0], q[2])), []);
    for (const [a, b, c] of tris) {
      const A = V3(...r[a]), B = V3(...r[b]), C = V3(...r[c]), nz = V3().crossVectors(B.clone().sub(A), C.clone().sub(A)).y;
      if (nz * up >= 0) idx.push(k * n + a, k * n + b, k * n + c); else idx.push(k * n + a, k * n + c, k * n + b);
    }
  }
  const g = { pos, idx };
  return volumeOf(g) < 0 ? { pos, idx: idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]]) } : g;
}
function volumeOf({ pos, idx }) {
  let v = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    v += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  return v;
}
/** A soft fold lying on a limb: a path given roughly, resampled, pushed out onto the surface from the limb's axis at (ax, az),
 *  as a low ridge that swells in the middle and fades out at both ends. */
function fold(meshes, pts, ax, az, r = 1.0, sink = 0.5, k = 8) {
  const P = [];
  for (let i = 0; i <= k; i++) { const t = (i / k) * (pts.length - 1), j = Math.min(Math.floor(t), pts.length - 2), f = t - j; P.push(pts[j].map((v, d) => v + (pts[j + 1][d] - v) * f)); }
  const on = P.map(([x, y, z]) => { const dir = V3(x - ax, 0, z - az).normalize(), h = cast(meshes, V3(ax, y, az), dir, true); return h.p.clone().addScaledVector(dir, -sink).toArray(); });
  return tube(on, P.map((_, i) => (i === 0 || i === k ? 0 : r * Math.sin((Math.PI * i) / k) ** 0.5)), 8);
}

/** A laced ankle boot on the left foot (and its mirror): heel counter, instep, a toe box, a sole with a welt, lacing. */
function boot(o = {}) {
  const { x = 5.5, w = 3.35, s = 1, shaft = 3.05, top = 11, sole = 1.1, welt = 0.3, color = 'shoes', soleColor = 'shoes:accent', toeCap = false } = o;
  pair('shin', color, shape([[top, shaft, shaft + 0.15, { x }], [7.5, shaft + 0.1, shaft + 0.3, { x }], [5, shaft + 0.2, shaft + 0.4, { x }]], { n: 16, end: shaft + 0.2 }));
  pair('foot', color, blob([x, 5, 0], [shaft, shaft, shaft + 0.2]));
  const R = [[-4.7, 0.84, 4.9, 3.3, 3.3], [-3.2, 0.95, 5.1, 3.6, 3.6], [-0.6, 0.99, 4.6, 3.2, 3.1], [2.8, 1.0, 3.35, 1.95, 1.95],
    [5.6, 1.02, 2.8, 1.4, 1.4], [8.0, 0.97, 2.65, 1.2, 1.25], [9.6, 0.8, 2.6, 1.05, 1.1]];
  const up = pair('foot', color, shape(R.map(([z, k, y, u, d]) => [z * s, w * k, u, { x, y: sole + (y - 1.75), back: d, p: 2.4 }]), { axis: 'z', n: 16, start: 0.9, end: 1.15 }));
  const out = [];
  for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU, c = Math.cos(a), sn = Math.sin(a), f = c > 0; out.push([x + sn * (w * (f ? 1.0 : 0.84) + welt), (f ? 3.9 * s : -1.0 * s) + c * (f ? 6.95 * s + welt : 4.55 * s + welt)]); }
  pair('foot', soleColor, plate(out, 0, sole));
  // Lacing: a raised tongue down the instep and bars across it.
  const tp = [];
  for (let k = 0; k <= 8; k++) { const zz = (-0.2 + k * 0.62) * s, h = hitFrom([up], [x, 4, zz], [0, 1, 0.25]); if (h) tp.push(h); }
  pair('foot', color, band(soften(tp, 1), { w: 1.9, out: 0.45, inn: 0.8, bevel: 0.15 }));
  for (const k of [2, 4, 6]) if (tp[k]) pair('foot', soleColor, stick(pad(2.3, 0.5, 0.62, 0.5, 3, 8), tp[k], { up: tp[Math.min(k + 1, tp.length - 1)].p.clone().sub(tp[k].p).toArray() }));
  if (toeCap) {
    const cp = [];
    for (let a = -80; a <= 80; a += 10) { const r = (a * Math.PI) / 180, h = hitFrom([up], [x + Math.sin(r) * w * 0.6, 2.0 + sole, 5.6 * s + Math.cos(r) * 1.4], [Math.sin(r), 0.55, Math.cos(r)]); if (h) cp.push(h); }
    pair('foot', color, band(soften(cp, 1), { w: 0.65, out: 0.4, inn: 0.7, bevel: 0.12 }));
  }
  return up;
}
/** Run both ends of a strap path on down to points on a bag (front end first, then the back end). */
function toBag(path, front, back, k = 4) {
  const lead = (end, to) => Array.from({ length: k }, (_, i) => ({ p: end.p.clone().lerp(V3(...to), (i + 1) / k), n: end.n.clone() }));
  return [...lead(path[0], front).reverse(), ...path, ...lead(path.at(-1), back)];
}

const N = 16, AX = -0.6, HZ = 1.6; // HZ: head carried forward

// --- head: weathered, heavier jaw, a moustache ---
const skull = face({ cy: 83.6, h: 12.3, w: 4.6, d: 4.6, back: 5.6, z: HZ, jaw: 1.14, chin: 2.9, nose: 1.2, brow: 0.62, lip: 1.05 });
add('head', 'skin', tube([[0, 76.8, -0.9], [0, 80.2, 0.0], [0, 84.2, 1.3]], [3.2, 3.1, 3.0], 16));
add('head', 'skin', blob([0, 78, -0.6], [3.0, 2.9, 3.0]));
add('head', 'hair', stick(shape([[-0.4, 1.95, 0.42, { p: 2.2 }], [0.45, 1.75, 0.34, { p: 2.2 }]], { axis: 'z', n: 14 }), hitFrom([skull], [0, 83.6 + 0.2 * 12.3, 0], [0, 0, 1]), { sink: 0.15 }));
add('head', 'hair', shape([
  [89.4, 4.85, 1.0, { back: 5.6, z: HZ - 0.5, tilt: 0.6 }],
  [90.8, 4.97, 2.5, { back: 6.05, z: HZ - 0.1 }],
  [92.6, 4.8, 3.4, { back: 5.9, z: HZ - 0.2 }],
], { n: 24, end: 3.0 }));
// Flat cap: a band, then a soft crown that rises at the back of the head and slopes forward onto a short peak.
add('head', 'hat', shape([[90.7, 5.1, 4.95, { back: 6.05, z: HZ - 0.3, tilt: 0.05 }], [92.3, 5.15, 5.0, { back: 6.1, z: HZ - 0.3, tilt: 0.05 }]], { n: 24 }));
add('head', 'hat', shape([
  [-5.4 + HZ, 4.2, 1.5, { y: 92.8, back: 1.5, p: 3 }],
  [-3.5 + HZ, 5.45, 2.4, { y: 93.7, back: 2.6, p: 3.2 }],
  [-0.5 + HZ, 5.95, 2.75, { y: 93.95, back: 2.85, p: 3.2 }],
  [3.0 + HZ, 6.0, 2.4, { y: 93.6, back: 2.5, p: 3.2 }],
  [6.0 + HZ, 5.5, 1.45, { y: 92.95, back: 1.55, p: 3 }],
  [7.8 + HZ, 4.4, 0.8, { y: 92.4, back: 0.85, p: 2.6 }],
], { axis: 'z', n: 24, start: 0.6, end: 0.9 }));
add('head', 'hat:accent', blob([0, 92.6, HZ + 8.2], [0.55, 0.4, 0.45]));
add('head', 'hat', put(bill(4.9, 5.0, 2.2, 0.5), [0, 91.1, HZ + 3.9], [17, 0, 0]));

// --- torso: tee underneath, round shoulders, a soft middle ---
const hips = add('hips', 'bottom', shape([
  [40.4, 8.8, 5.5, { back: 6.1 }], [44, 9.8, 5.9, { back: 6.7 }], [48, 9.6, 6.1, { back: 6.3 }], [52, 9.3, 6.0, { back: 5.9 }],
], { n: 20, start: 3.6, end: 3 }));
add('hips', 'bottom:accent', shape([[49.2, 9.75, 6.35, { back: 6.6 }], [51.0, 9.6, 6.3, { back: 6.4 }]], { n: 24 }));
const tee = add('spine', 'top:accent', shape([
  [48.6, 10.0, 7.0, { back: 6.5, tilt: -0.04 }], [52, 9.6, 7.6, { back: 6.1, z: 0.3 }], [55.5, 9.6, 7.9, { back: 5.9, z: 0.6 }], [60, 9.7, 6.9, { back: 5.9, z: 0.4 }],
], { n: 24, end: 4 }));
const teeChest = add('chest', 'top:accent', shape([
  [56.5, 9.6, 7.0, { back: 5.9, z: 0.5 }],
  [62, 10.1, 6.5, { back: 6.2, z: 0.4 }],
  [66.5, 10.4, 6.0, { back: 6.6, z: 0.6 }],
  [70.5, 10.8, 5.6, { back: 6.9, z: 0.8 }],
  [73.5, 10.9, 5.0, { back: 6.4, z: 1.0, p: 2.2 }],
  [75.6, 9.0, 4.4, { back: 5.3, z: 0.9 }],
  [77.2, 4.8, 3.6, { back: 4.0, z: 0.2 }],
], { n: 24, start: 3.5, end: 1.0, endSteps: 2 }));
add('chest', 'top:accent', shape([[76.3, 3.55, 3.45, { back: 3.6, z: -0.4, tilt: -0.3 }], [77.5, 3.45, 3.35, { back: 3.5, z: -0.45, tilt: -0.3 }]], { n: 20 }));   // crew neck
// The jacket: open shells round the back, edges standing proud of the tee.
const jl = add('spine', 'top', openShell([
  [50.0, 10.8, 7.6, { back: 7.1, gap: 34, th: 2.2 }], [54, 10.7, 8.2, { back: 6.8, z: 0.4, gap: 33, th: 2.0 }], [58, 10.6, 7.8, { back: 6.8, z: 0.5, gap: 30, th: 2.0 }], [61.5, 10.9, 7.3, { back: 6.9, z: 0.4, gap: 28, th: 2.0 }],
], 20));
const ju = add('chest', 'top', openShell([
  [57.5, 10.6, 7.7, { back: 6.8, z: 0.5, gap: 29, th: 2.0 }],
  [62, 11.0, 7.3, { back: 7.0, z: 0.4, gap: 28, th: 2.0 }],
  [66.5, 11.3, 6.8, { back: 7.4, z: 0.6, gap: 30, th: 2.0 }],
  [70.5, 11.7, 6.4, { back: 7.7, z: 0.8, gap: 34, th: 2.0 }],
  [73.5, 11.7, 5.8, { back: 7.2, z: 1.0, gap: 40, th: 2.0, p: 2.2 }],
  [75.4, 10.0, 5.2, { back: 6.2, z: 0.9, gap: 48, th: 2.2 }],
  [77.2, 6.2, 4.6, { back: 5.0, z: 0.3, gap: 60, th: 2.2 }],
], 20));
// Rolled collar round the back of the neck.
add('chest', 'top', openShell([[76.0, 5.4, 4.6, { back: 5.0, z: 0.2, gap: 62, th: 1.8 }], [79.0, 4.7, 3.9, { back: 4.6, z: -0.2, gap: 70, th: 1.6, tilt: -0.1 }]], 16));
const torso = [hips, tee, teeChest, jl, ju];
{
  // Lapels folded back along the opening, and a pocket either side.
  for (const s of [1, -1]) {
    torso.push(add('chest', 'top', onFront([[s * 2.9, 77.0], [s * 5.6, 75.4], [s * 6.4, 71.0], [s * 4.6, 66.0], [s * 4.1, 66.6], [s * 3.4, 72.0]], [ju], 0.7, 1.0, 3)));
    const hp = hitFrom([jl], [s * 6.6, 55.4, 0], [0, 0, 1]);
    torso.push(add('spine', 'top', stick(pad(3.8, 3.6, 0.5, 1.0, 6, 10), hp, { spin: s * 8 })));
    const hf = hitFrom([jl], [s * 6.6, 57.6, 0], [0, 0, 1]);
    add('spine', 'top', stick(pad(4.2, 1.2, 0.9, 0.9, 6, 10), hf, { spin: s * 8 }));
  }
  // Back seam and a crease under each shoulder blade.
  both('chest', 'top', fold([ju], [[3.2, 72.5, -7], [5.6, 68.5, -7], [7.5, 64.5, -7]], 0, 0.4, 0.9, 0.45));
}

// --- arms: sleeves shoved up past the elbow, bare forearms, a watch ---
pair('arm', 'top', shape([[74, 4.0, 3.95, { x: 12 + AX }], [70, 3.9, 3.8, { x: 12 + AX }], [64, 3.6, 3.55, { x: 12 + AX }], [59, 3.5, 3.45, { x: 12 + AX }]], { n: N, start: 4.0, end: 3.45 }));
pair('fore', 'top', shape([
  [59, 3.6, 3.55, { x: 12 + AX }], [58, 3.95, 3.9, { x: 12 + AX }], [57.2, 3.55, 3.5, { x: 12 + AX }], [56.4, 3.9, 3.85, { x: 12 + AX, z: 0.1 }], [55.4, 3.45, 3.4, { x: 12 + AX, z: 0.1 }],
], { n: N, start: 3.55, end: 0.6, endSteps: 1 }));
pair('fore', 'skin', shape([[56.4, 2.95, 2.85, { x: 12 + AX }], [53, 2.85, 2.7, { x: 12 + AX }], [49, 2.4, 2.3, { x: 12 + AX }], [46.6, 2.1, 2.0, { x: 12 + AX }]], { n: 14, end: 1.6 }));
add('foreL', 'ink', shape([[48.5, 2.75, 2.65, { x: 12 + AX }], [47.3, 2.7, 2.6, { x: 12 + AX }]], { n: 16 }));
add('foreL', 'extra:accent', put(box(1.2, 1.8, 1.9), [12 + AX + 2.6, 47.9, 0]));
hand({ x: 12 + AX, s: 1.1, curl: 1.2 });

// --- legs: baggy, folds at the knee, stacked over the boots ---
const thigh = pair('thigh', 'bottom', shape([[44, 5.9, 5.9, { x: 5.6 }], [37, 5.6, 5.5, { x: 5.8 }], [30, 4.9, 4.9, { x: 5.7 }], [24, 4.45, 4.5, { x: 5.5 }]], { n: N, start: 5.9, end: 4.5 }));
const shin = pair('shin', 'bottom', shape([
  [24, 4.45, 4.5, { x: 5.5 }], [19, 4.3, 4.35, { x: 5.5 }], [14, 4.25, 4.3, { x: 5.5, z: 0.1 }], [12.6, 4.6, 4.65, { x: 5.5, z: 0.2 }],
  [11.6, 4.35, 4.4, { x: 5.5, z: 0.2 }], [10.4, 4.75, 4.8, { x: 5.5, z: 0.3 }], [8.6, 4.55, 4.7, { x: 5.5, z: 0.4, tilt: -0.25 }],
], { n: N, start: 4.5, end: 0.6, endSteps: 1 }));
{
  // Cargo pocket and flap wrap the thigh; folds pull across the knee and drag down the shin.
  const ring = (y) => ({ w: 4.9 + (y - 30) * 0.1, d: 4.9 + (y - 30) * 0.086 });
  const P = (y0, y1, out, a0, a1) => openShell([y0, y1].map((y) => [y, ring(y).w + out, ring(y).d + out, { x: 5.75, from: a0, to: a1, th: out + 1.0 }]), 8);
  pair('thigh', 'bottom', P(30.2, 35.0, 0.5, 72, 122));
  pair('thigh', 'bottom', P(34.8, 36.2, 0.8, 70, 124));
  pair('thigh', 'bottom', fold([thigh], [[1.6, 29.2, 3], [4.2, 27.9, 4.6], [6.8, 26.7, 4.4], [9.4, 26.0, 2.2]], 5.5, 0, 1.35, 0.85));
  pair('shin', 'bottom', fold([shin], [[1.6, 22.2, 2.6], [4.2, 20.9, 4.3], [6.8, 20.1, 4.2], [9.4, 19.5, 2.2]], 5.5, 0, 1.3, 0.82));
  pair('shin', 'bottom', fold([shin], [[9.2, 17.4, 2.6], [6.8, 16.2, 4.3], [4.2, 15.6, 4.3], [1.8, 15.3, 2.6]], 5.5, 0, 1.25, 0.8));
}
boot({ w: 3.6, shaft: 3.3, top: 10.4, sole: 1.3, welt: 0.4, s: 1.04, toeCap: true });

// --- canvas haversack, hanging heavy behind the left hip ---
{
  const bx = 10.9, bz = -2.8;
  add('hips', 'extra', shape([
    [47.4, 1.9, 4.7, { x: bx, z: bz, p: 2.8 }], [46.6, 2.4, 5.1, { x: bx, z: bz, p: 2.8 }], [40.0, 2.7, 5.3, { x: bx + 0.1, z: bz, p: 2.8 }], [37.6, 2.2, 4.8, { x: bx, z: bz, p: 2.8 }],
  ], { n: 20, end: 0.6, endSteps: 1 }));
  add('hips', 'extra', shape([[47.9, 2.8, 5.35, { x: bx + 0.35, z: bz, p: 3 }], [46.8, 3.0, 5.5, { x: bx + 0.35, z: bz, p: 3 }], [42.0, 3.05, 5.55, { x: bx + 0.4, z: bz, p: 3, lean: 0.06 }]], { n: 20 }));
  for (const zz of [-2.4, 2.4]) {
    add('hips', 'extra:accent', put(box(0.9, 5.2, 1.0), [bx + 3.15, 42.6, bz + zz]));
    add('hips', 'extra:accent', put(box(1.0, 1.1, 1.5), [bx + 3.3, 41.2, bz + zz]));
  }
  keep('hips', [bx + 0.4, 46, bz], [bx + 0.4, 39, bz], 3.8);
  const A = V3(-7.8, 77.4, 0.4), B = V3(bx - 0.4, 47.6, bz), c = A.clone().lerp(B, 0.5), a = B.clone().sub(A).normalize();
  bandOnBones(soften(toBag(loopOn(torso, c, a, V3(0, 0, 1), 12, 355, 2.5), [bx - 0.5, 47.8, bz + 2.6], [bx - 0.5, 47.8, bz - 2.6]), 3), (p) => (p.y > 59.5 ? 'chest' : 'spine'), 'extra', { w: 2.6, out: 0.8, inn: 1.1, bevel: 0.2 });
}

export default { name: 'Lived-in', crease: 44, clear, parts };
