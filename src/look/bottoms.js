// Bottoms. A bottom is the pelvis (body.js pelvisAt) with a waistband rim at its top, and it owns the belt: tops stop
// at the spine joint and go into that rim. Legs use LIMB.thigh / LIMB.shin at hip and knee; a leg that reaches the
// ankle stops at ANKLE, narrow enough to go into any boot.
//
// Shoes say how high they come: a shoe item's `shaft` is the height on the shin (shin space) its top reaches, none for a
// low shoe. Trousers read it (parts are a function of what is worn): over low shoes or bare feet the leg runs on down to
// the ankle and breaks over the foot; into tall boots it is tucked, slim inside the shaft and bloused above it.
import { K, P, both, hoop, levels, lowerLimb, plate, pointOf, profile, seamed, skin, solid, surface, upperLimb, wrap, lerp, span, D } from './kit.js';
import { ANKLE, BELT, LIMB, PELVIS, pelvisAt } from './body.js';

const { abs, max, sin } = Math;

// --- shared: the pelvis and the belt ---
// Below the hips the pelvis draws back and in, so the thighs meet in front in a soft fold instead of a flat panel
// standing between them; the seat behind keeps its round.
const pelvis = solid([K(-6.4, 7.3, 3.4, { rb: 6.4, z: 0.2, e: 2.2 }), K(-4.6, 8.9, 5.6, { rb: 7.1, e: 2.25 }), ...PELVIS.slice(1)], { n: 22, cap0: -1.8 });
// The buckle is a boss on the belt itself: a frame 1.4 proud with a sunk middle. (A separate buckle would cut the belt in two.)
const BUCKLE = [2.55, 1.15];
const belt = hoop(pelvisAt, [[BELT[0] - 0.1, 0.2], [BELT[0] + 0.25, BELT[2]], [3.95, BELT[2]], [5.15, BELT[2]], [BELT[1] - 0.25, BELT[2]], [BELT[1] + 0.1, 0.2]], {
  angles: seamed(32, [BUCKLE[1] - 0.15, BUCKLE[1] + 0.15, BUCKLE[0] - 0.15, BUCKLE[0] + 0.15], { drop: 2, mid: true }),
  boss: (x, row) => (abs(x) > BUCKLE[0] ? 0 : row === 0 || row === 5 ? 1.2 : abs(x) < BUCKLE[1] && (row === 2 || row === 3) ? 0.15 : 1.4),
});
const waist = [P('hips', 'bottom', pelvis), P('hips', 'bottom:accent', belt)];

// --- trousers ---
// Smooth over the knee: a fold either side of it read as a step in the leg.
const thigh = upperLimb(LIMB.thigh, { n: 20, step: 4 });
// Into a work boot: the leg blouses only a little where it is tucked in.
const leg = lowerLimb([LIMB.shin[0], K(-12.4, 4.1, 4.25), K(-10.6, 4.35, 4.5), ...LIMB.shin.slice(3)], { n: 20, step: 3.2, fine: [[-13.6, -10.6, 1.4]] });
// Over a low shoe or a bare foot: straight on down to the ankle, with one broad break over the instep. The hem is flat.
const HEM = -18.4;
const longLeg = lowerLimb([K(HEM, 4.3, 4.55, { z: 0.2, tilt: 0.15 }), K(-16.4, 4.2, 4.4, { z: 0.1 }), K(-12.4, 4.45, 4.6), ...LIMB.shin.slice(2)], {
  n: 20, step: 3.2, fine: [[-18.0, -15.4, 0.65]],
  folds: [{ y: -16.6, h: 1.25, at: 0, spread: 2.6, w: 0.85 }],
});
// Into a tall boot: slim inside the shaft (see shoes.js TALL), bloused just above its top.
const tuckedLeg = lowerLimb([K(-8.5, 3.6, 3.8, { z: -0.5 }), K(-5.2, 3.75, 3.95, { z: -0.4 }), K(-3.6, 3.9, 4.1, { z: -0.3 }), K(-2.0, 4.6, 4.75, { z: -0.2 }), ...LIMB.shin.slice(-1)], {
  n: 20, step: 3.2, cap0: -2,
});
const legFor = (shoes) => (!shoes || shoes.shaft == null ? longLeg : shoes.shaft > -8 ? tuckedLeg : leg);

// --- cargo shorts: loose legs to above the knee, a bellows pocket with a flap on each side ---
const SHORT = [K(-10.6, 5.95, 6.25, { z: 0.15 }), K(-6.5, 5.6, 5.95, { z: 0.05 }), K(-2.5, 5.35, 5.75), K(0, 5.3, 5.7)];
const shortAt = profile(SHORT), HEM_S = SHORT[0].y;
const shortLeg = skin(levels(HEM_S, 0, 2.2).map(shortAt), { n: 20, cap0: -0.7, cap1: 5.3, m: 4 });
const shortSide = surface(shortAt);
// The pocket lies on the outside of the leg (a quarter turn round, +x); the flap overlaps its top a full step prouder.
const POCKET = { a: [58, 114], y: [-9.9, -4.3] };
const pocket = plate((u, v) => shortSide.pt(lerp(POCKET.a[0], POCKET.a[1], u) * D, lerp(POCKET.y[0], POCKET.y[1], v)), { nu: 4, nv: 3, h: 1.3, depth: 2, eu: 0.1, ev: 0.1 });
const flap = plate((u, v) => shortSide.pt(lerp(POCKET.a[0] - 3, POCKET.a[1] + 3, u) * D, lerp(-6.5 - 0.5 * sin(u * Math.PI), POCKET.y[1] + 0.15, v)), { nu: 4, nv: 2, h: 2.6, depth: 2, eu: 0.1, ev: 0.16 });

// --- knee skirt: wrap cloth from under the belt to just above the knee ---
// Two halves, each a hull round rings on the hips and on its own thigh, so that each follows its leg and nothing is
// ever stretched between the legs. Standing, the halves meet and overlap down the middle; striding, they part like a
// pleat opening. A half hangs from its thigh (its first ring), so its own shin may fold up against it.
const HALF = 24, NT = 30;
/** Thigh ring at y: a boxy section that reaches past the middle of the body on the inside, cut flat there. */
const thighRing = (y, out, front, back, inner) => span(0, 360, NT).slice(0, NT).map((d) => {
  const q = pointOf(K(y, 8.4 + out, front, { x: -1.6 + out / 2, rb: back, e: 2.6 }), d * D);
  return [max(q[0], inner), q[1], q[2]];
});
/** The left half of the pelvis at y, grown by d, just past the middle. */
const hipRing = (y, d) => span(-4, 184, HALF).map((deg) => pointOf(pelvisAt(y), deg * D, d));
const SKIRT_HEM = -16.2;
const skirtHalf = wrap('bottom', [
  ['thighL', thighRing(SKIRT_HEM, 0.4, 6.5, 6.9, -6.6)], ['thighL', thighRing(-11.5, 0.2, 6.3, 6.8, -6.4)],
  ['thighL', thighRing(-6.5, 0, 6.1, 6.6, -6.2)], ['thighL', thighRing(-2, -0.2, 5.9, 6.4, -6.0)], ['thighL', thighRing(1.5, -0.5, 5.6, 6.2, -5.8)],
  ['hips', hipRing(-5.6, 0.8)], ['hips', hipRing(-1.5, 1.1)], ['hips', hipRing(3.4, 0.35)],
]);
const mirrorWrap = (w) => ({ ...w, bone: w.bone.replace(/L$/, 'R'), wrap: w.wrap.map((r) => ({ bone: r.bone.replace(/L$/, 'R'), pos: r.pos.map((v, i) => (i % 3 === 0 ? -v : v)) })) });

// --- jeans: slim straight legs with no folds but a soft break over the shoe ---
const jeansThigh = upperLimb(LIMB.thigh, { n: 20, step: 4 });
const jeansLong = lowerLimb([K(HEM, 4.25, 4.45, { z: 0.15, tilt: 0.12 }), K(-16.6, 4.2, 4.4, { z: 0.1 }), K(-12.4, 4.4, 4.55), ...LIMB.shin.slice(2)], {
  n: 20, step: 3.2, fine: [[-18.0, -15.4, 0.65]], folds: [{ y: -16.8, h: 1.2, at: 0, spread: 2.6, w: 0.85 }],
});
const jeansFor = (shoes) => (!shoes || shoes.shaft == null ? jeansLong : shoes.shaft > -8 ? tuckedLeg : leg);

export const ITEMS = {
  trousers: {
    name: 'Trousers',
    parts: (worn) => [...waist, ...both('thigh', 'bottom', thigh), ...both('shin', 'bottom', legFor(worn.shoes))],
  },
  jeans: {
    name: 'Jeans',
    parts: (worn) => [...waist, ...both('thigh', 'bottom', jeansThigh), ...both('shin', 'bottom', jeansFor(worn.shoes))],
  },
  shorts: {
    name: 'Cargo shorts', bare: ['thigh', 'shin'],
    clear: [['thighL', [5.6, -3.4, 0], [5.6, -9.4, 0], 3.4], ['thighR', [-5.6, -3.4, 0], [-5.6, -9.4, 0], 3.4]], // the pockets
    parts: [...waist, ...both('thigh', 'bottom', shortLeg), ...both('thigh', 'bottom', pocket), ...both('thigh', 'bottom:accent', flap)],
  },
  skirt: {
    name: 'Knee skirt', bare: ['thigh', 'shin'],
    parts: [...waist, skirtHalf, mirrorWrap(skirtHalf)],
  },
};
