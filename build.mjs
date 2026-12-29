// Bundles everything (code, font, solid maker) into one file that opens by double-clicking.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdirSync, writeFileSync } from 'node:fs';
import { page } from './bundle.mjs';
// The pose library of every body, worked out here so the app does not have to at every start.
const bake = (file) => Promise.all(['Male', 'Female', 'Heavy'].map(async (BODY) => [BODY, JSON.parse((await promisify(execFile)(process.execPath, [file], { env: { ...process.env, BODY }, maxBuffer: 1 << 26 })).stdout)]));
const [poses, pictures] = await Promise.all([bake('src/skin2/bake-library.mjs').then(Object.fromEntries), bake('src/skin2/bake-pictures.mjs').then((all) => Object.assign({}, ...all.map(([, x]) => x)))]);      // pictures: those on the buttons
const html = await page({ poses, pictures });
mkdirSync('dist', { recursive: true }); writeFileSync('dist/mini-muster.html', html);
mkdirSync('test/tmp', { recursive: true }); writeFileSync('test/tmp/pictures.json', JSON.stringify(pictures));      // for muster.mjs, which does not draw them itself
console.log('dist/mini-muster.html', (html.length / 1024).toFixed(0), 'KB');
