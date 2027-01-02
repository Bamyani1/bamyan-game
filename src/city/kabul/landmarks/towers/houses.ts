/**
 * Malls, hotels and blocks of which no photo of the outside was found (16 Dec and 29 Oct 2022 pictures, web search of 2 January 2027).
 * Measured: outlines (OpenStreetMap), heights from shadow and lean of the picture of 29 October 2022 (good to about one floor), shape and colour of the roofs, which parts are high and which low.
 * GUESSES, all of them: fronts, colours, shops, doors, where a name hangs. Floors: open map where it has them (8 Park Plaza and Kandahar Plaza, 10 Al-Rashid and Golden Star, 14 Bakhtawar Palace, the twins and the Agricultural Development Bank), else counted from the height.
 * Not sure that it is this house: Golden Star Hotel, Mustafa Hotel, City Mall. Great Afghan: three houses stand in its outline, which of them trade is unknown.
 * Golden Star: both outlines follow the leaning roofs, drawn here 8 m further west, on the ground. The bank is the slab on the river road, 48 m by its shadow; the low hall behind it is a guess.
 * Left out: Ariana Hotel (place and use not sure).
 */
import type { HUE, P, Skin } from '../../../brick/mesh';
import { pairs } from '../kit';
import type { Board } from './parts';
export type Side = 'n' | 'e' | 's' | 'w' | 'ne' | 'se' | 'sw' | 'nw';
/** ribbon: bands of glass; curtain: glass between solid ends; grid: piers; flats: balconies; punch: single windows; hall: closed walls with tall panes */
export type Look = 'ribbon' | 'curtain' | 'grid' | 'flats' | 'punch' | 'hall';
export interface Body {
  p: P[];
  G: number;
  h: number;
  n: number;
  look: Look;
  wall: Skin;
  trim: Skin;
  glass: Skin;
  /** height of the ground floor */ g?: number;
  /** no shops */ plain?: boolean;
  /** sides against a neighbour */ blind?: Side[];
  roof?: Skin;
  /** light well or glass roof: middle, half sizes, turn */ well?: [number, number, number, number, number];
  /** glass: a skylight */ lit?: boolean;
  /** rows of small rooflights, metres apart */ lights?: number;
  /** boxes on the roof: along and into the first side, width, depth, height */ huts?: [number, number, number, number, number][];
  /** companies over the shops: side, where along it from 0 to 1 */ firms?: [Side, number, number, Board[]];
  /** glass dome */ dome?: [number, number, number];
  name?: { t: string[]; side: Side; size: number; hue: keyof typeof HUE; skin?: Skin; board?: Skin; /** foot of it over the ground */ y?: number; /** one letter under the other */ down?: boolean; /** stands on the edge of the roof */ high?: boolean };
}
const row = (a: number[], x = 0): P[] => pairs(a).map(([u, v]) => [u + x, v]);
export const HOUSES = {
  majid: [
    { p: row([3742.4, -1113.4, 3768.7, -1095.1, 3791.6, -1127.9, 3765.3, -1146.2]), G: 6.5, h: 17.5, n: 4, look: 'curtain', wall: 'cream', trim: 'bronze', glass: 'tealpane', g: 4.8, dome: [3761.5, -1123.5, 5], huts: [[22, -19, 10, 11, 3.2]], name: { t: ['MAJID MALL'], side: 'sw', size: 1.9, hue: 'white', board: 'maroon' } },
    { p: row([3791.6, -1127.9, 3808.1, -1151.5, 3801.5, -1156, 3785, -1132.4]), G: 6.7, h: 11.5, n: 3, look: 'ribbon', wall: 'cream', trim: 'bronze', glass: 'tealpane', blind: ['sw'] },
    { p: row([3765.3, -1146.2, 3785, -1132.4, 3801.5, -1156, 3781.8, -1169.7]), G: 6.8, h: 5.6, n: 1, look: 'punch', wall: 'render', trim: 'bronze', glass: 'home', blind: ['se', 'sw'], roof: 'cement' },
  ],
  dawoodzai: [
    { p: row([3927.8, 44.7, 3974.7, 68.6, 3988.6, 76.5, 4040.3, -14.8, 3941.5, -75.3]), G: 11.4, h: 10, n: 2, look: 'hall', wall: 'clad', trim: 'blue', glass: 'bluepane', g: 4.6, lights: 8.6, lit: true, well: [3995, 8, 4.5, 13, 0.52], firms: ['w', 0.04, 0.3, [['ETISALAT', 'lime', 'white'], ['AFGHANISTAN INTERNATIONAL BANK', 'blue', 'white']]], name: { t: ['DAWOODZAI', 'SHOPPING MALL'], side: 'w', size: 2, hue: 'blue', board: 'white' } },
  ],
  parkplaza: [
    { p: row([3280.5, -788.4, 3325.2, -756, 3367.6, -814.2, 3322.8, -846.6]), G: 5.5, h: 31, n: 8, look: 'curtain', wall: 'white', trim: 'slate', glass: 'bluepane', g: 4.8, well: [3324, -802, 6, 5, 0.94], lit: true, lights: 11, huts: [[20, -12, 9, 6, 3], [44, -36, 6, 6, 3]], name: { t: ['PARK PLAZA'], side: 'sw', size: 2.6, hue: 'green', board: 'white', high: true } },
  ],
  greatafghan: [
    { p: row([4309.6, 430.1, 4278.1, 489.7, 4291.4, 494.9, 4303.5, 498, 4306, 480, 4319, 437]), G: 9.9, h: 9.5, n: 2, look: 'punch', wall: 'render', trim: 'zinc', glass: 'office', roof: 'zinc', blind: ['nw'] },
    { p: row([4336, 448.8, 4330.5, 460, 4353, 470, 4358.8, 458]), G: 10.3, h: 19, n: 5, look: 'ribbon', wall: 'sand', trim: 'brown', glass: 'greenpane', well: [4345, 459, 4, 3, 0.43], name: { t: ['GREAT AFGHAN', 'SHOPPING CENTRE'], side: 'se', size: 1.15, hue: 'gold', board: 'brown' } },
    { p: row([4330, 464, 4324.5, 474, 4347.5, 484, 4352.5, 474.5]), G: 10.3, h: 9.5, n: 2, look: 'punch', wall: 'sand', trim: 'brown', glass: 'office', roof: 'zinc' },
  ],
  citymall: [
    { p: row([3675.5, -1053.1, 3696.8, -1038.2, 3715.1, -1064.2, 3693.8, -1079]), G: 6.6, h: 16, n: 4, look: 'ribbon', wall: 'slate', trim: 'white', glass: 'tealpane', huts: [[8, -8, 7, 8, 2.8], [15, -22, 6, 6, 2.6]], name: { t: ['CITY MALL'], side: 'sw', size: 1.7, hue: 'red', board: 'white' } },
  ],
  kandahar: [
    { p: row([3122.7, -1864.2, 3128.4, -1860.2, 3131.3, -1864.3, 3154, -1848.3, 3152.8, -1846.6, 3160.4, -1841.2, 3172.5, -1858.2, 3135.6, -1884.5]), G: 4.5, h: 28.5, n: 8, look: 'flats', wall: 'tan', trim: 'madder', glass: 'home', roof: 'zinc', name: { t: ['KANDAHAR', 'PLAZA'], side: 'se', size: 1.5, hue: 'gold', board: 'madder', high: true } },
  ],
  bank: [
    { p: row([3689.5, 1141, 3690.6, 1173.2, 3702.8, 1172.7, 3701.6, 1140.6]), G: 12, h: 48, n: 14, look: 'grid', wall: 'cement', trim: 'render', glass: 'greenpane', g: 5, plain: true, huts: [[10, -10, 9, 7, 3.4]], name: { t: ['AGRICULTURAL', 'DEVELOPMENT BANK'], side: 'w', size: 1.25, hue: 'green', board: 'white', y: 5.4 } },
    { p: row([3702.8, 1172.7, 3714, 1172.2, 3712.9, 1139.4, 3701.6, 1140.6]), G: 13, h: 9, n: 2, look: 'punch', wall: 'cement', trim: 'render', glass: 'office', plain: true, blind: ['w'] },
  ],
  bakhtawar: [
    { p: row([3603.8, -1223.6, 3638.8, -1198.2, 3673.7, -1246, 3638.7, -1271.4]), G: 3.9, h: 46, n: 14, look: 'flats', wall: 'ivory', trim: 'brown', glass: 'home', g: 4.4, well: [3639, -1236, 4, 13, 0.63], huts: [[6, -9, 7, 6, 3], [30, -9, 7, 6, 3], [6, -46, 7, 6, 3], [30, -46, 7, 6, 3]], name: { t: ['BAKHTAWAR', 'PALACE'], side: 'ne', size: 2, hue: 'gold', board: 'brown', high: true } },
  ],
  twins: [
    { p: row([1021, 3107, 1063, 3132, 1072, 3116, 1045, 3100, 1056, 3080, 1042, 3071]), G: 18.6, h: 46, n: 14, look: 'flats', wall: 'cream', trim: 'rose', glass: 'home', blind: [], huts: [[8, -6, 7, 6, 3.2], [33, -6, 6, 6, 3.2]] },
    { p: row([1063.4, 3132.3, 1093, 3150, 1102, 3134, 1072.4, 3116.3]), G: 18.8, h: 46, n: 14, look: 'flats', wall: 'cream', trim: 'rose', glass: 'home', blind: ['nw'], roof: 'azure', huts: [[14, -6, 7, 6, 3.2]] },
  ],
  parkstar: [
    { p: row([3124.4, -797.4, 3081.1, -747.9, 3090.1, -740, 3133.4, -789.5]), G: 7.8, h: 17.5, n: 5, look: 'punch', wall: 'white', trim: 'maroon', glass: 'home', g: 4, plain: true, name: { t: ['PARK STAR HOTEL'], side: 'nw', size: 1.5, hue: 'blue', board: 'white' } },
    { p: row([3164.7, -762.3, 3154.9, -770.9, 3111.5, -721.9, 3121.3, -713.3]), G: 7.8, h: 17.5, n: 5, look: 'punch', wall: 'white', trim: 'maroon', glass: 'home', g: 4, plain: true },
    { p: row([3090.1, -740, 3111.5, -721.9, 3121.4, -733.1, 3100, -751.3]), G: 7.8, h: 10.5, n: 3, look: 'ribbon', wall: 'white', trim: 'maroon', glass: 'tealpane', g: 4, plain: true, roof: 'zinc', blind: ['nw', 'se'], name: { t: ['PARK STAR HOTEL'], side: 'sw', size: 1.1, hue: 'blue', board: 'white' } },
  ],
  kabulstar: [
    { p: row([4178.7, -853.9, 4166.3, -832.7, 4172.2, -829.2, 4168.3, -822.5, 4178.9, -816.3, 4182.9, -823, 4187, -820.6, 4199.5, -841.9]), G: 7.7, h: 27, n: 7, look: 'grid', wall: 'render', trim: 'cream', glass: 'pane', plain: true, roof: 'zinc', name: { t: ['KABUL STAR HOTEL'], side: 'nw', size: 1.35, hue: 'gold', board: 'dark' } },
    { p: row([4199.5, -841.9, 4187, -820.6, 4204.2, -810.6, 4216.7, -831.9]), G: 7.6, h: 25, n: 7, look: 'grid', wall: 'render', trim: 'cream', glass: 'pane', plain: true, blind: ['nw'], huts: [[7, -6, 8, 8, 3]], name: { t: ['KABUL STAR'], side: 'sw', size: 1.5, hue: 'gold', board: 'dark' } },
  ],
  rashid: [
    { p: row([3756.1, -1168.6, 3770.3, -1158.4, 3779.7, -1171.8, 3765.7, -1181.9]), G: 6.3, h: 38.5, n: 10, look: 'ribbon', wall: 'powder', trim: 'white', glass: 'greenpane', roof: 'red', name: { t: ['AL-RASHID HOTEL'], side: 'ne', size: 1.5, hue: 'green', board: 'white', down: true } },
  ],
  goldenstar: [
    { p: row([3332, -1413.4, 3320.5, -1397, 3331.9, -1389.2, 3343.6, -1405.7], -8), G: 5.5, h: 36, n: 10, look: 'curtain', wall: 'ochre', trim: 'gold', glass: 'tealpane', roof: 'white', blind: ['se'] },
    { p: row([3332.1, -1389.4, 3344.2, -1381, 3347.6, -1380, 3350.6, -1383.4, 3358.9, -1395.3, 3343.7, -1405.9], -8), G: 5.4, h: 34, n: 10, look: 'curtain', wall: 'ochre', trim: 'gold', glass: 'tealpane', blind: ['nw'], well: [3338.5, -1394, 5, 4, 0.6], name: { t: ['GOLDEN STAR', 'HOTEL'], side: 'se', size: 1.3, hue: 'gold', board: 'dark', high: true } },
  ],
  mustafa: [
    { p: row([3513, -274, 3491, -288, 3485, -278, 3499, -269, 3500, -271, 3508, -266]), G: 8.7, h: 12, n: 3, look: 'punch', wall: 'blush', trim: 'teal', glass: 'home', roof: 'azure', name: { t: ['MUSTAFA HOTEL'], side: 'sw', size: 0.95, hue: 'red', board: 'white' } },
  ],
} satisfies Record<string, Body[]>;
export type House = keyof typeof HOUSES;
