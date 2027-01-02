// The people of the street with Ajian's movements: looped walks for everybody who does not use the store of steps, and ways of standing.
import type { Game } from '../core/types';
import { pack, swap } from './clips';
/** Each goes by our name in the file. `idle` is not among them: other movements are built out of it. */
const NAMES = 'walk walk_b walk_fast walk_f walk_f2 walk_old run sprint scared_run crouch_walk idle_b idle_c idle_f idle_f2 idle_wait idle_look'.split(' ');
export async function start(g: Game) {
  const p = await pack(g, 'people');
  return swap(p, Object.fromEntries(NAMES.map((n) => [n, n])));
}
