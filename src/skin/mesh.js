// From fields and messy meshes to clean closed triangle meshes.
//   sample + surfaceNets: polygonise an SDF on a sparse grid (only blocks near the surface are evaluated)
//   decimate:             quadric edge collapse down to a triangle budget, keeping the mesh manifold
//   relax:                even out triangles and put vertices back on the surface
//   solidify:             turn any posed, self-overlapping skinned mesh into one clean solid (export)
//   thin:                 fewer triangles for the same shape, quickly (the last step of solidify)
// Every mesh is {pos: number[] | Float32Array, idx: number[] | Uint32Array}, outward facing.

// --- cube tables -----------------------------------------------------------------------------------------
// Corner c of a cell is (c & 1, c >> 1 & 1, c >> 2 & 1).
const FACES = [[0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6], [0, 1, 3, 2], [4, 5, 7, 6]];
const connected = (cfg, want) => {
  const set = []; for (let c = 0; c < 8; c++) if (((cfg >> c) & 1) === want) set.push(c);
  if (set.length < 2) return true;
  const seen = new Set([set[0]]), todo = [set[0]];
  while (todo.length) { const c = todo.pop(); for (const d of [c ^ 1, c ^ 2, c ^ 4]) if (((cfg >> d) & 1) === want && !seen.has(d)) { seen.add(d); todo.push(d); } }
  return seen.size === set.length;
};
const checker = (cfg) => FACES.some(([a, b, c, d]) => { const s = (k) => (cfg >> k) & 1; return s(a) === s(c) && s(b) === s(d) && s(a) !== s(b); });
/** Configurations of inside corners that surface nets turns into exactly one disc. */
const GOOD = new Uint8Array(256).map((_, cfg) => (!checker(cfg) && connected(cfg, 1) && connected(cfg, 0) ? 1 : 0));
/** For a bad configuration, the outside corners worth filling in, best first. */
const FIX = Array.from({ length: 256 }, (_, cfg) => {
  if (GOOD[cfg]) return [];
  const out = []; for (let c = 0; c < 8; c++) if (!((cfg >> c) & 1)) out.push(c);
  const score = (c) => (GOOD[cfg | (1 << c)] ? 10 : 0) + [c ^ 1, c ^ 2, c ^ 4].filter((d) => (cfg >> d) & 1).length;
  return out.sort((a, b) => score(b) - score(a));
});

// Whether each node of a grid is inside is one bit: node i of row r (row j + k * ny, along x) is bit i & 31 of word r * W + (i >> 5),
// with W words to a row. A row is a handful of words, so whole-grid steps go 32 nodes at a time and rows with no surface cost next to nothing.
const words = (nx) => (nx + 31) >> 5, lowest = (m) => 31 - Math.clz32(m & -m);
/** For every row, the first and last node inside: {lo, hi}, lo > hi where there is none. */
function spans(nx, rows, bits) {
  const W = words(nx), lo = new Int32Array(rows).fill(nx), hi = new Int32Array(rows).fill(-1);
  for (let r = 0, n = 0; r < rows; r++, n += W) {
    let a = 0, b = W - 1; while (a < W && !bits[n + a]) a++; if (a === W) continue; while (!bits[n + b]) b--;
    lo[r] = a * 32 + lowest(bits[n + a]); hi[r] = b * 32 + 31 - Math.clz32(bits[n + b]);
  }
  return { lo, hi };
}
/** A list of numbers that grows, without the cost of a plain array. */
class Grow {
  constructor(Kind, size = 1 << 16) { this.a = new Kind(size); this.n = 0; }
  room(more) { if (this.n + more > this.a.length) { const b = new this.a.constructor(Math.max(this.a.length * 2, this.n + more)); b.set(this.a); this.a = b; } return this.a; }
}

/**
 * Make every cell a single disc by filling in a few outside nodes (never removing any), so the
 * net is a closed 2-manifold. `pref(node)` ranks candidate nodes, lower first. Returns the nodes changed, and
 * the most cells the surface can pass through.
 */
function untangle(nx, ny, nz, bits, span, pref) {
  const W = words(nx), up = W * ny, sy = nx, sz = nx * ny, off = [0, 1, sy, 1 + sy, sz, 1 + sz, sy + sz, 1 + sy + sz], { lo, hi } = span;
  const two = (i, r) => { const w = r * W + (i >> 5), b = i & 31; return b < 31 ? (bits[w] >>> b) & 3 : (bits[w] >>> 31) | ((bits[w + 1] & 1) << 1); };
  const cfgOf = (c) => { const i = c % nx, r = (c - i) / nx; return two(i, r) | (two(i, r + 1) << 2) | (two(i, r + ny) << 4) | (two(i, r + ny + 1) << 6); };
  const queue = [], queued = new Set(); let cells = 0;
  const push = (c) => { if (!queued.has(c)) { queued.add(c); queue.push(c); } };
  const row = (r) => {
    const i0 = Math.max(0, Math.min(lo[r], lo[r + 1], lo[r + ny], lo[r + ny + 1]) - 1), i1 = Math.min(nx - 2, Math.max(hi[r], hi[r + 1], hi[r + ny], hi[r + ny + 1]));
    if (i0 <= i1) for (let w = i0 >> 5; w <= i1 >> 5; w++) {
      const n = r * W + w, a = bits[n], b = bits[n + W], c = bits[n + up], d = bits[n + up + W], on = w < W - 1;
      const a1 = (a >>> 1) | (on ? bits[n + 1] << 31 : 0), b1 = (b >>> 1) | (on ? bits[n + W + 1] << 31 : 0), c1 = (c >>> 1) | (on ? bits[n + up + 1] << 31 : 0), d1 = (d >>> 1) | (on ? bits[n + up + W + 1] << 31 : 0);
      let m = (a | b | c | d | a1 | b1 | c1 | d1) & ~(a & b & c & d & a1 & b1 & c1 & d1);
      for (; m; m &= m - 1, cells++) {
        const s = lowest(m), g = ((a >>> s) & 1) | (((a1 >>> s) & 1) << 1) | (((b >>> s) & 1) << 2) | (((b1 >>> s) & 1) << 3) | (((c >>> s) & 1) << 4) | (((c1 >>> s) & 1) << 5) | (((d >>> s) & 1) << 6) | (((d1 >>> s) & 1) << 7);
        if (!GOOD[g] && w * 32 + s < nx - 1) push(w * 32 + s + r * nx);
      }
    }
  };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) row(j + k * ny);      // start from every cell the surface passes through
  const changed = [];
  while (queue.length) {
    const c = queue.pop(); queued.delete(c);
    const g = cfgOf(c); if (GOOD[g]) continue;
    let pick = FIX[g][0];
    if (pref) { const best = FIX[g].filter((q) => GOOD[g | (1 << q)]), pool = best.length ? best : FIX[g]; pick = pool.reduce((a, b) => (pref(c + off[b]) < pref(c + off[a]) ? b : a)); }
    const n = c + off[pick], i = n % nx, r = (n - i) / nx, j = r % ny, k = (r - j) / ny; bits[r * W + (i >> 5)] |= 1 << (i & 31); changed.push(n);
    if (i < lo[r]) lo[r] = i; if (i > hi[r]) hi[r] = i;
    for (let dk = -1; dk <= 0; dk++) for (let dj = -1; dj <= 0; dj++) for (let di = -1; di <= 0; di++) {
      const a = i + di, b = j + dj, e = k + dk;
      if (a >= 0 && b >= 0 && e >= 0 && a < nx - 1 && b < ny - 1 && e < nz - 1) push(a + b * sy + e * sz);
    }
  }
  return { changed, cells: cells + changed.length * 8 };
}

/**
 * Surface nets on a node grid. bits: the nodes inside, span: from `spans`, cells: about how many the surface passes through; cross(axis, node, i, j, k) gives the surface point on
 * the edge from node to node + axis. Boundary nodes must be outside. Returns a closed manifold net of four-sided faces: {pos, quad: the
 * four points of each, turned so that its shorter diagonal joins the first and third, turned: whether that took a turn, pair: for
 * each side of each face as it was before turning, the side of the next face on it, piece: which piece each point is in, pieces: the
 * pieces there are, size: six times the volume of each, if there is more than one}.
 */
function nets(nx, ny, nz, bits, span, cells, cross) {
  const W = words(nx), up = W * ny, sy = nx, sz = nx * ny, { lo, hi } = span;
  const most = cells + nx * 12, acc = new Grow(Float64Array, most * 4), quads = new Grow(Int32Array, most * 4), pairs = new Grow(Int32Array, most * 4), label = new Grow(Int32Array, most), root = [0];
  const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  // For the layer of cells below this layer of nodes and the one above, four numbers a cell: its point, and the first side seen on its
  // faces towards +x, +y and -z. Numbers only ever go up, so one from before the layer was started is a leftover: nothing to clear.
  let below = new Int32Array(sz * 4).fill(-1), above = new Int32Array(sz * 4).fill(-1), points = [0, 0], sides = [0, 0];
  // cells round an edge, counter-clockwise seen from its + end, as [offset in the layer, 1 = above], and the cell faces between one and the next as [offset, which number, 1 = above]
  const ring = [[[-sy, 0], [0, 0], [0, 1], [-sy, 1]], [[-1, 0], [-1, 1], [0, 1], [0, 0]], [[-1 - sy, 1], [-sy, 1], [0, 1], [-1, 1]]].map((l) => Int32Array.from(l.flatMap(([d, u]) => [d * 4, u])));
  const gate = [[[-sy, 2, 0], [0, 3, 1], [-sy, 2, 1], [-sy, 3, 1]], [[-1, 3, 1], [-1, 1, 1], [0, 3, 1], [-1, 1, 0]], [[-1 - sy, 1, 1], [-sy, 2, 1], [-1, 1, 1], [-1 - sy, 2, 1]]].map((l) => Int32Array.from(l.flatMap(([d, w, u]) => [d * 4 + w, u])));
  const add = (ax, f, n, i, j, k, a) => {
    const p = cross(ax, n, i, j, k), x = p[0], y = p[1], z = p[2], A = acc.a, L = label.a, Q = quads.a, P = pairs.a, R = ring[ax], G = gate[ax], o = quads.n; let mine = 0;
    for (let q = 0; q < 4; q++) {
      const u = R[q * 2 + 1], layer = u ? above : below, at = f * 4 + R[q * 2]; let v = layer[at];
      if (v < points[u]) { v = layer[at] = label.n++; acc.n += 4; }
      const s = v * 4; A[s] += x; A[s + 1] += y; A[s + 2] += z; A[s + 3]++; Q[o + (a ? q : 3 - q)] = v;
      const l = L[v]; if (l && l !== mine) { if (mine) { const b = find(l), c = find(mine); root[b] = c; mine = c; } else mine = l; }
    }
    if (!mine) root.push(mine = root.length);
    for (let q = 0; q < 4; q++) {
      L[Q[o + q]] = mine;
      const u = G[q * 2 + 1], layer = u ? above : below, at = f * 4 + G[q * 2], g = layer[at], e = o + (a || q === 3 ? q : 2 - q);
      if (g < sides[u]) layer[at] = e; else { P[e] = g; P[g] = e; }
    }
    quads.n = pairs.n = o + 4;
  };
  for (let k = 1; k < nz - 1; k++) {
    points = [points[1], label.n]; sides = [sides[1], quads.n];
    for (let j = 1; j < ny - 1; j++) {
      const r = j + k * ny, i0 = Math.max(1, Math.min(lo[r] - 1, lo[r + 1], lo[r + ny])), i1 = Math.min(nx - 2, Math.max(hi[r], hi[r + 1], hi[r + ny]));
      if (i0 > i1) continue;
      acc.room(nx * 48); label.room(nx * 12); quads.room(nx * 12); pairs.room(nx * 12);
      for (let w = i0 >> 5; w <= i1 >> 5; w++) {
        const n = r * W + w, a = bits[n], x = a ^ ((a >>> 1) | (bits[n + 1] << 31)), y = a ^ bits[n + W], z = a ^ bits[n + up];
        let m = x | y | z; if (w === i0 >> 5) m &= -1 << (i0 & 31); if (w === i1 >> 5) m &= -1 >>> (31 - (i1 & 31));
        for (; m; m &= m - 1) {
          const b = m & -m, i = w * 32 + 31 - Math.clz32(b), f = i + j * sy, node = f + k * sz;
          if (x & b) add(0, f, node, i, j, k, a & b); if (y & b) add(1, f, node, i, j, k, a & b); if (z & b) add(2, f, node, i, j, k, a & b);
        }
      }
    }
    [below, above] = [above, below];
  }
  const nv = label.n, nq = quads.n / 4, A = acc.a, quad = quads.a, piece = label.a, pos = new Float32Array(nv * 3), turned = new Uint8Array(nq);
  for (let v = 0; v < nv; v++) { const a = v * 4, n = A[a + 3]; pos[v * 3] = A[a] / n; pos[v * 3 + 1] = A[a + 1] / n; pos[v * 3 + 2] = A[a + 2] / n; piece[v] = find(piece[v]); }
  const pieces = root.filter((r, i) => i && r === i), size = new Float64Array(root.length), many = pieces.length > 1;
  for (let q = 0, o = 0; q < nq; q++, o += 4) {
    const a = quad[o], b = quad[o + 1], c = quad[o + 2], d = quad[o + 3], A = a * 3, B = b * 3, C = c * 3, D = d * 3;
    const ax = pos[A], ay = pos[A + 1], az = pos[A + 2], bx = pos[B], by = pos[B + 1], bz = pos[B + 2], cx = pos[C], cy = pos[C + 1], cz = pos[C + 2], dx = pos[D], dy = pos[D + 1], dz = pos[D + 2];
    const turn = (ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2 > (bx - dx) ** 2 + (by - dy) ** 2 + (bz - dz) ** 2;
    if (turn) { turned[q] = 1; quad[o] = b; quad[o + 1] = c; quad[o + 2] = d; quad[o + 3] = a; }
    if (many) {      // the volume of each piece, triangle by triangle
      const p = piece[a], bd0 = by * dz - bz * dy, bd1 = bx * dz - bz * dx, bd2 = bx * dy - by * dx;
      if (turn) { size[p] += ax * bd0 - ay * bd1 + az * bd2; size[p] += bx * (cy * dz - cz * dy) - by * (cx * dz - cz * dx) + bz * (cx * dy - cy * dx); }
      else { size[p] += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx); size[p] += ax * (cy * dz - cz * dy) - ay * (cx * dz - cz * dx) + az * (cx * dy - cy * dx); }
    }
  }
  return { pos, quad: quad.subarray(0, nq * 4), turned, pair: pairs.a, piece, pieces, size };
}
/** The two triangles of each face of a net, and `twin`: the same edge in the triangle on its other side (edge e runs from idx[e] to the next corner of its triangle). */
function split({ pos, quad, turned, pair }) {
  const nq = turned.length, idx = new Uint32Array(nq * 6), twin = new Int32Array(nq * 6), side = [0, 1, 4, 5, 0, 3, 4, 2];      // which triangle edge a side is, for a face not turned and one turned
  for (let q = 0, o = 0, e = 0; q < nq; q++, o += 4, e += 6) {
    const a = quad[o], b = quad[o + 1], c = quad[o + 2], d = quad[o + 3], t = turned[q] * 4;
    if (t) { idx[e] = d; idx[e + 1] = a; idx[e + 2] = c; idx[e + 3] = a; idx[e + 4] = b; idx[e + 5] = c; twin[e + 1] = e + 5; twin[e + 5] = e + 1; }
    else { idx[e] = a; idx[e + 1] = b; idx[e + 2] = c; idx[e + 3] = a; idx[e + 4] = c; idx[e + 5] = d; twin[e + 2] = e + 3; twin[e + 3] = e + 2; }
    for (let s = 0; s < 4; s++) { const g = pair[o + s], f = g >> 2; twin[e + side[t + s]] = f * 6 + side[turned[f] * 4 + (g & 3)]; }
  }
  return { pos, idx, twin };
}

// --- SDF polygonising ----------------------------------------------------------------------------------
/**
 * Sample a field on a grid with spacing h over [lo, hi]. Only blocks the surface can reach are evaluated;
 * the rest keep the value at their block centre, which is enough to know the side.
 */
export function sample(field, lo, hi, h, B = 8) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 3, ny = Math.ceil((hi[1] - lo[1]) / h) + 3, nz = Math.ceil((hi[2] - lo[2]) / h) + 3;
  const o = [lo[0] - h, lo[1] - h, lo[2] - h], v = new Float32Array(nx * ny * nz).fill(NaN), sy = nx, sz = nx * ny;
  const reach = B * h * Math.sqrt(3) * 0.5 * 1.6 + 0.6, centre = [];
  let evals = 0;
  for (let bk = 0; bk < nz - 1; bk += B) for (let bj = 0; bj < ny - 1; bj += B) for (let bi = 0; bi < nx - 1; bi += B) {
    const d = field(o[0] + (bi + B / 2) * h, o[1] + (bj + B / 2) * h, o[2] + (bk + B / 2) * h); evals++;
    if (Math.abs(d) > reach) { centre.push([bi, bj, bk, d]); continue; }
    for (let k = bk; k <= Math.min(bk + B, nz - 1); k++) for (let j = bj; j <= Math.min(bj + B, ny - 1); j++) for (let i = bi; i <= Math.min(bi + B, nx - 1); i++) {
      const n = i + j * sy + k * sz;
      if (Number.isNaN(v[n])) { v[n] = field(o[0] + i * h, o[1] + j * h, o[2] + k * h); evals++; }
    }
  }
  for (const [bi, bj, bk, d] of centre) for (let k = bk; k <= Math.min(bk + B, nz - 1); k++) for (let j = bj; j <= Math.min(bj + B, ny - 1); j++) for (let i = bi; i <= Math.min(bi + B, nx - 1); i++) {
    const n = i + j * sy + k * sz; if (Number.isNaN(v[n])) v[n] = d;
  }
  return { nx, ny, nz, o, h, v, evals };
}

/** Polygonise a sampled field into a closed, manifold mesh. */
export function surfaceNets({ nx, ny, nz, o, h, v }) {
  const W = words(nx), bits = new Int32Array(ny * nz * W);
  for (let r = 0, n = 0; r < ny * nz; r++) for (let i = 0; i < nx; i++, n++) if (v[n] < 0) bits[r * W + (i >> 5)] |= 1 << (i & 31);
  const span = spans(nx, ny * nz, bits), { changed, cells } = untangle(nx, ny, nz, bits, span, (n) => v[n]);
  for (const n of changed) v[n] = -1e-5 * h;
  const step = [1, nx, nx * ny];
  const cross = (ax, n, i, j, k) => {
    const a = v[n], b = v[n + step[ax]], t = Math.min(1, Math.max(0, a / (a - b))), p = [o[0] + i * h, o[1] + j * h, o[2] + k * h];
    p[ax] += t * h; return p;
  };
  const { pos, idx } = split(nets(nx, ny, nz, bits, span, cells, cross));
  return { pos, idx, fixed: changed.length };
}

// --- checks ------------------------------------------------------------------------------------------------
/** Open or over-shared edges, components, Euler characteristic and volume. */
export function inspect({ pos, idx }) {
  const nv = pos.length / 3, e = new Map();
  for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = idx[t + k], b = idx[t + ((k + 1) % 3)], key = a * nv + b; e.set(key, (e.get(key) ?? 0) + 1); }
  let bad = 0; for (const [key, c] of e) if (c !== 1 || e.get((key % nv) * nv + Math.floor(key / nv)) !== 1) bad++;
  const root = new Int32Array(nv).map((_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let t = 0; t < idx.length; t += 3) { root[find(idx[t])] = find(idx[t + 1]); root[find(idx[t + 1])] = find(idx[t + 2]); }
  const used = new Set(); for (const i of idx) used.add(find(i));
  let vol = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    vol += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  const verts = new Set(idx).size;
  return { verts, tris: idx.length / 3, badEdges: bad, pieces: used.size, euler: verts - e.size / 2 + idx.length / 3, volume: vol / 6 };
}

/** Pairs of triangles that cross each other (not counting neighbours). The proof a mesh is clean input. */
export function selfIntersections({ pos, idx }, cell = 1.5) {
  const nt = idx.length / 3, grid = new Map(), P = (i, d) => pos[i * 3 + d];
  const key = (i, j, k) => (i * 73856093) ^ (j * 19349663) ^ (k * 83492791);
  for (let t = 0; t < nt; t++) {
    const lo = [0, 1, 2].map((d) => Math.floor(Math.min(P(idx[t * 3], d), P(idx[t * 3 + 1], d), P(idx[t * 3 + 2], d)) / cell));
    const hi = [0, 1, 2].map((d) => Math.floor(Math.max(P(idx[t * 3], d), P(idx[t * 3 + 1], d), P(idx[t * 3 + 2], d)) / cell));
    for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) { const h = key(i, j, k); let l = grid.get(h); if (!l) grid.set(h, (l = [])); l.push(t); }
  }
  const seen = new Set(); let count = 0; const hits = [];
  for (const list of grid.values()) for (let x = 0; x < list.length; x++) for (let y = x + 1; y < list.length; y++) {
    const s = list[x], t = list[y], k = s < t ? s * nt + t : t * nt + s;
    if (seen.has(k)) continue; seen.add(k);
    const A = [idx[s * 3], idx[s * 3 + 1], idx[s * 3 + 2]], B = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]];
    if (A.some((a) => B.includes(a))) continue;
    if (triTri(A.map((i) => [P(i, 0), P(i, 1), P(i, 2)]), B.map((i) => [P(i, 0), P(i, 1), P(i, 2)]))) { count++; if (hits.length < 2000) hits.push(s, t); }
  }
  return { count, hits };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Do two triangles cross? (segment-against-triangle both ways) */
function triTri(T, U) {
  const segTri = (p, q, [a, b, c]) => {
    const e1 = sub(b, a), e2 = sub(c, a), d = sub(q, p), h = crs(d, e2), det = dot(e1, h);
    if (Math.abs(det) < 1e-12) return false;
    const f = 1 / det, s = sub(p, a), u = f * dot(s, h); if (u < 0 || u > 1) return false;
    const qq = crs(s, e1), v = f * dot(d, qq); if (v < 0 || u + v > 1) return false;
    const t = f * dot(e2, qq); return t > 0 && t < 1;
  };
  for (let k = 0; k < 3; k++) { if (segTri(T[k], T[(k + 1) % 3], U) || segTri(U[k], U[(k + 1) % 3], T)) return true; }
  return false;
}

// --- decimation --------------------------------------------------------------------------------------------
/**
 * Quadric edge collapse to about `target` triangles. weight(x,y,z) makes an area more precious; maxEdge(x,y,z)
 * caps edge length (keeps joints finely ringed so they bend well). Keeps the mesh closed and manifold.
 */
export function decimate(mesh, target, { weight = () => 1, maxEdge = () => Infinity } = {}) {
  const P = Float64Array.from(mesh.pos), T = Int32Array.from(mesh.idx), nv = P.length / 3, nt = T.length / 3;
  const vf = Array.from({ length: nv }, () => []), deadT = new Uint8Array(nt), gone = new Uint8Array(nv), stamp = new Uint32Array(nv);
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) vf[T[t * 3 + k]].push(t);
  const Q = new Float64Array(nv * 10), W = new Float64Array(nv);
  for (let v = 0; v < nv; v++) W[v] = weight(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
  const normal = (a, b, c, out) => {
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    out[0] = uy * vz - uz * vy; out[1] = uz * vx - ux * vz; out[2] = ux * vy - uy * vx; return out;
  };
  const n0 = [0, 0, 0];
  for (let t = 0; t < nt; t++) {
    const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2]; normal(a, b, c, n0);
    const l = Math.hypot(...n0); if (l < 1e-12) continue;
    const nx = n0[0] / l, ny = n0[1] / l, nz = n0[2] / l, d = -(nx * P[a * 3] + ny * P[a * 3 + 1] + nz * P[a * 3 + 2]);
    for (const v of [a, b, c]) {
      const w = (l / 6) * W[v], q = v * 10;
      Q[q] += w * nx * nx; Q[q + 1] += w * nx * ny; Q[q + 2] += w * nx * nz; Q[q + 3] += w * nx * d; Q[q + 4] += w * ny * ny;
      Q[q + 5] += w * ny * nz; Q[q + 6] += w * ny * d; Q[q + 7] += w * nz * nz; Q[q + 8] += w * nz * d; Q[q + 9] += w * d * d;
    }
  }
  const q = new Float64Array(10), err = (x, y, z) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const best = [0, 0, 0, 0];
  /** Cost and place of collapsing u-v. */
  const plan = (u, v) => {
    for (let i = 0; i < 10; i++) q[i] = Q[u * 10 + i] + Q[v * 10 + i];
    const [a, b, c, , d, e, , f] = [q[0], q[1], q[2], 0, q[4], q[5], 0, q[7]];
    const det = a * (d * f - e * e) - b * (b * f - e * c) + c * (b * e - d * c);
    const mx = (P[u * 3] + P[v * 3]) / 2, my = (P[u * 3 + 1] + P[v * 3 + 1]) / 2, mz = (P[u * 3 + 2] + P[v * 3 + 2]) / 2;
    const L2 = (P[u * 3] - P[v * 3]) ** 2 + (P[u * 3 + 1] - P[v * 3 + 1]) ** 2 + (P[u * 3 + 2] - P[v * 3 + 2]) ** 2;
    let bx = mx, by = my, bz = mz, bc = err(mx, my, mz);
    if (Math.abs(det) > 1e-14) {
      const r0 = -q[3], r1 = -q[6], r2 = -q[8];
      const x = (r0 * (d * f - e * e) - b * (r1 * f - e * r2) + c * (r1 * e - d * r2)) / det;
      const y = (a * (r1 * f - r2 * e) - r0 * (b * f - e * c) + c * (b * r2 - r1 * c)) / det;
      const z = (a * (d * r2 - e * r1) - b * (b * r2 - r1 * c) + r0 * (b * e - d * c)) / det;
      if ((x - mx) ** 2 + (y - my) ** 2 + (z - mz) ** 2 < L2) { const cst = err(x, y, z); if (cst < bc) { bx = x; by = y; bz = z; bc = cst; } }
    }
    for (const w of [u, v]) { const cst = err(P[w * 3], P[w * 3 + 1], P[w * 3 + 2]); if (cst < bc) { bx = P[w * 3]; by = P[w * 3 + 1]; bz = P[w * 3 + 2]; bc = cst; } }
    best[0] = Math.max(0, bc) + L2 * 1e-7; best[1] = bx; best[2] = by; best[3] = bz;
    return best;
  };
  // Binary heap of edges with lazy invalidation.
  let cap = 1 << 16, size = 0, hc = new Float64Array(cap), hu = new Int32Array(cap), hv = new Int32Array(cap), hs = new Float64Array(cap);
  const swap = (i, j) => { [hc[i], hc[j]] = [hc[j], hc[i]]; [hu[i], hu[j]] = [hu[j], hu[i]]; [hv[i], hv[j]] = [hv[j], hv[i]]; [hs[i], hs[j]] = [hs[j], hs[i]]; };
  const push = (u, v) => {
    if (size === cap) { cap *= 2; const g = (A, C) => { const n = new C(cap); n.set(A); return n; }; hc = g(hc, Float64Array); hu = g(hu, Int32Array); hv = g(hv, Int32Array); hs = g(hs, Float64Array); }
    hc[size] = plan(u, v)[0]; hu[size] = u; hv[size] = v; hs[size] = stamp[u] * 4294967296 + stamp[v];
    let i = size++; while (i > 0) { const p = (i - 1) >> 1; if (hc[p] <= hc[i]) break; swap(i, p); i = p; }
  };
  const pop = () => {
    size--; swap(0, size);
    let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < size && hc[l] < hc[m]) m = l; if (r < size && hc[r] < hc[m]) m = r; if (m === i) break; swap(i, m); i = m; }
    return size;
  };
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { const a = T[t * 3 + k], b = T[t * 3 + ((k + 1) % 3)]; if (a < b) push(a, b); }

  const ring = (v) => { const s = new Set(); for (const t of vf[v]) for (let k = 0; k < 3; k++) s.add(T[t * 3 + k]); s.delete(v); return s; };
  let live = nt; const na = [0, 0, 0], nb = [0, 0, 0];
  while (live > target && size > 0) {
    const e = pop(), u = hu[e], v = hv[e];
    if (gone[u] || gone[v] || hs[e] !== stamp[u] * 4294967296 + stamp[v]) continue;
    const [, px, py, pz] = plan(u, v);
    const Nu = ring(u), Nv = ring(v), common = [...Nu].filter((w) => Nv.has(w));
    if (common.length !== 2 || common.some((w) => vf[w].length <= 3)) continue;
    // No flipped, sliver or overlong triangles.
    let ok = true; const lim = maxEdge(px, py, pz);
    for (const w of new Set([...Nu, ...Nv])) {
      if (w === u || w === v) continue;
      const l = Math.hypot(P[w * 3] - px, P[w * 3 + 1] - py, P[w * 3 + 2] - pz);
      if (l > lim && l > Math.max(Math.hypot(P[w * 3] - P[u * 3], P[w * 3 + 1] - P[u * 3 + 1], P[w * 3 + 2] - P[u * 3 + 2]), Math.hypot(P[w * 3] - P[v * 3], P[w * 3 + 1] - P[v * 3 + 1], P[w * 3 + 2] - P[v * 3 + 2]))) { ok = false; break; }
    }
    if (!ok) continue;
    const save = [P[u * 3], P[u * 3 + 1], P[u * 3 + 2], P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
    for (const w of [u, v]) for (const t of vf[w]) {
      const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2];
      if ((a === u || b === u || c === u) && (a === v || b === v || c === v)) continue;
      normal(a, b, c, na);
      P[w * 3] = px; P[w * 3 + 1] = py; P[w * 3 + 2] = pz; normal(a, b, c, nb);
      P.set(save.slice(0, 3), u * 3); P.set(save.slice(3), v * 3);
      const la = Math.hypot(...na), lb = Math.hypot(...nb), dt = na[0] * nb[0] + na[1] * nb[1] + na[2] * nb[2];
      // Sliver test on the new triangle: 4*sqrt(3)*area / sum of squared edges.
      const o = [a, b, c].map((i) => (i === w ? [px, py, pz] : [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]));
      const s2 = (o[0][0] - o[1][0]) ** 2 + (o[0][1] - o[1][1]) ** 2 + (o[0][2] - o[1][2]) ** 2 + (o[1][0] - o[2][0]) ** 2 + (o[1][1] - o[2][1]) ** 2 + (o[1][2] - o[2][2]) ** 2 + (o[2][0] - o[0][0]) ** 2 + (o[2][1] - o[0][1]) ** 2 + (o[2][2] - o[0][2]) ** 2;
      if (dt < 0.3 * la * lb || (3.464 * lb) / (s2 || 1) < 0.12) { ok = false; break; }
    }
    if (!ok) continue;
    // Collapse v into u.
    for (const t of vf[u]) {
      const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2];
      if (a === v || b === v || c === v) { deadT[t] = 1; live--; for (const x of [a, b, c]) if (x !== u && x !== v) vf[x] = vf[x].filter((s) => s !== t); }
    }
    vf[u] = vf[u].filter((t) => !deadT[t]);
    for (const t of vf[v]) { if (deadT[t]) continue; for (let k = 0; k < 3; k++) if (T[t * 3 + k] === v) T[t * 3 + k] = u; vf[u].push(t); }
    vf[v] = []; gone[v] = 1; P[u * 3] = px; P[u * 3 + 1] = py; P[u * 3 + 2] = pz;
    for (let i = 0; i < 10; i++) Q[u * 10 + i] += Q[v * 10 + i];
    stamp[u]++;
    for (const w of ring(u)) push(Math.min(u, w), Math.max(u, w));
  }
  const map = new Int32Array(nv).fill(-1), pos = [], idx = [];
  for (let t = 0; t < nt; t++) if (!deadT[t]) for (let k = 0; k < 3; k++) {
    const v = T[t * 3 + k]; if (map[v] < 0) { map[v] = pos.length / 3; pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } idx.push(map[v]);
  }
  return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) };
}

/** Neighbour lists of a mesh. */
export function neighbours({ pos, idx }) {
  const nb = Array.from({ length: pos.length / 3 }, () => new Set());
  for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = idx[t + k], b = idx[t + ((k + 1) % 3)]; nb[a].add(b); nb[b].add(a); }
  return nb.map((s) => [...s]);
}

/** Per-vertex normals (area weighted). */
export function vertexNormals({ pos, idx }) {
  const n = new Float64Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const i of [a, b, c]) { n[i] += x; n[i + 1] += y; n[i + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}

/** Even out triangles by sliding vertices along the surface, then snap them back onto the field. Undoes any step that flips a triangle. */
export function relax(mesh, field, iters = 4, lambda = 0.5) {
  const pos = Float64Array.from(mesh.pos), { idx } = mesh, nb = neighbours(mesh), nv = pos.length / 3;
  const faceN = (p) => { const out = new Float64Array(idx.length); for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3; const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; out[t] = uy * vz - uz * vy; out[t + 1] = uz * vx - ux * vz; out[t + 2] = ux * vy - uy * vx; } return out; };
  for (let it = 0; it < iters; it++) {
    const before = Float64Array.from(pos), n = vertexNormals({ pos, idx }), f0 = faceN(pos);
    for (let v = 0; v < nv; v++) {
      let cx = 0, cy = 0, cz = 0; for (const w of nb[v]) { cx += before[w * 3]; cy += before[w * 3 + 1]; cz += before[w * 3 + 2]; }
      const k = nb[v].length; let dx = cx / k - before[v * 3], dy = cy / k - before[v * 3 + 1], dz = cz / k - before[v * 3 + 2];
      const dn = dx * n[v * 3] + dy * n[v * 3 + 1] + dz * n[v * 3 + 2]; dx -= dn * n[v * 3]; dy -= dn * n[v * 3 + 1]; dz -= dn * n[v * 3 + 2];
      let x = before[v * 3] + lambda * dx, y = before[v * 3 + 1] + lambda * dy, z = before[v * 3 + 2] + lambda * dz;
      if (field) for (let s = 0; s < 2; s++) {
        const d = field(x, y, z), e = 0.02, gx = (field(x + e, y, z) - field(x - e, y, z)) / (2 * e), gy = (field(x, y + e, z) - field(x, y - e, z)) / (2 * e), gz = (field(x, y, z + e) - field(x, y, z - e)) / (2 * e), g2 = gx * gx + gy * gy + gz * gz;
        if (g2 < 1e-6) break; x -= (d * gx) / g2; y -= (d * gy) / g2; z -= (d * gz) / g2;
      }
      pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
    }
    // Put back any vertex whose triangles turned over.
    for (let pass = 0; pass < 3; pass++) {
      const f1 = faceN(pos); let undo = 0;
      for (let t = 0; t < idx.length; t += 3) if (f0[t] * f1[t] + f0[t + 1] * f1[t + 1] + f0[t + 2] * f1[t + 2] <= 0.2 * Math.hypot(f0[t], f0[t + 1], f0[t + 2]) * Math.hypot(f1[t], f1[t + 1], f1[t + 2])) {
        for (let k = 0; k < 3; k++) { const v = idx[t + k]; pos[v * 3] = before[v * 3]; pos[v * 3 + 1] = before[v * 3 + 1]; pos[v * 3 + 2] = before[v * 3 + 2]; } undo++;
      }
      if (!undo) break;
    }
  }
  return { pos: Float32Array.from(pos), idx };
}

// --- export: any posed mesh to one clean solid ----------------------------------------------------------
/** Where the grid's rays along axis a cross a mesh. A ray is a row of nodes: number jb + kc * N[b], with b and c the next two axes. */
function crossings(pos, idx, o, h, N, a) {
  const b = (a + 1) % 3, c = (a + 2) % 3, nb = N[b], nc = N[c], ob = o[b], oc = o[c], nt = idx.length;
  const count = new Int32Array(nb * nc + 1), hits = new Grow(Float64Array, 3 << 16);      // three numbers each: where, which ray, in or out
  for (let t = 0; t < nt; t += 3) {
    const A = idx[t] * 3, B = idx[t + 1] * 3, C = idx[t + 2] * 3, ab = pos[A + b], bb = pos[B + b], cb = pos[C + b], ac = pos[A + c], bc = pos[B + c], cc = pos[C + c];
    const j0 = Math.max(0, Math.ceil((Math.min(ab, bb, cb) - ob) / h)), j1 = Math.min(nb - 1, Math.floor((Math.max(ab, bb, cb) - ob) / h));
    const k0 = Math.max(0, Math.ceil((Math.min(ac, bc, cc) - oc) / h)), k1 = Math.min(nc - 1, Math.floor((Math.max(ac, bc, cc) - oc) / h));
    if (j0 > j1 || k0 > k1) continue;
    const area = (bb - ab) * (cc - ac) - (cb - ab) * (bc - ac); // twice the signed area seen down the axis
    if (Math.abs(area) < 1e-14) continue;
    const pa = pos[A + a], qa = pos[B + a], ra = pos[C + a], way = area > 0 ? -1 : 1, H = hits.room((j1 - j0 + 1) * (k1 - k0 + 1) * 3); let q = hits.n;
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) {
      const pb = ob + j * h, pc = oc + k * h;
      const w0 = (bb - pb) * (cc - pc) - (cb - pb) * (bc - pc), w1 = (cb - pb) * (ac - pc) - (ab - pb) * (cc - pc), w2 = (ab - pb) * (bc - pc) - (bb - pb) * (ac - pc);
      if (area > 0 ? w0 < 0 || w1 < 0 || w2 < 0 : w0 > 0 || w1 > 0 || w2 > 0) continue;
      const r = j + k * nb; H[q] = (w0 * pa + w1 * qa + w2 * ra) / area; H[q + 1] = r; H[q + 2] = way; q += 3; count[r + 1]++;
    }
    hits.n = q;
  }
  for (let r = 0; r < nb * nc; r++) count[r + 1] += count[r];
  const nh = hits.n / 3, H = hits.a, T = new Float64Array(nh), S = new Int8Array(nh), fill = count.slice();
  for (let i = 0; i < nh; i++) {      // into its ray, in order along it
    const r = H[i * 3 + 1], t = H[i * 3]; let at = fill[r]++; const from = count[r];
    while (at > from && T[at - 1] > t) { T[at] = T[at - 1]; S[at] = S[at - 1]; at--; }
    T[at] = t; S[at] = H[i * 3 + 2];
  }
  return { T, S, count };
}
/** From those, the nodes inside as that axis sees it, and the crossings between outside (winding 0) and inside (winding > 0): keep[start[ray]] and on. */
function windings({ T, S, count }, o, h, N, a) {
  const [nx, ny, nz] = N, W = words(nx), up = W * ny, by = a === 1 ? W : up, last = N[a] - 1, oa = o[a], nb = N[(a + 1) % 3], nc = N[(a + 2) % 3];
  const keep = new Float64Array(T.length), start = new Int32Array(nb * nc + 1), bits = new Int32Array(up * nz); let kept = 0;
  const ray = (r, jb, kc) => {
    for (let q = count[r], end = count[r + 1], w = 0, i = 0; q < end; q++) {
      const was = w > 0; w += S[q]; const now = w > 0, until = Math.min(last, Math.floor((T[q] - oa) / h));
      // Nodes before this crossing take the winding so far: from i up to `until` are inside. Along x that is a run of bits; along
      // y and z only its two ends are marked, and what lies between is filled in below.
      if (was && i <= until) {
        if (a === 0) for (let x = i >> 5, n = r * W; x <= until >> 5; x++) bits[n + x] |= (x === i >> 5 ? -1 << (i & 31) : -1) & (x === until >> 5 ? -1 >>> (31 - (until & 31)) : -1);
        else { const n = a === 1 ? jb * up + (kc >> 5) : kc * W + (jb >> 5), one = 1 << ((a === 1 ? kc : jb) & 31); bits[n + i * by] ^= one; bits[n + (until + 1) * by] ^= one; }
      }
      if (i <= until) i = until + 1;
      if (was !== now) keep[kept++] = T[q];
    }
  };
  for (let kc = 0, r = 0; kc < nc; kc++) for (let jb = 0; jb < nb; jb++) { if (count[r + 1] > count[r]) ray(r, jb, kc); start[++r] = kept; }
  if (a) for (let n = by; n < bits.length; n++) bits[n] ^= bits[n - by];
  return { bits, keep, start };
}

/**
 * Rebuild the volume enclosed by a closed (possibly self-overlapping, folded) mesh as one clean
 * manifold surface. Inside is where the winding number is positive, so overlapping limbs fuse,
 * folded-over skin at deep bends is absorbed, and pockets of air sealed inside are filled.
 * Works by casting rays along the three axes through every grid node: exact crossings, no distances.
 * @param h grid spacing (figure units). 0.3 keeps a face; before thinning there are about area / h^2 * 2 triangles.
 * @param tol how far thinning may move the surface (figure units); 0 for none
 */
export function solidify({ pos, idx }, h = 0.3, tol = 0.005) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) for (let d = 0; d < 3; d++) { const v = pos[i + d]; if (v < lo[d]) lo[d] = v; if (v > hi[d]) hi[d] = v; }
  // Odd offsets keep rays off vertices and edges.
  const o = [lo[0] - 2 * h + 0.1234567 * h, lo[1] - 2 * h + 0.2718281 * h, lo[2] - 2 * h + 0.3141592 * h];
  const N = [0, 1, 2].map((d) => Math.ceil((hi[d] - o[d]) / h) + 3), [nx, ny, nz] = N, W = words(nx), rows = ny * nz, all = rows * W;
  const axes = [0, 1, 2].map((a) => windings(crossings(pos, idx, o, h, N, a), o, h, N, a)), [bits, by, bz] = axes.map((x) => x.bits);      // what each axis says is inside
  for (let n = 0; n < all; n++) { const x = bits[n], y = by[n], z = bz[n]; bits[n] = (x & y) | (z & (x | y)); }      // two of the three
  // Fill sealed pockets: anything outside that the outside cannot reach. Only a gap between nodes inside on the same row can be one:
  // it is not if it, or a gap it touches, touches the open end of a row beside it.
  const span = spans(nx, rows, bits), gap0 = new Int32Array(rows + 1), gaps = new Grow(Int32Array); let pockets = 0;      // [first, last, row] of each gap
  for (let r = 0; r < rows; r++) {
    const from = gaps.n; gap0[r] = from / 3; if (span.hi[r] < 0) continue;
    for (let i = span.lo[r], w = i >> 5, e = span.hi[r] >> 5, m = ~bits[r * W + w] & (-1 << (i & 31)); ;) {
      if (w === e) m &= -1 >>> (31 - (span.hi[r] & 31));
      while (m) {
        const a = lowest(m), rest = ~(m >>> a), b = a + (rest ? lowest(rest) : 32) - 1, G = gaps.room(3); m = b === 31 ? 0 : m & (-1 << (b + 1));
        if (a === 0 && gaps.n > from && G[gaps.n - 2] === w * 32 - 1) G[gaps.n - 2] = w * 32 + b; else { G[gaps.n++] = w * 32 + a; G[gaps.n++] = w * 32 + b; G[gaps.n++] = r; }
      }
      if (++w > e) break; m = ~bits[r * W + w];
    }
  }
  gap0[rows] = gaps.n / 3;
  const G = gaps.a, open = gaps.n / 3, root = new Int32Array(open + 1), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let i = 0; i <= open; i++) root[i] = i;
  for (let g = 0; g < open; g++) {
    const a = G[g * 3], b = G[g * 3 + 1], r = G[g * 3 + 2];
    for (let k = 0; k < 4; k++) {
      const s = k === 0 ? r - 1 : k === 1 ? r - ny : k === 2 ? r + 1 : r + ny; if (a < span.lo[s] || b > span.hi[s]) root[find(g)] = find(open);
      if (k < 2) for (let q = gap0[s]; q < gap0[s + 1]; q++) if (G[q * 3] <= b && G[q * 3 + 1] >= a) root[find(q)] = find(g);
    }
  }
  for (let g = 0; g < open; g++) if (find(g) !== find(open)) for (let i = G[g * 3], n = G[g * 3 + 2] * W; i <= G[g * 3 + 1]; i++) { bits[n + (i >> 5)] |= 1 << (i & 31); pockets++; }
  const { changed, cells } = untangle(nx, ny, nz, bits, span), odd = new Int32Array(all), p = [0, 0, 0]; for (const n of changed) { const i = n % nx; odd[((n - i) / nx) * W + (i >> 5)] |= 1 << (i & 31); }
  const is = (i, r) => (odd[r * W + (i >> 5)] >>> (i & 31)) & 1;
  const cross = (ax, n, i, j, k) => {
    p[0] = o[0] + i * h; p[1] = o[1] + j * h; p[2] = o[2] + k * h; const row = j + k * ny;
    if (!is(i, row) && !(ax === 0 ? is(i + 1, row) : is(i, row + (ax === 1 ? 1 : ny)))) {
      const { keep, start } = axes[ax], r = ax === 0 ? row : ax === 1 ? k + i * nz : i + j * nx, t0 = p[ax], t1 = t0 + h, end = start[r + 1];
      let s = 0, m = 0; for (let q = start[r]; q < end; q++) { const t = keep[q]; if (t >= t0 && t <= t1) { s += t; m++; } }
      if (m) { p[ax] = s / m; return p; }
    }
    p[ax] += h / 2; return p;
  };
  const { crumbs, ...net } = dropCrumbs(nets(nx, ny, nz, bits, span, cells, cross)), whole = split(taubin(net, 3)), mesh = tol > 0 ? thin(whole, tol) : { pos: whole.pos, idx: whole.idx };
  mesh.crumbs = crumbs; mesh.pockets = pockets; mesh.fixed = changed.length;
  return mesh;
}

/** Volume-keeping smoothing (Taubin lambda/mu): takes the grain off a net without shrinking it. Steps stay far below a cell. */
function taubin(net, iters = 3, lambda = 0.5, mu = -0.53) {
  const { quad } = net, count = new Uint8Array(net.pos.length / 3), sum = new Float64Array(net.pos.length); let P = net.pos, Q = new Float32Array(P.length);
  for (let o = 0; o < quad.length; o += 4) { count[quad[o]] += 2; count[quad[o + 1]]++; count[quad[o + 2]] += 2; count[quad[o + 3]]++; }
  for (let it = 0; it < iters * 2; it++) { sum.fill(0); gather(quad, P, sum); slide(P, Q, sum, count, it % 2 ? mu : lambda); [P, Q] = [Q, P]; }
  return { ...net, pos: P };
}
/** Add up the neighbours of every point of a net. Each corner of a face takes the one after it (going all the way round a point, that is every neighbour once), and the first and third each other. */
function gather(quad, P, sum) {
  for (let o = 0; o < quad.length; o += 4) {
    const a = quad[o] * 3, b = quad[o + 1] * 3, c = quad[o + 2] * 3, d = quad[o + 3] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2], cx = P[c], cy = P[c + 1], cz = P[c + 2];
    sum[a] += P[b] + cx; sum[a + 1] += P[b + 1] + cy; sum[a + 2] += P[b + 2] + cz; sum[b] += cx; sum[b + 1] += cy; sum[b + 2] += cz;
    sum[c] += P[d] + ax; sum[c + 1] += P[d + 1] + ay; sum[c + 2] += P[d + 2] + az; sum[d] += ax; sum[d + 1] += ay; sum[d + 2] += az;
  }
}
/** Move every point by f towards the middle of its neighbours. */
function slide(P, Q, sum, count, f) {
  for (let v = 0, i = 0; v < count.length; v++, i += 3) { const l = count[v]; Q[i] = P[i] + f * (sum[i] / l - P[i]); Q[i + 1] = P[i + 1] + f * (sum[i + 1] / l - P[i + 1]); Q[i + 2] = P[i + 2] + f * (sum[i + 2] / l - P[i + 2]); }
}

/** Remove loose crumbs (a sliver of folded skin sealed off on its own): pieces under 0.1% of the biggest. */
function dropCrumbs({ pos, quad, turned, pair, piece, pieces, size }) {
  if (pieces.length < 2) return { pos, quad, turned, pair, crumbs: 0 };
  const nq = turned.length, big = Math.max(...pieces.map((r) => size[r])), crumbs = pieces.filter((r) => !(size[r] > big * 1e-3)).length; if (!crumbs) return { pos, quad, turned, pair, crumbs };
  const nv = pos.length / 3, map = new Int32Array(nv).fill(-1), to = new Int32Array(nq).fill(-1), P = new Float32Array(nv * 3); let n = 0, m = 0;
  const take = (v) => { if (map[v] < 0) { P[n * 3] = pos[v * 3]; P[n * 3 + 1] = pos[v * 3 + 1]; P[n * 3 + 2] = pos[v * 3 + 2]; map[v] = n++; } };
  for (let q = 0, o = 0; q < nq; q++, o += 4) if (size[piece[quad[o]]] > big * 1e-3) {      // points are numbered in the order the triangles come to them
    const a = quad[o], b = quad[o + 1], c = quad[o + 2], d = quad[o + 3], t = turned[q]; if (t) { take(d); take(a); take(c); take(b); } else { take(a); take(b); take(c); take(d); }
    const e = m * 4; quad[e] = map[a]; quad[e + 1] = map[b]; quad[e + 2] = map[c]; quad[e + 3] = map[d]; turned[m] = t; to[q] = m++;
  }
  for (let q = 0; q < nq; q++) if (to[q] >= 0) for (let k = 0; k < 4; k++) { const g = pair[q * 4 + k]; pair[to[q] * 4 + k] = to[g >> 2] * 4 + (g & 3); }
  return { pos: P.slice(0, n * 3), quad: quad.subarray(0, m * 4), turned: turned.subarray(0, m), pair, crumbs };
}

/**
 * Fewer triangles for the same shape: closes up edges wherever that keeps the surface within about `tol` of where it was,
 * the flattest first. For fine, even, closed meshes such as solidify's; much quicker than decimate, which works to a number
 * of triangles. The mesh stays closed, and no triangle turns over. `twin`, if known: the same edge in the triangle on its other side.
 */
export function thin({ pos, idx, twin = twins(idx, pos.length / 3), ...rest }, tol) {
  if (!twin) return { pos, idx, ...rest };
  const nv = pos.length / 3, nh = idx.length, P = new Float64Array(pos);
  // Each half-edge e has the point it ends at and the next half-edge round the point it starts from; its triangle is that point, end[e] and end[turn[e]].
  const end = new Int32Array(nh), turn = new Int32Array(nh), next = (e) => (e % 3 === 2 ? e - 2 : e + 1), prev = (e) => (e % 3 ? e - 1 : e + 2);
  // Squared distance to the planes of the triangles a point stands for, weighted by their area (the last number is that area).
  const Q = new Float64Array(nv * 11), round = new Int32Array(nv);      // round: how many triangles round each point
  for (let t = 0; t < nh; t += 3) {
    const i = idx[t], j = idx[t + 1], k = idx[t + 2], a = i * 3, b = j * 3, c = k * 3;
    end[t] = j; end[t + 1] = k; end[t + 2] = i; turn[t] = twin[t + 2]; turn[t + 1] = twin[t]; turn[t + 2] = twin[t + 1]; round[i]++; round[j]++; round[k]++;
    const X = P[a], Y = P[a + 1], Z = P[a + 2], ux = P[b] - X, uy = P[b + 1] - Y, uz = P[b + 2] - Z, vx = P[c] - X, vy = P[c + 1] - Y, vz = P[c + 2] - Z;
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-12) continue; x /= l; y /= l; z /= l; const d = -(x * X + y * Y + z * Z);
    const lx = l * x, ly = l * y, lz = l * z, ld = l * d, xx = lx * x, xy = lx * y, xz = lx * z, xd = lx * d, yy = ly * y, yz = ly * z, yd = ly * d, zz = lz * z, zd = lz * d, dd = ld * d;
    for (let n = 0, q = i * 11; n < 3; n++, q = (n === 1 ? j : k) * 11) { Q[q] += xx; Q[q + 1] += xy; Q[q + 2] += xz; Q[q + 3] += xd; Q[q + 4] += yy; Q[q + 5] += yz; Q[q + 6] += yd; Q[q + 7] += zz; Q[q + 8] += zd; Q[q + 9] += dd; Q[q + 10] += l; }
  }
  const dead = new Uint8Array(nh / 3), mark = new Int32Array(nv); let stamp = 0;
  /** Can every triangle round e's start, but the two on e, have that corner at x, y, z instead? `side`: 0 to mark the points round it, 1 to refuse if one is marked: the two ends may share only the two points opposite the edge, or the surface would pinch. */
  const fits = (e, u, last, x, y, z, side) => {
    const v = u * 3, X = P[v], Y = P[v + 1], Z = P[v + 2]; let f = turn[e], b = end[f] * 3, bX = P[b], bY = P[b + 1], bZ = P[b + 2], bx = bX - x, by = bY - y, bz = bZ - z, bb = bx * bx + by * by + bz * bz;
    while (f !== last) {
      f = turn[f]; const w = end[f]; if (side) { if (f !== last && mark[w] === stamp) return false; } else mark[w] = stamp;
      const c = w * 3, cX = P[c], cY = P[c + 1], cZ = P[c + 2], ex = cX - bX, ey = cY - bY, ez = cZ - bZ, ax = bX - X, ay = bY - Y, az = bZ - Z;
      const m0 = ay * ez - az * ey, m1 = az * ex - ax * ez, m2 = ax * ey - ay * ex, n0 = by * ez - bz * ey, n1 = bz * ex - bx * ez, n2 = bx * ey - by * ex;
      const n = n0 * n0 + n1 * n1 + n2 * n2, dot = m0 * n0 + m1 * n1 + m2 * n2, cx = cX - x, cy = cY - y, cz = cZ - z, cc = cx * cx + cy * cy + cz * cz;
      if (dot <= 0 || dot * dot < 0.5 * n * (m0 * m0 + m1 * m1 + m2 * m2)) return false;      // turned by more than 45 degrees
      const ee = ex * ex + ey * ey + ez * ez; if (n < 0.0025 * ee * ee || n < 0.0025 * bb * bb || n < 0.0025 * cc * cc) return false;      // a needle
      bX = cX; bY = cY; bZ = cZ; bx = cx; by = cy; bz = cz; bb = cc;
    }
    return true;
  };
  /** Close up edge e, from u to v, at x, y, z, if the triangles round it can take that. */
  const close = (e, back, u, v, x, y, z) => {
    const n = round[u] + round[v], on = next(e), g = turn[on], far = next(g), p = end[on], q = end[far]; if (n < 7 || n > 24 || round[p] < 4 || round[q] < 4) return false;      // three triangles must be left round each of the two points opposite
    stamp++; if (!fits(e, u, far, x, y, z, 0) || !fits(g, v, on, x, y, z, 1)) return false;
    for (let f = g; ;) { end[prev(f)] = u; f = turn[f]; if (f === g) break; }
    const i = turn[back], j = turn[e], k = turn[prev(g)], l = turn[g]; turn[next(i)] = j; turn[next(j)] = i; turn[next(k)] = l; turn[next(l)] = k;
    dead[(e / 3) | 0] = dead[(g / 3) | 0] = 1; round[u] = n - 4; round[p]--; round[q]--; return true;
  };
  /** Go over all edges once, closing up those that cost no more than `most`. */
  const sweep = (most) => {
    let closed = 0;
    for (let t = 0, T = 0; t < nh / 3; t++, T += 3) for (let e = T, back = T + 2; e < T + 3 && !dead[t]; back = e++) {
      const u = end[back], v = end[e]; if (u > v) continue;
      const a = u * 11, b = v * 11, U = u * 3, W = v * 3, a0 = Q[a] + Q[b], a1 = Q[a + 1] + Q[b + 1], a2 = Q[a + 2] + Q[b + 2], a3 = Q[a + 3], b3 = Q[b + 3], a4 = Q[a + 4] + Q[b + 4], a5 = Q[a + 5] + Q[b + 5], a6 = Q[a + 6], b6 = Q[b + 6], a7 = Q[a + 7] + Q[b + 7], a8 = Q[a + 8] + Q[b + 8], a9 = Q[a + 9], b9 = Q[b + 9];
      const ux = P[U], uy = P[U + 1], uz = P[U + 2], vx = P[W], vy = P[W + 1], vz = P[W + 2], mx = (ux + vx) / 2, my = (uy + vy) / 2, mz = (uz + vz) / 2, area = Q[a + 10] + Q[b + 10], lim = most * area;
      const eu = (a0 * ux + 2 * (a1 * uy + a2 * uz + a3 + b3)) * ux + (a4 * uy + 2 * (a5 * uz + a6 + b6)) * uy + (a7 * uz + 2 * a8) * uz + a9 + b9;
      const ev = (a0 * vx + 2 * (a1 * vy + a2 * vz + a3 + b3)) * vx + (a4 * vy + 2 * (a5 * vz + a6 + b6)) * vy + (a7 * vz + 2 * a8) * vz + a9 + b9;
      const em = (a0 * mx + 2 * (a1 * my + a2 * mz + a3 + b3)) * mx + (a4 * my + 2 * (a5 * mz + a6 + b6)) * my + (a7 * mz + 2 * a8) * mz + a9 + b9;
      if (eu > lim && ev > lim && em > lim) continue;
      const at = em <= eu && em <= ev ? 0 : eu <= ev ? 1 : 2, x = at === 0 ? mx : at === 1 ? ux : vx, y = at === 0 ? my : at === 1 ? uy : vy, z = at === 0 ? mz : at === 1 ? uz : vz; if (!close(e, back, u, v, x, y, z)) continue;
      P[U] = x; P[U + 1] = y; P[U + 2] = z; closed++;
      Q[a] = a0; Q[a + 1] = a1; Q[a + 2] = a2; Q[a + 3] = a3 + b3; Q[a + 4] = a4; Q[a + 5] = a5; Q[a + 6] = a6 + b6; Q[a + 7] = a7; Q[a + 8] = a8; Q[a + 9] = a9 + b9; Q[a + 10] = area;
    }
    return closed;
  };
  for (const share of [0.04, 0.2, 0.5, 1, 1]) if (sweep(share * tol * tol) < nv * 0.002 && share === 1) break;
  const map = new Int32Array(nv).fill(-1), out = new Float32Array(nv * 3), I = new Uint32Array(nh); let n = 0, m = 0;
  for (let e = 0; e < nh; e++) if (!dead[(e / 3) | 0]) { const v = end[prev(e)]; if (map[v] < 0) { map[v] = n; out[n * 3] = P[v * 3]; out[n * 3 + 1] = P[v * 3 + 1]; out[n * 3 + 2] = P[v * 3 + 2]; n++; } I[m++] = map[v]; }
  return { ...rest, pos: out.slice(0, n * 3), idx: I.slice(0, m) };
}
/** For each edge of each triangle, the same edge in the triangle on its other side; null if any has none. */
function twins(idx, nv) {
  const nh = idx.length, twin = new Int32Array(nh).fill(-1), next = (e) => (e % 3 === 2 ? e - 2 : e + 1);
  const from = new Int32Array(nv + 1), at = new Int32Array(nh); for (let e = 0; e < nh; e++) from[idx[e] + 1]++; for (let v = 0; v < nv; v++) from[v + 1] += from[v];
  const fill = from.slice(); for (let e = 0; e < nh; e++) at[fill[idx[e]]++] = e;
  for (let e = 0; e < nh; e++) if (twin[e] < 0) { const a = idx[e], b = idx[next(e)]; for (let i = from[b]; i < from[b + 1]; i++) { const g = at[i]; if (idx[next(g)] === a && twin[g] < 0) { twin[e] = g; twin[g] = e; break; } } if (twin[e] < 0) return null; }
  return twin;
}
