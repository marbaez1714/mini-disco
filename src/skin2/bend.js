// Bending without creases. Skinning alone folds the armpit into slivers, pinches the groin and dents the outer hip when a
// limb goes far. So the skinned shape is only the first guess: from there every point settles where the edges around it
// keep the length and direction they had at rest, turned with the body (as-rigid-as-possible). Struts straight through
// the body do the same for its thickness, so an elbow bends round without going thin. Where a point and its neighbours
// follow a single bone (hands, feet, head, the middle of a limb) nothing moves.
// Works on any closed mesh with skin weights: the bare body and the dressed one. All of it is plain sums in a fixed order,
// so the screen, the export and the tests get the same shape.
import * as THREE from 'three';
import { Tree } from './tree.js';

const HOLD = 0.05;       // pull back to the skinned place, near a joint
const CLOTH = 2;         // the same for a dressed body: its clothes already went along with the skin (see follow)
const FIRM = 4;          // the same where one bone has the skin to itself
const HARD = 1e4;        // the same for a hard piece (a helmet, a knee pad: lump over 1), which keeps its shape
const SPREAD = 3;        // rings of the mesh the turn at a joint is spread over
const STRUT = 0.5;       // how much a strut counts next to an edge
const ROUNDS = 3;        // times the turns are fitted again to the settled shape
const STILL = 1e-4;      // a turn that still changes by less than this (radians) fits

const made = new WeakMap();

function prepare(d) {
  const { count: n, idx, pos, si, sw } = d, ring = Array.from({ length: n }, () => new Set());
  for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = idx[t + k], b = idx[t + (k + 1) % 3]; ring[a].add(b); ring[b].add(a); }
  const all = ring.map((r) => new Set(r)); addStruts(d, all);
  const at = new Uint32Array(n + 1), to = []; all.forEach((s, v) => { to.push(...s); at[v + 1] = to.length; });
  // The share of each bone in each point's turn: the skin weights, spread over a few rings.
  let bones = 0; for (const b of si) bones = Math.max(bones, b + 1);
  let W = new Float64Array(n * bones); const top = new Float64Array(n);
  for (let v = 0; v < n; v++) { for (let k = 0; k < 4; k++) W[v * bones + si[v * 4 + k]] += sw[v * 4 + k]; for (let b = v * bones; b < (v + 1) * bones; b++) if (W[b] > top[v]) top[v] = W[b]; }
  for (let p = 0; p < SPREAD; p++) {
    const X = new Float64Array(n * bones);
    for (let v = 0; v < n; v++) {
      const o = v * bones, l = ring[v].size || 1; for (const w of ring[v]) for (let b = 0, i = w * bones; b < bones; b++) X[o + b] += W[i + b];
      for (let b = o; b < o + bones; b++) X[b] = (W[b] + X[b] / l) / 2;
    }
    W = X;
  }
  const from = new Uint32Array(n + 1), bone = [], part = [];      // flat: those of v are from[v] and on, the largest first
  for (let v = 0; v < n; v++) { const l = []; for (let b = 0; b < bones; b++) if (W[v * bones + b] > 1e-4) l.push([b * 4, W[v * bones + b]]); for (const [b, w] of l.sort((a, b) => b[1] - a[1] || a[0] - b[0])) { bone.push(b); part.push(w); } from[v + 1] = bone.length; }
  const hold = new Float64Array(n), sum = new Float64Array(n), c = new Float64Array(to.length), ends = [], pull = [], edge = [];      // every edge once: its two points, how much it counts, and where it goes at rest
  for (let v = 0; v < n; v++) {
    let m = top[v]; for (const w of ring[v]) m = Math.min(m, top[w]);
    const x = Math.min(1, Math.max(0, (m - 0.85) / 0.14)); const h = d.sink ? CLOTH : HOLD; hold[v] = d.lump?.[v] > 1 ? HARD : h + (FIRM - h) * x * x * (3 - 2 * x); sum[v] = hold[v];
    for (let j = at[v]; j < at[v + 1]; j++) {
      const w = to[j], x = pos[v * 3] - pos[w * 3], y = pos[v * 3 + 1] - pos[w * 3 + 1], z = pos[v * 3 + 2] - pos[w * 3 + 2];
      c[j] = (ring[v].has(w) ? 1 : STRUT) / Math.max(0.3, Math.hypot(x, y, z)); sum[v] += c[j]; if (v < w) { ends.push(v, w); pull.push(c[j]); edge.push(x, y, z); }
    }
  }
  const flat = Uint32Array.from(to), m = { from, bone: Uint32Array.from(bone), part: Float64Array.from(part), hold, ends: Uint32Array.from(ends), c: Float64Array.from(pull), e: Float64Array.from(edge), solve: factor(at, flat, c, sum) }; made.set(d, m); return m;
}

/** The points in an order that keeps `factor` small: always next the one tied to the fewest others (approximate minimum degree, Amestoy et al. 1996).
 *  Taking a point out ties all its neighbours to each other: they are kept as one group, not as pairs. */
function order(at, to) {
  const n = at.length - 1, out = new Uint32Array(n), tie = Uint32Array.from(to), ties = new Uint32Array(n), deg = new Int32Array(n), gone = new Uint8Array(n), flag = new Int32Array(n).fill(-1), apart = new Int32Array(n), seen = new Int32Array(n).fill(-1), groups = Array.from({ length: n }, () => []), members = new Array(n).fill(null);
  // the points by how many others they are tied to: a chain for each number
  const first = new Int32Array(n + 1).fill(-1), next = new Int32Array(n), last = new Int32Array(n); let least = 0;
  const put = (v, d) => { deg[v] = d; const f = first[d]; next[v] = f; last[v] = -1; if (f >= 0) last[f] = v; first[d] = v; if (d < least) least = d; };
  const take = (v) => { const a = last[v], b = next[v]; if (a >= 0) next[a] = b; else first[deg[v]] = b; if (b >= 0) last[b] = a; };
  for (let v = n - 1; v >= 0; v--) { ties[v] = at[v + 1] - at[v]; put(v, ties[v]); }
  for (let k = 0; k < n; k++) {
    while (first[least] < 0) least++;
    const p = first[least], near = []; take(p); out[k] = p; gone[p] = 1; flag[p] = k;
    for (let j = at[p], e = j + ties[p]; j < e; j++) { const v = tie[j]; if (!gone[v] && flag[v] !== k) { flag[v] = k; near.push(v); } }
    for (const g of groups[p]) { for (const v of members[g]) if (!gone[v] && flag[v] !== k) { flag[v] = k; near.push(v); } members[g] = null; }
    groups[p] = null; members[p] = near;
    // how many of every other group are not in this one
    for (const v of near) {
      const l = groups[v]; let m = 0;
      for (const g of l) { const G = members[g]; if (!G) continue; l[m++] = g; if (seen[g] !== k) { seen[g] = k; let c = 0; for (const w of G) if (!gone[w]) G[c++] = w; G.length = apart[g] = c; } apart[g]--; }
      l.length = m;
    }
    for (const v of near) {
      const l = groups[v], s = at[v]; let c = s, m = 0; for (let j = s, e = s + ties[v]; j < e; j++) { const w = tie[j]; if (flag[w] !== k && !gone[w]) tie[c++] = w; } ties[v] = c - s;
      let d = c - s + near.length - 1; for (const g of l) if (apart[g] > 0) { d += apart[g]; l[m++] = g; } l.length = m; l.push(p); take(v); put(v, Math.min(d, n - k - 2));
    }
  }
  return out;
}

/** Where the points settle is one set of linear equations a round, and only its right side depends on the pose. So the left side is factored once per mesh
 *  (L D L', in the order above); solving is then two quick passes. Returns solve(b, x): three numbers a point, b is left alone. */
function factor(at, to, c, sum) {
  const n = sum.length, perm = order(at, to), place = new Uint32Array(n); perm.forEach((v, i) => { place[v] = i; });
  // which later column each one leads to, and how long each gets
  const up = new Int32Array(n).fill(-1), flag = new Int32Array(n), len = new Uint32Array(n), first = new Uint32Array(n + 1);
  for (let k = 0; k < n; k++) { flag[k] = k; const v = perm[k]; for (let j = at[v]; j < at[v + 1]; j++) for (let i = place[to[j]]; i < k && flag[i] !== k; i = up[i]) { if (up[i] < 0) up[i] = k; len[i]++; flag[i] = k; } }
  for (let k = 0; k < n; k++) first[k + 1] = first[k] + len[k];
  const row = new Uint32Array(first[n]), L = new Float64Array(first[n]), D = new Float64Array(n), Y = new Float64Array(n), todo = new Int32Array(n), path = new Int32Array(n); len.fill(0);
  for (let k = 0; k < n; k++) {
    let top = n; flag[k] = k; const v = perm[k]; let d = sum[v];
    for (let j = at[v]; j < at[v + 1]; j++) { let i = place[to[j]]; if (i > k) continue; Y[i] -= c[j]; let l = 0; for (; flag[i] !== k; i = up[i]) { path[l++] = i; flag[i] = k; } while (l > 0) todo[--top] = path[--l]; }
    for (; top < n; top++) { const i = todo[top], y = Y[i], end = first[i] + len[i]; Y[i] = 0; for (let p = first[i]; p < end; p++) Y[row[p]] -= L[p] * y; const l = y / D[i]; d -= l * y; row[end] = k; L[end] = l; len[i]++; }
    D[k] = d;
  }
  for (let k = 0; k < n; k++) D[k] = 1 / D[k]; for (let p = 0; p < row.length; p++) row[p] *= 3;
  const T = new Float64Array(n * 3);
  return (b, x) => {
    for (let k = 0; k < n; k++) { const i = k * 3, o = perm[k] * 3; T[i] = b[o]; T[i + 1] = b[o + 1]; T[i + 2] = b[o + 2]; }
    for (let k = 0, p = 0; k < n; k++) { const i = k * 3, X = T[i], Y = T[i + 1], Z = T[i + 2]; for (const end = first[k + 1]; p < end; p++) { const l = L[p], o = row[p]; T[o] -= l * X; T[o + 1] -= l * Y; T[o + 2] -= l * Z; } }
    for (let k = n - 1; k >= 0; k--) {
      const i = k * 3, d = D[k], o = perm[k] * 3; let X = T[i] * d, Y = T[i + 1] * d, Z = T[i + 2] * d;
      for (let p = first[k], end = first[k + 1]; p < end; p++) { const l = L[p], q = row[p]; X -= l * T[q]; Y -= l * T[q + 1]; Z -= l * T[q + 2]; }
      T[i] = x[o] = X; T[i + 1] = x[o + 1] = Y; T[i + 2] = x[o + 2] = Z;
    }
  };
}

/** Struts: each point tied to the three corners of the skin straight behind it. */
function addStruts({ count: n, idx, pos: P, lump }, all) {
  const N = new Float64Array(n * 3), T = idx.length / 3, E = new Float64Array(T * 9);
  for (let t = 0; t < T; t++) {
    const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    E.set([P[a], P[a + 1], P[a + 2], ux, uy, uz, vx, vy, vz], t * 9);
    for (const i of [a, b, c]) { N[i] += uy * vz - uz * vy; N[i + 1] += uz * vx - ux * vz; N[i + 2] += ux * vy - uy * vx; }
  }
  const tree = new Tree({ idx, pos: P }, lump && ((t) => lump[idx[t * 3]] > 1));
  for (let v = 0; v < n; v++) {
    if (lump?.[v] > 1) continue;
    const l = -Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1, dx = N[v * 3] / l, dy = N[v * 3 + 1] / l, dz = N[v * 3 + 2] / l; let near = Infinity, hit = -1;
    tree.along(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], dx, dy, dz, (t) => {
      if (idx[t * 3] === v || idx[t * 3 + 1] === v || idx[t * 3 + 2] === v) return near;
      const i = t * 9, ux = E[i + 3], uy = E[i + 4], uz = E[i + 5], vx = E[i + 6], vy = E[i + 7], vz = E[i + 8];
      const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-9) return near;
      const sx = P[v * 3] - E[i], sy = P[v * 3 + 1] - E[i + 1], sz = P[v * 3 + 2] - E[i + 2], a = (sx * px + sy * py + sz * pz) / det; if (a < 0 || a > 1) return near;
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, b = (dx * qx + dy * qy + dz * qz) / det; if (b < 0 || a + b > 1) return near;
      const r = (vx * qx + vy * qy + vz * qz) / det; if (r > 0.05 && (r < near || (r === near && t < hit))) { near = r; hit = t; } return near;
    });
    if (hit >= 0) for (let k = 0; k < 3; k++) { const w = idx[hit * 3 + k]; all[v].add(w); all[w].add(v); }
  }
}

/** How far each point of the skinned shape P should move. `turns`: x, y, z, w of every bone's turn. */
export function unfold(d, P, turns) {
  const { from, bone, part, hold, ends, c, e, solve } = made.get(d) ?? prepare(d), n = d.count, q = new Float64Array(n * 4), M = new Float64Array(n * 9);
  for (let v = 0; v < n; v++) {
    const j0 = from[v], r = bone[j0], rx = turns[r], ry = turns[r + 1], rz = turns[r + 2], rw = turns[r + 3]; let x = 0, y = 0, z = 0, w = 0;
    for (let j = j0; j < from[v + 1]; j++) { const o = bone[j], s = part[j], k = rx * turns[o] + ry * turns[o + 1] + rz * turns[o + 2] + rw * turns[o + 3] < 0 ? -s : s; x += k * turns[o]; y += k * turns[o + 1]; z += k * turns[o + 2]; w += k * turns[o + 3]; }
    const l = Math.sqrt(x * x + y * y + z * z + w * w), i = v * 4; q[i] = x / l; q[i + 1] = y / l; q[i + 2] = z / l; q[i + 3] = w / l;
  }
  const X = new Float64Array(n * 3), b = new Float64Array(n * 3);
  for (let round = 0; round <= ROUNDS; round++) {
    if (round) fit(X, q, ends, c, e);
    for (let v = 0; v < n; v++) {
      const x = q[v * 4], y = q[v * 4 + 1], z = q[v * 4 + 2], w = q[v * 4 + 3], i = v * 9;
      M[i] = 1 - 2 * (y * y + z * z); M[i + 1] = 2 * (x * y - z * w); M[i + 2] = 2 * (x * z + y * w); M[i + 3] = 2 * (x * y + z * w); M[i + 4] = 1 - 2 * (x * x + z * z); M[i + 5] = 2 * (y * z - x * w); M[i + 6] = 2 * (x * z - y * w); M[i + 7] = 2 * (y * z + x * w); M[i + 8] = 1 - 2 * (x * x + y * y);
    }
    // what pulls at each point: its skinned place, and its edges as they are turned at either end
    for (let v = 0; v < n; v++) { const i = v * 3, h = hold[v]; b[i] = h * P[i]; b[i + 1] = h * P[i + 1]; b[i + 2] = h * P[i + 2]; }
    for (let j = 0; j < c.length; j++) {
      const v = ends[j * 2], w = ends[j * 2 + 1], f = v * 9, g = w * 9, k = c[j] / 2, ex = e[j * 3] * k, ey = e[j * 3 + 1] * k, ez = e[j * 3 + 2] * k;
      const x = (M[f] + M[g]) * ex + (M[f + 1] + M[g + 1]) * ey + (M[f + 2] + M[g + 2]) * ez, y = (M[f + 3] + M[g + 3]) * ex + (M[f + 4] + M[g + 4]) * ey + (M[f + 5] + M[g + 5]) * ez, z = (M[f + 6] + M[g + 6]) * ex + (M[f + 7] + M[g + 7]) * ey + (M[f + 8] + M[g + 8]) * ez;
      b[v * 3] += x; b[v * 3 + 1] += y; b[v * 3 + 2] += z; b[w * 3] -= x; b[w * 3 + 1] -= y; b[w * 3 + 2] -= z;
    }
    solve(b, X);
  }
  const out = new Float32Array(n * 3); for (let i = 0; i < out.length; i++) out[i] = X[i] - P[i];
  return out;
}

const EASE = 14;         // rounds of easing where a raised arm meets the trunk
/** What was the pit of a hanging arm keeps its fold when the arm goes up, and the arm looks plugged into the shoulder. So there the skin eases out, in and partly back out again
 *  so that the shoulder does not melt away. `up`: how far each arm is raised, 0 to 1. Adds to `move`, from the skinned shape P. */
export function easeArms(d, P, move, up) {
  if (!up.some((x) => x > 0)) return move;
  const { list, much } = seams.get(d) ?? seam(d), at = Float64Array.from(P, (x, i) => x + move[i]), to = new Float64Array(list.length * 3);
  for (let k = 0; k < EASE * 2; k++) {
    const f = k % 2 ? -0.22 : 0.5;
    list.forEach(([v, near], i) => { const m = f * much[i] * up[d.pos[v * 3] > 0 ? 0 : 1]; for (let q = 0; q < 3; q++) { let x = 0; for (const w of near) x += at[w * 3 + q]; to[i * 3 + q] = at[v * 3 + q] + (x / near.length - at[v * 3 + q]) * m; } });
    list.forEach(([v], i) => { for (let q = 0; q < 3; q++) at[v * 3 + q] = to[i * 3 + q]; });
  }
  for (const [v] of list) for (let i = v * 3; i < v * 3 + 3; i++) move[i] = at[i] - P[i]; return move;
}
/** The points that follow both an arm and the trunk, with those next to them, and how much each is eased. */
const seams = new WeakMap();
function seam(d) {
  const { count: n, idx, si, sw, skinNames } = d, near = Array.from({ length: n }, () => new Set()), arm = skinNames.map((b) => /^(upperarm|uptwist)_/.test(b)); for (let i = 0; i < idx.length; i++) near[idx[i]].add(idx[i % 3 === 2 ? i - 2 : i + 1]).add(idx[i % 3 ? i - 1 : i + 2]);
  let m = Float64Array.from({ length: n }, (_, v) => { let a = 0; for (let k = v * 4; k < v * 4 + 4; k++) if (arm[si[k]]) a += sw[k]; return Math.min(1, 6 * a * (1 - a)); });
  for (let k = 0; k < 2; k++) m = m.map((x, v) => { let s = 0; for (const w of near[v]) s += m[w]; return (x + s / near[v].size) / 2; });
  const list = [], much = []; m.forEach((x, v) => { if (x > 0.01) { list.push([v, [...near[v]]]); much.push(x); } }); const out = { list, much }; seams.set(d, out); return out;
}

/** The turn that best carries each point's resting edges onto the ones it has now (Mueller et al. 2016), from the last one. */
function fit(X, q, ends, c, e) {
  const S = new Float64Array((q.length / 4) * 9);
  for (let j = 0; j < c.length; j++) {
    const v = ends[j * 2], w = ends[j * 2 + 1], i = v * 3, o = w * 3, f = v * 9, g = w * 9, k = c[j], x = X[i] - X[o], y = X[i + 1] - X[o + 1], z = X[i + 2] - X[o + 2], ex = k * e[j * 3], ey = k * e[j * 3 + 1], ez = k * e[j * 3 + 2];
    const s0 = ex * x, s1 = ex * y, s2 = ex * z, s3 = ey * x, s4 = ey * y, s5 = ey * z, s6 = ez * x, s7 = ez * y, s8 = ez * z;      // the same seen from either end
    S[f] += s0; S[f + 1] += s1; S[f + 2] += s2; S[f + 3] += s3; S[f + 4] += s4; S[f + 5] += s5; S[f + 6] += s6; S[f + 7] += s7; S[f + 8] += s8;
    S[g] += s0; S[g + 1] += s1; S[g + 2] += s2; S[g + 3] += s3; S[g + 4] += s4; S[g + 5] += s5; S[g + 6] += s6; S[g + 7] += s7; S[g + 8] += s8;
  }
  for (let i = 0, j = 0; j < q.length; i += 9, j += 4) {
    const A0 = S[i], A1 = S[i + 1], A2 = S[i + 2], A3 = S[i + 3], A4 = S[i + 4], A5 = S[i + 5], A6 = S[i + 6], A7 = S[i + 7], A8 = S[i + 8]; let x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3];
    for (let it = 0; it < 6; it++) {
      const a0 = 1 - 2 * (y * y + z * z), a1 = 2 * (x * y + z * w), a2 = 2 * (x * z - y * w), b0 = 2 * (x * y - z * w), b1 = 1 - 2 * (x * x + z * z), b2 = 2 * (y * z + x * w), c0 = 2 * (x * z + y * w), c1 = 2 * (y * z - x * w), c2 = 1 - 2 * (x * x + y * y);
      const den = Math.abs(a0 * A0 + a1 * A1 + a2 * A2 + b0 * A3 + b1 * A4 + b2 * A5 + c0 * A6 + c1 * A7 + c2 * A8) + 1e-9;
      const ox = (a1 * A2 - a2 * A1 + b1 * A5 - b2 * A4 + c1 * A8 - c2 * A7) / den, oy = (a2 * A0 - a0 * A2 + b2 * A3 - b0 * A5 + c2 * A6 - c0 * A8) / den, oz = (a0 * A1 - a1 * A0 + b0 * A4 - b1 * A3 + c0 * A7 - c1 * A6) / den;
      const an = Math.sqrt(ox * ox + oy * oy + oz * oz); if (an < STILL) break;
      const h = Math.min(an, 1) / 2, h2 = h * h, near = h < 0.1, s = near ? 0.5 - (h2 / 12) * (1 - h2 / 20) : Math.sin(h) / an, cw = near ? 1 - (h2 / 2) * (1 - h2 / 12) : Math.cos(h), ax = ox * s, ay = oy * s, az = oz * s;
      const nx = cw * x + ax * w + ay * z - az * y, ny = cw * y - ax * z + ay * w + az * x, nz = cw * z + ax * y - ay * x + az * w, nw = cw * w - ax * x - ay * y - az * z, l = Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
      x = nx / l; y = ny / l; z = nz / l; w = nw / l;
    }
    q[j] = x; q[j + 1] = y; q[j + 2] = z; q[j + 3] = w;
  }
}

/** Clothes go where the skin under them went: `move` of the bare body, at each point of the dressed one. What is `boned` stays where the bones carry it. */
export function follow(bare, worn, move) {
  let on = under.get(worn); if (!on) under.set(worn, on = seat(bare, worn));
  const { at, share } = on, out = new Float32Array(worn.count * 3);
  for (let i = 0; i < out.length; i++) { const v = i - (i % 3), q = i - v; out[i] = Math.fround(Math.fround(share[v] * move[at[v] * 3 + q]) + share[v + 1] * move[at[v + 1] * 3 + q]) + share[v + 2] * move[at[v + 2] * 3 + q]; }
  return out;
}
const under = new WeakMap(), trees = new WeakMap();
function seat(bare, { count, pos: P, sink, boned }) {
  const { idx, pos } = bare; if (!trees.has(bare)) trees.set(bare, new Tree(bare)); const tree = trees.get(bare);
  const at = new Uint32Array(count * 3), share = new Float64Array(count * 3), s = new THREE.Vector3(), c = new THREE.Vector3(), best = new THREE.Vector3(), t = new THREE.Triangle();
  for (let v = 0; v < count; v++) {
    if (boned?.[v]) continue; s.fromArray(P, v * 3); if (sink) s.add(c.fromArray(sink, v * 3)); let near = Infinity, hit = 0;
    tree.near(s.x, s.y, s.z, (j) => { const i = j * 3; t.a.fromArray(pos, idx[i] * 3); t.b.fromArray(pos, idx[i + 1] * 3); t.c.fromArray(pos, idx[i + 2] * 3); t.closestPointToPoint(s, c); const d = c.distanceToSquared(s); if (d < near || (d === near && i < hit)) { near = d; hit = i; best.copy(c); } return near; });
    t.a.fromArray(pos, idx[hit] * 3); t.b.fromArray(pos, idx[hit + 1] * 3); t.c.fromArray(pos, idx[hit + 2] * 3); t.getBarycoord(best, c);
    for (let k = 0; k < 3; k++) at[v * 3 + k] = idx[hit + k]; share.set([c.x, c.y, c.z], v * 3);
  }
  return { at, share };
}
