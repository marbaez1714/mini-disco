// Signed distance modelling kit: one continuous body, sculpted from soft shapes, in its bind pose.
//
// A field is a plain function (x, y, z) => distance: negative inside, positive outside, roughly the
// real distance to the surface near it. Fields are built from primitives, moved into a bone's bind
// frame, and fused with smooth unions so muscles flow into each other with no seams.
//
// HOW A GARMENT IS MADE (the next step)
//   A garment is another field built from the body field itself, so it fits by construction:
//     shirt = meet(offset(body, ease), region)   // cloth `ease` off the skin, kept only where `region` says
//   It is solid all the way in, not a thin shell: sturdier to polygonise and to print, and the body inside
//   is hidden on screen and merged away at export. (A hollow `cut(outer, inner)` shell also works.)
//   `region` is an ordinary field (half spaces, capsules round the arms) with soft edges, so hems and
//   cuffs come out round. Folds, seams, pockets and buttons are `relief` on the garment; a loose skirt or
//   coat tail is extra volume added with `blend`. The garment is polygonised exactly like the body and
//   each of its vertices copies the skin weights of the nearest body point (src/skin/weights.js
//   `transferWeights`), so it bends with the same bones and never drifts off the body. Bake it like the body
//   (src/skin/bake.mjs) into its own data file. On screen it is a second SkinnedMesh on the same skeleton.
//   For export, concatenate the posed body and garment meshes and call solidify (src/skin/mesh.js) once:
//   winding numbers add, so the pass unions them, drops the body hidden inside, and absorbs any place
//   where skin pokes through cloth at a deep bend. Hats, glasses and held things stay rigid parts on one
//   bone (solid.js bakeParts) and buildStl unions them as now. Keep cloth at least one polygoniser cell
//   (0.3 units) off the body in the bind pose, or skin shows through the cloth on screen at the bends.

const { sqrt, abs, min, max } = Math;
export const len = (x, y, z) => sqrt(x * x + y * y + z * z);

// --- primitives -------------------------------------------------------------------------------
export const sphere = ([cx, cy, cz], r) => (x, y, z) => len(x - cx, y - cy, z - cz) - r;

/** Ellipsoid (a close bound, exact on the surface). */
export function ellipsoid([cx, cy, cz], [a, b, c]) {
  const a2 = a * a, b2 = b * b, c2 = c * c, m = min(a, b, c);
  return (x, y, z) => {
    const px = x - cx, py = y - cy, pz = z - cz;
    const k0 = sqrt((px * px) / a2 + (py * py) / b2 + (pz * pz) / c2), k1 = sqrt((px * px) / (a2 * a2) + (py * py) / (b2 * b2) + (pz * pz) / (c2 * c2));
    return k1 < 1e-9 ? -m : (k0 * (k0 - 1)) / k1;
  };
}

/** Cone with round ends: radius r1 at a, r2 at b (exact). r1 = r2 is a capsule. */
export function roundCone(a, b, r1, r2 = r1) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], t = px * bx + py * by + pz * bz, u = t - l2;
    const qx = px * l2 - bx * t, qy = py * l2 - by * t, qz = pz * l2 - bz * t, x2 = qx * qx + qy * qy + qz * qz, y2 = t * t * l2, z2 = u * u * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(u) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(t) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
    return (sqrt(x2 * a2 * il2) + t * rr) * il2 - r1;
  };
}
export const capsule = (a, b, r) => roundCone(a, b, r, r);

/** Box with rounded edges, `h` half sizes (outer), `r` edge radius. */
export function roundBox([cx, cy, cz], [hx, hy, hz], r) {
  return (x, y, z) => {
    const qx = abs(x - cx) - hx + r, qy = abs(y - cy) - hy + r, qz = abs(z - cz) - hz + r;
    return len(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
  };
}

/**
 * A limb or trunk swept along the local y axis through elliptical cross-sections.
 * rows: [y, halfWidthX, front (+z), back (-z), centreX = 0, centreZ = 0], in any order. Catmull-Rom between rows, so the
 * outline is smooth; the ends are rounded off by `cap`. `front` > 2 squares off the front half (a face is flatter
 * than an ellipse). Not an exact distance on steep slopes, but close.
 */
export function loft(rows, cap = 1, { front = 2 } = {}) {
  const R = [...rows].sort((p, q) => p[0] - q[0]).map((r) => [r[0], r[1], r[2], r[3], r[4] ?? 0, r[5] ?? 0]), n = R.length, y0 = R[0][0], y1 = R[n - 1][0];
  const at = (i) => R[Math.max(0, Math.min(n - 1, i))], cr = (p0, p1, p2, p3, t) => {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  const s = [0, 0, 0, 0, 0];
  return (x, y, z) => {
    const yy = Math.max(y0, Math.min(y1, y));
    let i = 0; while (i < n - 2 && R[i + 1][0] < yy) i++;
    const A = at(i - 1), B = at(i), C = at(i + 1), D = at(i + 2), t = (yy - B[0]) / (C[0] - B[0] || 1);
    for (let k = 0; k < 4; k++) s[k] = Math.max(0.05, cr(A[k + 1], B[k + 1], C[k + 1], D[k + 1], t));
    s[3] = cr(A[4], B[4], C[4], D[4], t); s[4] = cr(A[5], B[5], C[5], D[5], t); // centres may go negative
    const pz = z - s[4], a = s[0], c = pz >= 0 ? s[1] : s[2], px = x - s[3];
    let side;
    if (front !== 2 && pz > 0) side = ((abs(px / a) ** front + (pz / c) ** front) ** (1 / front) - 1) * min(a, c);
    else { const k0 = sqrt((px * px) / (a * a) + (pz * pz) / (c * c)), k1 = sqrt((px * px) / (a * a * a * a) + (pz * pz) / (c * c * c * c)); side = k1 < 1e-9 ? -min(a, c) : (k0 * (k0 - 1)) / k1; }
    return smax(smax(side, y0 - y, cap), y - y1, cap);
  };
}

// --- combining ---------------------------------------------------------------------------------
/** Smooth minimum: a fillet of about k where two surfaces meet. */
export function smin(a, b, k) {
  if (k <= 0) return min(a, b);
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
}
export const smax = (a, b, k) => -smin(-a, -b, k);

export const union = (...f) => (x, y, z) => { let d = Infinity; for (const g of f) d = min(d, g(x, y, z)); return d; };
/** Smooth union of any number of fields. */
export const blend = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
/** Carve b out of a. */
export const cut = (a, b, k = 0) => (x, y, z) => smax(a(x, y, z), -b(x, y, z), k);
/** Keep only where a and b overlap. */
export const meet = (a, b, k = 0) => (x, y, z) => smax(a(x, y, z), b(x, y, z), k);
/** Grow (or with a negative amount shrink) a field: the basis of a garment shell. */
export const offset = (f, d) => (x, y, z) => f(x, y, z) - d;

/**
 * Fine relief: small bumps (+) and grooves (-) pressed into a surface with a tight fillet. Each item is
 * [sign, field]; only evaluated near the surface so a face full of detail stays cheap.
 */
export function relief(f, k, items, near = 1.5) {
  return (x, y, z) => {
    let d = f(x, y, z);
    if (d > near || d < -near) return d;
    for (const [s, g] of items) d = s > 0 ? smin(d, g(x, y, z), k) : smax(d, -g(x, y, z), k);
    return d;
  };
}

// --- placing -----------------------------------------------------------------------------------
/** Evaluate f in a frame given by a column-major 4x4 matrix (three.js Matrix4.elements): f is modelled in that frame. */
export function inFrame(f, m) {
  // Rigid frames only: the inverse is the transpose of the rotation.
  const [a, b, c, , d, e, g, , h, i, j, , tx, ty, tz] = m;
  return (x, y, z) => {
    const px = x - tx, py = y - ty, pz = z - tz;
    return f(a * px + b * py + c * pz, d * px + e * py + g * pz, h * px + i * py + j * pz);
  };
}
export const move = (f, [dx, dy, dz]) => (x, y, z) => f(x - dx, y - dy, z - dz);
/** Scale by different amounts per axis: the result is a conservative distance. */
export const stretch = (f, [sx, sy, sz]) => { const m = min(sx, sy, sz); return (x, y, z) => f(x / sx, y / sy, z / sz) * m; };
/** Turn about an axis through the origin by angle (radians). */
export function turn(f, [ax, ay, az], angle) {
  const l = len(ax, ay, az), x0 = ax / l, y0 = ay / l, z0 = az / l, c = Math.cos(-angle), s = Math.sin(-angle), t = 1 - c;
  const m = [t * x0 * x0 + c, t * x0 * y0 - s * z0, t * x0 * z0 + s * y0, t * x0 * y0 + s * z0, t * y0 * y0 + c, t * y0 * z0 - s * x0, t * x0 * z0 - s * y0, t * y0 * z0 + s * x0, t * z0 * z0 + c];
  return (x, y, z) => f(m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z);
}
/** Same shape on the other side: x -> -x. */
export const mirror = (f) => (x, y, z) => f(-x, y, z);
/** Both sides at once (one evaluation). */
export const both = (f) => (x, y, z) => f(abs(x), y, z);
/**
 * Skip a costly field far from it. `c`, `r` is a sphere that holds the whole shape; outside it plus `pad`
 * the distance to the sphere stands in (a safe underestimate).
 */
export function bounded(f, [cx, cy, cz], r, pad = 2.5) {
  return (x, y, z) => { const d = len(x - cx, y - cy, z - cz) - r; return d > pad ? d : f(x, y, z); };
}

/** Like bounded, with any cheap enclosing field (a capsule round a limb). */
export function within(f, shell, pad = 2.5) {
  return (x, y, z) => { const d = shell(x, y, z); return d > pad ? d : f(x, y, z); };
}

/** Gradient by central differences (unnormalised). */
export function gradient(f, x, y, z, e = 0.02) {
  return [(f(x + e, y, z) - f(x - e, y, z)) / (2 * e), (f(x, y + e, z) - f(x, y - e, z)) / (2 * e), (f(x, y, z + e) - f(x, y, z - e)) / (2 * e)];
}
