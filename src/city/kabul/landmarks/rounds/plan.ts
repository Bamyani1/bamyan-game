/**
 * Roundabouts of Kabul and what stands in them. Places and sizes: pictures from above of 29 October and 30 November 2022; heights: shadows there (length = 1.9 x height) against the photos named below.
 *
 * Dahan-e Bagh, the globe (unveiled 6 December 2022): three press photos of 6 and 7 December 2022 (AFP in kuwaittimes.com/new-landmark-puts-world-at-center-of-kabul, hurriyetdailynews.com 179169, euronews.com 2022/12/07).
 * Measured on them against the 8 m the city gave: foot, collar, camera head, cross bar, lattice arm; the shadow gives 9.5 m to the top of the globe, the photos 9.4. It turned five times a minute when it was unveiled; that it still does is a guess.
 * Which way the arm stands comes from the hill behind it on two of the photos, good to about 20 degrees. Guesses: number of posts. Left out: the flag over Afghanistan, all words, the police emblem on the head.
 *
 * Mahmud Khan, the clock tower: two photos of the city (km.gov.af, uploads/2022/06/8851.webp by day, 2022/07/8840.webp at night), height from them and the shadow. Colours seen: south, south-west and west sides; the others are guesses. Left out: the city's emblem (a plain ring).
 * Pul-e Nejat, two gates: photos of about 2010 on Wikimedia Commons ("Pol sokhteh"); the shadows of 2022 show both still standing. Heights good to a metre. Left out: flags and writing.
 * Bagh-e Qazi: no photo, only the shadow: open foot, slim, 16.4 m. Its stone and colours are guesses.
 * Islands: rings and ways as seen in 2022, smaller where the game's roads leave less room. Not built, because nobody shows what they are today: the things in the middle of Karte Mamurin (8 m high), Shama, Ansari and Public Health Square.
 * Milli Bus: yard, rows and number of buses from the picture of 2022; their paint is a guess. Railings of the bridges: seen only at Pul-e Bagh-e Omumi and the footbridge of Sarai Shahzada.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { City, Market } from '../../../types';
import type { Yard } from '../../../../world/valley/yard';
import type { P } from '../../../brick/mesh';
import { MULBERRY } from '../../../../world/treekinds';
import { circle } from '../squares/plan';
export const GLOBE = {
    at: [1699, -1112] as P,
    /** ground */ y: 5.36,
    /** platform: radius, height */ r: 5.4,
    deck: 0.5,
    /** the ball */ ball: 4,
    mid: 5.4,
    /** the way from its middle to the lattice arm, as x and z */ arm: [-0.866, 0.5] as P,
    /** seconds for one turn */ turn: 12,
  },
  /** Mahmud Khan Square: middle of the tower, ground, from there to a wall */ CLOCK = { at: [5371.5, 281] as P, y: 6, r: 3.1 },
  /** Bagh-e Qazi: middle, ground, height */ QAZI = { at: [4014, 1487.5] as P, y: 11.35, h: 16.4, foot: 3.9 },
  /** Pul-e Nejat: middles of the outer piers, metres from the first to the broad one, ground */ SOKHTA = [
    { a: [-1411, 2020.5] as P, b: [-1373.5, 2025.5] as P, mid: 17.6, y: 29.05 },
    { a: [-1405.5, 1958.5] as P, b: [-1366, 1964.7] as P, mid: 20.2, y: 29.05 },
  ],
  MID: P = [2000, 300];
/** Planted islands: middle, ground there with its slope to the east and to the south, height of the kerb. */
export interface Isle {
  id: string;
  at: P;
  ground: [number, number, number];
  kerb: number;
  /** outline, when it is no circle */ p?: number[];
  /** rings from outside in: radius outside, radius inside, what lies there */ rings: [number, number, 'lawn' | 'pave' | 'earth'][];
  /** ways across the planted rings: turns from the south against the clock in parts of a whole one, metres wide */ ways?: { at: number[]; w: number };
  /** low shrubs and roses: how many, in which ring */ shrubs?: [number, number][];
}
export const ISLES: Isle[] = [
  { id: 'health', at: [5607, -1435], ground: [5.715, -0.017, 0.026], kerb: 0.3, rings: [[15.5, 14.2, 'pave'], [14.2, 8.4, 'lawn'], [8.4, 0, 'pave']], ways: { at: [0.1, 0.36, 0.61, 0.87], w: 2.6 }, shrubs: [[90, 1]] },
  { id: 'shama', at: [-1678.3, -811.4], ground: [37.135, -0.0174, -0.0135], kerb: 0.3, rings: [[12.8, 11.9, 'pave'], [11.9, 9.5, 'lawn'], [9.5, 7.9, 'pave'], [7.9, 5.6, 'lawn'], [5.6, 0, 'pave']], ways: { at: [0.02, 0.27, 0.52, 0.77], w: 1.2 }, shrubs: [[56, 1], [30, 3]] },
  { id: 'mamurin', at: [-971, -925], ground: [33.263, -0.0417, -0.0166], kerb: 0.3, rings: [[5.9, 0, 'pave']] },
  { id: 'dehbori', at: [-522, 1331], ground: [27.162, 0.0443, -0.0268], kerb: 0.28, rings: [[5.9, 5.5, 'pave'], [5.5, 0, 'earth']], shrubs: [[14, 1]] },
  { id: 'mahmud', at: [5365, 277.5], ground: [6.206, -0.0383, -0.0174], kerb: 0.45, rings: [[7.5, 7.15, 'pave'], [7.15, 0, 'lawn']], shrubs: [[46, 1]] },
];
const GATES = SOKHTA.flatMap(({ a, b, mid }): [number, number, number][] => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [[...a, 1.8], [a[0] + ((b[0] - a[0]) * mid) / l, a[1] + ((b[1] - a[1]) * mid) / l, 2.6], [...b, 1.8]];
});
/** What drivers go round, also when they turn: see Life.posts. */
export const POSTS: [number, number, number][] = [[...QAZI.at, QAZI.foot], ...GATES, [...CLOCK.at, 3.7], ...ISLES.map((o): [number, number, number] => [...o.at, o.rings[0][0]])];
/** The yard of Milli Bus: buses as they stood on the picture of 2022, middle and way of the nose (0 south, against the clock). The map took such buses for houses. */
export const DEPOT = {
  p: [-1262, 96, -1232, 95, -1186, 103, -1189, 129, -1190, 150, -1191, 164, -1193, 190, -1262, 190],
  y: [29.5, -0.028, -0.012] as [number, number, number],
  at: [-1235, 137] as P,
  buses: [[-1228, 103.5, 0.05], [-1217, 104.2, 0.05], [-1217, 147.6, 1.66], [-1215.6, 164, 0.04], [-1197.2, 170, 0.1], [-1201.5, 180.5, 0.1], [-1192.3, 113, 0.03]] as [number, number, number][],
};
/** The stand at Kote Sangi's northern end: tea and snack carts behind the waiting minibuses and on the far pavement. */
export const CARTS: Market[] = [
  { p: [-1103.2, 300, -1105.5, 322], side: -1, every: 4.2, full: 0.75, loose: true },
  { p: [-1170.5, 304, -1174, 330], side: 1, every: 5, full: 0.6, loose: true },
];
const BORI = ISLES.find((o) => o.id === 'dehbori')!;
export const YARDS: Yard[] = [
  { p: DEPOT.p, lay: [{ s: 'slab', p: DEPOT.p }] },
  /* the broad crowns on Deh Bori's island */ {
    p: circle(BORI.at, BORI.rings[0][0]),
    trees: ([[-2.4, -1.6, 1.15], [2.5, -0.9, 1], [-0.2, 2.6, 1.1]] as const).flatMap(([x, z, k]) => [BORI.at[0] + x, BORI.ground[0] + BORI.ground[1] * x + BORI.ground[2] * z + 0.1, BORI.at[1] + z, MULBERRY, k]),
  },
];
const on = { walk: true, over: true } as const;
export const HANDS: ByHand[] = [
  { id: 'dahan-e bagh', p: [1650, -1135, 1690, -1160, 1730, -1140, 1752, -1106, 1742, -1080, 1705, -1068, 1668, -1078, 1650, -1100], lay: 'tar', ...on },
  { id: 'mahmud khan tower', p: circle(CLOCK.at, 3.7, 12) },
  { id: 'bagh-e qazi tower', p: circle(QAZI.at, 3.9, 8) },
  ...GATES.map(([x, z, r], i): ByHand => ({ id: 'nejat gate ' + i, p: circle([x, z], r, 8) })),
  /* the ground below is laid even: the map's own island would look through */ ...ISLES.map(({ id, at, ground: [g, e, s], rings }): ByHand => {
    const p = circle(at, rings[0][0]);
    return { id: 'isle ' + id, p, level: g + e * (p[0] - at[0]) + s * (p[1] - at[1]), tilt: [e, s], soft: 3, ...on };
  }),
  { id: 'milli bus', p: DEPOT.p, walk: true, lay: 'free', grow: 0 },
  /* the minibuses of Kote Sangi stand level with the road, no longer on the bank beside it */ { id: 'kote sangi stand', p: [-1115.5, 333, -1106.5, 333, -1103.5, 296, -1112.5, 296], level: 31.88, tilt: [0, 0.03], soft: 3, lay: 'free', grow: 0, ...on },
];
const square = (n: string, x: number, z: number) => ({ n, x, z, k: '', r: 110, imp: 2 }),
  bridge = (n: string, x: number, z: number) => ({ n, x, z, k: '', r: 70, imp: 1 });
/** Squares and bridges for the map screen, by their present names. */
export const NAMES: NonNullable<City['marks']> = [
  square('Dahan-e Bagh', 1701, -1112),
  square('Public Health Square', 5600, -1450),
  square('Mahmud Khan Square', 5371, 281),
  square('Bagh-e Qazi', 4004, 1487),
  square('Quran Square', -1396, 2099),
  square('Malik Asghar Square', 3898, 111),
  square('Ansari Square', 3100, -1019),
  square('Turabaz Khan Square', 3642, -630),
  square('Zanbaq Square', 4267, -722),
  square('Wazir Akbar Khan Square', 4411, -1283),
  square('Ariana Square', 4903, -356),
  square('Shama Square', -1678, -811),
  square('Karte Mamurin Square', -966, -965),
  square('Pul-e Surkh', 191, 2143),
  square('Deh Bori Square', -519, 1328),
  square('Cinema Pamir', 3668, 1194),
  bridge('Pul-e Nejat', -1377, 1992),
  bridge('Pul-e Bagh-e Omumi', 4088, 599),
  bridge('Pul-e Khishti', 4484, 860),
  bridge('Sarai Shahzada footbridge', 4338, 641),
  bridge('Pul-e Mahmud Khan', 5343, 262),
  bridge('Asmayi Bridge', 2966, 1400),
];
/** Bagh-e Omumi: photo of about 2010 on Wikimedia Commons ("Pol bridge baghe omoomi", looked at only). The footbridge: another of the same row ("Pol larzanak"); that it is this one is a guess. */
export const RAILS: NonNullable<City['rails']> = [
  [4088.5, 598.9, 'pipes'],
  [4337.7, 641.2, 'bars'],
];
