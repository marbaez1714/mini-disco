import manifold from 'manifold-3d';
import wasm from 'manifold-3d/manifold.wasm';
import * as THREE from 'three';
import { Figure } from './figure.js';
import { POSES, STAND } from './poses.js';
import { clonePose, copyAcross, flipPose, grab, HANDLES, isSided, LIMB_OF, Rig, twist, unclip } from './rig.js';
import { bakeParts, buildStl, extent, EYE_H, lowest, planMount } from './solid.js';
import { play, sound } from './sound.js';
import { Stage } from './stage.js';
import { drawThumb } from './thumbs.js';
import { BUILDS, COLORS, gearFor, MODS, partsFor, TYPES, WARDROBE } from './look/index.js';
import * as modKit from './look/mods.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const press = (b, on) => (b.setAttribute('aria-pressed', on), b);
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const copy = (o) => JSON.parse(JSON.stringify(o));

// --- the pal ---------------------------------------------------------------------------------------
const solver = new Rig(), figure = new Figure();
const START = {
  name: 'Off-duty Surveyor',
  outfit: { hair: 'crop', hat: 'cap', top: 'jacket', bottom: 'trousers', shoes: 'boots', extra: 'satchel', build: 'average', mods: {} },
  colors: { skin: 's3', hair: 'h2', hat: 'olive', top: 'olive', bottom: 'stone', shoes: 'brick', extra: 'mustard' },
  pose: null,
};
let state = copy(START), parts = partsFor(state.outfit);
solver.gear = gearFor(state.outfit); solver.girth = BUILDS[state.outfit.build].girth;

/** Put a pose on the floor (or `air` above it) for whatever is being worn. */
function land(preset) {
  solver.set(preset.pose); unclip(solver); // presets are made bare: step round whatever this outfit carries
  const pose = solver.get();
  pose.root[1] += preset.air - lowest(solver, parts);
  return pose;
}

const KEY = 'mini-muster-1', OPT = 'mini-muster-options';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: carry on without saving */ } };
function valid(s) {
  if (!s?.pose?.q || !s.outfit || !s.colors) return false;
  return BUILDS[s.outfit.build]
    && TYPES.every((t) => (s.outfit[t] ? WARDROBE[t].items[s.outfit[t]] : WARDROBE[t].none))
    && Object.keys(COLORS).every((t) => COLORS[t].some((c) => c[0] === s.colors[t]))
    && Object.keys(STAND.pose.q).every((b) => s.pose.q[b]?.length === 4 && s.pose.q[b].every(Number.isFinite))
    && s.pose.root?.length === 3 && s.pose.root.every(Number.isFinite)
    && Object.keys(s.outfit.mods ?? {}).every((m) => MODS[m]) && (s.outfit.mods?.zombie?.missing ?? []).every((b) => BITS.some(([id]) => id === b));
}
// What zombie mode can lose, with names for the buttons.
const BITS = modKit.ZOMBIE_BITS ?? [['handL', 'Left hand'], ['handR', 'Right hand'], ['foreL', 'Left forearm'], ['foreR', 'Right forearm'],
  ['shinL', 'Left lower leg'], ['shinR', 'Right lower leg'], ['jaw', 'Jaw'], ['earL', 'Left ear'], ['earR', 'Right ear']];
const saved = read(KEY);
if (valid(saved)) { state = { ...state, ...saved }; parts = partsFor(state.outfit); solver.gear = gearFor(state.outfit); solver.girth = BUILDS[state.outfit.build].girth; } else state.pose = land(POSES.ease);
const options = { mm: 8, mount: 'pins', sound: false, taught: 0, ...read(OPT) };
solver.set(state.pose);

// --- undo --------------------------------------------------------------------------------------------
const past = [], future = [];
const store = () => { write(KEY, state); frame(); };
const frame = () => { solver.set(state.pose); stage.top = extent(solver, parts)[1]; };
const say = (t) => { $('live').textContent = t; };
function buttons() { $('undo').disabled = !past.length; $('redo').disabled = !future.length; }
function remember(before) { past.push(before); if (past.length > 100) past.shift(); future.length = 0; buttons(); }
function load(s) { state = copy(s); solver.set(state.pose); dress(); refresh(); store(); }
function step(from, to, word) {
  if (!from.length || stage.busy) return;
  to.push(copy(state)); load(from.pop()); say(word); buttons();
}
/** Run an edit as one undo step. Returns false if it changed nothing. */
function change(fn) {
  if (stage.busy) stage.cancel();
  const before = copy(state);
  fn();
  if (JSON.stringify(before) === JSON.stringify(state)) return false;
  remember(before); store();
  return true;
}
function dress() { parts = partsFor(state.outfit); solver.gear = gearFor(state.outfit); solver.girth = BUILDS[state.outfit.build].girth; figure.dress(state.outfit, state.colors); $('name').value = state.name; }
function setPose(p, jump = 30) {
  state.pose = p; solver.set(p);
  if (!calm.matches && jump) figure.jump(jump);
  posesChanged();
}

// --- stage ---------------------------------------------------------------------------------------------
let stage;
try {
  stage = new Stage($('view'), figure, solver, {
    focus(h) { if (stage) hint(h && !stage.selected ? HANDLES[h].label : ''); },
    select: chip,
    grab() {
      play('grab');
      learned(0);
    },
    moved: settle,
    drop(h, before) {
      play('drop');
      state.pose = solver.get();
      if (JSON.stringify(before) === JSON.stringify(state.pose)) return;
      remember({ ...copy(state), pose: before }); figure.kick(LIMB_OF[h]); store(); posesChanged();
    },
    cancel() { state.pose = solver.get(); },
  });
} catch (err) { $('nogl').hidden = false; throw err; }
stage.coarse = matchMedia('(pointer:coarse)').matches;
stage.teach = !options.taught;
stage.onOrbit = () => learned(1);

/** Nobody sinks through the floor: if something would, the whole pal is pushed up. */
function settle() {
  const low = lowest(solver, parts);
  if (low < -0.05) { solver.bones.hips.position.y -= low; solver.group.updateMatrixWorld(true); }
  state.pose = solver.get();
}
// Three things worth knowing, each shown until it has been done once.
const LESSONS = ['Drag a hand to pose', 'Drag the mat to turn the figure', 'Tap a body part to twist it'];
function learned(n) {
  if (options.taught !== n) return;
  options.taught = n + 1; stage.teach = false; write(OPT, options); hint('');
}
function hint(text) {
  const t = text || LESSONS[options.taught];
  if (t) $('hint').textContent = t;
  $('hint').classList.toggle('gone', !t || !$('chip').hidden || !!stage.locked);
}
const limbName = (h) => HANDLES[h].label.replace(/elbow|hand/, 'arm').replace(/knee|foot/, 'leg');
function chip(h) {
  $('chip').hidden = !h;
  if (h) { $('chip').firstChild.textContent = limbName(h); $('limbCopy').hidden = !isSided(h); }
  if (h) learned(2); else hint('');
}
function setSafely(p) { solver.set(p); settle(); setPose(state.pose, 0); }
$('limbReset').onclick = () => {
  const h = stage.selected;
  change(() => { const p = clonePose(state.pose); for (const b of LIMB_OF[h]) p.q[b] = [...STAND.pose.q[b]]; setSafely(p); });
  say(`${limbName(h)} reset`);
};
$('limbCopy').onclick = () => { change(() => setSafely(copyAcross(state.pose, stage.selected))); say('Copied to the other side'); };

// --- actions ----------------------------------------------------------------------------------------------
$('undo').onclick = () => step(past, future, 'Undone');
$('redo').onclick = () => step(future, past, 'Redone');
$('front').onclick = () => stage.front();
$('flip').onclick = () => { change(() => { setSafely(flipPose(state.pose)); if (!calm.matches) figure.jump(24); }); play('pose'); say('Flipped'); };
$('stand').onclick = () => { change(() => setPose(land(STAND), 20)); play('pose'); say('Standing up'); };
$('surprise').onclick = surprise;
$('sound').onclick = () => { options.sound = sound.on = !sound.on; write(OPT, options); press($('sound'), sound.on); play('wear'); };
sound.on = options.sound; press($('sound'), sound.on);
$('name').onchange = () => { const v = $('name').value.trim() || state.name; change(() => { state.name = v; }); $('name').value = v; };
$('name').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); };

const MOOD = { salute: ['Dutiful', 'Keen'], wave: ['Cheery', 'Departing'], cheer: ['Victorious', 'Elated'], think: ['Puzzled', 'Pensive'], shrug: ['Clueless', 'Unbothered'],
  lookout: ['Watchful', 'Lost'], sneak: ['Sneaky', 'Suspicious'], sit: ['Resting', 'Weary'], kick: ['Furious', 'Showboating'], guard: ['Scrappy', 'Ready'],
  throw: ['Sporty', 'Reckless'], shamble: ['Shambling', 'Undead'], disco: ['Groovy', 'Funky'], juggle: ['Showy', 'Juggling'], crawl: ['Crawling', 'Desperate'],
  ninja: ['Speedy', 'Unstoppable'], bow: ['Humble', 'Polite'], ease: ['Off-duty', 'Idle'], walk: ['Late', 'Passing'], run: ['Very late', 'Fleeing'], point: ['Bossy', 'Helpful'], hail: ['Friendly', 'Stranded'], hips: ['Unimpressed', 'Senior'], carry: ['Overloaded', 'Busy'], kneel: ['Diligent', 'Roadside'], surrender: ['Innocent', 'Startled'] };
const WHO = { tophat: 'Magician', viking: 'Raider', tricorn: 'Pirate', chef: 'Chef', crown: 'Monarch', wizard: 'Wizard', cone: 'Roadworker', cowboy: 'Wrangler',
  helmet: 'Trooper', pith: 'Explorer', fez: 'Traveller', bearskin: 'Guardsman', jester: 'Jester', duck: 'Bather', shark: 'Mascot', foil: 'Believer', party: 'Guest',
  saucepan: 'Cook', lampshade: 'Party animal', propeller: 'Inventor', cake: 'Birthday', antlers: 'Hunter', unicorn: 'Dreamer', sombrero: 'Traveller', ushanka: 'Trapper',
  bowler: 'Clerk', beret: 'Painter', beanie: 'Skater', bucket: 'Angler', flatcap: 'Grandad', baseball: 'Fan', hood: 'Stranger', cap: 'Driver', hardhat: 'Engineer', brim: 'Prospector', coat: 'Inspector', jacket: 'Mechanic', shirt: 'Clerk', shorts: 'Courier', skirt: 'Surveyor', tall: 'Rider', backpack: 'Hiker', satchel: 'Surveyor', case: 'Commuter' };
function surprise() {
  change(() => {
    const o = state.outfit, c = state.colors;
    const bareOdds = { hair: 0.1, hat: 0.4, extra: 0.35 };
    for (const t of TYPES) o[t] = Math.random() < (bareOdds[t] ?? 0) ? null : pickOne(Object.keys(WARDROBE[t].items));
    for (const t in COLORS) c[t] = pickOne(COLORS[t])[0];
    // Neighbouring clothes should not melt into each other.
    for (const [a, b] of [['bottom', 'top'], ['shoes', 'bottom'], ['extra', 'top']]) while (c[a] === c[b]) c[a] = pickOne(COLORS[a])[0];
    c.skin = pickOne(COLORS.skin.slice(0, 6))[0]; c.hair = pickOne(COLORS.hair.slice(0, 6))[0];
    o.build = pickOne(Object.keys(BUILDS));
    // Now and then, something odd.
    o.mods = {};
    if (Math.random() < 0.08) o.mods.clown = true;
    if (Math.random() < 0.08) o.mods.zombie = { missing: [pickOne(BITS)[0]] };
    parts = partsFor(o); solver.gear = gearFor(o); solver.girth = BUILDS[o.build].girth;
    const id = pickOne(Object.keys(POSES).filter((k) => !same(POSES[k])));
    setPose(land(POSES[id]), 40);
    const who = [o.hat, o.extra, o.top, o.bottom].filter((i) => WHO[i]);
    state.name = `${pickOne(MOOD[id] ?? ['Plucky', 'Mysterious'])} ${o.mods.zombie ? 'Zombie' : o.mods.clown ? 'Clown' : who.length ? WHO[pickOne(who)] : 'Stranger'}`;
  });
  dress(); refresh(); play('party'); say(state.name);
}

// --- panel ------------------------------------------------------------------------------------------------------
let tab = 'clothes', type = 'top';
function tabs(box, entries, current, go) {
  const ids = Object.keys(entries);
  box.replaceChildren(...ids.map((id, i) => {
    const b = entries[id]();
    b.setAttribute('role', 'tab'); b.dataset.id = id; b.setAttribute('aria-selected', id === current); b.tabIndex = id === current ? 0 : -1;
    b.onclick = () => { go(id); box.querySelector(`[data-id=${id}]`).focus({ preventScroll: true }); };
    b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) box.children[(i + d + ids.length) % ids.length].click(); };
    return b;
  }));
}
const wearing = (t, id) => ({ ...state.outfit, [t]: id });
// Close to a preset, allowing for the nudges that keep limbs out of the gear.
const near = (p) => Object.keys(p.pose.q).every((b) => Math.abs(p.pose.q[b].reduce((s, v, i) => s + v * state.pose.q[b][i], 0)) > 0.995);
const same = (p) => Object.keys(p.pose.q).every((b) => Math.abs(p.pose.q[b].reduce((s, v, i) => s + v * state.pose.q[b][i], 0)) > 0.99995);

function refresh() {
  const name = { poses: 'Poses', clothes: 'Clothes', body: 'Body', mods: 'Mods' };
  tabs($('tabs'), Object.fromEntries(Object.keys(name).map((id) => [id, () => el('button', { textContent: name[id] })])), tab, (id) => { tab = id; refresh(); });
  $('types').hidden = tab !== 'clothes';
  if (tab === 'clothes') { drawTypes(); drawClothes(); } else if (tab === 'poses') drawPoses(); else if (tab === 'mods') drawMods(); else drawBody();
}
function drawTypes() {
  tabs($('types'), Object.fromEntries(TYPES.map((t) => [t, () => {
    const c = el('canvas');
    drawThumb(c, { outfit: wearing(t, state.outfit[t] ?? Object.keys(WARDROBE[t].items)[0]), colors: state.colors, type: t });
    return el('button', {}, c, WARDROBE[t].name);
  }])), type, (t) => { type = t; drawTypes(); drawClothes(); });
}
function tile(name, on, paint, click) {
  const c = paint ? el('canvas') : el('span', { className: 'nil' });
  paint?.(c);
  const b = press(el('button', { className: 'tile' }, c, name), on);
  b.redraw = () => paint?.(c);
  b.onclick = () => click(b);
  return b;
}
function swatches(t) {
  return el('div', { className: 'swatches', role: 'group', ariaLabel: 'Colour' }, ...COLORS[t].map(([id, name, hex]) => {
    const i = el('i'); i.style.setProperty('--c', hex);
    const b = press(el('button', { ariaLabel: name, title: name }, i), state.colors[t] === id);
    b.onclick = () => {
      if (!change(() => { state.colors[t] = id; })) return;
      figure.dress(state.outfit, state.colors); play('wear'); say(name);
      for (const x of b.parentElement.children) press(x, x === b);
      for (const x of $('body').querySelectorAll('.tile')) x.redraw();
      if (tab === 'clothes') drawTypes();
    };
    return b;
  }));
}
/** Put something on, with a hop, and mark the chosen tile without rebuilding the row. */
function wear(t, id, name, b) {
  if (!change(() => { state.outfit[t] = id; parts = partsFor(state.outfit); solver.gear = gearFor(state.outfit); solver.girth = BUILDS[state.outfit.build].girth; solver.set(state.pose); unclip(solver); settle(); })) return;
  dress(); play('wear'); say(name);
  if (!calm.matches) { figure.jump(26); figure.shake(1.6); }
  for (const x of b.parentElement.children) press(x, x === b);
  if (tab === 'clothes') drawTypes();
}
function drawClothes() {
  const w = WARDROBE[type], t = type;
  const list = Object.entries(w.items).map(([id, item]) => tile(item.name, state.outfit[t] === id,
    (c) => drawThumb(c, { outfit: wearing(t, id), colors: state.colors, type: t }), (b) => wear(t, id, item.name, b)));
  if (w.none) list.push(tile(w.none, !state.outfit[t], null, (b) => wear(t, null, w.none, b)));
  $('body').replaceChildren(el('div', { className: list.length > 6 ? 'tiles three' : 'tiles' }, ...list), el('h2', { textContent: 'Colour' }), swatches(t));
}
function drawPoses() {
  $('body').replaceChildren(el('div', { className: 'tiles three' }, ...Object.values(POSES).map((p) => {
    const b = tile(p.name, same(p), (c) => drawThumb(c, { outfit: state.outfit, colors: state.colors, pose: p.pose, yaw: 0.3 }),
      () => { change(() => setPose(land(p), 34)); play('pose'); say(p.name); });
    b.pose = p;
    return b;
  })));
}
function posesChanged() { if (tab === 'poses') for (const b of $('body').querySelectorAll('.tile')) press(b, same(b.pose)); }
function drawBody() {
  $('body').replaceChildren(
    el('h2', { textContent: 'Build' }),
    el('div', { className: 'tiles three' }, ...Object.entries(BUILDS).map(([id, f]) => tile(f.name, state.outfit.build === id,
      (c) => drawThumb(c, { outfit: wearing('build', id), colors: state.colors, yaw: 0.2 }), (b) => wear('build', id, f.name, b)))),
    el('h2', { textContent: 'Skin' }), swatches('skin'));
}

// --- mods: laid over any outfit -------------------------------------------------------------------------------------
const POSE_FOR = { clown: 'juggle', zombie: 'shamble' };
/** Change the mods as one undo step, re-dressing and settling the figure. */
function remod(fn, word) {
  const ok = change(() => {
    const m = (state.outfit.mods = copy(state.outfit.mods ?? {})), was = Object.keys(m).join();
    fn(m);
    parts = partsFor(state.outfit); solver.gear = gearFor(state.outfit); solver.set(state.pose);
    // Switching a mode on from a preset pose strikes that mode's pose; a hand-made pose is left alone.
    const added = Object.keys(m).find((k) => !was.split(',').includes(k));
    if (added && POSES[POSE_FOR[added]] && Object.values(POSES).some(near)) setPose(land(POSES[POSE_FOR[added]]), 40);
    else { unclip(solver); settle(); }
  });
  if (!ok) return;
  dress(); play('wear'); say(word);
  if (!calm.matches) { figure.jump(30); figure.shake(2.4); }
  drawMods();
}
function drawMods() {
  const m = state.outfit.mods ?? {}, look = (mods) => (c) => drawThumb(c, { outfit: { ...state.outfit, mods }, colors: state.colors, yaw: 0.3 });
  const modes = Object.entries(MODS).map(([id, mod]) => {
    const on = !!m[id], label = (mod.name ?? id).toUpperCase();
    const alone = { [id]: id === 'zombie' ? { missing: m.zombie?.missing?.length ? m.zombie.missing : ['handL', 'jaw'] } : true };
    return tile(label.endsWith('MODE') ? label : `${label} MODE`, on, look(alone),
      () => remod((x) => { if (on) delete x[id]; else x[id] = id === 'zombie' ? { missing: [pickOne(BITS)[0]] } : true; }, `${mod.name ?? id} ${on ? 'off' : 'on'}`));
  });
  const out = [el('h2', { textContent: 'Modifiers' }), el('div', { className: 'tiles' }, ...modes)];
  if (m.zombie) {
    const gone = new Set(m.zombie.missing ?? []);
    const toggle = (id, name) => { const b = press(el('button', { className: 'bit', textContent: name }), gone.has(id)); b.onclick = () => remod((x) => { const s = new Set(x.zombie.missing); if (s.has(id)) s.delete(id); else s.add(id); x.zombie = { ...x.zombie, missing: [...s] }; }, `${name} ${gone.has(id) ? 'back' : 'gone'}`); return b; };
    const more = el('button', { className: 'wide', textContent: 'Lose another bit' });
    const left = BITS.filter(([id]) => !gone.has(id));
    more.disabled = !left.length;
    more.onclick = () => { const [id, name] = pickOne(left); remod((x) => { x.zombie = { ...x.zombie, missing: [...gone, id] }; }, `${name} fell off`); };
    const patch = el('button', { className: 'wide', textContent: 'Patch up' });
    patch.disabled = !gone.size;
    patch.onclick = () => remod((x) => { x.zombie = { ...x.zombie, missing: [] }; }, 'All patched up');
    out.push(el('h2', { textContent: 'Missing bits' }), el('div', { className: 'bits' }, ...BITS.map(([id, name]) => toggle(id, name))), el('div', { className: 'pair' }, more, patch));
  }
  $('body').replaceChildren(...out);
}

// --- export -------------------------------------------------------------------------------------------------------
let maker, built;
const loadMaker = () => (maker ??= (async () => {
  try {
    const m = await manifold({ wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength), locateFile: () => 'inline' });
    m.setup();
    return m;
  } catch (e) { console.warn('Solid maker unavailable, using separate shells', e); return null; }
})());
// Published on claude.ai, files go through the host; opened as a plain page, the browser downloads them.
const hostSave = window.claude?.use?.('downloads').catch(() => null);
const soon = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms, null))]);

const slug = (s) => s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'pal';
const MOUNTS = { pins: 'Pins on a strip', base: 'Round base', none: 'None' };
const resize = (mm) => { options.mm = Math.min(200, Math.max(4, mm)); write(OPT, options); build(); };
for (const mm of [6, 8, 10]) { const b = el('button', { textContent: `${mm} mm` }); b.mm = mm; b.onclick = () => resize(mm); $('sizes').append(b); }
const other = el('input', { type: 'number', min: 4, max: 200, step: 'any', placeholder: 'Other', ariaLabel: 'Other scale in millimetres' });
other.onchange = () => { if (+other.value) resize(+other.value); };
$('sizes').append(el('div', { className: 'field' }, other, 'mm'));
for (const id in MOUNTS) { const b = el('button', { textContent: MOUNTS[id] }); b.mount = id; b.onclick = () => { options.mount = id; write(OPT, options); build(); }; $('mounts').append(b); }
let openedAt = 0;
function openPrint() {
  if (stage.busy) stage.cancel();
  stage.select(null); stage.setHover(null); stage.locked = true; hint(''); openedAt = performance.now();
  for (const id of ['make', 'actions', 'tools']) $(id).hidden = true;
  $('print').hidden = false; document.body.classList.add('printing'); $('file').value = slug(state.name);
  figure.setClay(true);
  if (!calm.matches) figure.jump(26);
  $('printTitle').focus(); build();
}
function closePrint() {
  stage.locked = false; figure.setClay(false); stage.showMount(null);
  for (const id of ['make', 'actions', 'tools']) $(id).hidden = false;
  $('print').hidden = true; document.body.classList.remove('printing'); hint(''); $('export').focus();
}
async function build() {
  for (const b of $('sizes').children) if (b.mm) press(b, b.mm === options.mm);
  other.value = [6, 8, 10].includes(options.mm) ? '' : options.mm;
  for (const b of $('mounts').children) press(b, b.mount === options.mount);
  solver.set(state.pose);
  const solids = bakeParts(solver, parts), mount = planMount(solids, options);
  stage.showMount(mount);
  $('mountWhy').textContent = mount.why;
  const span = drawThumb($('tiny'), { outfit: state.outfit, colors: state.colors, pose: state.pose, yaw: 0.3, clay: true });
  $('tiny').style.width = $('tiny').style.height = `${span * options.mm / EYE_H}mm`;
  $('save').disabled = true; $('result').textContent = ''; built = null;
  const slow = setTimeout(() => { $('facts').textContent = 'Building…'; }, 300);
  try {
    built = buildStl(await loadMaker(), solids, options);
    const [w, d, h] = built.size.map((v) => v.toFixed(1));
    $('facts').textContent = `Prints ${h} mm tall, ${w} mm wide and ${d} mm deep${options.mount === 'none' ? '' : ', including the mount'}.`;
    if (!built.solid) $('result').textContent = "The pieces couldn't be fused on this device. Overlaps can print hollow in resin, so run your slicer's repair first.";
    else if (built.pieces > 1) $('result').textContent = 'Some parts are not touching, so they will print separately.';
    else if (options.mm < 6) $('result').textContent = 'Below 6 mm, wrists and ankles get very thin and may not survive.';
    $('save').disabled = false;
  } catch (e) {
    console.error(e);
    $('facts').textContent = ''; $('result').textContent = "That pose wouldn't build. Go back, nudge it a little and try again.";
  } finally { clearTimeout(slow); }
}
async function save() {
  // Download sits where Export was, so ignore the second half of a double-click.
  if (!built || performance.now() - openedAt < 500) return;
  const name = `${slug($('file').value)}-${options.mm}mm.stl`, data = new Blob([built.stl], { type: 'model/stl' });
  $('save').disabled = true;
  try {
    if (hostSave) {
      const host = await soon(hostSave, 8000);
      if (!host) throw new Error('no downloads here');
      await host.save({ filename: name, data });
    } else {
      const a = el('a', { href: URL.createObjectURL(data), download: name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    }
    $('result').textContent = `Download started: ${name}`;
    play('party');
    if (!calm.matches) { figure.jump(45); }
  } catch (e) {
    $('result').textContent = { declined: 'Nothing was saved. Your figure is still here.', rate_limited: 'One moment. Wait a few seconds, then try again.' }[e?.code]
      ?? "Saving isn't available in this view. Open Mini Muster in a browser on a computer and try again.";
  }
  $('save').disabled = false; $('result').scrollIntoView({ block: 'nearest' });
}
$('export').onclick = openPrint; $('back').onclick = closePrint; $('save').onclick = save;

// --- keyboard posing ---------------------------------------------------------------------------------------------
const handles = Object.keys(HANDLES);
let at = handles.indexOf('handR'), held = null, mover = null, pulled = null;
function drawParts() {
  $('parts').replaceChildren(
    ...handles.map((h, i) => { const o = el('div', { id: 'part-' + h, textContent: HANDLES[h].label }); o.setAttribute('role', 'option'); o.setAttribute('aria-selected', i === at); return o; }),
    el('p', { textContent: held ? 'Arrows move it. Page Up and Page Down push it away or closer. Shift and arrows twist. Enter keeps it, Esc puts it back.' : 'Up and Down choose. Enter grabs.' }));
  $('parts').setAttribute('aria-activedescendant', 'part-' + handles[at]);
}
function letGo(keep) {
  if (!held) return;
  if (!keep) { solver.set(held.pose); state.pose = held.pose; } else if (JSON.stringify(held.pose) !== JSON.stringify(state.pose)) { remember(held); store(); posesChanged(); }
  say(keep ? 'Kept' : 'Put back'); held = mover = null; drawParts();
}
$('parts').onfocus = () => { if (!stage.locked) { drawParts(); stage.select(handles[at]); } };
$('parts').onblur = () => letGo(true);
$('parts').onkeydown = (e) => {
  if (stage.locked || e.ctrlKey || e.metaKey) return;
  const h = handles[at], arrow = { ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], ArrowUp: [0, 1, 0], ArrowDown: [0, -1, 0], PageUp: [0, 0, -1], PageDown: [0, 0, 1] }[e.key];
  if (e.key === 'Enter' || e.key === ' ') {
    if (held) letGo(true); else { held = copy(state); say(`${HANDLES[h].label} grabbed`); }
  } else if (e.key === 'Escape' && held) letGo(false);
  else if (arrow && held) {
    grab.view = stage.camera.getWorldDirection(new THREE.Vector3()).negate();
    if (!e.shiftKey) {
      // One long pull made of small steps, so a foot can leave the floor.
      if (!mover) { mover = grab(solver, h); pulled = new THREE.Vector3(); }
      mover(pulled.add(new THREE.Vector3(...arrow).multiplyScalar(2.5).applyQuaternion(stage.camera.quaternion)).clampLength(0, 60));
    } else if (arrow[0] && !/elbow|knee/.test(h)) { mover = null; twist(solver, h)(arrow[0] * -0.14); }
    settle();
  } else if (arrow?.[1]) { at = (at - arrow[1] + handles.length) % handles.length; stage.select(handles[at]); say(HANDLES[handles[at]].label); } else return;
  e.preventDefault(); e.stopPropagation(); drawParts();
};
addEventListener('keydown', (e) => {
  if (e.target.matches('input:not([type=checkbox])')) return;
  const key = (e.ctrlKey || e.metaKey) && e.key.toLowerCase();
  if ((key === 'z' || key === 'y') && !stage.locked) { e.preventDefault(); letGo(true); $(key === 'y' || e.shiftKey ? 'redo' : 'undo').click(); } else if (e.key === 'Escape') { if (stage.locked) closePrint(); else { stage.cancel(); stage.select(null); } }
});

// --- go --------------------------------------------------------------------------------------------------------------
dress(); frame(); figure.snap(state.pose); drawParts(); buttons(); refresh(); chip(null);
if (!calm.matches) figure.jump(36);
let last = performance.now();
const within1 = (v) => Math.max(-1, Math.min(1, v));
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min((now - last) / 1000, 0.1) || 0.016;
  last = now;
  const g = calm.matches || stage.locked || !stage.gaze ? [0, 0.4] : stage.gaze, soft = 1 - Math.exp(-dt * 8);
  figure.look.x += (within1(g[0]) - figure.look.x) * soft;
  figure.look.y += (within1(g[1] - 0.4) - figure.look.y) * soft;
  figure.update(dt, state.pose, { held: stage.busy || !!held, calm: calm.matches });
  stage.frame(dt);
}
requestAnimationFrame(tick);
if ('requestIdleCallback' in window) requestIdleCallback(loadMaker); else setTimeout(loadMaker, 1500);

// Used by the automated checks.
window.miniMuster = { get state() { return state; }, load, solver, stage, figure, makeStl: async (o = options) => { solver.set(state.pose); return buildStl(await loadMaker(), bakeParts(solver, parts), o); } };
