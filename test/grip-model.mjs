// BODY=Male|Female|Heavy node test/grip-model.mjs
// The grips must not depend on how the body's mesh happens to be numbered: after a change to the model its points may come in any order.
// This shuffles them all, says where the hand's points went (as src/base/bases/bake.py does), and checks that every grip is just the same.
import { Body, loadBody, LOOK } from '../src/skin2/body.js';
import { GRIPS, holdAll } from '../src/skin2/props.js';
import { Poser } from '../src/skin2/pose.js';
import { library } from '../src/skin2/retarget.js';

const hold = (body, pose) => GRIPS.map((id) => { body.set(pose); const held = holdAll(body, { l: id, r: id }); body.figure(); return ['l', 'r'].map((s) => ({ solids: held[s], grip: body.grips[s] })); });
const lib = library(new Poser(new Body())), poses = [lib.stand, lib.list.find((p) => p.id === 'carry').pose], was = poses.map((p) => hold(new Body(), p));
const b = loadBody(), n = b.count, to = Array.from({ length: n }, (_, i) => i); let seed = 7; for (let i = n - 1; i > 0; i--) { seed = (seed * 16807) % 2147483647; const j = seed % (i + 1); [to[i], to[j]] = [to[j], to[i]]; }
for (const [k, v] of Object.entries(b)) if (ArrayBuffer.isView(v) && k !== 'idx' && v.length % n === 0) { const size = v.length / n, old = v.slice(); for (let i = 0; i < n; i++) for (let c = 0; c < size; c++) v[to[i] * size + c] = old[i * size + c]; }
b.idx = b.idx.map((v) => to[v]); const moved = (x) => (typeof x === 'number' ? to[x] : Array.isArray(x) ? x.map(moved) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, moved(v)]))); b.hand = moved(b.hand);
let worst = 0, bad = 0;
const fresh = new Body(); fresh.data = { ...fresh.data }; fresh.worn = fresh.handed = fresh.data;      // a new object, so that nothing measured on the old numbers is used
poses.forEach((p, i) => hold(fresh, p).forEach((sides, k) => sides.forEach(({ solids, grip }, s) => {
  const old = was[i][k][s]; if (!grip !== !old.grip || solids.length !== old.solids.length) { bad++; return; } if (!grip) return;
  for (const [f, a] of [...grip.fingers, grip.thumb].entries()) a.forEach((x, j) => { worst = Math.max(worst, Math.abs(x - ([...old.grip.fingers, old.grip.thumb][f][j]))); });
})));
if (worst > 1) bad++;
console.log(`${LOOK}: with its points renumbered the hand holds all ${GRIPS.length} grips ${bad ? 'DIFFERENTLY' : 'the same'}, at most ${worst.toFixed(2)} degrees off`); process.exit(bad ? 1 : 0);
