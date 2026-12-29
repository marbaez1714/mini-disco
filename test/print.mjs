// Every pose and hundreds of random outfits and poses must export as one watertight, correctly sized STL.
import Module from 'manifold-3d';
import { Rig, grab, HANDLES, BONES } from '../src/rig.js';
import { POSES, STAND } from '../src/poses.js';
import { BUILDS, partsFor, TYPES, WARDROBE } from '../src/wardrobe.js';
import { bakeParts, buildStl, lowest, planMount } from '../src/solid.js';
import { Vector3 } from 'three';
const M = await Module(); M.setup();
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)];
const rig = new Rig();
export function readStl(buf) {
  const d = new DataView(buf), n = d.getUint32(80, true), edges = new Map(); let flat = 0, vol = 0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  if (buf.byteLength !== 84 + 50 * n) throw new Error('size');
  for (let i = 0; i < n; i++) {
    const v = [0, 1, 2].map((k) => [0, 1, 2].map((a) => d.getFloat32(84 + i * 50 + 12 + k * 12 + a * 4, true))), key = v.map((p) => p.join());
    if (new Set(key).size < 3) flat++;
    for (const p of v) p.forEach((c, a) => { if (!Number.isFinite(c)) throw new Error('nan'); lo[a] = Math.min(lo[a], c); hi[a] = Math.max(hi[a], c); });
    vol += (v[0][0] * (v[1][1] * v[2][2] - v[1][2] * v[2][1]) - v[0][1] * (v[1][0] * v[2][2] - v[1][2] * v[2][0]) + v[0][2] * (v[1][0] * v[2][1] - v[1][1] * v[2][0])) / 6;
    for (let k = 0; k < 3; k++) { const e = key[k] + '|' + key[(k + 1) % 3]; edges.set(e, (edges.get(e) ?? 0) + 1); }
  }
  let open = 0; for (const [e, c] of edges) { const [a, b] = e.split('|'); if (c !== 1 || edges.get(b + '|' + a) !== 1) open++; }
  return { n, open, flat, vol, lo, hi };
}
const outfits = []; // every item at least once with every pose later, random mixes otherwise
const BITS = ['foreL', 'foreR', 'handL', 'handR', 'shinL', 'shinR', 'jaw', 'earL', 'earR'];
const mods = () => ({ ...(rnd() < 0.15 && { clown: true }), ...(rnd() < 0.15 && { zombie: { missing: BITS.filter(() => rnd() < 0.25) } }) });
const mix = () => ({ ...Object.fromEntries(TYPES.map((t) => [t, WARDROBE[t].none && rnd() < 0.25 ? null : pick(Object.keys(WARDROBE[t].items))])), build: pick(Object.keys(BUILDS)), mods: mods() });
let n = 0, bad = 0, loose = 0, slow = 0, tris = [];
function check(label, outfit, opt) {
  const parts = partsFor(outfit), low = lowest(rig, parts);
  if (low < 0) { rig.bones.hips.position.y -= low; rig.group.updateMatrixWorld(true); }
  const solids = bakeParts(rig, parts), t = performance.now(), r = buildStl(M, solids, opt), ms = performance.now() - t, f = readStl(r.stl);
  slow = Math.max(slow, ms); tris.push(f.n); n++; const alone = buildStl(M, solids, { ...opt, mount: 'none' }); if (alone.pieces !== 1) { loose++; if (loose < 8) console.log('LOOSE', label, JSON.stringify(outfit), alone.pieces); }
  const why = [!r.solid && 'fallback', r.pieces !== 1 && r.pieces + ' pieces', f.open && f.open + ' open edges', f.flat && 'flat tris', !(f.vol > 0) && 'volume', Math.abs(f.lo[2]) > 1e-3 && 'z0 ' + f.lo[2]].filter(Boolean);
  if (why.length) { bad++; if (bad < 15) console.log('FAIL', label, JSON.stringify(outfit), JSON.stringify(opt), why.join()); }
  return { f, solids };
}
const land = (p) => (o) => { rig.set(p.pose); rig.bones.hips.position.y += p.air - lowest(rig, partsFor(o)); rig.group.updateMatrixWorld(true); };
for (const [k, p] of Object.entries({ ...POSES, stand: STAND })) {
  const o = { hair: 'crop', hat: null, top: 'shirt', bottom: 'trousers', shoes: 'boots', extra: null, build: 'average' };
  land(p)(o); const { solids, f } = check(k, o, { mm: 8, mount: 'pins' }), plan = planMount(solids, { mm: 8, mount: 'pins' });
  const touching = [...new Set(solids.filter((s) => s.pos.some((v, i) => i % 3 === 1 && v < 0.8)).map((s) => s.bone))];
  console.log(k.padEnd(9), 'touches:', touching.join(' ') || 'air', '| pins:', plan.pins, '| mm', f.hi.map((h, i) => (h - f.lo[i]).toFixed(1)).join(' x '));
  for (let i = 0; i < 40; i++) { const m = mix(); land(p)(m); check(k, m, { mm: pick([6, 8, 10, 28]), mount: pick(['pins', 'base', 'none']) }); }
}
// Yank every handle about at random, the way a five-year-old would.
let nan = 0;
for (let i = 0; i < 400; i++) {
  const m = mix(); land(pick(Object.values(POSES)))(m);
  for (let k = 0; k < 6; k++) { grab.view = new Vector3(rnd() - 0.5, rnd() * 0.4, rnd() - 0.5).normalize(); const g = grab(rig, pick(Object.keys(HANDLES))), d = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(90); for (let s = 1; s <= 6; s++) g(d.clone().multiplyScalar(s / 6)); }
  if (BONES.some((b) => !rig.bones[b].quaternion.toArray().every(Number.isFinite))) { nan++; continue; }
  check('yank', m, { mm: pick([6, 8, 10, 28]), mount: pick(['pins', 'base']) });
}
tris.sort((a, b) => a - b);
console.log(`${n} exports, ${bad} failed, ${nan} broken poses, ${loose} with loose parts, slowest ${slow.toFixed(0)} ms, triangles ${tris[0]}-${tris.at(-1)} (median ${tris[tris.length >> 1]})`);
process.exit(bad || nan || loose ? 1 : 0);
