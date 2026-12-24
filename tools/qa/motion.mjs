// The small things that move, in the real world on a clock of our own (see herds.mjs): cloth, smoke, steam, leaves, kites, insects, dust.
// Usage: node tools/qa/motion.mjs <outdir> [scene,scene] (needs the dev server on port 5199). Each scene writes a whole screen and a strip of moments.
import { launch } from './browser.mjs'; import { mkdirSync, writeFileSync } from 'fs';
const [, , out = 'refs/qa-motion', want] = process.argv; mkdirSync(out, { recursive: true });
const b = await launch(); let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.message); }); p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|404/.test(m.text())) { bad++; console.log('ERROR', m.text().slice(0, 600)); } }); await p.routeWebSocket(/.*/, () => {});
  await p.addInitScript(() => {
    let now = 1000, q = [], id = 0; const real = performance.now.bind(performance); window.__own = false; performance.now = () => (window.__own ? now : real()); const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => { if (!window.__own) return raf((t) => (window.__own ? q.push(f) : f(t))); q.push(f); return ++id; };
    /** Moves the game on by `s` seconds at 30 frames a second; only the last frame is drawn. The clock of the shaders runs on. */
    window.__step = (s, draw = true) => { const e = __game.engine, r = (window.__render ??= e.render.bind(e)), n = Math.max(1, Math.round(s * 30)); for (let i = 0; i < n; i++) { window.__track?.(); const last = draw && i === n - 1; e.render = last ? r : (dt) => { e.uniforms.gTime.value += dt; }; now += 1000 / 30; const l = q; q = []; for (const f of l) f(now); } };
    window.__take = () => { now = real(); window.__own = true; };
    /** Camera at the end of an arm around a point. */
    window.__at = (x, z, a, r, h, look = 1, dy = 0) => { const w = __game.world, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; __cam.splice(0, 6, X, Math.max(h, w.heightAt(x, z) - w.heightAt(X, Z) + h * 0.7), Z, x, look, z); void dy; };
  });
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=${process.env.T ?? 14}&quality=${process.env.Q ?? 'medium'}&life=0&crowd=0.4&cam=300,1.6,300,300,1.4,296`); await p.waitForFunction('window.__ready', null, { timeout: 280000 }); await p.evaluate(() => __take()); await p.waitForTimeout(1500);
  const ev = (f, a) => p.evaluate(f, a), shot = (n) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90, timeout: 120000 }).then(() => console.log('wrote', n));
  const strip = async (name, n, every, w = 640, h = 360, cols = 3) => { const d = await ev(({ n, every, w, h, cols }) => { const c = document.createElement('canvas'); c.width = w * cols; c.height = h * Math.ceil(n / cols); const x = c.getContext('2d'), s = __game.engine.canvas; for (let i = 0; i < n; i++) { __step(every); x.drawImage(s, (i % cols) * w, Math.floor(i / cols) * h, w, h); } return c.toDataURL('image/jpeg', 0.88); }, { n, every, w, h, cols }); writeFileSync(`${out}/${name}.jpg`, Buffer.from(d.split(',')[1], 'base64')); console.log('wrote', name); };
  /** Puts the player and the camera somewhere and lets the world settle. */
  const go = async (x, z, a, r, h, look = 1) => { await ev(([x, z, a, r, h, look]) => { __game.player.teleport(x + Math.sin(a) * (r + 6), z + Math.cos(a) * (r + 6), a + 3.14); __at(x, z, a, r, h, look); }, [x, z, a, r, h, look]); await ev(() => __step(1, false)); await p.waitForTimeout(3000); await ev(() => __step(0.6, false)); };
  const sky = (h, o) => ev(([h, o]) => { const s = __game.sky; s.set(h); if (o) s.scene?.(o); for (let i = 0; i < 20; i++) __step(0.5, false); return [s.kind, s.wind, __game.engine.uniforms.gWind.value.toArray()]; }, [h, o]).then((d) => console.log('sky', JSON.stringify(d)));
  const scenes = {
    /** Washing in a yard on a normal and on a windy day. */
    async cloth() { for (const [n, w] of [['calm', 'clear'], ['windy', 'windy']]) { await sky(14, { weather: w }); await go(312, 214, -0.3 + 0.35, 3.4, 1.5, 1.2); await ev(() => __step(0.1)); await shot('cloth_' + n); await strip(`cloth_${n}_strip`, 6, 0.4); } },
    /** Awnings and market shades of the bazaar. */
    async awnings() { await sky(14, { weather: 'windy' }); const l = await ev(() => __game.world.shops.filter((u) => !u.lite && u.x > 200 && u.x < 700).map((u) => ({ x: u.x, z: u.z, ax: u.ax, az: u.az, w: u.w }))); console.log('shops', l.length); for (const [i, u] of [l[4], l[14], l[24], l[34]].entries()) { const x = u.x + (u.ax * u.w) / 2, z = u.z + (u.az * u.w) / 2; const a = Math.atan2(-u.az, u.ax); await go(x - u.az * 1, z + u.ax * 1, a + 0.9, 8, 1.7, 1.9); await ev(() => __step(0.1)); await shot('awnings_' + i); if (i < 2) await strip(`awnings_${i}_strip`, 6, 0.4); } },
  };
  for (const [n, f] of Object.entries(scenes)) if (!want || want.split(',').includes(n)) { const t = Date.now(); console.log('--', n); await f(); console.log(n, ((Date.now() - t) / 1000).toFixed(0), 's'); }
} finally { await b.close(); } process.exit(bad ? 1 : 0);
