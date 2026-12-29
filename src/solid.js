// From a posed, dressed figure to one printable solid. No rendering in here, so node can test it.
import { bake, loft, ring, shrinkWrap } from './geo.js';
import { Vector3 } from 'three';

export const EYE_H = 89.5; // soles to eyes of a standing figure, in figure units: what "8 mm scale" measures

// Real millimetres, whatever the scale: these depend on resin and fingers, not on the figure.
export const MOUNT = {
  strip: { thick: 1, width: 9, length: 10, margin: 1.5, bevel: 0.4 },
  // Radii. Narrowest just under the sole, so that is where it snaps.
  pin: { tall: 2.5, foot: 0.4, shaft: 0.25, neck: 0.175, into: 0.15, apart: 0.7 },
  prop: { shaft: 0.22, tip: 0.15 },   // finer pins under hanging hands and lifted feet
  base: { thick: 0.6, radius: 2.5, margin: 0.8 },
};
const PRESS = 0.8; // how far soles are flattened (in figure units) so that they truly sit on something
const CORE = /hips|spine|chest|thigh/;

const v3 = new Vector3();
/** Skin a stretchy part round wherever its bones are now. */
export function drape(rig, part) {
  const pts = [];
  for (const w of part.wrap) for (let i = 0; i < w.pos.length; i += 3) pts.push(...v3.fromArray(w.pos, i).applyMatrix4(rig.bones[w.bone].matrixWorld).toArray());
  return shrinkWrap(pts);
}
export const bakeParts = (rig, parts) => parts.map((p) => ({ ...(p.wrap ? drape(rig, p) : bake(p.geo, rig.bones[p.bone].matrixWorld)), bone: p.bone, type: p.type }));

/** [lowest, highest] point of the posed figure. */
export function extent(rig, parts) {
  let low = Infinity, high = -Infinity;
  for (const p of parts) for (const w of p.wrap ?? [{ bone: p.bone, pos: p.geo.pos }]) {
    const e = rig.bones[w.bone].matrixWorld.elements, v = w.pos;
    for (let i = 0; i < v.length; i += 3) {
      const y = e[1] * v[i] + e[5] * v[i + 1] + e[9] * v[i + 2] + e[13];
      if (y < low) low = y; if (y > high) high = y;
    }
  }
  return [low, high];
}
export const lowest = (rig, parts) => extent(rig, parts)[0];

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const half = (list) => { const h = []; for (const q of list) { while (h.length > 1 && cross(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(p), ...half(p.reverse())];
}
const area = (h) => Math.abs(h.reduce((s, p, i) => { const q = h[(i + 1) % h.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

function enclosing(points) {
  let c = [0, 1].map((d) => points.reduce((s, p) => s + p[d], 0) / points.length);
  const far = () => points.reduce((m, p) => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); return d > m.d ? { d, p } : m; }, { d: -1 });
  for (let i = 2; i < 400; i++) { const f = far(); c = [c[0] + (f.p[0] - c[0]) / i, c[1] + (f.p[1] - c[1]) / i]; }
  return { x: c[0], z: c[1], r: far().d };
}

/** Height of the first surface straight above (x, z). */
function above(solids, x, z, ceiling = Infinity) {
  let best = Infinity;
  for (const { pos, idx } of solids) for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    if (pos[a + 1] > ceiling && pos[b + 1] > ceiling && pos[c + 1] > ceiling) continue;
    const ax = pos[a] - x, az = pos[a + 2] - z, bx = pos[b] - x, bz = pos[b + 2] - z, cx = pos[c] - x, cz = pos[c + 2] - z;
    const u = bx * cz - bz * cx, v = cx * az - cz * ax, w = ax * bz - az * bx, s = u + v + w;
    if (s > 1e-9 && u >= 0 && v >= 0 && w >= 0) best = Math.min(best, (u * pos[a + 1] + v * pos[b + 1] + w * pos[c + 1]) / s);
  }
  return best;
}

const inside = (h, p, slack = 0) => h.length > 2 && h.every((a, i) => cross(a, h[(i + 1) % h.length], p) >= -slack);

/** Centre of mass on the floor, and the points touching it. */
function footing(solids) {
  let V = 0, cx = 0, cz = 0;
  const touch = [];
  for (const { pos, idx } of solids) {
    for (let i = 0; i < pos.length; i += 3) if (pos[i + 1] < PRESS) touch.push([pos[i], pos[i + 2]]);
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, v = pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
      V += v; cx += (v * (pos[a] + pos[b] + pos[c])) / 4; cz += (v * (pos[a + 2] + pos[b + 2] + pos[c + 2])) / 4;
    }
  }
  return { com: [cx / V, cz / V], touch };
}

/** Spots under the figure where a pin can meet a flat, well-backed surface. */
function pinSpots(solids, touch, gap) {
  const near = solids.filter((s) => { for (let i = 1; i < s.pos.length; i += 3) if (s.pos[i] < 1.2) return true; return false; });
  const xs = touch.map((p) => p[0]), zs = touch.map((p) => p[1]), step = 1.1, good = [];
  const hit = (x, z) => above(near, x, z, 3) < 1;
  for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step) for (let z = Math.min(...zs) + step / 2; z < Math.max(...zs); z += step) {
    if (hit(x, z)) good.push([x, z, [[step, 0], [-step, 0], [0, step], [0, -step]].filter(([a, b]) => hit(x + a, z + b)).length]);
  }
  // Prefer spots with sole on every side, then spread out as far as possible.
  const inner = good.filter((g) => g[2] === 4), pool = inner.length > 2 ? inner : good, chosen = [];
  if (!pool.length) return [];
  const mid = [0, 1].map((d) => pool.reduce((s, p) => s + p[d], 0) / pool.length);
  let next = pool.reduce((m, p) => (Math.hypot(p[0] - mid[0], p[1] - mid[1]) > Math.hypot(m[0] - mid[0], m[1] - mid[1]) ? p : m));
  while (next && chosen.length < 5) {
    chosen.push([next[0], next[1]]);
    let far = gap; next = null;
    for (const p of pool) { const d = Math.min(...chosen.map((c) => Math.hypot(p[0] - c[0], p[1] - c[1]))); if (d > far) { far = d; next = p; } }
  }
  return chosen;
}

/** A strong point under the hips or legs, for figures that would tip over on the rest. */
function coreSpot(solids, com) {
  const core = solids.filter((s) => CORE.test(s.bone) && s.type !== 'extra');
  for (let r = 0; r < 34; r += 1.5) for (let k = 0; k < 12; k++) {
    const x = com[0] + Math.cos((k * Math.PI) / 6) * r, z = com[1] + Math.sin((k * Math.PI) / 6) * r;
    if (above(core, x, z) < Infinity) return { x, z, y: above(solids, x, z) };
  }
  return null;
}

/** Hands, feet and knees that hang in mid-air would start printing from nothing, so find a clear way up to each. */
function dangling(solids, room) {
  const spots = [];
  spots.blocked = 0;
  for (const end of ['handL', 'handR', 'footL', 'footR']) {
    let low = null, top = Infinity;
    for (const s of solids) for (let i = 0; i < s.pos.length; i += 3) {
      if (s.bone === end && (!low || s.pos[i + 1] < low[1])) low = [s.pos[i], s.pos[i + 1], s.pos[i + 2], s];
    }
    const limb = end.replace('hand', 'fore').replace('foot', 'shin');
    for (const s of solids) if (s.bone === limb) for (let i = 1; i < s.pos.length; i += 3) top = Math.min(top, s.pos[i]);
    if (!low || low[1] < PRESS || low[1] > top + 1) continue;
    // Aim at the middle of the lowest facet rather than its corner.
    const near = []; for (let i = 0; i < low[3].pos.length; i += 3) if (low[3].pos[i + 1] < low[1] + 1.5) near.push([low[3].pos[i], low[3].pos[i + 2]]);
    const x = near.reduce((a, p) => a + p[0], 0) / near.length, z = near.reduce((a, p) => a + p[1], 0) / near.length, y = above(solids, x, z);
    // The pin needs daylight all the way down, or it would weld itself to a leg.
    const clear = y < Infinity && y > low[1] - 1 && y < low[1] + 4 && Array.from({ length: 8 }, (_, k) => above(solids, x + Math.cos(k * 0.785) * room, z + Math.sin(k * 0.785) * room)).every((h) => h > y - 2.5);
    if (clear) spots.push({ x, z, y }); else spots.blocked++;
  }
  return spots;
}

const column = (x, z, ...rows) => loft(rows.map(([y, r]) => ring(y, r, r, { n: 10, x, z })));

/**
 * Work out what holds the figure up. Everything comes back in figure units, with the floor at y = 0
 * unless the figure is in the air, in which case it is brought down to `drop`.
 * @returns {{kind:string, solids:object[], drop:number, depth:number, pins:number, why:string}}
 */
export function planMount(posed, { mm = 8, mount = 'pins' } = {}) {
  let low = Infinity;
  for (const { pos } of posed) for (let i = 1; i < pos.length; i += 3) if (pos[i] < low) low = pos[i];
  const drop = low > 0.3 ? low : 0, solids = drop ? posed.map((s) => ({ ...s, pos: s.pos.map((v, i) => (i % 3 === 1 ? v - drop : v)) })) : posed;
  const lift = (g) => ({ idx: g.idx, pos: g.pos.map((v, i) => (i % 3 === 1 ? v + drop : v)) });
  const u = EYE_H / mm, { com, touch } = footing(solids), standing = hull(touch), steady = inside(standing, com, 8);
  if (mount === 'none') return { kind: mount, solids: [], drop, depth: 0, pins: 0, why: steady ? 'Flat soles, ready for glue or for supports from your slicer.' : 'Only a small part touches the ground, so add supports in your slicer.' };
  if (mount === 'base') {
    const b = MOUNT.base, c = enclosing([com, ...touch]), r = Math.max(b.radius * u, c.r + b.margin * u), t = b.thick * u;
    const disc = loft([[-t, r], [-t * 0.35, r], [0, r - t * 0.5]].map(([y, q]) => ring(y, q, q, { n: 32, x: c.x, z: c.z })));
    return { kind: mount, solids: [lift(disc)], drop, depth: t, pins: 0, why: `A thin disc ${((2 * r) / u).toFixed(1)} mm across. Hanging hands and lifted feet still need supports from your slicer.` };
  }

  const { strip: s, pin: p, prop: q } = MOUNT, top = -p.tall * u, floor = top - s.thick * u;
  const soles = pinSpots(solids, touch, p.apart * u), props = dangling(solids, 0.45 * u), all = [...soles, ...props.map((d) => [d.x, d.z])];
  const pin = (x, z, y, shaft, neck) => column(x, z, [top - 0.3 * u, p.foot * u], [top + 0.4 * u, shaft * u], [y - 0.4 * u, shaft * u], [y - 0.02 * u, neck * u], [y + p.into * u, neck * u]);
  const pins = [...soles.map(([x, z]) => pin(x, z, PRESS * 0.5, p.shaft, p.neck)), ...props.map((d) => pin(d.x, d.z, d.y, q.shaft, q.tip))];
  if (all.length < 3 || !inside(hull(all), com, 4)) {
    const c = coreSpot(solids, com);
    if (c && c.y > 2) { pins.push(pin(c.x, c.z, c.y + 0.6, p.shaft, p.neck)); all.push([c.x, c.z]); }
  }
  const span = (d, least) => { const a = all.map((o) => o[d]), lo = Math.min(...a), hi = Math.max(...a); return [(lo + hi) / 2, Math.max(least * u, hi - lo + 2 * s.margin * u) / 2]; };
  const [x, w] = span(0, s.length), [z, d] = span(1, s.width), b = s.bevel * u;
  const plate = (y, k) => [[x - w + k, y, z - d + k], [x + w - k, y, z - d + k], [x + w - k, y, z + d - k], [x - w + k, y, z + d - k]];
  // The bevel is underneath, so a scraper can get in.
  return { kind: mount, solids: [loft([plate(floor, b), plate(floor + b, 0), plate(top, 0)]), ...pins].map(lift), drop, depth: -floor, pins: pins.length,
    why: `Snip the pins just under the soles to free the figure.${props.length ? ' Finer ones hold up hands or feet that hang free.' : ''}${props.blocked ? ' A hanging hand or foot had no clear path for a pin, so check it for supports in your slicer.' : ''}` };
}

function solidOf(M, { pos, idx }) {
  const s = new M.Manifold(new M.Mesh({ numProp: 3, vertProperties: new Float32Array(pos), triVerts: new Uint32Array(idx) }));
  if (s.status() !== 'NoError' || !(s.volume() > 0)) throw new Error('A part is not a closed solid');
  return s;
}

/** Turn upright (z up), scale to mm, drop to z = 0, and weld exactly what the file will hold: {verts, tris}, three numbers to a point and to a triangle. */
function finish(pos, idx, scale, floor) {
  const n = pos.length / 3, verts = new Float32Array(n * 3), tris = new Int32Array(idx.length), at = new Int32Array(n).fill(-1); let nv = 0, nt = 0;
  // Points found by where they are: a table of slots, looked through from the one their coordinates' bits point to.
  const mask = 2 ** Math.ceil(Math.log2(n * 2 + 2)) - 1, table = new Int32Array(mask + 1).fill(-1), here = new Float32Array(3), bits = new Int32Array(here.buffer);
  const weld = (i) => {
    const x = Math.fround(pos[i * 3] * scale), y = Math.fround(-pos[i * 3 + 2] * scale), z = Math.fround((pos[i * 3 + 1] - floor) * scale);
    here[0] = x + 0; here[1] = y + 0; here[2] = z + 0;      // so that 0 and -0 are the same place
    let h = Math.imul(bits[0], 73856093) ^ Math.imul(bits[1], 19349663) ^ Math.imul(bits[2], 83492791); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = (h ^ (h >>> 13)) & mask;
    for (; table[h] >= 0; h = (h + 1) & mask) { const v = table[h], o = v * 3; if (verts[o] === x && verts[o + 1] === y && verts[o + 2] === z) return v; }
    table[h] = nv; verts[nv * 3] = x; verts[nv * 3 + 1] = y; verts[nv * 3 + 2] = z; return nv++;
  };
  for (let i = 0; i < idx.length; i += 3) {
    const i0 = idx[i], i1 = idx[i + 1], i2 = idx[i + 2], a = at[i0] < 0 ? (at[i0] = weld(i0)) : at[i0], b = at[i1] < 0 ? (at[i1] = weld(i1)) : at[i1], c = at[i2] < 0 ? (at[i2] = weld(i2)) : at[i2];
    if (a !== b && b !== c && a !== c) { tris[nt] = a; tris[nt + 1] = b; tris[nt + 2] = c; nt += 3; }
  }
  return dropVoids({ verts: verts.subarray(0, nv * 3), tris: tris.subarray(0, nt) });
}

/** Which piece each point is in, named by one of its points, and six times the volume of each piece (NaN for a name not in use). `stride`: numbers to a point. */
function components(verts, tris, stride = 3) {
  const nv = verts.length / stride, piece = new Int32Array(nv), volume = new Float64Array(nv).fill(NaN), find = (i) => { while (piece[i] !== i) i = piece[i] = piece[piece[i]]; return i; };
  for (let i = 0; i < nv; i++) piece[i] = i;
  for (let i = 0; i < tris.length; i += 3) { const a = find(tris[i]), b = find(tris[i + 1]); piece[a] = b; const c = find(tris[i + 2]); piece[b] = c; }
  for (let i = 0; i < nv; i++) piece[i] = find(i);
  for (let i = 0; i < tris.length; i += 3) {
    const a = tris[i] * stride, b = tris[i + 1] * stride, c = tris[i + 2] * stride, r = piece[tris[i]], ax = verts[a], ay = verts[a + 1], az = verts[a + 2], bx = verts[b], by = verts[b + 1], bz = verts[b + 2], cx = verts[c], cy = verts[c + 1], cz = verts[c + 2];
    const v = ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx); volume[r] = Number.isNaN(volume[r]) ? v : volume[r] + v;
  }
  return { piece, volume };
}

/** Overlapping parts can trap pockets of nothing. In resin those hold liquid, so fill them in. */
function dropVoids({ verts, tris }) {
  const { piece, volume } = components(verts, tris); if (!volume.some((v) => v <= 0)) return { verts, tris };
  const at = new Int32Array(verts.length / 3).fill(-1), V = new Float32Array(verts.length), T = new Int32Array(tris.length); let nv = 0, nt = 0;
  for (let i = 0; i < tris.length; i += 3) if (volume[piece[tris[i]]] > 0) for (let k = 0; k < 3; k++) { const v = tris[i + k]; if (at[v] < 0) { V.set(verts.subarray(v * 3, v * 3 + 3), nv * 3); at[v] = nv++; } T[nt++] = at[v]; }
  return { verts: V.subarray(0, nv * 3), tris: T.subarray(0, nt) };
}

const flat = (list) => (Array.isArray(list[0]) ? list.flat() : list);      // [[x, y, z], ...] will do as well
/** Count edges that are not shared by exactly two faces running opposite ways. 0 = watertight. */
export function openEdges(mesh) {
  const verts = flat(mesh.verts), tris = flat(mesh.tris), nv = verts.length / 3, from = new Int32Array(nv + 1), to = new Int32Array(tris.length);
  // to: where the edges leaving each point go, from[point] and on
  for (let i = 0; i < tris.length; i++) from[tris[i] + 1]++; for (let v = 0; v < nv; v++) from[v + 1] += from[v];
  const fill = from.slice(); for (let i = 0; i < tris.length; i += 3) { const a = tris[i], b = tris[i + 1], c = tris[i + 2]; to[fill[a]++] = b; to[fill[b]++] = c; to[fill[c]++] = a; }
  let bad = 0; const times = (a, b, first = from[a]) => { let n = 0; for (let i = first; i < from[a + 1]; i++) if (to[i] === b) n++; return n; };
  for (let a = 0; a < nv; a++) for (let i = from[a]; i < from[a + 1]; i++) { const b = to[i], n = times(a, b); if ((n !== 1 && times(a, b, i) !== n) || (n === 1 && times(b, a) === 1)) continue; bad++; }
  return bad;
}

export function writeStl(mesh) {
  const verts = flat(mesh.verts), tris = flat(mesh.tris), n = tris.length / 3, out = new DataView(new ArrayBuffer(84 + 50 * n));
  [...'Mini Muster. Units: millimetres. License: CC BY-NC-SA 4.0, not for sale.'].forEach((c, i) => out.setUint8(i, c.charCodeAt(0)));
  out.setUint32(80, n, true);
  for (let t = 0, o = 84; t < n; t++, o += 50) {
    const a = tris[t * 3] * 3, b = tris[t * 3 + 1] * 3, c = tris[t * 3 + 2] * 3, ax = verts[a], ay = verts[a + 1], az = verts[a + 2], bx = verts[b], by = verts[b + 1], bz = verts[b + 2], cx = verts[c], cy = verts[c + 1], cz = verts[c + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az, wx = cx - ax, wy = cy - ay, wz = cz - az, x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.hypot(x, y, z) || 1;
    out.setFloat32(o, x / l, true); out.setFloat32(o + 4, y / l, true); out.setFloat32(o + 8, z / l, true);
    out.setFloat32(o + 12, ax, true); out.setFloat32(o + 16, ay, true); out.setFloat32(o + 20, az, true);
    out.setFloat32(o + 24, bx, true); out.setFloat32(o + 28, by, true); out.setFloat32(o + 32, bz, true);
    out.setFloat32(o + 36, cx, true); out.setFloat32(o + 40, cy, true); out.setFloat32(o + 44, cz, true);
  }
  return out.buffer;
}

const SPECK = 0.05; // unit³: about 0.00004 mm³ at 8 mm, far below anything that prints
/** How many separate parts a mesh of manifold's has, if every one is clearly more than a speck; otherwise 0. */
function partCount({ numProp, vertProperties, triVerts, mergeFromVert }) {
  if (mergeFromVert?.length) return 0;
  const { volume } = components(vertProperties, triVerts, numProp); let n = 0, least = Infinity, holes = 0;      // six times the volume, for all of these
  for (let i = 0; i < volume.length; i++) { const v = volume[i]; if (v > 0) { n++; least = Math.min(least, v); } else if (v <= 0) holes += v; }      // a pocket shut inside is a piece inside out
  return n === 1 || !holes ? (least + holes > 12 * SPECK ? n : 0) : 0;
}

/**
 * Do two sheets of a figure meet along an edge above height y? Tidying can leave that: the ends of the edge are two points each, at the very
 * same place, and once those are welded four triangles share it. Points in one place stay together when the figure is turned, so turning
 * it will not help. Pockets do not count, as those are dropped.
 */
function pinched({ numProp, vertProperties: p, triVerts: t }, y) {
  const row = new Map(), at = new Map(), edges = new Set();      // at: the points that are not alone, and which of them stands for all
  for (let i = 0; i < p.length; i += numProp) {
    const l = row.get(p[i]), j = l?.find((k) => p[k + 1] === p[i + 1] && p[k + 2] === p[i + 2]);
    if (!l) row.set(p[i], [i]); else if (j === undefined) l.push(i); else { at.set(i, j); at.set(j, j); }
  }
  if (!at.size) return false;
  const { piece, volume } = components(p, t.map((v) => (at.get(v * numProp) ?? v * numProp) / numProp), numProp);
  const apart = (i, j) => Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1], p[i + 2] - p[j + 2]) > 0.01;
  for (let i = 0; i < t.length; i++) {
    const a = t[i] * numProp, b = t[i % 3 === 2 ? i - 2 : i + 1] * numProp, c = t[i % 3 ? i - 1 : i + 2] * numProp;
    if (!at.has(a) || !at.has(b) || Math.min(p[a + 1], p[b + 1]) < y || !apart(a, b) || !apart(b, c) || !apart(c, a) || !(volume[piece[at.get(a) / numProp]] > SPECK)) continue;
    const e = at.get(a) * p.length + at.get(b); if (edges.has(e)) return true; edges.add(e);
  }
  return false;
}

/**
 * @param M      manifold-3d module, or null to fall back to overlapping closed shells
 * @param solids posed parts from bakeParts
 * @param opts   {mm: scale, mount: 'pins' | 'base' | 'none', press: how far to trim the soles, simplify: merge flat areas to within this (units)}
 * @returns {{stl:ArrayBuffer, size:number[], triangles:number, pieces:number|null, solid:boolean}}
 */
export function buildStl(M, solids, opts = {}) {
  const plan = planMount(solids, opts), scale = (opts.mm ?? 8) / EYE_H;
  const describe = (mesh, pieces, solid) => {
    const { verts } = mesh, size = [0, 1, 2].map((d) => { let a = Infinity, b = -Infinity; for (let i = d; i < verts.length; i += 3) { const v = verts[i]; if (v < a) a = v; if (v > b) b = v; } return b - a; });
    return { stl: writeStl(mesh), size, triangles: mesh.tris.length / 3, pieces, solid };
  };
  // Flatten the soles a touch: pressed into a base, or trimmed for pins and glue.
  const level = plan.drop + (plan.kind === 'base' ? 0 : opts.press ?? PRESS), floor = plan.solids.length ? plan.drop - plan.depth : level;

  // Later tries: merge away the sliver triangles the union leaves where parts graze (welding at mm scale can tear
  // them), lightly and then a little more firmly; last, both turned a hair and tidied firmly again.
  const shared = []; let fused = null, plain = null, stuck = false;      // what every try starts from: worked out once, by the first that needs it
  if (M) try { for (const nudge of [0, 0.01, 'tidy', 'tidy2', 'tidy3']) {
    if (nudge === 0.01 && stuck) continue;
    const bin = [], keep = (s) => (bin.push(s), s), share = (s) => (shared.push(s), s);
    try {
      // Where parts only graze, the union can leave a speck with no volume to speak of: it is not a part, drop it. Taking the figure
      // apart is slow, so that is only done if its mesh has anything near as small. m: the mesh of the last one, count: how many parts it had, 0 if not known.
      let m = null, count = 0;
      const despeck = (f) => {
        if ((count = partCount(m = f.getMesh()))) return f;
        const bits = f.decompose(), big = bits.filter((b) => keep(b).volume() >= SPECK); if (big.length === bits.length) { count = big.length; return f; }
        const rest = share(M.Manifold.union(big)); m = rest.getMesh(); return rest;
      };
      let fig = (fused ??= despeck(share(M.Manifold.union(solids.map((s) => keep(solidOf(M, s)))))));
      if (opts.simplify && typeof nudge !== 'string') fig = plain ??= share(fig.simplify(opts.simplify));     // the tidy tries have their own
      if (nudge === 'tidy3') fig = keep(keep(fig.rotate([0, 0.017, 0])).simplify(0.04));
      else if (nudge === 'tidy' || nudge === 'tidy2') fig = keep(fig.simplify(nudge === 'tidy' ? 0.002 : 0.02)); else if (nudge) fig = keep(fig.rotate([0, nudge, 0]));
      if (plan.kind === 'base') fig = keep(fig.translate([0, -PRESS, 0]));
      fig = keep(fig.trimByPlane([0, 1, 0], plan.kind === 'base' ? plan.drop - plan.depth / 2 : level));
      if (plan.solids.length) fig = keep(M.Manifold.union([fig, ...plan.solids.map((h) => keep(solidOf(M, h)))]));
      fig = despeck(fig);
      // On the last try manifold drops and scales it, so its own welded float32 vertices are what gets written.
      if (typeof nudge === 'string') m = keep(keep(fig.translate([0, -floor, 0])).scale(scale)).getMesh();
      const mesh = typeof nudge === 'string' ? finish(strip(m), m.triVerts, 1, 0) : finish(strip(m), m.triVerts, scale, floor);
      if (fig.status() === 'NoError' && mesh.tris.length && openEdges(mesh) === 0) return describe(mesh, count || fig.decompose().filter((l) => keep(l).volume() >= SPECK).length, true);
      if (nudge === 0 && !plan.solids.length) stuck = pinched(fig.getMesh64(), level + 1);
    } catch (e) { console.warn('Could not fuse the figure', e); } finally { for (const s of bin) s.delete(); }
  } } finally { for (const s of shared) s.delete(); }
  const pos = [], idx = [];
  for (const s of [...solids, ...plan.solids]) { const o = pos.length / 3; for (const v of s.pos) pos.push(v); for (const i of s.idx) idx.push(i + o); }
  return describe(finish(pos, idx, scale, Math.min(floor, plan.drop)), null, false);
}
const strip = (m) => { if (m.numProp === 3) return m.vertProperties; const o = []; for (let i = 0; i < m.vertProperties.length; i += m.numProp) o.push(m.vertProperties[i], m.vertProperties[i + 1], m.vertProperties[i + 2]); return o; };
