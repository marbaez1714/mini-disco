// BODY=Male|Female|Heavy node test/noise.mjs [--runs=12] [--list] [--poses=ease,sit] [--part=1/3]
// BODY=Male|Female|Heavy node test/noise.mjs --export [--part=1/4] [--wear=tshirt+trousers,zombie]      (parts can run side by side)
// The Noise button (src/skin2/noise.js): every library pose, varied a number of times. Each version differs clearly from the pose and from the others, stands
// on the floor, keeps its feet and hands where they touch something, and does not sink further into itself than the pose did, measured on the skin itself.
// --list says what each pose is found to rest on. --export: a version of every pose in each outfit exports as ONE closed piece, if the pose itself does.
import { Body, LOOK } from '../src/skin2/body.js';
import { buried, contacts, noisy } from '../src/skin2/noise.js';
import { Poser } from '../src/skin2/pose.js';
import { library } from '../src/skin2/retarget.js';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d, runs = +arg('runs', 12), list = process.argv.includes('--list'), only = arg('poses', '').split(',').filter(Boolean);
let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const body = new Body(), poser = new Poser(body), lib = library(new Poser(new Body())), { count, main } = body.data;
const [part, of] = arg('part', '1/1').split('/').map(Number); let bad = 0; const oops = (...a) => { bad++; console.log('  PROBLEM', LOOK, ...a); };
const far = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s / count); };      // how far the skin moved, on average
if (process.argv.includes('--export')) {
  const { default: Module } = await import('manifold-3d'), { buildStl, EYE_H } = await import('../src/solid.js'), { solidify } = await import('../src/skin/mesh.js'), { land } = await import('../src/skin2/retarget.js'), { posesFor } = await import('./poses.mjs');
  const EXPORT = { mm: (32 / 96.57) * EYE_H, mount: 'none', press: 0 }, M = await Module(); M.setup(); let n = 0;
  const whole = (p) => { body.set(p); return [0.2, 0.23, 0.27].some((h) => { const s = solidify({ pos: body.figure(), idx: body.worn.idx }, h, 0.01), r = buildStl(M, [{ pos: s.pos, idx: s.idx, bone: 'hips', type: 'body' }], EXPORT); return r.solid && r.pieces === 1; }); };
  for (const wear of arg('wear', ',tshirt+trousers+shoes+crop,jacket+tshirt+skirt+boots+long,zombie+tshirt+shorts').split(',').map((x) => x.split('+').filter(Boolean))) {
    body.wear(wear); poser.measure();
    for (const [id, pose] of Object.entries(posesFor(wear)).filter(([id], i) => i % of === part - 1 && (!only.length || only.includes(id)))) {
      const from = body.handed.lost ? land(body, pose) : pose, p = noisy(poser, from, { random }); n++;
      if (Math.abs(body.set(p).lowest()) > 0.05) oops(wear.join('+'), id, 'off the floor'); if (!whole(p) && whole(from)) oops(wear.join('+') || 'bare', id, 'is not one closed piece', JSON.stringify(p));
    }
  }
  console.log(bad ? `${LOOK}: ${bad} PROBLEMS` : `${LOOK}: all ${n} versions export as one closed piece`); process.exit(bad ? 1 : 0);
}
let worst = Infinity, slow = 0;
for (const { id, pose } of [{ id: 'standing', pose: lib.stand }, ...lib.list].filter((_, i) => i % of === part - 1)) {
  if (only.length && !only.includes(id)) continue;
  body.set(pose); const plain = body.skin().slice(), t = contacts(poser), base = buried(body, plain), low = body.lowest(), made = [], moved = [];
  const spots = ['l', 'r'].flatMap((s) => [t.feet[s] && 'foot_' + s, t.hands[s] && 'hand_' + s].filter(Boolean));
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now(), p = noisy(poser, pose, { random }); slow = Math.max(slow, performance.now() - t0);
    if (![...p.root, ...Object.values(p.q).flat()].every(Number.isFinite)) { oops(id, 'not a number'); continue; }
    body.set(p); const P = body.skin().slice(), d = far(P, plain); moved.push(d); made.push(P);
    if (Math.abs(body.lowest() - Math.min(0, low)) > 0.05) oops(id, 'off the floor by', body.lowest().toFixed(2));
    for (const n of spots) { let y = Infinity; for (let v = 0; v < count; v++) if (body.names[main[v]] === n) y = Math.min(y, P[v * 3 + 1]); if (y > 1.4) oops(id, n, 'is up at', y.toFixed(2)); }
    const now = contacts(poser); for (const s in t.on) if (!now.on[s] && !now.hands[s]) oops(id, 'hand', s, 'left the', t.on[s]);
    const b = buried(body, P); for (const n in b) if (b[n] > (base[n] ?? 0) + 3) oops(id, `#${i}`, n, `has ${b[n]} points inside the body, ${base[n] ?? 0} before`);
  }
  const apart = Math.min(...made.flatMap((a, i) => made.slice(i + 1).map((b) => far(a, b)))), least = Math.min(...moved); worst = Math.min(worst, least);
  if (least < 0.6) oops(id, 'hardly changes:', least.toFixed(2)); if (apart < 0.4) oops(id, 'two are nearly the same:', apart.toFixed(2));
  if (list) console.log(id.padEnd(10), 'moves', least.toFixed(1), '-', Math.max(...moved).toFixed(1), '|', ['seat', 'back', 'head', 'joined'].filter((k) => t[k]).join(' '), '| floor:', [...spots, ...['l', 'r'].flatMap((s) => [t.legs[s] && 'leg_' + s, t.props[s] && 'arm_' + s].filter(Boolean))].join(' '), '| on:', JSON.stringify(t.on));
}
console.log(bad ? `${LOOK}: ${bad} PROBLEMS` : `${LOOK}: every pose varies, at least ${worst.toFixed(1)} units on average`, `(slowest ${slow.toFixed(0)} ms)`);
process.exit(bad ? 1 : 0);
