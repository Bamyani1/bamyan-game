/** Between village.ts and its worker: messages, and the numbers of the cells. Pure, both sides import it. */
import { NC, type Ramp } from '../town/layout';
import type { City } from '../../city/types';
import type { ShopAt } from '../town/rooms/plan';
import type { Hall, Seat } from '../town/rooms/halls';
import type { Cut } from '../town/order';
import type { Spill } from '../town/lamps';
import type { Building, Road, WorldJson } from '../world';
import { TILE, type ValleyJson } from './format';
import type { Piece, Tops } from './walk';
export type Edge = { roads: Road[]; rivers: WorldJson['rivers'] };
/** What the main thread sends. edge: roads and rivers of the town close to its border. */
export type In =
  | { t: 'init'; j: ValleyJson; edge: Edge; port: MessagePort; /** the city of this page (src/city); none: Bamyan */ city?: City }
  | { t: 'cell'; key: number; i: number; k: number; lod: number; cx: number; cz: number; span: number }
  | { t: 'drop'; i: number; k: number }
  /** the streets are built clean from now on (tidy() in core/wear.ts) */ | { t: 'look'; clean: boolean };
/** What the ground worker sends: buildings in world coordinates, one byte of field for each sample. */
export interface TileIn {
  t: 'tile';
  i: number;
  k: number;
  h: Float32Array;
  field: Uint8Array;
  own: Building[];
  near: Building[];
  /** its pavements and kerbs */ walk: Piece[];
  /** where its trees stand: x, z */ trees: Float32Array;
}
/** Everything in world coordinates; see Layout in town/layout.ts. */
export interface LayoutOut {
  t: 'layout';
  i: number;
  k: number;
  boxes: Float32Array;
  hulls: number[][];
  ramps: Ramp[];
  floors: Float32Array;
  wires: Float32Array;
  night: Float32Array;
  /** heads of the street lamps: x, y, z */ street: Float32Array;
  lamps: Float32Array;
  /** the light under those and before its open shops */ spill?: Spill;
  doors: Float32Array;
  /** what a tile with shops and rooms brings besides (world/live.ts); village.ts hands on whatever is there */ doorSize?: Float32Array;
  shops?: ShopAt[];
  halls?: Hall[];
  seats?: Seat[];
  /** its pavements, from the middle of the tile */ tops?: Tops;
  tables?: Float32Array;
  /** its street cameras: x, y, z, yaw */ cams?: Float32Array;
  flues: number[];
  fires: number[];
  /** 16 x 16 cells with something in them */ occ: Uint8Array;
  stats: Record<string, number>;
}
/** gone: the tile is not here (any more), ask again later. Geometry counts from the middle of the tile, the boxes of its parts are in the world. */
export interface CellOut {
  t: 'cell';
  key: number;
  g: Cut | null;
  parked: number[];
  /** see town/faces.ts */ faces?: import('../town/faces').Faces | null;
  ms: number;
  gone: boolean;
}
/** Cells of a tile, its first cell in the grid of the town code, tiles that share one mask without meeting. */
export const CELLS = TILE / 64,
  FIRST = (NC - CELLS) / 2,
  WRAP = 8;
export const wrap = (i: number) => (((i % WRAP) + WRAP) % WRAP) * CELLS;
