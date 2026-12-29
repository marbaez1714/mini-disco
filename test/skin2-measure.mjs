// node test/skin2-measure.mjs   Proportions of the standing skinned body (?skin=1), as fractions of its height (crown
// to sole), next to docs/refs/polo-man.png read the same way (his crotch and joints are estimates: jeans, blur).
// Widths are compared on pictures instead (the side-by-side in docs/skin/proportions.png).
import { Body } from '../src/skin2/body.js';
import { Poser } from '../src/skin2/pose.js';
import { library } from '../src/skin2/retarget.js';

const body = new Body(), poser = new Poser(body), lib = library(poser);
body.set(lib.stand);
const P = body.skin(), n = P.length / 3, names = body.names, main = body.data.main;
let top = -Infinity, tip = Infinity, crotch = Infinity;
for (let i = 0; i < n; i++) {
  const x = P[i * 3], y = P[i * 3 + 1];
  top = Math.max(top, y);
  if (/hand/.test(names[main[i]])) tip = Math.min(tip, y);
  if (Math.abs(x) < 0.5 && y > 30 && y < 60) crotch = Math.min(crotch, y);
}
const H = top, f = (v) => (v / H).toFixed(3);
const eye = body.carry('head', body.data.marks.eye_l).y;
console.log(`height ${H.toFixed(1)} units (crown to sole), eyes ${eye.toFixed(2)}; head height = H / 7.8 = ${(H / 7.8).toFixed(2)}`);
console.log('fraction of height         skin2   polo-man');
for (const [k, v, r] of [
  ['shoulder joint', body.at('upperarm_l').y, '~0.81'], ['elbow', body.at('lowerarm_l').y, '~0.63'],
  ['crotch', crotch, '~0.45'], ['wrist', body.at('hand_l').y, '~0.51'], ['fingertips', tip, '~0.415'],
]) console.log(k.padEnd(26), f(v).padEnd(7), r);
console.log(`upper arm ${(body.at('upperarm_l').distanceTo(body.at('lowerarm_l')) / H).toFixed(3)} H, forearm ${(body.at('lowerarm_l').distanceTo(body.at('hand_l')) / H).toFixed(3)} H`);
