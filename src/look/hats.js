// Hats. A hat's rim sits at HAT.rim or higher and its inside is the skull grown by HAT.room or more (body.js).
// Every hat needs `clear`: capsules round what stands off the head, so the rig keeps hands out of it.
// `hides` lists the hair zones it covers; the default is ['crown']. The real-world hats live here, most normal first;
// the wacky ones are in hats-wild.js.
//
// What they are made of: a crown (sections skinned, or a lathe with a height-field top for creased crowns), a band
// (a hoop), a brim (brim(): a ring of lines marched out from the crown, each lifted, curled or turned up on its own),
// and small things fused on (button, bow, badge, tassel). Low hats (helmet, ushanka, hood) cover the sides and back
// of the head too and so hide the hair's 'back' zone: no hair is thin enough to go under them.
import { D, K, P, TAU, angleAt, ball, clamp, ease, extrude, hoop, loft, plate, pointOf, profile, put, pw, ringOf, skin, solid, spline, sweep, turn } from './kit.js';
import { HAT, headAt } from './body.js';

const { abs, cos, sin, exp, floor, hypot, max, min, sqrt, PI } = Math;

// --- peaked cap: a straight band, a soft crown that overhangs it by a full step, a stiff bill ---
const CAP = { z: 0.2 }, BAND_TOP = 15.5, BILL_TOP = 15.0;
// The band has a mesh row where the bill's top meets it, so what shows above the bill is whole faces.
const band = solid([HAT.rim, BILL_TOP, BAND_TOP].map((y) => K(y, 7.5, 8.0, { ...CAP, rb: 8.4, hard: true })), { n: 24, steps: 1 });
const crown = solid([
  K(BAND_TOP - 0.5, 7.0, 7.5, { ...CAP, rb: 7.9, hard: true, steps: 1 }), K(BAND_TOP + 0.1, 8.6, 9.1, { ...CAP, rb: 9.45, hard: true }), K(16.5, 8.75, 9.25, { ...CAP, rb: 9.6, tilt: 0.03 }),
  K(18.0, 8.6, 9.1, { ...CAP, rb: 9.3, tilt: 0.05 }), K(19.5, 7.4, 7.8, { ...CAP, rb: 8.0, tilt: 0.06, steps: 3 }), K(20.4, 4.9, 5.2, { ...CAP, rb: 5.4, tilt: 0.06 }),
], { n: 24, cap1: 0.45, m: 2 });
const billOutline = Array.from({ length: 17 }, (_, i) => {
  const a = PI * (1 - i / 16);
  return [6.6 * pw(cos(a), 2 / 2.3), 10.4 * pw(sin(a), 2 / 2.3)];
});
const bill = put(extrude(billOutline, 3, (x) => 0.013 * x * x), [0, BILL_TOP - 0.8, 3.4], [99, 0, 0]);

// =================================================================================================
// shared
// =================================================================================================
const RIM = HAT.rim;
/** The opening every hat sits on: the skull at the rim grown by HAT.room (1.1 behind, more at the sides and front). */
const open = (y, d = 0, o = {}) => K(y, 7.45 + d, 8.0 + d, { z: 0.1, rb: 8.6 + d, ...o });
/** A capsule round the y axis of the head. */
const pill = (y0, y1, r, z = 0, x = 0) => ['head', [x, y0, z], [x, y1, z], r];
/** Value noise, period `pu` across u: lumps for fur, tufts for a pompom. */
const hash = (i, j) => { const s = sin(i * 127.1 + j * 311.7) * 43758.5453; return s - floor(s); };
function noise(u, v, pu = 1e9) {
  const i = floor(u), j = floor(v), fu = u - i, fv = v - j, sm = (t) => t * t * (3 - 2 * t), w = (k) => ((k % pu) + pu) % pu;
  const a = hash(w(i), j), b = hash(w(i + 1), j), c = hash(w(i), j + 1), d = hash(w(i + 1), j + 1);
  return a + (b - a) * sm(fu) + (c - a) * sm(fv) + (a - b - c + d) * sm(fu) * sm(fv);
}

/**
 * A brim round section s (at its own y, which is the brim's middle). Each of n lines starts `sink` inside the crown
 * and marches out w(a) past its wall, lifted lift(a, d, W) radians above level at distance d from the wall (W its full
 * width): that droops, curls or turns a brim up. th thick, with a rounded edge; `top(a, d)` raises its upper face
 * (stitching). Returns the solid and the lines, for laying things on it and for capsules.
 */
function brim(s, { n = 36, w, th = 3, lift = () => 0, sink = 1.2, steps = 4, top = () => 0 }) {
  const A = turn(n), lines = A.map((a) => {
    const p0 = pointOf(s, a), p1 = pointOf(s, a, 1), l = hypot(p1[0] - p0[0], p1[2] - p0[2]), dx = (p1[0] - p0[0]) / l, dz = (p1[2] - p0[2]) / l;
    const W = typeof w === 'function' ? w(a) : w, ds = (W + sink) / steps, out = [];
    let x = p0[0] - dx * sink, y = p0[1], z = p0[2] - dz * sink;
    for (let i = 0; i <= steps; i++) {
      const d = i * ds - sink;
      out.push({ c: [x, y, z], f: lift(a, d, W), dx, dz, d });
      const fm = lift(a, d + ds / 2, W);
      x += dx * cos(fm) * ds; z += dz * cos(fm) * ds; y += sin(fm) * ds;
    }
    return out;
  });
  const at = (q, h, along = 0) => { const cf = cos(q.f), sf = sin(q.f); return [q.c[0] - sf * q.dx * h + cf * q.dx * along, q.c[1] + cf * h + sf * along, q.c[2] - sf * q.dz * h + cf * q.dz * along]; };
  const rings = [];
  for (let i = 0; i <= steps; i++) rings.push(lines.map((L, k) => at(L[i], th / 2 + top(A[k], L[i].d))));
  for (const t of [0.28, 0.5, 0.72]) rings.push(lines.map((L) => at(L[steps], (th / 2) * cos(t * PI), (th / 2) * sin(t * PI) * 0.9)));
  for (let i = steps; i >= 0; i--) rings.push(lines.map((L) => at(L[i], -th / 2)));
  return { geo: loft(rings), lines, at };
}
/** k capsules round a brim, joining its lines at step i (default the edge), pulled in by `inset`. */
function brimClear(b, k, r, { i = -1, inset = 0.6 * r } = {}) {
  const pts = Array.from({ length: k }, (_, j) => {
    const L = b.lines[Math.round((j * b.lines.length) / k) % b.lines.length].at(i);
    return [L.c[0] - L.dx * inset, L.c[1], L.c[2] - L.dz * inset];
  });
  return pts.map((p, j) => ['head', p, pts[(j + 1) % k], r]);
}
/**
 * A crown with a height-field top, for creased hats: walls from keys, then rings drawn in towards the middle at
 * height T(x, z), rounded over at the shoulder. pinch(a, y) pushes the wall in (the front pinches of a cowboy hat).
 */
function creased(keys, T, { n = 28, pinch = () => 0, rows = [0.93, 0.8, 0.6, 0.36, 0.14] } = {}) {
  const A = turn(n), secs = spline(keys, 2), S = secs.at(-1), yw = S.y;
  const rings = secs.map((s) => ringOf(s, A, (a) => -pinch(a, s.y)));
  const edge = ringOf(S, A, (a) => -pinch(a, yw));
  for (const u of rows) rings.push(edge.map(([x, , z]) => {
    const px = S.x + (x - S.x) * u, pz = S.z + (z - S.z) * u;
    return [px, yw + (T(px, pz) - yw) * (1 - u * u) ** 0.25, pz];
  }));
  rings.push([[S.x, T(S.x, S.z), S.z]]);
  return loft(rings);
}
/** A folded band (puggaree): rows of rolls round a profile, from y0 up, each roll h proud. */
const folds = (at, y0, count, { pitch = 1.25, h = 1.3, n = 24 } = {}) => {
  const rows = [[y0 - 0.3, -0.6]];
  for (let i = 0; i < count; i++) { const y = y0 + i * pitch; rows.push([y + 0.05, h * 0.75], [y + pitch * 0.45, h], [y + pitch * 0.92, h * 0.55]); }
  rows.push([y0 + count * pitch + 0.1, -0.6]);
  return hoop(at, rows, { n });
};
/** Where a ray straight down at (x, z) first meets the solid g, scanning from y = from. */
function topOf(g, x, z, from = 40) {
  const { pos, idx } = g;
  let best = -1e9;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => idx[t + k] * 3);
    const d = (pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2]) - (pos[c] - pos[a]) * (pos[b + 2] - pos[a + 2]);
    if (!d) continue;
    const u = ((x - pos[a]) * (pos[c + 2] - pos[a + 2]) - (pos[c] - pos[a]) * (z - pos[a + 2])) / d, v = ((pos[b] - pos[a]) * (z - pos[a + 2]) - (x - pos[a]) * (pos[b + 2] - pos[a + 2])) / d;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const y = pos[a + 1] + u * (pos[b + 1] - pos[a + 1]) + v * (pos[c + 1] - pos[a + 1]);
    if (y < from && y > best) best = y;
  }
  return best;
}
/** A small round knob of radius r and height h standing out of point p along direction n. */
const knob = (p, nrm, r, h, sinkIn = 0.8) => {
  const l = hypot(...nrm), u = nrm.map((c) => c / l), path = [p.map((c, i) => c - u[i] * sinkIn), p.map((c, i) => c + u[i] * (h - r * 0.5))];
  return sweep(path, [r, r], { n: 10, side: abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], m: 2 });
};

// =================================================================================================
// baseball cap, worn backwards: a round crown with a button, the bill over the nape, the strap gap on the forehead
// =================================================================================================
const BB = { z: 0.1 };
const bbKeys = [
  K(RIM, 7.6, 8.15, { ...BB, rb: 8.75 }), K(15.2, 7.95, 8.5, { ...BB, rb: 9.05 }), K(17.4, 7.7, 8.25, { ...BB, rb: 8.75 }),
  K(19.4, 6.2, 6.7, { ...BB, rb: 7.0 }), K(20.6, 3.6, 3.9, { ...BB, rb: 4.1 }),
];
// The adjuster opening (at the back of a cap, so here at the front): an arch sunk a full step into the crown.
const ARCH = { w: 34, top: 16.6 };
const archIn = (a, y) => { const d = abs(((a / D + 540) % 360) - 180); return ease((ARCH.w - d) / 7) * ease((ARCH.top - 1.8 * (d / ARCH.w) ** 2 - y) / 0.6); };
const bbCrown = skin([RIM, 13.8, 14.5, 15.2, 15.9, 16.6, 17.4, 18.4, 19.4, 20.1, 20.6].map(profile(bbKeys)), {
  angles: [0, 8, 16, 24, 30, 36, 42, 50, 62, 76, 90, 105, 120, 135, 150, 165, 180, 195, 210, 225, 240, 255, 270, 284, 298, 310, 318, 324, 330, 336, 344, 352].map((d) => d * D),
  rel: (a, s) => -1.5 * archIn(a, s.y), cap1: 0.55, m: 2,
});
// The strap across the bottom of the arch, with its snap studs.
const bbAt = profile(bbKeys);
const strapPath = [-28, -18, -6, 6, 18, 28].map((d) => pointOf(bbAt(14.1), d * D, -0.55));
const bbStrap = sweep(strapPath, [0.95, 0.75], { n: 8, side: [0, 1, 0], m: 2 });
const bbStuds = [-14, 0, 14].map((d) => { const p = pointOf(bbAt(14.1), d * D, 0.1); return knob(p, [sin(d * D), 0, cos(d * D)], 0.6, 0.9, 0.6); });
const bbBill = put(extrude(billOutline, 3, (x) => -0.014 * x * x), [0, 14.3, -3.3], [-98, 0, 0]);
const bbButton = put(solid([K(-0.6, 1.5, 1.5), K(0.5, 1.5, 1.5)], { n: 10, cap1: 0.6, m: 2 }), [0, 21.0, -0.1]);

// =================================================================================================
// hard hat: a high oval shell with three ridges, a peak in front and a short lip all round
// =================================================================================================
const HH = { z: 0.1 };
const hhKeys = [K(RIM, 8.0, 8.6, { ...HH, rb: 9.1 }), K(16.6, 7.95, 8.55, { ...HH, rb: 9.05 }), K(19.6, 7.25, 7.85, { ...HH, rb: 8.3 }), K(22.0, 5.3, 5.8, { ...HH, rb: 6.1 }), K(23.3, 2.7, 3.0, { ...HH, rb: 3.2 })];
const hhAt = profile(hhKeys);
const hhShell = solid(hhKeys, { n: 24, cap1: 0.45, m: 2 });
// ridges over the top, front to back: one down the middle, a lower one either side; each end dips into the shell
const hhRidge = (x, w, low) => {
  const half = (dir) => {
    const out = [];
    for (let z = 0; ; z += 1.2 * dir) {
      const y = topOf(hhShell, x, z);
      if (y < low) break;
      out.push([x, y + 0.1, z]);
    }
    const [lx, ly, lz] = out.at(-1);
    out.push([lx, ly - 1.4, lz + 0.6 * dir]); // the end dips into the shell
    return out;
  };
  return sweep([...half(1).reverse(), ...half(-1).slice(1)], [w, 1.3], { n: 6, side: [1, 0, 0], m: 2 });
};
const hhBrim = brim(hhAt(14.6), {
  n: 28, th: 3, steps: 2, w: (a) => 1.2 + 3.0 * max(0, cos(a)) ** 2 + 0.6 * max(0, -cos(a)) ** 2,
  lift: (a, d) => (cos(a) > 0 ? -0.1 : -0.35 * max(0, -cos(a))) * ease(d / 2),
});
const hhBadge = plate((u, v) => pointOf(hhAt(17.0 + v * 2.4), (u - 0.5) * 0.62), { nu: 3, nv: 3, h: 1.3, depth: 1.2 });

// =================================================================================================
// army helmet: a deep round shell over a rolled lip, low at the sides; the chin strap buckled round the back
// =================================================================================================
const HM = { yc: 11.6, ry: 9.5, rx: 9.0, rz: 9.5, rb: 10.1, z: -0.3 };
const hmEdge = (a) => 9.4 + 4.0 * max(0, cos(a)) ** 1.6 + 0.2 * max(0, -cos(a)) ** 2;
const hmPt = (th, a, out = 0) => { const sx = sin(th), r = (cos(a) >= 0 ? HM.rz : HM.rb) + out; return [(HM.rx + out) * sx * sin(a), HM.yc + (HM.ry + out) * cos(th), HM.z + r * sx * cos(a)]; };
const hmTh = (a) => Math.acos(clamp((hmEdge(a) - HM.yc) / HM.ry, -1, 1));
const HMA = turn(36);
const hmShell = loft([
  HMA.map((a) => { const p = hmPt(hmTh(a), a, -2.6); return [p[0], hmEdge(a) - 0.1, p[2]]; }),
  HMA.map((a) => { const p = hmPt(hmTh(a), a, 1.0); return [p[0], hmEdge(a) - 0.1, p[2]]; }),
  HMA.map((a) => hmPt(hmTh(a) - 0.05, a, 1.4)),
  HMA.map((a) => hmPt(hmTh(a) - 0.16, a, 1.0)),
  HMA.map((a) => hmPt(hmTh(a) - 0.24, a, 0)),
  ...[0.78, 0.6, 0.42, 0.25, 0.1].map((f) => HMA.map((a) => hmPt(hmTh(a) * f, a))),
  [[0, HM.yc + HM.ry, HM.z]],
]);
const hmStrap = sweep([80, 105, 130, 155, 180, 205, 230, 255, 280].map((d) => { const a = d * D; return hmPt(hmTh(a) - 0.4, a, 0.15); }), [1.15, 1.05], { n: 8, side: [0, 1, 0], m: 2 });
const hmBales = [82, 278].map((d) => { const a = d * D, p = hmPt(hmTh(a) - 0.22, a, 1.0); return knob(p, [sin(a), 0, cos(a)], 0.8, 0.9); });

// =================================================================================================
// bush hat: a slouch hat, left side of the brim turned up flat against the crown and pinned with a badge
// =================================================================================================
const BU = { z: 0.1 };
const buKeys = [K(RIM, 7.55, 8.1, { ...BU, rb: 8.7 }), K(16.5, 7.45, 8.0, { ...BU, rb: 8.6 }), K(19.6, 6.9, 7.6, { ...BU, rb: 8.0 })];
const buCrown = creased(buKeys, (x, z) => 21.4 - 1.7 * exp(-((x / 1.9) ** 2)) * ease((7.4 - abs(z)) / 4) - 0.05 * z, { n: 24 });
const buBand = folds(profile(buKeys), 16.0, 2, { pitch: 1.2, h: 1.25 });
const UP = 90 * D;
const buTurn = (a) => exp(-((((((a - UP) / D + 540) % 360) - 180) / 38) ** 2));
const buBrim = brim(profile(buKeys)(14.6), {
  n: 32, th: 3, steps: 4, w: (a) => 5.0 + 0.4 * buTurn(a),
  lift: (a, d) => { const t = buTurn(a); return (1 - t) * (-0.12 - 0.22 * ease(d / 5)) + t * 1.62 * ease((d - 0.2) / 1.2); },
});
const buBadge = (() => {
  const q = buBrim.lines[8].at(-2), p = buBrim.at(q, -1.5);
  return put(solid([K(-0.8, 1.9, 1.7, { e: 2.4 }), K(0.6, 1.9, 1.7, { e: 2.4 })], { n: 12, cap1: 0.7, m: 2 }), [p[0] + 0.4 * q.dx, p[1] - 0.6, p[2] + 0.4 * q.dz], [0, 0, -90]);
})();

// =================================================================================================
// bobble beanie: a ribbed knit cuff turned up, a slouchy knit body and a tufted pompom
// =================================================================================================
const BE = { z: 0.1 };
const rib = (k, h) => (a) => h * cos(k * a);
const beKeys = [K(15.4, 7.6, 8.15, { ...BE, rb: 8.75 }), K(17.6, 7.65, 8.15, { ...BE, rb: 8.9, z: -0.2 }), K(19.8, 6.9, 7.2, { ...BE, rb: 8.2, z: -0.6 }), K(21.6, 5.0, 5.2, { ...BE, rb: 6.3, z: -1.0 }), K(22.7, 2.6, 2.7, { ...BE, rb: 3.4, z: -1.3 })];
const beBodyAt = profile(beKeys);
const beBody = skin([15.4, 16.6, 17.8, 19.0, 20.1, 21.1, 21.9, 22.7].map(beBodyAt), {
  n: 40, rel: (a, s) => 0.6 * cos(20 * a) * ease((21.6 - s.y) / 2.2), cap1: 0.7, m: 2,
});
const beCuff = skin([RIM, 13.6, 15.6, 16.7].map((y, i) => open(y, i === 0 ? 1.0 : i === 3 ? 0.9 : 1.6)), { n: 48, rel: rib(24, 0.6) });
const bePom = (() => {
  const g = ball(1, 2), R = 3.4, tufts = Array.from({ length: 14 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 14, r = sqrt(1 - y * y), t = i * 2.39996; return [r * cos(t), y, r * sin(t)]; });
  const pos = [];
  for (let i = 0; i < g.pos.length; i += 3) {
    const v = [g.pos[i], g.pos[i + 1], g.pos[i + 2]], l = hypot(...v), u = v.map((c) => c / l);
    const f = max(...tufts.map((t) => t[0] * u[0] + t[1] * u[1] + t[2] * u[2]));
    pos.push(...u.map((c) => c * (R + 1.1 * ease((f - 0.82) / 0.18) - 0.3)));
  }
  return put({ pos, idx: g.idx }, [0, 24.6, -1.6]);
})();

// =================================================================================================
// bowler: a hard round dome, a ribbon with a bow, a narrow brim rolled up at the sides
// =================================================================================================
const BO = { z: 0.1 };
const boKeys = [K(RIM, 7.55, 8.1, { ...BO, rb: 8.7 }), K(15.6, 7.75, 8.3, { ...BO, rb: 8.9 }), K(18.0, 7.75, 8.3, { ...BO, rb: 8.9 }), K(20.2, 6.8, 7.3, { ...BO, rb: 7.8 }), K(21.7, 4.5, 4.8, { ...BO, rb: 5.1 })];
const boAt = profile(boKeys);
const boCrown = solid(boKeys, { n: 24, cap1: 1.2, m: 3 });
const boBand = hoop(boAt, [[15.7, -0.5], [15.8, 1.25], [17.5, 1.25], [17.6, -0.5]], { n: 28 });
const boBrim = brim(boAt(14.6), { n: 28, th: 3, steps: 3, w: 2.9, lift: (a, d) => (0.95 * sin(a) ** 2 - 0.1 * cos(a) ** 2) * ease((d + 0.3) / 3) });
const boBow = (() => {
  const a = 90 * D, p = pointOf(boAt(16.65), a, 1.0), side = [cos(a), 0, -sin(a)];
  const loop = (k) => sweep([p.map((c, i) => c + side[i] * 0.4 * k), p.map((c, i) => c + side[i] * 2.3 * k + (i === 1 ? 0.25 : 0))], [[0.9, 0.9], [1.3, 0.85]], { n: 8, side: [0, 1, 0], m: 2 });
  return [loop(1), loop(-1), knob(p, [sin(a), 0, cos(a)], 0.95, 1.1, 1.0)];
})();

// =================================================================================================
// top hat: tall, waisted and a touch flared at the top, a deep ribbon, the brim curled up at the sides
// =================================================================================================
const TH = { z: 0.1 };
const thKeys = [K(RIM, 7.5, 8.05, { ...TH, rb: 8.65 }), K(18, 7.3, 7.85, { ...TH, rb: 8.45 }), K(23.5, 7.35, 7.9, { ...TH, rb: 8.5 }), K(28.6, 7.85, 8.4, { ...TH, rb: 9.0 })];
const thAt = profile(thKeys);
const thCrown = skin([RIM, 15.5, 18, 20.5, 23.5, 26, 28.1, 28.6].map(thAt), { n: 28, cap1: 0.6, m: 2 });
const thBand = hoop(thAt, [[15.9, -0.5], [16.0, 1.25], [19.4, 1.25], [19.5, -0.5]], { n: 28 });
const thBrim = brim(thAt(14.6), { n: 32, th: 3, steps: 3, w: (a) => 3.1 + 0.3 * cos(a) ** 2, lift: (a, d) => (0.75 * sin(a) ** 2 - 0.12 * cos(a) ** 2) * ease((d + 0.4) / 3) });

// =================================================================================================
// flat cap: a low crown that slopes forward over a short stiff bill, snapped down at the front
// =================================================================================================
const FC = { z: 0.1 };
const fcKeys = [
  K(RIM, 7.55, 8.1, { ...FC, rb: 8.7, hard: true }), K(14.6, 7.6, 8.3, { ...FC, rb: 8.7 }), K(16.0, 8.5, 9.9, { z: 0.9, rb: 8.8, tilt: -0.16 }),
  K(17.2, 8.3, 10.2, { z: 1.4, rb: 8.4, tilt: -0.21 }), K(18.1, 6.4, 8.6, { z: 1.7, rb: 6.6, tilt: -0.23 }),
];
const fcCrown = solid(fcKeys, { n: 28, cap1: 0.5, m: 2 });
const fcBillOutline = Array.from({ length: 13 }, (_, i) => { const a = PI * (1 - i / 12); return [7.0 * pw(cos(a), 2 / 2.4), 9.9 * pw(sin(a), 2 / 2.4)]; });
const fcBill = put(extrude(fcBillOutline, 3, (x) => 0.012 * x * x), [0, 15.0, 2.6], [101, 0, 0]);
const fcSnap = (() => { const z = 10.0, y = topOf(fcCrown, 0, z); return knob([0, y, z], [0, 1, 0.6], 1.1, 1.3); })();

// =================================================================================================
// fez: a tapered drum with a flat top, the button in its middle and the tassel's cord laid down its side
// =================================================================================================
const FZ = { z: 0.1 }, FZ_TOP = 22.6;
const fzKeys = [K(RIM, 7.5, 8.05, { ...FZ, rb: 8.65, hard: true }), K(FZ_TOP, 6.0, 6.45, { ...FZ, rb: 6.9, hard: true })];
const fzAt = profile(fzKeys, 1);
const fzBody = skin([fzAt(RIM), fzAt(17.8), fzAt(FZ_TOP), { ...fzAt(FZ_TOP), y: FZ_TOP + 0.45, rx: 5.5, rz: 5.95, rb: 6.4 }], { n: 28 });
const fzButton = solid([K(FZ_TOP, 1.6), K(FZ_TOP + 1.7, 1.6)], { n: 10, cap1: 0.4, m: 2 });
const TA = 100 * D;
const fzOn = (y, out) => pointOf(fzAt(y), TA, out);
const fzCord = sweep([
  [0.6 * sin(TA), FZ_TOP + 1.2, 0.1 + 0.6 * cos(TA)], [2.5 * sin(TA), FZ_TOP + 0.85, 0.1 + 2.5 * cos(TA)], [4.6 * sin(TA), FZ_TOP + 0.85, 0.1 + 4.6 * cos(TA)],
  fzOn(FZ_TOP + 0.1, 0.55), fzOn(21.4, 0.45), fzOn(19.6, 0.45), fzOn(17.8, 0.5),
], [1.0, 0.95], { n: 8, side: [cos(TA), 0, -sin(TA)], m: 2 });
const fzTassel = sweep([fzOn(18.4, 0.5), fzOn(17.2, 0.9), fzOn(15.6, 1.15), fzOn(14.2, 1.2)], [[1.0, 0.95], [1.5, 1.2], [1.9, 1.35], [2.0, 1.35]], { n: 10, side: [cos(TA), 0, -sin(TA)], m: 2 });

// =================================================================================================
// beret: a narrow band and a wide soft disc pulled down over the right side, a stalk in the middle
// =================================================================================================
const beretBand = solid([open(RIM, 0.15, { hard: true }), open(16.2, 0.15, { hard: true })], { n: 28, steps: 1 });
const BR_ROT = 10, BR_PIVOT = [0, 15, 0];
const brKeys = [K(14.3, 7.3, 7.8, { rb: 8.4 }), K(15.4, 9.6, 10.0, { rb: 10.4 }), K(16.6, 10.4, 10.8, { rb: 11.2 }), K(17.6, 9.8, 10.2, { rb: 10.6 }), K(18.3, 6.4, 6.7, { rb: 7.0 })];
const brMove = (g) => { const r = BR_ROT * D, c = BR_PIVOT; return put(g, [c[1] * sin(r) - 1.3, c[1] * (1 - cos(r)) + 0.15, 0.3], [0, 0, BR_ROT]); };
const brPt = ([x, y, z]) => { const r = BR_ROT * D; return [x * cos(r) - y * sin(r) + BR_PIVOT[1] * sin(r) - 1.3, x * sin(r) + y * cos(r) + BR_PIVOT[1] * (1 - cos(r)) + 0.15, z + 0.3]; };
const beretPuff = brMove(solid(brKeys, { n: 32, cap1: 0.6, m: 2 }));
const beretStalk = brMove(solid([K(18.2, 1.5), K(20.0, 1.3)], { n: 10, cap1: 0.5, m: 2 }));

// =================================================================================================
// bucket hat: a short crown, eyelets on its sides, a brim sloping down all round with rows of stitching
// =================================================================================================
const BK = { z: 0.1 };
const bkKeys = [K(RIM, 7.55, 8.1, { ...BK, rb: 8.7 }), K(17.8, 7.2, 7.75, { ...BK, rb: 8.3 }), K(19.9, 6.75, 7.25, { ...BK, rb: 7.75 })];
const bkAt = profile(bkKeys);
const bkCrown = solid(bkKeys, { n: 24, cap1: 1.0, m: 2 });
const bkBand = hoop(bkAt, [[15.6, -0.5], [15.7, 1.2], [17.0, 1.2], [17.1, -0.5]], { n: 24 });
const bkBrim = brim(bkAt(14.6), {
  n: 28, th: 3, steps: 5, w: 3.8, lift: () => -0.5,
  top: (a, d) => 0.7 * (exp(-(((d - 0.8) / 0.4) ** 2)) + exp(-(((d - 2.8) / 0.4) ** 2))),
});
const bkEyelets = [70, 110, -70, -110].map((d) => { const a = d * D, p = pointOf(bkAt(18.3), a, 0); return knob(p, [sin(a), 0, cos(a)], 0.85, 0.9); });

// =================================================================================================
// cowboy hat: a tall crown with a cattleman crease and front pinches, a band with a buckle, the brim swept up at the sides
// =================================================================================================
const CB = { z: 0.1 };
const cbKeys = [K(RIM, 7.6, 8.4, { ...CB, rb: 9.0 }), K(17.5, 7.25, 8.2, { ...CB, rb: 8.7 }), K(20.6, 6.8, 7.9, { ...CB, rb: 8.3 })];
const cbPinch = (a, y) => { const d = ((a / D + 540) % 360) - 180; return 1.5 * ease((y - 16.2) / 3.5) * (exp(-(((d - 38) / 20) ** 2)) + exp(-(((d + 38) / 20) ** 2))); };
const cbCrown = creased(cbKeys, (x, z) => 23.0 - 1.9 * exp(-((x / 2.1) ** 2)) * ease((8.4 - abs(z)) / 5) - 0.09 * z, { n: 28, pinch: cbPinch });
const cbAt = profile(cbKeys);
const cbBand = hoop(cbAt, [[15.9, -0.5], [16.0, 1.2], [17.5, 1.2], [17.6, -0.5]], { n: 32 });
const cbBuckle = (() => { const a = 90 * D, p = pointOf(cbAt(16.75), a, 1.0); return put(solid([K(-0.8, 1.6, 1.0, { e: 4 }), K(0.6, 1.6, 1.0, { e: 4 })], { n: 12, m: 2, cap1: 0.4 }), p, [0, 0, -90]); })();
const cbBrim = brim(cbAt(14.6), {
  n: 32, th: 3, steps: 3, w: (a) => 5.4 + 0.5 * cos(a) ** 2,
  lift: (a, d, W) => 1.25 * sin(a) ** 2 * ease((d - 1.0) / (W - 0.6)) ** 1.3 - 0.2 * cos(a) ** 2 * ease(d / W),
});

// =================================================================================================
// pith helmet: a tall egg of a crown with a vent on top, a folded puggaree, the brim sloping long front and back
// =================================================================================================
const PH = { z: 0.1 };
const phKeys = [K(RIM, 7.55, 8.1, { ...PH, rb: 8.7 }), K(16.5, 7.7, 8.35, { ...PH, rb: 8.95 }), K(19.6, 7.0, 7.6, { ...PH, rb: 8.1 }), K(22.4, 4.9, 5.3, { ...PH, rb: 5.7 }), K(23.6, 2.6, 2.8, { ...PH, rb: 3.0 })];
const phAt = profile(phKeys);
const phCrown = solid(phKeys, { n: 24, cap1: 0.6, m: 2 });
const phBand = folds(phAt, 15.9, 2, { pitch: 1.25, h: 1.3 });
const phBrim = brim(phAt(14.6), { n: 28, th: 3, steps: 2, w: (a) => 2.7 + 2.3 * max(0, cos(a)) ** 2 + 3.0 * max(0, -cos(a)) ** 2, lift: (a) => -0.36 - 0.1 * cos(a) ** 2 });
const phVent = solid([K(23.4, 1.7), K(24.6, 1.7), K(24.7, 2.6), K(25.6, 2.6)], { n: 12, cap1: 0.8, m: 2 });

// =================================================================================================
// ushanka: a cloth crown in a ring of fur, the fur front turned up, ear flaps and back flap down
// =================================================================================================
const furLump = (u, v, k = 7) => noise(u * k, v * 3.2, k);
const ushCrown = solid([K(14.6, 7.5, 8.0, { rb: 8.6 }), K(17.4, 7.9, 8.4, { rb: 9.0 }), K(20.1, 6.9, 7.3, { rb: 7.9 }), K(21.3, 4.6, 4.9, { rb: 5.2 })], { n: 28, cap1: 0.8, m: 2 });
// The turned-up front and the fur round the head: a lumpy ring, taller in front.
const ushRing = (() => {
  const A = turn(40), rows = [12.7, 13.5, 14.6, 15.8, 16.8, 17.6];
  const top = (a) => 16.6 + 1.6 * max(0, cos(a)) ** 2;
  const rings = rows.map((y0, j) => A.map((a, i) => {
    const t = j / (rows.length - 1), y = 12.7 + (top(a) - 12.7) * t, s = headAt(min(y, 14)), out = (j === 0 || j === rows.length - 1 ? 1.4 : 2.5) + 2.0 * (furLump(i / 40, j) - 0.5) * (j && j < rows.length - 1 ? 1 : 0.3);
    return pointOf({ ...s, y }, a, out);
  }));
  return loft(rings);
})();
// Ear flaps and back flap: one fur plate round the sides and back, longest over the ears.
const FLAP = { a0: 70, a1: 290, top: 14.6 };
const flapBottom = (a) => { const d = a / D; return 5.0 + 2.6 * exp(-(((d - 125) / 14) ** 2)) + 2.6 * exp(-(((d - 235) / 14) ** 2)) + 1.0 * exp(-(((d - 180) / 30) ** 2)); };
const ushFlap = plate((u, v) => {
  const a = (FLAP.a0 + (FLAP.a1 - FLAP.a0) * u) * D, y = FLAP.top + (flapBottom(a) - FLAP.top) * v;
  return pointOf({ ...headAt(max(y, 8.6)), y }, a, 0.4);
}, { nu: 16, nv: 7, h: (u, v) => 2.5 + 2.0 * (furLump(u * 1.6, v * 3, 11) - 0.5), depth: 1.8, eu: 0.03, ev: 0.06 });

// =================================================================================================
// hood: soft cloth over the head and down to the nape, a little point at the back, a rolled hem round the face
// =================================================================================================
const HD = { win: [5.6, 7.0, 8.3], stand: 2.4 };
const hoodSec = (y) => {
  const s = headAt(min(max(y, 8.2), 17.6)), t = ease((y - 15.5) / 3.4);
  return { ...s, y, z: s.z - 1.4 * t };
};
/** Angle of the face opening's edge on the hood's row at y, or 0 above the opening. */
const hoodEdge = (s) => {
  const f = 1 - ((s.y - HD.win[2]) / HD.win[1]) ** 2;
  return f <= 0.02 ? 0 : angleAt(s, HD.win[0] * sqrt(f));
};
// Columns: four across the sunk face, one on the edge, one on the hem's crest, the rest spread round the back.
const hoodAngles = (s) => {
  const w = max(hoodEdge(s), 14 * D), side = [0, 0.33, 0.66, 1].map((t) => t * (w - 5 * D)).concat([w, w + 7 * D]);
  for (let i = 1; i <= 9; i++) side.push(w + 7 * D + ((PI - w - 7 * D) * i) / 9);
  return [...side, ...side.slice(1, -1).reverse().map((a) => TAU - a)];
};
const hoodRel = (a, s) => {
  const w = hoodEdge(s), d = abs(((a / D + 540) % 360) - 180) * D, stand = HD.stand + 1.0 * max(0, -cos(a)) * ease((s.y - 6) / 6);
  if (!w) return stand;
  return d < w - 1e-6 ? -3.0 : d < w + 1e-6 ? stand * 0.55 : stand + (d < w + 8 * D ? 1.25 : 0);
};
const hoodGeo = skin([3.6, 4.6, 5.6, 6.6, 7.6, 8.6, 9.6, 10.6, 11.6, 12.6, 13.4, 14.1, 14.7, 15.3, 16.2, 17.0, 17.8].map(hoodSec), {
  angles: hoodAngles, rel: hoodRel, cap1: 2.6, m: 3,
});

// =================================================================================================
// the list
// =================================================================================================
const hh = (geo) => P('head', 'hat', geo), acc = (geo) => P('head', 'hat:accent', geo), dark = (geo) => P('head', 'hat:dark', geo);

export const ITEMS = {
  cap: {
    name: 'Peaked cap', hides: ['crown'],
    clear: [['head', [0, 16.6, 0], [0, 17.2, 0], 9.8], ['head', [-3, 14, 10], [3, 14, 10], 4.1]], // crown; bill
    parts: [P('head', 'hat', crown), P('head', 'hat:accent', band), P('head', 'hat:accent', bill)],
  },
  baseball: {
    name: 'Baseball cap', hides: ['crown'],
    clear: [pill(16.4, 17.4, 9.6), ['head', [-3, 13.6, -10.5], [3, 13.6, -10.5], 4.0]], // crown; bill over the nape
    parts: [hh(bbCrown), hh(bbBill), acc(bbStrap), ...bbStuds.map((g) => P('head', 'silver', g)), hh(bbButton)],
  },
  flatcap: {
    name: 'Flat cap', hides: ['crown'],
    clear: [pill(15.4, 16, 9.6, 0.6), ['head', [-3, 13.6, 9.6], [3, 13.6, 9.6], 3.6]],
    parts: [hh(fcCrown), hh(fcBill), dark(fcSnap)],
  },
  beanie: {
    name: 'Bobble beanie', hides: ['crown'],
    clear: [pill(16, 19, 9.6, -0.3), pill(24.6, 24.6, 4.8, -1.6)], // body; pompom
    parts: [hh(beBody), acc(beCuff), acc(bePom)],
  },
  bucket: {
    name: 'Bucket hat', hides: ['crown'],
    clear: [pill(16, 17, 9.4), ...[1, 3, 5].flatMap((i) => brimClear(bkBrim, 12, 2.6, { i }))],
    parts: [hh(bkCrown), dark(bkBand), hh(bkBrim.geo), ...bkEyelets.map((g) => P('head', 'silver', g))],
  },
  beret: {
    name: 'Beret', hides: ['crown'],
    clear: [pill(15.8, 17.2, 9.4, 0.3, -1.3), ...turn(8).map((a, i, l) => ['head', brPt([10.2 * sin(a), 16.6, 10.6 * cos(a)]), brPt([10.2 * sin(l[(i + 1) % 8]), 16.6, 10.6 * cos(l[(i + 1) % 8])]), 1.9])],
    parts: [hh(beretBand), hh(beretPuff), hh(beretStalk)],
  },
  hardhat: {
    name: 'Hard hat', hides: ['crown'],
    clear: [pill(17, 19, 9.4), ...brimClear(hhBrim, 10, 2.2)],
    parts: [hh(hhShell), hh(hhBrim.geo), hh(hhRidge(0, 1.4, 19.0)), hh(hhRidge(2.9, 1.0, 20.2)), hh(hhRidge(-2.9, 1.0, 20.2)), acc(hhBadge)],
  },
  bowler: {
    name: 'Bowler', hides: ['crown'],
    clear: [pill(16.5, 18, 9.4), ...brimClear(boBrim, 10, 2.2)],
    parts: [hh(boCrown), dark(boBand), hh(boBrim.geo), ...boBow.map(dark)],
  },
  tophat: {
    name: 'Top hat', hides: ['crown'],
    clear: [pill(17, 26, 9.4), ...brimClear(thBrim, 10, 2.2)],
    parts: [hh(thCrown), dark(thBand), hh(thBrim.geo)],
  },
  fez: {
    name: 'Fez', hides: ['crown'],
    clear: [pill(16.5, 21, 8.8), ['head', fzOn(17.8, 1), fzOn(14.4, 1), 2.6]],
    parts: [P('head', 'red', fzBody), P('head', 'black', fzButton), P('head', 'black', fzCord), P('head', 'black', fzTassel)],
  },
  brim: {
    name: 'Bush hat', hides: ['crown'],
    clear: [pill(16.5, 19, 9.4), ...brimClear(buBrim, 12, 2.3), ...brimClear(buBrim, 12, 2.3, { i: 2 })],
    parts: [hh(buCrown), acc(buBand), hh(buBrim.geo), P('head', 'gold', buBadge)],
  },
  cowboy: {
    name: 'Cowboy hat', hides: ['crown'],
    clear: [pill(17, 20, 9.6), ...brimClear(cbBrim, 12, 2.3), ...brimClear(cbBrim, 12, 2.3, { i: 2 })],
    parts: [hh(cbCrown), dark(cbBand), P('head', 'silver', cbBuckle), hh(cbBrim.geo)],
  },
  pith: {
    name: 'Pith helmet', hides: ['crown'],
    clear: [pill(17, 21, 9.4), ...brimClear(phBrim, 12, 2.3), ...brimClear(phBrim, 12, 2.3, { i: 1 })],
    parts: [hh(phCrown), acc(phBand), hh(phBrim.geo), hh(phVent)],
  },
  helmet: {
    name: 'Army helmet', hides: ['crown', 'back'],
    clear: [pill(12, 15, 11.0, -0.3)],
    parts: [hh(hmShell), dark(hmStrap), ...hmBales.map(dark)],
  },
  ushanka: {
    name: 'Ushanka', hides: ['crown', 'back'],
    clear: [pill(16, 18, 9.6), ['head', [-6, 9, -2.5], [6, 9, -2.5], 7.6], ['head', [0, 7, -6], [0, 13, -6], 5.2]],
    parts: [hh(ushCrown), acc(ushRing), acc(ushFlap)],
  },
  hood: {
    name: 'Hood', hides: ['crown', 'back'],
    clear: [pill(13, 16, 9.0, -1.5), ['head', [-4, 8, -2.5], [4, 8, -2.5], 7.4]],
    parts: [hh(hoodGeo)],
  },
};
