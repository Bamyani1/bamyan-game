import type { Game } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { BLOCKS, MID } from './shape';
export const create = (g: Game) => sight(g, { id: 'river', blocks: BLOCKS, mid: MID, spots: { river_wall: [3850, 790, 13, 0.9] } });
