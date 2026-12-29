// BODY=Male|Female|Heavy node test/costumes-inside.mjs [skirt+boots,jacket+tshirt,...] [--poses=hero,sit]
// Finds cloth turned inside out: looks at the posed mesh from 26 sides and adds up where the first thing seen is the inside
// of the surface. Says how much (cm2 on the 180 cm man, the worst side, without its outermost 2 mm) and where. The bare body is measured the same way.
import { Body, LOOK } from '../src/skin2/body.js';
import { Poser } from '../src/skin2/pose.js';
import { library } from '../src/skin2/retarget.js';
const args = process.argv.slice(2), CM = 96.57 / 180, PX = 0.4, body = new Body(), lib = library(new Poser(body)), only = args.find((a) => a.startsWith('--poses='))?.slice(8).split(',');
const every = Object.entries({ standing: lib.stand, ...Object.fromEntries(lib.list.map((p) => [p.id, p.pose])) }).filter(([n]) => !only || only.includes(n));
const dirs = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) { const l = Math.hypot(x, y, z); dirs.push([x / l, y / l, z / l]); }
export function inside(P, idx) {
  let worst = { cm2: 0 };
  for (const D of dirs) {
    const h = Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; let U = c(h, D); const l = Math.hypot(...U); U = U.map((v) => v / l); const V = c(D, U);
    const n = P.length / 3, u = new Float32Array(n), v = new Float32Array(n), w = new Float32Array(n); let u0 = 1e9, v0 = 1e9, u1 = -1e9, v1 = -1e9;
    for (let i = 0; i < n; i++) { const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], d = (q) => (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]); u[i] = d(U) / PX; v[i] = d(V) / PX; w[i] = d(D); u0 = Math.min(u0, u[i]); v0 = Math.min(v0, v[i]); u1 = Math.max(u1, u[i]); v1 = Math.max(v1, v[i]); }
    const W = Math.ceil(u1 - u0) + 2, H = Math.ceil(v1 - v0) + 2, Z = new Float32Array(W * H).fill(-1e9), F = new Int32Array(W * H);
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, e] = [idx[t], idx[t + 1], idx[t + 2]], ax = u[a] - u0, ay = v[a] - v0, bx = u[b] - u0, by = v[b] - v0, ex = u[e] - u0, ey = v[e] - v0, area = (bx - ax) * (ey - ay) - (by - ay) * (ex - ax); if (Math.abs(area) < 1e-6) continue;
      for (let y = Math.max(0, Math.ceil(Math.min(ay, by, ey))); y <= Math.max(ay, by, ey); y++) for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, ex))); x <= Math.max(ax, bx, ex); x++) {
        const s = ((x - ax) * (ey - ay) - (y - ay) * (ex - ax)) / area, r = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area; if (s < 0 || r < 0 || s + r > 1) continue;
        const d = w[a] + s * (w[b] - w[a]) + r * (w[e] - w[a]), k = y * W + x; if (d > Z[k]) { Z[k] = d; F[k] = area > 0 ? 0 : t + 1; }
      }
    }
    const hits = new Map(); let count = 0; for (let k = W; k < F.length - W; k++) if (F[k] && F[k - 1] && F[k + 1] && F[k - W] && F[k + W]) { const f = F[k]; count++; hits.set(f - 1, (hits.get(f - 1) ?? 0) + 1); }
    const cm2 = count * (PX / CM) ** 2; if (cm2 > worst.cm2) worst = { cm2, dir: D, tris: [...hits].sort((a, b) => b[1] - a[1]) };
  }
  return worst;
}
for (const set of (args.find((a) => !a.startsWith('--')) ?? 'none').split(',')) {
  body.wear(set.split('+')); const idx = body.worn.idx, S = body.worn, found = [];
  for (const [n, pose] of every) {
    body.set(pose); const P = body.skin(S), r = inside(P, idx); if (r.cm2 < 2) continue;
    const i = idx[r.tris[0][0]] * 3; found.push([r.cm2, `${n} ${r.cm2.toFixed(0)} (from ${r.dir.map((v) => Math.sign(v)).join(',')} at rest [${[0, 1, 2].map((k) => (S.pos[i + k] / CM).toFixed(0))}])`]);
  }
  console.log(`${LOOK} ${set}: inside showing, cm2: ${found.sort((a, b) => b[0] - a[0]).map((f) => f[1]).join('; ') || 'none'}`);
}
