// A second batch of presets. Merged into POSES once the new figure style lands.
import { Euler, Quaternion, Vector3 } from 'three';
import { HIP_Y, LEG, makePose, reach, Rig } from './rig.js';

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
const foot = (rig, s, x, z, turn = 0, pitch = 0, up = 0) => {
  const q = tip(pitch, turn), y = up - Math.min(...SOLE.map((p) => p.clone().applyQuaternion(q).y));
  for (let i = 0; i < 6; i++) reach(rig, 'leg', s, new Vector3(x, y, z));
  rig.aim('foot' + s, q);
};
const hand = (rig, s, x, y, z, turn) => { for (let i = 0; i < 12; i++) reach(rig, 'arm', s, new Vector3(x, y, z)); if (turn) rig.aim('hand' + s, turn); };
const stance = (rig, drop = 1, w = 8) => { move(rig, HIP_Y - drop); foot(rig, 'L', w, 1, 12); foot(rig, 'R', -w, 0, -12); };

export const MORE = {
  salute: P('Salute', { head: [-4, 0, 0], armL: [0, 0, 7], elbowL: 6 }, (rig) => {
    move(rig, HIP_Y - 0.6); foot(rig, 'L', 6, 1, 16); foot(rig, 'R', -6, 1, -16);
    hand(rig, 'R', -9.5, 87, 8.5, tip(-8, 30, 80));
  }),
  wave: P('Waving', { spine: [0, 0, 3], chest: [0, 8, 3], head: [0, 12, -8], armR: [2, 0, 12], elbowR: 14 }, (rig) => {
    move(rig, HIP_Y - 1.2); foot(rig, 'L', 9, 2, 20); foot(rig, 'R', -6, -1, -8);
    hand(rig, 'L', 24, 92, 8, tip(0, 0, 18));
  }),
  cheer: P('Cheering', { spine: [-4, 0, 0], chest: [-6, 0, 0], head: [-16, 0, 0] }, (rig) => {
    stance(rig, 1.6, 10);
    hand(rig, 'L', 19, 104, 6); hand(rig, 'R', -19, 104, 6);
  }),
  think: P('Thinking', { spine: [2, 0, 0], head: [10, -10, -6], armL: [-20, 0, 8], elbowL: 70 }, (rig) => {
    move(rig, HIP_Y - 1); foot(rig, 'L', 7, 2, 14); foot(rig, 'R', -6, -1, -16);
    hand(rig, 'L', 2, 58, 14); hand(rig, 'R', -3, 76, 13, tip(-70, 0, 0));
  }),
  shrug: P('Shrugging', { head: [4, 0, 12] }, (rig) => {
    stance(rig, 1, 8);
    hand(rig, 'L', 22, 60, 12, tip(0, 0, 70)); hand(rig, 'R', -22, 60, 12, tip(0, 0, -70));
  }),
  lookout: P('Lookout', { spine: [6, 0, 0], chest: [4, -10, 0], head: [-14, -14, 0] }, (rig) => {
    move(rig, HIP_Y - 1.6); foot(rig, 'L', 8, 8, 8, -4); foot(rig, 'R', -7, -5, -16);
    hand(rig, 'R', -6, 90, 16, tip(-80, 20, 0));
    hand(rig, 'L', 12.4, 53, 2, tip(-20, 0, -38));
  }),
  sneak: P('Sneaking', { hips: [14, 0, 0], spine: [16, 0, 0], chest: [10, 0, 0], head: [-26, 0, 0] }, (rig) => {
    move(rig, HIP_Y - 10, 0, -2); foot(rig, 'L', 8, 13, 6); foot(rig, 'R', -7, -12, -10, 30);
    hand(rig, 'L', 12, 46, 22); hand(rig, 'R', -14, 44, -4);
  }),
  sit: P('Sitting', { hips: [-26, 0, 0], spine: [8, 0, 0], chest: [6, 0, 0], head: [6, 0, 0] }, (rig) => {
    move(rig, 9.5, 0, -6); foot(rig, 'L', 8, 22, 10); foot(rig, 'R', -8, 20, -10);
    hand(rig, 'L', 16.5, 4, -16); hand(rig, 'R', -16.5, 4, -16);
  }),
  kick: P('Kicking', { spine: [-10, 0, 0], chest: [-6, 0, 0], head: [10, 0, 0], armL: [0, 0, 60], elbowL: 20, armR: [-30, 0, 50], elbowR: 30 }, (rig) => {
    move(rig, HIP_Y - 1); foot(rig, 'L', 5.5, -3, 10);
    foot(rig, 'R', -6, 34, 0, -40, 40);
  }),
  guard: P('Fists up', { spine: [6, -14, 0], chest: [4, -10, 0], head: [6, 16, 0] }, (rig) => {
    move(rig, HIP_Y - 3.4); foot(rig, 'L', 7, 10, 20); foot(rig, 'R', -7, -8, -30);
    hand(rig, 'L', 6, 80, 20, tip(-60, 0, 0)); hand(rig, 'R', -6, 76, 15, tip(-60, 0, 0));
  }),
  throw: P('Throwing', { spine: [-2, -14, 0], chest: [-4, -18, 0], head: [0, 26, 0] }, (rig) => {
    move(rig, HIP_Y - 3.4); foot(rig, 'L', 8, 16, 10, -6); foot(rig, 'R', -8, -14, -30, 20);
    hand(rig, 'R', -20, 92, -14); hand(rig, 'L', 12, 74, 24);
  }),
  shamble: P('Shambling', { spine: [10, 0, 4], chest: [6, 6, 6], head: [16, 0, 24], armL: [-82, 0, 6], elbowL: 12, armR: [-70, 0, 4], elbowR: 24 }, (rig) => {
    move(rig, HIP_Y - 2.6); foot(rig, 'L', 7, 9, 14); foot(rig, 'R', -6, -12, -22, 26);
  }),
  disco: P('Disco', { hips: [0, 0, -6], spine: [0, 0, 8], chest: [0, 0, 6], head: [0, 0, -10] }, (rig) => {
    move(rig, HIP_Y - 1.5, 1.5); foot(rig, 'L', 15, 4, 30, 0); foot(rig, 'R', -4, -1, -8);
    hand(rig, 'R', -26, 104, 8); hand(rig, 'L', 13.6, 53, 2, tip(-20, 0, -38));
  }),
  juggle: P('Juggling', { head: [-22, 0, 0] }, (rig) => {
    stance(rig, 1.2, 7);
    hand(rig, 'L', 10, 64, 19, tip(-80, 0, 0)); hand(rig, 'R', -10, 64, 19, tip(-80, 0, 0));
  }),
  crawl: P('Crawling', { hips: [70, 0, 0], spine: [12, 0, 0], chest: [6, 0, 0], head: [-50, 0, 0] }, (rig) => {
    move(rig, LEG[0] + 4.5, 0, -6);
    for (const [s, x] of [['L', 1], ['R', -1]]) { rig.aim('thigh' + s, tip(0, 0, 2 * x)); rig.aim('shin' + s, tip(96)); rig.aim('foot' + s, tip(104)); }
    hand(rig, 'L', 11, 4, 30); hand(rig, 'R', -11, 4, 30);
  }),
  ninja: P('Ninja run', { hips: [26, 0, 0], spine: [22, 0, 0], chest: [16, 0, 0], head: [-46, 0, 0], armL: [76, 0, 12], elbowL: 4, armR: [76, 0, 12], elbowR: 4, handL: [30, 0, 0], handR: [30, 0, 0] }, (rig) => {
    move(rig, HIP_Y - 5, 0, -4); foot(rig, 'L', 5.5, 14, 4, -8); foot(rig, 'R', -5.5, -24, -4, 70, 12);
    // Arms dead straight out behind, a little raised, hands flat.
    for (const [s, x] of [['L', 1], ['R', -1]]) { rig.aim('arm' + s, tip(104, 0, 14 * x)); rig.aim('fore' + s, tip(104, 0, 12 * x)); rig.aim('hand' + s, tip(100, 0, 10 * x)); }
  }),
  bow: P('Bowing', { hips: [6, 0, 0], spine: [20, 0, 0], chest: [18, 0, 0], head: [20, 0, 0] }, (rig) => {
    move(rig, HIP_Y - 0.8, 0, -2); foot(rig, 'L', 6.4, 1, 12); foot(rig, 'R', -6.4, 1, -12);
    hand(rig, 'R', 2, 52, 14, tip(-60, 0, 80)); hand(rig, 'L', -2, 50, -12);
  }),
};
