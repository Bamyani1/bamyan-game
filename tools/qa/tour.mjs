// Pictures of the things to do in free play, each before it starts and while it runs, with what stands on the screen. npm run cloud -- --mac <branch> "tour.mjs out bakery,kite,race [seconds each]"
import { mkdirSync, appendFileSync } from 'fs';
import { launch } from './browser.mjs';
const [, , dir = 'out', names = 'bakery', secs = '16'] = process.argv, base = process.env.URL_BASE ?? 'http://localhost:5199';
mkdirSync(dir, { recursive: true });
const b = await launch(), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), nap = (s) => p.waitForTimeout(s * 1000),
  log = (...a) => { console.log(...a); appendFileSync(`${dir}/tour.txt`, a.join(' ') + '\n'); };
p.on('pageerror', (e) => log('PAGEERROR', e.message.slice(0, 200)));
await p.routeWebSocket(/.*/, () => {});
await p.goto(`${base}/`, { timeout: 200000 });
await p.waitForFunction('window.__ready', null, { timeout: 600000, polling: 500 });
await p.click('[data-id=free]'); await p.click('[data-id=lead-jan]'); await nap(14);
const see = () => p.evaluate(() => { const t = (s) => [...document.querySelectorAll(s)].filter((q) => !q.hidden && q.offsetParent !== null && +getComputedStyle(q).opacity > 0.05).map((q) => q.innerText.replace(/\s*\n\s*/g, ' / ')).filter(Boolean).join(' | '), g = __game, L = g.missions.free.life; return JSON.stringify({ cur: L.cur?.info.id, money: L.save.money, goal: t('.b-obj'), sub: t('.b-sub'), panel: t('.b-panel').slice(0, 200), toast: t('.b-toast, .b-card, .b-banner'), prompt: String(g.interact.current?.label ?? ''), fps: Math.round(g.engine.fps ?? 0) }); });
const pic = async (n) => { await p.screenshot({ path: `${dir}/${n}.jpg`, type: 'jpeg', quality: 78 }); log(n, await see()); };
for (const id of names.split(',')) try {
  const ok = await p.evaluate((id) => {
    const g = __game, L = g.missions.free.life, a = L.acts.find((q) => q.info.id === id); if (!a) return 'no such act';
    if (g.player.vehicle) g.vehicles.exit(); L.stop(); const h = a.info.hours, s = a.stand; g.sky.set(h ? (h[0] + h[1]) / 2 : 11);
    const back = 2.2; g.player.teleport(s.x - Math.sin(s.yaw) * back, s.z - Math.cos(s.yaw) * back, s.yaw); g.player.camera.yaw = s.yaw; return `${Math.round(s.x)},${Math.round(s.z)} why: ${a.why()?.[0] ?? 'open'} absent: ${a.absent}`;
  }, id);
  log('==', id, ok); if (ok === 'no such act') continue;
  await p.waitForFunction((id) => !!__game.missions.free.life.acts.find((q) => q.info.id === id).root, id, { timeout: 25000 }).catch(() => log(id, 'NOT BUILT'));
  await nap(7); await pic(`${id}_0`); await p.keyboard.press('KeyE'); await nap(2.5);
  if (!(await p.evaluate(() => !!__game.missions.free.life.cur))) { log(id, 'E did nothing, started by hand'); await p.evaluate((id) => { const L = __game.missions.free.life; L.start(L.acts.find((q) => q.info.id === id)); }, id); await nap(2.5); }
  for (let i = 1; i <= 3; i++) { await pic(`${id}_${i}`); await p.keyboard.press(i === 1 ? 'KeyE' : 'Space'); await nap(+secs / 3); }
  await p.evaluate(() => __game.missions.free.life.stop()); await nap(1.5);
} catch (e) { log('FAIL', id, e.message.slice(0, 200)); }
await b.close();
