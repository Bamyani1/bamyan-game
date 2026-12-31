// Walks the hero along points and says how far he comes: is a gate open, does a wall hold, is a floor under him.
// node tools/qa/foot.mjs <outdir> "<query>" name:x,z/x,z/x,z ...   A name that starts with no_ has to be stopped. Exits with 1 when one went otherwise. Env: URL_BASE, READY (ms to load), BLIND=1 (draws nothing; a cloud machine draws too slowly to walk)
import fs from 'fs';
import { launch } from './browser.mjs';
const [, , dir, query, ...ways] = process.argv;
fs.mkdirSync(dir, { recursive: true });
const b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const seen = new Set();
  p.on('pageerror', (e) => seen.add('PAGEERROR ' + e.message));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?${query}`);
  await p.waitForFunction('window.__ready', null, { timeout: +(process.env.READY ?? 170000) });
  if (process.env.BLIND) await p.evaluate(() => void (__game.engine.gate.on = false));
  for (const way of ways) {
    const [name, list] = way.split(':'),
      L = list.split('/').map((s) => s.split(',').map(Number)),
      place = () => p.evaluate(([a, c]) => __game.player.teleport(a[0], a[1], Math.atan2(c[0] - a[0], c[1] - a[1])), L);
    await place();
    await p.waitForTimeout(3000);
    await p.waitForFunction(() => !window.__valley?.busy, null, { timeout: 60000 }).catch(() => console.log(name, 'tiles still loading'));
    await place();
    await p.waitForTimeout(1500);
    const r = await p.evaluate(async (L) => {
      const g = __game,
        q = g.player,
        far = (c) => Math.hypot(c[0] - q.position.x, c[1] - q.position.z);
      let n = 1,
        top = 0,
        best = 1e9,
        since = performance.now();
      g.input.sim('KeyW', true);
      while (n < L.length && performance.now() - since < 6000) {
        const c = L[n],
          d = far(c);
        q.camera.yaw = Math.atan2(c[0] - q.position.x, c[1] - q.position.z);
        top = Math.max(top, q.position.y - g.world.heightAt(q.position.x, q.position.z));
        if (d < best - 0.3) {
          best = d;
          since = performance.now();
        }
        if (d < 1.2) {
          n++;
          best = 1e9;
        }
        await new Promise((f) => setTimeout(f, 50));
      }
      g.input.sim('KeyW', false);
      const at = q.position;
      return { through: n === L.length, points: n, x: +at.x.toFixed(1), z: +at.z.toFixed(1), aboveGround: +top.toFixed(2) };
    }, L);
    const ok = r.through !== name.startsWith('no_');
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, JSON.stringify(r));
    await p.screenshot({ path: `${dir}/${name}.png` }).catch(() => {});
  }
  for (const s of [...seen].slice(0, 8)) console.log(s);
} finally {
  await b.close();
}
process.exit(bad ? 1 : 0);
