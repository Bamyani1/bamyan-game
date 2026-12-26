// How long the page stands still when a small place of free play is built because the player comes near: node tools/qa/places.mjs <built game> [most ms, 12]
// Every place is built twice: "first" is what a player meets, "again" is what is not kept from the first time. Run it on a quiet computer.
import path from 'path';
import { preview } from 'vite';
import { launch } from './browser.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  dist = path.resolve(process.argv[2] ?? path.join(ROOT, 'dist')),
  most = +(process.argv[3] ?? 12),
  server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: dist }, preview: { port: 5391, host: 'localhost' } });
let b;
try {
  b = await launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 812 } });
  await p.goto(server.resolvedUrls.local[0] + '?qa&t=10');
  await p.waitForFunction('window.__ready', null, { timeout: 200000 });
  await p.waitForTimeout(4000);
  const l = await p.evaluate(async () => {
    const g = window.__game,
      L = g.missions.free.life,
      out = [],
      wait = (ms) => new Promise((r) => setTimeout(r, ms));
    g.paused = true;
    for (const a of L.acts) {
      if (a.root) continue;
      const t = [];
      let bad = '';
      for (let i = 0; i < 2; i++) {
        try {
          const s = performance.now();
          a.show();
          t.push(performance.now() - s);
          await wait(120);
          a.hide();
        } catch (e) {
          bad = e.message;
        }
        await wait(20);
      }
      out.push([a.info.id, ...t, bad]);
    }
    return out;
  });
  l.sort((x, y) => y[1] - x[1]);
  for (const [n, f = 0, a = 0, bad] of l)
    console.log(`${f > most ? 'SLOW ' : '     '}${n.padEnd(14)} first ${f.toFixed(1).padStart(6)} ms   again ${a.toFixed(1).padStart(6)} ms ${bad}`);
} finally {
  await b?.close();
  await server.close();
}
process.exit(0);
