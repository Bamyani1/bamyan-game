// How a person walks, without the game: node tools/qa/steps.mjs <outdir> [walk,run,turns,strafe,back,circle,mixed | raw:<recording>[:from:to] | in:<car>[:-1] | out:<car>[:-1] | side:<car>] [--model hero] [--pics] [--store dir]
// Prints how far feet slide while they stand, how often another recording takes over and how far the body strays from the game's place.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/steps', want = 'walk,run,turns,strafe,back,circle', ...more] = process.argv;
fs.mkdirSync(out, { recursive: true });
const ROOT = path.resolve(import.meta.dirname, '../..'),
  opt = (n, d) => {
    const i = more.indexOf('--' + n);
    return i < 0 ? d : (more[i + 1] ?? true);
  };
const D = Math.PI / 180,
  W = +opt('walk', 1.4),
  J = +opt('jog', 3.4),
  S = +opt('sprint', 5.6);
const go = (...l) => l.map(([t, v, dir = 0, look]) => ({ t, v, dir: dir * D, ...(look === undefined ? {} : { look: look * D }) }));
const PLAY = {
  walk: [go([0, 0], [1, W], [4, 0], [6, W, 90], [8, 0, 90]), 10],
  run: [go([0, 0], [1, J], [3, J, 90], [5, J, 270], [7, 0], [8.5, S], [11, 0]), 13],
  turns: [go([0, 0], [1, 0, 0, 90], [3, 0, 0, 270], [5, 0, 0, 225], [6.5, 0, 0, 45]), 9],
  strafe: [go([0, 0, 0, 0], [1, 1.4, 90, 0], [3, 1.4, 270, 0], [5, 1.4, 45, 0], [7, 1.4, 135, 0], [9, 0, 0, 0]), 10],
  crouch: [
    go([0, 0], [1, 1.25], [3, 1.25, 90], [4.5, 1.25, 250], [6, 0, 250], [7, 1.1, 340, 250], [9, 1, 70, 250], [10, 0, 70, 250]).map((k) => ({
      ...k,
      low: true,
    })),
    11,
  ],
  back: [go([0, 0, 0, 0], [1, 1.2, 180, 0], [4, 0, 0, 0]), 6],
  circle: [Array.from({ length: 60 }, (_, i) => ({ t: 0.5 + i / 6, v: 1.6 + 1.8 * (i > 30), dir: i * 0.2 })), 10],
  mixed: [go([0, 0], [0.5, J], [1.2, J, 60], [1.7, J, -40], [2.6, W, 10], [3.6, 0], [4, J, 180], [5.5, J, 200], [6, 0, 200], [6.4, W, 120], [8, 0]), 9],
};
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5390 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 600));
  });
  if (opt('store')) for (const f of ['steps.bin', 'steps.json']) await p.route(`**/${f}`, (r) => r.fulfill({ path: path.join(opt('store'), f) }));
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/steps.html`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 90000 });
  const parts = await p.evaluate((m) => __load(m), opt('model', 'hero'));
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
          x.fillStyle = '#000';
          x.fillText(labels[n], X + 5, Y + 17);
        });
        return c.toDataURL('image/jpeg', 0.88);
      },
      { pics, cols, labels },
    );
    fs.writeFileSync(`${out}/${name}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
  };
  for (const q of want.split(',')) {
    if (/^side:/.test(q)) {
      const f = await p.evaluate((l) => __side(l, 1280, 520), q.slice(5));
      fs.writeFileSync(path.join(out, `${q.replace(':', '_')}.jpg`), Buffer.from(f.split(',')[1], 'base64'));
      continue;
    }
    if (/^(in|out):/.test(q)) {
      const [way, look = 'corolla', sd = '1'] = q.split(':'),
        N = 24,
        shots = Array.from({ length: N }, (_, i) => (i * (way === 'in' ? 1.75 : 1.6)) / N),
        all = [];
      for (const from of [+sd * 1.15, +sd * 2.35])
        all.push(
          ...(await p.evaluate(([l, o, s, sh, v]) => __board(l, o, s, sh, v), [look, way === 'out', +sd, shots, { w: 250, h: 230, from, dist: 5, up: 1.9 }]))
            .pics,
        );
      await sheet(
        q.replaceAll(':', '_'),
        all,
        8,
        all.map((_, i) => shots[i % N].toFixed(2)),
      );
      continue;
    }
    if (q.startsWith('raw:')) {
      const [, n, a, z] = q.split(':'),
        L = parts.filter((x) => x.name === n),
        all = L.flatMap((P) => Array.from({ length: P.to - P.from }, (_, i) => [P.from + i, P.sec + i / 30])).filter(
          ([, s]) => s >= +(a || 0) && s < +(z || 1e9),
        ),
        N = 40,
        sec = Array.from({ length: N }, (_, i) => all[Math.floor((i * all.length) / N)]),
        at = sec.map((x) => x[0]);
      const pics = [];
      for (const i of at)
        pics.push(
          await p.evaluate(
            ([i, m]) => {
              __raw(i, m);
              return __shot(0.9, 4.6, 1.3, 200, 240);
            },
            [i, more.includes('--mirror')],
          ),
        );
      await sheet(
        'raw_' + n,
        pics,
        10,
        sec.map((x) => x[1].toFixed(1)),
      );
      continue;
    }
    const [keys, secs] = PLAY[q],
      every = +opt('every', secs / 48),
      t0 = +opt('from', 0),
      shots = more.includes('--pics') ? Array.from({ length: 48 }, (_, i) => t0 + i * every) : [];
    const { log, pics } = await p.evaluate(
      ([k, s, sh, v]) => __play(k, s, sh, v),
      [keys, secs, shots, { w: 200, h: 240, from: +opt('angle', 1.2), dist: 4.4, up: 1.3, turn: more.includes('--with') }],
    );
    if (pics.length) await sheet(q, pics, 12, shots.map((s) => s.toFixed(2)).slice(0, pics.length));
    const floor = [...log.map((l) => Math.min(l[20], l[23]))].sort((x, y) => x - y)[Math.floor(log.length * 0.2)],
      bad = {};
    let sl = [],
      pop = 0,
      popT = 0;
    for (let i = 2; i < log.length; i++) {
      for (const f of [0, 1]) {
        const o = 13 + (2 + f) * 3,
          near = Math.max(0, 1 - Math.max(0, log[i][o + 1] - floor) / 0.03),
          v = Math.hypot(log[i][o] - log[i - 1][o], log[i][o + 2] - log[i - 1][o + 2]) * 60 * near;
        if (near > 0) {
          sl.push(v);
          if (v > 0.7) bad[Math.floor(log[i][0] * 5) / 5] = Math.max(bad[Math.floor(log[i][0] * 5) / 5] ?? 0, +v.toFixed(1));
        }
      }
      for (const j of [0, 1, 4, 5, 6, 7]) {
        const o = 13 + j * 3;
        let e = 0;
        for (let k = 0; k < 3; k++) e += (log[i][o + k] - 2 * log[i - 1][o + k] + log[i - 2][o + k]) ** 2;
        e = Math.sqrt(e) * 3600;
        if (i > 30 && e > pop) {
          pop = e;
          popT = log[i][0];
        }
      }
    }
    sl.sort((x, y) => x - y);
    const far = Math.max(...log.map((l) => Math.hypot(l[8], l[9]))),
      tw = Math.max(...log.map((l) => Math.abs(l[10]))),
      used = {};
    for (const l of log) {
      const n = parts.find((x) => l[4] >= x.from && l[4] < x.to)?.name;
      used[n] = (used[n] ?? 0) + 1;
    }
    console.log(
      q.padEnd(8),
      'slide mean',
      (sl.reduce((a, x) => a + x, 0) / sl.length).toFixed(3),
      'p95',
      sl[Math.floor(sl.length * 0.95)].toFixed(3),
      'm/s | jumps',
      log.at(-1)[7],
      'in',
      secs,
      's | body off by',
      far.toFixed(2),
      'm',
      (tw / D).toFixed(0),
      'deg | jerk',
      pop.toFixed(0),
      'at',
      popT.toFixed(2),
      '| cost',
      (log.reduce((a, l) => a + l[6], 0) / log.length).toFixed(1),
      Object.entries(used)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([k, v]) => k + ' ' + Math.round((v / log.length) * 100) + '%')
        .join(' '),
    );
    if (more.includes('--bad')) console.log('  slides at', JSON.stringify(bad));
    fs.writeFileSync(`${out}/${q}.json`, JSON.stringify(log.map((l) => l.slice(0, 13).map((x) => +x.toFixed(3)))));
  }
} finally {
  await b.close();
  await srv.close();
}
