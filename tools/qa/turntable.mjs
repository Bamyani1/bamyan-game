// Guns turning on nothing, for the website: node tools/qa/turntable.mjs <outdir> <name,name> [--n 72] [--size 1600x760] [--url http://localhost:5199]
import fs from 'fs';
import { launch } from './browser.mjs';
const av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av.splice(av.indexOf(k), 2)[1] : d),
  N = +opt('--n', 72),
  [w, h] = opt('--size', '1600x760').split('x').map(Number),
  url = opt('--url', 'http://localhost:5199'),
  [out, names] = av,
  b = await launch(),
  p = await b.newPage({ viewport: { width: w, height: h } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto(`${url}/tools/qa/turntable.html`);
await p.waitForFunction('document.title === "ready"', null, { timeout: 200000 });
console.log((await p.evaluate(() => __names())).join(' '));
for (const n of names.split(',')) {
  const [name, wide = 1.5] = n.split(':');
  console.log(name, await p.evaluate((a) => __set(...a), [name, +wide, w, h]));
  fs.mkdirSync(`${out}/${name}`, { recursive: true });
  for (let i = 0; i < N; i++) fs.writeFileSync(`${out}/${name}/${String(i).padStart(3, '0')}.png`, Buffer.from((await p.evaluate((a) => __pic(a), Math.PI / 2 + (i / N) * Math.PI * 2)).split(',')[1], 'base64'));
}
await b.close();
process.exit(0);
