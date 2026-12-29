// node test/muster.mjs   (needs Chrome or Edge)
// The JSON control of the app (muster.mjs, src/skin2/control.js) against the real app in a browser: every command there is does what it says, what is wrong is refused
// with a reason and changes nothing, and the page reports no errors. Five browsers side by side.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { HELP } from '../src/skin2/control.js';
import { open, OUTSIDE } from '../muster.mjs';

const used = new Set(), out = resolve('test/tmp/muster'); let bad = 0;
const name = (c) => (typeof c === 'string' ? c : Object.keys(c)[0]);
/** The answers of these commands, which must all work. */
const good = (app) => async (...commands) => { commands.forEach((c) => used.add(name(c))); const r = await app.run(commands); assert.ok(r.ok, JSON.stringify([r.steps.at(-1), r.errors])); return r.steps; };
/** This command must be refused, for this reason, and leave the figure as it was. */
const refused = (app) => async (command, why) => {
  const [before] = (await app.run('figure')).steps, r = await app.run([command, 'state']), [after] = (await app.run('figure')).steps;
  assert.equal(r.ok, false, `${JSON.stringify(command)} was not refused`); assert.equal(r.steps.length, 1, 'it went on after a mistake'); assert.match(r.steps[0].error, why); assert.deepEqual(after, before, `${JSON.stringify(command)} changed the figure`);
};
const bare = ({ do: _, ok, changed, ...rest }) => rest;

const PARTS = {
  async 'figure and clothes'(app) {
    const go = good(app), no = refused(app);
    await go({ add: ['tshirt', 'trousers'] }, { expect: { wear: ['tshirt', 'trousers'], undo: 2 } }, { remove: 'tshirt' }, { wear: ['jacket', 'shorts'] }, { expect: { wear: ['shorts', 'jacket'], undo: 4 } }, 'undo', { expect: { wear: ['trousers'], redo: 1 } }, 'redo', { expect: { wear: ['shorts', 'jacket'] } });
    await go({ hold: { l: 'mug', r: 'stick' } }, { expect: { props: { l: { '>': -1 } } } }).then(() => assert.fail('a wrong expect passed'), (e) => assert.match(e.message, /props\.l is/));
    const [{ props }] = await go({ hold: { l: 'mug:rim' } }); assert.equal(props.l, 'mug:rim'); assert.match(props.r, /^stick:/); await go('mirror', { expect: { props: { r: 'mug:rim' } } }, { hold: { l: '', r: '' } }, { expect: { props: { l: '', r: '' } } });
    await go({ tab: 'props' }, { hand: 'l' }, { click: 'Mug' }, { expect: { props: { l: 'mug:handle' }, undo: 9 } }, { click: 'Mug' }, { expect: { props: { l: '', r: '' }, undo: 10, said: 'Left hand: nothing' } }, 'undo', { expect: { props: { l: 'mug:handle' } } }, { hold: { l: '' } });      // a click on what the hand holds takes it off
    await go({ wear: ['zombie', 'tshirt'] }, { limbs: { arm_r: 'none', leg_l: 'half' } }, { expect: { limbs: { arm_r: 'none', leg_l: 'half' }, lowest: 0 } }); await no({ hold: { r: 'mug' } }, /hand is gone/); await no({ drag: { handle: 'elbow_r', by: [1, 0, 0] } }, /no elbow_r/);
    await go({ wear: ['mascot'] }, { eyes: { gaze_l: 'up' } }, { expect: { eyes: { gaze_l: 'up' } } }, 'eyes', 'boop', { wear: [] }, { shape: { legs: 110, head: 120 } }, { expect: { shape: { legs: 110, head: 120 } } }, { shape: null }, { expect: { shape: {}, wear: [] } });
    for (const [c, why] of [[{ add: 'tshrt' }, /Did you mean tshirt/], [{ add: 'leg_l-half' }, /"limbs"/], [{ remove: 'boots' }, /not worn/], [{ wear: 'tshirt' }, /list/], [{ wear: ['tshirt', 'nothing-like-it'] }, /No garment/], [{ hold: { l: 'mug:sideways' } }, /grip of the mug/], [{ hold: { x: 'mug' } }, /field of hold/],
      [{ shape: { legs: 300 } }, /from 80 to 120/], [{ shape: { legs: '110' } }, /number/], [{ limbs: { arm_l: 'none' } }, /Put one on first/], ['eyes', /Put one on first/], ['boop', /Nothing to boop/], [{ body: 'Robot' }, /No body/], [{ name: '' }, /A name/], [{ figure: { wear: ['tshirt'], pose: 'nope' } }, /No pose/],
      ['fly', /No command/], [{ pose: 'walk', wear: [] }, /A command is/], [null, /A command is/], [{ undo: 3 }, /takes nothing/]]) await no(c, why);
  },
  async 'poses, view and export'(app) {
    const go = good(app), no = refused(app);
    await go({ pose: 'walk' }, { expect: { pose: 'walk', varied: false } }, { seed: 7 }); const twice = []; for (let i = 0; i < 2; i++) twice.push(bare((await go({ pose: 'walk' }, { seed: 7 }, 'vary', { expect: { pose: 'walk', varied: true } }, 'figure')).at(-1)));
    assert.deepEqual(twice[0].pose, twice[1].pose, 'the same seed gave another version');
    const shuffled = []; for (let i = 0; i < 2; i++) shuffled.push(bare((await go({ wear: [] }, { hold: { l: '', r: '' } }, 'stand', 'state', { seed: 3 }, 'shuffle')).at(-1))); assert.deepEqual(shuffled[0], shuffled[1], 'the same seed gave another shuffle'); await go({ seed: null }, { wear: [] }, { hold: { l: '', r: '' } }, 'stand');
    const [, drag] = await go('stand', { drag: { handle: 'hand_l', by: [8, 15, 6] } }); drag.to.forEach((v, i) => assert.ok(Math.abs(v - drag.from[i] - [8, 15, 6][i]) < 5, `the hand went to ${drag.to} from ${drag.from}`));
    const [{ turned }, far] = await go({ turn: { part: 'head', by: 20 } }, { turn: { part: 'head', by: 300, axis: [0, 1, 0] } }); assert.equal(turned, 20); assert.ok(far.turned > 0 && far.turned < 120, `the head turned ${far.turned}`);
    // the same with the real mouse: the dot of a hand, dragged on the page
    const [, , { hand_r: at }] = await go('stand', { view: 'front' }, 'where'), [{ at: end }, , { hand_r: now }] = await go({ mouse: ['hand_r', [at.page[0] - 60, at.page[1] - 80]] }, { expect: { pose: 'custom' } }, 'where'); assert.ok(Math.hypot(now.page[0] - end[0], now.page[1] - end[1]) < 40, `the dot is at ${now.page}, the mouse at ${end}`);
    await go({ key: 'ctrl+z' }, { expect: { pose: 'stand' } }, { select: 'upperarm_l' }, { expect: { selected: 'upperarm_l' } }, { key: 'Escape' }, { expect: { selected: null } }, { view: { yaw: 90, pitch: 10, dist: 300 } }, { expect: { view: { yaw: 90, pitch: 10, dist: 300 } } });
    await go({ look: 'comic' }, { tab: 'poses' }, { hand: 'l' }, { screen: 'export' }, { expect: { screen: 'export', look: 'unpainted' } }); await no({ pose: 'walk' }, /Export screen is open/); await go({ screen: 'main' }, { expect: { screen: 'main', look: 'comic', tab: 'poses', hand: 'l' } });
    const [stl, shot, picture] = await go({ export: { file: 'a.stl' } }, { screenshot: 'a.png' }, { picture: { file: 'b.png', yaw: 90, width: 200, height: 300 } }, 'state'); assert.ok(stl.solid && stl.pieces === 1); assert.ok(Math.abs(stl.mm.high - 32) < 0.3, `standing it is ${stl.mm.high} mm`);
    const b = readFileSync(stl.file); assert.equal(b.length, 84 + 50 * b.readUInt32LE(80)); assert.equal(b.readUInt32LE(80), stl.triangles); for (const f of [shot, picture]) assert.equal(readFileSync(f.file).toString('latin1', 1, 4), 'PNG'); assert.equal(readFileSync(picture.file).readUInt32BE(16), 200);
    await go({ click: 'My figures' }, { click: 'Vary' }, { viewport: [390, 844] }, { screenshot: 'phone.png' }, 'help', 'catalogue'); assert.equal(readFileSync(`${out}/phone.png`).readUInt32BE(16), 390);
    for (const [c, why] of [[{ pose: 'wlk' }, /Did you mean walk/], [{ pose: { root: [0, 0, 0] } }, /every bone/], [{ drag: { handle: 'hand_l' } }, /"by" or "to"/], [{ drag: { handle: 'tail', by: [0, 0, 0] } }, /No handle/], [{ drag: { handle: 'hand_l', by: [0, 1] } }, /\[x, y, z\]/], [{ turn: { part: 'nose', by: 3 } }, /No part/], [{ turn: { part: 'head', by: 9, axis: [0, 0, 0] } }, /somewhere/],
      [{ click: 'No such thing' }, /No button/], [{ click: 'Mug' }, /"tab": "props"/], [{ mouse: ['tail'] }, /No dot/], [{ mouse: [] }, /points/], [{ key: 'F99' }, /No key/], [{ viewport: [1] }, /viewport/], [{ view: { yaw: 'left' } }, /number/], [{ look: 'oily' }, /No look/], [{ tab: 'x' }, /No tab/], [{ expect: { nose: 1 } }, /there is no nose/]]) await no(c, why);
  },
  async 'the camera'(app) {
    const go = good(app), no = refused(app), { garments } = bare((await go('catalogue'))[0]);
    // the wheel: what the mouse is on stays there, zooming in and out again
    for (const dot of ['head', 'hand_r', 'foot_l']) {
      const [, was] = await go({ view: 'front' }, 'where'), at = was[dot].page, [, a] = await go({ mouse: { path: [at], wheel: -1200 } }, 'where', { expect: { view: { dist: { '<': 100 }, whole: false } } }), [, b] = await go({ mouse: { path: [at], wheel: 1200 } }, 'where');
      for (const now of [a, b]) assert.ok(Math.hypot(now[dot].page[0] - at[0], now[dot].page[1] - at[1]) < 3, `the ${dot} went from ${at} to ${now[dot].page}`);
    }
    // posing does not move the camera, and all the way out the figure is in the middle
    const [{ view }] = (await go({ mouse: { path: [[300, 300]], wheel: -500 } }, 'state')).slice(1); await go({ mouse: ['hips', [430, 560]] }, { pose: 'cheer' }, { expect: { view: { dist: view.dist, at: view.at } } });
    await go('stand', { mouse: { path: [[300, 300]], wheel: 1000 } }, { mouse: { path: [[300, 300]], wheel: 1000 } }); const [{ hips }] = await go('where'); assert.ok(Math.hypot(hips.page[0] - 448, hips.page[1] - 400) < 40, `zoomed out the hips are at ${hips.page}`);
    // the front view: all of every costume, in the tallest and the widest pose, clear of the buttons
    const sizes = [[1280, 800], [1024, 768], [375, 812]]; await go({ hold: { r: 'stick' } });
    for (const costume of ['', ...garments.mode, ...garments.outfit]) await go({ wear: [costume, 'wizard'].filter(Boolean) }, ...['hail', 'splits'].flatMap((pose) => [{ pose }, ...sizes.flatMap((viewport) => [{ viewport }, { view: 'front' }, { expect: { view: { whole: true } } }])]));
    await go({ wear: ['shark', 'wizard'] }, { pose: 'disco' }); for (const viewport of sizes) {
      await go({ viewport }, { view: { yaw: 16, pitch: 6, dist: 285, at: [0, 46, 0] } }, { expect: { view: { whole: false } } }, { click: 'Front view' }, 'where', { expect: { view: { whole: true } } }); await no({ click: 'Front view' }, /not to be seen/);
    }
    await no({ view: { at: [0, 1] } }, /\[x, y, z\]/); await no({ view: { dist: 5 } }, /from 45 to 460/);
  },
  async 'turning with the knob'(app) {
    const go = good(app), no = refused(app);
    /** Where a part faces, how far it nods and leans over, next to the one it sits on, in degrees. */
    const facing = async (part) => { const [{ pose }] = await go('figure'), [x, y, z, w] = pose.q[part], deg = 180 / Math.PI; return { turn: Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)) * deg, nod: Math.asin(2 * (w * x - y * z)) * deg, tilt: Math.asin(-2 * (x * y - w * z)) * deg, all: 2 * Math.acos(Math.min(1, Math.abs(w))) * deg }; };
    /** Drag the knob of a part by this many pixels, with the mouse, on a standing figure. */
    const pull = async (part, way, by) => { const [, , { knob: { page } }, { undo }] = await go('stand', { select: way ? { part, way } : part }, 'where', 'state'); await go({ mouse: ['knob', page.map((v, i) => v + by[i])] }, { expect: { undo: undo + 1, selected: part, pose: 'custom' } }); return facing(part); };
    for (const viewport of [[1280, 800], [1024, 768], [375, 812]]) {
      await go({ viewport }, 'stand', { view: 'front' }, { select: 'head' }, { expect: { way: 'turn' } }); const k = viewport[0] < 500 ? 0.55 : 1;
      for (const side of [1, -1]) { const { turn, nod, tilt } = await pull('head', undefined, [side * 90 * k, 0]); assert.ok(turn * side > 40 && Math.abs(nod) < 5 && Math.abs(tilt) < 5, `the head turned ${turn}, nodded ${nod}, tilted ${tilt}`); }
      const far = await pull('head', 'turn', [170, 0]); assert.ok(far.all > 60 && far.all < 75.5, `the head went to ${far.all}, its limit is 75`);
      const down = await pull('head', 'nod', [0, 50 * k]); assert.ok(down.nod > 15 && Math.abs(down.turn) < 5 && Math.abs(down.tilt) < 5, `it nodded ${down.nod}`);
      const over = await pull('head', 'tilt', [-20 * k, -60 * k]); assert.ok(Math.abs(over.tilt) > 15 && Math.abs(over.turn) < 5 && Math.abs(over.nod) < 5, `it tilted ${over.tilt}`); assert.ok((await pull('pelvis', 'turn', [90 * k, 0])).turn > 20, 'the hips did not turn');
    }
    // a head that is right below the buttons: the knob keeps clear of them, so dragging it is never a click on Undo
    await go({ viewport: [1024, 768] }, { wear: ['shark', 'wizard'] }, { pose: 'disco' }); for (const part of [{ part: 'head', way: 'tilt' }, { part: 'head', way: 'nod' }, 'head', 'hand_l']) { const [, , { knob: { page: [x, y] } }, { undo }] = await go({ view: { yaw: 16, pitch: 6, dist: 285, at: [0, 46, 0] } }, { select: part }, 'where', 'state'); await go({ mouse: [[x, y], [x + 40, y + 40]] }, { expect: { undo: undo + 1 } }); }
    // and hips that are behind the label on a phone
    const [, , , , { knob: { page: [x, y] } }, { undo }] = await go({ viewport: [375, 812] }, { pose: 'splits' }, { view: 'front' }, { select: 'pelvis' }, 'where', 'state'); await go({ mouse: [[x, y], [x - 60, y]] }, { expect: { undo: undo + 1, way: 'turn' } });
    // the way is only there for these parts, and starts at Turn
    await go({ select: 'head' }, { click: 'Nod' }, { expect: { way: 'nod' } }, { select: 'neck_01' }, { expect: { way: 'turn' } }, { select: 'thigh_l' }); await no({ click: 'Nod' }, /not to be seen/); await no({ expect: { way: 'turn' } }, /there is no way/); await no({ select: { part: 'thigh_l', way: 'nod' } }, /Only these/); await no({ turn: { part: 'head', by: 3, way: 'roll' } }, /No way/);
    const [, { turned }] = await go('stand', { turn: { part: 'head', by: 30, way: 'nod' } }), { nod } = await facing('head'); assert.equal(turned, 30); assert.ok(Math.abs(nod - 30) < 1, `the head nodded ${nod}`);
  },
  async 'saving and other bodies'(app) {
    const go = good(app), no = refused(app);
    await go({ name: 'First' }, { add: 'tshirt' }, { pose: 'walk' }, { expect: { unsaved: true, open: null } }); await no('new', /not saved/);
    const [, , mine] = await go('save', { expect: { open: 'First', unsaved: false, figures: ['First'] } }, 'figure'); await go({ add: 'shorts' }); await no({ open: 'First' }, /not saved/); await go({ open: { figure: 'First', discard: true } }, { expect: { wear: ['tshirt'], undo: 0 } });
    await go('copy', { expect: { figures: ['First', 'First 2'], open: 'First 2' } }, 'delete', { expect: { figures: ['First'] } }, 'undelete', { expect: { figures: ['First', 'First 2'] } }, 'new', { expect: { wear: [], pose: 'stand', name: 'Figure' } }); await no({ open: 'Frist' }, /No saved figure/); await no('delete', /No saved figure is open/); await no('undo', /not possible/);
    // stored: still there after loading the page again; another body and back, by opening a figure of it
    await go({ add: 'skirt' }, 'reload', { expect: { wear: ['skirt'], figures: ['First', 'First 2'], undo: 0 } }, { body: 'Female' }, { expect: { body: 'Female', wear: ['skirt'] } }, { save: 'Woman' }, { open: 'First' }, { expect: { body: 'Male', pose: 'walk', name: 'First', wear: ['tshirt'] } });
    // a figure as JSON is the same figure elsewhere, also when that is another body: the page starts again in between
    await go('reset', { expect: { figures: [], wear: [], name: 'Figure' } }, { body: 'Heavy' }, { figure: bare(mine) }, { expect: { body: 'Male', name: 'First', wear: ['tshirt'], pose: 'walk' } }); assert.deepEqual(bare((await go('figure'))[0]), bare(mine)); await go('undo', { expect: { wear: [] } });
    await go({ figure: { wear: ['tshirt', 'trousers'], props: { l: 'mug' }, shape: { build: 110 }, pose: 'sit' } }, { expect: { undo: 0 + 1, wear: ['tshirt', 'trousers'], shape: { build: 110 }, pose: 'sit' } });
    await no({ figure: { pose: 'walk', shape: { build: 500 } } }, /from 80 to 130/); await no({ figure: { hat: 1 } }, /field of figure/);
  },
};
await Promise.all(Object.entries(PARTS).map(async ([what, test]) => {
  const t = performance.now(); let app; try { app = await open({ out }); await test(app); assert.deepEqual(app.errors, []); console.log(`${what}: fine (${((performance.now() - t) / 1000).toFixed(0)} s)`); } catch (e) { bad++; console.log(`  PROBLEM ${what}:`, e.stack); } finally { await app?.close(); }
}));
const missed = [...Object.keys(HELP), ...Object.keys(OUTSIDE)].filter((c) => !used.has(c)); if (missed.length) { bad++; console.log('  PROBLEM never tried:', missed.join(', ')); }
console.log(bad ? `${bad} PROBLEMS` : `all ${used.size} commands work`); process.exitCode = bad ? 1 : 0;
