/** Stalls that somebody pushes home at night. Runs in the worker once every thing has its final place. */
import type { Town } from '../layout';
/** Kinds with an owner who takes everything along; what is left in the open here (heaps, empty carts, piles under a tarpaulin) stays. */
const OWNED: Record<string, string> = {
  cart: 'fruit seller',
  stall: 'fruit seller',
  mat: 'street seller',
  s_fruit: 'fruit seller',
  s_bolani: 'bolani seller',
  s_juice: 'juice seller',
  s_cobbler: 'cobbler',
  s_phone: 'phone card seller',
  s_scale: 'man with the scale',
  s_cans: 'water seller',
  s_shoes: 'shoe seller',
  s_tools: 'tool seller',
  potatoes: 'potato seller',
};
/** One cart of the bazaar sells potatoes only: actors/talks has its men there. */ export const POTATOES: [number, number] = [146.5, -228.7];
export const STALLS = Object.keys(OWNED),
  sells = (t: number) => OWNED[STALLS[t]];
const key = (x: number, z: number) => `${x.toFixed(2)},${z.toFixed(2)}`;
/** Numbers the stalls (1 to 1023) and finds the solid boxes that come and go. stalls: x, y, z, yaw, kind each, the first has number 1. solid: box and number of its stall. flaps: box and the numbers of its one or two shops. */
export function goes(T: Town): { stalls: number[]; solid: number[]; flaps: number[] } {
  const B = T.out.boxes,
    at = new Map<string, number[]>(),
    stalls: number[] = [],
    solid: number[] = [],
    flaps: number[] = [];
  for (let i = 0; i < B.length; i += 7) {
    const k = key(B[i], B[i + 2]),
      l = at.get(k);
    l ? l.push(i / 7) : at.set(k, [i / 7]);
  }
  let no = 0;
  for (const c of T.out.cells.values())
    for (const o of c.misc) {
      if (o.t === 'cart' && Math.hypot(o.x - POTATOES[0], o.z - POTATOES[1]) < 1) o.t = 'potatoes';
      const k = STALLS.indexOf(o.t);
      if (k < 0 || no >= 1023) continue;
      o.no = ++no;
      stalls.push(o.x, o.y, o.z, o.yaw, k);
      for (const i of at.get(key(o.x, o.z)) ?? []) solid.push(i, no);
    }
  for (const [x, z, a, b] of T.leaves) for (const i of at.get(key(x, z)) ?? []) flaps.push(i, a, b);
  return { stalls, solid, flaps };
}
