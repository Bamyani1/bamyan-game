/** Kabul: 48 tiles from Pul-e Sokhta to Bala Hissar. Built in full along the streets and in the places of level.json (sangar/kabul, plan.md section 4). */
import { levelOf, tileCity } from '../tiles'; import L from './level.json';
const frame = { lat: 34.54224, lon: 69.10934, i: 0, k: 0 };
/** He arrives on Pul-e Sokhta Road, north of the bridge. */
export default tileCity({ id: 'kabul', name: ['Kabul', 'کابل'], frame, base: 1790, size: [8, 6], start: { x: -1328, z: 1560, yaw: Math.PI }, ...levelOf(frame, L) });
