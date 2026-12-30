// The hero and a car, seen from near by: he stands at the door, gets in, sits, drives, gets out. LEAD=roya node tools/qa/seat.mjs [corolla motorbike ...] [--out out]   needs a running game on port 5199, or URL_BASE
// Looks: npm run cloud -- --mac <branch> "browser.mjs; LEAD=roya node tools/qa/seat.mjs corolla"
import fs from 'fs';
process.env.LONG ??= '20';
const { launch } = await import('./browser.mjs'),
  av = process.argv.slice(2),
  at = av.indexOf('--out'),
  OUT = at < 0 ? 'out' : av[at + 1],
  kinds = av.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
fs.mkdirSync(OUT, { recursive: true });
const b = await launch(),
  p = await b.newPage({ viewport: { width: 1280, height: 720 } }),
  ev = (f, a) => p.evaluate(f, a);
p.on('pageerror', (e) => console.log('ERROR', e.message));
await p.routeWebSocket(/.*/, () => {});
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=10&notraffic`, { timeout: 60000 });
await p.waitForFunction(() => window.__ready, null, { timeout: 420000 });
/** So many seconds of the game's own time. */
const pass = (s) => ev((s) => new Promise((ok) => { const g = __game, t = g.time + s, k = () => (g.time >= t ? ok() : setTimeout(k, 8)); k(); }), s),
  key = (k, on) => ev(([k, on]) => __game.input.sim(k, on), [k, on]),
  shot = async (name, views) => {
    const l = await ev((views) => {
      const g = __game, e = g.engine, c = e.camera, v = window.__v, was = [c.position.clone(), c.quaternion.clone(), c.fov];
      g.setPaused(true);
      const r = views.map(([side, up, front, look, fov]) => {
        const at = (s, u, f) => [v.position.x + Math.cos(v.yaw) * s + Math.sin(v.yaw) * f, v.position.y + u, v.position.z - Math.sin(v.yaw) * s + Math.cos(v.yaw) * f];
        c.position.set(...at(side, up, front)); c.lookAt(...at(...look)); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); e.render(0); e.render(0);
        return e.renderer.domElement.toDataURL('image/jpeg', 0.9);
      });
      c.position.copy(was[0]); c.quaternion.copy(was[1]); c.fov = was[2]; c.updateProjectionMatrix(); g.setPaused(false);
      return r;
    }, views);
    l.forEach((u, i) => fs.writeFileSync(`${OUT}/${name}_${i}.jpg`, Buffer.from(u.split(',')[1], 'base64')));
  };
for (const k of kinds.length ? kinds : ['corolla']) {
  await ev((k) => {
    const g = __game, v = (window.__v = g.vehicles.spawn(k, { id: 'seat', x: -117, z: 263, yaw: 0, story: true })), s = v.model.hw + 0.7;
    g.player.teleport(v.position.x + Math.cos(v.yaw) * s, v.position.z - Math.sin(v.yaw) * s, v.yaw - Math.PI / 2);
  }, k);
  await pass(2);
  const door = [[3.4, 1.7, 1.6, [0.6, 0.9, 0], 45]], inside = [[2.1, 1.35, 1.5, [0.3, 0.95, 0], 34], [0.3, 1.25, 2.4, [0.35, 0.95, 0], 30]];
  await shot(`${k}_1_door`, door);
  await key('KeyE', true); await pass(0.1); await key('KeyE', false);
  for (const i of [1, 2, 3, 4]) { await pass(0.55); await shot(`${k}_2_in${i}`, door); }
  await p.waitForFunction(() => __game.player.vehicle, null, { timeout: 60000 }).catch(() => console.log('did not get in'));
  await pass(1); await shot(`${k}_3_sits`, inside);
  await key('KeyW', true); await pass(2.5); await key('KeyA', true); await pass(0.8); await shot(`${k}_4_bend`, inside); await p.screenshot({ path: `${OUT}/${k}_5_drive.jpg`, type: 'jpeg', quality: 88 });
  await key('KeyA', false); await key('KeyW', false); await key('Space', true); await pass(3); await key('Space', false);
  await key('KeyE', true); await pass(0.1); await key('KeyE', false);
  for (const i of [1, 2, 3]) { await pass(0.6); await shot(`${k}_6_out${i}`, door); }
  console.log(k, 'who', await ev(() => [__game.player.who, __game.player.state]));
  await ev(() => __v.remove());
}
await b.close();
process.exit(0);
