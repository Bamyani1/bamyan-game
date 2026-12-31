import type { Game, System } from '../../../../core/types';
import { pines } from '../../../pine';
import { sight } from '../../../brick/sight';
import { PINES } from './plan';
import { BLOCKS, MID } from './shape';
export function create(g: Game): System {
  let trees: ReturnType<typeof pines> | null = null;
  const s = sight(g, {
    id: 'arg',
    blocks: BLOCKS,
    mid: MID,
    spots: {
      arg_square: [4578, 134, 12, Math.atan2(-0.87, -0.49)],
      arg_gate: [4492, 88, 10, Math.atan2(-0.87, -0.49)],
      arg_court: [4438, 57.5, 12, Math.atan2(0.87, 0.49)],
    },
    then() {
      trees = pines(g, PINES);
      g.scene.add(trees.group);
    },
  });
  return {
    ...s,
    update(dt) {
      s.update?.(dt);
      trees?.update();
    },
  };
}
