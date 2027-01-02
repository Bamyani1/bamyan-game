/** The schools for the worker. */
import { kit } from '../campus/house';
import { allOf, type Site } from '../campus/site';
import SITE from './site.json';
const { houses, fields, walls, gates } = allOf(SITE as unknown as Record<string, Site>);
export const { BLOCKS, MID, build } = kit(houses, fields, [1544, 2403], undefined, walls, gates);
/** for pictures without the game */ export const GROUND = 17.5;
