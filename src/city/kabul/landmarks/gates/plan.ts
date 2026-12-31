/**
 * The street gate of Kabul Zoo and the south gate of Kabul University.
 * Zoo: place, office and fountain ring from OpenStreetMap and the satellite picture of October 2022; the front after a photo of 2009 (Masoud
 * Akbari, CC BY-SA 3.0) and a traveller's of 2016, both only looked at; sizes from the people in them (1.7 m). Colours are those of 2016.
 * University: a news photo of 2022 shows its name plate, round corners, the wall and a concrete roof over the way in. It does not say which gate. Light,
 * hill and roof fit only this one: on the satellite picture the wall opens like a funnel here, with a white bar 11 m behind it.
 * The avenue behind it: 650 m, straight, tar-grey under closed rows of tall trees on both satellite pictures of 2022; its width is measured. Kerbs and clipped hedges as on a
 * photo of 2007 of an avenue of this university (Colleen Taugher, CC BY 2.0, only looked at), perhaps not this one. Guesses: every single tree and its kind.
 * Guesses: that the same wall goes on away from the gates (its line is the map's), the back of both, the west corner of the university gate (as the photographed one), how the leaves of its gate stand, the office's inside.
 * Left out: all writing (signs, plates, notices), guards, the board's coat of arms.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import type { P } from '../../../brick/mesh';
/** A place along a wall: x along it to the right as seen from the street, d out to the street. */
const axes =
  (o: P, right: P) =>
  (x: number, d: number): P => [o[0] + right[0] * x - right[1] * d, o[1] + right[1] * x + right[0] * d];
/** Height at x between points x, y. */
const along = (l: number[]) => (x: number) => {
  let i = 0;
  while (i < l.length - 4 && x > l[i + 2]) i += 2;
  const t = Math.min(1, Math.max(0, (x - l[i]) / (l[i + 2] - l[i])));
  return l[i + 1] + (l[i + 3] - l[i + 1]) * t;
};
/** Middle of the double gate; seen from the street its right is the west. */
export const ZOO: P = [2159.5, 1512.2],
  zoo = axes(ZOO, [-0.99856, -0.05362]),
  zooY = along([
    -214, 16.2, -190, 16.3, -160, 16.55, -130, 16.66, -90, 16.56, -70, 16.64, -50, 16.85, -31, 17.03, -11, 17.16, 1.5, 17.2, 14, 17.12, 30, 17.05, 40,
    16.98, 50, 16.89, 60, 16.75, 70, 16.54, 80, 16.28, 90, 15.99, 100, 15.71, 110, 15.51, 120, 15.41, 137, 15.42,
  ]),
  /** the wall runs from path to path */ ZOO_WALL = [-214, 137],
  /** ticket office: from, to, depth */ OFFICE = {
    x0: 3.6,
    x1: 13.8,
    deep: 5.2,
  };
/** Middle of the fountain ring. */
export const RING: P = [2159.3, 1553],
  POOL = 3.6,
  /** the bronze lion inside: place, base */ MARJAN = {
    at: [2159.4, 1541.4] as P,
    y: 17.42,
  };
export const CAMPUS: P = [120.4, 1348.6],
  campus = axes(CAMPUS, [0.99781, 0.0661]),
  campusY = along([
    -180, 25.08, -160, 25.12, -140, 25.14, -120, 24.94, -100, 24.67, -80, 24.52, -60, 24.56, -40, 24.6, -20, 24.55, 0, 24.47, 10, 24.33, 30, 24.11,
    60, 23.86, 100, 23.63, 140, 23.41, 160, 23.22, 180, 22.94,
  ]),
  CAMPUS_WALL = 180,
  /** half the mouth, half the way in, its depth, from where the roof stands */ MOUTH = 11,
  WAY = 4.5,
  DEEP = 8.4;
/** The avenue's middle line from the gate northwards. */
const LINE: P[] = [[119, 1334.5], [102.8, 1188.2], [88.9, 1037], [72.4, 858.3], [57.8, 700.4]], // prettier-ignore
  TAR = 3.5,
  /** every 23 m: metres from the gate, height of the ground 7 m to the west, on the line, 7 m to the east */ RISE = [0, 24.53, 24.51, 24.43, 24, 24.75, 24.75, 24.70, 48, 25.14, 25.14, 25.12, 72, 25.73, 25.72, 25.67, 96, 26.27, 26.24, 26.13, 120, 26.57, 26.54, 26.36, 144, 26.43, 26.41, 26.37, 159, 25.84, 25.90, 25.98, 183, 24.73, 24.86, 24.88, 207, 24.70, 24.71, 24.46, 231, 25.84, 25.87, 25.93, 255, 27.06, 27.12, 27.20, 279, 27.55, 27.30, 26.90, 299, 27.37, 26.96, 26.48, 323, 26.83, 26.44, 25.89, 347, 26.89, 26.45, 25.95, 371, 27.33, 27.18, 26.89, 395, 28.10, 28.12, 28.02, 419, 28.54, 28.47, 28.30, 443, 28.74, 28.50, 28.02, 467, 29.28, 29.09, 28.81, 490, 29.76, 29.84, 29.83, 514, 30.23, 30.43, 30.47, 538, 30.40, 30.67, 30.91, 562, 30.12, 30.53, 30.78, 586, 29.59, 29.94, 30.24, 610, 29.05, 29.18, 29.32, 634, 28.39, 28.47, 28.33]; // prettier-ignore
/** A place s metres up the avenue, o to the east of its middle. */
export function avenue(s: number, o: number): P {
  for (let i = 0; ; i++) {
    const [a, b] = [LINE[i], LINE[i + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s > l && i < LINE.length - 2) {
      s -= l;
      continue;
    }
    const [x, z] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    return [a[0] + x * s - z * o, a[1] + z * s + x * o];
  }
}
export function avenueY(s: number, o: number) {
  let i = 0;
  while (i < RISE.length - 8 && s > RISE[i + 4]) i += 4;
  const t = Math.min(1, Math.max(0, (s - RISE[i]) / (RISE[i + 4] - RISE[i]))),
    at = (k: number) => RISE[i + k] + (RISE[i + 4 + k] - RISE[i + k]) * t,
    e = Math.min(1.8, Math.abs(o) / 7);
  return at(2) + (at(o < 0 ? 1 : 3) - at(2)) * e;
}
const LONG = 632,
  /** ways that open into it on both sides: where, half as wide */ WAYS = [
    [9, 4], [236, 3.5], [267, 4], [300, 3.5], [385, 2], [411, 3.5], [500, 2], [514, 2], [555, 4], [567, 5], [581, 2], [628, 5],
  ]; // prettier-ignore
/** The stretches between those ways. */
export const SPANS = WAYS.slice(1).map(([s, w], i): P => [WAYS[i][0] + WAYS[i][1], s - w]);
/** Middle of the hedges beside it, half as wide. */
export const HEDGE = [5, 0.45];
const strip = (o0: number, o1: number, at: number[]) => [...at.flatMap((s) => avenue(s, o0)), ...at.reverse().flatMap((s) => avenue(s, o1))],
  knees = () =>
    LINE.slice(1, -1)
      .reduce((l, p) => [...l, l[l.length - 1] + Math.hypot(p[0] - LINE[l.length - 1][0], p[1] - LINE[l.length - 1][1])], [0])
      .concat(LONG),
  hash = (a: number, b: number) => Math.abs(Math.sin(a * 127.1 + b * 311.7) * 43758.5453) % 1;
/** Two rows on either side, crown to crown: s, o, height, pine or not. */
const GROWN = [-13.5, -7.4, 7.4, 13.5].flatMap((o, k) =>
  Array.from({ length: Math.floor((LONG - 24) / 9) }, (_, i): [number, number, number, boolean] => {
    const s = 22 + i * 9 + (hash(i, k) - 0.5) * 4 + (k & 1) * 4.5;
    /* dark green in winter too: mostly on the east side, 370 to 570 m up */ return [
      s, o + (hash(k, i) - 0.5) * 1.6, 9 + hash(i + 7, k) * 4.5, hash(i, k + 9) < (o > 0 && s > 370 && s < 570 ? 0.6 : 0.12),
    ]; // prettier-ignore
  }).filter(([s]) => WAYS.every(([w, half]) => Math.abs(s - w) > half + 1)),
);
export const AVENUE_PINES = GROWN.filter((t) => t[3]).map(([s, o, h]): [number, number, number, number] => {
  const p = avenue(s, o);
  return [p[0], avenueY(s, o) - 0.05, p[1], h];
});
const box = (f: (x: number, d: number) => P, x0: number, x1: number, d0: number, d1: number) => [f(x0, d0), f(x1, d0), f(x1, d1), f(x0, d1)].flat(),
  ring = (c: P, r: number, n = 12) =>
    Array.from({ length: n }, (_, i) => [c[0] + Math.sin((i / n) * 6.28319) * r, c[1] + Math.cos((i / n) * 6.28319) * r]).flat();
/** Walls of both grounds on the open map (ways 199999770 and 784170240). */
const CAMPUS_RING = [
    -342.9, 1318.6, 119, 1345.7, 651.1, 1380.9, 764, 1385.4, 871.3, 1389.7, 1070.1, 1397.5, 1070.6, 1392.3, 1081, 1270.6, 988.8, 1069.3, 979.1,
    1048.3, 878.9, 802.1, 873.4, 788.3, 765.3, 514.3, 726.4, 517, 710.2, 512.9, 63.2, 572.9, 31, 575.9, -446.2, 620.4, -554.7, 630.5, -558.6, 635.5,
    -520.3, 1051.1, -506.6, 1205.2, -500.8, 1262.2, -488.8, 1299.4, -363.7, 1307.1, -342.9, 1318.6,
  ],
  ZOO_RING = [
    2486.4, 1572.9, 2526.7, 1537.7, 2524.5, 1530.7, 2460.5, 1530.5, 2431.3, 1529, 2412.8, 1526.3, 2388, 1526.8, 2276.8, 1519.2, 2165.9, 1512.6,
    2157.3, 1512.1, 2056, 1506.7, 2020.5, 1504.3, 2011, 1517, 1999.4, 1525.8, 1986.6, 1531.2, 1977, 1532, 1963.5, 1551.3, 1959.9, 1556.3, 1956.3,
    1560.2, 1981.4, 1577.1, 2018.1, 1628.2, 2057.6, 1682.7, 2086.2, 1661.3, 2095.8, 1655.7, 2107.1, 1649.8, 2119, 1644.9, 2133.7, 1642, 2195.8,
    1632.3, 2209.9, 1629.8, 2317.7, 1609, 2371.3, 1598.3, 2379.7, 1597.2, 2389.6, 1596.7, 2394.4, 1597.7, 2398, 1600.8, 2400.8, 1608.1, 2405, 1613.7,
    2407.3, 1614.8, 2410.1, 1615.4, 2417, 1614.5, 2424, 1612.8, 2430.6, 1609.6, 2439.8, 1604.9, 2452.8, 1598.6, 2457.7, 1595.9, 2461.2, 1594.5,
    2490.2, 1584.7, 2486.4, 1572.9,
  ];
export const GATES: ByHand[] = [
  /* zoo: the wall left and right, its office; the small door stays open */
  { id: 'zoo wall east', p: box(zoo, ZOO_WALL[0], 2.47, -0.6, 0.3) },
  { id: 'zoo wall west', p: box(zoo, 3.5, ZOO_WALL[1], -0.6, 0.3) },
  { id: 'zoo office', p: box(zoo, OFFICE.x0, OFFICE.x1, -OFFICE.deep, 0.3) },
  { id: 'zoo stone lion east', p: box(zoo, -5.75, -2.7, 0, 1.2) },
  { id: 'zoo stone lion west', p: box(zoo, 3.9, 7.15, 0, 1.2) },
  {
    id: 'zoo way',
    wall: ZOO_RING,
    p: [...zoo(-3.4, 0), ...zoo(3.6, 0), RING[0] - 8.6, RING[1], ...[RING[0] - 5, RING[1] + 7, RING[0] + 5, RING[1] + 7], RING[0] + 8.6, RING[1]],
    walk: true,
  },
  { id: 'zoo pool', p: ring(RING, POOL + 0.35) },
  {
    id: 'zoo lion',
    p: [
      MARJAN.at[0] - 1.5,
      MARJAN.at[1] - 0.9,
      MARJAN.at[0] + 1.5,
      MARJAN.at[1] - 0.9,
      MARJAN.at[0] + 1.5,
      MARJAN.at[1] + 0.9,
      MARJAN.at[0] - 1.5,
      MARJAN.at[1] + 0.9,
    ],
  },
  /* university */
  { id: 'campus wall west', p: box(campus, -CAMPUS_WALL, -MOUTH, -0.5, 0.3) },
  { id: 'campus wall east', p: box(campus, MOUTH, CAMPUS_WALL, -0.5, 0.3) },
  {
    id: 'campus corner west',
    p: [
      ...campus(-MOUTH, 0.2),
      ...campus(-6.3, -1.7),
      ...campus(-WAY, -6.5),
      ...campus(-WAY, -DEEP - 2.9),
      ...campus(-WAY - 0.8, -DEEP - 2.9),
      ...campus(-WAY - 0.8, -6.5),
      ...campus(-7, -2.4),
      ...campus(-MOUTH, -0.6),
    ],
  },
  {
    id: 'campus corner east',
    p: [
      ...campus(MOUTH, 0.2),
      ...campus(6.3, -1.7),
      ...campus(WAY, -6.5),
      ...campus(WAY, -DEEP - 2.9),
      ...campus(WAY + 0.8, -DEEP - 2.9),
      ...campus(WAY + 0.8, -6.5),
      ...campus(7, -2.4),
      ...campus(MOUTH, -0.6),
    ],
  },
  {
    id: 'campus mouth',
    wall: [...campus(CAMPUS_WALL, -0.2), ...CAMPUS_RING.slice(4), ...campus(-CAMPUS_WALL, -0.2)],
    p: [
      ...campus(MOUTH, 0),
      ...campus(WAY, -6.5),
      ...campus(WAY, -DEEP - 6),
      ...campus(-WAY, -DEEP - 6),
      ...campus(-WAY, -6.5),
      ...campus(-MOUTH, 0),
    ],
    walk: true,
  },
];
export const GATE_YARDS: Yard[] = [
  /* no walled yards or field walls by rule in the two grounds, nor on the strip before the university */ {
    p: CAMPUS_RING,
  },
  { p: ZOO_RING },
  /* a broad tree behind the small door, as on the photo of 2016 */ {
    p: box(zoo, 3.5, 14, -13, -6),
    trees: [zoo(8, -9.5)[0], zooY(8), zoo(8, -9.5)[1], 5, 1.75],
  },
  { p: box(campus, -300, 300, -4, 26) },
  {
    p: [...zoo(-3.4, -0.2), ...zoo(3.6, -0.2), RING[0] - 6, RING[1] - 8, ...ring(RING, 8.6).slice(18), ...ring(RING, 8.6).slice(0, 10)],
    roads: 'gone',
    lay: [
      {
        s: 'slab',
        p: [...zoo(-2.2, -0.2), ...zoo(3.4, -0.2), RING[0] - 5.5, RING[1] - 6, RING[0] + 5.5, RING[1] - 6],
      },
      { s: 'slab', p: ring(RING, 8.6) },
    ],
  },
  {
    p: [
      ...campus(MOUTH, 0),
      ...campus(WAY, -6.5),
      ...campus(WAY, -DEEP - 5),
      ...campus(-WAY, -DEEP - 5),
      ...campus(-WAY, -6.5),
      ...campus(-MOUTH, 0),
    ],
    roads: 'gone',
    lay: [
      {
        s: 'slab',
        p: [...campus(-MOUTH, 0), ...campus(MOUTH, 0), ...campus(WAY, -6.5), ...campus(-WAY, -6.5)],
      },
      { s: 'slab', p: box(campus, -WAY, WAY, -DEEP - 5, -6.5) },
    ],
  },
  /* the avenue: its trees, then the tar in its middle */ {
    p: strip(-17, 17, [1, ...knees().slice(1)]),
    trees: GROWN.filter((t) => !t[3]).flatMap(([s, o, h], i) => {
      const p = avenue(s, o);
      /* 5: MULBERRY of world/trees.ts, a broad crown without blossom; 0: poplar */ return [
        p[0],
        avenueY(s, o),
        p[1],
        i % 4 ? 5 : 0,
        i % 4 ? h / 5.5 : h / 11,
      ];
    }),
  },
  {
    p: strip(-TAR - 0.3, TAR + 0.3, knees()),
    roads: 'gone',
    lay: knees().slice(1).map((s, i) => ({ s: 'tar' as const, p: strip(-TAR, TAR, [knees()[i], s]) })), // prettier-ignore
    kerbs: SPANS.flatMap(([a, b]) => [-1, 1].map((e) => [avenue(a, e * (TAR + 0.1)), avenue(b, e * (TAR + 0.1))].flat())),
    shut: SPANS.flatMap(([a, b]) => [-1, 1].map((e) => strip(e * (HEDGE[0] - HEDGE[1]), e * (HEDGE[0] + HEDGE[1]), [a, b]))),
  },
];
/** Dark pines behind the zoo's wall, as on both photos: x, y, z, height. */
export const PINES = (
  [
    [-9, -5, 11],
    [-15, -7, 13],
    [-24, -6, 12],
    [17, -6, 12],
    [27, -7, 11],
  ] as const
).map(([x, d, h]): [number, number, number, number] => {
  const p = zoo(x, d);
  return [p[0], zooY(x) - 0.05, p[1], h];
});
