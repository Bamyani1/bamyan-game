// Drives every kind of vehicle over the edge of the map with full gas, straight and at a slant: none may fall, turn over or stick there. Usage: node tools/qa/drive-edge.mjs [kind,kind...]   (needs URL_BASE=http://localhost:PORT of a running dev server; about a minute)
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
await p.addInitScript(() => {
  const raf = window.requestAnimationFrame.bind(window),
    now = performance.now.bind(performance);
  let q = [],
    t = 0,
    on = false;
  window.requestAnimationFrame = (f) => (on ? q.push(f) : raf(f));
  performance.now = () => (on ? t : now());
  window.__hand = async () => {
    t = now();
    on = true;
    await new Promise((r) => setTimeout(r, 200));
    return () => {
      t += 1000 / 60;
      const l = q;
      q = [];
      for (const f of l) f(t);
    };
  };
});
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5311'}/?qa&mission=free&notraffic&quality=low&t=10`);
await p.waitForFunction('window.__ready', null, { timeout: 170000 });
const spots = await p.evaluate(async () => {
  // places where solid ground ends, found by walking outwards from the outermost tiles on flat land
  const g = window.__game,
    W = g.world,
    T = new Set([...(W.valley?.tiles ?? []).map(([i, k]) => i + ',' + k)]),
    has = (i, k) => (i >= 0 && i < 4 && k >= 0 && k < 4) || T.has(i + ',' + k),
    out = [];
  if (g.engine.gate) g.engine.gate.on = false;
  window.__step = await window.__hand();
  for (const key of ['0,0', '1,0', '2,0', '3,0', '0,1', '0,2', '0,3', '3,1', '3,2', '3,3', ...T]) {
    const [i, k] = key.split(',').map(Number);
    if (k > 12) continue;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (has(i + dx, k + dz)) continue;
      const cx = i * 1024 - 1536,
        cz = k * 1024 - 1536;
      for (let s = -400; s <= 400; s += 50) {
        const ex = cx + dx * 512 + (dz ? s : 0),
          ez = cz + dz * 512 + (dx ? s : 0);
        let rough = 0;
        const y0 = W.heightAt(ex - dx * 3, ez - dz * 3);
        for (let d = 3; d < 45; d += 3)
          for (const w of [-4, 0, 4]) rough = Math.max(rough, Math.abs(W.heightAt(ex - dx * d + dz * w, ez - dz * d + dx * w) - y0) / (d + 6));
        out.push({ ex, ez, dx, dz, rough });
      }
    }
  }
  return out.sort((a, b) => a.rough - b.rough).slice(0, 2);
});
ok(spots.length > 0, 'found the edge', JSON.stringify(spots.map((s) => [s.ex | 0, s.ez | 0, +s.rough.toFixed(2)])));
const kinds = (process.argv[2] ?? 'corolla,hilux,van,truck,motorbike,bicycle,zarang,tractor').split(','),
  LOOK = { bicycle: ['motorbike', 'bicycle'], tractor: ['truck', 'tractor'] };
for (const [n, s] of spots.entries())
  for (const name of kinds)
    for (const slant of n ? [0.7] : [0]) {
      const r = await p.evaluate(
        async ([s, kind, look, slant]) => {
          const g = window.__game,
            step = window.__step,
            W = g.world,
            rest = () => new Promise((r) => setTimeout(r, 0)),
            yaw = Math.atan2(s.dx, s.dz) + slant,
            x = s.ex - Math.sin(yaw) * 75,
            z = s.ez - Math.cos(yaw) * 75;
          const key = (c, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, bubbles: true }));
          if (g.player.vehicle) g.vehicles.exit();
          for (let i = 0; i < 60; i++) step();
          for (const o of [...g.vehicles.list]) o.remove();
          g.player.teleport(x, z, yaw);
          for (let i = 0; i < 40; i++) {
            step();
            if (i % 10 === 0) await rest();
          }
          const near = () => g.physics.groundY(x, W.heightAt(x, z) + 3, z, 20) !== null;
          for (let i = 0; i < 400 && !near(); i++) {
            step();
            await new Promise((r) => setTimeout(r, 25));
          }
          const c = g.vehicles.spawn(kind, { x, z, yaw, id: 'edge', ...(look ? { look } : {}) }),
            look1 = c.look;
          g.vehicles.enter(c);
          for (const q of c.cols) q.setCollisionGroups(((q.collisionGroups() & 0xffff0000) | 1) >>> 0);
          /* trees and yard walls let him through, the unseen wall too: it must not be needed */ for (let i = 0; i < 90; i++) step();
          const out = { look: look1, top: 0, low: 9, bump: 0, over: -99, tip: 1, back: 0, solid: near() };
          const d = () => (c.position.x - s.ex) * s.dx + (c.position.z - s.ez) * s.dz;
          const hit = (e) => {
            if (e.v === c && d() > -22 /* before that it is only a bank */) ((out.at = d()), (out.bump = Math.max(out.bump, e.power)));
          };
          g.on('vehicle:crash', hit);
          key('KeyW', true);
          for (let i = 0, still = 0; i < 60 * 26 && still < 90; i++) {
            step();
            still = i > 300 && Math.abs(c.speed) < 0.4 ? still + 1 : 0;
            if (i % 60 === 0) await rest();
            out.top = Math.max(out.top, c.speed * 3.6);
            out.over = Math.max(out.over, d());
            out.low = Math.min(out.low, c.position.y - W.heightAt(c.position.x, c.position.z));
            out.tip = Math.min(out.tip, c.up.y);
          }
          key('KeyW', false);
          const d0 = d(),
            v0 = c.speed,
            p0 = [c.position.x, c.position.z];
          key('KeyS', true);
          for (let i = 0; i < 60 * 5; i++) {
            step();
            if (i % 60 === 0) await rest();
          }
          key('KeyS', false);
          out.back = Math.hypot(c.position.x - p0[0], c.position.z - p0[1]);
          out.stop = d0;
          out.v = v0 * 3.6;
          return out;
        },
        [s, ...(LOOK[name] ?? [name, null]), slant],
      );
      ok(
        r.solid && r.low > -1 && r.over > -22 && r.over < -12 && r.tip > 0.6 && r.back > 2,
        `${name} (${r.look}) ${slant ? 'at a slant' : 'straight'}`,
        `${r.solid ? '' : 'ground not loaded, '}top ${r.top | 0} km/h, nearest to the edge ${r.over.toFixed(1)} m, lowest ${r.low.toFixed(2)} m, upright ${r.tip.toFixed(2)}, backed away ${r.back.toFixed(1)} m, bump on the ground ${r.bump.toFixed(1)}${r.at ? ' at ' + r.at.toFixed(1) : ''}`,
      );
    }
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
await b.close();
process.exit(bad ? 1 : 0);
