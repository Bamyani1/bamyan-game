// Whole pictures of free play as a player finds it: the start, the bazaar, a ride, a chase, the book, the map, evening, the lakes, the range, and Sangar's free play beside it.
// npm run cloud -- --mac <branch> "free.mjs out [names]"   (needs a graphics chip)
import { mkdirSync } from 'fs';
import { launch } from './browser.mjs';
const [, , dir = 'out', ...only] = process.argv, base = process.env.URL_BASE ?? 'http://localhost:5199';
mkdirSync(dir, { recursive: true });
const b = await launch(), errs = new Set();
const open = async (q) => {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.on('pageerror', (e) => errs.add(e.message.slice(0, 200)));
  await p.goto(`${base}/?${q}`);
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  return p;
};
const at = (p, x, z, yaw, hour) =>
  p.evaluate(([x, z, yaw, hour]) => { const g = window.__game; if (g.player.vehicle) g.vehicles.exit(); g.sky.set(hour); g.player.teleport(x, z, yaw); g.player.camera.yaw = yaw; }, [x, z, yaw, hour]);
const STOPS = {
  start: [(p) => p.evaluate(() => window.__game.missions.explore()), 3],
  quiet: [async () => {}, 14],
  bazaar: [(p) => at(p, 300, -238, 1.57, 10), 9],
  ride: [async (p) => { await at(p, 420, -238, 1.57, 15); await p.evaluate(() => { const g = window.__game, v = g.vehicles.list.find((q) => q.kind === 'corolla') ?? g.vehicles.list[0]; g.vehicles.enter(v); g.input.sim('KeyW', true); }); }, 7],
  chase: [(p) => p.evaluate(() => { window.__game.vehicles.wanted = 2; }), 12],
  book: [async (p) => { await p.evaluate(() => { const g = window.__game; g.input.sim('KeyW', false); g.vehicles.clearHeat(); g.vehicles.exit(); }); await p.waitForTimeout(2500); await p.keyboard.press('KeyJ'); }, 3],
  map: [async (p) => { await p.keyboard.press('Escape'); await p.waitForTimeout(800); await p.keyboard.press('KeyM'); }, 3],
  evening: [async (p) => { await p.keyboard.press('Escape'); await p.waitForTimeout(800); await at(p, 300, 300, 3, 18.2); }, 9],
  range: [(p) => p.evaluate(() => window.__game.missions.range()), 14],
  sangar: [(p) => p.evaluate(() => window.__game.missions.exploreTale()), 12],
};
const p = await open('qa');
for (const [name, [go, secs]] of Object.entries(STOPS)) {
  if (only.length && !only.includes(name)) continue;
  try { await go(p); await p.waitForTimeout(secs * 1000); await p.screenshot({ path: `${dir}/${name}.png` }); console.log(name, await p.evaluate(() => { const g = window.__game, a = window.__audio; return JSON.stringify({ music: a.music.want, plays: a.music.deck?.file, danger: a.action.now, hour: +g.sky.time.toFixed(1), people: g.npcs.list.length }); })); } catch (e) { console.log('FAIL', name, e.message.slice(0, 200)); }
}
console.log(errs.size ? 'FAIL ' + [...errs].join(' | ') : 'no page errors'); await b.close();
