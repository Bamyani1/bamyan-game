// Whole-screen pictures as the player sees them, of many places of a city in one loading: node tools/qa/survey.mjs <outdir> "name,x,z,tx,tz[,hour[,weather]];..." [--city kabul] [--wait 40]   he is put down at x, z and looks at tx, tz.
import fs from 'fs'; import { launch } from './browser.mjs';
const [out = 'out', spots = ''] = process.argv.slice(2), opt = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, city = opt('--city', 'kabul'), wait = +opt('--wait', 40); fs.mkdirSync(out, { recursive: true }); const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), bad = new Map(), note = (m) => bad.set(m, (bad.get(m) ?? 0) + 1); p.on('pageerror', (e) => note('PAGEERROR ' + e.message)); p.on('console', (m) => m.type() === 'error' && note(m.text().slice(0, 300)));
  const L = spots.split(';').map((s) => { const [n, x, z, tx, tz, t = 10, w = ''] = s.split(','); return { n, x: +x, z: +z, tx: +tx, tz: +tz, t: +t, w }; });
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=${city}&t=${L[0].t}`); await p.waitForFunction('window.__ready', null, { timeout: 300000 });
  for (const s of L) {
    await p.evaluate(({ x, z, tx, tz, t, w }) => { const g = __game; g.sky.set(t); if (w) (g.weather?.set ?? g.air?.set ?? (() => console.error('no weather')))(w); g.player.teleport(x, z, Math.atan2(tx - x, tz - z)); }, s);
    await p.waitForTimeout(wait * 1000);
    const r = await p.evaluate(({ x, z }) => { const g = __game, q = g.player.position ?? g.player.pos ?? g.player.p, i = g.engine.renderer.info.render; return { at: q && [q.x, q.y, q.z].map((v) => +v.toFixed(1)), off: q && +Math.hypot(q.x - x, q.z - z).toFixed(1), floor: +g.world.heightAt(x, z).toFixed(1), tris: i.triangles, calls: i.calls }; }, s);
    await p.screenshot({ path: `${out}/${s.n}.jpg`, type: 'jpeg', quality: 86 }); console.log(s.n, JSON.stringify(r));
  }
  for (const [k, n] of bad) console.log('ERROR', n, k);
} finally { await b.close(); }
