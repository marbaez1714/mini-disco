// Grips: how a hand closes round what it holds. The skeleton has no finger bones, so the fingers are bent here, on the rings of
// points the hand mesh has at every joint.
//
// Every prop has a hold of its own: it says what each finger and the thumb do there (`hold` in props.js), never at what angles. The
// angles are worked out on the hand of the body as it is, so another body, other proportions or a changed prop need no new numbers:
//   fingers: 'wrap'   close joint by joint until it touches: round a handle, or whatever lies in the palm (what a prop without a hold gets)
//            'hook'   the same with the knuckle nearly straight: under what hangs from the fingers
//            'curl'   go in curled, for a handle with something close behind it: a mug's, a toolbox's
//            'flat'   lie flat on it
//            { lay }  lie on it along a direction;  { on }  the fingertip on a point.  `lean` with any of them: degrees towards the thumb
//   thumb:   'meet'   wherever it presses best, across from the fingers;  'lock'  over the fingers
//            { lay }, { on }  as above
// What a finger cannot do in this grip (the point is out of reach) it does not do: then it wraps, and the thumb meets the fingers.
//
// All of it is in the hand's own terms, as in props.js: [along the fingers, out of the palm, towards the thumb], in units of the man's
// hand. Both hands are the same in these terms, so one answer does for left and right. The pose of the body is not touched, and the
// shaped hand is only for the figure as drawn and exported (Body.figure): poses are still worked out on the resting hand.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rad = THREE.MathUtils.degToRad, clamp = THREE.MathUtils.clamp;
const turn = (axis, deg) => new THREE.Quaternion().setFromAxisAngle(axis, rad(deg));
const mean = (l) => l.reduce((s, p) => s.add(p), V()).divideScalar(l.length);

/** How deep fingers sink into a prop, and how deep the prop lies in the palm: enough to print as one piece that does not snap off. */
export const SINK = 0.28, BED = 0.45;

// --- the hand's points -----------------------------------------------------------------------------------------------------
// Which points they are comes with the body (`hand`, by name in src/base/bases/bake.py): fingers, index to little: the rings at the knuckle,
// two joints and the tip; thumb: three rings. A ring runs along the back of the finger (3 points), then back along its pad (3).
const moving = (hand) => [...new Set([...hand.fingers.flat(2), ...hand.thumb.flat(), hand.ball])];
const SHARE = [0.49, 0.29, 0.22];                                  // the three bones of a finger, as in life (the resting hand has them 0.6, 0.2, 0.2)

const models = new WeakMap();
/** The resting hand of a body. `h`: its frame and size, from props.js. */
function model(d, h) {
  if (models.has(d)) return models.get(d);
  const map = d.hand.l, i = d.names.indexOf('hand_l'); if (moving(map).some((v) => d.main[v] !== i)) throw new Error('grip.js: the hand has other points now: bake the bodies again (src/base/bases/bake.py)');
  const w = d.head.hand_l, at = (v) => { const p = V().fromArray(d.pos, v * 3).sub(w).divideScalar(h.scale); return V(p.dot(h.d), p.dot(h.n) - h.lift, p.dot(h.c)); };
  const size = (l) => l[1].distanceTo(l[4]) / 2;
  const fingers = map.fingers.map((rings) => {
    const pts = rings.map((r) => r.map(at)), mid = pts.map(mean), axis = mean(pts.slice(1).map((p) => p[0].clone().sub(p[2]).normalize())).normalize();      // turning about it closes the finger
    const dir = [0, 1, 2].map((k) => mid[k + 1].clone().sub(mid[k]).projectOnPlane(axis).normalize()), long = [0, 1, 2].reduce((s, k) => s + mid[k + 1].distanceTo(mid[k]), 0);
    const bend = [0, 1].map((k) => THREE.MathUtils.radToDeg(Math.atan2(V().crossVectors(dir[k], dir[k + 1]).dot(axis), dir[k].dot(dir[k + 1]))));
    const len = SHARE.map((x) => x * long), r = pts.map(size); return { pts, mid, axis, dir, bend, len, r, flat: Float64Array.from([mid[0], axis, ...dir].flatMap((p) => p.toArray()).concat(len, r)) };
  });
  const pts = map.thumb.map((r) => r.map(at)), mid = pts.map(mean), root = mean(map.root.map(at)), dir = mid[2].clone().sub(mid[0]).normalize();
  const pad = mean(pts.map((p) => p[4].clone().sub(p[1]))).projectOnPlane(dir).normalize();
  const m = { map, fingers, thumb: { pts, mid, root, dir, pad, axis: dir.clone().cross(pad).normalize(), r: pts.map(size), ball: at(map.ball) }, rest: new Map(moving(map).map((v) => [v, at(v)])) };
  // where things lie: in the hollow of the palm, against the roots of the fingers; and in the crook of the middle joints
  const heel = mean(map.heel.map(at)), row = mean(map.pads.map(at)), slope = row.clone().sub(heel).setZ(0).normalize(), out = V(-slope.y, slope.x), hollow = row.clone().lerp(heel, 0.42).setZ(0);
  const f = fingers[1], bone = f.dir[0].clone().multiplyScalar(f.len[0]), under = (u) => f.mid[0].y + bone.y * u + f.r[0] + (f.r[1] - f.r[0]) * u;      // how high a straight finger's pad is, `u` of the way to its middle joint
  m.palm = (r) => hollow.clone().addScaledVector(out, r - BED);
  m.hook = (r) => { const x = f.mid[0].x + bone.x - f.r[1] - r + 0.1; return V(x, under((x - f.mid[0].x) / bone.x) + r - SINK); };
  m.root = (r) => { const p = row.clone().setZ(0).addScaledVector(out, r - BED); return p.setX(p.x + 0.35 * r); };
  m.between = (fingers[0].mid[1].z + fingers[1].mid[1].z) / 2; m.pads = under(0.6); m.wide = [fingers[3].pts[1][2].z, fingers[0].pts[1][0].z];
  models.set(d, m); return m;
}
/** Where a prop may lie in the hands of this body: `palm(r)`, the middle of a handle of radius r across the palm; `hook(r)`, of one that
 *  hangs from the fingers; `root(r)`, of one that hangs deep in them, against the palm; `pads`, how high the fingertips' side of the straight fingers is; `wide`, from the little finger to the index; `between`, the middle of the first two. */
export const places = (d, h) => { const { palm, hook, root, pads, wide, between } = model(d, h); return { palm, hook, root, pads, wide, between }; };

// --- bending ---------------------------------------------------------------------------------------------------------------
const SIDEWAYS = V(0, -1, 0);                                       // turning about it leans a finger towards the thumb
/** Where a finger's joints are at these angles from rest: [knuckle, middle joint, last joint, how far it leans to the thumb]. Also the turn of each bone. */
function finger(f, [a, b, c, s = 0]) {
  const lean = turn(SIDEWAYS, s), q = [a, a + b, a + b + c].map((x) => lean.clone().multiply(turn(f.axis, x))), at = [f.mid[0]];
  q.forEach((t, k) => at.push(at[k].clone().addScaledVector(f.dir[k].clone().applyQuaternion(t), f.len[k])));
  return { at, q };
}
/** The thumb: [out of the palm, towards the little finger, roll] at its root, then its two joints. */
function thumb(t, [a, b, c, d, e]) {
  const q0 = turn(V(0, 0, 1), a).multiply(turn(V(0, 1, 0), b)).multiply(turn(t.dir, c)), q1 = q0.clone().multiply(turn(t.axis, d)), q2 = q1.clone().multiply(turn(t.axis, e));
  const p0 = t.root.clone().add(t.mid[0].clone().sub(t.root).applyQuaternion(q0)), p1 = p0.clone().add(t.mid[1].clone().sub(t.mid[0]).applyQuaternion(q1)), p2 = p1.clone().add(t.mid[2].clone().sub(t.mid[1]).applyQuaternion(q2));
  return { at: [p0, p1, p2], q: [q0, q1, q2] };
}
/** A ring half way round a bend. It gets wider across the bend, so the finger keeps its thickness there. */
function mitre(pts, mid, to, q, axis, dir, now, rest) {
  const across = axis.clone().cross(dir).normalize(), k = Math.min(1.35, Math.cos(rad(clamp(rest, 0, 120) / 2)) / Math.cos(rad(clamp(now, 0, 120) / 2)));
  return pts.map((p) => { const o = p.clone().sub(mid); return o.addScaledVector(across, o.dot(across) * (k - 1)).applyQuaternion(q).add(to); });
}
/** How far every point of the hand moves for a grip: {point of the left hand: [x, y, z]}. */
function shape(m, grip) {
  const sum = new Map(), put = (v, p) => { const s = sum.get(v); if (s) { s[0].add(p); s[1]++; } else sum.set(v, [p.clone(), 1]); };
  m.fingers.forEach((f, i) => {
    const [a, b, c, s = 0] = grip.fingers[i], { at } = finger(f, grip.fingers[i]);
    const half = [a / 2, a + b / 2, a + b + c / 2, a + b + c].map((x, k) => turn(SIDEWAYS, k ? s : s / 2).multiply(turn(f.axis, x))), bends = [[a, 0], [b + f.bend[0], f.bend[0]], [c + f.bend[1], f.bend[1]], [0, 0]];
    f.pts.forEach((pts, k) => mitre(pts, f.mid[k], at[k], half[k], f.axis, f.dir[Math.min(k, 2)], ...bends[k]).forEach((p, j) => put(m.map.fingers[i][k][j], p)));
  });
  const t = m.thumb, { at, q } = thumb(t, grip.thumb), turns = [q[0].clone().slerp(q[1], 0.5), q[1].clone().slerp(q[2], 0.5), q[2]];
  t.pts.forEach((pts, k) => mitre(pts, t.mid[k], at[k], turns[k], t.axis, t.dir, grip.thumb[3 + k] ?? 0, 0).forEach((p, j) => put(m.map.thumb[k][j], p)));
  put(m.map.ball, t.ball.clone().sub(t.root).applyQuaternion(new THREE.Quaternion().slerp(q[0], 0.4)).add(t.root));
  return new Map([...sum].map(([v, [p, n]]) => [v, p.divideScalar(n).sub(m.rest.get(v)).toArray()]));
}

// --- the prop, as distances ------------------------------------------------------------------------------------------------
// This and the search for a grip below run thousands of times for one new grip: plain numbers, nothing made anew, worked out in the very steps
// of three.js (Triangle.closestPointToPoint, Ray.intersectTriangle, Quaternion.multiply ...), so the hand closes to the last digit as with those.
const [WX, WY, WZ] = V(0.231, 0.917, 0.325).normalize().toArray(), SX = WZ / WY, SY = WX / WY, SZ = 1 / WY;      // a way out of a solid, mostly along y
const SPARE = 1e-6;                                                 // room for rounding wherever a quick look saves the exact one
const CELL = 1.5, SIDE = 16, HALF = CELL * Math.sqrt(3) / 2, [X0, Y0, Z0] = [7, 1, 0.5].map((x) => x - SIDE * CELL / 2);      // the space round the hand in cells; HALF: from the middle of one to its corner
/** What `far` goes by: `near`, every facet near the hand (its corners, two sides and its plane), and all of each solid in `whole`. */
function distance(solids) {
  const near = [], whole = [];
  for (const { pts, idx } of solids) {
    const tris = [], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const { x, y, z } of pts) { lo[0] = Math.min(lo[0], x); lo[1] = Math.min(lo[1], y); lo[2] = Math.min(lo[2], z); hi[0] = Math.max(hi[0], x); hi[1] = Math.max(hi[1], y); hi[2] = Math.max(hi[2], z); }
    for (let i = 0; i < idx.length; i += 3) {
      const { x: ax, y: ay, z: az } = pts[idx[i]], { x: bx, y: by, z: bz } = pts[idx[i + 1]], { x: cx, y: cy, z: cz } = pts[idx[i + 2]];
      const ux = cx - bx, uy = cy - by, uz = cz - bz, vx = ax - bx, vy = ay - by, vz = az - bz, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, n = Math.sqrt(nx * nx + ny * ny + nz * nz); if (n * 0.5 < 1e-9) continue;
      // as seen along the way out: a point that is clear of its outline there does not meet it (but a facet seen edge-on always gets the exact look)
      const p = [az - SX * ay, bz - SX * by, cz - SX * cy], q = [ax - SY * ay, bx - SY * by, cx - SY * cy], thin = Math.abs((p[1] - p[0]) * (q[2] - q[0]) - (p[2] - p[0]) * (q[1] - q[0])) < 1e-4, wide = thin ? Infinity : 1e-3;
      tris.push(ax, ay, az, bx, by, bz, cx, cy, cz, Math.min(...p) - wide, Math.max(...p) + wide, Math.min(...q) - wide, Math.max(...q) + wide, Math.max(ay, by, cy) + 1e-3);
      const dx = clamp(7, Math.min(ax, bx, cx), Math.max(ax, bx, cx)) - 7, dy = clamp(1, Math.min(ay, by, cy), Math.max(ay, by, cy)) - 1, dz = clamp(0.5, Math.min(az, bz, cz), Math.max(az, bz, cz)) - 0.5; if (dx * dx + dy * dy + dz * dz > 121) continue;
      near.push(ax, ay, az, bx, by, bz, cx, cy, cz, bx - ax, by - ay, bz - az, cx - ax, cy - ay, cz - az, nx / n, ny / n, nz / n, -(ax * nx + ay * ny + az * nz) / n);
    }
    whole.push({ lo, hi, tris: Float64Array.from(tris) });
  }
  return { near: Float64Array.from(near), whole };
}
/** The same, ready for `far`: what is near a cell is looked up once, when something first gets there, and kept in the lists `at` and `far`. */
const ready = (prop) => ({ ...prop, cells: new Array(SIDE ** 3), at: new Int32Array(4096), far: new Float64Array(4096), used: 0 });
/** The square of how far the facet at `o` is. */
function facet(T, o, x, y, z) {
  const ax = T[o], ay = T[o + 1], az = T[o + 2], ux = T[o + 9], uy = T[o + 10], uz = T[o + 11], vx = T[o + 12], vy = T[o + 13], vz = T[o + 14], px = x - ax, py = y - ay, pz = z - az, d1 = ux * px + uy * py + uz * pz, d2 = vx * px + vy * py + vz * pz; let hx, hy, hz;
  for (;;) {
    if (d1 <= 0 && d2 <= 0) { hx = ax; hy = ay; hz = az; break; }
    const bx = T[o + 3], by = T[o + 4], bz = T[o + 5], qx = x - bx, qy = y - by, qz = z - bz, d3 = ux * qx + uy * qy + uz * qz, d4 = vx * qx + vy * qy + vz * qz; if (d3 >= 0 && d4 <= d3) { hx = bx; hy = by; hz = bz; break; }
    const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0 && d1 - d3 > 0) { const v = d1 / (d1 - d3); hx = ax + ux * v; hy = ay + uy * v; hz = az + uz * v; break; }
    const cx = T[o + 6], cy = T[o + 7], cz = T[o + 8], rx = x - cx, ry = y - cy, rz = z - cz, d5 = ux * rx + uy * ry + uz * rz, d6 = vx * rx + vy * ry + vz * rz; if (d6 >= 0 && d5 <= d6) { hx = cx; hy = cy; hz = cz; break; }
    const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); hx = ax + vx * w; hy = ay + vy * w; hz = az + vz * w; break; }
    const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); hx = bx + (cx - bx) * w; hy = by + (cy - by) * w; hz = bz + (cz - bz) * w; break; }
    const f = 1 / (va + vb + vc), v = vb * f, w = vc * f; hx = ax + ux * v + vx * w; hy = ay + uy * v + vy * w; hz = az + uz * v + vz * w; break;
  }
  const dx = hx - x, dy = hy - y, dz = hz - z; return dx * dx + dy * dy + dz * dz;
}
/** A cell: the facets that can be the nearest to a point within `wide` of this place are `from` ... `to` in the lists, which ones and how far each is from the place,
 *  the nearest first; `solids`: those the point may be in, or `sure` if all of these points are in one. */
function around(prop, x, y, z, wide) {
  const { near: T, whole } = prop, n = T.length / 19, from = prop.used; if (from + n > prop.at.length) for (const k of ['at', 'far']) { const more = new prop[k].constructor(2 * prop[k].length + n); more.set(prop[k]); prop[k] = more; }
  const { at, far } = prop; let least = Infinity, to = from;
  for (let i = 0; i < n; i++) {
    const l = Math.sqrt(facet(T, i * 19, x, y, z)); if (l > least + 2 * wide + SPARE) continue;
    if (l < least) { least = l; at[to] = at[from]; far[to++] = far[from]; at[from] = i * 19; far[from] = l; } else { at[to] = i * 19; far[to++] = l; }
  }
  let k = Math.min(to, from + 1); for (let i = k; i < to; i++) if (far[i] <= least + 2 * wide + SPARE) { at[k] = at[i]; far[k++] = far[i]; } prop.used = k;
  let solids = whole.filter(({ lo, hi }) => x + wide >= lo[0] && x - wide <= hi[0] && y + wide >= lo[1] && y - wide <= hi[1] && z + wide >= lo[2] && z - wide <= hi[2]), sure = false;
  if (least > wide + SPARE && Math.hypot(x - 7, y - 1, z - 0.5) < 11 - wide - SPARE) { sure = solids.some((w) => inside(w, x, y, z)); solids = []; }      // no facet comes in here
  return { x, y, z, from, to: k, solids, sure };
}
/** The square of how far the nearest facet is, or `best` if none is nearer than that. */
function nearest({ near: T, at, far }, { x: mx, y: my, z: mz, from, to }, x, y, z, best) {
  const dx = x - mx, dy = y - my, dz = z - mz, off = Math.sqrt(dx * dx + dy * dy + dz * dz) + SPARE; let lim = Math.sqrt(best);
  for (let i = from; i < to; i++) {
    if (far[i] - off >= lim) continue; const o = at[i], up = T[o + 15] * x + T[o + 16] * y + T[o + 17] * z + T[o + 18]; if (up > lim + SPARE || up < -lim - SPARE) continue;
    const l = facet(T, o, x, y, z); if (l < best) { best = l; lim = Math.sqrt(l); }
  }
  return best;
}
/** Whether a point is in a solid: the way out goes through an odd number of facets. */
function inside({ lo, hi, tris: t }, x, y, z) {
  if (!(x >= lo[0] && x <= hi[0] && y >= lo[1] && y <= hi[1] && z >= lo[2] && z <= hi[2])) return false; const p = z - SX * y, q = x - SY * y; let odd = false;
  for (let o = 0; o < t.length; o += 14) {
    if (p < t[o + 9] || p > t[o + 10] || q < t[o + 11] || q > t[o + 12] || y > t[o + 13]) continue;
    const ak = t[o + 1] - y, bk = t[o + 4] - y, ck = t[o + 7] - y, ax = t[o + 2] - z - SX * ak, ay = t[o] - x - SY * ak, bx = t[o + 5] - z - SX * bk, by = t[o + 3] - x - SY * bk, cx = t[o + 8] - z - SX * ck, cy = t[o + 6] - x - SY * ck;
    const u = cx * by - cy * bx, v = ax * cy - ay * cx, w = bx * ay - by * ax; if ((u < 0 || v < 0 || w < 0) && (u > 0 || v > 0 || w > 0)) continue;
    const det = u + v + w; if (det === 0) continue; const out = SZ * (u * ak + v * bk + w * ck); if (det > 0 ? out < 0 : out > 0) continue; odd = !odd;
  }
  return odd;
}
/** How far a point is from the nearest surface of the solids, less than 0 inside. Parts far from the hand are left out.
 *  `cap`: further than this does not matter, then any number from there up will do. */
function far(prop, x, y, z, cap = Infinity) {
  const i = Math.floor((x - X0) / CELL), j = Math.floor((y - Y0) / CELL), k = Math.floor((z - Z0) / CELL), inner = i >= 0 && i < SIDE && j >= 0 && j < SIDE && k >= 0 && k < SIDE, c = (i * SIDE + j) * SIDE + k;
  let cell = inner ? prop.cells[c] : around(prop, x, y, z, 0); if (!cell) cell = prop.cells[c] = around(prop, X0 + (i + 0.5) * CELL, Y0 + (j + 0.5) * CELL, Z0 + (k + 0.5) * CELL, HALF); const top = cap > 0 ? cap * cap : 0, best = nearest(prop, cell, x, y, z, top);
  let within = cell.sure; for (const w of cell.solids) if (inside(w, x, y, z)) { within = true; break; }
  return within ? -Math.sqrt(best < top ? best : nearest(prop, cell, x, y, z, Infinity)) : best < top ? Math.sqrt(best) : cap;
}

// --- closing the hand --------------------------------------------------------------------------------------------------------
// Degrees from the resting hand: [open, closed] for the three joints. The middle joint rests at about 43 already.
const WRAP = [[-8, 84], [-40, 62], [0, 60]];
const STYLES = {
  wrap: WRAP,                                                       // round a handle, or whatever lies in the palm
  hook: [[-4, 14], [-20, 66], [0, 60]],                             // what hangs from the fingers: the knuckles stay nearly straight
};
const STARTS = [-26, -17, -8, 5, 20, 35, 50].flatMap((a) => [-40, -20, 0, 20, 40, 60].flatMap((b) => [0, 30, 60].map((c) => [a, b, c]))).sort((x, y) => Math.abs(x[0]) + Math.abs(x[1] + 40) + x[2] - Math.abs(y[0]) - Math.abs(y[1] + 40) - y[2]);
const CURLED = [70, 60, 50, 80, 40, 30, 20, 88, 10].flatMap((a) => [50, 35, 20, 5, -15, 60].flatMap((b) => [50, 25, 0].map((c) => [a, b, c])));
const ALONG = [[0.4, 0.7, 1], [0.35, 0.7, 1], [0.35, 0.7, 1]];      // where on each bone it is felt
const J = new Float64Array(12), TURN = Math.PI / 180;
/** Where a finger's joints are, as `finger` says, in `to`. */
function joints({ flat: f }, a, b, c, to = J) {
  to[0] = f[0]; to[1] = f[1]; to[2] = f[2];
  for (let k = 0; k < 3; k++) {
    const half = (k === 0 ? a : k === 1 ? a + b : a + b + c) * TURN / 2, s = Math.sin(half), w = Math.cos(half), qx = f[3] * s, qy = f[4] * s, qz = f[5] * s, o = k * 3, vx = f[o + 6], vy = f[o + 7], vz = f[o + 8], len = f[15 + k];
    const tx = 2 * (qy * vz - qz * vy), ty = 2 * (qz * vx - qx * vz), tz = 2 * (qx * vy - qy * vx);
    to[o + 3] = to[o] + (vx + w * tx + qy * tz - qz * ty) * len; to[o + 4] = to[o + 1] + (vy + w * ty + qz * tx - qx * tz) * len; to[o + 5] = to[o + 2] + (vz + w * tz + qx * ty - qy * tx) * len;
  }
  return to;
}
/** The same finger, leaning `s` degrees towards the thumb. */
function leaning(f, s) {
  if (!s) return f; const known = (f.leans ??= new Map()); if (known.has(s)) return known.get(s);
  const q = turn(SIDEWAYS, s), out = { ...f, flat: Float64Array.from(f.flat) }; [f.axis, ...f.dir].forEach((v, k) => out.flat.set(v.clone().applyQuaternion(q).toArray(), 3 + k * 3)); known.set(s, out); return out;
}
/** The room between the bones from `k` on and the prop; less than 0 where they sink in too deep. Once it is no more than `least` it does not matter how little. */
function room(f, a, k, prop, least = -Infinity) {
  joints(f, a[0], a[1], a[2]); let gap = Infinity;
  for (let j = 2; j >= k; j--) for (let i = 2, o = j * 3; i >= 0; i--) {
    const s = ALONG[j][i], r = f.flat[18 + j] + (f.flat[19 + j] - f.flat[18 + j]) * s;
    gap = Math.min(gap, far(prop, J[o] + (J[o + 3] - J[o]) * s, J[o + 1] + (J[o + 4] - J[o + 1]) * s, J[o + 2] + (J[o + 5] - J[o + 2]) * s, gap + r - SINK + SPARE) - r + SINK); if (gap <= least) return gap;
  }
  return gap;
}
/** Close one finger: the knuckle until something touches, then the middle joint, then the last one. */
function closeFinger(f, style, prop, curled = false) {
  let a = curled ? CURLED[0] : style.map(([open]) => open), free = room(f, a, 0, prop); const touch = [false, false, false];
  // something is in the way of the straight finger (the side of a mug, the board of a shield): it gets there bent, or from further back
  if (free < 0) for (const b of curled ? CURLED : STARTS) { const g = room(f, b, 0, prop, free); if (g > free) { a = [...b]; free = g; } if (free >= 0) break; }
  for (let k = 0; k < 3; k++) {
    const arm = f.len.slice(k).reduce((s, x) => s + x, 0), most = style[k][1];
    for (let n = 0; n < 40 && a[k] < most; n++) {
      const gap = room(f, a, k, prop); if (gap < 0.03) { touch[k] = true; break; }
      a[k] = Math.min(most, a[k] + Math.max(0.6, THREE.MathUtils.radToDeg(gap / (arm + 0.8))));
    }
  }
  return { a, touch: touch.some(Boolean), free };
}
const NEAR = 0.3;                                                   // a finger no further off than this touches
const REACH = [[-30, 88], [-43, 62], [-12, 60], [-16, 16]], OPEN = [[0, -30, 0, 0], [15, 0, 10, 0], [40, 20, 20, 0], [70, 10, 0, 0]];
/** One finger on its goal: { lay }, { on } or 'flat', as listed above. null if it cannot get there: too far off, or not touching. */
function reachFinger(f, goal, prop, lean) {
  const { lay, on } = goal, P = new Float64Array(12), S = [0.35, 0.7, 1], bones = [];
  const cost = (g) => {
    const l = leaning(f, g[3]), r = f.flat; joints(l, g[0], g[1], g[2], P); let bad = 0, off = 0, tip = 0;
    for (let k = 0; k < 3; k++) for (const s of S) {
      const o = k * 3, gap = far(prop, P[o] + (P[o + 3] - P[o]) * s, P[o + 1] + (P[o + 4] - P[o + 1]) * s, P[o + 2] + (P[o + 5] - P[o + 2]) * s) - r[18 + k] - (r[19 + k] - r[18 + k]) * s + SINK;
      if (gap < 0) bad += 6 * (-gap) ** 1.5; if (k) off += Math.min(3, Math.abs(gap)) / 6; tip = gap;
    }
    bones.length = 0; for (let k = 0; k < 3; k++) { const o = k * 3, x = P[o + 3] - P[o], y = P[o + 4] - P[o + 1], z = P[o + 5] - P[o + 2], n = Math.sqrt(x * x + y * y + z * z); bones.push(x / n, y / n, z / n); }
    let aim = 0; if (lay) for (const k of [1, 2]) aim += 1.4 * (1 - bones[k * 3] * lay.x - bones[k * 3 + 1] * lay.y - bones[k * 3 + 2] * lay.z);
    if (on) aim = 0.6 * Math.max(0, Math.hypot(P[9] - on.x, P[10] - on.y, P[11] - on.z) - f.r[3]);
    return { sum: bad + (on ? 1.6 * Math.min(3, Math.abs(tip)) : 1.6 * off) + aim + 0.1 * ((g[0] / 60) ** 2 + ((g[1] - g[2]) / 60) ** 2) + 0.25 * ((g[3] - lean) / 12) ** 2, tip, aim, bad };
  };
  let best = null;
  for (const seed of OPEN) {
    let g = seed.with(3, clamp(lean, ...REACH[3])), now = cost(g);
    for (let step = 16; step > 0.9; step /= 2) for (let go = true, n = 0; go && n < 8; n++) {
      go = false;
      for (let i = 0; i < 4; i++) for (const s of [step, -step]) { const h = g.with(i, clamp(g[i] + s, ...REACH[i])), x = cost(h); if (x.sum < now.sum - 1e-4) { g = h; now = x; go = true; } }
    }
    if (!best || now.sum < best.now.sum) best = { g, now };
  }
  const { g, now } = best; return now.tip < NEAR && now.aim < (on ? 0.9 : 1) && now.bad < 1 ? g : null;
}
const LIMITS = [[-30, 55], [-35, 40], [-40, 60], [-15, 60], [-15, 70]];
const SEEDS = [[0, 0, 0, 0, 0], [35, -10, 20, 10, 30], [15, 20, 0, 20, 20], [30, -30, 40, 30, 30]];
const PARTS = [[0, 0.35], [0, 0.7], [1, 0], [1, 0.35], [1, 0.7], [1, 1]], PX = new Float64Array(8), PY = new Float64Array(8), PZ = new Float64Array(8), HOW = new Float64Array(8), CAP = new Float64Array(8), DEEP = new Float64Array(6), HIT = new Float64Array(6 * 12);      // where the thumb is felt, and what was found there
/** Where the thumb goes: on the prop with its pad, clear of the fingers, across from them, and no more bent than that takes; or to its `goal`:
 *  { lay } or { on }, or { over }, a point just above the fingers, where it presses on those and not on the prop. */
function closeThumb(m, fingers, prop, goal = {}) {
  const { lay, on, over } = goal, to = on ?? over;
  const t = m.thumb, B = new Float64Array(12 * 14), at = new Float64Array(12);      // the bones of the fingers: from where, which way, how long (squared), how thick at either end, from where on it counts; then the middle and how far it reaches from there
  m.fingers.forEach((f, i) => { joints(leaning(f, fingers[i][3]), ...fingers[i].slice(0, 3), at); for (let k = 0; k < 3; k++) { const a = at.slice(k * 3, k * 3 + 3), ab = a.map((x, c) => at[k * 3 + 3 + c] - x), l2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2]; B.set([...a, ...ab, l2, f.r[k], f.r[k + 1] - f.r[k], k ? 0 : 0.3, ...a.map((x, c) => x + ab[c] / 2), Math.sqrt(l2) / 2 + Math.max(f.r[k], f.r[k + 1]) + SPARE], (i * 3 + k) * 14); } });
  joints(leaning(m.fingers[0], fingers[0][3]), ...fingers[0].slice(0, 3), at); const [ox, oy, oz] = at.slice(6, 9), g = [0, 0, 0, 0, 0], sin = new Float64Array(5), cos = new Float64Array(5).fill(1), { x: dx, y: dy, z: dz } = t.dir, { x: hx, y: hy, z: hz } = t.axis, [r0, r1, r2] = t.r;
  const root = t.root, a0 = t.mid[0].clone().sub(root), a1 = t.mid[1].clone().sub(t.mid[0]), a2 = t.mid[2].clone().sub(t.mid[1]); PX.fill(NaN);
  /** How far the prop is from one of the places on the thumb, as `far` says; they often stay where they were. */
  const feelAt = (i, x, y, z, cap = Infinity) => { if (PX[i] !== x || PY[i] !== y || PZ[i] !== z || (HOW[i] >= CAP[i] && cap > CAP[i])) { HOW[i] = far(prop, x, y, z, cap); PX[i] = x; PY[i] = y; PZ[i] = z; CAP[i] = cap; } return HOW[i]; };
  /** How bad this place is, or Infinity as soon as it is sure to be worse than `most`: every part of it only adds. */
  const cost = (now, most) => {
    let bent = 0; for (let i = 0; i < 5; i++) { if (g[i] !== now[i]) { const half = now[i] * TURN / 2; g[i] = now[i]; sin[i] = Math.sin(half); cos[i] = Math.cos(half); } bent += (now[i] / LIMITS[i][1]) ** 2; }
    // the turns: out of the palm (z), towards the little finger (y) and the roll at the root, then the two joints
    const az = sin[0], aw = cos[0], by = sin[1], bw = cos[1], kx = -az * by, ky = aw * by, kz = az * bw, kw = aw * bw, cx = dx * sin[2], cy = dy * sin[2], cz = dz * sin[2], cw = cos[2];
    const qx = kx * cw + kw * cx + ky * cz - kz * cy, qy = ky * cw + kw * cy + kz * cx - kx * cz, qz = kz * cw + kw * cz + kx * cy - ky * cx, qw = kw * cw - kx * cx - ky * cy - kz * cz, ex = hx * sin[3], ey = hy * sin[3], ez = hz * sin[3], ew = cos[3];
    const ux = qx * ew + qw * ex + qy * ez - qz * ey, uy = qy * ew + qw * ey + qz * ex - qx * ez, uz = qz * ew + qw * ez + qx * ey - qy * ex, uw = qw * ew - qx * ex - qy * ey - qz * ez, fx = hx * sin[4], fy = hy * sin[4], fz = hz * sin[4], fw = cos[4];
    const vx = ux * fw + uw * fx + uy * fz - uz * fy, vy = uy * fw + uw * fy + uz * fx - ux * fz, vz = uz * fw + uw * fz + ux * fy - uy * fx, vw = uw * fw - ux * fx - uy * fy - uz * fz;
    turned(a0, qx, qy, qz, qw); const x0 = root.x + O[0], y0 = root.y + O[1], z0 = root.z + O[2]; turned(a1, ux, uy, uz, uw); const x1 = x0 + O[0], y1 = y0 + O[1], z1 = z0 + O[2]; turned(a2, vx, vy, vz, vw); const x2 = x1 + O[0], y2 = y1 + O[1], z2 = z1 + O[2];
    const sx = x2 - ox, sy = y2 - oy, sz = z2 - oz; let away = lay || to ? 0 : 0.12 * Math.sqrt(sx * sx + sy * sy + sz * sz);
    if (lay) { const lx = x2 - x1, ly = y2 - y1, lz = z2 - z1; away = 2.2 * (1 - (lx * lay.x + ly * lay.y + lz * lay.z) / Math.sqrt(lx * lx + ly * ly + lz * lz)); } else if (to) away = (over ? 1.6 : 0.8) * Math.hypot(x2 - to.x, y2 - to.y, z2 - to.z);
    const bend = bent * 0.12; let sure = away + bend - SPARE; if (sure > most) return Infinity;
    HIT.fill(0);
    for (let i = 0; i < 6; i++) {
      const s = PARTS[i][1], k = PARTS[i][0], x = k ? x1 + (x2 - x1) * s : x0 + (x1 - x0) * s, y = k ? y1 + (y2 - y1) * s : y0 + (y1 - y0) * s, z = k ? z1 + (z2 - z1) * s : z0 + (z1 - z0) * s, r = k ? r1 + (r2 - r1) * s : r0 + (r1 - r0) * s;
      for (let j = 0, o = 0; j < 12; j++, o += 14) {
        const mx = x - B[o + 10], my = y - B[o + 11], mz = z - B[o + 12], reach = B[o + 13] + r; if (mx * mx + my * my + mz * mz > reach * reach) continue;
        const u = Math.max(B[o + 9], Math.min(1, ((x - B[o]) * B[o + 3] + (y - B[o + 1]) * B[o + 4] + (z - B[o + 2]) * B[o + 5]) / B[o + 6])), lx = B[o] + B[o + 3] * u - x, ly = B[o + 1] + B[o + 4] * u - y, lz = B[o + 2] + B[o + 5] * u - z, deep = -(Math.sqrt(lx * lx + ly * ly + lz * lz) - r - (B[o + 7] + B[o + 8] * u)) - SINK;
        if (deep > 0) sure += HIT[i * 12 + j] = 5 * deep ** 1.5;
      }
      if (sure > most) return Infinity;
    }
    let touch = Infinity;
    for (let i = 5; i >= 0; i--) {
      const s = PARTS[i][1], k = PARTS[i][0], r = k ? r1 + (r2 - r1) * s : r0 + (r1 - r0) * s, cap = r - SINK + SPARE + (i > 3 ? Math.max(0, most - sure) / 1.6 : 0);      // further off, it does not touch; or the thumb is sure to be too far from it
      const gap = (k ? feelAt(i, x1 + (x2 - x1) * s, y1 + (y2 - y1) * s, z1 + (z2 - z1) * s, cap) : feelAt(i, x0 + (x1 - x0) * s, y0 + (y1 - y0) * s, z0 + (z1 - z0) * s, cap)) - r, deep = -gap - SINK;
      DEEP[i] = deep > 0 ? 6 * deep ** 1.5 : 0; sure += DEEP[i]; if (i > 3 && !over) { touch = Math.min(touch, Math.abs(gap + SINK)); if (i === 4) sure += 1.6 * touch; } if (sure > most) return Infinity;
    }
    if (over) return sure + SPARE;
    turned(t.pad, vx, vy, vz, vw); const e = 0.4, d0 = feelAt(6, x2, y2, z2), faces = (d0 - feelAt(7, x2 + O[0] * e, y2 + O[1] * e, z2 + O[2] * e)) / e;      // 1 when the pad looks straight at it
    let bad = 0; for (let i = 0; i < 6; i++) { bad += DEEP[i]; for (let j = i * 12; j < i * 12 + 12; j++) bad += HIT[j]; }
    return bad + 1.6 * touch + 0.7 * (1 - faces) + away + bend;
  };
  let best = null;
  for (const seed of SEEDS) {
    let g = seed, now = cost(g, Infinity);
    for (let step = 16; step > 1.5; step /= 2) for (let go = true, n = 0; go && n < 5; n++) {
      go = false;
      for (let i = 0; i < 5; i++) for (const s of [step, -step]) { const h = g.with(i, clamp(g[i] + s, ...LIMITS[i])), x = cost(h, now - 1e-4); if (x < now - 1e-4) { g = h; now = x; go = true; } }
    }
    if (!best || now < best.now) best = { g, now };
  }
  return best.g;
}
const O = new Float64Array(3);
/** A direction turned by a quaternion, in `O`. */
function turned({ x, y, z }, qx, qy, qz, qw) {
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  O[0] = x + qw * tx + qy * tz - qz * ty; O[1] = y + qw * ty + qz * tx - qx * tz; O[2] = z + qw * tz + qx * ty - qy * tx;
}

const known = new WeakMap(), KEEP = 400;
/** Close the hand round `solids()` ({pts, idx} in the hand's terms) the way `hold` says (see the top; its points and directions in the hand's
 *  terms too). `key` names the way it is held: the answer is kept under it. */
export function close(d, h, solids, hold = {}, key = null) {
  const m = model(d, h); if (!known.has(d)) known.set(d, new Map()); const kept = known.get(d); if (key && kept.has(key)) return kept.get(key);
  const what = distance(solids()), prop = ready(what), want = [0, 1, 2, 3].map((i) => (Array.isArray(hold.fingers) ? hold.fingers[i] : hold.fingers) ?? 'wrap').map((x) => (typeof x === 'string' ? { as: x } : x));
  const got = m.fingers.map((f, i) => {
    const { as = 'wrap', lean = 0, lay, on } = want[i], a = lay || on || as === 'flat' ? reachFinger(f, want[i], prop, lean) : null; if (a) return { a, touch: true, done: true };
    let g = closeFinger(leaning(f, lean), STYLES[as] ?? WRAP, prop, as === 'curl'), side = lean;
    if (g.free < -0.2) for (const s of [0, 8, -8, 15, -15]) for (const curled of [as === 'curl', as !== 'curl']) { const x = closeFinger(leaning(f, s), STYLES[as] ?? WRAP, prop, curled); if (x.free > g.free + 0.05) { g = x; side = s; } }      // no way in there: past it on one side
    return { a: [...g.a, side], touch: g.touch, done: g.touch && !lay && !on && as !== 'flat' };
  });
  // a finger that finds nothing goes along with the nearest one that does
  const fingers = got.map((g, i) => g.touch ? g.a : got.map((x, j) => [x, Math.abs(i - j)]).filter(([x]) => x.touch).sort((x, y) => x[1] - y[1])[0]?.[0].a ?? [0, 0, 0, 0]);
  let thumb = null, done = false;
  for (const goal of hold.thumb === 'lock' ? onFingers(m, fingers).map((over) => ({ over })) : typeof hold.thumb === 'object' ? [hold.thumb] : []) {
    thumb = closeThumb(m, fingers, prop, goal); const { at } = thumbAt(m, thumb), end = at[2], dir = at[2].clone().sub(at[1]).normalize(), r = m.thumb.r[2]; done = goal.over ? end.distanceTo(goal.over) < 1 : (far(prop, end.x, end.y, end.z) < r + NEAR || far(prop, ...at[1].clone().lerp(end, 0.7)) < r + NEAR) && (goal.on ? end.distanceTo(goal.on) < r + 1.6 : dir.dot(goal.lay) > 0.7); if (done) break;
  }
  if (!done) { thumb = closeThumb(m, fingers, prop); done = (hold.thumb ?? 'meet') === 'meet'; }
  const grip = { fingers, thumb, touch: got.map((g) => g.touch), done: [...got.map((g) => g.done), done] }; grip.move = shape(m, grip); grip.key = key; grip.what = what; grip.feel = feeler(m, what, grip);
  if (key) { if (kept.size >= KEEP) kept.delete(kept.keys().next().value); kept.set(key, grip); }
  return grip;
}
const thumbAt = (m, a) => thumb(m.thumb, a);
/** Where the end of the thumb may lie to close the fist: on the backs of the first two fingers, past their middle joints. The likeliest first:
 *  well within its reach. */
function onFingers(m, fingers) {
  const t = m.thumb, reach = t.mid[0].distanceTo(t.root) + t.mid[1].distanceTo(t.mid[0]) + t.mid[2].distanceTo(t.mid[1]), out = [];
  for (const i of [0, 1]) { const f = m.fingers[i], { at } = finger(f, fingers[i]); for (const k of [1, 2]) for (const s of [0.3, 0.7]) { const p = at[k].clone().lerp(at[k + 1], s).addScaledVector(at[k + 1].clone().sub(at[k]).cross(f.axis).normalize(), f.r[k] + (f.r[k + 1] - f.r[k]) * s + t.r[2] - SINK); out.push({ p, bad: Math.max(0, p.distanceTo(t.root) - 0.96 * reach) * 2 + 0.3 * i + (k - 1) * 0.3 }); } }
  return out.sort((a, b) => a.bad - b.bad).slice(0, 3).map((x) => x.p);
}
const feeler = (m, what, grip) => () => feel(m, ready(what), grip);      // by itself, so that a kept grip does not keep all the rest
/** For test/grip.mjs: how far each finger and the thumb are from the prop (0 touching, less than 0 inside), by their bones. */
function feel(m, prop, grip) {
  const gap = (at, r, from) => { let g = Infinity; for (let k = 0; k + 1 < at.length; k++) for (const s of [0.4, 0.7, 1]) if (k || s >= from) g = Math.min(g, far(prop, ...at[k].clone().lerp(at[k + 1], s)) - r[k] - (r[k + 1] - r[k]) * s); return g; };
  return { fingers: m.fingers.map((f, i) => gap(finger(f, grip.fingers[i]).at, f.r, 0.4)), thumb: Math.min(gap(thumb(m.thumb, grip.thumb).at, m.thumb.r, 0.7), onHand(m, grip)) };
}

/** How far the end of the thumb is from the fingers. */
function onHand(m, grip) {
  const end = thumb(m.thumb, grip.thumb).at[2]; let g = Infinity;
  m.fingers.forEach((f, i) => { const { at } = finger(f, grip.fingers[i]); for (let k = 0; k < 3; k++) g = Math.min(g, new THREE.Line3(at[k], at[k + 1]).closestPointToPoint(end, true, V()).distanceTo(end) - f.r[k + 1] - m.thumb.r[2]); });
  return Math.max(0, g);
}
/** What a hand can do with nothing in it (`hands` of a pose): how far each finger is closed, index to little, 0 straight to 1 folded, and
 *  whether the thumb locks over them. Like the grips it is worked out on the hand as it is, so it fits every body. */
export const SHAPES = { flat: { fingers: [0.04, 0.03, 0.04, 0.06] }, fist: { fingers: [1, 1, 1, 1], lock: true }, point: { fingers: [0, 1, 1, 1], lock: true } };
const FOLDED = [82, 102, 70];                                        // the joints of a folded finger, in degrees from straight
const shapes = new WeakMap();
/** One of SHAPES on the hand of a body: like a grip, but `move` is all there is of it. null for a hand at rest. */
export function handShape(d, h, name) {
  if (!Object.hasOwn(SHAPES, name ?? '')) return null; if (!shapes.has(d)) shapes.set(d, {}); const known = shapes.get(d); if (known[name]) return known[name];
  const m = model(d, h), { fingers: closed, lock } = SHAPES[name];
  // straight: in line with the palm, the bends the resting finger has taken out
  const fingers = m.fingers.map((f, i) => { const { x, y } = f.dir[0]; return [-THREE.MathUtils.radToDeg(Math.atan2(y, x)), -f.bend[0], -f.bend[1]].map((a, k) => a + closed[i] * FOLDED[k]).concat(0); });
  const over = lock && onFingers(m, fingers.with(0, fingers[1]))[0];
  // the thumb of an open hand comes up beside the palm, so the hand can lie flat on something
  let up = 0; while (!lock && up > -45) { const { at } = thumb(m.thumb, [up, 0, 0, 0, 0]); if (at[2].y + m.thumb.r[2] <= m.pads) break; up -= 1; }
  return (known[name] = { move: shape(m, { fingers, thumb: lock ? closeThumb(m, fingers, ready(distance([])), { over }) : [up, 0, 0, 0, 0] }) });
}
/** The skin of the hand in this grip, in the hand's terms: { pos, idx } with the points of the left hand. It is open at the wrist. */
export function skin(d, h, grip) {
  const i = d.names.indexOf('hand_l'), w = d.head.hand_l, pos = new Float64Array(d.count * 3), idx = [];
  for (let t = 0; t < d.idx.length; t += 3) if (d.main[d.idx[t]] === i && d.main[d.idx[t + 1]] === i && d.main[d.idx[t + 2]] === i) idx.push(d.idx[t], d.idx[t + 1], d.idx[t + 2]);
  for (const v of new Set(idx)) { const p = V().fromArray(d.pos, v * 3).sub(w).divideScalar(h.scale), by = grip.move.get(v) ?? [0, 0, 0]; pos.set([p.dot(h.d) + by[0], p.dot(h.n) - h.lift + by[1], p.dot(h.c) + by[2]], v * 3); }
  return { pos, idx };
}
/** How far a point in the hand's terms is from what a grip holds: see `far`. */
export const feels = (grip) => { const prop = ready(grip.what); return (x, y, z, cap) => far(prop, x, y, z, cap); };
/** For the tests: how well the hand is fused to the prop, in square units of the hand's own skin that lie inside it: { palm, fingers: [4], thumb }.
 *  With `web`, the webbing of this grip (web.js), what lies inside that counts too.
 *  What only touches along an edge counts for next to nothing, as it does in print. */
export function weld(d, h, grip, web = null) {
  const more = web ? distance([{ pts: Array.from({ length: web.pos.length / 3 }, (_, i) => V().fromArray(web.pos, i * 3)), idx: web.idx }]).whole[0] : null, m = model(d, h), prop = ready(grip.what), { pos: P, idx } = skin(d, h, grip), at = (v) => V().fromArray(P, v * 3), out = { palm: 0, fingers: [0, 0, 0, 0], thumb: 0 }, of = new Map([...m.map.fingers.map((r) => r.slice(1).flat()), m.map.thumb.flat()].flatMap((l, k) => l.map((v) => [v, k])));
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]];
    const [a, b, c] = v.map(at), u = b.clone().sub(a), q = c.clone().sub(a), area = u.clone().cross(q).length() / 2, n = Math.max(1, Math.ceil(Math.max(u.length(), q.length(), b.distanceTo(c)) / 0.35)); let hit = 0;
    for (let x = 0; x < n; x++) for (let y = 0; y < n - x; y++) { const p = a.clone().addScaledVector(u, (x + 1 / 3) / n).addScaledVector(q, (y + 1 / 3) / n); if (far(prop, p.x, p.y, p.z, 0.05) < 0 || (more && inside(more, p.x, p.y, p.z))) hit++; }
    const k = Math.max(...v.map((x) => of.get(x) ?? -1)), got = area * hit / (n * (n + 1) / 2); if (k < 0) out.palm += got; else if (k < 4) out.fingers[k] += got; else out.thumb += got;
  }
  return out;
}

// --- putting it on the figure ------------------------------------------------------------------------------------------------
const seats = new WeakMap();
/** Which points of a dressed body are those of the bare hands: found by where they lie at rest, as hands are never covered. */
function seat(bare, data) {
  if (seats.has(data)) return seats.get(data);
  const out = { l: new Map(), r: new Map() }, key = (p, v) => [0, 1, 2].map((k) => Math.round(p[v * 3 + k] * 200)).join(), all = new Map();
  for (let v = 0; v < data.count; v++) { const k = key(data.pos, v); if (all.has(k)) all.get(k).push(v); else all.set(k, [v]); }
  const left = moving(bare.hand.l);
  for (const s of 'lr') moving(bare.hand[s]).forEach((v, i) => out[s].set(left[i], data === bare ? [v] : all.get(key(bare.pos, v)) ?? []));
  for (const s in out) for (const [v, l] of out[s]) if (!l.length && !bare.lost?.['arm_' + s]) throw new Error(`grip.js: point ${v} of hand ${s} is not on the dressed body`);
  seats.set(data, out); return out;
}
/** Shape the hands of posed positions P (of `data`, the bare or dressed body) for the grips {l, r}; none leaves a hand at rest. `bare`: whose hands they are. */
export function applyGrips(body, data, P, grips, frames, bare = body.handed) {
  for (const s of 'lr') {
    if (!grips?.[s]) continue;
    const { d, n, c, scale } = frames[s], q = body.turn('hand_' + s), axes = [d, n, c].map((a) => a.clone().applyQuaternion(q).multiplyScalar(scale)), on = seat(bare, data)[s];
    for (const [v, by] of grips[s].move) for (const w of on.get(v)) for (let k = 0; k < 3; k++) { const a = axes[k]; P[w * 3] += a.x * by[k]; P[w * 3 + 1] += a.y * by[k]; P[w * 3 + 2] += a.z * by[k]; }
  }
  return P;
}
