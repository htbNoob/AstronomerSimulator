// Packs source/ into the single file index.html that GitHub Pages serves.
//   node build.mjs           write index.html
//   node build.mjs --serve   rebuild on every request, http://localhost:8000
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
const S = 'source/', read = f => readFileSync(S + f, 'utf8');
// text inside a script element must not contain its closing tag
const safe = t => t.replace(/<\/(script)/gi, '<\\/$1').replaceAll('<!--', '<\\!--');
async function pack(minify) {
  const js = (await build({ entryPoints: [S + 'js/main.js'], bundle: true, write: false, format: 'iife', minify, target: 'es2022', legalComments: 'inline', charset: 'utf8', logLevel: 'error', loader: { '.bin': 'binary', '.webp': 'dataurl' } })).outputFiles[0].text;
  const css = read('style.css').replace(/url\((fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(S + f).toString('base64')})`);
  const put = (h, a, b) => { if (!h.includes(a)) throw new Error('Marker not found in source/index.html: ' + a); return h.split(a).join(b); };
  return put(put(read('index.html'), '<link rel="stylesheet" href="style.css">', `<style>${css}</style>`), '<script src="js/main.js"></script>', `<script>${safe(js)}</script>`);
}
if (process.argv.includes('--serve')) createServer(async (q, r) => { if (!/^\/($|index\.html|\?)/.test(q.url)) { r.writeHead(404); return r.end(); } try { const h = await pack(false); r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(h); } catch (e) { r.writeHead(500); r.end(String(e.message)); } }).listen(8000, () => console.log('http://localhost:8000'));
else { const h = await pack(true); writeFileSync('index.html', h); console.log(`index.html written, ${Math.round(Buffer.byteLength(h) / 1024)} kB`); }
