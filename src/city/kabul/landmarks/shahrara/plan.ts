/**
 * Shahrara tower (Borj-e Shahrara) and the Women's Garden (Bagh-e Zanana) near it. The tower is missing in the open map: place, width and walls off the satellite picture of 16 December 2022, good to about 2 m; height about 17 m from its shadow.
 * A photo (Wikimedia Commons, looked at only) shows eight sides in three storeys of blind arches, three on every side, a lattice band under a stepped cornice, a broken top edge, a red painted wall beside it. Its broken edge is the age of an old landmark, not dirt.
 * The garden: trees, paths and houses as on that picture; the map knows only every third tree. Shut: a wall all round and a closed gate. Guesses: the wall's height and colour, where the gate is, its sign, kinds of trees.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import { KIND } from '../../../../world/plots';
import type { P, V } from '../../../brick/mesh';
import { inside, edge } from '../../../../world/valley/byhand';
import { way } from '../kit';
export const MID: P = [2672.5, -937.5],
  GROUND = 9.82,
  /** from its middle to its flat sides, at the foot */ R = 6.5,
  RED: V[] = [[2677.5, 10.0, -931.6], [2688, 10.1, -919.5], [2699, 10.2, -906.5]],
  PALE: V[] = [[2668.6, 9.9, -931.8], [2664, 9.94, -925], [2660.5, 9.8, -918.5]];
/** the garden's wall from the gate on, x, ground, z */
export const WALL: V[] = [
  [1806.5, 5.35, -1134], [1781, 5.45, -1134], [1781, 5.82, -1149], [1764, 5.68, -1151], [1731, 5.61, -1165], [1730, 5.74, -1190], [1753.5, 6.96, -1218.5], [1777, 7.02, -1247], [1779, 7.04, -1266], [1807, 7.23, -1270], [1842, 7.38, -1272],
  [1857, 7.46, -1262], [1864, 7.44, -1253.5], [1909.5, 7.84, -1238], [1897, 6.2, -1166], [1868, 5.8, -1154], [1868, 5.32, -1138], [1862, 5.21, -1134], [1813.5, 5.35, -1134],
]; // prettier-ignore
const LINE = WALL.flatMap(([x, , z]) => [x, z]);
/** The ground in there, good to half a metre. */
export const lie = (x: number, z: number) => {
  const [a, b] = [x - 1820, z + 1200];
  return 7.19 + 0.0037 * a - 0.0141 * b - 0.000059 * a * b - 0.000069 * a * a - 0.000168 * b * b;
};
const house = { s: 0.35, n: '' };
const HOMES: NonNullable<ByHand['homes']> = [
  { ...house, k: 'civic', c: 'school', t: 'T12', h: 6.7, y: 5.92, lo: 5.64, r: 21073, p: [1761.7, -1180.95, 1737.23, -1187.01, 1733.69, -1172.73, 1758.16, -1166.66] },
  { ...house, k: 'modern', c: 'house', t: 'T02', h: 6.7, y: 6.04, lo: 5.87, r: 10569, p: [1783, -1154.17, 1782.9, -1150.5, 1797.89, -1149.84, 1798.04, -1153.51] },
  { ...house, k: 'civic', c: 'school', t: 'T12', h: 3.8, y: 7.18, lo: 7.12, r: 11594, p: [1829.42, -1230.25, 1800.23, -1237.51, 1795.54, -1218.61, 1804.23, -1216.46, 1806.72, -1226.48, 1817.15, -1223.89, 1814.62, -1213.7, 1824.68, -1211.2] },
  { ...house, k: 'modern', c: 'storage', t: 'T14', h: 6.9, y: 7.68, lo: 7.64, r: 8522, p: [1855.08, -1226.92, 1851.25, -1225.94, 1852.28, -1221.91, 1856.11, -1222.89] },
  { ...house, k: 'modern', c: 'storage', t: 'T14', h: 6.7, y: 7.15, lo: 7.04, r: 8456, p: [1886.12, -1207.92, 1880.57, -1209.32, 1879.28, -1204.24, 1884.83, -1202.83] },
  { ...house, k: 'modern', c: 'house', t: 'T02', h: 3.3, y: 7.21, lo: 7.07, r: 11593, p: [1891.66, -1215.78, 1883.15, -1218.03, 1881.31, -1211.04, 1889.82, -1208.8] },
];
const PATHS = [way(1843, -1262, 1833, -1190, 3.5), way(1833, -1191, 1811, -1146, 3.5), way(1811, -1148, 1810, -1134, 5), way(1833, -1190, 1889, -1184, 3), way(1833, -1192, 1766, -1176, 3), way(1826, -1205, 1838, -1224, 3)];
const chance = (i: number, k: number) => Math.abs(Math.sin(i * 12.9 + k * 78.2) * 43758.5) % 1;
/** About one tree on 60 square metres, off the houses, the paths and the wall. */
const TREES = (() => {
  const l: number[] = [];
  let n = 0;
  for (let x = 1736; x < 1908; x += 8)
    for (let z = -1266; z < -1134; z += 8) {
      const a = x + chance(++n, 1) * 6,
        b = z + chance(n, 2) * 6;
      if (!inside(LINE, a, b) || edge(LINE, a, b) < 2.2 || PATHS.some((p) => inside(p, a, b) || edge(p, a, b) < 1.1) || HOMES.some((h) => inside(h.p, a, b) || edge(h.p, a, b) < 2.6) || chance(n, 5) < 0.16) continue;
      const k = chance(n, 3);
      l.push(+a.toFixed(1), +lie(a, b).toFixed(2), +b.toFixed(1), k < 0.2 ? 0 : k < 0.62 ? 1 : 2, +(0.75 + chance(n, 4) * 0.5).toFixed(2));
    }
  return l;
})();
export const HANDS: ByHand[] = [
  { id: 'shahrara tower', p: Array.from({ length: 8 }, (_, i) => [MID[0] + Math.sin(((i + 0.5) * Math.PI) / 4) * 7.3, MID[1] + Math.cos(((i + 0.5) * Math.PI) / 4) * 7.3]).flat(), trees: 2 },
  ...[RED, PALE].map((l, i) => ({ id: `shahrara wall ${i}`, p: way(l[0][0], l[0][2], l[2][0], l[2][2], 1) })),
  { id: 'womens garden', p: LINE, walk: true, holy: 0, grow: KIND.lawn, trees: 1, homes: HOMES },
];
export const GROUNDS: Yard[] = [
  { p: LINE, roads: 'gone', lawn: 'worn', lay: PATHS.map((p) => ({ s: 'slab' as const, p })), trees: TREES },
  { p: way(2679.5, -930.5, 2700.5, -905.5, 3.4), lay: [{ s: 'slab', p: way(2680, -930.5, 2700.5, -906, 2.2) }] },
];
