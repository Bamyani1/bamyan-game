// node bench.mjs <spec.json>   Pictures of people of the game without the game, and their bodies as numbers. See Job in bench_page.ts.
import fs from 'fs';
import { createServer } from 'vite';
import { launch } from '../../qa/browser.mjs';

const root = new URL('../../..', import.meta.url).pathname;
const server = await createServer({ root, logLevel: 'error', server: { port: +(process.env.PORT ?? 5311), hmr: false, watch: null, fs: { strict: false } } });
await server.listen();
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  page.on('console', (m) => (/skeletons differ/.test(m.text()) || (m.type() === 'error' && !/404/.test(m.text()))) && console.log(m.text().slice(0, 600)));
  await page.goto(`${server.resolvedUrls.local[0]}tools/characters/sew_friends/bench.html`);
  await page.waitForFunction('document.title === "ready"', null, { timeout: 60000 });
  for (const job of JSON.parse(fs.readFileSync(process.argv[2]))) {
    await page.evaluate((l) => __line(l.people, l), job);
    if (job.marks) await page.evaluate((m) => __marks(m), JSON.parse(fs.readFileSync(job.marks)));
    if (job.dump) await page.evaluate(() => __see({ from: 0, dist: 4, up: 1.3, look: 1, w: 64, h: 64 })); // the bones reach the picture only when it is drawn
    if (job.dump) fs.writeFileSync(job.dump, await page.evaluate(() => __dump()));
    for (const { out, ...v } of job.views ?? []) {
      const r = await page.evaluate((q) => __see(q), v);
      if (out) fs.writeFileSync(out, Buffer.from(r.url.split(',')[1], 'base64'));
      if (v.count) console.log('magenta', r.count, out ?? JSON.stringify(v));
    }
  }
} finally {
  await browser.close();
  await server.close();
}
