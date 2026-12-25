// Several whole-screen pictures from one load: node tools/qa/views.mjs outdir "qa&city=mazar&t=15" name=x,y,z,tx,ty,tz[,fov] ...   (y: metres over the ground)
import fs from 'fs'; import { launch } from './browser.mjs';
const [, , out, query, ...l] = process.argv; fs.mkdirSync(out, { recursive: true }); const V = l.map((s) => { const [n, c] = s.split('='); return { n, c: c.split(',').map(Number) }; }), b = await launch();
try {
  const p = await b.newPage({ viewport: { width: +(process.env.W ?? 1600), height: +(process.env.H ?? 900) } }), seen = new Set(); p.on('console', (m) => { const t = m.text(); if (m.type() === 'error' && !seen.has(t)) { seen.add(t); console.log('ERROR', t.slice(0, 600)); } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  const t0 = Date.now(); await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?${query}&cam=${V[0].c.slice(0, 6)}`); await p.waitForFunction('window.__ready', null, { timeout: 280000 }); console.log('ready', Math.round((Date.now() - t0) / 1000), 's');
  for (const { n, c } of V) { await p.evaluate(async (c) => { const g = window.__game; for (let i = 0; i < 6; i++) window.__cam[i] = c[i]; g.camera.fov = c[6] ?? 50; g.camera.updateProjectionMatrix(); let k = 0; await new Promise((r) => { const s = () => (++k > 14 ? r() : requestAnimationFrame(s)); s(); }); }, c); await p.screenshot({ path: `${out}/${n}.png` }); console.log('wrote', n, await p.evaluate('__game.engine.renderer.info.render.triangles'), 'triangles', Math.round((Date.now() - t0) / 1000), 's'); }
} finally { await b.close(); }
