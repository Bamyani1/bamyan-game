// How steep and how rough a vehicle can go: slopes on four grounds, a ledge, a field of rocks, a hill of rocks, across a slope. Usage: node tools/qa/drive-climb.mjs [patrol urus ...] [--beats patrol]
// First of all real slopes of the map, 20 m long and 25 to 55 degrees steep: how many of them it gets up, straight from a stand.
// The same test ground as drive.mjs: the game's own physics, nothing drawn, the same numbers every time. --beats: fails unless that one goes at least as far as every other in all of them, and further in most.
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const argv = process.argv.slice(2), at = argv.indexOf('--beats'), best = at < 0 ? null : argv.splice(at, 2)[1], kinds = argv.length ? argv : ['patrol', 'urus', 'buggy', 'jeep', 'surf', 'hilux'];
const server = await createServer({ logLevel: 'error', server: { port: 5292, hmr: false } });
await server.listen();
process.env.BLIND = '1';
const b = await launch(), all = {};
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 320, height: 200 } });
  p.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.message); });
  await p.routeWebSocket(/.*/, () => {});
  await p.goto(`${server.resolvedUrls.local[0]}?qa&only=vehicles&notraffic&quality=low&t=12`);
  await p.waitForFunction('window.__ready', null, { timeout: 150000 });
  await p.evaluate(async (kinds) => {
    const g = window.__game, P = g.physics, s = P.step.bind(P);
    await Promise.all(kinds.map((f) => g.vehicles.ctx.models.load(f)));
    window.__RAPIER = (await import('/src/core/physics.ts')).RAPIER;
    window.__BASE = (await import('/src/vehicles/specs.ts')).BASE;
    await new Promise((f) => { P.step = (dt, at, fixed) => { window.__fixed = fixed; P.step = s; f(); }; });
    g.setPaused(true);
  }, kinds);
  const hill = await p.evaluate(hills, kinds);
  await p.evaluate(lab);
  for (const k of kinds) {
    all[k] = { [`slopes of the map, of ${hill.of}`]: hill[k], ...(await p.evaluate((k) => window.__lab(k), k)) };
    console.log(`\n${k}`);
    for (const [n, v] of Object.entries(all[k])) console.log(`  ${n.padEnd(34)} ${v}`);
  }
} finally {
  await b.close();
  await server.close();
}
if (best) {
  const mine = all[best], rest = Object.entries(all).filter(([k]) => k !== best);
  let more = 0;
  for (const n in mine) {
    const top = Math.max(...rest.map(([, r]) => r[n]));
    if (mine[n] > top) more++;
    if (mine[n] < top) { bad++; console.log(`OFF: ${n}: ${mine[n]}, another ${top}`); }
  }
  if (more < Object.keys(mine).length * 0.7) { bad++; console.log(`OFF: ahead in only ${more}`); }
}
console.log(bad ? `\n${bad} OFF` : '\nALL PASS');
process.exit(bad ? 1 : 0);

/** Runs in the page: finds slopes of every steepness, spread over the map, and sends each vehicle up. */
function hills(kinds) {
  const g = window.__game, x = g.vehicles.ctx, T = window.THREE, H = (a, b) => g.world.heightAt(a, b), M = new T.Vector3(), L = 20, got = [[], [], [], [], [], []], was = g.player, res = {};
  for (let i = 0; i < 9000; i++) {
    const a = i * 2.39996, r = 26 * Math.sqrt(i), px = Math.cos(a) * r, pz = Math.sin(a) * r, gx = (H(px + 2, pz) - H(px - 2, pz)) / 4, gz = (H(px, pz + 2) - H(px, pz - 2)) / 4, s = Math.hypot(gx, gz);
    if (s < 0.3 || s > 3) continue;
    const ux = gx / s, uz = gz / s, at = (d) => H(px + ux * d, pz + uz * d);
    let even = true;
    for (let d = 0; d < L; d += 2) if (at(d + 2) - at(d) < 0.5) even = false;
    const k = Math.floor(((Math.atan((at(L) - at(0)) / L) * 180) / Math.PI - 25) / 5);
    if (even && got[k]?.length < 4 && !got[k].some((q) => Math.hypot(q.x - px, q.z - pz) < 60)) got[k].push({ x: px, z: pz, yaw: Math.atan2(ux, uz) });
  }
  g.player = { position: M, velocity: new T.Vector3(), root: new T.Object3D(), yaw: 0, health: 100, maxHealth: 100, state: 'scripted', vehicle: null, camera: { shake() {} }, teleport() {}, damage() {} };
  for (const k of kinds) {
    res[k] = 0;
    for (const s of got.flat()) {
      for (const c of [...x.list]) c.remove();
      const c = g.vehicles.spawn(window.__BASE[k] ?? k, { ...s, look: k });
      c.driver = 'player';
      for (let t = 0, far = 0; t < 14 && far < L; t += 1 / 60) {
        const o = c.body.translation(), e = s.yaw - c.yaw;
        M.copy(o);
        g.time += 1 / 60;
        far = (o.x - s.x) * Math.sin(s.yaw) + (o.z - s.z) * Math.cos(s.yaw);
        if (far >= L) res[k]++;
        c.ctl.gas = t > 1 ? 1 : 0;
        c.ctl.steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(e), Math.cos(e)) * 3));
        g.physics.step(1 / 60, M, window.__fixed);
      }
    }
  }
  for (const c of [...x.list]) c.remove();
  g.player = was;
  return { ...res, of: got.flat().length };
}
/** Runs in the page. */
function lab() {
  const g = window.__game, x = g.vehicles.ctx, W = g.physics.world, T = window.THREE, R = window.__RAPIER, dt = 1 / 60, Y = 400, GROUP = ((1 << 16) | 0xffff) >>> 0;
  g.player = { position: new T.Vector3(0, Y, 0), velocity: new T.Vector3(), root: new T.Object3D(), yaw: 0, health: 100, maxHealth: 100, state: 'foot', vehicle: null, camera: { shake() {} }, teleport() {}, damage() {} };
  let ground = 'dirt', up = 0, side = 0, v = null, solid = [];
  const plane = (px, z) => Y + z * Math.tan(up) + px * Math.tan(side), world = g.world, far = new T.Vector3();
  world.heightAt = world.floorAt = plane; world.surfaceAt = () => ground; x.roads.ground = plane; x.roads.deck = () => null; g.sky.air.wet = g.sky.air.lie = 0;
  const add = (d) => solid.push(W.createCollider(d.setFriction(0.9).setCollisionGroups(GROUP)));
  const key = (...on) => { for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']) g.input.sim(c, on.includes(c)); };
  const run = (s, f) => { for (let i = 0; i < s / dt; i++) { g.time += dt; g.input.poll(); g.physics.step(dt, far, window.__fixed); if (f?.() === false) return; } };
  const fresh = (kind, on, deg = 0, tilt = 0) => {
    key(); g.vehicles.exit();
    for (const c of [...x.list]) c.remove();
    for (const c of solid.splice(0)) W.removeCollider(c, false);
    ground = on; up = (deg * Math.PI) / 180; side = (tilt * Math.PI) / 180;
    const n = new T.Vector3(-Math.tan(side), 1, -Math.tan(up)).normalize(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), n);
    add(R.ColliderDesc.cuboid(900, 5, 900).setRotation(q).setTranslation(-n.x * 5, Y - n.y * 5, -n.z * 5));
    v = g.vehicles.spawn(window.__BASE[kind], { x: 0, z: 0, yaw: 0, y: Y, look: kind });
    g.vehicles.enter(v); run(1);
  };
  const straight = (...k) => { const e = -v.yaw - pos().x * 0.05; key(...k, ...(e > 0.03 ? ['KeyA'] : e < -0.03 ? ['KeyD'] : [])); };
  const pos = () => v.body.translation(), upright = () => v.up.y > 0.3;
  /** the most that still works, in steps */ const most = (a, b, s, f) => { let m = 0; for (let k = a; k <= b + 1e-9; k += s) { if (!f(k)) break; m = +k.toFixed(2); } return m; };
  const rocks = (z0, n, big, seed) => { let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < n; i++) { const r = big * (0.55 + 0.45 * rnd()), px = (rnd() - 0.5) * 7, z = z0 + (i / n) * 22, pts = []; for (let k = 0; k < 14; k++) { const a = rnd() * 6.283, c = rnd() * 2 - 1, h = Math.sqrt(1 - c * c); pts.push(Math.cos(a) * h * r * 1.5, c * r, Math.sin(a) * h * r * 1.5); } const d = R.ColliderDesc.convexHull(new Float32Array(pts)); if (d) add(d.setTranslation(px, plane(px, z) + r * 0.05, z)); } };
  const cross = (z, s) => { let t = 0; run(s, () => { t += dt; straight('KeyW'); return upright() && pos().z < z; }); return pos().z >= z && upright(); };
  window.__lab = (k) => {
    const r = {};
    for (const on of ['dirt', 'grass', 'gravel', 'rock']) r[`from a stand up ${on}, deg`] = most(20, 60, 1, (deg) => { fresh(k, on, deg); const z = pos().z; run(6, () => { straight('KeyW'); return upright(); }); return upright() && v.speed > 0.7 && pos().z > z + 2; });
    r['ledge, cm'] = most(10, 90, 5, (h) => { fresh(k, 'rock'); add(R.ColliderDesc.cuboid(20, h / 200, 20).setTranslation(0, Y + h / 200, 26)); return cross(16, 14); });
    r['field of rocks this high, cm'] = most(10, 90, 10, (h) => [11, 23, 37].every((s) => { fresh(k, 'rock'); rocks(8, 46, h / 100, s); return cross(32, 30); }));
    r['rocks of 25 cm on a slope of, deg'] = most(5, 50, 5, (deg) => { fresh(k, 'rock', deg); rocks(8, 46, 0.25, 11); return cross(32, 30); });
    r['along a slope of, deg'] = most(10, 50, 2, (tilt) => { fresh(k, 'dirt', 0, tilt); run(5, () => { straight(...(v.speed < 5 ? ['KeyW'] : [])); return upright(); }); return Math.abs(Math.asin(v.left.y) - Math.sign(v.left.y) * side) < 0.35 && v.speed > 2; });
    return r;
  };
}
