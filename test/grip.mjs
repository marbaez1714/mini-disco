// BODY=Male|Female|Heavy node test/grip.mjs [--hold=mug,sword:ready] [--wear=hoodie+shorts] [--list]
// Every grip of every prop. How well the hand holds it: at least three fingers and the thumb touch it (or the thumb closes over the fingers), nothing
// sinks in deeper than it takes to print as one piece, enough of the hand is fused to it, webbing included (WELD), not to snap off, and the hand
// does most of what the grip asks (KEPT of five). No two grips of a prop may be the same. And it is fixed: in every library pose, in both hands, the
// fingers, the webbing and the prop are in the same place in the hand (STILL). Only what hangs may swing, only what stands may change its length, and
// both keep the same hand. Distances are in units of the man's hand (1 is about 0.4 mm on the 32 mm man).
import { Body, LOOK } from '../src/skin2/body.js';
import { GRIPS, heldAs, holdAll, PROPS, WEB, welded } from '../src/skin2/props.js';
import { posesFor } from './poses.mjs';

const args = process.argv.slice(2), opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3).split(',');
const NEAR = 0.35, DEEP = -0.75, WELD = 28, KEPT = 3, ALIKE = 5, STILL = 0.01;      // WELD: square units, 9 to a square mm; ALIKE: degrees, over all joints
const wear = (opt('wear')?.[0] ?? '').split('+').filter(Boolean), every = Object.values(posesFor(wear)), body = new Body().wear(wear), hands = {};
const list = (opt('hold') ?? GRIPS).flatMap((x) => (Object.hasOwn(PROPS, x) ? GRIPS.filter((g) => g.startsWith(x + ':')) : x));
let bad = 0, slow = 0;
/** Solids as they lie in hand `s`: how far they are from the wrist and which way, whatever the pose. */
const inHand = (solids, s) => { const w = body.at('hand_' + s), q = body.turn('hand_' + s).invert(); return solids.map(({ pos }) => { const out = []; for (let i = 0; i < pos.length; i += 3) out.push(...w.clone().set(pos[i], pos[i + 1], pos[i + 2]).sub(w).applyQuaternion(q).toArray()); return out; }); };
const floor = (solids) => solids.some(({ pos }) => pos.some((v, i) => i % 3 === 1 && v < 1e-6));      // at the floor or through it, where it is cut off
for (const id of list) {
  const { grip: { stands, swings } } = heldAs(id), weak = []; let most = 0, first = null, one = null, compared = 0;
  for (const pose of every) {
    body.set(pose); const t = performance.now(), held = holdAll(body, { l: id, r: id }); slow = Math.max(slow, performance.now() - t);
    for (const s of 'lr') {
      const g = body.grips[s]; one ??= g; if (g !== one) { weak.push(`the hand changes with the pose`); break; }
      const of = held[s].filter((x) => x.part === WEB || !(stands || swings)); if (!held[s].length) weak.push('it is gone in a pose'); if (floor(of)) continue; const at = body.fitted(() => inHand(of, s));      // where the dressed figure's bones are
      first ??= {}; if (!first[s]) { first[s] = at; continue; } compared++;
      if (at.length !== first[s].length) weak.push('it is made of other parts in some pose'); else at.forEach((p, k) => p.forEach((v, i) => { most = Math.max(most, Math.abs(v - first[s][k][i])); }));
    }
  }
  if (most > STILL) weak.push(`it moves ${most.toFixed(2)} in the hand`); if (compared < 20) weak.push(`only seen in ${compared} poses`);
  const { fingers, thumb } = one.feel(), on = fingers.filter((x) => x < NEAR).length, deep = Math.min(...fingers, thumb), w = welded(body, 'l'), weld = w.palm + w.thumb + w.fingers.reduce((a, b) => a + b), done = one.done.filter(Boolean).length;
  hands[id] = [...one.fingers.flat(), ...one.thumb];
  weak.push(...[weld < WELD && `only ${weld.toFixed(1)} fused`, on < 3 && `${on} fingers`, thumb > NEAR && `thumb ${thumb.toFixed(2)} off`, deep < DEEP && `${(-deep).toFixed(2)} deep`, done < KEPT && `does ${done} of the 5 things its hold asks`].filter(Boolean));
  bad += weak.length > 0; if (weak.length || args.includes('--list')) console.log(`${LOOK} ${id.padEnd(17)} ${on} fingers, thumb ${thumb.toFixed(2)}, ${(-deep).toFixed(2)} deep, ${weld.toFixed(0)} fused, ${done} of 5${weak.length ? `  WEAK: ${[...new Set(weak)].join(', ')}` : ''}`);
}
const apart = (a, b) => hands[a].reduce((s, x, k) => s + Math.abs(x - hands[b][k]), 0) / hands[a].length;
for (const a of list) for (const b of list) if (a < b && heldAs(a).id === heldAs(b).id && apart(a, b) < ALIKE) { bad++; console.log(`  SAME HAND for ${a} and ${b}: ${apart(a, b).toFixed(1)} degrees apart`); }
console.log(`${LOOK} ${wear.join('+')}: ${bad ? `${bad} WEAK GRIPS` : `all ${list.length} grips are good and stay put in ${every.length} poses`}; slowest ${slow.toFixed(0)} ms`);
process.exit(bad ? 1 : 0);
