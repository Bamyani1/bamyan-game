/** Balkh, the old town west of Mazar-e Sharif, 4 by 6 tiles of its own (mission 19). */
import { levelOf, tileCity } from '../tiles';
import L from './level.json';
const frame = { lat: 36.759, lon: 66.875, i: 0, k: 0 };
export default tileCity({
  id: 'balkh',
  name: ['Balkh', 'بلخ'],
  frame,
  base: 340,
  size: [4, 6],
  start: { x: -160, z: 130, yaw: Math.PI },
  ...levelOf(frame, L),
  /* no table of places yet: every spot is full */ streets: null,
});
