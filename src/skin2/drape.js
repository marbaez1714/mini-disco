// How the skirt hangs in a pose. Standing and walking, it simply goes along with the hips and thighs. When the thighs part or lift,
// that would stretch it flat between them, so there it is laid like cloth instead: it starts as it hangs on the standing figure, the
// legs move into the pose underneath it, and it slides over thighs, shins and floor and falls between them, never longer than it was
// cut. Always the same steps from the same start, so the screen, the export and the tests get the same folds.
import * as THREE from 'three';

const CM = 96.57 / 180;
const MOVE = 30, REST = 20, THERE = 0.75 * MOVE;      // steps in which the legs move (there at THERE, then the floor comes up), and in which the cloth comes to rest
const PASSES = 8;                                     // times lengths and contacts are put right in each step
const GIVE = 1.03;                                    // how far it stretches
const STIFF = { up: 0.15, round: 0.2, slant: 0.05, bend: [0.08, 0.03] };      // how much it holds against being pushed together
const GRIP = 0.6, SLIP = 0.1;                         // how firmly it goes along with a leg it lies on, and how much of its fall is left there
const THICK = 4.8 * CM;                               // of the cloth itself: 0.85 mm on a 32 mm figure
const REACH = 15 * CM;                                // more than the cloth ever moves in one step
const SAG = [0.3 * CM, 2 * CM];                        // cloth that comes this far below its hem gets a lining instead of a solid underside: none of it, all of it
const ROOM = 2 * CM;                                  // from the middle of a limb's skin to the cloth
const LEGS = 1.6 * CM;                                // more of it for trouser legs under a coat
// Two kinds of pose, [snug, loose]: a lifted leg keeps the skirt round it, with the thighs out to the sides or the hips tipped over it needs
// width to fall between them. How far it drops in a step, how much wider it may get, what pulls the sides along with their thigh.
const FALL = [1.6 * CM, 3 * CM], WIDER = [0.2, 1.7], SIDES = [0.05, 0.12];

const lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
/** The length of [a, b, c]: to the last bit what Math.hypot gives in V8 (the largest taken out, rounding made up for), in half the time. */
const long = (a, b, c) => { a = Math.abs(a); b = Math.abs(b); c = Math.abs(c); const m = Math.max(a, b, c); if (m === 0) return 0; const x = a / m, y = b / m, z = c / m, s = x * x, t = y * y, u = s + t; return Math.sqrt(u + (z * z - (u - s - t))) * m; }, size = (v) => long(v[0], v[1], v[2]);
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], unit = (v) => { const l = size(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
const arr = (v) => [v.x, v.y, v.z], of = (P, v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], leftness = (x) => smooth(-8 * CM, 8 * CM, x);
/** A point moved by a matrix. */
const go = ({ elements: e }, p) => [e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]];

/** The skirt is hung as a coarse net (`rows` of points, each row once round, the first one the edge it hangs from) and drawn as one twice as fine, laid smoothly through the same points:
 *  one row in between every two, and one point in between every two of a row. Returns its rows without the edge: of the coarse net are every second row and point. */
export function finer(rows) {
  const N = rows[0].length, K = rows.length - 1, put = (...l) => l[0][1].map((_, c) => l.reduce((t, [w, p]) => t + w * p[c], 0)), out = [];
  const half = (k, i) => (k === 0 ? put([3 / 8, rows[0][i]], [6 / 8, rows[1][i]], [-1 / 8, rows[2][i]]) : k === K - 1 ? put([3 / 8, rows[K][i]], [6 / 8, rows[K - 1][i]], [-1 / 8, rows[K - 2][i]]) : put([9 / 16, rows[k][i]], [9 / 16, rows[k + 1][i]], [-1 / 16, rows[k - 1][i]], [-1 / 16, rows[k + 2][i]]));
  for (let k = 0; k < K; k++) out.push(rows[0].map((_, i) => half(k, i)), rows[k + 1]);
  return out.map((row) => row.flatMap((p, i) => [p, put([9 / 16, p], [9 / 16, row[(i + 1) % N]], [-1 / 16, row[(i + N - 1) % N]], [-1 / 16, row[(i + 2) % N]])]));
}
/** The points of the coarse net among those of the fine one. */
const net = (grid) => grid.filter((_, k) => k % 2).map((row) => row.filter((_, i) => i % 2 === 0));

/** The body the cloth can lie on: capsules round belly, thighs, shins and hips, { bone, A, B, r0, r1 } at rest. */
const sizes = new WeakMap();
function limbs(b) {
  if (sizes.has(b)) return sizes.get(b);
  const H = b.head, out = [], own = (v, k) => [0, 1, 2, 3].reduce((t, j) => t + (b.si[v * 4 + j] === k ? b.sw[v * 4 + j] : 0), 0);
  for (const s of 'lr') for (const [n, to] of [['thigh_', 'calf_'], ['calf_', 'foot_']]) {
    // round the middle of the flesh at either end, not round the bone
    const A = arr(H[n + s]), B = arr(H[to + s]), ab = sub(B, A), l2 = dot(ab, ab), k = b.skinNames.indexOf(n + s), upper = [], lower = [];
    for (let v = 0; v < b.count; v++) {
      if (own(v, k) < 0.6) continue;
      const ap = sub(of(b.pos, v), A), t = dot(ap, ab) / l2; if (t > 0.1 && t < 1) (t < 0.55 ? upper : lower).push(ap.map((x, i) => x - t * ab[i]));
    }
    const [a, z] = [upper, lower].map((l) => { const mid = [0, 1, 2].map((c) => (Math.min(...l.map((p) => p[c])) + Math.max(...l.map((p) => p[c]))) / 2); return { mid, r: l.reduce((s, p) => s + size(sub(p, mid)), 0) / l.length + ROOM }; });
    out.push({ bone: n + s, late: n === 'calf_', A: A.map((x, c) => x + a.mid[c]), B: B.map((x, c) => x + z.mid[c]), r0: a.r, r1: z.r });
  }
  const y = H.thigh_l.y, x = H.thigh_l.x; let lo = Infinity, hi = -Infinity; for (let v = 0; v < b.count; v++) { const p = of(b.pos, v); if (Math.abs(p[1] - y + 4 * CM) < 6 * CM && Math.abs(p[0]) < 14 * CM) { lo = Math.min(lo, p[2]); hi = Math.max(hi, p[2]); } }
  const z = (lo + hi) / 2, r = (hi - lo) / 2 + 0.5 * ROOM; out.push({ bone: 'pelvis', A: [x * 0.7, y, z], B: [-x * 0.7, y, z], r0: r, r1: r });
  // the belly leans with the chest; the legs come last, so where the two meet the cloth lies on the leg
  for (const s of [1, -1]) out.unshift({ bone: 'pelvis', end: 'spine_03', A: [s * x * 0.6, y, z], B: [s * x * 0.6, H.spine_03.y, z], r0: r, r1: r * 0.8 });
  sizes.set(b, out); return out;
}

/** The same with legs that end early (limbs.js): what is gone does not hold the cloth up. */
function stubs(all, lost) {
  return all.map((c) => {
    const cut = lost[`leg_${c.bone.slice(-1)}`], upper = c.bone.startsWith('thigh_'); if (!cut || c.bone === 'pelvis' || (upper && cut.level === 'half')) return c;
    const own = all.find((x) => x.bone === cut.bone), a = sub(own.B, own.A), t = Math.min(1, Math.max(0, dot(sub(cut.o, own.A), a) / dot(a, a))), B = mix(own.A, own.B, t), r1 = lerp(own.r0, own.r1, t); return c === own ? { ...c, B, r1 } : { ...c, bone: cut.bone, A: B, B, r0: r1, r1 };
  });
}

/** All that does not depend on the pose: resting points (row 0 is the edge they hang from), what holds them together, and what they are near. */
const cut = new WeakMap();
function pattern(b, d) {
  if (cut.has(d)) return cut.get(d);
  const { inner, rim, z0 } = d.drape, grid = net(d.drape.grid), K = grid.length, N = grid[0].length, at = (v) => of(d.pos, v), turn = (p) => Math.atan2(p[0], p[2] - z0);
  const hang = grid[0].map((v) => {
    const a = turn(at(v)); let best = Infinity, out;
    rim.forEach((u, i) => { const w = rim[(i + 1) % rim.length]; for (let t = 0; t <= 1; t += 0.125) { const g = turn(mix(at(u), at(w), t)) - a, far = Math.abs(Math.atan2(Math.sin(g), Math.cos(g))); if (far < best) { best = far; out = [u, w, t]; } } });
    return out;
  });
  const R = [hang.map(([u, w, t]) => mix(at(u), at(w), t)), ...grid.map((row) => row.map(at))].flat(), ties = [];
  const tie = (a, c, soft, wide = 0) => { if (a >= N || c >= N) ties.push([a, c, size(sub(R[a], R[c])), soft, wide]); };
  for (let k = 0; k <= K; k++) for (let i = 0; i < N; i++) {
    const v = k * N + i, w = k * N + (i + 1) % N; if (k) { tie(v, w, STIFF.round, k / K); tie(v, k * N + (i + 2) % N, STIFF.bend, k / K); }
    if (k < K) { tie(v, v + N, STIFF.up); tie(v, w + N, STIFF.slant, 0.5); } if (k + 2 <= K) tie(v, v + 2 * N, STIFF.bend); if (k < K) tie(w, v + N, STIFF.slant, 0.5);
  }
  // besides its points, the middles of its facets' sides are kept out of the body too
  const spots = [], cells = []; for (let k = 1; k <= K; k++) for (let i = 0; i < N; i++) { const v = k * N + i, w = k * N + (i + 1) % N; spots.push([v, v], [v, w]); if (k > 1) spots.push([v, v - N]); cells.push([v - N, w - N, v], [w - N, w, v]); }
  const top = d.pos[rim[0] * 3 + 1], hem = at(grid[K - 1][0])[1];
  const hip = R.map((p) => 0.4 * (1 - Math.min(1, Math.max(0, (top - p[1]) / (top - hem)))) ** 2), left = R.map((p) => leftness(p[0])), side = R.map((p) => smooth(5 * CM, 17 * CM, Math.abs(p[0])));
  // front and back never change places: pairs [front, back, least distance, how much it belongs to the middle, how far in front it stays there]
  const pairs = []; for (let k = 1; k <= K; k++) for (let i = 0; i < N; i++) { const v = k * N + i, w = k * N + (N / 2 - i + N) % N, far = R[v][2] - R[w][2]; if (far > 0) pairs.push([v, w, Math.min(far, 5 * CM), 1 - smooth(6 * CM, 16 * CM, Math.abs(R[v][0])), z0 + Math.min(R[v][2] - z0, 12 * CM)]); }
  const away = R.slice(0, N).map((p) => { const x = p[0], z = p[2] - z0, l = Math.hypot(x, z); return [x / l, z / l]; });
  // the edge and the cloth just above it, where someone sits
  const seat = [...rim]; for (let v = 0; v < d.count; v++) { const p = at(v); if (d.cloth[v] && !d.lump[v] && !rim.includes(v) && Math.abs(p[0]) < 15 * CM && p[2] < z0 - 4 * CM && p[1] > top - 4 * CM && p[1] < top + 12 * CM) seat.push(v); }
  // the skin of the thighs: its points, and three on each side between them; from `low` on, that of their narrowed tops
  const thigh = (v) => /^(thigh|pelvis)/.test(b.names[d.main[v]]) && at(v)[1] < top + 2 * CM, skin = new Map(); for (let t = 0; t < d.idx.length; t += 3) if (!d.parts[t / 3] || d.drape.under?.includes(d.parts[t / 3])) for (let i = 0; i < 3; i++) { const v = d.idx[t + i], w = d.idx[t + (i + 1) % 3]; if (thigh(v) && thigh(w)) { skin.set(`${v}`, [v, w, 0]); for (const t of [0.25, 0.5, 0.75]) skin.set(`${Math.min(v, w)} ${Math.max(v, w)} ${v < w ? t : 1 - t}`, [v, w, t]); } }
  const tops = ([v, w]) => +(((d.cloth[v] || d.cloth[w]) && !d.drape.under?.length) || !/^thigh/.test(b.names[d.main[v]]) || !/^thigh/.test(b.names[d.main[w]])), list = [...skin.values()].sort((p, q) => tops(p) - tops(q)), low = list.filter((p) => !tops(p)).length;
  // for the loops that run most the same goes into flat lists, points by where their x is. Ties in runs from the same point: where each run ends, and that point
  const col = (l, k, by) => (by ? Uint16Array.from(l, (x) => x[k] * by) : Float64Array.from(l, (x) => x[k])), runs = ties.flatMap(([a], i) => (a === ties[i + 1]?.[0] ? [] : [[a, i + 1]]));
  const T = { a: col(runs, 0, 3), end: col(runs, 1, 1), c: col(ties, 1, 3) }, S = { a: col(spots, 0, 3), c: col(spots, 1, 3) }, O = { a: col(pairs, 0, 3), c: col(pairs, 1, 3), least: col(pairs, 2), mid: col(pairs, 3), z: col(pairs, 4) };
  const flesh = { a: Int32Array.from(list, (p) => p[0] * 3), c: Int32Array.from(list, (p) => p[1] * 3), t: col(list, 2), side: Uint8Array.from(list, ([v]) => (at(v)[0] > 0 ? 0 : 1)) };
  // the points of the posed mesh and the bones that make a difference to how it hangs
  const uses = Int32Array.from(new Set([...list.flatMap(([v, w]) => [v, w]), ...seat, ...grid.flat(), ...inner.flat(), d.drape.low]), (v) => v * 3), bones = [...new Set(['pelvis', 'thigh_l', 'calf_l', 'thigh_r', 'calf_r', ...seat.flatMap((v) => [0, 1, 2, 3].filter((j) => d.sw[v * 4 + j]).map((j) => b.skinNames[d.si[v * 4 + j]]))])];
  const m = { K, N, hang, R, flat: Float64Array.from(R.flat()), flesh, low, ties, T, S, O, cells, away, out: Float64Array.from(away.flatMap(([x, z]) => [x, 0, z])), hip, left, side, seat, uses, bones, last: null }; cut.set(d, m); return m;
}

/**
 * Places the skirt's points for this pose: returns a function that fills `sink` and `press` of the dressed mesh `d` (these points follow
 * the pelvis, and are moved from there). `out`: the posed mesh with nothing pressed; `carry(bone, point)`: where a bone takes a resting point.
 * `d.drape`: { grid: rows of points from the top down, each row once round (see finer), inner: the same for its second layer, low: the point where that
 * closes, rim: the edge above, z0: the middle from front to back }.
 */
export function hangSkirt(b, d, out, carry) {
  const { grid, inner, low, z0 } = d.drape, cloth = pattern(b, d), { N, hang, R, hip, left, seat, flesh, uses, bones, last: before } = cloth, H = b.head, V = (p) => new THREE.Vector3(...p), rest = (v) => of(d.pos, v), limb = d.lost ? stubs(limbs(b), d.lost) : limbs(b);
  const frames = {}, frame = (n) => frames[n]; for (const n of bones) { const o = carry(n, V([0, 0, 0])); frames[n] = new THREE.Matrix4().makeBasis(...[[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((p) => carry(n, V(p)).sub(o))).setPosition(o); }
  // while an arm is moved nothing changes here: it hangs as it did
  const ends = limb.map(({ end, B }) => end && arr(carry(end, V(B)))), key = [...bones.flatMap((n) => frames[n].elements), ...ends.flat()], same = (l) => { for (let i = 0; i < uses.length; i++) for (let v = uses[i], c = 0; c < 3; c++) if (out[v + c] !== l[i * 3 + c]) return false; return true; };
  if (before && key.every((x, i) => x === before.key[i]) && same(before.at)) return before.put;
  // everything happens in the frame of the hips, where they stay as they are at rest
  const P = frame('pelvis'), home = P.clone().invert(), turn = (n, from) => new THREE.Quaternion().setFromRotationMatrix(from.clone().invert().multiply(frame(n)));
  const bend = {}; for (const s of 'lr') { bend['thigh_' + s] = turn('thigh_' + s, P); bend['calf_' + s] = turn('calf_' + s, frame('thigh_' + s)); }
  const joint = (n, t) => { const J = H[n]; return new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().slerp(bend[n], t)).setPosition(J).multiply(new THREE.Matrix4().makeTranslation(-J.x, -J.y, -J.z)); };
  /** The legs, that far from standing (0) into the pose (1). */
  const legs = (t) => { const F = { pelvis: new THREE.Matrix4() }; for (const s of 'lr') { F['thigh_' + s] = joint('thigh_' + s, t); F['calf_' + s] = F['thigh_' + s].clone().multiply(joint('calf_' + s, t)); } return F; };
  const along = (F, p, h, l) => { const x = go(F.thigh_l, p), y = go(F.thigh_r, p); return p.map((v, i) => h * v + (1 - h) * (l * x[i] + (1 - l) * y[i])); };
  const last = legs(1), split = (v) => { const p = rest(v); return along(last, p, 0, leftness(p[0])); };
  let X = R.map((p, i) => along(last, p, hip[i], left[i])), I = inner.map((row) => row.map(split)), C = split(low);

  const e = P.elements, up = [e[1], e[5], e[9]], ground = -e[13], [l, r] = ['l', 'r'].map((s) => unit(sub(go(last['thigh_' + s], arr(H['calf_' + s])), arr(H['thigh_' + s]))));
  const deg = (x) => Math.acos(Math.max(-1, Math.min(1, x))) * 180 / Math.PI;
  // how much it is laid like cloth: from the angle between the thighs, or how high one is lifted. Walking has none of it
  const much = Math.max(smooth(22, 42, deg(dot(l, r))), smooth(55, 85, Math.max(deg(-l[1]), deg(-r[1]))));
  // how far the thighs go out to the sides: 0 in a kick, 1 in the splits
  const astride = smooth(1, 1.6, l[0] - r[0]), loose = Math.max(astride, smooth(0.77, 0.6, up[1]) * smooth(-0.7, -0.1, up[1]));

  // At the back the edge it hangs from and the cloth just above stay with the hips: sitting, the thighs would take it along under the seat.
  const raised = (v) => 0.7 * smooth(-0.9, -0.4, v[1]) * smooth(-0.3, 0, v[2]) * smooth(0.8, 0.97, up[1]) * much, edge = new Map(), held = [];
  seat.forEach((v) => {
    const p = rest(v), h = smooth(0, -8 * CM, p[2] - z0) * lerp(raised(r), raised(l), leftness(p[0])), q = go(home, of(out, v)), to = mix(q, p, h); edge.set(v, to); if (!h) return;
    const turns = new Float64Array(16); for (let j = 0; j < 4; j++) { const w = d.sw[v * 4 + j]; if (w) frame(b.skinNames[d.si[v * 4 + j]]).elements.forEach((x, c) => { if (c < 12) turns[c] += x * w; }); } turns[15] = 1;
    held.push([v, go(new THREE.Matrix4().fromArray(turns).invert(), sub(go(P, to), go(P, q)))]);
  });

  const top = hang.map(([u, w, t]) => mix(edge.get(u), edge.get(w), t)), legSkin = taken(flesh, out, home.elements);
  // which way is out of its thigh, for any of these: the cloth is only ever lifted that way
  const thighs = ['l', 'r'].map((s) => [go(last['thigh_' + s], arr(H['thigh_' + s])), s === 'l' ? l : r]), outward = (i) => { const [A, d] = thighs[flesh.side[i]], q = sub(of(legSkin, i), A), h = dot(q, d); return unit(sub(q, d.map((x) => x * h))); }, skin = sorted(legSkin), all = flesh.t.length;
  if (much > 0) {
    const more = d.drape.under?.length ? LEGS : 0, caps = limb.map((c) => (more ? { ...c, r0: c.r0 + more, r1: c.r1 + more } : c)), Y = lay(cloth, { much, astride, loose, up, ground, z0, legs, caps, ends: ends.map((p) => p && go(home, p)), edge: top });
    // a thigh folded up against the chest leaves no room to fall, and hips tipped over it (a hero landing) would let the cloth slide off it: then it goes along with both thighs
    const folded = 0.85 * smooth(0.72, 0.84, Math.max(l[1], r[1])); if (folded) for (let v = N; v < Y.length; v++) Y[v] = mix(Y[v], X[v], folded);
    const away = unfold(cloth, Y, astride); cover(cloth, Y, skin, folded || up[1] < 0.3 ? all : cloth.low, outward);      // upright, lifting it over the tops as well would open it in front
    const { rows, mid } = line(cloth, Y, away, { up, ground, places: [-6, -2, 2, 6, 10, 14].flatMap((y) => [-5, 0, 5].flatMap((z) => [0, -5, 5].map((x) => [x * CM, H.thigh_l.y - y * CM, z0 + z * CM]))) });
    I = I.map((row, k) => row.map((p, i) => mix(p, rows[k][i], much))); C = mix(C, mid, much); X = X.map((p, i) => mix(p, Y[i], much));
  }
  if (much < 1) {
    // bending at the hips, the edge can come out further over the cloth below it than standing: all of that side moves out from under it
    for (let i = 0; i < N; i++) { const [x, z] = cloth.away[i], out = (p, q) => (p[0] - q[0]) * x + (p[2] - q[2]) * z, by = Math.min(0.3 * CM, out(R[N + i], R[i]) - 1.5 * CM) - out(X[N + i], top[i]); if (by > 0) for (let v = N + i, k = 1; v < X.length; v += N, k -= 0.3) { X[v][0] += x * by * k; X[v][2] += z * by * k; } }
    cover(cloth, X, skin, all, outward);
  }
  const place = (v, p) => [v, sub(p, go(home, of(out, v)))], by = [...held, ...finer(Array.from({ length: X.length / N }, (_, k) => X.slice(k * N, (k + 1) * N))).flatMap((row, k) => row.map((p, i) => place(grid[k][i], p))), ...inner.flatMap((row, k) => row.map((v, i) => place(v, I[k][i]))), place(low, C)];
  const at = new Float32Array(uses.length * 3); for (let i = 0; i < uses.length; i++) for (let v = uses[i], c = 0; c < 3; c++) at[i * 3 + c] = out[v + c];
  const put = () => { for (const [v, p] of by) { d.sink.set(p, v * 3); d.press[v] = 1; } }; cloth.last = { key, at, put };
  return put;
}

/** Points on the sides of the posed mesh's facets, `t` of the way from a to c, moved by a matrix. */
function taken({ a, c, t }, P, E) {
  const to = new Float64Array(t.length * 3);
  for (let i = 0, o = 0; i < t.length; i++, o += 3) {
    const v = a[i], w = c[i], f = t[i], x = P[v] + (P[w] - P[v]) * f, y = P[v + 1] + (P[w + 1] - P[v + 1]) * f, z = P[v + 2] + (P[w + 2] - P[v + 2]) * f;
    to[o] = E[0] * x + E[4] * y + E[8] * z + E[12]; to[o + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; to[o + 2] = E[2] * x + E[6] * y + E[10] * z + E[14];
  }
  return to;
}

/** Above the hem of its hip part the cloth stays outside the edge it hangs from (not with the legs far apart: there it may fold in). `X`: 3 numbers a point. */
function clear({ N, out: way }, X, astride) {
  const out = lerp(1.5, -99, astride) * CM;
  for (let q = 0, p = N * 3; q < N * 3; q += 3, p += 3) { const x = way[q], z = way[q + 2], by = out - (X[p] - X[q]) * x - (X[p + 2] - X[q + 2]) * z; if (by > 0) { X[p] += x * by; X[p + 2] += z * by; } }
}

const SHARE = Float64Array.from({ length: 32 }, (_, n) => 1.6 / n);
/** Ties pull points together or apart, all at once: half of it at either end, or all of it below the edge, which stays. `now`: what a tie goes by in this step, 5 numbers
 *  each; `D`: how far each point is pulled, and `C` by how many. */
function pull({ T: { a, end, c } }, now, X, D, C, first) {
  D.fill(0); C.fill(0);
  for (let r = 0, i = 0, k = 0; r < a.length; r++) {
    const p = a[r], i1 = end[r], half = p < first ? 1 : 0.5, px = X[p], py = X[p + 1], pz = X[p + 2]; let dx = D[p], dy = D[p + 1], dz = D[p + 2], n = C[p];
    for (; i < i1; i++, k += 5) {
      const q = c[i], x = X[q] - px, y = X[q + 1] - py, z = X[q + 2] - pz, l2 = x * x + y * y + z * z; if (l2 >= now[k] && l2 <= now[k + 1]) continue;
      const l = Math.sqrt(l2) || 1e-6, f = (l2 > now[k] && l > now[k + 2] ? l - now[k + 2] : (l - now[k + 3]) * now[k + 4]) / l * half, fx = x * f, fy = y * f, fz = z * f;
      dx += fx; dy += fy; dz += fz; n++; D[q] -= fx; D[q + 1] -= fy; D[q + 2] -= fz; C[q]++;
    }
    D[p] = dx; D[p + 1] = dy; D[p + 2] = dz; C[p] = n;
  }
  for (let o = first; o < X.length; o += 3) { const n = C[o]; if (n) { const f = SHARE[n]; X[o] += D[o] * f; X[o + 1] += D[o + 1] * f; X[o + 2] += D[o + 2] * f; } }
}
/** Front and back stay apart: `ahead` is the way to the front for every point, `belt` how much this counts for the middle now (0 to 1), `row` the numbers in a row. */
function spread({ O: { a, c, least, mid, z: front } }, X, ahead, belt, row) {
  for (let i = 0; i < a.length; i++) {
    const p = a[i], q = c[i], fx = ahead[p], fy = ahead[p + 1], fz = ahead[p + 2], apart = (least[i] - (X[p] - X[q]) * fx - (X[p + 1] - X[q + 1]) * fy - (X[p + 2] - X[q + 2]) * fz) / 2;
    if (apart > 0) { X[p] += fx * apart; X[p + 1] += fy * apart; X[p + 2] += fz * apart; X[q] -= fx * apart; X[q + 1] -= fy * apart; X[q + 2] -= fz * apart; }
    // with the legs far apart the front stays in front of the hips, and on the floor both hems lie outwards
    const m = belt * mid[i]; if (m > 0) { const z = Math.max(X[p - row + 2], front[i]), y = X[q - row + 2]; if (X[p + 2] < z) X[p + 2] += (z - X[p + 2]) * m; if (X[q + 2] > y) X[q + 2] += (y - X[q + 2]) * m; }
  }
}
const NEAR = 8, SAFE = 1e-6, CLOSE = 0.1 * CM, square = (x) => (x > SAFE ? (x - SAFE) * (x - SAFE) : 0);
/** Which limbs a spot can reach in this step (shins only once they are `there`: on the way they would sweep it along): `near`, NEAR for each spot, `count` of them. While the limbs
 *  stay where they are (`still`) this is worked out again only for a spot that has moved so far that it could change: `from` has where it was, and that distance squared.
 *  `seen` is the same for touching them: only once a spot has moved that far can it touch any but the ones it is close to, which have a bit in `close`. */
function reach({ S: { a, c } }, X, cap, far, late, { near, count, from, seen, close }, still, there) {
  for (let i = 0, n = 0; i < a.length; i++, n += 4) {
    const p = a[i], q = c[i], mx = (X[p] + X[q]) / 2, my = (X[p + 1] + X[q + 1]) / 2, mz = (X[p + 2] + X[q + 2]) / 2;
    if (still) { const x = mx - from[n], y = my - from[n + 1], z = mz - from[n + 2]; if (x * x + y * y + z * z < from[n + 3]) continue; }
    let j = 0, bits = 0, same = Infinity, room = Infinity;
    for (let k = 0, o = 0; k < far.length; k++, o += 10) {
      if (!there && late[k]) continue;
      const bx = cap[o + 3], by = cap[o + 4], bz = cap[o + 5], x = mx - cap[o], y = my - cap[o + 1], z = mz - cap[o + 2]; let s = (x * bx + y * by + z * bz) / cap[o + 6]; s = s < 0 ? 0 : s > 1 ? 1 : s;
      const dx = x - s * bx, dy = y - s * by, dz = z - s * bz, l2 = dx * dx + dy * dy + dz * dz, l = Math.sqrt(l2), g = Math.abs(l - far[k]); if (g < same) same = g;
      if (l2 < far[k] * far[k]) { const g = (l - cap[o + 7] - (cap[o + 8] - cap[o + 7]) * s) * cap[o + 9]; if (g < CLOSE) bits |= 1 << j; else if (g < room) room = g; near[i * NEAR + j++] = o; }
    }
    count[i] = j; close[i] = bits; seen[n] = from[n] = mx; seen[n + 1] = from[n + 1] = my; seen[n + 2] = from[n + 2] = mz; seen[n + 3] = square(room); from[n + 3] = there ? square(same) : 0;
  }
}
/** Spots move out of the limbs they touch, one limb after the other, and off the floor. */
function touch({ S: { a, c } }, X, cap, { near, count, seen, close }, on, floor, ux, uy, uz) {
  for (let i = 0, n = 0; i < a.length; i++, n += 4) {
    const p = a[i], q = c[i], one = p === q; let mx = (X[p] + X[q]) / 2, my = (X[p + 1] + X[q + 1]) / 2, mz = (X[p + 2] + X[q + 2]) / 2, x = mx - seen[n], y = my - seen[n + 1], z = mz - seen[n + 2], all = x * x + y * y + z * z >= seen[n + 3], bits = close[i];
    if (all || bits) {
      const fresh = all; let room = Infinity; if (all) bits = 0;
      for (let j = 0, k = i * NEAR; j < count[i]; j++, k++) {
        if (!all && !(bits >> j & 1)) continue;
        const o = near[k], bx = cap[o + 3], by = cap[o + 4], bz = cap[o + 5]; x = mx - cap[o]; y = my - cap[o + 1]; z = mz - cap[o + 2]; let s = (x * bx + y * by + z * bz) / cap[o + 6]; s = s < 0 ? 0 : s > 1 ? 1 : s;
        const dx = x - s * bx, dy = y - s * by, dz = z - s * bz, l2 = dx * dx + dy * dy + dz * dz, r = cap[o + 7] + (cap[o + 8] - cap[o + 7]) * s; if (l2 >= r * r) { if (fresh) { const g = (Math.sqrt(l2) - r) * cap[o + 9]; if (g < CLOSE) bits |= 1 << j; else if (g < room) room = g; } continue; }
        if (one) on[p] = o;
        const l = Math.sqrt(l2), f = r / (l || 1e-6) - 1; X[p] += dx * f; X[p + 1] += dy * f; X[p + 2] += dz * f; if (!one) { X[q] += dx * f; X[q + 1] += dy * f; X[q + 2] += dz * f; }
        mx = (X[p] + X[q]) / 2; my = (X[p + 1] + X[q + 1]) / 2; mz = (X[p + 2] + X[q + 2]) / 2;
        // out of one limb it may have got near another
        if (fresh) { bits |= 1 << j; room -= r - l; } else if (!all) { x = mx - seen[n]; y = my - seen[n + 1]; z = mz - seen[n + 2]; if (x * x + y * y + z * z >= seen[n + 3]) { all = true; seen[n + 3] = 0; } }
      }
      if (fresh) { seen[n] = mx; seen[n + 1] = my; seen[n + 2] = mz; seen[n + 3] = square(room); close[i] = bits; }
    }
    if (one) { const deep = floor - X[p] * ux - X[p + 1] * uy - X[p + 2] * uz; if (deep > 0) { X[p] += ux * deep; X[p + 1] += uy * deep; X[p + 2] += uz * deep; } }
  }
}

/** The cloth step by step (this runs thousands of times a pose: plain numbers in flat lists, nothing made anew inside). Returns its points. */
function lay(cloth, { much, astride, loose, up: up1, ground, z0, legs, caps, ends, edge }) {
  const { N, R, flat, ties, T, S, hip, left, side } = cloth, n = R.length, m = n * 3, row = N * 3, X = Float64Array.from(flat), Y = new Float64Array(m), D = new Float64Array(m), C = new Int32Array(m), on = new Int32Array(m).fill(-1);
  const nT = ties.length, now = new Float64Array(nT * 5), wide = Float64Array.from(ties, ([, , , , w]) => lerp(WIDER[0] * w, w && WIDER[1], loose) * much), nS = S.a.length, nC = caps.length, cap = new Float64Array(nC * 10), far = new Float64Array(nC), late = Uint8Array.from(caps, (c) => +!!c.late), at = { near: new Uint16Array(nS * NEAR), count: new Uint8Array(nS), from: new Float64Array(nS * 4), seen: new Float64Array(nS * 4), close: new Uint8Array(nS) };
  ties.forEach(([, , l, s], i) => { now[i * 5] = l * l; now[i * 5 + 3] = l; now[i * 5 + 4] = s.length ? lerp(...s, loose) : s; });
  const more = 0.6 * CM * (1 - loose), follow = side.map((s) => s * lerp(...SIDES, loose)), upright = smooth(-0.8, -0.2, up1[1]), ahead = new Float64Array(m), goal = new Float64Array(m), hem = edge.flat(); let was = legs(0);
  for (let step = 1; step <= MOVE + REST; step++) {
    const t = Math.min(1, step / THERE), F = t < 1 || was.done !== 1 ? legs(t) : was, up = unit(mix([0, 1, 0], up1, t)), floor = t < 1 ? -Infinity : ground - 40 * CM * (1 - smooth(THERE, MOVE, step)) + 0.5 * THICK, moves = F !== was; F.done = t;
    const pull1 = lerp(...FALL, loose) * (step > MOVE ? 1 - (step - MOVE) / REST : 1), [fx, fy, fz] = mix([0, 1, 0], up, upright).map((x) => x * pull1);      // upside down it stays up along the legs, or it would hide the figure
    for (let i = 0; i < row; i++) X[i] = lerp(flat[i], hem[i], t);
    if (moves) {
      caps.forEach(({ bone, A, B, r0, r1 }, i) => { const a = go(F[bone], A), ab = sub(ends[i] ? mix(B, ends[i], t) : go(F[bone], B), a), r = ends[i] ? 0 : more, l2 = dot(ab, ab); cap.set([...a, ...ab, l2, r0 + r, r1 + r, 1 / (1 + Math.abs(r1 - r0) / Math.sqrt(l2))], i * 10); far[i] = Math.max(r0 + r, r1 + r) + REACH; });
      const L = F.thigh_l.elements, G = F.thigh_r.elements;
      for (let v = N, o = row; v < n; v++, o += 3) {
        // what is in front: for either leg its own front, with the legs far apart that of the hips
        const l = left[v], h = hip[v], x = flat[o], y = flat[o + 1], z = flat[o + 2], ax = lerp(lerp(G[8], L[8], l), 0, astride), ay = lerp(lerp(G[9], L[9], l), 0, astride), az = lerp(lerp(G[10], L[10], l), 1, astride), a = long(ax, ay, az) || 1;
        ahead[o] = ax / a; ahead[o + 1] = ay / a; ahead[o + 2] = az / a;
        for (let c = 0; c < 3; c++) goal[o + c] = h * flat[o + c] + (1 - h) * (l * (L[c] * x + L[c + 4] * y + L[c + 8] * z + L[c + 12]) + (1 - l) * (G[c] * x + G[c + 4] * y + G[c + 8] * z + G[c + 12]));
      }
      for (let k = 0, i = 0; i < nT; i++, k += 5) { const most = now[k + 3] * (GIVE + wide[i] * t); now[k + 1] = most * most; now[k + 2] = most; }
    }
    // what lies on a leg goes along with it, and everything drops a little
    const by = moves && Object.fromEntries(['thigh_l', 'calf_l', 'thigh_r', 'calf_r'].map((k) => [k, F[k].clone().multiply(was[k].clone().invert()).elements]));
    for (let v = N, o = row; v < n; v++, o += 3) {
      let x = X[o], y = X[o + 1], z = X[o + 2]; const lies = on[o] >= 0, k = follow[v], e = by && lies && by[caps[on[o] / 10].bone];
      if (e) { const a = e[0] * x + e[4] * y + e[8] * z + e[12], b = e[1] * x + e[5] * y + e[9] * z + e[13], c = e[2] * x + e[6] * y + e[10] * z + e[14]; x = lerp(x, a, GRIP); y = lerp(y, b, GRIP); z = lerp(z, c, GRIP); }
      const fall = lies ? SLIP : 1; x -= fx * fall; y -= fy * fall; z -= fz * fall;
      if (k > 0) { x += (goal[o] - x) * k; y += (goal[o + 1] - y) * k; z += (goal[o + 2] - z) * k; }
      X[o] = x; X[o + 1] = y; X[o + 2] = z;
    }
    was = F; on.fill(-1);
    // creases ease out: towards the middle of the points around, along the hem only at the hem
    if (step > MOVE) { Y.set(X); for (let v = N; v < n; v++) { const i = v % N, k = v - i, l = (k + (i + 1) % N) * 3, r = (k + (i + N - 1) % N) * 3, o = v * 3, last = v + N >= n; for (let c = 0; c < 3; c++) X[o + c] += ((last ? (Y[l + c] + Y[r + c]) / 2 : (Y[l + c] + Y[r + c] + Y[o - row + c] + Y[o + row + c]) / 4) - Y[o + c]) * 0.25; } }
    reach(cloth, X, cap, far, late, at, !moves, t === 1);
    for (let again = 0; again < PASSES; again++) { pull(cloth, now, X, D, C, row); spread(cloth, X, ahead, astride * t, row); clear(cloth, X, astride); touch(cloth, X, cap, at, on, floor, up[0], up[1], up[2]); }
  }
  return R.map((_, v) => of(X, v));
}

/** Smooths facets that lie folded back over the ones around them, in place. Returns which way is out at every point, evened out. */
function unfold(cloth, X, astride) {
  const { N, cells } = cloth, n = X.length, around = (S, v) => { const i = v % N, k = v - i; return [S[k + (i + 1) % N], S[k + (i + N - 1) % N], S[v - N], S[v + N]]; };
  for (let round = 0; ; round++) {
    const F = cells.map(([a, c, e]) => unit(cross(sub(X[c], X[a]), sub(X[e], X[a])))), sum = X.map(() => [0, 0, 0]); cells.forEach((t, i) => { for (const v of t) for (let c = 0; c < 3; c++) sum[v][c] += F[i][c]; });
    const S = sum.map(unit), outward = S.map((f, v) => (v < N ? f : unit(around(S, v).reduce((m, g = f) => [m[0] + g[0], m[1] + g[1], m[2] + g[2]], f.map((x) => 2 * x)))));
    const fold = new Set(); if (round < 8) cells.forEach((t, i) => { if (t.some((v) => dot(F[i], outward[v]) < 0.15)) for (const v of t) if (v >= N) fold.add(v); }); if (!fold.size) return outward;
    const Y = X.map((p) => [...p]); for (const v of fold) { const near = around(Y, v); if (v + N >= n) near.length = 2; for (let c = 0; c < 3; c++) X[v][c] += (near.reduce((s, p) => s + p[c], 0) / near.length - Y[v][c]) * 0.5; }
    const flat = Float64Array.from(X.flat()); clear(cloth, flat, astride); X.forEach((_, v) => { X[v] = of(flat, v); });
  }
}

const BOX = 4 * CM;
/** Points sorted into boxes, so that only those near a facet are looked at: the points box by box (`list` has which ones, `Q` where they are), where each box starts, and how the boxes lie. */
function sorted(P) {
  const n = P.length / 3, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < n * 3; i += 3) for (let c = 0; c < 3; c++) { const x = P[i + c]; if (x < lo[c]) lo[c] = x; if (x > hi[c]) hi[c] = x; }
  const most = lo.map((x, c) => Math.floor((hi[c] - x) / BOX)), [lx, ly, lz] = lo, wide = most[0] + 1, high = most[1] + 1, start = new Int32Array(n ? wide * high * (most[2] + 1) + 1 : 1), at = new Int32Array(n), list = new Int32Array(n), Q = new Float64Array(n * 3);
  for (let i = 0, o = 0; i < n; i++, o += 3) start[at[i] = (Math.floor((P[o + 2] - lz) / BOX) * high + Math.floor((P[o + 1] - ly) / BOX)) * wide + Math.floor((P[o] - lx) / BOX)]++;
  for (let k = 0, s = 0; k < start.length; k++) start[k] = s += start[k];
  for (let i = n - 1; i >= 0; i--) { const k = --start[at[i]]; list[k] = i; Q[k * 3] = P[i * 3]; Q[k * 3 + 1] = P[i * 3 + 1]; Q[k * 3 + 2] = P[i * 3 + 2]; }
  return { Q, lo, most, wide, high, start, list };
}
/** Lifts the cloth, in place, where the skin of the thighs (its first `count` points) still comes through it: limbs are not quite capsules. `outward(i)`: the way out of the thigh there. */
function cover({ N, cells }, X, { Q, lo, most: last, wide, high, start, list }, count, outward) {
  const deep = 2 * CM, over = 0.6 * CM, box = (c, x) => Math.min(last[c], Math.max(0, Math.floor((x - lo[c]) / BOX)));
  for (let again = 0, moved = true; again < 3 && moved; again++) { moved = false; for (const [a, c, e] of cells) {
    const A = X[a], B = X[c], D = X[e], [ax, ay, az] = A, ux = B[0] - ax, uy = B[1] - ay, uz = B[2] - az, vx = D[0] - ax, vy = D[1] - ay, vz = D[2] - az, n = unit([uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]), uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, det = uu * vv - uv * uv; if (det < 1e-9) continue;
    const [nx, ny, nz] = n, from = ax * nx + ay * ny + az * nz - over, x0 = box(0, Math.min(ax, B[0], D[0]) - deep), x1 = box(0, Math.max(ax, B[0], D[0]) + deep) + 1, y0 = box(1, Math.min(ay, B[1], D[1]) - deep), y1 = box(1, Math.max(ay, B[1], D[1]) + deep), z0 = box(2, Math.min(az, B[2], D[2]) - deep), z1 = box(2, Math.max(az, B[2], D[2]) + deep);
    let most = 0, k, at = -1;      // of points that ask for the same, the first one counts
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let r = (z * high + y) * wide, j = start[r + x0], j1 = start[r + x1]; j < j1; j++) {
      const o = j * 3, h = Q[o] * nx + Q[o + 1] * ny + Q[o + 2] * nz - from; if (h <= 0 || h > deep) continue;
      const px = Q[o] - ax, py = Q[o + 1] - ay, pz = Q[o + 2] - az, pu = px * ux + py * uy + pz * uz, pv = px * vx + py * vy + pz * vz, s = (pu * vv - pv * uv) / det, t = (pv * uu - pu * uv) / det, i = list[j]; if (s < 0 || t < 0 || s + t > 1 || i >= count) continue;
      const wa = a < N ? 0 : 1 - s - t, wc = c < N ? 0 : s, we = e < N ? 0 : t, by = h / Math.max(0.2, wa * wa + wc * wc + we * we); if (by < most || (by === most && i > at)) continue;
      const w = outward(i); if (w[0] * nx + w[1] * ny + w[2] * nz < 0) continue; most = by; k = [wa, wc, we]; at = i;
    }
    if (most) { moved = true; [a, c, e].forEach((i, j) => { for (let q = 0; q < 3; q++) X[i][q] += n[q] * most * k[j]; }); }
  } }
}

const MORE = 1 + 1e-9;      // leaves room for rounding where a quick look decides
/** What a point inside a loop of `n` takes from each of them, counted from the one it is towards: `r` of the way from the middle out to it. Together such points lie like a skin stretched across the loop. */
const stretched = (n, r) => Array.from({ length: n }, (_, j) => { let w = 1; for (let k = 1; k <= n / 2; k++) w += (k === n / 2 ? 1 : 2) * r ** k * Math.cos(2 * Math.PI * k * j / n); return w / n; });
/** The underside: `rows` of points from the middle out, and `mid`. From a blunt hem, THICK across, it goes straight over to the other side, round the legs, so all above it is
 *  solid and prints without a hollow. Only where the cloth lies lower between the legs than its hem (splits, sitting cross-legged) is there no room for that, nor a hollow to fill: there it is a lining. */
function line(cloth, X, outward, at) {
  const { K, N } = cloth, rows = inside(cloth, X, outward, at), hem = rows[K - 1], across = (r) => { const w = stretched(N, r); return hem.map((_, i) => [0, 1, 2].map((c) => w.reduce((t, x, j) => t + x * hem[(i + j) % N][c], 0))); };
  const flat = [...Array.from({ length: K - 1 }, (_, k) => across((k + 1) / K)), hem], mid = across(0)[0], low = smooth(...SAG, sag(cloth, X, outward, flat, mid)); if (!low) return { rows: flat, mid };
  const c = closing(cloth, X, outward, rows, at.places); return { rows: flat.map((row, k) => row.map((p, i) => mix(p, rows[k][i], low))), mid: mix(mid, c, low) };
}
/** How far the cloth comes down through an underside stretched across the hem, seen square to the opening. */
function sag({ K, N }, X, outward, rows, mid) {
  const hem = rows[K - 1], way = unit(hem.reduce((t, p, i) => { const n = cross(sub(p, mid), sub(hem[(i + 1) % N], mid)); return t.map((x, c) => x + n[c]); }, [0, 0, 0])), side = unit(cross(way, Math.abs(way[0]) < 0.7 ? [1, 0, 0] : [0, 0, 1])), other = cross(way, side), seen = (p) => [dot(p, side), dot(p, other), dot(p, way)];
  const over = X.filter((_, v) => dot(outward[v < N ? v + N : v], way) < 0).map(seen), P = [mid, ...rows.flat()].map(seen); let most = 0;
  const facet = (a, c, e) => {
    const ux = c[0] - a[0], uy = c[1] - a[1], vx = e[0] - a[0], vy = e[1] - a[1], det = ux * vy - uy * vx; if (Math.abs(det) < 1e-9) return;
    for (const p of over) { const x = p[0] - a[0], y = p[1] - a[1], s = (x * vy - y * vx) / det, r = (ux * y - uy * x) / det; if (s >= 0 && r >= 0 && s + r <= 1) most = Math.max(most, p[2] - a[2] - s * (c[2] - a[2]) - r * (e[2] - a[2])); }
  };
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; facet(P[0], P[1 + i], P[1 + j]); for (let k = 1; k < K; k++) { const a = 1 + k * N; facet(P[a - N + i], P[a + i], P[a + j]); facet(P[a - N + i], P[a + j], P[a - N + j]); } }
  return most;
}
/** Rows as thick inside the cloth `X` as it has to be to print. On the floor the cloth lies on top of them. */
function inside({ K, N }, X, outward, { up, ground }) {
  return Array.from({ length: K }, (_, k) => Array.from({ length: N }, (_, i) => {
    const v = (k + 1) * N + i, f = outward[v], q = (k ? X[v] : mix(X[i], X[v], 0.6)).map((x, c) => x - f[c] * THICK), deep = ground - dot(q, up); if (deep <= 0) return q;
    X[v] = X[v].map((x, c) => x + up[c] * deep); return q.map((x, c) => x + up[c] * deep);
  }));
}
/** Where a lining closes at the top, inside the hips. It is one of a few places: the one whose facets stay furthest within the cloth, and do not come through it. */
function closing({ N, cells }, X, outward, rows, places) {
  const n = X.length, P = Float64Array.from(X.flat()), O = Float64Array.from(outward.map((f, v) => (v < N ? outward[v + N] : f)).flat()), spokes = rows[0].flatMap((q, i) => [q, mix(q, rows[0][(i + 1) % N], 0.5)]);
  const outside = (x, y, z) => { let best = Infinity, far = 0; for (let v = 0; v < n * 3; v += 3) { const a = x - P[v], b = y - P[v + 1], c = z - P[v + 2], l = a * a + b * b + c * c; if (l < best) { best = l; far = a * O[v] + b * O[v + 1] + c * O[v + 2]; } } return Math.max(0, far + 2 * CM) ** 2; };
  // facets: a corner, two sides and the way across; `off`: how far each spoke starts from each of them, times the length of that
  const F = Float64Array.from(cells.flatMap(([a, c, e]) => { const u = sub(X[c], X[a]), v = sub(X[e], X[a]); return [...X[a], ...u, ...v, ...cross(u, v)]; })), off = new Float64Array(spokes.length * cells.length);
  spokes.forEach(([x, y, z], k) => { for (let i = 0, j = k * cells.length; i < F.length; i += 12, j++) off[j] = (x - F[i]) * F[i + 9] + (y - F[i + 1]) * F[i + 10] + (z - F[i + 2]) * F[i + 11]; });
  /** How many facets spoke `k` comes through on its way to a place. */
  const through = (k, [qx, qy, qz]) => {
    const [px, py, pz] = spokes[k], mx = qx - px, my = qy - py, mz = qz - pz; let hits = 0;
    for (let i = 0, j = k * cells.length; i < F.length; i += 12, j++) {
      const h = -(mx * F[i + 9] + my * F[i + 10] + mz * F[i + 11]), o = off[j]; if ((h > 0 ? o < 0 || o > h * MORE : o > 0 || o < h * MORE) || Math.abs(h) < 1e-9) continue; const t = o / h; if (t < 0 || t > 1) continue;
      const gx = px - F[i], gy = py - F[i + 1], gz = pz - F[i + 2], wx = my * gz - mz * gy, wy = mz * gx - mx * gz, wz = mx * gy - my * gx, s = -(F[i + 6] * wx + F[i + 7] * wy + F[i + 8] * wz) / h, r = (F[i + 3] * wx + F[i + 4] * wy + F[i + 5] * wz) / h; if (s >= 0 && r >= 0 && s + r <= 1) hits++;
    }
    return hits;
  };
  // the places come by how far they are outside, the least first. That is a sum over all spokes: only the one that is least so far is added up further, as most are never needed
  const sum = new Float64Array(places.length), done = new Int32Array(places.length), next = () => {
    for (;;) {
      let i = -1; for (let j = 0; j < sum.length; j++) if (done[j] >= 0 && (i < 0 || sum[j] < sum[i])) i = j; if (i < 0) return null;
      const c = places[i]; if (done[i] === spokes.length) { done[i] = -1; return c; }
      for (let k = 0; k < 4 && done[i] < spokes.length; k++) { const q = spokes[done[i]++]; sum[i] += [0.3, 0.6].reduce((s, t) => s + outside(lerp(q[0], c[0], t), lerp(q[1], c[1], t), lerp(q[2], c[2], t)), 0); }
    }
  };
  let least = Infinity, mid; for (let c = next(); c; c = next()) { let hits = 0; for (let k = 0; k < spokes.length; k++) if ((hits += through(k, c)) >= least) break; if (hits < least) { least = hits; mid = c; } if (!hits) break; }
  return mid;
}
