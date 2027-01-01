/** Serena Hotel: plan.ts, shape.ts; the long rose bed of its garden. */
import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { shrubs, type ShrubKind } from '../../../shrub';
import { GARDEN, GROUND, STAR } from './plan';
import { BLOCKS, MID } from './shape';
const roses = () =>
  Array.from({ length: 150 }, (_, i): [number, number, number, number, ShrubKind] => {
    const d = (k: number) => Math.abs(Math.sin(i * 12.9 + k * 78.2) * 43758.5) % 1,
      [x, z] = GARDEN.p(d(1) * 1.7 - 0.85, 7.6 + (i / 150) * 41.8);
    return [x, GROUND, z, 0.45 + 0.2 * d(3), 'rose'];
  });
export function create(g: Game): System {
  const [x, z] = GARDEN.p(4, 2);
  let green: ReturnType<typeof shrubs> | null = null;
  const s = sight(g, {
    id: 'serena',
    blocks: BLOCKS,
    mid: MID,
    spots: { serena: [STAR[0] - 9, STAR[1] + 12, GROUND + 1.5, Math.atan2(9, -12)], serena_garden: [x, z, GROUND + 1.5, Math.atan2(-Math.sin(GARDEN.turn), Math.cos(GARDEN.turn))] },
    then() {
      green = shrubs(g, roses());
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
