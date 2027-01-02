/**
 * Roundabouts of Kabul and what stands in them. Places and sizes: pictures from above of 29 October and 30 November 2022; heights: shadows there (length = 1.9 x height) against the photos named below.
 *
 * Dahan-e Bagh, the globe (unveiled 6 December 2022): three press photos of 6 and 7 December 2022 (AFP in kuwaittimes.com/new-landmark-puts-world-at-center-of-kabul, hurriyetdailynews.com 179169, euronews.com 2022/12/07).
 * Measured on them against the 8 m the city gave: foot, collar, camera head, cross bar, lattice arm; the shadow gives 9.5 m to the top of the globe, the photos 9.4. It turned five times a minute when it was unveiled; that it still does is a guess.
 * Which way the arm stands comes from the hill behind it on two of the photos, good to about 20 degrees. Guesses: number of posts. Left out: the flag over Afghanistan, all words, the police emblem on the head.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { P } from '../../../brick/mesh';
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
/** What drivers go round: see Life.posts. */
export const POSTS: [number, number, number][] = [
  [...QAZI.at, QAZI.foot],
  ...SOKHTA.flatMap(({ a, b, mid }): [number, number, number][] => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [[...a, 1.8], [a[0] + ((b[0] - a[0]) * mid) / l, a[1] + ((b[1] - a[1]) * mid) / l, 2.6], [...b, 1.8]];
  }),
];
const on = { walk: true, over: true } as const;
export const HANDS: ByHand[] = [
  { id: 'dahan-e bagh', p: [1650, -1135, 1690, -1160, 1730, -1140, 1752, -1106, 1742, -1080, 1705, -1068, 1668, -1078, 1650, -1100], lay: 'tar', ...on },
];
