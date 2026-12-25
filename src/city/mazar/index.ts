/** Mazar-e Sharif: 4 by 10 tiles, from the open plain in the north to the shrine. Frame from tools/geo/cities/mazar.json. */
import { tileCity } from '../tiles';
/** He arrives in the street north of the shrine. Until its main streets are chosen every spot counts as quiet. */
export default tileCity({ id: 'mazar', name: ['Mazar-e Sharif', 'مزار شریف'], frame: { lat: 36.783, lon: 67.0885, i: 0, k: 0 }, base: 340, size: [4, 10], start: { x: -56, z: 6000, yaw: Math.PI }, streets: [], places: [] });
