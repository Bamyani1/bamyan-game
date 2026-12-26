/** The speed test's Kabul, 48 tiles in its old frame: a test city until the real folders exist. `node tools/city/grey.mjs` fetches its files. */
import { levelOf, tileCity } from '../tiles';
import L from '../kabul/level.json';
const frame = { lat: 34.54224, lon: 69.10376, i: 8, k: 4 };
export default tileCity({
  id: 'grey',
  name: ['Kabul (speed test)', 'کابل (آزمایش)'],
  frame,
  base: 1790,
  size: [8, 6],
  start: { x: 7375, z: 5658, yaw: Math.PI },
  ...levelOf(frame, L),
});
