/** The road from Islam Qala to Herat near the station Rozanak, a strip of 9 by 2 tiles (mission 27). He starts on the road, west of the first small bridges. */
import { levelOf, tileCity } from '../tiles';
import L from './level.json';
const frame = { lat: 34.455, lon: 61.468, i: 0, k: 0 };
export default tileCity({
  id: 'road',
  name: ['Islam Qala road', 'سرک اسلام‌قلعه'],
  frame,
  base: 780,
  buff: true,
  size: [9, 2],
  start: { x: -1500, z: -1450, yaw: Math.PI / 2 },
  ...levelOf(frame, L),
  /* one road and few houses: every spot is full */ streets: null,
});
