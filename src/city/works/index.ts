/** The Kod-e Barq works west of Mazar-e Sharif, 3 by 3 tiles of their own (mission 18). */
import { levelOf, tileCity } from '../tiles';
import L from './level.json';
const frame = { lat: 36.656, lon: 66.928, i: 0, k: 0 };
export default tileCity({
  id: 'works',
  name: ['Kod-e Barq works', 'فابریکه کود و برق'],
  frame,
  base: 390,
  size: [3, 3],
  start: { x: -318, z: -300, yaw: 0 },
  ...levelOf(frame, L),
  /* no table of places yet: every spot is full */ streets: null,
});
