/** Where street lamps stand along the main roads of a city. Pure: the worker builds the posts, night.ts shows their lights from afar. */
import type { Road } from '../world';
export interface Spot {
  x: number;
  z: number;
  /** along the road; of a lamp: towards the road */ dx: number;
  dz: number;
  r: number;
  /** on a shopping street of a city: a concrete pole with a bundle of wires */ busy?: boolean;
  /** the pole across the street */ mate?: Spot;
  /** on a one-way half of a wide shopping street */ half?: boolean;
}
/** Height of its light over the ground, and how far its arm reaches over the road. */
export const HEAD = 6.1,
  ARM = 1.42;
/** Metres between two lamps on one side of the main roads. The map knows the roads but no lamps, so they stand by rule. */
const LAMPS: Record<string, number> = { trunk: 38, primary: 38, secondary: 42, tertiary: 48 };
/** Where the lamps of a main road could stand. One-way roads are half of a wide street and get them on the outer side, the others in turn left and right. */
export function lampLine(r: Road): Spot[] {
  const gap = LAMPS[r.cls.replace('_link', '')],
    p = r.p,
    off = r.w / 2 + 0.75,
    out: Spot[] = [];
  if (!gap) return out;
  let left = gap / 3,
    s = 1;
  for (let q = 0; q < p.length - 3; q += 3) {
    const dx = p[q + 3] - p[q],
      dz = p[q + 5] - p[q + 2],
      l = Math.hypot(dx, dz);
    if (l < 0.01) continue;
    while (left < l) {
      const x = p[q] + (dx / l) * left,
        z = p[q + 2] + (dz / l) * left;
      out.push({ x: x - (dz / l) * s * off, z: z + (dx / l) * s * off, dx: (dz / l) * s, dz: (-dx / l) * s, r: 0.3 });
      left += r.oneway ? gap : gap * 0.6;
      if (!r.oneway) s = -s;
    }
    left -= l;
  }
  return out;
}
