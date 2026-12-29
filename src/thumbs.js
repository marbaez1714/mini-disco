// Little pictures for the buttons, drawn from the real 3D parts in the real colours.
import * as THREE from 'three';
import { Figure } from './figure.js';
import { makePose } from './rig.js';

let renderer, scene, camera, fig;
const SIZE = 200;
function setup() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(18, 1, 10, 2000); fig = new Figure();
  scene.add(fig.group, new THREE.HemisphereLight('#ffffff', '#ffc9a0', 2.4));
  const sun = new THREE.DirectionalLight('#fff3dd', 2.4); sun.position.set(60, 120, 100); scene.add(sun);
}
const REST = makePose({ armL: [0, 0, 18], armR: [0, 0, 18], elbowL: 12, elbowR: 12, thighL: [0, 8, 4], thighR: [0, 8, 4] });

/** type: a clothing type to show on its own, 'face', or null for the whole figure in `pose`. */
export function drawThumb(canvas, { outfit, colors, type = null, pose = REST, yaw = 0.45, clay = false }) {
  if (!renderer) setup();
  fig.clay = clay; fig.dress(outfit, colors); fig.snap(pose); fig.group.updateMatrixWorld(true);
  const extra = type === 'extra', worn = extra && outfit.extra !== 'case';
  const withHead = type === 'hair' || type === 'hat';
  const box = new THREE.Box3(), one = new THREE.Box3();
  for (const m of fig.meshes) {
    const p = m.userData;
    m.visible = !type || p.type === type || (withHead && !p.type && p.bone === 'head') || (worn && p.type === 'top' && /chest|spine/.test(p.bone));
    if (m.visible) box.union(one.setFromObject(m, true));
  }
  const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2, d = (r / Math.sin(THREE.MathUtils.degToRad(9))) * 0.86;
  const a = extra ? (outfit.extra === 'backpack' ? 2.5 : 0.6) : type === 'shoes' ? 0.75 : yaw;
  camera.position.set(c.x + Math.sin(a) * d, c.y + d * 0.2, c.z + Math.cos(a) * d); camera.lookAt(c);
  renderer.render(scene, camera);
  canvas.width = canvas.height = SIZE;
  canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
  return 2 * d * Math.tan(THREE.MathUtils.degToRad(9)); // how many units the picture spans
}
