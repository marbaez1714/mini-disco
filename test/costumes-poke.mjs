// BODY=Male|Female|Heavy node test/costumes-poke.mjs [tshirt+shorts]
// Does anything come through the clothes? For every library pose, dressed in those (T-shirt and shorts if not said): how far any covered point of the
// bare body lies outside the dressed one, and how much of each hand is buried in cloth (and how much is in the bare body).
import * as THREE from 'three';
import { Body, LOOK } from '../src/skin2/body.js';
import { GARMENTS } from '../src/skin2/costumes.js';
import { Poser } from '../src/skin2/pose.js';
import { library } from '../src/skin2/retarget.js';

const body = new Body(), lib = library(new Poser(body)); body.wear((process.argv[2] ?? 'tshirt+shorts').split('+').filter((x) => GARMENTS[x]));
const { data, worn } = body, key = (p, v) => `${p[v * 3].toFixed(3)},${p[v * 3 + 1].toFixed(3)},${p[v * 3 + 2].toFixed(3)}`;
const bareStill = new Set(); for (let v = 0; v < worn.count; v++) if (!worn.cloth[v]) bareStill.add(key(worn.pos, v));
const covered = [], hands = []; for (let v = 0; v < data.count; v++) { if (!bareStill.has(key(data.pos, v))) covered.push(v); if (data.names[data.main[v]].startsWith('hand')) hands.push(v); }
/** Winding number of a mesh round a point: about 1 inside, 0 outside. `skip` leaves triangles out. */
function winding(P, idx, x, y, z, skip) {
  let sum = 0;
  for (let t = 0; t < idx.length; t += 3) {
    if (skip?.(t)) continue;
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ax = P[a] - x, ay = P[a + 1] - y, az = P[a + 2] - z, bx = P[b] - x, by = P[b + 1] - y, bz = P[b + 2] - z, cx = P[c] - x, cy = P[c + 1] - y, cz = P[c + 2] - z;
    const A = Math.hypot(ax, ay, az), B = Math.hypot(bx, by, bz), C = Math.hypot(cx, cy, cz);
    sum += 2 * Math.atan2(ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx), A * B * C + (ax * bx + ay * by + az * bz) * C + (ax * cx + ay * cy + az * cz) * B + (bx * cx + by * cy + bz * cz) * A);
  }
  return sum / (4 * Math.PI);
}
const T = new THREE.Triangle(), at = new THREE.Vector3(), near = new THREE.Vector3();
function depth(P, idx, x, y, z) { let d = Infinity; at.set(x, y, z); for (let t = 0; t < idx.length; t += 3) { T.a.fromArray(P, idx[t] * 3); T.b.fromArray(P, idx[t + 1] * 3); T.c.fromArray(P, idx[t + 2] * 3); d = Math.min(d, T.closestPointToPoint(at, near).distanceTo(at)); } return d; }
const isHand = (d) => (t) => d.names[d.main[d.idx[t]]].startsWith('hand') || d.names[d.main[d.idx[t]]].startsWith('lowerarm');
const CM = 96.57 / 180, rows = []; let worst = 0;
for (const { id, pose } of [{ id: 'standing', pose: lib.stand }, ...lib.list]) {
  body.set(pose); const S = body.skin(), D = body.skin(worn); let out = 0, far = 0, whereAt = '';
  for (const v of covered) { const p = [S[v * 3], S[v * 3 + 1], S[v * 3 + 2]]; if (winding(D, worn.idx, ...p) < 0.5) { const d = depth(D, worn.idx, ...p) / CM; if (d > 0.3) out++; if (d > far) { far = d; whereAt = `${data.names[data.main[v]]} #${v}`; } } }
  const sunk = (P, d) => hands.filter((v) => winding(P, d.idx, S[v * 3], S[v * 3 + 1], S[v * 3 + 2], isHand(d)) > 0.5).length;
  const a = sunk(S, data), b = sunk(D, worn); worst = Math.max(worst, far);
  rows.push([id, out, far.toFixed(1), whereAt, a, b]);
}
console.log(`${LOOK}: worst ${worst.toFixed(1)} cm (figure 180 cm tall)\npose         points out  by cm  where  | hand points buried: bare -> dressed (of ${hands.length})`);
for (const r of rows) if (r[1] || r[5] > r[4]) console.log(`${r[0].padEnd(12)} ${String(r[1]).padEnd(4)} ${String(r[2]).padEnd(5)} ${r[3].padEnd(20)} ${r[4]} -> ${r[5]}`);
