// node second_hero/laila_test/run.mjs <out dir> <port> : SHOTS=[[name, move seconds, move options, angle, distance, eye height, looks at, wide, high, fov]...]
import { launch } from '../../tools/qa/browser.mjs'; import { createServer } from 'vite'; import fs from 'fs';
const [, , out, port = '5641'] = process.argv; fs.mkdirSync(out, { recursive: true }); const shots = JSON.parse(process.env.SHOTS ?? '[["stand",0.5,{},0.4,2.9,1.2,0.9,900,1300]]');
const s = await createServer({ cacheDir: `/tmp/w/vite${port}`, server: { port: +port, hmr: false, watch: null, fs: { strict: false } }, logLevel: 'error' }); await s.listen(); const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 900, height: 900 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404|WebSocket/.test(m.text())) console.log(m.text().slice(0, 1500)); });
  await p.goto(`http://localhost:${port}/second_hero/laila_test/index.html?who=${process.env.WHO ?? 'laila'}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
  for (const [n, sec, o, ...a] of shots) { if (sec) await p.evaluate(([s, o]) => { __go(s, o); }, [sec, o]); fs.writeFileSync(`${out}/${n}.jpg`, Buffer.from((await p.evaluate((a) => __pic(...a), a)).split(',')[1], 'base64')); }
} finally { await b.close(); await s.close(); } process.exit(0);
