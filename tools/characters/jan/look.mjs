// Pictures of today's Jan and the new one in the light of the game. Usage: node tools/characters/jan/look.mjs <folder with the new one> <out dir> [port]
// The folder holds <pose>.json, <pose>.bin and tex/. Starts its own small server.
import { launch } from '../../qa/browser.mjs'; import { createServer } from 'vite'; import fs from 'fs';
const [, , from, out, port = '5231'] = process.argv; fs.mkdirSync(out, { recursive: true });
const s = await createServer({ server: { port: +port, hmr: false, watch: null }, logLevel: 'error' }); await s.listen(); const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 1200 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|404/.test(m.text())) console.log('ERROR', m.text().slice(0, 300)); });
  await p.route('**/newjan/**', (r) => { const f = from + new URL(r.request().url()).pathname.replace(/^\/newjan/, ''); return fs.existsSync(f) && !f.includes('..') ? r.fulfill({ path: f }) : r.abort(); });
  await p.goto(`http://localhost:${port}/tools/characters/jan/look.html`); await p.waitForFunction(() => document.title === 'look ready', null, { timeout: 60000 });
  const save = (n, u) => { fs.writeFileSync(`${out}/${n}.jpg`, Buffer.from(u.split(',')[1], 'base64')); console.log('wrote', n); }, see = async (n, ...a) => save(n, await p.evaluate((a) => __see(...a), a));
  const shots = (process.env.SHOTS ?? 'front,back,side,face').split(','), turn = { front: 0, back: 2.55, side: 1.35, rear: Math.PI };
  await p.evaluate(() => __line(['hero'])); await p.evaluate(() => __jan('stand', 3));
  for (const [who, x] of [['now', 0], ['new', 3]]) for (const n of shots) if (n === 'head') { if (who === 'new') for (const [q, yaw, far, up, w, h, mid] of [['front', 0, 1.15, 1.63, 1100, 1100, 1.62], ['34', 0.65, 1.15, 1.63, 1100, 1100, 1.62], ['34r', -0.6, 1.15, 1.63, 1100, 1100, 1.62], ['side', 1.4, 1.15, 1.63, 1100, 1100, 1.62], ['back', Math.PI, 1.15, 1.63, 1100, 1100, 1.62], ['close', 0.12, 0.62, 1.66, 1100, 1100, 1.645], ['eyes', 0, 0.36, 1.66, 1200, 700, 1.655], ['above', 2.5, 1.1, 2.1, 1100, 1100, 1.64], ['through', -2.2, 0.8, 1.63, 1100, 1100, 1.63]]) await see(`head_${q}`, x, yaw, far, up, w, h, mid); } else if (n === 'face') { await see(`${who}_face`, x, 0.0, 1.15, 1.63, 900, 1000, 1.61); await see(`${who}_face90`, x, 1.4, 1.15, 1.63, 900, 1000, 1.61), await see(`${who}_close`, x, 0.12, 0.62, 1.66, 1100, 1100, 1.645), await see(`${who}_face34`, x, 0.65, 1.15, 1.63, 900, 1000, 1.61); } else await see(`${who}_${n}`, x, turn[n], 4.3, 1.25, 900, 1500, 0.92);
  for (const q of (process.env.POSES ?? '').split(',').filter(Boolean)) { const [n, yaw = 0.6] = q.split(':'); await p.evaluate(([n]) => { __gone(); return __jan(n, 6); }, [n]); await see(`pose_${n}`, 6, +yaw, 4.3, 1.25, 1000, 1300, 0.85); }
} finally { await b.close(); await s.close(); }
process.exit(0);
