// throwaway: how long single pictures take when a car comes and when he gets in, and what the time goes into
import { launch } from './browser.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const cars = process.argv.slice(2).filter((a) => /^[a-z]+$/.test(a)), W = { bugatti: 'motarlux', utopia: 'utopia', urus: 'urus', patrol: 'patrol' };
const b = await launch(), p = await b.newPage({ viewport: { width: 1280, height: 720 } }); mkdirSync('out', { recursive: true });
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&mission=free&notraffic&quality=high&t=15.5`); await p.waitForFunction('window.__ready', null, { timeout: 400000 });
const cdp = await p.context().newCDPSession(p); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
await p.evaluate(() => { const g = window.__game; g.vehicles.exit(); g.player.teleport(-1804.9, 1807.9, 1.9182); window.F = []; let l = performance.now(); const f = () => { const n = performance.now(); F.push([n, n - l]); l = n; requestAnimationFrame(f); }; f(); });
await p.waitForTimeout(25000);
const watch = async (name, act) => {
  await cdp.send('Profiler.start'); const t0 = await p.evaluate(() => performance.now()); await act(); const t1 = await p.evaluate(() => performance.now()); const { profile } = await cdp.send('Profiler.stop');
  const fr = await p.evaluate(([a, b]) => F.filter((q) => q[0] >= a && q[0] <= b).map((q) => [Math.round(q[0] - a), Math.round(q[1])]), [t0, t1]), long = [...fr].sort((a, b) => b[1] - a[1]).slice(0, 5), mid = fr.map((q) => q[1]).sort((a, b) => a - b)[fr.length >> 1];
  console.log(`${name}: middle ${mid} ms, longest ${long.map((q) => q[1] + ' at ' + q[0]).join(', ')}`);
  const by = new Map(profile.nodes.map((n) => [n.id, n])), up = new Map(); for (const n of profile.nodes) for (const c of n.children ?? []) up.set(c, n.id);
  /* the profile's clock begins with its start; the longest pictures are looked at one by one */ let t = 0; const at = profile.samples.map((s, i) => [(t += profile.timeDeltas[i]) / 1000, s, profile.timeDeltas[i] / 1000]);
  for (const [end, ms] of long.slice(0, 2)) { const self = new Map(), all = new Map(); for (const [q, s, d] of at) if (q > end - ms - 4 && q <= end + 2) { const n = by.get(s).callFrame, k = (n.functionName || '?') + ' ' + n.url.split('/').pop().split('?')[0] + ':' + n.lineNumber; self.set(k, (self.get(k) ?? 0) + d); const seen = new Set(); for (let i = s; i; i = up.get(i)) { const m = by.get(i).callFrame, w = (m.functionName || '?') + ' ' + m.url.split('/').pop().split('?')[0]; if (!seen.has(w)) { seen.add(w); all.set(w, (all.get(w) ?? 0) + d); } } }
    const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${v.toFixed(0)} ${k}`).join(' | '); console.log(`   ${ms} ms, self: ${top(self, 7)}`); console.log(`   with what it calls: ${top(all, 22)}`); }
};
for (const c of cars) {
  await p.waitForTimeout(1500);
  await watch(c + ' comes', async () => { for (const k of W[c]) { await p.keyboard.press('Key' + k.toUpperCase()); await p.waitForTimeout(140); } await p.waitForFunction((c) => !!window.__game.vehicles.get(c), c, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(3000); });
  console.log("   stands there:", await p.evaluate((c) => !!window.__game.vehicles.get(c), c));
  await p.evaluate((c) => { const g = window.__game, v = g.vehicles.get(c); v?.place(-1804.9, 1807.9, 1.9182); }, c); await p.waitForTimeout(1200);
  await watch(c + ' he gets in', async () => { await p.evaluate((c) => { const g = window.__game; g.vehicles.enter(g.vehicles.get(c)); }, c); await p.waitForTimeout(2500); });
  await watch(c + ' view from the seat', async () => { await p.evaluate(() => { window.__game.player.camera.view = 2; }); await p.waitForTimeout(2000); });
  await p.evaluate(() => { window.__game.player.camera.view = 1; window.__game.vehicles.exit(); });
  await watch(c + ' comes again', async () => { for (const k of W[c]) { await p.keyboard.press('Key' + k.toUpperCase()); await p.waitForTimeout(140); } await p.waitForTimeout(2500); });
  console.log('   new surfaces:', JSON.stringify(await p.evaluate(() => (window.__game.engine.gate.raw ?? []).slice(-8))));
}
await b.close();
