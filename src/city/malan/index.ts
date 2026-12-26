/** Pul-e Malan, the old bridge south of Herat: 3 by 3 tiles of its own. */
import { levelOf, tileCity } from '../tiles';
import L from './level.json';
const frame = { lat: 34.3, lon: 62.1746, i: 0, k: 0 };
export default tileCity({
  id: 'malan',
  name: ['Pul-e Malan', 'پل مالان'],
  frame,
  base: 910,
  buff: true,
  size: [3, 3],
  start: { x: -561, z: -274, yaw: Math.PI - 0.2 },
  ...levelOf(frame, L),
});
