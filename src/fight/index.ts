/** Close combat and the direction of fights: recorded blows (clips.ts), what the camera does with a fight (direct.ts), fists, kicks and grabs among soldiers (close.ts). */
import type { Hero } from '../actors/player';
import type { Game, System } from '../core/types';
import { blows } from './clips';
import { Close } from './close';
import { Direct } from './direct';
export function create(g: Game): System {
  const d = new Direct(g),
    c = new Close(g);
  return {
    name: 'fight',
    init: async () => {
      const r = (g.player as unknown as Hero).rig;
      if (r) await blows(g, r.lib, r.def.bones);
      d.init();
      c.init();
    },
    update: (dt) => {
      c.update(dt);
      d.update(dt);
    },
    late: (dt) => d.late(dt),
  };
}
