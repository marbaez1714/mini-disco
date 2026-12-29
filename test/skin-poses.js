// Stress poses beyond the presets: every hinge at the rig's own limits (knee 150, elbow 148) and an arm straight up.
import { makePose } from '../src/rig.js';

export const EXTREME = {
  'squat-150': { name: 'Squat, knees and elbows at the limit', pose: makePose({ spine: [20, 0, 0], thighL: [-115, 0, 12], thighR: [-115, 0, 12], kneeL: 150, kneeR: 150, armL: [-175, 0, 10], elbowL: 148, armR: [-60, 0, 20], elbowR: 148 }) },
  'fold-150': { name: 'Folded up', pose: makePose({ hips: [60, 0, 0], thighL: [-30, 0, 4], kneeL: 150, thighR: [40, 0, 4], kneeR: 150, armL: [-20, 0, 70], elbowL: 148, armR: [30, 40, 5], elbowR: 148, handR: [60, 0, 0] }) },
};
