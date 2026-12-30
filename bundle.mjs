// The app as one HTML page: code, looks, font, solid maker and notices. build.mjs writes it to dist/ with the baked poses and pictures in it; muster.mjs makes it
// straight from the sources, without waiting for those.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (file) => fileURLToPath(new URL(file, import.meta.url)), read = (file) => readFileSync(at(file), 'utf8');
/** `poses`, `pictures`: what the bake scripts made; without them the app works the poses out itself, and its buttons have no pictures. */
export async function page({ poses, pictures, minify = true } = {}) {
  const baked = { ...(poses && { BAKED_POSES: JSON.stringify(poses) }), ...(pictures && { BAKED_PICTURES: JSON.stringify(pictures) }) };
  const out = await build({ absWorkingDir: at('.'), entryPoints: ['src/main.js'], bundle: true, minify, format: 'iife', target: 'es2022', write: false, legalComments: 'none', logLevel: 'silent',
    loader: { '.wasm': 'binary', '.css': 'text' }, define: { 'import.meta.url': '"http://localhost/"', ...baked }, external: ['module', 'node:*', 'fs', 'path', 'url'] });
  const font = (w) => readFileSync(at(`node_modules/@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-${w}-normal.woff2`)).toString('base64');
  const css = read('src/style.css').replace(/\/\*FONT(\d+)\*\//g, (_, w) => `data:font/woff2;base64,${font(w)}`);
  const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script').replaceAll('\r\n', '\n');      // browsers read it with these line ends, and the hash below is of what they read
  // What the page may do: run this one script and its WebAssembly, and use what is inside the file. Nothing is loaded from elsewhere and nothing can be sent anywhere.
  const policy = `default-src 'none'; script-src 'sha256-${createHash('sha256').update(js).digest('base64')}' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'`;
  // The libraries inside ask for their notices to go wherever they go, and so do our own licenses. The bundler drops them, so they go on top here.
  const notices = `Mini Muster. Copyright 2026 Mario Baez. Noncommercial use only.
Program code: PolyForm Noncommercial 1.0.0, https://polyformproject.org/licenses/noncommercial/1.0.0
The shapes and poses it contains or makes, pictures of them and exported STLs: only CC BY-NC-SA 4.0, https://creativecommons.org/licenses/by-nc-sa/4.0/
Changed versions that hold both may be shared for noncommercial use, each part under its own license.
Required Notice: Copyright 2026 Mario Baez

${read('THIRD-PARTY-NOTICES.txt')}`;
  if (notices.includes('-->')) throw new Error('THIRD-PARTY-NOTICES.txt would end the HTML comment it is put in');
  return read('src/index.html').replace('<!DOCTYPE html>', (x) => `${x}\n<!--\n${notices}\n-->`).replace('/*CSP*/', () => policy).replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
}
