/** Herat, 5 by 6 tiles around the old city (tools/geo/cities/herat.json; may move with the first build). */
import { levelOf, tileCity } from '../tiles';
import L from './level.json';
const frame = { lat: 34.381, lon: 62.1745, i: 0, k: 0 };
export default tileCity({
  id: 'herat',
  name: ['Herat', 'هرات'],
  frame,
  base: 920,
  buff: true,
  size: [5, 6],
  start: { x: -562, z: 2478, yaw: Math.PI / 2 },
  ...levelOf(frame, L),
});
