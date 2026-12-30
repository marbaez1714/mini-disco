// Shoes and hair for the base bodies. Clothes are the body's own skin pushed out (costumes.js); shoes and hair have shapes of
// their own, so here the skin inside the hem is taken away and a few hand-placed rings of points are sewn to the cut edge
// instead. Still one closed surface with nothing hidden under it. Sizes come from the body's own foot and head, so one
// definition fits every body. Lengths in cm on the 180 cm man.
import { finer } from './drape.js';

/** `lump` of points that drape.js places. */
export const DRAPED = 255;
const CM = 96.57 / 180, RAD = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Math.hypot(x, y, z), to the last bit, but many times faster: that is a slow call. */
export const size = (x, y, z) => {
  x = Math.abs(x); y = Math.abs(y); z = Math.abs(z); const m = Math.max(x, y, z); if (m === 0) return 0; x /= m; y /= m; z /= m;
  const a = x * x, b = y * y, s = a + b; return Math.sqrt(s + (z * z - (s - a - b))) * m;
};
/** The same for Math.hypot(x, z). */
export const flat = (x, z) => { x = Math.abs(x); z = Math.abs(z); const m = Math.max(x, z); if (m === 0) return 0; x /= m; z /= m; return Math.sqrt(x * x + z * z) * m; };
/** Value at x on a line through [x, value] points. */
const along = (pts, x) => { let i = 1; while (i < pts.length - 1 && x > pts[i][0]) i++; const [a, b] = [pts[i - 1], pts[i]]; return lerp(a[1], b[1], Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])))); };

/** The bones with such a name, and how much of a point they carry together. */
const bones = (b, name) => b.skinNames.map((n, i) => (name.test(n) ? i : -1)).filter((i) => i >= 0), share = (w, list) => { let s = 0; for (const i of list) s += w[i]; return s; };

/** Triangles between two rows of points that start and end together: whichever row lags behind takes the next step. */
function zip(A, B, at, face) {
  const walk = (R) => { const s = [0]; for (let i = 1; i < R.length; i++) s.push(s[i - 1] + dist(at(R[i - 1]), at(R[i]))); return s.map((x) => x / s.at(-1)); };
  const a = walk(A), b = walk(B); let i = 0, j = 0;
  while (i < A.length - 1 || j < B.length - 1) {
    if (j === B.length - 1 || (i < A.length - 1 && (a[i] + a[i + 1]) / 2 <= (b[j] + b[j + 1]) / 2)) { face(A[i], A[i + 1], B[j]); i++; }
    else { face(A[i], B[j + 1], B[j]); j++; }
  }
}

// --- shoes ------------------------------------------------------------------------------------------------------------------
// The outline of the shoe seen from above, from the toe round by the outside to the heel and back by the inside: [how far along
// from heel to toe, how far out to the side of the foot]. The tip is over the big toe, the waist is narrow. Both sides have the
// same steps along, so the sole can be laid straight across. Two steps lie close together: there the front of the heel goes straight up (`arch`).
const LAST = [[1, -0.3], [0.97, 0.2], [0.9, 0.64], [0.8, 0.91], [0.67, 1], [0.5, 0.92], [0.335, 0.84], [0.3, 0.86], [0.13, 0.84], [0.04, 0.6], [0, 0],
  [0.04, -0.6], [0.13, -0.84], [0.3, -0.86], [0.335, -0.8], [0.5, -0.79], [0.67, -0.95], [0.8, -1.02], [0.9, -0.94], [0.97, -0.74]];
const HIGH = LAST.map(([u, v]) => [u === 0.335 ? 0.38 : u === 0.3 ? 0.265 : u, v]);      // higher up nothing needs those two so close
const COL = LAST.length, WAIST = 5;           // the step along where the forefoot ends and the ankle begins
// which way the points of a ring round the shin lie, in degrees from the toe round by the outside: closer together in front, where it runs out into the forefoot
const ROUND = [0, 24, 50, 76, 102, 130, 156, 180, 204, 230, 258, 284, 310, 336].map((a) => a * RAD);
const measuredFeet = new WeakMap();
/** Both feet of the bare body: where they start and end, their sides, and points given along and across them. */
export function feet(b) {
  if (measuredFeet.has(b)) return measuredFeet.get(b);
  const out = {};
  for (const s of 'lr') {
    const x = s === 'l' ? 1 : -1, low = []; for (let v = 0; v < b.count; v++) if (b.pos[v * 3] * x > 0 && b.pos[v * 3 + 1] < 5 * CM) low.push([b.pos[v * 3], b.pos[v * 3 + 2]]);
    const back = Math.min(...low.map((p) => p[1])), rear = low.filter((p) => p[1] < back + 0.5 * CM), heel = [rear.reduce((t, p) => t + p[0], 0) / rear.length, back];
    const toe = b.marks['toe_' + s], dx = toe.x - heel[0], dz = toe.z - heel[1], l = Math.hypot(dx, dz), f = [dx / l, dz / l], o = [f[1] * x, -f[0] * x];      // forward, and out to the side
    const uv = low.map(([px, pz]) => [(px - heel[0]) * f[0] + (pz - heel[1]) * f[1], (px - heel[0]) * o[0] + (pz - heel[1]) * o[1]]), u0 = Math.min(...uv.map((p) => p[0])), u1 = Math.max(...uv.map((p) => p[0]));
    /** Where the foot's sides are at `u`: the widest line between any two points of it. */
    const known = new Map(), sides = (u) => {
      if (known.has(u)) return known.get(u); let lo = Infinity, hi = -Infinity; const ahead = uv.filter((q) => q[0] >= u);
      for (const [a, c] of uv) if (a <= u) for (const [d, e] of ahead) { const v = d - a < 1e-6 ? c : lerp(c, e, (u - a) / (d - a)); if (v < lo) lo = v; if (v > hi) hi = v; }
      known.set(u, [lo, hi]); return known.get(u);
    };
    out[s] = { x, u0, u1, sides, to: (u, y, v) => [heel[0] + f[0] * u + o[0] * v, y, heel[1] + f[1] * u + o[1] * v], from: (p) => [(p[0] - heel[0]) * f[0] + (p[2] - heel[1]) * f[1], (p[0] - heel[0]) * o[0] + (p[2] - heel[1]) * o[1]] };
  }
  measuredFeet.set(b, out); return out;
}
/** A ring of points round the shin at height y, `off` outside it, starting at the toe and going round by the outside. */
function shin(b, s, y, off) {
  const F = feet(b)[s], pts = [], x = s === 'l' ? 1 : -1;
  for (let t = 0; t < b.idx.length; t += 3) for (let k = 0; k < 3; k++) {
    const i = b.idx[t + k] * 3, j = b.idx[t + (k + 1) % 3] * 3, u = b.pos[i + 1] - y, v = b.pos[j + 1] - y; if (b.pos[i] * x < 0 || u * v >= 0) continue;
    const q = u / (u - v); pts.push(F.from([lerp(b.pos[i], b.pos[j], q), y, lerp(b.pos[i + 2], b.pos[j + 2], q)]));
  }
  // how far out the skin lies each way, seen square to it: evened out, that is a round shape which none of it comes through
  const c = [0, 1].map((k) => (Math.min(...pts.map((p) => p[k])) + Math.max(...pts.map((p) => p[k]))) / 2), D = 15 * RAD, reach = (a) => Math.max(...pts.map((p) => (p[0] - c[0]) * Math.cos(a) + (p[1] - c[1]) * Math.sin(a)));
  return ROUND.map((a) => { const [r, m, n] = [a - D, a, a + D].map(reach), R = (r + 2 * m + n) / 4 + off, t = (n - r) / (2 * Math.sin(D)); return F.to(c[0] + Math.cos(a) * R - Math.sin(a) * t, y, c[1] + Math.sin(a) * R + Math.cos(a) * t); });
}
function shoe(b, g, { hem }) {
  if (g.tucks) hem = null;                                  // the legs end inside it, not over it
  const F = feet(b), H = b.head, side = (p) => (p[0] >= 0 ? 'l' : 'r'), legs = bones(b, /^(calf|foot)_/);
  const top = (s) => (hem ? hem(s) + 1.5 * CM : g.top * CM);                        // under a trouser leg the shoe goes on up to its hem
  /** The middle of the leg at height y, as [x, z]: for a low shoe that of the ankle, for one up the calf that of the shin there. */
  const bone = (s, y) => { const a = H['foot_' + s], c = H['calf_' + s], t = g.tucks ? (y - a.y) / (c.y - a.y) : 0; return t ? [lerp(a.x, c.x, t), lerp(a.z, c.z, t)] : [a.x, a.z]; };
  const level = (s, y) => (g.tucks ? top(s) : y);                                   // up the calf the rim would show every step of the cut edge: it is laid flat
  return {
    crisp: 180,
    edge: (p, w) => [share(w, legs) > 0.5 ? top(side(p)) - p[1] : -9, 'shoe'],
    /** Which way it lies over a trouser leg inside it: away from its own shin. */
    out: g.tucks && ((p) => { const [cx, cz] = bone(side(p), p[1]), x = p[0] - cx, z = p[2] - cz, l = Math.hypot(x, z) || 1; return [x / l, 0, z / l]; }),
    /** The shoe's surface under a trouser hem: the ankle and a little more. */
    cloth: (p) => { const s = side(p), [cx, cz] = bone(s, p[1]), dx = p[0] - cx, dz = p[2] - cz, l = Math.hypot(dx, dz) || 1; return [p[0] + (dx / l) * g.ease * CM, hem ? hem(s) : level(s, p[1]), p[2] + (dz / l) * g.ease * CM]; },
    /** `loop`: the cut edge, in order; `inside`: it is already on the shoe's surface (under a trouser leg). */
    build(loop, { at, add, face, rim, sole, skinAt, inside }) {
      const s = side(at(loop[0])), f = F[s], len = f.u1 - f.u0, [cx, cz] = bone(s, top(s)), mid = f.from([cx, 0, cz]);
      // walk round from the toe, outer side first, whichever way the edge runs; the right foot is the left one mirrored
      const turn = (i) => { const [u, v] = f.from(at(i)); return Math.atan2(v - mid[1], u - mid[0]); }, dir = loop.reduce((t, a, i) => { let d = turn(loop[(i + 1) % loop.length]) - turn(a); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return t + d; }, 0);
      let L = [...loop]; if (dir < 0) L.reverse();
      const first = L.reduce((k, i, n) => (Math.abs(turn(i)) < Math.abs(turn(L[k])) ? n : k), 0); L = [...L.slice(first), ...L.slice(0, first)];
      // its points, as [along, height, out to the side], and its facets; those next to the cut edge have points of that as { cut }
      const P = [], faces = [], put = (row) => row.map((p) => P.push(p) - 1), dot = (p) => put([p])[0], spot = (i) => (i.cut === undefined ? f.to(...P[i]) : at(i.cut)), tri = (kind) => (...v) => faces.push([kind, v]);
      const strip = (A, B, kind) => { for (let i = 1; i < A.length; i++) { const [p, q, u, v] = [A[i - 1], A[i], B[i - 1], B[i]], add = tri(kind); if (dist(spot(p), spot(v)) < dist(spot(q), spot(u))) { add(p, q, v); add(p, v, u); } else { add(p, q, u); add(q, v, u); } } }, shut = (R) => [...R, R[0]];
      const wide = (u) => { const [lo, hi] = f.sides(Math.min(f.u1 - 0.12 * len, Math.max(f.u0 + 0.1 * len, u))); return [(lo + hi) / 2, (hi - lo) / 2]; };
      /** One ring round the foot: `y` as heights from heel to toe, `off` how far it stands out from it. */
      const ring = (y, off, toe = off, plan = LAST) => plan.map(([u, v]) => { const U = lerp(f.u0 - off * CM, f.u1 + toe * CM, u), [m, w] = wide(U); return [U, (typeof y === 'number' ? y : along(y, u)) * CM, m + v * (w + off * CM)]; });
      const round = (h, off) => shin(b, s, h * CM, off * CM).map((p) => { const [u, v] = f.from(p); return [u, p[1], v]; });
      // From the top down: the rim of a bare leg and a boot's shaft, rings round the shin: [height, how far it stands off the leg]. Under a trouser leg rings in between, or the facets would be long splinters
      const rings = [], high = top(s) / CM; if (!inside) rings.push([high + 0.3, g.ease]);
      if (g.shaft) rings.push(...g.shaft.filter(([h]) => h < high - 2)); else if (hem) { for (let h = high - 6; h > 15; h -= 7) rings.push([h, g.ease]); if (high > 14) rings.push([12.5, g.ease]); }
      const shaft = rings.map(([h, off]) => round(h, off)), low = shaft.at(-1) ?? round(high, g.ease), upper = ring(g.upper, g.ease - 0.3, g.toe - 0.7, HIGH);
      // the heel does not go in under the ankle
      upper.forEach((q, i) => { const p = low[i - WAIST + 2]; if (i > WAIST && i < COL - WAIST && p && Math.abs(p[2]) > Math.abs(q[2]) && p[2] * q[2] > 0) q[2] = lerp(q[2], p[2], 0.7); });
      const edge = put(upper), share = (u) => (u - f.u0) / len, ridge = [[0.5, g.vamp[3]], [0.64, g.vamp[2]], [0.78, lerp(g.vamp[0], g.vamp[2], 0.45)], [0.93, g.vamp[0]], [1.02, along(g.upper, 1) + 0.4]];
      // right below the rim of a low shoe the instep starts at the rim, wherever the ankle ends
      const [tongue, brim] = low[0], near = shaft.length < 2 && high < 13, crest = (u) => Math.max(along(ridge, share(u)), near ? (brim - 0.36 * (u - tongue)) / CM - 0.3 : 0);
      // the forefoot is laid across from side to side: over the toe cap and up to the instep, whose middle line `vamp` gives
      const across = Array.from({ length: WAIST }, (_, k) => { const i = k + 1, A = upper[i], B = upper[COL - i]; return [edge[i], ...(k ? [0.24, 0.5, 0.76] : [0.5]).map((t) => { const u = Math.max(A[0], tongue + (t === 0.5 ? 1 : 0.2) * CM + (WAIST - i) * 2.5 * CM); return dot([u, lerp(crest(u), A[1] / CM, (2 * t - 1) ** 2) * CM, lerp(A[2], B[2], t)]); }), edge[COL - i]]; });
      const up = tri('face'), [tip, next] = across; up(edge[0], tip[1], tip[0]); up(edge[0], tip[2], tip[1]);
      up(tip[0], next[1], next[0]); up(tip[0], tip[1], next[1]); up(tip[1], next[2], next[1]); up(tip[1], next[3], next[2]); up(tip[1], tip[2], next[3]); up(tip[2], next[4], next[3]);
      for (let k = 2; k < WAIST; k++) strip(across[k - 1], across[k], 'face');
      // round the ankle: the last of those rows in front, the edge of the shoe's body at the sides and the back
      const [, a1, a2, a3] = across.at(-1), ankle = [a2, a1, ...edge.slice(WAIST, COL - WAIST + 1), a3]; let from = null;
      for (const row of shaft) { const r = put(row); if (from) strip(shut(from), shut(r), 'face'); else zip(shut(L.map((i) => ({ cut: i }))), shut(r), spot, tri(inside ? 'face' : 'rim')); from = r; }
      if (from) strip(shut(from), shut(ankle), 'face'); else zip(shut(L.map((i) => ({ cut: i }))), shut(ankle), spot, up);
      // the welt and the sole
      const [wall, welt, tread] = [ring(g.sole + 0.25, g.ease, g.toe - 0.2), ring(g.sole, g.ease + g.welt, g.toe + g.welt - 0.2), ring([[0, 0], [0.3, 0], [0.335, g.arch], [0.5, 0], [0.8, 0], [1, g.spring]], g.ease + g.welt - 0.2, g.toe + g.welt - 0.4)].map(put);
      strip(shut(edge), shut(wall), 'face'); strip(shut(wall), shut(welt), 'sole'); strip(shut(welt), shut(tread), 'sole');
      for (let i = 0; i < COL / 2; i++) { const [a, c, d, e] = [tread[i], tread[i + 1], tread[(COL - i) % COL], tread[COL - i - 1]], add = tri('sole'); if (a !== d) add(a, c, d); if (c !== e) add(c, e, d); }      // flat underneath
      // Every point goes with the skin next to it, but evened out over those round it: one point of the skin more or less to a bone would show as a lump when the ankle bends
      const beside = P.map(() => new Set()); for (const [, v] of faces) for (const i of v) for (const j of v) if (i !== j && i.cut === undefined && j.cut === undefined) beside[i].add(j);
      const skins = P.map((_, i) => skinAt(spot(i))); let W = skins.map(({ w }) => Array.from(w)); for (let n = 0; n < 4; n++) W = W.map((w, i) => w.map((x, k) => { let t = 0; for (const j of beside[i]) t += W[j][k]; return (x + t / beside[i].size) / 2; }));
      const ids = P.map((_, i) => { const p = spot(i); return add(p, { ...skins[i], w: W[i], s: p }); }), tools = { face, rim, sole };
      for (const [kind, v] of faces) { const [a, c, d] = v.map((i) => i.cut ?? ids[i]); if (dir < 0) tools[kind](a, d, c); else tools[kind](a, c, d); }
    },
  };
}

// --- hair -------------------------------------------------------------------------------------------------------------------
// Directions round the head in degrees: 0 the face, 90 the ear, 180 the back. Heights from the eyes up.
const HAIRLINE = [[0, 6.9], [24, 7.9], [40, 6.8], [58, 4.8], [68, 3.4], [72, -1.4], [77, -1.4], [81, 4], [106, 3.9], [113, 1.5], [122, -4], [150, -7.8], [180, -8.4]];
const measuredHeads = new WeakMap();
export function skull(b) {
  if (measuredHeads.has(b)) return measuredHeads.get(b);
  const eye = b.marks.eye_l.y, k = (b.marks.head_top.y - eye) / (12.8 * CM), c = [0, eye + 1 * k * CM, b.head.head.z + 0.6 * CM], T = [];
  let half = 0; for (let v = 0; v < b.count; v++) if (b.pos[v * 3 + 1] > eye + 5 * k * CM) half = Math.max(half, b.pos[v * 3]);      // half the head's width above the ears
  // the ears left out. Per facet a corner, two sides, and what else `reach` needs of it
  for (let t = 0, P = b.pos; t < b.idx.length; t += 3) {
    const [i, j, l] = [b.idx[t] * 3, b.idx[t + 1] * 3, b.idx[t + 2] * 3]; if (![i, j, l].every((i) => P[i + 1] > eye - 16 * k * CM && Math.abs(P[i]) < 1.035 * half)) continue;
    const a = P[i] - c[0], d = P[i + 1] - c[1], f = P[i + 2] - c[2], e0 = P[j] - c[0] - a, e1 = P[j + 1] - c[1] - d, e2 = P[j + 2] - c[2] - f, g0 = P[l] - c[0] - a, g1 = P[l + 1] - c[1] - d, g2 = P[l + 2] - c[2] - f, q0 = -d * e2 + f * e1, q1 = -f * e0 + a * e2, q2 = -a * e1 + d * e0;
    T.push(a, d, f, e0, e1, e2, g0, g1, g2, q0, q1, q2, g0 * q0 + g1 * q1 + g2 * q2);
  }
  const F = Float64Array.from(T);
  /** Distance from the middle of the head to the skin along a direction. */
  const skin = ([x, y, z]) => {
    let far = 0;
    for (let t = 0; t < F.length; t += 13) {
      const g0 = F[t + 6], g1 = F[t + 7], g2 = F[t + 8], h0 = y * g2 - z * g1, h1 = z * g0 - x * g2, h2 = x * g1 - y * g0, det = F[t + 3] * h0 + F[t + 4] * h1 + F[t + 5] * h2; if (Math.abs(det) < 1e-9) continue;
      const u = -(F[t] * h0 + F[t + 1] * h1 + F[t + 2] * h2) / det; if (u < -1e-6 || u > 1 + 1e-6) continue;
      const v = (x * F[t + 9] + y * F[t + 10] + z * F[t + 11]) / det; if (v < -1e-6 || u + v > 1 + 1e-6) continue;
      far = Math.max(far, F[t + 12] / det);
    }
    return far;
  };
  // where the ears were left out: from what is in front of them to what is behind
  const reach = (d) => {
    const far = skin(d); if (far) return far; const ends = [1, -1].map((s) => { for (let n = 1; n < 24; n++) { const a = s * n * 2 * RAD, r = skin([d[0] * Math.cos(a) + d[2] * Math.sin(a), d[1], d[2] * Math.cos(a) - d[0] * Math.sin(a)]); if (r) return [n, r]; } return [1, 0]; });
    const [[m, p], [n, q]] = ends; return p && q ? (p * n + q * m) / (m + n) : p || q;
  };
  // k, wide: height and width of this head next to the man's
  const m = { eye, k, wide: half / (8.3 * CM), c, reach }; measuredHeads.set(b, m); return m;
}
function hair(b, g) {
  const { eye, k, wide, c, reach } = skull(b), U = k * CM, R = wide * CM, top = bones(b, /^(head|neck_01)$/), headBone = b.skinNames.indexOf('head');
  const angle = (p) => Math.abs(Math.atan2(p[0], p[2] - c[2])) / RAD, line = (deg) => eye + along(g.line ?? HAIRLINE, deg) * U;
  /** For a style with its own `line`, which may run steeply down past an ear: the true distance from it with the head unrolled flat. */
  const gap = (deg, y) => {
    let d = Infinity; const flat = (a) => a * RAD * 8.3 * R; y -= eye;
    for (let i = 1; i < g.line.length; i++) {
      const [a, e] = [g.line[i - 1], g.line[i]].map(([x, h]) => [flat(x), h * U]), ux = e[0] - a[0], uy = e[1] - a[1], t = Math.min(1, Math.max(0, ((flat(deg) - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy)));
      d = Math.min(d, Math.hypot(flat(deg) - a[0] - ux * t, y - a[1] - uy * t));
    }
    return y > along(g.line, deg) * U ? d : -d;
  };
  const own = () => ({ w: b.skinNames.map((_, i) => (i === headBone ? 1 : 0)), c: [0, 0, 0], mix: 0 });
  return {
    edge: (p, w) => [share(w, top) > 0.9 ? (g.line ? gap(angle(p), p[1]) : p[1] - line(angle(p))) : -9, 'hair'],
    cloth: (p) => p,
    build(loop, { at, add, face, falls }) {
      const front = loop.reduce((a, i) => (Math.abs(at(i)[0]) < 0.05 && at(i)[2] > at(a)[2] ? i : a), loop.find((i) => Math.abs(at(i)[0]) < 0.05)), back = loop.reduce((a, i) => (Math.abs(at(i)[0]) < 0.05 && at(i)[2] < at(a)[2] ? i : a), front);
      const from = loop.indexOf(front), L = [...loop.slice(from), ...loop.slice(0, from)], cut = L.indexOf(back), one = L.slice(0, cut + 1), two = [L[0], ...L.slice(cut).reverse()], left = at(one[1])[0] > 0;
      // rings from the hairline up to the crown, each a half row from front to back on either side sharing its two ends
      // under a helmet (`under`: its lower edge) hair is flat above the edge, so nothing pokes out of it
      const trim = (q, deg) => { const low = g.under && q.p[1] < eye + (along(g.under, deg) - 1) * U; if (!g.under || (low && !g.puff)) return q; const d = q.p.map((x, n) => x - c[n]), l = Math.hypot(...d), h = reach(d.map((x) => x / l)), m = Math.min(l, h + (low ? g.puff : 1.2) * U);      // `puff`: how big hair may be below a hat
        return { p: c.map((x, n) => x + (d[n] / l) * m), s: c.map((x, n) => x + (d[n] / l) * Math.min(h, m - 1 * U)) }; };
      const place = (rows) => rows.map((row, r) => g.columns.map((deg, i) => trim(spot(row, r, deg, i), deg))), spots = place(g.rows), right = g.other ? place(g.other) : spots;      // `other`: the right side, if it is not the left one mirrored
      function spot(row, r, deg, i) {
        const t = row[i], dir = (t[2] ?? deg) * RAD, sin = Math.sin(dir), cos = Math.cos(dir);
        if (Array.isArray(t)) { const far = t[3] ? reach([sin, 0, cos]) + t[3] * U : t[1] * R, p = [far * sin, eye + t[0] * U, c[2] + far * cos], d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], l = Math.hypot(...d), s = Math.min(l - 1 * U, Math.max(reach(d.map((x) => x / l)), l - 5 * U)); return { p, s: c.map((x, n) => x + (d[n] / l) * s) }; }
        const flat = 9 * U, low = Math.atan2(line(deg) - c[1], flat), up = lerp(low, Math.PI / 2, g.rise[r]), d = [Math.cos(up) * sin, Math.sin(up), Math.cos(up) * cos], h = reach(d); return { p: c.map((x, n) => x + d[n] * (h + t * U)), s: c.map((x, n) => x + d[n] * h) };
      }
      const put = ({ p, s }, x = 1, lump) => add([p[0] * x, p[1], p[2]], { ...own(), s: [s[0] * x, s[1], s[2]], least: g.least * U, lump });
      const rows = spots.map((row, r) => { const a = row.map((q) => put(q)), n = row.length - 1; return [a, a.map((i, q) => (q === 0 || q === n ? i : put(right[r][q], -1)))]; });
      const crown = put({ p: [0, c[1] + reach([0, 1, 0]) + (g.under ? Math.min(1.2, g.crown) : g.crown) * U, c[2]], s: [0, c[1] + reach([0, 1, 0]), c[2]] });
      const fall = g.fall?.(b, { at, add, falls });                                         // long hair: a curtain between the cut edge and the first row, behind the last pin (hair-more.js)
      const open = g.bun && [];                                                            // the patch at the back that the bun grows out of
      [[one, left ? 0 : 1], [two, left ? 1 : 0]].forEach(([hem, x], h) => {
        const tri = h ? (a, d, e) => face(a, e, d) : face;
        // sewn piece by piece between the pinned corners, so a corner of the hair meets the same corner of the cut edge
        let h0 = 0, r0 = 0; const lip = rows[0][x];
        for (const pin of [...(g.pins ?? []), lip.length - 1]) {
          let h1 = hem.length - 1; if (pin < lip.length - 1) { const q = [spots[0][pin].p[0] * (x ? -1 : 1), ...spots[0][pin].p.slice(1)]; h1 = h0 + 1; for (let i = h1; i < hem.length - 1; i++) if (dist(at(hem[i]), q) < dist(at(hem[h1]), q)) h1 = i; }
          if (fall && pin === lip.length - 1) fall(hem.slice(h0), lip.slice(r0), tri, zip); else zip(hem.slice(h0, h1 + 1), lip.slice(r0, pin + 1), at, tri); h0 = h1; r0 = pin;
        }
        for (let r = 1; r < rows.length; r++) for (let i = 1; i < g.columns.length; i++) {
          if (g.bun && r === g.bun.row && i === g.columns.length - 1) continue;
          const [p, q, u, v] = [rows[r - 1][x][i - 1], rows[r - 1][x][i], rows[r][x][i - 1], rows[r][x][i]];
          if (dist(at(p), at(v)) < dist(at(q), at(u))) { tri(p, q, v); tri(p, v, u); } else { tri(p, q, u); tri(q, v, u); }
        }
        const last = rows.at(-1)[x]; for (let i = 1; i < last.length; i++) tri(last[i - 1], last[i], crown);
      });
      if (!open) return;
      // The bun: a ball of rings on that patch. It moves as one piece (lump), so it can sink into the head when lain on.
      const n = g.columns.length - 1, lo = rows[g.bun.row - 1], hi = rows[g.bun.row], up = g.bun.tilt * RAD, d = [0, Math.sin(up), -Math.cos(up)], v = [0, Math.cos(up), Math.sin(up)];
      const base = c.map((x, i) => x + d[i] * (reach(d) + g.bun.off * U)), sink = -g.bun.sink * U;
      const ring = [lo[0][n], lo[0][n - 1], hi[0][n - 1], hi[0][n], hi[1][n - 1], lo[1][n - 1]];      // bottom, then round by the left
      const ball = g.bun.rings.map(([out, wide]) => Array.from({ length: g.bun.sides }, (_, i) => { const a = (i / g.bun.sides) * 2 * Math.PI, p = [Math.sin(a) * wide * U, 0, 0].map((x, q) => x + base[q] + d[q] * out * U - v[q] * Math.cos(a) * wide * U); return put({ p, s: p.map((x, q) => x + d[q] * sink) }, 1, 1); }));
      const end = base.map((x, q) => x + d[q] * g.bun.end * U), tip = put({ p: end, s: end.map((x, q) => x + d[q] * sink) }, 1, 1);
      const half = (R, x) => { const m = R.length / 2; return x ? [R[0], ...R.slice(m).reverse()] : R.slice(0, m + 1); };
      for (const x of [0, 1]) {
        const tri = (x === 1) === left ? face : (a, p, e) => face(a, e, p);
        let under = half(ring, x); for (const r of ball) { const q = half(r, x); zip(under, q, at, tri); under = q; }
        for (let i = 1; i < under.length; i++) tri(under[i - 1], under[i], tip);
      }
    },
  };
}
// --- the hood of the hazmat suit ----------------------------------------------------------------------------------------------
// It takes the place of the whole head, from the suit's neckline up. A deep rim frames the face; the gas mask (gear.js) sits in it.
// One [height above the eyes, distance from the middle of the head] per direction and row; `HOLD`: how much of a row the head carries.
const HOOD = [0, 24, 38, 50, 76, 104, 132, 158, 180], HOLD = [0.45, 0.85, 1, 1, 1, 1, 1];
/** The right-hand outline of the gas mask from brow to chin, and how far forward its edge lies `x` from the middle (gear.js makes the mask from the same). */
export const MASK = [[0, 10.2], [4.8, 10], [7.8, 8], [8.6, 3.6], [7.8, -2], [5.8, -7.4], [3, -10.8], [0, -11.4]], MASK_AT = (x) => 13.4 - x * x * 0.04;
// The hood ends right at the mask's edge and just under its front, so one runs into the other without a rim. These points: [x, y, z]
const EDGE = MASK.map(([x, y]) => [x * 0.98, y * 0.98, MASK_AT(x) - 0.2]);
const HOODS = [
  [[-14.4, 11.4], [-14.4, 11.4], [-14.4, 11.4], [-14.4, 11.4], [-14, 11.8], [-13.6, 12], [-13.4, 12], [-13.4, 11.8], [-13.4, 12]],
  [EDGE[7], EDGE[6], EDGE[5], [-8.4, 12.4], [-8.4, 11.8], [-9, 11.2], [-9.2, 11], [-9.2, 11], [-9.2, 11.6]],
  [[-6, 10.4], [-6, 10.4], EDGE[4], [-2.6, 12.6], [-2.6, 12.4], [-3, 12.4], [-3.2, 12.6], [-3.4, 13], [-3.4, 14]],
  [[0, 10.4], [0, 10.4], EDGE[3], [4, 12.7], [5, 12.4], [5, 12.2], [5, 12.7], [5, 13.4], [5, 14.6]],
  [[6, 10.4], [6, 10.4], EDGE[2], [9, 12.2], [11, 10.9], [11.6, 10.7], [11.8, 11.2], [12, 12], [12, 13]],
  [EDGE[0], EDGE[1], [11.4, 11.6], [12, 10.8], [13.6, 8.8], [14.4, 8.2], [14.8, 8.4], [15.2, 9], [15.6, 9.6]],
  [[14.8, 8.6], [14.8, 8.2], [15, 7], [15.2, 6.2], [15.6, 5], [16, 4.6], [16.2, 4.6], [16.5, 4.8], [16.8, 5]]];
function hood(b, g, { throat }) {
  const { eye, k, wide, c } = skull(b), U = k * CM, R = wide * CM, bone = (n) => b.skinNames.indexOf(n);
  return {
    edge: (p) => [-throat(p), 'neck'],
    cloth: (p) => p,
    build(loop, { at, add, face }) {
      const front = loop.reduce((a, i) => (Math.abs(at(i)[0]) < 0.05 && at(i)[2] > at(a)[2] ? i : a), loop.find((i) => Math.abs(at(i)[0]) < 0.05)), from = loop.indexOf(front);
      let L = [...loop.slice(from), ...loop.slice(0, from)]; const left = at(L[1])[0] > 0; if (!left) L = [L[0], ...L.slice(1).reverse()];
      const tri = left ? face : (a, d, e) => face(a, e, d), strip = (A, B) => zip([...A, A[0]], [...B, B[0]], at, tri);
      const put = (p, h) => add(p, { w: b.skinNames.map((_, i) => (i === bone('head') ? h : i === bone('neck_01') ? 1 - h : 0)), c: [0, 0, 0], mix: 0, s: [0, p[1], c[2]] });
      const half = HOODS.map((row, r) => row.map((p, i) => { const [x, y, z] = p.length > 2 ? p : [Math.sin(HOOD[i] * RAD) * p[1], p[0], Math.cos(HOOD[i] * RAD) * p[1]]; return [x * R, eye + y * U, c[2] + z * R, p.length > 2 ? 1 : HOLD[r]]; }));
      const full = half.map((l) => [...l, ...l.slice(1, -1).reverse().map(([x, y, z, h]) => [-x, y, z, h])]), rows = finer([full[0], ...full]).slice(1).map((row) => row.map(([x, y, z, h]) => put([x, y, z], Math.min(1, h))));      // the rows drawn above, and one more point and row between each two
      strip(L, rows[0]); const n = rows[0].length;
      for (let r = 1; r < rows.length; r++) for (let i = 0; i < n; i++) {
        const [p, q, u, v] = [rows[r - 1][i], rows[r - 1][(i + 1) % n], rows[r][i], rows[r][(i + 1) % n]];
        if (i < n / 2 ? dist(at(p), at(v)) <= dist(at(q), at(u)) + 1e-6 : dist(at(p), at(v)) < dist(at(q), at(u)) - 1e-6) { tri(p, q, v); tri(p, v, u); } else { tri(p, q, u); tri(q, v, u); }
      }
      const top = put([0, eye + 17.2 * U, c[2] - 0.5 * R], 1), last = rows.at(-1); for (let i = 0; i < n; i++) tri(last[i], last[(i + 1) % n], top);
    },
  };
}
// --- skirt ------------------------------------------------------------------------------------------------------------------------
// One tube round both legs, sewn to the lower edge of its hip part and closed underneath. The legs are not sewn to it: they are cut off
// just inside the top of the tube and closed there, so they go up into the skirt as a solid of their own and the export joins the two.
// Where the tube goes in each pose is worked out in drape.js; its shape here is the standing one.
const COLS = 14, ROWS = [0.3, 0.65, 1];
function skirt(b, g, { arm, hips, z0, outline }) {
  const H = b.head, hem = lerp(H.thigh_l.y, H.calf_l.y, g.leg), from = hips + g.from * CM, pelvis = b.skinNames.map((n) => +(n === 'pelvis'));
  let split = from; for (let v = 0; v < b.count; v++) if (Math.abs(b.pos[v * 3]) < 0.5 * CM && b.pos[v * 3 + 1] > hem) split = Math.min(split, b.pos[v * 3 + 1]);      // where the legs part
  const cut = split - 3 * CM, point = (p, more) => ({ w: pelvis, c: [0, 0, 0], mix: 0, s: [0, hips, z0], ...more });
  return {
    crisp: 180, ends: 2,
    edge: (p, w, only) => { if (arm(w) > 0.5) return [-9, 'none']; const u = from - p[1], d = p[1] - cut; return [only === 1 ? u : only === 2 ? d : Math.min(u, d), 'skirt']; },
    cloth: (p) => p,
    sew(loops, { at, add, face, rim, tag, trunk }) {
      // the legs: closed at the top by a flat cone inside the hips
      for (const { edge } of loops.filter((l) => !l.joined)) {
        const mid = [0, 1, 2].map((q) => edge.reduce((t, i) => t + at(i)[q], 0) / edge.length), c = add([mid[0], mid[1] + 4 * CM, mid[2]], point(0, {}));
        for (const i of edge) { const p = at(i); for (const q of [0, 2]) p[q] = lerp(p[q], mid[q], 0.7); }      // narrower there than the thigh, or it comes through the skirt
        edge.forEach((a, i) => face(a, edge[(i + 1) % edge.length], c));
      }
      const top = loops.find((l) => l.joined).edge;
      const around = (L, cx, cz) => L.reduce((t, a, i) => { const p = at(a), q = at(L[(i + 1) % L.length]); return t + (p[0] - cx) * (q[2] - cz) - (q[0] - cx) * (p[2] - cz); }, 0), back = around(top, 0, z0) < 0;
      const turn = (i) => Math.atan2(-at(i)[0], at(i)[2] - z0) / (2 * Math.PI), first = (L) => { const k = L.reduce((n, i, m) => (Math.abs(turn(i)) < Math.abs(turn(L[n])) ? m : n), 0); return [...L.slice(k), ...L.slice(0, k)]; };
      const way = (put) => (back ? (a, c, d) => put(d, c, a) : (a, c, d) => put(d, a, c)), tri = way(face), lid = way(rim), T = first(back ? [...top].reverse() : top);      // a point of the tube first in each triangle: bend.js looks there for hard pieces
      // rings start in front and run the same way as the cut edge, towards the right leg
      const corner = Array.from({ length: COLS }, (_, i) => { const a = (i / COLS) * 2 * Math.PI, d = [-Math.sin(a), Math.cos(a)]; let r = 0; for (let y = hem; y <= from; y += 1.5) r = Math.max(r, outline(y)(...d)); return { d, r }; });
      const shape = ROWS.map((t) => corner.map(({ d, r }, i) => { const R = r + (g.ease + g.flare * t + (i % (COLS / 2) === 0 ? -4.5 * t : 0)) * CM; return [d[0] * R, lerp(from, hem, t), z0 + d[1] * R]; }));
      // a skirt spans most of the hollows between the legs, front and back: the edge goes out nearly as far as the first row below it
      const ring1 = [...corner.keys()].map((i) => Math.hypot(shape[0][i][0], shape[0][i][2] - z0)), below = (a) => { const t = (a - Math.floor(a)) * COLS, i = Math.floor(t); return lerp(ring1[i % COLS], ring1[(i + 1) % COLS], t - i); };
      const out = top.map((i) => { const p = at(i), x = p[0], z = p[2] - z0, l = Math.hypot(x, z) || 1, far = lerp(outline(p[1])(x / l, z / l) + g.ease * CM, below(turn(i)), 0.7); if (l >= far) return [turn(i), 0]; const m = 1 + (far / l - 1) * 0.9; p[0] *= m; p[2] = z0 + z * m; return [turn(i), l * (m - 1)]; });
      // and all cloth above goes along, less and less, or there would be a shelf
      const height = at(top[0])[1]; for (const p of trunk()) {
        const k = 1 - (p[1] - height) / (18 * CM); if (k <= 0 || k > 1) continue; const x = p[0], z = p[2] - z0, l = Math.hypot(x, z) || 1, a = Math.atan2(-x, z) / (2 * Math.PI); let best = 1, by = 0;
        for (const [t, d] of out) { const far = Math.abs(a - t - Math.round(a - t)); if (far < best) { best = far; by = d; } } const m = 1 + (by * k * k * (3 - 2 * k)) / l; p[0] = x * m; p[2] = z0 + z * m;
      }
      // where the edge above is, over each of those points
      const edgeAt = corner.map(({ d }) => { const a = Math.atan2(-d[0], d[1]) / (2 * Math.PI); let best = 1, at0; for (let i = 0; i < T.length; i++) { const p = at(T[i]), q = at(T[(i + 1) % T.length]), u = turn(T[i]), w = turn(T[(i + 1) % T.length]); for (let t = 0; t < 1; t += 0.125) { let far = u + (w - u - Math.round(w - u)) * t - a; far = Math.abs(far - Math.round(far)); if (far < best) { best = far; at0 = p.map((x, c) => lerp(x, q[c], t)); } } } return at0; });
      // inside it a second layer, which standing closes the skirt below: from the hem in to the legs and a little down
      const under = shape.map((row, k) => row.map(([x, , z]) => { const f = [0.3, 0.5, 0.75][k]; return [x * f, hem - (4 - k * 0.5) * CM, z0 + (z - z0) * f]; }));
      const put = (rows) => rows.map((row) => row.map((p) => add(p, point(p, { lump: DRAPED })))), grid = put(finer([edgeAt, ...shape])), inner = put(under), low = add([0, hem - 4 * CM, z0], point(0, { lump: DRAPED }));
      [...grid, ...[...inner].reverse()].forEach((row, k, all) => { if (k) zip([...all[k - 1], all[k - 1][0]], [...row, row[0]], at, k < grid.length ? tri : lid); });
      // the hips' edge has far more points than the tube: each is sewn to the column it stands over, or the seam slants off into sharp folds
      const turns = (row) => { const a = row.map(turn); for (let i = 1; i < a.length; i++) a[i] += Math.round(a[i - 1] - a[i]); return [...a, a[0] + 1]; };
      const G = grid[0], tT = turns(T), tG = turns(G);
      for (let i = 0, j = 0; i < T.length || j < G.length;) {
        const a = T[i % T.length], d = G[j % G.length];
        if (j >= G.length || (i < T.length && tT[i] + tT[i + 1] <= tG[j] + tG[j + 1])) tri(a, T[(i + 1) % T.length], d), i++; else tri(a, G[(j + 1) % G.length], d), j++;
      }
      inner[0].forEach((a, i) => lid(a, inner[0][(i + 1) % COLS], low));
      tag({ grid, inner, low, rim: T, z0 });
    },
  };
}
export const PATCHES = { shoe, hair, hood, skirt };
