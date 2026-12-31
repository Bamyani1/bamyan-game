import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { shrubs } from '../../../shrub';
import { AT, SHRUBS } from './plan';
import { BLOCKS, MID } from './shape';
export function create(g: Game): System {
  let green: ReturnType<typeof shrubs> | null = null;
  const s = sight(g, {
    id: 'mazang',
    blocks: BLOCKS,
    mid: MID,
    spots: { mazang: [AT.x - 1, AT.z + 23, AT.y, Math.atan2(1, -23)] },
    then() {
      green = shrubs(g, SHRUBS);
      g.scene.add(green.group);
    },
  });
  return {
    ...s,
    update(dt) {
      s.update?.(dt);
      green?.update();
    },
  };
}
