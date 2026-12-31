import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { pines } from '../../../pine';
import { shrubs } from '../../../shrub';
import { flight, MID, ROUTE, SAPLINGS, SHRUBS } from './plan';
import { BLOCKS } from './shape';
export function create(g: Game): System {
  const grow: { update(): void }[] = [],
    { x, z, y, u } = flight(0),
    [a, b, h] = ROUTE[ROUTE.length - 1],
    s = sight(g, {
      id: 'steps',
      blocks: BLOCKS,
      mid: MID,
      spots: { steps_foot: [x - u[0] * 3, z - u[1] * 3, y + 1, Math.atan2(u[0], u[1])], steps_head: [a, b, h + 1, Math.atan2(-u[0], -u[1])] },
      then() {
        for (const t of [pines(g, SAPLINGS), shrubs(g, SHRUBS)]) {
          g.scene.add(t.group);
          grow.push(t);
        }
      },
    });
  return {
    ...s,
    update(dt) {
      s.update?.(dt);
      for (const t of grow) t.update();
    },
  };
}
