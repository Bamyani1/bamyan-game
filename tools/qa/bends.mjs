// Single joints bent as far as a human can, from close by, without the game: node tools/qa/bends.mjs <outdir> [elbow,knee,... | all] [--model hero] [--size 460x460] [--cols 5] [--mesh: the net of the skin]
import fs from 'fs'; import path from 'path'; import { createServer } from 'vite'; import { launch } from './browser.mjs';
const [, , out = 'work/bends', want = 'all', ...more] = process.argv, opt = (n, d) => { const i = more.indexOf('--' + n); return i < 0 ? d : more[i + 1]; }, ROOT = path.resolve(import.meta.dirname, '../..'), [W, H] = opt('size', '460x460').split('x').map(Number), COLS = +opt('cols', 5); fs.mkdirSync(out, { recursive: true });
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5590 + Math.floor(Math.random() * 90), hmr: false } }); await srv.listen(); const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 640, height: 480 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 300)));
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/bends.html`); await p.waitForFunction('document.title === "ready"', null, { timeout: 90000 });
  for (const model of opt('model', 'hero').split(',')) {
    console.log(model, JSON.stringify(await p.evaluate(([m, o]) => __load(m, o), [model, more.includes('--plain')]))); const names = want === 'all' ? await p.evaluate(() => window.poses) : want.split(','), pics = [];
    for (const n of names) { await p.evaluate(([n, w, h]) => __shot(n, w, h, false), [n, 64, 64]); pics.push(await p.evaluate(([n, w, h, m]) => __shot(n, w, h, m), [n, W, H, more.includes('--mesh')])); }
    const d = await p.evaluate(async ([pics, names, W, H, COLS]) => { const c = document.createElement('canvas'); c.width = W * Math.min(COLS, pics.length); c.height = H * Math.ceil(pics.length / COLS); const x = c.getContext('2d'); x.font = '16px sans-serif'; for (const [i, u] of pics.entries()) { const im = new Image(); im.src = u; await im.decode(); x.drawImage(im, (i % COLS) * W, Math.floor(i / COLS) * H); x.fillStyle = '#fff'; x.fillText(names[i], (i % COLS) * W + 8, Math.floor(i / COLS) * H + 20); } return c.toDataURL('image/jpeg', 0.9); }, [pics, names, W, H, COLS]);
    fs.writeFileSync(`${out}/${model}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
  }
} finally { await b.close(); await srv.close(); } process.exit(0);
