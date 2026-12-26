// Screenshot and error check on the real GPU. Usage: node tools/qa/shot.mjs out.png "qa&only=heritage&t=16&cam=x,y,z,tx,ty,tz" [seconds] [--eval "js"] [--size 1600x900]
import { launch } from './browser.mjs';
const [, , out, query = 'qa', secs = '2'] = process.argv;
const opt = (k) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : null;
};
const [w, h] = (opt('--size') ?? '1600x900').split('x').map(Number);
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const seen = new Map();
  p.on('console', (m) => {
    const t = m.text();
    if (['error', 'warning'].includes(m.type()) || t.startsWith('init ')) {
      const k = /^ground texture missing/.test(t) ? 'ground texture missing' : (m.type() === 'error' ? 'ERROR ' : '') + t.slice(0, 1500);
      seen.set(k, (seen.get(k) ?? 0) + 1);
    }
  });
  p.on('pageerror', (e) => seen.set('PAGEERROR ' + e.message, 1));
  const t0 = Date.now();
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?${query}`);
  await p.waitForFunction('window.__ready', null, { timeout: 45000 }).catch(() => console.log('NOT READY after 45 s'));
  console.log('ready', Date.now() - t0, 'ms');
  await p.waitForTimeout(+secs * 1000);
  const ev = opt('--eval');
  if (ev) console.log('eval:', JSON.stringify(await p.evaluate(ev)));
  await p.screenshot({ path: out });
  console.log(
    JSON.stringify(
      await p.evaluate(() => {
        const g = window.__game,
          i = g.engine.renderer.info;
        return {
          fps: Math.round(g.engine.fps),
          scale: g.engine.scale,
          calls: i.render.calls,
          tris: i.render.triangles,
          tex: i.memory.textures,
          geo: i.memory.geometries,
        };
      }),
    ),
  );
  for (const [t, n] of [...seen].sort((a, b) => /ERROR/.test(b[0].slice(0, 9)) - /ERROR/.test(a[0].slice(0, 9))).slice(0, 30))
    console.log(n > 1 ? `(${n}x)` : '', t);
} finally {
  await b.close();
}
