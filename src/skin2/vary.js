// Vary: the same pose, held differently. What touches something keeps touching it: planted feet and hands stay on the floor (they may slide
// a bit), a hand on a hip, a knee or the head goes along with it, and a leg or arm lying on the floor only swings flat. All the rest is free: lean, twist, where the
// hips stand, the look of the head, arms, elbows and wrists. A try that runs into the body or cannot reach is dropped for another, milder one.
// It works on any pose, from the library or made by hand.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), rad = THREE.MathUtils.degToRad, clamp = THREE.MathUtils.clamp;
const UP = V(0, 1, 0), about = (axis, deg) => Q().setFromAxisAngle(axis, rad(deg)), turn = (x, y, z) => Q().setFromEuler(new THREE.Euler(rad(x), rad(y), rad(z), 'YXZ'));
const SPINE = ['spine_01', 'spine_02', 'spine_03'], TRUNK = ['pelvis', ...SPINE, 'neck_01', 'head'];
/** How near the floor (a hand, which lies on its heel or fingers, a little higher), or another part of the body, counts as touching it; how far a hand or foot may miss its place, how far anything may go under the floor,
 *  how many more points of a bone's skin than before may be inside the body, and how much further round (degrees) an arm or leg may be turned than it was. */
const FLOOR = 0.7, HAND = 1.1, TOUCH = 1.9, MISS = 0.25, UNDER = 0.35, MORE = 2, TURN = 40;
/** How strong each try is, next to the amounts in `shift`. */
const TRIES = [2.1, 2.1, 2.1, 1.9, 1.9, 1.7, 1.7, 1.5, 1.5, 1.3, 1.3, 1.1, 1, 0.8, 0.8, 0.65, 0.5, 0.5, 0.35, 0.25, 0.15], AGAIN = [1, 0.85, 0.7, 0.55, 0.4, 0.25];

/** What of the body, as it is posed now, rests on what. */
export function contacts(poser) {
  const { body } = poser, { main, count, idx } = body.data, { names } = body, P = body.skin(), lost = body.handed?.lost ?? {};
  const { head, pos } = body.data, wrist = (n, v) => { const a = head[n], c = head['hand_' + n.at(-1)], d = c.clone().sub(a); return V().fromArray(pos, v * 3).sub(a).dot(d) > 0.8 * d.lengthSq(); };      // under a flat hand it is down too, but then the forearm does not lie there
  const low = {}; for (let v = 0; v < count; v++) { const n = names[main[v]]; if (P[v * 3 + 1] < FLOOR && n.startsWith('lowerarm') && wrist(n, v)) continue; low[n] = Math.min(low[n] ?? Infinity, P[v * 3 + 1]); }
  const down = (n) => low[n] < FLOOR, out = { gone: (k) => !!lost[k], feet: {}, legs: {}, hands: {}, lies: {}, props: {}, on: {} };
  for (const s of 'lr') {
    const leg = !lost['leg_' + s], arm = !lost['arm_' + s];
    out.legs[s] = leg && (down('calf_' + s) || down('thigh_' + s)); out.feet[s] = leg && !out.legs[s] && down('foot_' + s);
    const rests = arm && ['clavicle_', 'upperarm_', 'lowerarm_'].some((n) => down(n + s)); out.hands[s] = arm && low['hand_' + s] < HAND;
    out.lies[s] = rests && out.hands[s]; out.props[s] = rests && !out.hands[s];      // flat on the floor, or leaning on the elbow with the hand up
  }
  out.seat = down('pelvis') || out.legs.l || out.legs.r;
  // the back and head hold still if they lie on something, or if the figure stands on its hands
  out.back = [...SPINE, 'neck_01', 'head'].some(down) || out.props.l || out.props.r || out.lies.l || out.lies.r || (!out.seat && !out.feet.l && !out.feet.r && (out.hands.l || out.hands.r));
  out.head = down('head') || down('neck_01');
  // hands: on which bone each lies, if on any
  const A = V(), B = V(), C = V(), p = V(), q = V(), tri = new THREE.Triangle(A, B, C);
  for (const s of 'lr') {
    if (lost['arm_' + s] || out.hands[s]) continue;
    const own = new Set(['hand_' + s, 'lowerarm_' + s, 'upperarm_' + s, 'clavicle_' + s]), mine = []; for (let v = 0; v < count; v++) if (names[main[v]] === 'hand_' + s) mine.push(v);
    const near = {};      // how near each bone's skin comes; a hand at the head goes with the head, even if the chest is nearer
    for (let i = 0; i < idx.length; i += 3) {
      const n = names[main[idx[i]]]; if (own.has(n) || own.has(names[main[idx[i + 1]]]) || own.has(names[main[idx[i + 2]]])) continue;
      A.fromArray(P, idx[i] * 3); B.fromArray(P, idx[i + 1] * 3); C.fromArray(P, idx[i + 2] * 3);
      for (const v of mine) { p.fromArray(P, v * 3); if (p.distanceTo(A) > TOUCH + 14) continue; const d = tri.closestPointToPoint(p, q).distanceTo(p); if (d < Math.min(TOUCH, near[n] ?? Infinity)) near[n] = d; }
    }
    const bone = 'head' in near ? 'head' : Object.keys(near).sort((a, b) => near[a] - near[b])[0];
    if (bone && !hangs(poser, s, bone)) out.on[s] = bone;
  }
  // a hand on the other arm: both stay as they are to each other
  out.joined = ['l', 'r'].some((s) => /^(hand|lowerarm|upperarm|clavicle)/.test(out.on[s] ?? ''));
  return out;
}
/** An arm that only hangs down beside a leg does not hold on to it; one that reaches down to the knee does. */
function hangs({ body, limbs }, s, bone) {
  if (!/^(thigh|pelvis)/.test(bone)) return false;
  const A = limbs['arm_' + s], L = limbs['leg_' + s], S = body.at(A.up), arm = body.at(A.end).sub(S), thigh = body.at(L.lo).sub(body.at(L.up)), along = body.at(A.end).sub(body.at(L.up)).dot(thigh) / thigh.lengthSq(); thigh.normalize();
  return along < 0.3 && arm.length() > (A.a + A.b) * 0.95 && -arm.normalize().y > 0.9 && -thigh.y > 0.85;
}

const partOf = (n) => (/_[lr]$/.test(n) ? (/^(thigh|calf|foot)/.test(n) ? 'leg' : 'arm') + n.slice(-2) : 'trunk'), sorted = new WeakMap();
/** The points to look at, and the facets of the trunk and of each limb. */
function parts({ data, names }) {
  if (sorted.has(data)) return sorted.get(data);
  const { idx, main, count } = data, of = names.map(partOf), facets = {}, points = []; for (let i = 0; i < idx.length; i += 3) (facets[of[main[idx[i]]]] ??= []).push(idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3);
  for (let v = 0; v < count; v++) if (/^(hand|lowerarm|calf|foot|head)/.test(names[main[v]])) points.push(v);
  const out = { facets: Object.entries(facets), points, of }; sorted.set(data, out); return out;
}
/** Where the body runs into itself: for each bone, how many points of its skin are over half a unit inside another limb or the trunk (whose skin then winds round them). */
export function buried(body, P = body.skin()) {
  const { idx, main, count } = body.data, { facets, points, of } = parts(body), n = new Float32Array(count * 3), by = {};
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    for (const o of [a, b, c]) { n[o] += uy * vz - uz * vy; n[o + 1] += uz * vx - ux * vz; n[o + 2] += ux * vy - uy * vx; }
  }
  const boxes = facets.map(([, f]) => { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (const o of f) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], P[o + k]); b[k + 3] = Math.max(b[k + 3], P[o + k]); } return b; });
  for (const v of points) {
    const o = v * 3, l = -2 * (Math.hypot(n[o], n[o + 1], n[o + 2]) || 1), x = P[o] + n[o] / l, y = P[o + 1] + n[o + 1] / l, z = P[o + 2] + n[o + 2] / l;
    for (let g = 0; g < facets.length; g++) {
      const [part, f] = facets[g], b = boxes[g]; if (part === of[main[v]] || x < b[0] || y < b[1] || z < b[2] || x > b[3] || y > b[4] || z > b[5]) continue;
      let w = 0;
      for (let i = 0; i < f.length; i += 3) {
        const i0 = f[i], i1 = f[i + 1], i2 = f[i + 2], ax = P[i0] - x, ay = P[i0 + 1] - y, az = P[i0 + 2] - z, bx = P[i1] - x, by = P[i1 + 1] - y, bz = P[i1 + 2] - z, cx = P[i2] - x, cy = P[i2 + 1] - y, cz = P[i2 + 2] - z;
        const A = Math.sqrt(ax * ax + ay * ay + az * az), B = Math.sqrt(bx * bx + by * by + bz * bz), C = Math.sqrt(cx * cx + cy * cy + cz * cz);
        w += Math.atan2(ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx), A * B * C + (ax * bx + ay * by + az * bz) * C + (bx * cx + by * cy + bz * cz) * A + (cx * ax + cy * ay + cz * az) * B);
      }
      if (w > Math.PI) { const name = body.names[main[v]]; by[name] = (by[name] ?? 0) + 1; break; }
    }
  }
  return by;
}

/** Random numbers from a seed: the same seed always gives the same ones. */
export function dice(seed) {
  let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** How each version came about: { much, seed }. */
export const wayOf = new WeakMap();
/** Another version of `pose`, standing on the floor. `clear()`: asked with the body in the new pose, whether that will do for what else is in it (props). `way`: how an earlier version came
 *  about (wayOf), to get the same one again, or on another body the same changes to the pose as it is there: milder if they will not do there (AGAIN), and only then others. */
export function varied(poser, pose, { random = Math.random, clear = () => true, way } = {}) {
  if (way) random = dice(way.seed); const seed = () => Math.floor(random() * 2 ** 32), { body } = poser; body.set(pose); const touch = contacts(poser), was = buried(body), from = remember(poser, touch); let r;
  for (const now of [...(way ? AGAIN.map((k) => ({ much: way.much * k, seed: way.seed })) : []), ...TRIES.map((much) => ({ much, seed: seed() }))]) {
    const next = dice(now.seed), off = () => (next() < 0.5 ? -1 : 1) * (0.3 + 0.7 * next()) * now.much;      // never next to nothing
    body.set(pose); const miss = shift(poser, touch, from, off, next); body.update();
    if (miss > MISS || wrung(poser, from.turned)) continue;
    const low = body.lowest(); if (low < -UNDER) continue;
    if (Object.entries(buried(body)).some(([n, k]) => k > (was[n] ?? 0) + MORE)) continue;
    body.bones.pelvis.position.y -= low; body.update(); r = body.get(); wayOf.set(r, now.seed === way?.seed ? way : now); if (clear()) return r;
  }
  return r ?? body.set(pose).get();
}

const turns = (poser) => Object.values(poser.limbs).map((L) => poser.turned(L));
/** Whether an arm or leg is turned much further round its own length than it was, away from rest. */
const wrung = (poser, was) => turns(poser).some((t, i) => ['root', 'end'].some((k) => t[k] !== undefined && was[i][k] !== undefined && Math.abs(t[k]) - Math.abs(was[i][k]) > TURN));

/** Where everything is in the pose that is varied. */
function remember(poser, touch) {
  const { body, limbs } = poser, out = { turn: Object.fromEntries(TRUNK.map((n) => [n, body.turn(n)])), limbs: {}, turned: turns(poser) };
  for (const [k, L] of Object.entries(limbs)) {
    const at = body.at(L.end), S = body.at(L.up), on = touch.on[L.side], held = L.kind === 'arm' && on && body.bones[on];
    out.limbs[k] = { at, turn: body.turn(L.end), pole: poser.pole(L), full: at.distanceTo(S) / (L.a + L.b), in: held && { at: held.worldToLocal(at.clone()), turn: body.turn(on).invert().multiply(body.turn(L.end)) } };
  }
  return out;
}

function shift(poser, touch, from, off, random) {
  const { body, limbs } = poser, { bones } = body, feet = ['l', 'r'].filter((s) => touch.feet[s]), H = body.data.head, u = H.thigh_l.y / 50.3; let miss = 0;
  /** Put the end of a limb at `to`, turned like `q`, the elbow or knee towards `pole`. */
  const put = (L, to, q, pole) => { miss = Math.max(miss, poser.solve(L, to, pole).distanceTo(to)); body.aim(L.end, q); };
  const nudge = (bone, x, y, z) => { bones[bone].quaternion.premultiply(turn(x, y, z)); };

  // hips: over the feet, a hip pushed out to one side and tipped with it. Sitting, kneeling or upside down they stay
  const plan = {}, steady = feet.length === 2 ? 1 : 0.45; let sway = 0;
  if (!touch.seat && feet.length) {
    const P = bones.pelvis; sway = off() * steady; const root = P.position.clone();
    for (const s of feet) {
      const F = from.limbs['leg_' + s], yaw = off() * (feet.length === 2 ? 11 : 6), slide = feet.length === 2 ? V(off() * 2.4 * u, 0, off() * 2.6 * u) : V();
      plan[s] = { yaw, to: F.at.clone().add(slide) };
    }
    P.quaternion.premultiply(turn(off() * 3 * steady, off() * 8 * steady, sway * 3.5)); P.position.x += sway * 1.8 * u; P.position.z += off() * 1.2 * u * steady; body.update();
    let high = Infinity, straight = false;      // as high as the legs reach: a straight leg stays about straight, a bent one bends a little more or less
    for (const s of feet) {
      const L = limbs['leg_' + s], full = from.limbs['leg_' + s].full, o = body.at(L.up), { to } = plan[s], l = (L.a + L.b) * Math.max(0.994, Math.min(full, 0.999));
      high = Math.min(high, P.position.y + to.y - o.y + Math.sqrt(Math.max(1, l * l - (to.x - o.x) ** 2 - (to.z - o.z) ** 2))); if (full > 0.985) straight = true;
    }
    P.position.y = straight ? high - random() * 0.5 * u : Math.min(high, root.y + off() * 1.6 * u); body.update();
  }
  // back: twists and leans, and comes back over the feet from the hips
  const still = touch.back;
  // someone who leans on their hands goes nearer to the floor, as the arms cannot get longer
  const low = touch.hands.l || touch.hands.r ? -Math.sign(V(1, 0, 0).cross(UP).applyQuaternion(from.turn.pelvis).y) || 1 : 0;
  if (!still) {
    const lean = low ? Math.abs(off()) * 5 * low : off() * 5, twist = off() * 11, tip = off() * 4 - sway * 5; for (const n of SPINE) nudge(n, lean / 3, twist / 3, tip / 3); body.update();
    // a twist lifts one shoulder: lean on until both hands reach
    const short = (s) => { const L = limbs['arm_' + s], F = from.limbs['arm_' + s]; return touch.hands[s] && body.at(L.up).y - F.at.y > (L.a + L.b) * clamp(F.full, 0.99, 0.9995); };
    for (let i = 0; i < 8 && (short('l') || short('r')); i++) { for (const n of SPINE) nudge(n, low / 2, 0, 0); body.update(); }
  }
  // head: half stays with what it looks at, half goes along with the chest, and it looks a bit elsewhere
  const leaning = ['l', 'r'].some((s) => touch.on[s] === 'head' && touch.props[s]);
  if (!touch.head && !leaning) {
    const D = body.turn('spine_03').multiply(from.turn.spine_03.clone().invert()), up = V(0, 1, 0).applyQuaternion(from.turn.spine_03), W = about(up, off() * 17).multiply(turn(off() * 7, 0, off() * 6)).multiply(D.clone().slerp(Q(), 0.5));
    body.aim('neck_01', D.clone().slerp(W, 0.45).multiply(from.turn.neck_01)); body.aim('head', W.multiply(from.turn.head)); body.update();
  }

  for (const s of 'lr') {
    const L = limbs['leg_' + s], F = from.limbs['leg_' + s]; if (touch.gone('leg_' + s)) continue;
    if (touch.legs[s]) body.aim(L.up, about(UP, off() * 7).multiply(body.turn(L.up)));      // lying on the floor: it swings along it
    else if (touch.feet[s]) {
      const { yaw, to } = plan[s] ?? { yaw: off() * 11, to: F.at.clone().add(V(off() * 2 * u, 0, off() * 2 * u)) }, q = about(UP, yaw);
      put(L, to, q.clone().multiply(F.turn), F.pole.clone().applyQuaternion(about(UP, yaw * 0.7)));
    } else { nudge(L.up, off() * 7, off() * 5, off() * 5); bend(body, L, off() * 10); nudge(L.end, off() * 8, off() * 6, off() * 4); }
  }
  body.update();

  if (touch.joined) return miss;
  for (const s of 'lr') {
    const L = limbs['arm_' + s], F = from.limbs['arm_' + s]; if (touch.gone('arm_' + s) || touch.props[s]) continue;
    if (touch.lies[s]) { body.aim(L.up, about(UP, off() * 7).multiply(body.turn(L.up))); continue; }      // lying on the floor, like a leg
    const swing = (to) => { const line = to.clone().sub(body.at(L.up)).normalize(), D = body.turn('spine_03').multiply(from.turn.spine_03.clone().invert()); return F.pole.clone().applyQuaternion(D).applyQuaternion(about(line, off() * 9)); };
    if (F.in) { const b = touch.on[s], to = bones[b].localToWorld(F.in.at.clone()); put(L, to, body.turn(b).multiply(F.in.turn), swing(to)); }
    else if (touch.hands[s]) {
      if (still && !touch.seat) { put(L, F.at, F.turn, F.pole); continue; }      // standing on it
      const to = F.at.clone().add(V(off() * 1.8 * u, 0, off() * 1.8 * u)), S = body.at(L.up), way = to.clone().sub(S).setY(0), far = Math.sqrt(Math.max(0, ((L.a + L.b) * clamp(F.full, 0.99, 0.9995)) ** 2 - (S.y - to.y) ** 2));
      if (way.length() > far) to.copy(S).add(way.setLength(far)).setY(F.at.y);      // no further than the arm reaches
      put(L, to, about(UP, off() * 10).multiply(F.turn), swing(to));
    } else {
      const down = body.at(L.end).sub(body.at(L.up)).normalize(), loose = -down.y > 0.9 && F.full > 0.93;      // hanging: out rather than in, so the hand does not cross the lap, and the elbow gives
      if (loose) { const aside = off() * 8; nudge(L.up, off() * 9, L.x * (aside < 0 ? aside * 0.3 : aside), L.x * Math.max(-1, 2.5 + off() * 4.5)); bend(body, L, Math.abs(off()) * 20); } else { nudge(L.up, off() * 10, off() * 9, off() * 10); bend(body, L, off() * 13); }
      nudge(L.end, off() * 9, off() * 9, off() * 7);
    }
  }
  return miss;
}
/** Bend an elbow or knee further by `deg`, or less, never past straight. */
function bend(body, L, deg) {
  const b = body.bones[L.lo], l = L.l0.clone().applyQuaternion(b.quaternion), now = THREE.MathUtils.radToDeg(Math.atan2(V().crossVectors(L.u0, l).dot(L.h0), L.u0.dot(l)));
  const to = clamp(now + deg, Math.min(now, 2), Math.max(now, THREE.MathUtils.radToDeg(L.maxFlex))); b.quaternion.premultiply(about(L.h0, to - now));
}
