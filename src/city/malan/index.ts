/** Pul-e Malan, the old bridge south of Herat: a small place of its own, 3 by 3 tiles. Frame from tools/geo/cities/malan.json. */
import { levelOf, tileCity } from '../tiles'; import L from './level.json';
const frame = { lat: 34.3, lon: 62.1746, i: 0, k: 0 };
/** He arrives on the road south of the bridge and looks north towards it. */
export default tileCity({ id: 'malan', name: ['Pul-e Malan', 'پل مالان'], frame, base: 910, size: [3, 3], start: { x: -561, z: -274, yaw: Math.PI - 0.2 }, ...levelOf(frame, L) });
