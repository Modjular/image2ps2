// Render 3 views of each prop with the real gallery page (headless Chromium, swiftshader) -> props/<name>/preview.png
// Usage (repo root): node tools/preview.mjs   (three.js is served from tools/node_modules, so no CDN access is needed)
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import sharp from 'sharp';

let chromium;
for (const base of [import.meta.url, 'file:///opt/node-tools/']) {   // local install first, then the shared one
  try { ({ chromium } = createRequire(base)('playwright')); break; } catch {}
}
if (!chromium) throw new Error('playwright not found: cd tools && npm i playwright (Chromium is preinstalled at /opt/pw-browsers)');
const root = path.resolve(new URL('..', import.meta.url).pathname);
const threeDir = path.join(root, 'tools/node_modules/three');
const types = { '.html': 'text/html', '.json': 'application/json', '.glb': 'model/gltf-binary', '.js': 'text/javascript' };

const server = http.createServer(async (req, res) => {
  try {
    const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const data = await fs.readFile(p.endsWith('/') ? p + 'index.html' : p);
    res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); res.end(data);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const port = server.address().port;

const manifest = JSON.parse(await fs.readFile(path.join(root, 'assets/manifest.json'), 'utf8'));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 390, height: 520 } });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', async (route) => {
  const rel = new URL(route.request().url()).pathname.replace('/npm/three@0.160.0/', '');
  route.fulfill({ body: await fs.readFile(path.join(threeDir, rel)), contentType: 'text/javascript' });
});

for (const [i, m] of manifest.entries()) {
  const dir = m.prop; if (!dir || (process.env.ONLY && !process.env.ONLY.split(',').includes(dir))) continue;   // ONLY=a,b limits to those props
    // only entries built from props/<prop>/
  const shots = [];
  for (const az of [0, 130, 250]) {
    await page.goto(`http://localhost:${port}/index.html?i=${i}&az=${az}`);
    await page.waitForFunction(() => document.getElementById('msg').textContent === '' && document.getElementById('stats').textContent, null, { timeout: 20000 });
    await page.waitForTimeout(1200)   // lets the lazy thumbnails finish;
    shots.push(await page.screenshot());
  }
  const atlas = await sharp(path.join(root, 'props', dir, 'atlas.png')).resize(390, 390, { kernel: 'nearest', fit: 'contain', background: '#222' }).toBuffer();
  const out = path.join(root, 'props', dir, 'preview.png');
  await sharp({ create: { width: 390 * 4, height: 520, channels: 3, background: '#000' } })
    .composite([...shots.map((s, k) => ({ input: s, left: 390 * k, top: 0 })), { input: atlas, left: 390 * 3, top: 0 }])
    .png().toFile(out);
  console.log('wrote', out, '|', (await page.textContent('#stats')).replace(/\n/g, ' / '));
}
await browser.close(); server.close();
