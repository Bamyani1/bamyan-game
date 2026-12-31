/** One city: where it lies on the earth, which files hold it and which parts of the game run in it. */
import type { Pair } from '../core/read';
import type { SeasonName } from '../core/types';
import type { ByHand } from '../world/valley/byhand';
/** grey: the speed test's Kabul; malan: a small place a mission plays in */
export type CityId = 'bamyan' | 'mazar' | 'works' | 'rail' | 'balkh' | 'gorge' | 'herat' | 'malan' | 'road' | 'kabul' | 'grey';
/** How much life a spot has. road: traffic only. quiet: houses and lanes. */
export type Level = 'full' | 'road' | 'quiet';
export interface Spot {
  x: number;
  z: number;
  yaw: number;
}
export interface Box {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}
/** A main street: x, z pairs along its middle. */
export interface Street {
  id: string;
  name: Pair | null;
  p: number[];
}
export interface Place {
  id: string;
  x: number;
  z: number;
  r: number;
}
export interface City {
  id: CityId;
  name: Pair;
  /** north-west corner of tile (i, k) in degrees */ frame: { lat: number; lon: number; i: number; k: number };
  /** metres above the sea at height 0 */ base: number;
  /** tiles a side of the hand-made square */ core: 0 | 4;
  /** folders below public/data */ data: string;
  tiles: string;
  /** null: all of main.ts */ modules: string[] | null;
  map: Box;
  start: Spot;
  /** null: every spot is full */ streets: Street[] | null;
  places: Place[];
  /** the streets whose houses have shops by now, all if absent */ shops?: string[];
  /** burnt brick is yellow-grey there, not red */ buff?: boolean;
  /** the time of the year there, unless a mission or the player asks for another; none: as in Bamyan */ season?: SeasonName;
  /** street lamps stand along its main roads */ lamps?: boolean;
  /** names of its rivers on the map: between which x, name, the same in Dari, narrowest and widest piece in metres */ rivers?: [
    number,
    number,
    string,
    string,
    number,
    number,
  ][];
  /** outlines of its hand-built places: the map's own houses are left out there */ byhand?: ByHand[];
  /** main roads closed at the edge */ edges: { id: string; x: number; z: number }[];
}
