// WAIFU MODE: an anime heroine as a grown woman: big eyes in a small face, pink hair with a fringe and two tails, and a maid's dress with an apron, a bow at the back and a frill
// in the hair. Made with mode-kit.js; what each field does is at the top of modes.js. The build (`frame`) only has a larger head, longer legs and a neater waist, on any of the bodies.
import { crisp } from './gear.js';
import { SOFT, cap, face } from './hair-more.js';
import { CM, FOAM, RAD, drum, egg, lerp, loft, on, onHead, rope, round, trunk, twice } from './mode-kit.js';
import { skull } from './patches.js';

const HAIR = '#ee86ae', DRESS = '#38405f', WHITE = '#fbf7ef', RED = '#cf3550', INK = '#33283a', SKIN = '#f3cdb4', IRIS = '#3f8fd0';
/** The height of a hat's rim over the ears (`under`: see `rim` in costumes.js). */
const rimAt = (g, deg) => { const l = g.under; let i = 1; while (i < l.length - 1 && deg > l[i][0]) i++; const [a, b] = [l[i - 1], l[i]]; return lerp(a[1], b[1], Math.min(1, Math.max(0, (deg - a[0]) / (b[0] - a[0])))); };
/** Hair and ribbon: round all over, their ends too. */
const soft = (shape) => crisp(shape, 110);
/** Two loops and a knot, seen from the front, round [side, up, forward]. */
const bow = ([x, y, z], k, droop = 0) => [...twice((s) => soft(rope([[x + s * 0.6 * k, y, z], [x + s * 2.6 * k, y + (0.5 - droop) * k, z], [x + s * 4.8 * k, y + (0.8 - droop * 1.6) * k, z], [x + s * 6.4 * k, y + (0.9 - droop * 2) * k, z], [x + s * 7.2 * k, y + (0.9 - droop * 2.2) * k, z]], [1.1 * k, 2 * k, 3 * k, 2.9 * k, 1.7 * k], 10))), egg([x, y, z], [1.7 * k, 1.9 * k, 2 * k])];
const tag = (list, lump, more) => list.map((x, i) => ({ ...x, lump: lump + i, ...more }));

/** A smooth face with a small chin over the figure's own, as [up, in front, at the side]. The eyes, a dot of a nose and a smile lie on it, each layer of an eye a little further out
 *  than the one under it, so that they show in a print too. */
const MASK = [[-12.4, 9.4, 3], [-11.4, 12.2, 4.6], [-9, 13, 6.6], [-5.5, 13.6, 8.6], [-1, 13.8, 9.6], [4, 13.6, 9.8], [9, 12.4, 9.4], [11.4, 8.6, 7]], DIRS = [0, 14, 28, 42, 56, 70, 85, 100, 130, 180];
function features(b) {
  const F = face(b), { wide } = skull(b), R = wide * CM, own = (deg, y) => F.wide(deg, F.eye + y * F.U) / R, tip = Math.max(...[-2, -3, -4, -5].map((y) => own(0, y))), k = (tip + 0.5) / 13.8;
  // no narrower anywhere than the face inside it
  const rows = MASK.map(([y, front, side], i) => { const near = (d) => Math.max(...(i === 1 ? [0, 0.6] : [-1, 0, 1]).map((o) => own(d, y + o))), f = Math.max(front * k, i && i < 7 ? near(0) + 0.5 : 0); let s = side; if (i && i < 7) for (const d of DIRS.slice(1, 7)) { const r = near(d) + 0.5, left = 1 / r ** 2 - (Math.cos(d * RAD) / f) ** 2; if (left > 0) s = Math.max(s, Math.min(side + 5, Math.sin(d * RAD) / Math.sqrt(left))); } return [y, f, s]; });
  const reach = (deg, [, f, s]) => 1 / Math.hypot(Math.sin(deg * RAD) / s, Math.cos(deg * RAD) / (deg > 90 ? 5 : f));
  const at = (x, y, o) => { let i = 1; while (i < rows.length - 1 && y > rows[i][0]) i++; const [p, q] = [rows[i - 1], rows[i]], t = (y - p[0]) / (q[0] - p[0]), deg = Math.atan2(x, 12) / RAD, r = lerp(reach(Math.abs(deg), p), reach(Math.abs(deg), q), t) + o; return [Math.sin(deg * RAD) * r, y, Math.cos(deg * RAD) * r]; };
  /** An oval on the face: its middle, half its width and height, and how far out it stands. */
  const oval = (x, y, rx, ry, out, n = 14) => loft([[1, -2], [1, out - 0.2], [0.86, out]].map(([k, o]) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI; return at(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k, o); })));
  /** A stroke along [side, up, half its width] points. */
  const line = (pts, out) => loft(pts.map(([x, y, h]) => [[-h, -2], [-h, out - 0.25], [0, out], [h, out - 0.25], [h, -2]].map(([v, o]) => at(x, y + v, o))));
  return tag(onHead(b, [
    soft(round(DIRS, rows.map((row) => DIRS.map((d) => [row[0], reach(d, row)])))),
    ...twice((s) => oval(s * 4.5, -2.2, 2.7, 3.7, 0.4)), ...twice((s) => oval(s * 4.3, -2.3, 2.1, 3.3, 0.75)), ...twice((s) => oval(s * 4.3, -2, 1.1, 1.9, 1, 10)), ...twice((s) => oval(s * 4.3 + 0.8, -0.5, 0.8, 1, 1.3, 8)),
    ...twice((s) => line([[1.5, -0.2, 0.3], [2.5, 1.2, 0.6], [4.3, 1.9, 0.8], [6.2, 1.2, 0.8], [7.5, -0.6, 0.6], [8.3, -0.7, 0.2]].map(([x, y, h]) => [s * x, y, h]), 1.1)),
    egg(at(0, -5.8, 0), [0.6, 0.6, 0.8], 6), line([[-1.7, -8, 0.2], [-0.9, -8.6, 0.42], [0, -8.8, 0.5], [0.9, -8.6, 0.42], [1.7, -8, 0.2]], 0.6),
  ]), FOAM + 14);
}

/** The fringe, a lock before either ear, and the two tails. Below a hat the tails are tied lower, and the fringe is left out. */
function locks(b, g) {
  const y = g.under ? Math.min(7, rimAt(g, 90) - 4.5) : 7, tail = (s) => rope([[s * 8, y, -3], [s * 13, y + 1.4, -4], [s * 17.4, y + 0.6, -5], [s * 20.6, y - 5, -6], [s * 21.6, y - 13, -6.6], [s * 20.4, y - 21, -6.6], [s * 18.6, y - 27, -5.6], [s * 19.6, y - 31.4, -4.6]], [2.4, 2.6, 4.6, 5.4, 5.2, 4.2, 2.8, 0.7], 12);
  const top = g.under ? Math.min(5, rimAt(g, 60) - 4) : 5, side = (s) => soft(rope([[s * (g.under ? 7.4 : 8), top + (g.under ? 0 : 2), 6], [s * (g.under ? 8.6 : 9.5), top - 0.4, 6.6], [s * 10.6, Math.min(-1, top - 3.4), 6.4], [s * 10.5, -6.6, 6.4], [s * 10, -11, 6.6], [s * 9.4, -14, 6.8]], [1.2, 2.1, 2.3, 2.1, 1.4, 0.4], 8));
  const fringe = [[-7.4, 3.2, 9.6], [-3.9, 3.4, 12.4], [0.2, 2.6, 13.4], [4.2, 3.5, 12.2], [7.6, 3, 9.4]].map(([x, low, z]) => soft(rope([[x * 0.5, 13, z - 7], [x * 0.74, 12.2, z - 3.2], [x * 0.94, 8.8, z + 0.1], [x, 5.8, z + 0.5], [x * 1.03, 3.9 + (low - 3) * 0.6, z + 0.2], [x * 1.05, low - 0.3, z - 0.1]], [1.2, 2.4, 2.7, 2.1, 1.2, 0.4], 8)));
  return [...tag(onHead(b, twice(tail).map(soft)), FOAM, { least: 2 }), ...tag(onHead(b, twice(side)), FOAM + 2), ...(g.under ? [] : tag(onHead(b, fringe), FOAM + 4))];
}
function bows(b, g) { const y = g.under ? Math.min(7, rimAt(g, 90) - 4.5) : 7; return tag(onHead(b, twice((s) => bow([s * 13, y + 1.6, -1.4], 0.86)).flat()), SOFT + 9); }

/** A pleated frill from ear to ear, on top of the hair as it lies. */
function frill(b, g, { cast }) {
  const { k, wide, c } = skull(b), U = k * CM, N = 17, z = c[2] + 1.6 * wide * CM;
  const rings = Array.from({ length: N }, (_, i) => {
    const a = lerp(-58, 58, i / (N - 1)) * RAD, d = [Math.sin(a), Math.cos(a), 0], p = cast([c[0] + d[0] * 60 * CM, c[1] + d[1] * 60 * CM, z], d.map((x) => -x)) ?? [d[0] * 13 * U, c[1] + d[1] * 13 * U, z], high = i % 2 ? 3.6 : 2.6, lean = i % 2 ? 0.7 : 0;
    return [[-2, -1.5], [high * 0.6, -1.6 + lean], [high, -0.9 + lean], [high, 0.9 + lean], [high * 0.6, 1.6 + lean], [-2, 1.5]].map(([up, f]) => [p[0] + d[0] * up * U, p[1] + d[1] * up * U, z + f * U]);
  });
  return [{ ...loft(rings), w: on(b, 'head'), s: c, lump: FOAM + 13 }];
}

/** The bow that ties the apron, with its two ends hanging down over the skirt. */
function sash(b) {
  const T = trunk(b), y = 10, z = -T.bulk(8, 12).back - 3.8;      // by the body, not by what is worn: a backpack hangs over it
  return T.put(bow([0, y, z], 1.25, 0.35), { pelvis: 0.5, spine_01: 0.5 }, { lump: FOAM + 27, least: 2 });
}
function brooch(b, g, { cast }) { const T = trunk(b), y = 41, z = (cast([0, T.hips + y * T.U, 80 * T.U], [0, 0, -1])?.[2] ?? 10 * T.U) / T.U; return T.put(bow([0, y, z - 0.2], 0.72, 0.3), 'spine_03', { lump: FOAM + 30, least: 1 }); }

/** The turned-down tops of the socks, a little below the knee. The socks themselves are only a colour (`legs`). */
const socks = (b) => ['l', 'r'].map((s, i) => {
  const K = b.head['calf_' + s], A = b.head['foot_' + s], d = A.clone().sub(K).normalize(), o = K.clone().addScaledVector(d, 5 * CM), mid = [0, 0, 0], ring = []; let r = 0;
  for (let v = 0; v < b.count; v++) { const p = [0, 1, 2].map((q) => b.pos[v * 3 + q]); if (p[0] * o.x > 0 && Math.abs(p[1] - o.y) < 3.5 * CM) ring.push(p); }
  for (const q of [0, 2]) mid[q] = (Math.min(...ring.map((p) => p[q])) + Math.max(...ring.map((p) => p[q]))) / 2; for (const p of ring) r = Math.max(r, Math.hypot(p[0] - mid[0], p[2] - mid[2]));
  return { ...soft(drum([mid[0], o.y, mid[2]], d.toArray(), 16, [[-2, r - 1.2 * CM], [-1.9, r - 0.1 * CM], [-1, r + 0.45 * CM], [1, r + 0.5 * CM], [1.9, r - 0.1 * CM], [2, r - 1.2 * CM]].map(([t, x]) => [t * CM, x]))), w: on(b, 'calf_' + s), s: o.toArray(), lump: SOFT + 15 + i };
});

export const WAIFU = { socks, waifuFace: features, waifuLocks: locks, waifuBows: bows, frill, sash, brooch };
export const WAIFU_MODES = {
  waifu: { label: 'Waifu', slot: 'mode', hides: ['hair', 'beard', 'feet'], frame: { head: 1.32, shoulders: 0.92, waist: 0.88, legs: 1.06 }, skin: SKIN, pose: 'wave', cries: ['Kyaa!', 'Sugoi!', 'Ganbatte!', 'B-baka!', 'Welcome home!'], sound: 'giggle', boop: ['face', 0],
    parts: {
      frill: { solid: 'frill', bare: 'head' }, locks: { solid: 'waifuLocks', strand: true }, bows: { solid: 'waifuBows', strand: true }, face: { solid: 'waifuFace' },
      sash: { solid: 'sash', bare: 'any' }, brooch: { solid: 'brooch', bare: 'top' },
      hair: cap({ at: [0, 24, 46, 70, 92, 124, 180], crown: 3.4, thick: [[0, 2, 2, 1.8, 1.4, 1.4, 1.4, 1.4], [0.28, 3.4, 3.4, 3, 2.4, 2.2, 2.2, 2.4], [0.56, 4, 4, 3.8, 3.5, 3.2, 3.2, 3.4], [0.84, 3.8, 3.8, 3.8, 3.7, 3.6, 3.6, 3.6]] }),
      socks: { solid: 'socks', bare: 'bottom' },
      band: { bare: 'any', top: 13, bottom: 7, ease: 1.6, hang: 0.1, over: 2.6 },
      flap: { bare: 'any', top: 9, bottom: -5.5, ease: 1.8, hang: 0.5, over: 1.2, panel: [[-5.5, 9.5], [0, 10.4], [9, 8.6]] },
      bib: { bare: 'top', top: 36, bottom: 7, ease: 1.6, hang: 0.3, over: 1.2, panel: [[7, 8.6], [20, 9], [30, 8.4], [36, 7]] },
      bodice: { bare: 'top', neck: true, bottom: -6.5, sleeve: 0.5, ease: 1.3, hang: 0.2, flare: 2.4 },
      hem: { bare: 'any', patch: 'skirt', joins: 'bodice', from: -6.5, leg: 0.94, ease: 2, flare: 8 },
      bloomers: { bare: 'bottom', top: 6, leg: 0.6, ease: 0.9, hang: 0.3, legHang: 0.3, drop: 0.4 },
      feet: { patch: 'shoe', top: 10.6, ease: 1.4, toe: 1.1, upper: [[0, 7.8], [0.3, 7.6], [0.54, 6.6], [0.72, 5], [1, 4.2]], vamp: [5.6, 6.2, 8.4, 8.8], spring: 0.7, arch: 1.8, sole: 2.8, welt: 0.5 },
    },
    colours: { frill: WHITE, locks: HAIR, bows: RED, hair: HAIR, face: [SKIN, WHITE, WHITE, IRIS, IRIS, INK, INK, WHITE, WHITE, INK, INK, SKIN, '#b8475a'], sash: WHITE, brooch: RED, band: WHITE, bib: WHITE, bodice: DRESS, hem: DRESS, bloomers: DRESS, socks: WHITE, flap: WHITE, legs: WHITE, feet: '#4a2f38', 'feet.sole': INK } },
};
