// Hair and beards. The caps are cut into the scalp (`cap` here, `hair` in patches.js); what stands off the head is
// either grown out of the cap (the curtain of long hair) or a closed solid sunk into it (a ponytail, a mohawk's crest, beards), which
// the export joins. Heads differ, and so do faces: a beard finds nose, chin and jaw on the body's own surface.
// Heights in cm above the eyes, on the 180 cm man, fitted to each head. Free-standing parts are 4.5 cm thick or more (0.8 mm at 32 mm).
import * as THREE from 'three';
import { loft } from './gear.js';
import { size, skull } from './patches.js';

const CM = 96.57 / 180, RAD = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => size(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return a.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const along = (pts, x) => { let i = 1; while (i < pts.length - 1 && x > pts[i][0]) i++; const [a, b] = [pts[i - 1], pts[i]]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]))); };

/** A smooth curve through [x, y] points, level at both ends: of a head, the two sides mirror one another there. */
const curve = (pts, x) => {
  let i = 1; while (i < pts.length - 1 && x > pts[i][0]) i++; const n = pts.length - 1, [p, q] = [pts[i - 1], pts[i]], h = q[0] - p[0], t = clamp((x - p[0]) / h), tilt = (k) => (k === 0 || k === n ? 0 : (pts[k + 1][1] - pts[k - 1][1]) / (pts[k + 1][0] - pts[k - 1][0]));
  return p[1] * (1 + 2 * t) * (1 - t) ** 2 + q[1] * t * t * (3 - 2 * t) + h * (tilt(i - 1) * t * (1 - t) ** 2 - tilt(i) * t * t * (1 - t));
};

/** `lump` of these solids. SOFT and up: gives way point by point like the hair of a cap. TAIL: swings as one piece (see fallHair). */
export const SOFT = 200, TAIL = 254;
const headOnly = (b) => b.skinNames.map((n) => +(n === 'head'));

// --- ponytail -----------------------------------------------------------------------------------------------------------------
// Sideways view of the tail, from where it is tied: [backwards, down, half its width]. The tie is the narrow place.
const TAILS = [[-3, 1, 2.7], [0.2, -0.6, 2.4], [2.6, -1.2, 2.9], [5.2, -0.2, 4], [7.2, 2.8, 4.7], [8.2, 7.2, 4.9], [8, 12.4, 4.7], [7, 18, 4.1], [5.8, 22.4, 3.1], [4.8, 25.4, 1.7]], SIDES = 12;
function ponytail(b, g) {
  const { eye, k, c, reach } = skull(b), U = k * CM, high = g.under ? along(g.under, 180) - 5 : g.tied;      // under a hat it comes out below the rim
  const up = Math.atan2(eye + high * U - c[1], 9 * U), d = [0, Math.sin(up), -Math.cos(up)], tie = add(c, d, reach(d) + 0.6 * U);
  const path = TAILS.map(([z, y]) => [0, tie[1] - y * U, tie[2] - z * U]);
  const rings = path.map((p, i) => {
    const t = unit(add(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)], -1)), v = cross([1, 0, 0], t), r = TAILS[i][2] * U;
    return Array.from({ length: SIDES }, (_, n) => { const a = (n / SIDES) * 2 * Math.PI; return add(add(p, [Math.sin(a) * r * 1.08, 0, 0]), v, Math.cos(a) * r); });
  });
  return [{ ...loft(rings), crisp: 110, w: headOnly(b), s: tie, lump: TAIL }];
}

// --- mohawk ---------------------------------------------------------------------------------------------------------------------
// A crest from the forehead over the top to the nape: [direction in degrees from straight ahead, how high it stands], and across it [to the side, share of that height].
const CREST = [[29, 0.6], [36, 4.8], [50, 7.6], [72, 8.4], [98, 9.2], [126, 9.2], [152, 7.6], [178, 5.2], [196, 2.6], [206, 0.4]], ACROSS = [[-2.8, 0], [-2.7, 0.4], [-2.3, 0.78], [-1.1, 1], [1.1, 1], [2.3, 0.78], [2.7, 0.4], [2.8, 0]];
function crest(b, g) {
  const { eye, k, wide, c, reach } = skull(b), U = k * CM, R = wide * CM, s = [], rows = [], [from, to] = [CREST[0][0], CREST.at(-1)[0]], N = 16;
  for (let i = 0; i <= N; i++) {
    const deg = lerp(from, to, i / N), high = curve(CREST, deg), d = [0, Math.sin(deg * RAD), Math.cos(deg * RAD)], r = reach(d), at = (l, x) => [x * R, c[1] + d[1] * l, c[2] + d[2] * l];
    if (g.under && c[1] + d[1] * r > eye + (along(g.under, deg < 90 ? 0 : 180) - 4) * U) continue;      // only what is below a hat's rim
    rows.push(ACROSS.map(([x, t]) => at(t ? r + high * U * t : r - 2 * U, x))); s.push(...ACROSS.map(([x]) => at(r - 2 * U, x)));
  }
  if (rows.length < 2) return [];
  const solid = loft(rows); return [{ ...solid, crisp: 110, w: headOnly(b), s: [...s, s[3], s.at(-4)], lump: SOFT, least: 3 * U }];
}

// --- long hair: a curtain down the back ---------------------------------------------------------------------------------------------
// It takes the place of the bob's lower edge at the back: down the inside from the cut edge, round the ends and up the outside to the
// cap. It is on the head's bone like the cap, or their weights would mix where they meet; fallHair lays it
// anew in every pose, from the cap's edge down the back.
/** The lengths of its rows, and how far to the side its edge is at the end. */
const STEPS = [2.4, 2.4, 2.4, 2.6, 2.8, 3.2, 3.6, 3.6, 3.2, 2.4], WIDE = 11.4, SWING = 18 * CM;
/**
 * Lays the curtain below the cap's edge `lips` (from side to side, seen from behind; `back`: how far back the body reaches at (x, y)). It first falls straight on from the cap, as wide as that,
 * and so grows out of it without a step; further down it lies on the back like half a flat oval: its sides come down to the skin and are closed. The grooves of the cap go on to the end.
 * `down`: where the head's own down points, to the side and forward for each step down: that is the way the hair leaves it.
 * Returns the rows below the edge: `outer`, and `inner`, which is in the body or against the neck wherever that is near.
 */
function lay(lips, back, U, R, mid, aside = 0, down = [0, 0]) {
  const n = (lips.length - 1) / 2, J = lips.map((_, j) => j), dirs = BOB.slice(-n - 1), sum = STEPS.reduce((a, x) => a + x, 0), last = STEPS.length;
  // of each column: how far out it is (0 the middle, 1 the edge), how thick the hair is there, how deep its groove, and its length
  const C = J.map((j) => { const i = Math.abs(j - n), d = dirs[n - i], f = (180 - d) / (180 - dirs[0]), round = Math.sqrt(1 - f ** 3.4), g = GROOVES.includes(d); return { x: Math.sign(j - n) * Math.sign(lips.at(-1)[0] - lips[0][0]) * f * WIDE * R, thick: lerp(0.8, 5, round) * U, all: lerp(3.4, 5.6, round) * U, groove: g ? 0.7 * U : 0, long: (1 - 0.26 * f ** 3) * (g ? 0.95 : 1) }; });
  const rows = [lips], over = (x, a, b, n) => { let z = Infinity; for (let i = 0; i <= n; i++) z = Math.min(z, back(x, lerp(a, b, i / n))); return z; }; let gone = 0, ahead = 0;      // `over`: how far back the body reaches between two heights: a hood's rim is narrower than a row
  STEPS.forEach((step, i) => {
    gone += step; ahead += step * U * (1 - smooth(0, sum * 0.5, gone)); const s = smooth(0.12 * sum, sum * 0.94, gone), A = rows[i], end = i === last - 1 ? 1.1 * U : 0, x = J.map((j) => lerp(lips[j][0] + ahead * down[0], C[j].x + aside, s)), l = J.map((j) => step * C[j].long * U); let y = J.map((j) => A[j][1] - l[j]), z = [];
    for (let k = 0; k < 2; k++) {
      const hit = J.map((j) => over(x[j], y[j], A[j][1], 3));
      // where there is no body behind a column, it goes on from the one nearer the middle
      const on = []; for (const j of [...J.slice(n), ...J.slice(0, n).reverse()]) { const b = hit[j], near = j === n ? undefined : on[j + Math.sign(n - j)]; on[j] = b < Infinity ? (near < Infinity ? Math.min(b, near + 2 * U) : b) : near === undefined ? Infinity : near + 0.8 * U; }
      z = J.map((j) => { const lie = on[j] + 1 * U - C[j].thick, free = lips[j][2] + ahead * down[1]; return Math.min(lie < Infinity ? lerp(free, lie, s) : free, hit[j] + 1 * U - C[j].thick); });
      // (smoothed is what has changed since the cap's edge, not the locks of that)
      let far = z.map((v, j) => v - lips[j][2]); for (let q = 0; q < 2; q++) far = far.map((v, j) => (j === 0 || j === 2 * n ? v : (far[j - 1] + 2 * v + far[j + 1]) / 4)); z = far.map((v, j) => v + lips[j][2]);
      // the outer locks lie down on a broad shoulder or collar, rather than stand off it
      for (const i of [3, 2, 1, 0]) for (const [j, k] of [[i, i + 1], [2 * n - i, 2 * n - i - 1]]) z[j] = Math.max(z[j], z[k] - lerp(4, 0.3, s) * U);
      y = J.map((j) => A[j][1] - Math.sqrt(Math.max(l[j] ** 2 - 0.5 * ((z[j] - A[j][2]) ** 2 + (x[j] - A[j][0]) ** 2), (0.72 * l[j]) ** 2)));
    }
    rows.push(J.map((j) => [x[j], y[j], z[j] + end]));
  });
  // the bends down its length are soft ones
  for (let q = 0; q < 2; q++) { const Z = rows.map((row) => row.map((p) => p[2])); for (let r = 1; r < last; r++) for (const j of J) rows[r][j][2] = (Z[r - 1][j] + 2 * Z[r][j] + Z[r + 1][j]) / 4; }
  // no row lies much deeper than the one below it, or it would fold over a shoulder
  for (let r = last - 1; r > 0; r--) for (const j of J) rows[r][j][2] = Math.min(rows[r][j][2], rows[r + 1][j][2] + 4.5 * U);
  // whatever is under it stays well under it, all the way to the rows above and below
  for (let r = 1; r <= last; r++) for (const j of J) if (j > 1 && j < 2 * n - 1) { const p = rows[r][j], h = over(p[0], (p[1] + rows[r - 1][j][1]) / 2, r < last ? (p[1] + rows[r + 1][j][1]) / 2 : p[1], 2); p[2] = Math.min(p[2], h - 2.6 * U); }
  // and no groove becomes a slit
  for (let r = 1; r <= last; r++) for (const j of J) if (C[j].groove) rows[r][j][2] = Math.min(rows[r][j][2], (rows[r][j - 1][2] + rows[r][j + 1][2]) / 2 + 0.6 * U);
  const inner = rows.slice(1).map((row, i) => row.map((p, j) => {
    const run = unit(add(rows[Math.min(i + 2, last)][j], rows[i][j], -1).map((v, q) => (q ? v : 0))), s = unit([-(p[0] - aside) * 0.6, 0, Math.max(3 * U, mid - p[2])]), in_ = unit([s[0], s[2] * Math.min(0, run[2]), s[2] * Math.max(0.3, -run[1])]);
    const gap = back(p[0], p[1]) + 1 * U - p[2], all = C[j].all - (i === last - 1 ? 1.6 * U : 0); return add(p, in_, gap < 10 * U ? Math.max(all, gap / Math.max(0.5, in_[2])) : all);
  }));
  const outer = rows.slice(1).map((row, i) => row.map((p, j) => { const g = C[j].groove; return g ? [p[0], p[1], p[2] + g * smooth(0, 5, i + 1)] : p; }));
  return { inner, outer };
}
function curtain(b, { at, add: put, falls }) {
  const { eye, k, wide, c } = skull(b), U = k * CM, R = wide * CM, w = headOnly(b);
  // the trunk from behind: a corner and two sides of each facet, and the box round it
  const T = []; for (let t = 0, P = b.pos; t < b.idx.length; t += 3) {
    const i = b.idx[t] * 3, j = b.idx[t + 1] * 3, l = b.idx[t + 2] * 3; if (b.names[b.main[b.idx[t]]] === 'head') continue;
    const ax = P[i], ay = P[i + 1], e = P[j] - ax, f = P[j + 1] - ay, g = P[l] - ax, h = P[l + 1] - ay, det = e * h - g * f; if (Math.abs(det) < 1e-9) continue;
    T.push([Math.min(ax, P[j], P[l]) - 0.01, Math.max(ax, P[j], P[l]) + 0.01, Math.min(ay, P[j + 1], P[l + 1]) - 0.01, Math.max(ay, P[j + 1], P[l + 1]) + 0.01, ax, ay, P[i + 2], e, f, P[j + 2] - P[i + 2], g, h, P[l + 2] - P[i + 2], det]);
  }
  /** How far back the trunk reaches at (x, y). */
  const back = (x, y) => {
    let z = Infinity;
    for (const t of T) {
      if (x < t[0] || x > t[1] || y < t[2] || y > t[3]) continue; const [, , , , ax, ay, az, e, f, ez, g, h, gz, det] = t;
      const u = ((x - ax) * h - g * (y - ay)) / det, v = (e * (y - ay) - (x - ax) * f) / det; if (u < 0 || v < 0 || u + v > 1) continue;
      z = Math.min(z, az + u * ez + v * gz);
    }
    return z;
  };
  const inner = [[], ...STEPS.map(() => [])], outer = inner.map(() => []); falls({ inner, outer });      // the first row of both: the cap's lower edge, which moves along
  let mid = null, laid = null;                                                                          // the column down the middle belongs to both halves
  return (hem, lip, tri, zip) => {
    const n = lip.length - 1, L = lip.map(at), side = Math.sign(L[0][0]); laid ??= lay([...L, ...L.slice(0, n).reverse().map(([x, y, z]) => [-x, y, z])], back, U, R, b.head.neck_01.z + 3 * U);
    const own = (p) => put(p, { w, c: [0, 0, 0], mix: 1, s: add(p, [0, 0, -SWING]) }), here = Math.sign(laid.outer[0][0][0]) === side ? (j) => j : (j) => 2 * n - j;
    const cols = lip.map((_, j) => { if (j === n && mid) return mid; const [I, O] = [laid.inner, laid.outer].map((rows) => rows.map((row) => own(row[here(j)]))); return j === n ? (mid = { O, I }) : { O, I }; });
    const row = (k, r) => cols.map((x) => x[k][r]), last = STEPS.length - 1;
    let from = hem; for (const to of [...STEPS.map((_, r) => row('I', r)), ...STEPS.map((_, r) => row('O', last - r)), lip]) { zip(from, to, at, tri); from = to; }
    // its front edge, by the neck
    const { I, O } = cols[0]; tri(hem[0], I[0], lip[0]); tri(I[0], O[0], lip[0]);
    for (let r = 0; r < last; r++) { tri(I[r], I[r + 1], O[r]); tri(I[r + 1], O[r + 1], O[r]); }
    cols.forEach((x, j) => { const i = side > 0 ? j : 2 * n - j; [lip[j], ...x.I].forEach((v, r) => { inner[r][i] = v; }); [lip[j], ...x.O].forEach((v, r) => { outer[r][i] = v; }); });
  };
}

// --- beards -----------------------------------------------------------------------------------------------------------------------
const faces = new WeakMap();
/** The lower face as it is on this body: `wide(direction, y)` how far out its surface is, seen from the middle of the head, and the heights of the parts. */
export function face(b) {
  if (faces.has(b)) return faces.get(b);
  const { eye, k, wide: across, c } = skull(b), U = k * CM, T = [], slices = new Map();
  const up = b.names.map((n) => /^(head|neck_01)$/.test(n)), ok = (i) => up[b.main[i]] && Math.abs(b.pos[i * 3]) < 8.7 * across * CM;
  for (let t = 0; t < b.idx.length; t += 3) if (ok(b.idx[t]) && ok(b.idx[t + 1]) && ok(b.idx[t + 2])) { const v = [0, 1, 2].map((q) => { const i = b.idx[t + q] * 3; return [b.pos[i], b.pos[i + 1], b.pos[i + 2] - c[2]]; }); T.push({ v, low: Math.min(v[0][1], v[1][1], v[2][1]), high: Math.max(v[0][1], v[1][1], v[2][1]) }); }
  const cut = (y) => {
    y += 0.0007; const key = Math.round(y * 50); if (slices.has(key)) return slices.get(key); const out = [];
    for (const { v: t, low, high } of T) { if (low > y || high < y) continue; const p = []; for (let q = 0; q < 3; q++) { const A = t[q], B = t[(q + 1) % 3], u = A[1] - y, v = B[1] - y; if (u * v < 0) { const s = u / (u - v); p.push([lerp(A[0], B[0], s), lerp(A[2], B[2], s)]); } } if (p.length === 2) out.push(p); }
    slices.set(key, out); return out;
  };
  const wide = (deg, y) => {
    const x = Math.sin(deg * RAD), z = Math.cos(deg * RAD); let far = 0;
    for (const [P, Q] of cut(y)) { const e = Q[0] - P[0], f = Q[1] - P[1], det = e * z - f * x; if (Math.abs(det) < 1e-9) continue; const s = (x * P[1] - z * P[0]) / det; if (s >= -1e-6 && s <= 1 + 1e-6) far = Math.max(far, (e * P[1] - f * P[0]) / det); }
    return far;
  };
  // down the middle of the face: the tip of the nose, where it ends, and where the chin ends. Beside the middle line there is less nose
  const step = 0.2 * U, h = (n) => eye - n * step, front = (n) => wide(0, h(n));
  let tip = 0; for (let n = 0; n <= 35; n++) if (front(n) > front(tip)) tip = n;
  const lip = [30, 34, 38, 42].map(front).sort((p, q) => p - q)[1];
  let nose = tip; while (nose < 34 && front(nose) > lip + 0.4 * (front(tip) - lip)) nose++;
  let chin = 38; while (chin < 70 && front(chin) > lip - 2.4 * U) chin++;
  const m = { eye, U, c, wide, nose: h(nose), chin: h(chin - 1), mouth: lerp(h(nose), h(chin - 1), 0.36) };
  /** Where the jaw ends in this direction: the skin has gone in there, to the neck. Further back there is no such step: it rises evenly to the ear. */
  m.jaw = (deg) => { if (deg > 45) return lerp(m.jaw(45), m.mouth + 0.5 * U, clamp((deg - 45) / 30)); const top = m.mouth, r = wide(deg, top); let y = top; while (y > m.chin && wide(deg, y - step) > r - 2.2 * U * Math.cos(deg * RAD)) y -= step; return y; };
  faces.set(b, m); return m;
}
const JAW = [0, 6, 12, 19, 27, 35, 43, 51, 60, 68, 75];
/** A beard round the jaw: per direction (from the middle outwards) where its top edge is (a height above the eyes, or 'lip': under the mouth), how far it stands out, and how far it hangs below the jaw. */
function whiskers(b, spec) {
  const F = face(b), { U, c, eye } = F, given = spec.map(([deg, top, ...more]) => { const jaw = F.jaw(deg); return [deg, typeof top === 'number' ? Math.max(eye + top * U, jaw + 1 * U) : F.mouth - 1.3 * U, jaw, ...more]; }), between = (deg) => [1, 2, 3, 4].map((q) => curve(given.map((x) => [x[0], x[q]]), deg));
  const half = JAW.map((deg) => {
    const [hi, jaw, out, drop] = between(deg), mid = lerp(hi, jaw, 0.6), low = jaw - drop * U, r = (y) => F.wide(deg, y), R = Math.max(...[0.15, 0.35, 0.6, 0.85].map((t) => r(lerp(hi, jaw, t))), r(hi) - 1 * U);
    const o = [Math.sin(deg * RAD), Math.cos(deg * RAD)], at = (l, y) => [o[0] * l, y, c[2] + o[1] * l], inside = r(jaw - 3 * U);
    const deep = Math.min(inside - 1 * U, R + out * U - 5 * U), ring = [at(r(hi) - 2 * U, hi - 0.8 * U), at(Math.max(r(hi), r(hi - 0.8 * U)) + 0.5 * out * U, hi), at(R + out * U, mid), at(lerp(R + out * U, inside, 0.12), lerp(jaw, low, 0.55)), at(lerp(R + out * U, inside, 0.36), low), at(deep, Math.max(low + 1.2 * U, low + 0.4 * (jaw - low)))];
    return { ring, s: ring.map((p, i) => (i === 0 || i === 5 ? p : at(Math.max(2 * U, Math.min(r(clamp(p[1], jaw, hi)), R) - 1 * U), Math.max(p[1], jaw + 0.6 * U)))) };
  });
  const turn = (l) => l.map(([x, y, z]) => [-x, y, z]), all = [...half.slice(1).reverse().map(({ ring, s }) => ({ ring: turn(ring), s: turn(s) })), ...half];
  const s = all.flatMap((x) => x.s); return { ...loft(all.map((x) => x.ring)), s: [...s, s[0], s.at(-1)] };
}
/** From under the nose out over the corners of the mouth: per place [how far to the side, height of its top and bottom edge next to the lip under the nose, how far it stands out]. */
function moustache(b, spec) {
  const F = face(b), { U, c } = F, ends = [0, 0.16, 0.33, 0.5, 0.67, 0.84, 1].map((t) => [0, 1, 2, 3].map((q) => curve(spec.map((p, i) => [i / (spec.length - 1), p[q]]), t))).map(([x, hi, lo, out]) => {
    const top = F.nose + hi * U, low = F.mouth + lo * U, y = (top + low) / 2, deg = Math.atan2(x, 11.6) / RAD, near = (h) => F.wide(Math.max(deg, 9), h), r = Math.min(near(top), near(low), near(y) + 0.5 * U), o = [Math.sin(deg * RAD), Math.cos(deg * RAD)], at = (l, h) => [o[0] * l, h, c[2] + o[1] * l], R = near(y) + out * U;
    return { ring: [at(r - 2 * U, top), at(R - 0.7 * U, top), at(R, lerp(top, low, 0.55)), at(R - 0.5 * U, low), at(r - 2 * U, low)], s: Array(5).fill(at(r - 1.5 * U, y)) };
  });
  const turn = (l) => l.map(([x, y, z]) => [-x, y, z]), all = [...ends.slice(1).reverse().map(({ ring, s }) => ({ ring: turn(ring), s: turn(s) })), ...ends], s = all.flatMap((x) => x.s);
  return { ...loft(all.map((x) => x.ring)), s: [...s, s[0], s.at(-1)] };
}
/** A hand on the chin presses a beard in a little at most, or it would be gone. */
const beard = (...parts) => (b) => parts.map(([make, spec], i) => { const { pts, idx, s } = make(b, spec); return { pts, idx, crisp: 110, s: s.map((p, n) => p.map((x, q) => lerp(x, pts[n][q], 0.75))), w: headOnly(b), lump: SOFT + 10 + i, least: 0 }; });
const TASH = [[0, -0.2, 0.3, 1.9], [2.6, 0, -0.1, 2.2], [5, -0.9, -1.2, 1.7], [6.6, -2.4, -1.4, 0]];

/** Solids for `solid` in costumes.js, next to the ones in gear.js. */
export const STRANDS = {
  ponytail, crest,
  fullbeard: beard([whiskers, [[0, 'lip', 2.6, 6.5], [11, 'lip', 2.6, 6.2], [24, 'lip', 2.6, 5.2], [42, -5, 2.4, 3.6], [60, -3.4, 1.8, 1.6], [75, -0.8, 1.4, 0.4]]], [moustache, TASH]),
  shortbeard: beard([whiskers, [[0, 'lip', 1.4, 1.2], [11, 'lip', 1.4, 1.2], [24, 'lip', 1.4, 1.1], [42, -6.2, 1.4, 0.9], [60, -4.4, 1.3, 0.6], [75, -0.8, 1.2, 0.2]]], [moustache, [[0, -0.2, 0.4, 1.4], [2.6, 0, 0, 1.5], [5, -0.9, -1.4, 1.3], [6.6, -2.4, -1.6, 0]]]),
  moustache: beard([moustache, [[0, -0.1, 0.1, 2.2], [2.8, 0, -0.5, 2.6], [5.6, -1.2, -1.7, 1.9], [7.4, -3, -2.2, 0]]]),
};

/** Where the hair begins, clear of the ears: [direction, height above the eyes]. */
const LINE = [[0, 6.9], [24, 7.7], [42, 6.4], [58, 4.2], [74, 3], [88, 4.6], [104, 4.4], [118, 0.6], [134, -4.6], [154, -7.6], [180, -8.4]];
const ROUND = [0, 12, 24, 36, 48, 59, 70, 81, 92, 103, 114, 125, 137, 151, 165, 180], UP = [0.05, 0.13, 0.26, 0.4, 0.55, 0.7, 0.85], TUCK = 0.07;
/**
 * The cap of a style that lies on the head. `thick`: [how far up from the hairline to the crown (0 to 1), its thickness at each of the directions `at`]. The scalp is cut a little above the
 * hairline, and from there the hair first goes down inside the head and comes out through the skin at `line`: so its edge is where two smooth surfaces meet, not the jagged cut.
 * `lip`: more rows at the edge, for hair that ends in a thick one: [how far up, share of the thickness there]. `open`: from this direction on it has no lower edge, as a curtain hangs from it: its first rows are where `hang` says for a direction, as [height, distance from the middle, direction, distance from the skin above the ear: that counts]. `under`: how far up the two rows inside the head and just out of it are.
 */
export function cap({ line = LINE, at, thick, other, crown, round = ROUND, ups = UP, lip = [], crisp = 110, open = 999, hang, under = [-0.022, -0.02] }) {
  // `patches.js` measures from the cut: that is `TUCK` further up than what is seen
  const lift = (y) => { const low = Math.atan2(y - 1, 9); return 1 + 9 * Math.tan(low + TUCK * (Math.PI / 2 - low)); }, back = (u) => (u - TUCK) / (1 - TUCK), all = [[under[0], -1.2], [under[1], 0.5], ...lip, ...ups.map((u) => [u, 1])];
  const rows = (thick) => all.map(([u, k], r) => round.map((d) => (d >= open && hang(d)[r] ? hang(d)[r] : r < 2 && d < open ? k : curve([...thick.map(([v, ...t]) => [v, curve(t.map((x, i) => [at[i], x]), d)]), [1, crown]], Math.max(0, u)) * (d < open ? k : 1))));
  return { patch: 'hair', least: 1.2, crown, crisp, line: round.map((d) => [d, lift(curve(line, d))]), columns: round, rise: all.map((x) => back(x[0])), rows: rows(thick), ...(other && { other: rows(other) }) };
}
/** The bob: grooves between its locks behind the ear, and where they lie. */
const BOB = [0, 8, 18, 29, 40, 49, 56, 61, 66, 77, 89, 99, 105, 111, 122, 134, 140, 146, 158, 170, 180], GROOVES = [105, 140, 180], BOB_AT = [0, 8, 18, 30, 44, 56, 61, 66, 77, 95, 120, 150, 180];
const BOB_LINE = [[0, 8.4], [16, 7.6], [32, 5], [46, 1], [55, -3], [61, -6.4], [68, -7.6], [90, -7.6], [120, -7], [150, -6.2], [180, -5.8]], BOB_THICK = [
  [1.6, 2.8, 3.2, 3.4, 3.4, 3.4, 3.4, 3.6, 4.4, 5.4, 5.6, 5.6, 5.4], [1.4, 3, 3.6, 3.8, 3.8, 3.9, 4, 4.2, 4.4, 4.6, 4.6, 4.6, 4.4], [1.4, 3, 3.8, 4.1, 4.2, 4.2, 4.2, 4.2, 4.2, 4.2, 4.2, 4.2, 4.1], [1.8, 3, 3.6, 3.9, 4, 4, 4, 4, 4, 4, 4, 4, 3.6]];
/** A row of the bob: how far up, how deep its grooves are, and its thickness at the directions `BOB_AT`. */
const locks = (u, deep, t) => [u, ...BOB.map((d) => curve(BOB_AT.map((x, i) => [x, t[i]]), d) - (GROOVES.includes(d) ? deep : 0))];
/** Where the rows of long hair are above the curtain: beside the jaw level with those of the front lock, behind above the nape (lower down they would follow the skin of the neck). */
const HANG = [[-8.4, -2.8], [-8.1, -2], [-7.7, -1.1], [-7.1, -0.2], [-6.2, 0.7], [-4.9, 1.6], [-2.9, 2.6]];
/** Hairstyles and beards for GARMENTS (costumes.js), `strand`: a solid that goes with the hair under a hat. */
export const HAIR_MORE = {
  crop: { label: 'Short crop', slot: 'hair', ...cap({ at: [0, 24, 46, 70, 92, 124, 180], crown: 4.2, thick: [[0, 1.8, 1.7, 1.5, 1.3, 1.3, 1.3, 1.3], [0.26, 5, 4, 2.8, 2, 1.7, 1.6, 1.6], [0.52, 6.4, 5.6, 4.6, 3.6, 3, 2.5, 2.3], [0.78, 5.4, 5.2, 4.9, 4.6, 4.4, 4.1, 3.8]] }) },
  bun: { label: 'Bun', slot: 'hair', ...cap({ at: [0, 24, 46, 70, 92, 124, 180], crown: 1.7, thick: [[0, 1.3, 1.3, 1.3, 1.2, 1.2, 1.3, 1.3], [0.28, 2.2, 2.2, 1.9, 1.6, 1.5, 1.5, 1.5], [0.56, 2.2, 2.2, 2, 1.8, 1.7, 1.6, 1.6], [0.84, 1.9, 1.9, 1.9, 1.8, 1.8, 1.7, 1.7]] }),
    bun: { row: 7, tilt: 55, off: 0, sink: 7, sides: 12, rings: [[0.8, 4.2], [2.6, 5.4], [4.9, 5.8], [7, 4.9], [8.3, 2.9]], end: 8.9 } },
  ponytail: { label: 'Ponytail', slot: 'hair', parts: {
    tail: { solid: 'ponytail', strand: true, tied: 5 },
    cap: cap({ at: [0, 24, 46, 70, 92, 124, 180], crown: 1.9, thick: [[0, 1.3, 1.3, 1.3, 1.2, 1.2, 1.3, 1.3], [0.28, 2.6, 2.5, 2.1, 1.7, 1.5, 1.5, 1.7], [0.56, 2.8, 2.7, 2.3, 1.9, 1.8, 1.8, 2.2], [0.84, 2.2, 2.2, 2.1, 2, 1.9, 1.9, 2]] }) } },
  bob: { label: 'Bob', slot: 'hair', ...cap({ line: BOB_LINE, crown: 1.6, crisp: 70, lip: [[-0.018, 0.85], [-0.01, 0.98], [0.02, 1]],
    round: BOB, at: BOB, thick: [locks(0, 1, BOB_THICK[0]), locks(0.24, 0.8, BOB_THICK[1]), locks(0.5, 0.4, BOB_THICK[2]), locks(0.8, 0.1, BOB_THICK[3])] }) },
  long: { label: 'Long hair', slot: 'hair', fall: curtain, pins: [3, 6, 8, 9], ...cap({ line: BOB_LINE, crown: 1.6, crisp: 100, under: [-0.07, -0.055], lip: [[-0.035, 0.9], [-0.005, 1]], open: 67, ups: [0.05, 0.13, 0.26, 0.45, 0.6, 0.74, 0.88], hang: (d) => HANG.map(([front, behind], i) => { const out = lerp(4.2, 4.9, smooth(95, 170, d)) - 0.12 * (i / 6) ** 2 - (GROOVES.includes(d) ? 1.2 : 0); return [lerp(front, behind, smooth(72, 116, d)), 8.5 + out, d, out]; }), round: BOB, at: BOB,
    thick: BOB_THICK.map((t, i) => locks([0, 0.24, 0.5, 0.8][i], [1.2, 1.2, 0.9, 0.3][i], t)) }) },
  afro: { label: 'Afro', slot: 'hair', puff: 4.6, ...cap({ line: [[0, 7.2], [26, 7], [44, 4.8], [60, 0.6], [76, -3], [96, -5], [125, -6], [180, -7]], at: [0, 40, 80, 120, 180], crown: 8.4, lip: [[-0.012, 0.6]],
    thick: [[0, 2.2, 2.8, 3.4, 3.4, 3.4], [0.08, 3.6, 5.2, 6.6, 6.4, 6.4], [0.2, 4.6, 6.8, 8.3, 8.1, 8], [0.4, 5.8, 7.8, 9, 8.8, 8.6], [0.6, 7.2, 8.4, 9, 9, 9], [0.8, 8.2, 8.6, 8.9, 8.9, 8.9]] }) },
  mohawk: { label: 'Mohawk', slot: 'hair', solid: 'crest', strand: true },
  sweep: { label: 'Side sweep', slot: 'hair', ...cap({ at: [0, 24, 46, 70, 92, 124, 180], crown: 4.6,
    thick: [[0, 2.2, 2.2, 1.8, 1.4, 1.3, 1.3, 1.3], [0.26, 6.4, 6.6, 5.4, 2.8, 1.9, 1.6, 1.6], [0.52, 7, 7.6, 7.2, 5.4, 3.8, 2.6, 2.3], [0.78, 5.8, 6.4, 6.6, 6.2, 5.4, 4.4, 3.8]],
    other: [[0, 2.2, 1.6, 1.3, 1.2, 1.2, 1.3, 1.3], [0.26, 6.4, 3.2, 1.6, 1.3, 1.3, 1.4, 1.6], [0.52, 7, 4.6, 2.2, 1.5, 1.5, 1.8, 2.3], [0.78, 5.8, 5, 3.4, 2.4, 2.2, 3, 3.8]] }) },
};
export const BEARDS = {
  fullbeard: { label: 'Full beard', slot: 'beard', solid: 'fullbeard' },
  shortbeard: { label: 'Short beard', slot: 'beard', solid: 'shortbeard' },
  moustache: { label: 'Moustache', slot: 'beard', solid: 'moustache' },
};

// --- giving way -----------------------------------------------------------------------------------------------------------------------
/** Points of a dressed body that fallHair places, not pressCloth. */
export function freeHair(d) {
  if (d.free) return d.free;
  const tail = []; for (let v = 0; v < d.count; v++) if (d.lump[v] === TAIL) tail.push(v);
  d.tail = tail.length ? { on: tail, sink: tail.map((v) => [...d.sink.subarray(v * 3, v * 3 + 3)]) } : null;
  if (d.falls) for (const v of d.falls.inner[0]) d.sink.set([0, 0, -SWING], v * 3);
  return (d.free = new Set([...tail, ...(d.falls ? [...d.falls.inner.flat(), ...d.falls.outer.flat()] : [])]));
}
const P = (A, v) => [A[v * 3], A[v * 3 + 1], A[v * 3 + 2]], still = new WeakMap();
/** What fallHair needs to know of a dressed body that is the same in every pose, looked up once. */
function atRest(b, d) {
  if (still.has(d)) return still.get(d);
  const isHead = b.names.map((n) => n === 'head'), others = (skip) => { const T = []; for (let t = 0; t < d.idx.length; t += 3) { const v = [d.idx[t], d.idx[t + 1], d.idx[t + 2]]; if (!skip(v)) T.push(...v); } return Int32Array.from(T); }, s = { beyond: new Uint8Array(d.count) };
  if (d.falls) { s.long = d.falls.outer.flat().map((v) => P(d.pos, v)); s.body = others((v) => v.some((x) => isHead[d.main[x]] || d.free.has(x))); }
  if (d.tail) {
    const { on, sink } = d.tail, n = SIDES, rest = (s.rest = on.map((v) => P(d.pos, v))), tie = (s.tie = add(rest[0], sink[0])), rings = Math.floor(on.length / n); s.balls = [];
    for (let r = 1; r < rings; r++) { const ring = rest.slice(r * n, r * n + n), m = [0, 1, 2].map((q) => ring.reduce((s, p) => s + p[q], 0) / n); s.balls.push([add(m, tie, -1), Math.min(...ring.map((p) => len(add(p, m, -1))))]); }
    const far = s.balls.at(-1)[0], N = 160; s.t0 = unit(far); s.reach = len(far) + 6 * CM; s.rest0 = rest.map((p) => add(p, tie, -1)); s.near = others((v) => d.lump[v[0]] === TAIL);
    s.round = Array.from({ length: N }, (_, i) => { const y = 1 - (2 * i + 1) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963; return unit([r * Math.cos(a), y, r * Math.sin(a)]); });      // directions all round
  }
  still.set(d, s); return s;
}
/** Of the facets `tris`, those that are not wholly to one side of the box from lo to hi: 9 numbers each, in the frame with middle `o` and axes `e`. */
function nearby(out, tris, beyond, lo, hi, o, e) {
  const [ax, ay, az] = lo, [bx, by, bz] = hi, T = [], [[e0, e1, e2], [f0, f1, f2], [g0, g1, g2]] = e;
  for (let v = 0, i = 0; v < beyond.length; v++, i += 3) { const x = out[i], y = out[i + 1], z = out[i + 2]; beyond[v] = (x < ax ? 1 : 0) | (x > bx ? 2 : 0) | (y < ay ? 4 : 0) | (y > by ? 8 : 0) | (z < az ? 16 : 0) | (z > bz ? 32 : 0); }
  for (let t = 0; t < tris.length; t += 3) {
    if (beyond[tris[t]] & beyond[tris[t + 1]] & beyond[tris[t + 2]]) continue;
    for (let k = 0; k < 3; k++) { const i = tris[t + k] * 3, x = out[i] - o[0], y = out[i + 1] - o[1], z = out[i + 2] - o[2]; T.push(x * e0 + y * e1 + z * e2, x * f0 + y * f1 + z * f2, x * g0 + y * g1 + z * g2); }
  }
  return Float64Array.from(T);
}
/**
 * Lays long hair and a ponytail against the posed figure. `out` and `under` are the dressed mesh with no cloth pressed and with all of it
 * pressed in; `carry` takes a resting point along with a bone. Returns what sets `d.press` (and a tail's `d.sink`).
 */
export function fallHair(b, d, out, under, carry) {
  if (!d.free.size) return null;
  const s = atRest(b, d), sets = [], box = (pts, by = 0) => [[0, 1, 2].map((q) => Math.min(...pts.map((p) => p[q])) - by), [0, 1, 2].map((q) => Math.max(...pts.map((p) => p[q])) + by)];
  if (d.falls) {
    // The curtain is laid in the frame of the chest, where the back is a surface seen from behind: every row lies lower than the one
    // before it and outside whatever is there (back, shoulders, hood, collar), so it cannot fold over. Its length stays the same.
    const { inner, outer } = d.falls, { k, wide } = skull(b), U = k * CM;
    const go = (bone, p) => carry(bone, new THREE.Vector3(...p)).toArray(), frame = (bone) => { const o = go(bone, [0, 0, 0]), e = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((p) => add(go(bone, p), o, -1)); return { o, e, turn: (v) => e.map((x) => dot(v, x)), local: (p) => { const v = add(p, o, -1); return e.map((x) => dot(v, x)); }, world: (p) => e.reduce((s, x, q) => add(s, x, p[q]), o) }; };
    const chest = frame('spine_03'), head = frame('head'), lips = outer[0].map((v) => chest.local(go('head', P(d.pos, v))));      // (by the bone: `out` has moved some of them with the skin of the neck)
    const T = nearby(out, s.body, s.beyond, ...box([...lips, ...s.long].map(chest.world), 12 * CM), chest.o, chest.e), side = new Float64Array((T.length / 9) * 4);
    for (let t = 0, i = 0; t < T.length; t += 9, i += 4) { side[i] = Math.min(T[t], T[t + 3], T[t + 6]) - 0.01; side[i + 1] = Math.max(T[t], T[t + 3], T[t + 6]) + 0.01; side[i + 2] = Math.min(T[t + 1], T[t + 4], T[t + 7]) - 0.01; side[i + 3] = Math.max(T[t + 1], T[t + 4], T[t + 7]) + 0.01; }
    /** How far back the figure reaches at (x, y). */
    const back = (x, y) => {
      let z = Infinity;
      for (let i = 0, t = 0; i < side.length; i += 4, t += 9) {
        if (x < side[i] || x > side[i + 1] || y < side[i + 2] || y > side[i + 3]) continue;
        const A0 = T[t], A1 = T[t + 1], A2 = T[t + 2], e = T[t + 3] - A0, f = T[t + 4] - A1, g = T[t + 6] - A0, h = T[t + 7] - A1, det = e * h - g * f; if (Math.abs(det) < 1e-9) continue;
        const u = ((x - A0) * h - g * (y - A1)) / det, w = (e * (y - A1) - (x - A0) * f) / det; if (u >= 0 && w >= 0 && u + w <= 1) z = Math.min(z, A2 + u * (T[t + 5] - A2) + w * (T[t + 8] - A2));
      }
      return z;
    };
    // the cap's edge itself goes out over a hood or collar, if that is not far
    for (const p of lips) { const out = p[2] - Math.min(p[2], back(p[0], p[1]) - 1.5 * U, back(p[0], p[1] - 2 * U) - 1.5 * U); p[2] -= out * (1 - smooth(8 * U, 12 * U, out)); }
    const aside = lips.reduce((t, p) => t + p[0], 0) / lips.length / 2, laid = lay(lips, back, U, wide * CM, b.head.neck_01.z + 3 * U, aside, [0, 2].map((q) => clamp(-dot(head.e[1], chest.e[q]) / Math.max(0.3, dot(head.e[1], chest.e[1])), -1, 1))), put = (v, to) => d.sink.set(head.turn(add(chest.world(to), P(out, v), -1)), v * 3);
    lips.forEach((p, j) => put(outer[0][j], p));
    for (const [ids, rows] of [[inner, laid.inner], [outer, laid.outer]]) rows.forEach((row, r) => row.forEach((p, j) => put(ids[r + 1][j], p)));
    sets.push(() => { for (const rows of [inner, outer]) for (const row of rows) for (const v of row) d.press[v] = 1; });
  }
  if (d.tail) {
    // The tail swings round the tie as one piece: a little towards the floor, then out of whatever it would hang into.
    const { on } = d.tail, { rest, rest0, tie, balls, t0, reach, round } = s, go = (p) => carry('head', new THREE.Vector3(...p)).toArray(), O = go(tie), E = [0, 1, 2].map((q) => add(go(add(tie, [q === 0, q === 1, q === 2].map(Number))), O, -1));
    const T = nearby(out, s.near, s.beyond, ...box([O], reach), O, E), M = T.length / 9, down = E.map((e) => -e[1]);
    // seven spots on every facet, the way it faces and the box round it
    const spots = new Float64Array(M * 21), faces = new Float64Array(M * 3), boxes = new Float64Array(M * 6);
    for (let t = 0; t < M; t++) {
      const i = t * 9, ex = T[i + 3] - T[i], ey = T[i + 4] - T[i + 1], ez = T[i + 5] - T[i + 2], gx = T[i + 6] - T[i], gy = T[i + 7] - T[i + 1], gz = T[i + 8] - T[i + 2], x = ey * gz - ez * gy, y = ez * gx - ex * gz, z = ex * gy - ey * gx, l = size(x, y, z) || 1;
      faces[t * 3] = x / l; faces[t * 3 + 1] = y / l; faces[t * 3 + 2] = z / l;
      for (let q = 0; q < 3; q++) {
        const A = T[i + q], B = T[i + 3 + q], C = T[i + 6 + q], e = B - A, g = C - A, o = t * 21 + q; boxes[t * 6 + q] = Math.min(A, B, C) - 1e-6; boxes[t * 6 + 3 + q] = Math.max(A, B, C) + 1e-6;
        spots[o] = A + e * (1 / 3) + g * (1 / 3); spots[o + 3] = A; spots[o + 6] = A + e; spots[o + 9] = A + g; spots[o + 12] = A + e * 0.5 + g * 0.5; spots[o + 15] = A + e * 0.5; spots[o + 18] = A + g * 0.5;
      }
    }
    /** Turn p with the least turn that takes the tail's own direction to u. */
    const turned = (u) => { const [a0, a1, a2] = cross(t0, u), co = dot(t0, u), k = 1 / Math.max(1 + co, 0.02); return ([p0, p1, p2]) => { const x = a1 * p2 - a2 * p1, y = a2 * p0 - a0 * p2, z = a0 * p1 - a1 * p0; return [p0 + x + (a1 * z - a2 * y) * k, p1 + y + (a2 * x - a0 * z) * k, p2 + z + (a0 * y - a1 * x) * k]; }; };
    const last = balls.map(() => 0);                                                     // the spot each ball was nearest to before: a good first guess
    /** How deep the tail is in the floor or the figure when it points along u. `enough`: deeper than this need not be told apart. */
    const deep = (u, enough) => {
      const turn = turned(u), at = balls.map(([m]) => turn(m)); let worst = 0;
      balls.forEach(([, r], i) => { worst = Math.max(worst, r * 0.9 + dot(at[i], down) - O[1]); });            // the floor
      for (let i = balls.length - 1; i > 1 && M && !enough(worst); i--) {
        const [x, y, z] = at[i], r = balls[i][1]; let hit = last[i], u = x - spots[hit], v = y - spots[hit + 1], w = z - spots[hit + 2], d2 = u * u + v * v + w * w;
        for (let t = 0, b = 0; t < M; t++, b += 6) {
          u = Math.max(boxes[b + 1] - y, 0, y - boxes[b + 4]); if (u * u > d2) continue; v = Math.max(boxes[b] - x, 0, x - boxes[b + 3]); w = Math.max(boxes[b + 2] - z, 0, z - boxes[b + 5]); if (u * u + v * v + w * w > d2) continue;
          for (let o = t * 21, e = o + 21; o < e; o += 3) { u = x - spots[o]; v = y - spots[o + 1]; w = z - spots[o + 2]; const l = u * u + v * v + w * w; if (l < d2 || (l === d2 && o < hit)) { d2 = l; hit = o; } }
        }
        last[i] = hit; const l = Math.sqrt(d2), f = Math.floor(hit / 21) * 3, out = (x - spots[hit]) * faces[f] + (y - spots[hit + 1]) * faces[f + 1] + (z - spots[hit + 2]) * faces[f + 2] >= 0; worst = Math.max(worst, out ? r - l : r + l);
      }
      return worst;
    };
    const goal = unit(add(t0, down, 1.25)), ok = 1.2 * CM, bad = (x) => x > ok; let u = goal;
    if (deep(goal, bad) > ok) {
      // straight back or forth if that will do, or else aside
      let best = Infinity; const W = Math.atan2(goal[1], goal[2]), tries = [...Array.from({ length: 48 }, (_, i) => { const a = W + (i >> 1) * (i % 2 ? 0.1 : -0.1); return unit([goal[0], Math.sin(a), Math.cos(a)]); }), ...round];
      for (const v of tries) { const turn = Math.acos(clamp(dot(v, goal), -1, 1)) + 0.8 * Math.abs(v[0] - goal[0]); if (turn >= best || dot(v, t0) < -0.7) continue; const cost = (x) => turn + Math.max(0, x - ok) * 1.2, c = cost(deep(v, (x) => cost(x) >= best)); if (c < best) { best = c; u = v; } }
      if (deep(u, bad) <= ok) { let lo = 0, hi = 1; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (deep(unit(goal.map((x, q) => lerp(x, u[q], m))), bad) > ok) lo = m; else hi = m; } u = unit(goal.map((x, q) => lerp(x, u[q], hi))); }
    }
    const turn = turned(u); sets.push(() => on.forEach((v, i) => { const p = turn(rest0[i]); d.sink.set(add(add(tie, p), rest[i], -1), v * 3); d.press[v] = 1; }));
  }
  return () => sets.forEach((f) => f());
}
/** Before a new pose is worked out: a tail hangs as it does at rest. */
export const resetHair = (d) => d.tail?.on.forEach((v, i) => d.sink.set(d.tail.sink[i], v * 3));
