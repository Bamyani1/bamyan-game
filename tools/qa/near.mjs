// What the bar on the card says when he loses in Salsal (game/near.ts): at every checkpoint he plays 12 s and then 45 s without moving, loses, and the bar must agree with what is left.
// Usage: BLIND=1 DARK=1 FAST=4 node tools/qa/near.mjs s02_latif [steps, comma]     on GitHub: npm run cloud -- <branch> near:s02_latif
//        npm run cloud -- --mac <branch> "near.mjs s02_latif fight --pics out"   the whole screen: a first try, a worse one, the best so far. There the numbers are set by hand
import { launch } from './browser.mjs';
const [, , id, some] = process.argv, dir = process.argv[process.argv.indexOf('--pics') + 1], pics = process.argv.includes('--pics');
const b = await launch(), p = await b.newPage({ viewport: pics ? { width: 1600, height: 900 } : { width: 800, height: 500 } }), errs = [], bad = [];
await p.routeWebSocket(/.*/, () => {}); p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errs.push(`${m.text().slice(0, 300)} ${m.location().url}`)); p.on('pageerror', (e) => errs.push(String(e.stack).slice(0, 300)));
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&mission=${id}&step=0`, { timeout: 60000 }); await p.waitForFunction('window.__ready', null, { timeout: 300000 });
const steps = await p.evaluate(async (id) => (await import('/src/game/sangar/index.ts')).SANGAR.find((m) => m.id === id).steps.map((s, i) => [i, s.id, !i || !!s.back]).filter((s) => s[2]), id); // only checkpoints: play never begins anywhere else
/** In the page. `secs`: how long he plays before each loss; `left`: shares of the whole that are still to do, by hand. */
const lose = async ([id, i, tries]) => {
  const g = __game, M = g.missions, F = document.querySelector('.b-fade'), B = document.querySelector('.b-banner'), frame = () => (window.__pass ? __pass(50) : new Promise((r) => requestAnimationFrame(r))), out = [];
  const plays = async (old) => { const w = performance.now(); while (M.run && (M.run === old || M.run.over || M.run.dark || +F.style.opacity > 0) && performance.now() - w < 90000) await frame(); return !!M.run && M.run !== old && !M.run.over; };
  const first = M.run; M.start(id, i); if (!(await plays(first))) return ['did not begin'];
  for (const secs of tries) {
    const R = M.run, s0 = g.time, w = performance.now(); while (g.time - s0 < secs && performance.now() - w < 60000 && !R.over && M.run === R) await frame(); if (M.run !== R) return [...out, 'the mission is over'];
    const q = R.nearness.part, l = q?.left(), wrong = !!q && !(Number.isFinite(l) && Number.isFinite(q.all) && l >= -1), raw = q ? `${q.id}: ${(+l).toFixed(1)} of ${(+q.all).toFixed(1)}` : 'nothing counted'; if (!R.over) g.player.damage(9999);
    let bar = null; const w1 = performance.now(); while (performance.now() - w1 < 30000 && M.run === R) { if (!B.hidden) bar ??= document.querySelector('.b-banner .near')?.innerText.replace(/\s+/g, ' ') ?? null; await frame(); }
    out.push(`${wrong ? 'WRONG ' : ''}${raw} -> ${bar ?? 'no bar'}`); if (!(await plays(R))) return [...out, M.run ? 'did not begin again' : 'the mission is over']; while (!B.hidden) await frame();
  }
  return out;
};
if (pics) {
  const [i] = steps.find((s) => s[1] === some); await p.evaluate(([id, i]) => { window.__was = __game.missions.run; __game.missions.start(id, i); }, [id, i]);
  for (const [name, k] of [['first', 0.55], ['worse', 0.8], ['best', 0.12]]) {
    await p.waitForFunction(() => { const r = __game.missions.run; return r !== window.__was && !r.over && !r.dark && r.nearness.part && +document.querySelector('.b-fade').style.opacity === 0 && document.querySelector('.b-banner').hidden; }, null, { timeout: 200000 }); await p.waitForTimeout(2500);
    await p.evaluate((k) => { const r = (window.__was = __game.missions.run), q = r.nearness.part, l = Math.max(1, Math.round(q.all * k)); q.left = () => l; __game.player.damage(9999); }, k); await p.waitForSelector('.b-banner .near', { timeout: 60000 }); await p.waitForTimeout(650); await p.evaluate(() => (__game.paused = true)); await p.screenshot({ path: `${dir}/near_${name}.png` });
    console.log(name, await p.evaluate(() => document.querySelector('.b-banner').innerText.replace(/\s+/g, ' '))); await p.evaluate(() => (__game.paused = false));
  }
} else for (const [i, name] of steps) if (!some || some.startsWith('--') || some.split(',').includes(name)) {
  const r = await p.evaluate(lose, [id, i, [12, 45]]).catch((e) => ['WRONG ' + String(e).slice(0, 200)]), ok = !errs.length && !r.some((l) => /WRONG|did not/.test(l)); if (!ok) bad.push(name);
  console.log(ok ? 'PASS' : 'FAIL', id, name, '\n     ' + [...r, ...errs.splice(0)].join('\n     '));
}
console.log(bad.length || errs.length ? 'FAILED: ' + [...bad, ...errs].join(', ') : 'ALL PASS'); await b.close();
