// Whole-screen pictures of a loaded city from fixed places, in one page load:
// node tools/qa/city-views.mjs <id> <folder> "name:x,up,z,tx,tup,tz" ... ; up and tup are metres above the ground there. HOUR=16 for another time of day.
import path from 'path'; import { launch } from './browser.mjs';
const [, , id, dir, ...views] = process.argv, V = views.map((v) => { const [n, p] = v.split(':'); return { n, p: p.split(',').map(Number) }; }); if (!id || !V.length || V.some((v) => v.p.length !== 6)) { console.error('usage: node tools/qa/city-views.mjs <id> <folder> "name:x,up,z,tx,tup,tz" ...'); process.exit(2); }
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), seen = new Map(), note = (t) => seen.set(t, (seen.get(t) ?? 0) + 1); p.on('console', (m) => { if (m.type() === 'error') note('ERROR ' + m.text().slice(0, 500)); }); p.on('pageerror', (e) => note('PAGEERROR ' + e.message));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=${id}&t=${process.env.HOUR ?? 16}&cam=${V[0].p.join(',')}`); await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  // slow machines draw one frame in many seconds: count frames, not time, and read a pixel back so that each is really drawn
  const frames = (n) => p.evaluate((k) => new Promise((done) => { const c = window.__game.engine.renderer.getContext(), px = new Uint8Array(4), step = () => (c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, px), k-- > 0 ? requestAnimationFrame(step) : done()); step(); }), n);
  const stand = (v) => p.evaluate(([x, u, z, tx, tu, tz]) => { const g = window.__game, w = g.world; g.camera.position.set(x, w.heightAt(x, z) + u, z); g.camera.lookAt(tx, w.heightAt(tx, tz) + tu, tz); }, v.p);
  for (const v of V) {
    const t0 = Date.now(); await stand(v); await frames(3); const ok = await p.waitForFunction('!window.__valley?.busy', null, { timeout: 240000, polling: 1000 }).then(() => true, () => false);
    await stand(v); await frames(3); // the ground there may only now be in full detail
    await p.screenshot({ path: path.join(dir, v.n + '.png'), timeout: 120000 }); console.log(v.n, ok ? 'all tiles there' : 'TILES MISSING', Math.round((Date.now() - t0) / 1000), 's', JSON.stringify(await p.evaluate(() => { const i = window.__game.engine.renderer.info; return { calls: i.render.calls, tris: i.render.triangles }; })));
  }
  for (const [t, n] of seen) console.log(n > 1 ? `(${n}x)` : '', t);
} finally { await b.close(); }
