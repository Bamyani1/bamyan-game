// node bench.mjs <stand|aim|crouch> dump <out.json>            Jan as the game poses him
// node bench.mjs <stand|aim|crouch> see <spec.json>            { meshes?: Piece[], views: [{ ...View, out }] }, see bench_page.ts
import fs from 'fs';
import { createServer } from 'vite';
import { launch } from '../../qa/browser.mjs';

const [, , pose, what, file] = process.argv;
const root = new URL('../../..', import.meta.url).pathname;
const server = await createServer({ root, logLevel: 'error', server: { port: +(process.env.PORT ?? 5293), hmr: false, fs: { strict: false } } });
await server.listen();
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/ReadPixels|404/.test(m.text()) && console.log(m.text().slice(0, 900)));
  await page.goto(`${server.resolvedUrls.local[0]}tools/characters/sew/bench.html`);
  await page.waitForFunction('document.title === "ready"', null, { timeout: 60000 });
  await page.evaluate((p) => __pose(p), pose);
  const see = (v) => page.evaluate((q) => __see(q), v);
  await see({ from: 0, dist: 4, up: 1.3, look: 1, w: 64, h: 64 });
  if (what === 'dump') fs.writeFileSync(file, await page.evaluate(() => __dump()));
  else {
    const spec = JSON.parse(fs.readFileSync(file));
    if (spec.meshes) await page.evaluate((l) => __wear(l), spec.meshes);
    for (const { out, ...v } of spec.views) fs.writeFileSync(out, Buffer.from((await see(v)).split(',')[1], 'base64'));
  }
} finally {
  await browser.close();
  await server.close();
}
