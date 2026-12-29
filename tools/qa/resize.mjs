// The world stays on the screen when the size of its picture changes: at a lake (mirror), in the valley at sunrise (sunbeams), and with another window. node tools/qa/resize.mjs [--dist dir] [--quality high] [--pics dir]
// Works in the cloud. A black world shows as a brightness near 0 and as errors of WebGL.
import fs from 'fs'; import path from 'path'; import { build, preview } from 'vite'; import { launch } from './browser.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..'), av = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf(k); return i < 0 ? d : av[i + 1]; }, PICS = opt('--pics');
let dist = opt('--dist'); if (!dist) { dist = path.join(ROOT, 'work/resize/dist'); await build({ root: ROOT, logLevel: 'error', build: { outDir: dist, emptyOutDir: true } }); } if (PICS) fs.mkdirSync(PICS, { recursive: true });
const server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: path.resolve(dist) }, preview: { port: 5347, host: 'localhost' } }), b = await launch(); let bad = 0; const ok = (n, v, d = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, JSON.stringify(d)); };
/* where the eye is and where it looks, heights above the ground there */ const PLACES = [['lake', 12, [800, 8.6, 18752, 870, 29.2, 18775]], ['valley', 6.4, [600, 1.7, 125, 640, 3, 115]]];
/** Draws n pictures from the place and says how bright the last one is, 0..255. */
const look = (n) => { const e = __game.engine, c = (window.__small ??= Object.assign(document.createElement('canvas'), { width: 64, height: 36 }).getContext('2d', { willReadFrequently: true })); for (let i = 0; i < n; i++) { window.__at(); window.__draw(0.016); } c.drawImage(e.renderer.domElement, 0, 0, 64, 36); const d = c.getImageData(0, 0, 64, 36).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return [+(s / d.length / 0.75).toFixed(1), e.rows]; };
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }), gl = []; p.on('pageerror', (e) => ok('no errors', false, e.message)); p.on('console', (m) => /GL_INVALID|incomplete/i.test(m.text()) && gl.push(m.text().slice(0, 160)));
  await p.goto(server.resolvedUrls.local[0] + `?qa&t=12&crowd=0&quality=${opt('--quality', 'high')}&off=nature,heritage,animals,air,tracks,town`); await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await p.evaluate(() => { const g = __game, e = g.engine; e.gate.on = false; e.dynamic = false; window.__draw = e.render.bind(e); e.render = () => {}; });
  for (const [name, t, v] of PLACES) {
    if (name === 'lake') { await p.evaluate(() => void __amir.trip.go(true)); await p.waitForFunction(() => __game.world.atLakes && !__amir.trip.busy, null, { timeout: 200000, polling: 200 }); } else { await p.evaluate(() => void __amir.trip.go(false)); await p.waitForFunction(() => !__game.world.atLakes && !__amir.trip.busy, null, { timeout: 200000, polling: 200 }); }
    await p.evaluate(([t, v]) => { const g = __game; g.sky.set(t); const y = g.world.heightAt(v[0], v[2]); window.__at = () => { g.camera.position.set(v[0], y + v[1], v[2]); g.camera.lookAt(v[3], y + v[4], v[5]); }; }, [t, v]); await p.waitForTimeout(1500);
    const [first, rows] = await p.evaluate(look, 6), same = (r) => r[0] > first * 0.8 && r[0] < first * 1.25, shot = async (n) => PICS && fs.writeFileSync(path.join(PICS, `${name}_${n}.png`), Buffer.from((await p.evaluate(() => { window.__at(); window.__draw(0.016); return __game.engine.renderer.domElement.toDataURL('image/png'); })).split(',')[1], 'base64'));
    ok(`${name}: there is a picture`, first > 25, [first, rows]); await shot('before');
    for (const k of [0.85, 0.6, 1]) { const one = await p.evaluate(`__game.engine.size(${k}); (${look})(1)`), r = await p.evaluate(look, 3); ok(`${name}: ${k * 100} percent`, same(one) && same(r), { first: one, then: r }); await shot(k * 100); }
    await p.setViewportSize({ width: 1100, height: 600 }); await p.waitForTimeout(400); const w = await p.evaluate(look, 3); ok(`${name}: another window`, same(w), w); await p.setViewportSize({ width: 960, height: 540 }); await p.waitForTimeout(400);
    ok(`${name}: no errors of WebGL`, !gl.length, gl.splice(0).slice(0, 2));
  }
} catch (e) { ok('ran to the end', false, e.message.slice(0, 300)); } finally { await b.close(); await server.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
