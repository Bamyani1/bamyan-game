/** Three squares of Kabul: Jada-e Maiwand, Pashtunistan, and the one with the white pillar. */
import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { MID, PILLAR, TOWER, Y } from './plan';
import { BLOCKS } from './shape';
export function create(g: Game): System {
  return sight(g, {
    id: 'squares',
    blocks: BLOCKS,
    mid: MID,
    spots: {
      maiwand_tower: [TOWER.at[0] - 4, TOWER.at[1] - 40, Y.tower, Math.atan2(4, 40)],
      white_pillar: [PILLAR.at[0] + 24, PILLAR.at[1] + 14, Y.pillar, Math.atan2(-24, -14)],
    },
  });
}
