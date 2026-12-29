// Which piece came off: node test/loose.mjs wear pose. Prints every separate part of the export: where it is and how large, and the parts of the figure near it.
import Module from 'manifold-3d';
import { buildStl, EYE_H } from '../src/solid.js';
import { solidify } from '../src/skin/mesh.js';
import { Body } from '../src/skin2/body.js';
import { land } from '../src/skin2/retarget.js';
import { posesFor } from './poses.mjs';
const [wear, pose] = process.argv.slice(2), set = wear.split('+'), body = new Body(); body.wear(set); body.set(land(body, posesFor(set)[pose]));
const M = await Module(); M.setup(); const mm = (32 / 96.57) * EYE_H, P = body.skin(body.worn), s = solidify({ pos: P, idx: body.worn.idx }, 0.2, 0.01), r = buildStl(M, [{ pos: s.pos, idx: s.idx, bone: 'hips', type: 'body' }], { mm, mount: 'none', press: 0 });
const d = new DataView(r.stl), n = d.getUint32(80, true), id = new Map(), at = [], up = [], find = (x) => { while (up[x] !== x) x = up[x]; return x; }, key = (o) => { const p = [0, 4, 8].map((k) => d.getFloat32(o + k, true)), k = p.join(); if (!id.has(k)) { id.set(k, at.length); up.push(at.length); at.push(p); } return id.get(k); };
for (let i = 0; i < n; i++) { const [a, b, c] = [12, 24, 36].map((k) => key(84 + i * 50 + k)); up[find(a)] = find(b); up[find(b)] = find(c); }
const g = new Map(); at.forEach((p, i) => { const k = find(i); if (!g.has(k)) g.set(k, []); g.get(k).push(p); });
for (const l of [...g.values()].sort((a, b) => b.length - a.length)) { const lo = [0, 1, 2].map((k) => Math.min(...l.map((p) => p[k]))), hi = [0, 1, 2].map((k) => Math.max(...l.map((p) => p[k]))); console.log(l.length, 'points', lo.map((x) => x.toFixed(2)).join(' '), 'to', hi.map((x) => x.toFixed(2)).join(' ')); }
let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let v = 0; v < P.length; v++) { lo[v % 3] = Math.min(lo[v % 3], P[v]); hi[v % 3] = Math.max(hi[v % 3], P[v]); } console.log('figure', lo.map((x) => x.toFixed(1)).join(' '), 'to', hi.map((x) => x.toFixed(1)).join(' '));
const parts = new Map(); body.worn.parts.forEach((p, t) => { const k = `${p}#${body.worn.lump[body.worn.idx[t * 3]]}`; if (!parts.has(k)) parts.set(k, [0, 0, 0, 0]); const a = parts.get(k); for (let q = 0; q < 3; q++) a[q] += P[body.worn.idx[t * 3] * 3 + q]; a[3]++; });
for (const [k, a] of parts) if (/rex|paws|head|body/.test(k)) console.log(k, a.slice(0, 3).map((x) => (x / a[3]).toFixed(1)).join(' '));
