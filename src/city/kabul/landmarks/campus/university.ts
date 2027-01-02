/** Buildings of Kabul University for the worker. */
import { kit, TOMB, tomb } from './house';
import SITE from './site.json';
export const { BLOCKS, MID, build } = kit(SITE.uni.blocks, SITE.uni.fields, [150, 900], {
  at: [[TOMB.x, TOMB.z]],
  draw: (m, has) => has(TOMB.x, TOMB.z) && tomb(m),
});
/** for pictures without the game */ export const GROUND = 25;
