// BODY=Male|Female|Heavy node test/web.mjs [--hold=mug,sword] [--list]
// The webbing between hand and prop (src/skin2/web.js), for every grip of each prop: it is there and closed, every
// piece of it is joined to both the hand and the prop, and no slit is left between the two that is too narrow to print (SLIT). Units are
// those of the man's hand (1 is 0.33 mm in print).
import * as THREE from 'three';
import { inspect } from '../src/skin/mesh.js';
import { Body, LOOK } from '../src/skin2/body.js';
import { GRIPS, holdAll, joint, PROPS } from '../src/skin2/props.js';
import { posesFor } from './poses.mjs';

const args = process.argv.slice(2), opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3).split(','), SLIT = 0.5, LOOSE = 0.3;      // LOOSE: square units of slit that do not matter (0.03 square mm)
const body = new Body(), poses = posesFor(), V = (P, i) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
let bad = 0, all = 0;
for (const id of (opt('hold') ?? GRIPS).flatMap((x) => (Object.hasOwn(PROPS, x) ? GRIPS.filter((g) => g.startsWith(x + ':')) : x))) {
  const seen = new Set(), wrong = []; let slits = 0, worst = 0, before = 0, most = 0;
  for (const [n, pose] of Object.entries(poses)) for (const s of 'lr') {
    body.set(pose); holdAll(body, { l: '', r: '', [s]: id }); const j = joint(body, s); if (!j || seen.has(j.grip)) continue; seen.add(j.grip); all++;
    const { web, skin, prop } = j, say = (t) => wrong.push(`${n} ${s}: ${t}`); if (!web) { say('no webbing'); continue; }
    const { badEdges } = inspect(web); if (badEdges) say(`${badEdges} open edges`); most = Math.max(most, web.idx.length / 3);
    // each piece reaches into the prop and into the hand
    const root = Array.from({ length: web.pos.length / 3 }, (_, i) => i), find = (i) => { while (root[i] !== i) i = root[i]; return i; }; for (let t = 0; t < web.idx.length; t += 3) for (const k of [1, 2]) root[find(web.idx[t])] = find(web.idx[t + k]);
    const mesh = (P, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex([...idx]); g.computeBoundingSphere(); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); }, solid = mesh(web.pos, web.idx), hand = mesh(skin.pos, skin.idx), ray = new THREE.Raycaster(), way = new THREE.Vector3(1, 0.0131, 0.0072).normalize();
    const within = (m, p) => { ray.set(p, way); const hits = ray.intersectObject(m).map((h) => h.distance).filter((x, i, l) => !i || x - l[i - 1] > 1e-6); return hits.length % 2 === 1; }, deep = new Map(); root.forEach((_, i) => { const r = find(i), p = V(web.pos, i), d = deep.get(r) ?? deep.set(r, { prop: false, hand: false }).get(r); d.prop ||= prop(p.x, p.y, p.z, 1) < -0.05; if (!d.hand) d.hand = within(hand, p); });
    for (const d of deep.values()) if (!d.prop || !d.hand) say(`a piece of webbing not joined to the ${d.prop ? 'hand' : 'prop'}`);
    // slits: skin that looks at the prop from close by, with nothing in between
    let open = 0; for (let t = 0; t < skin.idx.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => V(skin.pos, skin.idx[t + k])), u = b.clone().sub(a), w = c.clone().sub(a), out = u.clone().cross(w), area = out.length() / 2; if (area < 1e-6) continue; out.normalize(); const k = Math.max(1, Math.ceil(Math.sqrt(area) / 0.35));
      for (let x = 0; x < k; x++) for (let y = 0; y < k - x; y++) {
        const p = a.clone().addScaledVector(u, (x + 1 / 3) / k).addScaledVector(w, (y + 1 / 3) / k); if (p.x < 0.8 || prop(p.x, p.y, p.z, 1) <= 0.02 || prop(p.x, p.y, p.z, 1) > SLIT) continue; const across = p.clone().addScaledVector(out, SLIT); if (prop(across.x, across.y, across.z, 1) > 0) continue;
        const gap = prop(p.x, p.y, p.z, 1), mid = p.clone().addScaledVector(out, Math.max(0.03, gap / 2)), bit = area / (k * (k + 1) / 2); before += bit; if (!within(solid, mid) && !within(hand, mid)) open += bit;
      }
    }
    slits += open; worst = Math.max(worst, open); if (open > LOOSE) say(`${open.toFixed(2)} of slit left`);
  }
  bad += wrong.length; console.log(`${LOOK} ${id.padEnd(17)} ${String(seen.size).padStart(3)} ways: narrow slits ${(before / seen.size).toFixed(1)} on average, ${(slits / seen.size).toFixed(2)} with webbing, at most ${worst.toFixed(2)}; up to ${most} triangles${wrong.length ? `  WRONG ${wrong.length}` : ''}`);
  if (args.includes('--list')) for (const w of wrong) console.log('    ' + w);
}
console.log(`${LOOK}: ${bad ? `${bad} PROBLEMS` : `all ${all} joints are filled`}`); process.exit(bad ? 1 : 0);
