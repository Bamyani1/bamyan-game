/** Herat: 5 by 6 tiles around the old city. Frame from tools/geo/cities/herat.json (branch of "Prepare the map of Herat"); it may still move with the first build. */
import { tileCity } from '../tiles';
/** He arrives in the coppersmiths' bazaar, near its crossing with Mawlawi Street; the street runs west to east. Until its main streets are chosen every spot counts as quiet. */
export default tileCity({ id: 'herat', name: ['Herat', 'هرات'], frame: { lat: 34.381, lon: 62.1745, i: 0, k: 0 }, base: 920, size: [5, 6], start: { x: -562, z: 2478, yaw: Math.PI / 2 }, streets: [], places: [] });
