// Bodies that fall, without the game: node tools/qa/fall.mjs <outdir> [row,row] [--seeds 3] [--no-pics]
// One line of pictures for each case, and its numbers: seconds until he lies still, how deep he lies in the ground, hardest jolt, how far a joint went beyond its reach, cost.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/fall', want = 'flat', ...more] = process.argv;
fs.mkdirSync(out, { recursive: true });
const ROOT = path.resolve(import.meta.dirname, '../..'),
  opt = (n, d) => {
    const i = more.indexOf('--' + n);
    return i < 0 ? d : (more[i + 1] ?? true);
  },
  pics = !more.includes('--no-pics'),
  P = Math.PI;
const ROWS = {
  flat: [
    { on: 'flat', dir: P },
    { on: 'flat', dir: 0, zone: 'chest' },
    { on: 'flat', dir: P, zone: 'head' },
    { on: 'flat', dir: P, zone: 'belly' },
    { on: 'flat', dir: P / 2, zone: 'arm' },
    { on: 'flat', dir: P, zone: 'leg' },
    { on: 'flat', dir: P, power: 3.5 },
  ],
  run: [
    { on: 'flat', speed: 4.2, dir: P, zone: 'leg', dead: false },
    { on: 'flat', speed: 4.2, dir: P, zone: 'chest' },
    { on: 'flat', speed: 4.2, dir: 0, zone: 'chest' },
    { on: 'flat', speed: 4.2, dir: P / 2, zone: 'head' },
    { on: 'flat', speed: 1.5, dir: P, zone: 'belly' },
    { on: 'flat', clip: 'crouch', dir: P },
  ],
  slopes: [
    { on: 'slope', dir: 0, yaw: P },
    { on: 'slope', dir: P },
    { on: 'steep', dir: 0 },
    { on: 'steep', dir: P / 2, yaw: P / 2 },
    { on: 'bumps', dir: 0 },
  ],
  stairs: [
    { on: 'stairs', dir: 0, z: -0.35 },
    { on: 'stairs', dir: 0, yaw: P, z: -0.35 },
    { on: 'stairs', dir: P, z: 1.05 },
    { on: 'stairs', speed: 3.6, dir: P / 2, z: -0.9, zone: 'leg', dead: false },
    { on: 'ledge', dir: 0, z: 0.2 },
  ],
  up: [
    { on: 'flat', dir: P, dead: false, rise: 1.4 },
    { on: 'flat', dir: 0, dead: false, rise: 1.4 },
    { on: 'flat', speed: 4.2, dir: P, zone: 'leg', dead: false, rise: 1.4 },
    { on: 'flat', dir: P / 2, dead: false, zone: 'arm', rise: 1.4 },
    { on: 'slope', dir: 0, dead: false, rise: 1.4 },
    { on: 'slope', dir: P, dead: false, rise: 1.4 },
    { on: 'stairs', dir: P, z: 1.05, dead: false, rise: 1.4 },
    { on: 'wall', dir: 0, yaw: P, z: 0.3, dead: false, rise: 1.4, from: 2.2 },
    { on: 'wall', dir: 0, z: 0.3, dead: false, rise: 1.4, from: 2.2 },
    { on: 'wall', dir: 0, speed: 4, z: -0.9, zone: 'leg', dead: false, rise: 1.4, from: 2.2 },
  ],
  behind: [
    { on: 'flat', slack: true, lower: 1, power: 0 },
    { on: 'slope', slack: true, lower: 1, power: 0 },
    { on: 'stairs', slack: true, lower: 1, power: 0, z: 1.05 },
    { on: 'flat', slack: true, lower: 1, power: 0, model: 'police' },
  ],
  hurt: [
    { on: 'flat', dir: P, hurt: true },
    { on: 'flat', dir: P, zone: 'head', hurt: true },
    { on: 'flat', dir: P, zone: 'belly', hurt: true },
    { on: 'flat', dir: P, zone: 'arm', hurt: true },
    { on: 'flat', dir: P / 2, zone: 'arm', bone: 'L_Forearm', hurt: true },
    { on: 'flat', dir: P, zone: 'leg', hurt: true },
    { on: 'flat', speed: 4.2, dir: P, zone: 'arm', hurt: true },
    { on: 'flat', clip: 'crouch', dir: P, hurt: true },
  ],
  walls: [
    { on: 'wall', dir: 0, yaw: P, z: 0.3, from: 2.2 },
    { on: 'wall', dir: 0, z: 0.3, from: 2.2 },
    { on: 'wall', dir: P / 2, z: 0.35, from: 2.2 },
    { on: 'wall', dir: 0, speed: 4, z: -0.9, zone: 'leg', from: 2.2 },
    { on: 'box', dir: 0, z: 0 },
    { on: 'box', dir: 0, yaw: P, z: 0.1, zone: 'belly' },
  ],
};
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5490 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message, e.stack?.slice(0, 500)));
  p.on('console', (m) => {
    if (m.type() === 'error' && !/404/.test(m.text())) console.log(m.text().slice(0, 600));
  });
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/fall.html`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 90000 });
  await p.evaluate(() => __ready());
  const TIMES = { up: [0.6, 1.4, 1.8, 2.2, 2.6, 3, 3.4, 3.8, 4.3, 5], hurt: [0, 0.05, 0.1, 0.15, 0.22, 0.3, 0.42, 0.55, 0.75, 1.1] },
    view = { w: 230, h: 230, from: +opt('from', 1.1), dist: +opt('dist', 5.2), up: 1.5 };
  for (const row of want.split(',')) {
    const shots = TIMES[row] ?? [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1.0, 1.3, 1.8, 3.2];
    const all = [];
    for (const [i, k] of ROWS[row].entries())
      for (let s = 0; s < +opt('seeds', 1); s++) {
        const o = await p.evaluate(
          ([k, sh, v, s]) => __fall(k, sh, v, s),
          [{ model: opt('model', 'looter_a#50'), ...k }, pics ? shots : [9], { ...view, from: k.from ?? view.from }, i * 10 + s + +opt('seed', 1)],
        );
        all.push(...o.pics);
        while (pics && all.length % shots.length) all.push(all.at(-1));
        const { pics: _, ...n } = o;
        console.log(row, i, JSON.stringify(k), JSON.stringify(n));
      }
    if (pics) {
      const d = await p.evaluate(
        async ({ all, cols }) => {
          const im = await Promise.all(
              all.map(async (s) => {
                const i = new Image();
                i.src = s;
                await i.decode();
                return i;
              }),
            ),
            w = im[0].width,
            h = im[0].height,
            c = document.createElement('canvas');
          c.width = w * cols;
          c.height = h * Math.ceil(im.length / cols);
          const x = c.getContext('2d');
          im.forEach((i, n) => x.drawImage(i, (n % cols) * w, Math.floor(n / cols) * h));
          return c.toDataURL('image/jpeg', 0.88);
        },
        { all, cols: shots.length },
      );
      fs.writeFileSync(`${out}/${row}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    }
  }
} finally {
  await b.close();
  await srv.close();
}
