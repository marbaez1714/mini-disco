// The webbing between a hand and what it holds: it fills what is too narrow to print well, so the two come out as one solid lump there
// and nothing hangs on by an edge. That is the creases where the fingers and the palm lie against the prop, slits between them and the prop,
// between two fingers on it, and air shut in behind them.
//
// It is worked out from the shapes as they are, for any hand and any prop: a rounded fillet of radius ROUND wherever the two come close, as
// if the corner between them had been smoothed with a fingertip, and then drawn in by INSET all round, so that only what is inside a slit or
// deep in a corner stays and the outline of the hand is as it was. It runs out to nothing by itself further off. Like the grips it is in the
// hand's own terms (see grip.js), so it is worked out once for each grip and does for both hands.
import { surfaceNets, thin } from '../skin/mesh.js';
import { feels, skin, weld } from './grip.js';
import { Tree } from './tree.js';

/** How round the corner between hand and prop is filled, in units of the man's hand (1 is 0.33 mm in print). A slit up to about 0.7 of this wide is filled right through. */
export const ROUND = 0.9;
/** How far the webbing is then drawn in from the air, so that it lies behind the edges of the fingers and the prop instead of standing out around them. More is neater, less is stronger:
 *  a hold with less than ENOUGH of the hand fused to the prop (square units, 9 to a square mm) is drawn in less, by EASE at a time. */
export const INSET = 0.4;
const ENOUGH = 30, EASE = 0.1;
const FULL = 1.5;                      // 2 is a true round; lower fills the corner more and closes wider slits
const STEP = 0.3, UNDER = 0.1, FLAT = 0.02, CAP = Math.fround(ROUND + STEP), WRIST = 0.4, BLOCK = 4;      // the grid; how far inside shut-in air counts as; how flat its facets are; where the hand begins

/** The webbing for a grip on body `d`: a closed solid { pos, idx } in the hand's terms, or null if there is nothing to fill. */
export const web = (d, h, grip) => (grip.web === undefined ? (grip.web = tight(make(skin(d, h, grip), feels(grip)), (w) => { const { palm, fingers, thumb } = weld(d, h, grip, w); return palm + thumb + fingers.reduce((a, b) => a + b); })) : grip.web);

/** The webbing drawn in as far as the hold can spare. `at` gives it for an inset, `fused` how much of the hand it then joins to the prop. */
function tight(at, fused) { let w = null; for (let inset = INSET; inset > -0.01; inset -= EASE) { w = at(inset); if (w && fused(w) >= ENOUGH) break; } return w; }
/** What gives the webbing for any inset. */
function make(hand, prop) {
  const { pos: P, idx } = hand, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; }
  lo[0] = Math.max(lo[0], WRIST); const o = lo.map((x) => x - CAP), [nx, ny, nz] = hi.map((x, k) => Math.ceil((x + CAP - o[k]) / STEP) + 1), all = nx * ny * nz, sy = nx, sz = nx * ny;
  // how far every place is from the prop and from the hand, less than 0 inside; CAP stands for further than matters
  const dp = new Float32Array(all).fill(CAP), dh = new Float32Array(all).fill(CAP), within = insideRows(hand, o, [nx, ny, nz]), tree = new Tree(hand), near = [];
  const wide = BLOCK * STEP * Math.sqrt(3) / 2, reach = CAP + wide, hits = (x, y, z, most) => { let best = most * most; tree.near(x, y, z, (t) => { const l = apart(P, idx, t * 3, x, y, z); return l < best ? (best = l) : best; }, best); return Math.sqrt(best); };
  for (let c = 0; c < nz; c += BLOCK) for (let b = 0; b < ny; b += BLOCK) for (let a = 0; a < nx; a += BLOCK) {      // most blocks are too far from one of the two
    const x = o[0] + (a + (BLOCK - 1) / 2) * STEP, y = o[1] + (b + (BLOCK - 1) / 2) * STEP, z = o[2] + (c + (BLOCK - 1) / 2) * STEP; if (prop(x, y, z, reach) >= reach || hits(x, y, z, reach) >= reach) continue;
    for (let k = c; k < Math.min(nz, c + BLOCK); k++) for (let j = b; j < Math.min(ny, b + BLOCK); j++) for (let i = a, n = a + j * sy + k * sz, last = CAP; i < Math.min(nx, a + BLOCK); i++, n++) {
      const x = o[0] + i * STEP, y = o[1] + j * STEP, z = o[2] + k * STEP, l = dp[n] = prop(x, y, z, CAP); if (l >= CAP) { last = CAP; continue; }
      last = hits(x, y, z, Math.min(CAP, last + STEP + 1e-6)); if (last < CAP) { dh[n] = within[n] ? -last : last; near.push(n); }      // no further than from the place before it, and a step
    }
  }
  const d = dp.map((x, n) => Math.min(x, dh[n]));
  const v = new Float32Array(all).fill(STEP);
  for (const n of near) { const a = Math.max(0, ROUND - dp[n]), b = Math.max(0, ROUND - dh[n]); v[n] = ROUND - (a ** FULL + b ** FULL) ** (1 / FULL); }
  // not on the far side of a thin wall (the rim of a phone), where the way to the hand is through the prop: there both are left behind in the same direction
  const slope = (f, n) => { const g = [1, sy, sz].map((s) => (f[n + s] ?? CAP) - (f[n - s] ?? CAP)), l = Math.hypot(...g) || 1; return g.map((x) => x / l); };
  for (const n of near) if (v[n] < 0 && d[n] > -2 * STEP) { const a = slope(dp, n), b = slope(dh, n), k = Math.min(1, Math.max(0, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] - 0.6) / 0.25)); v[n] += k * (Math.max(v[n], d[n]) - v[n]); }
  // air shut in: whatever cannot be reached from outside
  const open = new Uint8Array(all), todo = []; for (let n = 0; n < all; n++) if (d[n] >= CAP) { open[n] = 1; todo.push(n); }
  while (todo.length) { const n = todo.pop(), i = n % nx, j = Math.floor(n / sy) % ny, k = Math.floor(n / sz); for (const [m, ok] of [[n - 1, i > 0], [n + 1, i < nx - 1], [n - sy, j > 0], [n + sy, j < ny - 1], [n - sz, k > 0], [n + sz, k < nz - 1]]) if (ok && !open[m] && d[m] > 0 && v[m] > 0) { open[m] = 1; todo.push(m); } }
  for (const n of near) if (d[n] > 0 && !open[n]) v[n] = Math.min(v[n], -UNDER);
  // for drawing it in from the air: how far inside each place is, measured from where v turns between two places, and from there on from place to place
  const deep = new Float32Array(all).fill(CAP), into = near.filter((n) => v[n] < 0), ways = [1, sy, sz];
  for (const n of into) { let sum = 0; for (const w of ways) { let l = Infinity; for (const m of [n - w, n + w]) if (v[m] > 0) l = Math.min(l, STEP * v[n] / (v[n] - v[m])); if (l < Infinity) sum += 1 / Math.max(l, 1e-3) ** 2; } if (sum) deep[n] = -1 / Math.sqrt(sum); }
  const edge = new Set(into.filter((n) => deep[n] < 0)); for (const n of edge) deep[n] = -deep[n];
  for (let turn = 0; turn < 4; turn++) for (const n of turn % 2 ? into.toReversed() : into) {
    if (edge.has(n)) continue; const l = ways.map((w) => Math.min(v[n - w] < 0 ? deep[n - w] : CAP, v[n + w] < 0 ? deep[n + w] : CAP)).sort((a, b) => a - b); let x = l[0] + STEP;
    if (x > l[1]) { x = (l[0] + l[1] + Math.sqrt(Math.max(0, 2 * STEP * STEP - (l[0] - l[1]) ** 2))) / 2; if (x > l[2]) { const t = l[0] + l[1] + l[2]; x = (t + Math.sqrt(Math.max(0, t * t - 3 * (l[0] ** 2 + l[1] ** 2 + l[2] ** 2 - STEP * STEP)))) / 3; } }
    if (x < deep[n]) deep[n] = x;
  }
  const where = (x, y, z) => { const n = Math.round((x - o[0]) / STEP) + Math.round((y - o[1]) / STEP) * sy + Math.round((z - o[2]) / STEP) * sz; return (d[n] > 0 ? 1 : 0) | (dh[n] < -0.1 ? 2 : 0) | (prop(x, y, z, 1) < -0.06 ? 4 : 0); };
  return (inset) => {
    const u = new Float32Array(all).fill(STEP); for (const n of near) u[n] = Math.max(inset + (v[n] < 0 ? -deep[n] : v[n]), dp[n] - ROUND, dh[n] - ROUND, WRIST - (o[0] + (n % nx) * STEP));
    const net = surfaceNets({ nx, ny, nz, o, h: STEP, v: u }); return net.idx.length ? joined(thin(net, FLAT), where) : null;
  };
}
/** Which places of the grid are in the hand. It is open at the wrist, so this looks towards the fingertips: the way out there always goes through skin. */
function insideRows({ pos: P, idx }, o, [nx, ny, nz]) {
  const out = new Uint8Array(nx * ny * nz), rows = new Map(), dy = 0.0127, dz = 0.0071;      // a little off the grid, so as not to run along an edge
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], y = [P[a + 1], P[b + 1], P[c + 1]], z = [P[a + 2], P[b + 2], P[c + 2]], area = (y[1] - y[0]) * (z[2] - z[0]) - (y[2] - y[0]) * (z[1] - z[0]); if (Math.abs(area) < 1e-9) continue;
    for (let k = Math.max(0, Math.ceil((Math.min(...z) - o[2] - dz) / STEP)); k < nz && o[2] + dz + k * STEP <= Math.max(...z); k++) for (let j = Math.max(0, Math.ceil((Math.min(...y) - o[1] - dy) / STEP)); j < ny && o[1] + dy + j * STEP <= Math.max(...y); j++) {
      const Y = o[1] + dy + j * STEP, Z = o[2] + dz + k * STEP, u = ((Y - y[0]) * (z[2] - z[0]) - (y[2] - y[0]) * (Z - z[0])) / area, w = ((y[1] - y[0]) * (Z - z[0]) - (Y - y[0]) * (z[1] - z[0])) / area; if (u < 0 || w < 0 || u + w > 1) continue;
      const r = j + k * ny; if (!rows.has(r)) rows.set(r, []); rows.get(r).push([P[a] + u * (P[b] - P[a]) + w * (P[c] - P[a]), Math.sign(area)]);
    }
  }
  for (const [r, l] of rows) { l.sort((a, b) => b[0] - a[0]); let q = 0, turns = 0; for (let i = nx - 1; i >= 0; i--) { const x = o[0] + i * STEP; while (q < l.length && l[q][0] > x) turns += l[q++][1]; out[r * nx + i] = turns !== 0 ? 1 : 0; } }
  return out;
}
/** The square of how far a point is from the triangle at `t` in the list. */
function apart(P, idx, t, x, y, z) {
  const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], px = x - P[a], py = y - P[a + 1], pz = z - P[a + 2];
  const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, pu = px * ux + py * uy + pz * uz, pv = px * vx + py * vy + pz * vz, pp = px * px + py * py + pz * pz, det = uu * vv - uv * uv;
  if (det > 1e-12) { const s = (vv * pu - uv * pv) / det, w = (uu * pv - uv * pu) / det; if (s >= 0 && w >= 0 && s + w <= 1) return Math.max(0, pp - s * pu - w * pv); }
  const s = pu <= 0 || uu === 0 ? 0 : pu >= uu ? 1 : pu / uu, w = pv <= 0 || vv === 0 ? 0 : pv >= vv ? 1 : pv / vv, ee = uu - 2 * uv + vv, e = uu - uv - pu + pv, m = e <= 0 || ee === 0 ? 0 : e >= ee ? 1 : e / ee, qq = pp - 2 * pu + uu;      // along each side
  return Math.max(0, Math.min(pp + s * (s * uu - 2 * pu), pp + w * (w * vv - 2 * pv), qq + m * (m * ee - 2 * e)));
}
/** Leaves out the pieces that join nothing: that do not show, or are not in both the hand and the prop. `where`: 1 outside, 2 in the hand, 4 in the prop. */
function joined({ pos, idx }, where) {
  const root = Int32Array.from({ length: pos.length / 3 }, (_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }; for (let t = 0; t < idx.length; t += 3) { root[find(idx[t])] = find(idx[t + 1]); root[find(idx[t + 1])] = find(idx[t + 2]); }
  const seen = new Uint8Array(root.length); for (let i = 0; i < root.length; i++) seen[find(i)] |= where(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  const map = new Int32Array(root.length).fill(-1), P = [], I = []; for (const i of idx) { if (seen[find(i)] !== 7) continue; if (map[i] < 0) { map[i] = P.length / 3; P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); } I.push(map[i]); }
  return I.length ? { pos: P, idx: I } : null;
}
