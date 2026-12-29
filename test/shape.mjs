// BODY=Male|Female|Heavy node test/shape.mjs [--all] [--part=1/4]      (parts can run side by side)
// Body proportions (src/skin2/shape.js): every slider at both ends, and mixes of them, bare and dressed. The soles stay on the floor, each
// piece of clothing closes (and touches itself along no side), every library pose can be worked out, and dressed figures export as ONE closed piece. Where a
// skirt or the tails of a coat are sewn on, the front does not dip in towards the crotch, an umbrella keeps its cloth and its strap apart,
// and in a hero landing a dress stays round both thighs. --all exports every pose.
import Module from 'manifold-3d';
import { Ray, Vector3 } from 'three';
import { buildStl, EYE_H } from '../src/solid.js';
import { inspect, solidify } from '../src/skin/mesh.js';
import { Body, LOOK } from '../src/skin2/body.js';
import { GARMENTS } from '../src/skin2/costumes.js';
import { Poser } from '../src/skin2/pose.js';
import { onShow, PROPS } from '../src/skin2/props.js';
import { library } from '../src/skin2/retarget.js';
import { SHAPE } from '../src/skin2/shape.js';

const EXPORT = { mm: (32 / 96.57) * EYE_H, mount: 'none', press: 0 }, all = process.argv.includes('--all'), M = await Module(); M.setup();
const end = (k, but = {}) => ({ ...Object.fromEntries(Object.entries(SHAPE).map(([id, { range }]) => [id, range[k]])), ...but }), ends = Object.entries(SHAPE).flatMap(([id, { range }]) => range.map((v) => ({ [id]: v })));
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, mix = () => Object.fromEntries(Object.entries(SHAPE).map(([id, { range: [a, b] }]) => [id, a + (b - a) * rnd()]));
const shapes = [...ends, end(0), end(1), end(0, { build: 130, waist: 140, hips: 130 }), end(1, { build: 80, waist: 80, hips: 80 }), { shoulders: 125, hips: 80, waist: 80 }, { shoulders: 80, hips: 130, waist: 140 }, ...Array.from({ length: 6 }, mix)];
const outfits = [[], ['tshirt', 'trousers', 'boots', 'bob'], ['jacket', 'longsleeve', 'skirt', 'shoes', 'long'], ['hazmat'], ['hoodie', 'shorts', 'shoes', 'hardhat', 'backpack', 'fullbeard'], ['coat', 'dress', 'boots', 'knight']];
const TORN = ['zombie', 'trousers', 'boots'];      // on a short shin a torn hem comes down to the rim of the boot
const CM = 96.57 / 180, DIP = 0.4, BARE = 0.15, mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
/** How far the edge a skirt hangs from goes in at the middle of the front, next to the sides of it, in cm. Looks along the edge, not only at its points: on a large body those are far apart. */
const dip = ({ pos, drape: { rim } }) => { const at = rim.flatMap((v, i) => [0, 0.25, 0.5, 0.75].map((t) => [0, 2].map((k) => (pos[v * 3 + k] * (1 - t) + pos[rim[(i + 1) % rim.length] * 3 + k] * t) / CM))).map(([x, z]) => [Math.abs(x), z]).filter(([x, z]) => z > 0 && x < 10); return mean(at.filter(([x]) => x > 5).map((p) => p[1])) - mean(at.filter(([x]) => x < 2).map((p) => p[1])); };
/** Whether the strap of this umbrella lies round its cloth, with some to spare at both ends. */
const rolled = ([cloth, , strap]) => { const [a, b] = [cloth, strap].map(({ pts }) => pts.map((p) => p.y)); return Math.max(...a) > Math.max(...b) + 1 && Math.min(...a) < Math.min(...b) - 1; };
/** How much of the thighs shows that a dress covers standing (the upper 70% of that): the share of the skin there with no cloth further out from the bone. */
const bare = (b) => {
  const { idx, parts, pos, main, drape: { grid, rim } } = b.worn, P = b.skin(b.worn), H = b.data.head, at = (v) => new Vector3().fromArray(P, v * 3), hung = new Set([...grid.flat(), ...rim]), hem = mean(grid.at(-1).map((v) => pos[v * 3 + 1])), far = 0.7 * (H.thigh_l.y - hem) / (H.thigh_l.y - H.calf_l.y), cloth = [], ray = new Ray(), hit = new Vector3(); let all = 0, open = 0;
  const sides = Array.from({ length: idx.length / 3 }, (_, t) => Array.from(idx.slice(t * 3, t * 3 + 3))); for (const f of sides) if (f.some((v) => hung.has(v))) cloth.push(f.map(at));
  sides.forEach((f, t) => {
    if (parts[t] || !f.every((v) => /^thigh/.test(b.names[main[v]]))) return; const s = pos[f[0] * 3] > 0 ? 'l' : 'r', A = b.at('thigh_' + s), way = b.at('calf_' + s).sub(A), [p, q, r] = f.map(at), mid = p.clone().add(q).add(r).divideScalar(3), k = mid.clone().sub(A).dot(way) / way.lengthSq(); if (k < 0.15 || k > far) return;
    const area = q.sub(p).cross(r.sub(p)).length(); all += area; ray.origin.copy(mid); ray.direction.copy(mid).sub(A.addScaledVector(way, k)).normalize(); if (!cloth.some((c) => ray.intersectTriangle(...c, false, hit))) open += area;
  });
  return open / all;
};
const body = new Body({}), was = body.data; let bad = 0, runs = 0; const oops = (...a) => { bad++; console.log('  PROBLEM', LOOK, ...a); };
const [part, of] = (process.argv.find((a) => a.startsWith('--part='))?.slice(7) ?? '1/1').split('/').map(Number), mine = shapes.filter((_, i) => i % of === part - 1);
for (const shape of mine) {
  const tag = JSON.stringify(shape); body.wear([]).reshape(shape); const low = Math.min(...body.data.pos.filter((_, i) => i % 3 === 1));
  if (!body.data.pos.every(Number.isFinite) || Math.abs(low) > 1e-3) oops(tag, 'soles at', low);
  for (const id of ['coat', 'skirt', 'dress']) { const d = dip(body.wear([id]).worn); if (!(d < DIP)) oops(tag, id, `the front dips in ${d.toFixed(1)} cm`); }
  for (const id of ['', 'muscle', 'gnome']) { body.wear([id].filter(Boolean)); for (const g of Object.keys(PROPS.umbrella.grips)) { const u = onShow(body, `umbrella:${g}`).solids, long = -Math.min(...u.flatMap((x) => x.pts.map((p) => p.y))); if (!rolled(u) || !rolled(PROPS.umbrella.solids({ length: long * 0.75 }))) oops(tag, id, `umbrella:${g} is crumpled, ${long.toFixed(1)} long`); } }
  body.wear([]); let lib; try { lib = library(new Poser(new Body(shape))); } catch (e) { oops(tag, 'poses', e.message); continue; }
  { const show = bare(body.wear(['dress']).set(lib.list.find((p) => p.id === 'hero').pose)); if (process.env.BARE) console.log('bare', show.toFixed(3)); if (!(show < BARE)) oops(tag, 'dress', `hero: ${Math.round(show * 100)}% of the thighs is bare`); body.wear([]); }
  if ([lib.stand, ...lib.list.map((p) => p.pose)].some((p) => ![...p.root, ...Object.values(p.q).flat()].every(Number.isFinite))) oops(tag, 'a pose is not a number');
  for (const set of [...Object.keys(GARMENTS).map((g) => [g]), ...outfits, TORN]) {
    try {
      body.wear(set); const raw = inspect(body.worn), want = 1 + new Set(Array.from(body.worn.lump ?? []).filter((x) => x > 1)).size + (body.worn.drape ? 1 : 0);
      if (raw.badEdges || raw.pieces !== want || !body.worn.pos.every(Number.isFinite)) oops(tag, set.join('+'), `${raw.badEdges} open edges, ${raw.pieces} pieces instead of ${want}`);
    } catch (e) { oops(tag, set.join('+'), e.message); }
  }
  for (const set of outfits) for (const p of [{ id: 'standing', pose: lib.stand }, ...lib.list.filter((x) => all || ['hips', 'kneel', 'splits', 'hero'].includes(x.id))]) {
    let r; try { body.wear(set).set(p.pose); for (const h of [0.2, 0.23, 0.27]) { const s = solidify({ pos: body.figure(), idx: body.worn.idx }, h, 0.01); r = buildStl(M, [{ pos: s.pos, idx: s.idx, bone: 'hips', type: 'body' }], EXPORT); if (r.solid && r.pieces === 1) break; } } catch (e) { oops(tag, set.join('+'), p.id, e.message); continue; }
    runs++; if (!r.solid || r.pieces !== 1) oops(tag, set.join('+'), p.id, `closed ${r.solid}, ${r.pieces} pieces`);
  }
}
// the facets of a broad coat are so large that the back of it may be all that is found near a button (`ahead` in costumes.js)
if (part === 1) { const shape = end(1, { shoulders: 80, waist: 80 }), { parts, idx, pos } = body.wear([]).reshape(shape).wear(['coat']).worn; if (parts.some((p, t) => p === 'coat.buttons' && !(pos[idx[t * 3] * 3 + 2] > 0))) oops(JSON.stringify(shape), 'coat', 'a button is on the back'); }
if (body.wear([]).reshape({}).data !== was) oops('back at 100 it is not the same body');
console.log(bad ? `${LOOK}: ${bad} PROBLEMS` : `${LOOK}: ${mine.length} shapes, all ${runs} exports are one closed piece`);
process.exit(bad ? 1 : 0);
