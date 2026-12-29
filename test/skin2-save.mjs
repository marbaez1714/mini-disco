// node test/skin2-save.mjs   A tiny local helper for the ?skin=1 screenshots: the page POSTs a PNG (as a data URL) to
// http://127.0.0.1:4175/save?to=docs/skin/name.png and it is written under docs/skin/ or test/tmp/ only.
// GET /ref/<name>.png, /tmp/<name>.png and /skin/<name>.png serve pictures from docs/refs/, test/tmp/ and docs/skin/
// (for side-by-side comparisons).
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, normalize } from 'node:path';

createServer((q, r) => {
  r.setHeader('access-control-allow-origin', '*');
  if (q.method !== 'POST') {
    const m = /^\/(ref|tmp|skin)\/([\w.-]+\.(png|js))$/.exec(q.url), dir = { ref: 'docs/refs', tmp: 'test/tmp', skin: 'docs/skin' };
    if (m) { try { const data = readFileSync(`${dir[m[1]]}/${m[2]}`); r.writeHead(200, { 'content-type': m[3] === 'js' ? 'text/javascript' : 'image/png' }); r.end(data); } catch { r.writeHead(404); r.end(); } return; }
    r.end('ok'); return;
  }
  const to = normalize(new URL(q.url, 'http://x').searchParams.get('to') ?? '').replaceAll('\\', '/');
  if (!/^(docs\/skin|test\/tmp)\/[\w.-]+\.(png|stl|json)$/.test(to)) { r.writeHead(400); r.end('bad path'); return; }
  const parts = [];
  q.on('data', (c) => parts.push(c));
  q.on('end', () => {
    const body = Buffer.concat(parts).toString();
    const data = body.startsWith('data:') ? Buffer.from(body.split(',')[1], 'base64') : Buffer.from(body);
    mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, data); r.end(`saved ${to} ${data.length}`);
    console.log('saved', to, data.length);
  });
}).listen(4175, '127.0.0.1', () => console.log('save helper on http://127.0.0.1:4175'));
