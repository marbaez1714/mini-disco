// More hair, and beards. The caps are cut into the scalp like the crop, bob and bun (patches.js: `hair`); what stands off the head is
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

/** `lump` of these solids. SOFT and up: gives way point by point like the hair of a cap. TAIL: swings as one piece (see fallHair). */
export const SOFT = 200, TAIL = 254;
const headOnly = (b) => b.skinNames.map((n) => +(n === 'head'));

// --- ponytail -----------------------------------------------------------------------------------------------------------------
// Sideways view of the tail, from where it is tied: [backwards, down, half its width]. The tie is the narrow place.
const TAILS = [[-3, 1, 2.4], [1.6, -0.6, 2.4], [4.4, 0.2, 4], [7, 4.8, 4.7], [7.6, 11.6, 4.7], [6.6, 18.6, 4], [4.8, 24, 2.4]];
function ponytail(b, g) {
  const { eye, k, c, reach } = skull(b), U = k * CM, high = g.under ? along(g.under, 180) - 5 : g.tied;      // under a hat it comes out below the rim
  const up = Math.atan2(eye + high * U - c[1], 9 * U), d = [0, Math.sin(up), -Math.cos(up)], tie = add(c, d, reach(d) + 0.6 * U);
  const path = TAILS.map(([z, y]) => [0, tie[1] - y * U, tie[2] - z * U]);
  const rings = path.map((p, i) => {
    const t = unit(add(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)], -1)), v = cross([1, 0, 0], t), r = TAILS[i][2] * U;
    return Array.from({ length: 8 }, (_, n) => { const a = (n / 8) * 2 * Math.PI; return add(add(p, [Math.sin(a) * r * 1.08, 0, 0]), v, Math.cos(a) * r); });
  });
  return [{ ...loft(rings), w: headOnly(b), s: tie, lump: TAIL }];
}

// --- mohawk ---------------------------------------------------------------------------------------------------------------------
// A crest from the forehead over the top to the nape: [direction in degrees from straight ahead, how high it stands].
const CREST = [[34, 3.4], [48, 7.4], [66, 7], [84, 9.4], [104, 8.2], [124, 9.4], [144, 7], [164, 7], [184, 4.4], [200, 2.4]];
function crest(b, g) {
  const { eye, k, wide, c, reach } = skull(b), U = k * CM, R = wide * CM, s = [], rows = [];
  for (const [deg, high] of CREST) {
    const d = [0, Math.sin(deg * RAD), Math.cos(deg * RAD)], r = reach(d), at = (l, x) => [x * R, c[1] + d[1] * l, c[2] + d[2] * l];
    if (g.under && c[1] + d[1] * r > eye + (along(g.under, deg < 90 ? 0 : 180) - 4) * U) continue;      // only what is below a hat's rim
    rows.push([at(r - 2 * U, -2.7), at(r + high * U * 0.6, -2.6), at(r + high * U, -1.5), at(r + high * U, 1.5), at(r + high * U * 0.6, 2.6), at(r - 2 * U, 2.7)]);
    s.push(...[-2.7, -2.6, -1.5, 1.5, 2.6, 2.7].map((x) => at(r - 2 * U, x)));
  }
  if (rows.length < 2) return [];
  const solid = loft(rows); return [{ ...solid, w: headOnly(b), s: [...s, s[2], s.at(-3)], lump: SOFT, least: 3 * U }];
}

// --- long hair: a curtain down the back ---------------------------------------------------------------------------------------------
// It takes the place of the bob's lower edge at the back: down the inside from the cut edge, round the ends and up the outside to the
// cap. The upper back carries it; fallHair lays it anew in every pose, from the cap's edge down the back.
const FALLS = [-13, -18.5, -24.5, -31], ENDS = [10.6, 10.4, 7.6, 4.2, 0], RAGGED = [5, 2.4, 0.4, 0, 0.8], FOLDS = [0, 0.6, -0.5, 0.9, -0.4], THICK = 4.8, SWING = 18 * CM;
function curtain(b, { at, add: put, falls }) {
  const { eye, k, wide, c } = skull(b), U = k * CM, R = wide * CM, w = b.skinNames.map((n) => +(n === 'spine_03'));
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
  const inner = [[], ...FALLS.map(() => [])], outer = inner.map(() => []); falls({ inner, outer });      // the first row of both: the cap's lower edge, which moves along
  const last = FALLS.length - 1; let mid = null;                                                                       // the column down the middle belongs to both halves
  return (hem, lip, tri, zip) => {
    const n = lip.length - 1, side = Math.sign(at(lip[0])[0]), cols = lip.map((id, j) => {
      if (j === n && mid) return mid;
      const L = at(id), O = [], I = []; let below = Infinity;
      FALLS.toReversed().forEach((h, i4) => {
        const r = last - i4;
        const q = Math.round((j / n) * 4), share = (r + 1) / FALLS.length, y = eye + (h + RAGGED[q] * share) * U, t = smooth(L[1], eye + FALLS[2] * U, y), x = lerp(L[0], side * ENDS[q] * R, t);
        const end = Math.min(c[2] - 11 * U, back(side * ENDS[q] * R, eye + FALLS[2] * U) - 3.6 * U), z = Math.min(lerp(L[2], end, clamp((L[1] - y) / (L[1] - eye - FALLS[2] * U))), back(x, y) - 3.6 * U, below + 4 * U + FOLDS[q] * U) - FOLDS[q] * U, o = [x, y, z], i = add(o, unit([-x * 0.6, 0, c[2] + 3 * U - z]), THICK * U); below = z;
        for (const [list, p] of [[O, o], [I, i]]) list.unshift(put(p, { w, c: [0, 0, 0], mix: 1, s: add(p, [0, 0, -SWING]) }));
      });
      return j === n ? (mid = { O, I }) : { O, I };
    });
    const row = (k, r) => cols.map((x) => x[k][r]);
    let from = hem; for (const to of [...FALLS.map((_, r) => row('I', r)), ...FALLS.map((_, r) => row('O', last - r)), lip]) { zip(from, to, at, tri); from = to; }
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
/** A beard round the jaw: per direction (from the middle outwards) where its top edge is (a height above the eyes, or 'lip': under the mouth), how far it stands out, and how far it hangs below the jaw. */
function whiskers(b, spec) {
  const F = face(b), { U, c, eye } = F, half = spec.map(([deg, top, out, drop]) => {
    const jaw = F.jaw(deg), hi = typeof top === 'number' ? Math.max(eye + top * U, jaw + 1 * U) : F.mouth - 1.3 * U, mid = lerp(hi, jaw, 0.6), low = jaw - drop * U, r = (y) => F.wide(deg, y), R = Math.max(...[0.15, 0.35, 0.6, 0.85].map((t) => r(lerp(hi, jaw, t))), r(hi) - 1 * U);
    const o = [Math.sin(deg * RAD), Math.cos(deg * RAD)], at = (l, y) => [o[0] * l, y, c[2] + o[1] * l], inside = r(jaw - 3 * U);
    const deep = Math.min(inside - 1 * U, R + out * U - 5 * U), ring = [at(r(hi) - 2 * U, hi - 0.8 * U), at(Math.max(r(hi), r(hi - 0.8 * U)) + 0.5 * out * U, hi), at(R + out * U, mid), at(lerp(R + out * U, inside, 0.12), lerp(jaw, low, 0.55)), at(lerp(R + out * U, inside, 0.36), low), at(deep, Math.max(low + 1.2 * U, low + 0.4 * (jaw - low)))];
    return { ring, s: ring.map((p, i) => (i === 0 || i === 5 ? p : at(Math.max(2 * U, Math.min(r(clamp(p[1], jaw, hi)), R) - 1 * U), Math.max(p[1], jaw + 0.6 * U)))) };
  });
  const turn = (l) => l.map(([x, y, z]) => [-x, y, z]), all = [...half.slice(1).reverse().map(({ ring, s }) => ({ ring: turn(ring), s: turn(s) })), ...half];
  const s = all.flatMap((x) => x.s); return { ...loft(all.map((x) => x.ring)), s: [...s, s[0], s.at(-1)] };
}
/** From under the nose out over the corners of the mouth: per place [how far to the side, height of its top and bottom edge next to the lip under the nose, how far it stands out]. */
function moustache(b, spec) {
  const F = face(b), { U, c } = F, ends = spec.map(([x, hi, lo, out]) => {
    const top = F.nose + hi * U, low = F.mouth + lo * U, y = (top + low) / 2, deg = Math.atan2(x, 11.6) / RAD, near = (h) => F.wide(Math.max(deg, 9), h), r = Math.min(near(top), near(low), near(y) + 0.5 * U), o = [Math.sin(deg * RAD), Math.cos(deg * RAD)], at = (l, h) => [o[0] * l, h, c[2] + o[1] * l], R = near(y) + out * U;
    return { ring: [at(r - 2 * U, top), at(R - 0.7 * U, top), at(R, lerp(top, low, 0.55)), at(R - 0.5 * U, low), at(r - 2 * U, low)], s: Array(5).fill(at(r - 1.5 * U, y)) };
  });
  const turn = (l) => l.map(([x, y, z]) => [-x, y, z]), all = [...ends.slice(1).reverse().map(({ ring, s }) => ({ ring: turn(ring), s: turn(s) })), ...ends], s = all.flatMap((x) => x.s);
  return { ...loft(all.map((x) => x.ring)), s: [...s, s[0], s.at(-1)] };
}
/** A hand on the chin presses a beard in a little at most, or it would be gone. */
const beard = (...parts) => (b) => parts.map(([make, spec], i) => { const { pts, idx, s } = make(b, spec); return { pts, idx, s: s.map((p, n) => p.map((x, q) => lerp(x, pts[n][q], 0.75))), w: headOnly(b), lump: SOFT + 10 + i, least: 0 }; });
const TASH = [[0, -0.2, 0.3, 1.9], [2.6, 0, -0.1, 2.2], [5, -0.9, -1.4, 1.7]];

/** Solids for `solid` in costumes.js, next to the ones in gear.js. */
export const STRANDS = {
  ponytail, crest,
  fullbeard: beard([whiskers, [[0, 'lip', 2.6, 6.5], [11, 'lip', 2.6, 6.2], [24, 'lip', 2.6, 5.2], [42, -5, 2.4, 3.6], [60, -3.4, 1.8, 1.6], [75, -0.8, 1.4, 0.4]]], [moustache, TASH]),
  shortbeard: beard([whiskers, [[0, 'lip', 1.4, 1.2], [11, 'lip', 1.4, 1.2], [24, 'lip', 1.4, 1.1], [42, -6.2, 1.4, 0.9], [60, -4.4, 1.3, 0.6], [75, -0.8, 1.2, 0.2]]], [moustache, [[0, -0.2, 0.4, 1.4], [2.6, 0, 0, 1.5], [5, -0.9, -1.6, 1.3]]]),
  moustache: beard([moustache, [[0, -0.1, 0.1, 2.2], [2.8, 0, -0.5, 2.6], [5.6, -1.2, -2, 1.9]]]),
};

/** Hairstyles and beards for GARMENTS (costumes.js), `strand`: a solid that goes with the hair under a hat. */
const COLUMNS = [0, 24, 46, 64, 75, 88, 106, 124, 152, 180];
export const HAIR_MORE = {
  ponytail: { label: 'Ponytail', slot: 'hair', parts: {
    tail: { solid: 'ponytail', strand: true, tied: 5 },
    cap: { patch: 'hair', least: 1.2, crown: 1.9, columns: COLUMNS, rise: [0, 0.28, 0.56, 0.84], rows: [
      [1.3, 1.3, 1.3, 1.2, 1.1, 1.3, 1.3, 1.3, 1.3, 1.3],
      [2.6, 2.5, 2, 1.7, 1.5, 1.5, 1.4, 1.4, 1.6, 1.7],
      [2.8, 2.7, 2.3, 2, 1.8, 1.7, 1.7, 1.8, 2, 2.2],
      [2.2, 2.2, 2.1, 2, 1.9, 1.9, 1.9, 1.9, 2, 2]] } } },
  long: { label: 'Long hair', slot: 'hair', patch: 'hair', fall: curtain, least: 1.2, crown: 1.6, line: [[0, 8.6], [14, 7.8], [30, 5.6], [48, 2], [59, -3], [66, -7.6], [90, -8], [120, -7], [150, -6.4], [180, -5.4]], pins: [3, 5, 6], columns: [0, 13, 36, 54, 63, 72, 96, 120, 156, 180], rise: [0, 0.3, 0.56, 0.8], rows: [
    [[8.7, 11.8], [8, 12.9], [4.5, 12.7], [-0.6, 11.9], [-5, 11.5, 62], [-9.8, 11, 66], [-9.8, 11.8], [-10, 12.2], [-10, 13], [-10, 12.8]],
    [1.3, 3.2, [7.6, 12.8], [2.8, 12.7], [-1.2, 12.5], [-4, 12.2], [-3, 12.6], [-2.6, 12.4], [-2, 13.2], [-2, 12.4]],
    [1.6, 3.8, 4.2, 4, 3.8, 3.8, 4, 3.4, 4.4, 3],
    [2, 3.8, 4.3, 4.3, 4.2, 4.2, 4.2, 3.8, 4, 2.6]] },
  afro: { label: 'Afro', slot: 'hair', patch: 'hair', least: 2.4, puff: 4.6, crown: 8.4, columns: COLUMNS, rise: [0, 0.2, 0.4, 0.6, 0.8], rows: [
    [[7.8, 13], [8, 13.4], [5, 13.6], [0.4, 13.4], [-2.6, 13.2], [-4.4, 13.4], [-5, 13.2], [-6, 13.2], [-7.4, 12.6], [-8, 12.2]],
    [[11.8, 13.45], [11, 15.05], [9, 14.85], [5.8, 16.85], [3.6, 15.85], [2.4, 17.45], [1.8, 16.05], [1, 17.65], [0.2, 16.05], [0, 17.45]],
    [[15.6, 14.05], [15.2, 13.45], [13.8, 15.45], [12, 15.05], [10.6, 16.85], [9.8, 15.65], [9, 17.45], [8.6, 16.05], [8, 17.65], [8, 16.05]],
    [[18.8, 10.05], [18.6, 11.65], [18, 10.45], [17, 12.45], [16.2, 11.45], [15.4, 13.25], [14.8, 12.25], [14.2, 13.85], [13.4, 12.65], [13, 14.05]],
    [[20.8, 5.85], [20.4, 5.65], [20.4, 6.05], [19.8, 6.25], [19.6, 6.65], [19.2, 6.65], [19, 7.25], [18.6, 7.05], [18.2, 7.65], [18, 7.25]]] },
  mohawk: { label: 'Mohawk', slot: 'hair', solid: 'crest', strand: true },
  sweep: { label: 'Side sweep', slot: 'hair', patch: 'hair', least: 1.2, crown: 4.6, columns: COLUMNS, rise: [0, 0.26, 0.52, 0.78], rows: [
    [3.4, 3.6, 2.6, 1.6, 1.2, 1.3, 1.3, 1.3, 1.3, 1.3],
    [6.4, 6.6, 5.4, 3.4, 2.2, 1.8, 1.7, 1.6, 1.6, 1.6],
    [7, 7.6, 7.2, 6, 4.8, 3.8, 3, 2.6, 2.4, 2.3],
    [5.8, 6.4, 6.6, 6.4, 6, 5.4, 4.8, 4.4, 4, 3.8]], other: [
    [3.4, 1.8, 1.2, 1.1, 1, 1.1, 1.2, 1.2, 1.3, 1.3],
    [6.4, 3, 1.5, 1.2, 1.2, 1.2, 1.3, 1.4, 1.5, 1.6],
    [7, 4.6, 2, 1.5, 1.4, 1.4, 1.5, 1.8, 2.1, 2.3],
    [5.8, 5, 3.4, 2.4, 2.2, 2.2, 2.6, 3, 3.4, 3.8]] },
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
    const { on, sink } = d.tail, n = 8, rest = (s.rest = on.map((v) => P(d.pos, v))), tie = (s.tie = add(rest[0], sink[0])), rings = Math.floor(on.length / n); s.balls = [];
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
    const { inner, outer } = d.falls, n = (outer[0].length - 1) / 2, { k } = skull(b), U = k * CM, thick = THICK * U, deep = 1.2 * U, flat = inner.length;
    const go = (bone, p) => carry(bone, new THREE.Vector3(...p)).toArray(), frame = (bone) => { const o = go(bone, [0, 0, 0]), e = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((p) => add(go(bone, p), o, -1)); return { o, e, turn: (v) => e.map((x) => dot(v, x)), local: (p) => { const v = add(p, o, -1); return e.map((x) => dot(v, x)); }, world: (p) => e.reduce((s, x, q) => add(s, x, p[q]), o) }; };
    const chest = frame('spine_03'), head = frame('head'), lips = outer[0].map((v) => chest.local(P(out, v)));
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
    const aside = lips.reduce((t, p) => t + p[0], 0) / lips.length / 2, rest = (r, j) => P(d.pos, outer[r][j]), rows = [lips];
    for (let r = 1; r < flat; r++) rows.push(lips.map((L, j) => {
      const A = rows[r - 1][j], q = rest(r, j), l = len(add(q, rest(r - 1, j), -1)), t = [0, 0.45, 0.75, 0.95, 1][r], x = lerp(L[0], q[0] + aside, t), fold = FOLDS[Math.round(((n - Math.abs(j - n)) / n) * 4)] * U; let y = A[1] - l, z = 0;
      for (let i = 0; i < 3; i++) { z = Math.min(lerp(L[2], q[2], t), Math.min(back(x, y), back(x, (y + A[1]) / 2)) + deep - thick - fold); y = A[1] - Math.sqrt(Math.max(l * l - (z - A[2]) ** 2, (0.45 * l) ** 2)); }
      return [x, y, z];
    }));
    // no place lies much deeper than the ones beside and below it
    for (let i = 0, go = true; go && i < flat + 2 * n; i++) {
      go = false;
      for (let r = 1; r < flat; r++) for (let j = 0; j <= 2 * n; j++) {
        const p = rows[r][j]; let z = p[2]; if (j > 0) z = Math.min(z, rows[r][j - 1][2] + 2.5 * U); if (j < 2 * n) z = Math.min(z, rows[r][j + 1][2] + 2.5 * U); if (r + 1 < flat) z = Math.min(z, rows[r + 1][j][2] + 4 * U); if (r > 1) z = Math.min(z, rows[r - 1][j][2] + 9 * U);
        if (z !== p[2]) { p[2] = z; go = true; }
      }
    }
    const mid = b.head.neck_01.z + 3 * U, put = (v, to, F) => d.sink.set(F.turn(add(chest.world(to), P(out, v), -1)), v * 3);
    lips.forEach((p, j) => put(outer[0][j], p, head));
    for (let r = 1; r < flat; r++) rows[r].forEach((p, j) => {
      const run = unit(add(rows[Math.min(r + 1, flat - 1)][j], rows[r - 1][j], -1).map((x, q) => (q ? x : 0))), s = unit([-(p[0] - aside) * 0.6, 0, Math.max(3 * U, mid - p[2])]);
      put(outer[r][j], p, chest); put(inner[r][j], add(p, unit([s[0], s[2] * Math.min(0, run[2]), s[2] * Math.max(0.3, -run[1])]), thick), chest);
    });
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
