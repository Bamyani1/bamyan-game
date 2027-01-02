import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import type { Mast } from '../../../steel/bars';
import { steel } from '../../../steel/draw';
import { masts } from './masts';
import { MID } from './plan';
import { BLOCKS } from './shape';
export function create(g: Game): System {
  const stone = sight(g, {
    id: 'asmai',
    blocks: BLOCKS,
    mid: MID,
    spots: {
      tv_hill: [2690, 676, 320, Math.atan2(-0.1, 1)],
      tv_hill_road: [2482, 599, 260, Math.atan2(-0.87, -0.49)],
      tv_tower: [2076, 345, 310, Math.atan2(-0.73, -0.68)],
    },
  });
  let turn = () => {};
  /** One cannot walk through a leg. */
  const solid = (m: Mast) => {
    const w = (m.foot + m.top) / 4;
    /* over their heads: stops what flies */ g.physics.stream(m.x, m.z, w, () => g.physics.boxDesc(m.x, m.y + 5 + (m.h - 5) / 2, m.z, w, (m.h - 5) / 2, w, (m.turn ?? 0) * 2 * Math.PI));
    if (m.y > 308.9 + 7) return; /* on a roof */
    const n = m.ropes ? 1 : (m.legs ?? 4),
      r = m.ropes ? 0 : (m.foot / 2) * Math.SQRT2,
      e = m.ropes ? 0.45 : 0.3;
    for (let k = 0; k < n; k++) {
      const a = ((m.turn ?? 0) + k / n) * 2 * Math.PI,
        x = m.x + Math.sin(a) * r,
        z = m.z + Math.cos(a) * r;
      g.physics.stream(x, z, 1, () => g.physics.boxDesc(x, m.y + 2, z, e, 2.6, e, a));
    }
  };
  return {
    ...stone,
    async init() {
      const { groups, lamps } = masts(solid);
      turn = steel(g, MID, groups, lamps);
      await stone.init?.();
    },
    update(dt) {
      stone.update?.(dt);
      turn();
    },
  };
}
