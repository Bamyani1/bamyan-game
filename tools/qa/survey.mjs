// Whole-screen pictures as the player sees them, of many places of a city in one loading: node tools/qa/survey.mjs <outdir> "name,x,z,tx,tz[,hour[,weather]];..." [--city kabul] [--wait 40] [--car] [--fov 0,-6]   he is put down at x, z and looks at tx, tz; --car: behind the wheel; --beside: a parked Corolla next to him, to judge sizes; --fov: one picture for each, degrees added to the view.
import fs from 'fs'; import { launch } from './browser.mjs';
const [out = 'out', spots = ''] = process.argv.slice(2), opt = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, city = opt('--city', 'kabul'), wait = +opt('--wait', 40), car = process.argv.includes('--car'), beside = process.argv.includes('--beside'), fovs = opt('--fov', '0').split(',').map(Number); fs.mkdirSync(out, { recursive: true }); const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), bad = new Map(), note = (m) => bad.set(m, (bad.get(m) ?? 0) + 1); p.on('pageerror', (e) => note('PAGEERROR ' + e.message)); p.on('console', (m) => m.type() === 'error' && note(m.text().slice(0, 300)));
  const L = spots.split(';').map((s) => { const [n, x, z, tx, tz, t = 10, w = ''] = s.split(','); return { n, x: +x, z: +z, tx: +tx, tz: +tz, t: +t, w }; });
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=${city}&t=${L[0].t}`); await p.waitForFunction('window.__ready', null, { timeout: 300000 });
  for (const s of L) {
    await p.evaluate(({ x, z, tx, tz, t, w, car, beside }) => { const g = __game; if (g.__sv) g.vehicles.exit(); g.sky.set(t); g.sky.setWeather(w || null, 0); const yaw = Math.atan2(tx - x, tz - z); g.player.teleport(x, z, yaw); if (car) g.vehicles.enter((g.__sv = g.vehicles.spawn('corolla', { x, z, yaw, id: 'survey_' + x, color: 0xd9d6cc }))); if (beside) g.vehicles.spawn('corolla', { x: x + Math.sin(yaw) * 4 + Math.cos(yaw) * 2.6, z: z + Math.cos(yaw) * 4 - Math.sin(yaw) * 2.6, yaw: yaw + 1.2, id: 'beside_' + x, color: 0xd9d6cc }); }, { ...s, car, beside });
    await p.waitForTimeout(wait * 1000);
    const r = await p.evaluate(({ x, z }) => { const g = __game, q = g.player.position ?? g.player.pos ?? g.player.p, i = g.engine.renderer.info.render; return { at: q && [q.x, q.y, q.z].map((v) => +v.toFixed(1)), off: q && +Math.hypot(q.x - x, q.z - z).toFixed(1), floor: +g.world.heightAt(x, z).toFixed(1), tris: i.triangles, calls: i.calls }; }, s);
    for (const f of fovs) { await p.evaluate((f) => (__game.settings.fov = f), f); if (fovs.length > 1) await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${s.n}${fovs.length > 1 ? `_${f}` : ''}.jpg`, type: 'jpeg', quality: 86 }); } console.log(s.n, JSON.stringify(r));
  }
  for (const [k, n] of bad) console.log('ERROR', n, k);
} finally { await b.close(); }
