/** Kabul City Centre with the glass tower: plan.ts, shape.ts. */
import type { Game } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { GROUND } from './plan';
import { BLOCKS, MID } from './shape';
export const create = (g: Game) =>
  sight(g, { id: 'citycentre', blocks: BLOCKS, mid: MID, spots: { city_centre: [3056, -974, GROUND + 1.5, Math.atan2(28, 8)], glass_tower: [3062, -868, GROUND + 1.5, Math.atan2(38, 3)] } });
