// Shoes. The foot bone is the ankle: the ground is 5 below it, toes to +z. A boot's shaft is on the shin and takes a
// trouser leg (it ends at ANKLE with LIMB.shin's first radius) or a bare shin; its foot is on the foot bone.
// `shaft` is the height on the shin (shin space) the top of a shoe reaches; a low shoe has none. Trousers read it
// (bottoms.js): over a low shoe they run down to the ankle, into a tall boot they are tucked.
import { K, P, both, ease, hoop, inSection, lerp, outline, plate, pointOf, profile, skin, slabUnder, solid } from './kit.js';
import { ANKLE, LEN } from './body.js';

const { PI } = Math;

// --- work boots: a shaft with a padded cuff, a welted sole with a heel ---
const SHAFT = [K(-LEN.shin, 3.3, 3.6), K(-17.2, 3.8, 4.05), K(-15, 4.05, 4.25), K(-12.6, 4.1, 4.25)];
const shaftAt = profile(SHAFT), CUFF = [-13.9, ANKLE + 0.7];
// Rows of the shaft sit where the foot and the cuff cover it, so the band that shows between them is whole faces.
const shaft = skin([-LEN.shin, -17.9, CUFF[0] - 0.1, -14.4, -12.6].map(shaftAt), { n: 18, cap0: -3.3 });
// A slim padded collar, just proud of the shaft: not a turn-up.
const cuff = hoop(shaftAt, [[CUFF[0], 0.15], [CUFF[0] + 0.25, 0.4], [CUFF[1] - 0.25, 0.4], [CUFF[1], 0.2]], { n: 18 });
const FOOT = { z: 1.5, e: 2.5, k: 0.1 };
const upper = solid([
  K(-3.2, 3.75, 8.2, { ...FOOT, rb: 6.3, hard: true, steps: 1 }), K(-1.8, 3.8, 8.2, { ...FOOT, rb: 6.3 }),
  K(-0.5, 3.75, 7.1, { ...FOOT, z: 1.3, rb: 5.7, k: 0.07 }), K(0.5, 3.6, 5.2, { z: 0.6, rb: 4.6, e: 2.3, steps: 1 }),
  K(1.4, 3.2, 3.6, { z: 0.1, rb: 3.5, e: 2.1, steps: 1 }), K(2.0, 2.7, 2.9),
], { n: 20, cap1: 1.2 });
// The welt stands 1.2 out from the upper all round; under it a heel and a tread, with a gap under the arch.
const SOLE = K(0, 4.7, 9.2, { ...FOOT, rb: 7.2 });
const welt = solid([K(-3.8, 4.95, 9.4, { ...FOOT, rb: 7.5 }), K(-2.6, 4.95, 9.4, { ...FOOT, rb: 7.5 })], { n: 20, steps: 1 });
const heel = slabUnder(outline(SOLE, 32, (z) => z < -1.2), -5, -3.6), tread = slabUnder(outline(SOLE, 32, (z) => z > 2.6, -PI), -5, -3.6);

// --- low shoes: chunky white court sneakers. A full upper, wider than the foot, with a blunt, domed toe box, a toe-cap
// seam, a heel counter and a padded collar that comes up round the ankle bone; a tongue and four lace bars on the
// instep; all on a thick flat cupsole with a crisp top edge, proud of the upper all round. It reads as a sneaker in
// silhouette alone ---
// The collar is the upper's top: the shin (bare, or the trouser hem from bottoms.js) goes down into it.
const TOE = { z: 1.6, e: 2.6, k: 0.05 };
const LOW = [
  // Boxy (e 2.6) and nearly as wide at the toes as at the heel, so the toe is blunt; the front stays out until well
  // above the sole and then rounds over into a tall toe box.
  K(-3.9, 3.85, 8.2, { ...TOE, rb: 6.0, hard: true, steps: 1 }), K(-2.8, 3.95, 8.25, { ...TOE, rb: 6.05 }),
  K(-1.8, 3.95, 8.25, { ...TOE, rb: 6.0 }), K(-0.4, 3.95, 8.1, { ...TOE, rb: 5.85 }),
  K(0.5, 3.85, 7.0, { ...TOE, z: 1.3, rb: 5.3, k: 0.04 }), K(1.3, 3.6, 5.5, { z: 0.9, rb: 4.5, e: 2.3, tilt: -0.1 }),
  // The walls draw in to a collar that comes up round the ankle bone close to the leg, higher at the heel, and goes up
  // inside a trouser hem: no bare ankle, and no shelf between the collar and the leg.
  K(2.2, 3.3, 3.75, { z: 0.3, rb: 3.85, e: 2.1, tilt: -0.18 }),
];
// Sole top (at the sides): the upper is drawn in a little just above it, so a line parts the two.
const SOLE_TOP = -2.65;
// The toe cap is marked by a soft seam groove whose line sweeps forward as it rises over the toe. A heel counter 0.45
// proud, eased in over a unit (a crisper edge steps across the rings), cups the heel: its top edge curves down along
// the sides and up towards the collar at the back. The collar's rim is padded.
const step = (t) => ease(t / 1.1 + 0.5);
const overlay = (a, s) => {
  const z = pointOf(s, a)[2], y = s.y;
  const seam = Math.exp(-(((z - (6.6 + 0.45 * (y + 3.4))) / 0.4) ** 2)), heel = step(-1.6 - 0.12 * (y + 3.4) ** 2 - z) * step(1.7 - y);
  const lift = ease((y - SOLE_TOP - 0.2) / 0.4);
  return (0.45 * heel - 0.35 * seam) * lift - 0.12 * (1 - lift) + 0.3 * Math.sin(PI * ease((y - 1.2) / 1.0)) + 0.15 * ease((y - 1.2) / 1.0);
};
const lowUpper = solid(LOW, { n: 72, steps: 5, cap1: 0.35, rel: overlay });
/** Top of the low upper at (x, z): the highest height whose section still holds the point. For laying things on the instep. */
const lowAt = profile(LOW, 2);
const topAt = (x, z) => {
  let lo = LOW[0].y, hi = LOW.at(-1).y;
  if (inSection(lowAt(hi), x, z)) lo = hi;
  else for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (inSection(lowAt(mid), x, z)) lo = mid; else hi = mid; }
  const s = lowAt(lo);
  return lo + (z - s.z) * s.tilt;
};
// A tongue up the instep to above the laces, and over it three lace bars, each 0.65 long with 0.6 between them and
// standing 0.6 prouder than the tongue (0.05 mm both ways), across the throat where they show from the front.
const onInstep = (x0, x1, z0, z1) => (u, v) => { const x = lerp(x0, x1, u), z = lerp(z0, z1, v); return [x, topAt(x * 1.05, z), z]; };
const tongue = plate(onInstep(-1.6, 1.6, 2.4, 6.4), { nu: 3, nv: 4, h: 0.5, depth: 1.2, eu: 0.12, ev: 0.08, from: [0, -6, 2] });
const laces = [3.5, 4.75, 6.0].map((z0) => plate(onInstep(-1.45, 1.45, z0 - 0.33, z0 + 0.33), { nu: 3, nv: 1, h: 1.1, depth: 1.2, eu: 0.1, ev: 0.2, from: [0, -6, 2] }));
// The cupsole: flat underneath, a straight sidewall 2.35 tall wrapping round toe and heel half a unit proud of the
// upper, a small crisp bevel on its top edge, and its top rising a little round the toe. The heel counter stops above it.
const cupsole = solid([
  K(-5, 4.25, 8.65, { ...TOE, rb: 6.55, hard: true, steps: 1 }), K(-4.85, 4.4, 8.8, { ...TOE, rb: 6.7, steps: 1 }),
  K(-2.85, 4.4, 8.8, { ...TOE, rb: 6.7, tilt: 0.05, hard: true, steps: 1 }), K(SOLE_TOP, 4.2, 8.6, { ...TOE, rb: 6.5, tilt: 0.06 }),
], { n: 48 });

// --- tall boots: a riding boot to below the knee, close round the calf, a slim foot and a raised heel ---
// The shaft holds a bare shin or a trouser leg tucked in (bottoms.js tuckedLeg) with 0.4 to spare, and keeps within the
// rig's shin capsule but for half a unit behind the calf. Its top is cut level and left open-faced: the step it shows
// over the knee (skin or bloused cloth) is the boot's edge.
const TALL_TOP = -3.5;
const TALL = [
  K(-LEN.shin, 3.45, 3.75, { rb: 3.85 }), K(-16, 3.5, 3.85, { z: -0.25, rb: 3.95 }), K(-12.5, 3.85, 4.1, { z: -0.45, rb: 4.35 }),
  K(-9.5, 4.25, 4.5, { z: -0.55, rb: 4.7 }), K(-7, 4.4, 4.65, { z: -0.55, rb: 4.8 }), K(-5, 4.45, 4.7, { z: -0.45, rb: 4.8 }),
  K(TALL_TOP, 4.65, 4.85, { z: -0.35, rb: 4.9 }),
];
const tallShaft = solid(TALL, { n: 20, steps: 2, cap0: -3.4 });
// The foot is the work boot's, pared down: narrower, a longer toe and a lower instep.
const TFOOT = { z: 1.6, e: 2.4, k: 0.12 };
const tallUpper = solid([
  K(-3.2, 3.5, 8.0, { ...TFOOT, rb: 5.9, hard: true, steps: 1 }), K(-1.9, 3.55, 8.0, { ...TFOOT, rb: 5.9 }),
  K(-0.6, 3.5, 6.7, { ...TFOOT, z: 1.3, rb: 5.2, k: 0.08 }), K(0.6, 3.4, 4.6, { z: 0.4, rb: 4.2, e: 2.2, steps: 1 }),
  K(1.7, 3.2, 3.7, { z: -0.1, rb: 3.7, e: 2.1 }),
], { n: 20, cap1: 1.0 });
const TALL_SOLE = K(0, 4.35, 8.95, { ...TFOOT, rb: 6.85 });
const tallWelt = solid([K(-3.75, 4.7, 9.2, { ...TFOOT, rb: 7.15 }), K(-2.85, 4.7, 9.2, { ...TFOOT, rb: 7.15 })], { n: 20, steps: 1 });
const tallHeel = slabUnder(outline(TALL_SOLE, 32, (z) => z < -1.4), -5, -3.6), tallTread = slabUnder(outline(TALL_SOLE, 32, (z) => z > 2.4, -PI), -5, -3.6);

export const ITEMS = {
  shoes: { name: 'Shoes', parts: [
    ...both('foot', 'shoes', lowUpper), ...both('foot', 'shoes', tongue), ...laces.flatMap((l) => both('foot', 'shoes:dark', l)),
    ...both('foot', 'shoes:accent', cupsole),
  ] },
  boots: { name: 'Work boots', shaft: -12.6, parts: [
    ...both('shin', 'shoes', shaft), ...both('shin', 'shoes:accent', cuff), ...both('foot', 'shoes', upper),
    ...both('foot', 'shoes:accent', welt), ...both('foot', 'shoes:accent', heel), ...both('foot', 'shoes:accent', tread),
  ] },
  tall: { name: 'Tall boots', shaft: TALL_TOP, parts: [
    ...both('shin', 'shoes', tallShaft), ...both('foot', 'shoes', tallUpper),
    ...both('foot', 'shoes:accent', tallWelt), ...both('foot', 'shoes:accent', tallHeel), ...both('foot', 'shoes:accent', tallTread),
  ] },
};
