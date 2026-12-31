/** Mandawi, the old covered market of Kabul. The house is one of the map's: the block on Mandawi Road whose two light wells show on the satellite picture of 2022. How a sarai there looks inside is from videos (concrete ceiling on beams and square columns, lanes of 2 to 3 metres, no skylights); which house they show nobody says, so the plan of these lanes is a guess. */
import type { Sarai } from '../types';
export const SARAIS: Sarai[] = [
  {
    id: 'mandawi',
    at: [4162.48, 941.09],
    dir: [0.7655, -0.6434],
    y: 12.9,
    h: 2.85,
    lanes: [
      [30.35, 0, 33.15, 78.95],
      [43.9, 14.6, 46.3, 74.4],
      [33.15, 17, 43.9, 19.4],
      [33.15, 43.4, 43.9, 45.6],
      [33.15, 69.4, 43.9, 71.8],
    ],
    ways: [
      [30.35, 33.15],
      [30.35, 33.15, true],
    ],
    stair: [37.9, 45.6, 39.3, 48.4],
    from: 5.4,
    goods: { trims: 11, jewel: 9, cloth: 10, hats: 5, yarn: 6, cosmetics: 9, tools: 5, socks: 7, beads: 5, house: 7 },
    dig: [17.5, 3, 54, 76.5],
  },
];
/** The lane from the bridge at Bagh-e Omomi to Mandawi Road, along it, and on to Jada-e Maiwand: on the satellite picture of 2022 a line of red, white and orange umbrellas and tents stands down its middle. */
export const BAZAARS: [number, number, number, number][] = [
  [4095.4, 625.9, 4276.4, 863],
  [4276.4, 863, 4231.2, 896.7],
  [4231.2, 896.7, 4115.4, 992.5],
  [4115.4, 992.5, 4163.8, 1109.3],
];
