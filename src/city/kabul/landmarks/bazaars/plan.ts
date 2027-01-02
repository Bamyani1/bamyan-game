/**
 * Sarai Shahzada, Kabul's money market. From the satellite pictures of 2022: the blue sheet roof over the middle of the court (40 by 11 m), the long houses round it, umbrellas in both strips beside the roof.
 * From press photos looked at only (Global Times and Anadolu, September 2021): a dense crowd between tables under a low roof open on all sides, galleries on two floors with pale walls and glass fronts.
 * Guesses: height of the roof, where the galleries and the stairs are, number and places of the tables, the boards and where the name stands.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import type { P } from '../../../brick/mesh';
import type { Market } from '../../../types';
import type { Common } from '../../../life';
import { Frame } from '../kit';
/** u along the roof to the north-east, v across it to the south-east */
export const HALL = new Frame([4330, 769], -0.768),
  ROOF = { u: 40.3, v: 10.8, eaves: 15.1, rise: 1.1 },
  /** the court's side of the long house; v into the court */ HOUSE = new Frame([4315.39, 762.67], -0.6837),
  GALLERY = { u0: 1.2, u1: 53.6, deep: 1.9, y: [14.5, 17.6], top: 20.4 },
  /** u where the flights of the stair begin and end */ STAIR = { up: [17, 23.2], on: [24.6, 29.8], end: 31.2, wide: 1.2 },
  MID: P = [4342, 757];
/** height of the ground along the house */
export const ground = (u: number) => 11.55 - 0.0375 * u;
/** and under the roof */
export const under = (u: number) => 11.45 - 0.0435 * u;
const COURT = [4319.5, 763.5, 4357.5, 731.3, 4361, 730, 4368, 740, 4370.5, 752, 4356, 768.5, 4342, 786, 4331, 783.5, 4328, 778, 4327, 770, 4323, 764];
/** Cars dressed for weddings wait in the gaps between the houses of Flower Street; which gaps is a guess. */
const BRIDES: [number, number, number, string][] = [
  [3719.3, -748.1, -0.67, 'bridal'],
  [3804.3, -867.9, -0.67, 'bridal'],
  [3787.4, -843, -0.57, 'bridal'],
  [3828.8, -899.9, -0.6, 'bridal'],
];
export const HANDS: ByHand[] = [
  { id: 'sarai shahzada', p: COURT, walk: true, over: true, grow: 0, trees: 2 },
  { id: 'flower street cars', p: [3804, -868.4, 3804.8, -868, 3804.2, -867.4], walk: true, over: true, lay: 'free', cars: BRIDES },
];
/** paved from wall to wall */
export const GROUNDS: Yard[] = [
  {
    p: [4315.6, 763, 4358.2, 728.3, 4360, 727, 4369, 739.5, 4378.5, 754.5, 4356.5, 769.5, 4343.5, 787, 4331, 784, 4328, 779],
    lay: [
      { s: 'slab', p: [4315.6, 763, 4358.2, 728.3, 4360, 727, 4369, 739.5, 4378.5, 754.5, 4356.5, 769.5, 4328, 779] },
      { s: 'slab', p: [4328, 778.5, 4356.5, 769, 4343.5, 787, 4331, 784] },
    ],
  },
];
const row = (u0: number, u1: number, v: number) => [...HALL.p(u0, v), ...HALL.p(u1, v)];
/** Tables: three rows under the roof, one with umbrellas in the strip on either side. */
export const COUNTERS: Market[] = [
  { p: row(1.5, 39, 1.9), side: 1, every: 2.9, full: 0.9, goods: 'money', roofed: true },
  { p: row(1.5, 39, 5.4), side: -1, every: 2.9, full: 0.92, goods: 'money', roofed: true },
  { p: row(1.5, 39, 8.9), side: -1, every: 2.9, full: 0.9, goods: 'money', roofed: true },
  { p: row(2, 37, -4.6), side: 1, every: 3.6, full: 0.85, goods: 'money' },
  { p: row(9, 35, 14), side: -1, every: 3.8, full: 0.75, goods: 'money' },
];
export const CROWD: Common = {
  p: COURT,
  lanes: [row(1, 39.5, 3.6), row(1, 39.5, 7.2), row(0, 39, -2), row(3, 37, -7.4), row(6, 36, 12)],
  free: [0, 0, 0],
  most: { lane: 30, talk: 12 },
  women: 0.06,
};
/** Wholesale on Mandawi Road: what stands there is a guess after the usual look of such a street (travellers tell of sacks, carts and porters); the road and its width are the map's. Both rows leave the road free. */
export const WHOLESALE: Market[] = [
  { p: [4272, 861.6, 4243.5, 883], side: -1, every: 3.1, full: 0.9, goods: 'sacks' },
  { p: [4226.5, 905.8, 4170, 952], side: 1, every: 3, full: 0.95, goods: 'sacks' },
];
/** and its porters */
export const PORTERS: Common = {
  p: [4281, 862, 4233, 900, 4170, 950, 4166, 944, 4229, 893, 4276, 857],
  lanes: [
    [4274, 865, 4233, 895.6],
    [4229, 898.5, 4172, 944.5],
  ],
  free: [0, 0, 0],
  most: { lane: 12 },
  women: 0.1,
  load: 'sack',
};
