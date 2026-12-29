import { Euler, Quaternion, Vector3 } from 'three';
import { HIP_Y, LEG, makePose, reach, Rig } from './rig.js';
import { MORE } from './poses-more.js';

// Degrees. Arms and legs: [forward is negative, turn, outwards].
// `plant` gets the solver, for poses that must touch something in particular.
const P = (name, o, plant) => {
  const pose = makePose(o);
  if (!plant) return { name, air: 0, pose };
  const rig = new Rig().set(pose);
  plant(rig);
  return { name, air: 0, pose: rig.get() };
};
const tip = (x, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(...[x, y, z].map((d) => (d * Math.PI) / 180), 'YXZ'));
const move = (rig, y, x = 0, z = 0) => { rig.bones.hips.position.set(x, y, z); rig.group.updateMatrixWorld(true); };
const SOLE = [[4, -5, -5.4], [-4, -5, -5.4], [4, -5, 8], [-4, -5, 8], [2, -5, 10.2], [-2, -5, 10.2]].map((p) => new Vector3(...p));
/** Put a foot down at (x, z), heel or toe first if pitched, or `up` in the air. */
const foot = (rig, s, x, z, turn = 0, pitch = 0, up = 0) => {
  const q = tip(pitch, turn), y = up - Math.min(...SOLE.map((p) => p.clone().applyQuaternion(q).y));
  for (let i = 0; i < 6; i++) reach(rig, 'leg', s, new Vector3(x, y, z));
  rig.aim('foot' + s, q);
};
const hand = (rig, s, x, y, z) => { for (let i = 0; i < 12; i++) reach(rig, 'arm', s, new Vector3(x, y, z)); };

export const POSES = {
  ease: P('At ease', { hips: [0, 0, 3], spine: [0, 0, -3], head: [0, 14, 0], armL: [4, 0, 14], elbowL: 16, armR: [2, 0, 12], elbowR: 14 }, (rig) => {
    move(rig, HIP_Y - 0.8); foot(rig, 'L', 9, 3, 24); foot(rig, 'R', -5.5, 0, -8);
  }),
  walk: P('Walking', { spine: [3, 6, 0], chest: [2, 8, 0], head: [-2, -8, 0], armL: [26, 0, 10], elbowL: 18, armR: [-30, 0, 9], elbowR: 30 }, (rig) => {
    move(rig, HIP_Y - 2.6); foot(rig, 'L', 5, 12, 4, -6); foot(rig, 'R', -5, -13, -6, 24);
  }),
  run: P('Running', { hips: [10, 0, 0], spine: [8, -10, 0], chest: [6, -12, 0], head: [-18, 20, 0], armL: [-46, 0, 12], elbowL: 92, armR: [48, 0, 16], elbowR: 84 }, (rig) => {
    move(rig, HIP_Y - 1.5); foot(rig, 'R', -4.5, 9, -2); foot(rig, 'L', 5, -24, 4, 62, 13);
  }),
  point: P('Pointing', { spine: [0, 6, 0], chest: [0, 10, 0], head: [0, -38, 0], armR: [-84, 0, 34], elbowR: 2, armL: [6, 0, 18], elbowL: 20 }, (rig) => {
    move(rig, HIP_Y - 1.4); foot(rig, 'L', 9, -4, 30); foot(rig, 'R', -8, 5, -12);
  }),
  hail: P('Hailing', { spine: [0, 0, -3], chest: [0, 0, -4], head: [-10, 16, 0], armL: [-12, 0, 156], elbowL: 14, armR: [2, 0, 14], elbowR: 14 }, (rig) => {
    move(rig, HIP_Y - 1); foot(rig, 'L', 8, 2, 14); foot(rig, 'R', -7, -1, -14);
  }),
  hips: P('Hands on hips', { spine: [-2, 0, 0], head: [2, 0, 0] }, (rig) => {
    move(rig, HIP_Y - 1.4); foot(rig, 'L', 9, 1, 18); foot(rig, 'R', -9, 1, -18);
    for (const [s, x] of [['L', 1], ['R', -1]]) { rig.aim('arm' + s, tip(38, 0, 46 * x)); hand(rig, s, 12.4 * x, 53, 2); rig.aim('hand' + s, tip(-20, 0, -38 * x)); }
  }),
  carry: P('Carrying', { spine: [-3, 0, 0], chest: [-3, 0, 0], head: [8, 0, 0], armL: [-10, -8, 8], elbowL: 84, armR: [-10, -8, 8], elbowR: 84 }, (rig) => {
    move(rig, HIP_Y - 1.6); foot(rig, 'L', 7, 6, 10); foot(rig, 'R', -7, -5, -14);
  }),
  kneel: P('Kneeling', { hips: [6, 0, 0], spine: [8, 0, 0], chest: [6, 0, 0], head: [4, 0, 0] }, (rig) => {
    move(rig, LEG[0] + 5.4, 0, 0); foot(rig, 'L', 8, 17, 8);
    rig.aim('thighR', tip(4, -6)); rig.aim('shinR', tip(99, -6)); rig.aim('footR', tip(108, -6));
    hand(rig, 'L', 7, 30, 19); hand(rig, 'R', -9, 26, 14);
  }),
  surrender: P('Hands up', { spine: [-2, 0, 0], head: [-4, 0, 0], armL: [-8, 0, 98], elbowL: 78, armR: [-8, 0, 98], elbowR: 78 }, (rig) => {
    for (const [s, x] of [['L', 1], ['R', -1]]) { rig.aim('arm' + s, tip(0, 0, 86 * x).multiply(tip(0, 90 * x))); }
    move(rig, HIP_Y - 1.2); foot(rig, 'L', 8, 1, 12); foot(rig, 'R', -8, 1, -12);
  }),
  ...MORE,
};
export const STAND = { name: 'Stand', air: 0, pose: makePose({ armL: [0, 0, 10], armR: [0, 0, 10], elbowL: 10, elbowR: 10, thighL: [0, 8, 2], thighR: [0, 8, 2] }) };
