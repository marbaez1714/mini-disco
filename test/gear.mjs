// BODY=Male|Female|Heavy node test/gear.mjs [hazmat,hardhat,...]
// Hard pieces (helmets, mask, pads: src/skin2/gear.js) in every library pose: how much each changes shape before the floor
// flattens it, how much of it the floor flattens, and how deep a hand or the shoulders and back go into it. In cm on the 180 cm man.
import { Body, LOOK } from '../src/skin2/body.js';
import { GARMENTS } from '../src/skin2/costumes.js';
import { posesFor } from './poses.mjs';

const CM = 96.57 / 180, body = new Body();
const wear = process.argv[2]?.split(',') ?? Object.keys(GARMENTS).filter((k) => GARMENTS[k].solid || Object.values(GARMENTS[k].parts ?? {}).some((p) => p.solid));
/** How deep p is inside a closed solid: by winding number, then the distance to its nearest face plane within the face's reach. */
function deep(P, tris, p) {
  let sum = 0, near = Infinity;
  for (const t of tris) {
    const [a, b, c] = t.map((v) => [P[v * 3] - p[0], P[v * 3 + 1] - p[1], P[v * 3 + 2] - p[2]]), A = Math.hypot(...a), B = Math.hypot(...b), C = Math.hypot(...c), dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const n = [b[1] * c[2] - b[2] * c[1], b[2] * c[0] - b[0] * c[2], b[0] * c[1] - b[1] * c[0]]; sum += 2 * Math.atan2(dot(a, n), A * B * C + dot(a, b) * C + dot(a, c) * B + dot(b, c) * A);
    for (const k of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]]) near = Math.min(near, Math.hypot(...[0, 1, 2].map((q) => k[0] * a[q] + k[1] * b[q] + k[2] * c[q])));
  }
  return sum > 2 * Math.PI ? near : 0;
}
/** A solid of its own that must keep its shape: helmets, pads. The skirt (255) only counts as one so that nothing around holds it. */
const hard = (l) => l > 1 && l < 255;
let bad = 0;
for (const set of wear) {
  body.wear(set.split('+')); const poses = Object.entries(posesFor(set.split('+'))).map(([id, pose]) => ({ id, pose })); const d = body.worn, pieces = new Map(), edges = new Map();
  for (let v = 0; v < d.count; v++) if (hard(d.lump[v])) { if (!pieces.has(d.lump[v])) pieces.set(d.lump[v], []); pieces.get(d.lump[v]).push(v); }
  for (let t = 0; t < d.idx.length; t += 3) { const l = d.lump[d.idx[t]]; if (hard(l)) { if (!edges.has(l)) edges.set(l, []); edges.get(l).push([d.idx[t], d.idx[t + 1], d.idx[t + 2]]); } }
  const say = { shape: [], floor: [], hand: [], trunk: [] };
  for (const { id, pose } of poses) {
    body.set(pose); const lift = 60; body.bones.pelvis.position.y += lift; const F = body.skin(d); body.bones.pelvis.position.y -= lift; const P = body.skin(d), S = body.skin(); let shape = 0, floor = 0, hand = 0, trunk = 0;
    for (const [l, vs] of pieces) {
      for (const a of vs) { floor = Math.max(floor, lift - F[a * 3 + 1]); for (const b of vs) if (b > a) { const len = (Q) => Math.hypot(...[0, 1, 2].map((q) => Q[a * 3 + q] - Q[b * 3 + q])); shape = Math.max(shape, Math.abs(len(F) - len(d.pos))); } }
      if (body.names[d.main[vs[0]]] === 'head') for (let v = 0; v < body.data.count; v++) {
        const n = body.names[body.data.main[v]]; if (/^(head|neck)/.test(n)) continue;
        const x = deep(P, edges.get(l), [S[v * 3], S[v * 3 + 1], S[v * 3 + 2]]); if (/^(hand|lowerarm)/.test(n)) hand = Math.max(hand, x); else trunk = Math.max(trunk, x);
      }
    }
    for (const [k, x] of Object.entries({ shape, floor, hand, trunk })) if (x / CM > (k === 'shape' ? 0.05 : 0.3)) say[k].push([id, x / CM]);
  }
  const top = (l) => l.sort((a, b) => b[1] - a[1]).slice(0, 9).map(([id, x]) => `${id} ${x.toFixed(k2(x))}`).join(', ') || 'none', k2 = (x) => (x < 1 ? 2 : 1);
  if (!/tail|mohawk|beard|moustache|clown/.test(set) && say.shape.some(([, x]) => x > 0.5)) bad++;      // hair, beards and pom-poms give way
  console.log(`${LOOK} ${set}: ${pieces.size} hard pieces\n  change of shape: ${top(say.shape)}\n  flattened by the floor: ${top(say.floor)}\n  hand or forearm inside headgear: ${top(say.hand)}\n  shoulders or back inside headgear: ${top(say.trunk)}`);
}
process.exit(bad ? 1 : 0);
