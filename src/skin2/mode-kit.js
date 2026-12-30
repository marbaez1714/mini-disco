// What the modes are made of (gear-mascots.js, gear-monsters.js, gear-people.js): closed solids like those in gear.js, and where to put them.
// Three places to work in, all in cm on the 180 cm man: round the head (`onHead`: [side, up from the eyes, forward], the skull is 8.5 to the side, 12 in
// front, 9 behind and 12.8 up, the chin at -11), on the trunk (`trunk`: heights from the hip joints; the shoulders are at 43, the eyes at 70), and on
// a foot (`foot`: [past the toes, up, to the side]).
import { crisp, drum, flip, loft, onHead, round } from './gear.js';
import { SOFT } from './hair-more.js';
import { feet, skull } from './patches.js';

export const CM = 96.57 / 180, RAD = Math.PI / 180, TRUNK = 42.9, FOAM = SOFT + 20;      // FOAM: lumps from here up give way: hands are not kept out of them, and the floor presses them flat
export const lerp = (a, b, t) => a + (b - a) * t;
/** Bone weights: { bone: share }. */
export const on = (b, of) => { const w = typeof of === 'string' ? { [of]: 1 } : of; return b.skinNames.map((n) => w[n] ?? 0); };

// --- shapes: each gives { pts, idx } ---------------------------------------------------------------------------------------------
/** A ball, pressed to these three half widths. */
export const egg = (o, [x, y, z], n = 10) => { const { pts, idx } = drum([0, 0, 0], [0, 0, 1], n, [-0.94, -0.6, 0, 0.6, 0.94].map((t) => [t, Math.sqrt(1 - t * t)])); return { pts: pts.map((p) => [o[0] + p[0] * x, o[1] + p[1] * y, o[2] + p[2] * z]), idx }; };
const ring = (n, f) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * Math.PI; return f(Math.cos(a), Math.sin(a)); });
/** Ovals one behind the other, for snouts: [forward, up, half width, half height, side]. */
export const snout = (list, n = 10) => loft(list.map(([z, y, rx, ry, x = 0]) => ring(n, (c, s) => [x + c * rx, y + s * ry, z])));
/** Ovals one above the other, for bodies: [up, half width, front, back]. */
export const stack = (list, n = 14) => loft(list.map(([y, x, front, back]) => ring(n, (c, s) => [c * x, y, s > 0 ? s * front : s * back])));
/** Rows round the head from the bottom up, [up, front, side, back] distances, for costume heads. */
export const dome = (rows) => { const dirs = [0, 20, 40, 60, 80, 100, 120, 140, 160, 180]; return round(dirs, rows.map(([y, front, side, back]) => dirs.map((d) => [y, 1 / Math.hypot(Math.sin(d * RAD) / side, Math.cos(d * RAD) / (d < 90 ? front : back))]))); };
/** A tube along a line of points; `r`: one radius, or one for each point, and either may be a pair: across `up` and along it. `ends: true`: round at both ends instead of cut off, and soft all over.
 *  `up`: which way the second of a pair points, for what is not round (fur, teeth, ribs). */
export function rope(path, r, n = 6, { ends = false, up = null } = {}) {
  const sub = (p, q) => p.map((x, i) => x - q[i]), unit = (p) => { const l = Math.hypot(...p) || 1; return p.map((x) => x / l); }, cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const list = Array.isArray(r) && r.length === path.length && (Array.isArray(r[0]) || path.length !== 2 || !up) ? r : path.map(() => r);      // two numbers for two points are one each, unless `up` makes a pair of them
  let e = null; const rings = path.map((p, i) => {
    const d = unit(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)])), k = list[i], [kx, ky] = Array.isArray(k) ? k : [k, k]; e = e && !up ? unit(e.map((x, q) => x - d[q] * e.reduce((s, y, j) => s + y * d[j], 0))) : unit(cross(d, up ?? (Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])));
    const f = e, g = cross(d, f), at = (m, o) => ring(n, (c, s) => p.map((x, q) => x + (f[q] * c * kx + g[q] * s * ky) * m + d[q] * o)); return { d, at, k: Math.min(kx, ky) };
  });
  const cut = rings.map((x) => x.at(1, 0)); if (!ends) return loft(cut);
  const dome = [[0.24, 0.97], [0.62, 0.78], [0.89, 0.45]], first = rings[0], last = rings.at(-1);
  return { ...loft([...dome.map(([m, o]) => first.at(m, -o * first.k)), ...cut, ...dome.toReversed().map(([m, o]) => last.at(m, o * last.k))]), crisp: 180 };
}
/** A tooth, a claw or an ear: from `o`, inside what it grows out of, to a blunt `tip`. `r` as in rope; `bend`: how far its middle is off the straight line. */
export function horn(o, tip, r, { n = 8, up = null, bend = [0, 0, 0] } = {}) {
  const at = (t) => o.map((x, i) => lerp(x, tip[i], t) + bend[i] * 4 * t * (1 - t)), k = (m) => (Array.isArray(r) ? r.map((x) => Math.max(x * m, Math.min(...r) * 0.3)) : r * m);
  return rope([0, 0.3, 0.6, 0.84, 1].map(at), [1, 0.95, 0.78, 0.52, 0.28].map(k), n, { ends: true, up });
}
/** A lock of fur or hair along a line of points, `wide` and `thick` half ways, thickest in the middle, `up` the way its flat side looks. */
export const lock = (path, wide, thick, up, n = 8) => { const m = path.length - 1; return rope(path, path.map((_, i) => { const t = i / m, k = t < 0.45 ? 0.72 + 0.28 * Math.sin((t / 0.45) * Math.PI / 2) : Math.max(0.2, Math.cos(((t - 0.45) / 0.55) * 1.4)); return [wide * k, thick * Math.max(k, 0.3)]; }), n, { ends: true, up }); };
/** A line of points through these, without corners: `n` between one and the next. `shut`: back to the first. */
export function curve(points, n = 3, shut = false) {
  const m = points.length, get = (i) => (shut ? points[(i + m) % m] : points[Math.min(m - 1, Math.max(0, i))]), out = [];
  for (let i = 0; i < (shut ? m : m - 1); i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)]; out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); }
  return shut ? out : [...out, points.at(-1)];
}
/** A piece lying on something, with a rounded rim: `line` its outline and `mid` its middle, in terms of `at(u, v, out)`, which gives the point that far off the surface there.
 *  `rows`: from the rim in, [share of the way out from the middle, how far off]. It goes `deep` into what it lies on, so no gap opens when that bends. */
export const patch = (at, line, mid, rows, deep = 4) => ({ ...loft([[0.94, -deep], [1, -deep * 0.45], ...rows].map(([k, out]) => line.map(([u, v]) => at(lerp(mid[0], u, k), lerp(mid[1], v, k), out)))), crisp: 180 });
/** A spike with `n` sides from `o` to `tip`, for teeth, horns, claws and ears; `flat`: how much thinner it is one way. */
export const spike = (o, tip, r, n = 5) => rope([o, o.map((x, i) => lerp(x, tip[i], 0.55)), tip], [r, r * 0.66, r * 0.16], n);
/** A flat piece with soft edges, seen from the side: its outline as [forward, up], `t` half its thickness. For fins and feathers. */
export function fin(outline, t, x = 0) {
  const m = [0, 1].map((q) => outline.reduce((s, p) => s + p[q], 0) / outline.length), at = (u, k) => outline.map(([z, y]) => [x + u, m[1] + (y - m[1]) * k, m[0] + (z - m[0]) * k]);
  return loft([at(-t, 0.72), at(-t * 0.5, 1), at(t * 0.5, 1), at(t, 0.72)]);
}
/** A box with cut edges: [side, up, forward] of its middle, half its size, and how much is cut off. */
export const crate = ([x, y, z], [a, h, d], c = 1.5) => { const at = (k, u) => [[a - k, -h + c], [a - k, h - c], [a - c - k, h - k], [c + k - a, h - k], [k - a, h - c], [k - a, c - h], [c + k - a, k - h], [a - c - k, k - h]].map(([p, q]) => [x + p, y + q, z + u]); return loft([at(c, -d), at(0, c - d), at(0, d - c), at(c, d)]); };
/** Turn a shape about the up axis, or lean it to one side: degrees. */
export const turned = ({ pts, idx, crisp }, deg, o = [0, 0, 0]) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return { pts: pts.map((p) => { const x = p[0] - o[0], z = p[2] - o[2]; return [o[0] + x * c + z * s, p[1], o[2] - x * s + z * c]; }), idx, crisp }; };
export const leaned = ({ pts, idx, crisp }, deg, o = [0, 0, 0]) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return { pts: pts.map((p) => { const x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * c - y * s, o[1] + x * s + y * c, p[2]]; }), idx, crisp }; };
/** The same on both sides. */
export const both = (...shapes) => shapes.flatMap((x) => [x, flip(x)]);
export const twice = (make) => [make(1), make(-1)];

// --- places ------------------------------------------------------------------------------------------------------------------------
const CHIN = -8.5;      // a head that is blown up stays where it is at this height
/** Things made for a real head, made to fit one `size` times as large. `up`: how much higher they sit there (hats, above big eyes). */
export function blowUp(b, solids, size, up = 0) {
  const { eye, k, c } = skull(b), y0 = eye + CHIN * k * CM;
  return solids.map((x) => ({ ...x, pts: x.pts.map(([x, y, z]) => [x * size, y0 + (y - y0 + up * k * CM) * size, c[2] + (z - c[2]) * size]) }));
}
/** `shapes`: a list, or what makes one from the layer it is for (costumes.js), for a head whose eyes can change (eyes.js). */
export const bigHead = (size, shapes) => (b, g) => blowUp(b, onHead(b, typeof shapes === 'function' ? shapes(g) : shapes), size);

const SPINE = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'];
/** The trunk of a body: `U`, a cm on it; `bulk(from, to)`, how far it reaches between two heights: half its width, front and back; `put`, shapes in its terms on given
 *  bones; `bend`, the same for what bends along with the spine, every point following the bones at its own height. `ends`: { chest: up to
 *  where it goes with the chest alone, head: from where with the head alone }, for a suit with a face in it; { chest, head: null } for what stays on the shoulders. `free: true` in `more`: it hangs on the bones only, not on the skin under it. */
export function trunk(b) {
  const hips = b.head.pelvis.y, U = (b.head.upperarm_l.y - hips) / TRUNK, arm = b.names.map((n) => /^(upperarm|lowerarm|hand|clavicle)_/.test(n)), levels = SPINE.map((n) => [n, (b.head[n].y - hips) / U]);
  const bulk = (from, to) => { const out = { half: 0, front: -99, back: -99 }; for (let v = 0; v < b.count; v++) { const y = (b.pos[v * 3 + 1] - hips) / U; if (y < from || y > to || arm[b.main[v]]) continue; out.half = Math.max(out.half, b.pos[v * 3] / U); out.front = Math.max(out.front, b.pos[v * 3 + 2] / U); out.back = Math.max(out.back, -b.pos[v * 3 + 2] / U); } return out; };
  const at = ([x, y, z]) => [x * U, hips + y * U, z * U], put = (shapes, of, more = {}) => [shapes].flat().map(({ pts, idx, crisp }, i) => ({ pts: pts.map(at), idx, crisp, w: on(b, of), s: at([0, pts[0][1], 0]), ...more, ...(more.lump ? { lump: more.lump + i } : {}) }));
  const weights = (y, { chest, head } = {}) => {
    const at = levels.map(([n, h]) => [n, n === 'head' ? head ?? h : h]); if (chest !== undefined) at.splice(4, head === null ? 2 : 0, ['spine_03', chest]);
    let i = 0; while (i < at.length - 2 && y > at[i + 1][1]) i++; const [p, q] = [at[i], at[i + 1]], t = Math.min(1, Math.max(0, (y - p[1]) / (q[1] - p[1]))); return on(b, p[0] === q[0] ? p[0] : { [p[0]]: 1 - t, [q[0]]: t });
  };
  const bend = (shapes, more = {}, ends) => put(shapes, 'pelvis', more).map((x, i) => ({ ...x, w: [shapes].flat()[i].pts.map((p) => weights(p[1], ends)) }));
  return { hips, U, bulk, at, put, bend, weights, eyes: (b.marks.eye_l.y - hips) / U };
}
/** The surface of what is worn on the trunk, in the terms of `trunk`, evened out so that a smooth piece can lie on it. `front(x, y, out)`: the point that far off it in front; `round(deg, y, out)`: the same
 *  in a direction from the spine (0 in front, 90 the figure's left), the arms left out; `carried(p)`: the bones the skin near that point hangs on, so a piece goes along with the cloth when that bends. */
export function surface(b, T, cast) {
  const known = new Map(), keep = (key, make) => { if (!known.has(key)) known.set(key, make()); return known.get(key); }, arm = b.names.map((n) => /^(upperarm|lowerarm|hand|clavicle)_/.test(n)), STEP = 3;
  /** Between points of a grid STEP apart: a smooth surface near all of them. */
  const between = (name, u, v, at) => {
    const i = Math.floor(u / STEP), j = Math.floor(v / STEP), part = (t) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6], [a, c] = [part(u / STEP - i), part(v / STEP - j)];
    let sum = 0, of = 0; for (let p = 0; p < 4; p++) for (let q = 0; q < 4; q++) { const x = keep(`${name} ${i + p - 1} ${j + q - 1}`, () => at((i + p - 1) * STEP, (j + q - 1) * STEP)); if (x === null) continue; sum += x * a[p] * c[q]; of += a[p] * c[q]; } return of ? sum / of : 0;
  };
  const far = (o, d) => { const p = cast([o[0] * T.U, T.hips + o[1] * T.U, o[2] * T.U], d); return p && p.map((x, i) => (x - (i === 1 ? T.hips : 0)) / T.U); };
  const front = (x, y, out = 0) => [x, y, between('front', x, y, (u, v) => { const p = far([u, v, 100], [0, 0, -1]); return p && p[2] > 0 ? p[2] : null; }) + out];
  const middle = (y) => keep(`middle ${Math.round(y)}`, () => { const { half, front, back } = T.bulk(y - 2, y + 2); return [half, (front - back) / 2]; });
  const round = (deg, y, out = 0) => {
    const r = between('round', deg / 4, y, (u, v) => { const [half, z] = middle(v), a = u * 4 * RAD, d = [Math.sin(a), 0, Math.cos(a)], most = Math.abs(d[0]) > 0.5 ? half / Math.abs(d[0]) + 1 : Infinity;
      let r = null; for (let from = 0, n = 0; n < 6; n++) { const p = far([d[0] * from, v, z + d[2] * from], d); if (!p) break; const l = Math.hypot(p[0], p[2] - z); if (l > most) { r ??= most; break; } r = l; from = l + 0.05; }      // the last of all it goes through: between the legs the first is the inside of a thigh
      return r;
    }) + out;
    const a = deg * RAD, m = Math.floor(y / 4) * 4, t = y / 4 - Math.floor(y / 4); return [Math.sin(a) * r, y, lerp(middle(m)[1], middle(m + 4)[1], t) + Math.cos(a) * r];
  };
  const carried = (p) => {
    const at = T.at(p), w = new Array(b.skinNames.length).fill(0), R = 2 * (4 * T.U) ** 2; let sum = 0;
    for (let v = 0; v < b.count; v++) { if (arm[b.main[v]]) continue; const d = (b.pos[v * 3] - at[0]) ** 2 + (b.pos[v * 3 + 1] - at[1]) ** 2 + (b.pos[v * 3 + 2] - at[2]) ** 2; if (d > 9 * R) continue; const k = Math.exp(-d / R); for (let i = v * 4; i < v * 4 + 4; i++) w[b.si[i]] += b.sw[i] * k; sum += k; }
    return sum ? w.map((x) => x / sum) : T.weights(p[1]);
  };
  return { front, round, carried };
}
const YIELD = 0.8;
/** The pale belly of a plush suit: an oval piece sewn on in front, over what is worn there. A hand on it pushes all of it in (it is one piece,
 *  with a `lump` of its own), so that is no more than YIELD, less than it stands out: further, and it would be gone inside the suit. */
export const plushBelly = (b, g, { cast }) => {
  const T = trunk(b), S = surface(b, T, cast), line = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * 2 * Math.PI, y = Math.sin(a); return [Math.cos(a) * 12.4 * (1 - 0.16 * y), 16 + y * 17]; });
  const shape = patch(S.front, line, [0, 15], [[1, 0.3], [0.975, 1.2], [0.92, 1.7], [0.78, 1.9], [0.55, 2], [0.3, 2], [0.08, 2]]);
  return T.put([shape], 'spine_01', { lump: FOAM + 8, least: 0 }).map((x) => ({ ...x, w: shape.pts.map(S.carried), s: shape.pts.map(([x, y, z]) => T.at([x, y, z - YIELD])) }));
};
/** Shapes on both feet, [past the toes, up, to the outer side] in cm: `make(side)` gives them. The part has to be called `paws`: then its toes bend against the floor (curlToes in gear-clown.js). */
export const onFeet = (make) => (b) => ['l', 'r'].flatMap((s) => {
  const F = feet(b)[s], mid = F.sides(lerp(F.u0, F.u1, 0.75)).reduce((p, q) => p + q) / 2, size = (F.u1 - F.u0) / (27.4 * CM), to = ([u, y, v]) => F.to(F.u1 + u * CM * size, Math.max(0, y) * CM * size, mid + v * CM * size);
  return make(s === 'l' ? 1 : -1).map(({ pts, idx, crisp }) => { const at = pts.map(to); let v = 0; for (let i = 0; i < idx.length; i += 3) { const [p, q, r] = [at[idx[i]], at[idx[i + 1]], at[idx[i + 2]]]; v += p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0]); } return { pts: at, idx: v < 0 ? idx.toReversed() : idx, crisp, w: on(b, 'foot_' + s), s: F.to(F.u1, 3 * CM, mid) }; });
});
/** The front of a big foot: [past the toes, half its width, height] from the instep on. */
export const pad = (rows) => loft(rows.map(([u, r, h]) => [[-0.8, 0], [0.8, 0], [1, 0.35], [0.88, 0.74], [0.4, 1], [-0.4, 1], [-0.88, 0.74], [-1, 0.35]].map(([x, y]) => [u, y * h, x * r])));
/** A round toe: where it is to the side, how far forward, and its three half widths (long, high, wide). */
export const toe = (v, u, [l, h, w] = [5.4, 5, 4.2]) => egg([u, h * 0.92, v], [l, h, w], 8);
/** A ring round both wrists, over the end of a sleeve: `r` how far it stands out, `at` how far up the arm. */
export const bands = (rows, at = 1.5, lump = FOAM + 24) => (b) => ['l', 'r'].map((s, i) => {
  const w = b.head['hand_' + s], e = b.head['lowerarm_' + s], d = w.clone().sub(e).normalize(), U = CM, o = w.clone().addScaledVector(d, -at * U).toArray();
  return { ...drum(o, d.toArray(), 10, rows.map(([t, r]) => [t * U, r * U])), w: on(b, 'lowerarm_' + s), s: o, lump: lump + i };
});
/** Balls on a joint of both arms or legs, half on either bone. */
export const joints = (upper, lower, r, share = 0.5) => (b) => ['l', 'r'].map((s) => { const p = b.head[lower + s].toArray(); return { ...egg(p, [r * CM, r * CM, r * CM], 8), w: on(b, { [upper + s]: 1 - share, [lower + s]: share }), s: p }; });
export { crisp, drum, flip, loft, onHead, round };
