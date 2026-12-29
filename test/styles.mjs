// node test/styles.mjs fine smooth ...   -> checks each style prints, and builds test/style-<names>.html
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import Module from 'manifold-3d';
import { Rig } from '../src/rig.js';
import { POSES } from '../src/poses.js';
import { bakeParts, buildStl, lowest } from '../src/solid.js';
const names = process.argv.slice(2), M = await Module(); M.setup();
for (const n of names) {
  const s = (await import(`../styles/${n}.js`)).default; let bad = 0;
  s.parts.forEach((p, i) => { if (p.wrap) return; try { const g = new M.Manifold(new M.Mesh({ numProp: 3, vertProperties: new Float32Array(p.geo.pos), triVerts: new Uint32Array(p.geo.idx) })); if (g.status() !== 'NoError' || !(g.volume() > 0)) throw new Error(g.status() + ' volume ' + g.volume()); } catch (e) { bad++; console.log(`  part ${i} (${p.bone}, ${p.color}): ${e.message}`); } });
  const out = [];
  for (const [k, p] of Object.entries(POSES)) { const rig = new Rig().set(p.pose); rig.bones.hips.position.y -= lowest(rig, s.parts); rig.group.updateMatrixWorld(true);
    const r = buildStl(M, bakeParts(rig, s.parts), { mm: 8, mount: 'none' }); if (!r.solid || r.pieces !== 1) { bad++; out.push(`${k}: ${r.solid ? r.pieces + ' pieces' : 'not watertight'}`); } else out.push(r.triangles); }
  console.log(n, bad ? `${bad} PROBLEMS` : 'ok', '| parts', s.parts.length, '| exported triangles per pose:', out.join(', '));
}
const id = names.join('-');
const o = await build({ stdin: { contents: names.map((n, i) => `import s${i} from './styles/${n}.js';`).join('') + `import { show } from './test/styles-page.js'; show([${names.map((_, i) => 's' + i)}]);`, resolveDir: '.' }, bundle: true, format: 'iife', write: false });
writeFileSync(`test/style-${id}.html`, `<!DOCTYPE html><meta charset=utf-8><title>${id}</title><style>body{margin:0;padding:10px;background:#23393b;color:#fff;display:grid;gap:4px;font:600 18px 'Arial Narrow',sans-serif}h2{grid-column:1/-1;font-size:20px;margin:8px 0 2px}canvas{display:block}</style><body><script>${o.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
console.log(`view: http://127.0.0.1:4174/style-${id}`);
