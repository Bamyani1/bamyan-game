// Pictures of Kabul for the brand and the reel's title card: the hero from behind on a street or a hilltop, and free views, tall and wide, without the HUD.
// node tools/qa/brand.mjs <outdir> [only: part of a name]   Needs a server (URL_BASE, default http://localhost:5199). Made for GitHub's Macs: npm run cloud -- --mac <branch> "brand.mjs out"
import { launch } from './browser.mjs'; import fs from 'fs';
const [, , dir = 'out', only] = process.argv, TALL = [1440, 2560], WIDE = [2560, 1440]; fs.mkdirSync(dir, { recursive: true });
/** Behind the hero: metres back, to his right, above his feet; where the lens points: metres ahead, above his feet, to his right; angle of view. */
const NEAR = { back: 4.6, side: 0.5, h: 1.35, ahead: 60, up: 9, fov: 50 }, LONG = { back: 10, side: 0.9, h: 1.5, ahead: 200, up: 22, fov: 30 }, LOW = { back: 3, side: -0.6, h: 0.6, ahead: 30, up: 9, fov: 55 }, HIGH = { back: 6.5, side: 1.2, h: 2.6, ahead: 300, up: -25, fov: 42 }, HILL = [2720, 704], TOWN = [4300, 1000];
const hero = (n, hours, at, to, cams, more = {}) => hours.map((t) => ({ n: `${n}_${String(t).replace('.', '')}`, t, at, to, cams, ...more }));
const free = (n, hours, c, size) => hours.map((t) => ({ n: `${n}_${String(t).replace('.', '')}`, t, c, size }));
const ring = (n, hours, [x, z], far, h, up) => [0, 1, 2, 3].flatMap((k) => { const a = k * Math.PI / 2 + 0.6; return free(`${n}${k}`, hours, [x + Math.sin(a) * far, h, z + Math.cos(a) * far, x, up, z]); });
const VIEWS = [
  ...hero('maiwand_west', [17.6, 18.5, 19.2], [4260, 1146], [3600, 1215], { near: NEAR, long: LONG, low: LOW, hill: { ...LONG, to: [...HILL, 40] } }),
  ...hero('maiwand_end', [17.8, 18.8], [3700, 1203], [3450, 1223], { near: NEAR, low: LOW, hill: { ...LONG, fov: 34, to: [...HILL, 30] } }),
  ...hero('maiwand_east', [6.4, 10], [4100, 1152], [4554, 1101], { near: NEAR, long: LONG, low: LOW }),
  ...hero('hilltop', [6.5, 18.4, 19.3, 21], HILL, TOWN, { near: { ...NEAR, up: 2 }, long: { ...LONG, up: -30, ahead: 600 }, low: { ...LOW, up: 4 }, high: HIGH }, { walk: 0 }),
  ...ring('masts', [18.6, 20.5], HILL, 70, 22, 18),
  ...free('town_from_hill', [19.4, 21], [2760, 12, 720, 4300, 0, 1000]),
  ...free('houses', [8, 17.8], [2990, 6, 1300, 2800, 60, 900]), ...free('houses_b', [17.8], [3080, 10, 1180, 2820, 40, 860]),
  ...free('maiwand_above', [10, 17.6, 19], [4150, 14, 1150, 4554, 4, 1101]),
  ...free('roundabout', [17.8, 19.2], [4500, 18, 1140, 4554, 6, 1101]),
  ...free('kote_sangi', [17.8, 19.2], [-1330, 22, 1290, -1272, 3, 1238]),
  ...hero('wide_hilltop', [18.4, 19.3], HILL, TOWN, { near: { ...NEAR, up: 2, side: 2.2 }, high: { ...HIGH, side: 3 } }, { walk: 0, size: WIDE }),
  ...hero('wide_maiwand', [18.5], [4260, 1146], [3600, 1215], { near: { ...NEAR, side: 1.6 }, long: { ...LONG, side: 2.4 } }, { size: WIDE }),
  ...free('wide_maiwand_above', [17.6], [4150, 14, 1150, 4554, 4, 1101], WIDE), ...free('wide_masts', [18.6], [2720 + 60, 20, 704 + 50, 2720, 16, 704], WIDE), ...free('wide_town', [19.4], [2760, 12, 720, 4300, 0, 1000], WIDE),
].filter((v) => !only || v.n.includes(only));
const b = await launch(); try {
  const p = await b.newPage({ viewport: { width: TALL[0], height: TALL[1] } }), seen = new Set(); p.on('pageerror', (e) => seen.add('PAGEERROR ' + e.message));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=kabul&quality=${process.env.QUALITY ?? 'ultra'}&t=${VIEWS[0].t}`); await p.waitForFunction('window.__ready', null, { timeout: 400000 }); await p.addStyleTag({ content: 'vite-error-overlay,#ui{display:none!important}' });
  await p.evaluate(() => { const g = window.__game, e = g.engine, r = e.render.bind(e), c = g.camera; e.dynamic = false; g.sky.setWeather?.('clear', 0);
    e.render = (dt) => { const v = window.__view, P = g.player.position, W = g.world; if (v) { let pos, aim; if (v.c) { const [x, y, z, tx, ty, tz] = v.c; pos = [x, W.heightAt(x, z) + y, z]; aim = [tx, W.heightAt(tx, tz) + ty, tz]; } else { const f = [Math.sin(v.yaw), Math.cos(v.yaw)], s = [-f[1], f[0]], k = v.cam; pos = [P.x - f[0] * k.back + s[0] * k.side, P.y + k.h, P.z - f[1] * k.back + s[1] * k.side]; pos[1] = Math.max(pos[1], W.heightAt(pos[0], pos[2]) + 0.4); aim = k.to ? [k.to[0], W.heightAt(k.to[0], k.to[1]) + k.to[2], k.to[1]] : [P.x + f[0] * k.ahead, P.y + k.up, P.z + f[1] * k.ahead]; } c.position.set(...pos); c.lookAt(...aim); const fov = v.cam?.fov ?? 50; if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); } } r(dt); }; });
  const calm = () => p.waitForFunction(() => !window.__valley?.busy, null, { timeout: 90000, polling: 300 }).catch(() => console.log('tiles still loading')), shot = async (n) => { const ok = await p.screenshot({ path: `${dir}/${n}.jpg`, type: 'jpeg', quality: 93, timeout: 60000 }).then(() => true, () => false); console.log(n, ok ? 'ok' : 'SCREENSHOT TIMED OUT'); };
  let size = TALL; for (const v of VIEWS) { try { const s = v.size ?? TALL; if (s !== size) { size = s; await p.setViewportSize({ width: s[0], height: s[1] }); await p.waitForTimeout(1500); }
    if (v.c) { await p.evaluate(([t, c]) => { const g = window.__game, l = Math.hypot(c[3] - c[0], c[5] - c[2]) || 1; g.input.sim('KeyW', false); g.player.teleport(c[0] - ((c[3] - c[0]) / l) * 8, c[2] - ((c[5] - c[2]) / l) * 8); g.sky.set(t); g.sky.frozen = true; window.__view = { c }; }, [v.t, v.c]); await p.waitForTimeout(5000); await calm(); await p.waitForTimeout(1500); await shot(v.n); continue; }
    const first = Object.values(v.cams)[0]; await p.evaluate(([t, at, to, cam]) => { const g = window.__game, P = g.player, yaw = Math.atan2(to[0] - at[0], to[1] - at[1]); g.input.sim('KeyW', false); /* a car standing on the spot would hold him */ for (const c of [...(g.vehicles?.list ?? [])]) if (c !== P.vehicle && Math.hypot(c.position.x - at[0], c.position.z - at[1]) < 6) c.remove?.(); P.teleport(at[0], at[1], yaw); P.camera.yaw = yaw; g.sky.set(t); g.sky.frozen = true; window.__view = { yaw, cam }; }, [v.t, v.at, v.to, first]);
    await p.waitForTimeout(9000); await calm(); const walk = v.walk ?? 2.2; if (walk) { await p.evaluate(() => window.__game.input.sim('KeyW', true)); await p.waitForTimeout(walk * 1000); }
    for (const [k, cam] of Object.entries(v.cams)) { await p.evaluate((cam) => (window.__view.cam = cam), cam); await p.waitForTimeout(700); await shot(`${v.n}_${k}`); }
    await p.evaluate(() => window.__game.input.sim('KeyW', false)); } catch (e) { console.log(v.n, 'FAILED', String(e).slice(0, 300)); } }
  for (const s of [...seen].slice(0, 12)) console.log(s);
} finally { await b.close(); }
