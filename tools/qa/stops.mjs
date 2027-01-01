// Does the hero stand on the ground where he stops? Heel and ball of both soles over the drawn ground, set there three ways and after walking and jogging to the spot both ways: node tools/qa/stops.mjs x,z [x,z ...]   (about 2.5 minutes a spot, nothing is drawn)
import path from 'path'; import os from 'os'; import { createServer } from 'vite'; import { launch } from './browser.mjs'; import { clock } from './clock.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..'), spots = process.argv.slice(2).map((a) => a.split(',').map(Number));
const srv = await createServer({ root: ROOT, logLevel: 'silent', cacheDir: path.join(os.tmpdir(), 'diag-vite-' + process.pid), server: { port: 5800 + Math.floor(Math.random() * 90), hmr: false } }); await srv.listen(); const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 600, height: 400 } }); p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.addInitScript(clock); await p.addInitScript(() => { let game; Object.defineProperty(window, '__game', { configurable: true, get: () => game, set: (g) => { game = g; if (g.engine.gate) { g.engine.gate.first = async () => {}; g.engine.gate.note = () => {}; } } }); });
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&god&t=13&quality=low&hud=0`, { timeout: 90000 }); await p.waitForFunction('window.__ready', null, { timeout: 600000 }); await p.evaluate(() => __clock.take());
  for (const [x, z] of spots) {
    const r = await p.evaluate(async ([x, z]) => {
      const { paving } = await import('/src/world/paving.ts');
      const g = __game, P = g.player, V = P.position.constructor, R = P.rig, w = g.world, I = g.input; g.engine.render = () => {}; g.vehicles.setTraffic?.(0);
      const soles = () => { P.root.updateMatrixWorld(true); const ends = Object.fromEntries(['L', 'R'].map((S) => [S, ['Foot', 'Toe0'].map((k) => { const q = new V(); R.bone(`${S}_${k}`, q); return q; })])), low = {};
        R.def.meshes.forEach((d, i) => { const m = R.full[i], G = d.geo, s = G.attributes.skinIndex, wt = G.attributes.skinWeight, A = G.attributes.position, nm = d.joints.map((j) => /(L|R)_(Foot|Toe0)$/.exec(R.def.bones[j].name)?.[1]); if (!nm.some(Boolean)) return; const M = new Float32Array(d.joints.length * 16); R.matrices(d, M); for (let j = 15; j < M.length; j += 16) M[j] = 1; const at = new V(), sum = new V(), mat = m.matrixWorld.clone();
          for (let i = 0; i < s.count; i += 2) { let k = 0; for (let j = 1; j < 4; j++) if (wt.getComponent(i, j) > wt.getComponent(i, k)) k = j; const S = nm[s.getComponent(i, k)]; if (!S) continue; sum.set(0, 0, 0); for (let j = 0; j < 4; j++) { const q = wt.getComponent(i, j); if (!q) continue; at.fromBufferAttribute(A, i).applyMatrix4(mat.fromArray(M, s.getComponent(i, j) * 16)); sum.addScaledVector(at, q); } sum.applyMatrix4(P.root.matrixWorld);
            const q = ends[S], dx = q[1].x - q[0].x, dz = q[1].z - q[0].z, t = ((sum.x - q[0].x) * dx + (sum.z - q[0].z) * dz) / (dx * dx + dz * dz), hh = w.heightAt(sum.x, sum.z), d = sum.y - hh - paving.over(sum.x, sum.z, hh), f = `${S}${t < 0.4 ? 'h' : 'b'}`; if (low[f] === undefined || d < low[f]) low[f] = d; } });
        return ['Lh', 'Lb', 'Rh', 'Rb'].map((k) => low[k] * 100); };
      const q = w.nearestRoad(x, z, 30), k = Math.min(q.k, q.road.p.length - 6), along = Math.atan2(q.road.p[k + 3] - q.road.p[k], q.road.p[k + 5] - q.road.p[k + 2]), out = [];
      const K = R.key, say = (name) => { const c = soles(), hp = w.heightAt(P.position.x, P.position.z), road = hp + paving.over(P.position.x, P.position.z, hp); out.push(`  ${name.padEnd(22)} ${(R.steps.s.parts.find((p) => R.steps.at >= p.from && R.steps.at < p.to)?.name ?? '').padEnd(42)} ankle ${[K.L_Foot, K.R_Foot].map((f) => (R.mp[f * 3 + 1] * 100).toFixed(1)).join(',')} toe ${[K.L_Toe0, K.R_Toe0].map((f) => (R.mp[f * 3 + 1] * 100).toFixed(1)).join(',')} | soles ${c.map((v) => v.toFixed(1)).join(', ')} | fy ${R.fy.map((v) => (v * 100).toFixed(1)).join(',')} drop ${(R.drop * 100).toFixed(1)} root over road ${((P.root.position.y - road) * 100).toFixed(1)}`); };
      out.push(`lib.ankle ${(R.lib.ankle * 100).toFixed(1)} bs ${R.bs} ball ${(R.ball * 100).toFixed(1)} flat pose: ankle ${(R.def.flat.pos[K.L_Foot * 3 + 1] * 100).toFixed(1)}`);
      for (const yaw of [0.6, 2.7, 4.8]) { P.teleport(x, z, yaw); for (let i = 0; i < 200; i++) await __clock.step(); say('set there, ' + yaw); for (let i = 0; i < 300; i++) await __clock.step(); say('  5 s later'); }
      for (const [name, yaw, pace] of [['after walking', along, 1], ['after walking back', along + Math.PI, 1], ['after jogging', along, 0], ['after jogging back', along + Math.PI, 0]]) {
        const c = [Math.sin(yaw), Math.cos(yaw)], by = pace ? 4 : 8; P.teleport(x - c[0] * by, z - c[1] * by, yaw); P.camera.reset(yaw); P.camera.yaw = yaw; for (let i = 0; i < 60; i++) await __clock.step();
        if (pace) { I.sim('AltLeft', true); I.sim('KeyW', true); for (let i = 0; i < 6; i++) await __clock.step(); I.sim('AltLeft', false); } else I.sim('KeyW', true);
        for (let n = 0; n < 900 && (P.position.x - x) * c[0] + (P.position.z - z) * c[1] < 0; n++) await __clock.step();
        I.sim('KeyW', false); for (let i = 0; i < 150; i++) await __clock.step(); say(name); for (let i = 0; i < 300; i++) await __clock.step(); say('  5 s later');
        if (pace) { I.sim('AltLeft', true); for (let i = 0; i < 6; i++) await __clock.step(); I.sim('AltLeft', false); } }
      return out;
    }, [x, z]);
    console.log(`\n${x},${z}\n` + r.join('\n'));
  }
} finally { await b.close(); await srv.close(); }
