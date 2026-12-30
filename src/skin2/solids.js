// The building blocks of the props (props.js and its props-*.js): closed solids of rather few points, { pts, idx, crisp }, in the terms of the prop: x sideways, y upright, z = x cross y.
// smooth.js makes them finer when they are drawn and exported: it runs facets into one another that fold less than `crisp` degrees and keeps the edges that fold more. So:
//   - what is round has 12 sides or more, and its bends go in steps of less than HARD degrees; what is flat meets at more than that and stays sharp;
//   - a flat face next to a rounded edge has a second line of points close to that edge, or the rounding would bulge the whole face.
import * as THREE from 'three';
import { V } from './ways.js';

/** Which edges stay: the sides of a round thing with 12 of them fold 30 degrees, a bevel 45. */
export const HARD = 35;
/** For what has no hard edges but those that fold right over: its bevels are rounded off. BENT: for a bar, which folds more than that on the inside of a tight corner. */
export const SOFT = 65, BENT = 80;

/** Rings of points joined up, closed at both ends. Every ring has the same number of points and is convex. */
export function loft(rings, crisp = HARD) {
  const n = rings[0].length, idx = [];
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; idx.push(a, b, b + n, a, b + n, a + n); }
  const top = (rings.length - 1) * n; for (let i = 1; i + 1 < n; i++) idx.push(0, i + 1, i, top, top + i, top + i + 1);
  return { pts: rings.flat(), idx, crisp };
}
/** The same solid with its points moved. */
export const moved = ({ pts, idx, crisp }, f) => ({ pts: pts.map(f), idx, crisp });
/** A ring round the upright axis: `n` corners, `r` from the middle of a side. */
export const round = (n, r, y) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * Math.PI, k = r / Math.cos(Math.PI / n); return V(Math.cos(a) * k, y, Math.sin(a) * k); });
/** A solid turned round the upright axis at `x`: [height, radius] from ring to ring. */
export const spun = (n, profile, { crisp = HARD, x = 0 } = {}) => loft(profile.map(([y, r]) => round(n, r, y).map((p) => p.setX(p.x + x))), crisp);
export const oblong = (x, z, y) => [V(-x, y, -z), V(x, y, -z), V(x, y, z), V(-x, y, z)];

/** The rounded end of a bar: how far out and how wide each ring is, in shares of its radius. */
const DOME = [[0.5, 0.87], [0.85, 0.53], [0.98, 0.2]];
/** The profile of a round bar from y = `a` to `b`, `r` thick, with rounded ends that stick out `out` times as far as they are thick. */
export const domed = (a, b, r, out = 1) => { const s = Math.sign(b - a), end = (y, way) => DOME.map(([h, w]) => [y + way * h * r * out, w * r]); return [...end(a + s * r * out, -s).reverse(), [a + s * r * out, r], [b - s * r * out, r], ...end(b - s * r * out, s)]; };
/** A line of [x, y] with its corners rounded off, `r` round (a number, or one for each corner), in steps of about 20 degrees. `closed`: the outline of something. */
export function rounded(line, r, closed = false) {
  const n = line.length, P = line.map(([x, y]) => new THREE.Vector2(x, y));
  return P.flatMap((p, i) => {
    const R = Array.isArray(r) ? r[i] : r; if (!R || (!closed && (i === 0 || i === n - 1))) return [[p.x, p.y]];
    const u = P[(i + n - 1) % n].clone().sub(p), v = P[(i + 1) % n].clone().sub(p), a = u.length(), b = v.length(); u.divideScalar(a); v.divideScalar(b);
    const bend = Math.PI - Math.acos(THREE.MathUtils.clamp(u.dot(v), -1, 1)); if (bend < 0.05) return [[p.x, p.y]];
    const cut = Math.min(R * Math.tan(bend / 2), 0.48 * a, 0.48 * b), k = cut / Math.tan(bend / 2), mid = u.clone().add(v).normalize().multiplyScalar(Math.hypot(cut, k)).add(p), from = p.clone().addScaledVector(u, cut).sub(mid), to = p.clone().addScaledVector(v, cut).sub(mid), steps = Math.max(2, Math.ceil(bend / 0.36)), turn = Math.atan2(from.x * to.y - from.y * to.x, from.dot(to));
    return Array.from({ length: steps + 1 }, (_, j) => { const t = from.clone().rotateAround(new THREE.Vector2(), turn * j / steps).add(mid); return [t.x, t.y]; });
  });
}
/** A round bar along a line in the x-y plane, `r` thick (a number, or one for each point), with mitred corners: run the line through `rounded` first. Where it runs along x it lies just like `tube`.
 *  `ends`: how far its rounded ends stick out in shares of its radius, 0 for one cut off flat. `wide`: how much thicker it is across the plane than in it. */
export function hose(line, r, { n = 12, ends = [0, 0], wide = 1, crisp = BENT } = {}) {
  const at = [], thick = [], add = (i, f) => { const [a, b] = [line[i], line[i + 1] ?? line[i]], of = (k) => (Array.isArray(r) ? r[k] : r); at.push(V(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)); thick.push(of(i) + ((of(i + 1) ?? of(i)) - of(i)) * f); };
  line.forEach((p, i) => { add(i, 0); const q = line[i + 1], l = q ? Math.hypot(q[0] - p[0], q[1] - p[1]) : 0, s = 0.6 * thick.at(-1); if (l > 4 * s) { if (i) add(i, s / l); if (i + 2 < line.length) add(i, 1 - s / l); } });      // a ring close to each bend, or the bend would dent the long straight part
  const R = (i) => thick[i], ring = (p, side, k) => round(n, k, 0).map((q) => p.clone().addScaledVector(side, q.x).setZ(q.z * wide));
  const rings = at.map((p, i) => {
    const a = (at[i - 1] ? p.clone().sub(at[i - 1]) : at[1].clone().sub(p)).normalize(), b = (at[i + 1] ? at[i + 1].clone().sub(p) : a.clone()).normalize(), m = a.clone().add(b).normalize(); return ring(p, V(-m.y, m.x).divideScalar(m.dot(a)), R(i));
  });
  const cap = (i, j, out) => { const way = at[i].clone().sub(at[j]).normalize(), side = i ? V(-way.y, way.x) : V(way.y, -way.x); return DOME.map(([h, w]) => ring(at[i].clone().addScaledVector(way, h * R(i) * out), side, w * R(i))); };
  return loft([...(ends[0] ? cap(0, 1, ends[0]).reverse() : []), ...rings, ...(ends[1] ? cap(at.length - 1, at.length - 2, ends[1]) : [])], crisp);
}
/** A round bar along the x axis: the axle of what swings, so it lies the same in the hand whichever way it hangs. */
export const tube = (r, half) => hose([[-half, 0], [half, 0]], r);

/** An oblong with round corners, half `x` by half `y`, drawn in by `d` all round: `turns` steps to a corner, and a point on each side of it to keep the sides straight. */
export const corners = (x, y, r, d = 0, turns = 3) => {
  const c = Math.max(0.12, r - d), sx = Math.min(r * 0.6, (x - r) * 0.5), sy = Math.min(r * 0.6, (y - r) * 0.5);
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([a, b], k) => {
    const arc = Array.from({ length: turns + 1 }, (_, i) => { const t = (k + i / turns) * Math.PI / 2; return [a * (x - d - c) + Math.cos(t) * c, b * (y - d - c) + Math.sin(t) * c]; }), before = k % 2 ? [a * (x - d - c - sx), b * (y - d)] : [a * (x - d), b * (y - d - c - sy)], after = k % 2 ? [a * (x - d), b * (y - d - c - sy)] : [a * (x - d - c - sx), b * (y - d)];
    return [before, ...arc, after];
  });
};
/** A box with round corners and soft edges, half `x` by half `y` round the middle [cx, cy]; `edges`: [how far along z, how far in from the side], from the back to the front. */
export function cushion([cx, cy], x, y, r, edges, turns = 3) {
  const s = Math.min(r * 0.5, Math.min(x, y) * 0.3), rows = [], first = edges[0], last = edges.at(-1), long = (a, b) => a[1] === b[1] && Math.abs(a[0] - b[0]) > 2.5 * s;
  const mid = Math.min(x, y) * 0.5; rows.push([first[0], mid], [first[0], first[1] + s]); edges.forEach((e, i) => { rows.push(e); const f = edges[i + 1]; if (f && long(e, f)) { const w = Math.sign(f[0] - e[0]) * s; rows.push([e[0] + w, e[1]], [f[0] - w, e[1]]); } }); rows.push([last[0], last[1] + s], [last[0], mid]);      // `mid`: a ring half way in, as long triangles across a face would show
  return loft(rows.map(([z, d]) => corners(x, y, r, d, turns).map(([a, b]) => V(cx + a, cy + b, z))), SOFT);
}

/** A flat piece cut to an outline in the x-y plane (any shape, anticlockwise, with holes if need be), `t` thick, its edges bevelled. */
export function slab(outline, t, bevel = 0.4, holes = [], crisp = HARD) {
  const loops = [outline, ...holes.map((h) => h.toReversed())].map((l) => l.map(([x, y]) => new THREE.Vector2(x, y)));
  const inset = (l) => l.map((p, i) => {
    const a = p.clone().sub(l.at(i - 1)).normalize(), b = l[(i + 1) % l.length].clone().sub(p).normalize(), m = new THREE.Vector2(-a.y - b.y, a.x + b.x).normalize();
    return p.clone().addScaledVector(m, bevel / Math.max(0.5, m.x * -a.y + m.y * a.x));
  });
  const small = loops.map(inset), n = loops.flat().length, at = (ls, z) => ls.flat().map((p) => V(p.x, p.y, z)), idx = [];
  const pts = [...at(small, -t / 2), ...at(loops, -t / 2 + bevel), ...at(loops, t / 2 - bevel), ...at(small, t / 2)];
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(small[0], small.slice(1))) idx.push(a, c, b, a + 3 * n, b + 3 * n, c + 3 * n);
  let o = 0; for (const l of loops) { for (let i = 0; i < l.length; i++) for (let r = 0; r < 3; r++) { const a = r * n + o + i, b = r * n + o + (i + 1) % l.length; idx.push(a, b, b + n, a, b + n, a + n); } o += l.length; }
  return { pts, idx, crisp };
}
