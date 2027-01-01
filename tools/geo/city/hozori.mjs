// Goals and bushes of Chaman-e Hozori on the ground of the tiles: node tools/geo/city/hozori.mjs   writes src/city/kabul/landmarks/hozori/ground.json. Run it again when the ground there or plan.ts changes.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { open } from './lay.mjs';
const g = await open('kabul'),
  { unpack, sample, PAD, edgeOf } = await g.load('world/valley/format.ts'),
  { PITCHES, BUSHES, LONG } = await g.load('city/kabul/landmarks/hozori/plan.ts'),
  tiles = {},
  height = (x, z) => {
    const [i, k] = [x, z].map((v) => Math.floor((v + 2048) / 1024)),
      t = (tiles[`${i}_${k}`] ??= unpack(new Uint8Array(zlib.inflateSync(fs.readFileSync(`public/data/kabul/${i}_${k}.bin`)))));
    return +sample(t.h, x - edgeOf(i) + PAD, z - edgeOf(k) + PAD).toFixed(2);
  },
  hash = (n) => Math.abs(Math.sin(n * 91.7 + 3.1) * 43758.5) % 1,
  goals = PITCHES.map(({ at, l }) => [1, -1].map((s) => [at[0] + (LONG[0] * l * s) / 2, at[1] + (LONG[1] * l * s) / 2].map((v) => +v.toFixed(2))).map(([x, z]) => [x, z, height(x, z)])),
  bushes = [];
let n = 0;
for (const p of BUSHES)
  for (let q = 0; q + 3 < p.length; q += 2) {
    const [a, b, c, d] = p.slice(q, q + 4),
      l = Math.hypot(c - a, d - b);
    for (let s = 0; s < l; s += 1.3 + 2.2 * hash(++n)) {
      /* gaps where people cross */ if (hash(Math.floor(s / 14) + q * 7 + p[0]) < 0.22) continue;
      const o = (hash(n + 500) - 0.5) * 1.8,
        x = +(a + ((c - a) * s) / l - ((d - b) / l) * o).toFixed(1),
        z = +(b + ((d - b) * s) / l + ((c - a) / l) * o).toFixed(1);
      bushes.push([x, height(x, z), z, +(0.45 + 0.75 * hash(n + 900)).toFixed(2)]);
    }
  }
fs.writeFileSync('src/city/kabul/landmarks/hozori/ground.json', JSON.stringify({ goals, bushes }) + '\n');
console.log(goals.length, 'pitches', bushes.length, 'bushes');
process.exit(0);
