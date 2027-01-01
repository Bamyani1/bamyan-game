/**
 * Where the mosques and the old houses of Murad Khani stand: outlines in their own axes, places in the city's metres, and the ground they keep free.
 * Khatam-un-Nabiyyin (mosque and university), Haji Yaqub, Wazir Akbar Khan, the shrine of Abul Fazl. All of them are shut. Sources and guesses stand over the shapes.
 */
import { KIND } from '../../../../world/plots';
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
export type P = [x: number, z: number];
const area = (p: P[]) => p.reduce((s, [x, z], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * z, 0);
/** In the order in which walls look outwards and roofs up. */
export const turned = (p: P[]) => (area(p) > 0 ? [...p].reverse() : p);
export const rect = (x0: number, x1: number, z0: number, z1: number): P[] => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
export const pairs = (p: number[]): P[] => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
/** Regular outline of n sides; r to the middle of a side, `a` the way one of them looks. */
export const sides = (x: number, z: number, r: number, n = 8, a = 0): P[] => Array.from({ length: n }, (_, i) => a + Math.PI / n - (i * 2 * Math.PI) / n).map((q) => [x + (Math.cos(q) * r) / Math.cos(Math.PI / n), z + (Math.sin(q) * r) / Math.cos(Math.PI / n)]);
/** Khatam-un-Nabiyyin, axes from the middle of the dome: x along the court to the road, z to the south-west. Fence round mosque and court. */
export const GROUND: P[] = [[-34, -25.5], [70.6, -25.5], [70.6, 24.8], [-34, 24.8]];
/** Way in from the road between mosque and hall, the round place and the ways between the houses: convex pieces. */
export const WAYS: P[][] = [
  [[-38, 25.2], [75, 25.2], [75, 31], [-38, 31]],
  sides(-46, 25, 21, 10),
  [[-64, 6], [-34, 6], [-34, 34], [-64, 34]],
  [[-62, 30], [-52, 30], [-52, 132], [-62, 132]],
  [[-139, 32.5], [-52, 32.5], [-52, 37.5], [-139, 37.5]],
  [[-56, -30], [-44, -30], [-38, 12], [-54, 12]],
];
export const LIBRARY = pairs([-112.5, 5.9, -95.6, 6.9, -95.9, 10.5, -81.6, 11.4, -81.7, 12.5, -76.2, 12.9, -72.1, 17.2, -73.1, 31.1, -121.1, 29.3, -130.1, 29.3, -133.9, 28.5, -138.8, 30.5, -138.2, 21.2, -135, 19.5, -134.8, 15.7, -130.7, 12.6, -125.3, 12.9, -125.2, 10.4, -112.9, 11.2]);
export const BOW = pairs([-138.7, 71.1, -138.8, 64.3, -139.8, 58.1, -139.7, 50.5, -137, 44.6, -131.7, 40.9, -126, 39, -118.5, 38.6, -104.9, 37.9, -94.1, 38.4, -84.8, 38.9, -77.7, 39.5, -73.8, 42.4, -69.3, 49.2, -67.6, 57.8, -67.5, 71.2, -84.5, 71.5, -84.7, 63.1, -85.7, 55.2, -93.5, 55.4, -96.3, 63, -112.8, 63.2, -116.5, 55.7, -125.8, 55.9, -125.7, 70.9]);
export const RING = pairs([-141, 85.2, -139.1, 81.1, -133, 79.3, -127.9, 83.1, -126.7, 89.4, -127.9, 130, -114.2, 129.5, -113.6, 134.4, -107.8, 137.7, -97.7, 137.7, -93.2, 133.8, -88.7, 130.1, -80.5, 130.4, -78, 83.2, -75.3, 79.8, -68.8, 79.6, -64.7, 83.6, -63.8, 96.4, -65.5, 108, -65.8, 135.3, -59.6, 135.4, -56, 140.4, -55.9, 144.3, -61.7, 149.8, -62.9, 169.7, -65.6, 174.4, -71.1, 176.8, -78, 172.7, -77.5, 158.8, -84.9, 158.9, -89.2, 162.7, -99.8, 165.9, -106, 167.3, -111.7, 166.1, -117.6, 169.8, -126.8, 171.4, -133.6, 177, -139.8, 172, -140, 155.3, -141, 146.8, -145, 149.2, -149.7, 146.4, -150.7, 142, -148.9, 137.4, -145.1, 135.6, -141.2, 136.7, -140.5, 101.7]);
/** Haji Yaqub: hall and low room */
export const YAQUB: P[] = rect(-13.6, 13.6, -8, 8),
  ANNEX: P[] = rect(7, 19, 10.5, 21);
/** Wazir Akbar Khan: hall, side house, low houses */
export const HALL: P[] = rect(-16.9, 16.9, -10.5, 10.5),
  STRIP: P[] = [[-13, 14.4], [-9.4, 10.8], [2.6, 22.6], [-1.1, 26.3]],
  LODGE: P[] = [[14.4, 12.5], [28.8, 24.4], [16.4, 39.1], [2.2, 27.3]],
  /** foot of the minaret */ TOWER: P = [2.5, 15.5];
/** What he walks round: the houses and the yard between them. */
const WAZIR: P[] = [[-16.9, -10.5], [16.9, -10.5], [16.9, 10.5], [14.4, 12.5], [28.8, 24.4], [16.4, 39.1], [2.2, 27.3], [-1.1, 26.3], [-13, 14.4], [-16.9, 10.5]];
/** The shrine: axis of its bay, the bay's middle and radius */
export const AXIS = 2.6,
  /** the round bay: its middle and radius */ BAY = { x: 11.6, r: 8.3 };
export const BODY: P[] = [[-14.5, 14], [1.8, 14], [1.8, 17.9], [12.6, 17.9], [12.9, -13.3], [4.3, -13.3], [4.3, -17.6], [-11.2, -17.6], [-11.2, -13.3], [-14.5, -13.3]];
export const arc = (n: number, r = BAY.r): P[] => Array.from({ length: n + 1 }, (_, i) => Math.PI * (0.5 - i / n)).map((a) => [BAY.x + Math.cos(a) * r, AXIS + Math.sin(a) * r]);
/** House and bay, what he walks round. */
export const OUTLINE: P[] = [...BODY.slice(0, 4), ...arc(8), ...BODY.slice(4)];
/* The old houses. */
/** How a side looks: to the lane, to a court, or bare. */
export type Side = 'lane' | 'court' | 'bare' | 'posts';
export interface House {
  id: string;
  /** middle, ground there, turn */ at: [number, number, number, number];
  /** half of its width and depth */ x: number;
  z: number;
  /** open court: x from, to, z from, to */ court?: [number, number, number, number];
  /** south, east, north, west */ sides: [Side, Side, Side, Side];
  /** middle and half width of a way through from south to north */ way?: [number, number];
  rose?: boolean;
  high: number;
}
export const HOUSES: House[] = [
  { id: 'lane', at: [4663, 7.25, 652.7, -0.035], x: 13.4, z: 5.4, sides: ['lane', 'posts', 'court', 'bare'], way: [-4, 1.35], rose: true, high: 6.3 },
  { id: 'serai', at: [4669.2, 7.45, 627, -0.02], x: 12.2, z: 14.8, court: [-7, 7.6, -2.4, 7.2], sides: ['court', 'posts', 'bare', 'bare'], rose: true, high: 6.5 },
  { id: 'bend', at: [4633.9, 7.9, 664.9, -0.607], x: 8, z: 10, court: [-4.6, 3.4, -5, 3.6], sides: ['bare', 'lane', 'bare', 'bare'], high: 6.4 },
  { id: 'end', at: [4623.2, 8.1, 684.3, -0.72], x: 5.4, z: 7, sides: ['posts', 'lane', 'bare', 'bare'], rose: true, high: 6 },
];
/** Middle on the map, height of the ground there, turn. */
export type At = [x: number, y: number, z: number, yaw: number];
export const AT = {
  khatam: [1442.5, 18.3, 2154.5, -0.5533] as At,
  university: [1442.5, 18.8, 2154.5, -0.5533] as At,
  yaqub: [3379, 5.4, -1370, 0.24] as At,
  wazir: [4641.4, 6.75, -1301.4, 0.12] as At,
  fazl: [4725, 6.85, 550.5, 0.355] as At,
};
export const toWorld = ([X, , Z, yaw]: At, x: number, z: number): P => [X + Math.cos(yaw) * x + Math.sin(yaw) * z, Z - Math.sin(yaw) * x + Math.cos(yaw) * z];
const on = (at: At, p: P[]) => p.flatMap(([x, z]) => toWorld(at, x, z));
/** The outline so many metres further out. */
const wider = (p: P[], d: number): P[] =>
  turned(p).map((b, i, q) => {
    const a = q[(i + q.length - 1) % q.length],
      c = q[(i + 1) % q.length],
      n = (e: P, f: P) => [-(f[1] - e[1]) / Math.hypot(f[0] - e[0], f[1] - e[1]), (f[0] - e[0]) / Math.hypot(f[0] - e[0], f[1] - e[1])],
      [u, v] = [n(a, b), n(b, c)],
      k = d / Math.max(0.4, 1 + u[0] * v[0] + u[1] * v[1]);
    return [b[0] + (u[0] + v[0]) * k, b[1] + (u[1] + v[1]) * k];
  });
const shut = (id: string, at: At, p: P[], more: Partial<ByHand> = {}): ByHand => ({ id: `mosques_${id}`, p: on(at, wider(p, 0.6)), holy: 0.5, ...more });
/** outline of the tower */
const TALL = [3368.73, -1262.31, 3393.32, -1295.68, 3375.74, -1308.64, 3351.15, -1275.27];
const [LANE, SERAI, BEND, END] = HOUSES,
  way = LANE.way!;
export const HANDS: ByHand[] = [
  ...WAYS.map((p, i) => ({ id: `mosques_way_${i}`, p: on(AT.khatam, p), walk: true, grow: 0 })),
  shut('khatam', AT.khatam, GROUND, { walk: true, level: AT.khatam[1], soft: 3.5, grow: 0, trees: 3 }),
  ...[LIBRARY, BOW, RING].map((p, i) => ({ id: `mosques_university_${i}`, p: on(AT.university, p) })),
  { id: 'mosques_bed', p: on(AT.university, sides(-46, 25, 6.2, 12)), grow: KIND.lawn },
  shut('yaqub', AT.yaqub, YAQUB),
  { id: 'mosques_yaqub_annex', p: on(AT.yaqub, ANNEX) },
  /* The tower south of it. The map's height has no source (17 m); its lean and shadow on the satellite picture of October 2022 give about 56 m. */
  { id: 'mosques_tower', p: TALL, homes: [{ k: 'modern', h: 56, y: 5.45, lo: 5.12, p: TALL, s: 0.0268, n: '', c: 'house', t: 'T07', r: 7400 }] },
  shut('wazir', AT.wazir, WAZIR),
  shut('fazl', AT.fazl, OUTLINE),
  { id: 'murad_yard', p: on(LANE.at, rect(-13.4, 13.4, -11, 5.4)), walk: true, level: LANE.at[1], soft: 1.2, grow: 0 },
  { id: 'murad_lane_west', p: on(LANE.at, rect(-13.4, way[0] - way[1], -5.4, 5.4)) },
  { id: 'murad_lane_east', p: on(LANE.at, rect(way[0] + way[1], 13.4, -5.4, 5.4)) },
  ...[SERAI, BEND, END].map((h) => ({ id: `murad_${h.id}`, p: on(h.at, rect(-h.x, h.x, -h.z, h.z)), ...(h.court ? { level: h.at[1] - 0.05, soft: 1.2, grow: 0 } : {}) })),
];
const slabs = (at: At, p: P[], lay: P[][]): Yard => ({ p: on(at, p), lay: lay.map((q) => ({ s: 'slab', p: on(at, q) })) });
export const GROUNDS: Yard[] = [
  slabs(AT.khatam, [[-140, -31], [76, -31], [76, 34], [-44, 34], [-44, 133], [-140, 133]], WAYS),
  slabs(AT.wazir, [[-12, 10], [18, 10], [18, 28], [-12, 28]], [[[-8, 10.6], [16.5, 10.6], [2.6, 22.6]], [[2.6, 22.6], [8.4, 20], [2.3, 27.2], [-1, 26.2]]]),
  slabs(LANE.at, rect(-13.4, 13.4, -11, 5.4), [rect(-9, 13, -11, -5.5), rect(way[0] - way[1], way[0] + way[1], -5.6, 5.4)]),
];
