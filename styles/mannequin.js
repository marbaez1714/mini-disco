// A plain artist's mannequin on the realistic skeleton: only here to check proportions before anything is dressed.
import { stack, put, mirror, ball } from '../src/geo.js';

const N = 18;
const P = (bone, color, geo) => ({ bone, color, geo });
const both = (bone, color, geo) => [P(bone + 'L', color, geo), P(bone + 'R', color, mirror(geo))];
const S = (...rows) => stack(N, ...rows);

// Head space: the pivot is the top of the neck. Chin 1.5, eyes 7.5, crown 14.
const head = S([0.6, 0, 0, { z: 2.2 }], [1.4, 2.0, 2.0, { z: 2.4 }], [2.6, 3.4, 3.8, { z: 1.6 }], [5, 4.3, 5.2, { z: 0.8 }],
  [8, 4.8, 5.8, { z: 0.3 }], [11, 4.8, 5.8], [13, 3.8, 4.8, { z: -0.2 }], [14.1, 1.8, 2.4, { z: -0.2 }], [14.4, 0, 0, { z: -0.2 }]);
const nose = put(S([0, 0.5, 0.4], [-2.6, 0.9, 1.2, { z: 0.5 }], [-3, 0, 0, { z: 0.4 }]), [0, 8.2, 5.4]);
const ear = put(S([-1.6, 0.4, 0.9], [0, 0.7, 1.4], [1.6, 0.4, 0.9]), [4.7, 7.6, -0.4]);
const neck = S([-4.5, 2.6, 2.4, { z: -0.6 }], [0, 2.5, 2.4, { z: -0.4 }], [3.5, 2.4, 2.3, { z: -0.2 }]);
// Torso: chest space from the waist up to the base of the neck; the shoulders are on the arms.
const chest = S([-2.5, 6.6, 4.6], [2, 7.4, 5.0, { z: 0.3 }], [6.5, 8.2, 5.4, { z: 0.5 }], [10, 8.4, 5.0, { z: 0.2 }],
  [12.6, 7.4, 4.0, { z: -0.4 }], [14.6, 4.6, 3.0, { z: -0.6 }], [15.6, 0, 0, { z: -0.6 }]);
const waist = S([-3.5, 7.0, 4.8], [1, 6.5, 4.5], [7, 6.8, 4.8]);
const pelvis = S([4.5, 7.0, 4.7], [0, 7.9, 5.2, { z: -0.2 }], [-3.5, 8.0, 5.4, { z: -0.4 }], [-6.5, 6.0, 4.4, { z: -0.2 }], [-8, 0, 0]);
// Limbs hang down their bone (-y). Rounded ends keep the joints closed.
const upper = S([2.6, 0, 0], [2.2, 2.3, 2.6], [0, 3.4, 3.6], [-4, 3.1, 3.3], [-11, 2.6, 2.8], [-17.5, 2.2, 2.3], [-19.3, 0, 0]);
const fore = S([1.6, 0, 0], [1.2, 1.7, 1.8], [0, 2.3, 2.4], [-4.5, 2.6, 2.6], [-14.5, 1.6, 1.9], [-15.8, 0, 0]);
const hand = S([0.8, 0, 0], [0.3, 1.1, 1.6], [-1.5, 1.1, 2.0], [-5, 1.0, 2.1], [-8.2, 0.8, 1.5], [-9.4, 0, 0]);
const thumb = put(S([0, 0.7, 0.7], [-3.6, 0.6, 0.6], [-4.2, 0, 0]), [0.2, -1.5, 1.6], [24, 0, -8]);
const thigh = S([3.2, 0, 0], [2.4, 3.6, 3.8], [0, 5.3, 5.4], [-7, 5.0, 5.1], [-17, 4.0, 4.0], [-23.5, 3.4, 3.5], [-25.6, 0, 0]);
const shin = S([2, 0, 0], [1.4, 2.6, 2.8], [0, 3.6, 3.6], [-6, 3.6, 3.7, { z: -0.7 }], [-14, 2.7, 2.8], [-21.5, 2.0, 2.2], [-22.8, 0, 0]);
const foot = S([-5, 2.5, 7.2, { z: 4 }], [-3.4, 2.7, 7.4, { z: 4 }], [-1.2, 2.4, 4.8, { z: 2 }], [1.2, 2.0, 2.2, { z: 0.2 }], [2, 0, 0]);

const parts = [
  P('head', 'skin', head), P('head', 'skin', nose), ...[ear, mirror(ear)].map((g) => P('head', 'skin', g)), P('head', 'skin', neck),
  P('chest', 'top', chest), P('spine', 'top', waist), P('hips', 'bottom', pelvis),
  ...both('arm', 'top', upper), ...both('arm', 'top', put(ball(3.5, 1), [0, 0.6, 0])), ...both('fore', 'skin', fore), ...both('hand', 'skin', hand), ...both('hand', 'skin', thumb),
  ...both('thigh', 'bottom', thigh), ...both('shin', 'bottom', shin), ...both('foot', 'shoes', foot),
];
export default { name: 'Proportion check', crease: 40, clear: [], parts };
