// Whole-screen pictures of streets of a city in one loading: node tools/qa/streets.mjs <outdir> "x,z x,z@19 x,z^2.2" [--city kabul]   each spot goes to the middle of the nearest street and looks along it, towards the spot's own side; @ hour, ^ metres above the ground. Needs a server (URL_BASE, default http://localhost:5199).
import fs from 'fs'; import { launch } from './browser.mjs';
const [out = 'out', spots = '3574,1212'] = process.argv.slice(2), i = process.argv.indexOf('--city'), city = i > 0 ? process.argv[i + 1] : 'kabul', wait = +(process.env.WAIT ?? 22); fs.mkdirSync(out, { recursive: true }); const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), bad = new Map(); p.on('pageerror', (e) => bad.set('PAGEERROR ' + e.message, 1)); p.on('console', (m) => m.type() === 'error' && bad.set(m.text().slice(0, 300), 1));
  const list = spots.split(/\s+/).map((s) => { const [, x, z, t = 12, y = 2.2] = s.match(/^(-?[\d.]+),(-?[\d.]+)(?:@([\d.]+))?(?:\^([\d.]+))?$/); return { x: +x, z: +z, t: +t, y: +y }; }), f = list[0];
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=${city}&t=${f.t}&cam=${f.x},3,${f.z},${f.x + 9},3,${f.z}`); await p.waitForFunction('window.__ready', null, { timeout: 420000 });
  for (const [n, s] of list.entries()) {
    const at = await p.evaluate(({ x, z, y, t }) => {
      const g = window.__game, c = window.__cam, w = g.world, tiles = window.__valley; g.sky.set(t); void tiles; let d = 1e9, r = null;
      const look = () => { for (const q of w.roads?.list ?? w.j.roads) { const P = q.p; for (let i = 0; i + 5 < P.length; i += 3) { const ax = P[i + 3] - P[i], az = P[i + 4] - P[i + 1], l = Math.hypot(ax, az) || 1, k = Math.max(0, Math.min(1, ((x - P[i]) * ax + (z - P[i + 1]) * az) / l / l)), X = P[i] + ax * k, Z = P[i + 1] + az * k, e = Math.hypot(X - x, Z - z); if (e < d) { d = e; r = [X, Z, ax / l, az / l, q.w ?? 6]; } } } };
      look(); if (!r || d > 60) r = [x, z, 1, 0, 0]; const [X, Z, ax, az] = r, h = w.heightAt(X, Z), side = Math.sign((x - X) * -az + (z - Z) * ax) || 1; [X - az * side * 1.5, y, Z + ax * side * 1.5].forEach((v, i) => (c[i] = v)); const tx = X + ax * 14 - az * side * 7, tz = Z + az * 14 + ax * side * 7; [tx, h + y + 0.8 - w.heightAt(tx, tz), tz].forEach((v, i) => (c[i + 3] = v)); return [Math.round(X), Math.round(Z), Math.round(d)];
    }, s);
    await p.waitForTimeout(wait * 1000); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 88 }); console.log(n, JSON.stringify(s), 'street at', JSON.stringify(at));
  }
  for (const k of bad.keys()) console.log(k);
} finally { await b.close(); }
