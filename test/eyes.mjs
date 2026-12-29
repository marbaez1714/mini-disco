// BODY=Male|Female|Heavy node test/eyes.mjs [--runs=6]
// The eyes of the mascot heads (src/skin2/eyes.js): a costume keeps the ones it was made with until they are shuffled, every way to look and every size leaves closed pieces with
// both pupils standing out of their eyes, other clothes drop them, and figures with random ones export as ONE closed piece.
import Module from 'manifold-3d';
import { buildStl, EYE_H } from '../src/solid.js';
import { inspect, solidify } from '../src/skin/mesh.js';
import { Body, LOOK } from '../src/skin2/body.js';
import { tidy } from '../src/skin2/costumes.js';
import { EYE_WEAR, eyes, randomEyes } from '../src/skin2/eyes.js';
import { MODES } from '../src/skin2/modes.js';
import { land } from '../src/skin2/retarget.js';
import { posesFor } from './poses.mjs';

const EXPORT = { mm: (32 / 96.57) * EYE_H, mount: 'none', press: 0 }, runs = +(process.argv.find((a) => a.startsWith('--runs='))?.slice(7) ?? 6), M = await Module(); M.setup();
let bad = 0; const oops = (...a) => { bad++; console.log('  PROBLEM', LOOK, ...a); }, mascots = Object.keys(MODES).filter((id) => MODES[id].gaze);
if (tidy(['zombie', 'gaze_l-up']).includes('gaze_l-up') || tidy(['gaze_l-up']).length) oops('eyes without a mascot');
if (tidy(['shark', 'gaze_l-up', 'gaze_l-down']).join() !== 'gaze_l-down,shark') oops('two ways to look at once');
{ // how far each pupil stands out of an eye as large as the bear's, in cm
  const at = [4.3, 2.4, 11.6], size = [3.2, 3.4, 2.8], K = { small: 0.75, normal: 1, big: 1.2 };
  for (const gaze of ['ahead', 'left', 'upleft', 'up', 'upright', 'right', 'downright', 'down', 'downleft']) for (const eye in K) for (const pupil of ['small', 'normal', 'big']) {
    const all = eyes({ at, size, pupil: [1.5, 1.5, 1.2] }, { l: { gaze, eye, pupil }, r: { gaze, eye, pupil } });
    [0, 1].forEach((i) => { const mid = [0, 1, 2].map((q) => all[i].pts.reduce((s, p) => s + p[q], 0) / all[i].pts.length), out = Math.max(...all[i + 2].pts.map((p) => { const q = p.map((x, k) => x - mid[k]); return Math.hypot(...q) * (1 - 1 / Math.hypot(...q.map((x, k) => x / size[k] / K[eye]))); })); if (!(out > 0.3 && out < 1)) oops(gaze, eye, pupil, `stands out ${out.toFixed(2)} cm`); });
  }
}
for (const id of mascots) {
  const body = new Body(undefined, [id]), poses = posesFor([id]); body.wear([id]); const plain = body.worn;
  for (const x of Object.keys(EYE_WEAR)) {
    body.wear([id, x]); const { pieces } = inspect(body.worn); if (body.worn === plain) oops(id, x, 'changes nothing');
    if (body.worn.count !== plain.count || pieces !== inspect(plain).pieces || !body.worn.pos.every(Number.isFinite)) oops(id, x, 'other pieces than before');
  }
  let set = [id]; for (let n = 0; n < runs; n++) {
    set = tidy(randomEyes(set)); const [name, pose] = Object.entries(poses)[(n * 7) % Object.keys(poses).length]; body.wear(set).set(land(body, pose));
    let r; for (const h of [0.2, 0.23, 0.27]) { const s = solidify({ pos: body.figure(), idx: body.worn.idx }, h, 0.01); r = buildStl(M, [{ pos: s.pos, idx: s.idx, bone: 'hips', type: 'body' }], EXPORT); if (r.solid && r.pieces === 1) break; }
    if (!r.solid || r.pieces !== 1) oops(set.join('+'), name, `closed ${r.solid}, ${r.pieces} pieces`);
  }
}
console.log(bad ? `${LOOK}: ${bad} PROBLEMS` : `${LOOK}: the eyes of ${mascots.join(', ')} are fine`); process.exit(bad ? 1 : 0);
