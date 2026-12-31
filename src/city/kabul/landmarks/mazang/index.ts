import type { Game } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { AT } from './plan';
import { BLOCKS, MID } from './shape';
export const create = (g: Game) => sight(g, { id: 'mazang', blocks: BLOCKS, mid: MID, spots: { mazang: [AT.x - 1, AT.z + 23, AT.y, Math.atan2(1, -23)] } });
