import type { Game } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { BLOCKS, MID } from './shape';
export const create = (g: Game) => sight(g, { id: 'oldwall', blocks: BLOCKS, mid: MID, spots: { oldwall: [3700, 2562, 430, Math.atan2(-90, -10)] } });
