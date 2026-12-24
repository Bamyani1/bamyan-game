/** The named public places: true position and outline from the map, the look from photos where there are any, else as usual in Bamyan. */
import { L, type RGB } from '../mb';
import type { Civ, Put } from './civ';
import type { Skin } from './kit';
const N = Math.PI, E = Math.PI / 2, W = -Math.PI / 2;
/** One building: name, middle, direction of the front, free space in front, description. */
export interface Place { n: string; x: number; z: number; yaw: number; front: number; c: Civ; beds?: boolean }
const BLUE: RGB = [58, 100, 150], GREEN: RGB = [62, 116, 88], BROWN: RGB = [112, 78, 54], GREY: RGB = [92, 98, 102], CREAM: RGB = [234, 224, 196], YEL: RGB = [232, 216, 162], WH: RGB = [238, 235, 224], PALE: RGB = [212, 222, 226], SAND: RGB = [214, 194, 160], ROSE: RGB = [214, 176, 152];
const sk = (tint: RGB, frame: RGB, base = 0.5, mat: number = L.PLASTER): Skin => ({ mat, tint, frame, base });
const WINS: Civ['win'] = [1.5, 1.45, 0.95, 3], CEM: RGB = [220, 212, 198];
const civ = (w: number, d: number, n: number, skin: Skin, x: Partial<Civ> = {}): Civ => ({ w, d, n, h: n * 3.45 + 0.15, skin, roof: 'flat', rc: [120, 140, 150], win: WINS, door: [w / 2, 1.5, 2.35], ...x });
const top = (w: number, d: number, k = 0): Put[] => [['tank', w * 0.2, -d * 0.7], ['solar', w * 0.55, -d * 0.45], ['solar', w * 0.55 + 2.3, -d * 0.45], ...(k ? ([['dish', w * 0.8, -d * 0.3, 0.6]] as Put[]) : [])];
/** Rows of a thing: n along x, m along z. */
const grid = (k: string, x: number, z: number, n: number, m: number, dx: number, dz: number, t = 0, a = 0): Put[] => Array.from({ length: n * m }, (_, i) => [k, x + (i % n) * dx, z - ((i / n) | 0) * dz, t, a] as Put);
export const PLACES = (id: (en: string) => number): Place[] => [
  // airport after photos of 2017 (JICA, UNOPS): stone walls, white veranda, round room on the roof; hall with stone-topped desks. Place and outline from the map
  { n: 'BAMYAN AIRPORT', x: -122.7, z: 1089.1, yaw: 0.337, front: 7, c: civ(50, 12.6, 1, sk([255, 252, 244], [74, 78, 82], 0, L.BRICKMUD), { h: 4.7, ver: 4, edge: [255, 252, 246], win: [2.2, 1.7, 0.95, 3.4], door: [25, 2.6, 2.6], back: 25, porch: [9, 3], sign: ['BAMYAN AIRPORT', 5, 2.98], sign2: true, room: { x0: 12, x1: 38, d: 12.6, h: 3.8, wall: [246, 245, 240], dado: [188, 186, 178], stripe: [126, 36, 42], floor: L.CONCRETE, ft: [255, 252, 246], thru: true, things: [
    ['counter', 14.6, -3.4, E, 2], ['counter', 14.6, -6.8, E, 2], ['counter', 14.6, -10.2, E, 2], ['xray', 18.6, -10.2, 0], ['scale', 16.3, -5.1, E], ['bags', 16.8, -1.2, 0.3], ['poster', 12.03, -6.4, E, id('CHECK-IN')], ...grid('seats', 31, -3.4, 2, 3, 3, 2.5, 0, 1), ['poster', 37.97, -4, W, 1], ['poster', 37.97, -7, W], ['poster', 37.97, -8.4, W], ['plant', 37.4, -1], ['plant', 37.4, -11.6], ['cooler', 37.6, -10.4, W], ['clock', 12.03, -2, E], ['desk', 30.6, -10.8, 0, 1], ['chair', 30.6, -11.7, 0, 1]] } }) },
  { n: 'airport fire station', x: -85.6, z: 1076.4, yaw: 0.337, front: 4, c: civ(17, 12, 2, sk([255, 252, 244], [240, 240, 236], 0, L.BRICKMUD), { h: 6.6, win: [2, 1.4, 1.2, 4.2], door: [15.4, 1.1, 2.3], bays: 2, edge: [255, 252, 246], pil: [246, 245, 240], band: [246, 245, 240], sign: ['FIRE STATION', 4, 3.5] }) },
  // old provincial hospital: outlines mapped, long low wards; the look is a guess
  { n: 'BAMYAN HOSPITAL', x: 531, z: -713, yaw: 1.53, front: 5, beds: true, c: civ(33.7, 17.6, 1, sk(WH, GREEN), { h: 4.1, win: [1.5, 1.5, 0.95, 2.8], door: [16.8, 1.7, 2.4], porch: [6, 2.6], sign: ['BAMYAN HOSPITAL', 5], band: [120, 170, 150], top: top(33.7, 17.6), room: { x0: 8, x1: 26, d: 9, h: 3.3, wall: [240, 240, 232], dado: [150, 190, 176], floor: L.CONCRETE, ft: [246, 244, 236], things: [
    ['counter', 12, -7, 0, 1], ['poster', 12, -8.76, 0, id('REGISTRATION')], ['shelf', 9.4, -8.5, 0, 1], ['chair', 12.5, -8.1, 0, 1], ['seats', 21, -2, N, 0], ['seats', 21, -4.4, 0, 0], ['seats', 21, -6.4, 0, 0], ['seats', 23.6, -4.4, 0, 0], ['seats', 23.6, -6.4, 0, 0], ['trolley', 8.75, -4, 0], ['cabinet', 17.6, -8.5, 0, 1], ['cabinet', 18.7, -8.5, 0, 1], ['poster', 25.97, -3, W], ['poster', 25.97, -5, W], ['poster', 21, -8.77, 0], ['poster', 23, -8.77, 0], ['cooler', 25.6, -8.4, W], ['clock', 16, -8.77, 0], ['stove', 15.6, -4.6, 0, 3.2], ['plant', 25.5, -0.9], ['scale', 9.2, -1.4, N]] } }) },
  { n: 'ward A', x: 537, z: -752, yaw: 0.0, front: 1, c: civ(27, 11, 1, sk(WH, GREEN), { h: 3.7, win: [1.4, 1.4, 0.95, 2.7], band: [120, 170, 150], top: [['tank', 5, -5]] }) },
  { n: 'ward B', x: 505.5, z: -714, yaw: -1.61, front: 1.5, c: civ(16.5, 19, 1, sk(WH, GREEN), { h: 3.7, win: [1.4, 1.4, 0.95, 2.7], band: [120, 170, 150], top: [['tank', 5, -7]] }) },
  // university: outlines mapped; two-storey blocks, a guess
  { n: 'BAMYAN UNIVERSITY', x: 639, z: -710, yaw: -0.09, front: 5, c: civ(50.6, 14.7, 2, sk(SAND, BROWN, 0.7), { win: [1.7, 1.6, 0.95, 3.1], door: [18, 2, 2.6], porch: [7, 3], sign: ['BAMYAN UNIVERSITY', 6.4], pil: [232, 218, 190], band: [226, 214, 190], top: top(50, 14, 1) }) },
  { n: 'faculty', x: 651, z: -676, yaw: -1.64, front: 4, c: civ(40, 17, 2, sk(SAND, BROWN, 0.7), { win: [1.7, 1.6, 0.95, 3.1], porch: [5, 2.4], pil: [232, 218, 190], band: [226, 214, 190], top: top(40, 17) }) },
  { n: 'university annex', x: 683, z: -705, yaw: -0.09, front: 2, c: civ(25.7, 4.6, 1, sk(SAND, BROWN), { h: 3.4 }) },
  // schools: cream-yellow walls, pale blue parapet and blue windows as in a photo of a Bamyan high school
  { n: "GIRLS' HIGH SCHOOL", x: -798.7, z: -388.7, yaw: 0.51, front: 4, c: civ(25, 9.7, 1, sk(YEL, BLUE), { h: 4, edge: [206, 222, 232], win: [1.4, 1.5, 0.95, 2.6], door: [12.6, 1.5, 2.35], porch: [4, 1.9], sign: ["GIRLS' HIGH SCHOOL", 4], top: [['solar', 5, -4], ['tank', 21, -6]], room: { x0: 11, x1: 24, d: 9.7, h: 3.2, wall: [236, 232, 214], dado: [126, 164, 188], floor: L.CONCRETE, ft: [240, 234, 222], things: [
    ...grid('pupil', 15, -2.2, 4, 3, 1.5, 2.25, E), ['board', 23.98, -4.6, W], ['desk', 22.4, -7.9, W], ['chair', 23.3, -7.9, W], ['stove', 12.2, -8.3, 0, 3.1], ['poster', 14.5, -9.48, 0, 1], ['poster', 16.5, -9.48, 0], ['poster', 18.5, -9.48, 0], ['poster', 20, -9.48, 0], ['shelf', 11.35, -5.6, E], ['clock', 23.98, -8.6, W]] } }) },
  { n: 'BAMICA INSTITUTE', x: 1401.8, z: -135.1, yaw: -0.43, front: 5, c: civ(63, 13.5, 2, sk(YEL, BLUE), { win: [1.7, 1.6, 0.95, 3], edge: [206, 222, 232], door: [31.5, 2.2, 2.6], gallery: true, sign: ['BAMICA INSTITUTE', 5.2], top: top(63, 14) }) },
  { n: 'Bamica west', x: 1344, z: -84, yaw: 1.14, front: 2.5, c: civ(38, 9, 1, sk(YEL, BLUE), { h: 3.8, edge: [206, 222, 232], win: [1.5, 1.5, 0.95, 2.7] }) },
  { n: 'AAYENDA SCHOOL', x: -106, z: 1755.4, yaw: -2.07, front: 3, c: civ(18.9, 12.2, 2, sk(PALE, BLUE), { win: [1.5, 1.5, 0.95, 2.6], sign: ['AAYENDA SCHOOL', 4], porch: [3.6, 1.8], band: [236, 238, 236], top: top(18, 12) }) },
  { n: "SAYED ABAD GIRLS' SCHOOL", x: 570.2, z: 1321, yaw: 1.61, front: 4, c: civ(21.5, 13.5, 1, sk(YEL, BLUE), { h: 4, edge: [206, 222, 232], win: [1.4, 1.5, 0.95, 2.6], porch: [4, 1.9], sign: ["SAYED ABAD GIRLS' SCHOOL", 4.4], top: [['solar', 5, -4], ['tank', 17, -6]] }) },
  // offices: outlines mapped, looks guessed
  { n: 'PROVINCIAL COUNCIL', x: 2, z: 173, yaw: -0.14, front: 4, c: civ(19, 16.3, 2, sk(WH, BROWN, 0.6, L.PLASTER), { win: [1.5, 1.6, 0.95, 2.9], porch: [5, 2.6], sign: ['PROVINCIAL COUNCIL', 5], pil: [206, 190, 160], band: [206, 190, 160], top: top(19, 16, 1) }) },
  { n: "GOVERNOR'S GUEST HOUSE", x: -433, z: 1013, yaw: 0.26, front: 4, beds: true, c: civ(27, 12.3, 1, sk(CREAM, BROWN, 0.8), { h: 4, roof: 'hip', rc: [134, 74, 58], win: [1.6, 1.6, 0.9, 3], porch: [5, 2.4], sign: ["GOVERNOR'S GUEST HOUSE", 4, 2.85] }) },
  { n: 'TAX OFFICE', x: -26.7, z: 228.4, yaw: 0, front: 1.6, c: civ(12, 9.2, 1, sk(PALE, GREY), { h: 3.8, sign: ['TAX OFFICE', 3.6], win: [1.3, 1.4, 0.95, 2.6], top: [['dish', 9, -3, 0.6]] }) },
  { n: 'COMMUNICATIONS', x: -34.3, z: 262, yaw: -1.6, front: 2.5, c: civ(32, 14, 2, sk(PALE, BLUE), { sign: ['COMMUNICATIONS', 4.6], porch: [4, 2], band: [240, 240, 236], top: [['dish', 6, -4, 0.6], ['dish', 9, -4, 0.6], ['tank', 24, -8]] }) },
  // library: outline mapped; room is a guess
  { n: 'PUBLIC LIBRARY', x: -386.5, z: 966, yaw: -1.26, front: 3, c: civ(20.6, 8.7, 1, sk(CREAM, GREEN), { h: 3.9, win: [1.5, 1.5, 0.95, 2.7], door: [10.3, 1.5, 2.35], porch: [3.6, 1.8], sign: ['PUBLIC LIBRARY', 4], top: [['solar', 6, -4]], room: { x0: 2, x1: 18.6, d: 8.7, h: 3.1, wall: [238, 232, 214], dado: [176, 156, 126], floor: L.PLANKS, ft: [196, 160, 122], things: [
    ...([3.4, 5.4, 7.4, 13.2, 14.5, 15.8] as number[]).map((x) => ['shelf', x, -8.3, 0] as Put), ['bookrow', 4, -5.6, E], ['bookrow', 5.8, -5.6, E], ['bookrow', 7.6, -5.6, E], ['desk', 12.6, -5.6, 0, 1], ['chair', 12.6, -6.5, 0, 1], ['rug', 15.6, -3.4, 0, 1.4], ['table', 15.6, -2.9, 0, 1], ['chair', 15.1, -2, N], ['chair', 16.1, -2, N], ['chair', 15.1, -3.8, 0], ['chair', 16.1, -3.8, 0], ['table', 4.6, -2.4, 0, 1], ['chair', 4.2, -3.3, 0], ['chair', 5, -1.5, N], ['stove', 17.4, -6, 0, 3], ['poster', 18.57, -3.2, W, 1], ['poster', 18.57, -4.6, W], ['clock', 10.3, -8.48, 0], ['plant', 2.6, -0.9], ['plant', 18, -0.9]] } }) },
  { n: 'NEW KABUL BANK', x: 829.6, z: -312, yaw: 0, front: 3, c: civ(20, 14, 2, sk(PALE, GREY), { win: [2, 1.7, 0.8, 3.2], sign: ['NEW KABUL BANK', 6], porch: [4, 2], band: [70, 96, 140], top: top(20, 14, 1) }) },
  { n: 'AFGHAN UNITED BANK', x: 99.7, z: 1633, yaw: -0.42, front: 2.5, c: civ(14.3, 11, 2, sk(WH, GREY), { win: [1.8, 1.6, 0.9, 3], sign: ['AFGHAN UNITED BANK', 5], band: [80, 130, 110], top: top(14, 11) }) },
  { n: 'RADIO BAMYAN', x: 106, z: 1737, yaw: W, front: 2.5, c: civ(12, 8, 1, sk(CREAM, BLUE), { h: 3.8, win: [1.3, 1.4, 0.95, 2.6], sign: ['RADIO BAMYAN', 3.8], top: [['dish', 3, -3, 0.6], ['solar', 7, -4]] }) },
  // hotels and guest houses: outlines mapped; Koh-e-Baba's lobby and all looks guessed
  { n: 'KOH-E-BABA GUEST HOUSE', x: -207.4, z: 936, yaw: 1.71, front: 2, beds: true, c: civ(18.3, 7.7, 1, sk(SAND, BROWN, 0.7), { h: 3.8, win: [1.4, 1.4, 0.95, 2.6], door: [9.1, 1.3, 2.25], porch: [3.4, 1.8], sign: ['KOH-E-BABA GUEST HOUSE', 4], top: [['solar', 4, -3], ['tank', 15, -5]], room: { x0: 3.2, x1: 15, d: 7.7, h: 2.9, wall: [236, 222, 192], dado: [186, 150, 110], floor: L.CONCRETE, ft: [226, 210, 186], things: [
    ['counter', 13, -5.6, W, 0], ['shelf', 14.75, -5.6, W, 1], ['chair', 14, -4.3, W], ['desk', 14.3, -1.3, W, 1], ['rug', 6.2, -5.4, 0, 1.2], ['rug', 6.2, -3.3, 0, 1.2], ['mattress', 4.9, -7.05, 0], ['mattress', 7, -7.05, 0], ['mattress', 3.95, -5.4, E], ['mattress', 3.95, -3.2, E], ['dastar', 6, -4.7, 0], ['stove', 9.4, -6.6, 0, 2.8], ['poster', 6, -7.48, 0, 1], ['poster', 3.23, -4.2, E], ['clock', 9.4, -7.48, 0], ['bags', 11.8, -1, 0], ['plant', 3.8, -0.9]] } }) },
  { n: 'ROYAL HOTEL', x: 336.4, z: 193.4, yaw: 2.87 - N, front: 5, beds: true, c: civ(41.8, 20, 3, sk(ROSE, BROWN, 0.8), { win: [1.5, 1.6, 0.9, 2.8], door: [20.9, 2.4, 2.6], porch: [8, 3.4], sign: ['ROYAL HOTEL', 6], pil: [236, 222, 200], band: [236, 222, 200], top: top(41, 20, 1) }) },
  { n: 'NEGIN HOTEL', x: 947.8, z: -280.5, yaw: -0.26, front: 2.5, c: civ(9.4, 13.4, 2, sk(PALE, BLUE), { win: [1.5, 1.6, 0.9, 2.7], door: [4.7, 1.3, 2.3], sign: ['NEGIN HOTEL', 4.6], gallery: true, top: top(9, 13) }) },
  { n: 'GARZANDOI GUEST HOUSE', x: -312.5, z: 281, yaw: -0.33, front: 2.5, c: civ(11, 8.4, 1, sk(SAND, GREEN, 0.7), { h: 3.7, win: [1.2, 1.3, 0.95, 2.4], door: [5.5, 1.2, 2.2], sign: ['GARZANDOI GUEST HOUSE', 3.6], top: [['solar', 3, -3]] }) },
  { n: 'HIGHLAND GUEST HOUSE', x: -60.2, z: -168.7, yaw: 2.06, front: 2.5, c: civ(21.8, 13, 2, sk(SAND, BROWN, 0.9), { win: [1.4, 1.5, 0.9, 2.7], gallery: true, sign: ['HIGHLAND GUEST HOUSE', 4.6], top: top(21, 13, 1) }) },
  { n: 'BAMYAN HOTEL', x: -319, z: 345, yaw: 1.24, front: 4, c: civ(47.8, 11.4, 2, sk(CREAM, BROWN, 0.8), { win: [1.4, 1.5, 0.9, 2.9], gallery: true, sign: ['BAMYAN HOTEL', 5.6], top: top(47, 11) }) },
  { n: 'ROOF OF BAMYAN HOTEL', x: -562, z: 295, yaw: N, front: 4, beds: true, c: civ(26, 11, 1, sk([226, 200, 160], BROWN, 0.7), { h: 3.9, win: [1.3, 1.4, 0.95, 2.6], sign: ['ROOF OF BAMYAN HOTEL', 4.4, 2.7], porch: [4, 2], top: [['yurt', 4.5, -5.5], ['yurt', 20.5, -5.5], ['hut', 12.5, -7.5], ['tank', 24.4, -9]] }) },
  { n: 'SILK ROAD HOTEL', x: -524.7, z: 102, yaw: N, front: 4, beds: true, c: civ(22, 11, 2, sk(SAND, BROWN, 0.8), { win: [1.4, 1.5, 0.9, 2.8], gallery: true, sign: ['SILK ROAD HOTEL', 4.6], top: top(22, 11) }) },
  { n: 'MAHDI HOSPITAL', x: 852.1, z: -267.2, yaw: N - 0.262, front: 4, beds: true, c: civ(42.6, 21.6, 1, sk(WH, GREEN), { h: 4, win: [1.5, 1.5, 0.95, 2.9], porch: [6, 2.6], sign: ['MAHDI HOSPITAL', 5.6], band: [120, 170, 150], top: top(42, 20, 1) }) },
  // police and fire station: outlines mapped
  { n: 'POLICE', x: -30.6, z: 1880.8, yaw: 1.14, front: 2, c: civ(15.9, 6.6, 1, sk(PALE, GREY), { h: 3.6, win: [1.2, 1.3, 1, 2.6], door: [4.2, 1.5, 2.35], sign: ['POLICE', 3.4] }) },
  { n: 'FIRE STATION', x: -67.3, z: 1883, yaw: -2.05, front: 5, c: civ(36, 14, 1, sk(WH, [176, 52, 42]), { h: 5, win: [1.5, 1.4, 1.1, 3.2], door: [31.5, 1.2, 2.3], bays: 5, sign: ['FIRE STATION', 5], band: [176, 52, 42], top: [['tank', 30, -9]] }) },
];
/** Yard walls and what stands in the yards. gate: a point on the ring, width, name. */
export const YARDS: { p: number[]; k: number; h: number; gates: [number, number, number, string?][] }[] = [
  { p: [558, -762, 544, -766, 534, -773, 524, -788, 512, -800, 493, -807, 491, -798, 494, -774, 483, -768, 479, -726, 472, -661, 511, -656, 557, -651, 568, -664, 565, -677, 559, -713], k: 2, h: 2.1, gates: [[545, -652.3, 5, 'BAMYAN HOSPITAL']] },
  { p: [590, -648, 687, -648, 697, -646, 702, -726, 599, -737], k: 2, h: 2, gates: [[617, -648, 6, 'BAMYAN UNIVERSITY']] },
  { p: [-798, -354, -777, -365, -773, -374, -763, -380, -799, -406, -818, -394], k: 3, h: 2, gates: [[-787.5, -359.5, 4.6, "GIRLS' HIGH SCHOOL"]] },
  { p: [1313, -60, 1350, -53, 1378, -43, 1390, -56, 1460, -132, 1372, -168], k: 2, h: 2, gates: [[1364, -48, 5, 'BAMICA INSTITUTE']] },
  { p: [-274, 1194, -406, 1240, -441.5, 1133, -311, 1087], k: 2, h: 2.4, gates: [[-292, 1141, 6]] },
];
/** Single things: name, x, z, turn, number. */
export const LOOSE: [string, number, number, number, (number | string)?][] = [
  ['tent', 549, -693, 0, 0], ['genset', 516, -668, 0], ['tankhi', 500, -668, 0], ['benchout', 543.5, -706, E], ['benchout', 543.5, -720, E], ['solarr', 486, -700, 0], ['solarr', 486, -706, 0], ['lampost', 552, -665, 0],
  ['bed2', 606, -690, 0, 5], ['bed2', 606, -676, 0, 5], ['benchout', 612, -692, 0], ['benchout', 620, -692, 0], ['lampost', 624, -664, 0], ['lampost', 612, -664, 0], ['solarr', 608, -722, 0], ['tankhi', 693, -716, 0],
  ['bed2', -801, -372, 0.51, 3], ['benchout', -782, -375, 0.51], ['tankhi', -806, -385, 0.51], ['bed2', 1362, -112, -0.43, 4], ['bed2', 1402, -104, -0.43, 4], ['tankhi', 1440, -128, 0], ['lampost', 1376, -76, 0],
  
  ...([[551, -703], [551, -722], [549, -668], [541, -668], [604, -668], [604, -684], [612, -668], [630, -668], [636, -690], [-783, -369], [-803, -365], [1356, -72], [1380, -80], [1390, -112], [1410, -96], [1374, -96], [-439, 1024], [-426, 1021], [-300, 354], [-306, 336], [-574, 284], [-552, 285], [-534, 88], [-515, 88], [-206, 924]] as number[][]).map(([x, z]) => ['sapling', x, z, x % 3] as [string, number, number, number]),
  ['mast', 566.4, 1817.7, 0.4, 34], ['mast', 114, 1732, 0, 18], ['mast', -20, 268, 0, 24], ['lampost', -134, 1062, 0], ['lampost', -108, 1053, 0], 
  ['watch', -311.1, 1087.2, 0], ['watch', -441.5, 1132.9, 0], ['watch', -406.4, 1240.2, 0], ['watch', -274.3, 1193.7, 0], ['niche', -125.7, 1101.8, 0.337], ['cabin', -151, 1101.4, 0.337, 0], ['cabin', -158, 1103.8, 0.337, 0], ['cabin', -166, 1106.6, 0.337, 1], ['lantern', -280, 400, 0],
  ['lawn', -1077, 392, 0, 0], ['lawn', -1049, 387, 0, 1], ['nameplate', -1067, 396.5, 0.6, 'MIR SAYED HASHEM AQA SQUARE'], ['lampost', -1052, 391, 0],
  ['bed2', -433, 1027, 0.26, 5], ['benchout', 6, 187, 0], ['genset', 312, 200, 2.87], ['nameplate', -149.4, -176.4, 0, 'BUS STATION'], ['nameplate', -295, 172, 0.55, 'CULTURAL CENTRE'],
];
/** Trodden ways from the yard gate to the door: place, gate. */
export const PATHS: [string, number, number][] = [['BAMYAN HOSPITAL', 545, -652.3], ['BAMYAN UNIVERSITY', 617, -648], ["GIRLS' HIGH SCHOOL", -787.5, -359.5], ['BAMICA INSTITUTE', 1364, -48], ['ROYAL HOTEL', 325, 230], ["GOVERNOR'S GUEST HOUSE", -427, 1034]];
/** Yards that stay free of houses: middle, size. */
export const KEEP = [[-158, 1104, 26, 10], [553, -712, 13, 32], [551, -676, 16, 30], [617, -676, 46, 46], [676, -676, 16, 44], [-789, -371, 20, 16], [1384, -98, 40, 40]];
/** Cemetery below the cliff, and the grass triangles of the square. */
export const CEMETERY = [-744, -598, -697, -597, -667, -593, -628, -600, -605, -614, -608, -622, -619, -627, -627, -634, -647, -641, -644, -692, -669, -697, -689, -706, -717, -732, -727, -746, -733, -752, -737, -762, -754, -774, -772, -761, -784, -759, -792, -748, -806, -746, -822, -730, -832, -717, -837, -708, -840, -691, -847, -681, -850, -644, -821, -644, -768, -628, -765, -601, -764, -594];
/** Low wall of the cemetery along the road: one line per stretch, people walk in between them. */
export const GRAVEWALL = [[-704, -598, -690, -596.6, -667, -595.6, -648, -596.6], [-644.8, -596.9, -628, -600.2, -612.4, -608.4, -612, -618]];
export const LAWNS = [[-1074, 386, -1079, 396, -1088, 407, -1062, 398, -1071, 374], [-1048, 386, -1061, 378, -1053, 396, -1034, 390]];
/** Signs that no other list has: Dari, English. */
export const SIGNS: [string, string][] = [['هوتل بام بامیان', 'ROOF OF BAMYAN HOTEL'], ['پذیرش مسافران', 'CHECK-IN'], ['ثبت‌نام مریضان', 'REGISTRATION'], ['شورای ولایتی بامیان', 'PROVINCIAL COUNCIL'], ['مهمان‌خانه ولایت', "GOVERNOR'S GUEST HOUSE"], ['نوی کابل بانک', 'NEW KABUL BANK'], ['مرکز فرهنگی بامیان', 'CULTURAL CENTRE'], ['پولیس', 'POLICE'], ['چوک میر سید هاشم آغا', 'MIR SAYED HASHEM AQA SQUARE'], ['ایستگاه بس', 'BUS STATION']];

/** Car parks for the traffic: middle, direction of the cars, how many side by side. */
export const PARKING: [number, number, number, number][] = [[-140, 1058, 0.337, 8], [350, 212, -0.27, 5], [548, -662, 0, 3], [628, -655, 0, 4], [-990, -605, 0.35, 8], [360, -188, 0, 6]];
