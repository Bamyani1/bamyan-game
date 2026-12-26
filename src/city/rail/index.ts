/** The plain with the railway north-east of Mazar-e Sharif, 2 by 3 tiles of its own (mission 20). */
import { levelOf, tileCity } from '../tiles';
import L from './level.json';
const frame = { lat: 36.8862, lon: 67.343, i: 0, k: 0 };
export default tileCity({
  id: 'rail',
  name: ['Railway plain', 'دشت خط آهن'],
  frame,
  base: 310,
  size: [2, 3],
  start: { x: -1292, z: -505, yaw: Math.PI / 2 },
  ...levelOf(frame, L),
  /* no table of places yet: every spot is full */ streets: null,
});
