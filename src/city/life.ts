/** Who is in the streets of a city that has no hand-made town: numbers by quarter and hour. On the main thread only; the City record itself goes to the workers and can hold no functions. */
import type { VehicleKind } from '../core/types';
import type { CityId } from './types';
import type { Look } from '../vehicles/specs';
export type Mix = [VehicleKind, number][];
export interface Life {
  /** people wanted within sight of a place. crowd: how full the shops are on this day of the week, 1 as always */
  people(x: number, z: number, h: number, crowd: number, friday: boolean): number;
  /** 0 quiet lanes, 1 bazaar: how many stand, sit and trade instead of walking by */ town(x: number, z: number): number;
  /** what drives here at this hour */ mix(x: number, z: number, h: number): Mix;
  /** share of the full traffic by the hour, 1: a usual working hour */ cars(h: number): number;
  /** moving cars round him at such an hour, at most */ most: number;
  /** what stands before the houses */ parked: Mix;
  /** its own paints for a body, in place of the usual ones */ paint?: Partial<Record<Look, number[]>>;
  /** where its streets meet and everything stops: see Square */ squares?: Square[];
  /** open fields with people on them: see actors/commons.ts */ commons?: Common[];
  /** streets that are as full of people and sellers from end to end, as circles along them; no ranks */ strips?: Square[];
  /** round things that stand in the way of the map's roads, a tower on a crossing or the pier of a gate: x, z, radius. Whoever drives goes round them */ posts?: [number, number, number][];
}
/** p: outline of the open ground. lanes: where one walks past stalls, from x, z to x, z. free: x, z and metres round it that stay empty. */
export interface Common {
  p: number[];
  lanes: number[][];
  free: [number, number, number];
}
/** A crowded square or roundabout. By day the traffic crawls there in all its lanes, people cross between the cars, and vehicles wait for passengers. */
export interface Square {
  x: number;
  z: number;
  r: number;
  /** who waits there, in rows */ ranks?: Rank[];
}
export interface Rank {
  /** the row, through the middles of the vehicles, from the last to the first */ p: [number, number][];
  /** they stand side by side, not nose to tail */ beside?: boolean;
  /** they take their places before the parked rows of the map do */ first?: boolean;
  mix: [Look, number][];
}
const LIST: Partial<Record<CityId, () => Promise<{ default: Life }>>> = { kabul: () => import('./kabul/life') };
/** Null: no numbers for this city. */
export let life: Life | null = null;
export async function loadLife(id: CityId) {
  life = (await LIST[id]?.())?.default ?? null;
}
/** The square a place belongs to. */
export const squareAt = (x: number, z: number, pad = 0) => life?.squares?.find((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < (s.r + pad) ** 2);
/** The piece of a crowded street a place belongs to. */
export const stripAt = (x: number, z: number, pad = 0) => life?.strips?.find((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < (s.r + pad) ** 2);
/** 0: a square is as empty as any street, 1: full. */
export const crush = (h: number) => (life ? Math.min(1, Math.max(0, (life.cars(h) - 0.45) / 0.4)) : 0);
/** The paints a body comes in here. */
export const paints = (look: Look, usual: number[]) => life?.paint?.[look] ?? usual;
/** One of a mix; u: 0..1. */
export const mixed = <K extends string>(m: [K, number][], u: number): K => {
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
