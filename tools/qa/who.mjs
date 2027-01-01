// Who stands or sits around a spot of a city, how high over the floor (feet: how far each is moved up or down to meet the ground), and a picture of it: node tools/qa/who.mjs out "x,z,cx,cz[,h[,t]];..." [hour] [city]. The player goes to c, the camera h metres over the ground there looks at x, z, t metres up. On a free Mac: npm run cloud -- --mac <branch> "who.mjs out '-1479.7,1120.9,-1475,1113' 10"
import { launch } from './browser.mjs';
const [, , out, spots, hour = '10', city = 'kabul'] = process.argv,
  b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }),
    L = spots.split(';').map((s) => s.split(',').map(Number));
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=${city}&t=${hour}&cam=${L[0][2]},1.7,${L[0][3]},${L[0][0]},1,${L[0][1]}`);
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  for (const [i, l] of L.entries()) {
    const go = () => p.evaluate(([x, z, a, c, h = 1.7, t = 1]) => {
      const g = window.__game, y = g.world.heightAt(a, c);
      g.player.teleport(a, c, 0, y);
      [a, h, c, x, t, z].forEach((v, k) => (window.__cam[k] = v));
      return g.world.there(a, c);
    }, l);
    for (let q = 0; q < 200 && !(await go()); q++) await p.waitForTimeout(300);
    await go();
    await p.waitForTimeout(i ? 15000 : 30000);
    const r = await p.evaluate(([x, z]) => {
      const g = window.__game;
      return g.npcs.ambient.souls.filter((s) => Math.hypot(s.p.position.x - x, s.p.position.z - z) < 14).map((s) => {
        const q = s.p.position, w = g.world, hips = s.p.rig?.local ? s.p.rig.local('Pelvis', q.clone()).y : null;
        return [s.job, s.title ?? '', s.p.model, q.x.toFixed(1), q.z.toFixed(1), 'y ' + q.y.toFixed(2), 'floor ' + w.floorAt(q.x, q.z, q.y + 0.6).toFixed(2), 'told ' + s.p.floor?.toFixed(2), 'ground ' + w.heightAt(q.x, q.z).toFixed(2), 'hips ' + hips?.toFixed(2), 'feet ' + s.p.rig?.footY?.map((v) => v.toFixed(2)), JSON.stringify(s.p.loopC ?? ''), s.b].join(' | ');
      });
    }, l);
    await p.screenshot({ path: `${out}/who_${i}.png` });
    console.log(`${l.join(',')}\n  ${r.join('\n  ')}`);
  }
} finally {
  await b.close();
}
