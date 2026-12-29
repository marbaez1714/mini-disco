// The hands that come with a costume: the clown's gloves and the paws of the bear. No pieces of their own, but the figure's own hands grown fatter
// (`hands` of a garment in costumes.js), so they still close round a prop (grip.js) and print as part of the arm. Only the dressed figure has
// them: poses are worked out on the bare body, so putting a costume on or off never changes a pose.
import * as THREE from 'three';

const CM = 96.57 / 180, PLAIN = { long: 1, wide: 1, thick: 1, tip: 1 }, known = new WeakMap(), V = (...a) => new THREE.Vector3(...a);
/** The body `b` with these hands: `long` times as long, `wide` across and `thick` from palm to back, with round fingertips (`tip`). `wrist`: how soon that stops up the arm, 1 for a thick wrist. The same body again
 *  each time it is asked for, and `b` itself without them. */
export function withHands(b, garment) {
  if (!garment) return b; const g = { ...PLAIN, ...garment.hands }; if (!known.has(b)) known.set(b, new Map()); const done = known.get(b), key = JSON.stringify(g); if (done.has(key)) return done.get(key);
  const pos = b.pos.slice(), marks = { ...b.marks }, tips = [], { count, si, sw, head: H, marks: M } = b;
  for (const s of 'lr') {
    // the hand's own directions, as in props.js: along the fingers, out of the palm, towards the thumb
    const w = H['hand_' + s], I = b.skinNames.indexOf('hand_' + s), tip = M['tip_' + s].clone().sub(w), d = tip.clone().normalize(), n = M['knuckle5_' + s].clone().sub(M['knuckle2_' + s]).cross(tip).normalize();
    const c = V().crossVectors(d, n), grown = (p) => { const q = p.clone().sub(w); return w.clone().addScaledVector(d, q.dot(d) * g.long).addScaledVector(n, q.dot(n) * g.thick).addScaledVector(c, q.dot(c) * g.wide); };
    // the wrist grows less and the forearm hardly
    for (let v = 0; v < count; v++) { let on = 0; for (let k = 0; k < 4; k++) if (si[v * 4 + k] === I) on += sw[v * 4 + k]; if (on) { const p = V().fromArray(b.pos, v * 3); p.lerp(grown(p), on ** (g.wrist ?? 2)).toArray(pos, v * 3); } }
    for (const m of ['tip_', 'knuckle2_', 'knuckle5_']) marks[m + s] = grown(M[m + s]);
    const at = (ring) => { const o = V(); for (const v of ring) o.add(V().fromArray(pos, v * 3)); return o.divideScalar(ring.length); };
    for (const rings of [...b.hand[s].fingers, b.hand[s].thumb]) {
      const last = rings.slice(-2); for (const ring of last) { const o = at(ring); for (const v of ring) V().fromArray(pos, v * 3).sub(o).multiplyScalar(g.tip).add(o).toArray(pos, v * 3); }
      const [o, e] = last.map(at); tips.push({ o, d: e.sub(o).normalize(), r: 1.3 * Math.max(...last[0].map((v) => V().fromArray(pos, v * 3).distanceTo(o))) });
    }
  }
  const out = { ...b, pos, marks, tips };
  done.set(key, out); return out;
}
/** Whether a place at rest is on the end of a finger or thumb, for colours.js. */
export const onTip = (tips, x, y, z) => tips.some(({ o, d, r }) => { const u = x - o.x, v = y - o.y, w = z - o.z, t = u * d.x + v * d.y + w * d.z; return t > -1e-3 && t < 3 * r && Math.hypot(u - t * d.x, v - t * d.y, w - t * d.z) < r; });
