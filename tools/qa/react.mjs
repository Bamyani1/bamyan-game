// Pushed, bumped into, out of step, on a plain ground: [MOVES=ajian] node tools/qa/react.mjs <outdir> [case,...] [--model roya] [--from deg]
// Prints how far feet that stand slide, and the hardest jerk of head, hands and hips.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/react', want = '', ...more] = process.argv,
  opt = (n, d) => (more.includes('--' + n) ? more[more.indexOf('--' + n) + 1] : d),
  ROOT = path.resolve(import.meta.dirname, '../..');
fs.mkdirSync(out, { recursive: true });
const CASES = {
  ahead: { v: 2.2, to: 0 }, right: { v: 2.2, to: 90 }, back: { v: 2.2, to: 180 }, left: { v: 2.2, to: 270 },
  aslant: { v: 3, to: 215 }, far: { v: 4.2, to: 180 }, hard: { v: 3.6, to: 75 }, sway: { v: 1, to: 90, kind: 'bump' }, soft: { v: 1.3, to: 150 },
  man: { v: 2.6, to: 180, die: 5.5 }, man2: { v: 2.6, to: 100, die: 5.5 }, away: { v: 2.4, to: 180, walk: 0.5 },
  land: { v: 0, to: 0, run: 3.4, trip: 'land' }, bump: { v: 0, to: 0, run: 5.6, trip: 'bump' }, slope: { v: 0, to: 0, run: 6.4, trip: 'bump' }, fists: { v: 2.2, to: 180, fists: true }, fists2: { v: 2.2, to: 90, fists: true }, fists3: { v: 2.2, to: 270, fists: true }, knee: { v: 0, to: 0, knee: 6.5, secs: 11 }, runpush: { v: 2.2, to: 60, run: 4 },
};
const srv = await createServer({ root: ROOT, logLevel: 'error', cacheDir: path.join(ROOT, 'node_modules/.vite-react'), server: { port: 5480 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 300, height: 300 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  p.on('console', (m) => (m.type() === 'error' || /answered/.test(m.text())) && console.log('  ', m.text().slice(0, 300)));
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/react.html${process.env.MOVES ? `?moves=${process.env.MOVES}&ajparts=${process.env.PARTS ?? 'react,trip'}` : ''}`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 90000 });
  await p.evaluate((m) => __load(m), opt('model', 'roya'));
  for (const n of want ? want.split(',') : Object.keys(CASES)) {
    const q = CASES[n], N = 20, shots = Array.from({ length: N }, (_, i) => +opt('start', -0.05) + i * +opt('every', 0.08)), all = [];
    let log;
    for (const from of (opt('from') ?? '60,180').split(',')) {
      const a = await p.evaluate(([q, s, v]) => __react(q, s, v), [q, shots, { w: 190, h: 250, from: (from * Math.PI) / 180 }]);
      log = a.log;
      all.push(...a.pics);
    }
    const d = await p.evaluate(async ([pics, labels]) => {
      const im = await Promise.all(pics.map(async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; })), w = im[0].width, h = im[0].height, c = document.createElement('canvas');
      c.width = w * 10; c.height = h * Math.ceil(im.length / 10);
      const x = c.getContext('2d'); x.font = '15px sans-serif';
      im.forEach((i, k) => { x.drawImage(i, (k % 10) * w, Math.floor(k / 10) * h); x.fillText(labels[k % labels.length], (k % 10) * w + 5, Math.floor(k / 10) * h + 17); });
      return c.toDataURL('image/jpeg', 0.88);
    }, [all, shots.map((s) => s.toFixed(2))]);
    fs.writeFileSync(`${out}/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    /* a toe within 2.5 cm of where toes rest: how fast it goes, and how far in all */ const rest = [0, 1].map((f) => log.map((l) => l[3 + f * 3 + 1]).sort((x, y) => x - y)[log.length >> 2]);
    let most = 0, when = 0, way = 0, jerk = [0, 0, 0, 0], jt = [0, 0, 0, 0];
    for (let i = 32; i < log.length; i++) {
      for (const f of [0, 1]) {
        const o = 3 + f * 3, k = Math.max(0, 1 - Math.max(0, Math.min(log[i][o + 1], log[i - 1][o + 1]) - rest[f]) / 0.025), s = Math.hypot(log[i][o] - log[i - 1][o], log[i][o + 2] - log[i - 1][o + 2]) * k;
        way += s;
        if (more.includes('--bad') && s > 0.004) console.log('   ', log[i][0].toFixed(2), 'LR'[f], (s * 60).toFixed(2), 'm/s', ((log[i][o + 1] - rest[f]) * 100).toFixed(1), 'cm up');
        if (s * 60 > most) (most = s * 60), (when = log[i][0]);
      }
      [2, 3, 4, 5].forEach((j, k) => { const o = 3 + j * 3; let e = 0; for (let c = 0; c < 3; c++) e += (log[i][o + c] - 2 * log[i - 1][o + c] + log[i - 2][o + c]) ** 2; e = Math.sqrt(e) * 3600; if (e > jerk[k]) (jerk[k] = e), (jt[k] = log[i][0]); });
    }
    console.log(n.padEnd(8), `slide most ${most.toFixed(2)} m/s at ${when.toFixed(2)}, in all ${(way * 100).toFixed(0)} cm | jerk hands ${jerk[0].toFixed(0)}@${jt[0].toFixed(2)} ${jerk[1].toFixed(0)}@${jt[1].toFixed(2)} head ${jerk[2].toFixed(0)}@${jt[2].toFixed(2)} hips ${jerk[3].toFixed(0)}@${jt[3].toFixed(2)} m/s2`);
  }
} finally {
  await b.close();
  await srv.close();
}
