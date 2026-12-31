// A city with and without its wear (core/wear.ts), whole screen, in one loading: node tools/qa/wear.mjs <outdir> "x,y,z,tx,ty,tz[,angle] ...@17" [--city kabul] [--amount 1] [--wait 25]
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
        const k = g.engine.camera;
        k.fov = c[6] ?? (k.userData.wide ??= k.fov); /* a seventh number: the angle of view, a long lens for what stands far off */
        k.updateProjectionMatrix();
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
    /* a material that reads more than 16 pictures is not drawn on many graphics chips (see textures.mjs) */ const most = await p.evaluate(() => {
      const R = __game.engine.renderer,
        gl = R.getContext(),
        S = new Set(Object.keys(WebGL2RenderingContext).filter((k) => /SAMPLER/.test(k)).map((k) => WebGL2RenderingContext[k]));
      return R.info.programs
        .map((q) => {
          let n = 0;
          for (let i = 0; i < gl.getProgramParameter(q.program, gl.ACTIVE_UNIFORMS); i++) {
            const u = gl.getActiveUniform(q.program, i);
            if (S.has(u.type) && gl.getUniformLocation(q.program, u.name)) n += u.size;
          }
          return [n, q.name];
        })
        .sort((a, b) => b[0] - a[0])
        .slice(0, 3);
    });
    console.log('  pictures read:', most.map(([k, name]) => `${name || '(no name)'} ${k}${k > 16 ? ' TOO MANY' : ''}`).join(', '));
    if (most[0][0] > 16) process.exitCode = 1;
  }
  for (const k of bad) console.log(k);
} finally {
  await b.close();
}
