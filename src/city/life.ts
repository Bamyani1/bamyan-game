/** Who is in the streets of a city that has no hand-made town: numbers by quarter and hour. On the main thread only; the City record itself goes to the workers and can hold no functions. */
import type { VehicleKind } from '../core/types';
import type { CityId } from './types';
export type Mix = [VehicleKind, number][];
export interface Life {
  /** people wanted within sight of a place. crowd: how full the shops are on this day of the week, 1 as always */
  people(x: number, z: number, h: number, crowd: number, friday: boolean): number;
  /** 0 quiet lanes, 1 bazaar: how many stand, sit and trade instead of walking by */ town(x: number, z: number): number;
  /** what drives here at this hour */ mix(x: number, z: number, h: number): Mix;
  /** share of the full traffic by the hour, 1: a usual working hour */ cars(h: number): number;
  /** moving cars round him at such an hour, at most */ most: number;
  /** what stands before the houses */ parked: Mix;
}
const LIST: Partial<Record<CityId, () => Promise<{ default: Life }>>> = { kabul: () => import('./kabul/life') };
/** Null: no numbers for this city. */
export let life: Life | null = null;
export async function loadLife(id: CityId) {
  life = (await LIST[id]?.())?.default ?? null;
}
/** One of a mix; u: 0..1. */
export const mixed = (m: Mix, u: number) => {
  let t = u * m.reduce((s, e) => s + e[1], 0);
  for (const [k, w] of m) if ((t -= w) <= 0) return k;
  return m[0][0];
};
/** Straight lines between points [hour, value]; the first and the last hour are 0 and 24. */
export const curve = (c: [number, number][], h: number) => {
  for (let i = 1; i < c.length; i++)
    if (h <= c[i][0]) {
      const [a, x] = c[i - 1],
        [b, y] = c[i];
      return x + ((y - x) * (h - a)) / (b - a);
    }
  return c[0][1];
};
