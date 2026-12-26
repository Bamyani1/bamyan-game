// Pictures of the riding horse on a plain ground: node tools/qa/horse.mjs <outdir> [side,face,coats,walk,trot,canter,gallop,turn,jump,slope,graze,far,numbers]
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/horse', want = 'side'] = process.argv;
fs.mkdirSync(out, { recursive: true });
const ROOT = path.resolve(import.meta.dirname, '../..');
const srv = await createServer({
  root: ROOT,
  cacheDir: 'node_modules/.vite-horse',
  logLevel: 'error',
  server: { port: 5480 + Math.floor(Math.random() * 90), hmr: false },
});
await srv.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !m.text().includes('GPU stall')) console.log(m.text().slice(0, 900));
  });
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/horse.html`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 30000 });
  /** Pictures side by side on one sheet; `more` goes on from the picture before. */
  const sheet = async (name, l, w, h, cols) => {
    const d = await p.evaluate(
      async ({ l, w, h, cols }) => {
        const c = document.createElement('canvas');
        c.width = w * Math.min(cols, l.length);
        c.height = h * Math.ceil(l.length / cols);
        const x = c.getContext('2d');
        x.font = '15px sans-serif';
        for (const [i, s] of l.entries()) {
          const im = new Image();
          im.src = await __pic(s, w, h, s.more);
          await im.decode();
          x.drawImage(im, (i % cols) * w, Math.floor(i / cols) * h);
          if (s.name) x.fillText(s.name, (i % cols) * w + 8, Math.floor(i / cols) * h + 18);
        }
        return c.toDataURL('image/jpeg', 0.9);
      },
      { l, w, h, cols },
    );
    fs.writeFileSync(`${out}/${name}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    console.log(name);
  };
  const at = (a, d = 5, y = 1.4, f = 32) => [Math.sin(a) * d, y, Math.cos(a) * d, 0, 1.0, 0, f];
  const cycle = (v, hz, n = 12) => Array.from({ length: n }, (_, i) => ({ v, lead: 3, t: i ? 1 / hz / n : 0, more: i > 0, cam: at(1.571, 6, 1.1) }));
  const SHEETS = {
    side: () =>
      sheet(
        'side',
        [0.5, 1.571, 2.7, -0.9].map((a) => ({ cam: at(a) })),
        900,
        640,
        2,
      ),
    face: () =>
      sheet(
        'face',
        [
          [1.2, 1.9, 2.6, 0, 1.6, 1.2, 30],
          [1.8, 1.7, 1.3, 0, 1.6, 1.3, 32],
          [2, 1.9, 0.3, 0, 1.3, 0.1, 34],
          [-1.6, 2.2, -1.2, 0, 1.4, 0.1, 40],
        ].map((cam) => ({ cam })),
        900,
        700,
        2,
      ),
    coats: () =>
      sheet(
        'coats',
        ['bay', 'grey', 'dark'].map((coat) => ({ coat, cam: at(0.9) })),
        900,
        700,
        3,
      ),
    walk: () => sheet('walk', cycle(1.7, 0.98), 480, 330, 4),
    trot: () => sheet('trot', cycle(3.8, 1.44), 480, 330, 4),
    canter: () => sheet('canter', cycle(6.6, 1.7), 480, 330, 4),
    gallop: () => sheet('gallop', cycle(12, 2.17), 480, 330, 4),
    turn: () =>
      sheet(
        'turn',
        [
          [1.6, 1],
          [3.8, 1],
          [6.6, 1],
          [12, 1],
          [0, 1],
          [6.6, -1],
        ].map(([v, spin]) => ({ v, spin, lead: 2.2, name: `${v}`, cam: at(0.5, 6, 1.8) })),
        560,
        400,
        3,
      ),
    jump: () =>
      sheet(
        'jump',
        [0, 0.17, 0.34, 0.5, 0.66, 0.83, 0.95, 1].map((air) => ({ air, v: 6.6, cam: at(1.571, 6.5, 1.4) })),
        480,
        360,
        4,
      ),
    slope: () =>
      sheet(
        'slope',
        [{ slope: 0.35, v: 1.6 }, { slope: -0.35, v: 1.6 }, { slope: 0.35 }, { slope: 0.25, v: 6 }, { slope: -0.25, v: 6 }, { v: -0.8 }].map((s) => ({
          ...s,
          cam: at(1.571, 6, 1.4),
        })),
        560,
        400,
        3,
      ),
    graze: () =>
      sheet(
        'graze',
        [
          { set: { graze: 1 }, lead: 5 },
          { set: { alert: 1 }, look: [6, 1.7, 3] },
          { set: { fear: 1, alert: 1 } },
          { set: { graze: 1 }, lead: 5, cam: at(0.6, 4.5, 1) },
        ].map((s) => ({ cam: at(1.2), ...s })),
        800,
        560,
        2,
      ),
    far: () => sheet('far', [{ far: true, cam: at(1.2, 16, 1.6, 12) }, { cam: at(1.2, 16, 1.6, 12) }], 800, 560, 2),
    numbers: async () => {
      for (const a of [[0.6], [1.7], [2.2], [3], [3.8], [4.6], [5.5], [6.6], [8], [10], [12], [1.6, 1], [3.8, 1], [6.6, 1], [11, 1], [0, 1]])
        console.log(JSON.stringify(await p.evaluate((a) => __run(...a), a)));
    },
  };
  for (const q of want.split(',')) await SHEETS[q]();
} finally {
  await b.close();
  await srv.close();
}
