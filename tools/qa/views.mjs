// One page, many pictures: node tools/qa/views.mjs <outdir> "<query>" name:hour:x,y,z,tx,ty,tz ...   (y and ty are metres above the ground). Env: SIZE=1600x900, HUD=1, WAIT=4500 (ms per view), COLS=2 (sheet.jpg columns), READY=170000 (ms to load; the cloud needs 400000)
import { launch } from './browser.mjs';
import fs from 'fs';
const [, , dir, query, ...views] = process.argv;
const [W, H] = (process.env.SIZE ?? '1600x900').split('x').map(Number),
  wait = +(process.env.WAIT ?? 4500);
fs.mkdirSync(dir, { recursive: true });
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: W, height: H } });
  if (!process.env.FULL)
    await p.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      let last = 0;
      window.requestAnimationFrame = (cb) =>
        raf(function f(t) {
          if (t !== last && t - last < 48) raf(f);
          else {
            last = t;
            cb(t);
          }
        });
    });
  /* pictures: 20 frames a second are enough; FULL=1 for speed tests */ const seen = new Set();
  p.on('pageerror', (e) => seen.add('PAGEERROR ' + e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') seen.add('ERROR ' + m.text().slice(0, 400));
  });
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?${query}&cam=${views[0].split(':')[2]}`);
  await p.waitForFunction('window.__ready', null, { timeout: +(process.env.READY ?? 170000) });
  await p.addStyleTag({ content: 'vite-error-overlay{display:none!important}' + (process.env.HUD ? '' : '#ui{display:none!important}') });
  await p.evaluate(() => {
    const g = window.__game,
      e = g.engine,
      r = e.render.bind(e);
    e.dynamic = false;
    e.render = (dt) => {
      const v = window.__view;
      if (v) {
        const [x, y, z, tx, ty, tz] = v;
        window.__cam.splice(0, 6, x, y, z, tx, ty, tz);
        g.camera.position.set(x, g.world.heightAt(x, z) + y, z);
        g.camera.lookAt(tx, g.world.heightAt(tx, tz) + ty, tz);
      }
      r(dt);
    };
  });
  const shots = [];
  for (const v of views) {
    const [n, t, c] = v.split(':');
    await p.evaluate(
      ([t, c]) => {
        window.__view = c;
        const l = Math.hypot(c[3] - c[0], c[5] - c[2]) || 1;
        window.__game.player?.teleport?.(c[0] - ((c[3] - c[0]) / l) * 5, c[2] - ((c[5] - c[2]) / l) * 5);
        window.__game.sky.set(t);
        window.__game.sky.frozen = true;
      },
      [+t, c.split(',').map(Number)],
    );
    await p.waitForTimeout(wait);
    /* valley tiles near the view */ await p
      .waitForFunction(() => !window.__valley?.busy, null, { timeout: 60000, polling: 300 })
      .then(
        () => p.waitForTimeout(600),
        () => console.log(n, 'valley tiles still loading'),
      );
    let ok = false;
    for (let k = 0; k < 3 && !ok; k++)
      ok = await p.screenshot({ path: `${dir}/${n}.png`, timeout: 45000 }).then(
        () => true,
        () => false,
      );
    if (ok) shots.push(n);
    console.log(
      n,
      ok
        ? JSON.stringify(
            await p.evaluate(() => {
              const e = window.__game.engine,
                i = e.renderer.info.render;
              return { fps: Math.round(e.fps), calls: i.calls, tris: i.triangles };
            }),
          )
        : 'SCREENSHOT TIMED OUT',
    );
  }
  // one small sheet of all views, cheap to look at
  const cols = +(process.env.COLS ?? 2),
    q = await b.newPage({ viewport: { width: 1600, height: 100 } });
  await q.setContent(
    `<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px;font:13px sans-serif">${shots.map((n) => `<div style="position:relative"><img style="width:100%;display:block" src="data:image/png;base64,${fs.readFileSync(`${dir}/${n}.png`).toString('base64')}"><b style="position:absolute;left:0;top:0;background:#000;color:#ff0;padding:1px 5px">${n}</b></div>`).join('')}</body>`,
  );
  await q.waitForTimeout(400);
  await q.screenshot({ path: `${dir}/sheet.jpg`, fullPage: true, type: 'jpeg', quality: 82 });
  console.log('sheet', `${dir}/sheet.jpg`);
  for (const s of [...seen].slice(0, 12)) console.log(s);
} finally {
  await b.close();
}
