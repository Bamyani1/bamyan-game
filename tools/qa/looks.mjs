// Many pictures of one place from one start of the game: node tools/qa/looks.mjs out/a "qa&city=kabul&t=12" "street:3574,1212,1.7,3620,1230,6" "roofs:..."   each: name:x,z,metres above the ground,x,z,metres above the ground (what it looks at)
// On a free Mac: npm run cloud -- --mac <branch> "looks.mjs out/a 'qa&city=kabul&t=12' 'street:...'"
import { launch } from './browser.mjs';
const [, , out, query, ...spots] = process.argv,
  LIST = spots.map((s) => [s.split(':')[0], s.split(':')[1].split(',').map(Number)]),
  first = LIST[0][1],
  b = await launch(),
  bad = new Map();
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.on('pageerror', (e) => bad.set(e.message, 1));
  p.on('console', (m) => m.type() === 'error' && bad.set(m.text().slice(0, 600), 1));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?${query}&cam=${first[0]},40,${first[1]},${first[3]},40,${first[4]}`);
  await p.waitForFunction('window.__ready', null, { timeout: 500000 });
  for (const [name, [x, z, h, tx, tz, th]] of LIST) {
    await p.evaluate(([x, z, h, tx, tz, th]) => { const w = __game.world; [x, w.heightAt(x, z) + h, z, tx, w.heightAt(tx, tz) + th, tz].forEach((v, i) => (__cam[i] = v)); }, [x, z, h, tx, tz, th]);
    await p.waitForTimeout(4000);
    await p.waitForFunction('window.__valley.busy === 0', null, { timeout: 120000, polling: 300 }).catch(() => console.log(name, 'not finished'));
    await p.waitForTimeout(5000);
    await p.screenshot({ path: `${out}-${name}.jpg`, type: 'jpeg', quality: 88 });
    console.log(name, JSON.stringify(await p.evaluate(() => { const i = __game.engine.renderer.info.render; return { calls: i.calls, tris: i.triangles }; })));
  }
  if (bad.size) console.log('errors', [...bad.keys()].slice(0, 12));
} finally { await b.close(); }
