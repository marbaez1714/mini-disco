import { build } from 'esbuild'; import { writeFileSync } from 'node:fs';
const o = await build({ entryPoints: ['test/sheet.js'], bundle: true, format: 'iife', write: false });
writeFileSync('test/sheet.html', `<!DOCTYPE html><meta charset=utf-8><style>body{margin:0;background:#ffe9ad;display:grid;grid-template-columns:repeat(6,1fr);font:12px sans-serif}figure{margin:0;text-align:center}canvas{width:200px;height:200px;display:block;margin:auto}</style><body><script>${o.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
