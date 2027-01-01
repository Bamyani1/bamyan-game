import type { Game } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { CRAGS, world } from './plan';
import { BLOCKS, MID } from './shape';
export const create = (g: Game) =>
  sight(g, {
    id: 'crags',
    blocks: BLOCKS,
    mid: MID,
    spots: Object.fromEntries(
      CRAGS.map((c) => {
        const [x, z] = world(c, 0, -c.round);
        return [`crag_${c.id}`, [x, z, c.foot + c.steps[c.steps.length - 1].top + 1, c.yaw]];
      }),
    ),
  });
