import type { Hero } from '../../../actors/player';
import type { Run } from '../../run';
/** He keeps his controls, but goes slowly and no farther than `r` from there: on the cord of a telephone, or hurt on the ground. What it returns lets him go. */
export function leash(m: Run, at: () => { x: number; z: number }, r: number, speed: () => number) {
  const P = m.g.player as unknown as Hero,
    own = P.limit;
  let on = true;
  const off = () => {
    if (on) P.limit = own;
    on = false;
  };
  m.after(off);
  m.each(() => {
    if (!on) return;
    const a = at(),
      x = P.position.x - a.x,
      z = P.position.z - a.z,
      d = Math.hypot(x, z);
    P.limit = d > r && x * P.wish.x + z * P.wish.z > 0.2 * d ? 0 : speed();
  }, true);
  return off;
}
