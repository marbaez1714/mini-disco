// BODY=Male|Female|Heavy node test/thin.mjs [--part=1/4] [--only=robot,wizard,mug,pan:base]
// Finds what is too thin to print. Exports each garment, costume and grip of a prop on the bare standing body, as the app does, and looks where no ball as wide as the limit fits
// inside. Says how much of that there is and which piece it is: `robot.head #11` is the 11th shape in the list that makes that part, `mug #1` the first solid of the mug.
// The skin of hands and feet is left out: fingers and toes are 0.4 to 0.5 mm, as the user wants them. It runs in SHARES by itself, unless --part or --only is given.
import Module from 'manifold-3d';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildStl, EYE_H } from '../src/solid.js';
import { solidify } from '../src/skin/mesh.js';
import { Body, LOOK } from '../src/skin2/body.js';
import { GARMENTS } from '../src/skin2/costumes.js';
import { EYE_WEAR } from '../src/skin2/eyes.js';
import { drum, loft } from '../src/skin2/gear.js';
import { LIMBS, LIMB_WEAR, withLimb } from '../src/skin2/limbs.js';
import { Poser } from '../src/skin2/pose.js';
import { GRIPS, heldAs, holdAll, tidyHold, WEB } from '../src/skin2/props.js';
import { land, libraryLater } from '../src/skin2/retarget.js';
import { Tree } from '../src/skin2/tree.js';

// In mm at print size. Parts that stand free are drawn 0.8 mm thick (gear.js, and 2.4 units in the files of the props); flat facets, the rounding of the export, smaller heads and hands take
// some of that, and under 0.6 a part is hardly thicker than a finger. Three small props have walls of 1.3 to 1.6 units, as thicker ones would leave no room inside the mug and the bag, or make a
// brick of the phone. On the man that is about 0.5 and in the woman's hand a little over 0.4, so for them it is 0.4, the thinnest finger that holds them.
const LIMIT = 0.6, SMALL = { mug: 0.4, phone: 0.4, bag: 0.4 };
// The most there may be in one place, in mm3. The tip of a claw has 0.04, which only makes it blunter; a pin of 0.5 mm has 0.06 as soon as it stands out further than it is thick.
const MOST = 0.06;
// Thin on purpose: the most in one place on any of the bodies.
const ON_PURPOSE = {
  'clown.ruff': 0.85,      // the user calls clown mode perfect, so it stays as it is: the pleats of the ruff (0.83 on the woman, 0.04 and 0.06 on the others)
  'clown.hat': 0.07,       // and the stalk of the daisy on its hat (0.06)
};
const SHARES = 3, MM = 32 / 96.57, EXPORT = { mm: MM * EYE_H, mount: 'none', press: 0 };      // MM: one unit; EXPORT: as makeStl in src/skin2/app.js
const args = process.argv.slice(2), opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);

// --- measuring: all in units ------------------------------------------------------------------------------------------
const GRID = 0.3, STEP = 0.3, SLACK = 0.03;      // between the points of the grid; between places on the surface; how far a ball may stick out, as the export is about that exact
/** Squared distance from (x, y, z) to the triangle whose corners start at a, b and c in P. */
function apart(P, a, b, c, x, y, z) {
  const ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[c] - ax, vy = P[c + 1] - ay, vz = P[c + 2] - az, wx = x - ax, wy = y - ay, wz = z - az;
  const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, uw = ux * wx + uy * wy + uz * wz, vw = vx * wx + vy * wy + vz * wz, det = uu * vv - uv * uv, s = (uw * vv - vw * uv) / det, t = (vw * uu - uw * uv) / det;
  if (s >= 0 && t >= 0 && s + t <= 1) return Math.max(0, wx * wx + wy * wy + wz * wz - s * uw - t * vw);
  const side = (px, py, pz, ex, ey, ez) => { const l = ex * ex + ey * ey + ez * ez, k = l && Math.min(1, Math.max(0, (px * ex + py * ey + pz * ez) / l)), dx = px - k * ex, dy = py - k * ey, dz = pz - k * ez; return dx * dx + dy * dy + dz * dz; };
  return Math.min(side(wx, wy, wz, ux, uy, uz), side(wx, wy, wz, vx, vy, vz), side(wx - ux, wy - uy, wz - uz, vx - ux, vy - uy, vz - uz));
}
/** How far along (dx, dy, dz) from (x, y, z) that triangle is. */
function along(P, a, b, c, x, y, z, dx, dy, dz) {
  const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-12) return Infinity;
  const tx = x - P[a], ty = y - P[a + 1], tz = z - P[a + 2], u = (tx * px + ty * py + tz * pz) / det, qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, v = (dx * qx + dy * qy + dz * qz) / det, t = (vx * qx + vy * qy + vz * qz) / det; return u < 0 || v < 0 || u + v > 1 || t < 0 ? Infinity : t;
}
/** Which points of a grid are inside a closed mesh: row by row along x, in and out at every crossing. */
function gridOf({ pos: P, idx }) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; }
  const o = lo.map((x, k) => x - 5 * GRID + [0.121, 0.0165, 0.0092][k]), [nx, ny, nz] = hi.map((x, k) => Math.ceil((x - o[k]) / GRID) + 6), inside = new Uint8Array(nx * ny * nz), rows = new Map();      // odd offsets keep the rows off points and edges
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, y0 = P[a + 1], y1 = P[b + 1], y2 = P[c + 1], z0 = P[a + 2], z1 = P[b + 2], z2 = P[c + 2], area = (y1 - y0) * (z2 - z0) - (y2 - y0) * (z1 - z0); if (Math.abs(area) < 1e-12) continue;
    for (let k = Math.ceil((Math.min(z0, z1, z2) - o[2]) / GRID), ke = (Math.max(z0, z1, z2) - o[2]) / GRID; k <= ke; k++) for (let j = Math.ceil((Math.min(y0, y1, y2) - o[1]) / GRID), je = (Math.max(y0, y1, y2) - o[1]) / GRID; j <= je; j++) {
      const Y = o[1] + j * GRID, Z = o[2] + k * GRID, u = ((Y - y0) * (z2 - z0) - (y2 - y0) * (Z - z0)) / area, v = ((y1 - y0) * (Z - z0) - (Y - y0) * (z1 - z0)) / area; if (u < 0 || v < 0 || u + v > 1) continue;
      const r = j + k * ny; let l = rows.get(r); if (!l) rows.set(r, l = []); l.push(P[a] + u * (P[b] - P[a]) + v * (P[c] - P[a]));
    }
  }
  for (const [r, l] of rows) { l.sort((a, b) => a - b); for (let s = 0; s + 1 < l.length; s += 2) for (let i = Math.ceil((l[s] - o[0]) / GRID); o[0] + i * GRID <= l[s + 1]; i++) inside[i + r * nx] = 1; }
  return { inside, nx, ny, nz, at: (m) => [o[0] + (m % nx) * GRID, o[1] + (Math.floor(m / nx) % ny) * GRID, o[2] + Math.floor(m / nx / ny) * GRID], of: (x, y, z) => Math.round((x - o[0]) / GRID) + (Math.round((y - o[1]) / GRID) + Math.round((z - o[2]) / GRID) * ny) * nx,
    /** Marks the points within r of (x, y, z). */
    ball(to, x, y, z, r) {
      for (let k = Math.ceil((z - r - o[2]) / GRID), ke = (z + r - o[2]) / GRID; k <= ke; k++) for (let j = Math.ceil((y - r - o[1]) / GRID), je = (y + r - o[1]) / GRID; j <= je; j++) {
        const dz = o[2] + k * GRID - z, dy = o[1] + j * GRID - y, l = r * r - dz * dz - dy * dy; if (l < 0) continue;
        const w = Math.sqrt(l), row = (j + k * ny) * nx; for (let i = Math.ceil((x - w - o[0]) / GRID), ie = (x + w - o[0]) / GRID; i <= ie; i++) to[row + i] = 1;
      }
    } };
}
/**
 * Where a closed mesh is thinner than `limit` mm, in lumps, the largest first: { mm3, long, thick, on: places on its surface }; `thick` is from wall to wall, half of its surface has less.
 * From every place on the surface a ball of that width is laid inside, touching it there. If nothing is in its way the figure is thick enough there and half a ball further, so edges,
 * raised lines and stubs shorter than they are thick do not count. The rest is thin. `where(x, y, z, more)`: only look there, and `more` round it; `skip(x, y, z)`: what not to count.
 */
function thinPlaces(mesh, limit, where = () => true, skip = () => false) {
  const { pos: P, idx } = mesh, r = limit / MM / 2, G = gridOf(mesh), { inside, nx, ny } = G, tree = new Tree(mesh), near = new Uint8Array(inside.length), full = new Uint8Array(inside.length), rest = [], least = (r - SLACK) ** 2;
  let x, y, z, free; const blocks = (t) => { if (apart(P, idx[t * 3] * 3, idx[t * 3 + 1] * 3, idx[t * 3 + 2] * 3, x, y, z) >= least) return least; free = false; return -1; };
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3; if (!where(P[a], P[a + 1], P[a + 2], 4 * r)) continue;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n); if (l < 1e-9) continue; for (let k = 0; k < 3; k++) n[k] /= l;
    const count = Math.ceil(Math.max(l / 2 / STEP / STEP, Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)) / STEP));
    for (let i = 0; i < count; i++) {      // spread over the triangle, however narrow it is
      let p = (i + 0.5) / count, q = (0.5 + i * 0.618034) % 1; if (p + q > 1) { p = 1 - p; q = 1 - q; }
      const X = P[a] + p * ux + q * vx, Y = P[a + 1] + p * uy + q * vy, Z = P[a + 2] + p * uz + q * vz; G.ball(near, X, Y, Z, r);
      x = X - n[0] * r; y = Y - n[1] * r; z = Z - n[2] * r; free = true; tree.near(x, y, z, blocks, least);
      if (free) G.ball(full, x, y, z, 2 * r); else rest.push([X, Y, Z, n, l / 2 / count]);
    }
  }
  const thin = near; for (let m = 0; m < thin.length; m++) if (thin[m] && (!inside[m] || full[m] || !where(...G.at(m), 0) || skip(...G.at(m)))) thin[m] = 0;
  const lump = new Int32Array(thin.length), out = [];
  for (let m = 0; m < thin.length; m++) if (thin[m] && !lump[m]) {
    const n = out.length + 1, todo = [m], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; lump[m] = n; let count = 0;
    while (todo.length) { const q = todo.pop(); count++; G.at(q).forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }); for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const s = q + i + (j + k * ny) * nx; if (thin[s] && !lump[s]) { lump[s] = n; todo.push(s); } } }
    out.push({ mm3: count * (GRID * MM) ** 3, long: (Math.max(...hi.map((v, k) => v - lo[k])) + GRID) * MM, on: [], walls: [] });
  }
  for (const [X, Y, Z, n, area] of rest) {
    const l = out[lump[G.of(X - n[0] * GRID / 2, Y - n[1] * GRID / 2, Z - n[2] * GRID / 2)] - 1]; if (!l) continue; const o = [X - n[0] * 0.01, Y - n[1] * 0.01, Z - n[2] * 0.01], d = n.map((v) => -v); let far = Infinity;
    tree.along(...o, ...d, (t) => (far = Math.min(far, along(P, idx[t * 3] * 3, idx[t * 3 + 1] * 3, idx[t * 3 + 2] * 3, ...o, ...d)))); l.on.push([X, Y, Z]); if (far < Infinity) l.walls.push([far * MM, area]);
  }
  for (const l of out) { l.walls.sort((a, b) => a[0] - b[0]); let half = l.walls.reduce((s, w) => s + w[1], 0) / 2; l.thick = l.walls.find((w) => (half -= w[1]) <= 0)?.[0] ?? 0; }
  return out.sort((a, b) => b.mm3 - a.mm3);
}
/** Does it measure right? Plates and rods of a known thickness, at a slant: just under a limit all of it is thin, just over it nothing is. */
function measuresRight() {
  const slant = ([x, y, z]) => { const [c, s] = [Math.cos(0.4), Math.sin(0.4)], v = x * s + y * c; return [x * c - y * s, v * c - z * s, v * s + z * c]; }, mm = 1 / MM;
  const plate = (t) => loft([0, t].map((y) => [[-2, -2], [2, -2], [2, 2], [-2, 2]].map(([x, z]) => [x * mm, y * mm, z * mm]))), rod = (t) => drum([0, 0, 0], [0, 1, 0], 24, [0, 4].map((y) => [y * mm, t / 2 * mm / Math.cos(Math.PI / 24)]));
  return [LIMIT, ...new Set(Object.values(SMALL))].every((limit) => [[plate, (t) => 16 * t], [rod, (t) => Math.PI * t * t]].every(([make, volume]) => [0.93, 1.07].every((k) => {
    const t = limit * k, { pts, idx } = make(t), [l, ...more] = thinPlaces({ pos: pts.flatMap(slant), idx }, limit); if (k > 1 ? !l : l && !more.length && Math.abs(l.thick - t) < 0.03 && Math.abs(l.mm3 / volume(t) - 1) < 0.1) return true;
    console.log(`PROBLEM: measures a ${make === rod ? 'rod' : 'plate'} of ${t.toFixed(2)} mm wrong at ${limit} mm: ${l ? `${l.mm3.toFixed(2)} mm3, ${l.thick.toFixed(2)} mm thick` : 'nothing is thin'}`); return false;
  })));
}

// --- the figures --------------------------------------------------------------------------------------------------------
const stumps = (level) => Object.keys(LIMBS).reduce((ids, slot) => withLimb(ids, slot, level), ['zombie']);
const only = opt('only')?.split(','), wanted = (name) => !only || only.some((o) => name === o || name.startsWith(o + ':')), grips = GRIPS.filter(wanted), limitOf = (grip) => SMALL[heldAs(grip).id] ?? LIMIT;
const all = [...Object.keys(GARMENTS).filter((g) => !LIMB_WEAR[g] && !EYE_WEAR[g]).map((g) => ({ name: g, wear: [g] })), { name: 'zombie+tshirt+trousers', wear: ['zombie', 'tshirt', 'trousers'] }, ...['half', 'none'].map((level) => ({ name: `zombie-${level}`, wear: stumps(level) }))].filter((x) => wanted(x.name))
  .concat([...new Set(grips.map(limitOf))].flatMap((limit) => { const same = grips.filter((g) => limitOf(g) === limit); return same.filter((_, i) => i % 2 === 0).map((l, i) => { const r = same[i * 2 + 1]; return { name: r ? `${l}/${r}` : l, wear: [], hold: tidyHold({ l, r }), limit }; }); }));      // one in each hand
if (!all.length) { console.log('no such garment or prop:', only.join(), '\n', Object.keys(GARMENTS).join(' '), '\n', GRIPS.join(' ')); process.exit(2); }
const [part, parts] = (opt('part') ?? '1/1').split('/').map(Number); if (part === 1 && !measuresRight()) process.exit(1);
if (!only && !opt('part')) {
  const codes = await Promise.all(Array.from({ length: SHARES }, (_, i) => new Promise((done) => {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), `--part=${i + 1}/${SHARES}`], { windowsHide: true }); let out = ''; for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', (x) => { out += x; });
    child.once('close', (code) => { process.stdout.write(out); done(code); });
  })));
  const bad = codes.some((c) => c !== 0); console.log(bad ? `${LOOK}: PROBLEMS, see above` : `${LOOK}: nothing in all ${all.length} exports is too thin`); process.exit(bad ? 1 : 0);
}

const items = all.filter((_, i) => i % parts === part - 1), M = await Module(); M.setup();
const body = new Body(), plain = body.base, stands = new Map(); let bad = 0;
/** Standing, on the body these clothes are made for. */
function standing() { if (!stands.has(body.base)) stands.set(body.base, libraryLater(new Poser(new Body(undefined, body.wearing))).stand); const pose = stands.get(body.base); return body.handed.lost ? land(body, pose) : pose; }
/** Everything the figure is made of, before it is fused: each triangle with the name of the piece it belongs to, or the bone if it is bare skin. */
function piecesOf(held, hold) {
  const { worn } = body, pos = [...body.figure()], idx = [...worn.idx], names = [], skin = [], lumps = {};
  for (let t = 0; t < worn.idx.length / 3; t++) { const v = worn.idx[t * 3], part = worn.parts?.[t]; skin.push(!part); if (part) (lumps[part] ??= new Set()).add(worn.lump[v]); names.push(part ? [part, worn.lump[v]] : worn.names[worn.main[v]]); }
  const order = Object.fromEntries(Object.entries(lumps).map(([k, s]) => [k, [...s]])); names.forEach((n, t) => { if (!skin[t]) names[t] = order[n[0]].length > 1 ? `${n[0]} #${order[n[0]].indexOf(n[1]) + 1}` : n[0]; });
  for (const s in held) held[s].forEach((x, i) => { const n = pos.length / 3; for (const v of x.pos) pos.push(v); for (const v of x.idx) idx.push(v + n); for (let t = 0; t < x.idx.length; t += 3) { skin.push(false); names.push(x.part === WEB ? 'webbing' : `${heldAs(hold[s]).id} #${i + 1}`); } });
  return { pos, idx, names, skin };
}
/** The figure as the app exports it. */
function exported(held) {
  const s = solidify({ pos: body.figure(), idx: body.worn.idx }, 0.2, 0.01), solids = [...held.l, ...held.r]; if (!solids.length) return s;
  const { stl } = buildStl(M, [{ ...s, bone: 'hips', type: 'body' }, ...solids.map((x) => ({ ...x, bone: 'hand', type: 'prop' }))], EXPORT), d = new DataView(stl), n = d.getUint32(80, true) * 3, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const o = 84 + Math.floor(i / 3) * 50 + 12 + (i % 3) * 12, at = (k) => d.getFloat32(o + k * 4, true) / MM; pos[i * 3] = at(0); pos[i * 3 + 1] = at(2); pos[i * 3 + 2] = -at(1); }      // z is up in the file
  return { pos, idx: Uint32Array.from({ length: n }, (_, i) => i) };
}
for (const { name, wear, hold = {}, limit = LIMIT } of items) {
  body.wear(wear).set(standing()); const held = holdAll(body, hold), raw = piecesOf(held, hold), tree = new Tree(raw), boxes = new Map();
  const nearest = (x, y, z) => { let best = Infinity, who = 0; tree.near(x, y, z, (t) => { const d = apart(raw.pos, raw.idx[t * 3] * 3, raw.idx[t * 3 + 1] * 3, raw.idx[t * 3 + 2] * 3, x, y, z); if (d < best) { best = d; who = t; } return best; }); return who; };
  // Only near what was added, which is quicker. A costume with a build of its own (`frame`) changes all of the body.
  raw.names.forEach((n, t) => { if (raw.skin[t] && body.base === plain) return; if (!boxes.has(n)) boxes.set(n, [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]); const [lo, hi] = boxes.get(n); for (let c = 0; c < 9; c++) { const k = c % 3, v = raw.pos[raw.idx[t * 3 + (c - k) / 3] * 3 + k]; lo[k] = Math.min(lo[k], v - 1); hi[k] = Math.max(hi[k], v + 1); } });
  const near = [...boxes.values()], where = (x, y, z, more) => near.some(([lo, hi]) => x > lo[0] - more && y > lo[1] - more && z > lo[2] - more && x < hi[0] + more && y < hi[1] + more && z < hi[2] + more);
  const lumps = thinPlaces(exported(held), limit, where, (x, y, z) => { const t = nearest(x, y, z); return raw.skin[t] && /^(hand|foot|ball)_/.test(raw.names[t]); });
  // which piece it is: the one most of its surface belongs to
  for (const l of lumps) { const votes = new Map(); l.on.forEach((p, i) => { if (i % Math.ceil(l.on.length / 50)) return; const n = raw.names[nearest(...p)]; votes.set(n, (votes.get(n) ?? 0) + 1); }); l.piece = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'body'; l.fine = l.mm3 <= (ON_PURPOSE[l.piece.split(' ')[0]] ?? MOST); }
  const wrong = lumps.filter((l) => !l.fine), some = lumps.reduce((s, l) => s + l.mm3, 0); bad += wrong.length;
  console.log(`${LOOK} ${name}: ${some < 0.005 ? 'nothing' : `${some.toFixed(2)} mm3`} under ${limit} mm${some < 0.005 || wrong.length ? '' : `, at most ${lumps[0].mm3.toFixed(2)} in one place (${lumps[0].piece})`}`);
  for (const l of wrong) { const [x, y, z] = [0, 1, 2].map((k) => (l.on.reduce((s, p) => s + p[k], 0) / l.on.length * MM).toFixed(1)); console.log(`  PROBLEM ${l.piece}: ${l.mm3.toFixed(2)} mm3, about ${l.thick.toFixed(2)} mm thick and ${l.long.toFixed(1)} mm long, ${y} mm up, ${x} mm to the figure's left, ${z} mm forward`); }
}
console.log(bad ? `${LOOK}: ${bad} places are too thin` : `${LOOK}: nothing in ${items.length} exports is too thin`); process.exitCode = bad ? 1 : 0;      // not exit(): that can cut off what is still on its way to the pipe
