// Bundles everything (code, font, solid maker) into one file that opens by double-clicking.
import { build } from 'esbuild';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
// The pose library of every body, worked out here so the app does not have to at every start.
const bake = (file) => Promise.all(['Male', 'Female', 'Heavy'].map(async (BODY) => [BODY, JSON.parse((await promisify(execFile)(process.execPath, [file], { env: { ...process.env, BODY }, maxBuffer: 1 << 26 })).stdout)]));
const [poses, pictures] = await Promise.all([bake('src/skin2/bake-library.mjs').then(Object.fromEntries), bake('src/skin2/bake-pictures.mjs').then((all) => Object.assign({}, ...all.map(([, x]) => x)))]);      // pictures: those on the buttons
const out = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'none',
  loader: { '.wasm': 'binary', '.css': 'text' }, define: { 'import.meta.url': '"http://localhost/"', BAKED_POSES: JSON.stringify(poses), BAKED_PICTURES: JSON.stringify(pictures) }, external: ['module', 'node:*', 'fs', 'path', 'url'] });
const font = (w) => readFileSync(`node_modules/@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-${w}-normal.woff2`).toString('base64');
const css = readFileSync('src/style.css', 'utf8').replace(/\/\*FONT(\d+)\*\//g, (_, w) => `data:font/woff2;base64,${font(w)}`);
const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
// The libraries inside ask for their notices to go wherever they go, and so do our own licenses. The bundler drops them, so they go on top here.
const notices = `Mini Muster. Copyright 2026 Mario Baez. Noncommercial use only.
Program code: PolyForm Noncommercial 1.0.0, https://polyformproject.org/licenses/noncommercial/1.0.0
The shapes and poses it contains or makes, pictures of them and exported STLs: only CC BY-NC-SA 4.0, https://creativecommons.org/licenses/by-nc-sa/4.0/
Changed versions that hold both may be shared for noncommercial use, each part under its own license.
Required Notice: Copyright 2026 Mario Baez

${readFileSync('THIRD-PARTY-NOTICES.txt', 'utf8')}`;
if (notices.includes('-->')) throw new Error('THIRD-PARTY-NOTICES.txt would end the HTML comment it is put in');
const html = readFileSync('src/index.html', 'utf8').replace('<!DOCTYPE html>', (x) => `${x}\n<!--\n${notices}\n-->`).replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
mkdirSync('dist', { recursive: true }); writeFileSync('dist/mini-muster.html', html);
console.log('dist/mini-muster.html', (html.length / 1024).toFixed(0), 'KB');
