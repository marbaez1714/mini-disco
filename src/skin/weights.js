// Skin weights: which bones each vertex follows, up to four, blending smoothly across every joint.
// 1. Region: is the point on the trunk, an arm or a leg? Each region is its own field (src/skin/body.js);
//    near where a limb fuses into the trunk the point is shared between them.
// 2. Chain: along a limb, weights pass from bone to bone across each joint over a blend width tuned per joint,
//    through helper bones that turn half way (shoulder, elbow, hip, knee), take the hand's twist (wrist) or
//    lift the top of the shoulder with the arm (clavicle). See src/skin/bones.js.
// 3. Smooth over the mesh, keep the four strongest, normalise.
import { SKIN_BONES, bindMatrices } from './bones.js';
import { neighbours } from './mesh.js';

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const B = Object.fromEntries(SKIN_BONES.map((n, i) => [n, i]));

/**
 * Joint blends: [from, to, start, end] in distance down the limb from its root joint (bind pose, limbs straight);
 * the ankle uses depth below the ankle instead. Each blend hands the weight over from one bone to the next
 * (stick breaking, so it always sums to 1). These widths are the per-joint tuning.
 */
export const JOINTS = {
  arm: [['clavicle', 'shoulder', -4.0, 1.5], ['shoulder', 'arm', 0.5, 6.0], ['arm', 'elbow', 15.6, 17.8], ['elbow', 'fore', 17.4, 19.6], ['fore', 'wrist', 20.5, 30.5], ['wrist', 'hand', 31.4, 33.4]],
  leg: [['hips', 'hip', -3.5, 1.5], ['hip', 'thigh', 1.0, 7.5], ['thigh', 'knee', 21.0, 23.6], ['knee', 'shin', 23.4, 26.0], ['shin', 'foot', 0.9, 2.7]],
};
/** How far a point is into a region before it fully belongs to it (fillet softness). */
const SHARE = { axial: 1.4, arm: 1.4, leg: 1.5 };
const REGION_LIST = [['axial', 'axial'], ['armL', 'arm', 'L'], ['armR', 'arm', 'R'], ['legL', 'leg', 'L'], ['legR', 'leg', 'R']];

/** Local coordinates of a bind-pose point in a bone's frame. */
function local(bone) {
  const e = bindMatrices().world[B[bone]].elements;
  return (x, y, z) => { const px = x - e[12], py = y - e[13], pz = z - e[14]; return [e[0] * px + e[1] * py + e[2] * pz, e[4] * px + e[5] * py + e[6] * pz, e[8] * px + e[9] * py + e[10] * pz]; };
}

/** Weights along one limb chain. `t` is the distance down the limb from its root joint. */
function chain(kind, side, t, footDown) {
  const out = new Map(); let rest = 1;
  const name = (b) => (b === 'hips' ? b : b + side);
  for (const [from, , a, b] of JOINTS[kind]) {
    // The ankle hands over by height in the foot (so heel and toes are all foot), the rest by distance.
    const s = kind === 'leg' && from === 'shin' ? sm(a, b, footDown) : sm(a, b, t);
    out.set(name(from), (out.get(name(from)) ?? 0) + rest * (1 - s)); rest *= s;
  }
  const last = JOINTS[kind].at(-1)[1];
  out.set(name(last), (out.get(name(last)) ?? 0) + rest);
  return out;
}

/**
 * Trunk, neck and head: by height, with the head only taking the neck (never the tops of the shoulders).
 * Round each shoulder the trunk follows the collarbone helper, fading towards the neck and down the chest
 * and back: when an arm goes up the top of the shoulder rises with it instead of folding into a notch.
 */
let SH;
function axial(x, y, z) {
  SH ??= ['L', 'R'].map((s) => bindMatrices().world[B['arm' + s]].elements.slice(12, 15));
  const neck = Math.max(1 - sm(3.6, 5.4, Math.hypot(x, z + 0.6)), sm(83, 85.5, y));
  const head = sm(79.8, 83.6, y) * neck, chest = sm(60.5, 66.5, y), spine = sm(52.8, 58.2, y);
  const out = new Map([['head', head], ['chest', (1 - head) * chest], ['spine', (1 - head) * (1 - chest) * spine], ['hips', (1 - head) * (1 - chest) * (1 - spine)]]);
  ['L', 'R'].forEach((s, i) => {
    const [a, b, c] = SH[i], k = CLAVICLE_SHARE * (1 - sm(CLAVICLE_REACH[0], CLAVICLE_REACH[1], Math.hypot(x - a, y - b, z - c))) * (1 - head);
    if (k > 0) { for (const [n, v] of out) out.set(n, v * (1 - k)); out.set('clavicle' + s, k); }
  });
  return out;
}
const CLAVICLE_SHARE = 0.95, CLAVICLE_REACH = [2.0, 8.5];

/**
 * @param mesh   bind-pose mesh {pos, idx}
 * @param body   {REGIONS} from body.js
 * @returns {{bi: Uint8Array, bw: Float32Array}} 4 bone indices (into SKIN_BONES) and weights per vertex
 */
export function computeWeights(mesh, { REGIONS }, { smooth = 10 } = {}) {
  const n = mesh.pos.length / 3, nb = SKIN_BONES.length, W = new Float32Array(n * nb);
  const L = { armL: local('armL'), armR: local('armR'), thighL: local('thighL'), thighR: local('thighR'), footL: local('footL'), footR: local('footR') };
  for (let v = 0; v < n; v++) {
    const x = mesh.pos[v * 3], y = mesh.pos[v * 3 + 1], z = mesh.pos[v * 3 + 2];
    // Each region against the nearest other one: a point belongs to whichever surface it is on, shared in fillets.
    const D = REGION_LIST.map(([r]) => REGIONS[r](x, y, z));
    const S = REGION_LIST.map(([, kind], i) => sm(-SHARE[kind], SHARE[kind], Math.min(...D.filter((_, j) => j !== i)) - D[i]));
    const total = S.reduce((a, s) => a + s, 0);
    const add = (map, k) => { for (const [b, w] of map) W[v * nb + B[b]] += w * k; };
    add(axial(x, y, z), S[0] / total);
    const shares = REGION_LIST.slice(1).map(([, kind, side], i) => [kind, side, S[i + 1] / total]).filter((s) => s[2] > 0);
    for (const [kind, side, s] of shares) {
      const root = kind === 'arm' ? L['arm' + side] : L['thigh' + side], t = -root(x, y, z)[1];
      const footDown = kind === 'leg' ? -L['foot' + side](x, y, z)[1] : 0;
      add(chain(kind, side, t, footDown), s);
    }
  }
  // Smooth over the surface (kinks where regions meet), then keep the four strongest.
  if (smooth) {
    const nbr = neighbours(mesh); let A = W, Bf = new Float32Array(W.length);
    for (let it = 0; it < smooth; it++) {
      for (let v = 0; v < n; v++) {
        const list = nbr[v];
        for (let b = 0; b < nb; b++) { let s = 0; for (const w of list) s += A[w * nb + b]; Bf[v * nb + b] = 0.5 * A[v * nb + b] + (0.5 * s) / list.length; }
      }
      [A, Bf] = [Bf, A];
    }
    W.set(A);
  }
  const bi = new Uint8Array(n * 4), bw = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) {
    const order = Array.from({ length: nb }, (_, b) => b).sort((a, b) => W[v * nb + b] - W[v * nb + a]).slice(0, 4);
    const sum = order.reduce((s, b) => s + W[v * nb + b], 0) || 1;
    order.forEach((b, k) => { bi[v * 4 + k] = b; bw[v * 4 + k] = W[v * nb + b] / sum; });
  }
  return { bi, bw };
}

/**
 * Give another mesh (a garment shell) the weights of the nearest body vertex, so it bends with the body.
 * @returns {{bi: Uint8Array, bw: Float32Array}}
 */
export function transferWeights(target, body, { bi, bw }, cell = 2) {
  const grid = new Map(), key = (i, j, k) => `${i},${j},${k}`, P = body.pos;
  for (let v = 0; v < P.length / 3; v++) { const k = key(...[0, 1, 2].map((d) => Math.floor(P[v * 3 + d] / cell))); (grid.get(k) ?? grid.set(k, []).get(k)).push(v); }
  const n = target.pos.length / 3, oi = new Uint8Array(n * 4), ow = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) {
    const p = [0, 1, 2].map((d) => target.pos[v * 3 + d]), c = p.map((q) => Math.floor(q / cell));
    let best = -1, bd = Infinity;
    for (let r = 1; best < 0 && r < 20; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) for (const w of grid.get(key(c[0] + i, c[1] + j, c[2] + k)) ?? []) {
      const d = (P[w * 3] - p[0]) ** 2 + (P[w * 3 + 1] - p[1]) ** 2 + (P[w * 3 + 2] - p[2]) ** 2; if (d < bd) { bd = d; best = w; }
    }
    oi.set(bi.subarray(best * 4, best * 4 + 4), v * 4); ow.set(bw.subarray(best * 4, best * 4 + 4), v * 4);
  }
  return { bi: oi, bw: ow };
}
