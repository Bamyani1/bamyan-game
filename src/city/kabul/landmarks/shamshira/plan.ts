/** Where the mosque stands and what lies round it, without three.js: workers read it too. u along the mosque from the prayer wall to the porch, v across towards the river. */
import type { ByHand } from '../../../../world/valley/byhand';
/** Middle of the main building, its floor above the city's zero, and the turn of its long axis from the east towards the north. Read from the satellite picture of 2022, with the lean of high roofs taken off; good to about 3 m. */
export const AT = { x: 3650.4, z: 894.8, y: 12, turn: (24 * Math.PI) / 180 };
const C = Math.cos(AT.turn),
  S = Math.sin(AT.turn);
export const toWorld = (u: number, v: number): [number, number] => [AT.x + u * C + v * S, AT.z - u * S + v * C];
export const toOwn = (x: number, z: number): [number, number] => [(x - AT.x) * C - (z - AT.z) * S, (x - AT.x) * S + (z - AT.z) * C];
/** Lines u, v in turn. The paving ends at the street in the north and, east of the yard, at the slabs behind the wall of the river; west of WEST it fills the corner between the pavements of two streets. The picture of 2022 shows grey ground there everywhere, no green. */
const STREET = [
    -14, -21.4, -9.6, -18.8, -5, -17.2, -0.4, -15.8, 4.1, -14, 9.1, -12.8, 14.5, -12.6, 19.5, -11.6, 26, -11.1, 30, -10.6, 34.3, -9.4, 39.4, -8.6, 49.4, -8.9,
    60, -9.9,
  ],
  /* the paving of the river's wall goes on from here (landmarks/river) */ BANK = [22.8, 4.8, 26, 2, 29.4, -0.2, 33, -1.4, 37, -2.3, 41, -3.2, 49, -5.1, 56, -7.2, 60, -8.4],
  NORTH = [-44, -14.7, -18, -18.9, -14, -20.2],
  SOUTH = [-44, -9, -23, 9.4, -14, 10.5];
export const WEST = -14,
  EAST = 60,
  END = -44;
const on = (L: number[]) => (u: number) => {
  let j = 0;
  while (j < L.length - 4 && u > L[j + 2]) j += 2;
  return L[j + 1] + ((L[j + 3] - L[j + 1]) * (u - L[j])) / (L[j + 2] - L[j]);
};
export const street = on(STREET),
  bank = on(BANK),
  north = on(NORTH),
  south = on(SOUTH);
/** Is there paving outside the walls and the yard? */
export const paved = (u: number, v: number) =>
  u > END && u < EAST && (u < WEST ? v > north(u) && v < south(u) : v > street(u) && v < (u < -9.2 ? 11 : u < 9.4 ? -8.7 : u < 22.8 ? -5.2 : bank(u)));
const pairs = (L: number[]) => L.flatMap<[number, number]>((e, j) => (j % 2 ? [] : [[e, L[j + 1]]]));
const out = (l: [number, number][]) => l.flatMap(([u, v]) => toWorld(u, v));
/** Sellers of seed for the pigeons: u, v, turn, with an umbrella or not. */
export const TABLES: [number, number, number, boolean][] = [
  [11.4, -10.9, 0.15, true],
  [2.6, -11.4, -0.1, false],
  [23.7, -9.2, 1.4, true],
  [-20.5, -6, 0.5, true],
  [-24.5, -10.5, 0.2, true],
  [-19.5, 1.5, 1.2, true],
];
export const KIOSK = { u: -11.8, v: -9.6 };
/** Poles with the wires of the quarter: u, v. */
export const POLES: [number, number][] = [
  [-12.6, 12],
  [-12.8, -14.5],
  [6.5, -12.3],
  [25.4, -10.7],
];
const car = (u: number, v: number, turn: number, kind: string): [number, number, number, string] => [...toWorld(u, v), AT.turn + turn, kind];
export const SHAMSHIRA: ByHand[] = [
  {
    id: 'shamshira',
    p: out([
      [-10.9, -9.4],
      [9.7, -9.4],
      [9.7, -5.4],
      [20, -5.4],
      [20, -8.6],
      [21.8, -8.6],
      [21.8, -5.4],
      [22.8, -5.4],
      [22.8, 11],
      [-10.9, 11],
    ]),
  },
  {
    /* its walls, the fence of the yard and the gates: at the steps, and at the foot of the porch's stair */ id: 'shamshira closed',
    p: out([
      [-9.4, -8.95],
      [9.4, -8.95],
      [9.4, -5.2],
      [20.1, -5.2],
      [20.1, -8.5],
      [21.7, -8.5],
      [21.7, -5.2],
      [22.4, -5.2],
      [22.4, 10.6],
      [-10.6, 10.6],
      [-10.6, 8.25],
      [-9.4, 8.25],
    ]),
    walk: true,
    holy: 0.1,
  },
  {
    id: 'shamshira square',
    p: out([...pairs(NORTH), ...pairs(STREET), ...pairs(BANK).reverse(), [22.8, -9.6], [-10.9, -9.6], [-10.9, 11], [WEST, 11], ...pairs(SOUTH).reverse()]),
    walk: true,
    cars: [car(-9.6, -15.6, 0.2, 'corolla'), car(-6.4, -14.6, 0.15, 'taxi'), car(-3.2, -13.7, 3.3, 'corolla')],
  },
];
