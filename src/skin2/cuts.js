// Hems that are not a straight line round the body: the neck and armholes of a vest, and straps over the shoulders. Used by `tailor`
// in costumes.js. Drawn as seen from the front, on one half of the body: x as a share of the way out to the shoulder joint, height as
// a share of the way up to it from the hip joints (the top of the shoulder is at about 1.15), so one drawing fits every body.
//   vest   { neck, arm }           [height, x] points of the neckline and of the armhole; `backNeck`, `backArm` for the back when different.
//                                  Where the neckline passes below 0 it closes in the middle.
//   bib    { high, sides }        a piece on the chest, up to the height `high`: [height, x] points down its side; `bottom` as for any garment
//   strap  { front, back, wide }   the middle line of a strap as [x, height] points, from the top of the shoulder down, and its width in cm on the man.
//                                  Only the front or only the back is fine too. It runs on in a straight line past its last point.
//          { low, backLow }        where it stops, as a height (left out: it runs on until it meets the arm or the other side)
const CM = 96.57 / 180, lerp = (a, b, t) => a + (b - a) * t;
const along = (pts, x) => { let i = 1; while (i < pts.length - 1 && x > pts[i][0]) i++; const [a, b] = [pts[i - 1], pts[i]]; return lerp(a[1], b[1], Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])))); };
const MAN = 42.9;                           // cm from the man's hip joints up to his shoulder joints
const NONE = [-9, 'none'];

/** How far a point lies to the outer side of a line of [x, y] points that starts at the top and runs on at both ends. */
function aside(line, x, y) {
  let best = Infinity, side = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); let t = ((x - a[0]) * dx + (y - a[1]) * dy) / (l * l);
    if (i > 1) t = Math.max(0, t); if (i < line.length - 1) t = Math.min(1, t);
    const d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (d < best - 1e-6) { best = d; side = Math.sign((x - a[0]) * -dy + (y - a[1]) * dx); }
  }
  return best * side;
}

/** The hems of a garment with a `vest`, `bib` or `strap`: how far inside each of them a skin point is, in units. */
export function shaped(b, g, { hips, z0, arm, neck: throat, bottom }) {
  const X = b.head.upperarm_l.x, Y = b.head.upperarm_l.y - hips, soft = 3 * CM;
  const back = (p) => { const t = Math.min(1, Math.max(0, (z0 - p[2]) / soft / 2 + 0.5)); return t * t * (3 - 2 * t); };      // 0 in front, 1 behind
  if (g.vest) {
    const { neck, arm: hole, backNeck = neck, backArm = hole } = g.vest;
    const of = [
      (p, h, k, w) => [Math.min((0.349 - throat(w)) * 20, Math.abs(p[0]) - lerp(along(neck, h), along(backNeck, h), k) * X), 'scoop'],
      (p) => [p[1] - bottom, 'bottom'],
      (p, h, k, w) => { const f = lerp(along(hole, h), along(backArm, h), k) * X - Math.abs(p[0]); return arm(w) > 0.5 && f > -0.5 ? NONE : [h < hole[0][0] - 0.2 && arm(w) <= 0.5 ? Math.max(f, 0.5) : f, 'arm']; },      // far below the armhole nothing is outside it, however wide the hips
    ];
    return { ends: 3, edge: (p, w, only) => { const h = (p[1] - hips) / Y, k = back(p); return only ? of[only - 1](p, h, k, w) : of.map((f) => f(p, h, k, w)).reduce((a, c) => (c[0] < a[0] ? c : a)); } };
  }
  if (g.bib) {
    const { high, sides } = g.bib, of = (p, w, n) => (p[2] < z0 || arm(w) > 0.5 ? NONE : n === 1 ? [hips + high * Y - p[1], 'end'] : n === 2 ? [p[1] - bottom, 'bottom'] : [along(sides, (p[1] - hips) / Y) * X - Math.abs(p[0]), 'side']);
    return { ends: 3, edge: (p, w, only) => (only ? of(p, w, only) : [1, 2, 3].map((n) => of(p, w, n)).reduce((a, c) => (c[0] < a[0] ? c : a))) };
  }
  const s = g.strap, half = (s.wide / 2) * (Y / MAN), line = (l) => l?.map(([x, h]) => [x * X, hips + h * Y]), lines = [line(s.front), line(s.back)], lows = [s.low, s.backLow];
  const of = (p, w, n) => {
    const i = p[2] < z0 ? 1 : 0, l = lines[i]; if (!l || arm(w) > 0.5 || throat(w) > 0.349) return NONE;
    if (n === 3) return [lows[i] === undefined ? 9 : p[1] - hips - lows[i] * Y, 'end'];
    const d = aside(l, Math.abs(p[0]), p[1]); return [n === 1 ? half + d : half - d, 'strap'];
  };
  return { ends: 3, edge: (p, w, only) => (only ? of(p, w, only) : [1, 2, 3].map((n) => of(p, w, n)).reduce((a, c) => (c[0] < a[0] ? c : a))) };
}
