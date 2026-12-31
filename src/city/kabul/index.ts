/** Kabul, 8 by 6 tiles from Pul-e Sokhta to Bala Hissar. */
import { levelOf, tileCity } from '../tiles';
import L from './level.json';
const frame = { lat: 34.54224, lon: 69.10934, i: 0, k: 0 };
export default tileCity({
  id: 'kabul',
  name: ['Kabul', 'کابل'],
  frame,
  base: 1790,
  size: [8, 6],
  shops: ['R5'],
  season: 'spring',
  lamps: true,
  rivers: [[1937, 6144, 'Kabul River', '', 12, 50]],
  start: { x: -1328, z: 1560, yaw: Math.PI },
  ...levelOf(frame, L),
});
