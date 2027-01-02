/** Ministries, banks and public houses of Kabul: shut, seen from outside. Sources and guesses: plan.ts. */
import type { Game, System } from '../../../../core/types';
import { railsOf } from '../campus/house';
import { allOf } from '../campus/site';
import { things } from '../campus/things';
import { sight } from '../../../brick/sight';
import type { Lamp } from '../../../steel/bars';
import { steel } from '../../../steel/draw';
import { CRICKET, MAST, SITES } from './plan';
import { BLOCKS, MID } from './shape';
import { aerials } from './steel';
export function create(g: Game): System {
  const { walls, gates } = allOf(SITES),
    S = [sight(g, { id: 'offices', blocks: BLOCKS, mid: MID, rails: railsOf(walls, gates), spots: {
          pashtany_bank: [4036, 592, 12, -0.3],
          finance_ministry: [4640, 440, 10, -1.5],
          central_bank: [4352, 358, 12, 0],
          municipality: [3818, 300, 13, 1.5],
          cinema_pamir: [3730, 1196, 14, 0],
          football_ground: [6040, 366, 6, 0.3],
          television: [5062, -1085, 7, 0],
        } }), things(g, 'offices', Object.values(SITES), false)];
  let turn = () => {};
  return {
    name: 'offices',
    async init() {
      const lamps: Lamp[] = [];
      turn = steel(g, MID, aerials(lamps), lamps);
      const foot = (x: number, z: number, y: number, r: number) => g.physics.stream(x, z, r, () => g.physics.boxDesc(x, y + 2, z, r, 2.5, r, 0));
      foot(...MAST.at, MAST.y, 2);
      for (const [x, z, r] of MAST.dishes) foot(x, z, MAST.y, r * 0.6);
      for (const [x, z] of CRICKET.masts.filter((p) => p[0] < 6144)) foot(x, z, CRICKET.y, 0.9);
      await Promise.all(S.map((s) => s.init?.()));
    },
    update(dt) {
      for (const s of S) s.update?.(dt);
      turn();
    },
  };
}
