// Pictures of Band-e Amir from fixed places, beside which real photographs can be held: node tools/qa/lakes.mjs <outdir> [names,...|all] [--t 11] [--season winter] [--size 1280x720] [--eval "js"]
// Loads the game once, goes to the lakes and draws one still picture from each place. Works without a graphics chip, about half a minute a picture.
import { mkdirSync } from 'fs'; import { launch } from './browser.mjs';
/** eye x, metres over the ground, z; then the point looked at, the hour if the view needs its own */
export const VIEWS = {
  rim: [690, 3, 19190, 420, 10, 17900], dam: [330, 1.7, 18850, 460, 6, 18900], damfar: [250, 30, 19060, 640, 0, 18830], foot: [400, 1.7, 18760, 480, 4, 18800], shrine: [905, 5, 18815, 850, 5, 18724], shore: [874, 1.7, 18737, 790, 1, 18744],
  haibat: [940, 2.5, 19010, 700, -10, 18600], road: [1500, 2.2, 18960, 900, 0, 18900], down: [860, 2.2, 19150, 500, -10, 18950], village: [60, 2.2, 18760, 420, 6, 18740], small: [1930, 40, 17900, 2100, 0, 17300], panir: [2010, 1.7, 17640, 2200, 1, 17420],
  zulfiqar: [2010, 30, 16900, 3300, 0, 16600], arms: [6000, 60, 19000, 5700, 0, 17600], plateau: [2900, 2.2, 18300, 700, 20, 17400], mesa: [500, 2, 18760, -300, 200, 16500], night: [620, 1.7, 18690, 900, 260, 19700, 22], nightwide: [2300, 40, 17000, 3300, 500, 18800, 22] };
if (process.argv[1].endsWith('lakes.mjs')) {
  const av = process.argv, opt = (k) => { const i = av.indexOf(k); return i > 0 ? av[i + 1] : null; }, out = av[2], names = !av[3] || av[3].startsWith('--') || av[3] === 'all' ? Object.keys(VIEWS) : av[3].split(','), [w, h] = (opt('--size') ?? '1280x720').split('x').map(Number), b = await launch(); mkdirSync(out, { recursive: true });
  try {
    const p = await b.newPage({ viewport: { width: w, height: h } }), seen = new Set(); p.setDefaultTimeout(600000); p.on('pageerror', (e) => seen.add('PAGEERROR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') seen.add(m.text().slice(0, 900)); });
    await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&off=audio,missions,npcs,vehicles&t=11&cam=0,2,0,10,2,0${opt('--query') ?? ''}`); await p.waitForFunction('window.__ready'); console.log('ready');
    await p.evaluate(async (s) => { const g = __game; g.sky.frozen = true; g.ui.toast = () => {}; document.head.append(Object.assign(document.createElement('style'), { textContent: '#ui, .b-hud { visibility: hidden !important }' })); if (s) g.sky.force = s; g.sky.setWeather('clear', 0); await __amir.load(); g.player.teleport(690, 19190, 0); await new Promise((f) => { const k = setInterval(() => g.world.atLakes && (clearInterval(k), f()), 100); }); }, opt('--season'));
    await p.evaluate(() => { const e = __game.engine, r = e.render.bind(e); e.dynamic = false; window.__drawn = 0; e.render = (dt) => { r(dt); window.__drawn++; }; });
    const frames = async (n) => { const a = await p.evaluate(() => window.__drawn); await p.waitForFunction((k) => window.__drawn >= k, a + n, { polling: 100 }); };
    if (opt('--eval')) console.log('eval', await p.evaluate(opt('--eval')));
    for (const n of names) { const v = VIEWS[n] ?? n.split('/').map(Number), t = +(opt('--t') ?? v[6] ?? 11);
      await p.evaluate(([v, t]) => { const w = __game.world, up = (x, z) => Math.max(0, (w.lakeLevel?.(x, z) ?? -1e9) - w.heightAt(x, z)); __game.sky.set(t, true); { const l = Math.hypot(v[3] - v[0], v[5] - v[2]); __game.player.teleport(v[0] - ((v[3] - v[0]) / l) * 12, v[2] - ((v[5] - v[2]) / l) * 12, 0); } /* the hero stands behind the camera: the place he is at is the one that is shown */ __cam.splice(0, 6, v[0], v[1] + up(v[0], v[2]), v[2], v[3], v[4] + up(v[3], v[5]), v[5]); }, [v, t]);
      await frames(3); await p.waitForTimeout(1500); await p.waitForFunction(() => !window.__valley?.busy, null, { polling: 300 }); await p.waitForTimeout(2500); await p.waitForFunction(() => !window.__valley?.busy, null, { polling: 300 }); await frames(+(opt('--frames') ?? 6));
      await p.screenshot({ path: `${out}/${n.replace(/\//g, '_')}.jpg`, quality: 88, type: 'jpeg', timeout: 200000 }); console.log(n, JSON.stringify(await p.evaluate(() => { const i = __game.engine.renderer.info.render; return [i.calls, i.triangles, __game.engine.scale, __game.camera.position.toArray().map(Math.round)]; }))); }
    for (const s of seen) console.log(s);
  } finally { await b.close(); }
}
