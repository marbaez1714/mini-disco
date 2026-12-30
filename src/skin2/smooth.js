// Makes curved surfaces of the figure's flat facets, for the screen and the STL alike. Everything else (poses, clothes, grips) works on the coarse mesh; this comes
// last, on the posed points. Loop subdivision: every triangle becomes four, twice over or more, and the points settle into a smooth surface.
// Two things it takes care of. The surface keeps the thickness of what it is made from (`BACK`), or thin parts like fingers would shrink. And edges that are meant
// to be sharp stay sharp: those that fold more than `crisp` degrees at rest, such as a box, a blade, a sole or a hem. That is settled on the mesh at
// rest, so no edge turns from round to sharp in a pose.
const ROUNDS = 2, MORE = 2;                  // how often every triangle is cut in four, and how many times more at most a piece whose facets would still show
const SHOWS = 0.006;                         // when they do: how far (units) the flat facets of a piece stay off the round shape. 0.006 is 2 microns in print
const BACK = 2;                              // rounds of giving back what the surface loses by it, or thin parts would get thinner
const EVEN = 3;                              // over how many rings of points that is evened out first. Given back point by point, the unevenness of the coarse mesh would come back as ripples
const OWN = 0.4;                             // the share that is given back point by point all the same, in a face: it keeps nose, eyes and lips
export const CRISP = 65;                     // degrees: the sides of a cylinder with six sides or more run into one another, a box keeps its edges

/** One round: which points make each new one. `sharp`: the edges that stay, as a * n + b with a < b; `flat`: 1 for the triangles of a flat face, see flatOf. */
function halve(idx, n, sharp, flat) {
  const T = idx.length, edge = new Map(), ends = [], over = [], many = [], on = new Uint32Array(T);
  for (let i = 0; i < T; i++) {
    const a = idx[i], b = idx[i % 3 === 2 ? i - 2 : i + 1], key = a < b ? a * n + b : b * n + a; let e = edge.get(key);
    if (e === undefined) { edge.set(key, (e = many.length)); ends.push(a, b); over.push(-1, -1); many.push(0); }
    if (many[e] < 2) over[e * 2 + many[e]] = idx[i % 3 ? i - 1 : i + 2]; many[e]++; on[i] = e;
  }
  const E = many.length, hard = new Uint8Array(E), even = new Uint8Array(E).fill(1), rough = new Uint8Array(n), folds = new Uint8Array(n), first = new Uint32Array(n + 1), along = new Int32Array(n * 2).fill(-1);
  for (let i = 0; i < T; i++) if (!flat[(i / 3) | 0]) { even[on[i]] = 0; rough[idx[i]] = 1; }
  for (const [key, e] of edge) {
    const a = ends[e * 2], b = ends[e * 2 + 1]; first[a + 1]++; first[b + 1]++; if (many[e] === 2 && !sharp.has(key)) continue;
    hard[e] = 1; for (const [v, w] of [[a, b], [b, a]]) { if (folds[v] < 2) along[v * 2 + folds[v]] = w; if (folds[v] < 3) folds[v]++; }
  }
  for (let v = 0; v < n; v++) first[v + 1] += first[v];
  const fill = first.slice(), near = new Uint32Array(first[n]); for (let e = 0; e < E; e++) { const a = ends[e * 2], b = ends[e * 2 + 1]; near[fill[a]++] = b; near[fill[b]++] = a; }
  const fine = new Uint32Array(T * 4), next = new Set(), m = n + E;
  for (let i = 0; i < T; i += 3) { const [a, b, c, x, y, z] = [idx[i], idx[i + 1], idx[i + 2], n + on[i], n + on[i + 1], n + on[i + 2]]; fine.set([a, x, z, x, b, y, z, y, c, x, y, z], i * 4); }
  for (let e = 0; e < E; e++) if (hard[e]) next.add(ends[e * 2] * m + n + e).add(ends[e * 2 + 1] * m + n + e);
  return { n, E, ends: Uint32Array.from(ends), over: Int32Array.from(over), hard, even, rough, folds, along, first, near, idx: fine, sharp: next };
}
/** How much a point with `k` neighbours keeps of itself, in one round and in the end. */
const KEEPS = Array.from({ length: 64 }, (_, k) => { if (!k) return [1, 1]; const b = (0.625 - (0.375 + 0.25 * Math.cos((2 * Math.PI) / k)) ** 2) / k; return [1 - k * b, 1 / (1 + (8 / 3) * k * b)]; });
/** Every point drawn towards those next to it: along its edge if it lies on a sharp one, not at all where three meet or in the middle of a flat face. `last`: to where it ends up after ever more rounds. */
function settle({ n, rough, folds, along, first, near }, P, out, last) {
  for (let v = 0; v < n; v++) {
    const o = v * 3; let x = 0, y = 0, z = 0, keep = 1;
    if (folds[v] === 2) { const a = along[v * 2] * 3, b = along[v * 2 + 1] * 3; keep = last ? 2 / 3 : 0.75; x = (P[a] + P[b]) / 2; y = (P[a + 1] + P[b + 1]) / 2; z = (P[a + 2] + P[b + 2]) / 2; }
    else if (folds[v] < 2 && rough[v]) {
      const from = first[v], to = first[v + 1], k = to - from; keep = KEEPS[Math.min(63, k)][last ? 1 : 0];
      for (let i = from; i < to; i++) { const a = near[i] * 3; x += P[a]; y += P[a + 1]; z += P[a + 2]; } if (k) { x /= k; y /= k; z /= k; }
    }
    out[o] = P[o] * keep + x * (1 - keep); out[o + 1] = P[o + 1] * keep + y * (1 - keep); out[o + 2] = P[o + 2] * keep + z * (1 - keep);
  }
}
function round(step, P) {
  const { n, E, ends, over, hard, even } = step, out = new Float32Array((n + E) * 3); settle(step, P, out, false);
  for (let e = 0, o = n * 3; e < E; e++, o += 3) {
    const a = ends[e * 2] * 3, b = ends[e * 2 + 1] * 3, c = over[e * 2] * 3, d = over[e * 2 + 1] * 3;
    for (let k = 0; k < 3; k++) out[o + k] = hard[e] || even[e] ? (P[a + k] + P[b + k]) / 2 : 0.375 * (P[a + k] + P[b + k]) + 0.125 * (P[c + k] + P[d + k]);
  }
  return out;
}

/** Which way every triangle faces: three numbers each. */
function normals(idx, P) {
  const N = new Float64Array(idx.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; N[t] = x / l; N[t + 1] = y / l; N[t + 2] = z / l;
  }
  return N;
}
/** The edges of a mesh at rest that fold more than its facets allow. `crisp(t)`: how many degrees facet t may fold, the lower of the two counts. */
function sharpOf(idx, P, n, crisp) {
  const N = normals(idx, P), at = new Map(), sharp = new Set();
  for (let i = 0; i < idx.length; i++) {
    const a = idx[i], b = idx[i % 3 === 2 ? i - 2 : i + 1], key = a < b ? a * n + b : b * n + a, t = (i / 3) | 0, u = at.get(key); if (u === undefined) { at.set(key, t); continue; }
    if (N[t * 3] * N[u * 3] + N[t * 3 + 1] * N[u * 3 + 1] + N[t * 3 + 2] * N[u * 3 + 2] < Math.cos((Math.min(180, crisp(t), crisp(u)) * Math.PI) / 180) - 1e-6) sharp.add(key);
  }
  return sharp;
}

/** The triangles of flat faces with sharp edges all round: 1 for each. They stay as they are: smoothed, the long ones among them would be drawn out over the edge of the face, and overlap. */
function flatOf(idx, P, n, sharp) {
  const T = idx.length / 3, N = normals(idx, P), at = new Map(), flat = new Uint8Array(T).fill(1);
  for (let i = 0; i < idx.length; i++) {
    const a = idx[i], b = idx[i % 3 === 2 ? i - 2 : i + 1], key = a < b ? a * n + b : b * n + a, t = (i / 3) | 0, u = at.get(key); if (u === undefined) { at.set(key, t); continue; }
    if (!sharp.has(key) && N[t * 3] * N[u * 3] + N[t * 3 + 1] * N[u * 3 + 1] + N[t * 3 + 2] * N[u * 3 + 2] < 1 - 1e-6) flat[t] = flat[u] = 0;
  }
  return flat;
}

/** The triangles of those separate pieces of a mesh whose facets still show: 1 for each. */
function coarse(idx, P, n, sharp) {
  const root = Int32Array.from({ length: n }, (_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }; for (let i = 0; i < idx.length; i += 3) { root[find(idx[i])] = find(idx[i + 1]); root[find(idx[i + 1])] = find(idx[i + 2]); }
  const T = idx.length / 3, N = new Float64Array(T * 3), W = new Float64Array(T), off = new Map(), first = new Int32Array(n).fill(-1), next = new Int32Array(T * 3), to = new Uint32Array(T * 3);      // the edges by their lower point, in chains: a map of them all takes many times as long
  for (let t = 0; t < T; t++) {
    const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
    N[t * 3] = x / l; N[t * 3 + 1] = y / l; N[t * 3 + 2] = z / l; const w = W[t] = l / Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), 1e-9);      // w: how narrow it is
    for (let k = 0; k < 3; k++) {
      const p = idx[t * 3 + k], q = idx[t * 3 + (k + 1) % 3], a = Math.min(p, q), b = Math.max(p, q), i = t * 3 + k; let e = first[a]; while (e >= 0 && to[e] !== b) e = next[e]; if (e < 0) { to[i] = b; next[i] = first[a]; first[a] = i; continue; } if (sharp.has(a * n + b)) continue;
      const u = (e / 3) | 0, cos = N[t * 3] * N[u * 3] + N[t * 3 + 1] * N[u * 3 + 1] + N[t * 3 + 2] * N[u * 3 + 2], piece = find(p); if (cos > 1 - 1e-6) continue; let list = off.get(piece);      // edges within a flat face say nothing about the round ones
      if (!list) off.set(piece, (list = [])); list.push((Math.acos(Math.min(1, Math.max(-1, cos))) * Math.min(w, W[u])) / 8);
    }
  }
  const rough = new Set(); for (const [piece, list] of off) { list.sort((a, b) => a - b); if (list[Math.floor(list.length * 0.9)] > SHOWS) rough.add(piece); }      // a few sharp dents do not count
  return Uint8Array.from({ length: T }, (_, t) => (rough.has(find(idx[t * 3])) ? 1 : 0));
}

/**
 * How to make a mesh smooth, worked out once for all its poses.
 * @param idx   its triangles   @param rest its points at rest   @param crisp see sharpOf   @param own see OWN: the share of each point
 * @returns {{idx: Uint32Array, count: number, of: (t: number) => number, put: (P: ArrayLike<number>) => Float32Array}} the finer triangles, how many points they
 *   have, which triangle each came from, and what gives those points for the points of the mesh in a pose. The first ones are the points of the mesh itself.
 */
export function smoother(idx, rest, crisp = () => CRISP, own = null) {
  const steps = []; let n = rest.length / 3, tris = idx, sharp = sharpOf(idx, rest, n, crisp), from = Uint32Array.from({ length: idx.length / 3 }, (_, t) => t), P = Float32Array.from(rest); const flat = flatOf(idx, rest, n, sharp);
  for (let k = 0; k < ROUNDS + MORE; k++) {
    const go = k < ROUNDS ? null : coarse(tris, P, n, sharp); if (go && !go.includes(1)) break;
    const pick = (on) => { const T = []; from.forEach((_, t) => { if (!go || !!go[t] === on) T.push(t); }); return T; }, list = pick(true), rest = go ? pick(false) : [], corners = (l) => Uint32Array.from({ length: l.length * 3 }, (_, i) => tris[l[(i / 3) | 0] * 3 + (i % 3)]);
    const s = halve(corners(list), n, sharp, list.map((t) => flat[from[t]])), old = corners(rest), all = new Uint32Array(old.length + s.idx.length), of = new Uint32Array(all.length / 3); all.set(old); all.set(s.idx, old.length);
    rest.forEach((t, i) => { of[i] = from[t]; }); for (let i = 0; i < list.length * 4; i++) of[rest.length + i] = from[list[i >> 2]];
    steps.push(s); P = round(s, P); tris = all; from = of; sharp = s.sharp; n += s.E;
  }
  const mine = Float32Array.from({ length: rest.length }, (_, i) => (own ? own((i / 3) | 0) : 0));
  const put = (P) => {
    let Q = Float32Array.from(P); const R = new Float32Array(P.length), [first] = steps;
    for (let k = 0; k < BACK; k++) {
      settle(first, Q, R, true); const lost = R.map((x, i) => P[i] - x); let D = lost, E = new Float32Array(P.length);
      for (let n = 0; n < EVEN; n++) { settle(first, D, E, true); [D, E] = [E, n ? D : new Float32Array(P.length)]; }
      for (let i = 0; i < Q.length; i++) Q[i] += D[i] + (lost[i] - D[i]) * mine[i];
    }
    for (const s of steps) Q = round(s, Q);
    return Q;
  };
  /** For the finer points: which bones carry them, from `si` and `sw` of the mesh (four each). Only for lighting up a part of the body. */
  const bones = (si, sw) => {
    let I = Array.from(si), W = Array.from(sw); const by = new Map();
    for (const { E, ends } of steps) for (let e = 0; e < E; e++) {
      by.clear(); for (const v of [ends[e * 2], ends[e * 2 + 1]]) for (let k = v * 4; k < v * 4 + 4; k++) if (W[k]) by.set(I[k], (by.get(I[k]) ?? 0) + W[k] / 2);
      const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0) || 1; for (let k = 0; k < 4; k++) { I.push(top[k]?.[0] ?? 0); W.push((top[k]?.[1] ?? 0) / sum); }
    }
    return { si: Uint16Array.from(I), sw: Float32Array.from(W) };
  };
  return { idx: tris, count: n, of: (t) => from[t], put, bones };
}

const known = new WeakMap();
/** The smoother of a body, bare or dressed. Bare skin has no sharp edges; clothes and hard pieces fold as they are told (`crisp` in costumes.js). */
export function smootherOf(d) {
  if (!known.has(d.idx)) known.set(d.idx, smoother(d.idx, d.pos, (t) => (d.parts?.[t] ? d.crisp?.[t] ?? CRISP : 180), (v) => (!d.cloth?.[v] && d.names[d.main[v]] === 'head' ? OWN : 0)));
  return known.get(d.idx);
}

const CALM = 7;                              // rounds of easing the ridges out of a body
/** The bodies were modelled for flat facets, with ridges round the kneecaps, the belly and the wrists that a smooth body should not have. This eases them out of the points at rest: in and
 *  back out again, so the limbs stay as thick as they are. Hands, feet and face stay: props, the floor and the scale go by them. `of(v)`: how much of it point v gets. */
export function calm(pos, idx, of) {
  const n = pos.length / 3, near = Array.from({ length: n }, () => new Set()), out = Float32Array.from(pos), by = Float32Array.from({ length: n }, (_, v) => of(v)); for (let i = 0; i < idx.length; i++) near[idx[i]].add(idx[i % 3 === 2 ? i - 2 : i + 1]).add(idx[i % 3 ? i - 1 : i + 2]);
  const list = near.map((s) => [...s]), to = new Float32Array(out.length);
  for (let k = 0; k < CALM * 2; k++) {
    const f = k % 2 ? -0.53 : 0.5;
    for (let v = 0; v < n; v++) for (let q = 0; q < 3; q++) { let x = 0; for (const w of list[v]) x += out[w * 3 + q]; to[v * 3 + q] = out[v * 3 + q] + (x / list[v].length - out[v * 3 + q]) * f * by[v]; }
    out.set(to);
  }
  return out;
}
