/** One city of the game: where it lies on the earth, which files hold it and which parts of the game run in it. One city is loaded per page (index.ts). */
import type { Pair } from '../core/read';
/** The four cities of the story, and small places of their own that a mission plays in (malan: the bridge south of Herat). grey: the speed test's Kabul, for trying the engine (grey/index.ts). */
export type CityId = 'bamyan' | 'mazar' | 'herat' | 'malan' | 'kabul' | 'grey';
/** How much life a spot has. full: shops, doors, people, names. road: traffic between shut houses. quiet: houses and lanes, nothing else. */
export type Level = 'full' | 'road' | 'quiet';
export interface Spot { x: number; z: number; yaw: number }
export interface Box { x0: number; z0: number; x1: number; z1: number }
/** A main street that is built in full: x, z pairs along its middle. */
export interface Street { id: string; name: Pair | null; p: number[] }
/** An important place: everything within r metres is built in full. */
export interface Place { id: string; x: number; z: number; r: number }
export interface City {
  id: CityId; name: Pair;
  /** The north-west corner of tile (i, k) in degrees. Metres count from there as tools/geo/city/frame.py does: see toXZ in index.ts. */ frame: { lat: number; lon: number; i: number; k: number };
  /** metres above the sea that count as height 0 */ base: number;
  /** tiles a side of the hand-made square in the middle: Bamyan's town has 4, a city of tiles alone 0 */ core: 0 | 4;
  /** folders below public/data: of the far ground ('' or 'kabul/'), and of the tiles */ data: string; tiles: string;
  /** the parts of main.ts that run here; null: all of them */ modules: string[] | null;
  /** what the land picture of the map screen shows, metres */ map: Box;
  /** where somebody stands who arrives without a place of his own */ start: Spot;
  /** null: every spot is full */ streets: Street[] | null; places: Place[];
  /** main roads that leave the playable ground: one closed post each */ edges: { id: string; x: number; z: number }[];
}
