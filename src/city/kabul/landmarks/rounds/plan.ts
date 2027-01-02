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
  MID: P = GLOBE.at;
const on = { walk: true, over: true } as const;
export const HANDS: ByHand[] = [
  { id: 'dahan-e bagh', p: [1650, -1135, 1690, -1160, 1730, -1140, 1752, -1106, 1742, -1080, 1705, -1068, 1668, -1078, 1650, -1100], lay: 'tar', ...on },
];
