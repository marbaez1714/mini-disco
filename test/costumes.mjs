// BODY=Male|Female|Heavy node test/costumes.mjs [--all] [--every] [--poses=stand,sit,...] [--wear=tshirt+shorts] [--mesh=file.json]
// Costumes (see `sets` below; --every for all combinations) on one body: the dressed mesh is closed, and each pose exports
// with the app's own settings as ONE closed piece. --all runs every library pose; --mesh writes the posed meshes for
// src/base/bases/costume_sheet.py to render, without the export check.
import Module from 'manifold-3d';
import { writeFileSync } from 'node:fs';
import { buildStl, EYE_H } from '../src/solid.js';
import { inspect, solidify } from '../src/skin/mesh.js';
import { Body, LOOK } from '../src/skin2/body.js';
import { GARMENTS, tidy } from '../src/skin2/costumes.js';
import { land } from '../src/skin2/retarget.js';
import { posesFor } from './poses.mjs';

const args = process.argv.slice(2), opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const EXPORT = { mm: (32 / 96.57) * EYE_H, mount: 'none', press: 0 };      // as makeStl in src/skin2/app.js
const body = new Body(), ids = Object.keys(GARMENTS);
// Every valid combination is a lot (thousands), so unless --every is given: each piece alone, and the mixes that touch each
// other: every top with every bottom, jacket and pair of shoes; every hairstyle and helmet together and with what is round the neck.
const slot = (x) => Object.keys(GARMENTS).filter((g) => GARMENTS[g].slot === x), pairs = (...lists) => lists.reduce((all, l) => all.flatMap((s) => l.map((x) => [...s, x])), [[]]);
const same = new Set(), worth = () => [[], ...ids.map((x) => [x]), ...pairs(slot('top'), slot('bottom')), ...pairs(slot('bottom'), slot('feet')), ...pairs(slot('over'), slot('top'), slot('bottom'), slot('feet')),
  ...pairs(slot('back'), [...slot('over'), ...slot('top'), ...slot('hair'), 'dungarees']),
  ...pairs(slot('head'), slot('hair')), ...pairs(slot('head'), [...slot('over'), 'hoodie']), ...pairs(slot('hair'), [...slot('over'), 'hoodie']), ...pairs(slot('beard'), [...slot('head'), ...slot('over'), 'hoodie', 'long', 'afro'])].filter((s) => { const k = tidy(s).sort().join(); return !same.has(k) && same.add(k); });
const combos = () => Array.from({ length: 2 ** ids.length }, (_, k) => ids.filter((_, i) => (k >> i) & 1)).filter((s) => tidy(s).length === s.length);
const sets = opt('wear') !== undefined ? opt('wear').split(',').map((s) => s.split('+').filter((x) => ids.includes(x))) : args.includes('--every') ? combos() : worth();
let every = posesFor();
const [part, of] = (opt('part') ?? '1/1').split('/').map(Number), names = (args.includes('--all') ? Object.keys(every) : (opt('poses') ?? 'standing').split(',')).filter((_, i) => i % of === part - 1);      // --part=1/3: a third of the poses, to run side by side
for (const n of names) if (n !== 'rest' && !every[n]) { console.log('no such pose:', n, '\n', Object.keys(every).join(' ')); process.exit(2); }

function openEdges(buf) {
  const d = new DataView(buf), n = d.getUint32(80, true), edges = new Map();
  for (let i = 0; i < n; i++) {
    const key = [0, 1, 2].map((k) => [0, 1, 2].map((a) => d.getFloat32(84 + i * 50 + 12 + k * 12 + a * 4, true)).join());
    for (let k = 0; k < 3; k++) { const e = key[k] + '|' + key[(k + 1) % 3]; edges.set(e, (edges.get(e) ?? 0) + 1); }
  }
  let open = 0; for (const [e, c] of edges) { const [a, b] = e.split('|'); if (c !== 1 || edges.get(b + '|' + a) !== 1) open++; }
  return open;
}

let bad = 0, runs = 0; const meshes = [];
const M = opt('mesh') ? null : await Module(); M?.setup();
for (const set of sets) {
  body.wear(set); every = posesFor(set);
  const raw = inspect(body.worn), label = `${LOOK} ${set.join('+') || 'none'}`, tall = {};
  console.log(`${label}: ${raw.verts} points, ${raw.tris} triangles, ${raw.pieces} piece, ${raw.badEdges} open edges`);
  if (raw.badEdges || raw.pieces !== 1 + new Set(Array.from(body.worn.lump ?? []).filter((x) => x > 1)).size + (body.worn.drape ? 1 : 0)) bad++;      // hard pieces are solids of their own, and so are both legs under a skirt
  for (const n of names) {
    const pose = n === 'rest' ? body.rest() : every[n];
    body.set(body.handed.lost ? land(body, pose) : pose);
    if (!M) { meshes.push({ body: LOOK, wear: set.join('+'), pose: n, pos: Array.from(body.skin(body.worn), (v) => +v.toFixed(3)), idx: [...body.worn.idx] }); continue; }
    let r, h, open;
    for (h of [0.2, 0.23, 0.27]) { const s = solidify({ pos: body.skin(body.worn), idx: body.worn.idx }, h, 0.01); r = buildStl(M, [{ pos: s.pos, idx: s.idx, bone: 'hips', type: 'body' }], EXPORT); if (r.solid && r.pieces === 1) break; }
    runs++; open = openEdges(r.stl); tall[n] = r.size[1];
    if (!r.solid || r.pieces !== 1 || open) { bad++; console.log(`  PROBLEM ${label} ${n}: closed ${r.solid}, ${r.pieces} pieces, ${open} open edges`); }
  }
}
if (opt('mesh')) writeFileSync(opt('mesh'), JSON.stringify(meshes));
console.log(bad ? `${LOOK}: ${bad} PROBLEMS` : `${LOOK}: ${M ? `all ${runs} exports are one closed piece` : 'meshes written'}`);
process.exit(bad ? 1 : 0);
