// Pictures of Gorgak on a plain ground: node tools/qa/wolf.mjs <outdir> [side,head,rest,acts,walk,trot,run,turn,...]
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/wolf', want = 'side'] = process.argv;
fs.mkdirSync(out, { recursive: true });
const ROOT = path.resolve(import.meta.dirname, '../..');
const srv = await createServer({
  root: ROOT,
  cacheDir: 'node_modules/.vite-wolf',
  logLevel: 'error',
  server: { port: 5390 + Math.floor(Math.random() * 90), hmr: false },
});
await srv.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !m.text().includes('GPU stall')) console.log(m.text().slice(0, 900));
  });
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/wolf.html`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 60000 });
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
    console.log('wrote', name);
  };
  const at = (a, d = 2.5, y = 0.75, f = 32) => [Math.sin(a) * d, y, Math.cos(a) * d, 0, 0.42, 0, f],
    face = (a, d = 1.15, y = 0.95) => [Math.sin(a) * d, y, 0.45 + Math.cos(a) * d, 0, 0.78, 0.45, 30];
  const cycle = (v, hz, more = {}) =>
      Array.from({ length: 12 }, (_, i) => ({ v, lead: 3, t: i ? 1 / hz / 12 : 0, more: i > 0, cam: at(1.571, 2.9, 0.55), ...more })),
    acts = (a, T, more = {}) =>
      Array.from({ length: 6 }, (_, i) => ({ act: a, t: i ? T / 6 : T / 12, more: i > 0, name: i ? '' : a, cam: at(1.1, 2.7), ...more }));
  const SHEETS = {
    side: () =>
      sheet(
        'side',
        [0.5, 1.571, 2.7, -0.9].map((a) => ({ cam: at(a) })),
        900,
        640,
        2,
      ),
    head: () =>
      sheet(
        'head',
        [0, 0.6, 1.4, -2.4].map((a) => ({ cam: face(a) })),
        900,
        700,
        2,
      ),
    rest: () =>
      sheet(
        'rest',
        ['stand', 'sit', 'lie', 'sleep'].flatMap((q) => [0.7, 1.571].map((a) => ({ rest: q, name: q, cam: at(a, 2.5, 0.6), lead: 2 }))),
        640,
        440,
        4,
      ),
    walk: () => sheet('walk', cycle(1.25, 1.25), 480, 320, 4),
    trot: () => sheet('trot', cycle(3, 2.07), 480, 320, 4),
    run: () => sheet('run', cycle(8, 2.67), 480, 320, 4),
    down: () =>
      sheet(
        'down',
        Array.from({ length: 12 }, (_, i) => ({ rest: i ? 'lie' : 'stand', t: i ? 0.12 : 0, more: i > 0, cam: at(1.571, 2.8, 0.55) })),
        480,
        320,
        4,
      ),
    howl: () => sheet('howl', [...acts('howl', 5.2), ...acts('howl', 5.2, { rest: 'sit' })], 480, 360, 6),
    small: () =>
      sheet(
        'small',
        [
          ['sniff', 2.6],
          ['growl', 2.4],
          ['bite', 0.55],
          ['tug', 2.6],
          ['shake', 1.3],
          ['stretch', 2.8],
          ['yawn', 1.9],
        ].flatMap(([a, T]) => acts(a, T)),
        400,
        300,
        6,
      ),
    leap: () =>
      sheet(
        'leap',
        [0, 0.2, 0.4, 0.6, 0.8, 1].map((air) => ({ air, v: 7, cam: at(1.571, 2.9, 0.6) })),
        480,
        340,
        3,
      ),
    look: () =>
      sheet(
        'look',
        [
          [4, 0.8, 2],
          [-4, 0.8, 2],
          [0.5, 1.7, 1.2],
          [1, 0, 1.5],
          [4, 0.5, -2],
          [0, 0.8, 4],
        ].map((look) => ({ look, cam: at(0.5, 2.6, 0.9) })),
        560,
        420,
        3,
      ),
    mood: () =>
      sheet(
        'mood',
        [{ alert: 1 }, { low: 1, alert: 1 }, { meek: 1 }, { glad: 1 }, { breath: 1 }, { limp: 1 }].map((set) => ({
          set,
          name: Object.keys(set).join(),
          v: set.low ? 0.6 : set.limp ? 0.9 : 0,
          cam: at(0.9, 2.5),
        })),
        560,
        420,
        3,
      ),
    slope: () =>
      sheet(
        'slope',
        [{ slope: 0.35, v: 1.2 }, { slope: -0.35, v: 1.2 }, { slope: 0.35 }, { spin: 2, v: 5 }, { spin: 2, v: 0.8 }, { spin: 2, v: 2.5 }].map((s) => ({
          ...s,
          cam: at(s.spin ? 0.6 : 1.571, 3, 0.9),
        })),
        560,
        400,
        3,
      ),
    far: () => sheet('far', [{ far: true, cam: at(1.2, 12, 1.6, 12) }, { cam: at(1.2, 12, 1.6, 12) }], 800, 560, 2),
    /* one arm's length from him: fore leg, hind leg, ear from the side and behind, neck from both sides */ near: () =>
      sheet(
        'near',
        [
          ['fore leg', 1.571, 0.2, 0.35, 0.35],
          ['hind leg', 1.571, 0.25, -0.3, 0.4],
          ['ear', 1.2, 0.9, 0.55, 0.95],
          ['ear behind', 2.6, 0.9, 0.5, 1.05],
          ['neck', 1.571, 0.75, 0.38, 0.8],
          ['neck, left ahead', 0.7, 0.78, 0.4, 0.85],
        ].map(([name, a, y, z, h]) => ({ name, lead: 2, cam: [Math.sin(a) * 0.8, h, z + Math.cos(a) * 0.8, 0, y, z, name.startsWith('ear') ? 26 : 40] })),
        800,
        640,
        3,
      ),
    /** eight moments of taking bread from a hand, low and high; how far his teeth are from it */ eat: async () => {
      for (const [n, y] of [
        ['eat low', 0.6],
        ['eat middle', 0.8],
        ['eat high', 1],
      ]) {
        const l = Array.from({ length: 8 }, (_, i) => ({
          act: 'eat',
          food: [0.05, y],
          t: i ? [0, 0.5, 0.4, 0.28, 0.3, 0.6, 0.5, 0.5][i] : 0.1,
          more: i > 0,
          cam: [1.2, 0.95, 0.9, 0, y - 0.05, 0.62, 40],
        }));
        await sheet(n.replace(' ', '_'), l, 480, 400, 4);
        const gaps = await p.evaluate(async (l) => {
          const r = [];
          for (const s of l) {
            await __pic(s, 32, 32, s.more);
            r.push([+(wolf.part * 3.2).toFixed(2), __gap]);
          }
          return r;
        }, l);
        console.log(n, 'seconds, teeth to bread in m', JSON.stringify(gaps));
      }
    },
    hit: () =>
      sheet(
        'hit',
        Array.from({ length: 8 }, (_, i) => ({ act: 'hit', v: 3, t: i ? 0.14 : 0.05, more: i > 0, cam: at(1.2, 3, 0.7) })),
        480,
        340,
        4,
      ),
  };
  for (const q of want.split(',')) await SHEETS[q]();
} finally {
  await b.close();
  await srv.close();
}
