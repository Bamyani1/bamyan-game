/**
 * Ministries, banks and public houses of Kabul. Plain long ones: tools/geo/cities/kabul_blocks/offices.json on the kit of the campus. Special ones: a file each.
 * Pashtany Bank (bank.ts): the outline is OpenStreetMap's (w928046596, ODbL), its short front 26.5 m instead of 23.6 after the satellite picture of 29 October 2022 (Satellogic EarthView, CC BY 4.0).
 * Measured on a photo (commons.wikimedia.org/wiki/File:Pashtany_Bank_and_Kabul_Tower.jpg, looked at only) with the camera solved from that outline: bays, windows, storeys of 3.35 m,
 * eaves 15.2 m and roof 18.8 m above the street, good to about a metre. Guesses: the ground floor behind the boards of the photo, the back, the low annex in the north-west, what is on the roof.
 * Ministry of Finance (finance.ts): outline w26132357; the south-east end and the first 65 m of the long front after a small photo of December 2002 (commons.wikimedia.org/wiki/File:Rebuilt_ministry_finance.jpg,
 * looked at only), 14.6 m high after its shadow, good to 1.5 m. Guesses: colour of today, everything on the square and behind.
 * Municipality: outline w43855120, its hall and the colours of both roofs from the satellite picture; all walls are guesses. Cinema Pamir: outline w127503167, the concrete, the glass doors with poster cases
 * and the band of glass after a photo of its court (cinematreasures.org/theaters/7341); heights, letters and the rest are guesses.
 * Cricket ground: field, four stands with blue roofs and the houses between them from the satellite picture and OpenStreetMap, seats and roofs after an air photo of the cricket board (acb.af). Guesses: number of rows,
 * heights, boards, screens, score board, floodlights, gate. Football federation: outlines w1494767342, w1494767322, w387332026; heights and rows are guesses.
 * Houses of offices.json: outlines of OpenStreetMap, floors from its tags, shadows and heights of the map; windows, colours of the walls and doors are guesses. Names stand where the open map has the office; which house
 * of the yard is Bank-e-Millie, the Ministry of Agriculture, of Economy and the library is the nearest one, a guess.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import type { P, Skin } from '../../../brick/mesh';
import { handsOf, yardsOf, type Site } from '../campus/site';
import SITE from './site.json';
export const SITES: Record<string, Site> = SITE;
/** South corner at the crossing; s runs north-west along the street, t north-east along the short front. */
const C: P = [4044, 567.8],
  S: P = [-0.5461, -0.8377],
  T: P = [0.8377, -0.5461];
export const at = (s: number, t: number): P => [C[0] + S[0] * s + T[0] * t, C[1] + S[1] * s + T[1] * t];
export const BANK = { y: 10.5, lo: 9.4, eave: 25.7, roof: 29.3, storey: 3.35, bay: 11.2, wing: 33.6, end: 43.6, short: 26.5, deep: 17.4, annex: 61.7 };
const B = BANK,
  outline = ([[0, 0], [0, B.short], [9.6, B.short], [9.6, B.deep], [35.9, B.deep], [35.9, 23.4], [46.6, 23.4], [46.6, B.deep], [B.annex, B.deep], [B.annex, 0]] as P[]).flatMap(([s, t]) => at(s, t));
/** South-east corner; u runs north-west along the street, v south-west into the yard. Heights over `y`. */
const FC: P = [4609.1, 454.6],
  FU: P = [-0.8722, -0.4891],
  FV: P = [-0.4895, 0.872];
export const financeAt = (u: number, v: number): P => [FC[0] + FU[0] * u + FV[0] * v, FC[1] + FU[1] * u + FV[1] * v];
export const FINANCE = { y: 9.35, lo: 7.6, top: 14.6, brow: 12.9, bands: [[3.93, 4.75], [7.1, 7.9], [9.95, 10.75]], long: 136, deep: 17.8, arm: 119.5, leg: 52.8 };
const pts = (l: number[]): P[] => Array.from({ length: l.length / 2 }, (_, i) => [l[i * 2], l[i * 2 + 1]]);
export const FAN = { y: 11.9, h: 5.2, p: pts([3862.6, 283.7, 3850.3, 283.9, 3845.7, 282.9, 3840.4, 281.4, 3840.7, 303.9, 3848.1, 300.6, 3855.3, 299.3, 3862.4, 298.9]) };
/** north-west corner first, then against the clock */ export const CINEMA = { y: 13.45, front: 15, hall: 12, block: 8, p: pts([3723.5, 1135.7, 3724.9, 1171.8, 3744.8, 1171.1, 3743.4, 1135]) };
export interface Stand {
  /** lines of the first row and of the back wall, point by point */ front: P[];
  back: P[];
  rows: number;
  rise: number;
  /** foot of the first row */ foot?: number;
  skin: Skin;
  /** part of its depth that has seats */ seats?: number;
  /** height of the roof in front and behind */ roof?: [number, number];
  sheet?: Skin;
}
const blue = (front: number[], back: number[]): Stand => ({ front: pts(front), back: pts(back), rows: 14, rise: 0.38, skin: 'blue', seats: 0.94, roof: [9.6, 8.6], sheet: 'azure' });
const OVAL = [6035, 938.6, 6036.3, 958.7, 6045.7, 985.3, 6052, 996.9, 6062.2, 1008.1, 6071.6, 1014.6, 6080, 1021.6, 6092.1, 1028.2, 6107.3, 1030.6, 6123.6, 1030, 6132.1, 1028.9, 6148.8, 1022.7, 6168.2, 1011.6, 6180.6, 988.5, 6183.2, 965.2, 6177.5, 945.1, 6164.4, 925, 6142.9, 911, 6119.9, 894, 6097.7, 889.4, 6065.7, 903.2, 6044.6, 918.9];
export const CRICKET = {
  y: 4.9,
  oval: pts(OVAL),
  fence: pts(OVAL.map((v, i) => (i % 2 ? 963 + (v - 963) * 0.985 : 6110 + (v - 6110) * 0.985))),
  wicket: [6104, 965] as P,
  stands: [
    blue([6175.5, 937.2, 6183.9, 960.9], [6195.1, 928.7, 6205.8, 959]),
    blue([6183.8, 964.9, 6182.5, 986.9], [6204.8, 966, 6202.9, 993.3]),
    blue([6172.9, 1008.1, 6165.1, 1015.7, 6156.8, 1022.7, 6147.4, 1027.3], [6190.2, 1021.3, 6182.8, 1031.9, 6171.2, 1040.4, 6158.2, 1047.4]),
    blue([6142.5, 1030.6, 6135.6, 1032, 6124.5, 1033.6, 6114.3, 1034.2], [6152.1, 1050.4, 6143.6, 1053.1, 6129, 1056.2, 6115.1, 1056.8]),
  ],
  houses: [
    { p: pts([6174.5, 1005, 6190.2, 1012.8, 6197.3, 998.5, 6181.7, 990.7]), n: 2, f: 3.5, skin: 'white' as Skin, roof: 'white' as Skin },
    { p: pts([6206, 1019.4, 6219.8, 1020.2, 6222.1, 975.2, 6208, 974.3]), n: 2, f: 3.5, skin: 'cream' as Skin, roof: 'zinc' as Skin },
  ],
  screens: [[[6110, 1028.4], [6098, 1027.6]], [[6092, 892.6], [6104, 891.6]]] as [P, P][],
  score: [[6058, 1012], [6046, 992]] as [P, P],
  /** over the way in from the street in the south */ gate: [[6119.5, 1087.6], [6136, 1088]] as [P, P],
  gateY: 3.7,
  /** floodlights */ masts: [[6050, 905], [6173, 912], [6190, 1034], [6084, 1034]] as P[],
};
const low = (front: number[], back: number[]): Stand => ({ front: pts(front), back: pts(back), rows: 5, rise: 0.36, foot: 0.5, skin: 'yard' });
export const FOOTBALL = {
  y: 4.1,
  pitch: [6032.6, 261, 6107.4, 372],
  ground: pts([6024.2, 255.6, 6025.3, 332, 6026.7, 381.5, 6059.5, 393.8, 6088.2, 393.3, 6119.3, 379.7, 6116.8, 253.7, 6090.6, 229.8, 6085, 236.5, 6056.3, 236.5, 6050.8, 230.6]),
  stands: [
    low([6087.3, 234.7, 6110.5, 255.9, 6112.9, 376.3, 6085.8, 388.2, 6059, 388.7, 6030.3, 377.9], [6090.6, 229.8, 6116.8, 253.7, 6119.3, 379.7, 6088.2, 393.3, 6059.5, 393.8, 6026.7, 381.5]),
    low([6028.9, 306.9, 6027.9, 257.6, 6051.5, 235.4], [6025.3, 307.1, 6024.2, 255.6, 6050.8, 230.6]),
    { ...low([6027, 331, 6027, 310], [6012, 331, 6012, 310]), rows: 12, rise: 0.42, foot: 1, skin: 'seatpale', seats: 0.8, roof: [9.8, 8.8], sheet: 'leaf' } as Stand,
  ],
};
/** Mast of the television in its yard, and the dishes: a guess. */ export const MAST = { at: [5076, -1150] as P, y: 6.5, h: 48, dishes: [[5084, -1149, 1.9], [5090, -1146, 1.5]] };
const ring = (s: Stand) => [...s.front, ...[...s.back].reverse()].flat(),
  own = (id: string, p: number[]): ByHand => ({ id: `offices ${id}`, p, trees: 1.5 }),
  F = FINANCE;
export const HANDS: ByHand[] = [{ id: 'offices pashtany', p: outline, trees: 1.5 }, ...handsOf('offices', SITES),
  own('finance', [financeAt(0, 0), financeAt(27, -1.7), financeAt(102, -1.7), financeAt(F.long, 0), financeAt(F.long, F.leg), financeAt(F.arm, F.leg), financeAt(F.arm, F.deep), financeAt(0, F.deep)].flat()),
  own('fan', FAN.p.flat()),
  own('pamir', CINEMA.p.flat()),
  { id: 'offices cricket field', p: OVAL, walk: true, trees: 2, grow: 0, level: CRICKET.y - 0.15, soft: 6 },
  ...CRICKET.stands.map((s, i) => own(`cricket ${i}`, ring(s))),
  { id: 'offices football field', p: FOOTBALL.ground.flat(), walk: true, trees: 2, grow: 0, level: FOOTBALL.y - 0.15, soft: 4 },
  ...FOOTBALL.stands.map((s, i) => own(`football ${i}`, ring(s))),
];
/** Paving along both fronts; its edge is a guess. */
const WALK = [at(-2.6, -2.6), at(-2.6, B.short), at(0, B.short), at(0, 0), at(B.annex, 0), at(B.annex, -2.6)].flat();
export const GROUNDS: Yard[] = [{ p: WALK, lay: [{ s: 'slab', p: [at(-2.6, -2.6), at(-2.6, B.short), at(0, B.short), at(0, -2.6)].flat() }, { s: 'slab', p: [at(0, -2.6), at(0, 0), at(B.annex, 0), at(B.annex, -2.6)].flat() }] }, ...yardsOf(SITES)];
