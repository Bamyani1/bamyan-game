/**
 * Ghazi Stadium: where it stands and how large it is, a plain sports ground as it is today.
 * Ground plan: the satellite picture of October 2022 (Satellogic EarthView, 1 m, CC BY 4.0) and OpenStreetMap (ways 199422074 to 199422077).
 * Heights: the camera of an air photo of 2013 (Masoud Akbari, CC BY-SA 3.0, looked at only) was worked out on the lines of the pitch, good to about
 * half a metre at the stands and a metre behind them; the shadow of the main roof in the satellite picture fits. Colours of the seats: that picture
 * and a photo taken inside after 2013. Guesses: the south side of the main stand, its inside, the west slot, the gate on the road, kinds of trees,
 * the backs of the halls. Left out on purpose: portraits, words and flags; the boards are blank.
 * Own axes: u along the pitch to the east, v across it to the south, y over the pitch, all in metres.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import type { P } from '../../../brick/mesh';
import GREEN from './trees.json';
export const AT = { x: 5700, y: 3, z: 585 },
  TURN = (21.4 * Math.PI) / 180;
const C = Math.cos(TURN),
  S = Math.sin(TURN);
export const toWorld = (u: number, v: number): P => [AT.x + u * C + v * S, AT.z - u * S + v * C];
/** Middle of the pitch, the edge of its turf, the oval inside the track: middles and half width of its round ends, half its breadth. */
export const PITCH = { u: -4, v: -2 },
  TURF = { u0: -58, u1: 50, v0: -37.6, v1: 33.6 },
  OVAL = { west: -52, east: 44, a: 29.4, b: 35.6 },
  LANES = { n: 6, w: 1.22 };
/** Gangway behind the front wall, rows and their rise, walk behind the last row, top of the parapet, top of the fins. */
export const FRONT = 1,
  ROWS = 14,
  RISE = 0.35,
  RIM = FRONT + ROWS * RISE,
  PARAPET = RIM + 0.45,
  FIN = RIM + 0.85;
export type Seats = 'seatred' | 'seatpale' | 'seatgrey' | null;
/** One straight piece of the bowl, left to right as seen from the pitch: front line A to B, outer wall a to b; slots: way through at so many metres
 *  of the front line; seats: from which metre which colour, null for bare steps; stair: from the rim down outside, metres of the outer wall. */
export interface Piece {
  block: 'north' | 'east' | 'south' | 'west';
  A: P;
  B: P;
  a: P;
  b: P;
  slots?: number[];
  seats: [number, Seats][];
  stair?: [number, number];
  /** what the lower half of its outer wall has */ doors?: boolean;
}
const IN: P[] = [[-61.5, -47.4], [57, -47.8], [71.3, -37.8], [82, -20], [83, 13], [56, 41.6], [39.6, 41.8], [-40.2, 42], [-60.5, 42], [-89.5, 15], [-89.5, -19.5]],
  OUT: P[] = [[-67, -60.8], [66, -60.8], [82.6, -45.4], [98.5, -29], [99.5, 19.5], [60.5, 58.3], [39.6, 58.5], [-40.2, 58.7], [-66, 59], [-102.3, 21.5], [-102.5, -23]];
const piece = (i: number, o: Omit<Piece, 'A' | 'B' | 'a' | 'b'>): Piece => ({ A: IN[i], B: IN[(i + 1) % IN.length], a: OUT[i], b: OUT[(i + 1) % OUT.length], ...o });
export const BOWL: Piece[] = [
  piece(0, { block: 'north', slots: [15.3, 103.5], seats: [[0, 'seatpale'], [15.3, 'seatred'], [103.5, 'seatgrey']] }),
  piece(1, { block: 'east', seats: [[0, 'seatgrey']], doors: true }),
  piece(2, { block: 'east', seats: [[0, 'seatgrey']], doors: true }),
  piece(3, { block: 'east', slots: [15.6], seats: [[0, 'seatgrey'], [15.6, 'seatred']], stair: [6.5, 19] }),
  piece(4, { block: 'east', seats: [[0, 'seatred']] }),
  piece(5, { block: 'south', slots: [14.6], seats: [[0, 'seatgrey']] }),
  piece(7, { block: 'south', slots: [1.8], seats: [[0, 'seatgrey']] }),
  piece(8, { block: 'west', seats: [[0, 'seatgrey']] }),
  piece(9, { block: 'west', slots: [17], seats: [[0, null], [17, 'seatpale']] }),
  piece(10, { block: 'west', seats: [[0, 'seatpale']] }),
];
export const FACE = IN,
  WALL = OUT;
/** Half the clear width of a slot, and the thickness of its walls. */
export const SLOT = 1.3,
  CHEEK = 0.28;
/** The main stand, its two flights of rows, the box in the middle, back wall, roof, house behind. */
export const MAIN = { u0: -40.2, u1: 39.6, front: 42, low: 8, edge: 49.9, mid: 51.6, high: 6, back: 58.3, end: 74.4, wide: 34.2 },
  BOX = { u0: -12.6, u1: 8.8, y: 4.7, lid: 7.6, v: 50.8 },
  ROOF = { v0: 53.7, v1: 74.9, low: 10.4, top: 13.1, rear: 12.1 },
  PORCH = { u0: -4, u1: 1.4, v: 80.4, y: 3.9 };
/** Floodlight masts of 16.5 m, two lamps each, at the front walls. */
export const MASTS: P[] = [[59.3, -46.6], [18, -47.2], [-23.6, -47.2], [-64, -44.4], [50, 41], [-52, 41.4]];
/** Cables from place to place, with the height at either end: a guess, the photos only show that there are some. */
export const CABLES: [P, P, number, number][] = [
  [[59.3, -46.6], [40.5, -72], 15.4, 11.2],
  [[18, -47.2], [59.3, -46.6], 14.6, 14.6],
  [[-23.6, -47.2], [18, -47.2], 14.6, 14.6],
  [[-64, -44.4], [-23.6, -47.2], 14.6, 14.6],
  [[50, 41], [39.6, 54], 15, 12.6],
  [[-52, 41.4], [-40.2, 54], 15, 12.6],
];
/** Dark pines: x, y, z, height. */
export const PINES = GREEN.pines as [number, number, number, number][];
/** Boards on the rim: middle, along the wall as an angle, width, height, foot over the rim. */
export const BOARDS: { at: P; turn: number; w: number; h: number; y: number; kind: 'blank' | 'score' | 'grey'; walk?: boolean }[] = [
  { at: [-2.5, -59.9], turn: 0, w: 13.4, h: 5.1, y: 1.4, kind: 'blank', walk: true },
  { at: [8.4, -59.9], turn: 0, w: 3, h: 2.7, y: 1.6, kind: 'score' },
  { at: [-50.3, -59.9], turn: 0, w: 4.1, h: 4.6, y: 0.7, kind: 'grey' },
  { at: [-74.6, -53.3], turn: 0.81, w: 13.4, h: 4.4, y: 1.2, kind: 'blank', walk: true },
  { at: [79.6, -46.4], turn: -0.8, w: 4.2, h: 4.8, y: 0.6, kind: 'score' },
];
/** Halls round it: outline, eaves and ridge over the ground beside them (its height over the pitch), bays of the long side. */
export const GYM = { u0: -27.5, u1: 40.5, v0: -112, v1: -72, y: 0.6, eaves: 11.9, ridge: 14.3, bays: 10, ends: 6 },
  HALL = { u0: 77, u1: 123.5, v0: 51.2, v1: 84.4, y: 0.1, eaves: 9.6, ridge: 11.2, bays: 9, ends: 5 },
  VAULTS = [
    { u0: 52.5, u1: 100, v: -86, r: 13, y: 0.7, h: 8.8, foot: 1.7 },
    { u0: 100, u1: 124, v: -86, r: 11.2, y: 0.9, h: 6.6, foot: 1.7 },
  ],
  /** low flat houses: u0, v0, u1, v1, ground, height */ SHEDS = [
    [-54, -117, -40.5, -91, 1.1, 4.2],
    [125.5, -65.5, 146.5, -36.5, 0.8, 4.4],
    [124.5, -32.5, 146.5, -8.5, 0.6, 4.6],
  ] as const;
/** Sports courts: middle, turn, ground. */
export const COURTS: { at: P; turn: number; y: number }[] = [
  { at: [105.6, -49.4], turn: Math.atan2(22, 22), y: 0.12 },
  { at: [69, -114], turn: -0.12, y: 1.1 },
];
export const COURT = { l: 15.6, w: 8.6 };
/** The fence on the road in the south, with its gate. */
export const FENCE = { v: 91.4, u0: -128, u1: 128, gate: [-81, -74.5] as const, /** the map's ground along it every 20 m from u -130 on */ ground: [5.25, 5, 4.8, 4.5, 3.95, 3.35, 2.85, 3.15, 3.55, 3.45, 3.05, 2.85, 3.4, 4.2] };
export const box = (u0: number, v0: number, u1: number, v1: number): number[] => ([[u0, v0], [u1, v0], [u1, v1], [u0, v1]] as P[]).flatMap(([u, v]) => toWorld(u, v));
const hull = (l: P[]) => l.flatMap(([u, v]) => toWorld(u, v));
/** An outline moved outwards by d from the middle of the pitch. */
const wider = (l: P[], d: number): P[] =>
  l.map(([u, v]) => {
    const a = u - PITCH.u,
      b = v - PITCH.v,
      r = Math.hypot(a, b);
    return [u + (a / r) * d, v + (b / r) * d];
  });
const RING = OUT.filter((_, i) => i !== 6 && i !== 7),
  UNDER = AT.y - 0.14;
/** Left on the paved yard west of the main stand and on the way in from the east. */
const car = (u: number, v: number, turn: number, kind: string): [number, number, number, string] => [...toWorld(u, v), turn + TURN, kind],
  PARKED = [car(-52, 64, 0.1, 'corolla'), car(-48.6, 64.4, -0.05, 'corolla'), car(-55.6, 63.8, 3.2, 'van'), car(-45, 64.2, 3.1, 'taxi'), car(107, -6.4, 1.6, 'corolla')];
/** What the map's own houses, walls and trees leave free; the ground round the bowl is even. */
export const GHAZI: ByHand[] = [
  { id: 'ghazi', p: hull([...wider(RING.slice(0, 6), 7), [44, 82], [-44, 82], ...wider(RING.slice(6), 7)]), walk: true, level: UNDER, soft: 12, grow: 0, cars: PARKED },
  ...COURTS.map(({ at: [u, v], turn, y }, i) => {
    const c = Math.cos(turn),
      s = Math.sin(turn),
      q = (a: number, b: number): P => [u + a * c - b * s, v + a * s + b * c],
      l = COURT.l + 1,
      w = COURT.w + 1;
    return { id: `ghazi court ${i}`, p: hull([q(-l, -w), q(l, -w), q(l, w), q(-l, w)]), walk: true, level: AT.y + y - 0.12, soft: 5, grow: 0 };
  }),
  ...BOWL.map(({ A, B, a, b }, i) => ({ id: `ghazi stand ${i}`, p: hull([A, B, b, a]) })),
  /* the fence on the road, so that passers-by walk before it and not through it */
  { id: 'ghazi fence w', p: box(FENCE.u0, FENCE.v - 0.6, FENCE.gate[0] + 0.5, FENCE.v + 0.5) },
  { id: 'ghazi fence e', p: box(FENCE.gate[1] - 0.5, FENCE.v - 0.6, FENCE.u1, FENCE.v + 0.5) },
  { id: 'ghazi main', p: box(MAIN.u0, MAIN.front, MAIN.u1, MAIN.end) },
  { id: 'ghazi gym', p: box(GYM.u0, GYM.v0 - 5, GYM.u1, GYM.v1) },
  { id: 'ghazi hall', p: box(HALL.u0, HALL.v0, HALL.u1, HALL.v1) },
  ...VAULTS.map((q, i) => ({ id: `ghazi vault ${i}`, p: box(q.u0, q.v - q.r, q.u1, q.v + q.r) })),
  ...SHEDS.map(([u0, v0, u1, v1], i) => ({ id: `ghazi shed ${i}`, p: box(u0, v0, u1, v1) })),
];
/** Paved ways, lawns under the trees and the trees themselves. */
export const GROUNDS: Yard[] = [
  {
    p: box(-126, -70.5, 122.5, 92),
    lay: [
      box(-86, 40, -69, 97),
      box(-117, -28, -104.5, 24),
      box(-104.5, 24, -86, 48),
      box(101, -8, 156, -1.5),
      box(117.5, -34, 123, 40),
      box(-66, 60, -41, 66),
    ].map((p) => ({ s: 'slab' as const, p })),
    trees: GREEN.trees,
  },
];
