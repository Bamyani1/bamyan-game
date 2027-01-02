/** Hospitals of Kabul: shut houses, yards, fences and gates. Sources and guesses: plan.ts. */
import type { Game, System } from '../../../../core/types';
import { railsOf } from '../campus/house';
import { allOf } from '../campus/site';
import { things } from '../campus/things';
import { sight } from '../../../brick/sight';
import { SITES } from './plan';
import { BLOCKS, MID } from './shape';
export function create(g: Game): System {
  const { walls, gates } = allOf(SITES),
    S = [
      sight(g, { id: 'hospitals', blocks: BLOCKS, mid: MID, rails: railsOf(walls, gates), spots: { hospital_jamhuriat: [3450, -200, 24, -2.2], hospital_daud: [5215, -1880, 24, 3.1] } }),
      things(g, 'hospitals', Object.values(SITES), false),
    ];
  return {
    name: 'hospitals',
    async init() {
      await Promise.all(S.map((s) => s.init?.()));
    },
    update(dt) {
      for (const s of S) s.update?.(dt);
    },
  };
}
