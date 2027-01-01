/**
 * Serena Hotel. Outlines: OpenStreetMap; garden, pool, terrace and roofs off the satellite picture of 29 October 2022; looks after photos of its architects and of a booking site (nmpdesign.com, cvent.com; looked at only):
 * pale stone with piers between the rooms, wooden grilles and shutters, ochre walls round the court, a glazed arcade on stone pillars, the garden's long axis with a rose bed between two channels, star and eight-sided fountains, a pergola at its end, a pool between beige walls.
 * Guesses: heights (4 floors at the court, 3 on the curved wing), where each tree stands, the letters on the front, everything on the backs.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import { KIND } from '../../../../world/plots';
import type { P } from '../../../brick/mesh';
import { Frame, pairs } from '../kit';
export const MID: P = [4260, 385],
  GROUND = 10.55,
  /** the axis of the garden from the hotel's court: u across it to the south-east, v down it */ GARDEN = new Frame([4260, 389], 0.475),
  LONG = 52;
export const CURVE: P[] = pairs([4250.1, 347.6, 4214.9, 329.6, 4216.5, 326.6, 4214.3, 325.3, 4212, 324.2, 4210, 324.8, 4208.1, 327.5, 4205.5, 339.7, 4191.9, 336.2, 4194.2, 326.5, 4197.3, 319.5, 4201.1, 315, 4205.2, 312.5, 4209.4, 311.5, 4213.4, 311.6, 4216.9, 312.5, 4219.8, 313.6, 4222.4, 315.1, 4257.6, 333]),
  MAIN: P[] = pairs([4259.6, 332.8, 4273, 340.1, 4271.6, 342.8, 4301.9, 359.3, 4303.2, 356.8, 4348.5, 381.4, 4344.4, 388.9, 4348, 390.9, 4343.6, 398.9, 4340, 396.9, 4337.4, 401.7, 4283.4, 372.4, 4281.9, 375.2, 4269, 368.3, 4269.7, 367, 4247.6, 354.9]),
  WEST: P[] = pairs([4212.2, 373.9, 4233, 384.3, 4212.6, 424.8, 4191.8, 414.3]),
  EAST: P[] = pairs([4287, 406.3, 4308, 417, 4287, 458, 4266, 447.3]),
  HALL: P[] = pairs([4280.4, 376.7, 4322.3, 398.6, 4313.5, 415.4, 4271.5, 393.5]),
  CANOPY: P[] = pairs([4218.5, 351, 4232.5, 358, 4226, 370.5, 4212, 363.5]),
  POOL = new Frame([4186.5, 432.5], 0.475),
  STAR: P = [4214, 348];
const flat = (l: P[]) => l.flat(),
  LOT = [4166, 437, 4176, 397, 4189, 346, 4192, 325, 4197, 314, 4206, 309.5, 4218, 311, 4256, 330, 4303, 355.5, 4353.5, 381, 4322, 434, 4309, 428, 4281, 480];
/** [x, z, kind, scale] */
const TREES: [number, number, number, number][] = [];
const chance = (i: number, k: number) => Math.abs(Math.sin(i * 12.9 + k * 78.2) * 43758.5) % 1;
/* old trees between the wing and the street, dark and thick on the picture */
for (let i = 0; i < 19; i++) TREES.push([4192 + i * 8.3 + chance(i, 1) * 2.5, 300 + i * 4.42 - (i < 3 ? 6 - i * 2 : 0) - 1 - chance(i, 2) * 2, i % 4 === 2 ? 0 : 1, 1 + chance(i, 3) * 0.5]);
/* both sides of the garden's axis, thickest beside the west wing and in the south */
for (const [u, v, s] of [[-26, 2, 1.4], [-30, 9, 1.2], [-25, 15, 1.3], [-28, 23, 1.5], [-24, 30, 1.3], [-21, 38, 1.2], [-27, 44, 1.4], [-17, 49, 1.2], [-11, 56, 1.3], [-22, 56, 1.1], [14, 50, 1.3], [20, 44, 1.1], [15, 3, 1.1], [22, 11, 1.2], [20, 22, 1.3], [21, 34, 1.2], [4, 60, 1.2], [14, 60, 1.3], [-34, 60, 1.2], [-44, 64, 1.1], [-9, -6, 1.2], [-17, -10, 1.5], [-25, -12, 1.3], [26, 58, 1]]) TREES.push([...GARDEN.p(u, v), v > 40 && u < 0 ? 1 : 0, s]); // prettier-ignore
export const GROUNDS: Yard[] = [
  {
    p: LOT,
    roads: 'gone',
    lawn: true,
    lay: [{ s: 'slab', p: [4191, 341, 4222, 336, 4229, 341, 4219, 358, 4204, 373, 4184, 372] }, { s: 'slab', p: [4208, 364, 4217, 347, 4236, 356, 4227, 373] }],
    trees: TREES.flatMap(([x, z, k, s]) => [x, GROUND - 0.1, z, k, s]),
  },
];
export const HANDS: ByHand[] = [
  { id: 'serena grounds', p: LOT, walk: true, grow: KIND.lawn, level: GROUND - 0.1, soft: 4, trees: 2 },
  ...[CURVE, MAIN, WEST, EAST, HALL].map((l, i) => ({ id: `serena ${i}`, p: flat(l) })),
  { id: 'serena pool', p: flat(POOL.box(-15, 15, -8.5, 8.5)), walk: true },
];
