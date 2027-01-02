/** Squares of Kabul: Jada-e Maiwand, Pashtunistan, the park at Deh Mazang. More of them: ../rounds. */
import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { MID, TOWER, Y } from './plan';
import { BLOCKS } from './shape';
export function create(g: Game): System {
  return sight(g, {
    id: 'squares',
    blocks: BLOCKS,
    mid: MID,
    spots: {
      maiwand_tower: [TOWER.at[0] - 4, TOWER.at[1] - 40, Y.tower, Math.atan2(4, 40)],
    },
  });
}
