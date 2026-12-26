// Pictures of the animals on a plain ground: node tools/qa/animals.mjs <outdir> [side,coats,flock,steps_sheep,...]
//   side      every kind from the side and from the front      coats   every colour of every kind
//   flock     sheep and goats as a flock                       steps_<kind>[_clip]  twelve moments of one movement (walk when no clip is named)
//   rest_<kind>  lying, sleeping, grazing and other rests      loads   what donkeys carry
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/animals', want = 'side'] = process.argv;
fs.mkdirSync(out, { recursive: true });
const ROOT = path.resolve(import.meta.dirname, '../..');
const KINDS = ['sheep', 'goat', 'donkey', 'cow', 'dog', 'horse', 'cat', 'fox', 'pika', 'ibex'],
  SIZE = { sheep: 1, goat: 1, donkey: 1.6, cow: 1.9, dog: 1, horse: 2.1, cat: 0.5, fox: 0.7, pika: 0.75, ibex: 1.05 };
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5290 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 600));
  });
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/animals.html`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 90000 });
  /** Pictures side by side on one sheet. */
  const sheet = async (name, l, w, h, cols) => {
    const d = await p.evaluate(
      async ({ l, w, h, cols }) => {
        const c = document.createElement('canvas');
        c.width = w * Math.min(cols, l.length);
        c.height = h * Math.ceil(l.length / cols);
        const x = c.getContext('2d');
        for (const [i, [list, cam]] of l.entries()) {
          const im = new Image();
          im.src = await __pic(list, cam, w, h);
          await im.decode();
          x.drawImage(im, (i % cols) * w, Math.floor(i / cols) * h);
        }
        return c.toDataURL('image/jpeg', 0.9);
      },
      { l, w, h, cols },
    );
    fs.writeFileSync(`${out}/${name}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    console.log('wrote', name);
  };
  const near = (s, a = 0.5, up = 0.55) => {
    const d = 2.1 * s + 0.6;
    return [Math.sin(a) * d, up * s + 0.25, Math.cos(a) * d, 0, 0.4 * s, 0, 34];
  };
  for (const q of want.split(',')) {
    const [n, k, clip] = q.split('_');
    if (n === 'side') {
      const l = [];
      for (const k of KINDS.slice(0, 5)) l.push([[{ k }], near(SIZE[k], 1.571, 0.45)], [[{ k }], near(SIZE[k], 0.6, 0.6)]);
      await sheet('side', l, 640, 480, 4);
    } else if (n === 'one')
      await sheet(
        q,
        [0.0, 0.7, 1.571, 2.5].map((a) => [[{ k, coat: +(clip ?? 0) }], near(SIZE[k], a, 0.55)]),
        800,
        640,
        2,
      );
    else if (n === 'wild')
      await sheet(
        'wild',
        ['cat', 'cat', 'fox', 'pika', 'ibex'].flatMap((k, i) => [0.7, 1.571].map((a) => [[{ k, coat: i === 1 ? 1 : 0 }], near(SIZE[k], a, 0.5)])),
        640,
        480,
        4,
      );
    else if (n === 'birds') {
      const B = await p.evaluate(() => Object.entries(__birds).map(([k, b]) => [k, b.len])),
        cam = (s, a, y = 0.45) => [Math.sin(a) * s * 2.3, s * y, Math.cos(a) * s * 2.3, 0, s * 0.36, 0, 32];
      await sheet(
        'birds',
        B.map(([k, s]) => [[{ k }], cam(s, 1.2)]),
        480,
        400,
        5,
      );
      await sheet(
        'birdsfly',
        B.map(([k, s]) => [[{ k, fly: 1, flap: 0.35 }], [s * 1.7, 0.12 + s * 2.2, s * 2.2, 0, 0.12 + s * 0.3, 0, 34]]),
        480,
        400,
        5,
      );
    } else if (n === 'head') {
      const s = SIZE[k];
      await sheet(
        q,
        [0.5, 1.4].map((a) => [[{ k, coat: +(clip ?? 0) }], [Math.sin(a) * s * 1.1, 0.95 * s, 0.5 * s + Math.cos(a) * s * 1.1, 0, 0.72 * s, 0.5 * s, 34]]),
        800,
        640,
        2,
      );
    } else if (n === 'coats') {
      const l = [];
      for (const k of KINDS.slice(0, 5)) {
        const c = await p.evaluate((k) => __coats[k].length, k);
        for (let i = 0; i < c; i++) l.push([[{ k, coat: i }], near(SIZE[k], 1.15, 0.5)]);
      }
      await sheet('coats', l, 400, 320, 6);
    } else if (n === 'flock') {
      const l = [];
      let s = 5;
      const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 26; i++) {
        const g = i % 5 === 3,
          a = i * 2.4,
          r = 0.75 * Math.sqrt(i + 0.6);
        l.push({
          k: g ? 'goat' : 'sheep',
          coat: Math.floor(R() * (g ? 6 : 8)),
          x: Math.cos(a) * r * 1.3,
          z: Math.sin(a) * r,
          yaw: R() * 6.28,
          clip: R() < 0.65 ? 'graze' : R() < 0.5 ? 'idle' : 'lie',
          t: R(),
          scale: i % 9 === 7 ? 0.62 : 0.93 + R() * 0.16,
        });
      }
      await sheet('flock', [[l, [0, 1.7, 8.5, 0, 0.35, 0, 38]]], 1400, 800, 1);
    } else if (n === 'steps')
      await sheet(
        q,
        Array.from({ length: 12 }, (_, i) => [[{ k, clip: clip ?? 'walk', t: i / 12 }], near(SIZE[k], 1.571, 0.4)]),
        400,
        300,
        4,
      );
    else if (n === 'rest')
      await sheet(
        q,
        ['idle', 'graze', 'chew', 'lie', 'sleep', 'alert', 'shake', 'drink', 'sit', 'scratch', 'kick', 'roll'].map((c) => [
          [{ k, clip: c, t: 0.45 }],
          near(SIZE[k], 1.2, 0.5),
        ]),
        400,
        300,
        4,
      );
    else if (n === 'loads')
      await sheet(
        'loads',
        ['brush', 'bale', 'cans', 'sheaf', 'bags', 'saddle'].flatMap((o) => [
          [[{ k: 'donkey', load: o, clip: 'walk' }], near(1.6, 1.3, 0.6)],
          [[{ k: 'donkey', load: o, clip: 'walk' }], near(1.6, 0.3, 0.6)],
        ]),
        560,
        460,
        4,
      );
    else if (n === 'fowl')
      await sheet(
        'fowl',
        ['hen', 'rooster', 'chick', 'turkey'].map((k) => [[{ k }], near(k === 'turkey' ? 0.75 : k === 'chick' ? 0.12 : 0.42, 1.1, 0.6)]),
        480,
        400,
        4,
      );
  }
} finally {
  await b.close();
  await srv.close();
}
