// A man with a gun, looked at without the game: node tools/qa/arm.mjs <outdir> [hold,aim,eye,load,work] [guns,...]
//   hold  low, running, at the shoulder, crouched, from four sides    aim   over the shoulder as the player sees it, walking and still
//   sight the sights alone, close   eye   out of his own eyes: from the hip and through the sights     load  loading as a strip, from the front left and over the shoulder    work  a shot and the bolt or pump after it
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/arm', want = 'hold,aim,eye', only = 'ak,enfield,makarov'] = process.argv;
fs.mkdirSync(out, { recursive: true });
const ROOT = path.resolve(import.meta.dirname, '../..');
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5390 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !/ReadPixels|404/.test(m.text())) console.log(m.text().slice(0, 600));
  });
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/arm.html`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 120000 });
  const sheet = async (name, jobs, w, h, cols) => {
    const l = [];
    for (const [d, secs, shots, see] of jobs) l.push(...(await p.evaluate(([d, a, s, v, w, h]) => __play(d, a, s, v, w, h), [d, secs, shots, see, w, h])));
    const u = await p.evaluate(
      async ({ l, w, h, cols }) => {
        const c = document.createElement('canvas');
        c.width = w * Math.min(cols, l.length);
        c.height = h * Math.ceil(l.length / cols);
        const x = c.getContext('2d');
        for (const [i, s] of l.entries()) {
          const im = new Image();
          im.src = s;
          await im.decode();
          x.drawImage(im, (i % cols) * w, Math.floor(i / cols) * h);
        }
        return c.toDataURL('image/jpeg', 0.9);
      },
      { l, w, h, cols },
    );
    fs.writeFileSync(path.join(out, `${name}.jpg`), Buffer.from(u.split(',')[1], 'base64'));
  };
  const ROUND = [-2.4, 2.4, 1.2, 0.4].map((from) => ({ from, dist: 3.1, up: 1.5, look: 1.1, fov: 34 }));
  for (const id of only.split(',')) {
    await p.evaluate((id) => __load('hero', id), id);
    for (const q of want.split(',')) {
      if (q === 'hold')
        await sheet(
          `${id}_hold`,
          [
            [{}, 0.8, [0.8], ROUND],
            [{ v: 5.2, run: 1 }, 1.2, [1.2], ROUND],
            [{ up: true }, 0.8, [0.8], ROUND],
            [{ up: true, low: true, pitch: 0.12 }, 1, [1], ROUND],
          ],
          520,
          620,
          4,
        );
      if (q === 'aim')
        await sheet(
          `${id}_aim`,
          [
            [{}, 0.8, [0.8], [{ shoulder: [3.4, 0.45], fov: 58 }]],
            [{ up: true }, 0.8, [0.8], [{ shoulder: [1.25, 0.46], fov: 41 }]],
            [{ up: true, v: 2, dir: 1.57 }, 1, [1], [{ shoulder: [1.25, 0.46], fov: 41 }]],
            [{ up: true, low: true }, 1, [1], [{ shoulder: [1.25, 0.46], fov: 41 }]],
          ],
          960,
          540,
          2,
        );
      if (q === 'eye')
        await sheet(
          `${id}_eye`,
          [
            [{ eye: 1, up: true }, 0.8, [0.8], [{ eye: true, fov: 60 }]],
            [{ eye: 1, up: true, sights: true }, 0.8, [0.8], [{ eye: true, fov: 41 }]],
            [{ eye: 1, up: true, sights: true, at: [[0.8, 'fire']] }, 0.9, [0.835], [{ eye: true, fov: 41 }]],
            [{ eye: 1, run: 1, v: 5 }, 0.9, [0.9], [{ eye: true, fov: 60 }]],
          ],
          960,
          540,
          2,
        );
      if (q === 'sight')
        await sheet(
          `${id}_sight`,
          [
            [
              { eye: 1, up: true, sights: true },
              0.8,
              [0.8],
              [
                { eye: true, fov: 41 },
                { eye: true, fov: 12 },
              ],
            ],
          ],
          960,
          540,
          2,
        );
      if (q === 'load') {
        const T = await p.evaluate((id) => __time(id), id),
          t = [0.12, 0.2, 0.32, 0.5, 0.62, 0.7, 0.8, 0.88, 0.96].map((k) => 0.5 + k * T);
        await sheet(
          `${id}_load`,
          [
            [
              { at: [[0.5, 'empty']], up: true },
              0.6 + T,
              t,
              [
                { from: 2.5, dist: 2, up: 1.5, look: 1.2, fov: 30 },
                { shoulder: [1.6, 0.45], fov: 50 },
              ],
            ],
          ],
          480,
          420,
          6,
        );
        await sheet(`${id}_load_eye`, [[{ at: [[0.5, 'empty']], up: true, eye: 1 }, 0.6 + T, t, [{ eye: true, fov: 60 }]]], 640, 360, 3);
      }
      if (q === 'work')
        await sheet(
          `${id}_work`,
          [
            [
              {
                at: [
                  [0.5, 'fire'],
                  [0.51, 'work'],
                ],
                up: true,
              },
              1.6,
              [0.5, 0.55, 0.65, 0.8, 0.95, 1.05, 1.2, 1.35],
              [{ from: -1.9, dist: 2, up: 1.5, look: 1.35, fov: 28 }],
            ],
          ],
          480,
          420,
          4,
        );
    }
    if (process.env.MESHES) console.log(JSON.stringify(await p.evaluate(() => __meshes())));
    console.log(
      id,
      'palms off by',
      (await p.evaluate(() => __miss())).map((x) => x.toFixed(3)).join(' '),
      'sounds',
      (await p.evaluate(() => __sounds)).join(' '),
    );
  }
} finally {
  await b.close();
  await srv.close();
}
