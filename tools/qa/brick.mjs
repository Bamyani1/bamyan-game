// Pictures of a brick sight without the game: SIGHT=arg node tools/qa/brick.mjs <outdir> name '{"at":[x,y,z],"to":[x,y,z],"fov":50,"w":1280,"h":720,"lod":0,"sun":[200,45]}' [name json ...]
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out, ...l] = process.argv;
fs.mkdirSync(out, { recursive: true });
const srv = await createServer({
  root: path.resolve(import.meta.dirname, '../..'),
  logLevel: 'error',
  server: { port: 5490 + Math.floor(Math.random() * 90), hmr: false },
});
await srv.listen();
const b = await launch();
try {
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  p.on('console', (m) => {
    if (!m.text().includes('GPU stall')) console.log(m.text().slice(0, 1500));
  });
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/brick.html?sight=${process.env.SIGHT ?? 'arg'}&night=${process.env.NIGHT ?? 0}`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 90000 });
  for (let i = 0; i < l.length; i += 2) {
    const d = await p.evaluate((o) => __pic(o), { w: 1280, h: 720, fov: 50, ...JSON.parse(l[i + 1]) });
    fs.writeFileSync(`${out}/${l[i]}.png`, Buffer.from(d.split(',')[1], 'base64'));
    console.log('wrote', l[i]);
  }
} finally {
  await b.close();
  await srv.close();
}
