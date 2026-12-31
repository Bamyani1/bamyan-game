/** The masts and stations on Koh-e Asmai, "TV Hill". Places: the open map (each mast is a node there, the round house way 281607067 "TV Tower", the television's house way 281532735). What each mast looks like and how high it is: read off photos of 2007 (heights from the 1.85 m of a car beside them, by eye perhaps 15 % off, the 1 m satellite picture is too coarse to check them; those no photo shows are guesses in the same style). site.json: tools/city/asmai.py. Pure. */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Mast, Paint } from '../../../steel/bars';
import site from './site.json';
export type P = [number, number];
export const MID: P = [2400, 520];
export const HUTS = site.huts as { zone: number; lo: number; hi: number; p: number[] }[];
export const ROAD = site.road as [number, number, number][][];
/** Pipe railings on the valley side, group and road; free where the road from the city comes in. */
export const RAILS: [number, [number, number, number][]][] = [
  [1, ROAD[3].filter((p) => p[0] < 2432 && p[0] > 2205)],
  [2, ROAD[0].filter((p) => p[0] > 2478 && p[0] < 2700)],
];
const RW: Paint[] = ['red', 'white', 'red', 'white', 'red', 'white', 'red'],
  Z: Paint[] = ['zinc'];
type Look = Omit<Mast, 'x' | 'y' | 'z'>;
const slim = (h: number, bands: Paint[], more: Partial<Look> = {}): Look => ({ h, foot: 0.55, top: 0.55, legs: 3, leg: 0.035, bands, ropes: h * 0.42, whips: 5, ...more });
/** By the last four figures of the node on the open map. */
const LOOKS: Record<string, Look> = {
  /* the television's own mast, the widest and highest: yellow and white legs, rust red inside */
  '0400': { h: 62, foot: 5, top: 1.7, straight: 0.8, leg: 0.12, turn: 0.07, bands: ['orange', 'white', 'orange', 'white', 'red', 'white', 'red'], brace: 'white', dishes: [[0.23, 0.12, 0.95], [0.3, 0.9, 0.95], [0.44, 0.62, 1.2], [0.42, 0.2, 0.8], [0.56, 0.75, 0.7], [0.51, 0.15, 1.1], [0.36, 0.42, 0.9], [0.62, 0.45, 0.6], [0.68, 0.2, 0.75]], panels: [4, 0.85], whips: 6, blink: 3.2 },
  '5045': { h: 41, foot: 4.4, top: 1.5, straight: 0.62, leg: 0.09, turn: 0.1, bands: ['red', 'white', 'red', 'white', 'red'], dishes: [[0.34, 0.2, 1], [0.42, 0.45, 0.8], [0.5, 0.15, 0.95], [0.58, 0.8, 0.6]], whips: 4, blink: 2.7 },
  '0402': { h: 33, foot: 2.9, top: 1.3, straight: 0.7, turn: 0.02, bands: ['white', 'red', 'white', 'red'], dishes: [[0.18, 0.1, 0.6], [0.3, 0.4, 0.85], [0.36, 0.85, 0.6], [0.5, 0.35, 0.75], [0.62, 0.1, 0.6]], whips: 14 },
  '0401': { h: 34, foot: 2.6, top: 1, straight: 0.6, leg: 0.06, bands: Z, stage: 0.8, panels: [3, 0.7], dishes: [[0.3, 0.45, 0.6]], blink: 3.7 },
  '3181': { h: 31, foot: 1.6, top: 1, leg: 0.05, turn: 0.2, bands: ['white', 'red', 'white', 'red'], whips: 7 },
  '3183': { h: 21, foot: 1.7, top: 1.1, leg: 0.05, bands: Z, dishes: [[0.55, 0.15, 0.6]], whips: 9 },
  '3182': slim(30, ['red', 'white', 'red', 'white', 'red']),
  '2432': { h: 26, foot: 2.2, top: 0.9, straight: 0.7, leg: 0.055, bands: Z, dishes: [[0.72, 0.95, 0.6], [0.8, 0.3, 0.45]], panels: [1, 0.9] },
  '0404': { h: 40, foot: 3, top: 1.1, straight: 0.8, leg: 0.075, turn: 0.05, bands: RW, panels: [2, 0.85], dishes: [[0.46, 0.8, 0.6], [0.4, 0.78, 0.5], [0.62, 0.1, 0.8], [0.34, 0.3, 0.9], [0.54, 0.45, 0.6]], whips: 9, blink: 3 },
  '5232': { h: 27, foot: 1.5, top: 1, leg: 0.05, bands: ['red', 'white', 'red', 'white', 'red'], whips: 8 },
  '2628': { h: 24, foot: 1.6, top: 0.9, leg: 0.05, bands: Z, stage: 0.6, whips: 7 },
  /* the digital transmitter */ '8838': { h: 45, foot: 3.8, top: 1.3, straight: 0.7, leg: 0.085, turn: 0.12, bands: ['red', 'white', 'red', 'white', 'red', 'white', 'red'], panels: [4, 0.9], dishes: [[0.3, 0.55, 0.9], [0.38, 0.5, 0.6], [0.46, 0.3, 0.9], [0.54, 0.6, 0.75]], blink: 3.4 },
  '2434': { h: 29, foot: 2.4, top: 1, straight: 0.7, bands: ['red', 'white', 'red', 'white', 'red'], dishes: [[0.6, 0.35, 0.6], [0.7, 0.55, 0.6]], panels: [1, 0.9] },
  '2433': { h: 26, foot: 2.4, top: 1, straight: 0.7, bands: Z, dishes: [[0.7, 0.5, 0.6]], panels: [1, 0.9] },
  '3184': { h: 36, foot: 2.9, top: 1.1, straight: 0.75, bands: RW, dishes: [[0.5, 0.25, 0.7], [0.62, 0.3, 0.6], [0.7, 0.1, 0.45]], panels: [2, 0.8], whips: 4 },
  '2435': { h: 25, foot: 2.2, top: 0.9, straight: 0.7, bands: Z, panels: [1, 0.9], dishes: [[0.66, 0.2, 0.45]] },
  '0403': { h: 28, foot: 2.2, top: 1, straight: 0.75, bands: ['red', 'white', 'red', 'white', 'red'], dishes: [[0.6, 0.95, 0.6]], panels: [1, 0.9], whips: 3 },
  /* the three thin ones on ropes, on the hump above the road */
  '0405': slim(44, ['red', 'red', 'white', 'red', 'red', 'white', 'red'], { blink: 3.1 }),
  '0406': slim(38, Z, { whips: 9 }),
  '0407': { h: 35, foot: 4.2, top: 1.6, straight: 0.75, leg: 0.09, turn: 0.1, bands: ['white', 'red', 'white', 'red', 'white', 'red'], dishes: [[0.62, 0.3, 0.5]], blink: 2.9 },
  '3188': { h: 33, foot: 2.6, top: 1.1, straight: 0.8, bands: RW, dishes: [[0.9, 0.2, 0.6], [0.8, 0.3, 0.75], [0.7, 0.15, 0.6], [0.6, 0.9, 0.75], [0.5, 0.85, 0.6]], whips: 2 },
  '0408': { h: 24, foot: 1.6, top: 0.9, leg: 0.05, bands: Z, whips: 6, dishes: [[0.7, 0.3, 0.45]] },
  '0409': slim(32, Z),
  '3189': { h: 27, foot: 2.2, top: 1, straight: 0.7, bands: ['white', 'red', 'white', 'red'], panels: [1, 0.9], dishes: [[0.7, 0.1, 0.6]] },
  '3191': slim(28, Z, { whips: 8 }),
  '2431': { h: 26, foot: 2, top: 0.9, leg: 0.055, bands: ['red', 'white', 'red', 'white', 'red'], panels: [1, 0.9], whips: 4 },
  /* on the round house */ '5801': { h: 15, foot: 1.2, top: 0.8, leg: 0.045, bands: Z, whips: 7, blink: 3.6 },
  '3192': slim(26, Z, { whips: 7 }),
  '0410': { h: 25, foot: 2.2, top: 1, straight: 0.7, bands: ['red', 'white', 'red', 'white', 'red'], panels: [1, 0.9], dishes: [[0.65, 0.8, 0.6]] },
};
/** The round house: middle, radius of its roof, its floor, underside of the roof. */
export const ROUND = { c: [2050.4, 321.2] as P, r: 16.9, floor: 305.7, roof: 309.4 };
/** Terrace of the television's house inside its stone wall, and the house. */
export const TERRACE: { y: number; p: P[] } = {
  y: 308.9,
  p: [
    [2700.5, 667.5],
    [2700, 678],
    [2702.6, 688],
    [2707.4, 696.5],
    [2714.5, 701.6],
    [2723, 702.4],
    [2731, 698.4],
    [2736.2, 690],
    [2737, 680],
    [2734.4, 676],
    [2731.6, 675.2],
    [2724, 675.2],
    [2721, 666.8],
    [2711, 667.4],
  ],
};
export const HOUSE: P[] = [
  [2707.2, 675.9],
  [2722.2, 670.1],
  [2728.2, 685.8],
  [2713.2, 691.6],
];
export const MASTS: Mast[] = Object.entries(site.masts as Record<string, number[]>).flatMap(([id, [x, z, y]]) => {
  const l = LOOKS[id.slice(-4)];
  return l ? [{ ...l, dishes: l.dishes?.map(([t, g, r]): [number, number, number] => [t, g, r * 1.35]), x, z, y: id.endsWith('5801') ? ROUND.roof + 0.4 : id.endsWith('5232') ? TERRACE.y + 7.6 : y }] : [];
});
/** Big dishes on stands on the ground, as beside the huts on a photo of 2007: x, ground, z, radius, compass way in turns. Which ones stand where is a guess. */
export const STANDS: [number, number, number, number, number][] = [
  [2698.2, 307.2, 684.5, 1.5, 0.42],
  [2696.6, 308.0, 679.8, 1.1, 0.38],
  [2741.3, 303.9, 677.2, 1.3, 0.3],
];
/** What stands in the map's own data there makes way; people may walk between the huts, not over their roofs. */
export const ASMAI: ByHand[] = [...site.zones.map((p, i) => ({ id: `asmai_${i}`, walk: true, p })), ...HUTS.map((h, i) => ({ id: `asmai hut ${i}`, p: h.p })), { id: 'asmai terrace', p: TERRACE.p.flat() }];
