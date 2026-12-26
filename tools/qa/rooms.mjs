// Pictures inside rooms, seen from named places: node tools/qa/rooms.mjs <outdir> <view> <view> ...   with npm run dev running
// A view is name:hour:anchor:x,y,z,tx,ty,tz in the frame of the anchor (x to its left hand when you look along it, y above its floor, z ahead). LIST=<text> prints the places whose name holds the text.
// Env: SIZE=1600x900, DRAWS=4 (pictures drawn before one is kept), Q=more query, EVAL=js run before the first picture, HUD=1
import { launch } from './browser.mjs';
import fs from 'fs';
process.env.BLIND = '1';
const [, , dir, ...views] = process.argv,
  [W, H] = (process.env.SIZE ?? '1600x900').split('x').map(Number),
  draws = +(process.env.DRAWS ?? 4);
fs.mkdirSync(dir, { recursive: true });
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: W, height: H } }),
    seen = new Set();
  p.on('pageerror', (e) => seen.add('PAGEERROR ' + e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') seen.add('ERROR ' + m.text().slice(0, 400));
  });
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&quality=high&cam=200,3,-200,210,2,-200&${process.env.Q ?? ''}`);
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await p.addStyleTag({ content: 'vite-error-overlay{display:none!important}' + (process.env.HUD ? '' : '#ui{display:none!important}') });
  await p.evaluate(() => {
    const n = {};
    for (const s of __game.world.shops ?? [])
      if (!s.lite) {
        const i = (n[s.trade] = (n[s.trade] ?? 0) + 1),
          u = s.w / 2;
        __game.world.anchors.set(`shop_${s.trade}_${i}`, { x: s.x + s.ax * u, z: s.z + s.az * u, y: s.fy, yaw: Math.atan2(-s.az, s.ax) });
      }
  }); /* open shops: middle of the front, looking to the street */
  if (process.env.LIST)
    console.log(
      (
        await p.evaluate(
          (t) =>
            [...__game.world.anchors]
              .filter(([n]) => new RegExp(t).test(n))
              .map(([n, a]) => `${n}  ${[a.x, a.y, a.z, a.yaw].map((v) => v.toFixed(2)).join(' ')}`),
          process.env.LIST,
        )
      ).join('\n'),
    );
  if (process.env.EVAL) console.log(JSON.stringify(await p.evaluate(process.env.EVAL)));
  for (const v of views) {
    const [n, t, a, c] = v.split(':');
    const ok = await p.evaluate(
      ([t, a, c]) => {
        const g = __game,
          s = g.world.anchors.get(a);
        if (!s) return false;
        const q = c.split(',').map(Number),
          C = Math.cos(s.yaw),
          S = Math.sin(s.yaw),
          at = (x, y, z) => {
            const X = s.x + x * C + z * S,
              Z = s.z - x * S + z * C;
            return [X, (s.y ?? g.world.heightAt(s.x, s.z)) + y - g.world.heightAt(X, Z), Z];
          };
        __cam.splice(0, 6, ...at(...q.slice(0, 3)), ...at(...q.slice(3)));
        g.sky.set(+t);
        g.sky.frozen = true;
        const o = at(q[0], 0, q[2]);
        g.player?.teleport?.(o[0], o[2] + 0.01);
        if (g.player?.root) g.player.root.visible = false;
        return true;
      },
      [t, a, c],
    );
    if (!ok) {
      console.log(n, 'no such place:', a);
      continue;
    }
    await p.waitForTimeout(+(process.env.WAIT ?? 3500));
    for (let i = 0; i < draws; i++) await p.evaluate('__look()');
    await p.screenshot({ path: `${dir}/${n}.jpg`, type: 'jpeg', quality: 88, timeout: 60000 });
    console.log(
      n,
      JSON.stringify(
        await p.evaluate(() => {
          const i = __game.engine.renderer.info.render;
          return { calls: i.calls, tris: i.triangles };
        }),
      ),
    );
  }
  for (const s of [...seen].slice(0, 12)) console.log(s);
} finally {
  await b.close();
}
