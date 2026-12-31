// The kinds of quarter of a city (zones.geojson, first match wins) as a grid of letters, 64 m a cell, into src/city/<id>/zones.json.
//   node tools/city/zones.mjs kabul /mnt/project-files/sangar/kabul/zones.geojson
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
const [id, file] = process.argv.slice(2);
if (!id || !file) {
  console.error('zones: node tools/city/zones.mjs <id> <zones.geojson>');
  process.exit(2);
}
const CELL = 64,
  OPEN = '.',
  vite = await createServer({ logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const C = await vite.ssrLoadModule('/src/city/index.ts'),
  city = await C.pick(new URLSearchParams('city=' + id)),
  { x0, z0, x1, z1 } = city.map,
  keys = {},
  F = JSON.parse(fs.readFileSync(file, 'utf8')).features.map((f, n) => {
    const c = String.fromCharCode(97 + n),
      g = f.geometry;
    keys[c] = f.properties.id;
    const polys = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((rings) => rings.map((r) => r.map(([lon, lat]) => C.toXZ(city, lat, lon))));
    return { c, polys: polys.map((rings) => ({ rings, box: [0, 1].flatMap((a) => [Math.min(...rings[0].map((p) => p[a])), Math.max(...rings[0].map((p) => p[a]))]) })) };
  });
const inside = (x, z, { rings, box }) => {
  if (x < box[0] || x > box[1] || z < box[2] || z > box[3]) return false;
  let c = false;
  for (const r of rings) for (let a = 0, b = r.length - 1; a < r.length; b = a++) if (r[a][1] > z !== r[b][1] > z && x < ((r[b][0] - r[a][0]) * (z - r[a][1])) / (r[b][1] - r[a][1]) + r[a][0]) c = !c;
  return c;
};
/* the kind that holds most of nine points of the cell */
const kind = (x, z) => {
  const n = {};
  for (const a of [1, 3, 5]) for (const b of [1, 3, 5]) {
    const c = F.find((f) => f.polys.some((p) => inside(x + (a * CELL) / 6, z + (b * CELL) / 6, p)))?.c ?? OPEN;
    n[c] = (n[c] ?? 0) + 1;
  }
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0];
};
const rows = [];
for (let z = z0; z < z1; z += CELL) {
  let r = '';
  for (let x = x0; x < x1; x += CELL) r += kind(x, z);
  rows.push(r);
}
await vite.close();
fs.writeFileSync(`src/city/${id}/zones.json`, JSON.stringify({ x0, z0, cell: CELL, keys, rows }, null, 1) + '\n');
const n = {};
for (const c of rows.join('')) n[keys[c] ?? 'OPEN'] = (n[keys[c] ?? 'OPEN'] ?? 0) + 1;
console.log(path.join('src/city', id, 'zones.json'), n);
