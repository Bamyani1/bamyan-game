import type { Game } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { BLOCKS, MID } from './shape';
export const create = (g: Game) =>
  sight(g, {
    id: 'arg',
    blocks: BLOCKS,
    mid: MID,
    spots: {
      arg_square: [4578, 134, 12, Math.atan2(-0.87, -0.49)],
      arg_gate: [4492, 88, 10, Math.atan2(-0.87, -0.49)],
      arg_court: [4438, 57.5, 12, Math.atan2(0.87, 0.49)],
    },
  });
