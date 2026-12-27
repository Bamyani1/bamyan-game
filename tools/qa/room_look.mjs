// Throwaway: he goes about in a small room and out of the house by its door, steered by the keys.
import { launch } from './browser.mjs';
import fs from 'fs';
fs.mkdirSync('out', { recursive: true });
const b = await launch(), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=11`);
await p.waitForFunction('window.__ready', null, { timeout: 420000 });
await p.addStyleTag({ content: 'vite-error-overlay{display:none!important}' });
await p.mouse.click(640, 360);
const info = await p.evaluate(async () => {
  const g = window.__game, A = g.world.anchors, l = A.get('walk0_-329_-299_living'), d = A.get('walk0_-329_-299'), nap = (s) => new Promise((q) => setTimeout(q, s * 1000));
  const names = [...A.keys()].filter((k) => k.startsWith('walk0_-329_-299')).map((k) => [k, A.get(k).x.toFixed(1), A.get(k).z.toFixed(1), A.get(k).yaw.toFixed(2)]);
  g.player.teleport(l.x, l.z, l.yaw + Math.PI, l.y); g.player.camera.yaw = l.yaw + Math.PI;
  await nap(6);
  const s = Math.sin(l.yaw), c = Math.cos(l.yaw), at = (x, z) => [l.x + x * c + z * s, l.z - x * s + z * c];
  window.__legs = [at(0, -1.2), at(1.2, 0), at(-1.2, 0.3), [l.x, l.z], [d.x - Math.sin(d.yaw) * 0.9, d.z - Math.cos(d.yaw) * 0.9], [d.x + Math.sin(d.yaw) * 4, d.z + Math.cos(d.yaw) * 4]];
  return names;
});
console.log(JSON.stringify(info));
/* the keys that lead there as the view stands */
await p.evaluate(() => {
  const g = window.__game, L = window.__legs, K = ['KeyW', 'KeyA', 'KeyS', 'KeyD']; let i = 0, t = performance.now();
  window.__go = setInterval(() => {
    const P = g.player.position, q = L[i]; if (!q) { K.forEach((k) => g.input.sim(k, false)); return; }
    const x = q[0] - P.x, z = q[1] - P.z, now = performance.now();
    if (Math.hypot(x, z) < 0.4 || now - t > 7000) { i++; t = now; return; }
    const v = g.camera.getWorldDirection(g.camera.position.clone()), a = Math.atan2(x, z) - Math.atan2(v.x, v.z), f = Math.cos(a), s = Math.sin(a);
    g.input.sim('KeyW', f > 0.38); g.input.sim('KeyS', f < -0.38); g.input.sim('KeyA', s > 0.38); g.input.sim('KeyD', s < -0.38);
    window.__leg = i;
  }, 30);
});
for (let k = 0; k < 48; k++) {
  await p.screenshot({ path: `out/r_${String(k).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 80 });
  console.log(k, JSON.stringify(await p.evaluate(() => { const g = window.__game, P = g.player.position, c = g.camera.position; return [window.__leg, +P.x.toFixed(1), +P.z.toFixed(1), +P.distanceTo(c).toFixed(2)]; })));
  await p.waitForTimeout(250);
}
await b.close();
