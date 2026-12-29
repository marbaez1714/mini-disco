// Clipping check. `node test/clip.mjs app` (the app's wardrobe) or `node test/clip.mjs blend-a` (a style in styles/).
// Three kinds of clipping, each measured on the baked figure in every preset pose plus random yanks:
//  poke   - at rest, an island of one part's surface showing through the part around it (a hair tip through a cap)
//  expose - surface that is buried at rest comes out when posed (a sleeve end through the shoulder, skin through a cuff)
//  sink   - a hand or leg passing into the body, another limb, or the gear (volume of overlap)
// Prints the worst offenders and exits 1 if anything is over the limits.
// test/look.mjs imports `measure` to run the same check on one outfit at a time.
import Module from 'manifold-3d';
import { pathToFileURL } from 'node:url';
import { Vector3 } from 'three';
import { Rig, grab, HANDLES, BONES, unclip } from '../src/rig.js';
import { POSES, STAND } from '../src/poses.js';
import { bakeParts, lowest } from '../src/solid.js';

const POKE = [1.5, 40], EXPOSE = 2.5, SINK = 4, UNDER = 0.85; // unit² island, unit² of surface, unit³ of overlap, share buried at rest
const args = process.argv.slice(2), verbose = args.includes('-v'), names = args.filter((a) => !a.startsWith('-'));
const M = await Module(); M.setup();
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)];

// --- point in solid: cast along +x, count crossings, with triangles binned on a y/z grid ---------------------
const CELL = 1.5;
function prep(g) {
  const { pos, idx } = g, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); }
  const grid = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const ys = [0, 1, 2].map((k) => pos[idx[t + k] * 3 + 1]), zs = [0, 1, 2].map((k) => pos[idx[t + k] * 3 + 2]);
    for (let a = Math.floor(Math.min(...ys) / CELL); a <= Math.floor(Math.max(...ys) / CELL); a++)
      for (let b = Math.floor(Math.min(...zs) / CELL); b <= Math.floor(Math.max(...zs) / CELL); b++) {
        const k = a * 100003 + b; (grid.get(k) ?? grid.set(k, []).get(k)).push(t);
      }
  }
  return { pos, idx, lo, hi, grid };
}
function inside(s, x, y, z) {
  if (x < s.lo[0] || y < s.lo[1] || z < s.lo[2] || x > s.hi[0] || y > s.hi[1] || z > s.hi[2]) return false;
  const list = s.grid.get(Math.floor(y / CELL) * 100003 + Math.floor(z / CELL)); if (!list) return false;
  let n = 0; const { pos, idx } = s;
  for (const t of list) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ay = pos[a + 1] - y, az = pos[a + 2] - z, by = pos[b + 1] - y, bz = pos[b + 2] - z, cy = pos[c + 1] - y, cz = pos[c + 2] - z;
    const u = by * cz - bz * cy, v = cy * az - cz * ay, w = ay * bz - az * by; // barycentric weights in the y/z plane
    if ((u < 0 || v < 0 || w < 0) && (u > 0 || v > 0 || w > 0)) continue;
    const d = u + v + w; if (!d) continue;
    if ((u * pos[a] + v * pos[b] + w * pos[c]) / d > x) n++;
  }
  return n % 2 === 1;
}
/** For every triangle of every part: area, and whether its centre is buried in another part. */
function survey(solids) {
  const ps = solids.map(prep), J = 1e-4;
  return solids.map((g, i) => {
    const out = [];
    for (let t = 0; t < g.idx.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => g.idx[t + k] * 3), P = g.pos;
      const x = (P[a] + P[b] + P[c]) / 3 + J * 0.7, y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3 + J * 0.3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3 + J * 0.5;
      const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
      const area = Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]) / 2;
      const by = ps.findIndex((s, j) => j !== i && inside(s, x, y, z));
      out.push({ area, buried: by >= 0, by });
    }
    return out;
  });
}
/** Islands of uncovered surface wholly ringed by buried surface. */
function islands(g, tri) {
  const edgeTris = new Map(), n = tri.length, seen = new Uint8Array(n), found = [];
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    const a = g.idx[t * 3 + k], b = g.idx[t * 3 + (k + 1) % 3], key = a < b ? a + ',' + b : b + ',' + a;
    (edgeTris.get(key) ?? edgeTris.set(key, []).get(key)).push(t);
  }
  const nb = (t) => [0, 1, 2].flatMap((k) => { const a = g.idx[t * 3 + k], b = g.idx[t * 3 + (k + 1) % 3]; return edgeTris.get(a < b ? a + ',' + b : b + ',' + a).filter((u) => u !== t); });
  if (!tri.some((q) => q.buried)) return found;
  for (let t = 0; t < n; t++) {
    if (seen[t] || tri[t].buried) continue;
    const stack = [t], comp = []; seen[t] = 1;
    while (stack.length) { const u = stack.pop(); comp.push(u); for (const v of nb(u)) if (!seen[v] && !tri[v].buried) { seen[v] = 1; stack.push(v); } }
    const area = comp.reduce((s, u) => s + tri[u].area, 0), total = tri.reduce((s, q) => s + (q.buried ? 0 : q.area), 0);
    if (comp.length < n && area < total * 0.5) found.push(area);
  }
  return found;
}

// --- overlap volume between limb groups -----------------------------------------------------------------------
const GROUPS = (p) => {
  const side = p.bone.slice(-1), b = p.bone.replace(/[LR]$/, '');
  if (p.bone === 'handR' && p.type === 'extra') return 'gear'; // a carried case is its own thing
  if (b === 'fore' || b === 'hand') return 'arm' + side;
  if (b === 'shin' || b === 'foot') return 'leg' + side;
  if (b === 'thigh') return 'thigh' + side;
  if (b === 'arm') return 'upper' + side;
  return 'body';
};
const PAIRS = [['armL', 'body'], ['armR', 'body'], ['armL', 'armR'], ['armL', 'legL'], ['armL', 'legR'], ['armR', 'legL'], ['armR', 'legR'],
  ['armL', 'thighL'], ['armL', 'thighR'], ['armR', 'thighL'], ['armR', 'thighR'], ['legL', 'legR'], ['legL', 'thighR'], ['legR', 'thighL'],
  ['legL', 'body'], ['legR', 'body'], ['gear', 'body'], ['gear', 'legL'], ['gear', 'legR'], ['gear', 'thighL'], ['gear', 'thighR'], ['gear', 'armL'], ['upperL', 'upperR']];
function sinks(solids, parts) {
  const by = {};
  solids.forEach((g, i) => { const k = GROUPS(parts[i]); (by[k] ??= []).push(new M.Manifold(new M.Mesh({ numProp: 3, vertProperties: new Float32Array(g.pos), triVerts: new Uint32Array(g.idx) }))); });
  const U = Object.fromEntries(Object.entries(by).map(([k, l]) => [k, M.Manifold.union(l)]));
  const out = [];
  for (const [a, b] of PAIRS) if (U[a] && U[b]) { const v = U[a].intersect(U[b]).volume(); if (v > 0.05) out.push([a + '/' + b, v]); }
  return out;
}

// --- cases ----------------------------------------------------------------------------------------------------
async function cases(name) {
  if (name !== 'app') { const s = (await import(`../styles/${name}.js`)).default; return [{ label: name, parts: s.parts, gear: s.clear ?? [] }]; }
  const { partsFor, gearFor, BUILDS, WARDROBE, TYPES } = await import('../src/wardrobe.js');
  const base = { hair: 'crop', hat: null, top: 'jacket', bottom: 'trousers', shoes: 'boots', extra: null, build: 'average' }, out = [];
  for (const t of TYPES) for (const k of Object.keys(WARDROBE[t].items)) out.push({ label: `${t}:${k}`, outfit: { ...base, [t]: k } });
  for (const k of Object.keys(WARDROBE.hair.items)) for (const h of Object.keys(WARDROBE.hat.items)) out.push({ label: `hair:${k}+${h}`, outfit: { ...base, hair: k, hat: h } });
  for (const b of ['slim', 'stocky']) out.push({ label: 'build:' + b, outfit: { ...base, top: 'coat', extra: 'satchel', build: b } });
  return out.map((c) => ({ ...c, parts: partsFor(c.outfit), gear: gearFor(c.outfit), girth: BUILDS[c.outfit.build].girth }));
}
const label = (p, i) => `${p.bone}/${p.color}#${i}`;
const rig = new Rig();
const poseList = () => {
  const out = Object.entries({ stand: STAND, ...POSES }).map(([k, p]) => ({ k, set: () => { rig.set(p.pose); unclip(rig); } }));
  for (let i = 0; i < 24; i++) {
    const p = pick(Object.values(POSES)), moves = [];
    for (let k = 0; k < 4; k++) moves.push({ view: new Vector3(rnd() - 0.5, rnd() * 0.4, rnd() - 0.5).normalize(), h: pick(Object.keys(HANDLES)), d: new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(60) });
    out.push({ k: 'yank' + i, set: () => { rig.set(p.pose); unclip(rig); for (const m of moves) { grab.view = m.view; const g = grab(rig, m.h); for (let s = 1; s <= 4; s++) g(m.d.clone().multiplyScalar(s / 4)); } rig.group.updateMatrixWorld(true); } });
  }
  return out;
};

/** Measure one case { label, parts, gear?, girth? }: counts into totals { poke, expose, sink }, lines into report as [size, text]. */
export function measure(c, totals, report) {
  {
    rig.gear = c.gear ?? []; rig.girth = c.girth ?? 1;
    rig.set(STAND.pose); unclip(rig);
    const rest = survey(bakeParts(rig, c.parts));
    // Only a part that is all but hidden at rest (skin under a sleeve, hair under a cap) must stay hidden when posed.
    const under = rest.map((tri) => { const all = tri.reduce((s, q) => s + q.area, 0); return tri.reduce((s, q) => s + (q.buried ? q.area : 0), 0) >= all * UNDER; });
    rest.forEach((tri, i) => { if (c.parts[i].eye) return; for (const a of islands(bakeParts(rig, [c.parts[i]])[0], tri)) if (a > POKE[0] && a < POKE[1]) { totals.poke++; report.push([a, `${c.label} stand poke ${label(c.parts[i], i)} ${a.toFixed(1)} u²`]); } });
    for (const p of poseList()) {
      p.set(); const low = lowest(rig, c.parts); rig.bones.hips.position.y -= low; rig.group.updateMatrixWorld(true);
      if (BONES.some((b) => !rig.bones[b].quaternion.toArray().every(Number.isFinite))) continue;
      const solids = bakeParts(rig, c.parts), now = survey(solids);
      now.forEach((tri, i) => {
        if (c.parts[i].eye || c.parts[i].wrap || !under[i]) return;
        // Surface that was hidden under a different colour and now shows. Same colour (trousers between the legs) is just cloth.
        const a = tri.reduce((s, q, t) => s + (rest[i][t].buried && !q.buried && c.parts[rest[i][t].by].color !== c.parts[i].color ? q.area : 0), 0);
        if (a > EXPOSE) { totals.expose++; report.push([a, `${c.label} ${p.k} expose ${label(c.parts[i], i)} ${a.toFixed(1)} u²`]); }
      });
      for (const [pair, v] of sinks(solids, c.parts)) if (v > SINK) { totals.sink++; report.push([v, `${c.label} ${p.k} sink ${pair} ${v.toFixed(1)} u³`]); }
    }
  }
}
export { M };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let worst = 0; const report = [];
  for (const name of names.length ? names : ['app']) {
    const totals = { poke: 0, expose: 0, sink: 0 };
    for (const c of await cases(name)) measure(c, totals, report);
    console.log(`${name}: ${totals.poke} pokes, ${totals.expose} exposed, ${totals.sink} sinks`);
    worst += totals.poke + totals.expose + totals.sink;
  }
  report.sort((a, b) => b[0] - a[0]);
  for (const [, line] of report.slice(0, verbose ? 400 : 40)) console.log('  ' + line);
  process.exit(worst ? 1 : 0);
}
