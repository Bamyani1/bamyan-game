// The evening of the shops that come with a tile (src/world/valley/evening.ts): finds the shop nearest to a spot of a tile city, stands before it and looks at 6, at noon, at dusk and at 21:48.
//   BLIND=1 node tools/qa/evening.mjs <city> "x,y,z,tx,ty,tz" [folder for the four pictures, default /tmp]     with npm run dev running
// Ends with 1 if no front is down early, one is down at noon or one is up at night; with 2 if the houses there have no shops.
import { launch } from './browser.mjs';
const [, , city, cam, dir = '/tmp'] = process.argv; if (!city || !cam) { console.error('evening: node tools/qa/evening.mjs <city> "x,y,z,tx,ty,tz" [folder]'); process.exit(2); }
const U = `${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=${city}&t=6&cam=`, b = await launch(); let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('pageerror', (e) => { bad++; console.log('PAGEERROR ' + e.message); });
  const load = async (c) => { await p.goto(U + c); await p.waitForFunction('window.__ready', null, { timeout: 400000 }); let n = 0; for (let i = 0; i < 40 && !n; i++) { n = await p.evaluate('window.__game.world.live.count.shops ?? 0'); if (!n) await p.waitForTimeout(5000); } return n; };
  if (!(await load(cam))) { console.log('no shops in the tiles round this spot'); process.exit(2); } await p.waitForTimeout(20000);
  const u = await p.evaluate(() => { const g = window.__game, c = g.camera.position; let b = null, bd = 1e9; for (const L of g.world.live.all('shops')) for (const u of L) { const d = Math.hypot(u.x - c.x, u.z - c.z); if (d < bd && !/bakery|tea|hotel/.test(u.trade)) { bd = d; b = u; } } return b; });
  const at = (x, z) => [u.x + u.ax * x - u.az * z, u.z + u.az * x + u.ax * z], [cx, cz] = at(u.w / 2 + 5, 10), [tx, tz] = at(u.w / 2, 0); console.log(`shop: ${u.trade} at ${Math.round(u.x)}, ${Math.round(u.z)}`);
  await load(`${cx.toFixed(1)},1.7,${cz.toFixed(1)},${tx.toFixed(1)},1.5,${tz.toFixed(1)}`);
  const see = async (hour, name, wait) => { await p.evaluate(`window.__game.sky.time = ${hour}`); await p.waitForTimeout(wait); const e = await p.evaluate('window.__valley.village.evening.count'); console.log(`${name}: ${e.down} of ${e.fronts} fronts down, ${e.rows} tiles`); await p.evaluate('window.__look?.()'); await p.screenshot({ path: `${dir}/evening_${name}.png` }); return e; };
  const a = await see(6, 'early', 60000), n = await see(12, 'noon', 15000); await see(19.4, 'dusk', 15000); const l = await see(21.8, 'night', 15000);
  if (!a.down || n.down || l.down < l.fronts) { bad++; console.log('WRONG: the fronts do not follow the clock'); } else console.log('OK');
} catch (e) { bad++; console.log('FAILED ' + e.message); } finally { await b.close(); } process.exit(bad ? 1 : 0);
