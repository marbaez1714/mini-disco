// The skinned mannequin in every pose, close-ups of the joints that used to look taped together,
// and the old rigid-part mannequin beside it. Built into test/style-skin.html by test/skin.mjs.
// URL options: ?shots=pose:yaw:zoom:y[:kind],...  renders just those (for checking one joint); y may be a bone name.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toBuffer } from '../src/geo.js';
import { Rig } from '../src/rig.js';
import { bakeParts, lowest } from '../src/solid.js';
import { POSES as PRESETS } from '../src/poses.js';
import { EXTREME } from './skin-poses.js';
const POSES = { ...PRESETS, ...EXTREME };
import { BIND, bodyLowest, bodySolids, loadBody, skinnedMesh, SKIN_BONES } from '../src/skin/skin.js';
import rigid from '../styles/mannequin.js';

const TONE = { clay: '#c9b9a6', skin: '#d9ab8a', grey: '#b9bcb6' };
let renderer;
const body = loadBody();
const skinRig = new Rig(), skinMat = new THREE.MeshStandardMaterial({ color: TONE.clay, roughness: 0.72 }), skin = skinnedMesh(skinRig, skinMat);
skin.castShadow = skin.receiveShadow = true;
// ?paint=boneA,boneB: show those bones' weights in red and blue (for tuning joints).
const paint = new URLSearchParams(location.search).get('paint');
if (paint) {
  const want = paint.split(',').map((n) => SKIN_BONES.indexOf(n)), col = new Float32Array(body.count * 3);
  for (let v = 0; v < body.count; v++) {
    const w = [0, 0]; for (let k = 0; k < 4; k++) want.forEach((b, j) => { if (body.si[v * 4 + k] === b) w[j] += body.sw[v * 4 + k]; });
    col.set([0.75 + 0.25 * w[0] - 0.5 * w[1], 0.75 - 0.6 * w[0] - 0.4 * w[1], 0.72 - 0.6 * w[0] + 0.28 * w[1]], v * 3);
  }
  skin.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); skinMat.vertexColors = true; TONE.clay = TONE.skin = TONE.grey = '#ffffff';
}

function stage(W, H, floor) {
  renderer ??= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(2); renderer.setSize(W, H); renderer.shadowMap.enabled = new URLSearchParams(location.search).get('shadow') !== '0';
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#3e6b6a');
  scene.add(new THREE.HemisphereLight('#f4fbff', '#6d8f86', 1.9));
  const sun = new THREE.DirectionalLight('#fff1dc', 2.8); sun.position.set(70, 130, 90); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.3; sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 110, bottom: -40, near: 10, far: 400 }); scene.add(sun);
  const rim = new THREE.DirectionalLight('#cfe9ff', 1.1); rim.position.set(-90, 60, -80); scene.add(rim);
  if (floor) { const f = new THREE.Mesh(new THREE.CylinderGeometry(34, 35, 3, 48), new THREE.MeshStandardMaterial({ color: '#c9ccc6' })); f.position.y = -1.5; f.receiveShadow = true; scene.add(f); }
  return scene;
}

/** One picture. kind 'skin' | 'rigid' | 'print' (the solid the STL is made from); at: [x,y,z] to look at, or a bone name. */
function shot({ kind = 'skin', id = 'ease', yaw = 0.45, zoom = 1, at = null, y0 = 46, W = 230, H = 300, floor = true, tone = 'grey', pitch = 0.13, pose = null }) {
  const scene = stage(W, H, floor && zoom < 2);
  const p = pose ?? POSES[id].pose;
  let rig;
  if (kind === 'skin') {
    rig = skinRig; rig.set(p); rig.bones.hips.position.y -= bodyLowest(rig, body); rig.group.updateMatrixWorld(true);
    skinMat.color.set(TONE[tone]); scene.add(rig.group, skin);
  } else if (kind === 'print') {
    rig = new Rig(); rig.set(p); rig.bones.hips.position.y -= bodyLowest(rig, body); rig.group.updateMatrixWorld(true);
    const [s] = bodySolids(rig), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(s.pos, 3)); g.setIndex(new THREE.BufferAttribute(s.idx, 1)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: TONE.grey, roughness: 0.8 })); m.castShadow = m.receiveShadow = true; scene.add(m);
  } else {
    rig = new Rig(); rig.set(p); rig.bones.hips.position.y -= lowest(rig, rigid.parts); rig.group.updateMatrixWorld(true);
    bakeParts(rig, rigid.parts).forEach((g) => {
      const m = new THREE.Mesh(toCreasedNormals(toBuffer(g), (40 * Math.PI) / 180), new THREE.MeshStandardMaterial({ color: TONE[tone], roughness: 0.72 }));
      m.castShadow = m.receiveShadow = true; scene.add(m);
    });
  }
  const target = typeof at === 'string' ? rig.at(at) : at ? new THREE.Vector3(...at) : new THREE.Vector3(0, y0, 0);
  const cam = new THREE.PerspectiveCamera(20, W / H, 1, 2000), d = 330 / zoom;
  cam.position.set(target.x + Math.sin(yaw) * d, target.y + d * pitch, target.z + Math.cos(yaw) * d); cam.lookAt(target);
  renderer.render(scene, cam);
  scene.remove(skin);
  const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; c.style.cssText = `width:${W}px;height:${H}px;display:block`;
  c.getContext('2d').drawImage(renderer.domElement, 0, 0);
  return c;
}

const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text) e.textContent = text; return e; };
const fig = (canvas, label) => { const f = el('figure', 'margin:0'); f.append(canvas, el('figcaption', 'font-size:14px;padding:2px 0 0', label)); return f; };
const row = (title, figs, cols) => {
  document.body.append(el('h2', '', title));
  const r = el('div', `display:grid;grid-template-columns:repeat(${cols ?? figs.length},max-content);gap:4px`); r.append(...figs); document.body.append(r);
};

const q = new URLSearchParams(location.search);
if (q.has('shots')) {
  const figs = q.get('shots').split(',').map((s) => {
    const [id, yaw = 0.45, zoom = 1, y = 46, kind = 'skin'] = s.split(':');
    const pose = id === 'bind' ? BIND : null;
    return fig(shot({ kind, id: pose ? 'ease' : id, pose, yaw: +yaw, zoom: +zoom, y0: +y, at: isNaN(+y) ? y : null, W: +(q.get('w') ?? 300), H: +(q.get('h') ?? 380) }), s);
  });
  row('Shots', figs, +(q.get('cols') ?? 4));
} else {
  document.body.append(el('h1', 'font-size:22px;margin:0 0 4px', `Skinned mannequin: one continuous surface, ${body.idx.length / 3} triangles, ${body.count} vertices`));
  row('Old rigid parts (left) vs skinned, same pose and light', [
    fig(shot({ kind: 'rigid', id: 'ease', W: 250, H: 360, zoom: 1.05, tone: 'grey' }), 'rigid: ease'),
    fig(shot({ id: 'ease', W: 250, H: 360, zoom: 1.05, tone: 'grey' }), 'skinned: ease'),
    fig(shot({ kind: 'rigid', id: 'hail', W: 250, H: 360, zoom: 1.05, tone: 'grey', yaw: -0.5 }), 'rigid: hail'),
    fig(shot({ id: 'hail', W: 250, H: 360, zoom: 1.05, tone: 'grey', yaw: -0.5 }), 'skinned: hail'),
    fig(shot({ id: 'ease', W: 250, H: 360, zoom: 1.05, yaw: 3.6, tone: 'grey' }), 'skinned: back'),
  ]);
  const close = (id, at, yaw, zoom = 4, pitch = 0.1, kind = 'skin') => fig(shot({ kind, id, at, yaw, zoom, pitch, W: 218, H: 218, tone: 'grey' }), `${kind === 'rigid' ? 'rigid ' : ''}${id}`);
  row('Shoulders with the arms raised (last: the old rigid parts)', [close('hail', 'armL', -0.35, 3.1), close('hail', 'armL', 2.7, 3.1), close('cheer', [0, 77, 0], 0.25, 2.9), close('cheer', [0, 77, 0], 3.3, 2.9), close('surrender', [0, 76, 0], 0.4, 2.9), close('hail', 'armL', -0.35, 3.1, 0.1, 'rigid')]);
  row('Bent elbows and knees (last two: knee 150, elbow 148, the rig\'s limits)', [close('salute', 'foreR', -0.9, 3.4), close('guard', 'foreL', 1.2), close('kneel', 'shinR', 1.4, 3.4), close('sit', 'shinL', 1.2, 3.2), close('squat-150', 'shinL', 1.0, 3.0), close('squat-150', 'foreR', -0.6, 3.2)]);
  const printed = (id, at, yaw, zoom) => fig(shot({ kind: 'print', id, at, yaw, zoom, pitch: 0.1, W: 218, H: 218 }), `print: ${id}`);
  row('What prints: the solid rebuilt for the STL (folds and contacts merged, one watertight piece)', [printed('kneel', 'shinR', 1.4, 3.4), printed('sit', 'shinL', 1.2, 3.2), printed('think', 'foreL', 0.4, 3.2), printed('hips', 'handL', 0.6, 3.6), printed('hail', 'armL', -0.35, 4), printed('ease', 'head', 0.5, 6.5)]);
  row('All 26 poses', Object.keys(PRESETS).map((id) => fig(shot({ id, W: 100, H: 136, zoom: 1.02, floor: false, tone: 'grey' }), id)), 13);
}
