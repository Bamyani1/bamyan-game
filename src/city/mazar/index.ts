/** Mazar-e Sharif, 4 by 10 tiles (tools/geo/cities/mazar.json). */
import { levelOf, tileCity } from '../tiles'; import L from './level.json';
const frame = { lat: 36.783, lon: 67.0885, i: 0, k: 0 };
export default tileCity({ id: 'mazar', name: ['Mazar-e Sharif', 'مزار شریف'], frame, base: 340, size: [4, 10], start: { x: -56, z: 6000, yaw: Math.PI }, ...levelOf(frame, L) });
