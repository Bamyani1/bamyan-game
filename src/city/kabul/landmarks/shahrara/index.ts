/** Shahrara tower and the wall of the Women's Garden: plan.ts, shape.ts. */
import type { Game } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { GROUND } from './plan';
import { BLOCKS, MID } from './shape';
export const create = (g: Game) =>
  sight(g, { id: 'shahrara', blocks: BLOCKS, mid: MID, spots: { shahrara_tower: [2688, -950, GROUND + 1.5, Math.atan2(-16, 12)], womens_garden: [1810, -1129, 7, Math.PI] } });
