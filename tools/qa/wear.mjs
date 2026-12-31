// A city with and without its wear (core/wear.ts), whole screen, in one loading: node tools/qa/wear.mjs <outdir> "x,y,z,tx,ty,tz ...@17" [--city kabul] [--amount 1] [--wait 25]
// each place as for cam= in shot.mjs, @ hour. Writes <n>_clean.jpg and <n>_worn.jpg. Needs a server (URL_BASE, default http://localhost:5199). --wait: seconds at each place.
import fs from 'fs';
import { launch } from './browser.mjs';
const a = process.argv.slice(2),
  opt = (k, d) => (a.includes(k) ? a.splice(a.indexOf(k), 2)[1] : d),
  city = opt('--city', 'kabul'),
  amount = +opt('--amount', 1),
  wait = +opt('--wait', process.env.WAIT ?? 25),
  [out = 'out', spots = '3574,2,1212,3620,4,1215'] = a;
fs.mkdirSync(out, { recursive: true });
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }),
    bad = new Set();
  p.on('pageerror', (e) => bad.add('PAGEERROR ' + e.message));
  p.on('console', (m) => m.type() === 'error' && bad.add(m.text().slice(0, 600)));
  const list = spots.split(/\s+/).map((s) => {
    const [c, t = 12] = s.split('@');
    return { c: c.split(',').map(Number), t: +t };
  });
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=${city}&wear=${amount}&t=${list[0].t}&cam=${list[0].c}${process.env.QUERY ?? ''}`);
  await p.waitForFunction('window.__ready', null, { timeout: 420000 });
  for (const [n, { c, t }] of list.entries()) {
    await p.evaluate(
      ({ c, t }) => {
        const g = __game,
          h = (x, z) => g.world.heightAt(x, z);
        g.sky.set(t);
        [c[0], c[1], c[2], c[3], h(c[0], c[2]) + c[4] - h(c[3], c[5]), c[5]].forEach((v, i) => (__cam[i] = v));
      },
      { c, t },
    );
    await p.waitForTimeout(wait * 1000);
    for (const [name, k] of [
      ['worn', amount],
      ['clean', 0],
    ]) {
      await p.evaluate((k) => (__game.engine.uniforms.gWear.value.x = k), k);
      await p.waitForTimeout(name === 'worn' ? 300 : 2500);
      await p.screenshot({ path: `${out}/${n}_${name}.jpg`, type: 'jpeg', quality: 90 });
    }
    await p.evaluate((k) => (__game.engine.uniforms.gWear.value.x = k), amount);
    console.log(n, c.join(), '@' + t);
  }
  for (const k of bad) console.log(k);
} finally {
  await b.close();
}
