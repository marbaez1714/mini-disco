// node test/muster.mjs   (needs Chrome or Edge)
// node test/muster.mjs --part=1/3   the first of three shares, for a computer each; it notes the commands it used in test/tmp/muster/, and --tried then says whether the shares together used every one
// The JSON control of the app (muster.mjs, src/skin2/control.js) against the real app in a browser: every command there is does what it says, what is wrong is refused
// with a reason and changes nothing, and the page reports no errors. Side by side, each part in a browser of its own, but no more of them at once than half the processors.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { HELP } from '../src/skin2/control.js';
import { end, open, OUTSIDE } from '../muster.mjs';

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
const FIGURES = 'mini-muster-figures', put = (app, k, text) => app.evaluate(`localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(text)})`), at = (app, k) => app.evaluate(`localStorage.getItem(${JSON.stringify(k)})`);
/** Leave no room for even one letter more in the browser's storage. */
const fill = (app) => app.evaluate(`{ let s = ''; for (let n = 1 << 22; n >= 1; n /= 2) try { localStorage.setItem('filler', s + 'x'.repeat(n)); s += 'x'.repeat(n); } catch { /* half of it, then */ } }`);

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
    // after that the camera is the user's: posing does not move it, and all the way out the figure is in the middle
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
  async 'the camera goes along'(app) {
    const go = good(app);
    // Until the user moves it, it goes along with a click that would leave the figure out of view; from the first visit on, so clear of the tip too
    const now = async () => (await go('state'))[0].view, seen = async (what) => { const [, { view }] = await go('where', 'state'), offered = await app.evaluate(`document.getElementById('front').checkVisibility()`); assert.ok(view.whole && !offered, `${what}: ${view.whole ? 'Front view is offered' : 'not all of it is to be seen'}`); return view; };
    const start = [{ figure: { wear: ['tshirt', 'trousers'], pose: 'stand', props: { l: '', r: '' } } }, { view: 'front' }], clicks = [{ add: 'mascot' }, { pose: 'hail' }, { pose: 'lounge' }, { add: 'cone' }], beside = [40, 300];
    await go({ viewport: [1024, 768] }, 'reset'); await seen('the first visit');
    // a click beside the figure does not make it the user's, a small change is no reason to move, and dragging a dot or a slider never does
    await go(...start, { mouse: [beside, beside.map((v) => v + 2)] }); const front = await now(); await go({ add: 'shoes' }); assert.deepEqual(await now(), front); await go({ drag: { handle: 'hand_r', by: [-40, 60, 0] } }, { mouse: ['hand_l', [420, 5]] }); assert.deepEqual(await now(), { ...front, whole: false }, 'a dot moved it'); await go('stand'); await seen('Stand up');
    await go(...start); const there = await now(); await app.evaluate(`{ const r = document.querySelector('[aria-label="Height"]'); r.value = 120; r.oninput(); r.onchange(); }`); await go({ expect: { shape: { height: 120 } } }); assert.deepEqual(await now(), { ...there, whole: false }, 'a slider moved it'); await go({ shape: null });
    for (const viewport of [[1024, 768], [375, 812]]) {
      const what = (c) => `${JSON.stringify(c)} at ${viewport}`; await go({ viewport }, ...start); let moved = 0; const from = await now();
      for (const c of clicks) { await go(...start, c); moved += (await seen(what(c))).dist !== from.dist; } assert.ok(moved > 1, 'it never went along');
      // the Export screen: in the middle, also where it makes the stage lower, and back
      await go(...start, { screen: 'export' }); await seen(what('export')); const [{ hips: { page: [x, y] } }] = await go('where'), [w, h] = await app.evaluate(`(({ clientWidth: w, clientHeight: h }) => [w, h])(document.getElementById('stage'))`); assert.ok(Math.abs(x - w / 2) < 25 && Math.abs(y - h / 2) < h * 0.1, what([x, y])); await go({ screen: 'main' }); assert.deepEqual(await seen(what('back')), from);
      // zoomed in it stays as it is, until Front view
      await go({ mouse: { path: [beside], wheel: -300 } }); const mine = await now(); await go(...clicks, 'undo', 'mirror', 'vary', { screen: 'export' }, { screen: 'main' }); assert.deepEqual({ ...(await now()), whole: mine.whole }, mine, what('zoomed in')); await go({ click: 'Front view' }); await seen(what('Front view'));
    }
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
    // a slider dragged away and back is let go like any other
    await go({ tab: 'figure' }, { figure: { wear: [], pose: 'walk', shape: {} } }); const { undo } = (await go('state'))[0], [x, y] = await app.evaluate(`(({ left, top, width, height }) => [left + width / 2, top + height / 2])(document.querySelector('[aria-label="Height"]').getBoundingClientRect())`);
    await go({ mouse: [[x, y], [x + 40, y], [x, y]] }, { expect: { shape: {}, undo } }, 'vary', { expect: { undo: undo + 1 } }, 'undo');
    // Ctrl+Z does nothing on the Export screen: the file would not be what is on show
    await go({ screen: 'export' }, { key: 'ctrl+z' }, { screen: 'main' }, { expect: { undo, pose: 'walk' } });
  },
  async 'the same figure on another body'(app) {
    const go = good(app), no = refused(app), now = async () => { const [f, s] = await go('figure', 'state'); return { ...s, q: f.pose.q }; }, SHAPES = { Male: {}, Female: { legs: 110 }, Heavy: {} }, left = {};
    const alike = (a, b, what) => { assert.deepEqual([a.name, a.pose, a.varied, a.lowest], [b.name, b.pose, b.varied, 0], what); if (a.pose === 'custom') for (const k in a.q) a.q[k].forEach((v, i) => assert.ok(Math.abs(v - b.q[k][i]) < 1e-5, `${what}: ${k} is turned`)); };
    // from every body to every other: one of our poses, a version of one and one made by hand, in clothes, in costumes with a build of their own and with limbs gone. Undo gives what that body had itself. A saved figure
    // (the first) stays as it was saved: what goes to another body, or comes from one, is a new one
    const byHand = ['stand', { drag: { handle: 'hips', by: [2, -6, 0] } }, { drag: { handle: 'hand_l', by: [8, 15, 6] } }, { turn: { part: 'head', by: 25 } }];
    for (const [to, wear, ...make] of [['Female', ['tshirt', 'trousers'], { pose: 'walk' }, 'save'], ['Heavy', ['tshirt', 'skirt'], { pose: 'ease' }, 'vary'], ['Male', ['baby'], { pose: 'sit' }], ['Heavy', ['waifu'], ...byHand], ['Female', ['tshirt'], ...byHand], ['Male', ['zombie', 'shorts', 'leg_r-none', 'arm_l-half'], { pose: 'walk' }, 'vary']]) {
      const [{ body }] = await go('state'), what = `${body} to ${to}`; await go({ figure: { name: what, wear, props: { r: 'mug' }, shape: SHAPES[body] } }, ...make); const mine = (left[body] = await now()), own = left[to] ?? { name: what, pose: 'stand', varied: false, open: null }; await go({ body: to }); const here = await now(), [stl] = await go('export');
      alike(here, mine, what); assert.deepEqual([here.body, here.shape, here.wear, here.props, here.undo, here.open], [to, own.shape ?? {}, mine.wear, mine.props, 1, null], what); assert.ok(stl.solid && stl.pieces === 1, `${what}: ${stl.pieces} pieces`); await go('undo'); const was = await now(); alike(was, own, `${what}, undone`); assert.equal(was.open, own.open, what); await go('redo'); alike(await now(), mine, `${what}, redone`);
    }
    // back again without a change it is still the saved one
    await go({ save: 'Kept' }); const kept = await at(app, FIGURES); await go({ body: 'Female' }, { expect: { name: 'Kept', open: null, unsaved: true } }, { body: 'Male' }, { expect: { open: 'Kept', unsaved: false, undo: 0 } }); assert.equal(await at(app, FIGURES), kept);
    // in other clothes it is a new one
    await go({ body: 'Female' }, { add: 'cone' }, { body: 'Male' }, { expect: { open: null, unsaved: true } }, 'save'); assert.equal(JSON.stringify(JSON.parse(await at(app, FIGURES)).slice(0, -1)), kept); await go('delete', { open: 'Kept' });
    // no room to keep it: it asks first
    await go({ figure: { wear: ['jacket'], pose: 'walk' } }); await fill(app); await go({ add: ['tshirt', 'trousers'] }); await no({ body: 'Heavy' }, /can't keep/); await go({ tab: 'figure' }, { click: 'Heavyweight' }, { click: 'Cancel' }, { expect: { body: 'Male', pose: 'walk', wear: ['jacket', 'tshirt', 'trousers'] } }, { click: 'Heavyweight' });
    await app.evaluate(`setTimeout(() => document.querySelector('.ask button').click(), 50)`); for (let i = 0; i < 100 && !(await app.evaluate(`location.search === '?look=Heavy' && !!window.muster`).catch(() => false)); i++) await new Promise((r) => setTimeout(r, 50)); await go({ expect: { body: 'Heavy' } });
    // nor to open one of another body: nothing changes then
    await fill(app); await no({ open: { figure: 'Kept', discard: true } }, /storage is full/); await app.evaluate(`localStorage.removeItem('filler')`); await go({ open: { figure: 'Kept', discard: true } }, { expect: { body: 'Male', name: 'Kept', open: 'Kept', unsaved: false } });
  },
  async 'figures as files'(app) {
    const go = good(app), no = refused(app), names = async () => (await go('state'))[0].figures, all = async (...list) => { const out = []; for (const n of list) out.push(bare((await go({ open: { figure: n, discard: true } }, 'figure')).at(-1))); return out; };
    // three bodies, one figure with a costume, props and proportions of its own, one with clothes under a suit: from the file each is the same as before
    await no('savefile', /No figures/); await go({ wear: ['tshirt', 'trousers'] }, { pose: 'sit' }, { save: 'Plain' }, { body: 'Female' }, { figure: { wear: ['clown', 'skirt'], props: { l: 'mug:rim', r: 'sword' }, shape: { legs: 110 }, pose: 'walk' } }, { seed: 5 }, 'vary', { save: 'Clown' }, { body: 'Heavy' }, { figure: { wear: ['tshirt', 'shorts'], pose: 'stand' } }, { add: 'hazmat' }, { drag: { handle: 'hand_l', by: [8, 15, 6] } }, { save: 'Suit' });
    const three = ['Plain', 'Clown', 'Suit'], before = await all(...three), [{ file, figures }] = await go({ savefile: { file: 'three.json' } }), text = readFileSync(file, 'utf8'), data = JSON.parse(text), [first] = data.figures; assert.equal(figures, 3); assert.deepEqual(before[2].under, ['tshirt', 'shorts']);
    await go('reset', { expect: { figures: [] } }); const open = async (what) => bare((await go({ openfile: what }))[0]); assert.deepEqual(await open(text), { added: 3, already: 0, unreadable: 0 }); assert.deepEqual(await names(), three); assert.deepEqual(await all(...three), before);
    // the same file again, also when a figure had to take another name: nothing twice. A copy is a figure of its own
    assert.deepEqual(await open(text), { added: 0, already: 3, unreadable: 0 }); const other = { ...data, figures: [{ ...first, name: 'Clown' }, first, { ...first, name: 'Plain 2' }] }; for (const n of [{ added: 2, already: 1, unreadable: 0 }, { added: 0, already: 3, unreadable: 0 }]) assert.deepEqual(await open(other), n); assert.deepEqual(await names(), [...three, 'Clown 2', 'Plain 2']);
    // what is not a figure is counted and left out, and nothing in a file gets into the page as HTML
    const pose = (more) => ({ ...first, pose: { ...first.pose, ...more } }), odd = [null, 7, [], {}, { ...first, look: 'Robot' }, { ...first, look: { toString: 1 } }, { ...first, wear: [{ toString: 1 }] }, { ...first, name: { a: 1 } }, pose({ root: ['1', 2, 3] }), pose({ q: { pelvis: 'abcd' } }), pose({ root: [1e300, 0, 0] }), pose({ hands: { l: {} } })];
    const hostile = { ...first, id: '"><script>bad = 1</script>', name: '<img src=x onerror="window.bad=1">', wear: ['tshirt', 'no-such-thing', '<b>'], props: { l: 'mug:nowhere', r: '<i>' }, shape: { legs: 1e9, tail: 3 }, pic: 'https://example.com/a.png', more: '<b>' };
    assert.deepEqual(await open({ ...data, figures: [...odd, hostile] }), { added: 1, already: 0, unreadable: odd.length }); assert.match((await go('state'))[0].said, /1 figure added\. 12 figures couldn't be read/);
    const name = hostile.name.slice(0, 28); await go({ open: { figure: name, discard: true } }, { expect: { name, wear: ['tshirt'], props: { l: 'mug:handle', r: '' }, shape: { legs: 120 } } }, 'reload', { expect: { name, wear: ['tshirt'] } }, { click: 'My figures' });
    assert.deepEqual(await app.evaluate(`[typeof bad, document.querySelectorAll('#stage img:not([src^="data:image/"]):not([src=""]), #stage script, #stage [onerror]').length, JSON.parse(localStorage.getItem('${FIGURES}')).filter((f) => f.pic && !f.pic.startsWith('data:image/') || f.more || /script/.test(f.id)).length]`), ['undefined', 0, 0]);
    const kept = await at(app, FIGURES); for (const x of [text.slice(0, -9), '', 'solid figure', '[]', '{"figures":[]}', { ...data, figures: 3 }, null]) await no({ openfile: x }, /couldn't be opened/); await no('openfile', /needs/); await fill(app); await no({ openfile: { ...data, figures: [{ ...first, name: 'No room' }] } }, /storage is full/); assert.equal(await at(app, FIGURES), kept); await app.evaluate(`localStorage.removeItem('filler')`);
    // an entry this version cannot read stays in the list and goes along into the file
    await put(app, FIGURES, JSON.stringify([first, { from: 'later' }])); await go('reload', { expect: { figures: ['Plain'] } }); assert.deepEqual(JSON.parse(readFileSync((await go('savefile'))[0].file, 'utf8')).figures, [first, { from: 'later' }]);
    // the two buttons themselves
    const mine = join(out, 'mini-muster-figures.json'), until = async (what) => { for (let i = 0; i < 100 && !(await what()); i++) await new Promise((r) => setTimeout(r, 50)); }; rmSync(mine, { force: true }); await app.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: out }); await go({ click: 'My figures' }, { click: 'Save to file' }); await until(() => existsSync(mine)); await go('reset');
    const { root } = await app.send('DOM.getDocument'), { nodeId } = await app.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#figFile' }); await app.send('DOM.setFileInputFiles', { nodeId, files: [mine] }); await until(async () => (await names()).length); assert.deepEqual(await names(), ['Plain']);
  },
  async 'graphics that go away'(app) {
    const go = good(app), until = async (what) => { for (let i = 0; i < 100; i++) { if (await what()) return true; await new Promise((r) => setTimeout(r, 50)); } return false; }, seen = async () => (await app.send('Page.captureScreenshot', { format: 'png' })).data.length;      // not `screenshot`: that has it drawn again
    // taken away and given back: the figure is drawn again by itself. An empty stage makes a much smaller picture
    await go({ wear: ['tshirt', 'trousers'] }, { save: 'One' }, 'where'); const full = await seen(), shows = (n) => Math.abs(n - full) < full * 0.02;
    await app.evaluate(`window.graphics = document.getElementById('view').getContext('webgl2').getExtension('WEBGL_lose_context'); graphics.loseContext()`); assert.ok(await until(async () => (await seen()) < full / 2), 'the graphics did not go away'); await app.evaluate('graphics.restoreContext()'); assert.ok(await until(async () => shows(await seen())), 'the figure did not come back'); assert.deepEqual(app.errors, []);
    // none at all: only the message, no buttons that do nothing, and what is stored stays as it is
    const all = () => app.evaluate('JSON.stringify(Object.entries(localStorage).sort())'), stored = await all(); await app.send('Page.addScriptToEvaluateOnNewDocument', { source: 'HTMLCanvasElement.prototype.getContext = () => null;' }); await app.send('Page.reload');
    assert.ok(await until(() => app.evaluate(`document.readyState === 'complete' && !window.muster && !!document.getElementById('nogl')?.checkVisibility()`)), 'no message'); assert.deepEqual(await app.evaluate(`[document.elementFromPoint(1100, 740).closest('#nogl') !== null, [...document.querySelectorAll('button, input')].filter((b) => !b.closest('[inert]')).length]`), [true, 0]);
    assert.equal(await all(), stored); assert.match(app.errors.splice(0).join(), /Error creating WebGL context/);
  },
  async 'damaged and full storage'(app) {
    const go = good(app), no = refused(app), notes = async (...c) => (await go(...c, 'state')).at(-1).notes;
    // text that cannot be read is moved to a key of its own before anything is written there, each time to a new one, and the app says so once
    await go({ save: 'One' }); const text = (await at(app, FIGURES)).slice(0, -30); await put(app, FIGURES, text); const [said, ...more] = await notes('reload'); assert.match(said, /saved figures couldn't be read/); assert.deepEqual(more, []);
    await go({ save: 'Two' }, 'reload', { expect: { notes: [], figures: ['Two'] } }); assert.equal(await at(app, `${FIGURES}-damaged`), text); await put(app, FIGURES, '{"no":"list"}'); await go('reload', { save: 'Three' }); assert.equal(await at(app, `${FIGURES}-damaged`), text); assert.equal(await at(app, `${FIGURES}-damaged-2`), '{"no":"list"}');
    for (const [k, bad] of [['mini-muster-skin-2-Male', '{"pose":{"root":[0,'], ['mini-muster-skin-2-Male', '{"pose":{"root":[0,50,0],"q":{"pelvis":"abcd"}}}'], ['mini-muster-skin-wear', '["tshirt'], ['mini-muster-skin-props', '{"l":']]) { await go('reset'); await put(app, k, bad); assert.match((await notes('reload')).join(), /^Part of the figure you were making couldn't be read[^,]*$/); assert.equal(await at(app, `${k}-damaged`), bad); }
    // a name that is not text
    await go('reset'); await app.evaluate(`localStorage.setItem('mini-muster-skin-2-Male', JSON.stringify({ ...JSON.parse(localStorage.getItem('mini-muster-skin-2-Male')), name: 5 }))`); await go('reload', { expect: { name: 'Figure' } }, 'export');
    // no room: one note however much is changed, none once there is room again, and then everything is kept after all
    await go('reset', { add: 'tshirt' }); await fill(app); assert.match((await notes({ add: 'jacket' })).join(), /^This browser can't keep your changes[^,]*$/); assert.equal((await notes({ add: 'trousers' }, { hold: { r: 'mug' } }, { pose: 'walk' })).length, 1); await no('save', /storage is full/);
    await app.evaluate(`localStorage.removeItem('filler')`); await go({ name: 'Kept' }, { expect: { notes: [] } }, 'reload', { expect: { name: 'Kept', wear: ['jacket', 'tshirt', 'trousers'], pose: 'walk', props: { r: 'mug:handle' } } });
    // a deleted figure can still be brought back once there is room for it
    await go({ save: 'Gone' }, 'delete'); await fill(app); await no('undelete', /storage is full/); await app.evaluate(`localStorage.removeItem('filler')`); await go({ click: '#figNote button' }, { expect: { figures: ['Gone'] } }, 'delete');
    // damaged, and no room to move it: it stays as it is, and nothing is saved over it
    const long = `[${'y'.repeat(3e6)}`; await put(app, FIGURES, long); await fill(app); assert.match((await notes('reload'))[0], /saved figures couldn't be read/); await no('save', /storage is full/); assert.equal((await at(app, FIGURES)).length, long.length);
    await app.evaluate(`localStorage.removeItem('filler')`); await go({ save: 'Four' }, { expect: { figures: ['Four'] } }); assert.equal((await at(app, `${FIGURES}-damaged`)).length, long.length);
  },
};
/** These look at the picture itself. The others only ask where things are, so they draw coarsely: most of the time goes into drawing where there is no graphics card, as on GitHub. */
const LOOK = ['poses, view and export', 'graphics that go away'];
const share = process.argv.find((a) => a.startsWith('--part='))?.slice(7).split('/').map(Number), [part, of] = share ?? [1, 1], together = process.argv.includes('--tried'), NOTE = /^tried-\d+\.json$/;
const todo = together ? [] : Object.entries(PARTS).filter((_, i) => i % of === part - 1), check = async ([what, test]) => {
  const t = performance.now(); let app; try { app = await open({ out, scale: LOOK.includes(what) ? 1 : 0.25 }); await test(app); assert.deepEqual(app.errors, []); console.log(`${what}: fine (${((performance.now() - t) / 1000).toFixed(0)} s)`); } catch (e) { bad++; console.log(`  PROBLEM ${what}:`, e.stack); } finally { await app?.close(); }
};
await Promise.all(Array.from({ length: Math.max(2, availableParallelism() >> 1) }, async () => { while (todo.length) await check(todo.shift()); }));
if (together) for (const f of readdirSync(out).filter((f) => NOTE.test(f))) JSON.parse(readFileSync(join(out, f), 'utf8')).forEach((c) => used.add(c));
if (share) { mkdirSync(out, { recursive: true }); writeFileSync(join(out, `tried-${part}.json`), JSON.stringify([...used])); }
const missed = share ? [] : [...Object.keys(HELP), ...Object.keys(OUTSIDE)].filter((c) => !used.has(c)); if (missed.length) { bad++; console.log('  PROBLEM never tried:', missed.join(', ')); }
console.log(bad ? `${bad} PROBLEMS` : share ? `part ${part} of ${of}: all fine` : `all ${used.size} commands work`); process.exitCode = bad ? 1 : 0; end();
