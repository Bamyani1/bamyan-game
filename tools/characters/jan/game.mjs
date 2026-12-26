// Pictures of the exported Jan beside today's, with the drawing programs and moves of the game but without its world. Usage: node tools/characters/jan/game.mjs <out dir> [port]
// SHOTS=stand,face,moves,hair,look,far chooses.
import { launch } from '../../qa/browser.mjs'; import { createServer } from 'vite'; import fs from 'fs';
const [, , out, port = '5251'] = process.argv, want = (process.env.SHOTS ?? 'stand,face,moves,far').split(','); fs.mkdirSync(out, { recursive: true });
const s = await createServer({ server: { port: +port, hmr: false, watch: null }, logLevel: 'error' }); await s.listen(); const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 1200 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/WebSocket|404|GPU stall/.test(m.text())) console.log(m.type(), m.text().slice(0, 900)); });
  await p.goto(`http://localhost:${port}/tools/qa/cast.html`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
  const see = async (n, ...a) => { const u = await p.evaluate((a) => __see(...a), a); fs.writeFileSync(`${out}/${n}.jpg`, Buffer.from(u.split(',')[1], 'base64')); console.log('wrote', n); }, line = (l, gap) => p.evaluate(([l, gap]) => __line(l, gap), [l, gap]);
  if (want.includes('stand')) { await line(['hero', 'jan'], 1.1); await see('stand_front', 0, 0, 4.4, 1.3, 1400, 1400, 0.88); await see('stand_back', 0, 2.6, 4.4, 1.3, 1400, 1400, 0.88); await see('stand_side', 0, 0.9, 4.4, 1.3, 1400, 1400, 0.88); }
  if (want.includes('face')) { await line(['hero', 'jan'], 3); for (const [n, x] of [['now', -1.5], ['new', 1.5]]) { await see(`face_${n}`, x, 0.12, 1.0, 1.63, 1100, 1100, 1.6); await see(`face34_${n}`, x, 0.8, 1.0, 1.63, 1100, 1100, 1.6); } }
  if (want.includes('hair')) { await line(['jan'], 3); for (const [n, a] of [['side', 1.5], ['back', 3.1], ['other', -0.7]]) await see(`head_${n}`, 0, a, 1.2, 1.68, 1000, 1000, 1.6); }
  if (want.includes('look')) {
    await line(['jan'], 3); await p.evaluate(() => __scarf(true)); for (const [n, a] of [['front', 0], ['34', 0.75], ['side', 1.4]]) await see(`up_${n}`, 0, a, 1.2, 1.62, 1000, 1000, 1.56); await p.evaluate(() => __scarf(false));
    for (const [n, how] of [['shut', { asleep: true }], ['open', { asleep: false }], ['smile', { smile: 1 }], ['talk', { smile: 0, talk: 1 }]]) { await p.evaluate((how) => { const o = __rigs()[0]; Object.assign(o, how); for (let i = 0; i < 40; i++) { o.update(1 / 60); o.root.updateMatrixWorld(true); } }, how); await see(`mien_${n}`, 0, 0.1, 0.7, 1.64, 900, 900, 1.62); }
  }
  if (want.includes('moves')) for (const [n, clip] of [['walk', 'walk'], ['run', 'run'], ['crouch', 'crouch_walk'], ['drive', 'drive'], ['talk', 'talk_a'], ['sit', 'sit_ground']]) { await line([{ m: 'hero', clip, yaw: 0.6 }, { m: 'jan', clip, yaw: 0.6 }], 1.3); await see(`move_${n}`, 0, 0, 4.6, 1.3, 1500, 1200, 0.8); }
  if (want.includes('far')) { await line(['hero', 'jan'], 1.1); await see('far_near', 0, 0, 14, 1.6, 900, 700, 0.9); await p.evaluate(() => __rigs().forEach((r) => r.setLod(1))).catch(() => console.log('no rigs')); await see('far_light', 0, 0, 14, 1.6, 900, 700, 0.9); await see('far_close', 0, 0.3, 4.4, 1.3, 1400, 1400, 0.88); }
} finally { await b.close(); await s.close(); }
process.exit(0);
