/** Schools of Kabul: shut houses, yards with pitches, fences and gates. Sources and guesses: plan.ts. */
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
      sight(g, { id: 'schools', blocks: BLOCKS, mid: MID, rails: railsOf(walls, gates), spots: { school_habibia: [1480, 2440, 22, -1], school_ghazi: [1290, 1385, 21, 2.6] } }),
      things(g, 'schools', Object.values(SITES), false),
    ];
  return {
    name: 'schools',
    async init() {
      await Promise.all(S.map((s) => s.init?.()));
    },
    update(dt) {
      for (const s of S) s.update?.(dt);
    },
  };
}
