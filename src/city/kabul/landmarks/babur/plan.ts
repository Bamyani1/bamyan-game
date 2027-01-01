/** Babur's Gardens (Bagh-e Babur) in metres of their own: s uphill along the water channel, v to the right of it. Walls, houses, paths and the reservoir from OpenStreetMap, terraces and trees from the open satellite picture of 2022, heights from photos, shadows and the ground map. Pure: workers use it too. */
import { KIND } from '../../../../world/plots';
import type { ByHand } from '../../../../world/valley/byhand';
import { rising, type Yard } from '../../../../world/valley/yard';
import GROWN from './trees.json';
export type Q = [number, number];
export const O: Q = [2314.9, 2371.8],
  U: Q = [0.96928, -0.24597];
export const toWorld = (s: number, v: number): Q => [O[0] + U[0] * s - U[1] * v, O[1] + U[1] * s + U[0] * v];
export const toOwn = (x: number, z: number): Q => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (z - O[1]) * U[0] - (x - O[0]) * U[1]];
const world = (p: Q[]) => p.flatMap(([s, v]) => toWorld(s, v));
export const quad = (s0: number, s1: number, v0: number, v1: number): Q[] => [
  [s0, v0],
  [s1, v0],
  [s1, v1],
  [s0, v1],
];
/** The outer wall: inside is on the right of each line. */
export const NORTH: Q[] = [
  [-54.7, -147.9],
  [194.6, -138.3],
  [295, -133.1],
  [300.5, -53.6],
  [368.8, -58],
  [373.5, 52.8],
  [328.8, 52.9],
  [324.8, 81.6],
];
/** Ground 5 m outside of it, every 10 m or so, from the ground map. */
export const OUT: number[][] = [[16.6, 16.5, 16.8, 17.3, 18.0, 18.9, 19.9, 20.9, 21.9, 22.9, 23.9, 24.9, 25.9, 26.9, 27.8, 28.7, 29.5, 30.4, 31.2, 32.1, 33.1, 34.5, 35.9, 37.0, 37.9, 39.0], [39.1, 40.3, 41.7, 43.4, 45.4, 47.6, 51.5, 52.3, 49.6, 50.8, 53.1], [54.9, 52.2, 49.7, 47.7, 46.6, 46.1, 45.9, 45.9, 45.2], [44.8, 46.3, 46.9, 48.1, 49.5, 51.1, 52.4, 53.7], [54.7, 54.4, 54.1, 53.9, 53.8, 53.7, 53.8, 53.9, 54.1, 54.3, 54.6, 54.9], [55.1, 53.3, 51.6, 49.7, 48.0], [48.6, 48.8, 48.9, 49.1]];
export const WEST: Q[] = [
  [-57.5, -30.4],
  [-57, -49.2],
  [-54.7, -147.9],
];
export const SOUTH: Q[] = [
  [247.4, 154.1],
  [-37.5, 149.1],
  [-37.2, 53.7],
  [-36, 19.4],
];
/** Ground just outside the long south wall, every 10 m from SOUTH[0] on: up to 3 m under the terraces. */
export const BELOW = [36.8, 35.5, 34.2, 32.9, 31.7, 30.5, 29.3, 28.1, 26.9, 25.8, 24.7, 23.7, 22.8, 22.2, 21.6, 21.5, 21.3, 21.0, 20.6, 20.1, 19.7, 19.4, 19.2, 19.1, 18.8, 18.8, 18.6, 18.5, 18.4];
/** the swimming court beside the street */
export const COURT: Q[] = [
  [-39.5, 149.2],
  [-54.6, 146.8],
  [-62.9, 143.2],
  [-71.1, 138.9],
  [-78.4, 130.4],
  [-82.9, 124.2],
  [-88.5, 109.7],
  [-89.6, 76.5],
  [-83.7, 76.9],
  [-84.1, 51.1],
  [-37.2, 53.7],
];
/** Terrace walls from the street up: s, height above it at the channel, metres it rises per metre of v. Every second one shows in the picture of 2022, those between stand at even gaps (guess). */
export const TERRACES: [number, number, number][] = [
  [4.9, 19.7, -0.001],
  [23.7, 21, -0.004],
  [42.5, 22.3, -0.007],
  [61.2, 23.6, -0.009],
  [80, 24.9, -0.011],
  [98.8, 26.2, -0.011],
  [117.5, 27.4, -0.011],
  [136.3, 28.7, -0.011],
  [155, 30, -0.011],
  [174, 31.6, -0.011],
  [193, 33.1, -0.011],
  [211.7, 34.8, -0.011],
  [230.5, 36.4, -0.011],
  [249, 39, 0],
];
/** So far behind a wall's face the ground's own samples reach the upper height; the wall's deck covers what lies between. */
export const LATE = 2.4,
  DECK = 4.9;
type Knot = [s: number, y: number, side: number];
const LOWER: Knot[] = [[-60, 17.6, 0.001], [-36, 17.9, 0.002], [-28, 18.1, 0.002], ...steps([-28, 18.1, 0.002], TERRACES), [264, 39.05, 0]];
/** from the promenade to the wall below the hill */
const UPPER: Knot[] = [
  [264, 39.05, 0],
  [270, 39.3, -0.002],
  [270, 40.4, -0.005],
  [288, 40.6, -0.003],
  [288, 41.9, -0.002],
  [303, 43.2, 0],
  [319, 43.2, 0],
  [319, 46, 0],
  [345, 46.2, 0],
  [345, 48.9, 0],
  [358, 49, 0],
  [358, 51.3, 0],
  [376, 51.6, 0],
];
function steps(a: Knot, l: Knot[]): Knot[] {
  return l.flatMap((k, i) => {
    const p = i ? l[i - 1] : a;
    return [[k[0], p[1], p[2]] as Knot, k];
  });
}
export interface Region {
  p: Q[];
  k: Knot[];
}
const flat = (y: number): Knot[] => [
  [-100, y, 0],
  [400, y, 0],
];
export const POOL = { s0: 292.7, s1: 322, v0: -48.3, v1: -22.5, water: 43.95, rim: 44.35 };
/** Later ones win. */
/* where the ground outside is higher they reach 2.4 m past the wall, and a strip of earth outside covers what lies between */
export const REGIONS: Region[] = [
  { p: [[-59, -31], [-58.5, -49.2], [-56.2, -149.4], [20, -146.4], [40, -146.6], [194.6, -140.8], [266, -137], [266, 154.2], [-37.4, 149.2], [-36, 19.4], [-33.8, -31]], k: LOWER },
  { p: [[264, -52], [302.9, -56.2], [371.1, -60.5], [376, 55.2], [331, 55.4], [327, 90], [264, 90]], k: UPPER },
  /* the grove above the promenade, not in terraces */ { p: [[264, -137.1], [297.3, -135.4], [302.8, -53], [264, -52]], k: [[264, 39.05, 0], [268, 39.4, -0.004], [284, 41, -0.03], [300, 42.6, -0.04]] },
  { p: quad(290.6, 326.6, -51, -20.4), k: flat(43) },
  { p: [[303, 45.6], [333, 45.6], [331, 55.4], [327, 90], [303, 90]], k: [[303, 43.2, 0], [325, 44, 0], [335, 44, 0]] },
  /* behind the palace */ { p: [[322, 81], [338, 100], [328.6, 163], [262.4, 163], [262.4, 154]], k: [[262, 39, 0], [326, 45.5, 0]] },
  /* under the palace, and its court */ { p: [[264, 70.6], [272.2, 74.6], [323.4, 82.3], [322, 97], [329, 100.4], [321, 156.5], [260, 156], [260, 90]], k: flat(39) },
  { p: [[271, 94.4], [303.6, 98.6], [298.2, 141.4], [265.6, 137.4]], k: flat(40.7) },
  /* the inn and the swimming court by the street */ { p: [[-34, -30.4], [-34.6, 19.6], [-81.4, 17.7], [-79.8, -30.8]], k: flat(17.6) },
  { p: [[-39, 150.5], [-55, 148.2], [-63.6, 144.6], [-72.2, 140], [-79.8, 131.4], [-84.4, 124.8], [-90, 110], [-91, 75.2], [-85.2, 75], [-85.6, 50], [-36.8, 53.2]], k: flat(17.7) },
  { p: [[-36.4, 19.8], [-37.4, 53.2], [-83.6, 50.8], [-81.6, 18.2]], k: flat(17.5) },
];
const inside = (p: Q[], s: number, v: number) => {
  let c = false;
  for (let a = 0, b = p.length - 1; a < p.length; b = a++)
    if (p[a][1] > v !== p[b][1] > v && s < ((p[b][0] - p[a][0]) * (v - p[a][1])) / (p[b][1] - p[a][1]) + p[a][0]) c = !c;
  return c;
};
const at = (k: Knot[], s: number, v: number) => {
  let i = 0;
  while (i < k.length - 2 && s >= k[i + 1][0]) i++;
  const [a, b] = [k[i], k[i + 1]],
    t = Math.min(1, Math.max(0, (s - a[0]) / (b[0] - a[0] || 1)));
  return a[1] + (b[1] - a[1]) * t + (a[2] + (b[2] - a[2]) * t) * v;
};
/** Height as designed: it steps up right at each wall. */
export function level(s: number, v: number) {
  let y = 18;
  for (const r of REGIONS) if (inside(r.p, s, v)) y = at(r.k, s, v);
  return y;
}
export const lower = (s: number, v: number) => at(LOWER, s, v);
export const upper = (s: number, v: number) => at(UPPER, s, v);
const rise = (k: Knot[]): NonNullable<Yard['rise']> => {
  const y: number[] = [],
    side: number[] = [];
  k.forEach(([s, h, e], i) => {
    const wall = i + 1 < k.length && k[i + 1][0] === s,
      after = i > 0 && k[i - 1][0] === s;
    y.push(s + (wall ? LATE : after ? LATE + 0.01 : 0), h);
    side.push(e);
  });
  return { at: O, way: U, y, side, sharp: true };
};
/** The ground of the game there, as its samples have it. */
const RISES = REGIONS.map((r) => rise(r.k));
export function soil(s: number, v: number) {
  let y = 18;
  REGIONS.forEach((r, i) => {
    if (inside(r.p, s, v)) y = rising(RISES[i], ...toWorld(s, v));
  });
  return y;
}
/** Paths along the slope: middle, half width. */
export const PATHS: [number, number][] = [
  [-69.5, 1],
  [-13.3, 1.05],
  [13.4, 1.05],
  [83.5, 1],
];
export const PAVILION = { s0: 242.3, s1: 262.9, v0: -16.7, v1: 15.6 };
export const MOSQUE = { s0: 305.7, s1: 312.1, v0: -8.3, v1: 4 };
export const TOMB = { s0: 323.7, s1: 340.8, v0: -10.7, v1: 6.4 };
export const SCREEN = { s0: 330, s1: 335.7, v0: -4.3, v1: 0.9 };
/** A deck of slabs lies behind every second wall, a bed behind the others. */
export const slabs = (i: number) => i % 2 === 0;
/** Where the lower garden ends in the north and the south. */
export const northAt = (s: number) => (s < 194.6 ? -147.9 + ((s + 54.7) / 249.3) * 9.6 : -138.3 + ((s - 194.6) / 100.4) * 5.2),
  southAt = (s: number) => 149.1 + ((s + 37.5) / 293.8) * 5.2;
const ends = [...TERRACES.map((t) => t[0])];
const strips = PATHS.flatMap(([v, w], j) => {
  const o: Q[][] = [];
  let a = -30.5;
  for (const e of ends) {
    if (j % 3 === 0 || e < 240) o.push(quad(a, e - 0.02, v - w, v + w));
    a = e + DECK;
  }
  return o;
});
const bare = (...l: Q[][]) => l.map((p) => ({ s: 'bare' as const, p: world(p) })),
  under = (...l: Q[][]) => l.map((p) => ({ s: 'under' as const, p: world(p) }));
/** A path along a line, one convex piece for each part. */
const way = (w: number, ...l: Q[]) =>
  l.slice(1).map((b, i) => {
    const a = l[i],
      n = Math.hypot(b[0] - a[0], b[1] - a[1]),
      [x, y] = [((b[0] - a[0]) / n) * w, ((b[1] - a[1]) / n) * w];
    return [[a[0] + y - x * 0.4, a[1] - x - y * 0.4], [b[0] + y + x * 0.4, b[1] - x + y * 0.4], [b[0] - y + x * 0.4, b[1] + x + y * 0.4], [a[0] - y - x * 0.4, a[1] + x - y * 0.4]] as Q[];
  });
export const WINDING: Q[] = [
  [314.6, 12.4],
  [314.8, 22],
  [309.5, 33],
  [306.6, 46],
  [309.4, 54],
  [307.2, 64],
  [306.4, 76],
];
/** Outlines paved with split stone, and with marble; the mesh draws them (terraces.ts). */
export const PAVED: Q[][] = [
  ...strips,
  /* the lower square with its rows of trees */ quad(-10, -3.2, -12.2, 12.2),
  quad(-25.6, -23.4, -12.2, 12.2),
  quad(-19.4, -17.4, -12.2, 12.2),
  quad(-14.6, -12.8, -12.2, 12.2),
  quad(-33, -28.6, -64, 84),
  quad(-28, -19, 22, 34),
  quad(-28.6, -22, 35, 80),
  /* promenade, square of the pavilion, paths of the upper garden */ quad(253.9, 262, 18.6, 153),
  quad(262.9, 267, -20.3, 18.4),
  quad(253.9, 262.9, -20.3, -16.7),
  quad(253.9, 262.9, 15.6, 18.4),
  ...way(1, [263, -20.3], [259.6, -69], [257.4, -100], [256, -124]),
  quad(267, 269.98, 10.4, 12.4),
  quad(274.9, 287.98, 10.4, 12.4),
  quad(292.9, 318.98, 10.4, 12.4),
  ...way(0.8, ...WINDING),
  /* south of the tomb, off the picture of 2022 */ quad(329.6, 334.4, 12, 38.5),
  ...way(1.5, [262, 49.6], [269.9, 50.6]),
  ...way(1.3, [277.2, 53], [275.6, 70.4], [300, 74.2], [322, 77.6]),
  /* court of the palace, court of the inn, round the pool */ quad(273.5, 281.5, 96.4, 137.6),
  quad(281.5, 299, 98.8, 101.4),
  quad(281.5, 293.5, 112, 125),
  quad(293.5, 298, 101.4, 139),
  quad(-69.8, -35.4, -22, 9.9),
  quad(-69, -63.5, 85, 140.8),
  quad(-47.1, -41, 85, 142),
  quad(-63.5, -47.1, 85, 98.5),
  quad(-63.5, -47.1, 134, 142),
];
export const MARBLE: Q[][] = [
  /* marble floors round the mosque and below the tomb */ quad(303.4, 318.6, -9.6, -8.3),
  quad(312.1, 317.4, -8.3, 9.4),
  quad(303.4, 312.1, 4, 9.4),
  quad(325, 339.5, 6.6, 12),
];
const LAWN: Q[] = [...NORTH.slice(0, 7), [324.6, 82], [272.2, 74.6], [260, 90], [260, 157], [247.4, 154.1], [-37.5, 149.1], [-36, 19.4], [-33.5, -29.5], [-57.5, -30.4], [-57, -49.2]];
export const YARDS: Yard[] = [
  /* two yards for one region: the first makes the ground, the last paves and plants it */ ...REGIONS.map((r, i) => ({ p: world(r.p), rise: RISES[i], roads: 'gone' as const })),
  {
    p: world(LAWN),
    roads: 'gone',
    lawn: true,
    lay: [
      ...under(
        ...TERRACES.map(([s]) => quad(s - 0.3, s + DECK, northAt(s), southAt(s))),
        quad(269.7, 270 + DECK, -52, 71),
        quad(287.7, 288 + DECK, -52, 76.8),
        quad(318.7, 319 + DECK, -20.4, 48),
        quad(323.7, 324 + DECK, -51, -20.4),
        ...[345, 358].map((s) => quad(s - 0.3, s + DECK, -57, 52)),
        quad(319, 330, 43, 49),
        quad(-1.2, 249, -1.1, 1.1),
      ),
      ...bare(
        quad(289, 327, -52, -19),
        /* earth between the trees in the picture of 2022 */ quad(28, 60.6, 27, 60),
        quad(-28, 4, -64, -24),
        quad(-28, 3, 90, 146),
        quad(-50, -34, -140, -60),
      ),
      ...under(...PAVED, ...MARBLE),
    ],
    trees: GROWN.trees,
  },
  {
    /* the court of the palace */ p: world(REGIONS[7].p),
    lawn: true,
    lay: under(...PAVED.filter((p) => p[0][1] > 95 && p[0][0] > 270), [[271, 94.4], [274, 94.8], [268.6, 137.8], [265.6, 137.4]]),
    trees: [],
  },
  { p: world(REGIONS[8].p), roads: 'gone', lay: bare(quad(-69.8, -35.4, -22, 9.9)), trees: [] },
  { p: world(REGIONS[9].p), lawn: true, roads: 'gone', lay: bare(quad(-69, -41, 85, 142)), trees: [] },
  { p: world(REGIONS[10].p), roads: 'gone', lay: bare(quad(-81, -39, 21, 50.5)), trees: [] },
];
/** Judas trees in bloom: s, v, height. */
export const JUDAS = GROWN.judas as number[];
const solid = (id: string, p: Q[]): ByHand => ({ id: `babur ${id}`, p: world(p) }),
  box = (o: { s0: number; s1: number; v0: number; v1: number }) => quad(o.s0, o.s1, o.v0, o.v1);
/** The palace on three sides of its court, open to the west. */
export const PALACE: Q[] = [
  [272, 74.5],
  [323.5, 82.2],
  [322, 97],
  [330.5, 100.3],
  [322.5, 158],
  [262.3, 157],
  [263.8, 137.2],
  [298.5, 141.6],
  [303.9, 98.4],
  [269.2, 93.9],
];
/** The inn at the gate: outside and court. */
export const INN: Q[] = [
    [-33.5, -29.5],
    [-34.9, 19.6],
    [-82.2, 17.9],
    [-80.6, -31.2],
  ],
  INNER: Q[] = [
    [-34.4, -22],
    [-35.3, 10.9],
    [-70.9, 10],
    [-70.2, -22.8],
  ];
const RING: Q[] = [...NORTH.slice(0, 7), [324.8, 81.6], [323.5, 82.2], [322, 97], [336, 100.9], [326.6, 163.8], [259.6, 163.2], [260.2, 154.4], [247.4, 154.2], ...COURT, [-83.4, 51], [-82.2, 17.9], [-80.6, -31.2], [-57.5, -30.4], [-57, -49.2]];
export const BABUR: ByHand[] = [
  { id: 'babur', p: world(RING), walk: true, grow: KIND.lawn },
  solid('pavilion', box(PAVILION)),
  { ...solid('mosque', box(MOSQUE)), holy: 0 },
  { ...solid('tomb', box(TOMB)), holy: 0 },
  solid('reservoir', box(POOL)),
  solid('palace north', [PALACE[0], PALACE[1], PALACE[2], PALACE[8], PALACE[9]]),
  solid('palace east', [PALACE[2], PALACE[3], PALACE[4], PALACE[7], PALACE[8]]),
  solid('palace south', [PALACE[4], PALACE[5], PALACE[6], PALACE[7]]),
  solid('inn south', [INNER[1], INN[1], INN[2], INNER[2]]),
  solid('inn west', [INNER[2], INN[2], INN[3], INNER[3]]),
  solid('inn north', [INNER[3], INN[3], INN[0], INNER[0]]),
  solid('pool', quad(-62.9, -47.7, 99.1, 133.4)),
  solid('bath', quad(-80.7, -41.6, 53.8, 61.1)),
  solid('shed', [[201.7, -127], [222.9, -122.6], [220.4, -110.6], [199.1, -115.2]]),
  solid('hut', [[279.5, -113], [292, -117], [295, -106], [282.5, -102]]),
];
