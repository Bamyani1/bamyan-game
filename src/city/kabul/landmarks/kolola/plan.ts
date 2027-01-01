/**
 * Kolola Pushta, the mud fort on its round hill north of Shahr-e Naw. Nobody is let in; the way goes up in a spiral and once round the wall, as on the map.
 * Real: the line of the wall, its six towers, the round tower in the middle and the ring road from the open map (way 199999738); walls of about 8 m from their shadows of October 2022; smooth mud without
 * teeth, towers a metre higher with rows of small loopholes, the rough bank under the north wall and the lower mud wall beneath it from a photo of 2012. Terraces, huts: satellite picture.
 * Guesses: where the gate is (drawn shut where the road reaches the wall), the top of every single piece, the inside, the look-out with its low stone wall. No people and no sign: who uses it is not known.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { P } from '../../../brick/mesh';
export const MID: P = [2826, -1779];
/** The outer face of the wall, against the clock on the map: x, z, lowest ground. Moved in by up to two metres where the road would touch it. */
export const RING: [number, number, number][] = [
  [2777.6, -1813.1, 41.6],
  [2770.1, -1811.8, 41.3],
  [2765.5, -1808.2, 41],
  [2760.5, -1787.6, 40.6],
  [2761.5, -1771.4, 40.5],
  [2766.9, -1764.3, 40.7],
  [2772.9, -1761, 41],
  [2803.8, -1749.1, 41.4],
  [2819.1, -1745.4, 40.9],
  [2866.9, -1739.9, 37.4],
  [2872, -1741.3, 37.1],
  [2879.6, -1746.8, 36.9],
  [2884.5, -1756, 37.3],
  [2886.8, -1766.8, 38],
  [2885.8, -1781.4, 38.7],
  [2882.3, -1788.4, 39.1],
  [2878.4, -1793.2, 39.5],
  [2873.7, -1797.1, 39.9],
  [2840.5, -1809.6, 41.7],
  [2831.9, -1811.6, 42],
];
export const topAt = (x: number) => 49.6 - Math.max(0, x - 2830) * 0.05;
export interface Tower {
  c: P;
  r: number;
  g: number;
  top: number;
  /** its crown has fallen in on this side, radians from south to east */ broken?: number;
}
/** They stand out of the wall by hardly more than a metre. */
const tower = (x: number, z: number, g: number, broken?: number): Tower => ({ c: [x, z], r: 3.9, g, top: topAt(x) + 1.1, broken });
export const TOWERS: Tower[] = [
  tower(2773, -1809.4, 41.2),
  tower(2768.6, -1766.2, 40.6),
  tower(2818.9, -1748.4, 41),
  tower(2876.9, -1748.6, 36.9),
  tower(2879.6, -1786.9, 39.1, 2.4),
  tower(2832, -1808.7, 41.9),
  { c: [2814.9, -1779.2], r: 4.3, g: 43, top: 51.6, broken: 0.6 },
];
/** In the west wall, left and right as seen from outside */
export const GATE: [P, P] = [[2760.95, -1780.2], [2761.3, -1774.6]];
/** x, z, turn, half width, half depth, floor, height; the door looks along the turn (0: south) */
export const HUTS: { at: P; yaw: number; w: number; d: number; y: number; h: number; pale?: boolean }[] = [
  { at: [2742.4, -1808], yaw: Math.PI / 2, w: 4.2, d: 2.3, y: 39.3, h: 2.7 },
  { at: [2742.6, -1793.5], yaw: Math.PI / 2, w: 5.2, d: 2.8, y: 39.6, h: 2.8 },
  { at: [2834, -1733.4], yaw: 0, w: 4.4, d: 2.5, y: 36.75, h: 2.8, pale: true },
  { at: [2900.5, -1773], yaw: -Math.PI / 2, w: 3.1, d: 2.4, y: 35.5, h: 2.6 },
];
/** The rough bank under the north wall, on the outer side of the ring road: x, z on the road's middle, height there. From east to west, as one sees it from below. */
export const BANK: [number, number, number][] = [
  [2885.2, -1790.6, 39.2],
  [2879, -1797.6, 39.5],
  [2871, -1802.9, 40.1],
  [2857, -1808.7, 41.1],
  [2842, -1813.2, 41.8],
  [2827, -1815.6, 42.2],
  [2807, -1816.2, 42.4],
  [2787, -1816.8, 42.1],
  [2772, -1816.4, 41.4],
  [2763, -1814.2, 41],
  [2755, -1809, 40.8],
];
/** The mud wall that holds the bench below it, along the lower road */
export const HOLD: [number, number, number][] = [
  [2899, -1817.8, 31],
  [2890, -1822, 31.3],
  [2872, -1829.8, 31.9],
  [2853, -1837.7, 32.4],
  [2834, -1843.8, 32.3],
  [2815, -1847.2, 32],
  [2790, -1848.8, 31.9],
  [2764, -1849, 30.8],
  [2744, -1849, 29.6],
];
/** The look-out at the western end, over the city to the two mountains: middle, radius, floor */
export const LOOK = { c: [2739.6, -1774.5] as P, r: 4.6, y: 40.3 };
const ring = (d: number) => RING.flatMap(([x, z]) => {
  const l = Math.hypot(x - MID[0], z - MID[1]);
  return [x - ((x - MID[0]) / l) * d, z - ((z - MID[1]) / l) * d];
});
const disc = ([x, z]: P, r: number, n = 12) => Array.from({ length: n }, (_, i) => [x + r * Math.sin((i / n) * 2 * Math.PI), z + r * Math.cos((i / n) * 2 * Math.PI)]).flat();
const box = ({ at: [x, z], yaw, w, d }: (typeof HUTS)[number], e: number) =>
  [[-w - e, -d - e], [w + e, -d - e], [w + e, d + e], [-w - e, d + e]].flatMap(([u, v]) => [x + u * Math.cos(yaw) + v * Math.sin(yaw), z - u * Math.sin(yaw) + v * Math.cos(yaw)]);
const steps = (id: string, p: number[]): ByHand => ({ id: `kolola ${id}`, p, walk: true, over: true, grow: 0, steps: 1.9 });
export const KOLOLA: ByHand[] = [
  /* old terraces all round the slopes, between the roads */
  steps('south', [2752, -1738, 2775, -1731, 2800, -1720, 2822, -1716, 2856, -1716, 2882, -1722, 2903, -1732, 2938, -1729, 2950, -1723, 2936, -1701, 2918, -1689, 2893, -1679, 2850, -1669, 2815, -1663, 2796, -1668, 2774, -1683, 2752, -1703, 2733, -1723]),
  steps('east', [2925, -1799, 2925, -1766, 2917, -1745, 2941, -1737, 2957, -1729, 2962, -1742, 2970, -1770, 2978, -1803, 2975, -1817, 2957, -1846, 2938, -1871, 2921, -1883, 2900, -1889, 2860, -1888, 2800, -1888, 2740, -1886, 2704, -1872, 2716, -1859, 2764, -1859, 2800, -1858, 2836, -1853, 2874, -1838, 2908, -1822]),
  steps('west', [2739, -1801, 2733, -1778, 2735, -1756, 2741, -1746, 2728, -1731, 2712, -1756, 2702, -1781, 2700, -1809, 2703, -1828, 2712, -1835, 2732, -1838, 2742, -1826]),
  /* the bench between bank and lower wall */
  {
    id: 'kolola bench east',
    p: [2879, -1806.8, 2860.5, -1816.2, 2843.5, -1821.6, 2828, -1824.1, 2807, -1824.7, 2813, -1836.8, 2831, -1833.6, 2849, -1828, 2868, -1820, 2887, -1811.5],
    walk: true,
    level: 36.3,
    tilt: [-0.064, 0.14],
    soft: 1.4,
    grow: 0,
  },
  {
    id: 'kolola bench west',
    p: [2807, -1824.7, 2786, -1825.3, 2770, -1824.8, 2759, -1822, 2752, -1830, 2764, -1838.4, 2790, -1838.4, 2813, -1836.8],
    walk: true,
    level: 38.4,
    tilt: [0.02, 0.17],
    soft: 1.4,
    grow: 0,
  },
  { id: 'kolola gate', p: [2757.5, -1782.5, 2757.8, -1772.5, 2761.5, -1772.5, 2761.2, -1782.5], walk: true, level: 40.6, soft: 5, grow: 0 },
  { id: 'kolola look-out', p: disc(LOOK.c, LOOK.r - 1), walk: true, level: LOOK.y, soft: 2.5, grow: 0 },
  ...HUTS.flatMap((h, i): ByHand[] => [
    { id: `kolola yard ${i}`, p: box(h, -0.5), walk: true, level: h.y - 0.1, soft: 2, grow: 0 },
    { id: `kolola hut ${i}`, p: box(h, 0) },
  ]),
  /* the wall keeps people out; the court behind it is level */
  { id: 'kolola fort', p: ring(0) },
  { id: 'kolola court', p: ring(6.5), level: 43, soft: 2, grow: 0 },
];
