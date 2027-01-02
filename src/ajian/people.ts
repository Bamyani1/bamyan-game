// The people of the street with Ajian's movements: looped walks for everybody who does not use the store of steps, and ways of standing.
import type { Rig } from '../actors/rig';
import type { Game } from '../core/types';
import { aj } from './aj';
import { pack, swap } from './clips';
/** Each goes by our name in the file. `idle` is not among them: other movements are built out of it. */
const NAMES = 'walk walk_b walk_fast walk_f walk_f2 walk_old run sprint scared_run crouch_walk idle_b idle_c idle_f idle_f2 idle_wait idle_look'.split(' ');
/** Chest, head and the shoulder on that side as in `passby/YieldRight14` at its widest, radians; the legs go on. */
const TURN = 0.44,
  IN = 0.35;
export async function start(g: Game) {
  const p = await pack(g, 'people'),
    back = swap(p, Object.fromEntries(NAMES.map((n) => [n, n]))),
    swings = new Map<Rig, number>();
  aj.pass = (r, side, k) => {
    const u = k * k * (3 - 2 * k);
    r.twist = side * TURN * u;
    /* the arms come in */ if (!swings.has(r)) swings.set(r, r.swing);
    r.swing = swings.get(r)! * (1 - (1 - IN) * u);
    if (!k) swings.delete(r);
  };
  return () => {
    delete aj.pass;
    for (const [r, v] of swings) {
      r.swing = v;
      r.twist = 0;
    }
    back();
  };
}
