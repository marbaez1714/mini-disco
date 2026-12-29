// node test/skin2-girth.mjs   How straight the limbs are: for each limb, half-widths (side / front-back) and the offset
// of the cross-section's middle from the bone, at steps along the bone, on the rest body.
import { Body } from '../src/skin2/body.js';
const b = new Body(), D = b.data, n = D.pos.length / 3, N = b.names;
const sub = (a, c) => a.map((v, i) => v - c[i]), dot = (a, c) => a.reduce((s, v, i) => s + v * c[i], 0), cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
const unit = (a) => a.map((v) => v / Math.hypot(...a));
for (const [bone, next] of [['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l'], ['thigh_l', 'calf_l'], ['calf_l', 'foot_l']]) {
  const A = D.head[bone].toArray(), d = sub(D.head[next].toArray(), A), L = Math.hypot(...d), u = unit(d), x = unit(cross(u, [0, 0, 1])), y = cross(u, x);
  const bins = Array.from({ length: 10 }, () => []);
  for (let i = 0; i < n; i++) {
    if (N[D.main[i]] !== bone) continue;
    const r = sub([D.pos[i * 3], D.pos[i * 3 + 1], D.pos[i * 3 + 2]], A), t = dot(r, u) / L;
    if (t >= 0 && t < 1) bins[Math.floor(t * 10)].push([dot(r, x), dot(r, y)]);
  }
  console.log(bone, 'length', L.toFixed(1));
  bins.forEach((s, k) => { if (s.length < 6) return; const q = [0, 1].map((a) => { const v = s.map((p) => p[a]), lo = Math.min(...v), hi = Math.max(...v); return [(hi - lo) / 2, (hi + lo) / 2]; });
    console.log(`  ${(k / 10 + .05).toFixed(2)}  half ${q[0][0].toFixed(2)} ${q[1][0].toFixed(2)}   off ${q[0][1].toFixed(2)} ${q[1][1].toFixed(2)}  (${s.length})`); });
}
