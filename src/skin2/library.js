// The pose library, written for the three base bodies with kit.js. Each entry: [id, name, (k) => ...]. `k` is the kit:
// trunk first, then the shapes of the hands, then feet, then arms (arms may touch what is already posed). [out, up, forward]; l is the figure's left.
import { Kit, V } from './kit.js';

const PALM = { in: [-1, 0, 0], down: [0, -1, 0], up: [0, 1, 0], front: [0, 0, 1], back: [0, 0, -1] };

/** Everyday poses. */
const BASIC = [
  ['ease', 'At ease', (k) => k.trunk({ pelvis: [0, 0, -3], spine: [0, 4, 6], look: [2, 14, 0] })
    .feet({ l: { x: 10, z: 3, turn: 26 }, r: { x: 6, z: -1, turn: 10 }, at: [-2.5, 0] }).relax('l', 0.3, 0.14).relax('r', 0.2, 0.02)],
  ['walk', 'Walking', (k) => k.trunk({ pelvis: [3, -6, 0], spine: [0, 14, 0], look: [0, 0, 0] })
    .feet({ l: { x: 5, z: 13, turn: 4, pitch: -14 }, r: { x: 5, z: -13, turn: 6, pitch: 32 }, at: [0, 0.5], drop: 0.6 })
    .hand('r', [0.12, -0.84, 0.46], PALM.in).hand('l', [0.2, -0.86, -0.4], PALM.in)],
  ['run', 'Running', (k) => k.trunk({ pelvis: [16, -8, 0], spine: [6, 20, 0], look: [4, 0, 0] }).hands({ l: 'fist', r: 'fist' })
    .feet({ r: { x: 4.5, z: -18, turn: 2, pitch: 48 }, at: [0, 2] }).kick('l', [0.05, -0.45, 0.9], [0, -0.92, -0.4], { toe: 5 })
    .bendArm('r', [0.2, -0.75, 0.62], [-0.25, 0.72, 0.65]).bendArm('l', [0.35, -0.55, -0.78], [0, -0.55, 0.84])],
  ['point', 'Pointing', (k) => k.trunk({ pelvis: [0, -8, 0], spine: [0, -14, 0], look: [0, -30, 0] }).hands({ r: 'point' })
    .feet({ l: { x: 8, z: -5, turn: 32 }, r: { x: 7, z: 6, turn: 14 } }).hand('r', [0.5, 0.06, 0.86], PALM.down).onHip('l')],
  ['hail', 'Hailing', (k) => k.trunk({ pelvis: [0, 0, 3], spine: [0, 0, 7], look: [-8, 22, 0] }).hands({ l: 'flat' })
    .feet({ l: { x: 7, z: 1, turn: 14 }, r: { x: 8, z: -2, turn: 16, pitch: 14 }, at: [2, 0] }).hand('l', [0.36, 0.9, 0.18], PALM.front, { elbow: [1, 0, 0] }).relax('r', 0.32, 0)],
  ['hips', 'Hands on hips', (k) => k.trunk({ pelvis: [-2, 0, 0], spine: [-3, 0, 0], look: [-4, 0, 0] })
    .feet({ l: { x: 11, z: 0, turn: 20 }, r: { x: 11, z: 0, turn: 20 } }).onHip('l').onHip('r')],
  ['carry', 'Carrying', (k) => k.trunk({ pelvis: [-5, 0, 0], spine: [-6, 0, 0], look: [4, 0, 0] })
    .feet({ l: { x: 7, z: 7, turn: 12 }, r: { x: 7, z: -6, turn: 16 }, drop: 0.6 })
    .hand('l', [0.02, -0.4, 0.68], PALM.up, { elbow: [0.4, -1, -0.5] }).hand('r', [0.02, -0.4, 0.68], PALM.up, { elbow: [0.4, -1, -0.5] })],
  ['kneel', 'Kneeling', (k) => k.trunk({ pelvis: [4, 0, 0], spine: [8, 0, 0], look: [8, 0, 0] })
    .kick('r', [0.05, -1, 0.06], [0, -0.03, -1], { toe: 62 }).kick('l', [0, 0, 1], [0, -1, 0]).sit('calf_r', 'foot_r').foot('l', { x: 8, z: 21, turn: 6 })
    .onKnee('l', -17.5, { gap: 0.2, dir: [0, -0.35, 1], elbow: [0.8, -0.7, -0.4] }).relax('r', 0.3, 0.1)],
  ['surrender', 'Hands up', (k) => k.trunk({ spine: [-4, 0, 0], look: [-4, 0, 0] }).hands({ l: 'flat', r: 'flat' })
    .feet({ l: { x: 9, z: 0, turn: 14 }, r: { x: 9, z: 0, turn: 14 } }).bendArm('l', [1, 0.02, 0.12], [0.08, 1, 0.1], PALM.front).bendArm('r', [1, 0.02, 0.12], [0.08, 1, 0.1], PALM.front)],
  ['salute', 'Salute', (k) => k.trunk({ spine: [-3, 0, 0], look: [-2, 0, 0] }).hands({ r: 'flat' })
    .feet({ l: { x: 5, z: 0, turn: 20 }, r: { x: 5, z: 0, turn: 20 } }).relax('l', 0.16, 0)
    .touch('r', 'head', k.in('head', 6.6), [0.8, 0, 0.6], [-0.78, 0.6, 0.12], { part: 'tip', gap: 1, palm: [-0.2, -0.45, 0.85], elbow: [1, -0.3, 0.35] })],
  ['wave', 'Waving', (k) => k.trunk({ pelvis: [0, 0, -3], spine: [0, 6, 7], look: [0, 10, -6] }).hands({ l: 'flat' })
    .feet({ l: { x: 9, z: 2, turn: 24 }, r: { x: 6, z: -1, turn: 10 }, at: [-2, 0] }).bendArm('l', [0.9, 0.1, 0.35], [0.34, 0.94, 0.1], PALM.front).relax('r')],
  ['cheer', 'Cheering', (k) => k.trunk({ pelvis: [-4, 0, 0], spine: [-12, 0, 0], look: [-24, 0, 0] })
    .feet({ l: { x: 12, z: 0, turn: 18 }, r: { x: 12, z: 0, turn: 18 } }).hand('l', [0.42, 0.88, 0.12], PALM.front, { elbow: [1, 0, 0.2] }).hand('r', [0.42, 0.88, 0.12], PALM.front, { elbow: [1, 0, 0.2] })],
  ['think', 'Thinking', (k) => k.trunk({ pelvis: [0, 0, -3], spine: [4, -4, 4], look: [8, -10, -5] }).feet({ l: { x: 8, z: 4, turn: 24 }, r: { x: 6, z: -1, turn: 12 }, at: [-2, 0] })
    .touch('r', 'head', k.in('head', 0.4), [0, -0.3, 1], [-0.25, 0.9, -0.2], { part: 'tip', gap: 1.4, palm: [-0.35, 0.2, -1], elbow: [1, -0.5, 0.9] }).onHip('l')],
  ['shrug', 'Shrugging', (k) => k.trunk({ spine: [-2, 0, 0], look: [2, 0, 12] })
    .feet({ l: { x: 8, z: 1, turn: 16 }, r: { x: 8, z: -1, turn: 16 } })
    .bendArm('l', [0.42, -0.9, 0.05], [0.72, 0.28, 0.62], PALM.up, [0.95, 0.05, 0.4]).bendArm('r', [0.42, -0.9, 0.05], [0.72, 0.28, 0.62], PALM.up, [0.95, 0.05, 0.4])],
  ['lookout', 'Lookout', (k) => k.trunk({ pelvis: [6, 0, 0], spine: [6, -8, 0], look: [2, -16, 0] }).hands({ r: 'flat' })
    .feet({ l: { x: 7, z: 9, turn: 10 }, r: { x: 7, z: -7, turn: 20, pitch: 12 }, at: [0, 3], drop: 0.5 }).onHip('l')
    .touch('r', 'head', k.in('head', 6.8, 0, 0), [0.2, 0, 1], [-1, 0.12, 0.25], { part: 'tip', gap: 1.5, palm: [0, -1, 0.1], elbow: [1, -0.35, 0.4] })],
  ['sneak', 'Sneaking', (k) => k.trunk({ pelvis: [22, 0, 0], spine: [26, 0, 0], look: [6, 0, 0] })
    .feet({ l: { x: 6, z: 14, turn: 4, pitch: 26 }, r: { x: 6, z: -9, turn: 8, pitch: 36 }, at: [0, -1], drop: 9 })
    .bendArm('l', [0.25, -0.7, 0.65], [-0.2, 0.75, 0.62], PALM.down, [-0.1, -0.55, 0.85]).bendArm('r', [0.25, -0.75, 0.5], [-0.2, 0.7, 0.7], PALM.down, [-0.1, -0.6, 0.8])],
  ['sit', 'Sitting', (k) => {
    k.trunk({ pelvis: [-38, 0, 0], spine: [16, 0, 0], look: [2, 8, 0] }).hands({ l: 'flat', r: 'flat' }).kick('l', [0.1, 0.6, 1], [0, -1, 0.5]).kick('r', [0.1, 0.6, 1], [0, -1, 0.5]).sit('pelvis');
    for (let n = 0; n < 2; n++) k.sit('pelvis', 'thigh_l', 'thigh_r').foot('l', { x: 7, z: 27, turn: 8 }).foot('r', { x: 7, z: 23, turn: 10 });
    for (const s of 'lr') k.lean(s, [0.35, 0, -1], { fingers: [0.7, 0, -0.7], elbow: [0.4, 0.2, -1] });
  }],
  ['kick', 'Kicking', (k) => k.trunk({ pelvis: [-16, 0, 0], spine: [6, 0, 0], look: [2, 0, 0] }).hands({ l: 'fist', r: 'fist' })
    .feet({ l: { x: 3, z: -1, turn: 24 }, at: [0.5, -3], drop: 0.8 }).kick('r', [0, 0.2, 1], [0, 0.32, 1], { toe: 0 })
    .bendArm('l', [0.35, -0.7, 0.6], [-0.2, 0.7, 0.68]).bendArm('r', [0.75, -0.5, -0.45], [0.3, -0.5, 0.6])],
  ['guard', 'Fists up', (k) => k.trunk({ pelvis: [6, -22, 0], spine: [8, -8, 0], look: [6, 0, 0] }).hands({ l: 'fist', r: 'fist' })
    .feet({ l: { x: 6, z: 9, turn: 8 }, r: { x: 8, z: -8, turn: 42, pitch: 14 }, drop: 3 })
    .bendArm('l', [0.12, -0.55, 0.82], [-0.2, 0.93, 0.35]).bendArm('r', [0.62, -0.75, 0.5], [-0.5, 0.85, 0.42])],
  ['throw', 'Throwing', (k) => k.trunk({ pelvis: [-8, -34, 0], spine: [-8, -26, 0], look: [-4, 0, 0] })
    .feet({ l: { x: 5, z: 15, turn: 6, pitch: -14 }, r: { x: 6, z: -11, turn: 60 }, at: [-1, -4], drop: 2 })
    .bendArm('r', [0.75, 0.15, -0.65], [0.1, 0.95, -0.35], PALM.front).hand('l', [0.05, 0.22, 0.94], PALM.down)],
  ['shamble', 'Shambling', (k) => k.trunk({ pelvis: [6, 6, 0], spine: [14, 6, 8], look: [16, 0, 24] })
    .feet({ l: { x: 7, z: 10, turn: 14 }, r: { x: 6, z: -11, turn: -14, pitch: 28 }, at: [0, 1], drop: 1 })
    .hand('l', [0.04, 0.05, 0.96], PALM.down, { fingers: [0, -0.7, 0.7] }).hand('r', [0.08, -0.22, 0.86], PALM.down, { fingers: [0, -0.85, 0.5] })],
  ['disco', 'Disco', (k) => k.trunk({ pelvis: [0, 0, 7], spine: [0, 0, -16], look: [-14, -30, 0] }).hands({ r: 'point' })
    .feet({ l: { x: 14, z: 2, turn: 34 }, r: { x: 5, z: 0, turn: 14 }, at: [2.5, 0] }).hand('r', [0.62, 0.76, 0.16], PALM.front, { elbow: [1, 0, -0.2] }).onHip('l')],
  ['juggle', 'Juggling', (k) => k.trunk({ spine: [-4, 0, 0], look: [-24, 0, 0] })
    .feet({ l: { x: 8, z: 1, turn: 14 }, r: { x: 8, z: -1, turn: 14 }, drop: 0.5 })
    .bendArm('l', [0.2, -0.97, 0.12], [0.1, 0.35, 0.93], PALM.up, [0, 0.1, 1]).bendArm('r', [0.2, -0.97, 0.12], [0.1, -0.12, 1], PALM.up, [0, 0.1, 1])],
  ['crawl', 'Crawling', (k) => {
    k.fit(80, 100, (tilt) => {      // the chest as low as the arms need it
      k.trunk({ pelvis: [tilt, 0, 0], spine: [-6, 0, 0], look: [22, 0, 0] }).hands({ l: 'flat', r: 'flat' }).kick('l', [0.02, -1, 0.28], [0, -0.06, -1], { toe: 70 }).kick('r', [0.02, -1, -0.18], [0, -0.06, -1], { toe: 70 }).sit('calf_l', 'calf_r', 'foot_l', 'foot_r');
      for (const [s, f] of [['l', -1], ['r', 1]]) k.lean(s, [0.1, 0, f], { elbow: [0.5, 0.1, -0.9] });
      return 0.1 - k.short.hand_l - k.short.hand_r;
    });
  }],
  ['ninja', 'Ninja run', (k) => k.trunk({ pelvis: [38, 0, 0], spine: [16, 0, 0], look: [10, 0, 0] }).hands({ l: 'flat', r: 'flat' })
    .feet({ r: { x: 4, z: -22, turn: 2, pitch: 52 }, at: [0, 0] }).kick('l', [0.05, -0.35, 0.94], [0, -0.85, -0.5], { toe: 10 })
    .hand('l', [0.26, 0.1, -0.95], [-0.5, 1, 0], { elbow: [1, 0.8, 0] }).hand('r', [0.26, 0.1, -0.95], [-0.5, 1, 0], { elbow: [1, 0.8, 0] })],
  ['bow', 'Bowing', (k) => k.trunk({ pelvis: [34, 0, 0], spine: [22, 0, 0], look: [52, 0, 0] }).hands({ l: 'flat', r: 'flat' })
    .feet({ l: { x: 5, z: 6, turn: 8 }, r: { x: 6, z: -5, turn: 24 }, at: [0, -5] })
    .touch('r', 'spine_02', k.in('spine_02', 1), [0, 0, 1], [-1, 0.1, 0], { elbow: [1, -0.4, 0.2] }).hand('l', [0.72, 0.1, -0.62], PALM.back, { elbow: [0, 0.6, -1] })],
];

/** The silly ones. */
const FUN = [
  ['dab', 'Dab', (k) => k.trunk({ pelvis: [2, 0, 3], spine: [10, -10, 10], look: [38, -42, 10] }).hands({ l: 'flat', r: 'flat' })
    .feet({ l: { x: 10, z: 2, turn: 20 }, r: { x: 9, z: 0, turn: 20 }, drop: 1.5 })
    .hand('l', [0.8, 0.55, 0.18], PALM.down).bendArm('r', [0.45, 0.3, 1], [-0.8, 0.6, 0.1], PALM.down)],
  ['egypt', 'Walk like an Egyptian', (k) => k.trunk({ look: [0, 68, 0] }).hands({ l: 'flat', r: 'flat' })
    .feet({ l: { x: 11, z: 2, turn: 70 }, r: { x: 11, z: -2, turn: -62, pitch: 20 }, drop: 2 })
    .bendArm('l', [1, -0.05, 0.1], [0.08, 1, 0.1], PALM.up, [1, 0.12, 0]).bendArm('r', [1, -0.05, 0.05], [0.1, -1, 0.05], PALM.down, [1, -0.05, 0])],
  ['flex', 'Muscle man', (k) => k.trunk({ pelvis: [-4, 0, 0], spine: [-8, 0, 0], look: [0, 24, 0] }).hands({ l: 'fist', r: 'fist' })
    .feet({ l: { x: 11, z: 1, turn: 26 }, r: { x: 11, z: -1, turn: 26 }, drop: 1 })
    .bendArm('l', [1, 0.14, 0.15], [-0.3, 0.94, 0.08], [-0.85, -0.5, 0], [-0.6, 0.8, 0.05]).bendArm('r', [1, 0.14, 0.15], [-0.3, 0.94, 0.08], [-0.85, -0.5, 0], [-0.6, 0.8, 0.05])],
  ['crane', 'Crane kick', (k) => k.trunk({ spine: [-2, 0, 0], look: [0, 0, 0] })
    .feet({ l: { x: 2.5, z: 0, turn: 10 }, at: [0.5, 0], drop: 0.6 }).kick('r', [0.12, 0.12, 1], [0, -0.95, -0.25], { toe: 45 })
    .bendArm('l', [0.9, 0.35, 0.15], [0.55, 0.8, 0.1], PALM.down, [0.75, -0.65, 0.1]).bendArm('r', [0.9, 0.35, 0.15], [0.55, 0.8, 0.1], PALM.down, [0.75, -0.65, 0.1])],
  ['hero', 'Hero landing', (k) => {
    k.trunk({ pelvis: [54, 0, 10], spine: [22, 10, 10], look: [8, 0, 0] }).hands({ l: 'flat', r: 'flat' }).kick('l', [0.3, -0.36, 0.84], [0.05, -0.14, -1], { toe: 40 }).sit('calf_l', 'foot_l').foot('r', { x: 18, z: 11, turn: 40, knee: [1, 0.6, 0.8] });
    k.lean('r', [-0.35, 0, 1], { straight: 0.92, fingers: [-0.4, 0, 1], elbow: [1, 0.2, 0] });
    k.hand('l', [0.7, 0.42, -0.5], PALM.back, { elbow: [0, 0.6, -1] });
  }],
  ['surf', 'Surfing', (k) => k.trunk({ pelvis: [14, -48, 0], spine: [12, -10, 0], look: [4, 8, 0] }).hands({ l: 'flat', r: 'flat' })
    .feet({ l: { x: 19, z: 0, turn: -30 }, r: { x: 15, z: -3, turn: 44 }, drop: 7 })
    .hand('l', [0.88, 0.22, 0.2], PALM.down).hand('r', [0.78, 0.4, -0.3], PALM.down)],
  ['guitar', 'Air guitar', (k) => {
    k.trunk({ pelvis: [-14, 0, 0], spine: [-14, 0, 6], look: [-32, 14, 0] }).feet({ l: { x: 13, z: 6, turn: 26 }, r: { x: 12, z: -4, turn: 26 }, at: [0, 3], drop: 5 })
      .bendArm('l', [0.62, -0.62, 0.48], [0.45, 0.55, 0.7], [-0.75, 0.1, -0.65], [-0.1, 0.8, 0.2]).touch('r', 'pelvis', k.in('pelvis', 6), [0.25, 0, 1], [-0.75, -0.65, 0], { gap: 2.2, elbow: [1, -0.1, -0.2] });
  }],
  ['chicken', 'Chicken dance', (k) => {
    k.trunk({ pelvis: [16, 0, 0], spine: [8, 0, 0], look: [-4, 0, 0] }).feet({ l: { x: 8, z: 0, turn: 34 }, r: { x: 8, z: 0, turn: 34 }, drop: 6 });
    for (const s of 'lr') k.touch(s, 'spine_02', k.in('spine_02', 2), [1, 0, 0.1], [-0.15, -0.5, 0.9], { gap: 1.8, elbow: [1, 0.7, -0.1] });
  }],
  ['robot', 'The robot', (k) => k.trunk({ look: [0, -32, 0] }).hands({ l: 'flat', r: 'flat' }).feet({ l: { x: 7, z: 2, turn: 0 }, r: { x: 7, z: -2, turn: 0 } })
    .bendArm('l', [1, 0, 0.02], [0.02, -1, 0.02], PALM.back).bendArm('r', [0.16, -1, 0], [0, 0.02, 1], PALM.in)],
  ['floss', 'Flossing', (k) => k.trunk({ pelvis: [0, 0, 9], spine: [2, 0, -14], look: [0, 0, 0] }).hands({ l: 'fist', r: 'fist' })
    .feet({ l: { x: 9, z: 0, turn: 10 }, r: { x: 9, z: 0, turn: 10 }, at: [3.5, 0], drop: 1 })
    .hand('l', [-0.42, -0.7, 0.58], PALM.back, { elbow: [1, 0, 0.2] }).hand('r', [0.62, -0.68, -0.32], PALM.in, { elbow: [1, 0, -0.4] })],
  ['zen', 'Meditating', (k) => {
    k.trunk({ pelvis: [-4, 0, 0], spine: [4, 0, 0], look: [6, 0, 0] });
    for (const [s, f] of [['l', 0.12], ['r', 0.45]]) k.fit(-0.3, 0.6, (up) => {      // the feet no lower than the seat
      k.kick(s, [0.82, 0, 0.62], [-0.9, up, f], { toe: 30, knee: [1, 0, 0] }); return k.lowest('foot_' + s, 'calf_' + s) - k.lowest('pelvis', 'thigh_' + s) - 0.1;
    });
    k.sit('pelvis', 'thigh_l', 'thigh_r');
    for (const s of 'lr') k.place(s, k.body.at('calf_' + s).lerp(k.body.at('thigh_' + s), 0.18).add(V(0, 5 * k.u, 0)), { palm: [-0.3, 1, 0], fingers: [0.5, 0, 0.8], elbow: [0.05, -1, 0.1], part: 'wrist' });
  }],
  ['ballet', 'Ballerina', (k) => k.trunk({ spine: [-3, 0, 0], look: [-4, 16, 0] })
    .feet({ l: { x: 1.5, z: 0, turn: 22, pitch: 58 }, at: [0, 0], straight: 0.998 }).kick('r', [0.86, -0.42, 0.3], [-0.88, -0.62, -0.02], { toe: 62, knee: [1, 0, 0] })
    .bendArm('l', [0.72, 0.68, 0.2], [-0.55, 0.82, 0.1], PALM.down).bendArm('r', [0.72, 0.68, 0.2], [-0.55, 0.82, 0.1], PALM.down)],
  ['handstand', 'Handstand', (k) => {
    k.trunk({ pelvis: [180, 0, 0], spine: [-6, 0, 0], look: [148, 0, 0] }).hands({ l: 'flat', r: 'flat' });
    k.kick('l', [0.14, 0.95, 0.12], [0.05, 0.6, 0.8], { toe: 40, knee: [0, 1, 0.2] }).kick('r', [0.14, 0.95, -0.25], [0.12, 0.9, -0.35], { toe: 50 });
    for (const s of 'lr') k.hand(s, [-0.12, -0.99, 0], PALM.down, { elbow: [1, 0, 0], fingers: [0.15, 0, 1] });
    k.spin(180);
  }],
  ['faceplant', 'Face plant', (k) => {
    k.trunk({ pelvis: [122, 0, 0], spine: [-10, 0, 0], look: [98, 0, 0] }).hands({ l: 'flat', r: 'flat' }).sit('head', 'spine_03', 'neck_01').knees({ l: [0.2, -0.1], r: [0.26, 0.05] });
    for (const s of 'lr') k.lean(s, [0.3, 0, -1], { palm: PALM.up, fingers: [0.15, 0, -1], elbow: [1, 0.6, 0] });
  }],
  ['sprinkler', 'Sprinkler', (k) => k.trunk({ pelvis: [2, 10, 0], spine: [2, 14, 0], look: [0, 40, 0] }).hands({ l: 'flat', r: 'flat' })
    .feet({ l: { x: 10, z: 2, turn: 26 }, r: { x: 9, z: -1, turn: 18 }, drop: 2.5 }).hand('l', [0.55, 0.08, 0.82], PALM.down)
    .touch('r', 'head', k.in('head', 5), [0.75, 0, -0.65], [-0.4, 0.3, -0.75], { elbow: [1, 0.25, 0.1] })],
  ['trex', 'T. rex', (k) => k.trunk({ pelvis: [30, 0, 0], spine: [8, 0, 0], look: [-6, 0, 0] })
    .feet({ l: { x: 8, z: -2, turn: 12 }, at: [1.5, -4], drop: 4 }).kick('r', [0.25, -0.25, 1], [0, -1, 0.05], { toe: -15 })
    .bendArm('l', [0.22, -0.95, 0.1], [-0.15, 0.55, 0.82], PALM.down, [-0.15, -0.8, 0.55]).bendArm('r', [0.22, -0.95, 0.1], [-0.15, 0.55, 0.82], PALM.down, [-0.15, -0.8, 0.55])],
  ['facepalm', 'Facepalm', (k) => k.trunk({ pelvis: [0, 0, -3], spine: [12, 0, 4], look: [26, -6, -4] })
    .feet({ l: { x: 9, z: 3, turn: 24 }, r: { x: 6, z: -1, turn: 12 }, at: [-2, 0] }).onHip('l')
    .touch('r', 'head', k.in('head', 3.6), [0, 0.4, 1], [-0.25, 1, 0], { gap: -0.4, elbow: [0.45, -1, 0.3] })],
  ['sumo', 'Sumo stomp', (k) => k.trunk({ pelvis: [22, 0, 14], spine: [8, 0, -4], look: [0, 0, 4] })
    .feet({ r: { x: 8, z: 0, turn: 40 }, at: [-6, -2], drop: 4 }).kick('l', [1, 0.12, 0.35], [0.35, -1, 0.05], { toe: 0, knee: [1, 0, 0.4] })
    .onKnee('r', -12.5, { gap: 0.2, dir: [0, -0.4, 1] }).onKnee('l', -17, { gap: 0.4, fingers: [-0.75, -0.65, 0], elbow: [0.8, 0.1, -0.8] })],
  ['splits', 'The splits', (k) => k.trunk({ pelvis: [6, 0, 0], spine: [-8, 0, 0], look: [-8, 0, 0] })
    .fit(-0.1, 0.3, (up) => { for (const s of 'lr') k.kick(s, [1, up, 0.12], [1, up, 0.12], { toe: 40, knee: [0, 1, 0.3] }); return k.lowest('foot_l', 'foot_r') - k.lowest('pelvis', 'thigh_l', 'thigh_r'); })      // sitting right down
    .hand('l', [0.55, 0.8, 0.12], PALM.front, { elbow: [1, 0, 0] }).hand('r', [0.55, 0.8, 0.12], PALM.front, { elbow: [1, 0, 0] })],
  ['lounge', 'Lounging', (k) => {
    k.trunk({ pelvis: [0, 0, 90], spine: [0, 0, -34], look: [0, 0, 24] }).kick('r', [-1, 0, 0.12], [-1, -0.05, -0.1], { toe: 40 });
    k.fit(0.1, 1.4, (up) => { k.kick('l', [0.72, up, 0.35], [0.3, -1, 0.1], { toe: 20 }); return k.lowest('foot_l') - k.lowest('pelvis', 'thigh_r', 'calf_r', 'foot_r'); });      // that foot on the floor too
    k.touch('r', 'head', k.in('head', 3.5), [1, 0, 0], [0.1, 1, -0.35], { elbow: [0.1, -1, 0.1] }).onKnee('l', -16, { gap: 0.3, dir: [0, -0.6, 1], elbow: [0, 0.3, -1] });
  }],
];

export const LIST = [...BASIC.map((p) => [...p, 'basic']), ...FUN.map((p) => [...p, 'fun'])];
/** Every pose on this body: [{id, name, group, pose}]. */
export function poses(poser) {
  return LIST.map(([id, name, make, group]) => ({ id, name, group, pose: posed(poser, make) }));
}
const posed = (poser, make) => { const k = new Kit(poser); make(k); return k.done(); };
/** The same, but each pose is worked out when it is first asked for (`ready` says whether it has been). */
export function posesLater(poser) {
  return LIST.map(([id, name, make, group]) => { let p; return { id, name, group, get ready() { return !!p; }, get pose() { return (p ??= posed(poser, make)); } }; });
}
