// Whole-screen pictures of several places of a city in one loading: node tools/qa/streets.mjs <outdir> "x,y,z,tx,ty,tz ...@19" [--city kabul]   each place as for cam= in shot.mjs (fronts.mjs prints them), @ hour; or map (the map screen), or sign:Jada-e_Maiwand (the street sign). Needs a server (URL_BASE, default http://localhost:5199).
import fs from 'fs'; import { launch } from './browser.mjs';
const [out = 'out', spots = '3574,2,1212,3584,3,1212'] = process.argv.slice(2), i = process.argv.indexOf('--city'), city = i > 0 ? process.argv[i + 1] : 'kabul', wait = +(process.env.WAIT ?? 22); fs.mkdirSync(out, { recursive: true }); const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), bad = new Set(); p.on('pageerror', (e) => bad.add('PAGEERROR ' + e.message)); p.on('console', (m) => m.type() === 'error' && bad.add(m.text().slice(0, 300)));
  const list = spots.split(/\s+/).map((s) => { const [c, t = 12] = s.split('@'); return { c: /^(map|sign:)/.test(c) ? c.replace(/_/g, ' ') : c.split(',').map(Number), t: +t }; }), f = list.find((s) => typeof s.c !== 'string') ?? { c: [3574, 2, 1212, 3584, 3, 1212], t: 12 };
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=${city}&t=${f.t}&cam=${f.c}`); await p.waitForFunction('window.__ready', null, { timeout: 420000 });
  const signs = await p.evaluate(() => (__game.scene.getObjectByName('name_boards')?.userData.boards ?? []).map((b) => ({ x: b.x, z: b.z, yaw: b.yaw, name: b.name }))); console.log(signs.length, 'signs', new Set(signs.map((b) => b.name)).size, 'names');
  for (const [n, { c: was, t }] of list.entries()) { let c = was; const s = typeof c === 'string' && signs.find((b) => 'sign:' + b.name === c);
    if (c === 'map') { await p.keyboard.press('KeyM'); await p.waitForTimeout(6000); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 88 }); await p.keyboard.press('KeyM'); await p.waitForTimeout(1500); continue; }
    if (s) c = [s.x + Math.sin(s.yaw) * 5, 1.8, s.z + Math.cos(s.yaw) * 5, s.x, 2.5, s.z]; else if (typeof c === 'string') { console.log('no', c); continue; }
    await p.evaluate(({ c, t }) => { const g = __game, h = (x, z) => g.world.heightAt(x, z); g.sky.set(t); [c[0], c[1], c[2], c[3], h(c[0], c[2]) + c[4] - h(c[3], c[5]), c[5]].forEach((v, i) => (__cam[i] = v)); }, { c, t }); await p.waitForTimeout(wait * 1000); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 88 }); console.log(n, c.join(), '@' + t); }
  for (const k of bad) console.log(k);
} finally { await b.close(); }
