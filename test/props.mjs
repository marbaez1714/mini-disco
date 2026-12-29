// BODY=Male|Female|Heavy node test/props.mjs [--all] [--poses=stand,sit,...] [--hold=mug/phone,/stick] [--wear=tshirt+trousers] [--time] [--part=1/4]
// Props on one body: every solid is closed, and each pose exports with the app's own settings as ONE closed piece.
// --hold: what is in the left/right hand (default: every grip of each prop in both hands; mug alone is its first grip); --all runs every library pose; --wear dresses
// the figure. Standing and Walking must have room for some grip of every prop. Says where a prop is in the way of the body or the floor (`crowded`). --mesh=file.json writes the posed
// meshes instead, for src/base/bases/costume_sheet.py to render. --part=1/4 runs the first of four shares, to run them side by side.
import Module from 'manifold-3d';
import { writeFileSync } from 'node:fs';
import { buildStl, EYE_H } from '../src/solid.js';
import { inspect, solidify } from '../src/skin/mesh.js';
import { Body, LOOK } from '../src/skin2/body.js';
import { fitting, GRIPS, holdAll, PROPS, tidyHold, WEB } from '../src/skin2/props.js';
import { land } from '../src/skin2/retarget.js';
import { posesFor } from './poses.mjs';

const args = process.argv.slice(2), opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const EXPORT = { mm: (32 / 96.57) * EYE_H, mount: 'none', press: 0 };      // as makeStl in src/skin2/app.js
const body = new Body(), every = posesFor((opt('wear') ?? '').split('+').filter(Boolean));
const [part, parts] = (opt('part') ?? '1/1').split('/').map(Number);
const names = (args.includes('--all') ? Object.keys(every) : (opt('poses') ?? 'standing').split(',')).filter((_, i) => i % parts === part - 1);
for (const n of names) if (!every[n]) { console.log('no such pose:', n, '\n', Object.keys(every).join(' ')); process.exit(2); }
const sets = (opt('hold')?.split(',') ?? GRIPS.map((p) => `${p}/${p}`)).map((t) => { const [l, r] = t.split('/'), h = tidyHold({ l, r }); if ((l && !h.l) || (r && !h.r)) { console.log('no such prop:', t, '\n', GRIPS.join(' ')); process.exit(2); } return h; });
body.wear((opt('wear') ?? '').split('+').filter(Boolean));

function openEdges(buf) {
  const d = new DataView(buf), n = d.getUint32(80, true), edges = new Map();
  for (let i = 0; i < n; i++) {
    const key = [0, 1, 2].map((k) => [0, 1, 2].map((a) => d.getFloat32(84 + i * 50 + 12 + k * 12 + a * 4, true)).join());
    for (let k = 0; k < 3; k++) { const e = key[k] + '|' + key[(k + 1) % 3]; edges.set(e, (edges.get(e) ?? 0) + 1); }
  }
  let open = 0; for (const [e, c] of edges) { const [a, b] = e.split('|'); if (c !== 1 || edges.get(b + '|' + a) !== 1) open++; }
  return open;
}

let bad = 0, runs = 0, slow = 0; const meshes = [], away = [];
const M = opt('mesh') ? null : await Module(); M?.setup();
for (const n of names) {
  body.set(body.handed.lost ? land(body, every[n]) : every[n]); const idx = body.worn.idx;
  if (n === 'standing' || n === 'walk') for (const id of Object.keys(PROPS)) for (const s of 'lr') if (!body.handed.lost?.['arm_' + s] && !fitting(body, s, id).length) { bad++; console.log(`  PROBLEM ${LOOK} ${n}: no room for any grip of the ${id} in hand ${s}`); }
  for (const set of sets) {
    const t = performance.now(), held = holdAll(body, set); slow = Math.max(slow, performance.now() - t); const pos = body.figure();      // the hands close round what they hold
    const label = `${LOOK} ${set.l || '-'}/${set.r || '-'} ${body.wearing.join('+') || 'bare'} ${n}`, solids = [...held.l, ...held.r];
    for (const s of 'lr') if (set[s] && !body.handed.lost?.['arm_' + s] ) { if (!held[s].length) { bad++; console.log(`  PROBLEM ${label}: the ${set[s]} is gone`); } if (body.crowded[s]) away.push(`${n} ${s} ${set[s]}`); }
    for (const s of solids) { const i = inspect(s); if (i.badEdges || (i.pieces !== 1 && s.part !== WEB)) { bad++; console.log(`  PROBLEM ${label}: a solid with ${i.badEdges} open edges, ${i.pieces} pieces`); } }
    if (!M) {
      const P = [...pos], I = [...idx]; for (const s of solids) { const o = P.length / 3; P.push(...s.pos); for (const i of s.idx) I.push(i + o); }
      meshes.push({ body: LOOK, wear: `${set.l}/${set.r}`, pose: n, pos: P.map((v) => +v.toFixed(3)), idx: I }); continue;
    }
    let r; for (const h of [0.2, 0.23, 0.27]) { const s = solidify({ pos, idx }, h, 0.01); r = buildStl(M, [{ pos: s.pos, idx: s.idx, bone: 'hips', type: 'body' }, ...solids.map((x) => ({ ...x, bone: 'hand', type: 'prop' }))], EXPORT); if (r.solid && r.pieces === 1) break; }
    runs++; const open = openEdges(r.stl);
    if (!r.solid || r.pieces !== 1 || open) { bad++; console.log(`  PROBLEM ${label}: closed ${r.solid}, ${r.pieces} pieces, ${open} open edges`); }
  }
}
if (opt('mesh')) writeFileSync(opt('mesh'), JSON.stringify(meshes));
const tally = {}; for (const a of away) { const id = a.split(' ')[2]; tally[id] = (tally[id] ?? 0) + 1; }
if (away.length) console.log(`${LOOK}: ${body.wearing.join('+') || 'bare'}: in the way ${away.length} times (${Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(', ')})${args.includes('--list') ? `: ${away.join(', ')}` : ''}`);
if (args.includes('--time')) console.log(`slowest placing of both props: ${slow.toFixed(1)} ms`);
console.log(bad ? `${LOOK}: ${bad} PROBLEMS` : `${LOOK}: ${M ? `all ${runs} exports are one closed piece` : 'meshes written'}`);
process.exit(bad ? 1 : 0);
