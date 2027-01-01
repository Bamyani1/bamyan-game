/**
 * Chaman-e Hozori, the big open field east of the old city, as it lies today: trodden earth, car tracks, a market along the road.
 * Real: the outline, the rows of stalls along Sulh Road and on the south side, the pale car tracks on both long sides, the path across the middle and the line of bushes, all read off the open satellite picture of October 2022;
 * that people play football there (the municipality laid out training pitches in 2011, km.gov.af/19132, which soon wore off again).
 * Guesses: where the pitches with their goals lie, what each stall sells, its cloth, how many people are about.
 * Kept free: 36 m round 5785, 815 for the football match, the middle of the field for kites, and a strip of 450 by 25 m from 5795, 714 to 5975, 1126 (a mission lands a drone there). The museum's old aircraft beside it are left out.
 */
import type { Market } from '../../../types';
import type { ByHand } from '../../../../world/valley/byhand';
import type { P } from '../../../brick/mesh';
export const MID: P = [5870, 1000];
/** Soft corners: two rounds of cutting them off. */
const soft = (p: number[]) => {
  let q = p;
  for (let n = 0; n < 2; n++) {
    const o = q.slice(0, 2);
    for (let i = 0; i + 3 < q.length; i += 2) {
      const [a, b, c, d] = q.slice(i, i + 4);
      o.push(a + (c - a) / 4, b + (d - b) / 4, a + ((c - a) * 3) / 4, b + ((d - b) * 3) / 4);
    }
    q = [...o, ...p.slice(-2)];
  }
  return q;
};
/** width, then x, z pairs */
const RUTS: number[][] = [
  /* round the southern half */ [4.2, 5712, 985, 5735, 1012, 5757, 1060, 5780, 1115, 5800, 1160, 5806, 1190, 5812, 1214, 5825, 1229, 5850, 1243, 5880, 1258, 5920, 1271, 5960, 1277, 6000, 1274, 6030, 1262, 6043, 1240, 6046, 1215, 6040, 1180, 6028, 1140, 6012, 1105, 5998, 1070, 5985, 1035, 5971, 992, 5962, 962],
  [3.4, 5760, 1035, 5778, 1075, 5794, 1112, 5808, 1150, 5813, 1185, 5812, 1214],
  [3.4, 5962, 966, 5967, 1010, 5980, 1052, 5992, 1090, 6006, 1118, 6020, 1152, 6034, 1190, 6041, 1222],
  /* the northern half */ [4, 5712, 985, 5702, 955, 5693, 918, 5679, 878, 5664, 838, 5650, 795, 5645, 768, 5662, 752, 5700, 737, 5750, 720, 5800, 708, 5830, 710, 5852, 720],
  [4, 5897, 815, 5906, 832, 5921, 866, 5936, 902, 5946, 932, 5962, 962],
  [3.2, 5868, 696, 5879, 735, 5888, 775, 5897, 815],
  /* across the middle */ [3.6, 5712, 985, 5750, 978, 5792, 967, 5840, 955, 5890, 949, 5930, 949, 5962, 962],
].map(([w, ...p]) => [w, ...soft(p)]);
/** Rows of stalls with their customers on the right of the line (1) or on its left (-1). */
export const MARKETS: Market[] = [
  /* two rows with a lane between them, as on the picture */ { p: [5705.6, 1032.1, 5789, 1232.5], side: -1, every: 4.1, full: 0.86 },
  { p: [5714.1, 1028.6, 5797.5, 1229], side: 1, every: 4.1, full: 0.88 },
  { p: [5793, 1242, 5809, 1284], side: -1, every: 4.3, full: 0.7 },
  /* looser to the north, more umbrellas */ { p: [5655, 872, 5697, 1008], side: 1, every: 4.8, full: 0.66, loose: true },
  { p: [5606, 771, 5640, 852], side: -1, every: 6.5, full: 0.4, loose: true },
  /* along the road to the south */ { p: [5872, 1299.6, 6046, 1315.5], side: 1, every: 4.6, full: 0.72 },
];
/** middle, length, width; they all lie along the field */
export const PITCHES: { at: P; l: number; w: number; stones?: boolean }[] = [
  { at: [5868, 1186], l: 68, w: 42 },
  { at: [5932, 1212], l: 60, w: 36 },
  { at: [5988, 1183], l: 52, w: 30, stones: true },
  { at: [5866, 757], l: 42, w: 25, stones: true },
];
/** The way the field runs, and across it */
export const LONG: P = [0.301, 0.954],
  WIDE: P = [0.954, -0.301];
/** Lines of bushes, x and z */
export const BUSHES: number[][] = [
  [5627, 782, 5662, 875, 5699, 977],
  [5722, 1016, 5760, 1108, 5804, 1222],
  [5835, 1291, 5900, 1293.5, 5990, 1298, 6035, 1301],
  [5901, 775, 5925, 850, 5943, 908],
  [5992, 1030, 6025, 1108, 6053, 1184],
  [6068, 1215, 6076, 1262],
];
/** Where people walk, sit and play: see actors/commons.ts */
export const COMMONS = {
  p: [5655, 775, 5860, 705, 5895, 810, 5955, 970, 6025, 1150, 6045, 1250, 6000, 1282, 5840, 1262, 5800, 1195, 5715, 1005],
  /* between the two rows of the market, and past the looser one */ lanes: [[5711.5, 1034, 5791, 1226], [5661, 871, 5702, 1004], [5874, 1304, 6044, 1319.5]],
  /* the match has its own players */ free: [5785, 815, 36] as [number, number, number],
};
export const HOZORI: ByHand[] = [
  {
    id: 'hozori',
    p: [5628, 762, 5690, 740, 5830, 695, 5876, 680, 5895, 750, 5940, 900, 5990, 1000, 6060, 1190, 6082, 1300, 6040, 1305, 5815, 1290, 5790, 1220, 5700, 1000],
    walk: true,
    over: true,
    grow: 0,
    ruts: RUTS,
  },
  /* the strips between the field and the roads, where the map draws houses in place of the stalls */
  { id: 'hozori market', p: [5592, 762, 5628, 757, 5630, 762, 5702, 1000, 5792, 1220, 5817, 1291, 5801, 1290, 5713, 1087, 5672, 986, 5655, 973, 5637, 901], walk: true, over: true, grow: 0 },
  { id: 'hozori south', p: [5817, 1289, 6040, 1304, 6081, 1299, 6084, 1321, 5960, 1310, 5866, 1300.5], walk: true, over: true, grow: 0 },
];
