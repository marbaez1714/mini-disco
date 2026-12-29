// The whole app by JSON, for agents and scripts: `await muster.run([{ pose: 'walk' }, { add: 'tshirt' }, 'undo', 'state'])` in the page, or
// muster.mjs from the command line, which adds what only a browser can do (screenshots, real mouse and keys). See AGENTS.md.
// A command is one step: its name, or { name: what it needs }. Commands go through the same functions and buttons as a click does, so undo, storage
// and messages behave the same. What is asked for is checked first: a name that does not exist is an error here, never quietly left out.
import * as THREE from 'three';
import { grab, handleAt, HANDLES, noHandle, turnPart } from './drag.js';
import { GARMENTS, SLOTS, tidy } from './costumes.js';
import { EYE_WEAR } from './eyes.js';
import { LEVELS, LIMB_WEAR, LIMBS, limbsOf, withLimb } from './limbs.js';
import { MODES } from './modes.js';
import { copyPose } from './pose.js';
import { HANDS, heldAs, PROPS } from './props.js';
import { STYLES } from './shaders.js';
import { SHAPE, tidyShape } from './shape.js';
import { LOOK, LOOKS } from './body.js';
import { dice } from './vary.js';

/** What every command does and takes. A command without an entry here does not exist. */
export const HELP = {
  state: 'What is on the stand and on screen, in short.',
  figure: 'Alone: the whole figure as JSON, pose included. With such JSON (or only part of it): make that figure, as one undo step. What is left out stays as it is.',
  catalogue: 'Every id there is: bodies, poses, garments, props with their grips, looks, handles, parts, sliders. {"catalogue": "props"} gives one list.',
  help: 'This list, or {"help": "drag"} for one command.',
  expect: 'Fail unless the state has these values: {"expect": {"pose": "walk", "wear": ["tshirt"], "undo": {">": 0}, "last": {"solid": true}}}. `last` is the answer of the step before. Lists match in any order.',
  body: `Another body: ${Object.keys(LOOKS).join(', ')}. The figure goes along: its pose as it is on that body, name, clothes and props. Proportions stay with each body, and Undo brings back the pose that body had before. The page starts again with it.`,
  name: 'Name the figure: {"name": "Wizard"}.',
  shape: 'Proportions in percent: {"shape": {"legs": 110}}. The others stay; {"shape": null} resets them all.',
  wear: 'Exactly these clothes, as one undo step: {"wear": ["tshirt", "trousers"]}; [] for none.',
  add: 'Click a garment or costume on: {"add": "clown"} or a list. A costume may strike its own pose, as in the app.',
  remove: 'Click it off again: {"remove": "clown"} or a list.',
  limbs: 'For a costume that allows it (zombie): {"limbs": {"arm_l": "half", "leg_r": "none"}}; whole, half or none.',
  eyes: 'For a mascot costume: alone, other eyes at random; or {"eyes": {"gaze_l": "up", "pupil_r": "big"}}.',
  hold: 'Props: {"hold": {"l": "mug:rim", "r": "stick"}}. Without a grip it takes the one the app would; "" empties the hand.',
  pose: 'A pose from the library, "stand", or a pose as `figure` gives it: {"pose": "walk"}.',
  stand: 'The Stand up button.', vary: 'The Vary button.', mirror: 'The Mirror button.', shuffle: 'The Shuffle button.', undo: 'Undo a step.', redo: 'Redo a step.',
  drag: 'Drag a dot: {"drag": {"handle": "hand_l", "by": [5, 20, 0]}} or "to" for a place. In units (a standing man is 97): x to the figure\'s left, y up, z to the front. It is the wrist or ankle that goes there, as far as the body can; the answer says where the dot ended up.',
  turn: 'Turn a body part, as with the ring: {"turn": {"part": "head", "by": 30}} in degrees, about the axis you see, or "axis": [x, y, z]. It stops at the limit of the joint. The head, neck_01 and pelvis go one of three ways instead, {"turn": {"part": "head", "by": 30, "way": "nod"}}: turn (to the figure\'s left), nod (down) or tilt (to its right); turn if you do not say.',
  select: 'Click a body part: {"select": "upperarm_l"}, or null for none. For the head, neck_01 and pelvis also which way the knob turns it: {"select": {"part": "head", "way": "nod"}}.',
  boop: 'Click the nose (or button) of the costume.',
  where: 'Where every dot is, in the world and on the page (for `mouse`), and the `knob` that turns the selected part.',
  view: 'The camera: "front" shows the whole figure, clear of the buttons; or {"view": {"yaw": 90, "pitch": 10, "dist": 60, "at": [0, 90, 0]}}, in degrees; yaw 90 looks at the figure\'s left side, `at` is the place it looks at. After "front" the camera goes along when a click would leave the figure out of view; after another view, or the wheel, it stays. In `state`, `whole` says whether all of the figure is to be seen.',
  look: `How it is drawn: ${Object.keys(STYLES).join(', ')}.`,
  tab: 'Open a tab of the panel.', hand: 'The hand the Props tab is for: "l" or "r".',
  screen: '"export" opens the Export screen, "main" goes back.',
  save: 'Save the figure; {"save": "Wizard"} names it first.', copy: 'Save a copy.',
  open: 'Open a saved figure by name or id: {"open": "Wizard"}. Refuses to lose unsaved work unless {"open": {"figure": "Wizard", "discard": true}}.',
  new: 'Start again with a bare figure. {"new": {"discard": true}} drops unsaved work.',
  delete: 'Delete the saved figure that is open.', undelete: 'Bring back the one just deleted.',
  savefile: 'Save to file: all saved figures as one JSON file. Alone, or {"savefile": {"file": "a.json"}}.',
  openfile: 'Open file: adds the figures in such a file to the saved ones. It takes what is in the file, as text or as JSON: {"openfile": {"app": "Mini Muster", "figures": [...]}}.',
  export: 'Make the STL through the Export screen and say whether it is one closed piece: alone, or {"export": {"file": "a.stl"}} to keep it.',
  picture: 'The figure alone in its plain colours: {"picture": {"file": "a.png", "yaw": 16, "pitch": 5, "width": 360, "height": 520}}.',
  click: 'Click any button by its text, label or CSS selector: {"click": "My figures"}. For what has no command of its own.',
  seed: 'Make Shuffle, Vary and Eyes repeatable: after {"seed": 7} the same steps from the same figure always give the same; null for really random again.',
};

const round = (x, n = 2) => +x.toFixed(n) + 0, list = (x) => (Array.isArray(x) ? x : [x]), isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x), quote = (x) => JSON.stringify(x) ?? 'nothing';
const deg = THREE.MathUtils.radToDeg, rad = THREE.MathUtils.degToRad;
const fail = (text) => { throw new Error(text); };
/** How many letters apart two names are, for "did you mean". */
function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; }
  return row[b.length];
}
/** `x` if it is one of `all`, else an error that says what there is. */
export function oneOf(x, all, what) {
  if (typeof x === 'string' && all.includes(x)) return x;
  const s = String(x).toLowerCase(), near = all.filter((a) => a.toLowerCase().includes(s) || s.includes(a.toLowerCase()) || apart(s, a.toLowerCase()) <= 2).slice(0, 5);
  return fail(`No ${what} ${quote(x)}. ${near.length ? `Did you mean ${near.join(', ')}?` : `There is: ${all.join(', ')}`}`);
}
/** An object with only these keys; `need`: those that must be there. */
function fields(x, may, what, need = []) {
  if (!isObject(x)) fail(`${what} needs an object with ${may.join(', ')}, not ${quote(x)}`);
  for (const k in x) oneOf(k, may, `field of ${what}`); for (const k of need) if (x[k] === undefined) fail(`${what} needs "${k}"`); return x;
}
const number = (x, what, lo = -Infinity, hi = Infinity) => (typeof x === 'number' && x >= lo && x <= hi ? x : fail(`${what} must be a number${lo > -Infinity ? ` from ${lo} to ${hi}` : ''}, not ${quote(x)}`));
const triple = (x, what) => (Array.isArray(x) && x.length === 3 && x.every(Number.isFinite) ? new THREE.Vector3(...x) : fail(`${what} must be [x, y, z], not ${quote(x)}`));
const nothing = (x, what) => (x === undefined || x === true ? undefined : fail(`${what} takes nothing, not ${quote(x)}`));

/** Every place where `got` is not as `want` says, in words. */
export function differences(want, got, at = '') {
  const name = at || 'it', no = () => [`${name} is ${quote(got)}, not ${quote(want)}`];
  if (Array.isArray(want)) { if (!Array.isArray(got) || got.length !== want.length) return no(); const left = [...got]; return want.every((w) => { const i = left.findIndex((g) => !differences(w, g).length); if (i >= 0) left.splice(i, 1); return i >= 0; }) ? [] : no(); }
  if (!isObject(want)) return Object.is(want, got) || want === got ? [] : no();
  const keys = Object.keys(want), test = { '>': (a, b) => a > b, '<': (a, b) => a < b, '>=': (a, b) => a >= b, '<=': (a, b) => a <= b };
  if (keys.length && keys.every((k) => Object.hasOwn(test, k))) return typeof got === 'number' && keys.every((k) => test[k](got, want[k])) ? [] : no();
  if (!isObject(got)) return no();
  return keys.flatMap((k) => (Object.hasOwn(got, k) ? differences(want[k], got[k], at ? `${at}.${k}` : k) : [`there is no ${at ? `${at}.${k}` : k}; there is ${Object.keys(got).join(', ')}`]));
}

/** `app`: what app.js lets this file use, live. */
export function control(app) {
  const { $, body, poser } = app, random = Math.random, frame = () => new Promise((r) => { const t = setTimeout(r, 100); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
  const seeded = (x) => { Math.random = x === null ? random : dice(x); };
  const SEED = 'mini-muster-seed'; try { const x = sessionStorage.getItem(SEED); if (x !== null) seeded(+x); } catch { /* private window */ }      // another body starts the page again
  let last = null;      // the answer of the step before, for expect
  /** Wait until the picture has caught up: the camera at once, the rest when nothing moves any more. */
  async function settle() { Object.assign(app.view, app.goal); app.refresh(); for (let i = 0; i < 90; i++) { await frame(); if (i > 1 && app.still) return; } }
  const poses = () => [{ id: 'stand', name: 'Standing', pose: app.lib.stand }, ...app.lib.list];
  const poseId = () => { const p = app.plainOf(app.pose) ?? app.pose; return poses().find((x) => app.isPose(x.pose, p))?.id ?? 'custom'; };
  const clothes = (ids) => ids.filter((id) => !LIMB_WEAR[id] && !EYE_WEAR[id]), clothing = clothes(Object.keys(GARMENTS)), mode = () => MODES[body.wearing.find((x) => MODES[x])];
  const eyeSlots = () => { const by = {}; for (const { slot, eye } of Object.values(EYE_WEAR)) (by[slot] ??= []).push(eye); return by; };
  const press = (b, what) => { if (b.disabled) fail(`${what} is not possible now`); b.click(); };
  const shown = (e) => e.checkVisibility({ visibilityProperty: true });
  const notes = () => [...$('told').children, ...['propNote', 'result', 'facts'].map((id) => $(id))].filter((n) => n && shown(n)).map((n) => n.textContent).filter(Boolean);
  const ready = () => { if (app.busy) fail('Something is being dragged in the page right now'); };
  /** Only on the main screen, as the buttons for it are not there on the Export screen. */
  const main = () => { ready(); if (app.printing) fail('The Export screen is open: {"screen": "main"} first'); };
  const grown = (id) => { if (LIMB_WEAR[id]) fail(`${quote(id)} is a limb: use {"limbs": {"${LIMB_WEAR[id].slot}": "${LIMB_WEAR[id].limb}"}}`); if (EYE_WEAR[id]) fail(`${quote(id)} is an eye: use {"eyes": {"${EYE_WEAR[id].slot}": "${EYE_WEAR[id].eye}"}}`); return oneOf(id, clothing, 'garment'); };

  const wayFor = (part, way) => { oneOf(way, app.ways, 'way'); if (!app.hasWays(part)) fail(`Only these turn in ways of their own: ${body.names.filter(app.hasWays).join(', ')}`); };

  const worn = (ids) => { if (!Array.isArray(ids)) fail(`wear needs a list, not ${quote(ids)}`); return ids.map((id) => oneOf(id, Object.keys(GARMENTS), 'garment')); };
  function heldBy(x) {
    fields(x, Object.keys(HANDS), 'hold'); const out = {};
    for (const s in x) { if (!x[s]) { out[s] = ''; continue; } const [id, way] = String(x[s]).split(':'); oneOf(id, Object.keys(PROPS), 'prop'); if (way !== undefined) oneOf(way, Object.keys(PROPS[id].grips), `grip of the ${id}`); out[s] = String(x[s]); }
    return out;
  }
  const shaped = (x) => { fields(x, Object.keys(SHAPE), 'shape'); for (const id in x) number(x[id], `shape.${id}`, ...SHAPE[id].range); return x; };
  const posed = (x) => (typeof x === 'string' ? oneOf(x, poses().map((p) => p.id), 'pose') : app.valid(x) ? x : fail('A pose is the name of one, or {"root": [x, y, z], "q": {every bone: [x, y, z, w]}}'));
  const poseOf = (x) => copyPose(typeof x === 'string' ? poses().find((p) => p.id === x).pose : x);
  const gripped = (x) => Object.fromEntries(Object.entries(x).map(([s, w]) => [s, w && !w.includes(':') && !app.armless(s) ? app.gripFor(s, w) : w]));
  /** What of these clothes did not go together with the rest, if any. */
  const dropped = (ids) => { const d = [...new Set(ids)].filter((id) => !body.wearing.includes(id)); return d.length ? { dropped: d } : {}; };
  const restart = (go, more) => { setTimeout(go, 30); return { reload: true, ...more }; };      // the answer goes out first
  const lose = (discard, what) => { if (app.unsaved() && !discard) fail(`The figure on the stand is not saved. Save it first, or {"${what}": {${what === 'open' ? '"figure": ..., ' : ''}"discard": true}}`); };
  function openIt(f) { if (f.id && f.id === app.current()?.id && !app.unsaved()) return { name: app.name }; if (f.look !== LOOK) { if (!app.layOut(f)) fail(`Couldn't open ${f.name}: this browser's storage is full or turned off`); return restart(() => app.changeBody(f.look)); } app.openFigure(f); return { name: app.name }; }

  function state() {
    const p = app.pose, off = app.plainOf(p), now = app.current(), limbs = limbsOf(body.wearing);
    body.set(p); app.settleProps();
    return {
      body: LOOK, name: app.name, shape: { ...body.shape }, wear: clothes(body.wearing), props: { ...app.holding }, pose: poseId(), varied: !!off && off !== p,
      ...(mode()?.limbs && { limbs }), ...(mode()?.gaze && { eyes: Object.fromEntries(body.wearing.filter((x) => EYE_WEAR[x]).map((x) => [EYE_WEAR[x].slot, EYE_WEAR[x].eye])) }),
      lowest: round(body.lowest()), undo: app.past.length, redo: app.future.length, open: now?.name ?? null, unsaved: app.unsaved(), figures: app.figs.map((f) => f.name),
      view: { yaw: round(deg(app.goal.yaw), 1), pitch: round(deg(app.goal.pitch), 1), dist: round(app.goal.dist, 1), at: [app.goal.x, app.goal.y, app.goal.z].map((v) => round(v, 1)), whole: app.whole() }, look: app.look, tab: app.tab, hand: app.hand, selected: app.selected, ...(app.way && { way: app.way }), screen: app.printing ? 'export' : 'main',
      notes: notes(), said: $('live').textContent,
    };
  }
  function catalogue(which) {
    const all = {
      bodies: Object.keys(LOOKS), poses: Object.fromEntries(poses().map((p) => [p.id, p.name])),
      garments: Object.fromEntries(Object.keys(SLOTS).map((s) => [s, clothing.filter((id) => GARMENTS[id].slot === s)])),
      props: Object.fromEntries(Object.entries(PROPS).map(([id, { grips }]) => [id, Object.keys(grips)])), shape: Object.fromEntries(Object.entries(SHAPE).map(([id, { range }]) => [id, range])),
      limbs: { parts: Object.keys(LIMBS), levels: Object.keys(LEVELS), costumes: Object.keys(MODES).filter((id) => MODES[id].limbs) }, eyes: { ...eyeSlots(), costumes: Object.keys(MODES).filter((id) => MODES[id].gaze) },
      handles: Object.keys(HANDLES), parts: body.names, looks: Object.keys(STYLES), tabs: app.tabs, commands: Object.keys(HELP),
    };
    return which === undefined ? all : all[oneOf(which, Object.keys(all), 'list')];
  }
  /** The button that `x` means: a selector, or the text or label on it. One that can be seen goes first. */
  function button(x) {
    if (typeof x !== 'string' || !x) fail(`click needs a text or a selector, not ${quote(x)}`);
    const all = [...document.querySelectorAll('button, [role=tab], a')], says = (b) => [b.ariaLabel, b.title, b.textContent].filter(Boolean).map((t) => t.trim().toLowerCase()), low = x.toLowerCase();
    let found = all.filter((b) => says(b).includes(low)); if (!found.length) try { found = [...document.querySelectorAll(x)]; } catch { /* not a selector */ }
    if (!found.length) fail(`No button ${quote(x)}. To be seen now: ${[...new Set(all.filter(shown).map((b) => says(b)[0]))].join(', ')}`);
    const seen = found.filter(shown); if (seen.length > 1) fail(`${seen.length} buttons are called ${quote(x)}: use a selector`);
    const pane = found[0].closest('[role=tabpanel]')?.id.slice(5); return seen[0] ?? fail(`${quote(x)} is there but not to be seen now${pane && pane !== app.tab ? `: {"tab": "${pane}"} first` : ''}`);
  }
  const bytes = (url) => url.slice(url.indexOf(',') + 1);
  const base64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };

  const DO = {
    state: (x) => (nothing(x, 'state'), state()),
    figure(x) {
      if (x === undefined) return { body: LOOK, name: app.name, shape: { ...body.shape }, wear: [...body.wearing], under: [...app.under], props: { ...app.holding }, pose: JSON.parse(JSON.stringify(app.pose, (_, v) => (typeof v === 'number' ? round(v, 7) : v))) };
      main(); fields(x, ['body', 'name', 'shape', 'wear', 'under', 'props', 'pose'], 'figure'); if (x.body !== undefined && oneOf(x.body, Object.keys(LOOKS), 'body') !== LOOK) return DO.body(x.body, { again: true });      // the same command once more, on that body
      const shape = x.shape && shaped(x.shape), wear = x.wear && worn(x.wear), under = x.under && worn(x.under), props = x.props && heldBy(x.props), pose = x.pose === undefined ? undefined : posed(x.pose), same = app.sameOn(app.pose);
      if (x.name !== undefined) DO.name(x.name); app.select(null);
      app.change(() => {
        if (under) app.setUnder(tidy(under)); if (shape) app.setShape(tidyShape(shape)); if (wear) app.wear(wear); app.show(pose !== undefined ? poseOf(pose) : same());
        app.hold({ ...app.holding, ...(props && gripped(props)) });
      });
      const lost = Object.keys(props ?? {}).filter((s) => props[s] && !app.holding[s]); return { ...(wear && dropped(wear)), ...(lost.length && { emptied: lost }) };
    },
    catalogue, help: (x) => (x === undefined ? HELP : HELP[oneOf(x, Object.keys(HELP), 'command')]),
    expect(x) { if (!isObject(x)) fail('expect needs an object'); const d = differences(x, { ...state(), last }); if (d.length) fail(`Expected something else: ${d.join('; ')}`); },
    body(x, more) { main(); oneOf(x, Object.keys(LOOKS), 'body'); if (x === LOOK) return {}; if (!app.handOver() && app.unsaved()) fail("This browser can't keep the figure on the stand: its storage is full or turned off, so it would be lost with another body"); return restart(() => app.changeBody(x), more); },
    name(x) { if (typeof x !== 'string' || !x.trim() || x.length > $('name').maxLength) fail(`A name is a text of 1 to ${$('name').maxLength} letters, not ${quote(x)}`); $('name').value = x; $('name').onchange(); return { name: app.name }; },
    shape(x) { main(); app.reproportion(x === null ? {} : tidyShape({ ...body.shape, ...shaped(x) }), x === null ? 'Proportions reset' : 'Reshaped'); return { shape: { ...body.shape } }; },
    wear(x) { main(); const ids = worn(x); app.change(() => app.dressUp(ids)); return { wear: [...body.wearing], ...dropped(ids) }; },
    add(x) { main(); const ids = list(x).map(grown); for (const id of ids) if (!body.wearing.includes(id)) app.wearButton(id).click(); return { wear: [...body.wearing], ...dropped(ids) }; },
    remove(x) { main(); const ids = list(x).map(grown); for (const id of ids) if (body.wearing.includes(id)) app.wearButton(id).click(); else fail(`${quote(id)} is not worn`); return { wear: [...body.wearing] }; },
    limbs(x) {
      main(); fields(x, Object.keys(LIMBS), 'limbs'); for (const k in x) oneOf(x[k], Object.keys(LEVELS), 'level of a limb'); if (!mode()?.limbs) fail(`Only these can do without limbs: ${catalogue('limbs').costumes.join(', ')}. Put one on first`);
      app.change(() => app.dressUp(Object.entries(x).reduce((ids, [slot, level]) => withLimb(ids, slot, level), body.wearing))); return { limbs: limbsOf(body.wearing), props: { ...app.holding } };
    },
    eyes(x) {
      main(); if (!mode()?.gaze) fail(`Only these have other eyes: ${catalogue('eyes').costumes.join(', ')}. Put one on first`); const slots = eyeSlots();
      if (x === undefined) $('eyes').click(); else { fields(x, Object.keys(slots), 'eyes'); for (const k in x) oneOf(x[k], slots[k], k); app.change(() => app.dressUp([...body.wearing.filter((id) => !(EYE_WEAR[id]?.slot in x)), ...Object.entries(x).map(([k, v]) => `${k}-${v}`)])); }
      return { eyes: state().eyes };
    },
    hold(x) { main(); const want = heldBy(x); for (const s in want) if (want[s] && app.armless(s)) fail(`The ${HANDS[s].toLowerCase()} hand is gone, it cannot hold anything`); const to = gripped(want); app.change(() => app.hold({ ...app.holding, ...to })); body.set(app.pose); app.settleProps(); return { props: { ...app.holding }, crowded: Object.keys(HANDS).filter((s) => body.crowded[s]) }; },
    pose(x) { main(); const p = posed(x); app.commit(poseOf(p)); return { pose: poseId() }; },
    stand(x) { nothing(x, 'stand'); main(); $('stand').click(); }, vary(x) { nothing(x, 'vary'); main(); $('vary').click(); return { pose: poseId() }; }, mirror(x) { nothing(x, 'mirror'); main(); $('flip').click(); },
    shuffle(x) { nothing(x, 'shuffle'); main(); $('surprise').click(); return { pose: poseId(), wear: [...body.wearing], props: { ...app.holding } }; },
    undo(x) { nothing(x, 'undo'); main(); press($('undo'), 'Undo'); }, redo(x) { nothing(x, 'redo'); main(); press($('redo'), 'Redo'); },
    async drag(x) {
      main(); fields(x, ['handle', 'by', 'to'], 'drag', ['handle']); oneOf(x.handle, Object.keys(HANDLES), 'handle'); if (noHandle(body, x.handle)) fail(`There is no ${x.handle} on this figure now`); if (!x.by === !x.to) fail('drag needs "by" or "to"');
      const way = x.by && triple(x.by, 'by'), goal = x.to && triple(x.to, 'to'); await settle(); app.select(null); body.set(app.pose);
      const from = handleAt(poser, x.handle), before = copyPose(app.pose); grab(poser, x.handle, app.toViewer())(way ?? goal.clone().sub(from)); app.posed(); app.commit(app.land(app.pose), before);
      body.set(app.pose); const at = (v) => v.toArray().map((n) => round(n)); return { from: at(from), to: at(handleAt(poser, x.handle)) };
    },
    async turn(x) {
      main(); fields(x, ['part', 'by', 'axis', 'way'], 'turn', ['part', 'by']); oneOf(x.part, body.names, 'part'); number(x.by, 'by', -360, 360); const axis = x.axis && triple(x.axis, 'axis'); if (axis?.length() === 0) fail('axis must point somewhere'); if (x.way !== undefined) wayFor(x.part, x.way); await settle(); body.set(app.pose);
      const before = copyPose(app.pose), turned = turnPart(body, x.part, axis?.normalize() ?? app.ringAxis(x.part, x.way ?? 'turn'))(rad(x.by)); app.posed(); app.commit(app.land(app.pose), before); return { turned: round(deg(turned), 1) };
    },
    select(x) { main(); if (!isObject(x)) return app.select(x === null ? null : oneOf(x, body.names, 'part')); fields(x, ['part', 'way'], 'select', ['part']); oneOf(x.part, body.names, 'part'); if (x.way !== undefined) wayFor(x.part, x.way); app.select(x.part); if (x.way) app.useWay(x.way); },
    boop(x) { nothing(x, 'boop'); main(); if (!mode()?.boop) fail('Nothing to boop: this costume has no nose for it'); app.honk(); return { said: $('live').textContent }; },
    async where(x) { nothing(x, 'where'); await settle(); body.set(app.pose); const box = $('view').getBoundingClientRect(); const at = (p) => { const [a, b] = app.toScreen(p); return { world: p.toArray().map((n) => round(n)), page: [Math.round(a + box.left), Math.round(b + box.top)] }; }; return { ...Object.fromEntries(Object.keys(HANDLES).filter((h) => !noHandle(body, h)).map((h) => [h, at(handleAt(poser, h))])), ...(app.selected && !app.printing && { knob: at(app.knobAt()) }) }; },
    async view(x) {
      ready(); if (x === 'front') app.toFront(); else { fields(x, ['yaw', 'pitch', 'dist', 'at'], 'view'); const { yaw, pitch, dist } = x, at = x.at !== undefined && triple(x.at, 'at'); if (yaw !== undefined) number(yaw, 'yaw'); if (pitch !== undefined) number(pitch, 'pitch', -6, 83); if (dist !== undefined) number(dist, 'dist', app.NEAR, 460); Object.assign(app.goal, at && { x: at.x, y: at.y, z: at.z }, yaw !== undefined && { yaw: rad(yaw) }, pitch !== undefined && { pitch: rad(pitch) }, dist !== undefined && { dist }); app.steer(); }
      await settle();
    },
    look(x) { main(); app.lookButton(oneOf(x, Object.keys(STYLES), 'look')).click(); }, tab(x) { main(); app.openTab(oneOf(x, app.tabs, 'tab')); }, hand(x) { main(); app.useHand(oneOf(x, Object.keys(HANDS), 'hand')); },
    async screen(x) { ready(); if (oneOf(x, ['main', 'export'], 'screen') === 'export') { if (!app.printing) await app.openPrint(); } else if (app.printing) app.closePrint(); return { notes: notes() }; },
    save(x) { main(); if (x !== undefined) DO.name(x); if ($('figSave').disabled) return { saved: app.name }; if (!app.saveFigure()) fail($('figNote').textContent); return { saved: app.name }; },
    copy(x) { nothing(x, 'copy'); main(); if (!app.saveFigure(true)) fail($('figNote').textContent); return { saved: app.name }; },
    open(x) {
      main(); const { figure, discard } = typeof x === 'string' ? { figure: x } : fields(x, ['figure', 'discard'], 'open', ['figure']), f = app.figs.find((g) => g.id === figure) ?? app.figs.find((g) => g.name === figure);
      if (!f) oneOf(figure, app.figs.map((g) => g.name), 'saved figure'); lose(discard, 'open'); return openIt(f);
    },
    new(x) { main(); lose(x !== undefined && fields(x, ['discard'], 'new').discard, 'new'); return openIt(app.BLANK); },
    delete(x) { nothing(x, 'delete'); main(); const f = app.current(); if (!f) fail('No saved figure is open'); app.deleteFigure(); return { deleted: f.name }; },
    undelete(x) { nothing(x, 'undelete'); main(); if (!app.gone) fail('Nothing was just deleted'); app.undelete(); if (app.gone) fail($('figNote').firstChild.textContent); },
    savefile(x) { main(); const { file = 'figures.json' } = x === undefined ? {} : fields(x, ['file'], 'savefile'); if (!app.figs.length) fail('No figures are saved yet'); return { file, figures: app.figs.length, data: base64(new TextEncoder().encode(app.fileText())) }; },
    async openfile(x) { main(); if (x === undefined) fail('openfile needs what is in the file'); const r = await app.openFile(new File([typeof x === 'string' ? x : JSON.stringify(x)], 'figures.json')); return r ?? fail([$('figNote'), $('figSaid')].filter(shown).map((n) => n.textContent).join(' ')); },
    async export(x) {
      ready(); const { file } = x === undefined ? {} : fields(x, ['file'], 'export'), was = app.printing; if (!was) await app.openPrint(); else await app.build();
      const b = app.built, said = notes(); if (!was) app.closePrint(); if (!b) fail(said.join(' ') || 'It would not build');
      return { solid: b.solid, pieces: b.pieces, mm: { wide: round(b.size[0], 1), deep: round(b.size[1], 1), high: round(b.size[2], 1) }, triangles: new DataView(b.stl).getUint32(80, true), notes: said, ...(file !== undefined && { file, data: base64(b.stl) }) };
    },
    picture(x = {}) {
      ready(); fields(x, ['file', 'yaw', 'pitch', 'width', 'height', 'dist'], 'picture'); const { file = 'picture.png', yaw = 16, pitch = 5, width: w = 360, height: h = 520, dist = 290 } = x, k = app.tall();
      number(yaw, 'yaw'); number(pitch, 'pitch', -90, 90); number(w, 'width', 16, 4096); number(h, 'height', 16, 4096); number(dist, 'dist', 20, 1000);
      return { file, data: bytes(app.snap(app.pose, { yaw: rad(yaw), pitch: rad(pitch), w, h, dist: dist * k, y: 48 * k })) };
    },
    click(x) { press(button(x), quote(x)); return { said: $('live').textContent }; },
    seed(x) { if (x !== null) number(x, 'seed', 0, 2 ** 32 - 1); try { if (x === null) sessionStorage.removeItem(SEED); else sessionStorage.setItem(SEED, x); } catch { /* private window */ } seeded(x); },
  };

  /** One command, as [name, what it needs]. */
  const parse = (c) => { if (typeof c === 'string') return [oneOf(c, Object.keys(HELP), 'command'), undefined]; if (!isObject(c) || Object.keys(c).length !== 1) fail(`A command is a name or { name: what it needs }, not ${quote(c)}`); const [k] = Object.keys(c); return [oneOf(k, Object.keys(HELP), 'command'), c[k]]; };
  /** Do these commands in order, up to the first that fails. The answer is always JSON: { ok, steps: [{ do, ok, ...answer or error }] }. When a step starts the page again (`reload`) it stops
   *  too and says what is `left`, to be sent once the page is back. `files`: give files along as base64 `data`; without it only their size is told. */
  async function run(commands, { files = false } = {}) {
    const steps = [], all = list(commands);
    for (let i = 0; i < all.length; i++) {
      let name = String(isObject(all[i]) ? Object.keys(all[i])[0] : all[i]);
      try {
        const [k, x] = parse(all[i]); name = k; const top = app.past.at(-1), n = app.past.length, answer = (await DO[k](x)) ?? {}, step = { do: k, ok: true, ...(app.past.at(-1) !== top || app.past.length !== n ? { changed: true } : {}) };
        const { data, again, ...rest } = Array.isArray(answer) || typeof answer === 'string' ? { answer } : answer; Object.assign(step, rest, data && (files ? { data } : { bytes: Math.floor((data.length * 3) / 4) })); steps.push(step); if (k !== 'expect') last = rest;
        if (rest.reload) return { ok: true, steps, left: all.slice(again ? i : i + 1) };
      } catch (e) { steps.push({ do: name, ok: false, error: e.message }); return { ok: false, steps }; }
    }
    return { ok: true, steps };
  }
  let queue = Promise.resolve();      // one run after the other
  return { run: (commands, how) => (queue = queue.then(() => run(commands, how))), help: HELP, settle };
}
