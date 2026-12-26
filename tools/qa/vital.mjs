// Signs of life on one person, without the game: node tools/qa/vital.mjs <outdir> [faces,rest,pant,cold,start,hurt,heart,hips,side,rub,words] [--model hero] [--every 0.25] [--angle 3.4: the body from behind]
// A sheet of pictures for each scene: the face from near and the whole body; `faces` shows every expression once.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/vital', want = 'faces,rest,pant,cold,start,hurt', ...more] = process.argv;
fs.mkdirSync(out, { recursive: true });
const ROOT = path.resolve(import.meta.dirname, '../..'),
  opt = (n, d) => {
    const i = more.indexOf('--' + n);
    return i < 0 ? d : (more[i + 1] ?? true);
  };
const FACE = { a: 0.3, dist: 0.62, up: 0.07, w: 360, h: 360, mid: 0.055, bone: 'Head' },
  BODY = { a: +opt('angle', 0.85), dist: 3.9, up: 1.25, w: 250, h: 400, mid: 0.93 },
  CHEST = { a: 1.25, dist: 1.9, up: 0.1, w: 300, h: 300, mid: 0, bone: 'Spine2' };
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5390 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 600));
  });
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/vital.html`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 90000 });
  await p.evaluate((m) => __load(m), opt('model', 'hero'));
  await p.evaluate(() => __day(0.9, 0.75));
  const sheet = async (name, pics, cols, labels) => {
    const d = await p.evaluate(
      async ({ pics, cols, labels }) => {
        const im = await Promise.all(
            pics.map(async (s) => {
              const i = new Image();
              i.src = s;
              await i.decode();
              return i;
            }),
          ),
          w = im[0].width,
          h = im[0].height,
          c = document.createElement('canvas');
        c.width = w * Math.min(cols, im.length);
        c.height = h * Math.ceil(im.length / cols);
        const x = c.getContext('2d');
        x.font = '15px sans-serif';
        im.forEach((i, n) => {
          const X = (n % cols) * w,
            Y = Math.floor(n / cols) * h;
          x.drawImage(i, X, Y);
          x.fillStyle = '#0009';
          x.fillRect(X, Y, 8 + labels[n].length * 8, 21);
          x.fillStyle = '#fff';
          x.fillText(labels[n], X + 4, Y + 16);
        });
        return c.toDataURL('image/jpeg', 0.9);
      },
      { pics, cols, labels },
    );
    fs.writeFileSync(`${out}/${name}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
  };
  for (const q of want.split(',')) {
    if (q === 'cost') {
      console.log('ms per frame for one near body:', JSON.stringify(await p.evaluate(() => __vital.cost())));
      continue;
    }
    if (q === 'faces') {
      const { pics, names } = await p.evaluate((v) => __vital.faces(v), FACE);
      await sheet('faces', pics, 7, names);
      continue;
    }
    const secs = await p.evaluate((q) => __vital.secs(q), q);
    if (!secs) {
      console.log('no scene', q);
      continue;
    }
    const _ = 0,
      every = +opt('every', secs > 10 ? 0.4 : secs > 4 ? 0.25 : 0.1),
      shots = Array.from({ length: Math.floor(secs / every) }, (_, i) => i * every);
    const { pics, log } = await p.evaluate(([q, s, v]) => __vital.run(q, s, v), [q, shots, [FACE, CHEST, BODY]]);
    const lab = shots.map((s) => s.toFixed(2));
    await sheet(q + '_face', pics[0], 8, lab);
    await sheet(q + '_chest', pics[1], 8, lab);
    await sheet(q + '_body', pics[2], 10, lab);
    fs.writeFileSync(`${out}/${q}.json`, JSON.stringify(log));
    const span = (c) => {
      const l = log.slice(60).map((x) => x[c]);
      return Math.max(...l) - Math.min(...l);
    };
    console.log(
      q.padEnd(6),
      'moves in mm (x, y, z): shoulder',
      [4, 5, 6].map(span).join(' '),
      '| head',
      [7, 8, 9].map(span).join(' '),
      '| hand',
      [10, 11, 12].map(span).join(' '),
      '| breaths',
      log.filter((x, i) => i && x[3] && !log[i - 1][3]).length,
      'in',
      secs,
      's',
    );
  }
} finally {
  await b.close();
  await srv.close();
}
