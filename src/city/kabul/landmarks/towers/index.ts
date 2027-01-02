/** Towers, malls and hotels of central Kabul: plan.ts, shape.ts. */
import type { Game } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { BLOCKS, MID } from './shape';
export const create = (g: Game) => sight(g, { id: 'towers', blocks: BLOCKS, mid: MID, spots: { azim_tower: [1789, -1080, 5.7, Math.atan2(22, 20)] } });
