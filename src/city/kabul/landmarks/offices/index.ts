/** Ministries, banks and public houses of Kabul: shut, seen from outside. Sources and guesses: plan.ts. */
import type { Game, System } from '../../../../core/types';
import { railsOf } from '../campus/house';
import { allOf } from '../campus/site';
import { things } from '../campus/things';
import { sight } from '../../../brick/sight';
import { SITES } from './plan';
import { BLOCKS, MID } from './shape';
export function create(g: Game): System {
  const { walls, gates } = allOf(SITES),
    S = [sight(g, { id: 'offices', blocks: BLOCKS, mid: MID, rails: railsOf(walls, gates), spots: { pashtany_bank: [4036, 592, 12, -0.3] } }), things(g, 'offices', Object.values(SITES), false)];
  return {
    name: 'offices',
    async init() {
      await Promise.all(S.map((s) => s.init?.()));
    },
    update(dt) {
      for (const s of S) s.update?.(dt);
    },
  };
}
