// Local preview. Reads the file on every request, so a rebuild only needs a page refresh.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const port = process.env.PORT ?? 4173;
createServer(async (q, r) => {
  const path = q.url.split('?')[0], file = /^\/(sheet|style-[\w-]+|look-[\w-]+)$/.test(path) ? `test${path}.html` : 'dist/mini-muster.html';
  try { const page = await readFile(file); r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); r.end(page); } catch { r.writeHead(404); r.end('Run "npm run build" first.'); }
}).listen(port, '127.0.0.1', () => console.log(`Mini Muster: http://localhost:${port}`));
