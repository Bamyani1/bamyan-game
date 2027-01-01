/** Kabul's fuel stations: fourteen of the fifteen of OpenStreetMap, each roof measured on the satellite picture of 2022. The fifteenth (5975, 1744) shows no roof there, only a full junction, and keeps its board on a wall. A guess: pumps, posts, cabin, colours, and that the roofs at (-273, 1836) and (3397, -881) are the stations'. */
import type { ByHand } from '../../world/valley/byhand';
import type { Yard } from '../../world/valley/yard';
import type { Station } from '../types';
/** middle of the roof, its length and width, how far the long side is turned from east to south, and its name if the map has one */
const LIST: [number, number, number, number, number, string?][] = [
  [-1143.9, -13.6, 22.9, 16.2, 1.73],
  [-548.7, -1120.2, 19.7, 16.3, 1.73],
  [-273.1, 1835.8, 14, 14, 0, 'Five Star Gas Station'],
  [1065.7, -1505.4, 34, 9, 2.32, 'Baraki Fuel Station'],
  [1286.1, -1567.6, 24, 8, 0.51, 'Baraki Fuel Station'],
  [1975, -1131.6, 16, 16, 0],
  [1957, 1581, 18, 14, 2.09, 'Arsalan Fuel Station'],
  [2399.4, -562.6, 26, 21, -0.61, 'Ariana Petrol Station'],
  [2608.2, 1493.1, 23, 20, 1.1, 'Noorabad Fuel Station'],
  [2670.4, 1623, 31, 17, 1.14],
  [3397.1, -881.3, 14.4, 10, 2.19, 'Shahr-e Naw Petrol Pump'],
  [6051.7, -243, 28.6, 7, 2.39, 'Forotan Fuel'],
  [5969.2, 182, 31, 11, -0.43],
  /* beside Chaman-e Hozori */ [5740.6, 1270.1, 23, 9.5, -0.39],
];
export const STATIONS: Station[] = LIST.map(([x, z, l, w, turn, name = 'Fuel']) => ({ x, z, l, w, turn, name }));
/** The ground below a roof and `pad` metres round it. */
const under = ({ x, z, l, w, turn }: Station, pad = 0) => {
  const c = Math.cos(turn) / 2,
    s = Math.sin(turn) / 2;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([u, v]) => [x + c * u * (l + 2 * pad) - s * v * (w + 2 * pad), z + s * u * (l + 2 * pad) + c * v * (w + 2 * pad)]);
};
/** the map has most of these roofs as houses: they go, and its own ground stays */
export const FUEL: ByHand[] = STATIONS.map((s, i) => ({ id: `fuel ${i}`, p: under(s), walk: true, grow: 0 }));
export const FORECOURTS: Yard[] = STATIONS.map((s) => ({ p: under(s, 1.5), lay: [{ s: 'slab', p: under(s, 1.5) }] }));
