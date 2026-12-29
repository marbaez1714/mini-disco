// Limbs that are gone, for the zombie: any arm or leg ends halfway down (`half`) or near the body (`none`), in a stump with the bone sticking out. Which ones is part of what is
// worn, as garments without a shape (`leg_r-half`), so undo, saved figures and the tests know them as they know clothes; a mode allows them with `limbs` (modes.js), the ones it starts with.
// The figure is dressed whole and cut afterwards: all there is of the limb past the cut, skin, sleeve and shoe, is pressed flat against it. So any clothes will do, and poses stay those of the whole body.
import { CM, FOAM, drum, egg, on, rope, spike } from './mode-kit.js';

export const LIMBS = { arm_l: 'Left arm', arm_r: 'Right arm', leg_l: 'Left leg', leg_r: 'Right leg' }, LEVELS = { whole: 'Whole', half: 'Half', none: 'Gone' };
export const LIMB_WEAR = Object.fromEntries(Object.keys(LIMBS).flatMap((slot) => Object.entries(LEVELS).map(([level, label]) => [`${slot}-${level}`, { label, slot, limb: level }])));
const BONES = { arm: ['upperarm_', 'lowerarm_', 'hand_'], leg: ['thigh_', 'calf_', 'foot_'] }, AT = { arm: { none: 0.42, half: 0.4 }, leg: { none: 0.45, half: 0.36 } };      // AT: how far down the upper or lower part the cut is

/** How much of each limb there is with these clothes on: { arm_l: 'half', ... }. */
export const limbsOf = (ids) => Object.fromEntries(Object.keys(LIMBS).map((slot) => [slot, LIMB_WEAR[ids.find((id) => LIMB_WEAR[id]?.slot === slot)]?.limb ?? 'whole']));
/** These clothes with one limb changed; and with left and right changed over. */
export const withLimb = (ids, slot, level) => [...ids.filter((id) => LIMB_WEAR[id]?.slot !== slot), `${slot}-${level}`];
export const mirrored = (ids) => { const now = limbsOf(ids); return Object.keys(LIMBS).reduce((l, slot) => withLimb(l, slot, now[slot.slice(0, 4) + (slot.endsWith('l') ? 'r' : 'l')]), ids); };
/** For tidy in costumes.js: the limbs of the mode that is on. `by`: slot to garment. A limb is only named when it is not as the mode has it. */
export function tidyLimbs(by, start) {
  for (const slot in LIMBS) { if (!start) { delete by[slot]; continue; } by[slot] ??= `${slot}-${start[slot] ?? 'whole'}`; if (!start[slot] && by[slot] === `${slot}-whole`) delete by[slot]; }
}

const known = new WeakMap(), sub = (p, q) => p.map((x, i) => x - q[i]), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], add = (p, d, t) => p.map((x, i) => x + d[i] * t), size = (p) => Math.hypot(...p);
/** How much of point v is carried by these bones. */
const share = ({ si, sw }, v, bones) => { let s = 0; for (let k = 0; k < 4; k++) if (bones.has(si[v * 4 + k])) s += sw[v * 4 + k]; return s; };
/** The body `b` with `lost`: where each missing limb is cut (`o` the middle, `d` the way it went on, `r` how thick, `bone` what carries the stump), and `gone`, the points past it. Its shape is still whole:
 *  see sever. `whole`: the body it is made from, for props to be fitted to; `stub`: the bare body really cut. The same one each time it is asked for. */
export function without(b, ids) {
  const now = limbsOf(ids), key = Object.values(now).join(); if (Object.values(now).every((x) => x === 'whole')) return b;
  if (!known.has(b)) known.set(b, new Map()); const done = known.get(b); if (done.has(key)) return done.get(key);
  const lost = {}, gone = new Uint8Array(b.count), at = (v) => [b.pos[v * 3], b.pos[v * 3 + 1], b.pos[v * 3 + 2]];
  for (const slot in LIMBS) if (now[slot] !== 'whole') {
    const [kind, s] = slot.split('_'), level = now[slot], [up, lo, end] = BONES[kind].map((n) => n + s), [bone, next] = level === 'none' ? [up, lo] : [lo, end], A = b.head[bone].toArray(), B = b.head[next].toArray();
    const l = size(sub(B, A)), d = sub(B, A).map((x) => x / l), k = AT[kind][level] * l, far = new Set((level === 'none' ? [up, 'uptwist_' + s, lo, end] : [lo, end]).map((n) => b.skinNames.indexOf(n)));
    const past = Float32Array.from({ length: b.count }, (_, v) => (share(b, v, far) < 0.5 ? NaN : dot(sub(at(v), A), d) - k)), ring = [];
    for (let t = 0; t < b.idx.length; t++) { const v = b.idx[t], w = b.idx[t % 3 === 2 ? t - 2 : t + 1]; if (past[v] < 0 && past[w] >= 0) { const f = past[v] / (past[v] - past[w]), p = at(v); ring.push(add(p, sub(at(w), p), f)); } }
    const o = [0, 1, 2].map((q) => (Math.min(...ring.map((p) => p[q])) + Math.max(...ring.map((p) => p[q]))) / 2), r = ring.reduce((s, p) => s + size(sub(p, o)), 0) / ring.length;
    past.forEach((x, v) => { if (x > 0) gone[v] = 1; }); lost[slot] = { kind, s, level, bone, far, o, d, r, solids: null }; lost[slot].solids = stump(lost[slot]);
  }
  const out = { ...b, lost, gone, whole: b.whole ?? b, stub: sever({ ...b, pos: b.pos.slice(), corr: b.corr.slice(), si: b.si.slice(), sw: b.sw.slice(), main: b.main.slice(), sink: new Float32Array(b.count * 3), lump: new Uint8Array(b.count) }, lost) }; done.set(key, out); return out;
}
/** What is left of a limb: raw meat with a ragged rim, and what sticks out of it, always five pieces. A forearm keeps a clean bone with its knuckle, the others are snapped. */
function stump({ kind, level, o, d, r }) {
  const k = Math.min(1.5, Math.max(0.8, r / (4 * CM))), at = (t, x = 0) => add(add(o, d, t * CM), n, x * CM), l = Math.hypot(d[0], d[1]) || 1, n = [d[1] / l, -d[0] / l, 0], m = (kind === 'leg' ? 0.8 : 1) * k;
  const meat = drum(at(-3), d, 10, [[0, 0.88 * r], [2.4 * CM, 1.18 * r], [(2.4 + 1.4 * m) * CM, 1.04 * r], [(2.4 + 2.4 * m) * CM, 0.58 * r]]), c = (x) => x * CM;
  if (kind === 'arm' && level === 'half') return [meat, rope([at(0), at(7), at(12), at(14.4)], [2, 1.8, 2.2, 1].map(c), 7), ...[1.5, -1.5].map((x) => egg(at(12.6, x), [2, 2, 2].map(c), 7)), spike(at(1, -2.6), at(8, -3.4), c(1.6), 5)];
  const long = kind === 'leg' ? 6.4 : 8, w = (kind === 'leg' ? (level === 'half' ? 2.3 : 2.9) : 2.1);      // short on a leg: it may have to stand on it
  return [meat, rope([at(0), at(long * 0.6), at(long)], [w, w * 0.9, w * 0.96].map(c), 7), spike(at(long - 1.6, w * 0.45), at(long + 2.6, w * 0.62), c(w * 0.55), 5), spike(at(long - 1.6, -w * 0.4), at(long + 1.2, -w * 0.5), c(w * 0.6), 5), spike(at(0, -w * 1.7), at(long * 0.75, -w * 1.9), c(1.7), 5)];
}
/** All stumps of a body, as hard pieces for costumes.js. */
export const stumps = (b) => Object.values(b.lost ?? {}).flatMap(({ solids, bone, o }, i) => solids.map((x, j) => ({ ...x, w: on(b, bone), s: o, least: Infinity, lump: FOAM + i * 5 + j })));
/** The dressed mesh `d` with those limbs cut off, in place. A skirt or the tails of a coat stay: they only hang round the leg. */
export function sever(d, lost) {
  const loose = new Uint8Array(d.count); if (d.drape) for (const v of [d.drape.low, ...d.drape.rim, ...d.drape.grid.flat(), ...d.drape.inner.flat()]) loose[v] = 1;
  for (const { bone, far, o, d: way, r } of Object.values(lost)) {
    const own = d.skinNames.indexOf(bone);
    for (let v = 0; v < d.count; v++) {
      if (loose[v] || d.lump[v] || share(d, v, far) < 0.5) continue; const q = sub([d.pos[v * 3], d.pos[v * 3 + 1], d.pos[v * 3 + 2]], o), t = dot(q, way); if (t <= 0) continue;
      const flat = add(q, way, -t), l = size(flat), k = Math.min(1, r / (l || 1)) * (1 - 0.5 * Math.min(1, t / (12 * CM))), p = add(o.map((x, i) => x + flat[i] * k), way, 0.8 * CM * Math.min(1, t / (60 * CM)));
      for (let i = 0; i < 3; i++) { d.pos[v * 3 + i] = p[i]; d.corr[v * 3 + i] = d.sink[v * 3 + i] = 0; } for (let i = 0; i < 4; i++) { d.si[v * 4 + i] = own; d.sw[v * 4 + i] = +(i === 0); } d.main[v] = own;      // it goes along with the stump, not with what is gone
    }
  }
  return d;
}
