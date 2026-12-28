import type { Run } from '../../../run';
import { V } from '../../noise';
import { from, STORE } from './door_place';
/** Somebody hammers on a door inside the house, now and then, dull through the walls. Nobody says who it is: he stands behind the storeroom door. */
export function hammers(m: Run, on: () => boolean) {
  const p = from(STORE, -1.5, 0),
    at = V(p.x, m.g.world.floorAt(STORE.x + 1, STORE.z) + 1.2, p.z);
  let t = 0.2,
    n = 0;
  m.each((dt) => {
    if (!on() || (t -= dt) > 0) return;
    t = ++n % 5 ? 0.42 : 5 + Math.random() * 3;
    m.g.audio.play('door_wood_blows', { pos: at, vol: 0.7, rate: 0.82 });
  });
}
