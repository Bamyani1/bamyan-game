/** Decides where everything in the town stands, from the real map data. Pure: runs in the worker. */
import { backSolids } from './rooms/back';
import { covers } from './rooms/covers';
import { saraiSolids } from './street/sarai_plan';
import { teaSeats, type Hall, type Seat } from './rooms/halls';
import { teaSolids } from './rooms/solids';
import { topAt, type Laid, type Tops } from '../valley/walk';
import { cornersOf, plan, rim, roomFor, wooden } from './house';
import { noise3, pick, rng, type Rnd } from './mb';
import { rampLength } from '../strips';
import type { Building, Road, WorldJson } from '../world';
import { extent, parts, towerSize, rectP, trim } from './yards/shape';
import { roofSolids } from './yards/dome';
import { roomColliders } from './yards/rooms';
import { flight, isTall, porch, sparse, tread } from './yards/hotel';
import { onSlope } from './yards/slope';
import { here } from '../../city';
import { arcades } from './street/arcade';
import { terraces, west } from './street/west';
import { front, HEAD, INN, OUT, PIER } from './rooms/arches';
import { covers as lanes } from './street/cover';
import { area, cutBack, fill } from './yards/cut';
import { named } from './street/named';
import { FARM, furnish } from './yards/place';
import { buildSites, nameHouses, sites, type Frame, type Site } from './sites';
export interface InitMsg {
  h: Float32Array;
  res: number;
  half: number;
  cell: number;
  j: Pick<WorldJson, 'roads' | 'rivers' | 'bridges' | 'points'>;
  buildings: Building[];
  field: Uint8Array;
  cliff: number[];
  /** walls and fences on the open map */ walls?: { k: string; h: number; p: number[] }[];
  /** a tile of the valleys: its middle in the world, and roads and rivers of the town beside it, which only take up room */ tile?: {
    x: number;
    z: number;
    roads: Road[];
    rivers: WorldJson['rivers'];
  };
}
/** Foot of the path up to Shahr-e Gholghola (heritage/citadel.ts finds the way itself): no courtyard across it, mission 5 walks here. */
const WAY = [741, 742, 746.5, 739.9, 752.4, 739.1, 764.4, 739, 770.2, 738.4, 775.6, 736.2, 780.3, 732.6, 786.6, 726.1, 791.6, 718.7, 797.2, 708.2];
/** From the parking spot below the cliff to the corner where the goal of the niche mission sends the player on foot (game/missions.ts). */
const NICHE_WAY = [-1008, -576, -1062, -652];
/** The row opposite the police post stays one floor high: its flat roof is walked on. */
const low1 = (f: Frame) => f.x > 243 && f.x < 277 && f.z > -228 && f.z < -222;
/** From the river bank behind the first shops of the bazaar and out between them: the first night goes there. */
const BANK_WAY = [-226, -143, -226.5, -135, -213, -112.5, -204, -118.5, -200.3, -112.8, -197.5, -108.5];
const onWay = (x: number, z: number, r: number) => {
  for (const W of [WAY, NICHE_WAY, BANK_WAY])
    for (let i = 0; i < W.length - 2; i += 2) {
      const ax = W[i],
        az = W[i + 1],
        dx = W[i + 2] - ax,
        dz = W[i + 3] - az,
        t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      if (Math.hypot(ax + dx * t - x, az + dz * t - z) < r) return true;
    }
  return false;
};
export interface House {
  p: number[];
  k: string;
  h: number;
  y: number;
  lo: number;
  hi: number;
  s: number;
  id: number;
  cx: number;
  cz: number;
  /** outward dir of the front */ fx: number;
  fz: number;
  fe: number;
  yard: boolean;
  n: string;
  blind: number;
  /** name sign, 0 = none */ sign?: number;
  gate?: boolean;
  /** name board on the roof */ high?: boolean;
  /** raised end or upper room standing on a roof */ part?: boolean;
  /** old fortified house with corner towers */ qala?: boolean;
  /** low outbuilding in a yard */ shed?: boolean;
  /** half built, not fallen */ raw?: boolean;
  /** it stands free, without a yard */ open?: boolean;
  /** house to walk into: plan number */ walk?: number;
  /** middle of the door along the front, and its sill */ door?: [number, number];
  /** colliders of its door steps */ steps?: number;
  /** no room to stand before its door: it is left out */ nodoor?: boolean;
  /** where its colliders start */ col?: [number, number];
  /** kind of house in a city of tiles */ t?: string;
  /** counted floors, see Building.f */ floors?: number;
  /** its rooms lie under domes, see yards/dome.ts */ dome?: boolean;
  /** colour of its roof as seen from above, five bits each of red, green and blue */ roof?: number;
  /** pale render all round, see City.pale */ pale?: boolean;
  /** glass of this colour all round, see City.glazed */ glass?: number;
  /** shops in its ground floor, see street/arcade.ts */ shops?: import('./street/arcade').Arcade[];
  /** a roofed market one can walk through, in its ground floor */ sarai?: import('./street/sarai_plan').Inside;
  /** boards on its upper floors and over its door */ boards?: import('./street/upstairs').Sign[];
}
export interface Unit {
  /** which open shop this is, counted from 0 */ no?: number;
  x: number;
  z: number;
  ax: number;
  az: number;
  w: number;
  d: number;
  fy: number;
  gy: number;
  lo: number;
  h1: number;
  top: number;
  two: boolean;
  trade: string;
  style: number;
  tint: number;
  accent: number;
  sign: number;
  open: boolean;
  /** shallow open front, nobody walks in */ lite?: boolean;
  /** the room behind the shop */ back?: import('./rooms/back').Back;
  awn: number;
  s: number;
  first: boolean;
  last: boolean;
  near: boolean;
  upSign: number;
  /** 1 under a flat roof with an orange front, 2 behind an arch: see rooms/arches.ts */ face?: number;
  /** outside stairs up to the terrace: 1 they stand here, 2 they end here */ stair?: number;
  /** the house it is the ground floor of, and the metres from its wall to the road */ of?: House;
  walk?: number;
  /** a business of today with an English board, see street/arcade.ts */ biz?: import('./street/arcade').Business;
  /** a stall in a roofed market, and what it sells (street/sarai_goods.ts) */ inside?: { I: import('./street/sarai_plan').Inside; goods: string };
}
export interface Wall {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  h: number;
  t: number;
  k: number;
  s: number;
}
export interface Gate {
  x: number;
  z: number;
  ax: number;
  az: number;
  w: number;
  h: number;
  s: number;
  y: number;
  /** high enough for a rider, and both leaves stand wide open: cars go through it */ wide?: boolean;
  /** closed steel gate for cars between rendered posts, in a big city */ steel?: boolean;
}
/** House of a planned district of a big city, or of burnt brick in its old town: high rendered walls and a steel gate round its yard. */
/** A house of mud brick in Kabul: its yard wall is straight, of brick, cement or smoothed mud. */ const poor = (H: House) => trim(H);
export const villa = (H: House) => H.k === 'modern' && /^T(02|03|16)$/.test(H.t ?? '');
/** Leaves, posts and arch of a yard gate, over its ground: as drawn, and as solid. */
export const gateSize = (G: Gate) => {
  const h = G.wide ? G.h : Math.min(G.steel ? 2.6 : 2.25, G.h),
    arch = !G.steel && (Math.abs(G.s) * 19.3) % 1 < 0.3,
    rise = arch ? Math.min(0.75, G.w * 0.3) : 0;
  return { h, arch, rise, top: h + (arch ? rise + 0.64 : 0.36) };
};
export interface Pole {
  x: number;
  z: number;
  y: number;
  h: number;
  k: number;
  yaw: number;
  lamp: boolean;
}
export interface Misc {
  t: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  s: number;
  a?: number;
  b?: number;
  c?: number;
  /** of a bridge: see WorldJson */ cut?: number[];
  open?: [[number, number][], [number, number][]];
  /** kerbs between the lanes of a wide bridge: from, to, metres from its middle */ mid?: [number, number][];
  /** a bridge that carries a dirt road */ dirt?: boolean;
  /** or a main street with kerbs, as clean as the street */ swept?: boolean;
  /** of a bridge: see City.rails */ rail?: 'pipes' | 'bars';
  /** its number when it goes home at night, see street/goes.ts */ no?: number;
  /** a seller's table: the number of its goods, packed up in the evening, see goodsNo */ pack?: number;
  /** the market a piece of a roofed lane belongs to; a: which piece */ of?: import('./street/sarai_plan').Inside;
}
export interface Cell {
  houses: House[];
  units: Unit[];
  walls: Wall[];
  gates: Gate[];
  poles: Pole[];
  misc: Misc[];
  /** kerbs and pavements of a city of tiles */ walks?: Laid[];
}
/** Grid from the deck edge (row 0) down into the road, x z y per point, nu + 1 points per row. Row k = nv is the end, one more row sinks into the ground. */
export interface Ramp {
  p: number[];
  nu: number;
  nv: number;
}
const hash = (a: number, k: number) => {
  const q = Math.sin(a * 12.9898 + k * 78.233) * 43758.5453;
  return q - Math.floor(q);
};
export interface Layout {
  cells: Map<number, Cell>;
  boxes: number[];
  hulls: number[][];
  /** what only the camera minds, see rooms/covers.ts */ covers: number[];
  /** bridge ramps: see Ramp */ ramps: Ramp[];
  floors: number[];
  wires: number[];
  night: number[];
  lamps: number[];
  /** open shops with a lamp: x, floor, z, ax, az, width, seed */ shops: number[];
  /** lamps inside walk-in rooms, lit by day too */ rooms: number[];
  /** which of them hang where daylight comes in: by day they are only a faint cool light */ soft: number[];
  /** rooms one can walk into, and the places of people in them */ halls: Hall[];
  seats: Seat[];
  street: number[];
  anchors: [string, number, number, number, number][];
  stats: Record<string, number>;
}
export const CS = 64,
  NC = 64,
  HALF = 2048;
export const cellId = (x: number, z: number) =>
  Math.min(NC - 1, Math.max(0, Math.floor((z + HALF) / CS))) * NC + Math.min(NC - 1, Math.max(0, Math.floor((x + HALF) / CS)));
export const inPoly = (x: number, z: number, p: number[]) => {
  let c = false;
  for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) {
    const zi = p[i + 1],
      zj = p[j + 1];
    if (zi > z !== zj > z && x < ((p[j] - p[i]) * (z - zi)) / (zj - zi) + p[i]) c = !c;
  }
  return c;
};
/** Loose things that may not stand before a door. */
const HEAPS = new Set([
  'woodpile',
  'dung',
  'planks',
  'sticks',
  'rubble',
  'hay',
  'bricks',
  'sandpile',
  'barrel',
  'barrels',
  'tyres',
  'cartold',
  'crates',
  'sacks',
  's_sand',
  's_bricks',
  's_carts',
  's_poplar',
  's_rubbish',
]);
/** Oriented rectangle: centre, axis, half sizes. */
interface Rect {
  x: number;
  z: number;
  ax: number;
  az: number;
  hw: number;
  hd: number;
}
const overlap = (a: Rect, b: Rect, pad = 0) => {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  if (Math.abs(dx) + Math.abs(dz) > (a.hw + a.hd + b.hw + b.hd + Math.abs(pad)) * 1.42) return false;
  for (const [ux, uz] of [
    [a.ax, a.az],
    [-a.az, a.ax],
    [b.ax, b.az],
    [-b.az, b.ax],
  ]) {
    const ra = a.hw * Math.abs(a.ax * ux + a.az * uz) + a.hd * Math.abs(-a.az * ux + a.ax * uz),
      rb = b.hw * Math.abs(b.ax * ux + b.az * uz) + b.hd * Math.abs(-b.az * ux + b.ax * uz);
    if (Math.abs(dx * ux + dz * uz) > ra + rb + pad) return false;
  }
  return true;
};
export const TRADES = [
  'bakery',
  'grocer',
  'tailor',
  'mobile',
  'carpet',
  'butcher',
  'tea',
  'pharmacy',
  'hardware',
  'moto',
  'driedfruit',
  'greens',
  'cloth',
  'shoes',
  'barber',
  'books',
  'solar',
  'kebab',
  'stoves',
  'flour',
  'photo',
  'tyres',
  'hotel',
  'jewel',
];
/** Signs drawn in signs.ts: this many versions of each trade. */
export const SIGN_V = 4;

/** Four corners that fill less than 97 % of the rectangle round them. */
const slant = (p: number[], R: Rect) => {
  let a = 0;
  for (let k = 0; k < 8; k += 2) a += p[k] * p[(k + 3) % 8] - p[(k + 2) % 8] * p[k + 1];
  return Math.abs(a) / 2 < 3.88 * R.hw * R.hd;
};
/** A kerb on a wide bridge, as high as those of the streets. */ export const KERB = 0.13;
/** Where the railing of a bridge stands on one side (s: -1 left, 1 right), metres from its middle: from, to. */
export function railing(len: number, b: Pick<Misc, 'cut' | 'open'>, s: number) {
  let L: [number, number][] = [[-len / 2 + (b.cut?.[s + 1] ?? 0), len / 2 - (b.cut?.[s + 2] ?? 0)]];
  for (const [p, q] of b.open?.[s < 0 ? 0 : 1] ?? []) L = L.flatMap(([u, v]): [number, number][] => (q <= u || p >= v ? [[u, v]] : [[u, p], [q, v]]));
  return L.filter(([u, v]) => v - u > 0.6);
}
export class Town {
  segs = new Map<number, number[]>();
  /** main streets of a city of tiles, 30 m wider on both sides than they are */ private mains = new Map<number, number[]>();
  /** Is this on or beside a main street of a city? Walls there are rendered or of brick, not of mud. */
  private grand = (x: number, z: number) => this.mains.size > 0 && this.edge(x, z, this.mains).d < 0;
  /** How far the tar of a main street is, 99: none near by. */
  private street = (x: number, z: number) => (this.mains.size ? Math.min(99, this.edge(x, z, this.mains).d + 30) : 99);
  /** In Kabul no yard takes the walk beside a main street, and none lies between a row of shops and its street. */
  private bare(c: [number, number][], H: House) {
    if (!here?.commerce) return false;
    let d = 99;
    for (let k = 0; k < c.length; k++) for (let t = 0; t < 1; t += 0.25) d = Math.min(d, this.street(c[k][0] + (c[(k + 1) % c.length][0] - c[k][0]) * t, c[k][1] + (c[(k + 1) % c.length][1] - c[k][1]) * t));
    if (d < 2.4) return true;
    if (d > 14) return false;
    let n = 0;
    for (const q of this.houses) if (q.k === 'shop' && Math.abs(q.cx - H.cx) < 45 && Math.abs(q.cz - H.cz) < 45 && ++n > 3) return true;
    return false;
  }
  private rv = new Map<number, number[]>();
  out: Layout = {
    cells: new Map(),
    boxes: [],
    hulls: [],
    covers: [],
    ramps: [],
    floors: [],
    wires: [],
    night: [],
    lamps: [],
    shops: [],
    rooms: [],
    halls: [],
    seats: [],
    soft: [],
    street: [],
    anchors: [],
    stats: {},
  };
  houses: House[] = [];
  private hg = new Map<number, number[]>();
  private rects: Rect[] = [];
  private cg = new Map<number, number[]>();
  private rowRects: Rect[] = [];
  private res: Rect[] = [];
  bz: { x: number; z: number; s: number }[] = [];
  constructor(public m: InitMsg) {}
  /** From here to the world: 0 in the town, the middle of a tile in the valleys. */
  private get ox() {
    return this.m.tile?.x ?? 0;
  }
  private get oz() {
    return this.m.tile?.z ?? 0;
  }
  /** Whose yard, fence or colliders are being made. */ who: House | null = null;
  /** Random numbers that belong to a spot in the world, so that two tiles that share it agree. */
  spot(x: number, z: number, k = 0) {
    return rng(Math.abs(Math.sin(Math.round((x + this.ox) * 1000) * 0.0129898 + Math.round((z + this.oz) * 1000) * 0.078233 + k) * 43758.5453) % 1);
  }
  /** its pavements */ tops: Tops | null = null;
  /** What one stands on: the ground, or the pavement over it. */
  height = (x: number, z: number) => (this.tops && topAt(this.tops, x, z)) ?? this.ground(x, z);
  /** Does a pavement of a city lie under this line? No yard wall may stand on one. */
  paved(x0: number, z0: number, x1 = x0, z1 = z0) {
    if (!this.tops) return false;
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.6);
    for (let i = 0; i <= n; i++) if (topAt(this.tops, x0 + ((x1 - x0) * i) / (n || 1), z0 + ((z1 - z0) * i) / (n || 1)) !== null) return true;
    return false;
  }
  ground = (x: number, z: number) => {
    const m = this.m,
      n = m.res,
      fx = Math.min(n - 1.001, Math.max(0, (x + m.half) / m.cell)),
      fz = Math.min(n - 1.001, Math.max(0, (z + m.half) / m.cell)),
      i = fx | 0,
      k = fz | 0,
      u = fx - i,
      v = fz - k,
      h = m.h,
      o = k * n + i;
    return (h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + n] * (1 - u) + h[o + n + 1] * u) * v;
  };
  field(x: number, z: number) {
    const n = this.m.res,
      i = Math.max(0, Math.min(n - 1, Math.round((x + this.m.half) / this.m.cell))),
      k = Math.max(0, Math.min(n - 1, Math.round((z + this.m.half) / this.m.cell)));
    return this.m.field[k * n + i] / 255;
  }
  private k32 = (x: number, z: number) => Math.floor((x + 4096) / 32) * 1024 + Math.floor((z + 4096) / 32);
  private addSeg(g: Map<number, number[]>, ax: number, az: number, bx: number, bz: number, hw: number, id: number) {
    const p = hw + 4;
    for (let i = Math.floor((Math.min(ax, bx) - p + 4096) / 32); i <= Math.floor((Math.max(ax, bx) + p + 4096) / 32); i++)
      for (let k = Math.floor((Math.min(az, bz) - p + 4096) / 32); k <= Math.floor((Math.max(az, bz) + p + 4096) / 32); k++) {
        const q = i * 1024 + k;
        let a = g.get(q);
        if (!a) g.set(q, (a = []));
        a.push(ax, az, bx, bz, hw, id);
      }
  }
  /** Clearance to the nearest road or river edge (negative = on it), searched within a few metres. ox, oz: way out. */
  near = { d: 99, ox: 0, oz: 0, id: -1 };
  edge(x: number, z: number, g = this.segs, skip?: (id: number) => boolean) {
    const o = this.near;
    o.d = 99;
    o.id = -1;
    const a = g.get(this.k32(x, z));
    if (a)
      for (let i = 0; i < a.length; i += 6) {
        if (skip?.(a[i + 5])) continue;
        const dx = a[i + 2] - a[i],
          dz = a[i + 3] - a[i + 1],
          l = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - a[i]) * dx + (z - a[i + 1]) * dz) / l)),
          px = x - a[i] - dx * t,
          pz = z - a[i + 1] - dz * t,
          q = Math.hypot(px, pz),
          d = q - a[i + 4];
        if (d < o.d) {
          o.d = d;
          o.ox = px / (q || 1);
          o.oz = pz / (q || 1);
          o.id = a[i + 5];
        }
      }
    return o;
  }
  river(x: number, z: number) {
    return this.edge(x, z, this.rv).d;
  }
  cellAt(x: number, z: number) {
    const k = cellId(x, z);
    let c = this.out.cells.get(k);
    if (!c) this.out.cells.set(k, (c = { houses: [], units: [], walls: [], gates: [], poles: [], misc: [] }));
    return c;
  }
  add(t: string, x: number, z: number, yaw = 0, s = 0.5, y?: number, a?: number, b?: number, c?: number) {
    /* a hand cart stands there instead */ if (t === 'zarang' && here.zarangless) t = 'cart';
    const m: Misc = { t, x, z, y: y ?? this.height(x, z), yaw, s, a, b, c };
    this.cellAt(x, z).misc.push(m);
    return m;
  }
  box(x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw = 0) {
    this.out.boxes.push(x, y, z, hx, hy, hz, yaw);
  }
  /** Box given in a wall frame (origin, axis): x0..x1 along, y0..y1, z0..z1 outward. */
  fbox(u: { x: number; z: number; ax: number; az: number }, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    const mx = (x0 + x1) / 2,
      mz = (z0 + z1) / 2;
    this.box(
      u.x + u.ax * mx - u.az * mz,
      (y0 + y1) / 2,
      u.z + u.az * mx + u.ax * mz,
      Math.abs(x1 - x0) / 2,
      Math.abs(y1 - y0) / 2,
      Math.abs(z1 - z0) / 2,
      Math.atan2(-u.az, u.ax),
    );
  }
  /** Walkable floor: centre, axis, half sizes, height. */
  floor(x: number, z: number, ax: number, az: number, hw: number, hd: number, y: number) {
    this.out.floors.push(x, z, ax, az, hw, hd, y);
  }
  anchor(n: string, x: number, z: number, yaw: number, y?: number) {
    this.out.anchors.push([n, x, z, yaw, y ?? this.height(x, z)]);
  }
  /** Circles over all sites, to keep trees out. Needs only the roads. */
  clearings() {
    this.axis();
    this.reserve();
    const o: [number, number, number][] = [];
    for (const { f, d, front, t } of this.sites) {
      if (t === 'round' || t === 'park' || t === 'shrine') continue;
      const D = d + front,
        r = Math.max(3, Math.min(f.w, D) / 2),
        nx = Math.ceil(f.w / (r * 1.5)),
        nz = Math.ceil(D / (r * 1.5));
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) o.push([...Town.pt(f, (f.w * (a + 0.5)) / nx, front - (D * (b + 0.5)) / nz), r * 1.15 + 0.6]);
    }
    return o;
  }
  /** flyovers of a city of tiles, and which spots of them this tile builds; see street/deck.ts */ decks: import('../decks').Decks | null = null;
  mine: (x: number, z: number) => boolean = () => true;
  /** Poles and lamps that will stand along the roads of a city of tiles (x, z): what is laid out before them keeps off. */ posts: [number, number][] = [];
  /** Where the map's trees stand in a city of tiles (x, z, ...): an awning keeps out of their crowns. */ trunks: number[] = [];
  /** Grounds laid out by hand: no walled yards or field walls there. */ tended: ((x: number, z: number) => boolean) | null = null;
  /** Yards and what stands about keep off the edge of a hand-built place (x, z pairs). */
  keepOff(p: number[]) {
    for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) {
      const dx = p[a] - p[b],
        dz = p[a + 1] - p[b + 1],
        l = Math.hypot(dx, dz) || 1;
      this.res.push({ x: (p[a] + p[b]) / 2, z: (p[a + 1] + p[b + 1]) / 2, ax: dx / l, az: dz / l, hw: l / 2, hd: 0.3 });
    }
  }
  /** A tile of the valleys: what a village has, nothing of the bazaar. placed: the houses stand (their id is still the place in the list); poles: sets the power poles. Call bays() afterwards. */
  village(placed: () => void, poles: () => void) {
    this.lines();
    this.fitHouses();
    placed();
    this.storeys();
    arcades(this, this.ox, this.oz);
    this.compounds();
    this.forecourts();
    this.mapWalls();
    lanes(this, this.ox, this.oz);
    poles();
    this.fields();
    this.bridges();
    this.lane();
    this.colliders();
    this.nights();
    return this.out;
  }
  private lines() {
    const { j, tile } = this.m;
    [...j.roads, ...(tile?.roads ?? [])].forEach((r, i) => {
      const main = sparse() && /^(trunk|primary|secondary|tertiary)/.test(r.cls);
      for (let k = 0; k < r.p.length - 3; k += 3) {
        this.addSeg(this.segs, r.p[k], r.p[k + 2], r.p[k + 3], r.p[k + 5], r.w / 2, i);
        if (main) this.addSeg(this.mains, r.p[k], r.p[k + 2], r.p[k + 3], r.p[k + 5], r.w / 2 + 30, i);
      }
    });
    [...j.rivers, ...(tile?.rivers ?? [])].forEach((r, i) => {
      for (let k = 0; k < r.p.length - 2; k += 2) this.addSeg(this.rv, r.p[k], r.p[k + 1], r.p[k + 2], r.p[k + 3], r.w / 2, i);
    });
  }
  run() {
    this.lines();
    this.axis();
    this.reserve();
    this.rows();
    this.laneRows();
    this.market();
    this.apart(() => west(this));
    terraces(this);
    this.fitHouses();
    nameHouses(this);
    this.walkIns();
    this.storeys();
    this.compounds();
    this.forecourts();
    this.mapWalls();
    this.poles();
    this.offPoles();
    this.fronts2();
    this.fields();
    this.bridges();
    this.story();
    buildSites(this);
    this.lane();
    this.colliders();
    this.nights();
    this.shutBarred();
    return this.out;
  }
  // ---- bazaar ----
  private bzIds = new Set<number>();
  private axis() {
    const rs = this.m.j.roads.map((r, i) => ({ r, i })).filter((q) => q.r.name === 'خیابان بازار' || (q.r.a === 13 && q.r.b === 190));
    const pts: [number, number][] = [];
    for (const { r, i } of rs)
      if (r.name) {
        this.bzIds.add(i);
        for (let k = 0; k < r.p.length; k += 3) pts.push([r.p[k], r.p[k + 2]]);
      }
    pts.sort((a, b) => a[0] - b[0]);
    let s = 0;
    for (const [x, z] of pts) {
      const q = this.bz[this.bz.length - 1];
      if (q) {
        const d = Math.hypot(x - q.x, z - q.z);
        if (d < 0.5) continue;
        s += d;
      }
      this.bz.push({ x, z, s });
    }
  }
  at(s: number) {
    const b = this.bz;
    let i = 1;
    while (i < b.length - 1 && b[i].s < s) i++;
    const p = b[i - 1],
      q = b[i],
      t = (s - p.s) / (q.s - p.s),
      l = Math.hypot(q.x - p.x, q.z - p.z);
    return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, tx: (q.x - p.x) / l, tz: (q.z - p.z) / l };
  }
  sAt(x: number) {
    const b = this.bz;
    let i = 1;
    while (i < b.length - 1 && b[i].x < x) i++;
    const p = b[i - 1],
      q = b[i];
    return p.s + ((x - p.x) / (q.x - p.x)) * (q.s - p.s);
  }
  /** Building frame on a side of the bazaar. side 1 south, -1 north; s0..s1 along the road, D from the centreline. */
  frame(s0: number, s1: number, side: number, D: number) {
    const a = this.at(s0),
      b = this.at(s1);
    const p = { x: a.x - a.tz * side * D, z: a.z + a.tx * side * D },
      q = { x: b.x - b.tz * side * D, z: b.z + b.tx * side * D };
    const [o, e] = side > 0 ? [q, p] : [p, q];
    const w = Math.hypot(e.x - o.x, e.z - o.z);
    return { x: o.x, z: o.z, ax: (e.x - o.x) / w, az: (e.z - o.z) / w, w };
  }
  static pt(f: { x: number; z: number; ax: number; az: number }, x: number, z: number): [number, number] {
    return [f.x + f.ax * x - f.az * z, f.z + f.az * x + f.ax * z];
  }
  rectOf(f: { x: number; z: number; ax: number; az: number; w: number }, d: number, front = 0): Rect {
    const [x, z] = Town.pt(f, f.w / 2, (front - d) / 2);
    return { x, z, ax: f.ax, az: f.az, hw: f.w / 2, hd: (d + front) / 2 };
  }
  tea!: ReturnType<Town['frame']>;
  depot!: ReturnType<Town['frame']>;
  garage!: ReturnType<Town['frame']>;
  police!: ReturnType<Town['frame']>;
  homeR: Rect = { x: -642, z: -569.5, ax: 1, az: 0, hw: 10.5, hd: 11.5 };
  sites: Site[] = [];
  area(H: House) {
    const p = H.p,
      n = p.length / 2;
    let A = 0;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      A += p[i * 2] * p[k * 2 + 1] - p[k * 2] * p[i * 2 + 1];
    }
    return Math.abs(A) / 2;
  }
  private reserve() {
    this.tea = this.frame(2, 17.5, 1, 9.6);
    this.depot = this.frame(this.sAt(413), this.sAt(429), -1, 13);
    this.garage = this.frame(this.sAt(746), this.sAt(757), 1, 9.2);
    this.police = this.frame(this.sAt(248), this.sAt(266), -1, 11.5);
    this.res.push(this.rectOf(this.tea, 10, 5.5), this.rectOf(this.depot, 10, 9), this.rectOf(this.garage, 9, 5), this.rectOf(this.police, 3, 8), this.homeR);
    this.sites = sites(this);
    for (const q of this.sites) this.res.push(this.rectOf(q.f, q.d, q.front));
  }
  /** True when a mapped building's rectangle touches this one. */
  private onReal(R: Rect) {
    const seen = new Set<number>(),
      e = 1.5;
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++)
        for (const i of this.raw.get(
          this.k32(R.x + (R.ax * (R.hw + e) * a) / 2 - (R.az * (R.hd + e) * b) / 2, R.z + (R.az * (R.hw + e) * a) / 2 + (R.ax * (R.hd + e) * b) / 2),
        ) ?? []) {
          if (seen.has(i)) continue;
          seen.add(i);
          if (overlap((this.rawR[i] ??= this.rectOfPoly(this.m.buildings[i].p)), R, 0.25)) return true;
        }
    return false;
  }
  private rawR: Rect[] = [];
  private realHits = (x: number, z: number) => {
    for (const i of this.raw.get(this.k32(x, z)) ?? []) if (inPoly(x, z, this.m.buildings[i].p)) return i;
    return -1;
  };
  shops: Unit[] = [];
  /** stalls in the roofed markets, see street/sarai_plan.ts */ stalls: Unit[] = [];
  /** Keeps yards and fences off the ground before a wall. */
  keep(f: Frame, back: number, front: number) {
    this.res.push(this.rectOf(f, back, front));
  }
  private raw = new Map<number, number[]>();
  private rows() {
    this.m.buildings.forEach((b, i) => {
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (let k = 0; k < b.p.length; k += 2) {
        x0 = Math.min(x0, b.p[k]);
        x1 = Math.max(x1, b.p[k]);
        z0 = Math.min(z0, b.p[k + 1]);
        z1 = Math.max(z1, b.p[k + 1]);
      }
      for (let a = Math.floor((x0 + 4096) / 32); a <= Math.floor((x1 + 4096) / 32); a++)
        for (let c = Math.floor((z0 + 4096) / 32); c <= Math.floor((z1 + 4096) / 32); c++) {
          const k = a * 1024 + c;
          const q = this.raw.get(k);
          q ? q.push(i) : this.raw.set(k, [i]);
        }
    });
    const end = this.bz[this.bz.length - 1].s - 14;
    const r = this.tr;
    // back 1: a second line of shops behind each side; back 2: a line behind that, facing the yards. Only where nothing real stands.
    for (const [side, back] of [
      [1, 0],
      [-1, 0],
      [1, 1],
      [-1, 1],
      [1, 2],
    ]) {
      let s = side > 0 ? 19 : 24;
      while (s < end) {
        const br = rng((s * 0.731 + side * 0.17 + back * 0.39 + 5) % 1);
        const n = 3 + ((br() * 4) | 0);
        const ws = Array.from({ length: n }, () => 3.5 + br() * 1.1);
        const len = ws.reduce((a, b) => a + b, 0);
        const mid = this.at(s + len / 2);
        const ds: number[] = [],
          dep: number[] = [],
          hh: number[] = [];
        for (let q = 0; q <= len; q += 3) {
          const a = this.at(s + q);
          let d0 = 99,
            d1 = 0;
          for (let d = 3; d < 32; d += 0.6) {
            const i = this.realHits(a.x - a.tz * side * d, a.z + a.tx * side * d);
            if (i >= 0) {
              if (d0 > 90) {
                d0 = d;
                hh.push(this.m.buildings[i].h);
              }
              d1 = d;
            } else if (d0 < 90) break;
          }
          if (d0 < 26) {
            ds.push(d0);
            dep.push(d1 - d0);
          }
        }
        const real = ds.length / Math.ceil(len / 3);
        const west = s < 760;
        if (back ? br() < 0.12 || s > 1090 : !west && (real < 0.35 ? br() < 0.75 : br() < 0.08)) {
          s += 9;
          continue;
        }
        const med = (a: number[], f: number) => (a.length ? [...a].sort((p, q) => p - q)[a.length >> 1] : f);
        const D =
          back === 2
            ? 36.6 + (br() - 0.5) * 0.5
            : back
              ? (side < 0 ? 28.5 : 24.4) + (br() - 0.5) * 0.6
              : side > 0
                ? 7.4
                : Math.max(10.6, Math.min(12.4, med(ds, 11.4))) + (br() - 0.5) * 0.5;
        const d = back === 2 ? 4.4 : back ? 6 + br() * 1.5 : Math.max(6, Math.min(10.5, med(dep, 7)));
        const near = s < 330 && !back,
          low = side < 0 && s < 75;
        const v2 = br(),
          tall = hh.some((h) => h > 5),
          luck = !low && v2 < (tall ? 0.75 : near ? 0.2 : 0.1),
          two = !low && v2 < 0.8;
        const style = two ? 1 + ((br() * 5) | 0) : (br() * 7) | 0,
          tint = br(),
          accent = br(),
          h1 = 3.25 + br() * 0.3;
        let q = s,
          b0 = s;
        let prevU: Unit | null = null,
          placed = 0;
        for (let u = 0; u < n; u++) {
          const f = back === 2 ? this.frame(q, q + ws[u], -side, -D) : this.frame(q, q + ws[u], side, D);
          q += ws[u];
          const R = this.rectOf(f, d, 0),
            Rf = this.rectOf(f, d, 2.2);
          let bad =
            this.res.some((c) => overlap(c, Rf, -0.05)) ||
            (!!back && (this.onReal(R) || this.rowRects.some((c, i) => !(prevU && i === this.rowRects.length - 1) && overlap(c, { ...Rf, hw: Rf.hw - 0.12 }))));
          for (let a = 0; a <= 4 && !bad; a++)
            for (let b = 0; b <= 4; b++) {
              const [x, z] = Town.pt(f, (f.w * a) / 4, 2 - ((d + 2) * b) / 4);
              if (this.edge(x, z, this.segs, (i) => this.bzIds.has(i)).d < 0.7 || (back && this.field(x, z) > 0.4) || this.river(x, z) < 1) {
                bad = true;
                break;
              }
            }
          if (bad) {
            if (prevU) prevU.last = true;
            prevU = null;
            continue;
          }
          if (!u || hash(s + u, 3) < 0.45) b0 = s + u; /* one, two or three bays are one building with its own height, stuff and colour */
          const two2 = two && hash(b0, 5) < 0.72 && !low1(f),
            un = this.bay(f, d, prevU, u === n - 1, {
              h1,
              two: two2,
              luck,
              up: hash(b0, 7) * (two2 ? 0.75 : 0.5),
              style: b0 === s ? style : two2 ? 1 + ((hash(b0, 11) * 5) | 0) : (hash(b0, 11) * 7) | 0,
              tint: b0 === s ? tint : hash(b0, 13),
              accent: b0 === s ? accent : hash(b0, 17),
              face: back ? undefined : low ? 1 : hash(b0, 19) < 0.68 ? 2 : hash(b0, 19) < 0.76 && !two2 ? 1 : undefined,
              near,
              shut: near ? 0.1 : 0.24,
            });
          const [cx, cz] = Town.pt(f, f.w / 2, -d / 2);
          if (prevU && un.first) prevU.last = true;
          prevU = un;
          placed++;
          this.rowRects.push(R);
          void cx;
          void cz;
          if (back) {
            if (r() < 0.55) {
              const [px, pz] = Town.pt(f, f.w * (0.3 + r() * 0.4), 2.9);
              if (this.edge(px, pz).d > 0.8 && !this.res.some((c) => overlap(c, { x: px, z: pz, ax: 1, az: 0, hw: 0.9, hd: 0.9 })))
                this.add(
                  pick(r, ['cart', 'mat', 'crates', 'sacks', 'bicycle', 'mat', 'barrels', 'zarang']),
                  px,
                  pz,
                  Math.atan2(-f.az, f.ax) + (r() - 0.5) * 0.4,
                  r(),
                );
            }
          } else if (near ? r() < 0.75 : r() < 0.55) this.pavement(f, D, side, r, un.gy);
        }
        this.out.stats.units = (this.out.stats.units ?? 0) + placed;
        void mid;
        s = q + (br() < 0.16 ? 2.2 : 0.02);
      }
    }
  }
  private tr = rng(0.4242);
  private recent: string[] = [];
  /** Sets one shop bay on the ground and gives it a trade, a sign and colliders. */
  bay(
    f: Frame,
    d: number,
    prev: Unit | null,
    last: boolean,
    o: {
      h1: number;
      two: boolean;
      style: number;
      tint: number;
      accent: number;
      near: boolean;
      shut: number;
      trades?: string[];
      /** higher top */ up?: number;
      /** see Unit */ face?: number;
      /** draws an upper sign from the same row of numbers */ luck?: boolean;
    },
  ) {
    const r = this.tr,
      trades = o.trades ?? TRADES;
    let gy = -1e9,
      lo = 1e9,
      inn = -1e9;
    for (let a = 0; a <= 4; a++)
      for (let b = -2; b <= 4; b++) {
        const [x, z] = Town.pt(f, (f.w * a) / 4, -(d * b) / 4),
          y = this.height(x, z);
        lo = Math.min(lo, y);
        if (b <= 0) gy = Math.max(gy, y);
        else if (b <= 2) inn = Math.max(inn, y);
      }
    const fy = Math.max(gy + 0.2, Math.min(inn + 0.06, gy + 0.55));
    let trade = pick(r, trades);
    for (let g = 0; g < 12 && this.recent.includes(trade); g++) trade = pick(r, trades);
    this.recent.push(trade);
    if (this.recent.length > 9) this.recent.shift();
    const un: Unit = {
      ...f,
      d,
      fy,
      gy,
      lo: Math.min(lo, this.foot([0, 0, f.w, 0, f.w, -d, 0, -d].flatMap((_, i, a) => (i % 2 ? [] : Town.pt(f, a[i], a[i + 1]))))) - 0.7,
      h1: o.h1,
      top: fy + o.h1 + (o.two ? 3.1 : 0) + 0.45 + (o.up ?? 0),
      two: o.two,
      trade,
      style: o.style,
      tint: o.tint,
      accent: o.accent,
      sign: TRADES.indexOf(trade) * SIGN_V + ((r() * SIGN_V) | 0),
      open: r() > o.shut,
      awn: (r() * 5) | 0,
      s: r(),
      first: !prev || Math.abs(prev.fy - fy) > 0.12 || Math.abs(prev.d - d) > 0.3,
      last,
      near: o.near,
      upSign: (o.luck ?? o.two) && r() < 0.4 ? ((r() * TRADES.length) | 0) * SIGN_V : -1,
      face: o.face,
    };
    if (!o.two) un.upSign = -1;
    const [cx, cz] = Town.pt(f, f.w / 2, -d / 2); // by day eight in ten are open and no two shut ones stand together; the light open front stands in for a third of them
    const before = this.shops[this.shops.length - 1],
      beside = before && Math.hypot(before.x - un.x, before.z - un.z) < 9 && before.ax * un.ax + before.az * un.az > 0.9,
      q = (un.s * 97.3) % 1;
    if (!un.open) {
      if ((beside && !before.open) || q < 0.45) {
        un.open = true;
        un.lite = trade !== 'flour';
      }
    } else if (q < 0.32 && trade !== 'flour') un.lite = true;
    this.shops.push(un);
    this.cellAt(cx, cz).units.push(un);
    this.unitCol(un);
    return un;
  }
  /** Small shops along both sides of the lanes that leave the main street, thinning out with distance from it. */
  private laneRows() {
    let n = 0;
    const LT = [
      'tailor',
      'moto',
      'tyres',
      'hardware',
      'stoves',
      'flour',
      'barber',
      'grocer',
      'tea',
      'kebab',
      'shoes',
      'cloth',
      'greens',
      'driedfruit',
      'books',
      'solar',
    ];
    const lines: { p: [number, number][]; w: number }[] = this.m.j.roads
      .filter((_, i) => !this.bzIds.has(i))
      .map((r) => {
        const p: [number, number][] = [];
        for (let k = 0; k < r.p.length; k += 3) p.push([r.p[k], r.p[k + 2]]);
        return { p, w: r.w };
      });
    for (const [li, { p, w }] of lines.entries()) {
      const S = [0];
      for (let k = 1; k < p.length; k++) S.push(S[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
      const L = S[S.length - 1];
      if (L < 12 || !p.some(([x, z]) => x > -80 && x < 1010 && z > -350 && z < -150)) continue;
      const at = (s: number) => {
        let k = 1;
        while (k < p.length - 1 && S[k] < s) k++;
        const t = (s - S[k - 1]) / (S[k] - S[k - 1] || 1);
        return [p[k - 1][0] + (p[k][0] - p[k - 1][0]) * t, p[k - 1][1] + (p[k][1] - p[k - 1][1]) * t];
      };
      for (const side of [1, -1]) {
        let s = 2;
        const br = rng((li * 0.137 + side * 0.21 + 3) % 1);
        while (s < L - 3) {
          const m = this.at(this.sAt(at(s)[0])),
            off = Math.hypot(at(s)[0] - m.x, at(s)[1] - m.z),
            N = 3 + ((br() * 4) | 0);
          if (at(s)[0] < -80 || at(s)[0] > 1010 || br() < Math.min(1, 0.06 + Math.max(0, off - 48) / 48)) {
            s += 8;
            continue;
          }
          const o = {
              h1: 2.95 + br() * 0.25,
              two: false,
              style: br() < 0.45 ? (br() < 0.5 ? 0 : 4) : (br() * 7) | 0,
              tint: br(),
              accent: br(),
              near: false,
              shut: 0.36,
              trades: LT,
            },
            d = 4.2 + br() * 1.2,
            D = w / 2 + 2.95;
          let prev: Unit | null = null;
          for (let u = 0; u < N && s < L - 3; u++) {
            const bw = 3 + br() * 0.7,
              A = at(s),
              B = at(Math.min(L, s + bw));
            s += bw;
            const l = Math.hypot(B[0] - A[0], B[1] - A[1]);
            if (l < 2.6) {
              prev = null;
              continue;
            }
            const tx = (B[0] - A[0]) / l,
              tz = (B[1] - A[1]) / l,
              a: [number, number] = [A[0] - tz * side * D, A[1] + tx * side * D],
              b: [number, number] = [B[0] - tz * side * D, B[1] + tx * side * D],
              [q, e] = side > 0 ? [b, a] : [a, b];
            const f = { x: q[0], z: q[1], ax: (e[0] - q[0]) / l, az: (e[1] - q[1]) / l, w: l };
            const mr = this.at(this.sAt(f.x)),
              near = Math.hypot(f.x - mr.x, f.z - mr.z) < 19;
            if (near || !this.clear(f, d, 2.1, 0.65, !!prev)) {
              if (prev) prev.last = true;
              prev = null;
              continue;
            }
            const un = this.bay(f, d, prev, u === N - 1, o);
            if (prev && un.first) prev.last = true;
            prev = un;
            this.rowRects.push(this.rectOf(f, d, 0));
            n++;
          }
          if (prev) prev.last = true;
          s += br() < 0.3 ? 2 + br() * 3 : 0.05;
        }
      }
    }
    this.out.stats.units += n;
    this.out.stats.lane = n;
  }
  /** Covered market: two lines of small bays facing each other under one roof. */
  private market() {
    const s = this.sites.find((q) => q.t === 'market');
    if (!s) return;
    const { f, d } = s,
      n = Math.floor((f.w - 2) / 3.1),
      bw = (f.w - 2) / n,
      bd = 3.6;
    let k = 0;
    const MT = ['cloth', 'shoes', 'tailor', 'carpet', 'jewel', 'mobile', 'books', 'driedfruit', 'grocer', 'pharmacy', 'photo', 'barber', 'greens'];
    for (const back of [0, 1]) {
      let prev: Unit | null = null;
      for (let i = 0; i < n; i++) {
        if (i === n >> 1) {
          if (prev) prev.last = true;
          prev = null;
          continue;
        }
        /* side entrance */ const x0 = 1 + i * bw,
          a = back ? Town.pt(f, x0, -d + bd) : Town.pt(f, x0 + bw, -bd),
          q: Frame = back ? { x: a[0], z: a[1], ax: f.ax, az: f.az, w: bw } : { x: a[0], z: a[1], ax: -f.ax, az: -f.az, w: bw };
        prev = this.bay(q, bd - 0.1, prev, i === n - 1, {
          h1: 2.8,
          two: false,
          style: 1,
          tint: 0.3,
          accent: ((i * 7 + back * 3) % 10) / 10,
          near: false,
          shut: 0.14,
          trades: MT,
        });
        this.rowRects.push(this.rectOf(q, bd));
        prev.awn = 9;
        prev.first = true;
        k++;
      }
    }
    this.out.stats.units += k;
    this.out.stats.market = k;
  }
  /** Lets fn draw from its own row of numbers, so that what comes later in the town stays as it was. */
  private apart(fn: () => void) {
    const { tr, recent } = this;
    this.tr = rng(0.5171);
    this.recent = [];
    fn();
    this.tr = tr;
    this.recent = recent;
  }
  /** Room for a bay in place of whatever house the map has there: off roads, river and reserved ground, and nearly level. */
  fits(f: Frame, d: number, front: number) {
    const R = this.rectOf(f, d, front);
    if (this.res.some((c) => overlap(c, R, -0.05)) || this.rowRects.some((c) => overlap(c, { ...R, hw: R.hw - 0.12 }))) return false;
    let lo = 1e9,
      hi = -1e9;
    for (let a = 0; a <= 4; a++)
      for (let b = 0; b <= 4; b++) {
        const [x, z] = Town.pt(f, (f.w * a) / 4, front - ((d + front) * b) / 4);
        if (this.edge(x, z).d < 0.3 || this.river(x, z) < 1.5) return false;
        const y = this.height(x, z);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
    return hi - lo < 2.2;
  }
  taken(f: Frame, d: number) {
    this.rowRects.push(this.rectOf(f, d, 0));
  }
  /** True when a bay fits: no road, river, field, real building, site or other shop, and nearly level ground. */
  private clear(f: Frame, d: number, front: number, road: number, beside = false) {
    const R = this.rectOf(f, d, front);
    if (this.res.some((c) => overlap(c, R, -0.05))) return false;
    const S = this.rectOf(f, d, front - 0.3);
    S.hw -= 0.12;
    if (this.rowRects.some((c, i) => !(beside && i === this.rowRects.length - 1) && overlap(c, S)) || this.onReal(this.rectOf(f, d, 1))) return false;
    let lo = 1e9,
      hi = -1e9;
    for (let a = 0; a <= 4; a++)
      for (let b = 0; b <= 4; b++) {
        const [x, z] = Town.pt(f, (f.w * a) / 4, front - ((d + front) * b) / 4);
        if (this.edge(x, z).d < road || this.river(x, z) < 3.5 || this.field(x, z) > 0.4 || this.realHits(x, z) >= 0) return false;
        const y = this.height(x, z);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
    return hi - lo < 1.3;
  }
  /** Carts, parked bikes, barrels between the walkway and the road. */
  private pavement(f: { x: number; z: number; ax: number; az: number; w: number }, D: number, side: number, r: Rnd, _g: number) {
    const room = D - 4.7 - 2.3;
    if (room < 0.5) return;
    const yaw = Math.atan2(-f.az, f.ax);
    const z = 2.4 + room * (side < 0 ? 0.3 + r() * 0.35 : 0.5),
      x = f.w * (0.25 + r() * 0.5);
    const [px, pz] = Town.pt(f, x, z);
    const wide = side < 0;
    const t = wide
      ? pick(r, ['cart', 'cart', 'zarang', 'bicycle', 'motorbike', 'barrels', 'cart', 'crates', 'motorbike', 'cylinders', 'stall', 'mat', 'mat', 'mat'])
      : pick(r, ['bicycle', 'barrel', 'sacks', 'crates', 'mat', 'mat']);
    if (!wide && room < 0.4) return;
    if (this.edge(px, pz).d < 1 && wide) return;
    const c = this.add(t, px, pz, yaw + (t === 'cart' || t === 'stall' ? (r() - 0.5) * 0.5 : (r() - 0.5) * 1 + (t === 'zarang' ? 0.3 : 0)), r());
    if (c.t === 'cart' || c.t === 'stall') this.box(px, c.y + 0.6, pz, 0.9, 0.6, 0.55, c.yaw);
    if (c.t === 'zarang') this.box(px, c.y + 0.75, pz, 0.65, 0.75, 1.5, c.yaw);
    if (t === 'barrels') this.box(px, c.y + 0.45, pz, 0.6, 0.45, 0.35, c.yaw);
  }
  private unitCol(u: Unit) {
    const w = u.w;
    this.fbox(u, 0, u.lo, -u.d, w, u.fy, 2.05);
    {
      const [sx, sz] = Town.pt(u, w * 0.5, 2.3);
      if (u.fy - this.height(sx, sz) > 0.32) this.fbox(u, w * 0.3, u.lo, 2.05, w * 0.75, u.fy - 0.17, 2.4);
    }
    if (u.face === 2) for (const x of u.last ? [0, w] : [0]) this.fbox(u, x - PIER, u.fy, INN, x + PIER, u.fy + 2.2, OUT);
  }
  /** A shop with a building or another shop across the free end of its front gets a closed shutter: nobody is invited to a door that cannot be reached. */
  private shutBarred() {
    const B = this.out.boxes;
    for (const u of this.shops) {
      if (!u.open) continue;
      const near: number[][] = [];
      for (let i = 0; i < B.length; i += 7) {
        if (Math.abs(B[i] - u.x) > 50 || Math.abs(B[i + 2] - u.z) > 50 || B[i + 1] - B[i + 4] > u.fy + 1.6 || B[i + 1] + B[i + 4] < u.fy + 0.42) continue;
        near.push([B[i], B[i + 2], Math.cos(B[i + 6]), -Math.sin(B[i + 6]), B[i + 3], B[i + 5]]);
      }
      for (const q of this.shops)
        if (q !== u && Math.abs(q.x - u.x) < 30 && Math.abs(q.z - u.z) < 30 && q.fy < u.fy + 1.6 && q.top > u.fy + 0.42) {
          const [x, z] = Town.pt(q, q.w / 2, -q.d / 2);
          near.push([x, z, q.ax, q.az, q.w / 2, q.d / 2]);
        }
      let way = false;
      for (let a = u.w - 0.86; a < u.w - 0.45 && !way; a += 0.08) {
        way = true;
        for (let o = 0.4; o < 2.05 && way; o += 0.2) {
          const [x, z] = Town.pt(u, a, o);
          for (const [bx, bz, ax, az, hw, hd] of near) {
            const dx = x - bx,
              dz = z - bz;
            if (Math.hypot(Math.max(0, Math.abs(dx * ax + dz * az) - hw), Math.max(0, Math.abs(dz * ax - dx * az) - hd)) < 0.32) {
              way = false;
              break;
            }
          }
        }
      }
      if (!way) u.open = false;
    }
  }
  /** Walls and walkable floor of the shops. Called after run(), because the trades still open some bays and make others deeper. */
  bays() {
    for (const u of this.shops) {
      this.bayWalls(u);
      covers(this.out.covers, u);
    }
    this.tidy();
  }
  /** Last look over the finished town: a house right before a row of shops or in a gateway is taken away, a heap before a house door too, and a door against a wall is left out. Nothing is moved or drawn from the seeds here, so everything else stays where it was. */
  private tidy() {
    const O = this.out,
      B = O.boxes,
      gone = new Set<House>(),
      dead = new Set<number>(),
      hulls = new Set<number>(),
      next = new Map<House, [number, number]>();
    this.houses.forEach((H, i) => next.set(H, this.houses[i + 1]?.col ?? this.colEnd));
    const at = (x: number, z: number) => {
        const i = this.houseAt(x, z);
        return i < 0 ? null : this.houses[i];
      },
      keep = (H: House) => !!(H.sign || H.gate || H.n || H.walk !== undefined || H.k === 'home' || H.k === 'mosque' || H.k === 'school');
    for (const u of this.shops) {
      const hit = [0.15, 0.5, 0.85]
        .map((a) => {
          for (let z = 0.1; z < 3.4; z += 0.2) {
            const H = at(...Town.pt(u, u.w * a, z));
            if (H) return H;
          }
          return null;
        })
        .filter((H) => H && !H.yard && !keep(H));
      if (hit.length > 1) gone.add(hit[0]!);
    }
    const cells = [...O.cells.values()],
      gates: Frame[] = [];
    for (const c of cells)
      for (const m of c.misc)
        if (m.t === 'pl_gate') {
          const f = { x: m.x, z: m.z, ax: Math.cos(m.yaw), az: -Math.sin(m.yaw) };
          for (let a = 0.5; a < m.a!; a += 1)
            for (let z = -7; z <= 7; z += 1) {
              const H = at(...Town.pt(f, a, z));
              if (H && !keep(H)) {
                gone.add(H);
                gates.push({ ...f, w: m.a! });
              }
            }
        }
    const yards = this.yards.filter((q) => gone.has(q.H));
    for (const q of yards) {
      for (const H of this.houses) if (H.shed && overlap(q.R, { x: H.cx, z: H.cz, ax: 1, az: 0, hw: 0.1, hd: 0.1 })) gone.add(H);
      for (let i = q.b[0]; i < q.b[1]; i += 7) dead.add(i);
    }
    const inYard = (x: number, z: number) => yards.some((q) => overlap(q.R, { x, z, ax: 1, az: 0, hw: 0.7, hd: 0.7 })),
      byHouse = (x: number, z: number) => {
        for (const H of gone)
          if (Math.abs(H.cx - x) < 30 && Math.abs(H.cz - z) < 30)
            for (const [a, b] of [
              [0, 0],
              [1.1, 0],
              [-1.1, 0],
              [0, 1.1],
              [0, -1.1],
            ])
              if (inPoly(x + a, z + b, H.p)) return true;
        return false;
      };
    const atShop = (x: number, z: number) =>
      this.shops.some((u) => {
        const dx = x - u.x,
          dz = z - u.z,
          a = dx * u.ax + dz * u.az,
          b = dz * u.ax - dx * u.az;
        return a > -0.2 && a < u.w + 0.2 && b > -0.3 && b < 1.9;
      });
    const drop = new Set<Misc>();
    for (const c of cells)
      for (const m of c.misc) if (!m.t.startsWith('pl_') && m.t !== 's_drain' && (inYard(m.x, m.z) || (byHouse(m.x, m.z) && !atShop(m.x, m.z)))) drop.add(m);
    for (const H of gone) {
      const e = next.get(H)!;
      for (let i = H.col![0]; i < e[0]; i += 7) dead.add(i);
      for (let i = H.col![1]; i < e[1]; i++) hulls.add(i);
    }
    // the yard wall that had stopped at such a house now runs on to the gate
    for (const f of new Map(gates.map((q) => [q.x, q])).values())
      for (const s of [-1, 1]) {
        let best = 12,
          W: Wall | null = null;
        for (const c of cells)
          for (const q of c.walls)
            if (q.k !== 6 && q.s === 0.4)
              for (const [x, z] of [
                [q.x0, q.z0],
                [q.x1, q.z1],
              ]) {
                const dx = x - f.x,
                  dz = z - f.z,
                  a = dx * f.ax + dz * f.az,
                  d = s < 0 ? -a : a - f.w;
                if (Math.abs(dz * f.ax - dx * f.az) < 0.5 && d > -0.3 && d < best) {
                  best = d;
                  W = q;
                }
              }
        if (W && best > 0.6) {
          const [x0, z0] = Town.pt(f, s < 0 ? -0.2 : f.w + 0.2, 0),
            [x1, z1] = Town.pt(f, s < 0 ? -best : f.w + best, 0);
          this.wall(x0, z0, x1, z1, W.h, W.t, W.k, W.s);
        }
      }
    // doors: what stands in the 1.5 m before them
    const grid = new Map<number, number[]>();
    for (let i = 0; i < B.length; i += 7) {
      if (dead.has(i)) continue;
      const e = Math.hypot(B[i + 3], B[i + 5]) + 0.5;
      for (let a = Math.floor((B[i] - e) / 8); a <= Math.floor((B[i] + e) / 8); a++)
        for (let b = Math.floor((B[i + 2] - e) / 8); b <= Math.floor((B[i + 2] + e) / 8); b++) {
          const k = a * 8192 + b,
            l = grid.get(k);
          l ? l.push(i) : grid.set(k, [i]);
        }
    }
    const things = new Map<number, Misc[]>();
    for (const c of cells)
      for (const m of c.misc)
        if (!drop.has(m) && HEAPS.has(m.t)) {
          const k = Math.floor(m.x / 8) * 8192 + Math.floor(m.z / 8),
            l = things.get(k);
          l ? l.push(m) : things.set(k, [m]);
        }
    for (const H of this.houses) {
      if (H.door === undefined || gone.has(H) || H.k === 'home' || isTall(H)) continue;
      const n = H.p.length / 2,
        i0 = H.fe,
        i1 = (i0 + 1) % n,
        l = Math.hypot(H.p[i1 * 2] - H.p[i0 * 2], H.p[i1 * 2 + 1] - H.p[i0 * 2 + 1]),
        f = { x: H.p[i0 * 2], z: H.p[i0 * 2 + 1], ax: (H.p[i1 * 2] - H.p[i0 * 2]) / l, az: (H.p[i1 * 2 + 1] - H.p[i0 * 2 + 1]) / l },
        [c, sill] = H.door,
        own = H.col![0],
        end = next.get(H)![0];
      const [mx, mz] = Town.pt(f, c, 0.8);
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (const m of things.get((Math.floor(mx / 8) + a) * 8192 + Math.floor(mz / 8) + b) ?? []) {
            const dx = m.x - f.x,
              dz = m.z - f.z,
              u = dx * f.ax + dz * f.az,
              v = dz * f.ax - dx * f.az;
            if (Math.abs(u - c) < 1.5 && v > -0.3 && v < 2) drop.add(m);
          }
      let shut = 0;
      for (const o of [0.6, 1]) {
        const [x, z] = Town.pt(f, c, o);
        const w = at(x, z);
        let hit = !!w && w !== H && !gone.has(w);
        if (!hit)
          for (const i of grid.get(Math.floor(x / 8) * 8192 + Math.floor(z / 8)) ?? []) {
            if ((i >= own && i < end) || B[i + 1] + B[i + 4] < sill + 0.6 || B[i + 1] - B[i + 4] > sill + 1.7) continue;
            const cs = Math.cos(B[i + 6]),
              sn = -Math.sin(B[i + 6]),
              dx = x - B[i],
              dz = z - B[i + 2];
            if (Math.abs(dx * cs + dz * sn) < B[i + 3] + 0.12 && Math.abs(dz * cs - dx * sn) < B[i + 5] + 0.12) {
              const prop =
                B[i + 3] < 1.6 &&
                B[i + 5] < 1.6 &&
                [...(things.get(Math.floor(B[i] / 8) * 8192 + Math.floor(B[i + 2] / 8)) ?? [])].some(
                  (m) => drop.has(m) && Math.hypot(m.x - B[i], m.z - B[i + 2]) < 1.2,
                );
              if (!prop) {
                hit = true;
                break;
              }
            }
          }
        if (hit) shut++;
      }
      if (shut) {
        H.nodoor = true;
        for (let k = 0; k < H.steps!; k++) dead.add(own + k * 7);
      }
    }
    // the solid part of each heap goes with it
    for (const m of drop)
      for (const i of grid.get(Math.floor(m.x / 8) * 8192 + Math.floor(m.z / 8)) ?? [])
        if (
          B[i + 3] < 1.7 &&
          B[i + 5] < 1.7 &&
          B[i + 4] < 1.3 &&
          Math.hypot(B[i] - m.x, B[i + 2] - m.z) < 0.6 &&
          (i < this.houses[0].col![0] || i >= this.colEnd[0])
        )
          dead.add(i);
    for (const c of cells) {
      if (c.houses.some((H) => gone.has(H))) c.houses = c.houses.filter((H) => !gone.has(H));
      if (c.misc.some((m) => drop.has(m))) c.misc = c.misc.filter((m) => !drop.has(m));
      if (yards.length) {
        c.walls = c.walls.filter(
          (w) => !yards.some((q) => w.s === q.s && overlap(q.R, { x: (w.x0 + w.x1) / 2, z: (w.z0 + w.z1) / 2, ax: 1, az: 0, hw: 0.6, hd: 0.6 })),
        );
        c.gates = c.gates.filter((g) => !inYard(g.x, g.z));
      }
    }
    O.boxes = B.filter((_, i) => !dead.has(i - (i % 7)));
    O.hulls = O.hulls.filter((_, i) => !hulls.has(i));
    O.wires = O.wires.filter((_, i, a) => {
      const k = i - (i % 7);
      return !byHouse(a[k], a[k + 2]) && !byHouse(a[k + 3], a[k + 5]);
    });
    O.night = O.night.filter((_, i, a) => {
      const k = i - (i % 4);
      for (const H of gone) if (a[k] === H.cx + H.fx * 4 && a[k + 2] === H.cz + H.fz * 4) return false;
      return true;
    });
    Object.assign(O.stats, { cleared: gone.size, doorless: this.houses.filter((H) => H.nodoor).length, unheaped: drop.size });
  }
  /** The posts of the yard gates and the beam or arch over them carry whoever climbs up there. After bays(), when it is clear which gates stay. */
  gateways() {
    for (const c of this.out.cells.values())
      for (const G of c.gates) {
        const { h, arch, rise, top } = gateSize(G),
          side = arch ? 0.5 : 0.42,
          beam = G.y + h + rise;
        for (const x of [-side, G.w]) this.fbox(G, x, G.y - 0.7, -0.3, x + side, arch ? beam : G.y + h + 0.3, 0.3);
        this.fbox(G, -side, beam, -0.32, G.w + side, G.y + top, 0.32);
      }
  }
  /** The concrete slope up to the raised platform of a fuel station (w wide, z from -9 to 3): in front, or at the side when a house leaves no room for a car there. As gentle as fits, down to the ground over its whole width. Gives a corner, the way along the edge and the way out (all as seen from f), width, length and fall. */
  apron(f: { x: number; z: number; ax: number; az: number }, w: number, y: number) {
    const sides = [
      [0, 3, 1, 0, 0, 1, w],
      [0, -7, 0, 1, -1, 0, 10],
      [w, 3, 0, -1, 1, 0, 10],
    ].map(([x, z, ex, ez, nx, nz, W]) => {
      const at = (a: number, b: number) => Town.pt(f, x + ex * a + nx * b, z + ez * a + nz * b);
      let l = 9,
        p = 0.25;
      fit: for (const q of [0.1, 0.13, 0.16, 0.19, 0.22, 0.25])
        for (let k = 1; k <= 9; k += 0.5) {
          let ok = true;
          for (let i = 0; i <= 8 && ok; i++) ok = this.height(...at((W * i) / 8, k)) + 0.02 >= y - q * k;
          if (ok) {
            l = k;
            p = q;
            break fit;
          }
        }
      let free = true;
      for (let i = 0; i <= 10 && free; i++)
        for (let b = 0.5; b < l + 5; b += 0.5)
          if (this.houseAt(...at((W * i) / 10, b)) >= 0) {
            free = false;
            break;
          }
      return { x, z, ex, ez, nx, nz, w: W, l, p, free };
    });
    return sides.find((q) => q.free) ?? sides[0];
  }
  private bayWalls(u: Unit) {
    const w = u.w,
      t = 0.16;
    if (u.open && !u.lite) {
      const di = Math.min(u.d - 0.4, 4);
      this.fbox(u, 0, u.fy, -di, t, u.fy + u.h1, 0);
      this.fbox(u, w - t, u.fy, -di, w, u.fy + u.h1, 0);
      if (u.back) backSolids(this, u);
      else this.fbox(u, 0, u.fy, -u.d, w, u.top - 0.3, -di);
      this.fbox(u, 0, u.fy + u.h1 - 0.6, -di, w, u.top - 0.3, 0);
    } else this.fbox(u, 0, u.fy, -u.d, w, u.top - 0.3, 0);
    if (!u.of) this.fbox(u, 0, u.top - 0.4, front(u) - 0.24, w, u.top + 0.07, front(u) + 0.07);
    /* the arched walk before it has a roof or a terrace */ if (u.face === 2) this.fbox(u, 0, u.fy + u.h1, 0, w, front(u) ? u.top - 0.3 : u.fy + u.h1 + HEAD - 0.03, OUT);
    const [x, z] = Town.pt(u, w / 2, (2.05 - (u.open && !u.lite ? 4 : 0)) / 2);
    this.floor(x, z, u.ax, u.az, w / 2, (2.05 + (u.open && !u.lite ? 4 : 0)) / 2, u.fy);
  }
  // ---- real footprints ----
  private rectOfPoly(p: number[]): Rect {
    let best = 1e18,
      R!: Rect;
    const n = p.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      let ax = p[j * 2] - p[i * 2],
        az = p[j * 2 + 1] - p[i * 2 + 1];
      const l = Math.hypot(ax, az);
      if (l < 0.8) continue;
      ax /= l;
      az /= l;
      let u0 = 1e9,
        u1 = -1e9,
        v0 = 1e9,
        v1 = -1e9;
      for (let k = 0; k < n; k++) {
        const u = p[k * 2] * ax + p[k * 2 + 1] * az,
          v = -p[k * 2] * az + p[k * 2 + 1] * ax;
        u0 = Math.min(u0, u);
        u1 = Math.max(u1, u);
        v0 = Math.min(v0, v);
        v1 = Math.max(v1, v);
      }
      const A = (u1 - u0) * (v1 - v0);
      if (A < best) {
        best = A;
        const u = (u0 + u1) / 2,
          v = (v0 + v1) / 2;
        R = { x: u * ax - v * az, z: u * az + v * ax, ax, az, hw: (u1 - u0) / 2, hd: (v1 - v0) / 2 };
      }
    }
    return R;
  }
  private hr: Rect[] = [];
  /** A block with streets on several sides can't move off them: it loses the strips that lie on them instead. */
  private offRoads(p: number[]) {
    const R = this.rectOfPoly(p),
      seen = new Set<string>(),
      ways: Rect[] = [];
    for (const [x, z] of [...fill(p), ...p.flatMap((v, i) => (i & 1 ? [] : [[v, p[i + 1]]]))]) {
      const a = this.segs.get(this.k32(x, z)) ?? [];
      for (let i = 0; i < a.length; i += 6) {
        const [x0, z0, x1, z1, w] = a.slice(i, i + 5),
          l = Math.hypot(x1 - x0, z1 - z0),
          k = `${x0},${z0},${x1},${z1}`;
        if (l < 0.01 || seen.has(k)) continue;
        seen.add(k);
        const Q = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, ax: (x1 - x0) / l, az: (z1 - z0) / l, hw: l / 2, hd: w + 0.5 };
        if (overlap(Q, R)) ways.push(Q);
      }
    }
    const q = ways.length < 60 ? cutBack(p, ways, []) : null;
    return q && area(q) > 0.4 * area(p) ? q : null;
  }
  private fitHouses() {
    let moved = 0,
      gone = 0;
    const rowG = new Map<number, Rect[]>();
    for (const R of [...this.rowRects, ...this.res])
      for (let i = -1; i <= 1; i++)
        for (let k = -1; k <= 1; k++) {
          const q = this.k32(R.x + i * 32, R.z + k * 32);
          const a = rowG.get(q);
          a ? a.push(R) : rowG.set(q, [R]);
        }
    this.m.buildings.forEach((b, id) => {
      let p = b.p.slice(),
        n = p.length / 2,
        A = 0;
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n;
        A += p[i * 2] * p[k * 2 + 1] - p[k * 2] * p[i * 2 + 1];
      }
      if (Math.abs(A) < 8) {
        gone++;
        return;
      }
      if (A > 0) {
        const q: number[] = [];
        for (let i = n - 1; i >= 0; i--) q.push(p[i * 2], p[i * 2 + 1]);
        p = q;
      }
      const smp = (f: (x: number, z: number) => void) => {
        for (let i = 0; i < n; i++) {
          const k = (i + 1) % n,
            l = Math.hypot(p[k * 2] - p[i * 2], p[k * 2 + 1] - p[i * 2 + 1]),
            m = Math.max(1, Math.ceil(l / 2.5));
          for (let t = 0; t < m; t++) f(p[i * 2] + ((p[k * 2] - p[i * 2]) * t) / m, p[i * 2 + 1] + ((p[k * 2 + 1] - p[i * 2 + 1]) * t) / m);
        }
      };
      let tot = 0,
        bad = 0;
      for (let it = 0; it < 6; it++) {
        bad = 0;
        let ox = 0,
          oz = 0;
        let cx = 0,
          cz = 0;
        for (let i = 0; i < n; i++) {
          cx += p[i * 2] / n;
          cz += p[i * 2 + 1] / n;
        }
        smp((x, z) => {
          const e = this.edge(x, z),
            need = 0.75 - e.d;
          if (need > bad) {
            bad = need;
            const s = (cx - x) * e.ox + (cz - z) * e.oz < 0 && e.d < 0 ? -1 : 1;
            ox = e.ox * s;
            oz = e.oz * s;
            if (s < 0) bad = need;
          }
        });
        if (bad < 0.05) break;
        const st = Math.min(4, bad + 0.05);
        tot += st;
        for (let i = 0; i < n; i++) {
          p[i * 2] += ox * st;
          p[i * 2 + 1] += oz * st;
        }
      }
      // off the river bank: 3.2 m clear, or left out when that would put it on a road or another house
      let bank = 0;
      for (let it = 0; it < 5; it++) {
        let nd = 0,
          ox = 0,
          oz = 0;
        smp((x, z) => {
          const e = this.edge(x, z, this.rv),
            k = 3.2 - e.d;
          if (k > nd) {
            nd = k;
            ox = e.ox;
            oz = e.oz;
          }
        });
        if (nd < 0.05) break;
        const st = Math.min(4, nd + 0.05);
        bank += st;
        for (let i = 0; i < n; i++) {
          p[i * 2] += ox * st;
          p[i * 2 + 1] += oz * st;
        }
      }
      if (bank) {
        let hit = bank > 9;
        smp((x, z) => {
          if (this.river(x, z) < 2.8 || this.edge(x, z).d < 0.6) hit = true;
        });
        const Q = this.rectOfPoly(p);
        if (!hit)
          for (const o of this.hr)
            if (Math.abs(o.x - Q.x) < 60 && Math.abs(o.z - Q.z) < 60 && overlap(o, { ...Q, hw: Q.hw - 0.5, hd: Q.hd - 0.5 })) {
              hit = true;
              break;
            }
        if (hit) {
          gone++;
          return;
        }
        tot += 0.01;
      }
      if (tot > 0) moved++;
      if (bad > 0.3 || tot > 10) {
        const q = this.m.tile && here?.id !== 'bamyan' && b.k !== 'mud' ? this.offRoads(b.p) : null;
        if (!q) {
          gone++;
          return;
        }
        p = [];
        for (let i = 0; i < q.length; i += 2) A > 0 ? p.unshift(q[i], q[i + 1]) : p.push(q[i], q[i + 1]);
        n = p.length / 2;
        const f = fill(p);
        if (f.filter(([x, z]) => this.houseAt(x, z) >= 0).length > f.length * 0.06) {
          gone++;
          return;
        }
      }
      let R = this.rectOfPoly(p);
      if ((rowG.get(this.k32(R.x, R.z)) ?? []).some((q) => overlap(q, { ...R, hw: R.hw - 0.3, hd: R.hd - 0.3 })) || this.res.some((g) => overlap(g, R))) {
        // cut back to what the shop rows and hand-built places leave free
        const q = cutBack(
          p,
          this.rowRects.filter((g) => overlap(g, R, 0.3)),
          this.res.filter((g) => overlap(g, R, 0.3)),
        );
        if (!q) {
          gone++;
          return;
        }
        p = q;
        n = p.length / 2;
        R = this.rectOfPoly(p);
        A = 0;
        for (let i = 0; i < n; i++) {
          const k = (i + 1) % n;
          A += p[i * 2] * p[k * 2 + 1] - p[k * 2] * p[i * 2 + 1];
        }
        /* walls may touch a neighbour, floors may not overlap */ const f = fill(p);
        if (f.filter(([x, z]) => this.houseAt(x, z) >= 0).length > f.length * 0.06) {
          gone++;
          return;
        }
      }
      if (false as boolean) {
        gone++;
        return;
      }
      let wet = false;
      smp((x, z) => {
        if (this.river(x, z) < 0.4) wet = true;
      });
      if (wet) {
        gone++;
        return;
      }
      let lo = 1e9,
        hi = -1e9,
        sum = 0,
        c = 0;
      smp((x, z) => {
        const y = this.height(x, z);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
        sum += y;
        c++;
      });
      const wx = R.x + this.ox,
        wz = R.z + this.oz,
        far = !(wz > -340 && wz < -190 && wx > -100 && wx < 1150),
        v = (b.s * 57.31) % 1,
        q0 = Math.abs(A) / 2;
      let bk = b.k,
        bh = b.h;
      if (!b.t) {
        if (bk === 'modern' && far && b.s < 0.3) bk = 'mud';
        if (bk === 'mud' && bh > 5 && v > 0.5) bh = 3.2 + v * 0.5;
        if (bk === 'mud' && !b.n && far && v < 0.045 && q0 > 25 && q0 < 260) bk = 'ruined';
      }
      /* 1 in 22 broken or half built */ const qala = !b.t && bk === 'mud' && !b.n && far && q0 > 120 && q0 < 560 && n < 9 && (b.s * 91.7) % 1 < 0.16;
      if (qala) bh = 5.3 + v * 1.2;
      if (!b.t && bk === 'mud' && !qala && bh <= 5) bh = 2.75 + ((b.s * 173.1) % 1) * 1.05; // nine in ten are one storey, about 94 in 100 of mud brick
      const H: House = {
        p,
        k: bk,
        h: bh,
        y: Math.max(sum / c, hi - 1.9) + 0.12,
        lo: Math.min(lo, this.foot(p)) - 0.7,
        hi,
        s: b.s,
        id,
        cx: R.x,
        cz: R.z,
        fx: 0,
        fz: 1,
        fe: 0,
        yard: false,
        n: b.n,
        blind: 0,
        qala,
        raw: bk === 'ruined' && v < 0.013,
        t: b.t,
        floors: b.f,
        open: b.open,
        roof: b.r,
        dome: (!!b.dome && bk === 'mud') || undefined,
        pale: here?.pale?.some((o) => inPoly(R.x + this.ox, R.z + this.oz, o)) || undefined,
        glass: here?.glazed?.find((o) => Math.hypot(R.x + this.ox - o.x, R.z + this.oz - o.z) < 3)?.tint,
      };
      const i = this.houses.push(H) - 1;
      this.hr.push(R);
      this.put(this.hg, R, i);
    });
    this.houses.forEach((H, i) => this.front(H, i));
    for (const H of this.houses) this.cellAt(H.cx, H.cz).houses.push(H);
    Object.assign(this.out.stats, { houses: this.houses.length, moved, gone });
  }
  private put(g: Map<number, number[]>, R: Rect, i: number) {
    const e = Math.hypot(R.hw, R.hd);
    for (let a = Math.floor((R.x - e + 4096) / 32); a <= Math.floor((R.x + e + 4096) / 32); a++)
      for (let b = Math.floor((R.z - e + 4096) / 32); b <= Math.floor((R.z + e + 4096) / 32); b++) {
        const q = a * 1024 + b,
          l = g.get(q);
        l ? l.push(i) : g.set(q, [i]);
      }
  }
  /** Lowest ground along the outline of a building, a little outside it. */
  foot(p: number[]) {
    let lo = 1e9;
    const n = p.length;
    for (let i = 0; i < n; i += 2) {
      const x = p[i],
        z = p[i + 1],
        dx = p[(i + 2) % n] - x,
        dz = p[(i + 3) % n] - z,
        l = Math.hypot(dx, dz),
        c = Math.max(1, Math.ceil(l / 0.8));
      for (let k = 0; k < c; k++)
        for (const s of [-0.4, 0, 0.4]) lo = Math.min(lo, this.height(x + (dx * k) / c - (dz / (l || 1)) * s, z + (dz * k) / c + (dx / (l || 1)) * s));
    }
    return lo;
  }
  houseAt(x: number, z: number) {
    for (const i of this.hg.get(this.k32(x, z)) ?? []) if (inPoly(x, z, this.houses[i].p)) return i;
    return -1;
  }
  /** Main side of a house: long, sunny, unobstructed; shops look at the street. */
  private front(H: House, self: number) {
    const p = H.p,
      n = p.length / 2;
    let best = -1e9;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n,
        dx = p[k * 2] - p[i * 2],
        dz = p[k * 2 + 1] - p[i * 2 + 1],
        l = Math.hypot(dx, dz);
      if (l < 2.2) continue;
      const nx = -dz / l,
        nz = dx / l,
        mx = (p[i * 2] + p[k * 2]) / 2,
        mz = (p[i * 2 + 1] + p[k * 2 + 1]) / 2;
      const hit =
        [1.6, 4].some((d) => {
          const q = this.houseAt(mx + nx * d, mz + nz * d);
          return q >= 0 && q !== self;
        }) ||
        [0.25, 0.5, 0.75].some((t) =>
          this.nearRow({ x: p[i * 2] + dx * t + nx * 0.7, z: p[i * 2 + 1] + dz * t + nz * 0.7, ax: 1, az: 0, hw: 0.3, hd: 0.3 }, 0),
        );
      if (hit && i < 30) H.blind |= 1 << i;
      const road = this.edge(mx + nx * 6, mz + nz * 6).d < 2;
      const street = H.k !== 'mud';
      const g = Math.abs(this.height(mx + nx, mz + nz) - H.y);
      let sc = Math.min(l, 14) + nz * (street ? 2 : 6) + (road ? (street ? 14 : 1) : 0) - (hit ? 30 : 0) - g * 5;
      /* on a hillside the front looks down it, the way in lies a floor lower (yards/slope.ts) */ if (onSlope(H) && H.y - this.height(mx + nx, mz + nz) > 1.9) sc += g * 5 + 8;
      sc += Math.sin(H.s * 90 + i) * 1.5;
      if (sc > best) {
        best = sc;
        H.fx = nx;
        H.fz = nz;
        H.fe = i;
      }
    }
  }
  private free(R: Rect, self: number, pad: number) {
    if (this.res.some((q) => overlap(q, R, pad)) || (this.rowRects.length && this.nearRow(R, pad))) return false;
    const e = Math.hypot(R.hw, R.hd),
      seen = new Set<number>();
    for (let a = Math.floor((R.x - e + 4096) / 32); a <= Math.floor((R.x + e + 4096) / 32); a++)
      for (let b = Math.floor((R.z - e + 4096) / 32); b <= Math.floor((R.z + e + 4096) / 32); b++) {
        const q = a * 1024 + b;
        for (const i of this.hg.get(q) ?? [])
          if (i !== self && !seen.has(i)) {
            seen.add(i);
            if (overlap(this.hr[i], R, pad)) return false;
          }
        for (const i of this.cg.get(q) ?? []) if (overlap(this.rects[i], R, -0.3)) return false;
      }
    return true;
  }
  private nearRow(R: Rect, pad: number) {
    return R.z > -360 && R.z < -80 && R.x > -80 && R.x < 1330 && this.rowRects.some((q) => Math.abs(q.x - R.x) < 60 && overlap(q, R, pad));
  }
  // ---- courtyards ----
  /** Picks the houses one can walk into: whole rectangles of a good size with an open front, spread over town and villages. */
  /** A second floor on mud houses in the villages, two to four on the newer ones, in shares counted on videos of 2025 and 2026. Named houses, those one can enter and those round the hero's home stay as they are. */
  private storeys() {
    if (here.id !== 'bamyan') return;
    for (const H of this.houses) {
      if (H.n || H.sign || H.gate || H.walk !== undefined || H.t || H.shops || H.shed || H.qala || H.dome || H.raw) continue;
      const x = H.cx + this.ox,
        z = H.cz + this.oz,
        q = (H.s * 211.7) % 1,
        v = (H.s * 389.3) % 1;
      if (Math.hypot(x + 642, z + 569.5) < 70) continue;
      const E = extent(H),
        w = E.u1 - E.u0,
        d = E.v1 - E.v0,
        a = w * d;
      if (Math.min(w, d) < 4) continue;
      if (H.k === 'mud' && a > 45 && x > -1300 && x < 500 && z > 1180 && (H.s * 97.3) % 1 < 0.6) H.k = 'modern';
      /* the new town is of concrete and brick, the map calls most of it only a house */ if (H.k === 'mud') {
        if (H.h <= 5 && a > 32 && a < 260 && q < 0.17) H.h = 5.15 + v * 0.8;
        continue;
      }
      if (H.k !== 'modern' || H.p.length > 16) continue;
      const big = Math.min(w, d) > 8 && a > 110;
      if (big && q < (z > 700 ? 0.24 : 0.1)) H.h = q < 0.03 ? 12.8 : 9.6;
      else if (H.h < 4.3 && a > 60 && q < 0.62) H.h = 6.3 + v * 0.5;
      if (z > 700 && big && v < 0.09) {
        H.k = 'construction';
        H.h = v < 0.05 ? 9.6 : 6.4;
      }
    }
  }
  private walkIns() {
    const got: House[] = [],
      count = [0, 0, 0, 0];
    const fit = (w0: number, w1: number, d0: number, d1: number) =>
        this.houses
          .filter((H) => {
            if (H.walk !== undefined || H.k !== 'mud' || H.sign || H.gate || H.qala || H.raw || H.p.length !== 8 || H.h > 5) return false;
            const p = H.p,
              e = (i: number) => {
                const a = (i % 4) * 2,
                  b = ((i + 1) % 4) * 2;
                return [p[b] - p[a], p[b + 1] - p[a + 1]];
              },
              f = e(H.fe),
              g = e(H.fe + 1),
              w = Math.hypot(f[0], f[1]),
              d = Math.hypot(g[0], g[1]);
            if (w < w0 || w > w1 || d < d0 || d > d1 || Math.abs(f[0] * g[0] + f[1] * g[1]) / w / d > 0.035) return false;
            if (Math.hypot(H.cx - this.homeR.x, H.cz - this.homeR.z) < 90) return false;
            const at = (v: number): [number, number] => [H.cx + H.fx * (d / 2 + v), H.cz + H.fz * (d / 2 + v)];
            for (const v of [1.2, 3, 5]) {
              const [x, z] = at(v);
              if (this.houseAt(x, z) >= 0 || this.river(x, z) < 3) return false;
            }
            /* the floor is lifted to the uphill corner below */ const y = Math.max(H.y, H.hi + 0.06),
              s = y - this.height(...at(1.1));
            if (s < -0.3 || s > 1.1 || Math.abs(y - this.height(...at(4.2))) > 1.3) return false;
            const [x, z] = at(9);
            return this.edge(x, z).d < 45 && Math.abs(H.cx) < 1900 && Math.abs(H.cz) < 1900;
          })
          .sort((a, b) => ((a.s * 97.3) % 1) - ((b.s * 97.3) % 1)),
      L = fit(8.2, 15, 5.3, 9.5);
    for (const gap of [520, 380, 250])
      for (const H of L) {
        if (got.length >= 12) break;
        if (got.some((q) => Math.hypot(q.cx - H.cx, q.cz - H.cz) < gap)) continue;
        const p = H.p,
          a = H.fe * 2,
          b = ((H.fe + 1) % 4) * 2,
          c = ((H.fe + 2) % 4) * 2,
          w = Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1]),
          d = Math.hypot(p[c] - p[b], p[c + 1] - p[b + 1]);
        const can = [w > 9.4 && d < 7, w > 9.8 && d > 6, d > 6.9, true],
          k = [0, 1, 2, 3].filter((q) => can[q]).sort((x, y) => count[x] - count[y])[0];
        H.walk = k;
        H.y = Math.max(H.y, H.hi + 0.06);
        H.h = Math.max(H.h, 3);
        count[k]++;
        got.push(H);
      }
    // more of them where the player comes by most, round the bazaar: small one-room houses (5), a few well-off ones (6), and the usual kinds
    const sides = (H: House) => {
        const p = H.p,
          a = H.fe * 2,
          b = ((H.fe + 1) % 4) * 2,
          c = ((H.fe + 2) % 4) * 2;
        return [Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1]), Math.hypot(p[c] - p[b], p[c + 1] - p[b + 1])];
      },
      close = (H: House) => Math.hypot((H.cx - 380) * 0.6, H.cz + 250);
    const more = (l: House[], n: number, plan: (w: number, d: number) => number) => {
      for (const [gap, far] of [
        [230, 420],
        [150, 620],
        [110, 900],
      ])
        for (const H of l) {
          if (n < 1) return;
          if (H.walk !== undefined || close(H) > far || got.some((q) => Math.hypot(q.cx - H.cx, q.cz - H.cz) < gap)) continue;
          const k = plan(...(sides(H) as [number, number]));
          if (k < 0) continue;
          H.walk = k;
          H.y = Math.max(H.y, H.hi + 0.06);
          H.h = Math.max(H.h, 3);
          got.push(H);
          n--;
        }
    };
    more(fit(8.2, 15, 5.3, 9.5), 2, (w, d) => (w > 10.4 && d > 6 ? 6 : -1));
    more(fit(5.4, 8.2, 4.5, 7.4), 4, () => 5);
    more(fit(8.2, 15, 5.3, 9.5), 3, (w, d) => {
      const can = [w > 9.4 && d < 7, w > 9.8 && d > 6, d > 6.9, true],
        k = [0, 1, 2, 3].filter((q) => can[q]).sort((x, y) => count[x] - count[y])[0];
      count[k]++;
      return k;
    });
    this.out.stats.walk = got.length;
  }
  private compounds() {
    let n = 0;
    const court = (H: House, i: number, r: Rnd): boolean => {
        const ax = H.fz,
          az = -H.fx; // axis so that outward = front
        let u0 = 1e9,
          u1 = -1e9,
          v1 = -1e9,
          v0 = 1e9;
        for (let k = 0; k < H.p.length; k += 2) {
          const u = (H.p[k] - H.cx) * ax + (H.p[k + 1] - H.cz) * az,
            v = -(H.p[k] - H.cx) * az + (H.p[k + 1] - H.cz) * ax;
          u0 = Math.min(u0, u);
          u1 = Math.max(u1, u);
          v0 = Math.min(v0, v);
          v1 = Math.max(v1, v);
        }
        const at = (u: number, v: number): [number, number] => [H.cx + u * ax - v * az, H.cz + u * az + v * ax];
        let sl = r() < 0.4 ? 0 : 1 + r() * 5,
          sr = r() < 0.4 ? 0 : 1 + r() * 5;
        const f0 = 8 + r() * 8;
        let R: Rect | null = null,
          f = f0;
        for (let t = 0; t < 7; t++) {
          f = f0 * [1, 1, 0.8, 0.8, 0.6, 0.5, 0.42][t];
          if (t === 1 || t === 3) sl = 0;
          if (t === 2 || t === 3) sr = 0;
          if (t > 3) sl = sr = 0;
          if (f < 4.5) break;
          const cu = (u0 - sl + u1 + sr) / 2,
            [x, z] = at(cu, v1 + f / 2 + 0.15);
          const q: Rect = { x, z, ax, az, hw: (u1 - u0 + sl + sr) / 2, hd: f / 2 };
          if (this.tended?.(x + this.ox, z + this.oz) || !this.free(q, i, 0.7) || this.fronts.some((c) => overlap(c, q))) continue;
          const c4 = [at(u0 - sl, v1 - 0.3), at(u0 - sl, v1 + f), at(u1 + sr, v1 + f), at(u1 + sr, v1 - 0.3)];
          if (c4.some((c, k) => k < 3 && this.paved(c[0], c[1], c4[k + 1][0], c4[k + 1][1])) || this.bare(c4, H)) continue;
          let ok = true,
            lo = 1e9,
            hi = -1e9;
          /* in Kabul close enough that no lane slips through a long yard */ const na = here?.commerce ? Math.max(4, Math.ceil(q.hw / 1.5)) : 4,
            nb = here?.commerce ? Math.max(2, Math.ceil(q.hd / 1.5)) : 2;
          for (let a = -na; a <= na && ok; a++)
            for (let b = -nb; b <= nb; b++) {
              const px = x + (ax * q.hw * a) / na - (az * q.hd * b) / nb,
                pz = z + (az * q.hw * a) / na + (ax * q.hd * b) / nb;
              if (this.edge(px, pz).d < 0.9 || this.river(px, pz) < 3.4 || onWay(px + this.ox, pz + this.oz, 3)) {
                ok = false;
                break;
              }
              const y = this.height(px, pz);
              lo = Math.min(lo, y);
              hi = Math.max(hi, y);
            }
          if (ok) for (const u of [u0 - sl, u1 + sr]) for (let v = v0; v < v1; v += 1.5) if (this.river(...at(u, v)) < 3) ok = false;
          if (ok && hi - lo < 4.5) {
            R = q;
            break;
          }
        }
        if (!R) return false;
        this.who = H;
        const id = this.rects.push(R) - 1;
        this.put(this.cg, R, id);
        H.yard = true;
        n++;
        const b0 = this.out.boxes.length;
        const [a0, a1] = [u0 - sl, u1 + sr],
          back = (u: number) => {
            let v = v1 - 0.3;
            for (let t = 0; t < 14; t++) {
              const [x, z] = at(u, v);
              if (inPoly(x, z, H.p)) return v;
              v -= 0.6;
            }
            return v1 - 0.3;
          };
        const steel = villa(H) || !!here?.commerce || this.grand(R.x, R.z),
          wh = (steel ? (poor(H) ? 2.1 : 2.5) : 1.9) + r() * 0.7,
          mk = r(),
          kind0 = steel ? (poor(H) ? 8 : 7) : H.k === 'modern' ? (mk < 0.5 ? 3 : 2) : mk < 0.08 ? 1 : mk < 0.42 ? 5 : mk < 0.74 ? 6 : mk < 0.84 ? 3 : 0,
          wt = (steel ? 0.24 : kind0 < 2 || kind0 > 4 ? 0.5 : 0.36) + r() * 0.16;
        const F = v1 + f;
        const bl = back(u0 + 0.4),
          brr = back(u1 - 0.4);
        const path: [number, number][] = [
          [u0 + 0.3, bl],
          ...(sl ? ([[a0, bl]] as [number, number][]) : []),
          [a0, F],
          [a1, F],
          ...(sr ? ([[a1, brr]] as [number, number][]) : []),
          [u1 - 0.3, brr],
        ];
        // the gate goes in the wall nearest a road
        let gi = -1,
          gd = 1e9,
          gp: [number, number] | null = null;
        for (let k = 0; k < path.length - 1; k++) {
          const l = Math.hypot(path[k + 1][0] - path[k][0], path[k + 1][1] - path[k][1]);
          if (l < 5) continue;
          const [x, z] = at((path[k][0] + path[k + 1][0]) / 2, (path[k][1] + path[k + 1][1]) / 2);
          let d = 30;
          for (const o of [3, 7, 12, 18]) {
            const nx = (x - R.x) / (Math.hypot(x - R.x, z - R.z) || 1),
              nz = (z - R.z) / (Math.hypot(x - R.x, z - R.z) || 1);
            const e = this.edge(x + nx * o, z + nz * o).d;
            if (e < 3) {
              d = o;
              break;
            }
          }
          if (d + (path[k][1] === F && path[k + 1][1] === F ? -0.5 : 0) < gd) {
            gd = d;
            gi = k;
          }
        }
        for (let k = 0; k < path.length - 1; k++) {
          const [x0, z0] = at(...path[k]),
            [x1, z1] = at(...path[k + 1]);
          const l = Math.hypot(x1 - x0, z1 - z0);
          if (l < 0.4) continue;
          const dx = (x1 - x0) / l,
            dz = (z1 - z0) / l;
          const seg = (a: number, b: number) => {
            if (b - a > 0.3) this.wall(x0 + dx * a, z0 + dz * a, x0 + dx * b, z0 + dz * b, wh, wt, kind, H.s);
          };
          const kind = kind0;
          if (k !== gi) {
            seg(0, l);
            continue;
          }
          const gw = steel && !(poor(H) && H.s < 0.55) ? 3.3 : r() < 0.7 || H.walk !== undefined ? 2.9 : 1.5,
            c = l * (0.3 + r() * 0.4),
            g0 = Math.max(0.6, c - gw / 2),
            g1 = Math.min(l - 0.6, g0 + gw);
          seg(0, g0);
          seg(g1, l);
          const mx = x0 + (dx * (g0 + g1)) / 2,
            mz = z0 + (dz * (g0 + g1)) / 2;
          gp = [(mx - R.x) * ax + (mz - R.z) * az, -(mx - R.x) * az + (mz - R.z) * ax];
          let gx = dx,
            gz = dz;
          if ((mx - R.x) * -gz + (mz - R.z) * gx < 0) {
            gx = -gx;
            gz = -gz;
          }
          this.cellAt(mx, mz).gates.push({
            x: mx - (gx * (g1 - g0)) / 2,
            z: mz - (gz * (g1 - g0)) / 2,
            ax: gx,
            az: gz,
            w: g1 - g0,
            h: Math.max(2.2, wh),
            s: H.walk === undefined ? r() : -0.3 - r() * 0.6,
            y: this.height(mx, mz),
            steel: steel || undefined,
          });
          if (H.walk === undefined) this.box(mx, this.height(mx, mz) + 1, mz, (g1 - g0) / 2, 1.2, 0.08, Math.atan2(-gz, gx));
        }
        // yard life
        furnish(this, H, R, gp, wh);
        this.yards.push({ R, ax, az, s: H.s, b: [b0, this.out.boxes.length], H });
        this.who = null;
        return true;
      },
      fit = (H: House) => !(H.open || H.gate || H.sign || H.shed || (H.k !== 'mud' && !(H.k === 'modern' && (H.t ? villa(H) : H.s > 0.45))));
    const late: number[] = [],
      L = this.houses.length;
    for (let i = 0; i < L; i++) {
      const H = this.houses[i];
      if (!fit(H)) continue;
      const r = rng(H.s * 0.77 + 0.1);
      if (r() > (H.k === 'mud' ? 0.8 : villa(H) ? 0.92 : 0.6) || !court(H, i, r)) late.push(i);
    }
    // outside the bazaar hardly a plot is open: L and U shaped houses close their own court, the others try the back and the sides
    for (const i of late) {
      const H = this.houses[i],
        r = rng(H.s * 0.61 + 0.23);
      if (H.yard || H.walk !== undefined || H.qala || H.raw || r() > 0.92 || (H.cx > -140 && H.cx < 1360 && H.cz > -430 && H.cz < -60)) continue;
      if (this.closeCourt(H, r)) {
        n++;
        continue;
      }
      const m = H.p.length / 2,
        was = [H.fe, H.fx, H.fz],
        [fx, fz] = [H.fx, H.fz];
      for (const [dx, dz] of [
        [fx, fz],
        [-fx, -fz],
        [fz, -fx],
        [-fz, fx],
      ]) {
        let b = -1,
          bl = 3;
        for (let k = 0; k < m; k++) {
          const q = (k + 1) % m,
            x = H.p[q * 2] - H.p[k * 2],
            z = H.p[q * 2 + 1] - H.p[k * 2 + 1],
            l = Math.hypot(x, z);
          if (k < 30 && H.blind & (1 << k)) continue;
          if ((-z / l) * dx + (x / l) * dz > 0.94 && l > bl) {
            bl = l;
            b = k;
          }
        }
        if (b < 0) continue;
        const q = (b + 1) % m,
          x = H.p[q * 2] - H.p[b * 2],
          z = H.p[q * 2 + 1] - H.p[b * 2 + 1];
        H.fe = b;
        H.fx = -z / bl;
        H.fz = x / bl;
        if (court(H, i, r)) break;
        [H.fe, H.fx, H.fz] = was;
      }
    }
    this.out.stats.compounds = n;
    const c = (f: (H: House) => boolean) => this.houses.filter(f).length;
    Object.assign(this.out.stats, { mud: c((H) => H.k === 'mud' || H.k === 'ruined'), ruined: c((H) => H.k === 'ruined'), low: c((H) => H.h <= 5) });
  }
  /** The open side of an L or U shaped house gets a wall and a gate, along the rectangle round the whole house. */
  private closeCourt(H: House, r: Rnd): boolean {
    const E = extent(H),
      p = H.p,
      m = p.length / 2;
    let A = 0;
    for (let k = 0; k < m; k++) {
      const q = (k + 1) % m;
      A += p[k * 2] * p[q * 2 + 1] - p[q * 2] * p[k * 2 + 1];
    }
    const W = E.u1 - E.u0,
      D = E.v1 - E.v0;
    if (m < 6 || W * D - Math.abs(A) / 2 < 34) return false;
    const C: [number, number][] = [
        [E.u0, E.v0],
        [E.u1, E.v0],
        [E.u1, E.v1],
        [E.u0, E.v1],
      ],
      cu = (E.u0 + E.u1) / 2,
      cv = (E.v0 + E.v1) / 2,
      runs: { a: [number, number]; b: [number, number]; l: number; d: number }[] = [],
      /* a second house of the family can close part of the court */ other = (x: number, z: number) => {
        const h = this.houseAt(x, z);
        return h >= 0 && this.houses[h] !== H;
      };
    for (let k = 0; k < 4; k++) {
      const [a, b] = [C[k], C[(k + 1) % 4]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        at = (t: number): [number, number] => {
          const u = a[0] + (b[0] - a[0]) * t,
            v = a[1] + (b[1] - a[1]) * t;
          return [u + Math.sign(cu - u) * 0.3 * +(a[0] === b[0]), v + Math.sign(cv - v) * 0.3 * +(a[1] === b[1])];
        },
        N = Math.max(4, Math.round(l / 0.5));
      let from = -1;
      for (let i = 0; i <= N + 1; i++) {
        const open = i <= N && !inPoly(...E.at(...at(i / N)), p) && !other(...E.at(...at(i / N)));
        if (open && from < 0) from = i;
        if (!open && from >= 0) {
          const e = i - 1,
            q = ((e - from) / N) * l;
          if (q > 0.8) {
            const s = at(Math.max(0, (from - 0.8) / N)),
              t = at(Math.min(1, (e + 0.8) / N)),
              [mx, mz] = E.at((s[0] + t[0]) / 2, (s[1] + t[1]) / 2),
              ox = mx - H.cx,
              oz = mz - H.cz,
              o = Math.hypot(ox, oz) || 1;
            let d = 30;
            for (const w of [2, 4, 7, 12, 18])
              if (this.edge(mx + (ox / o) * w, mz + (oz / o) * w).d < 2) {
                d = w;
                break;
              }
            runs.push({ a: E.at(...s), b: E.at(...t), l: Math.hypot(t[0] - s[0], t[1] - s[1]), d });
          }
          from = -1;
        }
      }
    }
    if (!runs.length) return false;
    for (const q of runs)
      for (let i = 0; i <= 8; i++) {
        const x = q.a[0] + ((q.b[0] - q.a[0]) * i) / 8,
          z = q.a[1] + ((q.b[1] - q.a[1]) * i) / 8;
        if (this.edge(x, z).d < 0.7 || this.river(x, z) < 3 || onWay(x, z, 3)) return false;
      }
    if (runs.some((q) => this.paved(q.a[0], q.a[1], q.b[0], q.b[1]) || this.bare([q.a, q.b], H))) return false;
    const mid = E.at(cu, cv),
      R: Rect = { x: mid[0], z: mid[1], ax: E.ax, az: E.az, hw: W / 2, hd: D / 2 },
      G = runs.filter((q) => q.l > 2.8).sort((a, b) => a.d - b.d)[0];
    if (!G || this.fronts.some((c) => overlap(c, R))) return false;
    this.who = H;
    const b0 = this.out.boxes.length,
      steel = villa(H) || !!here?.commerce || this.grand(R.x, R.z),
      wh = (steel ? (poor(H) ? 2.1 : 2.5) : 1.9) + r() * 0.7,
      mk = r(),
      kind = steel ? (poor(H) ? 8 : 7) : H.k === 'modern' ? 3 : mk < 0.1 ? 1 : mk < 0.5 ? 5 : mk < 0.85 ? 6 : 0,
      wt = (steel ? 0.24 : 0.42) + r() * 0.16;
    let gp: [number, number] | null = null;
    for (const q of runs) {
      const dx = (q.b[0] - q.a[0]) / q.l,
        dz = (q.b[1] - q.a[1]) / q.l,
        seg = (s: number, t: number) => {
          if (t - s > 0.3) this.wall(q.a[0] + dx * s, q.a[1] + dz * s, q.a[0] + dx * t, q.a[1] + dz * t, wh, wt, kind, H.s);
        };
      if (q !== G) {
        seg(0, q.l);
        continue;
      }
      const gw = Math.min(2.9, q.l - 1.2),
        g0 = (q.l - gw) * (0.3 + r() * 0.4),
        mx = q.a[0] + dx * (g0 + gw / 2),
        mz = q.a[1] + dz * (g0 + gw / 2);
      seg(0, g0);
      seg(g0 + gw, q.l);
      let gx = dx,
        gz = dz;
      if ((mx - R.x) * -gz + (mz - R.z) * gx < 0) {
        gx = -gx;
        gz = -gz;
      }
      gp = [(mx - R.x) * E.ax + (mz - R.z) * E.az, -(mx - R.x) * E.az + (mz - R.z) * E.ax];
      const y = this.height(mx, mz);
      this.cellAt(mx, mz).gates.push({ x: mx - (gx * gw) / 2, z: mz - (gz * gw) / 2, ax: gx, az: gz, w: gw, h: Math.max(2.2, wh), s: r(), y, steel: steel || undefined });
      this.box(mx, y + 1, mz, gw / 2, 1.2, 0.08, Math.atan2(-gz, gx));
    }
    H.yard = true;
    furnish(this, H, R, gp, wh);
    this.yards.push({ R, ax: E.ax, az: E.az, s: H.s, b: [b0, this.out.boxes.length], H });
    this.who = null;
    return true;
  }
  /** Adds an outbuilding inside a yard. */
  addHouse(H: House, R: Rect) {
    this.houses.push(H);
    this.hr.push(R);
    this.put(this.hg, R, this.houses.length - 1);
    this.cellAt(H.cx, H.cz).houses.push(H);
  }
  /** Yard wall with an open gate in front of a tall building; left out where a road, a house or water is in the way. Canopy posts are solid. */
  private forecourts() {
    for (const H of this.houses) {
      if (!isTall(H) || H.shops || H.k === 'construction') continue;
      this.who = H;
      const E = extent(H),
        e = plan(H, this).edges[H.fe],
        d = e?.ops.find((o) => o.t === 'd'),
        c = d ? (d.x0 + d.x1) / 2 : e.l / 2,
        [cx, cz] = Town.pt(e, c, 0),
        u = (cx - H.cx) * E.ax + (cz - H.cz) * E.az;
      if (porch(H, plan(H, this), this)) for (const s of [-1, 1]) this.fbox(e, c + s * 2.3 - 0.17, H.lo, 2.1, c + s * 2.3 + 0.17, H.y + 2.9, 2.44);
      let D = 0;
      for (const q of [11, 9, 7, 5.5]) {
        const w = E.u1 - E.u0,
          n = Math.max(8, Math.ceil(w / 4));
        let ok = true;
        /* the whole yard: a road may run between the wall and the house */ for (let v = q; v > 0 && ok; v -= 2)
          for (let t = 0; t <= n && ok; t++) {
            const [x, z] = E.at(E.u0 + (w * t) / n, E.v1 + v);
            ok = this.edge(x, z).d > 0.6 && (!here?.commerce || this.street(x, z) > 2.4) && (v < q || (this.houseAt(x, z) < 0 && this.river(x, z) > 2));
          }
        ok &&= ![0, 1, 2].some((k) => {
          const c = [E.at(E.u0, E.v1), E.at(E.u0, E.v1 + q), E.at(E.u1, E.v1 + q), E.at(E.u1, E.v1)];
          return this.paved(c[k][0], c[k][1], c[k + 1][0], c[k + 1][1]);
        });
        if (ok) {
          D = q;
          break;
        }
      }
      if (!D) continue;
      const seg = (a: [number, number], b: [number, number]) => {
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.5) this.wall(a[0], a[1], b[0], b[1], 1.7, 0.36, 2, H.s);
        },
        F = E.v1 + D;
      seg(E.at(E.u0, E.v1), E.at(E.u0, F));
      seg(E.at(E.u0, F), E.at(u - 2.2, F));
      seg(E.at(u + 2.2, F), E.at(E.u1, F));
      seg(E.at(E.u1, F), E.at(E.u1, E.v1));
      const g = E.at(u - 2.2, F),
        gm = E.at(u, F);
      this.cellAt(gm[0], gm[1]).gates.push({ x: g[0], z: g[1], ax: E.ax, az: E.az, w: 4.4, h: 2.3, s: -0.4, y: this.height(gm[0], gm[1]) });
    }
    this.who = null;
  }
  /** Enclosure walls drawn on the open map. */
  private mapWalls() {
    for (const w of this.m.walls ?? [])
      for (let k = 0; k < w.p.length - 2; k += 2) {
        const x0 = w.p[k],
          z0 = w.p[k + 1],
          x1 = w.p[k + 2],
          z1 = w.p[k + 3],
          l = Math.hypot(x1 - x0, z1 - z0),
          n = Math.max(1, Math.round(l / 6));
        let a = -1;
        for (let i = 0; i <= n; i++) {
          const t = (i + 0.5) / n,
            x = x0 + (x1 - x0) * t,
            z = z0 + (z1 - z0) * t,
            ok = i < n && Math.abs(x) < 2040 && Math.abs(z) < 2040 && this.edge(x, z).d > 2.2 && this.river(x, z) > 1 && !this.solidAt(x, z, 0.3);
          if (ok && a < 0) a = i;
          else if (!ok && a >= 0 && here?.commerce) {
            /* round the compounds of Kabul: rendered, man-high */ const u = a / n,
              v = i / n;
            this.wall(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, x0 + (x1 - x0) * v, z0 + (z1 - z0) * v, Math.max(w.h, 2.4), 0.26, 7, ((Math.abs(w.p[0]) * 0.37) % 1) * 0.99);
            a = -1;
          } else if (!ok && a >= 0) {
            this.wall(
              x0 + ((x1 - x0) * a) / n,
              z0 + ((z1 - z0) * a) / n,
              x0 + ((x1 - x0) * i) / n,
              z0 + ((z1 - z0) * i) / n,
              w.h,
              0.44,
              w.k === 'fence' ? 3 : 0,
              0.5,
            );
            a = -1;
          }
        }
      }
  }
  /** Ground kept open in front of named buildings. */
  fronts: Rect[] = [];
  /** open door leaves of shops: middle of the box, numbers of the one or two shops (-1: none) */ leaves: number[][] = [];
  yards: { R: Rect; ax: number; az: number; s: number; /** its colliders */ b: [number, number]; H: House }[] = [];
  /** How far a mud wall has fallen here, 0 to 0.8. */
  dip(x: number, z: number, k: number) {
    const H = this.homeR;
    /* the hero keeps the walls of his own yard whole */ if (Math.abs(x - H.x) < H.hw && Math.abs(z - H.z) < H.hd) return 0;
    return k < 2 || k === 5 || k === 6 ? Math.min(0.8, Math.max(0, noise3((x + this.ox) * 0.12, 9, (z + this.oz) * 0.12) - 0.66) * 4.5) : 0;
  }
  wall(x0: number, z0: number, x1: number, z1: number, h: number, t: number, k: number, s: number) {
    /* of mud, or of stones without mortar */ if (k !== 7 && k !== 2 && k !== 3 && h > 1 && this.grand((x0 + x1) / 2, (z0 + z1) / 2)) (k = 7), (h = Math.max(h, 2.2)), (t = 0.26);
    // split so that each piece belongs to one cell and gets its own collider
    const l = Math.hypot(x1 - x0, z1 - z0),
      n = Math.max(1, Math.round(l / 6));
    for (let i = 0; i < n; i++) {
      const a = i / n,
        b = (i + 1) / n,
        w: Wall = { x0: x0 + (x1 - x0) * a, z0: z0 + (z1 - z0) * a, x1: x0 + (x1 - x0) * b, z1: z0 + (z1 - z0) * b, h, t, k, s };
      const mx = (w.x0 + w.x1) / 2,
        mz = (w.z0 + w.z1) / 2;
      this.cellAt(mx, mz).walls.push(w);
      const hh = h * (1 - Math.min(this.dip(w.x0, w.z0, k), this.dip(mx, mz, k), this.dip(w.x1, w.z1, k)));
      const y0 = this.height(w.x0, w.z0),
        y1 = this.height(w.x1, w.z1);
      this.box(
        mx,
        (Math.min(y0, y1) - 0.3 + Math.max(y0, y1) + hh) / 2,
        mz,
        l / n / 2 + 0.05,
        (Math.abs(y1 - y0) + hh + 0.3) / 2,
        t / 2 + 0.04,
        Math.atan2(-(w.z1 - w.z0), w.x1 - w.x0),
      );
    }
  }
  /** kept: also where a place is only kept free, as before a shop. */
  solidAt(x: number, z: number, pad = 0.4, kept = true) {
    for (const [a, b] of [
      [0, 0],
      [pad, 0],
      [-pad, 0],
      [0, pad],
      [0, -pad],
    ])
      if (this.houseAt(x + a, z + b) >= 0) return true;
    const q: Rect = { x, z, ax: 1, az: 0, hw: pad, hd: pad };
    if (this.nearRow(q, 0)) return true;
    if (kept) for (const R of this.res) if (overlap(R, q)) return true;
    for (const i of this.cg.get(this.k32(x, z)) ?? []) if (overlap(this.rects[i], q)) return true;
    return false;
  }
  // ---- poles and wires ----
  private sag(a: number[], b: number[], drop: number) {
    this.out.wires.push(a[0], a[1], a[2], b[0], b[1], b[2], drop);
  }
  private poles() {
    let np = 0;
    this.m.j.roads.forEach((rd, ri) => {
      if (rd.w < 4.5) return;
      const bz = this.bzIds.has(ri),
        main = rd.w >= 7;
      const r = rng(((ri * 0.6180339) % 1) + 0.001);
      if (!main && r() < 0.18) return;
      const side = bz ? -1 : r() < 0.5 ? 1 : -1;
      const off = bz ? 6.3 : rd.w / 2 + 1.1;
      const step = bz ? 27 : main ? 36 : 42;
      let acc = step * 0.4,
        prev: number[][] | null = null,
        pp: Pole | null = null;
      const p = rd.p;
      const flip = bz && p[0] > p[p.length - 3] ? -1 : 1;
      for (let k = 0; k < p.length - 3; k += 3) {
        const dx = p[k + 3] - p[k],
          dz = p[k + 5] - p[k + 2],
          l = Math.hypot(dx, dz) || 1;
        acc += l;
        if (acc < step) continue;
        const x = p[k] - (dz / l) * side * off * flip,
          z = p[k + 2] + (dx / l) * side * off * flip;
        if (Math.abs(x) > 2030 || Math.abs(z) > 2030) {
          prev = null;
          continue;
        }
        let urban = bz;
        if (!urban)
          for (let a = -2; a <= 2 && !urban; a++)
            for (let b = -2; b <= 2; b++)
              if (this.hg.has(this.k32(x + a * 32, z + b * 32))) {
                urban = true;
                break;
              }
        if (!urban) {
          prev = null;
          acc = 0;
          continue;
        }
        if (this.edge(x, z).d < 0.5 || this.wet(x, z, 1.5) || this.solidAt(x, z, 0.25)) continue;
        acc = 0;
        const yaw = Math.atan2(dx / l, dz / l),
          h = (main ? 7.6 : 6.4) + r() * 0.8,
          y = this.height(x, z),
          kind = main && !bz ? 1 : 0;
        const pl: Pole = { x, z, y, h, k: kind, yaw, lamp: bz || (main && r() < 0.35) };
        this.cellAt(x, z).poles.push(pl);
        np++;
        this.box(x, y + h / 2, z, 0.12, h / 2, 0.12);
        const cx = -dz / l,
          cz = dx / l;
        const top = main
          ? [-0.7, -0.25, 0.25, 0.7].map((q) => [x + cx * q, y + h - 0.35, z + cz * q])
          : [
              [x, y + h - 0.15, z],
              [x, y + h - 0.45, z],
            ];
        if (prev && pp && Math.hypot(pp.x - x, pp.z - z) < 78)
          for (let i = 0; i < Math.min(top.length, prev.length); i++) this.sag(prev[i], top[i], 0.5 + r() * 0.5);
        if (pl.lamp) {
          const lx = x - cx * 1.1 * side * flip,
            lz = z - cz * 1.1 * side * flip;
          this.out.street.push(lx, y + h - 1.35, lz);
          this.out.night.push(lx, y + h - 1.35, lz, 1);
        }
        if (bz) {
          const s = this.sAt(x);
          for (let q = 0; q < (s < 330 ? 7 : 3); q++) {
            const near = this.shops.filter((u) => Math.hypot(u.x - x, u.z - z) < 26);
            if (!near.length) break;
            const u = pick(r, near),
              [bx, bz2] = Town.pt(u, u.w * (0.15 + r() * 0.7), 0.03);
            this.sag(top[(r() * 4) | 0], [bx, Math.min(u.top - 0.2, u.fy + u.h1 + 0.12 + hash(u.accent, 3) * 0.1) - 0.05, bz2], 0.3 + r() * 0.9);
            /* ends in the bundle on the wall */ r();
          }
          for (let q = 0; q < 3; q++) if (prev && pp && Math.hypot(pp.x - x, pp.z - z) < 78) this.sag(prev[1], top[(r() * 4) | 0], 0.7 + r() * 1.1);
        } else
          for (let a = 0; a < 2; a++) {
            const c = this.hg.get(this.k32(x + (r() - 0.5) * 40, z + (r() - 0.5) * 40));
            if (c) {
              const H = this.houses[c[(r() * c.length) | 0]];
              if (Math.hypot(H.p[0] - x, H.p[1] - z) < 34) {
                const q = Math.hypot(H.cx - H.p[0], H.cz - H.p[1]) || 1;
                this.sag(top[0], [H.p[0] + ((H.cx - H.p[0]) / q) * 0.12, H.y + H.h - 0.12, H.p[1] + ((H.cz - H.p[1]) / q) * 0.12], 0.6);
              }
            }
          }
        prev = top;
        pp = pl;
      }
    });
    this.out.stats.poles = np;
  }
  /** What waits before the shops got its place before the poles did: it moves along the street until no pole stands in it. */
  private offPoles() {
    const SIZE: Record<string, [number, number]> = { zarang: [0.65, 1.5], cart: [1, 0.65], stall: [1, 0.65] },
      cells = [...this.out.cells.values()],
      poles = cells.flatMap((c) => c.poles),
      all = cells.flatMap((c) => c.misc),
      B = this.out.boxes;
    for (const o of all) {
      const z = SIZE[o.t];
      if (!z) continue;
      const c = Math.cos(o.yaw),
        s = Math.sin(o.yaw),
        hit = (dx: number, dz: number, pad: number) =>
          poles.find((p) => {
            const x = p.x - o.x - dx,
              y = p.z - o.z - dz;
            return Math.abs(x * c - y * s) < z[0] + pad && Math.abs(x * s + y * c) < z[1] + pad;
          }),
        pole = hit(0, 0, 0.15);
      if (!pole) continue;
      const tx = Math.sin(pole.yaw),
        tz = Math.cos(pole.yaw),
        far = [...Array(24)].flatMap((_, i) => [0.2 + i * 0.2, -0.2 - i * 0.2]),
        d = far.find(
          (q) =>
            !hit(tx * q, tz * q, 0.35) &&
            !this.solidAt(o.x + tx * q, o.z + tz * q, 0.6) &&
            !all.some((m) => m !== o && Math.hypot(m.x - o.x - tx * q, m.z - o.z - tz * q) < 1.7),
        );
      if (d === undefined) continue;
      const x = o.x,
        y = o.z,
        old = this.cellAt(x, y);
      o.x += tx * d;
      o.z += tz * d;
      o.y = this.height(o.x, o.z);
      for (let i = 0; i < B.length; i += 7)
        if (Math.abs(B[i] - x) < 1e-6 && Math.abs(B[i + 2] - y) < 1e-6) {
          B[i] = o.x;
          B[i + 2] = o.z;
        }
      const now = this.cellAt(o.x, o.z);
      if (now !== old) {
        old.misc = old.misc.filter((m) => m !== o);
        now.misc.push(o);
      }
    }
  }
  // ---- low walls along fields ----
  /** Bundles along the shop fronts from bay to bay, and a line from every second house to the next one in the lanes. */
  private fronts2() {
    for (const u of this.shops) {
      if (hash(u.s, 23) < 0.2) continue;
      const y = Math.min(u.top - 0.2, u.fy + u.h1 + 0.12 + hash(u.accent, 3) * 0.1),
        a = Town.pt(u, -0.02, 0.07),
        b = Town.pt(u, u.w + 0.02, 0.07);
      for (let k = 0; k < 3; k++)
        if (k < 2 || hash(u.s, 29) < 0.6) this.sag([a[0], y - k * 0.05, a[1]], [b[0], y - k * 0.05, b[1]], 0.05 + hash(u.s, 31 + k) * 0.22);
    }
  }
  private fields() {
    let r = rng(0.913);
    this.m.j.roads.forEach((rd) => {
      if (rd.w < 4 || rd.w > 7.2) return;
      const p = rd.p;
      for (const side of [1, -1])
        for (let k = 0; k < p.length - 6; k += 6) {
          const x0 = p[k],
            z0 = p[k + 2],
            x1 = p[k + 6],
            z1 = p[k + 8];
          const l = Math.hypot(x1 - x0, z1 - z0) || 1,
            nx = (-(z1 - z0) / l) * side,
            nz = ((x1 - x0) / l) * side,
            o = rd.w / 2 + 1.2;
          if (this.m.tile) r = this.spot(x0, z0, side);
          if (noise3((x0 + this.ox) * 0.012, side * 7, (z0 + this.oz) * 0.012) < 0.52 || r() < 0.08) continue;
          const a = [x0 + nx * o, z0 + nz * o],
            b = [x1 + nx * o, z1 + nz * o];
          const mx = (a[0] + b[0]) / 2,
            mz = (a[1] + b[1]) / 2;
          if (this.tended?.(mx + this.ox, mz + this.oz) || this.field(mx + nx * 4, mz + nz * 4) < 0.55 || Math.abs(mx) > 2030 || Math.abs(mz) > 2030) continue;
          let bad = false;
          for (const t of [0, 0.5, 1]) {
            const x = a[0] + (b[0] - a[0]) * t,
              z = a[1] + (b[1] - a[1]) * t;
            if (this.edge(x, z).d < 0.6 || this.river(x, z) < 3 || this.solidAt(x, z, 0.5) || Math.hypot(x + this.ox - 621, z + this.oz - 520) < 32) bad = true;
          }
          if (bad || this.paved(a[0], a[1], b[0], b[1])) continue;
          /* mud, loose field stones or a low bank of earth, each for a stretch of the way */ const wx = x0 + this.ox,
            wz = z0 + this.oz,
            q = noise3(wx * 0.02, side * 7 + 3, wz * 0.02),
            v = noise3(wx * 0.05, 3, wz * 0.05),
            s = r();
          if (here?.commerce) {
            /* in Kabul a straight wall round the lot, or none */ if (q < 0.52 && this.street((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) > 2.4) this.wall(a[0], a[1], b[0], b[1], 1.9 + v * 0.5, 0.26, 8, q * 1.9);
            continue;
          }
          /* rubble has no place beside a main street */ if (q >= 0.52 && this.grand(mx, mz)) continue;
          if (q < 0.52) this.wall(a[0], a[1], b[0], b[1], 1.05 + v * 0.7, 0.5, q < 0.36 ? 6 : q < 0.44 ? 5 : 0, s);
          else if (q < 0.7) this.wall(a[0], a[1], b[0], b[1], 0.4 + v * 0.5, 0.5, 4, s);
          else this.wall(a[0], a[1], b[0], b[1], 0.3 + v * 0.25, 0.95, 0, 0.99);
        }
    });
  }
  /** Every column across the width runs from the deck to its own ground height and leaves along the slope of the road. */
  ramp(bx: number, bz: number, by: number, yaw: number, w: number, len: number, s: number): Ramp {
    const ax = Math.cos(yaw),
      az = -Math.sin(yaw),
      fx = Math.sin(yaw) * s,
      fz = Math.cos(yaw) * s,
      nu = Math.ceil(w / 1.2),
      nv = 22;
    const at = (u: number, d: number): [number, number] => [bx + ax * u + fx * (len / 2 + d), bz + az * u + fz * (len / 2 + d)],
      g = (u: number, d: number) => this.ground(...at(u, d));
    const us = Array.from({ length: nu + 1 }, (_, i) => -w / 2 + (w * i) / nu);
    let over = 0;
    for (const u of us) {
      for (let d = 0; d <= 3; d += 0.5) over = Math.max(over, g(u, d) - by);
    }
    // where the road is higher than the deck, the ramp starts further in, on the deck itself
    const d0 = over > 0.03 ? -Math.min(7, 2 + over * 9) : 0,
      L = rampLength((x, z) => this.ground(x, z), { x: bx, z: bz, y: by, yaw, w, len }, s, !!this.m.tile),
      D = (k: number) => (k > nv ? L + 0.35 : d0 + ((L - d0) * k) / nv),
      cols = us.map((u) => {
        const e = g(u, L) + 0.02,
          H = L - d0,
          m = Math.max(-0.15, Math.min(0.15, (g(u, L + 1.5) - g(u, L)) / 1.5)) * H,
          low = (k: number) => (D(k) < -0.3 ? by : g(u, D(k)) + 0.02),
          y: number[] = [];
        for (let k = 0; k <= nv; k++) {
          const t = k / nv;
          y.push(by * (2 * t * t * t - 3 * t * t + 1) + e * (3 * t * t - 2 * t * t * t) + m * (t * t * t - t * t));
        }
        for (let n = 0; n < 40; n++)
          for (let k = 1; k < nv; k++) y[k] = Math.max(low(k), n < 8 || y[k] < low(k) + 0.1 ? (y[k - 1] + 2 * y[k] + y[k + 1]) / 4 : y[k]);
        y.push(g(u, L + 0.35) - 0.06);
        return y;
      });
    const p: number[] = [];
    for (let k = 0; k <= nv + 1; k++)
      us.forEach((u, i) => {
        const [x, z] = at(u, D(k));
        p.push(x, z, cols[i][k]);
      });
    return { p, nu, nv };
  }
  /** Water, a bridge or its ramps within m metres. */
  wet(x: number, z: number, m: number) {
    for (const b of this.m.j.bridges) {
      const dx = x - b.x,
        dz = z - b.z,
        s = Math.sin(b.yaw),
        c = Math.cos(b.yaw);
      if (Math.abs(dx * s + dz * c) < b.len / 2 + 9 && Math.abs(dx * c - dz * s) < b.w / 2 + m) return true;
    }
    if (this.river(x, z) < m) return true;
    const y = this.height(x, z);
    for (const r of this.m.j.rivers)
      for (let k = 0; k < r.p.length; k += 2) if (Math.abs(r.p[k] - x) < 25 && Math.abs(r.p[k + 1] - z) < 25 && y < r.y[k / 2] + 0.35) return true;
    return false;
  }
  private bridges() {
    for (const b of this.m.j.bridges) {
      const m = this.add('bridge', b.x, b.z, b.yaw, 0.5, b.y, b.w, b.len);
      m.cut = b.cut;
      m.open = b.open;
      m.mid = b.mid;
      const road = this.m.tile && this.m.j.roads[this.edge(b.x, b.z).id];
      m.dirt = !!road && !road.paved;
      m.swept = !!road && !!road.lanes;
      m.rail = here?.rails?.find(([x, z]) => Math.hypot(x - b.x, z - b.z) < 30)?.[2];
      const ax = Math.cos(b.yaw),
        az = -Math.sin(b.yaw),
        fx = Math.sin(b.yaw),
        fz = Math.cos(b.yaw);
      this.floor(b.x, b.z, ax, az, b.w / 2, b.len / 2, b.y);
      this.box(b.x, b.y - 0.35, b.z, b.w / 2, 0.35, b.len / 2, b.yaw);
      for (const s of [-1, 1]) {
        for (const [p, q] of railing(b.len, b, s)) {
          const o = (p + q) / 2,
            l = (q - p) / 2;
          this.box(b.x + ax * s * (b.w / 2 - 0.15) + fx * o, b.y + 0.5, b.z + az * s * (b.w / 2 - 0.15) + fz * o, 0.14, 0.55, l, b.yaw);
        }
      }
      for (const [p, q] of b.mid ?? []) {
        const o = (p + q) / 2;
        this.floor(b.x + ax * o, b.z + az * o, ax, az, (q - p) / 2, b.len / 2 - 0.5, b.y + KERB);
        this.box(b.x + ax * o, b.y + KERB / 2, b.z + az * o, (q - p) / 2, KERB / 2, b.len / 2 - 0.5, b.yaw);
      }
      for (const s of [-1, 1]) this.out.ramps.push(this.ramp(b.x, b.z, b.y, b.yaw, b.w, b.len, s));
    }
  }
  // ---- rubble, stacks and wells along lanes ----
  private lane() {
    for (const H of this.houses)
      if (H.raw) {
        const q = rng(H.s * 0.71 + 0.2),
          yaw = Math.atan2(H.fx, H.fz);
        for (const [t, u, v, a, b] of [
          ['adobe', -1.5, 2.2, 3.2, 1.9],
          ['poles', 3.4, 1.6, 0, 0],
        ] as [string, number, number, number, number][]) {
          const x = H.cx + H.fx * (Math.sqrt(this.area(H)) / 2 + v) + H.fz * u,
            z = H.cz + H.fz * (Math.sqrt(this.area(H)) / 2 + v) - H.fx * u;
          if (this.edge(x, z).d > 2.5 && !named(x + this.ox, z + this.oz, 15) && !this.solidAt(x, z, 1.3) && this.river(x, z) > 3)
            this.add(t, x, z, yaw, q(), undefined, a, b);
        }
      }
    this.channels();
    let r = rng(0.271);
    const tile = !!this.m.tile,
      kinds = ['rubble', 'hay', 'woodpile', 'bricks', 'rubble', 'dung', 'cartold', 'barrel', 'sandpile'].filter((t) => !here.farmless || !FARM.has(t));
    let n = 0;
    this.m.j.roads.forEach((rd) => {
      if (rd.cls !== 'residential' && rd.cls !== 'unclassified') return;
      const p = rd.p;
      for (let k = 3; k < p.length - 3; k += 3) {
        if (tile) r = this.spot(p[k], p[k + 2]);
        if (r() > 0.11) continue;
        const dx = p[k + 3] - p[k],
          dz = p[k + 5] - p[k + 2],
          l = Math.hypot(dx, dz) || 1,
          s = r() < 0.5 ? 1 : -1,
          o = rd.w / 2 + 1.3 + r() * 0.6;
        const x = p[k] - (dz / l) * s * o,
          z = p[k + 2] + (dx / l) * s * o;
        if (
          Math.abs(x) > 2030 ||
          Math.abs(z) > 2030 ||
          this.edge(x, z).d < 0.9 ||
          this.solidAt(x, z, 1) ||
          this.river(x, z) < 3 ||
          this.field(x, z) > 0.5 ||
          (tile && !this.houseNear(x, z))
        )
          continue;
        this.add((tile ? r() < 0.045 : n++ % 23 === 5) ? 'well' : pick(r, kinds), x, z, Math.atan2(dx, dz), r());
      }
    });
  }
  /** Open water channels along some of the lanes. */
  private channels() {
    let n = 0;
    this.m.j.roads.forEach((rd, i) => {
      if ((rd.cls !== 'residential' && rd.cls !== 'unclassified') || rd.w > 6.5) return;
      const r = rng((((this.m.tile ? rd.a * 7 + rd.b : i) * 0.7548777) % 1) + 0.0007);
      if (r() < 0.6) return;
      const p = rd.p,
        s = r() < 0.5 ? 1 : -1,
        o = rd.w / 2 + 0.75;
      let q: [number, number] | null = null;
      for (let k = 0; k < p.length; k += 3) {
        const a = Math.max(0, k - 3),
          b = Math.min(p.length - 3, k + 3),
          dx = p[b] - p[a],
          dz = p[b + 2] - p[a + 2],
          l = Math.hypot(dx, dz) || 1,
          x = p[k] - (dz / l) * s * o,
          z = p[k + 2] + (dx / l) * s * o,
          ok =
            Math.abs(x) < 2030 &&
            Math.abs(z) < 2030 &&
            this.edge(x, z).d > 0.45 &&
            !this.solidAt(x, z, 0.75) &&
            this.river(x, z) > 3 &&
            this.houseNear(x, z) &&
            !this.sown(x, z, (dz / l) * s, (-dx / l) * s, rd.w) &&
            Math.abs(this.height(x + 1.5, z) - this.height(x - 1.5, z)) + Math.abs(this.height(x, z + 1.5) - this.height(x, z - 1.5)) < 0.3;
        if (ok && q && Math.hypot(x - q[0], z - q[1]) < 14 && Math.hypot(x - q[0], z - q[1]) > 0.8) {
          const mx = (x + q[0]) / 2,
            mz = (z + q[1]) / 2;
          if (!this.solidAt(mx, mz, 0.7) && this.edge(mx, mz).d > 0.3) {
            this.add('jui', q[0], q[1], 0, r(), undefined, x, z);
            n++;
          }
        }
        q = ok ? [x, z] : null;
      }
    });
    this.out.stats.channels = n;
  }
  /** Fields on either side of a lane: ground.ts digs the ditch there. */
  private sown(x: number, z: number, nx: number, nz: number, w: number) {
    for (const k of [-16, -7, -2, w + 5, w + 16]) if (this.field(x + nx * k, z + nz * k) > 0) return true;
    return false;
  }
  private houseNear(x: number, z: number) {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (this.hg.has(this.k32(x + a * 24, z + b * 24))) return true;
    return false;
  }
  // ---- story places ----
  private story() {
    const pt = Town.pt,
      up = (f: { ax: number; az: number }) => Math.atan2(-f.az, f.ax); // yaw looking out of a front
    {
      const f = this.tea,
        [cx, cz] = pt(f, f.w / 2, -2);
      let fy = -1e9;
      for (let a = 0; a <= 4; a++)
        for (const b of [4, 0, -4, -8]) {
          const [x, z] = pt(f, (f.w * a) / 4, b);
          fy = Math.max(fy, this.height(x, z));
        }
      fy += 0.12;
      const yaw = up(f);
      const m = this.add('teahouse', f.x, f.z, yaw, 0.5, fy, f.w);
      m.b = 9;
      const W = f.w;
      this.fbox(f, 0, fy - 2, -9, W, fy, 4.2);
      this.fbox(f, W / 2 - 1.4, fy - 1.2, 4.2, W / 2 + 1.4, fy - 0.18, 4.65);
      this.fbox(f, W / 2 - 1.6, fy - 1.2, 4.65, W / 2 + 1.6, fy - 0.36, 5.1);
      this.fbox(f, 0, fy, -9, W, fy + 3.5, -8.6);
      this.fbox(f, 0, fy, -9, 0.4, fy + 3.5, 0);
      this.fbox(f, W - 0.4, fy, -9, W, fy + 3.5, 0);
      this.fbox(f, 0, fy + 3.2, -9, W, fy + 3.6, 0.2);
      /* the roof of the veranda, over the seats: rain asks for it */ this.fbox(f, -0.3, fy + 3.09, 0.2, W + 0.3, fy + 3.3, 4.12);
      for (const x of [0.35, W / 3, (2 * W) / 3, W - 0.35]) this.fbox(f, x - 0.1, fy, 3.55, x + 0.1, fy + 2.9, 3.75);
      this.fbox(f, 0.6, fy, 0.7, 5.6, fy + 0.45, 3.5);
      this.fbox(f, W - 5.4, fy, 0.7, W - 0.6, fy + 0.45, 3.5);
      this.fbox(f, 0.4, fy, -8.6, W - 0.4, fy + 0.4, -5.4);
      this.fbox(f, W - 2.6, fy, -4.6, W - 0.4, fy + 0.95, -3);
      for (const [x0, z0, x1, z1, h] of teaSolids(W, 3.2)) this.fbox(f, x0, fy, z0, x1, fy + h, z1);
      teaSeats(this, f, 'teahouse', W, 9, fy, 3.2, { deep: 3.15, high: 0.4, hz: [-3, -4.6], pipe: 3.2 });
      const [fx, fz] = pt(f, W / 2, -2.4);
      this.floor(fx, fz, f.ax, f.az, W / 2, 6.6, fy);
      for (const [a, b] of [
        [0.6, 5.6],
        [W - 5.4, W - 0.6],
      ]) {
        const [x, z] = pt(f, (a + b) / 2, 2.1);
        this.floor(x, z, f.ax, f.az, (b - a) / 2, 1.4, fy + 0.45);
      }
      const [dx, dz] = pt(f, W / 2, 3.1);
      this.anchor('teahouse_door', dx, dz, yaw + Math.PI, fy);
      const [px, pz] = pt(f, 2.3, 1.7),
        [ux, uz] = pt(f, 4.3, 1.7);
      const toC = (x: number, z: number) => Math.atan2(-1004 - x, -718 - z);
      this.anchor('tea_seat_player', px, pz, toC(px, pz) * 0.5 + yaw * 0.5, fy + 0.45);
      this.anchor('tea_seat_uncle', ux, uz, Math.atan2(px - ux, pz - uz), fy + 0.45);
      for (const [x, z] of [
        [3, 2],
        [W - 3, 2],
        [4, -3],
        [W - 3.5, -5.5],
      ]) {
        const [a, b] = pt(f, x, z);
        this.out.lamps.push(a, fy + 2.4, b);
        if (z < 0) {
          this.out.soft.push(this.out.rooms.length);
          this.out.rooms.push(a, fy + 2.4, b);
        }
      }
      void cx;
      void cz;
    }
    {
      const f = this.depot;
      let fy = -1e9;
      for (let a = 0; a <= 4; a++)
        for (const b of [0, -4, -8]) {
          const [x, z] = pt(f, (f.w * a) / 4, b);
          fy = Math.max(fy, this.height(x, z));
        }
      fy += 0.15;
      const W = f.w;
      this.add('depot', f.x, f.z, up(f), 0.5, fy, W, 9);
      this.fbox(f, 0, fy - 2, -9, W, fy, 0.4);
      this.fbox(f, 0, fy, -9, W, fy + 4.2, -8.6);
      this.fbox(f, 0, fy, -9, 0.4, fy + 4.2, 0);
      this.fbox(f, W - 0.4, fy, -9, W, fy + 4.2, 0);
      this.fbox(f, 0, fy + 3.4, -9, W, fy + 4.4, 0);
      this.fbox(f, W / 2 - 0.4, fy, -0.4, W / 2 + 0.4, fy + 3.4, 0);
      this.fbox(f, 0.4, fy, -8.6, W - 0.4, fy + 1.8, -5);
      const [fx, fz] = pt(f, W / 2, -4.3);
      this.floor(fx, fz, f.ax, f.az, W / 2, 4.7, fy);
      const [x, z] = pt(f, W / 2, 4.4);
      this.anchor('depot', x, z, up(f) + Math.PI);
      for (const q of [W * 0.27, W * 0.73]) {
        const [a, b] = pt(f, q, 0.8);
        this.out.lamps.push(a, fy + 3.2, b);
      }
    }
    {
      const f = this.garage;
      let fy = -1e9;
      for (let a = 0; a <= 4; a++)
        for (const b of [0, -3, -6]) {
          const [x, z] = pt(f, (f.w * a) / 4, b);
          fy = Math.max(fy, this.height(x, z));
        }
      fy += 0.08;
      const W = f.w;
      this.add('garage', f.x, f.z, up(f), 0.5, fy, W, 8.5);
      this.fbox(f, 0, fy - 2, -8.5, W, fy, 0.3);
      this.fbox(f, 0, fy, -8.5, W, fy + 4, -8.1);
      this.fbox(f, 0, fy, -8.5, 0.35, fy + 4, 0);
      this.fbox(f, W - 0.35, fy, -8.5, W, fy + 4, 0);
      this.fbox(f, 0, fy + 3.4, -8.5, W, fy + 4.2, 0);
      const [fx, fz] = pt(f, W / 2, -4);
      this.floor(fx, fz, f.ax, f.az, W / 2, 4.4, fy);
      const [x, z] = pt(f, W / 2, 2.3);
      this.anchor('garage', x, z, up(f) + Math.PI);
      const [a, b] = pt(f, W / 2, 0.6);
      this.out.lamps.push(a, fy + 3.1, b);
    }
    {
      const f = this.police;
      const [x, z] = pt(f, 4, 1.8),
        y = this.height(x, z);
      this.add('police', f.x, f.z, up(f), 0.5, y, f.w);
      this.fbox(f, 2.4, y - 0.5, 0, 5.4, y + 2.9, 2.8);
      this.fbox(f, 7.2, y - 0.3, 2.2, 9.8, y + 1, 3);
      const [ax, az] = pt(f, 8, 5.4);
      this.anchor('police_post', ax, az, up(f));
      const [a, b] = pt(f, 5.8, 3);
      this.out.lamps.push(a, y + 2.7, b);
    }
    {
      const R = this.homeR,
        x0 = R.x - R.hw + 0.4,
        x1 = R.x + R.hw - 0.4,
        z0 = R.z - R.hd + 0.4,
        z1 = R.z + R.hd - 0.4,
        gx = R.x - 1.5;
      const y = this.height(R.x, R.z + 5);
      for (const [a, b, c, d] of [
        [x0, z0, gx - 1.8, z0],
        [gx + 1.8, z0, x1, z0],
        [x0, z0, x0, R.z + 4.65],
        [x1, z0, x1, R.z + 6.45],
      ] /* the side walls end at the house front, which steps back on the left */)
        this.wall(a, b, c, d, 2.15, 0.42, 0, 0.33);
      this.cellAt(gx, z0).gates.push({ x: gx + 1.8, z: z0, ax: -1, az: 0, w: 3.6, h: 2.9, s: -0.62, y: this.height(gx, z0), wide: true });
      let hi = -1e9,
        lo = 1e9;
      for (let a = 0; a <= 4; a++)
        for (let b = 0; b <= 3; b++) {
          const q = this.height(x0 + ((x1 - x0) * a) / 4, z1 - 6.6 + b * 2.2);
          hi = Math.max(hi, q);
          lo = Math.min(lo, q);
        }
      const p = [x1 + 0.4, z1 + 0.4, x0 - 0.4, z1 + 0.4, x0 - 0.4, z1 - 6.4, x0 + 11.6, z1 - 6.4, x0 + 11.6, z1 - 4.6, x1 + 0.4, z1 - 4.6];
      /* outward faces need the reversed ring */ const q: number[] = [];
      for (let i = 0; i < p.length; i += 2) q.push(p[i], p[i + 1]);
      let A = 0;
      for (let i = 0; i < q.length / 2; i++) {
        const k = (i + 1) % (q.length / 2);
        A += q[i * 2] * q[k * 2 + 1] - q[k * 2] * q[i * 2 + 1];
      }
      const pol =
        A > 0
          ? (() => {
              const o: number[] = [];
              for (let i = q.length / 2 - 1; i >= 0; i--) o.push(q[i * 2], q[i * 2 + 1]);
              return o;
            })()
          : q;
      let fe = 0,
        fl = 0;
      for (let i = 0; i < pol.length / 2; i++) {
        const k = (i + 1) % (pol.length / 2),
          dx = pol[k * 2] - pol[i * 2],
          dz = pol[k * 2 + 1] - pol[i * 2 + 1],
          l = Math.hypot(dx, dz);
        if (dx / l < -0.9 && l > fl) {
          fl = l;
          fe = i;
        }
      }
      const H: House = {
        p: pol,
        k: 'home',
        h: 3.3,
        y: hi + 0.25,
        lo: Math.min(lo, this.foot(pol)) - 0.7,
        hi,
        s: 0.137,
        id: 99999,
        cx: R.x,
        cz: z1 - 3,
        fx: 0,
        fz: -1,
        fe,
        yard: true,
        n: '',
        blind: 0,
        walk: 4,
      };
      this.houses.push(H);
      this.hr.push({ ...R, z: z1 - 2.6, hd: 3 });
      this.cellAt(H.cx, H.cz).houses.push(H);
      this.anchor('home', R.x - 2.5, z1 - 9.6, Math.PI);
      this.anchor('home_bike', gx + 1.2, z0 - 3.2, Math.PI / 2 + 0.1);
      /* the way from the gate to the door stays open. His Surf and buggy stand on the east side (vehicles/parked.ts), his horse behind the front wall (horses/index.ts) */ const P2 =
        Math.PI / 2;
      for (const [t, x, z, w, a, b, hw, hh, hd] of [
        ['tandoor', x1 - 2.2, z1 - 5.2, Math.PI, 0, 0, 0.8, 0.5, 0.6],
        ['trellis', x0 + 13.9, z1 - 5.2, Math.PI, 4],
        ['takht', x0 + 13.9, z1 - 6.5, 0, 0, 0],
        ['well', x1 - 3, z0 + 4, 0.5],
        ['woodpile', x0 + 0.4, z0 + 3.4, P2, 2.8, 1.05, 1.3, 0.7, 0.5],
        ['dung', x0 + 0.35, z0 + 7.6, P2, 2.6, 0.95, 1.25, 0.8, 0.35],
        ['swing', x0 + 0.4, z0 + 11.4, P2],
        ['laundry', x0 + 3.8, z0 + 8.1, 0.1, 5, 0, 2.5, 2, 0.05],
        ['hay', x1 - 1.4, z0 + 10.4, 0, 0, 0, 1, 0.7, 0.8],
        ['beds', x0 + 15.2, z0 + 0.5, 0, 5.4, 2.2],
        ['drums', x0 + 2.6, z1 - 7.05, Math.PI, 0, 0, 0.5, 0.6, 0.35],
        ['pots', x0 + 5, z1 - 7.05, Math.PI],
        ['toys', x0 + 12.4, z1 - 8.4, 0.4],
      ] as [string, number, number, number, number?, number?, number?, number?, number?][]) {
        this.add(t, x, z, w, 0.4, undefined, a || undefined, b || undefined);
        if (hw) {
          const o = t === 'hay' ? 0 : t === 'tandoor' ? 0.6 : hd! + 0.1,
            X = x + Math.sin(w) * o,
            Z = z + Math.cos(w) * o;
          this.box(X, this.height(X, Z) + hh! / 2, Z, hw, hh! / 2 + 0.2, hd!, w);
        }
      }
      this.out.lamps.push(R.x - 3, y + 2.6, z1 - 7.4);
      void y;
    }
    {
      // potato field on the road to Sayedabad, about 1 km of road from the depot
      const rd = this.m.j.roads.find((r) => {
        for (let k = 0; k < r.p.length; k += 3) if (Math.hypot(r.p[k] - 621, r.p[k + 2] - 522) < 4 && r.w > 5) return true;
        return false;
      });
      if (rd) {
        let bk = 0,
          bd = 1e9;
        for (let k = 0; k < rd.p.length - 3; k += 3) {
          const d = Math.hypot(rd.p[k] - 619.5, rd.p[k + 2] - 518);
          if (d < bd) {
            bd = d;
            bk = k;
          }
        }
        const p = rd.p,
          dx = p[bk + 3] - p[bk],
          dz = p[bk + 5] - p[bk + 2],
          l = Math.hypot(dx, dz),
          tx = dx / l,
          tz = dz / l;
        let s = 1;
        if (this.field(p[bk] - tz * 16, p[bk + 2] + tx * 16) < this.field(p[bk] + tz * 16, p[bk + 2] - tx * 16)) s = -1;
        const at = (a: number, o: number): [number, number] => [p[bk] + tx * a - tz * s * o, p[bk + 2] + tz * a + tx * s * o];
        const e = rd.w / 2;
        const [fx, fz] = at(2, e + 9);
        const yawR = Math.atan2(tz * s, -tx * s);
        this.anchor('potato_field', fx, fz, yawR);
        [
          [-3, 7],
          [0.5, 8.4],
          [4, 7.2],
          [7.5, 9],
          [-6, 9.4],
          [10.5, 7.4],
        ].forEach(([a, o], i) => {
          const [x, z] = at(a, e + o);
          this.anchor(`sack_${i + 1}`, x, z, i);
        });
        const [hx, hz] = at(2, e + 2.2);
        this.anchor('hilux_spot', hx, hz, Math.atan2(tx, tz));
        for (const [a, o, t] of [
          [13, 6, 'crates'],
          [-10, 7, 'hay'],
          [15, 10, 'potheap'],
          [-8.5, 12, 'potheap'],
        ] as [number, number, string][]) {
          const [x, z] = at(a, e + o);
          this.add(t, x, z, a, 0.3);
        }
      }
    }
  }
  /** Ramp over the stone steps in front of a raised door (same measures as in house.ts). */
  private steps(H: House) {
    if (H.k === 'construction' || (H.k === 'shop' && !H.shops)) return;
    const P = plan(H, this),
      e = P.edges[H.fe],
      o = e?.ops.find((q) => q.t === 'd');
    if (!o) return;
    H.door = [(o.x0 + o.x1) / 2, o.y0];
    const F = isTall(H) ? flight(H, P, this) : null;
    if (F) {
      this.fbox(e, F.c - F.w, H.lo, 0, F.c + F.w, F.y, F.d);
      this.fbox(e, F.c - F.w, F.y, F.d - 0.12, F.c + F.w, F.y + 1, F.d - 0.04);
      const x0 = F.c + F.w,
        x1 = x0 + F.n * 0.29 + 0.25,
        b = F.y - F.n * 0.2,
        h: number[] = [];
      for (const z of [0.1, F.w > 2 ? 2 : 1])
        for (const [x, y] of [
          [x0, F.y],
          [x1, b],
          [x1, b - 0.5],
          [x0, b - 0.5],
        ]) {
          const [q, w] = Town.pt(e, x, z);
          h.push(q, y, w);
        }
      h.push(0);
      this.out.hulls.push(h);
      return;
    }
    const c = (o.x0 + o.x1) / 2,
      [gx, gz] = Town.pt(e, c, 1.1),
      n = Math.min(9, Math.round((o.y0 - this.height(gx, gz)) / 0.2));
    if (n < 1) return;
    const y = o.y0 - 0.03,
      d = 0.62 + (n - 1) * tread(H, e, c, n, this),
      h: number[] = [];
    for (const x of [o.x0 - 0.2, o.x1 + 0.2])
      for (const [z, yy] of [
        [0, y],
        [0.62, y],
        [d + 0.25, y - n * 0.2],
        [0, y - n * 0.2 - 0.5],
      ]) {
        const [a, b] = Town.pt(e, x, z);
        h.push(a, yy, b);
      }
    h.push(0);
    this.out.hulls.push(h);
  }
  private colliders() {
    for (const H of this.houses) {
      this.who = H;
      H.col = [this.out.boxes.length, this.out.hulls.length];
      if (H.k === 'ruined') {
        const n = H.p.length / 2;
        for (let i = 0; i < n; i++) {
          const k = (i + 1) % n,
            x0 = H.p[i * 2],
            z0 = H.p[i * 2 + 1],
            dx = H.p[k * 2] - x0,
            dz = H.p[k * 2 + 1] - z0,
            l = Math.hypot(dx, dz);
          if (l < 0.8) continue;
          const x = x0 + dx / 2 + (dz / l) * 0.3,
            z = z0 + dz / 2 - (dx / l) * 0.3;
          this.box(x, this.height(x, z) + 0.6, z, l / 2, 1.3, 0.36, Math.atan2(-dz, dx));
        }
        continue;
      }
      this.steps(H);
      H.steps = (this.out.boxes.length - H.col[0]) / 7;
      if (H.walk !== undefined) {
        roomColliders(this, H);
        this.rims(H);
        continue;
      }
      if (H.qala || (H.k === 'mud' && H.h > 5)) this.extra(H);
      if (H.dome)
        roofSolids(
          H,
          H.y + H.h,
          (h) => this.out.hulls.push(h),
          (...b) => this.box(...b),
        );
      for (const q of parts(H)) {
        const S = this.rectOfPoly(q.p);
        this.box(S.x, q.y + q.h / 2, S.z, S.hw, q.h / 2, S.hd, Math.atan2(-S.az, S.ax));
      }
      this.rims(H);
      if (H.sarai) {
        saraiSolids(this, H);
        continue;
      }
      const R = this.rectOfPoly(H.p);
      const y0 = H.lo - 0.3,
        y1 = H.y + H.h;
      if (H.p.length === 8 && !(H.t && slant(H.p, R))) {
        /* a house of a city cut off along a road is no rectangle: its box would stand in the road */ this.box(
          R.x,
          (y0 + y1) / 2,
          R.z,
          R.hw,
          (y1 - y0) / 2,
          R.hd,
          Math.atan2(-R.az, R.ax),
        );
        continue;
      }
      this.out.hulls.push([y0, y1, ...H.p]);
    }
    this.who = null;
    this.colEnd = [this.out.boxes.length, this.out.hulls.length];
  }
  /** The low wall around a flat roof that he can climb to. */
  private rims(H: House) {
    if (H.h > 5 || H.dome || H.k === 'construction') return;
    const [h, z0, z1] = rim(H),
      n = H.p.length;
    for (let i = 0; h && i < n; i += 2) {
      const [x, z] = [H.p[i], H.p[i + 1]],
        dx = H.p[(i + 2) % n] - x,
        dz = H.p[(i + 3) % n] - z,
        l = Math.hypot(dx, dz);
      if (l > 0.3) this.fbox({ x, z, ax: dx / l, az: dz / l }, 0, H.y + H.h - 0.1, z0, l, H.y + H.h + h, z1);
    }
  }
  private colEnd: [number, number] = [0, 0];
  /** Towers and gallery posts. */
  private extra(H: House) {
    const P = plan(H, this),
      top = H.y + H.h;
    for (const c of cornersOf(H, this, P.edges)) {
      const [R, up] = towerSize(H, c.i),
        lo = Math.min(H.lo, c.g - 0.8),
        h = (top + up - lo) / 2;
      for (const a of [0, Math.PI / 4]) this.box(c.x, lo + h, c.z, R * 0.8, h, R * 0.8, a);
    }
    if (!wooden(H, P)) return;
    const e = P.edges[P.fe];
    if (!roomFor(e, this, H)) return;
    const y = H.y + H.h / 2,
      n = Math.max(2, Math.round(e.l / 2.3));
    this.fbox(e, 0.1, y - 0.1, 0, e.l - 0.1, y, 1.5);
    this.fbox(e, 0, top - 0.16, 0, e.l, top + 0.05, 1.7);
    for (let i = 0; i <= n; i++) {
      const x = 0.16 + ((e.l - 0.32) * i) / n,
        [gx, gz] = Town.pt(e, x, 1.42);
      this.fbox(e, x - 0.08, this.height(gx, gz) - 0.3, 1.34, x + 0.08, top, 1.5);
    }
  }
  private nights() {
    for (const H of this.houses)
      if (H.k !== 'ruined' && !H.shed && (H.s * 7.77) % 1 < 0.62)
        this.out.night.push(H.cx + H.fx * 4, H.y + 2.5 + (H.h > 5 ? 1 : 0), H.cz + H.fz * 4, 0.4 + ((H.s * 31) % 1) * 0.45);
  }
}
