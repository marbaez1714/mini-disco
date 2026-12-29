// Is any arm or leg turned further round its own length than a body can: a kneecap at the back, a wrist wrung round? Every library pose, and some
// variations of each. BODY=Male|Female|Heavy node test/turned.mjs [--vary=4] [--seed=1] [--part=1/3]
import { Body, LOOK } from '../src/skin2/body.js';
import { Poser } from '../src/skin2/pose.js';
import { library } from '../src/skin2/retarget.js';
import { varied } from '../src/skin2/vary.js';

const arg = (n, d) => +(process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d);
const body = new Body(), poser = new Poser(body), lib = library(poser);
/** Degrees from rest, + is turned out: [least, most]. In the variations a little more is let through. */
const LIMIT = { hip: [-60, 140], ankle: [-40, 40], shoulder: [-105, 105], wrist: [-95, 112] }, MORE = 20;

function turned(more = 0) {
  const out = [];
  for (const L of Object.values(poser.limbs)) {
    const t = poser.turned(L), arm = L.kind === 'arm';
    for (const [k, joint] of [['root', arm ? 'shoulder' : 'hip'], ['end', arm ? 'wrist' : 'ankle']]) { const [lo, hi] = LIMIT[joint]; if (t[k] < lo - more || t[k] > hi + more) out.push(`${joint}_${L.side} ${t[k].toFixed(0)}`); }
  }
  return out;
}

let seed = arg('seed', 1), bad = 0, n = 0; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const [part, parts] = (process.argv.find((a) => a.startsWith('--part='))?.split('=')[1] ?? '1/1').split('/').map(Number);
for (const p of lib.list.filter((_, i) => i % parts === part - 1)) {
  body.set(p.pose); n++; const t = turned(); if (t.length) { bad++; console.log(`PROBLEM ${p.id}: ${t.join(', ')}`); }
  for (let i = 0; i < arg('vary', 4); i++) { body.set(varied(poser, p.pose, { random })); n++; const v = turned(MORE); if (v.length) { bad++; console.log(`PROBLEM ${p.id}, varied: ${v.join(', ')}`); } }
}
console.log(bad ? `${LOOK}: ${bad} of ${n} poses have a limb turned too far` : `${LOOK}: no limb is turned too far in ${n} poses`); process.exitCode = bad ? 1 : 0;
