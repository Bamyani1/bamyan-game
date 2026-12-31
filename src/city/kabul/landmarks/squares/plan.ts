/**
 * Three squares, read off the pictures from above of 29 October and 30 November 2022; heights from the shadows there.
 * Jada-e Maiwand: a round pale base and the slim blue tower of 1959, rebuilt by 2005 (en.wikipedia.org/wiki/Jada-e_Maiwand). Its shadow gives 12 to 16 m. No photo with a free
 * licence was found, so its bands, balcony and steps are guesses; its writing is left out.
 * The square 1.7 km east and 1.1 km north of the middle of the map (34.5338 N, 69.1502 E): a white round pillar, 8.6 m by its shadow; what it looks like from the ground is a guess.
 * Pashtunistan Square: a green island with pale rocks.
 * Deh Mazang: the park between the two roads, its low houses (walls and doors are guesses), two pale walks with small squares on the covered canal, trees on both sides.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import type { P } from '../../../brick/mesh';
import CROWNS from '../../crowns.json';
export const TOWER = { at: [4553.4, 1098.4] as P, r: 11, h: 15 },
  PILLAR = { at: [1699, -1112] as P, r: 5.4, h: 8.6 },
  MID: P = [4000, 300],
  /** ground there */ Y = { tower: 11.95, pillar: 5.36, rocks: 10.2 },
  GREEN = { at: [4428.1, 397.2] as P, r: 15.2 };
/** Pale rocks on the island: x, z, radius, height. */
export const ROCKS: [number, number, number, number][] = [
  [4431.6, 391, 3, 1.5],
  [4423.4, 394.8, 3.6, 1.1],
  [4430.4, 399.2, 3.4, 1.2],
  [4426, 402.8, 2.6, 0.9],
];
export const circle = ([x, z]: P, r: number, n = 24) => Array.from({ length: n }, (_, i) => [x + Math.sin((i / n) * 2 * Math.PI) * r, z + Math.cos((i / n) * 2 * Math.PI) * r]).flat();
const PARK = [2612, 1457.5, 2645, 1436, 2732, 1381.5, 2811, 1331.5, 2838, 1309.5, 2845, 1304, 2889, 1304, 2888, 1321, 2879, 1333, 2857, 1348.5, 2790, 1391, 2747, 1418, 2649, 1479.5, 2630, 1481];
/** Low houses in the park at Deh Mazang (their shadows are short): middle, half length along the park, half depth, height of the roof over the floor, ground. */
export const LOW: { at: P; a: number; b: number; h: number; y: number }[] = [
  { at: [2681.5, 1435.5], a: 6.5, b: 4.5, h: 3.2, y: 17.15 },
  { at: [2795.5, 1351], a: 10.5, b: 5.5, h: 3.6, y: 16.95 },
  { at: [2633.5, 1465], a: 7, b: 3.4, h: 3, y: 17 },
];
const on = { walk: true, over: true } as const;
export const SQUARES: ByHand[] = [
  { id: 'pashtunistan', p: circle(GREEN.at, GREEN.r), lay: 'green', ...on },
  { id: 'maiwand', p: circle(TOWER.at, TOWER.r + 0.9), lay: 'stone', ...on },
  { id: 'white pillar', p: [1650, -1135, 1690, -1160, 1730, -1140, 1752, -1106, 1742, -1080, 1705, -1068, 1668, -1078, 1650, -1100], lay: 'tar', ...on },
  /* the map took stalls in the street from Maiwand to the river for houses */ { id: 'maiwand north', p: [4540, 960, 4561, 960, 4565, 1040, 4545, 1040], lay: 'free', ...on },
  { id: 'promenade', p: PARK, lay: 'free', ...on },
];
/** A walk or a square of it: from, to, width. */
const strip = ([x, z]: P, [X, Z]: P, w: number) => {
  const l = Math.hypot(X - x, Z - z),
    a = ((X - x) / l) * (w / 2),
    b = ((Z - z) / l) * (w / 2);
  return { s: 'slab' as const, p: [x + b, z - a, X + b, Z - a, X - b, Z + a, x - b, z + a] };
};
const PROMENADE: Yard = {
  p: PARK,
  lawn: true,
  lay: [
    strip([2687.3, 1423.2], [2695.8, 1436.8], 11),
    strip([2745.9, 1389.9], [2768.1, 1376.1], 11),
    strip([2825.2, 1339.7], [2833.7, 1353.3], 11),
    { s: 'slab', p: circle([2878.8, 1316], 8.8, 12) },
    strip([2613, 1458], [2630.5, 1481], 7),
    ...([
      [2644, 1455, 2690, 1426, 2.2],
      [2694, 1424, 2748, 1389, 2.2],
      [2768, 1376.5, 2826, 1342, 2.2],
      [2832, 1338, 2873, 1312.5, 2.2],
      [2670.5, 1447, 2688, 1436, 1.5],
      [2696, 1433.5, 2749, 1400.5, 1.5],
      [2768, 1388, 2826, 1353.5, 1.5],
      [2834, 1347.5, 2873, 1323.5, 1.5],
      [2694, 1435, 2703, 1452, 1.6],
    ] as const).map(([x, z, X, Z, w]) => strip([x, z], [X, Z], w)),
  ],
};
/** Trees by tools/geo/city/crowns.py, where the canopy map saw none. */
export const PLANTED: Yard[] = [PROMENADE, ...CROWNS.map((c) => ({ p: c.p, trees: c.trees }))];
