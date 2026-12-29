import Module from 'manifold-3d';
import { BUILDS, partsFor, TYPES, WARDROBE } from '../src/wardrobe.js';
import { volume } from '../src/geo.js';
const m = await Module(); m.setup();
let n = 0, bad = 0; const seen = new Set(), thin = [];
const base = { hair: 'crop', hat: null, top: 'shirt', bottom: 'trousers', shoes: null, extra: null, build: 'average' }, outfits = [base];
for (const t of TYPES) for (const i of Object.keys(WARDROBE[t].items)) for (const build of Object.keys(BUILDS)) outfits.push({ ...base, [t]: i, build }, { ...base, hat: 'cap', [t]: i, build });
for (const o of outfits) for (const p of partsFor(o)) {
  if (p.wrap || seen.has(p.geo)) continue; seen.add(p.geo); n++;
  let err = ''; const v = volume(p.geo);
  try { const s = new m.Manifold(new m.Mesh({ numProp: 3, vertProperties: new Float32Array(p.geo.pos), triVerts: new Uint32Array(p.geo.idx) }));
    if (s.status() !== 'NoError' || s.volume() <= 0) err = s.status() + ' v' + s.volume(); } catch (e) { err = e.message; }
  if (err || !(v > 0)) { bad++; console.log('BAD', JSON.stringify(o), p.bone, p.color, err, v); }
}
console.log(n, 'solids checked,', bad, 'bad');
if (bad) process.exit(1);
