// Helpers the mods share: finding the outside of whatever is worn, so a mod can lie on any garment without knowing it.
// Only mods.js and its mods-*.js modules import this.

const { hypot, min, max, sqrt, cos, sin } = Math;

/** The parts an item puts on, for these worn items (an item's parts may be a function of what is worn). */
export const partsOf = (item, worn) => (!item ? [] : typeof item.parts === 'function' ? item.parts(worn) : item.parts);

/** Bounding box of a solid, for quick rejection. */
const boxes = new WeakMap();
function boxOf(g) {
  if (!boxes.has(g)) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < g.pos.length; i++) { lo[i % 3] = min(lo[i % 3], g.pos[i]); hi[i % 3] = max(hi[i % 3], g.pos[i]); }
    boxes.set(g, { lo, hi });
  }
  return boxes.get(g);
}
/** Does the ray o + t d (t >= 0) pass through the box? */
function rayBox({ lo, hi }, o, d) {
  let t0 = 0, t1 = 1e9;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-12) { if (o[k] < lo[k] || o[k] > hi[k]) return false; continue; }
    let a = (lo[k] - o[k]) / d[k], b = (hi[k] - o[k]) / d[k];
    if (a > b) [a, b] = [b, a];
    t0 = max(t0, a); t1 = min(t1, b);
    if (t0 > t1) return false;
  }
  return true;
}
/**
 * First hit of the ray o + t d on any of the solids: { t, at, normal, i } (i is the solid's index), or null.
 * Only faces the ray meets from outside count, so a ray that starts inside one solid still finds the next one's skin.
 */
export function cast(solids, o, d) {
  let best = null;
  solids.forEach((g, i) => {
    if (!g || !rayBox(boxOf(g), o, d)) return;
    const { pos, idx } = g;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const e1 = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], e2 = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const facing = n[0] * d[0] + n[1] * d[1] + n[2] * d[2];
      if (facing >= 0) continue; // a back face
      const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
      if (Math.abs(det) < 1e-12) continue;
      const s = [o[0] - pos[a], o[1] - pos[a + 1], o[2] - pos[a + 2]], u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det;
      if (u < 0 || u > 1) continue;
      const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
      if (v < 0 || u + v > 1) continue;
      const tt = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
      if (tt > 0 && (!best || tt < best.t)) { const l = hypot(...n); best = { t: tt, normal: n.map((k) => k / l), i }; }
    }
  });
  if (best) best.at = o.map((v, k) => v + d[k] * best.t);
  return best;
}
/** The point where a ray from `from` towards `to` first meets the solids, or null. */
export function hitToward(solids, from, to) {
  const d = to.map((v, k) => v - from[k]), l = hypot(...d);
  return cast(solids, from, d.map((v) => v / l));
}
/** Is any vertex of the solids within r of p? */
export function near(solids, p, r) {
  const r2 = r * r;
  for (const g of solids) {
    const { lo, hi } = boxOf(g);
    if (p[0] < lo[0] - r || p[1] < lo[1] - r || p[2] < lo[2] - r || p[0] > hi[0] + r || p[1] > hi[1] + r || p[2] > hi[2] + r) continue;
    for (let i = 0; i < g.pos.length; i += 3) { const dx = g.pos[i] - p[0], dy = g.pos[i + 1] - p[1], dz = g.pos[i + 2] - p[2]; if (dx * dx + dy * dy + dz * dz < r2) return true; }
  }
  return false;
}
/** Rotate p by Euler degrees [x, y, z] (order Y, X, Z: yaw, then nod, then roll). */
export function turnPoint(p, [rx, ry, rz]) {
  const D = Math.PI / 180, [cx, sx, cy, sy, cz, sz] = [cos(rx * D), sin(rx * D), cos(ry * D), sin(ry * D), cos(rz * D), sin(rz * D)];
  let [x, y, z] = p;
  [x, y] = [x * cz - y * sz, x * sz + y * cz];         // roll
  [y, z] = [y * cx - z * sx, y * sx + z * cx];         // nod
  [x, z] = [x * cy + z * sy, -x * sy + z * cy];        // yaw
  return [x, y, z];
}
export const dist = (a, b) => sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
/** A small memo keyed on several objects (items, which are stable). */
export function memo(fn) {
  const store = new Map();
  return (...keys) => {
    const k = keys.map((o) => (o == null ? '-' : idOf(o))).join('|');
    if (!store.has(k)) store.set(k, fn(...keys));
    return store.get(k);
  };
}
const ids = new WeakMap(); let next = 1;
const idOf = (o) => (typeof o !== 'object' ? String(o) : (ids.has(o) ? ids.get(o) : (ids.set(o, next++), ids.get(o))));
