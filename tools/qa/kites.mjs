// Kite fights of Kabul without the game: robots fly against each rival. node tools/qa/kites.mjs [fights] [skill of the rivals, 0 to 1] [his kite: lent, silk ...] [wind, 0.2 clear to 0.85 windy]   seconds, no browser
import fs from 'fs'; import path from 'path';
const ROOT = path.resolve(import.meta.dirname, '../..'), N = +(process.argv[2] ?? 60), SKILL = +(process.argv[3] ?? 0.15), KITE = process.argv[4] ?? 'lent', WIND = +(process.argv[5] ?? 0.28), { rolldown } = await import('rolldown');
const dir = `${ROOT}/node_modules/.kites`, B = await rolldown({ input: { mind: `${ROOT}/src/game/life/kabul/kites/mind.ts`, flight: `${ROOT}/src/city/kabul/landmarks/hozori/kites/flight.ts`, state: `${ROOT}/src/city/kabul/landmarks/hozori/kites/state.ts`, set: `${ROOT}/src/game/life/kabul/kites/set.ts` }, platform: 'node' }); fs.mkdirSync(dir, { recursive: true }); await B.write({ dir, format: 'esm', entryFileNames: '[name].mjs' });
const { Wing, Cross, gust, blow, LEN } = await import(`${dir}/flight.mjs`), { Mind, lane } = await import(`${dir}/mind.mjs`), { air, Bird } = await import(`${dir}/state.mjs`), { dress, kite } = await import(`${dir}/set.mjs`), AT = [5768, 1005];
const clamp = (v) => Math.max(-1, Math.min(1, v));
/** What a player may do once the lines touch. */
const WAYS = { still: () => 0, 'lets run': () => -1, pulls: () => 1, 'with the wind': (t) => (gust(t - 0.45) > 0.5 ? -1 : 1), 'slow hand': (t) => (gust(t - 1.1) > 0.5 ? -1 : 1), 'against it': (t) => (gust(t - 0.45) > 0.5 ? 1 : -1) };
const fight = (how, way, seed, skill) => {
  const f = air.flyers.find((q) => q.id === how), b = new Bird(seed, 0, 1), me = b.w, he = new Wing(seed + 0.37), off = lane(...f.at) - lane(...AT); dress(b, kite(KITE), seed); he.size = f.bird.w.size; const c = new Cross(me, he), m = new Mind(he, how, skill); me.hand(0, 1.3, 0); he.hand(-0.399 * off, 1.3, 0.917 * off);
  for (const w of [me, he]) { w.len = LEN.up; w.el = 0.7; } let t = seed * 40, on = 0, meets = 0, was = false; const t0 = t, dt = 1 / 60, s = Math.sign(off), low = [200, 0];
  for (; t - t0 < 180; t += dt) {
    const w = blow(t, WIND);
    if (c.on) { me.steer = 0; me.pull = WAYS[way](t); if (me.pull < 0 && me.len >= me.most - 0.3) me.pull = 1; if (me.pull > 0 && me.len <= LEN.near) me.pull = -1; }
    else { const to = lane(he.kx, he.kz) + s * 6 - lane(me.x, me.z); me.steer = clamp((to - me.side) * 0.1 - me.va * me.len * 0.1); me.pull = Number.isNaN(c.over) ? (me.len < 55 ? -1 : me.len > 85 ? 1 : 0) : c.over > 0 ? -1 : 1; }
    m.step(dt, t, me, c); me.step(dt, t, w, 0); he.step(dt, t, w, 0); const cut = c.step(dt, t, 0); if (c.on) on += dt; if (c.on && !was) meets++; was = c.on; low[0] = Math.min(low[0], me.len); low[1] = Math.max(low[1], me.len);
    if (cut) return { won: cut === he, t: t - t0, on, meets, low };
  }
  return { won: null, t: 180, on, meets, low };
};
const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1] ?? 0;
for (const how of ['waits', 'storms', 'drops', 'reads']) for (const way of Object.keys(WAYS)) {
  const r = Array.from({ length: N }, (_, i) => fight(how, way, (i * 0.618034) % 1, SKILL)), won = r.filter((q) => q.won).length, none = r.filter((q) => q.won === null).length;
  console.log(`${how.padEnd(7)} ${way.padEnd(14)} won ${String(Math.round((won / N) * 100)).padStart(3)} %, nobody ${String(Math.round((none / N) * 100)).padStart(3)} %, ${mid(r.map((q) => q.on)).toFixed(1).padStart(5)} s line on line, ${mid(r.map((q) => q.t)).toFixed(0).padStart(3)} s in all, met ${mid(r.map((q) => q.meets))} times, line ${mid(r.map((q) => q.low[0])).toFixed(0)} to ${mid(r.map((q) => q.low[1])).toFixed(0)} m`);
}
