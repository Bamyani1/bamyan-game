// The old city wall of Kabul on Koh-e Sher Darwaza, stop by stop on the ground of the tiles: node tools/geo/city/oldwall.mjs   writes src/city/kabul/landmarks/oldwall/line.json. Run it again when the ground of the hill changes.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { open } from './lay.mjs';
const g = await open('kabul'),
  { unpack, sample, PAD, edgeOf } = await g.load('world/valley/format.ts'),
  tiles = {},
  height = (x, z) => {
    const [i, k] = [x, z].map((v) => Math.floor((v + 2048) / 1024)),
      t = (tiles[`${i}_${k}`] ??= unpack(new Uint8Array(zlib.inflateSync(fs.readFileSync(`public/data/kabul/${i}_${k}.bin`)))));
    return sample(t.h, x - edgeOf(i) + PAD, z - edgeOf(k) + PAD);
  };
/* Middle of the wall. Traced on the satellite picture of December 2022 (1 m), from the houses above the gorge to the saddle before Bala Hissar; that picture leans, so what stands h metres over the city was moved back by (-11, 7) * h / 400, the shift seen on the ridge. */
const west = [[2813, 1640], [2828, 1647], [2838, 1662], [2857, 1680], [2865, 1703], [2878, 1713], [2900, 1730], [2917, 1753], [2933, 1775], [2958, 1802], [2973, 1818], [2986, 1834], [3028, 1837.5], [3056, 1870], [3119, 1901], [3170, 1925], [3200, 1956], [3231, 2003], [3255, 2034], [3267.5, 2078], [3279, 2111], [3272, 2150], [3267.5, 2187], [3266, 2219], [3284, 2247], [3319, 2287], [3338, 2322]],
  east = [[4128, 2502], [4180, 2509], [4212, 2509], [4290, 2499], [4400, 2509], [4450, 2481], [4496, 2448], [4533, 2423], [4571, 2398], [4600, 2377], [4633, 2354], [4671, 2325], [4696, 2296], [4712, 2281]],
  /* the open map's own outline of the wall (way 199518021), halfway between its two sides */ mapped = [[3323, 2363], [3318, 2374.5], [3337.5, 2386.5], [3352, 2406.5], [3388.5, 2426], [3422, 2441], [3445, 2450], [3476, 2466], [3520, 2496.5], [3570.5, 2536.5], [3570, 2545], [3579, 2553], [3614, 2574], [3624, 2561.5], [3631.5, 2555.5], [3642.4, 2551.5], [3680, 2550], [3751, 2548.5], [3795, 2522], [3834.7, 2501], [3903.5, 2487], [3943.3, 2487.3], [4007, 2493], [4060, 2496.2], [4088, 2500]],
  back = ([x, z]) => {
    const s = height(x, z) / 400;
    return [x - 11 * s, z + 7 * s];
  },
  line = [...west.map(back), ...mapped, ...east.map(back)],
  /* metres along it: how high it still stands. 7 m is the ministry's figure for the whole wall; its shadows of 2022 are long on the ridge and hardly there on the slope to Bala Hissar */ TALL = [[0, 2.5], [60, 4], [250, 5.2], [700, 5.4], [1000, 6.6], [1500, 6.4], [1950, 5.6], [2150, 4], [2400, 2.6], [2650, 2], [3200, 1.7]],
  tall = (s) => {
    const i = TALL.findIndex((q) => q[0] > s),
      [a, b] = i < 0 ? [TALL.at(-1), TALL.at(-1)] : [TALL[i - 1], TALL[i]];
    return a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0] || 1);
  },
  out = [];
let s = 0;
for (let i = 1; i < line.length; i++) {
  const [a, b] = [line[i - 1], line[i]],
    l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = Math.max(1, Math.round(l / 9)),
    [u, v] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  for (let j = i > 1 ? 1 : 0; j <= n; j++) {
    const t = j / n,
      x = a[0] + (b[0] - a[0]) * t,
      z = a[1] + (b[1] - a[1]) * t,
      H = [-1.5, 0, 1.5].map((d) => height(x + u * d, z + v * d));
    out.push([+x.toFixed(1), +z.toFixed(1), +(Math.max(...H) + tall(s + l * t)).toFixed(1), +Math.min(...H).toFixed(1)]);
  }
  s += l;
}
fs.writeFileSync('src/city/kabul/landmarks/oldwall/line.json', JSON.stringify(out) + '\n');
console.log(out.length, 'stops', Math.round(s), 'm, ground', Math.min(...out.map((q) => q[3])), 'to', Math.max(...out.map((q) => q[3])));
process.exit(0);
