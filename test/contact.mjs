// node test/contact.mjs sheet.json out.png   Many views of the app's figures on one picture, to judge shapes by eye.
// The JSON is a list of cells, or { "cells": [...], "columns": 4, "size": [320, 420] }. A cell can have `body`, `wear`, `hold`, `pose`, `shape` and `limbs` as in muster.mjs (what is left out stays as in
// the cell before), and how it is seen: `yaw`, `pitch` in degrees, `on`: all (default), head, torso, hips, legs, feet, hand_l, hand_r or [x, y, z], `span`: how many units high the view is.
// In grey under a low light, as a print shows its facets; `"colour": true` for the colours of the screen. --root=<folder>: another copy of the app, to compare with. A few cells take a second.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2), root = args.find((a) => a.startsWith('--root='))?.slice(7) ?? '.', [from, to = 'test/tmp/contact.png'] = args.filter((a) => !a.startsWith('--'));
if (!from) { console.log('node test/contact.mjs sheet.json out.png'); process.exit(2); }
const { open } = await import(pathToFileURL(resolve(root, 'muster.mjs'))), read = JSON.parse(readFileSync(from, 'utf8')), { cells, columns = Math.min(4, cells.length), size = [320, 420] } = Array.isArray(read) ? { cells: read } : read;

const SPAN = { all: 112, head: 26, torso: 46, hips: 40, legs: 56, feet: 34, hand_l: 24, hand_r: 24 };
/** Runs in the page: one view, as a data URL. */
function shoot({ yaw = 16, pitch = 6, on = 'all', span, colour = false }, spans, [w, h]) {
  const { body, scene, mesh, pose, snap } = window.skinMuster, rad = (x) => (x * Math.PI) / 180, bone = (n) => body.bones[n].getWorldPosition(body.bones[n].position.clone()).toArray(); body.set(pose); const end = (n) => body.carry(n, body.data.tail[n]).toArray();
  const mid = (a, b) => a.map((x, i) => (x + b[i]) / 2), P = body.figure(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; P.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  const at = Array.isArray(on) ? on : on === 'all' ? mid(lo, hi) : on === 'head' ? bone('head').map((v, i) => v + (i === 1 ? 5 : 0)) : on === 'torso' ? bone('spine_02') : on === 'hips' ? bone('pelvis') : on === 'legs' ? mid(bone('calf_l'), bone('calf_r')) : on === 'feet' ? mid(end('foot_l'), end('foot_r')) : mid(bone(on), end(on));
  const lights = [], sun = [], was = scene.overrideMaterial; let grey = null;
  if (!colour) {
    grey = mesh.material.clone(); grey.onBeforeCompile = () => {}; grey.customProgramCacheKey = () => 'contact'; grey.vertexColors = false; grey.color.set('#b9b9b5'); scene.overrideMaterial = grey;
    scene.traverse((o) => { if (o.isHemisphereLight) { lights.push([o, o.intensity]); o.intensity = 0.7; } else if (o.isDirectionalLight) { lights.push([o, o.intensity]); sun.push([o, o.position.clone()]); o.intensity = sun.length === 1 ? 3 : 0.5; } });
    const a = rad(yaw - 62); sun[0][0].position.set(Math.sin(a) * 150, 95, Math.cos(a) * 150);      // from the side of what is seen
  }
  const tall = Math.max(hi[1] - lo[1], (Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) * h) / w) * 1.06;
  try { return snap(pose, { yaw: rad(yaw), pitch: rad(pitch), w, h, at, span: span ?? (on === 'all' ? Math.max(tall, 60) : spans[on] ?? 30), bg: '#5a6a70' }); } finally { scene.overrideMaterial = was; for (const [l, x] of lights) l.intensity = x; for (const [l, p] of sun) l.position.copy(p); }
}
const app = await open(); let body = 'Male'; const shots = [];
for (const [i, c] of cells.entries()) {
  const steps = []; if (c.body && c.body !== body) steps.push({ body: (body = c.body) });
  for (const k of ['shape', 'wear', 'limbs', 'hold', 'pose']) if (c[k] !== undefined) steps.push({ [k]: c[k] });
  if (steps.length) { const r = await app.run(steps); if (!r.ok) { console.log(`cell ${i + 1}: ${r.steps.at(-1).error}`); await app.close(); process.exit(1); } }
  shots.push({ url: await app.evaluate(`(${shoot})(${JSON.stringify(c)}, ${JSON.stringify(SPAN)}, ${JSON.stringify(size)})`), text: c.label ?? `${i + 1} ${[body, [c.wear].flat().join('+'), c.hold && Object.values(c.hold).join('/'), c.pose, c.on].filter(Boolean).join(' ')}` });
}
const url = await app.evaluate(`(async (shots, n, [w, h]) => {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = n * w; c.height = Math.ceil(shots.length / n) * h; g.font = '13px sans-serif';
  for (const [i, { url, text }] of shots.entries()) { const m = new Image(); m.src = url; await m.decode(); const x = (i % n) * w, y = Math.floor(i / n) * h; g.drawImage(m, x, y); g.fillStyle = '#000a'; g.fillRect(x, y, w, 18); g.fillStyle = '#fff'; g.fillText(text, x + 4, y + 13, w - 8); }
  return c.toDataURL('image/png');
})(${JSON.stringify(shots)}, ${columns}, ${JSON.stringify(size)})`);
await app.close(); mkdirSync(dirname(resolve(to)), { recursive: true }); writeFileSync(to, Buffer.from(url.split(',')[1], 'base64')); console.log(`${shots.length} views in ${to}`); process.exit(0);
