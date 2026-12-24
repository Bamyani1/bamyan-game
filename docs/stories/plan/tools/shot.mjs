// node tools/shot.mjs <file-or-url> <out.png> [width] [height] [--full] [--hash=#a] [--wait=ms]
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const a = process.argv.slice(2), flags = a.filter((x) => x.startsWith('--')), pos = a.filter((x) => !x.startsWith('--'));
const [src, out, w = '1280', h = '800'] = pos;
if (!src || !out) { console.error('usage: node tools/shot.mjs <file-or-url> <out.png> [width] [height] [--full] [--hash=#a] [--wait=ms]'); process.exit(1); }
const hash = (flags.find((f) => f.startsWith('--hash=')) || '').slice(7), wait = +((flags.find((f) => f.startsWith('--wait=')) || '--wait=600').slice(7));
const url = (/^https?:|^file:/.test(src) ? src : 'file://' + path.resolve(src)) + hash;
const b = await chromium.launch();
try {
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(wait);
  await p.screenshot({ path: out, fullPage: flags.includes('--full') });
  console.log('saved', out, errs.length ? 'ERRORS: ' + errs.slice(0, 5).join(' | ') : 'no page errors');
} finally { await b.close(); }
