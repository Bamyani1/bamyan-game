/**
 * Bagh-e Bala palace and the Intercontinental Hotel, two ends of one hill in the north-west of Kabul.
 * Plans: OpenStreetMap (ODbL; palace w201205114, hotel w937950548, pools, mosque), courts and terraces from satellite pictures of 29 October and
 * 16 December 2022 (Satellogic EarthView, 1 m, CC BY 4.0). Heights of the palace: the camera of an air photograph in snow (commons.wikimedia.org,
 * Bagh-e Bala panoramio) worked out with the map's points, misses 0.6 to 5.5 dots; the shadows of 2022 give its west and north wall 7.0 to 7.7 m.
 * Heights of the hotel: the camera of mediamatic.net/ar/id/306796 (2017) worked out with the corners of its plan, misses 0.7 dots: storeys of 3.4 m.
 * Looks: those two, alamy EM76F4 (2013), wikimapia.org/656747, the hotel's own pictures on cvent. All looked at only.
 * Palace: built about 1893 as a summer house, white today, its domes of blue sheet metal. Hotel: opened 1969, 200 rooms.
 * Guesses: the palace's west and north front, doors, the stairs in detail, what its garden is planted with; of the hotel the west front, the heights
 * and fronts of the low houses there, the pool terrace's walls. The ground south of the pool garden is higher than in life (the height map says so).
 * Left out on purpose: letters and signs, flags, the hotel's gate posts and guards. The insides of both are shut, the mosque too.
 * Palace axes: u to the east-south-east, v to the south-south-west, metres; y as in the city.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import { inside, off } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import { KIND } from '../../../../world/plots';
export type P = [number, number];
/** the middle of the hill, for what both share */ export const MID: P = [-360, -1630];
export const O: P = [-155.5, -1799.3],
  U: P = [0.9135, 0.4068];
export const toWorld = (u: number, v: number): P => [O[0] + U[0] * u - U[1] * v, O[1] + U[1] * u + U[0] * v];
const world = (l: P[]) => l.flatMap(([u, v]) => toWorld(u, v));
/** the court round the palace, the pool garden, the south veranda, the flat roof, the top of its battlements */
export const Y = { court: 58.7, garden: 53.3, veranda: 60.3, roof: 65.7, top: 66.55, water: 53.12 };
/** The palace, against the clock: west, south, east, north, with cut corners. */
export const HOUSE: P[] = [[-15, -13.8], [-15, 14.6], [-11.4, 17.5], [11.2, 17.3], [14.6, 13.8], [14.3, -13.4], [11.3, -17], [-12.2, -16.5]];
/** Towers on the roof, the raised hall between them, its dome, the lower dome over the east room. */
export const TOWERS: P[] = [[-5, 13], [9, 13], [9, -5.7], [-5, -5.7]],
  HALL = { roof: 70.6, top: 71.45 },
  DOME: P = [2, 3.65],
  SMALL: P = [10.9, 0.4];
/** The terrace before the east front ends here; round stairs lead down from both of its ends. */
export const TERRACE = { u: 20.8, v: 15, r: 3, w: 2.2 };
/** The court's edge from the east round the north to the west; the gap in the south-west is the way in. */
export const EDGE: P[] = [[11.6, -19], [11.3, -33.6], [-30.8, -34.6], [-38, -23], [-56, 2], [-48, 13.2]],
  IN: [P, P] = [[-48, 13.2], [-21, 25]];
export const BED = { at: [-28.5, 0] as P, u: 6.3, v: 12.4 };
export const GARDEN = { u0: 20.8, u1: 74.5, v0: -23.7, v1: 22 },
  POOL = { u0: 22.7, u1: 59.2, v0: -10.3, v1: 8.5, rim: 1.1 },
  /** the way out of the garden in its south wall */ OUT = [29, 33.5];
export const MOSQUE: P[] = [[-24.7, 51], [-10.8, 65.4], [2.8, 52.2], [-11.2, 37.8]];
/** The hotel's wing in the city's metres, against the clock: two straight halves that meet in a slight bend. */
export const WING: P[] = [[-587.7, -1529.2], [-591, -1474.8], [-581.5, -1421], [-562.1, -1424.4], [-572.1, -1475.2], [-568.6, -1528]];
export const H = { lobby: 77.6, first: 80.4, storey: 3.4, /** top of the lowest row of balconies */ rail: 82.2, band: 97.95, roof: 99.9 };
/** Terrace with the pool, its level, the pool. */
export const DECK: P[] = [[-548, -1428], [-541, -1434], [-526, -1434], [-505, -1431], [-497, -1426], [-494, -1418], [-497, -1400], [-504, -1392], [-517, -1392], [-531, -1399.5], [-543, -1408], [-549, -1419]],
  DECK_Y = 72.2,
  HOTEL_POOL: P[] = [[-531.7, -1410.7], [-514.7, -1401.7], [-509.9, -1412.6], [-509.9, -1414.7], [-512, -1416], [-530.2, -1417.4]];
/** Low houses on the west side: outline, top of the roof. */
export const LOW: [P[], number][] = [
  [[[-640.1, -1472.3], [-610, -1471.1], [-609.7, -1480.5], [-639.7, -1481.7]], 81.2],
  [[[-634.7, -1481.2], [-614.9, -1480.4], [-613.6, -1514.6], [-633.3, -1515.4]], 83.4],
  [[[-613.2, -1497.8], [-598.4, -1496.9], [-597.8, -1506], [-612.6, -1506.9]], 81.4],
  [[[-610, -1514.7], [-600.9, -1514.4], [-600, -1539.3], [-609.1, -1539.6]], 81.8],
];
export const FOUNTAIN: P = [-614.6, -1457.4],
  KIOSK: P = [-545, -1428.2],
  HUT: P[] = [[-555.1, -1423.6], [-558.9, -1412.2], [-548.4, -1407.1], [-543.2, -1417.9]];
const grown = (l: P[], d: number): P[] => {
  const c = l.reduce((s, p) => [s[0] + p[0] / l.length, s[1] + p[1] / l.length], [0, 0]);
  return l.map(([x, z]) => {
    const r = Math.hypot(x - c[0], z - c[1]);
    return [c[0] + ((x - c[0]) * (r + d)) / r, c[1] + ((z - c[1]) * (r + d)) / r];
  });
};
/** From the end of the road up onto the court: 2.5 m in 24. */
const ROAD_END: P = [-46.8, 30.1],
  UP: P = [0.94, -0.342],
  way = (s: number, d: number): P => [ROAD_END[0] + UP[0] * s - UP[1] * d, ROAD_END[1] + UP[1] * s + UP[0] * d],
  /** up towards the court's open edge, so the ramp is as wide as the edge */ CLIMB = 2.5 / 15,
  slope = (u: number, v: number): [number, number] => [(U[0] * u - U[1] * v) * CLIMB, (U[1] * u + U[0] * v) * CLIMB];
/** The hotel's paved forecourt round the fountain. */
const COURT = [-622, -1471, -598, -1471, -596.5, -1434, -603, -1426, -622, -1428];
/** Ground that is shaped, in this order; the even court and garden lie under floors of their own. */
const SHAPED: ByHand[] = [
  { id: 'bala way', p: world([[-45, 14.5], way(4, -4.5), way(4, 4.5), way(21, 4.5), [-22, 24.6]]), walk: true, level: Y.court - 0.08, tilt: slope(0.4, -0.916), soft: 4, grow: 0 },
  { id: 'bala court', p: world([[-34, -19], [-27, -29], [5, -28], [5, -10], [-10, -10], [-10, 14], [-19, 21.5], [-43, 11.5], [-50, 2.5]]), walk: true, level: Y.court - 0.14, soft: 1, grow: 0 },
  { id: 'bala garden', p: world([[24, -20.5], [72, -20.5], [72, 19], [24, 19]]), walk: true, level: Y.garden - 0.06, soft: 7, grow: KIND.lawn },
  { id: 'bala pool', p: world([[24.2, -8.8], [57.7, -8.8], [57.7, 7], [24.2, 7]]), walk: true, level: 51.9, soft: 1, grow: 0 },
  { id: 'hotel deck', p: grown(DECK, -4).flat(), walk: true, level: DECK_Y - 1.4, soft: 2.5, grow: 0 },
  { id: 'hotel court', p: COURT, walk: true, level: 75.25, tilt: [0.11, 0.008], soft: 4, grow: 0 },
  { id: 'hotel front', p: [-601, -1497, -594, -1497, -594, -1475, -585, -1428, -592, -1428, -601, -1470], walk: true, level: H.lobby - 0.12, soft: 3, grow: 0, cars: [[-610, -1433.5, 2.96, 'corolla'], [-613.4, -1432.9, 2.96, 'taxi'], [-620, -1431.8, -0.18, 'corolla']] },
];
/** Houses that the map draws where the satellite pictures show slope, forecourt and car park. */
const NOT_THERE: number[][] = [
  [-564.8, -1500.9, -551.0, -1500.9, -551.0, -1421.3, -559.3, -1421.3],
  [-648.5, -1444.3, -632.9, -1444.3, -632.9, -1429.1, -648.5, -1429.1],
  [-609.9, -1426.8, -597.0, -1426.8, -597.0, -1415.8, -609.9, -1415.8],
  [-608.0, -1473.3, -597.9, -1473.3, -597.9, -1462.2, -608.0, -1462.2],
  [-645.8, -1471.0, -632.0, -1472.4, -632.0, -1459.5, -645.8, -1459.5],
  [-667.4, -1471.4, -659.6, -1471.4, -659.6, -1463.2, -667.4, -1463.2],
  [-667.4, -1571.7, -646.7, -1571.7, -637.5, -1548.7, -642.1, -1538.6, -655.0, -1533.1, -655.0, -1521.1, -665.1, -1521.1],
  [-613.6, -1552.4, -601.6, -1552.4, -601.6, -1542.3, -613.6, -1542.3],
  [-511.9, -1393.7, -505.0, -1393.7, -505.0, -1386.8, -511.9, -1386.8],
  [-172, -1763, -157, -1763, -157, -1750, -172, -1750],
];
export const HANDS: ByHand[] = [
  ...SHAPED,
  { id: 'bala grounds', p: world([...EDGE.map(([u, v]): P => [u, v]), [-21, 25], [-13, 19], [20, 24], [GARDEN.u1 + 1, GARDEN.v1 + 1], [GARDEN.u1 + 1, GARDEN.v0 - 1], [20, GARDEN.v0 - 1]]), walk: true, trees: 2 },
  { id: 'bala palace', p: world(grown(HOUSE, 0.3)) },
  { id: 'bala', holy: 0.6, p: world(grown(MOSQUE, 0.9)) },
  { id: 'hotel grounds', p: grown(DECK, 1).flat(), walk: true, trees: 2 },
  { id: 'hotel wing', p: grown(WING, 0.5).flat(), trees: 3 },
  { id: 'hotel canopy', p: [-598, -1498, -591, -1498, -591, -1475, -582, -1424, -589, -1424, -598, -1472], walk: true },
  ...LOW.map(([p], i): ByHand => ({ id: `hotel low ${i}`, p: grown(p, 0.3).flat(), trees: 2 })),
  ...NOT_THERE.map((p, i): ByHand => ({ id: `bala bare ${i}`, p, walk: true })),
  { id: 'hotel hut', p: grown(HUT, 0.4).flat(), trees: 1 },
];
export const GROUNDS: Yard[] = [
  { p: HANDS.find((o) => o.id === 'bala grounds')!.p, roads: 'gone', lay: [{ s: 'bare', p: world([[24, -12], [61, -12], [61, 10], [24, 10]]) }] },
  { p: world([way(-3, -4.5), way(-3, 4.5), way(21, 4.5), way(21, -4.5)]), roads: 'gone', lay: [{ s: 'tar', p: world([way(-3, -3.3), way(-3, 3.3), way(21, 3.3), way(21, -3.3)]) }] },
  { p: HANDS.find((o) => o.id === 'hotel grounds')!.p, roads: 'gone' },
  { p: COURT, roads: 'gone', lay: [{ s: 'tar', p: COURT }] },
  { p: HANDS.find((o) => o.id === 'hotel canopy')!.p, roads: 'gone' },
];
/** Where the shaped ground puts a height of the map: as even() of world/valley/byhand.ts. */
export function settle(x: number, z: number, y: number) {
  for (const o of SHAPED) {
    const w = 1 - Math.min(1, Math.max(0, (off(o.p, x, z) - 3) / (o.soft ?? 4))),
      [e, s] = o.tilt ?? [0, 0];
    if (w > 0) y += (o.level! + e * (x - o.p[0]) + s * (z - o.p[1]) - y) * w * w * (3 - 2 * w);
  }
  return y;
}
const FULL = HANDS.filter((o) => !SHAPED.includes(o)).map((o) => ({ p: o.p, more: o.trees ?? 1 })),
  WAY = GROUNDS[1].p;
/** The hill's pines (pines.json) without those that would stand in all this, the others on the shaped ground. */
export function wood(trees: number[]) {
  const o: number[] = [];
  for (let q = 0; q < trees.length; q += 5) {
    const [x, y, z, kind, scale] = trees.slice(q, q + 5);
    if (inside(WAY, x, z) || FULL.some((f) => off(f.p, x, z) < f.more + 1)) continue;
    o.push(x, settle(x, z, y), z, kind, scale);
  }
  return o;
}
