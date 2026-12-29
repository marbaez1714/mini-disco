// BODY=Male|Female|Heavy node test/grip-sheet.mjs out.png [--poses=standing,carry] [--hold=mug,sword:ready] [--views=palm,back,tip] [--wear=hoodie] [--hand=l] [--zoom=1] [--plain]
// Close-up pictures of how the hand holds each prop (all of its grips, or the one named): a row per grip and pose, a column per view. Skin is pale; fingers and thumb each have a tint, but not with --plain.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { Body } from '../src/skin2/body.js';
import { PROP_COLOURS } from '../src/skin2/colours.js';
import { GRIPS, heldAs, holdAll, PROPS, WEB } from '../src/skin2/props.js';
import { Poser } from '../src/skin2/pose.js';
import { library } from '../src/skin2/retarget.js';

const args = process.argv.slice(2), opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const W = 250, H = 250, SS = 2, body = new Body(), lib = library(new Poser(body)), every = { standing: lib.stand, ...Object.fromEntries(lib.list.map((p) => [p.id, p.pose])) };
const poses = opt('poses', 'standing').split(','), ids = opt('hold', GRIPS.join()).split(',').flatMap((x) => (Object.hasOwn(PROPS, x) ? GRIPS.filter((g) => g.startsWith(x + ':')) : x)), s = opt('hand', 'l'), views = opt('views', 'palm,back,tip,thumb').split(','), zoom = +opt('zoom', 1);
body.wear(opt('wear', '').split('+').filter(Boolean));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** One picture, W by H, of coloured triangles seen along `dir` with `up` upwards, `half` units from the middle to the edge. */
function shoot(tris, at, dir, up, half) {
  const w = W * SS, h = H * SS, z = new Float32Array(w * h).fill(Infinity), rgb = new Uint8Array(w * h * 3).fill(226), f = dir.clone().normalize(), r = f.clone().cross(up).normalize(), u = r.clone().cross(f), light = r.clone().multiplyScalar(-0.45).addScaledVector(u, 0.75).addScaledVector(f, -0.6).normalize(), k = w / 2 / half;
  for (const { p, c } of tris) {
    const q = p.map((x) => { const d = x.clone().sub(at); return [w / 2 + d.dot(r) * k, h / 2 - d.dot(u) * k, d.dot(f)]; }), n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize(); if (n.dot(f) > 0) continue;
    const [a, b, e] = q, area = (b[0] - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (b[1] - a[1]); if (Math.abs(area) < 1e-6) continue; const lit = 0.42 + 0.58 * Math.max(0, n.dot(light));
    for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1], e[1]))); y <= Math.min(h - 1, Math.max(a[1], b[1], e[1])); y++) for (let x = Math.max(0, Math.ceil(Math.min(a[0], b[0], e[0]))); x <= Math.min(w - 1, Math.max(a[0], b[0], e[0])); x++) {
      const l1 = ((x - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (y - a[1])) / area, l2 = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area; if (l1 < 0 || l2 < 0 || l1 + l2 > 1) continue;
      const d = a[2] + (b[2] - a[2]) * l1 + (e[2] - a[2]) * l2, o = y * w + x; if (d < z[o]) { z[o] = d; for (let i = 0; i < 3; i++) rgb[o * 3 + i] = c[i] * lit; }
    }
  }
  const out = new Uint8Array(W * H * 3); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let i = 0; i < 3; i++) { let t = 0; for (let a = 0; a < SS; a++) for (let b = 0; b < SS; b++) t += rgb[((y * SS + a) * w + x * SS + b) * 3 + i]; out[(y * W + x) * 3 + i] = x === 0 || y === 0 ? 40 : t / SS / SS; }
  return out;
}
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), SKIN = [205, 196, 186], TINT = [[214, 170, 150], [196, 190, 150], [165, 195, 165], [160, 180, 205], [200, 160, 200]];
const rows = [], names = [];
for (const id of ids) for (const pose of poses) {
  body.set(every[pose]); const held = holdAll(body, { l: '', r: '', [s]: id })[s], pos = body.figure(), d = body.worn, tris = [], at = (P, v) => V().fromArray(P, v * 3);
  const { fingers, thumb } = body.data.hand[s], of = new Map([...fingers.map((r) => r.slice(1)), thumb].flatMap((l, k) => l.flat().map((v) => [v, k]))), digit = (v) => (d !== body.data || args.includes('--plain') ? -1 : of.get(v) ?? -1);
  for (let t = 0; t < d.idx.length; t += 3) { const v = [0, 1, 2].map((k) => d.idx[t + k]), g = v.map(digit); tris.push({ p: v.map((x) => at(pos, x)), c: g[0] >= 0 && g.every((x) => x === g[0]) ? TINT[g[0]] : SKIN }); }
  const whole = tris.slice(), arm = ['hand_' + s, 'lowerarm_' + s].map((n) => d.names.indexOf(n)); tris.length = 0;      // close up, only the arm: the body would hide the palm
  for (let t = 0, i = 0; t < d.idx.length; t += 3, i++) if (arm.includes(d.main[d.idx[t]])) tris.push(whole[i]);
  const c = PROP_COLOURS[heldAs(id).id]; for (const x of held) for (let t = 0; t < x.idx.length; t += 3) { const y = { p: [0, 1, 2].map((k) => at(x.pos, x.idx[t + k])), c: x.part === WEB ? (args.includes('--plain') ? SKIN : [214, 96, 170]) : hex(Array.isArray(c) ? c[x.part] : c) }; tris.push(y); whole.push(y); }
  const b = body.data, w = b.head['hand_' + s], q = body.turn('hand_' + s), tip = b.marks['tip_' + s].clone().sub(w), n = b.marks['knuckle5_' + s].clone().sub(b.marks['knuckle2_' + s]).cross(tip).normalize(); if (n.y > 0) n.negate();
  const D = tip.clone().normalize().applyQuaternion(q), N = n.applyQuaternion(q), C = b.marks['knuckle2_' + s].clone().sub(b.marks['knuckle5_' + s]).normalize().applyQuaternion(q), mid = body.at('hand_' + s).addScaledVector(D, tip.length() * 0.62);
  const LOOKS = { palm: [N.clone().negate(), D.clone().negate()], back: [N, D.clone().negate()], tip: [D.clone().negate().addScaledVector(N, -0.35), C], thumb: [C.clone().negate(), D.clone().negate()], little: [C, D.clone().negate()], front: [V(0, -0.15, -1), V(0, 1, 0)], side: [V(s === 'l' ? -1 : 1, -0.15, -0.3), V(0, 1, 0)], whole: null };
  rows.push(views.map((v) => v === 'whole' ? shoot(whole, V(0, 48, 0), V(-0.35, -0.12, -1), V(0, 1, 0), 56) : shoot(tris, mid, ...LOOKS[v], 9 / zoom))); names.push(`${id} ${pose}${body.crowded[s] ? ' (in the way)' : ''}`);
}
// two rows side by side, so that the picture is not a ribbon
const two = rows.length > 4 ? 2 : 1, lines = Math.ceil(rows.length / two), w = W * views.length * two, h = H * lines, raw = Buffer.alloc((w * 3 + 1) * h, 90);
rows.forEach((r, i) => r.forEach((im, j) => { for (let y = 0; y < H; y++) raw.set(im.subarray(y * W * 3, (y + 1) * W * 3), ((Math.floor(i / two) * H + y) * (w * 3 + 1)) + 1 + ((i % two) * views.length + j) * W * 3); }));
for (let y = 0; y < h; y++) raw[y * (w * 3 + 1)] = 0;
const crcs = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b) => { let c = ~0; for (const x of b) c = crcs[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (t, b) => { const x = Buffer.concat([Buffer.from(t), b]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(b.length); e.writeUInt32BE(crc(x)); return Buffer.concat([l, x, e]); }, head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
writeFileSync(args.find((a) => !a.startsWith('--')), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(`columns: ${views.join(', ')}${two > 1 ? ' (twice)' : ''}; rows:`); for (let i = 0; i < names.length; i += two) console.log('  ' + names.slice(i, i + two).join(' | '));
