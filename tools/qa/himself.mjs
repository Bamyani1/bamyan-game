// The hero while the robot plays a mission: each moment through the player's camera (_a) and from near by (_b), more often in scenes and when he is hit.
// node tools/qa/himself.mjs s01_night [--step 5] [--every 14: seconds between two moments] [--out out]   needs a running game on port 5199, or URL_BASE
// On GitHub: npm run cloud -- --mac <branch> "himself.mjs s01_night --step 5"
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';
const av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d),
  OUT = path.resolve(opt('--out', 'out'));
Object.assign(process.env, { BLIND: '1', FAST: '4', LONG: '36', STEP: opt('--step', '') });
fs.mkdirSync(OUT, { recursive: true });

function watch(EVERY) {
  let last = -99,
    hits = 0,
    health = 100,
    shown = 0,
    n = 0;
  const jpg = (e) => e.renderer.domElement.toDataURL('image/jpeg', 0.88);
  const near = (g, P, cam, y) => {
    for (const a of [0.5, -0.5, 0.9, -0.9, 1.5, -1.5, 2.4, -2.4, 3.1]) {
      const c = y.clone().add({ x: Math.sin(P.yaw + a) * 1.75, y: 0.2, z: Math.cos(P.yaw + a) * 1.75 }),
        d = c.clone().sub(y),
        l = d.length();
      if (!g.physics.raycast(y.clone().addScaledVector(d, 0.3), d.divideScalar(l), l * 0.75, 1)) return c;
    }
    return null;
  };
  const wait = setInterval(() => {
    const g = window.__game,
      P = g?.player;
    if (!window.__ready || !P?.rig) return;
    clearInterval(wait);
    const e = g.engine,
      draw = e.render.bind(e);
    const both = (tag, x) => {
      const name = `${String(++n).padStart(3, '0')}_${(window.__bot?.step?.() ?? '').replace('/', '-')}_${tag}${Math.round(P.health)}`,
        cam = e.camera,
        at = cam.position.clone(),
        turn = cam.quaternion.clone(),
        fov = cam.fov,
        chest = P.rig.bone('Spine2', at.clone()),
        c = near(g, P, cam, chest);
      void window.__look();
      draw(...x);
      window.__shot(name + '_a', jpg(e));
      if (!c || !P.root.visible) return;
      cam.position.copy(c);
      cam.lookAt(chest.x, chest.y + 0.02, chest.z);
      cam.fov = 42;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      void window.__look();
      draw(...x);
      window.__shot(name + '_b', jpg(e));
      cam.fov = fov;
      cam.updateProjectionMatrix();
      cam.position.copy(at);
      cam.quaternion.copy(turn);
      cam.updateMatrixWorld(true);
    };
    e.render = (...x) => {
      const t = g.time,
        scene = P.camera.mode !== 'follow';
      if (P.health < health - 1 && t - shown > 5 && hits < 9) hits = Math.floor(hits) + 0.5;
      health = P.health;
      const hit = hits % 1 && ((hits += 0.05), hits % 1 > 0.95 || hits % 1 < 0.04);
      if (hit) {
        hits = Math.round(hits);
        shown = last = t;
        both('hit', x);
      } else if (t - last > (scene ? 2.6 : EVERY)) {
        last = t;
        both(scene ? 'scene' : P.crouching ? 'low' : P.busy ? 'busy' : 'play', x);
      } else return draw(...x);
    };
  }, 50);
}
const launch = chromium.launch.bind(chromium);
chromium.launch = async (o) => {
  const b = await launch(o),
    page = b.newPage.bind(b);
  b.newPage = async (q) => {
    const p = await page(q);
    await p.exposeFunction('__shot', (n, d) => fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from(d.split(',')[1], 'base64')));
    await p.addInitScript(watch, +opt('--every', 14));
    return p;
  };
  return b;
};
process.argv = [process.argv[0], 'tools/qa/missions.mjs', av[0], '--out', OUT, '--size', '1120x630'];
await import('./missions.mjs');
