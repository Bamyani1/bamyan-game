/** Climbing in Kabul: two rocks with three ways each, ropes down, tea at the top, and somebody who knows the rock. */
import type { Act } from '../../act';
import type { Life } from '../../index';
import { Meeting } from '../people';
import { LookOut } from './look_out';
import { ROCKS } from './plan';
import { Rock } from './rock';
/** Somebody off the roads, at a place of their own. */
class Guide extends Meeting {
  constructor(
    L: Life,
    p: ConstructorParameters<typeof Meeting>[1],
    private spotAt: [number, number, number, number],
  ) {
    super(L, p);
  }
  find() {
    const [x, z, y, yaw] = this.spotAt;
    return { x, z, y: this.g.world.floorAt(x, z, y), yaw };
  }
}
export const climbs = (L: Life): Act[] => ROCKS.flatMap((r) => [new Rock(L, r), new LookOut(L, `${r.id}_tea`, r.tea), new Guide(L, r.guide, r.guide.at)]);
