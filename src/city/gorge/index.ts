/** The Tashqurghan Gorge east of Mazar-e Sharif, 3 by 3 tiles of its own (mission 15). */
import { levelOf, tileCity } from '../tiles';
import L from './level.json';
const frame = { lat: 36.66, lon: 67.686, i: 0, k: 0 };
export default tileCity({
  id: 'gorge',
  name: ['Tashqurghan Gorge', 'تنگی تاشقرغان'],
  frame,
  base: 500,
  size: [3, 3],
  start: { x: -655, z: -254, yaw: -Math.PI / 2 },
  ...levelOf(frame, L),
  /* no table of places yet: every spot is full */ streets: null,
});
