/** The Russian culture centre and the flats round it: plan.ts, shape.ts. */
import type { Game } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { GROUND } from './plan';
import { BLOCKS, MID } from './shape';
export const create = (g: Game) =>
  sight(g, { id: 'ruscentre', blocks: BLOCKS, mid: MID, spots: { russian_centre: [1845, 1598, GROUND + 1.5, Math.atan2(-22, -5)], russian_flats: [1908, 1545, GROUND + 1.5, Math.atan2(-10, 1)] } });
