// Mini Muster with the skinned body (what opens by default): one continuous mesh on a skeleton, posed by dragging hands, feet,
// head and hips, in the clothes of costumes.js and with the props of props.js. The classic app (src/classic.js) is untouched and runs with ?classic=1.
import manifold from 'manifold-3d';
import wasm from 'manifold-3d/manifold.wasm';
import * as THREE from 'three';
import { buildStl, EYE_H } from '../solid.js';
import { solidify } from '../skin/mesh.js';
import { Body, GLOW, LBS, LOOK, LOOK_KEY, LOOKS } from './body.js';
import { GARMENTS, SLOTS, tidy } from './costumes.js';
import { control } from './control.js';
import { BONES_OF, grab, handleAt, HANDLES, noHandle, turnPart } from './drag.js';
import { EYE_WEAR, randomEyes } from './eyes.js';
import { handColour, PROP_COLOURS } from './colours.js';
import { LEVELS, LIMB_WEAR, LIMBS, limbsOf, mirrored, withLimb } from './limbs.js';
import { MODES } from './modes.js';
import { copyPose, likePose, mirror, Poser, samePose } from './pose.js';
import { fitting, HANDS, heldAs, holdAll, PROPS, tidyHold, unwebbed, WEB } from './props.js';
import { baked, land, library, libraryLater } from './retarget.js';
import { FIRST, FLOOR, Painter, STYLES } from './shaders.js';
import { play, sound } from '../sound.js';
import { sameShape, SHAPE, tidyShape } from './shape.js';
import { drive, recipes } from './recipes.js';
import { varied, wayOf } from './vary.js';
import css from './app.css';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const press = (b, on) => (b.setAttribute('aria-pressed', on), b);
const icon = (paths) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
/** A button with a picture (bake-pictures.mjs) and a name under it. `key`: which picture; without one it shows an empty spot. */
const PICTURES = typeof BAKED_PICTURES !== 'undefined' ? BAKED_PICTURES : {};
const picture = (key) => (PICTURES[key] ? el('img', { src: `data:image/png;base64,${PICTURES[key]}`, alt: '', draggable: false }) : el('i', { className: 'nil' }));
const tile = (label, key) => el('button', { className: 'pick' }, picture(key), el('span', { textContent: label }));

// --- the body ------------------------------------------------------------------------------------------------------
const body = new Body(), poser = new Poser(body), mesh = body.makeMesh(), plain = body.base;
const own = typeof BAKED_POSES !== 'undefined' && !LBS ? baked(body, BAKED_POSES[LOOK]) : library(poser), STAND = own.stand;      // see build.mjs
let lib = own;      // the poses of the body in the proportions it has now: see refit
// each body keeps its own pose (the hip height differs)
const keyOf = (look) => 'mini-muster-skin-2-' + look, KEY = keyOf(LOOK), FROM_KEY = 'mini-muster-skin-from';      // FROM_KEY: the body a figure comes from, see handOver
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
/** Notes about storage: each is said once, and stays on the stage until it is closed. */
const told = el('div', { id: 'told', role: 'status' }), tellings = new Set();
function tell(text) {
  if (tellings.has(text)) return; tellings.add(text);
  const x = el('button', { ariaLabel: 'Close', title: 'Close', innerHTML: icon('<path d="m6 6 12 12M18 6 6 18"/>') }), n = el('p', {}, text, x); x.onclick = () => n.remove(); told.append(n); return n;
}
const stuck = new Set();      // keys with damaged text that there was no room to move: nothing is written there
/** As read, for what someone made. Text that cannot be read, or that `ok` turns down, is first moved to a key of its own (`-damaged`), so that nothing is ever written over it. */
function recall(k, sorry, ok = () => true) {
  let text = null; try { text = localStorage.getItem(k); } catch { /* turned off */ }
  if (text === null) return null; try { const v = JSON.parse(text); if (v === null || ok(v)) return v; } catch { /* damaged */ }
  let to = `${k}-damaged`; for (let i = 2; localStorage.getItem(to) !== null; i++) to = `${k}-damaged-${i}`;
  const copy = () => localStorage.setItem(to, text), clear = () => localStorage.removeItem(k); stuck.delete(k);
  try { copy(); clear(); } catch { clear(); try { copy(); } catch { localStorage.setItem(k, text); stuck.add(k); } }      // there may be no room for it twice
  tell(`${sorry} The damaged data is still kept in this browser.`); return null;
}
const unwritten = new Map(); let full;      // what the browser refused to keep: tried again with every later change
function write(k, v) {
  unwritten.set(k, JSON.stringify(v));
  for (const [k, text] of unwritten) if (!stuck.has(k)) try { localStorage.setItem(k, text); unwritten.delete(k); } catch { /* full, or turned off */ }
  if (unwritten.size) full ??= tell("This browser can't keep your changes: its storage is full or turned off. They will be gone when you close this page."); if (full) full.hidden = !unwritten.size;
}
/** Before the page starts again: write all of these ({ key: value }) and whatever is still waiting, or if the browser refuses none of it. */
function writeAll(entries) {
  const all = new Map([...unwritten, ...Object.entries(entries).map(([k, v]) => [k, JSON.stringify(v)])]), keys = [...all.keys()], clear = () => { for (const k of keys) localStorage.removeItem(k); }; let was = null;
  try { if (keys.some((k) => stuck.has(k))) return false; was = keys.map((k) => [k, localStorage.getItem(k)]); clear(); for (const x of all) localStorage.setItem(...x); unwritten.clear(); return true; } catch { /* full, or turned off */ }
  if (was) try { clear(); for (const [k, text] of was) if (text !== null) localStorage.setItem(k, text); } catch { /* it had room for this before */ } return false;
}
/** Can the figure take this pose? It may come from anywhere, so all of it is looked at. */
const valid = (p) => Array.isArray(p?.root) && p.root.length === 3 && p.root.every((v) => Number.isFinite(v) && Math.abs(v) < 1000) && ['l', 'r'].every((s) => typeof (p.hands?.[s] ?? '') === 'string')
  && body.names.every((n) => { const q = p.q?.[n]; return Array.isArray(q) && q.length === 4 && q.every(Number.isFinite) && Math.abs(Math.hypot(...q) - 1) < 0.1; });
const PART = "Part of the figure you were making couldn't be read.", saved = recall(KEY, PART, (s) => valid(s.pose));
const named = (s) => (typeof s?.name === 'string' && s.name) || 'Figure'; let pose = valid(saved?.pose) ? saved.pose : copyPose(STAND), name = named(saved);
body.set(pose);
if (saved?.shape) refit(saved.shape);
// clothes: &wear=tshirt,shorts in the address, else the last choice; nothing to start with
const WEAR_KEY = 'mini-muster-skin-wear', asked = new URLSearchParams(location.search).get('wear');
{ const last = recall(WEAR_KEY, PART); body.wear(asked === null ? last : asked.split(',')); } if (body.base !== plain) { rebuilt(); if (!valid(saved?.pose)) body.set(pose = copyPose(lib.stand)); }
body.set(pose = standing(pose));
// a whole outfit (the hazmat suit) takes the place of all other clothes; what was worn before comes back when it is taken off
const UNDER_KEY = 'mini-muster-skin-wear-under', outfitOn = () => body.wearing.some((x) => GARMENTS[x].slot === 'outfit');
let under = tidy([recall(UNDER_KEY, PART) ?? []].flat());
// props and how they are held: &props=mug:rim,stick in the address (left hand, right hand; either may be empty), else the last choice
const PROPS_KEY = 'mini-muster-skin-props', askedProps = new URLSearchParams(location.search).get('props')?.split(',');
const lastProps = recall(PROPS_KEY, PART); let holding = tidyHold(askedProps ? { l: askedProps[0], r: askedProps[1] } : lastProps);

/** Other proportions for the body, and everything that was worked out on the old one. The poses are worked out as they are needed. */
function refit(shape) {
  body.reshape(shape); rebuilt();
}
/** The body has other bones than before: by its proportions, or by a costume with a build of its own (`frame` in modes.js). */
function rebuilt() { poser.measure(); lib = Object.keys(body.shape).length || body.base !== plain ? libraryLater(new Poser(new Body(body.shape, body.wearing))) : own; }

// --- scene (the same bench and turntable as the classic app) ------------------------------------------------------
const canvas = $('view');
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch (e) { $('nogl').hidden = false; $('stage').inert = $('panel').inert = true; throw e; }      // without 3D graphics there is only the message
canvas.addEventListener('webglcontextrestored', () => { redraw = true; });      // the browser may take the graphics away for a while
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;      // shadows only change when the figure does: see tick
const scene = new THREE.Scene(); scene.background = new THREE.Color('#3e6b6a'); scene.fog = new THREE.Fog('#3e6b6a', 330, 620);
scene.add(new THREE.HemisphereLight('#f4fbff', '#6d8f86', 2.0));
const sun = new THREE.DirectionalLight('#fff1dc', 2.5); sun.position.set(70, 150, 110); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 115, bottom: -75, near: 20, far: 420 }); scene.add(sun);
const rim = new THREE.DirectionalLight('#cfe9ff', 1.1); rim.position.set(-90, 60, -80); scene.add(rim);
const bench = new THREE.Group(); let painter;      // painter: draws all this in the look that is chosen (shaders.js)
{
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(40, 41, 3, 48), new THREE.MeshStandardMaterial({ color: '#c9ccc6', flatShading: true, roughness: 0.9 }));
  disc.position.y = -1.5; disc.receiveShadow = true;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(33, 33, 3, 48), new THREE.MeshStandardMaterial({ color: '#23393b', roughness: 1 })); foot.position.y = -4;
  const mat = new THREE.Group(); mat.position.y = FLOOR;
  const fine = new THREE.GridHelper(1200, 120, '#fff', '#fff'), bold = new THREE.GridHelper(1200, 24, '#fff', '#fff'); bold.position.y = 0.05;
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.ShadowMaterial({ color: '#0c2526', opacity: 0.34 }));
  shade.rotation.x = -Math.PI / 2; shade.position.y = 0.1; shade.receiveShadow = true; mat.add(fine, bold, shade);
  bench.add(disc, foot, mat); scene.add(bench); painter = new Painter(renderer, scene, { bench, disc, foot, shade, fine, bold }); for (const m of [disc, foot]) painter.paint(m, { figure: false });
}
// The props, each in its own colour. Like the body they catch up with the bones just before every drawing; they come before it in
// the scene, so that `stale` still says whether anything moved.
const propMesh = Object.fromEntries(Object.keys(HANDS).map((s) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.7, flatShading: true, vertexColors: true })); m.hand = s; m.castShadow = m.receiveShadow = true; m.visible = false; return [s, m]; }));
// The webbing between hand and prop (web.js) is part of the hand: it has its colour and lights up with it.
const webMesh = Object.fromEntries(Object.keys(HANDS).map((s) => {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.7, flatShading: true }), bone = body.names.indexOf('hand_' + s), m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.hand = s; m.castShadow = m.receiveShadow = true; m.visible = false;
  mat.onBeforeCompile = (sh) => { sh.uniforms.lit = { get value() { return GLOW.value[bone]; } }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float lit;').replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.72, 0.26), clamp(lit, 0.0, 1.0) * 0.55);'); };
  return [s, m];
}));
function drawWeb(s, web) {
  const m = webMesh[s]; m.visible = !!web; if (!web) return; const own = handColour(body.worn), at = m.geometry.attributes.position; if (own) m.material.color.set(own); else m.material.color.fromArray(body.paint.col, body.data.hand[s].fingers[1][1][0] * 3);
  if (at?.array.length === web.pos.length && m.geometry.index.count === web.idx.length) { at.array.set(web.pos); m.geometry.index.array.set(web.idx); at.needsUpdate = m.geometry.index.needsUpdate = true; m.geometry.computeBoundingSphere(); m.geometry.boundingBox = null; return; }
  m.geometry.dispose(); m.geometry = new THREE.BufferGeometry(); m.geometry.setAttribute('position', new THREE.BufferAttribute(web.pos.slice(), 3)); m.geometry.setIndex(new THREE.BufferAttribute(web.idx.slice(), 1));      // flat facets: no normals needed
}
const props = new THREE.Group(); props.add(...Object.values(propMesh), ...Object.values(webMesh)); let propsStale = true;
props.updateMatrixWorld = (force) => { if (body.stale || propsStale) drawProps(); THREE.Group.prototype.updateMatrixWorld.call(props, force); };
const moving = () => posing() || !!body.quick;      // then every frame counts: new webbing waits until it is over
function drawProps() {
  const now = holdAll(body, holding, moving()); propsStale = false; body.stale = true;      // the hands are drawn round the props
  for (const s in HANDS) {
    const m = propMesh[s], solids = now[s].filter((x) => x.part !== WEB); m.visible = solids.length > 0; drawWeb(s, now[s].find((x) => x.part === WEB));
    if (!m.visible) continue; const c = PROP_COLOURS[heldAs(holding[s]).id], tint = [];
    const pos = [], idx = []; for (const x of solids) { const o = pos.length / 3; pos.push(...x.pos); for (const i of x.idx) idx.push(i + o); }
    const { position: at, normal } = m.geometry.attributes, parts = solids.map((x) => x.part).join();
    if (m.prop === holding[s] && m.parts === parts && at.array.length === pos.length && m.geometry.index.count === idx.length) {      // the same prop, moved
      at.array.set(pos); m.geometry.index.array.set(idx); at.needsUpdate = m.geometry.index.needsUpdate = normal.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); m.geometry.boundingBox = null; continue;
    }
    m.prop = holding[s]; m.parts = parts; for (const x of solids) { const rgb = new THREE.Color(Array.isArray(c) ? c[x.part] : c).toArray(); for (let i = 0; i < x.pos.length; i += 3) tint.push(...rgb); }
    m.geometry.dispose(); m.geometry = new THREE.BufferGeometry(); m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); m.geometry.setIndex(idx); m.geometry.computeVertexNormals();
  }
  if (moving()) return;      // no notes coming and going while something moves
  const note = Object.keys(HANDS).filter((s) => body.crowded[s]).map((s) => { const { prop, id } = heldAs(holding[s]); return `The ${prop.label.toLowerCase()} in the ${HANDS[s].toLowerCase()} hand runs into the body or the floor. ${fitting(body, s, id).length ? 'Try another grip' : 'Try another pose'}.`; }).join(' ');
  if (propNote.textContent !== note) propNote.textContent = note; propNote.hidden = !note;
}
painter.paint(mesh, { lit: 'vGlow' }); for (const s in HANDS) { painter.paint(propMesh[s]); painter.paint(webMesh[s], { lit: 'lit' }); }
const propNote = el('p', { id: 'propNote', role: 'status', hidden: true });
scene.add(body.group, props, mesh);
const camera = new THREE.PerspectiveCamera(26, 1, 10, 1500);
const FRONT = { yaw: 0.28, pitch: 0.1 }, view = { ...FRONT, dist: 285, x: 0, y: 46, z: 0 }, goal = { ...view };      // x, y, z: the point it looks at. The view follows the goal
let size = [1, 1], redraw = true;      // redraw: something besides the figure or the view has changed
function resize() {
  const { clientWidth: w, clientHeight: h } = canvas.parentElement; if (!w || !h || (w === size[0] && h === size[1])) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); size = [w, h]; redraw = true;
}
new ResizeObserver(() => { resize(); follow(); }).observe(canvas.parentElement); resize();

// Handle dots: drawn over the finished picture so they can always be found.
const over3d = new THREE.Scene();
const dotMat = (c) => new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true });
const dots = {};
for (const h in HANDLES) {
  const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CircleGeometry(1, 24), dotMat('#1e2a2f')), b = new THREE.Mesh(new THREE.CircleGeometry(0.66, 24), dotMat(HANDLES[h].small ? '#e3b23c' : '#ffffff'));
  a.renderOrder = 10; b.renderOrder = 11; g.add(a, b); over3d.add(g); dots[h] = { g, a, b, show: 0 };
}
// The ring round the selected body part, and the grip on it that turns the part (placeRing).
const ring = { g: new THREE.Group(), arc: new THREE.Mesh(new THREE.TorusGeometry(1, 0.022, 6, 64), dotMat('#e3b23c')), grip: new THREE.Group(), at: V(), angle: 0, aside: 0, shift: V(), near: false, hover: false };
{
  const a = new THREE.Mesh(new THREE.CircleGeometry(1, 28), dotMat('#e3b23c')), b = new THREE.Mesh(new THREE.CircleGeometry(0.5, 28), dotMat('#ffffff'));
  ring.arc.renderOrder = 12; a.renderOrder = 13; b.renderOrder = 14; ring.grip.add(a, b); ring.g.add(ring.arc, ring.grip); ring.g.visible = false; over3d.add(ring.g);
}
const LENS = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), perPixel = () => (2 * LENS) / size[1];      // world units per pixel, one unit away

// --- picking --------------------------------------------------------------------------------------------------------
// A stand-in mesh with the CPU-skinned positions, for rays (three's own SkinnedMesh ray test is slow at this size).
const proxyGeo = new THREE.BufferGeometry(); proxyGeo.setIndex(new THREE.BufferAttribute(body.worn.idx, 1));
const proxy = new THREE.Mesh(proxyGeo); let proxyPose = null, proxyAt = null;
function hitBody(ray) {
  const P = !body.stale ? body.shown : proxyPose === pose ? proxyAt : body.figure();      // what is on screen, unless the figure has moved since
  if (P !== proxyAt) { proxyGeo.setAttribute('position', new THREE.BufferAttribute(P, 3)); proxyGeo.computeBoundingSphere(); proxyGeo.computeBoundingBox(); proxyAt = P; } proxyPose = pose;
  return ray.intersectObject(proxy, false)[0];
}
const HANDLE_OF_BONE = { head: 'head', neck_01: 'head', spine_03: 'head', spine_02: 'head', spine_01: 'hips', pelvis: 'hips' };
for (const s of 'lr') Object.assign(HANDLE_OF_BONE, { ['clavicle_' + s]: 'hand_' + s, ['upperarm_' + s]: 'hand_' + s, ['lowerarm_' + s]: 'hand_' + s, ['hand_' + s]: 'hand_' + s, ['thigh_' + s]: 'foot_' + s, ['calf_' + s]: 'foot_' + s, ['foot_' + s]: 'foot_' + s });
const xy = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
const toScreen = (p) => { const v = p.clone().project(camera); return [((v.x + 1) / 2) * size[0], ((1 - v.y) / 2) * size[1]]; };
const rayAt = ([x, y]) => { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((x / size[0]) * 2 - 1, 1 - (y / size[1]) * 2), camera); return r; };
const propHit = (ray) => ray.intersectObjects(props.children.filter((m) => m.visible), false)[0];
/** What is under the pointer: a handle dot, else the body part (as {handle, bone, point}). */
function pick(at, touch) {
  const reach = touch ? 28 : 18; let best = null, score = Infinity;
  for (const h in HANDLES) { if (noHandle(body, h)) continue; const [x, y] = toScreen(handleAt(poser, h)), d = Math.hypot(x - at[0], y - at[1]) + (HANDLES[h].small ? 4 : 0); if (d < reach && d < score) { score = d; best = h; } }
  const ray = rayAt(at), skin = hitBody(ray), prop = propHit(ray), held = prop && !(skin?.distance < prop.distance);
  const hit = held ? prop : skin, bone = held ? 'hand_' + prop.object.hand : hit ? body.names[body.worn.main[hit.face.a]] : null;      // a prop is part of its hand
  if (best) return { handle: best, bone, point: handleAt(poser, best) };
  if (hit) return { handle: HANDLE_OF_BONE[bone], bone, point: hit.point };
  return null;
}

// --- the camera: the wheel and two fingers zoom in on what they are on, and Front view brings back the whole figure. Until the user moves it, it goes along
// by itself when the figure would not be well in view any more (follow); from then on it is theirs, until they press Front view. Dragging the figure never moves it ------------
const NEAR = 45, GAP = 10;      // NEAR: the closest it comes, so that a hand fills the stage;  GAP: how far the figure stays from the buttons, in pixels
const SMALL = 1.25, NOTES = 0.3;      // SMALL: from so many times as far as it has to be, the figure is too small;  NOTES: how much of the height between the buttons is kept free for notes: a long one covers the feet, or the figure would be tiny on a phone
let steered = false;      // the user has moved the camera since the last front view
/** Which way is right, up and towards the viewer. */
const axes = ({ yaw, pitch }) => { const right = V(Math.cos(yaw), 0, -Math.sin(yaw)), back = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); return [right, V().crossVectors(back, right), back]; };
/** All that is drawn of the figure, clothes and props included: lists of x, y, z. */
function drawnPoints() {
  if (body.stale || propsStale) { scene.updateMatrixWorld(); redraw = true; }
  return [mesh, ...props.children].filter((m) => m.visible).map((m) => m.geometry.attributes.position.array);
}
/** Where these are on the stage, as far as they are there: [left, top, right, bottom]. */
const boxes = (...ids) => { const o = canvas.getBoundingClientRect(); return ids.map((id) => $(id).getBoundingClientRect()).filter((b) => b.width && b.left < o.right).map((b) => [b.left - o.left, b.top - o.top, b.right - o.left, b.bottom - o.top]); };
let front = {}, around = { top: [], bottom: [], notes: [] };      // what frontView found last; and what is over the stage: the buttons, and the tip and notes above those at the bottom
/** The view from the front with the whole figure clear of the buttons and notes: the usual one, or if that will not do, the one nearest to it. `lo`, `hi`: how far the figure reaches;  `off`: what it is clear of. */
function frontView() {
  const old = body.stale || propsStale, all = drawnPoints(), [w, h] = size;      // drawn first: that is when a note about a prop comes or goes
  around = { top: boxes('named', 'files', 'tools'), bottom: boxes('actions', 'export'), notes: boxes('told', 'propNote', 'hint') };
  const of = [pose, body.worn, holding, tall(), w, h, JSON.stringify(around)]; if (!old && front.of?.every((x, i) => x === of[i])) return front;
  const [right, up, back] = axes(FRONT), k = tall(), usual = V(0, 46 * k, 0), dist = 285 * k, low = Math.min(h, ...around.bottom.map((b) => b[1])), high = Math.max(0, ...around.top.map((b) => b[3]));
  const notes = around.notes.map(([l, t, r, b]) => [l, Math.max(t, low - NOTES * (low - high)), r, b]), off = [...around.top, ...around.bottom, ...notes];
  const most = (v) => { let m = -Infinity; for (const p of all) for (let i = 0; i < p.length; i += 3) m = Math.max(m, p[i] * v.x + p[i + 1] * v.y + p[i + 2] * v.z); return m; };
  // free areas: under each group of buttons at the top or beside it, and above those at the bottom
  let free = [[GAP, GAP, w - GAP, Math.min(low, ...notes.map((b) => b[1])) - GAP]];
  for (const [l, , r, b] of around.top) free = free.flatMap(([x0, y0, x1, y1]) => [[x0, Math.max(y0, b + GAP), x1, y1], l + r < w ? [Math.max(x0, r + GAP), y0, x1, y1] : [x0, y0, Math.min(x1, l - GAP), y1]]);
  // Seen from a distance `far`, the figure is between two edges of an area if the camera is between two places, which move apart in proportion to `far`
  const between = (axis, lo, hi) => { const a = most(axis.clone().addScaledVector(back, hi)), b = -most(axis.clone().addScaledVector(back, lo).negate()); return { far: (a - b) / (hi - lo), at: (far, x) => THREE.MathUtils.clamp(x, a - hi * far, b - lo * far) }; };
  let best = null; const [x, y, z] = [right, up, back].map((v) => usual.dot(v));
  for (const [x0, y0, x1, y1] of free) {
    if (x1 - x0 < 40 || y1 - y0 < 40) continue; const wide = LENS * camera.aspect, h1 = between(right, (x0 / w * 2 - 1) * wide, (x1 / w * 2 - 1) * wide), v1 = between(up, (1 - y1 / h * 2) * LENS, (1 - y0 / h * 2) * LENS);
    const far = Math.max(z + dist, h1.far, v1.far), dx = h1.at(far, x) - x, dy = v1.at(far, y) - y, cost = far + 3 * Math.abs(dx) + Math.abs(dy);      // rather further off than to one side
    if (!best || cost < best.cost) best = { cost, dist: far - z, to: usual.clone().addScaledVector(right, dx).addScaledVector(up, dy) };
  }
  const { x: tx, y: ty, z: tz } = best?.to ?? usual, reach = (s) => V(...[V(s), V(0, s), V(0, 0, s)].map((v) => s * most(v)));
  return (front = { of, off, view: { ...FRONT, dist: best?.dist ?? dist, x: tx, y: ty, z: tz }, lo: reach(-1), hi: reach(1) });
}
/** Go to the front view, the short way round, and at once for people who ask their system for less motion. The camera is then no longer the user's. */
function toFront() {
  const { view: to } = frontView(), t = Math.PI * 2; steered = false; Object.assign(goal, to, { yaw: Math.round(goal.yaw / t) * t + to.yaw }); if (calm.matches) { Object.assign(view, goal); redraw = true; }
}
/** The figure or the stage is another one: go along with it, but only if the camera is not the user's and the figure is not well in view as it is. */
function follow() { if (!steered && !drag && !shaping && !inView()) toFront(); }
/** Is the figure well in view: clear of everything and not much smaller than it could be? */
function inView() { const { view: to, off } = frontView(); return goal.dist < to.dist * SMALL && whole(off, GAP / 2); }
/** Where a point is on the stage from where the camera is or is going to, as [x, y], and nothing if it is behind the camera. */
function seen() {
  const [right, up, back] = axes(goal), at = V(goal.x, goal.y, goal.z).addScaledVector(back, goal.dist), s = 1 / perPixel(), [w, h] = size, p = V();
  return (point) => { p.copy(point).sub(at); const k = -s / p.dot(back); return k > 0 ? [w / 2 + p.dot(right) * k, h / 2 - p.dot(up) * k] : null; };
}
/** Is all of the figure on the stage and `gap` pixels clear of these boxes, or of all buttons and notes, from where the camera is or is going to? */
function whole(off, gap = 0) {
  if (!off) { frontView(); off = Object.values(around).flat(); }
  const all = drawnPoints(), on = seen(), [w, h] = size, p = V();
  return all.every((l) => { for (let i = 0; i < l.length; i += 3) { const at = on(p.fromArray(l, i)); if (!at) return false; const [x, y] = at; if (!(x > gap && y > gap && x < w - gap && y < h - gap) || off.some((b) => x > b[0] - gap && y > b[1] - gap && x < b[2] + gap && y < b[3] + gap)) return false; } return true; });
}
/** Would Front view do something that can be seen? */
function awayFromFront() {
  const { view: to } = frontView(), dist = Math.abs(Math.log(goal.dist / to.dist)), aside = Math.hypot(goal.x - to.x, goal.y - to.y, goal.z - to.z) / to.dist;
  if (!steered) return dist + aside > 0.01 && !inView();      // what the app itself chose will do
  return Math.abs(Math.sin((goal.yaw - to.yaw) / 2)) > 0.12 || Math.abs(goal.pitch - to.pitch) > 0.15 || dist > 0.08 || aside > 0.05 || (dist + aside > 0.01 && !whole());
}
/** What is at this place on the stage: a point of the figure, or if it is not there, one just as far off. */
function pointAt(at) {
  const ray = rayAt(at), skin = hitBody(ray), prop = propHit(ray), hit = prop && !(skin?.distance < prop.distance) ? prop : skin;
  return hit?.point ?? ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(V()), V(view.x, view.y, view.z)), V());
}
/** Look from `k` times as far, with this point of the scene at this place on the stage. */
function bring(point, at, k = 1) {
  const { view: to, lo, hi } = frontView(), far = Math.max(460, to.dist * 1.5, goal.dist), dist = THREE.MathUtils.clamp(goal.dist * k, NEAR, far), [right, up, back] = axes(goal);
  const deep = (Math.max(20, V(goal.x, goal.y, goal.z).sub(point).dot(back) + goal.dist) * dist) / goal.dist, s = perPixel() * deep;
  const aim = point.clone().addScaledVector(back, deep - dist).addScaledVector(right, (size[0] / 2 - at[0]) * s).addScaledVector(up, (at[1] - size[1] / 2) * s);
  // It keeps looking at the figure, so that it cannot get lost. Further off than the front view it comes back to the middle of it.
  const share = THREE.MathUtils.clamp((far - dist) / (far - to.dist), 0, 1), was = share < 1 ? to : goal;
  for (const a of 'xyz') { const mid = (lo[a] + hi[a]) / 2; goal[a] = THREE.MathUtils.clamp(aim[a], mid + (Math.min(lo[a], to[a], was[a]) - mid) * share, mid + (Math.max(hi[a], to[a], was[a]) - mid) * share); }
  goal.dist = dist; steered = true;
}
function orbit(dx, dy) { steered = true; goal.yaw -= dx * 0.008; goal.pitch = THREE.MathUtils.clamp(goal.pitch + dy * 0.006, -0.12, 1.45); }

// --- glow ----------------------------------------------------------------------------------------------------------
let hover = null, held = null, selected = null;
function glow() {
  GLOW.value.fill(0); redraw = true;
  const lit = held ? BONES_OF[held] : selected ? [selected] : hover ? BONES_OF[hover] : [];
  for (const b of lit) GLOW.value[body.names.indexOf(b)] = held ? 0.8 : selected ? 0.9 : 0.45;
}

// --- undo: a step is the pose, the clothes and the props together -----------------------------------------------------------------------------------------------
const past = [], future = [];
const say = (t) => { $('live').textContent = t; };
function buttons() { $('undo').disabled = !past.length; $('redo').disabled = !future.length; }
function store() { write(KEY, { pose, name, shape: body.shape }); syncFigures(); }
/** The pose each version made by Vary is a version of: the next one starts from there too, so that a pose does not wander off click by click. */
const plainOf = new WeakMap();
function show(p, plain = plainOf.get(p)) { pose = body.handed.lost ? grounded(p) : p; if (plain) plainOf.set(pose, plain); if (wayOf.has(p)) wayOf.set(pose, wayOf.get(p)); body.set(pose);      // without a leg it stands on what is left
  glow(); markPoses(); store(); }
const now = () => ({ pose, shape: body.shape, wear: body.wearing, under, props: holding });
const alike = (a, b) => samePose(a.pose, b.pose) && dressed(a) === dressed(b);
/** Do something to the figure as one step that Undo takes back. `before`: how it stood before it was dragged into the pose it has now; the camera then stays where it is. `more`: anything else to remember about how it was. */
function change(act, before = pose, more = {}) {
  const was = { ...now(), pose: before, ...more }, dragged = before !== pose; act(); if (!dragged) follow(); if (alike(was, now())) return;
  past.push(was); if (past.length > 100) past.shift(); future.length = 0; buttons();
}
function commit(p, before = pose) { change(() => show(p), before); }
function step(from, to, word) {
  if (!from.length || drag || shaping || printing) return; const s = from.pop(), was = now();
  // Shuffle leaves a saved figure and starts one of its own, so its step also remembers which figure was open
  to.push({ ...was, fig: s.fig && { name, id: openId } }); if (s.fig) { name = s.fig.name; $('name').value = name; setOpen(s.fig.id); }
  under = s.under; write(UNDER_KEY, under); setShape(s.shape); if (s.wear.join() !== was.wear.join()) wear(s.wear); hold(s.props); show(s.pose); follow(); buttons(); say(word);
}
/** Another version of the pose, as vary.js makes them. */
function vary() { if (drag || shaping) return; const to = version(plainOf.get(pose) ?? pose); change(() => show(...to)); say('Another version of the pose'); }
/** A version of `plain`, for `show`. What the hands hold is not put through the body, unless it was already. `way`: see vary.js. */
function version(plain, way) {
  const crowded = () => { holdAll(body, holding, true); return { ...body.crowded }; }; body.set(plain); const was = crowded();
  const to = varied(poser, plain, { way, clear: () => { const now = crowded(); return Object.keys(HANDS).every((s) => was[s] || !now[s]); } }); body.set(pose); propsStale = true;
  return [to, plain];
}
/** Nobody sinks through the floor or floats above it. */
function grounded(p) { return land(body, p); }
/** A pose that was kept: back on the floor if it was made when the bodies had other proportions, or else just as it is. */
function standing(p) { body.set(p); return Math.abs(body.lowest()) > 0.1 ? grounded(p) : p; }

// --- pointer ---------------------------------------------------------------------------------------------------------------
let drag = null, over = null; const posing = () => drag?.mode === 'grab' || drag?.mode === 'turn', pointers = new Map();      // over: where the mouse is, looked at once a frame
/** Two fingers: what is between them stays there, so they move the view as well as zoom it. */
const fingers = () => { const [a, b] = [...pointers.values()]; return { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], gap: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])) }; };
const pinch = () => { const { at, gap } = fingers(); return { mode: 'pinch', gap, point: pointAt(at) }; };
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId); const at = xy(e); over = null; pointers.set(e.pointerId, at);
  if (pointers.size > 1) { cancelDrag(); drag = pinch(); return; }
  const touch = e.pointerType !== 'mouse';
  if (e.button !== 2 && onGrip(at, touch)) { drag = startTurn(at); canvas.style.cursor = 'grabbing'; redraw = true; return; }
  const p = e.button === 2 || printing ? null : pick(at, touch);
  drag = p ? { mode: 'press', ...p, start: at, touch } : { mode: 'orbit', start: at, last: at };
  if (p) { held = p.handle; glow(); canvas.style.cursor = 'grabbing'; }
});
canvas.addEventListener('pointermove', (e) => {
  const at = xy(e);
  if (!pointers.has(e.pointerId)) { if (e.pointerType === 'mouse' && !printing) over = at; return; }
  const was = pointers.get(e.pointerId); pointers.set(e.pointerId, at);
  if (!drag) return;
  if (drag.mode === 'pinch') { const { at: mid, gap } = fingers(); bring(drag.point, mid, drag.gap / gap); drag.gap = gap; return; }
  if (drag.mode === 'orbit') { if (drag.start && Math.hypot(at[0] - drag.start[0], at[1] - drag.start[1]) < 4) return; drag.start = null; orbit(at[0] - was[0], at[1] - was[1]); return; }      // so far it may be a click
  if (drag.mode === 'press') {
    if (Math.hypot(at[0] - drag.start[0], at[1] - drag.start[1]) < 5) return;
    if (!drag.handle) { drag = { mode: 'orbit' }; return; }
    const to = camera.getWorldDirection(V()).negate();
    drag.mode = 'grab'; drag.before = copyPose(pose); drag.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(to, drag.point);
    drag.from = rayAt(drag.start).ray.intersectPlane(drag.plane, V()); drag.move = grab(poser, drag.handle, to);
    if (selected) select(null);
  }
  if (drag.mode === 'grab') {
    const p = rayAt(at).ray.intersectPlane(drag.plane, V());
    if (p && drag.from) { drag.move(p.sub(drag.from)); posed(); }
  }
  if (drag.mode === 'turn') { ring.angle = drag.first + drag.turn(drag.angle(at)); posed(); }
});
/** Take over the pose the bones are in now, while something is dragged. */
function posed() { const low = body.lowest(); if (low < 0) { body.bones.pelvis.position.y -= low; body.update(); } pose = body.get(); proxyPose = null; }
function release(e, cancelled) {
  if (!pointers.delete(e.pointerId)) return;
  if (pointers.size || !drag) { if (drag?.mode === 'pinch') drag = pointers.size > 1 ? pinch() : { mode: 'orbit' }; return; }
  const d = drag; drag = null; held = null; canvas.style.cursor = '';
  if (d.mode === 'grab') { if (cancelled) show(d.before); else { commit(grounded(pose), d.before); hinted(); say(`${HANDLES[d.handle].label} moved`); } }
  else if (d.mode === 'turn') { if (cancelled) { ring.angle = d.first; show(d.before); } else { commit(grounded(pose), d.before); say(`${nice(selected)} turned`); } }
  else if (d.mode === 'press' && !cancelled && onNose(d.start)) honk();
  else if (d.mode === 'press') { select(selected !== d.bone ? d.bone : null); if (selected) say(`${nice(selected)} selected`); }
  else if (d.mode === 'orbit' && Math.hypot(...(d.start ?? [0, 0]).map((v, i) => v - xy(e)[i])) < 4) select(null);
  glow();
}
canvas.addEventListener('pointerup', (e) => release(e, false));
canvas.addEventListener('pointercancel', (e) => release(e, true));
function point() {
  const grip = onGrip(over, false), h = grip ? null : pick(over, false)?.handle ?? null; over = null; if (grip !== ring.hover) { ring.hover = grip; redraw = true; }
  if (h !== hover) { hover = h; glow(); } canvas.style.cursor = h || grip ? 'grab' : '';
}
canvas.addEventListener('pointerleave', () => { over = null; if (!drag && ring.hover) { ring.hover = false; redraw = true; } if (!drag && hover) { hover = null; glow(); } });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); const at = xy(e); bring(pointAt(at), at, Math.exp(e.ctrlKey ? THREE.MathUtils.clamp(e.deltaY, -20, 20) * 0.01 : e.deltaY * 0.001)); }, { passive: false });      // ctrlKey: two fingers on a touchpad, in small steps
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
function cancelDrag() { if (drag?.mode === 'turn') ring.angle = drag.first; if (posing()) show(drag.before); drag = null; held = null; glow(); }

// --- turning: click a body part, then drag the grip on the ring round it (as in the classic app) ---------------------------------
const NAMES = { pelvis: 'Hips', spine_01: 'Lower back', spine_02: 'Middle back', spine_03: 'Chest', neck_01: 'Neck', head: 'Head', clavicle: 'Collarbone', upperarm: 'Upper arm', lowerarm: 'Forearm', hand: 'Hand', thigh: 'Thigh', calf: 'Shin', foot: 'Foot' };
const nice = (b) => { const m = /^(.*)_([lr])$/.exec(b); return m ? `${m[2] === 'l' ? 'Left' : 'Right'} ${NAMES[m[1]].toLowerCase()}` : NAMES[b]; };
function select(bone) {
  selected = bone ?? null; ring.hover = false; glow(); $('chip').hidden = !selected; useWay('turn'); if (!selected) return;
  partName.textContent = nice(selected); wayBar.hidden = !hasWays(selected); partHint.textContent = hasWays(selected) ? 'Drag the gold knob to' : 'Drag the gold knob to turn it'; const side = /^hand_([lr])$/.exec(selected)?.[1]; if (side) useHand(side);      // the props are then for this hand
}
const partName = el('b'), partDone = el('button', { ariaLabel: 'Done', title: 'Done (Esc)', innerHTML: icon('<path d="m6 6 12 12M18 6 6 18"/>') }); partDone.onclick = () => select(null);
const upright = (bone) => bone.startsWith('spine');      // the torso turns about the spine, and limbs in the plane you see
// The head, neck and hips turn about axes of their own, picked in the label: a face can then look aside while it is seen from the front.
const WAYS = { turn: ['Turn', V(0, 1, 0)], nod: ['Nod', V(1, 0, 0)], tilt: ['Tilt', V(0, 0, 1)] }, hasWays = (bone) => ['head', 'neck_01', 'pelvis'].includes(bone); let way = 'turn';
const wayButtons = Object.entries(WAYS).map(([id, [label]]) => { const b = el('button', { textContent: label, onclick: () => { useWay(id); say(`${nice(selected)}: ${label.toLowerCase()}`); } }); b.way = id; return b; });
const partHint = el('span'), wayBar = el('div', { className: 'switch', role: 'group', ariaLabel: 'Which way to turn it' }, ...wayButtons);
function useWay(id) { way = id; ring.angle = 0; redraw = true; for (const b of wayButtons) press(b, b.way === id); }
const ringAxis = (bone, by = way) => (hasWays(bone) ? WAYS[by][1].clone().applyQuaternion(body.turn(bone)) : upright(bone) ? V(0, 1, 0).applyQuaternion(body.turn(bone)) : camera.getWorldDirection(V()).negate());
/** Keep the grip on the stage and clear of the buttons, and on the head and hips also of their dot: further round the ring if it has to (`aside`), and where no place on the ring will do, with ring
 *  and all beside the part (`shift`). `put`: where so many radians further round is. */
function clearGrip(put) {
  const low = [...around.bottom, ...around.notes, ...boxes('chip')], high = [...around.top, ...boxes('front')], [w, h] = size, room = 20, [u, v] = hasWays(selected) ? toScreen(handleAt(poser, HANDLE_OF_BONE[selected])) : [NaN];
  let least = Infinity; ring.shift.set(0, 0, 0);
  for (let i = 0; i <= (ring.near ? 10 : 30) && least; i++) {
    const a = THREE.MathUtils.degToRad(12) * Math.ceil(i / 2) * (i % 2 ? 1 : -1), [x, y] = toScreen(put(a));
    const under = [...low, ...high].reduce((n, [l, t, r, b]) => n + Math.max(0, Math.min(x - l, r - x, y - t, b - y) + room), Math.max(0, room - x, x - w + room, room - y, y - h + room)), bad = under * 100 + (Math.max(0, 30 - Math.hypot(x - u, y - v)) || 0);
    if (bad < least) { least = bad; ring.aside = a; }
  }
  if (least < 100) return;
  const at = put(ring.aside), [x, y] = toScreen(at), s = perPixel() * at.distanceTo(camera.position), top = Math.max(0, ...high.map((b) => b[3])) + room, bottom = Math.min(h, ...low.map((b) => b[1])) - room;
  ring.shift.set(THREE.MathUtils.clamp(x, room, w - room) - x, y - Math.max(top, Math.min(bottom, y)), 0).multiplyScalar(s).applyQuaternion(camera.quaternion);
}
function placeRing() {
  const b = selected, turning = drag?.mode === 'turn', axis = turning ? drag.axis : ringAxis(b), c = b === 'head' && way !== 'turn' ? body.carry(b, body.data.head[b].clone().add(V(0, 10 * tall(), 0))) : body.at(b), eye = camera.position.clone().sub(c);
  const R = Math.min((b === 'pelvis' ? 28 : upright(b) ? 23 : b === 'head' ? 16 : 13) * tall(), perPixel() * eye.length() * 0.4 * Math.min(...size));      // from close by it stays on the stage
  // the grip starts at the side and stays where it is turned to; on a ring about the spine, or one seen from its edge, it starts at the near side and goes back there
  if (!turning) ring.near = upright(b) || (hasWays(b) && Math.abs(axis.dot(eye)) < 0.5 * eye.length());
  const from = (v) => v.addScaledVector(axis, -v.dot(axis)); let start = from(ring.near ? eye.normalize() : V(1, 0.5, 0).applyQuaternion(camera.quaternion)); if (start.length() < 0.1) start = from(V(1, 0, 0).applyQuaternion(camera.quaternion));
  ring.arc.quaternion.setFromUnitVectors(V(0, 0, 1), axis); ring.arc.scale.setScalar(R);
  start.normalize(); const put = (a) => start.clone().applyAxisAngle(axis, a).multiplyScalar(R); if (!turning) clearGrip((a) => put(a + (ring.near ? 0 : ring.angle)).add(c)); c.add(ring.shift); ring.g.position.copy(c);
  ring.grip.position.copy(put(ring.angle + ring.aside)); ring.grip.quaternion.copy(camera.quaternion);
  const at = ring.at.copy(ring.grip.position).add(c); ring.grip.scale.setScalar(perPixel() * at.distanceTo(camera.position) * (ring.hover || turning ? 15 : 13));
}
const onGrip = (at, touch) => { if (!ring.g.visible) return false; const [x, y] = toScreen(ring.at); return Math.hypot(x - at[0], y - at[1]) < (touch ? 30 : 20); };
function startTurn(at) {
  const axis = ringAxis(selected), facing = axis.dot(camera.position.clone().sub(ring.g.position).normalize()), c = toScreen(ring.g.position), a = toScreen(ring.at), first = ring.angle;
  const d = { mode: 'turn', axis, first, before: copyPose(pose), turn: turnPart(body, selected, axis) };
  if (Math.abs(facing) > 0.5) {      // seen from its open side: the grip goes round with the pointer
    let last = at, sum = 0; const way = (p) => Math.atan2(c[1] - p[1], p[0] - c[0]);
    d.angle = (p) => { const by = way(p) - way(last); last = p; return (sum += Math.atan2(Math.sin(by), Math.cos(by)) * Math.sign(facing)); };
  } else {                           // seen from its edge: it goes along with the pointer
    const b = toScreen(V().crossVectors(axis, ring.grip.position).multiplyScalar(0.02).add(ring.at)), t = [(b[0] - a[0]) / 0.02, (b[1] - a[1]) / 0.02], l = Math.max(t[0] ** 2 + t[1] ** 2, 400);
    d.angle = (p) => ((p[0] - at[0]) * t[0] + (p[1] - at[1]) * t[1]) / l;
  }
  return d;
}

// --- panel ------------------------------------------------------------------------------------------------------------
const poseButtons = own.list.map((p, i) => { const b = tile(p.name, 'pose-' + p.id); b.onclick = () => { commit(copyPose(lib.list[i].pose)); say(p.name); }; return b; });
const known = (p) => p.ready !== false;      // worked out already, on this body
/** Is `p` this pose of ours? With limbs gone the figure is let down to the floor, so how high it is does not count. */
const isPose = (ours, p) => likePose(body.handed.lost ? { ...ours, root: [ours.root[0], p.root[1], ours.root[2]] } : ours, p);
const standTile = tile('Standing', 'pose-stand'); standTile.onclick = () => $('stand').click();
function markPoses() { const p = plainOf.get(pose) ?? pose; press(standTile, isPose(lib.stand, p)); poseButtons.forEach((b, i) => press(b, known(lib.list[i]) && isPose(lib.list[i].pose, p))); }      // a version of a pose counts as that pose
/** After a change of proportions: work out the other poses while nothing else is going on. */
let filling = 0;
function fillPoses() { clearTimeout(filling); const next = lib.list.find((p) => !known(p)); if (!next) return markPoses(); filling = setTimeout(() => { if (!drag && !shaping) next.pose; fillPoses(); }, 30); }

// --- proportions: one slider each, in percent of the body's own. While one moves the figure is only stretched along (body.reshape's
// `quick`); let go, and clothes, grips and a pose from the library are fitted to the new body.
let shaping = null;
/** The slider is let go. */
function shaped() { if (!shaping) return; const from = shaping, { id } = from; shaping = null; reproportion(body.shape, `${SHAPE[id].label} ${shapeRows[id].r.value}%`, from); }
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, shaped);      // a slider that ends where it began, or whose touch is cancelled, reports no change
const shapeRows = Object.fromEntries(Object.entries(SHAPE).map(([id, { label, range: [min, max] }]) => {
  const r = el('input', { type: 'range', min, max, step: 1, ariaLabel: label }), out = el('output');
  r.oninput = () => {
    if (drag) return; shaping ??= { id, pose, shape: body.shape };
    body.reshape({ ...body.shape, [id]: +r.value }, true); poser.measure(); pose = grounded(shaping.pose); proxyPose = null; slid(id, r.value);
  };
  r.onchange = shaped;
  return [id, { r, out, row: el('label', { className: 'slide' }, el('span', { textContent: label }), r, out) }];
}));
/** Show this percentage on a slider: the bar runs from the body's own size, 100%, to where it is now. */
function slid(id, v) { const { r, out } = shapeRows[id], at = (x) => (x - r.min) / (r.max - r.min); r.value = v; out.value = `${v}%`; r.style.setProperty('--own', at(100)); r.style.setProperty('--from', Math.min(at(100), at(v))); r.style.setProperty('--to', Math.max(at(100), at(v))); }
const shapeReset = el('button', { className: 'link', textContent: 'Reset' });
shapeReset.onclick = () => { reproportion({}, 'Proportions reset'); shapeRows.height.r.focus(); };
/** Give the figure this shape, as one step for Undo. A pose from the library is worked out again, so that hands still rest where they
 *  should; any other keeps the turn of every joint. `from`: how it was before. */
function reproportion(shape, word, from = { pose, shape: body.shape }) {
  const again = sameOn(from.pose); change(() => { setShape(shape); show(again()); }, from.pose, { shape: from.shape }); say(word);
}
/** Which of our own poses this is: 'stand', or its id in the library. Nothing for a pose made by hand. */
const idOf = (p) => (isPose(lib.stand, p) ? 'stand' : lib.list.find((q) => isPose(q.pose, p))?.id);
/** Our own pose `id` as it is on this body; without one `p`, with the turn of every joint, set on the floor. */
function onThis(id, p) { const own = id === 'stand' ? lib.stand : lib.list.find((q) => q.id === id)?.pose; return own && !body.handed.lost ? copyPose(own) : grounded(own ?? p); }
/** This pose for the body as it will be when the answer is called. */
function sameOn(p) { const id = idOf(p); return () => onThis(id, p); }
function setShape(shape) {
  if (!sameShape(shape, body.shape) || body.quick) { refit(shape); proxyGeo.setIndex(new THREE.BufferAttribute(body.worn.idx, 1)); proxyPose = proxyAt = null; propsStale = true; fillPoses(); }
  syncShape();
}
/** How far the view has to stand back for a tall figure: 1 for any body as it was made. */
const tall = () => Math.max(1, body.data.marks.head_top.y / 98.6);
function syncShape() { for (const id in SHAPE) slid(id, body.shape[id] ?? 100); shapeReset.hidden = !Object.keys(body.shape).length; }
// clothes: each button puts a garment on or takes it off
const wearButtons = Object.keys(GARMENTS).filter((id) => !LIMB_WEAR[id] && !EYE_WEAR[id]).map((id) => {
  const b = tile(GARMENTS[id].label, 'wear-' + id); b.garment = id;
  b.onclick = () => { const was = body.wearing.includes(id); change(() => dressUp(clothesWith(id), id)); if (MODES[id]?.boop && !was) return honk(true); sayWorn(); };
  return b;
});
const sayWorn = () => say(new Intl.ListFormat('en-GB').format(body.wearing.filter((x) => !LIMB_WEAR[x] && !EYE_WEAR[x]).map((x) => GARMENTS[x].label)) || 'No clothes');
/** A heading with the garments of one slot, or a few, under it, and a way to take off what is worn of them. */
const wearRows = [];
function wearRow(label, slots, ...extra) {
  const off = el('button', { className: 'link', textContent: 'Remove', ariaLabel: `Remove: ${label.toLowerCase()}` }), note = el('small'), row = { slots, off, note };
  off.onclick = () => { change(() => dressUp(slots.includes('outfit') && outfitOn() ? under : body.wearing.filter((x) => !slots.includes(GARMENTS[x].slot)))); sayWorn(); };
  wearRows.push(row); const list = el('div', { className: 'picks', role: 'group', ariaLabel: label }, ...slots.flatMap((s) => wearButtons.filter((b) => GARMENTS[b.garment].slot === s)));
  for (const [after, x] of extra) list.querySelectorAll('.pick')[after].after(x);
  return el('section', {}, el('header', {}, el('h2', { textContent: label }), note, off), list);
}
function clothesWith(id) {
  const on = outfitOn(), now = on ? under : body.wearing;
  if (GARMENTS[id].slot !== 'outfit') return now.includes(id) && !on ? now.filter((x) => x !== id) : [...now.filter((x) => x !== id), id];
  if (body.wearing.includes(id)) return under;
  under = [...now]; write(UNDER_KEY, under); return [id];
}
function markWear() {
  for (const b of wearButtons) press(b, body.wearing.includes(b.garment));
  // a costume or a helmet may leave out what is worn: say so, or a click seems to do nothing
  const mode = MODES[body.wearing.find((x) => MODES[x])], drawn = new Set((body.worn.parts ?? []).map((p) => p.split('.')[0])), costume = mode || outfitOn();
  for (const { slots, off, note } of wearRows) {
    const on = body.wearing.filter((x) => slots.includes(GARMENTS[x].slot)), lost = !slots.includes('mode') && (outfitOn() || slots.some((s) => mode?.hides?.includes(s)) || on.some((x) => !drawn.has(x)));
    off.hidden = !on.length; note.textContent = !lost ? '' : `Hidden by ${costume ? 'the costume' : slots.includes('hair') ? 'the helmet' : 'other clothes'}`;
  }
  wearGroups?.mark((slots) => slots.some((s) => body.wearing.some((x) => GARMENTS[x].slot === s)));
  const has = limbsOf(body.wearing); limbBox.hidden = !mode?.limbs; for (const b of limbButtons) press(b, has[b.limb] === b.level);
  eyeButton.hidden = !mode?.gaze;
}
let wearGroups = null;
// limbs (limbs.js): for a mode that can do without them, how much there is of each
const limbButtons = Object.keys(LIMBS).flatMap((slot) => Object.keys(LEVELS).map((level) => {
  const b = el('button', { textContent: LEVELS[level] }); b.limb = slot; b.level = level;
  b.onclick = () => {
    if (limbsOf(body.wearing)[slot] === level) return; change(() => dressUp(withLimb(body.wearing, slot, level))); say(`${LIMBS[slot]}: ${LEVELS[level].toLowerCase()}`);
  };
  return b;
}));
const limbBox = el('div', { className: 'limbs', hidden: true }, ...Object.entries(LIMBS).flatMap(([slot, label]) => [el('span', { textContent: label }), el('div', { className: 'switch', role: 'group', ariaLabel: label }, ...limbButtons.filter((b) => b.limb === slot))]));
// eyes (eyes.js): for a mascot, other ones with every click. It stands next to Vary while such a costume is on
const eyeButton = el('button', { id: 'eyes', title: 'Other eyes for this costume', hidden: true, innerHTML: `${icon('<circle cx="7" cy="12" r="4.6"/><circle cx="17" cy="12" r="4.6"/><circle cx="8.3" cy="10.6" r="1.1" fill="currentColor"/><circle cx="16" cy="13.6" r="1.1" fill="currentColor"/>')}<span>Eyes</span>` });
eyeButton.onclick = () => { if (drag || shaping) return; change(() => dressUp(randomEyes(body.wearing))); say('Other eyes'); };
// --- modes (modes.js): squeeze the nose and it honks ---------------------------------------------------------------
/** Put these clothes on. Switching a mode (`id`) on from one of our own poses strikes that mode's pose; a pose made by hand is left alone. */
function dressUp(ids, id) {
  const ours = [lib.stand, ...lib.list.filter(known).map((p) => p.pose)].some((p) => isPose(p, pose)), was = body.base, limbs = limbsOf(body.wearing), same = sameOn(pose); wear(ids);
  hold(holding);
  const to = ours && MODES[id] && body.wearing.includes(id) && lib.list.find((p) => p.id === MODES[id].pose);
  if (to) show(copyPose(to.pose)); else if (body.base !== was) show(same());
  else if (Object.entries(limbsOf(body.wearing)).some(([k, v]) => v !== limbs[k])) show(grounded(pose));
}
/** Is this facet of the figure on what a mode has to click: a nose, a beak, a button (`boop`, see modes.js)? */
function noseOf(t) { const id = body.wearing.find((x) => MODES[x]?.boop); if (!id) return false; const { parts, lump, idx } = body.worn, [part, nr] = MODES[id].boop, p = `${id}.${part}`; if (parts?.[t] !== p) return false;
  if (booped.of !== body.worn) { const all = new Set(); parts.forEach((x, i) => { if (x === p) all.add(lump[idx[i * 3]]); }); booped = { of: body.worn, lump: [...all][nr] ?? [...all][0] }; }
  return lump[idx[t * 3]] === booped.lump;
}
let booped = {};
function onNose(at) { const ray = rayAt(at), hit = hitBody(ray), prop = propHit(ray); return !!hit && noseOf(hit.faceIndex) && !(prop?.distance < hit.distance); }
/** The middle of the nose on the stage, from where the camera is or is going to. */
function noseAt() { const P = body.figure(), { parts, idx } = body.worn, c = V(); let n = 0; parts.forEach((p, t) => { if (noseOf(t)) { c.add(V().fromArray(P, idx[t * 3] * 3)); n++; } }); return seen()(c.divideScalar(n)) ?? toScreen(c); }
/** Things that fly off the stage: over the picture, never in the way, gone when they are done. */
function fling(tag, [x, y], text = '', vars = {}) {
  const e = el(tag, { className: 'clowning', textContent: text, ariaHidden: true }); e.style.left = `${x}px`; e.style.top = `${y}px`; for (const k in vars) e.style.setProperty(`--${k}`, vars[k]);
  e.onanimationend = () => e.remove(); $('stage').append(e);
}
function honk(party) {
  const mode = MODES[body.wearing.find((x) => MODES[x])], cry = any(mode.cries), at = noseAt(); sound.on = true; play(mode.sound); fling('b', at, cry); say(cry); if (!party || calm.matches) return;
  for (let i = 0; i < 46; i++) { const a = Math.random() * 2 * Math.PI, r = 90 + Math.random() * 210; fling('i', at, '', { x: `${Math.cos(a) * r}px`, y: `${Math.sin(a) * r * 0.7 - 90}px`, turn: `${Math.random() * 1400 - 700}deg`, c: any(['#e0242c', '#f2c230', '#2f8fd8', '#58b947', '#d8398a', '#f26a1b']) }); }
}
function wear(ids) {
  const was = body.base; body.wear(tidy(ids)); if (body.base !== was) { rebuilt(); fillPoses(); propsStale = true; }
  proxyGeo.setIndex(new THREE.BufferAttribute(body.worn.idx, 1)); proxyPose = proxyAt = null;
  write(WEAR_KEY, body.wearing); markWear(); syncFigures();
}
// props: one in each hand, or none. The cards say which hand the props below them are for; as seen from the front, the right hand is on the left.
let hand = 'r';
const handCards = Object.fromEntries(['r', 'l'].map((s) => {
  const b = el('button', { className: 'hand' }), lit = (on) => { if (drag || selected) return; const h = on ? 'hand_' + s : null; if (h !== hover) { hover = h; glow(); } };
  b.onclick = () => useHand(s); b.onpointerenter = b.onfocus = () => lit(true); b.onpointerleave = b.onblur = () => lit(false); return [s, b];
}));
function useHand(s) { hand = s; markProps(); }
/** A prop in one of its grips: the first that suits hand `s` as the figure is posed now. After that it stays as it is until the user picks another. */
function gripFor(s, id) { if (!id) return ''; body.set(pose); return `${id}:${fitting(body, s, id)[0] ?? Object.keys(PROPS[id].grips)[0]}`; }
const propButtons = ['', ...Object.keys(PROPS)].map((id) => {
  const b = tile(id ? PROPS[id].label : 'Nothing', id && 'prop-' + id); b.prop = id;
  b.onclick = () => { const to = heldAs(holding[hand])?.id === id ? '' : id; change(() => hold({ ...holding, [hand]: gripFor(hand, to) })); say(`${HANDS[hand]} hand: ${to ? PROPS[to].label.toLowerCase() : 'nothing'}`); };      // what it holds already comes off
  return b;
});
// the grips of what the chosen hand holds
const gripList = el('div', { className: 'picks grips', role: 'group', ariaLabel: 'Grip' }), gripBox = el('section', { className: 'gripBox' }, el('header', {}, el('h2', { textContent: 'Grip' })), gripList);
function markGrips() {
  const what = heldAs(holding[hand]), of = what ? `${hand} ${what.id}` : ''; gripBox.hidden = !what; if (!what) { gripList.of = ''; return; }
  if (gripList.of !== of) {
    gripList.of = of; gripList.classList.toggle('mirrored', hand === 'r');      // the pictures show the left hand
    gripList.replaceChildren(...Object.entries(what.prop.grips).map(([way, { label }]) => { const held = `${what.id}:${way}`, b = tile(label, 'grip-' + held); b.grip = held; b.onclick = () => { change(() => hold({ ...holding, [hand]: held })); say(`${what.prop.label}: ${label.toLowerCase()}`); }; return b; }));
  }
  for (const b of gripList.children) press(b, b.grip === holding[hand]);
}
const armless = (s) => !!body.handed.lost?.['arm_' + s];
function hold(what) { holding = tidyHold(what); for (const s in HANDS) if (armless(s)) holding = { ...holding, [s]: '' };      // no hand to hold it with
  propsStale = true; write(PROPS_KEY, holding); markProps(); syncFigures(); }
function markProps() {
  for (const b of propButtons) { press(b, (heldAs(holding[hand])?.id ?? '') === b.prop); b.disabled = armless(hand); }
  markGrips();
  for (const s in handCards) { const what = heldAs(holding[s]), id = what?.id; press(handCards[s], s === hand).replaceChildren(picture(id && 'prop-' + id), el('span', {}, el('b', { textContent: `${HANDS[s]} hand` }), el('small', { textContent: armless(s) ? 'Gone' : what ? what.prop.label : 'Empty' }))); }
}

// --- pop-ups on the stage: one at a time; Escape or a click anywhere else closes it ---------------------------------------
const pops = [];
function popUp(button, panel, focus) {
  const p = { button, panel, open(on) { if (on) for (const q of pops) if (q !== p) q.open(false); panel.hidden = !on; button.ariaExpanded = on; if (on) focus?.(); } };
  button.setAttribute('aria-controls', panel.id); button.onclick = () => p.open(panel.hidden); p.open(false); pops.push(p); return p;
}
const closePops = () => { const p = pops.find((q) => !q.panel.hidden); p?.open(false); return p; };
addEventListener('pointerdown', (e) => { for (const { button, panel } of pops) if (!panel.hidden && !panel.contains(e.target) && !button.contains(e.target)) closePops(); });

// --- saved figures ------------------------------------------------------------------------------------------------------
// Each one keeps its body, name, pose, clothes, props and a small picture, in this browser. Entries this version cannot read are
// left alone in the list, not shown. `openId` is the one being worked on; it counts only while its own body is on the stand.
const FIGS_KEY = 'mini-muster-figures', OPEN_KEY = 'mini-muster-figure-open';
const stored = () => recall(FIGS_KEY, "Your saved figures couldn't be read, so the list starts empty.", Array.isArray) ?? [];
const readable = (f) => [f?.id, f?.name, f?.look].every((x) => typeof x === 'string') && Object.hasOwn(LOOKS, f.look) && valid(f.pose);
let figs = stored().filter(readable), openId = read(OPEN_KEY), gone = null;
const current = () => figs.find((f) => f.id === openId && f.look === LOOK);
const setOpen = (id) => { openId = id; write(OPEN_KEY, id); };
const dressed = (f) => [JSON.stringify(tidyShape(f.shape)), tidy(f.wear).join(), tidy(f.wear).some((x) => GARMENTS[x].slot === 'outfit') ? tidy(f.under ?? []).join() : '', ...Object.values(tidyHold(f.props))].join('|');
const nowFigure = () => ({ look: LOOK, name, pose, shape: body.shape, wear: body.wearing, under: outfitOn() ? under : [], props: holding });
/** Their heights do not count: every figure stands on the floor, see `standing`. */
const same = (f, g, alike = samePose) => f.look === g.look && f.name === g.name && dressed(f) === dressed(g) && alike({ ...f.pose, root: f.pose.root.with(1, g.pose.root[1]) }, g.pose);
const BLANK = { look: LOOK, name: 'Figure', pose: STAND, wear: [], under: [], props: {} };
/** Would opening another figure lose something? */
const unsaved = () => { const n = nowFigure(); return !same({ ...n, name: BLANK.name }, BLANK, likePose) && !figs.some((f) => same(f, n)) && !(gone && same(gone.f, n)); };
/** Change the stored list (read again first: another tab may have added to it). False, and nothing changed, if the browser refuses. */
function keep(change) {
  const list = change(stored());
  try { if (stuck.has(FIGS_KEY)) throw new Error('no room'); localStorage.setItem(FIGS_KEY, JSON.stringify(list)); } catch { return refuse('save'); }
  figs = list.filter(readable); return true;
}
/** Say in My figures that the browser refused to do this. */
function refuse(what) { figNote.textContent = `Couldn't ${what}: this browser's storage is full or turned off.`; figPop.open(true); figNote.hidden = false; figNote.scrollIntoView({ block: 'nearest' }); return false; }
/** A picture of the figure as it stands, framed on everything it wears and holds. */
function portrait() {
  const yaw = 0.28, c = Math.cos(yaw), s = Math.sin(yaw), lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; body.set(pose);
  const add = (p) => { for (let i = 0; i < p.length; i += 3) [p[i] * c - p[i + 2] * s, p[i + 1]].forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }); };
  const held = Object.values(holdAll(body, holding)).flat(); add(body.figure()); for (const x of held) add(x.pos);
  const w = 120, h = 150, x = (lo[0] + hi[0]) / 2;
  return snap(pose, { yaw, w, h, at: [x * c, (lo[1] + hi[1]) / 2, -x * s], span: Math.max(hi[1] - lo[1], ((hi[0] - lo[0]) * h) / w) * 1.12, bg: '#d3d8d0', type: 'image/jpeg' });
}
/** "Wizard", or "Wizard 2" if there is one already. */
function freeName(n, names = figs.map((f) => f.name)) {
  const taken = new Set(names); if (!taken.has(n)) return n;
  for (let i = 2; ; i++) { const t = numbered(n, i); if (!taken.has(t)) return t; }
}
const numbered = (n, i) => `${n.replace(/ \d+$/, '').slice(0, 27 - String(i).length)} ${i}`;
const newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
function saveFigure(asNew) {
  const old = asNew ? null : current(), was = name; if (!old) { name = freeName(name); $('name').value = name; }
  const f = structuredClone({ ...nowFigure(), id: old?.id ?? newId(), pic: portrait() });
  if (!keep((l) => (l.some((x) => x?.id === f.id) ? l.map((x) => (x?.id === f.id ? f : x)) : [...l, f]))) { name = was; $('name').value = name; return false; }
  setOpen(f.id); gone = null; store(); drawFigures(); say(`${name} saved`); return true;
}
function openFigure(f) {
  if (f.look !== LOOK) return layOut(f) ? changeBody(f.look) : refuse(`open ${f.name}`);      // another body: the page starts again with it, as the Body buttons do
  setOpen(f.id ?? null); gone = null; name = f.name; $('name').value = name; under = tidy(f.under ?? []); write(UNDER_KEY, under);
  select(null); setShape(f.shape); wear(f.wear); hold(f.props); past.length = future.length = 0; buttons(); show(standing(copyPose(f.pose))); follow(); drawFigures(); figPop.open(false); say(f.id ? `${name} opened` : 'New figure');
}
function deleteFigure() {
  const f = current(); if (!f) return; const at = stored().findIndex((x) => x?.id === f.id);
  if (!keep((l) => l.filter((x) => x?.id !== f.id))) return;
  setOpen(null); gone = { f, at }; drawFigures(); figNote.querySelector('button').focus(); say(`${f.name} deleted`);
}
const undoDelete = () => { const b = el('button', { className: 'poseBtn', textContent: 'Undo' }); b.onclick = undelete; return b; };
function undelete() { const { f, at } = gone; if (!keep((l) => l.toSpliced(at, 0, f))) { const b = undoDelete(); figNote.append(' ', b); b.focus(); return; } gone = null; setOpen(f.id); drawFigures(); figCopy.focus(); say(`${f.name} is back`); }
/** Open f, but ask first if the figure on the stand would be lost. */
function goTo(f, from) {
  if (f.id && f.id === current()?.id && !unsaved()) return;
  if (!unsaved()) return openFigure(f);
  const back = f.id && f.id === current()?.id;
  ask(back ? `Go back to the saved ${f.name}? Your changes since then will be lost.` : current() ? `${name} has changes that aren't saved.` : `${name} isn't saved yet.`,
    ...(back ? [['Go back to saved', () => openFigure(f)]] : [[current() ? 'Save changes first' : 'Save it first', () => { if (saveFigure()) openFigure(f); }, 'poseBtn main'], ["Don't save", () => openFigure(f)]]),
    ['Cancel', () => from?.focus()]);
}
/** Ask something at the top of My figures. `answers`: [what it says, what it does, its class]. */
function ask(text, ...answers) {
  figAsk.replaceChildren(el('p', { textContent: text }), ...answers.map(([t, go, className = 'poseBtn']) => { const x = el('button', { className, textContent: t }); x.onclick = () => { figAsk.hidden = true; go(); }; return x; }));
  figPop.open(true); figAsk.hidden = false; figAsk.querySelector('button').focus(); figAsk.scrollIntoView({ block: 'nearest' });
}
// All of them as one JSON file, to keep somewhere else or to open in another browser. A file may come from anyone: only what a figure is made of is taken over from it.
const FILE = 'mini-muster-figures.json', MADE_BY = 'Mini Muster', figures = (n) => `${n} figure${n === 1 ? '' : 's'}`, isPicture = (x) => typeof x === 'string' && x.startsWith('data:image/');
const fileText = () => JSON.stringify({ app: MADE_BY, figures: [...figs, ...stored().filter((f) => !readable(f))] });
function saveFile() {
  const a = el('a', { href: URL.createObjectURL(new Blob([fileText()], { type: 'application/json' })), download: FILE }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  sayFile(`Download started: ${FILE}, with ${figures(figs.length)}.${unsaved() ? " Changes you haven't saved aren't in it." : ''}`);
}
/** A figure from a file, without its id, or null if it cannot be read. */
function fromFile(f) {
  try {
    if (!readable(f)) return null; const { root, q, hands } = f.pose;
    return { look: f.look, name: f.name.trim().slice(0, $('name').maxLength) || BLANK.name, pose: { root, q: Object.fromEntries(body.names.map((n) => [n, q[n]])), ...(hands && { hands: { l: hands.l, r: hands.r } }) },
      shape: tidyShape(f.shape), wear: tidy(f.wear), under: tidy(f.under), props: tidyHold(f.props), pic: isPicture(f.pic) ? f.pic : '' };
  } catch { return null; }
}
/** Those of `list` that are not `here` yet, each with a free name. A figure that got another name when it was opened before counts as here. */
function onlyNew(list, here) {
  const left = new Set(here), names = here.map((f) => f.name), known = (called) => (f) => { for (const g of left) if (called(f.name, g.name) && same({ ...f, name: g.name }, g)) return left.delete(g); return false; };
  const isHere = known((a, b) => a === b), wasRenamed = known((a, b) => { const i = / (\d+)$/.exec(b)?.[1]; return !!i && b === numbered(a, i); });
  return list.filter((f) => !isHere(f)).filter((f) => !wasRenamed(f)).map((f) => { const n = freeName(f.name, names); names.push(n); return { ...f, name: n, id: newId() }; });
}
/** Add the figures in this file to the saved ones. Says what came of it; null if nothing could be done. */
async function openFile(file) {
  let data = null; try { if (file.size < 5e7) data = JSON.parse(await file.text()); } catch { /* not JSON */ }
  figPop.open(true); if (data?.app !== MADE_BY || !Array.isArray(data.figures)) { sayFile("That file couldn't be opened: it is damaged, or it has no Mini Muster figures in it."); return null; }
  const good = data.figures.map(fromFile).filter(Boolean), unreadable = data.figures.length - good.length; let add = [];
  if (good.length && !keep((l) => [...l, ...(add = onlyNew(good, l.filter(readable)))])) return null;
  const added = add.length, already = good.length - added; drawFigures();
  sayFile([added && `${figures(added)} added.`, already && `${figures(already)} already here.`, unreadable && `${figures(unreadable)} couldn't be read.`].filter(Boolean).join(' ') || 'There are no figures in that file.'); return { added, already, unreadable };
}
function sayFile(text) { figSaid.textContent = text; figSaid.hidden = false; figSaid.scrollIntoView({ block: 'nearest' }); say(text); }
const figWord = el('span'), figSave = el('button', { id: 'figSave', innerHTML: icon('<path d="M5 4h11l3.5 3.5V20H5ZM8.5 4v5h6V4M8.5 20v-6.5h7V20"/>') }), figCopy = el('button', { className: 'poseBtn', textContent: 'Save a copy' }), figDelete = el('button', { className: 'poseBtn', textContent: 'Delete' });
const figOut = el('button', { className: 'poseBtn', textContent: 'Save to file' }), figIn = el('button', { className: 'poseBtn', textContent: 'Open file' }), figPick = el('input', { type: 'file', id: 'figFile', accept: '.json,application/json', hidden: true }), figSaid = el('p', { id: 'figSaid', className: 'how', hidden: true });
const figNote = el('p', { id: 'figNote', className: 'how', role: 'status', hidden: true }), figAsk = el('div', { className: 'ask', role: 'group', ariaLabel: 'Unsaved changes', hidden: true }), figList = el('div', { className: 'picks figs' }), figNone = el('p', { className: 'how', textContent: 'Nothing saved yet. Save keeps the figure you are making here.' });
const figCount = el('small'), figButton = el('button', { id: 'figOpen', title: 'My figures', ariaLabel: 'My figures', innerHTML: icon('<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>') });
const figPanel = el('div', { id: 'figures', className: 'pop', role: 'dialog', ariaLabel: 'My figures' }, figAsk, figNote, figNone, figList, el('div', { className: 'figActs' }, figCopy, figDelete), el('p', { className: 'how', textContent: 'Kept in this browser, on this device. Save them to a file for a copy to keep or to open elsewhere.' }), el('div', { className: 'figActs' }, figOut, figIn, figPick), figSaid);
figSave.append(figWord); figButton.append(el('span', { textContent: 'My figures' }), figCount); const figPop = popUp(figButton, figPanel, () => { figSaid.hidden = true; });
figOut.onclick = saveFile; figIn.onclick = () => figPick.click(); figPick.onchange = () => { const [file] = figPick.files; figPick.value = ''; if (file) openFile(file); };
figSave.onclick = () => saveFigure(); figCopy.onclick = () => saveFigure(true); figDelete.onclick = deleteFigure;
function drawFigures() {
  figAsk.hidden = figSaid.hidden = true; figOut.disabled = !figs.length; figNote.hidden = !gone; figNote.replaceChildren(); if (gone) figNote.append(`${gone.f.name} deleted. `, undoDelete());
  const card = (f, pic) => { const b = el('button', { className: 'pick' }, pic, el('span', { textContent: f.id ? f.name : 'New' })); b.figure = f.id; b.title = f.id ? f.name : 'Start again with a bare standing figure'; b.onclick = () => goTo(f, b); return b; };
  figList.replaceChildren(...figs.map((f) => card(f, el('img', { src: isPicture(f.pic) ? f.pic : '', alt: '' }))), card(BLANK, el('i', { className: 'nil', textContent: '+' }))); figCount.textContent = figs.length || ''; figNone.hidden = !!figs.length;
  syncFigures();
}
function syncFigures() {
  const f = current(), clean = f && same(f, nowFigure());
  figWord.textContent = !f ? 'Save' : clean ? 'Saved' : 'Save changes'; figSave.ariaLabel = figSave.title = figWord.textContent; figSave.disabled = !!clean; figCopy.hidden = figDelete.hidden = !f;
  for (const b of figList.children) if (b.figure) press(b, b.figure === f?.id);
}
addEventListener('storage', (e) => { if (e.key === FIGS_KEY) { figs = stored().filter(readable); drawFigures(); } });

// --- shuffle ------------------------------------------------------------------------------------------------------------
// How often each kind of clothing turns up. There is always a top and a bottom.
const ODDS = { mode: 0.24, head: 0.5, eyes: 0.25, back: 0.2, over: 0.3, top: 1, bottom: 1, feet: 0.9, hair: 0.9, beard: LOOK === 'Female' ? 0 : 0.35 }, OUTFIT_ODDS = 0.06, PROP_ODDS = 0.45;
const any = (l) => l[Math.floor(Math.random() * l.length)], inSlot = (slot) => Object.keys(GARMENTS).filter((id) => GARMENTS[id].slot === slot);
function randomClothes() {
  if (Math.random() < OUTFIT_ODDS) return [any(inSlot('outfit'))];
  const on = Object.fromEntries(Object.entries(ODDS).filter(([, odds]) => Math.random() < odds).map(([slot]) => [slot, any(inSlot(slot))]));
  for (const id of Object.values(on)) delete on[GARMENTS[id].also];      // a dress is top and bottom in one
  let ids = Object.values(on); if (MODES[on.mode]?.limbs) { const one = any(Object.keys(LIMBS)); for (const slot in LIMBS) ids = withLimb(ids, slot, slot === one || Math.random() < 0.2 ? any(['half', 'none']) : 'whole'); }
  return MODES[on.mode]?.gaze ? randomEyes(ids) : ids;
}
/** Another random figure on the same body: a version of some other pose (vary.js), clothes and props, as one step. A saved figure is left as it was saved. */
function shuffle() {
  if (drag) return; const old = plainOf.get(pose) ?? pose, p = any(lib.list.filter((x) => !known(x) || !isPose(x.pose, old))), fig = current() && { name, id: openId };
  select(null);
  change(() => {
    if (fig) { setOpen(null); name = freeName(BLANK.name); $('name').value = name; }
    const w = randomClothes(); if (tidy(w).some((x) => GARMENTS[x].slot === 'outfit')) { under = []; write(UNDER_KEY, under); }
    wear(w); show(copyPose(lib.list.find((x) => x.id === p.id).pose));      // of the body it is now: a mode may bring a build of its own
    const plain = pose; show(varied(poser, plain), plain);
    const want = {}, ids = Object.keys(PROPS);
    for (const s in HANDS) { want[s] = ''; if (Math.random() < PROP_ODDS) for (let n = 0; n < 3 && !want[s]; n++) { const id = any(ids), way = any(fitting(body, s, id)); if (way) want[s] = `${id}:${way}`; } }      // in a grip that has room in this pose
    hold(want);
  }, pose, { fig });
  say(`Shuffled: ${p.name}`);
}

// --- looks: how it is all drawn on screen (shaders.js) -------------------------------------------------------------------
// ?style=comic in the address, else the last choice
const STYLE_KEY = 'mini-muster-skin-style', calm = matchMedia('(prefers-reduced-motion: reduce)');
const lookButton = el('button', { id: 'look', title: 'How it is drawn on screen', innerHTML: '<svg viewBox="0 0 24 24"><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.6 0 2.1-1 1.7-2.1-.5-1.4.3-2.6 1.8-2.6h1.9c1.9 0 3.1-1.3 3.1-3.3C20.5 7.3 16.7 3.5 12 3.5Z"/><path d="M7.5 12v.01M9.5 8v.01M14 7.5v.01"/></svg><span>Look</span>' });
const lookMenu = el('div', { id: 'looks', className: 'pop', role: 'group', ariaLabel: 'Look' }), lookButtons = Object.entries(STYLES).map(([id, { label, swatch }]) => {
  const i = el('i'), b = el('button', { textContent: label, onclick: () => { useLook(id); write(STYLE_KEY, id); say(`${label} look`); } }); i.style.background = swatch; b.prepend(i); b.look = id; return b;
});
function useLook(id) { painter.use(id); redraw = true; for (const b of lookButtons) press(b, b.look === painter.id); }
lookMenu.append(...lookButtons); popUp(lookButton, lookMenu, () => lookButtons.find((b) => b.look === painter.id).focus());
lookMenu.addEventListener('keydown', (e) => {
  const i = lookButtons.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: -1 }[e.key];
  if (to !== undefined) { e.preventDefault(); lookButtons.at(to % lookButtons.length).focus(); }
});
useLook(new URLSearchParams(location.search).get('style') ?? read(STYLE_KEY) ?? FIRST);

// --- another body: the page starts again with it ---------------------------------------------------------------------------
function changeBody(id) {
  const u = new URL(location.href); for (const k of ['look', 'wear', 'props']) u.searchParams.delete(k);
  try { localStorage.setItem(LOOK_KEY, id); } catch { u.searchParams.set('look', id); }      // storage that is full or turned off: the address says it then
  if (u.href === location.href) location.reload(); else location.href = u.href;
}
/** What it takes to make a pose again on another body. */
const recipe = (p) => { const plain = plainOf.get(p); return { pose: p, id: idOf(plain ?? p), plain, way: wayOf.get(p) }; };
/** That pose on this body, for `show`: one of our own as it is here, a version of one much like it was, one made by hand with the turn of every joint. */
function remade({ pose: p, id, plain, way }) {
  if (!valid(plain)) return [onThis(id, p)]; const own = onThis(id, plain); if (way?.much > 0 && !isPose(own, plain)) return version(own, way);
  const same = grounded(p); if (way) wayOf.set(same, way); return [same, own];      // where the pose it is a version of is the same, so is the version
}
/** What is on the stand, as this body finds it when it comes back. */
const left = () => ({ ...recipe(pose), name, shape: body.shape, dressed: dressed(nowFigure()) });
/** Leave the figure for the body that comes next: `arrive` takes it over there. False, and nothing changed, if the browser will not keep all of it. */
const handOver = () => writeAll({ [KEY]: left(), [WEAR_KEY]: body.wearing, [UNDER_KEY]: under, [PROPS_KEY]: holding, [FROM_KEY]: LOOK });
/** The same for a saved figure of another body, which is then there just as it was saved. */
const layOut = (f) => writeAll({ [KEY]: left(), [keyOf(f.look)]: { pose: f.pose, name: f.name, shape: tidyShape(f.shape) }, [WEAR_KEY]: tidy(f.wear), [UNDER_KEY]: tidy(f.under ?? []), [PROPS_KEY]: tidyHold(f.props), [OPEN_KEY]: f.id, [FROM_KEY]: null });
/** The Body buttons: the same figure on another body. */
function toBody(id, button) {
  if (id === LOOK) return; if (handOver() || !unsaved()) return changeBody(id);
  ask(`This browser can't keep ${name}: its storage is full or turned off. With another body you will lose it.`, ['Change the body', () => changeBody(id)], ['Cancel', () => { figPop.open(false); button.focus(); }]);
}
/** Take over the pose and name of the figure that was handed over, if one was. The proportions stay those of this body, and Undo brings back the pose it had itself. A saved figure that was open here
 *  stays as it was saved: this is a new one, unless it comes back just as it left. */
function arrive() {
  const from = read(FROM_KEY); if (!from) return; write(FROM_KEY, null); const f = from !== LOOK && Object.hasOwn(LOOKS, from) && read(keyOf(from)); if (!valid(f?.pose)) return;
  show(...remade(saved ?? { pose }));      // its own pose, but in the clothes that came along: they may bring another build
  const was = pose, fig = { name, id: openId }, to = remade(f);
  change(() => { name = named(f); show(...to); if (current() && (name !== fig.name || !samePose(was, pose) || saved?.dressed !== dressed(nowFigure()))) { setOpen(null); syncFigures(); } }, was, (current() || name !== BLANK.name) && { fig });
  $('name').value = name;
}

// --- tabs ---------------------------------------------------------------------------------------------------------------
const TABS = { figure: 'Body', clothes: 'Clothes', costumes: 'Costumes', props: 'Props', poses: 'Poses' }, TAB_ICONS = {
  figure: '<circle cx="12" cy="6.5" r="3.3"/><path d="M5.5 20.5v-2a6.5 6.5 0 0 1 13 0v2"/>',
  clothes: '<path d="M8.5 4 3.5 6.8 5.3 11l2.2-.8V20h9v-9.8l2.2.8 1.8-4.2-5-2.8a3.5 3.5 0 0 1-7 0Z"/>',
  costumes: '<path d="M4.5 5c5 1.7 10 1.7 15 0v7c0 4.6-3.2 7.6-7.5 8.7-4.3-1.1-7.5-4.1-7.5-8.7ZM8.3 10.3h2M13.7 10.3h2M9 14.3c1.9 1.7 4.1 1.7 6 0"/>',
  props: '<path d="M5 6.5h10.5V17a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3ZM15.5 9h1.7a2.8 2.8 0 0 1 0 5.6h-1.7"/>',
  poses: '<circle cx="14.5" cy="4.8" r="2"/><path d="m6 11 3.2-3 4 .8 2.3 3.2 3.5.5M12.3 9l-2 5 3.7 2.3V21M10.3 14l-2 3.7H4.5"/>',
}, TAB_KEY = 'mini-muster-skin-tab', panes = {}, tabButtons = {}, scrolled = {};
let tab = null;
function openTab(id) {
  if (tab === id) return; if (tab) scrolled[tab] = $('body').scrollTop; tab = id; write(TAB_KEY, id);
  for (const t in TABS) { const on = t === id; panes[t].hidden = !on; tabButtons[t].ariaSelected = on; tabButtons[t].tabIndex = on ? 0 : -1; }
  $('body').scrollTop = scrolled[id] ?? 0;
}
for (const id in TABS) {
  tabButtons[id] = el('button', { id: 'tab-' + id, role: 'tab', innerHTML: icon(TAB_ICONS[id]), onclick: () => openTab(id) }); tabButtons[id].append(TABS[id]); tabButtons[id].setAttribute('aria-controls', 'pane-' + id);
  panes[id] = el('div', { id: 'pane-' + id, role: 'tabpanel', hidden: true }); panes[id].setAttribute('aria-labelledby', 'tab-' + id);
}
$('tabs').onkeydown = (e) => {
  const ids = Object.keys(TABS), i = ids.indexOf(tab), to = { ArrowRight: i + 1, ArrowLeft: i - 1 + ids.length, Home: 0, End: ids.length - 1 }[e.key]; if (to === undefined) return;
  e.preventDefault(); openTab(ids[to % ids.length]); tabButtons[tab].focus();
};
/** A row of buttons that shows one of several lists at a time. `lists`: [name, what the list is about, ...its contents]. `mark` puts a dot on the ones in use. */
function switcher(key, label, lists) {
  const bar = el('div', { className: 'switch', role: 'group', ariaLabel: label }), boxes = lists.map(([, , ...kids]) => el('div', {}, ...kids)), store = `mini-muster-skin-list-${key}`;
  const open = (i) => { boxes.forEach((b, k) => { b.hidden = k !== i; press(bar.children[k], k === i); }); write(store, i); };
  bar.append(...lists.map(([name], i) => el('button', { textContent: name, onclick: () => { open(i); $('body').scrollTop = 0; } }))); open(lists[read(store)] ? read(store) : 0);
  return { nodes: [el('div', { className: 'stick' }, bar), ...boxes], mark: (used) => lists.forEach(([, about], i) => bar.children[i].classList.toggle('used', used(about))) };
}
document.head.append(el('style', { textContent: css })); document.body.classList.add('app');
$('tabs').replaceChildren(...Object.values(tabButtons)); for (const id of ['types', 'sound', 'parts', 'chip']) $(id).hidden = true;
const heading = (text, ...more) => el('header', {}, el('h2', { textContent: text }), ...more);
const picks = (label, ...tiles) => el('div', { className: 'picks', role: 'group', ariaLabel: label }, ...tiles);
{ // body
  const groups = { Overall: ['height', 'build'], 'Upper body': ['head', 'shoulders', 'arms', 'hands'], 'Lower body': ['waist', 'hips', 'legs', 'feet'] }, rest = Object.keys(SHAPE).filter((id) => !Object.values(groups).flat().includes(id)); if (rest.length) groups.Other = rest;
  panes.figure.append(picks('Body', ...Object.keys(LOOKS).map((id) => { const b = press(tile(LOOKS[id].label, 'body-' + id), LOOK === id); b.onclick = () => toBody(id, b); return b; })),
    heading('Proportions', shapeReset), el('div', { className: 'shape' }, ...Object.entries(groups).flatMap(([label, ids]) => [el('h3', { textContent: label }), ...ids.map((id) => shapeRows[id].row)])));
}
{ // clothes, and the costumes on a tab of their own; a slot that is new and not named here goes with the last list
  const lists = [['Head', ['head', 'eyes']], ['Hair', ['hair', 'beard']], ['Top', ['top', 'over', 'back']], ['Legs', ['bottom', 'feet']]], apart = ['mode', 'outfit'];
  lists.at(-1)[1].push(...Object.keys(SLOTS).filter((s) => !apart.includes(s) && !lists.some(([, l]) => l.includes(s))));
  wearGroups = switcher('clothes', 'Kind of clothes', lists.map(([name, slots]) => [name, slots, ...slots.map((s) => wearRow(SLOTS[s], [s]))])); panes.clothes.append(...wearGroups.nodes);
  const first = wearButtons.filter((b) => GARMENTS[b.garment].slot === 'mode').findIndex((b) => MODES[b.garment].limbs);
  panes.costumes.append(wearRow('Costumes', apart, [first, limbBox]));
}
panes.props.append(el('div', { className: 'stick hands', role: 'group', ariaLabel: 'Which hand' }, handCards.r, handCards.l), gripBox, heading('Prop'), picks('Props', ...propButtons));
panes.poses.append(picks('Poses', standTile, ...poseButtons));
$('body').replaceChildren(...Object.values(panes));

// --- the stage: name and saving, tools, notes --------------------------------------------------------------------------------
const helpButton = el('button', { id: 'help', title: 'How it works', ariaLabel: 'How it works', textContent: '?' }), helpPanel = el('div', { id: 'helpPanel', className: 'pop', role: 'dialog', ariaLabel: 'How it works' }, el('dl', {}, ...[
  ['White dots', 'Drag one to move a hand, a foot, the head or the hips.'], ['Gold dots', 'Drag one to swing an elbow or a knee.'],
  ['Click a body part', 'It gets a ring. Drag the gold knob on the ring to turn the part. Look from another side to turn it another way; for the head, neck and hips pick Turn, Nod or Tilt.'],
  ['Looking round', 'Drag the background to go round the figure. Scroll or pinch to zoom in on a spot; two fingers also move the view. Front view shows the whole figure again.'], ['Vary', 'Holds the pose differently: another lean, look, stance and arms. Each click gives a new version of the same pose.'], ['Eyes', 'Shows while a mascot costume with goofy eyes is on. Each click gives it other ones.'], ['Undo', 'Ctrl+Z takes back anything, also Shuffle.'],
].flatMap(([t, d]) => [el('dt', { textContent: t }), el('dd', { textContent: d })])),
  el('p', {}, ...[['Source code and licenses', ''], ['Report a problem', '/issues']].map(([textContent, page]) => el('a', { textContent, href: `https://github.com/marbaez1714/mini-disco${page}`, target: '_blank', rel: 'noopener' }))));
popUp(helpButton, helpPanel);
$('title').querySelector('label').innerHTML = `${icon('<path d="M4.5 19.5 5.6 15 16 4.6l3.4 3.4L9 18.4ZM14 6.6l3.4 3.4"/>')}<span>Name</span>`;
$('title').replaceChildren(el('div', { id: 'named' }, $('name'), $('title').querySelector('label')), el('div', { id: 'files' }, figSave, figButton)); $('title').after(figPanel);
$('tools').append(lookButton, helpButton); $('tools').after(lookMenu, helpPanel, $('front'));
$('front').innerHTML = `${icon('<path d="M4 12a8 8 0 1 0 2.6-5.9M6.8 2.6v3.8h3.8"/>')}<span>Front view</span>`; $('front').removeAttribute('aria-label');
$('stand').innerHTML = `${icon('<circle cx="12" cy="4.8" r="2.3"/><path d="M12 9v6M7 10l5-1 5 1M12 15l-2.5 6M12 15l2.5 6"/>')}<span>Stand up</span>`; $('flip').innerHTML = `${icon('<path d="M12 3v18M9 7l-5.5 10H9ZM15 7l5.5 10H15Z"/>')}<span>Mirror</span>`;
const varyButton = el('button', { id: 'vary', title: 'Another version of this pose', innerHTML: `${icon('<circle cx="12" cy="4.8" r="2.3"/><path d="M12 9v6M8.5 11 12 9.6l3.5 1.4M12 15l-2.5 6M12 15l2.5 6M4.8 8c-1.5 2.5-1.5 5.5 0 8M19.2 8c1.5 2.5 1.5 5.5 0 8"/>')}<span>Vary</span>` }); varyButton.onclick = vary; $('surprise').after(varyButton, eyeButton);
$('chip').replaceChildren(partName, partHint, wayBar, partDone);
$('stage').append(el('div', { id: 'notes' }, propNote, $('hint'), $('chip')));
// the hint stays until the first drag, and does not come back after that
const HINT_KEY = 'mini-muster-skin-hinted'; $('hint').textContent = 'Drag a dot to pose, the background to turn'; $('hint').hidden = !!read(HINT_KEY); $('hint').classList.remove('gone');
function hinted() { if ($('hint').hidden) return; $('hint').hidden = true; write(HINT_KEY, 1); }
{ const t = read(TAB_KEY); openTab(Object.hasOwn(TABS, t) ? t : 'figure'); }
$('notes').prepend(told); drawFigures();
$('name').value = name;
$('name').onchange = () => { name = $('name').value.trim() || name; $('name').value = name; store(); };
$('undo').onclick = () => step(past, future, 'Undone');
$('redo').onclick = () => step(future, past, 'Redone');
$('front').onclick = toFront;
$('stand').onclick = () => { commit(copyPose(lib.stand)); say('Standing'); };
$('surprise').onclick = shuffle;
$('flip').onclick = () => { change(() => { const p = grounded(mirror(pose)), was = holding, plain = plainOf.get(pose); if (body.handed.lost) wear(mirrored(body.wearing)); hold({ l: was.r, r: was.l }); show(p, plain && grounded(mirror(plain))); }); say('Mirrored'); };
addEventListener('keydown', (e) => {
  if (e.target.matches('input:not([type=range])')) return;
  const k = (e.ctrlKey || e.metaKey) && e.key.toLowerCase();
  if (k === 'z' || k === 'y') { e.preventDefault(); $(k === 'y' || e.shiftKey ? 'redo' : 'undo').click(); }
  else if (e.key === 'Escape') { const p = closePops(); if (p) p.button.focus(); else if (printing) closePrint(); else { cancelDrag(); select(null); } }
});

// --- export -----------------------------------------------------------------------------------------------------------
let maker, built, made, printing = false, lookBefore;
const loadMaker = () => (maker ??= (async () => {
  try { const m = await manifold({ wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength), locateFile: () => 'inline' }); m.setup(); return m; } catch (e) { console.warn('Solid maker unavailable', e); return null; }
})());
/** The posed body as one clean solid: CPU-skinned, then rebuilt where it folds or touches itself. */
function bodySolids(h = 0.2) {
  body.set(pose);
  const s = solidify(body.surface(), h, THIN);
  return [{ pos: s.pos, idx: s.idx, bone: 'hips', type: 'body' }];
}
/** The props as they are held in this pose: closed solids sunk into the hands, so the export joins them to the body. */
function propSolids() { body.set(pose); return Object.values(holdAll(body, holding)).flat().map((s) => ({ ...s, bone: 'hand', type: 'prop' })); }
// One fixed size: the male base body standing is 32 mm tall, and every body is at that same scale (the woman shorter, the
// heavyweight taller). Just the figure: bases, supports and any other size are the slicer's job. Soles are not trimmed.
const MALE_H = 96.57, EXPORT = { mm: (32 / MALE_H) * EYE_H, mount: 'none', press: 0 }, THIN = 0.01;      // THIN: how far leaving out triangles may move the surface (units); printed, about 1.4 microns on average
async function makeStl() {
  const M = await loadMaker(), held = propSolids(); let r;
  for (const h of [0.2, 0.23, 0.27]) { r = buildStl(M, [...bodySolids(h), ...held], EXPORT); if (!M || (r.solid && r.pieces === 1)) break; }     // another grid, if one will not close
  return r;
}
const slug = (s) => s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'figure';
for (const id of ['sizes', 'mounts']) $(id).closest('fieldset').hidden = true;     // the classic app's choices
function openPrint() {
  cancelDrag(); closePops(); select(null); if (!printing) lookBefore = painter.id; printing = true; bench.visible = false; useLook('unpainted');     // neither the stand nor the colours are in the file
  for (const id of ['make', 'actions', 'tools']) $(id).hidden = true;
  $('print').hidden = false; document.body.classList.add('printing'); $('file').value = slug(name); $('true').hidden = true; restage(); return build();
}
function closePrint() {
  printing = false; bench.visible = true; useLook(lookBefore);
  for (const id of ['make', 'actions', 'tools']) $(id).hidden = false;
  $('print').hidden = true; document.body.classList.remove('printing'); restage();
}
/** To the Export screen or back. On a phone the stage then has another height, and the figure is put in the middle of it again. */
function restage() { const was = size; resize(); if (size !== was && !steered) toFront(); else follow(); }
async function build() {
  $('save').disabled = true; $('result').textContent = ''; $('facts').textContent = 'Building…'; built = null;
  await new Promise((r) => setTimeout(r, 30));
  try {
    const of = JSON.stringify([pose, body.shape, body.wearing, holding]); if (made?.of !== of) made = { of, stl: await makeStl() };      // coming back to the same figure is instant
    built = made.stl;
    const [w, d, h] = built.size.map((v) => v.toFixed(1));
    $('facts').textContent = `Prints ${h} mm tall, ${w} mm wide and ${d} mm deep. ${built.solid && built.pieces === 1 ? 'One closed piece.' : ''}`;
    if (!built.solid) $('result').textContent = "The body couldn't be fused on this device; run your slicer's repair first.";
    else if (built.pieces > 1) $('result').textContent = 'Some parts are not touching, so they will print separately.';
    $('save').disabled = false;
  } catch (e) { console.error(e); $('facts').textContent = ''; $('result').textContent = "That pose wouldn't build. Nudge it a little and try again."; }
}
function save() {
  if (!built) return;
  const file = `${slug($('file').value)}.stl`, a = el('a', { href: URL.createObjectURL(new Blob([built.stl], { type: 'model/stl' })), download: file });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  $('result').textContent = `Download started: ${file}`;
}
$('export').onclick = openPrint; $('back').onclick = closePrint; $('save').onclick = save;

// --- every frame -------------------------------------------------------------------------------------------------------
let last = performance.now(), drawn = '', animated = 0, still = false;      // still: the last frame had nothing left to draw
/** Nothing is drawn while nothing changes: not the figure, the view, the handles or what is lit up. */
function tick(now) {
  requestAnimationFrame(tick); if (window.skinMuster?.frozen) return;
  const dt = Math.min((now - last) / 1000, 0.1) || 0.016; last = now;
  const k = 1 - Math.exp(-dt * 14);
  if (over) point();
  if (!moving() && unwebbed(body)) propsStale = true;
  const how = `${held} ${hover} ${drag?.mode} ${printing}`, moved = body.stale || propsStale || redraw || how !== drawn; let going = moved; drawn = how; redraw = false;
  for (const a in view) { const d = goal[a] - view[a]; if (!d) continue; going = true; view[a] = Math.abs(d) < 1e-4 ? goal[a] : view[a] + d * k; }
  const wanted = (h) => (noHandle(body, h) || printing || drag?.mode === 'orbit' || drag?.mode === 'pinch' ? 0 : h === (held ?? hover) ? 1 : posing() ? 0 : HANDLES[h].small ? 0.55 : 0.8);
  for (const h in dots) { const d = dots[h], by = wanted(h) - d.show; if (!by) continue; going = true; d.show = Math.abs(by) < 2e-3 ? wanted(h) : d.show + by * k; }
  if (ring.angle && selected && ring.near && drag?.mode !== 'turn') { going = true; ring.angle = Math.abs(ring.angle) < 2e-3 ? 0 : ring.angle * (1 - k); }      // back to the near side, where it can be dragged both ways
  if (painter.moves && !calm.matches && now - animated > 30) going = true;      // a look that moves by itself, at 30 pictures a second
  still = !going; if (still) return; animated = now;
  const c = Math.cos(view.pitch);
  camera.position.set(view.x + Math.sin(view.yaw) * c * view.dist, view.y + Math.sin(view.pitch) * view.dist, view.z + Math.cos(view.yaw) * c * view.dist);
  camera.lookAt(view.x, view.y, view.z); camera.updateMatrixWorld();
  const px = perPixel(); ring.g.visible = !!selected && !printing; if (selected) placeRing();
  for (const h in dots) {
    const d = dots[h], p = handleAt(poser, h), near = h === (held ?? hover);
    d.g.visible = d.show > 0.02;
    d.g.position.copy(p); d.g.quaternion.copy(camera.quaternion);
    d.g.scale.setScalar(px * p.distanceTo(camera.position) * (near ? 9 : HANDLES[h].small ? 4.5 : 6)); d.a.material.opacity = d.b.material.opacity = d.show;
  }
  if (moved) renderer.shadowMap.needsUpdate = true; painter.render(camera, view.dist, calm.matches ? 0 : (now / 1000) % 3600);
  renderer.autoClear = false; renderer.render(over3d, camera); renderer.autoClear = true;
  if (!moving()) { const off = awayFromFront(); if ($('front').hidden === off) $('front').hidden = !off; }      // only there when it does something
}
if (lib !== own) fillPoses();
syncShape(); show(pose); arrive(); buttons(); markPoses(); markWear(); markProps(); resize(); toFront(); Object.assign(view, goal); requestAnimationFrame(tick);
if ('requestIdleCallback' in window) requestIdleCallback(loadMaker); else setTimeout(loadMaker, 1500);

/** Draw a pose from a given side into an image (for the docs and the reviews): no handles, framed on the body. */
// `span`: an orthographic view this many units tall (for measuring against a reference picture); `bg`: a plain backdrop.
function snap(p, { yaw = 0, pitch = 0.08, w = 360, h = 520, dist = 290, y = 44, at = [0, y, 0], span = 0, bg = null, type = 'image/png' } = {}) {
  const was = pose, sz = renderer.getSize(new THREE.Vector2());
  const cam = span ? new THREE.OrthographicCamera(-span * w / h / 2, span * w / h / 2, span / 2, -span / 2, 1, 2000) : camera.clone();
  body.set(p); GLOW.value.fill(0); const look = painter.id; painter.use('plain');      // always in its plain colours, whatever the look on screen
  const keep = { bg: scene.background, fog: scene.fog, bench: bench.visible };
  if (bg) { scene.background = new THREE.Color(bg); scene.fog = null; bench.visible = false; }
  renderer.setSize(w, h, false); if (!span) { cam.aspect = w / h; cam.updateProjectionMatrix(); }
  const c = Math.cos(pitch); cam.position.set(at[0] + Math.sin(yaw) * c * dist, at[1] + Math.sin(pitch) * dist, at[2] + Math.cos(yaw) * c * dist); cam.lookAt(...at); cam.updateMatrixWorld();
  renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL(type, 0.85);
  renderer.setSize(sz.x, sz.y, false); body.set(was); glow();
  scene.background = keep.bg; scene.fog = keep.fog; bench.visible = keep.bench; painter.use(look);
  return url;
}
// Used by the automated checks and the screenshots.
window.skinMuster = {
  snap, pick, select, ring, get selected() { return selected; }, frozen: false, drive: (p, h, d, v) => drive(poser, p, h, d, v), recipes: () => recipes(poser, lib),
  painter, useLook, body, poser, get lib() { return lib; }, setShape: (x) => reproportion(tidyShape(x), 'Reshaped'), camera, view, goal, renderer, scene, mesh, LBS, EYE_H,
  get pose() { return pose; }, wear, hold, get holding() { return holding; }, props, setPose: (p) => commit(copyPose(p)), show, makeStl, bodySolids, grab, handleAt, land: grounded, mirror,
  toScreen: (p) => toScreen(p), past, future,
};
// Everything a user can do here, as JSON: see control.js, and AGENTS.md for how to use it.
window.muster = control({
  $, body, poser, view, goal, past, future, BLANK, tabs: Object.keys(TABS), valid, isPose, sameOn, plainOf: (p) => plainOf.get(p), change, commit, show, select, land: grounded, posed, ringAxis, toScreen, tall, snap, toFront, steer: () => { steered = true; }, whole, NEAR,
  reproportion, setShape, wear, dressUp, hold, gripFor, armless, honk, useHand, openTab, handOver, layOut, changeBody, unsaved, current, saveFigure, openFigure, deleteFigure, undelete, openPrint, closePrint, build,
  setUnder: (ids) => write(UNDER_KEY, under = ids), wearButton: (id) => wearButtons.find((b) => b.garment === id), lookButton: (id) => lookButtons.find((b) => b.look === id),
  fileText, openFile, toViewer: () => camera.getWorldDirection(V()).negate(), refresh: () => { still = false; redraw = true; }, settleProps: () => { if (body.stale || propsStale) drawProps(); },
  get pose() { return pose; }, get name() { return name; }, get lib() { return lib; }, get holding() { return holding; }, get under() { return under; }, get hand() { return hand; }, get tab() { return tab; }, get figs() { return figs; }, get gone() { return gone; },
  get selected() { return selected; }, get way() { return hasWays(selected) ? way : undefined; }, useWay, hasWays, ways: Object.keys(WAYS), knobAt: () => ring.at, get printing() { return printing; }, get built() { return built; }, get look() { return painter.id; }, get busy() { return !!drag || !!shaping; }, get still() { return still; },
});
