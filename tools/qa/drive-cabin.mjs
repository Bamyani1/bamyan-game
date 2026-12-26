// The driver's seat: fuel runs down and is filled at every fuel station, the hands stay on the wheel, people lean the right way. Usage: node tools/qa/drive-cabin.mjs   (needs URL_BASE=http://localhost:PORT of a running dev server)
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
let bad = 0;
const ok = (c, n, v = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, v);
  if (!c) bad++;
};
const b = await launch(),
  p = await b.newPage({ viewport: { width: 320, height: 200 } });
p.on('pageerror', (e) => ok(false, 'page error', e.message));
await p.routeWebSocket(/.*/, () => {});
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5311'}/?qa&mission=free&notraffic&quality=low&t=22`);
await p.waitForFunction('window.__ready', null, { timeout: 170000 });
const wait = (s) =>
  p.evaluate((s) => {
    const g = window.__game,
      t = g.time + s;
    return new Promise((r) => {
      const f = () => (g.time >= t ? r() : setTimeout(f, 20));
      f();
    });
  }, s);
const tank = await p.evaluate(() => window.__game.vehicles.ctx.tank.pumps.map((q) => [Math.round(q.x), Math.round(q.z)]));
ok(tank.length === 4, 'four fuel stations', JSON.stringify(tank));
await p.evaluate(() => window.__game.missions.life.pay(5000));
for (let i = 0; i < tank.length; i++) {
  await p.evaluate((i) => {
    const g = window.__game,
      q = g.vehicles.ctx.tank.pumps[i];
    g.vehicles.exit();
    g.vehicles.get('tank')?.remove();
    const v = g.vehicles.spawn('corolla', { x: q.x, z: q.z, y: q.y, yaw: q.yaw ?? 0, id: 'tank' });
    g.player.teleport(q.x, q.z, 0, q.y);
    g.vehicles.enter(v);
    v.fuel = 0.3;
  }, i);
  await wait(1.5);
  const a = await p.evaluate(() => {
    const g = window.__game,
      c = g.interact.current;
    return { id: c?.id, label: c?.label, m: g.missions.money, y: g.player.vehicle.position.y - g.world.heightAt(g.player.position.x, g.player.position.z) };
  });
  ok(a.id === 'pump', `station ${i}: offers fuel`, a.label ?? 'nothing');
  if (a.id !== 'pump') continue;
  await p.evaluate(() => window.__game.interact.current.run());
  await wait(5);
  const z = await p.evaluate(() => ({ f: window.__game.player.vehicle.fuel, m: window.__game.missions.money, id: window.__game.interact.current?.id }));
  ok(z.f > 0.98 && z.m < a.m && z.id !== 'pump', `station ${i}: full and paid`, `${z.f.toFixed(2)}, ${a.m - z.m} afghani`);
}
const d = await p.evaluate(async () => {
  const g = window.__game,
    v = g.player.vehicle,
    r = g.world.nearestRoad(1500, -330, 200, 8),
    q = r.road.p,
    k = Math.min(r.k, q.length - 60),
    yaw = Math.atan2(q[k + 3] - q[k], q[k + 5] - q[k + 2]);
  v.place(q[k], q[k + 2], yaw);
  v.fuel = 0.5;
  const out = { miss: 0, n: 0, left: 0, right: 0, brake: 0, lean: [] };
  const key = (c, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, bubbles: true })),
    wait = (s, f) => {
      const t = g.time + s;
      return new Promise((r) => {
        const h = () => {
          f?.();
          g.time >= t ? r() : setTimeout(h, 10);
        };
        h();
      });
    };
  const look = () => {
    const R = g.player.rig;
    if (!R) return;
    out.n++;
    out.miss = Math.max(out.miss, v.hands ? Math.min(R.palms[0].miss, R.palms[1].miss) : 9);
  };
  key('KeyW', true);
  await wait(5, look);
  out.kmh = v.speed * 3.6;
  key('KeyA', true);
  await wait(0.7, look);
  out.left = v.sway.x;
  key('KeyA', false);
  key('KeyD', true);
  await wait(1.1, look);
  out.right = v.sway.x;
  key('KeyD', false);
  await wait(0.6);
  key('KeyW', false);
  key('KeyS', true);
  await wait(0.4, look);
  out.brake = v.sway.z;
  key('KeyS', false);
  out.fuel = 0.5 - v.fuel;
  v.fuel = 0;
  v.place(q[k], q[k + 2], yaw);
  key('KeyW', true);
  await wait(6);
  out.dry = v.speed * 3.6;
  key('KeyW', false);
  return out;
});
ok(d.n > 20 && d.miss < 0.06, 'at least one hand always on the wheel', `${(d.miss * 100).toFixed(1)} cm off at most`);
ok(d.left < -0.01 && d.right > 0.01, 'thrown to the outside of a bend', `${d.left.toFixed(3)} ${d.right.toFixed(3)}`);
ok(d.brake > 0.02, 'thrown forward when braking', d.brake.toFixed(3));
ok(d.fuel > 0.0005 && d.fuel < 0.02, 'fuel runs down', d.fuel.toFixed(4));
ok(d.dry > 5 && d.dry < 30, 'an empty tank leaves a crawl', `${d.dry.toFixed(0)} km/h`);
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
await b.close();
process.exit(bad ? 1 : 0);
