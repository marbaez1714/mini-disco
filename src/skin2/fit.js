// Makes room for hard pieces (helmets, a gas mask, knee pads). Poses are worked out on the bare body, where a hand may lie on
// the head and a knee on the floor. With a helmet or pads on, the dressed figure moves over a little instead of being cut into:
// first it rises until it stands on its pads or helmet, its hands and feet staying where they are on the floor; then a hand or
// forearm that would be inside the helmet moves out to its surface, the way the arm bends now.
// The pose itself never changes: body.js moves the bones only while the dressed shape is worked out (see `fitted` there).
import * as THREE from 'three';
import { ConvexHull } from 'three/examples/jsm/math/ConvexHull.js';
import { Poser } from './pose.js';

const CM = 96.57 / 180, SINK = 0.6 * CM;      // a hand stays this deep in the helmet, so the two print as one
const SOFT = 1.2 * CM;                        // the same for a forearm or sleeve
const REST = 0.4 * CM;                        // how much of a pad or helmet the floor may take: it stands flat, not on a corner
const NEAR = [0.6 * CM, 5 * CM];              // a hand or foot this close to the floor stands on it; up to the second, less and less
const TOUCH = [3 * CM, 8 * CM];               // the same for a hand near a leg, which it rests on
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), clamp = THREE.MathUtils.clamp;
const FAR = 40 * CM;                          // what is further from the middle of the head than this is left alone
const SPARE = 1e-6;                           // room for rounding wherever a quick look saves the exact one
const hold = (x, [a, b]) => 1 - THREE.MathUtils.smoothstep(x, a, b);

const posers = new WeakMap(), known = new WeakMap(), skins = new WeakMap();
const limbs = (body) => { if (!posers.has(body.data)) posers.set(body.data, new Poser(body).limbs); return posers.get(body.data); };

/** These points only, `n` numbers each. */
const pick = (a, n, list) => { if (!a) return a; const out = new a.constructor(list.length * n); list.forEach((v, i) => { for (let k = 0; k < n; k++) out[i * n + k] = a[v * n + k]; }); return out; };
const some = (d, list) => ({ count: list.length, pos: pick(d.pos, 3, list), corr: pick(d.corr, 3, list), si: pick(d.si, 4, list), sw: pick(d.sw, 4, list), mix: pick(d.mix, 1, list) });      // what body.blend goes by
/** The points of a bare body's hands and feet, by bone and from its joint; and `touch`: those of hands and legs in one, `from` where, the hands first, up to `legs`. */
function skin(body) {
  const b = body.data; if (skins.has(b)) return skins.get(b);
  const of = {}, hands = [], legs = []; for (let v = 0; v < b.count; v++) { const n = body.names[b.main[v]]; (of[n] ??= []).push(v); if (n.startsWith('hand')) hands.push(v); if (/^(thigh|calf)/.test(n)) legs.push(v); }
  const from = [...hands, ...legs], out = { from, legs: hands.length, touch: some(b, from), bone: from.map((v) => body.names[b.main[v]]), ends: {} };
  for (const n in of) if (/^(hand|foot)/.test(n)) out.ends[n] = Float64Array.from(of[n].flatMap((v) => V().fromArray(b.pos, v * 3).sub(b.head[n]).toArray()));
  skins.set(b, out); return out;
}

/** The hard pieces of a dressed body, or null: solids on the head at rest, and every hard point that can meet the floor. */
function hard(body) {
  const d = body.worn; if (known.has(d)) return known.get(d);
  const on = (v) => body.names[d.main[v]], solids = {}, low = []; let out = null;
  for (let v = 0; v < d.count; v++) if (d.lump?.[v] > 1 && d.lump[v] < 200 && /^(head|thigh|calf)/.test(on(v))) low.push(v);
  if (low.length) {
    for (let t = 0; t < d.idx.length; t += 3) if (d.lump[d.idx[t]] > 1 && d.lump[d.idx[t]] < 200 && on(d.idx[t]) === 'head') (solids[d.lump[d.idx[t]]] ??= []).push([0, 1, 2].map((k) => V().fromArray(d.pos, d.idx[t + k] * 3)));
    const head = Object.values(solids).flat(), arms = {}, skull = new THREE.Box3(), b = body.data, flat = (l) => Float64Array.from(l.flatMap((p) => p.toArray()));
    for (let v = 0; v < b.count; v++) if (body.names[b.main[v]] === 'head') skull.expandByPoint(V().fromArray(b.pos, v * 3));
    for (const s of 'lr') arms[s] = ['hand_', 'lowerarm_'].map((b) => {
      const pts = [], n = b + s; for (let v = 0; v < d.count; v++) if (!d.lump[v] && on(v) === n) pts.push(V().fromArray(d.pos, v * 3));
      const ball = new THREE.Box3().setFromPoints(pts).getCenter(V()); return { bone: n, pts: flat(pts), mid: ball, r: Math.max(...pts.map((p) => p.distanceTo(ball))), sink: b === 'hand_' ? SINK : SOFT };
    });
    // a rounded outline of all that is on the head, seen from its middle: planes, each a normal and a distance
    const mid = skull.getCenter(V()), hull = head.length ? new ConvexHull().setFromPoints([mid, ...head.flat()]).faces.flatMap((f) => [...f.normal, f.constant - f.normal.dot(mid)]) : [];
    out = { head: flat(head.flat()), hull: Float64Array.from(hull), wide: Math.max(0, ...head.flat().map((p) => p.distanceTo(mid))), mid, arms, low: some(d, low) };
  }
  known.set(d, out); return out;
}

/** Bring the end of a limb to `to` by bending its middle joint and swinging it, no more than needed; the hand or foot keeps
 *  its turn in the world. `elbow`: where the middle joint should be near. */
function bring(body, L, to, elbow) {
  const S = body.at(L.up), M = body.at(L.lo), E = body.at(L.end), keep = body.turn(L.end), a = M.distanceTo(S), b = E.distanceTo(M);
  const flex = (r) => Math.PI - Math.acos(clamp((a * a + b * b - r * r) / (2 * a * b), -1, 1)), far = clamp(to.distanceTo(S), Math.abs(a - b) * 1.1, (a + b) * 0.9995);
  const hinge = V().crossVectors(M.clone().sub(S), E.clone().sub(M)); if (hinge.length() < 0.02 * a * b) hinge.copy(L.h0).applyQuaternion(body.turn(L.up)); hinge.normalize();
  body.aim(L.lo, Q().setFromAxisAngle(hinge, flex(far) - flex(E.distanceTo(S))).multiply(body.turn(L.lo)));
  const way = to.clone().sub(S).normalize();
  body.aim(L.up, Q().setFromUnitVectors(body.at(L.end).sub(S).normalize(), way).multiply(body.turn(L.up)));
  if (elbow) {
    const flat = (p) => p.clone().sub(S).projectOnPlane(way), now = flat(body.at(L.lo)), want = flat(elbow);
    if (now.length() > 0.05 * a && want.length() > 0.05 * a) body.aim(L.up, Q().setFromAxisAngle(way, Math.atan2(V().crossVectors(now, want).dot(way), now.dot(want))).multiply(body.turn(L.up)));
  }
  body.aim(L.end, keep);
}

/** Raise the figure until no hard piece is in the floor. Hands and feet on the floor stay there, a hand on a leg stays on that leg. */
function rise(body, h) {
  const all = limbs(body), b = body.data, own = skin(body), stand = [], lean = [];
  const depth = () => { const p = body.blend(h.low, body.frames()); let lo = 0; for (let i = 1; i < p.length; i += 3) lo = Math.min(lo, p[i]); return -lo; };
  if (depth() <= REST) return;
  for (const L of Object.values(all)) {
    let lo = Infinity; const e = body.bones[L.end].matrixWorld.elements, P = own.ends[L.end];
    for (let i = 0; i < P.length; i += 3) lo = Math.min(lo, e[1] * P[i] + e[5] * P[i + 1] + e[9] * P[i + 2] + e[13]);
    const w = hold(lo, NEAR); if (w) stand.push([L, body.at(L.end), w]); if (w < 1 && L.kind === 'arm') lean.push([L, 1 - w]);
  }
  // hands on a leg: the nearest bit of leg, and where the wrist is from there
  const rest = [], spot = ([n, v]) => body.carry(n, V().fromArray(b.pos, v * 3)), at = lean.length && body.blend(own.touch, body.frames()), boxes = [], FEW = 16;
  // the legs a few points at a time, each with the box round them
  for (let i = own.legs * 3; i < at.length; i += FEW * 3) { const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let j = i; j < Math.min(at.length, i + FEW * 3); j++) { const k = j % 3; box[k] = Math.min(box[k], at[j]); box[k + 3] = Math.max(box[k + 3], at[j]); } boxes.push(...box); }
  for (const [L, free] of lean) {
    let near = TOUCH[1], leg = -1;
    for (let v = 0; v < own.legs; v++) if (own.bone[v] === L.end) {
      const x = at[v * 3], y = at[v * 3 + 1], z = at[v * 3 + 2];
      for (let k = 0, i = own.legs * 3; k < boxes.length; k += 6, i += FEW * 3) {
        const dx = Math.max(boxes[k] - x, 0, x - boxes[k + 3]), dy = Math.max(boxes[k + 1] - y, 0, y - boxes[k + 4]), dz = Math.max(boxes[k + 2] - z, 0, z - boxes[k + 5]); if (dx * dx + dy * dy + dz * dz > near * near + SPARE) continue;
        for (let j = i; j < Math.min(at.length, i + FEW * 3); j += 3) { const ex = at[j] - x, ey = at[j + 1] - y, ez = at[j + 2] - z, l = Math.sqrt(ex * ex + ey * ey + ez * ez); if (l < near) { near = l; leg = j / 3; } }
      }
    }
    if (leg >= 0) { const on = [own.bone[leg], own.from[leg]]; rest.push([L, on, body.at(L.end).sub(spot(on)), hold(near, TOUCH) * free]); }
  }
  for (let n = 0; n < 6; n++) {
    const up = depth() - REST; if (up < 0.02) break;
    body.bones.pelvis.position.y += up; body.update();
    for (const [L, at, w] of stand) bring(body, L, body.at(L.end).lerp(at, w));
    for (const [L, leg, by, w] of rest) bring(body, L, body.at(L.end).lerp(spot(leg).add(by), w));
  }
}

/** Move an arm out of what is on the head: away from the middle of the head until it is outside the rounded outline, then back
 *  along the same line to the real surface. Everything is worked out in the resting head's frame. */
function clear(body, h, s) {
  const L = limbs(body)['arm_' + s], toHead = new THREE.Matrix4(), { x: mx, y: my, z: mz } = h.mid, H = h.hull, way = V(), at = V();
  for (let n = 0; n < 6; n++) {
    toHead.copy(body.bones.head.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(body.data.head.head.clone().negate())).invert(); way.set(0, 0, 0); let go = 0;
    const arm = h.arms[s].map(({ bone, ...a }) => ({ ...a, m: toHead.clone().multiply(body.bones[bone].matrixWorld).multiply(new THREE.Matrix4().makeTranslation(body.data.head[bone].clone().negate())) }));
    for (const { pts, mid, r: size, m } of arm) {
      if (at.copy(mid).applyMatrix4(m).distanceTo(h.mid) > h.wide + size + CM) continue;      // nowhere near
      for (let i = 0, last = 0; i < pts.length; i += 3) {
        const { x, y, z } = at.fromArray(pts, i).applyMatrix4(m); let dx = x - mx, dy = y - my, dz = z - mz; if (H[last] * dx + H[last + 1] * dy + H[last + 2] * dz > H[last + 3] + 30 * SPARE) continue;      // clearly outside the plane that the point before was outside of
        const r = Math.sqrt(dx * dx + dy * dy + dz * dz), f = 1 / r; if (r > FAR) continue; let R = Infinity; dx *= f; dy *= f; dz *= f;
        for (let j = 0; j < H.length; j += 4) { const k = H[j] * dx + H[j + 1] * dy + H[j + 2] * dz; if (k > 1e-6) { R = Math.min(R, H[j + 3] / k); if (R <= r) { last = j; break; } } }
        if (R - r > 0) { way.set(way.x + dx * (R - r), way.y + dy * (R - r), way.z + dz * (R - r)); go = Math.max(go, R - r); }
      }
    }
    if (go < 0.1 * CM) return;
    way.normalize(); const back = drop(h, arm, way, go);
    if (go - back < 0.1 * CM) return;
    const by = way.transformDirection(body.bones.head.matrixWorld).multiplyScalar(go - back);
    bring(body, L, body.at(L.end).add(by), body.at(L.lo).add(by));
  }
}
/** How far the arm, moved `go` that way, can come back until it meets what is on the head. The very steps of three.js' Ray.intersectTriangle, in plain numbers. */
function drop({ head: T, mid }, arm, way, go) {
  const d = way.clone().negate().toArray(), [X, Y, Z] = d.map(Math.abs), z = X >= Y && X >= Z ? 0 : Y >= Z ? 1 : 2, up = d[z] >= 0, x = (z + (up ? 1 : 2)) % 3, y = (z + (up ? 2 : 1)) % 3, sx = d[x] / d[z], sy = d[y] / d[z], sz = 1 / d[z], o = [0, 0, 0], p = V();
  // each facet as seen along the way: a point clear of its outline there does not meet it, but one seen edge-on always gets the exact look
  const E = new Float64Array(T.length / 9 * 4), columns = Array.from({ length: 24 }, () => []), sure = []; let x0 = Infinity, x1 = -Infinity, back = go;
  for (let i = 0, j = 0; i < T.length; i += 9, j += 4) {
    const ax = T[i + x] - sx * T[i + z], ay = T[i + y] - sy * T[i + z], bx = T[i + 3 + x] - sx * T[i + 3 + z], by = T[i + 3 + y] - sy * T[i + 3 + z], cx = T[i + 6 + x] - sx * T[i + 6 + z], cy = T[i + 6 + y] - sy * T[i + 6 + z], wide = Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) < 1e-4 ? Infinity : 1e-3;
    E[j] = Math.min(ax, bx, cx) - wide; E[j + 1] = Math.max(ax, bx, cx) + wide; E[j + 2] = Math.min(ay, by, cy) - wide; E[j + 3] = Math.max(ay, by, cy) + wide;
    if (wide > 1) sure.push(j); else { x0 = Math.min(x0, E[j]); x1 = Math.max(x1, E[j + 1]); }
  }
  const column = (x) => Math.max(0, Math.min(23, Math.floor((x - x0) / (x1 - x0) * 24))); for (let j = 0; j < E.length; j += 4) if (E[j] > -Infinity) for (let k = column(E[j]); k <= column(E[j + 1]); k++) columns[k].push(j);
  for (const { pts, m, sink } of arm) for (let i = 0; i < pts.length; i += 3) {
    p.fromArray(pts, i).applyMatrix4(m); if (p.distanceTo(mid) > FAR) continue; o[0] = p.x + way.x * go; o[1] = p.y + way.y * go; o[2] = p.z + way.z * go; const ox = o[x], oy = o[y], oz = o[z], px = ox - sx * oz, py = oy - sy * oz;
    for (const list of [sure, px >= x0 && px <= x1 ? columns[column(px)] : []]) for (const j of list) {
      if (px < E[j] || px > E[j + 1] || py < E[j + 2] || py > E[j + 3]) continue; const i = j / 4 * 9;
      const ak = T[i + z] - oz, bk = T[i + 3 + z] - oz, ck = T[i + 6 + z] - oz, ax = T[i + x] - ox - sx * ak, ay = T[i + y] - oy - sy * ak, bx = T[i + 3 + x] - ox - sx * bk, by = T[i + 3 + y] - oy - sy * bk, cx = T[i + 6 + x] - ox - sx * ck, cy = T[i + 6 + y] - oy - sy * ck;
      const u = cx * by - cy * bx, v = ax * cy - ay * cx, w = bx * ay - by * ax; if ((u < 0 || v < 0 || w < 0) && (u > 0 || v > 0 || w > 0)) continue; const det = u + v + w; if (det === 0) continue;
      const far = sz * (u * ak + v * bk + w * ck); if (det > 0 ? far < 0 : far > 0) continue;
      const t = far / det, hx = o[0] + d[0] * t - o[0], hy = o[1] + d[1] * t - o[1], hz = o[2] + d[2] * t - o[2]; back = Math.min(back, Math.max(0, Math.sqrt(hx * hx + hy * hy + hz * hz) + sink));
    }
  }
  return back;
}

/** Move the bones over for the hard pieces worn. False when there is nothing to do. */
export function makeRoom(body) {
  const h = hard(body); if (!h) return false;
  rise(body, h); if (h.head.length) for (const s of 'lr') clear(body, h, s);
  return true;
}
