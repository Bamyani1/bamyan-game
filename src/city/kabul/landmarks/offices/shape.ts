/** Ministries, banks and public houses for the worker. */
import { kit } from '../campus/house';
import { allOf } from '../campus/site';
import { bank } from './bank';
import { at, SITES } from './plan';
const { houses, fields, walls, gates } = allOf(SITES),
  B = at(20, 9);
export const { BLOCKS, MID, build } = kit(houses, fields, [4200, 350], { at: [B], draw: (m, has) => void (has(...B) && bank(m)) }, walls, gates);
/** for pictures without the game */ export const GROUND = 10.4;
