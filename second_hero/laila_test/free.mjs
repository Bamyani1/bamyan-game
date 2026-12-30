// node second_hero/laila_test/free.mjs <out dir> <port> <jan|roya> [old]: title, free play, the page that asks whom one plays, then a picture of the street. `old`: a saved game from before Laila
import { launch } from '../../tools/qa/browser.mjs'; import { createServer } from 'vite'; import fs from 'fs';
const [, , out, port, who, old] = process.argv; fs.mkdirSync(out, { recursive: true }); const t0 = Date.now(), say = (...a) => console.log(Math.round((Date.now() - t0) / 1000) + ' s', ...a);
const s = await createServer({ cacheDir: `/tmp/w/vite${port}`, server: { port: +port, hmr: false, watch: null, fs: { strict: false } }, logLevel: 'error' }); await s.listen(); const b = await launch();
try {
  const c = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage(); p.on('pageerror', (e) => say('PAGEERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404|WebSocket/.test(m.text())) say(m.text().slice(0, 600)); });
  const KEY = fs.readFileSync('src/game/missions.ts', 'utf8').match(/KEY = '([^']+)'/)?.[1]; say('save under', KEY); if (old) await p.addInitScript((k) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ v: 1, done: [], money: 340, sherds: [2], fares: 1 })); }, KEY);
  await p.goto(`http://localhost:${port}/`); await p.waitForFunction('window.__ready', null, { timeout: 200000 }); say('ready'); const G = () => p.evaluate(() => { const g = window.__game ?? window.g ?? window.__g; return g ? Object.keys(g).slice(0, 40).join() : Object.keys(window).filter((k) => k.startsWith('__')).join(); }); say(await G());
  await p.click('[data-id=free]', { timeout: 60000 }); await p.waitForSelector('[data-id=lead-roya]', { timeout: 60000 }); say('page, in front', await p.evaluate(() => document.activeElement?.dataset.id)); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/pick_${who}.png` });
  await p.click(`[data-id=lead-${who}]`); await p.waitForTimeout(45000); await p.screenshot({ path: `${out}/street_${who}.png` }); say('saved', await p.evaluate((k) => localStorage.getItem(k), KEY));
} finally { await b.close(); await s.close(); } process.exit(0);
