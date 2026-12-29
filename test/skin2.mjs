// node test/skin2.mjs [--all] [--save]
// Checks the skinned body (?skin=1): the baked mesh is closed, the standing pose has the eyes at 8 mm scale height, and
// the four review poses (and with --all every library pose, retargeted) export through solidify + manifold as ONE
// closed piece. --save writes the review STLs to test/tmp/.
import Module from 'manifold-3d';
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildStl, EYE_H } from '../src/solid.js';
import { inspect } from '../src/skin/mesh.js';
import { solidify } from '../src/skin/mesh.js';
import { Body } from '../src/skin2/body.js';
import { Poser } from '../src/skin2/pose.js';
import { recipes } from '../src/skin2/recipes.js';
import { library } from '../src/skin2/retarget.js';

const args = process.argv.slice(2);
const M = await Module(); M.setup();
const body = new Body(), poser = new Poser(body), lib = library(poser);
const raw = inspect({ pos: body.data.pos, idx: body.data.idx });
console.log(`body: ${raw.verts} vertices, ${raw.tris} triangles, ${raw.pieces} piece, ${raw.badEdges} open edges, genus ${(2 - raw.euler) / 2}`);
body.set(lib.stand);
const eye = body.carry('head', body.data.marks.eye_l).y;
console.log(`standing: eyes at ${eye.toFixed(2)} units (8 mm scale expects ${EYE_H}; export scales by ${(EYE_H / eye).toFixed(4)}), lowest point ${body.lowest().toFixed(3)}`);
const MM = 8 * EYE_H / eye;

/** Read back a binary STL: triangles, open edges, volume. */
function readStl(buf) {
  const d = new DataView(buf), n = d.getUint32(80, true), edges = new Map(); let vol = 0;
  for (let i = 0; i < n; i++) {
    const v = [0, 1, 2].map((k) => [0, 1, 2].map((a) => d.getFloat32(84 + i * 50 + 12 + k * 12 + a * 4, true))), key = v.map((p) => p.join());
    vol += (v[0][0] * (v[1][1] * v[2][2] - v[1][2] * v[2][1]) - v[0][1] * (v[1][0] * v[2][2] - v[1][2] * v[2][0]) + v[0][2] * (v[1][0] * v[2][1] - v[1][1] * v[2][0])) / 6;
    for (let k = 0; k < 3; k++) { const e = key[k] + '|' + key[(k + 1) % 3]; edges.set(e, (edges.get(e) ?? 0) + 1); }
  }
  let open = 0; for (const [e, c] of edges) { const [a, b] = e.split('|'); if (c !== 1 || edges.get(b + '|' + a) !== 1) open++; }
  return { n, open, vol };
}

const review = recipes(poser, lib), poses = { ...review, ...(args.includes('--all') ? Object.fromEntries(lib.list.map((p) => [p.id, p.pose])) : {}) };
let bad = 0;
console.log('pose                 closed pieces triangles  size (mm)            ms');
for (const [id, p] of Object.entries(poses)) {
  const t = performance.now();
  body.set(p);
  const s = solidify({ pos: body.skin(), idx: body.data.idx }, 0.3);
  const r = buildStl(M, [{ pos: s.pos, idx: s.idx, bone: 'hips', type: 'body' }], { mm: MM, mount: 'none' });
  const stl = readStl(r.stl), ok = r.solid && r.pieces === 1 && stl.open === 0 && stl.vol > 0;
  if (!ok) bad++;
  console.log(`${id.padEnd(20)} ${String(ok).padEnd(6)} ${String(r.pieces).padEnd(6)} ${String(r.triangles).padStart(9)}  ${r.size.map((v) => v.toFixed(2)).join(' x ').padEnd(20)} ${(performance.now() - t).toFixed(0)}`);
  if (args.includes('--save') && id in review) { mkdirSync('test/tmp', { recursive: true }); writeFileSync(`test/tmp/skin2-${id.replace(/\W+/g, '-').toLowerCase()}.stl`, Buffer.from(r.stl)); }
}
console.log(bad ? `${bad} PROBLEMS` : `all ${Object.keys(poses).length} poses: one closed piece each`);
process.exit(bad ? 1 : 0);
