/**
 * The street gate of Kabul Zoo and the south gate of Kabul University.
 * Zoo: place, paved throat, office and fountain ring from OpenStreetMap and the satellite picture of October 2022; the front after a photo of 2009 (Masoud
 * Akbari, CC BY-SA 3.0) and a traveller's of 2016, both only looked at; sizes from the people in them (1.7 m). Colours are those of 2016.
 * University: a news photo of 2022 shows its name plate, round corners, the wall and a concrete roof over the way in. It does not say which gate. Light,
 * hill and roof fit only this one: on the satellite picture the wall opens like a funnel here, with a white bar 11 m behind it.
 * Guesses: the back of both, the west corner of the university gate (as the photographed one), how the leaves of its gate stand, the office's inside.
 * Left out: all writing (signs, plates, notices), guards, the board's coat of arms.
 */
import type { ByHand } from "../../../../world/valley/byhand";
import type { Yard } from "../../../../world/valley/yard";
import type { P } from "../../../brick/mesh";
/** A place along a wall: x along it to the right as seen from the street, d out to the street. */
const axes =
  (o: P, right: P) =>
  (x: number, d: number): P => [
    o[0] + right[0] * x - right[1] * d,
    o[1] + right[1] * x + right[0] * d,
  ];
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
    -52, 16.79, -31, 17.03, -11, 17.16, 1.5, 17.2, 14, 17.15, 29, 17.12, 49,
    16.98, 60, 16.8,
  ]),
  /** the wall is built so far to both sides */ ZOO_WALL = 48,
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
    -90, 24.6, -60, 24.56, -40, 24.6, -20, 24.55, 0, 24.47, 10, 24.33, 30,
    24.11, 60, 23.82, 90, 23.55,
  ]),
  CAMPUS_WALL = 86,
  /** half the mouth, half the way in, its depth, from where the roof stands */ MOUTH = 11,
  WAY = 4.5,
  DEEP = 8.4;
const box = (
    f: (x: number, d: number) => P,
    x0: number,
    x1: number,
    d0: number,
    d1: number,
  ) => [f(x0, d0), f(x1, d0), f(x1, d1), f(x0, d1)].flat(),
  ring = (c: P, r: number, n = 12) =>
    Array.from({ length: n }, (_, i) => [
      c[0] + Math.sin((i / n) * 6.28319) * r,
      c[1] + Math.cos((i / n) * 6.28319) * r,
    ]).flat();
export const GATES: ByHand[] = [
  /* zoo: the wall left and right, its office; the small door stays open */
  { id: "zoo wall east", p: box(zoo, -ZOO_WALL, 2.47, -0.6, 0.3) },
  { id: "zoo wall west", p: box(zoo, 3.5, ZOO_WALL, -0.6, 0.3) },
  { id: "zoo office", p: box(zoo, OFFICE.x0, OFFICE.x1, -OFFICE.deep, 0.3) },
  { id: "zoo throat", p: box(zoo, -2.6, 14.5, 0, 9), walk: true },
  {
    id: "zoo way",
    p: [
      ...zoo(-3.4, 0),
      ...zoo(3.6, 0),
      RING[0] - 8.6,
      RING[1],
      ...[RING[0] - 5, RING[1] + 7, RING[0] + 5, RING[1] + 7],
      RING[0] + 8.6,
      RING[1],
    ],
    walk: true,
  },
  { id: "zoo pool", p: ring(RING, POOL + 0.35) },
  {
    id: "zoo lion",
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
  { id: "campus wall west", p: box(campus, -CAMPUS_WALL, -MOUTH, -0.5, 0.3) },
  { id: "campus wall east", p: box(campus, MOUTH, CAMPUS_WALL, -0.5, 0.3) },
  {
    id: "campus corner west",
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
    id: "campus corner east",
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
    id: "campus mouth",
    p: [
      ...campus(-MOUTH, 7),
      ...campus(MOUTH, 7),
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
  {
    p: box(zoo, -2.6, 14.5, 0.2, 8.6),
    roads: "gone",
    lay: [{ s: "slab", p: box(zoo, -2.6, 14.5, 0.2, 8.6) }],
  },
  {
    p: [
      ...zoo(-3.4, -0.2),
      ...zoo(3.6, -0.2),
      RING[0] - 6,
      RING[1] - 8,
      ...ring(RING, 8.6).slice(18),
      ...ring(RING, 8.6).slice(0, 10),
    ],
    roads: "gone",
    lay: [
      {
        s: "slab",
        p: [
          ...zoo(-2.2, -0.2),
          ...zoo(3.4, -0.2),
          RING[0] - 5.5,
          RING[1] - 6,
          RING[0] + 5.5,
          RING[1] - 6,
        ],
      },
      { s: "slab", p: ring(RING, 8.6) },
    ],
  },
  {
    p: [
      ...campus(-MOUTH, 6.6),
      ...campus(MOUTH, 6.6),
      ...campus(MOUTH, 0),
      ...campus(WAY, -6.5),
      ...campus(WAY, -DEEP - 5),
      ...campus(-WAY, -DEEP - 5),
      ...campus(-WAY, -6.5),
      ...campus(-MOUTH, 0),
    ],
    roads: "gone",
    lay: [
      { s: "slab", p: box(campus, -MOUTH, MOUTH, 0, 6.6) },
      {
        s: "slab",
        p: [
          ...campus(-MOUTH, 0),
          ...campus(MOUTH, 0),
          ...campus(WAY, -6.5),
          ...campus(-WAY, -6.5),
        ],
      },
      { s: "slab", p: box(campus, -WAY, WAY, -DEEP - 5, -6.5) },
    ],
  },
];
/** Dark pines behind the zoo's wall, as on both photos: x, y, z, height. */
export const PINES = (
  [
    [-9, -5, 11],
    [-15, -7, 13],
    [-24, -6, 12],
    [6.5, -9, 10],
    [17, -6, 12],
    [27, -7, 11],
  ] as const
).map(([x, d, h]): [number, number, number, number] => {
  const p = zoo(x, d);
  return [p[0], zooY(x) - 0.05, p[1], h];
});
