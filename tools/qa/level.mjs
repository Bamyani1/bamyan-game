// How much life a spot has (src/city: full, road or quiet), asked of a city's record and its map. No browser.
//   node tools/qa/level.mjs [id, default grey]     wants public/data/<folder>/valley.json (grey: node tools/city/grey.mjs first)
// Asks every important place (full), 5 main roads that are no main street of the record (road) and 20 lanes far from both (quiet).
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  id = process.argv[2] ?? 'grey';
const vite = await createServer({
  root: ROOT,
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});
let bad = 0;
try {
  const C = await vite.ssrLoadModule('/src/city/index.ts'),
    c = await C.pick(new URLSearchParams('city=' + id));
  if (c.id !== id) throw new Error(`no city "${id}"`);
  if (!c.streets?.length) throw new Error(`${id} has no main streets yet: every spot is ${c.streets ? 'quiet' : 'full'}`);
  const J = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data', c.data, 'valley.json'), 'utf8'));
  C.mainRoads(J.roads);
  const far = (x, z, r) =>
    !c.places.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + r) &&
    !c.streets.some((s) => {
      for (let q = 0; q + 3 < s.p.length; q += 2) {
        const ax = s.p[q],
          az = s.p[q + 1],
          dx = s.p[q + 2] - ax,
          dz = s.p[q + 3] - az,
          t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r) return true;
      }
      return false;
    });
  const mid = (r) => {
      const q = Math.floor(r.p.length / 6) * 3;
      return [r.p[q], r.p[q + 2]];
    },
    big = J.roads.filter((r) => /^(primary|secondary|tertiary)$/.test(r.cls)),
    nearBig = (x, z, d) =>
      big.some((r) => {
        for (let q = 0; q < r.p.length; q += 3) if (Math.hypot(r.p[q] - x, r.p[q + 2] - z) < d) return true;
        return false;
      });
  const ask = (what, spots, want) => {
    const got = spots.map(([x, z]) => C.level(x, z)),
      wrong = got.filter((g) => g !== want).length;
    bad += wrong;
    console.log(
      `${wrong ? 'WRONG' : 'ok'}: ${spots.length} ${what} asked, ${spots.length - wrong} are ${want}${wrong ? ', the others: ' + got.filter((g) => g !== want).join(' ') : ''}`,
    );
  };
  ask(
    'important places',
    c.places.map((p) => [p.x, p.z]),
    'full',
  );
  const roads = [],
    lanes = [];
  for (const r of big) {
    const [x, z] = mid(r);
    if (roads.length < 5 && far(x, z, 120) && !roads.some((o) => Math.hypot(o[0] - x, o[1] - z) < 400)) roads.push([x, z]);
  }
  for (const r of J.roads) {
    if (!/^(residential|service|footway|path)$/.test(r.cls)) continue;
    const [x, z] = mid(r);
    if (lanes.length < 20 && far(x, z, 150) && !nearBig(x, z, 150) && !lanes.some((o) => Math.hypot(o[0] - x, o[1] - z) < 300)) lanes.push([x, z]);
  }
  ask('other main roads', roads, 'road');
  ask('lanes', lanes, 'quiet');
  if (c.places.length < 1 || roads.length < 5 || lanes.length < 20) {
    bad++;
    console.log('WRONG: too few spots found to ask');
  }
  console.log(`${id}: ${c.streets.length} lines of main streets, ${c.places.length} places, ${c.edges.length} closed roads at the edge`);
} catch (e) {
  bad++;
  console.log('FAILED: ' + e.message);
} finally {
  await vite.close();
}
process.exit(bad ? 1 : 0);
