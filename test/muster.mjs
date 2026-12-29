// node test/muster.mjs   (needs Chrome or Edge)
// The JSON control of the app (muster.mjs, src/skin2/control.js) against the real app in a browser: every command there is does what it says, what is wrong is refused
// with a reason and changes nothing, and the page reports no errors. Three browsers side by side.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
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
const FIGURES = 'mini-muster-figures', put = (app, k, text) => app.evaluate(`localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(text)})`), at = (app, k) => app.evaluate(`localStorage.getItem(${JSON.stringify(k)})`);
/** Leave no room for even one letter more in the browser's storage. */
const fill = (app) => app.evaluate(`{ let s = ''; for (let n = 1 << 22; n >= 1; n /= 2) try { localStorage.setItem('filler', s + 'x'.repeat(n)); s += 'x'.repeat(n); } catch { /* half of it, then */ } }`);

const PARTS = {
  async 'figure and clothes'(app) {
    const go = good(app), no = refused(app);
    await go({ add: ['tshirt', 'trousers'] }, { expect: { wear: ['tshirt', 'trousers'], undo: 2 } }, { remove: 'tshirt' }, { wear: ['jacket', 'shorts'] }, { expect: { wear: ['shorts', 'jacket'], undo: 4 } }, 'undo', { expect: { wear: ['trousers'], redo: 1 } }, 'redo', { expect: { wear: ['shorts', 'jacket'] } });
    await go({ hold: { l: 'mug', r: 'stick' } }, { expect: { props: { l: { '>': -1 } } } }).then(() => assert.fail('a wrong expect passed'), (e) => assert.match(e.message, /props\.l is/));
    const [{ props }] = await go({ hold: { l: 'mug:rim' } }); assert.equal(props.l, 'mug:rim'); assert.match(props.r, /^stick:/); await go('mirror', { expect: { props: { r: 'mug:rim' } } }, { hold: { l: '', r: '' } }, { expect: { props: { l: '', r: '' } } });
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
    // no room: one note however much is changed, none once there is room again, and then everything is kept after all
    await go('reset', { add: 'tshirt' }); await fill(app); assert.match((await notes({ add: 'jacket' })).join(), /^This browser can't keep your changes[^,]*$/); assert.equal((await notes({ add: 'trousers' }, { hold: { r: 'mug' } }, { pose: 'walk' })).length, 1); await no('save', /storage is full/);
    await app.evaluate(`localStorage.removeItem('filler')`); await go({ name: 'Kept' }, { expect: { notes: [] } }, 'reload', { expect: { name: 'Kept', wear: ['jacket', 'tshirt', 'trousers'], pose: 'walk', props: { r: 'mug:handle' } } });
    // damaged, and no room to move it: it stays as it is, and nothing is saved over it
    const long = `[${'y'.repeat(3e6)}`; await put(app, FIGURES, long); await fill(app); assert.match((await notes('reload'))[0], /saved figures couldn't be read/); await no('save', /storage is full/); assert.equal((await at(app, FIGURES)).length, long.length);
    await app.evaluate(`localStorage.removeItem('filler')`); await go({ save: 'Four' }, { expect: { figures: ['Four'] } }); assert.equal((await at(app, `${FIGURES}-damaged`)).length, long.length);
  },
};
await Promise.all(Object.entries(PARTS).map(async ([what, test]) => {
  const t = performance.now(); let app; try { app = await open({ out }); await test(app); assert.deepEqual(app.errors, []); console.log(`${what}: fine (${((performance.now() - t) / 1000).toFixed(0)} s)`); } catch (e) { bad++; console.log(`  PROBLEM ${what}:`, e.stack); } finally { await app?.close(); }
}));
const missed = [...Object.keys(HELP), ...Object.keys(OUTSIDE)].filter((c) => !used.has(c)); if (missed.length) { bad++; console.log('  PROBLEM never tried:', missed.join(', ')); }
console.log(bad ? `${bad} PROBLEMS` : `all ${used.size} commands work`); process.exitCode = bad ? 1 : 0;
