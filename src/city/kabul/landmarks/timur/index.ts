/** Timur Shah's tomb and its garden. A grave: no fight or damage belongs here, and its doors stay shut. */
import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { pines } from '../../../pine';
import { by, FLOOR, MID, PINES, toWorld } from './plan';
import { BLOCKS } from './shape';
export function create(g: Game): System {
  let trees: ReturnType<typeof pines> | null = null;
  const spot = (p: [number, number], to = MID): [number, number, number, number] => [p[0], p[1], FLOOR, Math.atan2(to[0] - p[0], to[1] - p[1])],
    s = sight(g, {
      id: 'timur',
      blocks: BLOCKS,
      mid: MID,
      spots: { timur_gate: spot(by(-71, -91)), timur_garden: spot(by(-34, -46)), timur_steps: spot(toWorld(28, 0)) },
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
