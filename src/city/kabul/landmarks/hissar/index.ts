import type { Game } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { BLOCKS, MID } from './shape';
export const create = (g: Game) =>
  sight(g, {
    id: 'hissar',
    blocks: BLOCKS,
    mid: MID,
    spots: {
      hissar_lake: [5440, 2250, 8, Math.atan2(-0.4, -0.9)],
      hissar_top: [5352, 2064, 70, 0],
    },
  });
