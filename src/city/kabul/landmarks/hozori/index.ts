/** Chaman-e Hozori: its goals, the bushes along its edges and the kites over it. Stalls, tracks and people come from the lists in plan.ts. */
import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { shrubs, type ShrubKind } from '../../../shrub';
import ground from './ground.json';
import { kites } from './kites';
import { MID } from './plan';
import { BLOCKS } from './shape';
export function create(g: Game): System {
  const goals = sight(g, { id: 'hozori', blocks: BLOCKS, mid: MID, spots: { hozori: [5745, 985, 8, Math.atan2(1, -0.1)], hozori_market: [5713, 1040, 8, Math.atan2(0.38, 0.92)] } }),
    green = shrubs(g, (ground.bushes as number[][]).map(([x, y, z, s]): [number, number, number, number, ShrubKind] => [x, y, z, s, 'bush'])),
    sky = kites(g);
  return {
    ...goals,
    async init() {
      await goals.init?.();
      g.scene.add(green.group);
      await sky.init?.();
    },
    update(dt) {
      goals.update?.(dt);
      green.update();
      sky.update?.(dt);
    },
    late(dt) {
      goals.late?.(dt);
      sky.late?.(dt);
    },
  };
}
