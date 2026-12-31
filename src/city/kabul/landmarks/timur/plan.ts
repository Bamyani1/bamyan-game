/**
 * Timur Shah's tomb by the Kabul river: where it stands and how large it is.
 * Plan, storeys and drum: ground plan and section in the report of the Aga Khan Trust for Culture (2007), at 32 m across as in OpenStreetMap; its
 * other numbers agree (platform 7 m wide, drum ledge 15.5 m up). Fronts: read off a photo of 2023 (Qasimmirzaie, CC BY 4.0) whose camera was worked out,
 * the narrower fronts off photos of 2005 and 2009. Check: the shadow on the satellite picture of October 2022 fits within a metre.
 * Garden: walls, arcade, paving and trees after that picture and photos of 2007 and 2009.
 * The trees are mulberries, as in the first garden (the Trust's report and its page on Kabul).
 * Guesses: the walls in the south and east and their gate, the iron fences that keep the tomb shut, the stair to the crypt, the back rooms of the niches, the single trees, the stalls on the street.
 * Own axes: x to the building's east, z to its south, y over its floor.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Rise, Yard } from '../../../../world/valley/yard';
import { rising } from '../../../../world/valley/yard';
import type { P } from '../../../brick/mesh';
import GROWN from './trees.json';
export const MID: P = [4008.7, 822.6];
const TURN = (-12.7 * Math.PI) / 180,
  C = Math.cos(TURN),
  S = Math.sin(TURN);
export const toWorld = (x: number, z: number): P => [MID[0] + x * C - z * S, MID[1] + x * S + z * C];
/** Metres east and south of the tomb's middle, by the compass. */
export const by = (x: number, z: number): P => [MID[0] + x, MID[1] + z];
export const GROUND = 11.35,
  FLOOR = GROUND + 1.42,
  /** platform below the floor */ PLATFORM = -0.66;
/** Half the width of the walls, half the length of the main fronts; the same of the platform. */
export const WALL = { h: 16, m: 7 },
  BASE = { h: 23.3, m: 9.83 };
/** An octagon with four longer sides, against the clock from the north-east. */
export const octagon = (h: number, m: number): P[] => [[m, -h], [-m, -h], [-h, -m], [-h, m], [-m, h], [m, h], [h, m], [h, -m]];
/** The garden's ground, from the river street to the south wall. */
export const GARDEN: Rise = { at: MID, way: [0.625, 0.7806], y: [-118, 10.9, -101, 11, -60, 11.1, -26, GROUND, 26, GROUND, 52, 12] };
export const ground = (p: P) => rising(GARDEN, p[0], p[1]);
/** Corners of the garden wall, its outer side, by the compass from the tomb. */
export const CORNER: Record<'west' | 'north' | 'school' | 'bend' | 'east' | 'east2' | 'gate' | 'gate2' | 'south', P> = {
  west: by(-88.7, -61.9),
  north: by(-36.1, -104),
  school: by(18.6, -35.4),
  bend: by(24.5, -32.6),
  east: by(47.4, -23.6),
  east2: by(53.6, 0.8),
  gate: by(35.4, 13.8),
  gate2: by(44.6, 30),
  south: by(-6.8, 43.4),
};
/** How far along the river wall the gate stands, from the west corner. */
export const GATE = 30.2;
const { west, north, school, bend, east, east2, gate, gate2, south } = CORNER,
  RIM = [west, north, school, bend, east, east2, gate, gate2, south],
  go = (a: P, b: P, along: number, out = 0): P => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      x = (b[0] - a[0]) / l,
      z = (b[1] - a[1]) / l;
    return [a[0] + x * along + z * out, a[1] + z * along - x * out];
  };
export { go };
/** The pavement on the river street, where the stalls stand: so far out of the wall. */
export const STREET = 9,
  /** a neighbour's yard takes the last metres */ YARD = 9;
/** Depth of the arcade, and of the plain walls. */
export const ARCADE = 2.2,
  PLAIN = 0.55;
const strip = (a: P, b: P, w: number, w1 = -w) => [go(a, b, 0, w), go(b, a, 0, -w), go(b, a, 0, -w1), go(a, b, 0, w1)].flat(),
  door = go(west, north, GATE),
  corner = toWorld(...octagon(BASE.h, BASE.m)[1]);
/** What the map's own houses, walls and people have to leave free. */
export const TIMUR: ByHand[] = [
  { id: 'timur park', walk: true, p: [go(west, north, -1, STREET), go(north, west, YARD, -STREET), go(north, west, YARD), north, school, bend, east, east2, gate, gate2, south, west].flat() },
  { id: 'timur', holy: 0.5, p: octagon(WALL.h + 0.5, WALL.m + 0.2).flatMap(([x, z]) => toWorld(x, z)) },
  ...(
    [
      [west, go(west, north, GATE - 2), ARCADE],
      [go(west, north, GATE + 2), north, ARCADE],
      [north, school, ARCADE],
      [school, bend, PLAIN],
      [bend, east, PLAIN],
      [east, east2, PLAIN],
      [east2, gate, PLAIN],
      [gate, go(gate, gate2, 7.4), PLAIN],
      [go(gate, gate2, 11.2), gate2, PLAIN],
      [gate2, south, PLAIN],
      [south, west, PLAIN],
    ] as [P, P, number][]
  ).map(([a, b, w], i) => ({ id: `timur wall ${i}`, p: strip(a, b, 0.2, -w - 0.2) })),
];
export const PARK: Yard = {
  p: [go(west, north, -1, STREET), go(north, west, YARD, -STREET), go(north, west, YARD), ...RIM.slice(1), west].flat(),
  roads: 'gone',
  lawn: true,
  rise: GARDEN,
  lay: [
    { s: 'slab', p: [go(west, north, -1, STREET), go(north, west, YARD, -STREET), go(north, west, YARD), west].flat() },
    { s: 'slab', p: strip(door, corner, 1.3) },
    { s: 'slab', p: octagon(BASE.h + 2.6, BASE.m + 1.1).flatMap(([x, z]) => toWorld(x, z)) },
    { s: 'slab', p: [by(-14, 22), by(6, 22), by(3, 41), by(-6, 42), by(-12, 35)].flat() },
    { s: 'slab', p: strip(by(22, 6), go(gate, gate2, 9.3), 1.6) },
    { s: 'slab', p: strip(north, school, -ARCADE, -ARCADE - 2.2) },
  ],
  trees: (GROWN as P[] | number[][]).flatMap(([x, z, h]) => {
    const p = by(x, z),
      /* 5: MULBERRY of world/trees.ts, which workers can't load */ tall = h > 9.5;
    return [p[0], ground(p), p[1], tall ? 0 : 5, Math.min(1.4, h / (tall ? 12 : 8))];
  }),
};
/** Dark trees beside the steps and on the south side: x, y, z, height. */
export const PINES = ([[-12, -29.5, 6.5], [10.5, -36.5, 8], [6.6, -27.6, 6], [-6.4, -27.4, 6.6], [28.4, -6.8, 6.8], [27.8, 6.6, 6.2], [-4, 34.5, 8.5], [15, 31, 7]] as const).map(
  ([x, z, h], i): [number, number, number, number] => {
    const p = i === 0 || i === 1 || i > 5 ? by(x, z) : toWorld(x, z);
    return [p[0], ground(p) - 0.05, p[1], h];
  },
);
