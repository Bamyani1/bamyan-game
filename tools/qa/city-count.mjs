// What a city asks of the graphics chip, counted without one: draws, triangles and live shapes at fixed spots, for each `fit` of ?fit= (src/world/world.ts). Never its speed.
// npm run build, then: node tools/qa/city-count.mjs [out.json] [kabul|bamyan] [fit ...]      '-' = the game as it is; --spots=lane,sky; about half a minute for each spot, one run at a time: each holds 6 GB
import fs from 'fs';
import path from 'path';
import { preview } from 'vite';
process.env.BLIND = '1';
process.env.LONG ??= '15';
const { launch } = await import('./browser.mjs');
const av = process.argv.slice(2),
  only = av
    .find((a) => a.startsWith('--spots='))
    ?.slice(8)
    .split(','),
  [out = 'work/count.json', city = 'kabul', ...fits] = av.filter((a) => !a.startsWith('--')),
  ROOT = path.resolve(import.meta.dirname, '../..');
/** x, z, height above the ground, directions to look in */
const SPOTS =
  city === 'kabul'
    ? {
        dense: [7880, 7108, 1.7, 4],
        roofs: [7880, 7108, 60, 4],
        street: [7230, 6852, 1.7, 4],
        lane: [12885, 5034, 1.7, 4],
        avenue: [12908, 5234, 1.7, 4],
        west: [9010, 5475, 1.7, 4],
        hill: [11800, 4700, 2, 8],
        peak: [11400, 4800, 2, 8],
        sky: [12400, 5300, 150, 8],
      }
    : { bazaar: [63, -213, 1.7, 4], east: [336, -242, 1.7, 4], road: [-232, -77, 1.7, 4], gholghola: [886, 560, 2, 8] };
const HOOK = () => {
  const P = WebGL2RenderingContext.prototype,
    on = {},
    size = new WeakMap();
  window.__live = 0;
  const wrap = (k, f) => {
    const o = P[k];
    P[k] = function (...a) {
      f(a);
      return o.apply(this, a);
    };
  };
  wrap('bindBuffer', ([t, b]) => (on[t] = b));
  wrap('bufferData', ([t, d]) => {
    const b = on[t];
    if (!b) return;
    const n = typeof d === 'number' ? d : (d?.byteLength ?? 0);
    __live += n - (size.get(b) ?? 0);
    size.set(b, n);
  });
  wrap('deleteBuffer', ([b]) => {
    __live -= size.get(b) ?? 0;
    size.delete(b);
  });
};
const server = await preview({ root: ROOT, logLevel: 'error', preview: { port: 5330 + Math.floor(Math.random() * 40), host: 'localhost' } }),
  url = server.resolvedUrls.local[0],
  b = await launch(),
  res = {};
try {
  for (const fit of fits.length ? fits : ['-']) {
    const p = await b.newPage({ viewport: { width: 640, height: 360 } });
    await p.addInitScript(HOOK);
    const bad = new Set();
    p.on('pageerror', (e) => bad.add(e.message));
    const first = Object.values(SPOTS)[0];
    await p.goto(
      `${url}?qa&t=10&off=amir,heritage${city === 'kabul' ? '&city=kabul' : ''}${fit === '-' ? '' : `&fit=${fit}`}&cam=${first[0]},2,${first[1]},${first[0] + 9},2,${first[1]}`,
    );
    await p.waitForFunction('window.__ready', null, { timeout: 200000 });
    await p.evaluate(() => {
      const g = __game,
        R = g.engine.renderer,
        I = R.info.render,
        d = R.renderBufferDirect;
      g.engine.gate.on = false;
      let who = null,
        t0 = 0,
        c0 = 0;
      window.__sum = {};
      /* the shadow maps take turns, so one drawing says little: 8 of them for each direction */ const z = R.info.reset.bind(R.info);
      window.__all = [];
      R.info.reset = () => {
        __all.push([I.calls, I.triangles]);
        z();
      };
      window.__cut = () => {
        if (who) {
          const s = (__sum[who] ??= [0, 0]);
          s[0] += I.calls - c0;
          s[1] += I.triangles - t0;
        }
        who = null;
      };
      R.renderBufferDirect = function (c, s, ge, m, o, k) {
        __cut();
        t0 = I.triangles;
        c0 = I.calls;
        who = `${s === null ? 'shadow ' : ''}${(o.name || m.name || o.type).replace(/[\d_: -]+.*$/, (q) => (/^village|^town/.test(o.name) ? q : ''))}`;
        return d.call(R, c, s, ge, m, o, k);
      };
    });
    const r = (res[fit] = {});
    for (const [name, [x, z, y, n]] of Object.entries(SPOTS)) {
      if (only && !only.includes(name)) continue;
      const t0 = Date.now(),
        shots = [];
      for (let q = 0; q < n; q++) {
        const a = (q / n) * Math.PI * 2;
        await p.evaluate(
          ([x, y, z, a]) => {
            const c = window.__cam,
              w = __game.world,
              h = w.heightAt(x, z),
              X = x + Math.sin(a) * 100,
              Z = z + Math.cos(a) * 100;
            [x, y, z, X, h + y - (y > 50 ? 25 : y > 1.9 ? 12 : 0) - w.heightAt(X, Z), Z].forEach((v, i) => (c[i] = v));
          },
          [x, y, z, a],
        );
        if (!q) {
          await p.waitForTimeout(700);
          await p.waitForFunction('window.__valley.busy === 0', null, { timeout: 90000, polling: 300 }).catch(() => bad.add(name + ' not finished'));
        }
        await p.waitForTimeout(350);
        shots.push(
          await p.evaluate(async () => {
            window.__sum = {};
            window.__all = [];
            for (let q = 0; q < 4; q++) await __look();
            __cut();
            __game.engine.renderer.info.reset();
            const a = __all.slice(1),
              top = (k) => Math.max(...a.map((q) => q[k]));
            return { calls: top(0), tris: top(1), mid: a.reduce((s, q) => s + q[1], 0) / a.length, sum: __sum };
          }),
        );
        if (q === (name === 'hill' ? 2 : 1) && fit !== 'x')
          await p.screenshot({ path: out.replace('.json', `-${fit}-${name}.jpg`), type: 'jpeg', quality: 80 });
      }
      const top = shots.reduce((m, s) => (s.tris > m.tris ? s : m)),
        mean = (k) => shots.reduce((s, q) => s + q[k], 0) / n;
      r[name] = {
        calls: Math.max(...shots.map((s) => s.calls)),
        trisMean: +(mean('mid') / 1e6).toFixed(2),
        trisMost: +(top.tris / 1e6).toFixed(2),
        ...(await p.evaluate(() => ({
          shapesMB: Math.round(__live / 1e6),
          heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6),
          tiles: [...__valley.spots.values()].filter((s) => s.tile).length,
        }))),
        secs: Math.round((Date.now() - t0) / 1000),
        of: Object.fromEntries(
          Object.entries(top.sum)
            .sort((a, b) => b[1][1] - a[1][1])
            .slice(0, 12)
            .map(([k, [c, t]]) => [k, [c / 8, +(t / 8e6).toFixed(2)]]),
        ),
      };
      console.log(fit, name, JSON.stringify(r[name]));
    }
    if (bad.size) console.log('errors', [...bad]);
    await p.close();
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(res, null, 1));
  }
} finally {
  await b.close();
  await server.close();
}
process.exit(0);
