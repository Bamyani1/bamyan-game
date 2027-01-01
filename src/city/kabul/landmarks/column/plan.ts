/**
 * The Independence Column and its garden east of the Arg, read off the 1 m picture of 29 October 2022 (Satellogic, CC BY 4.0).
 * Real: the white round place, its wheel of four beds and crossing ways, the white squares in the west and east, the lawns and every path, the paved terrace of 70 by 22 m in the south-west.
 * News photos of ceremonies show white marble with grey bands, posts with gold balls and chains, curved white parapets and red beds.
 * Guesses: the column. No free photo of it was found; a faint mark on the picture, 14 m north of its foot, makes it about 12 m high. Steps, lamps and single trees are guesses too.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import { KIND } from '../../../../world/plots';
import type { P } from '../../../brick/mesh';
import { circle, Frame, way } from '../kit';
export const AT: P = [5027.4, 246],
  /** lawn, paving, the terrace */ Y = { lawn: 6.75, paved: 6.87, terrace: 7.45 },
  R = { beds: 11.5, place: 16, lawn: 35 },
  HEIGHT = 12,
  TERRACE = new Frame([5003.2, 285], 2.1224),
  SIZE = { long: 68, half: 11.2, mid: 7 };
export const WEST: P[] = [[5013, 235.6], [5012, 250.6], [5004, 252.4], [4985, 250.6], [4982, 244], [4976.5, 238], [4976, 231.6], [4998, 231.3]],
  EAST: P[] = [[5042, 242], [5061, 239.6], [5063.5, 244.6], [5057, 257.6], [5046, 255], [5042, 250]];
const flat = (l: P[]) => l.flat(),
  T = TERRACE,
  LAWN = [4941, 250, 4976, 252, 5012, 230, 5062, 235, 5061, 258, 5045, 276, 5003, 346, 4988, 371, 4938, 328, 4921, 322];
export const HANDS: ByHand[] = [
  { id: 'column garden', p: LAWN, walk: true, grow: KIND.lawn },
  { id: 'column lawn', p: circle(AT, R.lawn), walk: true, level: Y.lawn, soft: 7, grow: KIND.lawn },
  { id: 'column terrace', p: flat(T.box(-7, SIZE.long + 1, -SIZE.half - 1, SIZE.half + 1)), walk: true, level: Y.lawn + 0.1, soft: 5, grow: KIND.lawn },
  { id: 'column', p: circle(AT, 3.9, 10) },
];
const TREES: [number, number, number, number][] = [
  [4992, 222, 1, 1.1], [5003, 214, 0, 1], [5016, 207.5, 1, 1.2], [5029, 205.5, 1, 1], [5042, 208.5, 2, 1.1], [5053, 214, 1, 1.1], [5061, 222, 1, 1], [5066, 231, 0, 0.9],
  [5047, 262, 1, 1.2], [5053, 265, 1, 1], [5040, 267, 2, 1], [5011, 232, 1, 0.7], [5010, 256, 1, 0.7], [5013, 259, 2, 0.7],
  [5025, 305, 1, 1.5], [5031, 297, 1, 1.1], [4934, 318, 1, 1.2], [4941, 323, 1, 1], [4948, 330, 0, 1], [4956, 338, 1, 1], [4964, 347, 1, 1.1], [4972, 354, 2, 1], [4980, 361, 1, 1.1], [4988, 357, 1, 1], [4996, 345, 0, 0.9],
  [4968, 284, 0, 0.5], [4958, 300, 0, 0.5], [4948, 315, 0, 0.5],
]; // prettier-ignore
export const GROUNDS: Yard[] = [
  {
    p: LAWN,
    roads: 'gone',
    lawn: true,
    lay: [
      ...[way(4991.4, 250, 4996.5, 263, 1.8), way(4996.5, 262, 5002.5, 273, 1.8), way(5017.5, 261, 5008, 274.5, 3.2), way(5012, 281.5, 5026, 283.8, 2.2), way(5025, 283.6, 5036, 282, 2.2), way(5035, 282.4, 5044.5, 277.5, 2.2), way(4979.2, 260, 4939, 324.4, 2), way(4977, 307.5, 4960.3, 296.7, 1.6), way(4993.5, 319.6, 5011.4, 330, 1.6), way(5041, 281, 5004.8, 340, 2.4)].map((p) => ({ s: 'slab' as const, p })),
      { s: 'under', p: circle(AT, R.place - 0.4, 20) },
    ],
    trees: TREES.flatMap(([x, z, k, s]) => [x, 6.75, z, k, s]),
  },
];
