/** Roundabouts of Kabul with what stands in them. Sources, measures and guesses: plan.ts. */
import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import type { V } from '../../../brick/mesh';
import { steel } from '../../../steel/draw';
import { frame, globe } from './globe';
import { GLOBE, MID } from './plan';
import { BLOCKS } from './shape';
export function create(g: Game): System {
  const [x, z] = GLOBE.at,
    ring = (i: number): V => [x + Math.sin((i / 16) * 2 * Math.PI) * (GLOBE.r - 0.25), GLOBE.y + GLOBE.deck, z + Math.cos((i / 16) * 2 * Math.PI) * (GLOBE.r - 0.25)],
    s = sight(g, {
      id: 'rounds',
      blocks: BLOCKS,
      mid: MID,
      spots: { dahan_bagh: [x + 24, z + 14, GLOBE.y, Math.atan2(-24, -14)] },
      rails: Array.from({ length: 16 }, (_, i) => [ring(i), ring(i + 1), 1]),
    });
  let draw = () => {},
    turn = (_: number) => {};
  return {
    name: 'rounds',
    async init() {
      draw = steel(g, GLOBE.at, [frame()], []);
      [turn] = await Promise.all([globe(g), s.init?.()]);
    },
    update(dt) {
      s.update?.(dt);
      turn(dt);
      draw();
    },
  };
}
