/** Bala Hissar, the old fortress of Kabul: where its walls and towers stand, in the city's metres. Lines are those of the open map (ways 199413565, 199413579, 199413663, 1339181426, 1339181431, 1350598042, 1350598044, 1350598046). Heights and the thickness of towers are measured on photos of 1879, 2009 and 2018 (2 m or so off); no photo shows the north and the inner wall well, there they are a guess. Pure: the city's list and the worker use it. */
import type { ByHand } from '../../../../world/valley/byhand';
import type { P } from '../../../brick/mesh';
export type Block = 'west' | 'south' | 'low' | 'north' | 'east';
/** x, z, top of the parapet, ground outside */
export type Stop = [number, number, number, number];
export interface Line {
  id: Block;
  /** seen from outside from left to right */ p: Stop[];
  /** 0 whole to 1 a ruin */ worn: number;
  /** climbs in level pieces about so long */ step?: number;
  /** share of its merlons that still stand */ teeth?: number;
}
export const THICK = 2.6,
  WALK = 1.7;
export const LINES: Line[] = [
  {
    id: 'west',
    worn: 0.35,
    step: 13,
    teeth: 0.5,
    p: [
      [5261.9, 2002.2, 39, 29],
      [5268.8, 2010.3, 40.5, 32],
      [5261.4, 2047.1, 43.5, 32],
      [5259, 2051, 43.5, 30],
    ],
  },
  {
    id: 'south',
    worn: 0.15,
    p: [
      [5273, 2062, 53, 40],
      [5284.8, 2061.5, 54.8, 44],
      [5297.1, 2071.8, 55.5, 47],
      [5304.7, 2076, 56.6, 48.4],
      [5330, 2090.2, 58, 49.6],
      [5335.4, 2094.6, 58.6, 49.2],
      [5360, 2100, 58.4, 50],
      [5386.6, 2105.8, 57.4, 47.4],
      [5391, 2107.1, 57.2, 46.6],
    ],
  },
  {
    id: 'south',
    worn: 0.6,
    step: 5,
    teeth: 0.55,
    p: [
      [5391, 2107.1, 57.4, 46.6],
      [5396.4, 2108.7, 57, 45.5],
      [5409, 2115.2, 55.8, 42],
      [5415.6, 2119.9, 54, 39.5],
      [5418.6, 2125.8, 52.4, 37.5],
      [5417.6, 2131.9, 49.5, 35.5],
      [5413.2, 2146.6, 43.8, 30.5],
      [5408.2, 2163.8, 36, 24],
      [5404.5, 2172, 32.5, 21],
    ],
  },
  {
    id: 'low',
    worn: 0.08,
    p: [
      [5403.5, 2176.5, 29.6, 20],
      [5407.5, 2175.9, 29.4, 19],
      [5440, 2179.7, 28, 17.4],
      [5470, 2183.3, 26.8, 15.5],
    ],
  },
  {
    id: 'low',
    worn: 0.3,
    p: [
      [5485, 2182.5, 26.6, 15],
      [5502.6, 2166.1, 26, 16.3],
      [5510.5, 2165.9, 25.6, 15.6],
    ],
  },
  {
    id: 'low',
    worn: 0.55,
    p: [
      [5511.5, 2172, 25.4, 14],
      [5510.5, 2163.9, 25, 15.6],
      [5523.8, 2147.9, 22.6, 16.4],
    ],
  },
  {
    id: 'east',
    worn: 0.45,
    p: [
      [5603.5, 1934, 45.8, 38.4],
      [5600.7, 1929.6, 46, 39],
      [5593.7, 1915.9, 46.8, 40],
      [5581.6, 1889.1, 45.6, 38],
    ],
  },
  {
    id: 'north',
    worn: 0.55,
    p: [
      [5579.5, 1885.5, 45.4, 38],
      [5575.5, 1887.4, 45.6, 38.2],
      [5563.9, 1896.1, 47.2, 41.4],
      [5557.3, 1898.5, 48, 42.2],
      [5540.5, 1903.4, 49, 43.5],
      [5500, 1915.6, 50.8, 45],
      [5463.8, 1932.9, 53.4, 47.8],
      [5428.6, 1951.4, 56, 50],
      [5413.6, 1961.7, 58, 51.8],
      [5402.8, 1971.8, 60.4, 53.6],
      [5397.4, 1968.4, 59.6, 52],
      [5386.8, 1975.7, 60.4, 53],
      [5386.3, 1984.8, 61.4, 56],
      [5384.6, 1989.9, 60.4, 57.2],
    ],
  },
  {
    id: 'west',
    worn: 0.7,
    p: [
      [5334.2, 2031.4, 63.4, 59.7],
      [5327.1, 2036.9, 63.4, 58.8],
      [5320.9, 2030.9, 62.4, 55.7],
      [5292.1, 2050, 55.6, 47.8],
      [5281.6, 2052.7, 53.6, 43.5],
      [5276, 2057, 53, 42],
    ],
  },
  {
    id: 'east',
    worn: 0.75,
    p: [
      [5397.5, 2093.5, 56.6, 49.8],
      [5402, 2088.8, 56.4, 51.4],
      [5440, 2037.9, 55.8, 51.3],
      [5445.6, 2031.1, 55.6, 51],
      [5471.2, 2012.1, 51.4, 47.8],
    ],
  },
  {
    id: 'east',
    worn: 0.3,
    step: 9,
    p: [
      [5590.7, 2069.1, 22.4, 17],
      [5606.5, 2084.6, 18.2, 11],
      [5625.2, 2090.9, 14.6, 7.4],
      [5651, 2093.6, 12.4, 5],
    ],
  },
];
export interface Drum {
  id: Block;
  c: P;
  /** radius at the top */ r: number;
  top: number;
  g: number;
  worn: number;
  teeth?: number;
  /** split open: at which angle (0 south, on to the east), and held by steel bands since */ crack?: number;
  /** a last piece of its upper storey: at which angle, how high */ spike?: [number, number];
}
export const DRUMS: Drum[] = [
  { id: 'west', c: [5259, 2051], r: 3, top: 45, g: 30, worn: 0.15, teeth: 0.5 },
  { id: 'west', c: [5273, 2062], r: 9.7, top: 52.8, g: 33, worn: 0.3, teeth: 0.35, crack: -0.96 },
  { id: 'west', c: [5279, 2058], r: 3.7, top: 57, g: 40, worn: 0.35 },
  { id: 'south', c: [5300, 2074.5], r: 4.3, top: 59.4, g: 46.5, worn: 0.25 },
  { id: 'south', c: [5332.5, 2094], r: 4.1, top: 60.4, g: 48, worn: 0.2 },
  { id: 'south', c: [5397.5, 2093.5], r: 3.6, top: 59.6, g: 49.5, worn: 0.3, spike: [-0.5, 3.4] },
  { id: 'low', c: [5403.5, 2176.5], r: 4.5, top: 33, g: 17.6, worn: 0.15 },
  { id: 'low', c: [5478.3, 2190], r: 10.4, top: 27, g: 11, worn: 0.12 },
  { id: 'low', c: [5514.3, 2174.5], r: 4, top: 27.4, g: 12, worn: 0.3 },
  { id: 'east', c: [5605.2, 1935], r: 6.2, top: 48, g: 36.5, worn: 0.3 },
  { id: 'east', c: [5579.5, 1884], r: 4.2, top: 47.6, g: 36, worn: 0.3 },
  { id: 'east', c: [5443.5, 2035], r: 3, top: 56.8, g: 50.4, worn: 0.7 },
];
/** For every corner how far one goes sideways to stay a metre outside both walls that meet there. */
export function corners(p: readonly (readonly number[])[]): P[] {
  const way = p.slice(1).map((b, i): P => {
    const l = Math.hypot(b[0] - p[i][0], b[1] - p[i][1]);
    return [-(b[1] - p[i][1]) / l, (b[0] - p[i][0]) / l];
  });
  return p.map((_, i) => {
    const a = way[Math.max(0, i - 1)],
      b = way[Math.min(way.length - 1, i)],
      q = Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]);
    return [(a[0] + b[0]) / q, (a[1] + b[1]) / q];
  });
}
/** What the map's own houses and walls have to leave free. */
export const HISSAR: ByHand[] = [
  ...LINES.flatMap((l, n) => {
    const m = corners(l.p),
      q = (i: number, d: number) => [l.p[i][0] + m[i][0] * d, l.p[i][1] + m[i][1] * d];
    return l.p.slice(1).map((_, i) => ({ id: `hissar_wall_${n}_${i}`, p: [...q(i, 0.9), ...q(i + 1, 0.9), ...q(i + 1, -THICK), ...q(i, -THICK)] }));
  }),
  ...DRUMS.map((t, i) => ({
    id: `hissar_tower_${i}`,
    p: Array.from({ length: 20 }, (_, k) => [
      t.c[0] + Math.sin((k * Math.PI) / 10) * (t.r + 1),
      t.c[1] + Math.cos((k * Math.PI) / 10) * (t.r + 1),
    ]).flat(),
  })),
];
