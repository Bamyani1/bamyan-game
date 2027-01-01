/**
 * Kabul City Centre at the crossing of Shahr-e Naw and the glass tower south of it. Outlines: OpenStreetMap. Heights from shadows and lean on the satellite picture of 29 October 2022:
 * City Centre's north block 38 m (10 floors, as en.wikipedia.org says), its south block about 27 m, the glass tower 62 m (about 18 floors), the white block between them 22 m.
 * Looks: a photo of 2008 (Wikimedia Commons, looked at only) shows pinkish stone, green glass, the rounded strip of glass at the corner with the upright letters, ribbon windows, a glazed parapet. The tower's dark blue west side and white south end are seen from above.
 * Guesses: which side each front of the photo is on, everything of the tower below its roof but the colours, the signs over its door (none). The mall behind stays a house of the map with its shops, at 12 m instead of 40.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import type { P } from '../../../brick/mesh';
import { pairs } from '../kit';
export const MID: P = [3095, -920],
  GROUND = 8;
/** north block: west corner of the front first, then round against the sun */
export const NORTH: P[] = pairs([3077.8, -969.5, 3096.6, -994.5, 3101.6, -991.4, 3108.1, -975.4, 3095.6, -957.3]),
  SOUTH: P[] = pairs([3059.8, -943.2, 3077.8, -969.5, 3092, -959.8, 3073.4, -933.9]),
  TOWER: P[] = pairs([3071.1, -847.3, 3103.1, -896.9, 3134.3, -874.7, 3116.8, -850.9, 3107.5, -857.6, 3088.7, -835.5]),
  H = { north: 46, south: 35, tower: 70.5 };
const house = { k: 'shop', c: 'market', n: '' },
  flat = (l: P[]) => l.flat();
export const HANDS: ByHand[] = [
  { id: 'city centre', p: flat([NORTH[0], NORTH[1], NORTH[2], NORTH[3], NORTH[4], [3088.6, -956.2], SOUTH[3], SOUTH[0]]) },
  {
    id: 'city centre mall',
    p: [3124, -930, 3148, -913.5, 3173, -950, 3129.6, -979.5, 3133, -986, 3121.3, -994, 3108.5, -975.4, 3096.5, -957.3, 3101.2, -953.8, 3092, -940.2, 3118.4, -922.2],
    walk: true,
    homes: [{ ...house, h: 12, y: 8.05, lo: 7.27, f: 3, s: 0.6762, t: 'T08', r: 16879, p: [3123.88, -929.65, 3148.5, -912.78, 3173.84, -949.76, 3129.64, -980.05, 3133.8, -986.12, 3121.29, -994.7, 3108.6, -975.9, 3096.2, -957, 3100.68, -953.84, 3091.35, -940.22, 3118.42, -921.67] }],
  },
  {
    id: 'city centre office',
    p: [3150.5, -906, 3125.2, -924.6, 3120, -917.5, 3116, -920, 3111.5, -913.2, 3140, -892],
    walk: true,
    homes: [{ ...house, k: 'modern', c: 'office', h: 22, y: 8.49, lo: 8.19, f: 6, s: 0.7016, t: 'T07', r: 21105, p: [3151.47, -906.09, 3125.17, -925.59, 3119.57, -918.03, 3115.92, -920.74, 3110.37, -913.25, 3140.31, -891.05] }],
  },
  { id: 'glass tower', p: flat(TOWER) },
];
/** The yard west of the tower, between it and the older houses; its paving is a guess. */
const COURT = [3056, -857, 3088, -907, 3107, -899, 3073, -845];
export const GROUNDS: Yard[] = [{ p: COURT, lay: [{ s: 'slab', p: COURT }] }];
