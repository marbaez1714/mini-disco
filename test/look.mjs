// Checks the garment modules in src/look/ and builds pages to look at them.
//
//   node test/look.mjs                      every module: hair hats wild tops bottoms shoes gear mods
//   node test/look.mjs tops                 every item in src/look/tops.js
//   node test/look.mjs tops jacket coat     only those items
//   node test/look.mjs hats --page          no checks: build test/look-hats.html, served at http://127.0.0.1:4174/look-hats
//                                           (until the preview server is restarted it only knows the copy at /style-look-hats)
//   flags: -v prints every clipping line, --yank also fails on the random-drag ("yank") lines
//
// Each item is worn with the default outfit (crop, cap, jacket, trousers, boots, no gear). Hats are also tried with
// every hair, hair also with no hat, and each mod alone and with bits missing. For every such outfit:
//   solids   each part is a valid closed solid
//   export   all preset poses (src/poses.js) export as one watertight piece, mount 'none'
//   clip     test/clip.mjs on stand + presets, with the rig keeping limbs out of gearFor(outfit):
//            poke / expose / sink counts, which must all be 0. See the header of test/clip.mjs for what they mean,
//            and the rules at the top of src/look/kit.js for how to stay clear of them.
// and it prints the triangles of the item itself and of the whole figure. Exit code 1 if anything fails.
//
// The page shows each item four ways: colour, primer three-quarter, primer from behind, and at true tabletop size
// (8 mm to the eyes on a 96 dpi screen). Add ?pose=run (any preset id) or ?id=jacket to the address.
import { writeFileSync } from 'node:fs';
import { M, measure } from './clip.mjs';
import { Rig, unclip, BONES } from '../src/rig.js';
import { POSES } from '../src/poses.js';
import { bakeParts, buildStl, lowest } from '../src/solid.js';
import { BUILDS, MODS, WARDROBE, gearFor, partsFor } from '../src/look/index.js';
import { ITEMS as CLASSIC } from '../src/look/hats.js';
import { ITEMS as WILD } from '../src/look/hats-wild.js';

const MODULES = { hair: 'hair', hats: 'hat', wild: 'hat', tops: 'top', bottoms: 'bottom', shoes: 'shoes', gear: 'extra', mods: null };
const BASE = { hair: 'crop', hat: 'cap', top: 'jacket', bottom: 'trousers', shoes: 'boots', extra: null, build: 'average' };
const FRAME = { hair: [2.5, 80], hats: [2.5, 82], wild: [2.1, 84], tops: [1.5, 62], bottoms: [1.4, 30], shoes: [2.4, 12], gear: [1.3, 56], mods: [1, 46] }; // zoom, height looked at

const args = process.argv.slice(2), flags = args.filter((a) => a.startsWith('-')), words = args.filter((a) => !a.startsWith('-'));
const module = words[0], ids = words.slice(1);
if (module && !(module in MODULES)) { console.error(`No module "${module}". Modules: ${Object.keys(MODULES).join(' ')}`); process.exit(2); }

/** The outfits that try one module: [{ label, outfit, type, id }]. */
function casesFor(name) {
  const type = MODULES[name], out = [];
  if (!type) {
    for (const id of Object.keys(MODS)) if (!ids.length || ids.includes(id)) {
      out.push({ label: `mod:${id}`, outfit: { ...BASE, mods: { [id]: true } } });
      out.push({ label: `mod:${id} missing foreL handR shinR jaw earL`, outfit: { ...BASE, mods: { [id]: { missing: ['foreL', 'handR', 'shinR', 'jaw', 'earL'] } } } });
    }
    return out;
  }
  // hats.js and hats-wild.js fill one picker but are checked apart
  const own = name === 'hats' ? CLASSIC : name === 'wild' ? WILD : WARDROBE[type].items;
  for (const id of Object.keys(own)) if (!ids.length || ids.includes(id)) {
    out.push({ label: `${type}:${id}`, outfit: { ...BASE, [type]: id }, type, id });
    if (type === 'hat') for (const h of [...Object.keys(WARDROBE.hair.items).filter((k) => k !== BASE.hair), null]) out.push({ label: `${type}:${id} + hair:${h ?? 'none'}`, outfit: { ...BASE, hat: id, hair: h }, type, id });
    if (type === 'hair') out.push({ label: `${type}:${id}, no hat`, outfit: { ...BASE, hair: id, hat: null }, type, id });
  }
  return out;
}
const triangles = (parts) => Math.round(parts.reduce((n, p) => n + (p.geo ? p.geo.idx.length / 3 : 60), 0));

// --- checks -------------------------------------------------------------------------------------
function check(c) {
  const parts = partsFor(c.outfit), gear = gearFor(c.outfit), girth = BUILDS[c.outfit.build].girth, notes = [];
  // 1. every solid
  let bad = 0;
  parts.forEach((p, i) => {
    if (p.wrap) return;
    try {
      const g = new M.Manifold(new M.Mesh({ numProp: 3, vertProperties: new Float32Array(p.geo.pos), triVerts: new Uint32Array(p.geo.idx) }));
      if (g.status() !== 'NoError' || !(g.volume() > 0)) throw new Error(`${g.status()}, volume ${g.volume()}`);
      g.delete();
    } catch (e) { bad++; notes.push(`part ${i} (${p.bone}, ${p.color}): ${e.message}`); }
  });
  // 2. every pose prints as one piece
  const rig = new Rig(); rig.gear = gear; rig.girth = girth;
  let printed = 0; const poses = Object.entries(POSES);
  if (!bad) for (const [k, p] of poses) {
    rig.set(p.pose); unclip(rig);
    if (BONES.some((b) => !rig.bones[b].quaternion.toArray().every(Number.isFinite))) { printed++; continue; }
    rig.bones.hips.position.y -= lowest(rig, parts); rig.group.updateMatrixWorld(true);
    const r = buildStl(M, bakeParts(rig, parts), { mm: 8, mount: 'none' });
    if (r.solid && r.pieces === 1) printed++; else notes.push(`${k}: ${r.solid ? r.pieces + ' pieces' : 'not watertight'}`);
  }
  // 3. clipping
  const totals = { poke: 0, expose: 0, sink: 0 }, yanks = { poke: 0, expose: 0, sink: 0 }, report = [], lines = [];
  if (!bad) {
    measure({ label: '', parts, gear, girth }, totals, report);
    for (const [, line] of report.sort((a, b) => b[0] - a[0])) {
      const [, pose, kind] = line.split(' ');
      if (pose.startsWith('yank') && !flags.includes('--yank')) { totals[kind]--; yanks[kind]++; } else lines.push(line.trim());
    }
  }
  const clipped = totals.poke + totals.expose + totals.sink, yanked = yanks.poke + yanks.expose + yanks.sink;
  const ok = !bad && printed === poses.length && !clipped;
  const own = c.type ? triangles(parts.filter((p) => p.type === c.type)) : triangles(parts.filter((p) => p.type === 'mod'));
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.label.padEnd(26)} item ${String(own).padStart(5)} tris, figure ${triangles(parts)} | solids ${bad ? bad + ' bad' : 'ok'} | export ${printed}/${poses.length} | clip ${totals.poke} poke ${totals.expose} expose ${totals.sink} sink${yanked ? ` (+${yanked} in yanks)` : ''}`);
  for (const n of [...notes, ...(flags.includes('-v') ? lines : lines.slice(0, 6))]) console.log('        ' + n);
  if (!flags.includes('-v') && lines.length > 6) console.log(`        ... ${lines.length - 6} more clipping lines, -v shows them`);
  return ok;
}

// --- page ---------------------------------------------------------------------------------------
/** Runs in the browser: one row of pictures per outfit. */
function show({ THREE, toCreasedNormals, toBuffer, colorOf, Rig, unclip, bakeParts, lowest, POSES, look }, { title, cases, frame }) {
  const q = new URLSearchParams(location.search), poseId = q.get('pose') ?? 'ease', only = q.get('id');
  const colors = { skin: 's3', hair: 'h2', hat: 'olive', top: 'olive', bottom: 'stone', shoes: 'brick', extra: 'mustard' }, CREASE = (40 * Math.PI) / 180;
  const add = (tag, text, css, to = document.body) => { const e = document.createElement(tag); e.textContent = text; e.style.cssText = css; to.append(e); return e; };
  add('h1', `${title}: ${cases.length} outfits, pose "${poseId}"`, 'grid-column:1/-1;font-size:22px;margin:4px 0');
  let renderer;
  function shot(parts, gear, { look: paint = 'color', yaw = 0.45, zoom = 1, y0 = 46, W = 300, H = 380, real = false }) {
    renderer ??= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(2); renderer.setSize(W, H); renderer.shadowMap.enabled = true;
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#3e6b6a');
    scene.add(new THREE.HemisphereLight('#f4fbff', '#6d8f86', 2));
    const sun = new THREE.DirectionalLight('#fff1dc', 2.9); sun.position.set(70, 130, 90); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.35; sun.shadow.bias = -0.0005;
    Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 110, bottom: -40, near: 10, far: 400 }); scene.add(sun);
    const rim = new THREE.DirectionalLight('#cfe9ff', 1.1); rim.position.set(-90, 60, -80); scene.add(rim);
    if (!real) { const floor = new THREE.Mesh(new THREE.CylinderGeometry(34, 35, 3, 48), new THREE.MeshStandardMaterial({ color: '#c9ccc6' })); floor.position.y = -1.5; floor.receiveShadow = true; scene.add(floor); }
    const rig = new Rig(); rig.gear = gear; rig.set((POSES[poseId] ?? POSES.ease).pose); unclip(rig); rig.bones.hips.position.y -= lowest(rig, parts); rig.group.updateMatrixWorld(true);
    bakeParts(rig, parts).forEach((g, i) => {
      const b = toCreasedNormals(toBuffer(g), CREASE), c = paint === 'primer' ? '#b9bcb6' : colorOf(parts[i].color, colors);
      const m = new THREE.Mesh(b, new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 })); m.castShadow = m.receiveShadow = true; scene.add(m);
    });
    let cam;
    if (real) { const half = H / 2 / ((8 / 88) * (96 / 25.4)); cam = new THREE.OrthographicCamera((-half * W) / H, (half * W) / H, half, -half, 10, 2000); cam.position.set(Math.sin(yaw) * 400, 48 + 40, Math.cos(yaw) * 400); cam.lookAt(0, 48, 0); } // 88 units to the eyes is 8 mm
    else { const d = 330 / zoom; cam = new THREE.PerspectiveCamera(20, W / H, 10, 2000); cam.position.set(Math.sin(yaw) * d, y0 + d * 0.13, Math.cos(yaw) * d); cam.lookAt(0, y0, 0); }
    renderer.render(scene, cam);
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; c.style.cssText = `width:${W}px;height:${H}px`; c.getContext('2d').drawImage(renderer.domElement, 0, 0);
    return c;
  }
  for (const c of cases) {
    if (only && c.id !== only) continue;
    const parts = look.partsFor(c.outfit), gear = look.gearFor(c.outfit), tris = Math.round(parts.reduce((n, p) => n + (p.geo ? p.geo.idx.length / 3 : 60), 0));
    add('h2', `${c.label}  (figure ${tris} triangles)`, 'grid-column:1/-1;font-size:18px;margin:10px 0 2px');
    const [zoom, y0] = frame;
    document.body.append(shot(parts, gear, { zoom, y0 }), shot(parts, gear, { look: 'primer', yaw: 0.85, zoom, y0 }), shot(parts, gear, { look: 'primer', yaw: Math.PI + 0.5, zoom, y0 }), shot(parts, gear, { zoom: 1, y0: 46 }));
    const real = add('div', '', 'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:#3e6b6a;font-size:12px;width:120px');
    real.append(shot(parts, gear, { real: true, W: 40, H: 44 }), shot(parts, gear, { real: true, W: 40, H: 44, look: 'primer', yaw: 2.4 }));
    add('span', 'true size', '', real);
  }
}
async function page(name) {
  const { build } = await import('esbuild');
  const cases = casesFor(name).map(({ label, outfit, id }) => ({ label, outfit, id }));
  const entry = `import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toBuffer } from './src/geo.js';
import { colorOf } from './src/figure.js';
import { Rig, unclip } from './src/rig.js';
import { bakeParts, lowest } from './src/solid.js';
import { POSES } from './src/poses.js';
import * as look from './src/look/index.js';
(${show.toString()})({ THREE, toCreasedNormals, toBuffer, colorOf, Rig, unclip, bakeParts, lowest, POSES, look }, ${JSON.stringify({ title: `src/look/${name}.js`, cases, frame: FRAME[name] })});`;
  const o = await build({ stdin: { contents: entry, resolveDir: '.' }, bundle: true, format: 'iife', write: false, logLevel: 'error' });
  const html = `<!DOCTYPE html><meta charset=utf-8><title>look: ${name}</title><style>body{margin:0;padding:12px;background:#23393b;color:#fff;display:grid;grid-template-columns:repeat(4,300px) 120px;gap:4px;font:600 16px 'Arial Narrow',sans-serif;width:max-content}canvas{display:block}</style><body><script>${o.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`;
  for (const file of [`test/look-${name}.html`, `test/style-look-${name}.html`]) writeFileSync(file, html);
  console.log(`page: http://127.0.0.1:4174/look-${name}   (or /style-look-${name} on a server started before the route was added)`);
}

// --- run ----------------------------------------------------------------------------------------
const todo = module ? [module] : Object.keys(MODULES);
if (flags.includes('--page')) { for (const name of todo) await page(name); process.exit(0); }
let failed = 0, count = 0;
for (const name of todo) {
  const list = casesFor(name);
  if (!list.length) console.log(`${name}: nothing to check${ids.length ? ` called ${ids.join(', ')}` : ''}`);
  for (const c of list) { count++; if (!check(c)) failed++; }
}
console.log(failed ? `${failed} of ${count} outfits FAILED` : `all ${count} outfits pass`);
process.exit(failed ? 1 : 0);
