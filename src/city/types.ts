/** One city: where it lies on the earth, which files hold it and which parts of the game run in it. */
import type { Pair } from '../core/read';
/** grey: the speed test's Kabul; malan: a small place a mission plays in */
export type CityId = 'bamyan' | 'mazar' | 'works' | 'rail' | 'balkh' | 'gorge' | 'herat' | 'malan' | 'road' | 'kabul' | 'grey';
/** How much life a spot has. road: traffic only. quiet: houses and lanes. */
export type Level = 'full' | 'road' | 'quiet';
export interface Spot { x: number; z: number; yaw: number }
export interface Box { x0: number; z0: number; x1: number; z1: number }
/** A main street: x, z pairs along its middle. */
export interface Street { id: string; name: Pair | null; p: number[] }
export interface Place { id: string; x: number; z: number; r: number }
export interface City {
  id: CityId; name: Pair;
  /** north-west corner of tile (i, k) in degrees */ frame: { lat: number; lon: number; i: number; k: number };
  /** metres above the sea at height 0 */ base: number;
  /** tiles a side of the hand-made square */ core: 0 | 4;
  /** folders below public/data */ data: string; tiles: string;
  /** null: all of main.ts */ modules: string[] | null;
  map: Box; start: Spot;
  /** null: every spot is full */ streets: Street[] | null; places: Place[];
  /** the streets whose houses have shops by now, all if absent */ shops?: string[];
  /** dust that always hangs in the air: 0 (default) none, 1 as brown as the ground */ haze?: number;
  /** burnt brick is yellow-grey there, not red */ buff?: boolean;
  /** main roads closed at the edge */ edges: { id: string; x: number; z: number }[];
}
