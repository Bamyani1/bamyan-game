// Over the kerbs of Jada-e Maiwand and back, on foot and by car, and up a hillside stair: he steps up and down with his feet on the slabs, a car crosses a middle strip of earth and stays level, and is stopped by the broken concrete in the middle of Jada-e Maiwand. BLIND=1 node tools/qa/kerb.mjs   Needs a server (URL_BASE, default http://localhost:5199).
import { launch } from './browser.mjs';
const b = await launch(); let bad = 0;
const ok = (n, v, d = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, JSON.stringify(d)); };
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', (e) => ok('no errors', false, e.message));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=kabul&t=10`); await p.waitForFunction('window.__ready', null, { timeout: 280000 }); if (process.env.BLIND) await p.evaluate(() => void (__game.engine.gate.on = false));
  const ready = async (x, z, yaw) => { for (let i = 0; i < 2; i++) { await p.evaluate(([x, z, yaw]) => __game.player.teleport(x, z, yaw), [x, z, yaw]); await p.waitForTimeout(2500); await p.waitForFunction(() => !window.__valley?.busy, null, { timeout: 60000 }).catch(() => {}); } };
  /** goes from a to c and notes every 50 ms how high he stands over the bare ground and over the floor */
  const go = (a, c, ms) => p.evaluate(async ([a, c, ms]) => {
    const g = __game, q = g.player, w = g.world, out = [], t = performance.now(); /* the start is a driving lane: a car that has stopped against him would hold him */ for (const v of [...(g.vehicles.list ?? [])]) if (v !== q.vehicle && Math.hypot(v.position.x - a[0], v.position.z - a[1]) < 6) v.remove(); g.input.sim('KeyW', true);
    while (performance.now() - t < ms && Math.hypot(c[0] - q.position.x, c[1] - q.position.z) > 1.2) {
      if (!q.vehicle) q.camera.yaw = Math.atan2(c[0] - q.position.x, c[1] - q.position.z);
      const { x, y, z } = q.position; out.push([+x.toFixed(2), +z.toFixed(2), +(y - w.heightAt(x, z)).toFixed(3), +(y - w.floorAt(x, z, y + 0.5)).toFixed(3)]); await new Promise((r) => setTimeout(r, 50));
    }
    g.input.sim('KeyW', false); const P = q.position, by = (g.vehicles.list ?? []).map((v) => [v.look, +(v.position.x - P.x).toFixed(1), +(v.position.z - P.z).toFixed(1)]).filter((v) => Math.hypot(v[1], v[2]) < 6);
    return { why: { state: q.state, car: !!q.vehicle, at: [+P.x.toFixed(1), +P.z.toFixed(1)], by }, out, left: +Math.hypot(c[0] - q.position.x, c[1] - q.position.z).toFixed(1) };
  }, [a, c, ms]);
  const say = (r) => ({ left: r.left, ...(r.left > 1.5 && r.why), over: [Math.min(...r.out.map((o) => o[2])), Math.max(...r.out.map((o) => o[2]))], floor: [Math.min(...r.out.map((o) => o[3])), Math.max(...r.out.map((o) => o[3]))], n: r.out.length });
  for (const [n, a, c] of [['street to pavement', [4190, 1154.6], [4192, 1163.3]], ['pavement to street', [4192, 1163.3], [4190, 1154.6]]]) {
    await ready(a[0], a[1], Math.atan2(c[0] - a[0], c[1] - a[1])); const r = await go(a, c, 14000), s = say(r);
    ok(n, s.left < 1.5 && s.over[1] > 0.08 && s.over[1] < 0.5 && s.floor[0] > -0.08 && s.floor[1] < 0.25, s);
  }
  { const a = [3437.2, 709.8], c = [3421, 692.5]; await ready(a[0], a[1], Math.atan2(c[0] - a[0], c[1] - a[1])); const r = await go(a, c, 20000), s = say(r); ok('up the stairs of a hill', s.left < 1.6 && s.floor[0] > -0.15 && s.floor[1] < 0.3, s); }
  const drive = async (a, c, ms) => { if (await p.evaluate(() => { const g = __game, c = g.player.vehicle; if (c) { g.vehicles.exit(); setTimeout(() => c.remove(), 2500); } return !!c; })) await p.waitForTimeout(4000); await ready(a[0], a[1], 0); await p.evaluate(([a, c]) => { const g = __game; const car = g.vehicles.spawn('corolla', { x: a[0], z: a[1], yaw: Math.atan2(c[0] - a[0], c[1] - a[1]) }); g.vehicles.enter(car); }, [a, c]); await p.waitForTimeout(1500); const r = await go(a, c, ms), up = await p.evaluate(() => { const v = __game.player.vehicle, e = v?.group ?? v?.mesh ?? v?.root; return e ? 1 - 2 * (e.quaternion.x ** 2 + e.quaternion.z ** 2) : null; }); return { ...say(r), last: r.out.at(-1), up }; };
  { const s = await drive([4240, 1147], [4242, 1128], 7000); ok('car is stopped by the broken concrete in the middle of Jada-e Maiwand', s.last[1] > 1140.3 && s.last[2] < 0.1 && (s.up === null || s.up > 0.9), s); }
  { const s = await drive([3190, 1022], [3204, 1036], 9000); ok('car over a middle strip of earth', s.left < 3 && (s.up === null || s.up > 0.9), s); }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
} finally { await b.close(); } process.exit(bad ? 1 : 0);
