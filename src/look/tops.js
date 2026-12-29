// Tops. A top is the torso (body.js torsoAt) from the spine joint up, cut at the chest joint into two parts that
// round off inside each other, plus sleeves on LIMB.arm / LIMB.fore. It ends at the spine joint in a ball that fills
// the bottom's waistband; anything longer (coat tails) is `wrap` cloth hung from there. `bare` lists skin it leaves
// showing ('fore', 'arm'). `cover` lists solids that lie over the body's surface (a collar): gear tucks straps under them.
import { D, K, P, TAU, blob, both, curve, ease, grow, hoop, lerp, levels, lift, lowerLimb, plate, pleats, pointOf, profile, put, seamed, skin, solid, sum, twin, upperLimb, wrap } from './kit.js';
import { BELT, LIMB, SPINE, TORSO, WAIST, WRIST, pelvisAt, torso } from './body.js';

const { abs, cos, sin, PI } = Math;

// --- shared: the torso with a low neck stand, cut at the chest joint -------------------------------
const NECK_TOP = 19.5, NT = 28;
const jacketAt = profile([...TORSO, K(18.9, 5.6, 4.8, { rb: 5.3, z: -0.3, e: 2.2, tilt: -0.08 }), K(NECK_TOP, 4.9, 4.5, { rb: 4.9, z: -0.3, e: 2.1, tilt: -0.16 })]);
const CHEST_Y = [0, 3, 6, 8.8, 10.4, 11.6, 13, 14.4, 15.6, 16.5, 17.3, 17.9, 18.4, 18.9, NECK_TOP];
/** A raised strip down the front, `half` wide each side of the middle, from `top` down into the waistband. */
const frontEdge = ({ half, proud, top }) => (dy) => (a, s) => (cos(a) > 0 && abs(pointOf(s, a)[0]) < half ? proud * ease((top - s.y + dy) / 1.4) * ease((s.y - dy + SPINE - 0.2) / 1.2) : 0);
/** The two torso parts: chest (on the chest bone) and waist (on the spine bone, ending in the ball). */
function trunkParts(edge, { waistRel, angles }) {
  const chest = skin(CHEST_Y.map(jacketAt), { angles, rel: edge(0), cap0: -5, tuck0: [0.88, 0.4], m: 3 });
  const waist = skin(levels(-SPINE, 0, 1.36).map((y) => lift(jacketAt(y), SPINE)), { angles, rel: sum(waistRel, edge(SPINE)), cap0: -WAIST, cap1: 5.5, lead1: true, m: 3 });
  return [chest, waist];
}
/**
 * A fall collar: T is its fold at the neck, B its outer edge, both from the front tip round to the middle of the back.
 * `roll` is how far its middle bows up off the line between them; `h` how proud it stands.
 */
const fallCollar = (T, B, { nu = 16, nv = 3, h = 1.3, roll = 0.6, depth = 2.6, eu = 0.03 } = {}) => plate((u, v) => {
  const s = 1 - abs(u - 0.5) * 2, k = u < 0.5 ? 1 : -1, t = curve(T, s), b = curve(B, s), q = t.map((c, i) => lerp(c, b[i], v)), m = sin(v * PI) * roll;
  return [q[0] * k * (1 + m * 0.07), q[1] + m, q[2] + m * (q[2] > 0 ? 0.6 : -0.6)];
}, { nu, nv, eu, ev: 0.12, h, depth, from: [0, 12, 0] });

// Sleeve and forearm are one surface cut at the elbow, with one fold inside it on each half.
const NL = 16;
const sleeve = upperLimb(LIMB.arm, { n: NL, step: 3, fine: [[-13.8, -10.8, 0.5]], folds: [{ y: -12.7, h: 1.3, at: 0, spread: 2.2, w: 0.9 }] });
const foreSleeve = lowerLimb(LIMB.fore, { n: NL, step: 3, fine: [[-4.2, -1.2, 0.5]], folds: [{ y: -2.3, h: 1.3, at: 0, spread: 2.2, w: 0.9, flip: true }] });

// --- jacket: waist length, bloused over the belt, a fall collar, a flap over each breast pocket ---
const PLACKET = { half: 1.45, proud: 1.25, top: 11.4 };
const frontRing = seamed(NT, [PLACKET.half - 0.15, PLACKET.half + 0.15]);
// Where the jacket blouses over the belt there are a few broad gathers at the sides and back, gone by the ribs.
const gathers = pleats([4, 7, 10, 13].flatMap((k) => [k, NT - k]).map((k) => ({ at: (k * 360) / NT, h: 1.2, w: 9, y0: 2.0, y1: 7.2 })));
const [chest, waist] = trunkParts(frontEdge(PLACKET), { waistRel: gathers, angles: frontRing });
const collar = fallCollar(
  [[1.2, 14.9, 6.5], [4.1, 17.7, 4.1], [4.9, 19.3, 0.0], [3.8, 19.9, -3.7], [0, 20.2, -5.1]],
  [torso.front(4.8, 11.0), torso.front(7.5, 14.3), [7.6, 18.0, 0.2], torso.back(6.0, 17.4), torso.back(0, 16.2)],
);
const pocketFlap = plate((u, v) => torso.front(lerp(4.4, 9.6, u), lerp(5.4 - 1.3 * (1 - abs(u - 0.5) * 2), 8.5, v)), { nu: 4, nv: 2, eu: 0.12, ev: 0.14, h: 1.4, depth: 2.2 });
// The cuff closes under the sleeve as a shallow cone, so a bent wrist never shows inside it.
const cuff = solid([K(WRIST - 1.5, 2.8), K(WRIST - 0.8, 4.4, 4.4, { hard: true }), K(WRIST + 1.6, 4.4, 4.4, { hard: true })], { n: NL, steps: 1 });

// --- shirt: short sleeves, a pointed collar, a buttoned placket, two patch pockets; tucked in ---
const SPLACKET = { half: 1.15, proud: 1.2, top: 15.6 };
const shirtRing = seamed(NT, [SPLACKET.half - 0.15, SPLACKET.half + 0.15]);
const tuck = pleats([5, 9, 14, 19, 23].map((k) => ({ at: (k * 360) / NT, h: 1.2, w: 8, y0: 1.6, y1: 5.6 })));
const [shirtChest, shirtWaist] = trunkParts(frontEdge(SPLACKET), { waistRel: tuck, angles: shirtRing });
// Laid down as lightly as the polo's: the fold sits on the top of the neck stand, not above it, the outer edge stays
// nearer the neck, and it stands only 0.7 proud (0.06 mm at 8 mm) with hardly any roll.
const shirtCollar = fallCollar(
  [[0.9, 16.3, 6.0], [3.5, 18.3, 3.9], [4.75, 19.2, 0.0], [3.75, 19.45, -3.6], [0, 19.55, -4.8]],
  [torso.front(3.7, 13.0), torso.front(6.1, 15.9), [6.7, 18.0, 0.2], torso.back(5.2, 18.1), torso.back(0, 17.8)],
  { h: 0.7, roll: 0.12, nu: 28, nv: 5, eu: 0.06 }, // finer, so its points are smooth, with a softer bevel at the tips
);
// Patch pocket, and a flap lying on it with a pointed middle.
const patch = plate((u, v) => torso.front(lerp(4.3, 9.3, u), lerp(2.8, 8.4, v)), { nu: 3, nv: 3, eu: 0.12, ev: 0.12, h: 1.2, depth: 2.2 });
const shirtFlap = plate((u, v) => torso.front(lerp(4.0, 9.6, u), lerp(6.0 - 1.1 * (1 - abs(u - 0.5) * 2), 8.9, v), 1.0), { nu: 4, nv: 2, eu: 0.12, ev: 0.14, h: 1.3, depth: 2.2 });
// Buttons clear of where a satchel strap crosses the chest (y 1 to 10.5 at the middle).
const button = (y, bone = 'chest') => P(bone, 'top:dark', put(blob(1.05, 1.05, 0.8, 10, 2), [0, y + (bone === 'spine' ? SPINE : 0), torso.front(0, y)[2] + SPLACKET.proud + 0.35]));
// A short sleeve, a little loose, with a turned hem; the skin arm (bare 'arm') runs on inside it.
const HEM = -7.6;
const shortSleeve = solid([K(HEM, 4.7, 4.7, { hard: true, steps: 1 }), K(HEM + 2.0, 4.7, 4.7, { hard: true, steps: 1 }), K(HEM + 2.3, 4.35), K(-3.5, 4.4, 4.5), K(0, 4.4)], { n: NL, cap0: -0.6, cap1: 4.4, m: 4 });

// --- coat: to above the knee, lapels, a belt with a buckle, turned-back cuffs ---
// Below the belt the skirt is `wrap` cloth in two halves, each a hull of rings on the hips and on one thigh, so a
// stride opens it at the front and back instead of stretching a sail between the legs. The hem stops where the shin's
// knee ball begins (thigh y -15.4), or a bent shin would sink into it.
const COAT_PLACKET = { half: 1.45, proud: 1.25, top: 4.2 };
const [coatChest, coatWaist] = trunkParts(frontEdge(COAT_PLACKET), { waistRel: null, angles: frontRing });
// Lapels: a shawl from the waist of the V up round the neck, lying on the coat.
const lapels = fallCollar(
  [torso.front(0.9, 3.2), torso.front(2.2, 9.0), [3.4, 14.4, 6.2], [4.6, 18.0, 3.6], [4.9, 19.4, 0.0], [3.8, 19.9, -3.7], [0, 20.2, -5.1]],
  [torso.front(1.9, 2.6), torso.front(6.4, 9.0), torso.front(8.8, 13.4), torso.front(8.2, 16.0), [7.7, 18.1, 0.2], torso.back(6.0, 17.4), torso.back(0, 16.2)],
  { nu: 22 },
);
// The coat's belt lies over the trousers' belt (body.js BELT) with room to spare, and its buckle over theirs.
const CB = 0.45, CBUCKLE = [2.75, 1.25];
const coatBelt = hoop(pelvisAt, [[BELT[0] - 0.4, 0.2 + CB + 0.2], [BELT[0] - 0.1, BELT[2] + CB], [3.95, BELT[2] + CB], [5.15, BELT[2] + CB], [BELT[1] + 0.1, BELT[2] + CB], [BELT[1] + 0.4, 0.2 + CB + 0.2]], {
  angles: seamed(32, [CBUCKLE[1] - 0.15, CBUCKLE[1] + 0.15, CBUCKLE[0] - 0.15, CBUCKLE[0] + 0.15], { drop: 2, mid: true }),
  boss: (x, row) => (abs(x) > CBUCKLE[0] ? 0 : row === 0 || row === 5 ? 1.2 : abs(x) < CBUCKLE[1] && (row === 2 || row === 3) ? 0.15 : 1.4),
});
const coatCuff = solid([K(WRIST - 1.5, 2.8), K(WRIST - 0.8, 4.4, 4.4, { hard: true }), K(WRIST + 3.4, 4.4, 4.4, { hard: true })], { n: NL, steps: 1 });
// The skirt. Hip rings are whole (each half keeps the seat covered); thigh rings lean in past the middle so the
// halves overlap at rest and read as one skirt with a front opening and a back vent.
const HIPS_K = [K(3.4, 11.0, 8.9, { rb: 8.9, e: 2.4 }), K(0.5, 11.4, 9.0, { rb: 9.5, e: 2.5 }), K(-3.5, 11.7, 9.1, { rb: 9.8, e: 2.6 }), K(-7.0, 10.4, 7.0, { rb: 9.4, e: 2.6 }), K(-9.4, 8.0, 5.4, { rb: 8.2, e: 2.4 })];
const THIGH_K = [K(-2.5, 6.9, 7.0, { rb: 6.6, e: 2.6 }), K(-6.5, 6.9, 7.0, { rb: 6.3, e: 2.7, tilt: -0.1 }), K(-10.5, 6.8, 7.0, { rb: 6.1, e: 2.7, tilt: -0.18 }), K(-13.6, 6.8, 7.0, { rb: 6.1, e: 2.7, tilt: -0.24 })];
const ringPts = (s, n) => Array.from({ length: n }, (_, i) => pointOf(s, (i / n) * 2 * PI));
// Each half stops at a plane just past the middle (the left one further: it laps over the right, as a coat buttons),
// so the halves meet in one seam down the front and the back instead of crossing under the seat.
const LAP = { L: 1.1, R: 0.1 }, HIP_X = 5.5;
const keepSide = (side, pts, at) => pts.map(([x, y, z]) => [side === 'L' ? Math.max(x, at - LAP.L) : Math.min(x, at + LAP.R), y, z]);
const skirtOf = (hipKeys, thighKeys) => ['L', 'R'].map((side) => wrap('top', [
  ...hipKeys.map((s) => ['hips', keepSide(side, ringPts(s, 32), 0)]),
  ...thighKeys.map((s) => ['thigh' + side, keepSide(side, ringPts({ ...s, x: side === 'L' ? -LAP.L : LAP.R }, 28), side === 'L' ? -HIP_X : HIP_X)]),
]));
const skirt = skirtOf(HIPS_K, THIGH_K);
const coatButton = (y) => P('spine', 'top:dark', put(blob(1.15, 1.15, 0.8, 10, 2), [0, y + SPINE, torso.front(0, y)[2] + COAT_PLACKET.proud + 0.35]));

// The jacket comes down to the hip: a band over the trousers' belt (a tab over their buckle), then a short skirt.
const band = (tab, color) => P('hips', color, hoop(pelvisAt, [[BELT[0] - 0.4, 0.2 + CB + 0.2], [BELT[0] - 0.1, BELT[2] + CB], [3.95, BELT[2] + CB], [5.15, BELT[2] + CB], [BELT[1] + 0.1, BELT[2] + CB], [BELT[1] + 0.4, 0.2 + CB + 0.2]], {
  angles: seamed(32, [CBUCKLE[1] - 0.15, CBUCKLE[1] + 0.15, CBUCKLE[0] - 0.15, CBUCKLE[0] + 0.15], { drop: 2, mid: true }), boss: tab,
}));
const jacketBand = band((x, row) => (abs(x) > CBUCKLE[0] ? 0 : row === 0 || row === 5 ? 1.2 : 1.4), 'top');
const jacketSkirt = skirtOf([HIPS_K[0], HIPS_K[1], K(-3.0, 11.6, 9.0, { rb: 9.7, e: 2.6 }), K(-5.6, 10.9, 7.4, { rb: 9.4, e: 2.6 }), K(-9.0, 7.6, 5.4, { rb: 8.0, e: 2.4 })], [K(-0.8, 6.8, 6.9, { rb: 6.6, e: 2.6 }), K(-6.8, 6.8, 6.9, { rb: 6.4, e: 2.6, tilt: -0.08 })]);

// --- polo: a soft fall collar, a short two-button placket, plain short sleeves standing off the arm, the hem worn
// out over the belt (a band like the jacket's, the buckle showing under it) ---
const PPLACKET = { half: 1.05, proud: 1.0, top: 17.4, bottom: 11.6 };
/** A placket that stops: raised from `top` down to `bottom` only. */
const shortEdge = ({ half, proud, top, bottom }) => (dy) => (a, s) => (cos(a) > 0 && abs(pointOf(s, a)[0]) < half ? proud * ease((top - s.y + dy) / 1.2) * ease((s.y - dy - bottom) / 0.9) : 0);
const poloRing = seamed(NT, [PPLACKET.half - 0.15, PPLACKET.half + 0.15]);
// The polo's neck is lower than the shirts': no stand, just a soft opening the collar lies round.
const poloAt = profile([...TORSO, K(18.6, 5.2, 4.6, { rb: 4.9, z: -0.1, e: 2.1, tilt: 0.06 }), K(18.9, 4.8, 4.3, { rb: 4.5, z: -0.1, e: 2.0, tilt: 0.08 })]);
const POLO_Y = [...CHEST_Y.filter((y) => y < 18.5), 18.6, 18.9];
const poloChest = skin(POLO_Y.map(poloAt), { angles: poloRing, rel: shortEdge(PPLACKET)(0), cap0: -5, tuck0: [0.88, 0.4], m: 3 });
const poloWaist = skin(levels(-SPINE, 0, 1.36).map((y) => lift(poloAt(y), SPINE)), { angles: poloRing, rel: shortEdge(PPLACKET)(SPINE), cap0: -WAIST, cap1: 5.5, lead1: true, m: 3 });
// The collar: a thin band from the neck opening out over the trapezius, its two front corners resting on the chest
// either side of the placket. It lies on the cloth (fused), only 0.7 proud (0.06 mm at 8 mm): soft, not a stand.
const COLLAR_A = 30 * D;
const poloCollar = plate((u, v) => {
  const a = COLLAR_A + u * (TAU - 2 * COLLAR_A), back = (1 - Math.cos(a)) / 2, end = Math.max(0, 1 - Math.min(u, 1 - u) / 0.14);
  // Inner edge on the rim of the neck opening, so no ledge of shirt shows; the outer edge only a short way out over the
  // trapezius, nearer still behind, and at each front corner spread out and down to a point lying flat on the chest
  // beside the placket. It stands no higher than the rim: a collar laid down, not a stand.
  const yIn = lerp(lerp(18.8, 18.55, back ** 2), 18.6, end), inner = pointOf(poloAt(yIn), a, -0.25);
  const reach = lerp(lerp(2.5, 1.7, back ** 2), 3.1, end), drop = lerp(lerp(0.9, 0.7, back ** 2), 2.4, end);
  const outer = pointOf(poloAt(yIn), a - (u < 0.5 ? 1 : -1) * end * 0.12, reach);
  outer[1] = yIn - drop;
  const q = inner.map((c, i) => lerp(c, outer[i], v));
  q[1] += Math.sin(v * PI) * 0.06;
  return q;
}, { nu: 44, nv: 3, eu: 0.02, ev: 0.14, h: 0.7, depth: 1.6, from: [0, 12, 0] });
const poloButton = (y) => P('chest', 'top:dark', put(blob(0.85, 0.85, 0.7, 10, 2), [0, y, torso.front(0, y)[2] + PPLACKET.proud + 0.3]));
const PHEM = -8.6;
const poloSleeve = solid([K(PHEM, 4.95, 5.0, { hard: true, steps: 1 }), K(PHEM + 1.3, 4.95, 5.0, { hard: true, steps: 1 }), K(PHEM + 1.6, 4.75, 4.8), K(-3.5, 4.55, 4.65), K(0, 4.4)], { n: NL, cap0: -0.6, cap1: 4.4, m: 4 });
const poloHem = P('hips', 'top', hoop(pelvisAt, [[BELT[0] + 0.5, 0.2 + CB + 0.2], [BELT[0] + 0.8, BELT[2] + CB], [BELT[1] + 0.1, BELT[2] + CB], [BELT[1] + 0.4, 0.2 + CB + 0.2]], { n: 32 }));

export const ITEMS = {
  shirt: {
    name: 'Work shirt', bare: ['arm', 'fore'], cover: [shirtCollar],
    clear: [['chest', [-7, 6.0, 6.8], [7, 6.0, 6.8], 2.8]], // the pockets stand off the chest
    parts: [
      P('chest', 'top', shirtChest), P('spine', 'top', shirtWaist), P('chest', 'top:accent', shirtCollar),
      ...twin('chest', 'top', patch), ...twin('chest', 'top', shirtFlap),
      button(14.4), button(10.9), button(-0.5, 'spine'), button(-4.2, 'spine'),
      ...both('arm', 'top', shortSleeve),
    ],
  },
  polo: {
    name: 'Polo', bare: ['arm', 'fore'], cover: [poloCollar],
    parts: [
      P('chest', 'top', poloChest), P('spine', 'top', poloWaist), poloHem, P('chest', 'top', poloCollar),
      poloButton(16.0), poloButton(13.4),
      ...both('arm', 'top', poloSleeve),
    ],
  },
  jacket: {
    name: 'Jacket', bare: [], cover: [collar],
    clear: [['chest', [-7, 6.9, 6.5], [7, 6.9, 6.5], 2.8]], // the pocket flaps stand off the chest
    parts: [
      P('chest', 'top', chest), P('spine', 'top', waist), jacketBand, ...jacketSkirt, P('chest', 'top:accent', collar), ...twin('chest', 'top', pocketFlap),
      ...both('arm', 'top', sleeve), ...both('fore', 'top', foreSleeve), ...both('fore', 'top:accent', cuff),
    ],
  },
  coat: {
    name: 'Long coat', bare: [], cover: [lapels],
    clear: [['chest', [-4.5, 8.5, 3.2], [4.5, 13.5, 3.2], 7.2], ['chest', [4.5, 8.5, 3.2], [-4.5, 13.5, 3.2], 7.2]], // the lapels
    parts: [
      P('chest', 'top', coatChest), P('spine', 'top', coatWaist), P('chest', 'top', lapels), P('hips', 'top:accent', coatBelt), ...skirt, coatButton(-0.6), coatButton(-4.6),
      ...both('arm', 'top', sleeve), ...both('fore', 'top', foreSleeve), ...both('fore', 'top:dark', coatCuff),
    ],
  },
};
