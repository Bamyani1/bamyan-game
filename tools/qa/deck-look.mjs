// Whole screens as a player sees them, on and under every road above a road, then the map: node tools/qa/deck-look.mjs out [city] [hour] [x,z of a plain street to compare with] [decks=1,2] [x,y,z,x,y,z a view from there to there]. For a free Mac: npm run cloud -- --mac <branch> "deck-look.mjs out kabul 10"
import { launch } from './browser.mjs';
const [, , out, city = 'kabul', hour = '10', ...more] = process.argv, plain = more.find((q) => !q.includes('=') && q.split(',').length === 2), views = more.filter((q) => q.split(',').length === 6), some = more.find((q) => q.startsWith('decks='))?.slice(6).split(',').map(Number), b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), bad = new Set(); p.on('pageerror', (e) => bad.add(e.message)); p.on('console', (m) => m.type() === 'error' && bad.add(m.text().slice(0, 200)));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=${city}&mission=free&fulltraffic&t=${hour}`); await p.waitForFunction('window.__ready', null, { timeout: 280000 });
  const where = () => p.evaluate(() => { const g = __game, P = g.player, q = P.position; return JSON.stringify({ at: [q.x, q.y, q.z].map((v) => +v.toFixed(2)), over: +(q.y - g.world.floorAt(q.x, q.z, q.y + 0.5)).toFixed(3), state: P.state, ground: P.ground, view: P.camera?.mode ?? '' }); });
  if (plain) { await p.evaluate(([x, z]) => __game.player.teleport(x, z, 0), plain.split(',').map(Number)); await p.waitForTimeout(40000); await p.screenshot({ path: `${out}/plain.png` }); console.log('plain', await where()); }
  const n = await p.evaluate(() => __game.world.decks?.list.length ?? 0);
  let first = true;
  for (let i = 0; i < n; i++) {
    if (some && !some.includes(i)) continue;
    const foot = await p.evaluate((i) => { const d = __game.world.decks.list[i]; return d.k !== 'foot' ? 0 : d.steps || Math.hypot(d.p.at(-5) - d.p[0], d.p.at(-4) - d.p[1]) < 6 ? 2 : 1; }, i); if (foot > 1) continue; /* stairs and landings show with their span */
    for (const up of [true, false]) {
      await p.evaluate(([i, up, foot]) => { const g = __game, D = g.world.decks, d = D.list[i], s = Math.floor(d.open[0] + 1), o = s * 5, dx = d.p[o + 5] - d.p[o], dz = d.p[o + 6] - d.p[o + 1], l = Math.hypot(dx, dz), u = foot ? (up ? 0 : 26) : up ? d.half - 1 : d.half + 9, back = foot ? (up ? 0 : -l * (d.open[1] / 2 - s)) : up ? 0 : 14, x = d.p[o] - (dz / l) * u - (dx / l) * back, z = d.p[o + 1] + (dx / l) * u - (dz / l) * back, yaw = up ? Math.atan2(dx, dz) : foot ? Math.atan2(dz, -dx) : Math.atan2(dx + dz * 0.55, dz - dx * 0.55); g.player.teleport(x, z, yaw, up ? d.p[o + 2] + 0.4 : undefined); g.player.camera.yaw = yaw; }, [i, up, foot]);
      await p.waitForTimeout(first ? 60000 : 12000); first = false; await p.screenshot({ path: `${out}/deck_${i}_${up ? 'on' : 'under'}.png` });
      console.log(i, up ? 'on' : 'under', await where());
    }
    await p.evaluate(() => { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: 'KeyM', key: 'm', bubbles: true })); }); await p.waitForTimeout(3000); await p.screenshot({ path: `${out}/deck_${i}_map.png` });
    await p.evaluate(() => { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: 'KeyM', key: 'm', bubbles: true })); }); await p.waitForTimeout(800);
  }
  for (const [i, v] of views.entries()) {
    await p.evaluate((v) => { const g = __game, r = g.engine.render.bind(g.engine); g.player.teleport(v[3], v[5], 0); if (!window.__view) g.engine.render = (...a) => { const c = g.camera, w = window.__view; c.position.set(w[0], w[1], w[2]); c.lookAt(w[3], w[4], w[5]); c.updateMatrixWorld(true); return r(...a); }; window.__view = v; }, v.split(',').map(Number)); await p.waitForTimeout(i ? 15000 : 60000); await p.screenshot({ path: `${out}/view_${i}.png` }); console.log('view', i, v);
  }
  for (const k of bad) console.log('ERROR', k);
} finally { await b.close(); }
