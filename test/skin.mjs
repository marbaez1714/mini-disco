// node test/skin.mjs          checks the CPU skinning matches three.js, exports all 26 poses (and 2 at the joint limits)
//                             through solid.js buildStl, then builds test/style-skin.html (served at /style-skin)
// node test/skin.mjs --deep   also proves what goes to manifold has no self-crossings (slower)
// node test/skin.mjs --page   only builds the page
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import Module from 'manifold-3d';
import { Rig } from '../src/rig.js';
import { EXTREME } from './skin-poses.js';
import { POSES } from '../src/poses.js';
import { buildStl } from '../src/solid.js';
import { Vector3 } from 'three';
import { bodyLowest, bodySolids, loadBody, skinnedMesh, skinPositions } from '../src/skin/skin.js';
import { inspect, selfIntersections } from '../src/skin/mesh.js';

const args = process.argv.slice(2);
if (!args.includes('--page')) {
  const M = await Module(); M.setup();
  const body = loadBody(), raw = inspect(body);
  console.log(`body: ${raw.verts} vertices, ${raw.tris} triangles, ${raw.pieces} piece, ${raw.badEdges} open edges, genus ${(2 - raw.euler) / 2}`);
  // The CPU skinning used for export must match what three.js draws (applyBoneTransform mirrors the shader).
  { const rig = new Rig().set(POSES.hail.pose), mesh = skinnedMesh(rig), cpu = skinPositions(rig, body), v = new Vector3(); let err = 0;
    mesh.updateMatrixWorld(true); mesh.skeleton.update();
    for (let i = 0; i < body.count; i++) { mesh.applyBoneTransform(i, v.fromArray(body.pos, i * 3)); err = Math.max(err, v.distanceTo(new Vector3().fromArray(cpu, i * 3))); }
    console.log(`CPU skinning vs three.js SkinnedMesh (hail): largest difference ${err.toExponential(1)} units`); }
  console.log('pose        watertight pieces triangles    ms  | skinned mesh crossings -> after solidify');
  let bad = 0, slow = 0;
  for (const [id, p] of Object.entries({ ...POSES, ...EXTREME })) {
    const rig = new Rig().set(p.pose); rig.bones.hips.position.y -= bodyLowest(rig, body); rig.group.updateMatrixWorld(true);
    const t = performance.now(), solids = bodySolids(rig, { body }), r = buildStl(M, solids, { mm: 8, mount: 'none' }), ms = performance.now() - t;
    slow = Math.max(slow, ms);
    const stl = readStl(r.stl), tight = r.solid && stl.open === 0 && stl.vol > 0;
    const before = selfIntersections({ pos: skinPositions(rig, body), idx: body.idx }).count;
    const after = args.includes('--deep') ? selfIntersections(solids[0]).count : '-';
    if (!tight || r.pieces !== 1 || (after !== '-' && after > 0)) bad++;
    console.log(`${id.padEnd(11)} ${String(tight).padEnd(10)} ${String(r.pieces).padEnd(6)} ${String(r.triangles).padStart(9)} ${ms.toFixed(0).padStart(5)}  | ${String(before).padStart(5)} -> ${after}   (pockets filled ${solids[0].pockets}, nodes fixed ${solids[0].fixed}, ${r.size.map((v) => v.toFixed(2)).join(' x ')} mm)`);
  }
  console.log(bad ? `${bad} PROBLEMS` : 'all 26 poses (+2 at the joint limits): one watertight piece', `| slowest ${slow.toFixed(0)} ms`);
}

/** Read back a binary STL: open edges and volume. */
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

const o = await build({ entryPoints: ['test/skin-page.js'], bundle: true, format: 'iife', write: false });
writeFileSync('test/style-skin.html', `<!DOCTYPE html><meta charset=utf-8><title>skinned mannequin</title><style>body{margin:0;padding:10px;background:#23393b;color:#fff;font:600 18px 'Arial Narrow',sans-serif}h2{font-size:17px;margin:8px 0 3px}canvas{display:block}</style><body><script>${o.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
console.log('view: http://127.0.0.1:4174/style-skin');
