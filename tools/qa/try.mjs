// A trial for tonight only, not to be joined: the hiding place of mission one with the old and the new trees, in turn.
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { build, preview } from 'vite';
import { launch } from './browser.mjs';
const OLD = '0d5873e5085d32bb516104260daff910a7d9d29d';
execSync(
  `git fetch -q --depth 1 origin ${OLD} && git worktree add -f ../old FETCH_HEAD && ln -s "$PWD/node_modules" ../old/node_modules && cd ../old && npx vite build`,
  { stdio: 'ignore' },
);
await build({ logLevel: 'error', build: { outDir: 'work/new', emptyOutDir: true } });
await preview({ logLevel: 'error', build: { outDir: 'work/new' }, preview: { port: 5361, host: 'localhost' } });
await preview({ root: '../old', logLevel: 'error', build: { outDir: 'dist' }, preview: { port: 5362, host: 'localhost' } });
const b = await launch(),
  all = { old: [], new: [] };
mkdirSync('out', { recursive: true });
for (const [n, who] of ['old', 'new', 'new', 'old'].entries()) {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(`http://localhost:${who === 'old' ? 5362 : 5361}/?qa&mission=s01_night&step=1&quality=high`);
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await p.waitForFunction(
    () => window.__game.missions.run && !window.__game.ui.blocking && +(document.querySelector('.b-fade')?.style.opacity || 0) === 0,
    null,
    { timeout: 200000 },
  );
  await p.waitForTimeout(8000);
  for (const yaw of [1.57, 1.1, 2]) {
    for (let i = 0; i < 10; i++) {
      await p.evaluate((yaw) => {
        const g = window.__game;
        if (Math.hypot(g.player.position.x + 318, g.player.position.z + 163) > 3) g.player.teleport(-318, -163, yaw);
        g.player.camera.yaw = yaw;
      }, yaw);
      await p.waitForTimeout(500);
    }
    await p.screenshot({ path: `out/${who}${n}-${yaw}.jpg`, type: 'jpeg', quality: 90 });
    const r = await p.evaluate(() => {
      const g = window.__game,
        e = g.engine,
        gl = e.renderer.getContext(),
        px = new Uint8Array(4),
        top = g.scene.children.find((o) => o.name === 'trees');
      g.paused = true;
      e.dynamic = false;
      e.scale = 1;
      e.resize();
      const time = (k = 10) => {
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          const a = performance.now();
          for (let i = 0; i < k; i++) e.render(0.0167);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          return (performance.now() - a) / k;
        },
        mid = (l) => Math.round(10 * l.sort((x, y) => x - y)[l.length >> 1]) / 10,
        times = (f, back) => {
          f?.();
          time(4);
          const l = Array.from({ length: 12 }, () => time());
          back?.();
          return mid(l);
        };
      time(20);
      const sm = e.renderer.shadowMap,
        cast = top.children.filter((o) => o.castShadow),
        o = {
          whole: times(),
          'without trees': times(
            () => (top.visible = false),
            () => (top.visible = true),
          ),
          'without tree shadows': times(
            () => cast.forEach((x) => (x.castShadow = false)),
            () => cast.forEach((x) => (x.castShadow = true)),
          ),
          'without shadow maps': times(
            () => (sm.autoUpdate = false),
            () => (sm.autoUpdate = true),
          ),
          again: times(),
          triangles: e.renderer.info.render.triangles,
        };
      e.dynamic = true;
      g.paused = false;
      return o;
    });
    console.log(who, yaw, JSON.stringify(r));
    all[who].push({ yaw, ...r });
  }
  await p.close();
}
writeFileSync('out/trees.json', JSON.stringify(all, null, 1));
await b.close();
process.exit(0);
