// BODY=Male|Female|Heavy node src/skin2/bake-pictures.mjs [sheet.png]: the pictures on the app's buttons, for build.mjs to put in the app. They are drawn
// here from the models themselves, without a browser, so a new garment, prop or pose gets its picture by itself. The male body makes them all, the other two
// only their own. Printed as JSON, { 'wear-tshirt': base64 PNG, 'prop-mug': ..., 'grip-mug:rim': ..., 'pose-walk': ..., 'body-Male': ... }; with a file name also one sheet of them all, to look at.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { Body, LOOK } from './body.js';
import { colours, PROP_COLOURS } from './colours.js';
import { GARMENTS } from './costumes.js';
import { EYE_WEAR } from './eyes.js';
import { LIMB_WEAR } from './limbs.js';
import { MODES } from './modes.js';
import { Poser } from './pose.js';
import { GRIPS, heldAs, holdAll, onShow, PROPS, WEB } from './props.js';
import { library } from './retarget.js';

const SIZE = 144, SS = 3, SKIN = '#cdc6ba', DRESSED = ['tshirt', 'trousers', 'shoes', LOOK === 'Female' ? 'bob' : 'crop'];
const SEEN = { mug: { yaw: 0.5 }, phone: { yaw: 0.4 }, book: { yaw: 0.6 }, shield: { yaw: 0.4, front: true } };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** The direction to look in, from the front (`yaw` 0) or round to the figure's left. */
const from = (yaw, pitch) => V(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));

// --- drawing: the smooth surface on nothing, SIZE by SIZE, as RGBA --------------------------------------------------------------------
/** `tris`: { p: [three points], c: [r, g, b], main }. Framed on the ones with `main`, or no closer than `least` units across. `roll` turns the picture. */
function shoot(tris, dir, { least = 0, pad = 1.12, roll = 0, up = UP, light: lamp } = {}) {
  const f = dir.clone().normalize(), r = f.clone().cross(up).normalize().applyAxisAngle(f, roll), u = r.clone().cross(f), light = lamp ? r.clone().multiplyScalar(-0.45).addScaledVector(u, 0.75).addScaledVector(f, -0.65).normalize() : V(-0.45, 0.75, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, -1), dir.clone().setY(0).normalize())).addScaledVector(f, -0.65).normalize();
  const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity], main = tris.filter((t) => t.main);
  for (const { p } of main.length ? main : tris) for (const x of p) [x.dot(r), x.dot(u)].forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); });
  const mid = [0, 1].map((k) => (lo[k] + hi[k]) / 2), w = SIZE * SS, k = w / Math.max(least, (hi[0] - lo[0]) * pad, (hi[1] - lo[1]) * pad), z = new Float32Array(w * w).fill(Infinity), rgb = new Float32Array(w * w * 3);
  for (const { p, c, frame } of tris) {      // `frame`: only there to be framed on
    if (frame) continue;
    const n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize(); if (n.dot(f) > 0) continue;
    const [a, b, e] = p.map((x) => [w / 2 + (x.dot(r) - mid[0]) * k, w / 2 - (x.dot(u) - mid[1]) * k, x.dot(f)]), area = (b[0] - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (b[1] - a[1]); if (Math.abs(area) < 1e-6) continue;
    const lit = 0.5 + 0.56 * Math.max(0, n.dot(light));
    for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1], e[1]))); y <= Math.min(w - 1, Math.max(a[1], b[1], e[1])); y++) for (let x = Math.max(0, Math.ceil(Math.min(a[0], b[0], e[0]))); x <= Math.min(w - 1, Math.max(a[0], b[0], e[0])); x++) {
      const l1 = ((x - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (y - a[1])) / area, l2 = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area; if (l1 < 0 || l2 < 0 || l1 + l2 > 1) continue;
      const d = a[2] + (b[2] - a[2]) * l1 + (e[2] - a[2]) * l2, o = y * w + x; if (d < z[o]) { z[o] = d; for (let i = 0; i < 3; i++) rgb[o * 3 + i] = Math.min(255, c[i] * lit); }
    }
  }
  const out = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    let n = 0; const s = [0, 0, 0]; for (let a = 0; a < SS; a++) for (let b = 0; b < SS; b++) { const o = (y * SS + a) * w + x * SS + b; if (z[o] < Infinity) { n++; for (let i = 0; i < 3; i++) s[i] += rgb[o * 3 + i]; } }
    if (n) out.set([...s.map((v) => v / n), Math.round((n / SS / SS) * 4) * 63.75], (y * SIZE + x) * 4);
  }
  return out;
}

// --- a small PNG: at most 64 colours, each with its own transparency --------------------------------------------------------------
const crcs = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const chunk = (type, data) => { const x = Buffer.concat([Buffer.from(type), data]), l = Buffer.alloc(4), e = Buffer.alloc(4); let c = ~0; for (const b of x) c = crcs[(c ^ b) & 255] ^ (c >>> 8); l.writeUInt32BE(data.length); e.writeUInt32BE(~c >>> 0); return Buffer.concat([l, x, e]); };
const png = (w, h, kind, ...chunks) => { const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, kind, 0, 0, 0], 8); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), ...chunks, chunk('IEND', Buffer.alloc(0))]); };
const rows = (data, w, h) => { const raw = Buffer.alloc((w + 1) * h); for (let y = 0; y < h; y++) raw.set(data.subarray(y * w, (y + 1) * w), y * (w + 1) + 1); return deflateSync(raw, { level: 9 }); };
function small(rgba) {
  const count = new Map(); for (let i = 0; i < rgba.length; i += 4) { const k = rgba[i + 3] ? (rgba[i] >> 2 << 18) | (rgba[i + 1] >> 2 << 12) | (rgba[i + 2] >> 2 << 6) | rgba[i + 3] >> 2 : -1; count.set(k, (count.get(k) ?? 0) + 1); }
  count.delete(-1); const un = (k) => [k >> 18 & 63, k >> 12 & 63, k >> 6 & 63, k & 63].map((v) => v * 255 / 63);
  const span = (box) => [0, 1, 2, 3].map((i) => { const v = box.map((x) => x.c[i]); return Math.max(...v) - Math.min(...v); }), weigh = (box) => Math.max(...span(box)) * Math.sqrt(box.reduce((a, x) => a + x.n, 0));
  let boxes = [[...count].map(([k, n]) => ({ k, n, c: un(k) }))].filter((b) => b.length);
  while (boxes.length < 63) {      // median cut
    const box = boxes.filter((b) => b.length > 1).sort((a, b) => weigh(b) - weigh(a))[0]; if (!box) break; const s = span(box), i = s.indexOf(Math.max(...s)); box.sort((a, b) => a.c[i] - b.c[i]);
    let half = box.reduce((a, x) => a + x.n, 0) / 2, at = 0; while (at < box.length - 1 && (half -= box[at].n) > 0) at++; at = Math.max(1, at); boxes = [...boxes.filter((b) => b !== box), box.slice(0, at), box.slice(at)];
  }
  const own = new Map([[-1, 0]]), list = [[0, 0, 0, 0], ...boxes.map((b, i) => { const n = b.reduce((a, x) => a + x.n, 0); for (const x of b) own.set(x.k, i + 1); return [0, 1, 2, 3].map((q) => Math.round(b.reduce((a, x) => a + x.c[q] * x.n, 0) / n)); })];
  const data = new Uint8Array(SIZE * SIZE); for (let i = 0; i < data.length; i++) { const o = i * 4; data[i] = own.get(rgba[o + 3] ? (rgba[o] >> 2 << 18) | (rgba[o + 1] >> 2 << 12) | (rgba[o + 2] >> 2 << 6) | rgba[o + 3] >> 2 : -1); }
  return png(SIZE, SIZE, 3, chunk('PLTE', Buffer.from(list.flatMap((c) => c.slice(0, 3)))), chunk('tRNS', Buffer.from(list.map((c) => c[3]))), chunk('IDAT', rows(data, SIZE, SIZE)));
}

// --- what is in them ------------------------------------------------------------------------------------------------------------
const solid = (pos, idx, c, main) => Array.from({ length: idx.length / 3 }, (_, t) => ({ p: [0, 1, 2].map((k) => V().fromArray(pos, idx[t * 3 + k] * 3)), c: hex(c(t)), main: main?.(t) }));
/** The figure as it stands; `of`: the garment to look at. */
function figure(body, of) { const { pos, idx, of: from } = body.surface(), { parts } = body.worn, tint = colours(body.worn); return solid(pos, idx, (t) => tint?.[from(t)] || SKIN, (t) => { const part = parts[from(t)]; return !!of && (part === of || part.startsWith(of + '.')); }); }
const body = new Body(), lib = library(new Poser(body)), shots = {}, HEAD = ['head', 'eyes', 'hair', 'beard'];
body.wear(DRESSED).set(lib.stand); shots[`body-${LOOK}`] = shoot(figure(body), from(0.28, 0.06), { least: 108 });
if (LOOK === 'Male') {
  shots['pose-stand'] = shoot(figure(body), from(0.28, 0.06));
  for (const p of lib.list) { body.set(p.pose); shots[`pose-${p.id}`] = shoot(figure(body), from(0.35, 0.1), { least: 78 }); }
  for (const id of Object.keys(GARMENTS)) {
    const { slot } = GARMENTS[id]; if (LIMB_WEAR[id] || EYE_WEAR[id]) continue;
    if (MODES[id] || slot === 'outfit') {      // a whole costume, in the pose it strikes: on the build it brings, if it has one
      const b = new Body(undefined, [id]).wear([id]), own = b.base === body.base ? lib : library(new Poser(new Body(undefined, [id])));
      b.set(own.list.find((p) => p.id === (MODES[id]?.pose ?? 'ease')).pose); shots[`wear-${id}`] = shoot(figure(b), from(0.35, 0.08), { least: 60 });
    } else {
      body.wear([id]).set(lib.stand); const side = HEAD.includes(slot) ? 0.62 : slot === 'back' ? 2.5 : slot === 'feet' ? 0.75 : 0.35;
      shots[`wear-${id}`] = shoot(figure(body, id), from(side, slot === 'feet' ? 0.3 : 0.08), HEAD.includes(slot) ? { least: slot === 'eyes' || slot === 'beard' ? 20 : 26, pad: 1.25 } : { least: 24 });
    }
  }
  body.wear([]).set(lib.stand);
  for (const id of Object.keys(PROPS)) {
    const c = PROP_COLOURS[id], tris = onShow(body, id).solids.flatMap(({ pts, idx }, i) => solid(pts.flatMap((p) => (SEEN[id]?.front ? [p.x, -p.z, p.y] : p.toArray())), idx, () => (Array.isArray(c) ? c[i] : c)));
    // seen from where it shows most of itself; a long one lies from corner to corner. SEEN: the few that show better from a little further round, or with their top to the `front`
    const ways = Array.from({ length: 24 }, (_, i) => i), shown = (i) => tris.reduce((a, { p }) => a + Math.max(0, -p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).dot(from(i * Math.PI / 12, 0.3))), 0), dir = from(ways.sort((a, b) => shown(b) - shown(a))[0] * Math.PI / 12 + (SEEN[id]?.yaw ?? 0), 0.3);
    const r = dir.clone().cross(UP).normalize(), u = r.clone().cross(dir), at = tris.flatMap(({ p }) => p.map((x) => [x.dot(r), x.dot(u)])), mx = at.reduce((a, q) => a + q[0], 0) / at.length, my = at.reduce((a, q) => a + q[1], 0) / at.length;
    let xx = 0, yy = 0, xy = 0; for (const [x, y] of at) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my); }
    const long = Math.sqrt((xx + yy + Math.hypot(xx - yy, 2 * xy)) / Math.max(xx + yy - Math.hypot(xx - yy, 2 * xy), 1e-6)), lean = Math.atan2(2 * xy, xx - yy) / 2;
    shots[`prop-${id}`] = shoot(tris, dir, { roll: long > 3 ? Math.PI / 4 - (lean < 0 ? lean + Math.PI : lean) : 0 });
  }
  // the grips: the left hand close up. What it holds upright, or by a handle across it, is seen from the palm with the thumb up; what stands on the palm or
  // hangs under it from the side of the thumb, the right way up; what hangs from the fingers with the arm down. `BEHIND`: the prop would hide the hand from there
  const BEHIND = ['shield:push', 'book:edge', 'book:tray', 'phone:read', 'phone:selfie'], b = body.data, w = b.head.hand_l, tip = b.marks.tip_l.clone().sub(w), q = body.turn('hand_l'), arm = ['hand_l', 'lowerarm_l'].map((n) => b.names.indexOf(n));
  const along = tip.clone().normalize(), out = b.marks.knuckle5_l.clone().sub(b.marks.knuckle2_l).cross(tip).normalize(); if (out.y > 0) out.negate(); const thumb = b.marks.knuckle2_l.clone().sub(b.marks.knuckle5_l).addScaledVector(along, -b.marks.knuckle2_l.clone().sub(b.marks.knuckle5_l).dot(along)).normalize();
  for (const v of [along, out, thumb]) v.applyQuaternion(q); const mid = body.at('hand_l').addScaledVector(along, tip.length() * 0.6), R = tip.length() * 0.95;
  for (const id of GRIPS) {
    const c = PROP_COLOURS[heldAs(id).id], held = holdAll(body, { l: id, r: '' }).l, { top } = onShow(body, id), { pos, idx, of } = body.surface(), { idx: facets, main } = body.worn, shield = id.startsWith('shield'), tris = [];
    for (let t = 0; t < idx.length; t += 3) if ([0, 1, 2].some((k) => arm.includes(main[facets[of(t / 3) * 3 + k]]))) tris.push({ p: [0, 1, 2].map((k) => V().fromArray(pos, idx[t + k] * 3)), c: hex(SKIN) });
    for (const x of held) tris.push(...solid(x.pos, x.idx, () => (x.part === WEB ? SKIN : Array.isArray(c) ? c[x.part] : c)));
    const near = /^(mug|phone|book)/.test(id) ? 0.78 : 1, kind = shield ? 'z' : ['x', 'y', 'z'].sort((a, b) => Math.abs(top[b]) - Math.abs(top[a]))[0], up = kind === 'x' ? along.clone().multiplyScalar(Math.sign(top.x)) : kind === 'y' ? out.clone().multiplyScalar(Math.sign(top.y)) : thumb;
    const dir = kind === 'y' ? thumb.clone().negate().addScaledVector(up, -0.3).addScaledVector(along, -0.35) : out.clone().multiplyScalar(BEHIND.includes(id) ? 1 : -1).addScaledVector(up, -0.35).addScaledVector(kind === 'z' ? along : thumb, kind === 'z' ? -0.45 : -0.45);
    const box = [-1, 1].flatMap((x) => [along, out, thumb].map((v) => mid.clone().addScaledVector(v, x * R * near))); tris.push({ p: [box[0], box[1], box[2]], c: [0, 0, 0], main: true, frame: true }, { p: [box[3], box[4], box[5]], c: [0, 0, 0], main: true, frame: true });
    shots[`grip-${id}`] = shoot(tris, dir, { up, light: true, least: R * 2.6 * near });
  }
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(shots).map(([k, v]) => [k, small(v).toString('base64')]))));
if (process.argv[2]) {
  const all = Object.values(shots), n = 12, w = n * SIZE, h = Math.ceil(all.length / n) * SIZE, sheet = new Uint8Array(w * h * 3).fill(250);
  all.forEach((im, i) => { for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const o = ((Math.floor(i / n) * SIZE + y) * w + (i % n) * SIZE + x) * 3, q = (y * SIZE + x) * 4, a = im[q + 3] / 255; for (let k = 0; k < 3; k++) sheet[o + k] = sheet[o + k] * (1 - a) + im[q + k] * a; } });
  writeFileSync(process.argv[2], png(w, h, 2, chunk('IDAT', rows(sheet, w * 3, h))));
}
