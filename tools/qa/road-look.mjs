// Pictures of Kabul's streets from one page: node tools/qa/road-look.mjs out "x,z,height,tx,tz,theight;..." [hour] [seconds before the first, then a third of it for each] [clean: the clean look a fresh browser starts with; without it the worn street, which kerbstones, lumps, cracks and repairs are judged by]. Heights are over the ground. On a free Mac: npm run cloud -- --mac <branch> "road-look.mjs out '4250,1080,1.7,4300,1070,1.5' 10 45"
import { launch } from './browser.mjs';
const [, , out, spots, hour = '10', secs = '45', look = 'worn'] = process.argv, L = spots.split(';').map((s) => s.split(',').map(Number)), b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), bad = new Map(); p.on('console', (m) => m.type() === 'error' && bad.set(m.text().slice(0, 300), 1)); p.on('pageerror', (e) => bad.set(e.message, 1));
  const [x, z] = L[0]; await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=kabul&t=${hour}${look === 'clean' ? '' : '&clean=0'}&cam=${x},30,${z},${x + 9},30,${z}`); await p.waitForFunction('window.__ready', null, { timeout: 120000 }).catch(() => console.log('not ready after 120 s'));
  const aim = (l) => p.evaluate(([x, z, y, a, c, e]) => { const w = __game.world; [x, y, z, a, e, c].forEach((v, i) => (window.__cam[i] = v)); return w.heightAt(x, z); }, l);
  for (const [i, l] of L.entries()) { for (let q = 0; q < 3; q++) { await aim(l); await p.waitForTimeout((+secs * 1000) / (i ? 9 : 3)); } const h = await aim(l); await p.screenshot({ path: `${out}/road_${i}.png` }); console.log(i, l.join(','), 'ground', h, JSON.stringify(await p.evaluate(() => { const r = __game.engine.renderer.info.render; return { fps: Math.round(__game.engine.fps), calls: r.calls, tris: r.triangles }; }))); }
  for (const k of bad.keys()) console.log('ERROR', k);
} finally { await b.close(); }
