// MASCOT MODE: someone in a plush bear suit (`mascot` in GARMENTS, costumes.js), under whatever else the figure wears, as mascots do: a jersey and no
// trousers will do. A giant head with eyes that look different ways, a pale belly, a stub of a tail and huge feet.
// The head is made to the measure of the real one and then blown up (`blowUp`), and so are the hat and the glasses that are worn: they still fit.
// It is hard, like a helmet: fit.js keeps hands out of it. Lengths in cm on the 180 cm man.
import { drum, loft, onHead, round } from './gear.js';
import { blowUp } from './mode-kit.js';
import { SOFT } from './hair-more.js';
import { feet } from './patches.js';

const CM = 96.57 / 180, TRUNK = 42.9, SIZE = 2.05;      // SIZE: how much larger than life the head is
const TEAL = '#2fb5ac', CREAM = '#f3dcb4';
const only = (b, name) => b.skinNames.map((n) => +(n === name)), lerp = (a, b, t) => a + (b - a) * t;
/** A ball of flat facets, pressed to these three half widths. */
const egg = (o, [x, y, z], n = 10) => { const { pts, idx } = drum([0, 0, 0], [0, 0, 1], n, [-0.94, -0.6, 0, 0.6, 0.94].map((t) => [t, Math.sqrt(1 - t * t)])); return { pts: pts.map((p) => [o[0] + p[0] * x, o[1] + p[1] * y, o[2] + p[2] * z]), idx }; };

function head(b) {
  // the shell, round the head from the chin up: [height, in front, at the side, behind]
  const dirs = [0, 20, 40, 60, 80, 100, 120, 140, 160, 180], shell = round(dirs, [[-11.6, 5, 5, 5], [-11, 8.6, 8.8, 7.8], [-7.6, 12, 12.4, 10.8], [-3, 13, 12.9, 11.8], [2, 13, 11.8, 11.8], [6.4, 12.6, 10.4, 11], [10.4, 10.6, 8.7, 9.4], [13.4, 7, 5.9, 6.3], [14.6, 2.6, 2.4, 2.4]]
    .map(([y, front, side, back]) => dirs.map((d) => { const a = (d * Math.PI) / 180, s = Math.sin(a) / side, u = Math.cos(a) / (d < 90 ? front : back); return [y, 1 / Math.hypot(s, u)]; })));
  const two = (make) => [make(1), make(-1)];
  return blowUp(b, onHead(b, [
    shell,
    ...two((s) => egg([s * 9.4, 11.6, -1.5], [4.4, 4.4, 2.4])), ...two((s) => egg([s * 9.6, 11.7, 0.3], [2.7, 2.7, 1.4], 8)),      // ears
    egg([0, -4.6, 12.4], [6.6, 4.5, 5.4], 12), egg([0, -2, 17.4], [2.6, 1.9, 1.9], 8),                                             // muzzle and nose
    egg([0, -8.3, 12.2], [4.7, 2.7, 4.6]),                                                                                       // the open mouth
    loft([[-7.6, 13.4, 1.9], [-9, 17.2, 2], [-11.4, 18.4, 1.9], [-13.2, 18, 1.2]].map(([y, z, w]) => [[-w, y, z - 1], [w, y, z - 1], [w, y + 0.5, z + 1], [-w, y + 0.5, z + 1]])),      // the tongue hangs out
    ...two((s) => egg([s * 4.3, 2.4, 11.6], [3.2, 3.4, 2.8])),                                                                     // eyes, and where they look: up and in, and somewhere else
    egg([3.4, 3.3, 13.7], [1.5, 1.5, 1.2], 8), egg([-5.1, 1.5, 13.5], [1.5, 1.5, 1.2], 8),
  ]), SIZE);
}


function tail(b, g, { cast }) {
  const hips = b.head.pelvis.y, U = (b.head.upperarm_l.y - hips) / TRUNK, y = hips + 5 * U, z = cast([0, y, -80 * U], [0, 0, 1])?.[2] ?? -10 * U;
  return [{ ...egg([0, y + 1 * U, z - 2.4 * U], [5 * U, 5 * U, 5 * U], 8), w: only(b, 'pelvis'), s: [0, y, z + 5 * U], lump: SOFT + 20, least: 2 * U }];
}

/** Three round toes on the end of each huge foot. They bend with it against the floor: see curlToes in gear-clown.js. */
const FOOT = [[-10, 5.4, 8], [-7, 8.4, 12], [-1, 10.4, 14], [6, 10.6, 13], [10, 8, 9.6]];
function paws(b) {
  return ['l', 'r'].flatMap((s) => {
    const F = feet(b)[s], mid = F.sides(lerp(F.u0, F.u1, 0.75)).reduce((p, q) => p + q) / 2, at = (u, y, v) => F.to(F.u1 + u * CM, y * CM, mid + v * CM), put = ({ pts, idx }) => ({ pts, idx, w: only(b, 'foot_' + s), s: F.to(F.u1, 3 * CM, mid) });
    const pad = loft(FOOT.map(([u, r, h]) => [[-0.8, 0], [0.8, 0], [1, 0.35], [0.88, 0.74], [0.4, 1], [-0.4, 1], [-0.88, 0.74], [-1, 0.35]].map(([x, y]) => at(u, y * h, x * r))));
    const toe = (v, u) => { const { pts, idx } = loft([-0.94, -0.55, 0.1, 0.65, 0.95].map((t) => { const r = Math.sqrt(1 - t * t); return Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * 2 * Math.PI; return at(u + t * 5.4, Math.max(0, 4.6 + Math.sin(a) * r * 5), v + Math.cos(a) * r * 4.2); }); })); return { pts, idx }; };
    return [pad, toe(-6.8, 9), toe(0, 11), toe(6.8, 9)].map(put);
  });
}

export const MASCOT = { bearhead: head, stubtail: tail, paws };
/** MASCOT MODE for GARMENTS. Last there, so the suit is under all other clothes. */
export const MASCOT_MODE = { label: 'Mascot mode', slot: 'mode', hides: ['feet', 'hair', 'beard'], hat: { size: SIZE, up: 2.6 }, eyes: { size: SIZE, up: 1.6 }, pose: 'cheer', cries: ['GO TEAM!', 'RAWR!', 'Boop!', 'So hot in here.', 'Free hugs!'], sound: 'squeak', boop: ['head', 6], hands: { long: 1.45, wide: 2.05, thick: 2.4, tip: 1.2, wrist: 1 }, skin: TEAL,
  colours: { tips: CREAM, head: [TEAL, TEAL, TEAL, CREAM, CREAM, CREAM, '#34393f', '#7a1f2b', '#f0788c', '#fbf7ef', '#fbf7ef', '#34393f', '#34393f'], tail: CREAM, belly: CREAM, suit: TEAL, feet: TEAL, 'feet.sole': '#1d7f7b', paws: [TEAL, CREAM, CREAM, CREAM, TEAL, CREAM, CREAM, CREAM] }, parts: {
  head: { solid: 'bearhead' }, tail: { solid: 'stubtail' }, paws: { solid: 'paws' },
  belly: { bare: 'top', top: 34, bottom: -1, ease: 4.6, hang: 1, over: 1.6, panel: [[-1, 6], [5, 9.5], [16, 11], [27, 8.5], [34, 5]] },
  suit: { neck: true, sleeve: 1.98, leg: 1.92, ease: 4.2, hang: 1, legHang: 0.8, flare: 1.2, drop: 5 },
  feet: { patch: 'shoe', top: 11.5, ease: 3, toe: 3, upper: [[0, 9], [0.3, 8.8], [0.54, 8], [0.72, 7], [1, 6]], vamp: [7, 7.6, 9.4, 9.8], spring: 0, arch: 0.6, sole: 2.4, welt: 0.4 } } };
