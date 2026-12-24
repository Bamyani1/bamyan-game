// The road trip to Band-e Amir and back: node tools/qa/trip.mjs [foot|car|boat]   Needs a server (URL_BASE, default http://localhost:5199). BLIND=1 works without a graphics chip.
// foot and car: the right place is shown, the player stands on the ground, a car comes along, the clock moves on. boat: a ride on a swan boat, and off again on dry ground.
import { launch } from './browser.mjs';
const how = process.argv[2] ?? 'foot', b = await launch(), t0 = Date.now(); let bad = 0; const ok = (n, v, d = '') => { if (!v) bad++; console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), v ? 'PASS' : 'FAIL', n, d); };
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', (e) => ok('no errors', false, e.message)); await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=10`); await p.waitForFunction('window.__ready', null, { timeout: 170000 });
  const now = () => p.evaluate(() => { const g = window.__game, P = g.player.position, w = g.world; return { x: P.x, z: P.z, off: P.y - w.floorAt(P.x, P.z, P.y + 1), lakes: w.atLakes, car: g.player.vehicle?.kind, t: g.sky.time, state: g.player.state }; });
  const go = async (out) => { await p.evaluate((o) => void window.__amir.trip.go(o), out); await p.waitForTimeout(500); await p.waitForFunction(() => !window.__amir.trip.busy, null, { timeout: 120000, polling: 200 }); await p.waitForTimeout(1500); return now(); };
  if (how === 'car') await p.evaluate(() => { const g = window.__game, q = window.__amir.trip.gates[0]; g.vehicles.enter(g.vehicles.spawn('corolla', { x: q.x, z: q.z, yaw: q.yaw })); });
  await p.waitForTimeout(1500); const a = await now(), c = await go(true); ok('at the lakes', c.lakes && c.z > 12000, JSON.stringify(c)); ok('on the ground', Math.abs(c.off) < 0.5, c.off.toFixed(2)); ok('an hour and a half later', Math.abs(c.t - a.t - 1.5) < 0.2, c.t.toFixed(2)); if (how === 'car') ok('the car came along', c.car === 'corolla');
  if (how === 'boat') {
    await p.evaluate(() => { const g = window.__game, d = window.__amir.swans.now.desk; g.missions.life.pay(500); g.player.teleport(d.x, d.z, 0); }); await p.waitForTimeout(2500); await p.keyboard.press('KeyE'); await p.waitForTimeout(2500); const s = await p.evaluate(() => window.__amir.swans.now.out); ok('sits in the boat', !!s && (await now()).state === 'scripted');
    await p.keyboard.down('KeyW'); await p.waitForTimeout(6000); await p.keyboard.up('KeyW'); const q = await p.evaluate(() => window.__amir.swans.now.out), way = Math.hypot(q.x - s.x, q.z - s.z); ok('it moves', way > 5, way.toFixed(1) + ' m'); await p.keyboard.press('KeyE'); await p.waitForTimeout(1500); ok('stays aboard far from the shore', (await now()).state === 'scripted');
    await p.keyboard.down('KeyS'); await p.waitForFunction(([x, z]) => { const o = window.__amir.swans.now.out; return Math.hypot(o.x - x, o.z - z) < 4; }, [s.x, s.z], { timeout: 60000 }); await p.keyboard.up('KeyS'); await p.keyboard.press('KeyE'); await p.waitForTimeout(2500); const e = await now(); ok('off again on dry ground', e.state === 'foot' && Math.abs(e.off) < 0.5, JSON.stringify(e));
  }
  const h = await go(false); ok('back in Bamyan', !h.lakes && Math.abs(h.off) < 0.5, JSON.stringify(h));
} catch (e) { ok('ran to the end', false, e.message.slice(0, 300)); } finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
