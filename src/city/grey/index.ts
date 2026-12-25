/** The grey Kabul of the speed test (ma/project-thread-juzwt6): 48 tiles in the old frame, laid beside where Bamyan's town would be. Not a city of the story: it is here so that the way into a second city can be tried before the real data exists. `node tools/city/grey.mjs` fetches its files, which are not in this branch. */
import { levelOf, tileCity } from '../tiles'; import L from '../kabul/level.json';
const frame = { lat: 34.54224, lon: 69.10376, i: 8, k: 4 };
export default tileCity({ id: 'grey', name: ['Kabul (speed test)', 'کابل (آزمایش)'], frame, base: 1790, size: [8, 6], start: { x: 7375, z: 5658, yaw: Math.PI }, ...levelOf(frame, L) });
