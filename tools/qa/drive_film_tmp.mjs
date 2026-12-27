// Films short drives and writes their telemetry, so that the bench can play their sound: node tools/qa/drive_film_tmp.mjs [--few n] clip...
import fs from 'fs'; import { launch } from './browser.mjs'; import { clock } from './clock.mjs'; process.env.LONG ??= '38';
const CLIPS = {
  corolla: { look: 'corolla', a: [420, -262], b: [60, -232], secs: 16, v: [[0, 0], [2.2, 25], [8.4, 11], [12, 0]], side: 0 },
  buggy: { look: 'buggy', kind: 'hilux', field: 1, secs: 14, v: [], plan: [[0, ''], [1.8, 'KeyW'], [4.6, 'KeyW KeyA'], [6, 'KeyW'], [6.9, 'KeyW KeyD'], [8.6, 'KeyW KeyA'], [9.8, 'KeyW'], [10.8, 'KeyS'], [13, '']], side: 0.35 },
  truck: { look: 'truck', a: [420, -262], b: [60, -232], secs: 14.5, v: [[0, 0], [2.2, 20], [9.6, 0]], side: 0.3 },
  motorbike: { look: 'motorbike', a: [420, -262], b: [60, -232], secs: 12, v: [[0, 0], [1.8, 30], [8.5, 0]], side: 0 },
};
const av = process.argv.slice(2), few = av.includes('--few') ? +av.splice(av.indexOf('--few'), 2)[1] : 2, names = av.length ? av : Object.keys(CLIPS), b = await launch(), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); await p.routeWebSocket(/.*/, () => {}); await p.addInitScript(clock);
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&mission=free&notraffic&t=16`); await p.waitForFunction('window.__ready', null, { timeout: 420000 }); console.log('ready');
await p.evaluate(async () => { if (window.__game.engine.gate) window.__game.engine.gate.on = false; await window.__clock.take(); });
for (const n of names) {
  const c = CLIPS[n], dir = `out/${n}`; fs.mkdirSync(dir, { recursive: true });
  await p.evaluate(async (c) => {
    const g = window.__game, w = g.world, x = g.vehicles.ctx; g.input.sim('KeyW', false); g.vehicles.exit?.(); for (const v of [...x.list]) if (v.id === 'film') v.remove();
    let field = null; const open = () => { const w = g.world, dry = (x, z) => (w.surfaceAt(x, z) === 'dirt' || w.surfaceAt(x, z) === 'gravel') && w.wetAt(x, z) < 0.1; let best = 0; if (!field) for (let x = -1800; x < 1800; x += 23) for (let z = -1700; z < 1700; z += 23) { if (w.surfaceAt(x, z) !== 'dirt' || !dry(x, z) || w.urbanAt(x, z) > 0.1 || !w.isClear(x, z, 20)) continue; let n = 0; const h = w.heightAt(x, z); for (let a = 0; a < 6.2; a += 0.52) for (const d of [12, 24, 36]) { const px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (dry(px, pz) && w.isClear(px, pz, 4) && Math.abs(w.heightAt(px, pz) - h) < d * 0.07) n++; } if (n > best) { best = n; field = { x, z, n }; } } if (!field) throw new Error('no bare earth found'); return field; };
    let way; if (c.field) { const f = open(); way = [[f.x, f.z - 40], [f.x, f.z + 400]]; }
    else way = x.roads.route(...c.a, ...c.b).filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 0.5);
    const S = [0]; for (let i = 1; i < way.length; i++) S.push(S[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
    const at = (d) => { let i = 0; while (i < S.length - 2 && S[i + 1] < d) i++; const t = (d - S[i]) / (S[i + 1] - S[i]); return [way[i][0] + (way[i + 1][0] - way[i][0]) * t, way[i][1] + (way[i + 1][1] - way[i][1]) * t]; }, q = at(4), yaw = Math.atan2(q[0] - way[0][0], q[1] - way[0][1]);
    g.player.teleport(way[0][0], way[0][1], yaw); for (let i = 0; i < 240; i++) { await window.__clock.step(); if (i % 40 === 0) await new Promise((r) => window.__clock.real.st(r, 1500)); }
    const lane = c.field ? 0 : 1.6, v = g.vehicles.spawn(c.kind ?? c.look, { x: way[0][0] - Math.cos(yaw) * lane, z: way[0][1] + Math.sin(yaw) * lane, yaw, look: c.look, id: 'film' }); g.vehicles.enter(v); const cam = g.player.camera; cam.yaw = yaw + c.side; const y0 = v.position.y;
    let s = 0, k = 0, i = 0; const held = {}, key = (n, on) => { if (!!held[n] !== on) g.input.sim(n, (held[n] = on)); }, turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    window.__F = []; window.__one = async () => {
      const t = i / 60; let vt = 0; for (const [a, b] of c.v) if (t >= a) vt = b; const P = v.position, V = Math.abs(v.speed); let bd = 1e9; for (let d = Math.max(0, s - 3); d < s + 12; d += 0.5) { const q = at(d), e = Math.hypot(P.x - q[0], P.z - q[1]); if (e < bd) { bd = e; k = d; } } s = k;
      const A = at(s + 5 + V * 0.55), B = at(s + 9 + V * 0.55), a = Math.atan2(B[0] - A[0], B[1] - A[1]), e = turn(Math.atan2(A[0] - Math.cos(a) * lane - P.x, A[1] + Math.sin(a) * lane - P.z) - v.yaw), want = Math.max(-1, Math.min(1, (e * 4.2) / (0.35 + V * 0.03))), ph = (i % 6) / 6;
      if (c.plan) { let ks = ''; for (const [a, b] of c.plan) if (t >= a) ks = b; if (V < 0.8 && ks === 'KeyS') ks = ''; for (const q of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) key(q, ks.includes(q)); } else { key('KeyA', want > ph + 0.05); key('KeyD', -want > ph + 0.05); key('KeyW', vt > 0 && V < vt - 0.3); key('KeyS', (V > vt + 1.5 && vt === 0 && V > 0.6) || (V > vt + 4 && vt > 0)); } await window.__clock.step(); i++;
      window.__F.push([+v.speed.toFixed(2), Math.round(v.rpm), v.gear, +v.throttle.toFixed(2), +v.skid.toFixed(2), v.surface, +(v.position.y - y0).toFixed(3), +(v.shift ?? 0).toFixed(2), +v.ctl.gas.toFixed(2), +v.ctl.brake.toFixed(2), v.onGround]);
    };
  }, c);
  let shot = 0; for (let i = 0; i < c.secs * 60; i += few) { await p.evaluate(async (n) => { for (let j = 0; j < n - 1; j++) await window.__one(); const l = window.__look?.(); await window.__one(); await l; }, few);  if (!process.env.NOPIC) await p.screenshot({ path: `${dir}/${String(shot++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 80 }); }
  const F = await p.evaluate(() => window.__F); fs.writeFileSync(`${dir}/tape.json`, JSON.stringify(F)); console.log(n, shot, 'pictures, top', Math.max(...F.map((f) => f[0])), 'ends at', F.at(-1)[0], [...new Set(F.map((f) => f[5]))].join());
}
await b.close();
