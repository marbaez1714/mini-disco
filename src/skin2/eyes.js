// The goofy eyes of the mascot heads (`gaze` in modes.js), which can be made again at random: where each one looks, how large it is and how large its pupil. Like the limbs of the
// zombie (limbs.js) these are worn as garments without a shape (`gaze_l-up`, `pupil_r-big`), so undo, saved figures and the tests know them. With none of them on, a head has the eyes it was made with.
import { RAD, egg } from './mode-kit.js';

const TURN = { ahead: null, left: 0, upleft: 45, up: 90, upright: 135, right: 180, downright: 225, down: 270, downleft: 315 };      // left is the figure's own
const EYE = { small: 0.75, normal: 1, big: 1.2 }, PUPIL = { small: 0.65, normal: 1, big: 1.35 }, TILT = 30 * RAD;                  // TILT: how far from straight ahead an eye looks
const KINDS = { gaze: TURN, eye: EYE, pupil: PUPIL }, SLOTS = Object.keys(KINDS).flatMap((kind) => ['l', 'r'].map((s) => `${kind}_${s}`)), choices = (slot) => Object.keys(KINDS[slot.slice(0, -2)]);
export const EYE_WEAR = Object.fromEntries(SLOTS.flatMap((slot) => choices(slot).map((is) => [`${slot}-${is}`, { label: `${slot} ${is}`, slot, eye: is }])));

/** What these clothes say about the eyes: { l: { gaze, eye, pupil }, r: ... }, or nothing for those the head was made with. */
export function eyesOf(ids) {
  const on = Object.fromEntries(ids.filter((id) => EYE_WEAR[id]).map((id) => [EYE_WEAR[id].slot, EYE_WEAR[id].eye])); if (!Object.keys(on).length) return null;
  return Object.fromEntries(['l', 'r'].map((s) => [s, { gaze: on['gaze_' + s] ?? 'ahead', eye: on['eye_' + s] ?? 'normal', pupil: on['pupil_' + s] ?? 'normal' }]));
}
/** These clothes with other eyes, never the same ones again. */
export function randomEyes(ids) {
  const was = ids.filter((id) => EYE_WEAR[id]).sort().join(), rest = ids.filter((id) => !EYE_WEAR[id]);
  for (;;) { const now = SLOTS.map((slot) => { const l = choices(slot); return `${slot}-${l[Math.floor(Math.random() * l.length)]}`; }); if (now.toSorted().join() !== was) return [...rest, ...now]; }
}
/** For tidy in costumes.js: only a head that has such eyes keeps them. `by`: slot to garment. */
export function tidyEyes(by, has) { if (!has) for (const slot of SLOTS) delete by[slot]; }

const times = (p, q) => p.map((x, i) => x * q[i]), long = (p) => Math.hypot(...p), unit = (p) => { const l = long(p); return p.map((x) => x / l); };
/** Two eyes for a head, always as white, white, pupil, pupil, the figure's left one first. `at`: the middle of the left one, `size` and `pupil`: three half widths, `out`: the way the left one faces,
 *  `looks`: where the two pupils sit on the eyes it was made with; `gaze`: other ones instead (eyesOf). */
export function eyes({ at, size, pupil, out = [0, 0, 1], looks }, gaze) {
  const made = [['l', 1], ['r', -1]].map(([side, s], i) => {
    const o = [s * at[0], at[1], at[2]], e = gaze?.[side]; if (!e) return [egg(o, size), egg(looks[i], pupil, 8)];
    const k = EYE[e.eye], R = size.map((x) => x * k), P = pupil.map((x) => x * k * PUPIL[e.pupil]), f = unit([s * out[0], out[1], out[2]]), a = TURN[e.gaze], t = a === null ? 0 : TILT;
    const x = unit([f[2], 0, -f[0]]), y = [f[1] * x[2] - f[2] * x[1], f[2] * x[0] - f[0] * x[2], f[0] * x[1] - f[1] * x[0]];      // to the figure's left, and up, on the front of the eye
    const on = times(R, f.map((v, q) => v * Math.cos(t) + (x[q] * Math.cos(a * RAD) + y[q] * Math.sin(a * RAD)) * Math.sin(t))), way = unit(on);
    const d = long(on) + (pupil[2] * k) / 2 - long(times(P, way));      // whatever its size, a pupil stands out as far: it has to show in a print, without colours
    const c = o.map((v, q) => v + f[q] * long(times(size, f)) * Math.max(0, 1 - k));      // a small eye reaches as far out as the one it takes the place of, or a frog's would sink into its lid
    return [egg(c, R), egg(c.map((v, q) => v + way[q] * d), P, 8)];
  });
  return [0, 1].flatMap((n) => made.map((e) => e[n]));
}
