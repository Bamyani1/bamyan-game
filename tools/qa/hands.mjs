// How a hand closes, from close by, without the game: node tools/qa/hands.mjs <outdir> [--model jan] [--grips 0.1,0.35,0.6,0.8,1] [--rods 0,0.04,0.025,0.018,0] [--thumb 1.06,-0.34,-0.07,0.15,0.42: see THUMB in rig.ts]
import fs from 'fs'; import path from 'path'; import { createServer } from 'vite'; import { launch } from './browser.mjs';
const [, , out = 'work/hands', ...more] = process.argv, opt = (n, d) => { const i = more.indexOf('--' + n); return i < 0 ? d : more[i + 1]; }, ROOT = path.resolve(import.meta.dirname, '../..'), S = 330; fs.mkdirSync(out, { recursive: true });
const grips = opt('grips', '0.1,0.35,0.6,0.8,1').split(',').map(Number), rods = opt('rods', '0,0.022,0.014,0.012,0').split(',').map(Number), FROM = [[-1, 0.25, 0.35], [-0.35, 0.3, 1], [0.1, 1, 0.25], [1, 0.4, 0.5]];
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5690 + Math.floor(Math.random() * 90), hmr: false } }); await srv.listen(); const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 640, height: 480 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 300)));
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/bends.html`); await p.waitForFunction('document.title === "ready"', null, { timeout: 90000 });
  for (const model of opt('model', 'jan').split(',')) {
    await p.evaluate((m) => __load(m, false), model); const T = opt('thumb'); if (T) await p.evaluate((t) => Object.assign(THUMB, [t, t]), T.split(',').map(Number));
    const pics = []; for (const f of FROM) for (const [i, g] of grips.entries()) pics.push(await p.evaluate(([g, r, f, s]) => __hand(g, r, f, s, s), [g, rods[i] ?? 0, f, S]));
    const d = await p.evaluate(async ([pics, n, S]) => { const c = document.createElement('canvas'); c.width = S * n; c.height = S * (pics.length / n); const x = c.getContext('2d'); for (const [i, s] of pics.entries()) { const m = new Image(); m.src = s; await m.decode(); x.drawImage(m, (i % n) * S, Math.floor(i / n) * S); } return c.toDataURL('image/jpeg', 0.9); }, [pics, grips.length, S]);
    fs.writeFileSync(`${out}/${model}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
  }
} finally { await b.close(); await srv.close(); } process.exit(0);
