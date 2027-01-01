/** Buildings of Kabul University for the worker. */
import { kit } from "./house";
import SITE from "./site.json";
export const { BLOCKS, MID, build } = kit(SITE.uni.blocks, [150, 900]);
/** for pictures without the game */ export const GROUND = 25;
