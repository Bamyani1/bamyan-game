import type { Game } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { LOOK, MID } from './plan';
import { BLOCKS } from './shape';
export const create = (g: Game) => sight(g, { id: 'kolola', blocks: BLOCKS, mid: MID, spots: { kolola: [LOOK.c[0] + 1, LOOK.c[1], LOOK.y + 2, Math.atan2(-60, 100)] } });
