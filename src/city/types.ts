/** One city: where it lies on the earth, which files hold it and which parts of the game run in it. */
import type { Pair } from '../core/read';
import type { SeasonName } from '../core/types';
import type { Banks } from '../world/valley/banks';
import type { ByHand } from '../world/valley/byhand';
import type { Yard } from '../world/valley/yard';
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
/** The businesses of a city as they stand today: shops.json, written by tools/geo/city/shops.mjs. */
export interface Commerce {
  /** kinds that `at` and `mix` name by number (world/town/street/kinds.ts) */ kinds: string[];
  /** x and z of a spot on the wall, kind, size (index of SIZES), name on the board, '' if nobody knows it, and the same in Dari as soon as it is written */ at: [
    x: number,
    z: number,
    kind: number,
    size: number,
    name: string,
    dari?: string,
    brand?: number,
  ][];
  /** the big companies' boards: colour of the board, colour of the letters ('' both: those of its trade), and the word below the name where the trade's own does not fit */ brands?: [ground: string, ink: string, line?: string][];
  /** what the other shops of a quarter sell: kind and share in turn; 0 is everywhere else */ mix: number[][];
  /** x, z, radius, mix; the smallest comes first */ rings: number[][];
  /** streets with a mix of their own, by the name the map shows */ roads: Record<string, number>;
}
/** shop: one bay. wide: two or three. up: a board on an upper floor. house: the whole building, with a board over its door. market, mall: with an arcade of small shops. */
export const SIZES = ['shop', 'wide', 'up', 'house', 'market', 'mall'] as const;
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
  /** its real businesses; their names replace the painted boards of Bamyan */ commerce?: Commerce;
  /** streets that have signs at their crossings: English name on the map, and the Dari or Pashto one, '' if nobody knows it */ signs?: Record<string, string>;
  /** burnt brick is yellow-grey there, not red */ buff?: boolean;
  /** the time of the year there, unless a mission or the player asks for another; none: as in Bamyan */ season?: SeasonName;
  /** metres that the player is kept from the end of its last tiles, if not 350 (world/end.ts) */ margin?: number;
  /** and boxes where he gets nearer to it */ nearer?: { x0: number; z0: number; x1: number; z1: number; margin: number }[];
  /** street lamps stand along its main roads */ lamps?: boolean;
  /** and cameras on poles (valley/camline.ts, city/cameras.ts) */ cameras?: boolean;
  /** how strongly its own lights brighten the air over it at night, 0 to 1. Where it is set, the nearest lamps and open shops throw real light, every house shows a light from afar, and food and clothes are sold late (valley/night.ts) */ night?: number;
  /** the province's letters on its number plates, with the city's own name above them; Bamyan's if absent */ plate?: string;
  /** no three-wheeled motorbikes (zarang) there, driving or standing about */ zarangless?: boolean;
  /** nobody farms or keeps beasts there: no animals but birds, no work in fields, and what the map takes for fields is lawn where it stays green and bare ground elsewhere */ farmless?: boolean;
  /** picture of what is really green there and of its kinds of trees, below public/ (world/valley/green.ts) */ green?: string;
  /** how worn and dusty its walls and floors are, 0 to 1 (core/wear.ts); none: clean */ wear?: number;
  /** names of its rivers on the map: between which x, name, the same in Dari, narrowest and widest piece in metres */ rivers?: [
    number,
    number,
    string,
    string,
    number,
    number,
  ][];
  /** outlines (x, z pairs in its metres) of quarters where photos show every house in pale render */ pale?: number[][];
  /** houses that pictures show in coloured glass on all sides: a point near the middle of each, the glass */ glazed?: { x: number; z: number; tint: number }[];
  /** outlines of its hand-built places: the map's own houses are left out there */ byhand?: ByHand[];
  /** its river between walls, nearly dry */ banks?: Banks;
  /** roofed markets one can walk through, inside houses of the map: see world/town/street/sarai.ts */ sarais?: Sarai[];
  /** roads that stalls fill and no car takes, by their ends: x, z, x, z */ bazaars?: [number, number, number, number][];
  /** streets whose pavements sellers take up with tables under umbrellas, by the name the map shows */ hawkers?: string[];
  /** streets of one trade, by the name the map shows, and lanes as x and z pairs: shops at the foot of every house on them, their goods set out before them (street/outside.ts); cloths hang across the lanes */ traders?: (string | number[])[];
  /** rows of market stalls on open ground, see tents_plan.ts */ markets?: Market[];
  /** names on the map screen for hand-built places that valley.json lacks; k: a badge of ui/mapdraw.ts, i: weight, 3 if left out */ marks?: { n: string; x: number; z: number; k: string; r: number; i?: number }[];
  /** names of valley.json that one of the marks replaces */ renamed?: string[];
  /** its fuel stations, see station_plan.ts */ stations?: Station[];
  /** its grounds laid out by hand: paving, lawns, trees */ yards?: Yard[];
  /** main roads closed at the edge */ edges: { id: string; x: number; z: number }[];
}
/** A fuel station: the middle of its roof, length and width of it, and how far its long side is turned from east to south. */
export interface Station {
  x: number;
  z: number;
  l: number;
  w: number;
  turn: number;
  /** on its board */ name: string;
}
/** A row of stalls: its line as x, z pairs, on which side of it the customers walk (1: on the right), metres from one stall to the next, how many of the places are taken, and whether they are umbrellas and tarpaulins more than booths. */
export interface Market {
  p: number[];
  side: 1 | -1;
  every: number;
  full: number;
  loose?: boolean;
  /** tables of money changers (roofed: no umbrella over them), or sacks in piles and on hand carts before wholesale shops */ goods?: 'money' | 'sacks';
  roofed?: boolean;
}
/** A roofed market in the ground floor of a house of the map. Its lanes and doors are measured from the left end of the front, as one looks at it: metres along the front, metres into the house. */
export interface Sarai {
  id: string;
  /** left end of the front, x and z in the city's metres, and the way along it */ at: [number, number];
  dir: [number, number];
  /** height of its floor in the city's metres, and of its ceiling over that */ y: number;
  h: number;
  /** lanes from corner to corner; stalls line them, the first ones first */ lanes: [u0: number, d0: number, u1: number, d1: number][];
  /** ways in: from, to along the front, and whether they lie at the back */ ways: [number, number, boolean?][];
  /** a stair to the closed floor above, off a lane: corner to corner, going up inwards */ stair?: [number, number, number, number];
  /** no stalls nearer to the front than this: the shops of the street are there */ from: number;
  /** what the stalls sell (LOOKS in sarai_draw.ts) and how many of them */ goods: Record<string, number>;
  /** the ground of the map is taken down in here so that it does not come through the floor: corner to corner */ dig: [number, number, number, number];
}
