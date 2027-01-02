import { rows, slabs, taller } from './avenue';
import { breath, inTurns } from '../core/steps';
import type { Surface, V3 } from '../core/types';
import type { Harvest } from './sheaves';
import { inflate, type ValleyJson } from './valley/format';
import { narrow } from './valley/banks';
import { clearLight, clearList, digOf } from './valley/byhand';
import { laid, planted, tarred } from './valley/yard';
import { kindsOf, readGreen } from './valley/green';
import { clearTrees, lightHeight, readLight, type Light } from './valley/light';
import { End } from './end';
import { Track } from './racetrack';
import { join, joinLight, type AmirJson } from './amir/data';
import type { LakeSound } from './amir/sound';
import type { Wash } from './amir/wash';
import { carveRavines } from './ravines';
import { raise } from './range';
import { bare } from './valley/format';
import { Decks, type Spot } from './decks';
import type { City } from '../city/types';
import { mainRoads } from '../city';
import { Live } from './live';
import { Footprints } from './valley/footprints';
import { get } from '../core/get';
import { unpacked } from '../core/unpack';
export interface Road {
  cls: string;
  w: number;
  paved: boolean;
  /** what it is made of, where the map says so */ s?: string;
  oneway: boolean;
  name: string;
  /** in a city of tiles: the name as the map shows it */ en?: string;
  a: number;
  b: number;
  /** x,y,z triples every ~5 m */ p: number[];
  /** width at its first point, from there to `w` within TAPER metres (world/strips.ts) */ wa?: number;
  /** rows of parked cars on the left and on the right, metres inside `w` */ park?: [number, number];
  /** lanes for traffic, without those rows */ lanes?: number;
  /** in a city whose streets were measured: m measured, c as its class has it, h by hand */ src?: string;
  /** stairs up a hillside, see valley/stairs.ts */ steps?: number;
  /** it runs on this deck (world/decks.ts), above the ground */ dk?: number;
}
export interface Building {
  /** mud | shop | modern | civic | mosque | construction */ k: string;
  h: number;
  /** mean and lowest ground */ y: number;
  lo: number;
  /** footprint x,z pairs */ p: number[];
  /** stable random 0..1 */ s: number;
  n: string;
  /** of a city of tiles: its kind, T01 to T16, height and k are then as looked up */ t?: string;
  /** its floors, where somebody counted them and the height alone would say otherwise */ f?: number;
  /** its rooms lie under domes */ dome?: number;
  /** colour of its roof, five bits each of red, green and blue */ r?: number;
  /** it stands free, without a yard */ open?: boolean;
}
export interface WorldJson {
  half: number;
  height: { res: number; min: number; max: number };
  far: { res: number; half: number; min: number; max: number };
  /** pts: x,z every 4 m along the face from west to east. normal points out of the rock (south). foot/top: ground height at the face and plateau height at `depth` metres into the rock. */
  cliff: {
    pts: number[];
    normal: number[];
    foot: number[];
    top: number[];
    depth: number;
    big: { s: number; x: number; z: number };
    small: { s: number; x: number; z: number };
  };
  gholghola: number[];
  rivers: { w: number; p: number[]; y: number[]; /** an irrigation channel: calm, between grassy banks */ jui?: 1; /** its bed is dug by hand and its water is another piece: valley/banks.ts */ dry?: 1 }[];
  /** small channels between the plots, x, z, x, z in the direction of the water: worked out from the mapped streams and the fall of the ground (tools/geo/channels5.py), not mapped */ channels?: number[][];
  bridges: {
    x: number;
    z: number;
    y: number;
    yaw: number;
    w: number;
    len: number;
    /** another road meets it there: metres without railing at its corners, left start, left end, right start, right end */ cut?: number[];
    /** other roads run through its railings: stretches without one on the left and on the right, metres from its middle */ open?: [[number, number][], [number, number][]];
    /** kerbs between the lanes of a wide bridge: from, to, metres from its middle */ mid?: [number, number][];
  }[];
  nodes: [number, number, number][];
  roads: Road[];
  places: { n: string; /** name in Dari */ d?: string; x: number; z: number; t: Record<string, string> }[];
}
const load = async (u: string) => {
  const r = await get(import.meta.env.BASE_URL + 'data/' + u);
  if (!r.ok) throw new Error(u + ' ' + r.status);
  return r;
};
const pixels = async (u: string) => {
  const b = await unpacked(await load(u));
  const c = new OffscreenCanvas(b.width, b.height),
    x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(b, 0, 0);
  return x.getImageData(0, 0, b.width, b.height);
};
/** Three numbers a dot that have nothing to do with each other: as one grey picture each they are a quarter smaller. */
const apart = async (n: string) => {
  const [r, g, b] = await Promise.all([0, 1, 2].map((i) => pixels(`${n}_${i}.webp`)));
  for (let i = 0; i < r.data.length; i += 4) {
    r.data[i + 1] = g.data[i];
    r.data[i + 2] = b.data[i];
  }
  return r;
};
/** Size and height range of far_height.bin as tools/geo/height3.py writes it. */
const FAR = { res: 2049, half: 40960, min: -1100, max: 2600 };
/** Heights packed as 16 bits between lo and hi. */
const un = (q: ArrayBuffer, lo: number, hi: number) => {
  const u = new Uint16Array(q),
    o = new Float32Array(u.length),
    k = (hi - lo) / 65535;
  for (let i = 0; i < u.length; i++) o[i] = lo + u[i] * k;
  return o;
};
/** Two mapped houses (first corner) that would wall off the walk from the road up to the great niche. */
const BLOCKS_NICHE = [
  [-981, -672],
  [-983, -660],
];
/** Outlines on the map that are roofless in satellite imagery: what is left of the old bazaar below the cliff (middle of each). */
const OLD_BAZAAR = [
  [-988, -554],
  [-969, -561],
  [-956, -568],
  [-922, -675],
  [-915, -677],
  [-905, -695],
  [-902, -681],
  [-887, -697],
  [-822, -586],
];
const middle = (b: Building): [number, number] => {
  let x = 0,
    z = 0;
  const n = b.p.length / 2;
  for (let i = 0; i < b.p.length; i += 2) {
    x += b.p[i] / n;
    z += b.p[i + 1] / n;
  }
  return [x, z];
};
/** For the sound inside rooms. kind '' outside; metres; door 0 shut to 1 open; fire: a burning stove, oven or samovar. */
export interface RoomSound {
  kind: '' | 'home' | 'teahouse' | 'bakery' | 'shop';
  w: number;
  d: number;
  h: number;
  soft: number;
  door: number;
  dx: number;
  dy: number;
  dz: number;
  fire: [number, number, number] | null;
  people: number;
}
/** The ground outside the town square, from the valley tiles (world/valley): null where there is none. */
export interface Beyond {
  /** its tile is loaded */ has(x: number, z: number): boolean;
  heightAt(x: number, z: number): number | null;
  /** one byte of splat_a (0) or splat_b (1) */ cover(set: 0 | 1, x: number, z: number, c: number): number;
  /** the tile drawn as on the survey map, if it is loaded */ picture(i: number, k: number): ImageBitmap | null;
  /** sheaves and straw stacks of a loaded tile */ harvest(i: number, k: number): Harvest | null;
}
/** What work at the lakes may do with the swan boats (world/amir/boats.ts). */
export interface SwanBoats {
  readonly count: number;
  at(i: number): { x: number; z: number; yaw: number; home: [number, number, number] };
  put(i: number, x: number, z: number, yaw: number): void;
  home(i: number): void;
  deep(x: number, z: number): number;
  readonly shore: { x: number; z: number; yaw: number };
  readonly riding: { x: number; z: number; yaw: number; v: number } | null;
  ride(): Promise<void>;
  land(): void;
  loose: boolean;
  readonly frozen: boolean;
}
/** Real Bamyan: x east, z south, metres; origin in the bazaar's west end. */
export class World {
  /** false in a city of tiles alone (src/city): there is no square of hand-made ground in the middle, `h` and the splat pictures are empty and all ground comes from the tiles */ core = true;
  j!: WorldJson;
  buildings!: Building[];
  /** Mapped houses that stand as ruins; drawn by heritage. */ ruins: Building[] = [];
  h!: Float32Array;
  far!: Float32Array;
  private farSeen: Uint16Array | null = null;
  res = 2049;
  half = 2048;
  cell = 2;
  splatA!: ImageData;
  splatB!: ImageData;
  /** x, y, z, kind (0 poplar, 1 willow, 2 fruit), scale, rotation */ trees!: Float32Array;
  private rg = new Map<number, number[]>();
  /** puts the player back where he stood before the page was loaded again, here or at the lakes */ travel:
    ((b: { x: number; y: number; z: number; yaw: number; hour: number }) => Promise<void>) | null = null;
  /** the valleys around the square: what they hold, and their loaded ground */ valley: ValleyJson | null = null;
  light: Light | null = null;
  /** where the houses stand, in a city of tiles alone; else see buildings */ prints: Footprints | null = null;
  /** Band-e Amir (world/amir): its lakes and dams */ amir: AmirJson | null = null;
  /** the swan boats, once the lakes are loaded */ swans: SwanBoats | null = null;
  /** the player is there and not in the valley of Bamyan */ atLakes = false;
  /** metres of lake water over the ground there, 0 on land (filled by world/amir) */ lakeDepth: ((x: number, z: number) => number) | null = null;
  /** rings, foam and drops round a swimmer, once the lakes are loaded */ wash: Wash | null = null;
  /** what is to be heard at the lakes (filled by world/amir) */ lakeSound: LakeSound | null = null;
  beyond: Beyond | null = null;
  /** holds the player back where the map ends */ end: End | null = null;
  /** of town and valleys together; `j` has only those of the town */ roads: Road[] = [];
  nodes: WorldJson['nodes'] = [];
  rivers: WorldJson['rivers'] = [];
  bridges: WorldJson['bridges'] = [];
  places: WorldJson['places'] = [];
  /** Extra walkable surfaces (cliff galleries, bridges, stairs) can register here so AI and spawns find their floor. */
  floors: ((x: number, z: number, y: number) => number | null)[] = [];
  /** Rooms under the ground (cellars, tunnels): the floor at a point as `floors` give it, null outside. Asked only for somebody more than a metre below the ground, so build them 8 m down or more, make their colliders for good (not streamed), and let the answer reach half a metre into the walls: beside it he counts as standing on the ground above. */ deep: ((
    x: number,
    z: number,
    y: number,
  ) => number | null)[] = [];
  /** What the hero walks on while he is under the ground; null above it. The town over his head then makes no sound and no water. */ below: Surface | null =
    null;
  /** Is the shop shut that this lamp belongs to? Set by town/fronts.ts. */ shopDark?: (x: number, z: number) => boolean;
  /** Everything that throws light on people: 0..1 how strongly on somebody who stands at `p`, and where it hangs, so that a wall can be asked for. Read by combat/elements.ts. */ shines = new Set<
    (p: V3, from: V3) => number
  >();
  /** a lamp held up for somebody who looks closely, as when clothes are tried on */ glow?: { x: number; y: number; z: number } | null;
  /** rooms one can walk into and the places of people in them, see town/rooms/halls.ts */ halls?: import('./town/rooms/halls').Hall[];
  seats?: import('./town/rooms/halls').Seat[];
  /** the room he is in, kept up to date by actors/indoors.ts; the object stays the same */ roomSound?: RoomSound;
  /** front doors that open, see town/leaves.ts */ leaves?: {
    at(x: number, z: number): boolean;
    /** how far open, 0 to 1 */ far(x: number, z: number): number;
    /** where a hand pushes the leaf */ near(x: number, z: number): { hx: number; hy: number; hz: number; nx: number; nz: number; lx: number; lz: number; k: number } | null;
    open(x: number, z: number, s?: number): void;
  };
  /** The houses round the camera are loaded, the simple ones as far as `far` metres; set by town/index.ts. */ housed?: (far?: number) => boolean;
  /** Out of the middle of Bamyan, and in every other city: ground, streets and houses round the camera can be seen; set by valley/index.ts. */ built?: () => boolean;
  /** The stalls of the street, and what makes them solid or not; set by town/index.ts. */ stalls?: {
    list: number[];
    show(no: number, on: boolean): void;
    away(x: number, z: number): boolean;
  };
  /** The open door leaves of a shop (number in the town) are solid, or folded away. */ leaf?: (no: number, shut: boolean) => void;
  /** The shops of the tiles and their shutters; set by valley/village.ts. */ evening: import('./valley/evening').Evening | null = null;
  /** doors, shops, rooms and seats of the town and of each loaded tile */ live = new Live();
  /** Tops of the stovepipes on the roofs, x,y,z triples per town cell. */ flues = new Map<number, number[]>();
  /** Power poles of the town: x, z pairs. */ poles: Float32Array = new Float32Array(0);
  /** Yard ovens (0) and samovars (1): x, y, z, kind per town cell. */ fires = new Map<number, number[]>();
  /** Middle lines of rivers, channels and ditches, downstream: leaves float along them (see loose.ts). */ flows: import('./loose').Flow[] = [];
  /** What stands in the rivers and parts the water; set by ground.ts. */ stream?: import('./stream').Stream;
  /** Cloth that hangs in the wind, by town cell: x, y, z, square metres. */ cloth = new Map<string, Float32Array>();
  /** The faces of the walls near the player and what they are made of, by town cell, see made() in town/order.ts. */ made = new Map<string, Uint32Array>();
  /** Walls and heavy things round the hero as they are drawn. */ faces!: import('./faces').Faces;
  /** The power is off: no lamp burns, in the street or in the houses. */ blackout = false;
  /** Do the shops follow the clock? In missions and on the title screen they stay open. */ shopsFree?: boolean;
  /** What moves within hearing of the player: cloth (square metres), water of mapped channels (metres wide), kites. Changed in place by loose.ts. */ stirring: {
    kind: 'cloth' | 'water' | 'kite';
    x: number;
    y: number;
    z: number;
    size: number;
  }[] = [];
  /** Named places published by the modules that build them (see docs/ARCHITECTURE.md). y is the walkable floor. */
  anchors = new Map<string, { x: number; y: number; z: number; yaw: number }>();
  setAnchor(name: string, x: number, z: number, yaw = 0, y?: number) {
    this.anchors.set(name, { x, z, yaw, y: y ?? this.heightAt(x, z) });
  }
  /** Anchor by name, or a fallback on the ground at fx, fz. */
  anchor(name: string, fx = 0, fz = 0) {
    return this.anchors.get(name) ?? { x: fx, z: fz, y: this.heightAt(fx, fz), yaw: 0 };
  }
  /** Circles kept free of props, trees, walls and parked cars: x, z, radius. */
  clear: [number, number, number][] = [
    [22, -345, 18],
    [35, -345, 18],
    [48, -345, 18],
  ];
  /** The same circles by 32 m square, with 4 m to spare: thousands of trees and ditches ask while the game loads. */ private clearIn = new Map<
    number,
    [number, number, number][]
  >();
  private sorted = 0;
  isClear(x: number, z: number, pad = 0) {
    if (this.valley?.yards && laid(this.valley.yards, x, z, pad)) return false;
    if (pad > 4) return !this.clear.some((c) => Math.hypot(c[0] - x, c[1] - z) < c[2] + pad);
    for (; this.sorted < this.clear.length; this.sorted++) {
      const c = this.clear[this.sorted],
        r = c[2] + 4;
      for (let a = Math.floor((c[0] - r) / 32); a <= Math.floor((c[0] + r) / 32); a++)
        for (let b = Math.floor((c[1] - r) / 32); b <= Math.floor((c[1] + r) / 32); b++) {
          const k = this.key(a * 32, b * 32),
            q = this.clearIn.get(k);
          if (q) q.push(c);
          else this.clearIn.set(k, [c]);
        }
    }
    const q = this.clearIn.get(this.key(x, z));
    if (q) for (const c of q) if (Math.hypot(c[0] - x, c[1] - z) < c[2] + pad) return false;
    return true;
  }
  /** Settled once cliff and town stand: from then on the circles above, the floors and the named places are final. */ stands: Promise<unknown> =
    Promise.resolve();
  async load(city?: City) {
    if (city && !city.core) return this.tiles(city);
    const [j, v0, q, b, h, f, a, s, t, am, al] = await Promise.all([
      load('world.json').then((r) => r.json()),
      load('valley/valley.json')
        .then((r) => r.json())
        .catch(() => null) as Promise<ValleyJson | null>,
      load('valley/light.bin')
        .then(inflate)
        .catch(() => null),
      load('buildings.json').then((r) => r.json()),
      load('height.bin').then((r) => r.arrayBuffer()),
      load('far_height.bin').then((r) => r.arrayBuffer()),
      pixels('splat_a.webp'),
      apart('splat_b'),
      load('trees.bin').then((r) => r.arrayBuffer()),
      load('amir/amir.json')
        .then((r) => r.json())
        .catch(() => null) as Promise<AmirJson | null>,
      load('amir/light.bin')
        .then(inflate)
        .catch(() => null),
    ]);
    this.j = j;
    /* the menu is up already: `breath()` lets the page draw and answer between the pieces */ await breath();
    slabs(j.roads);
    this.buildings = (b as Building[]).filter((q) => !BLOCKS_NICHE.some(([x, z]) => Math.hypot(q.p[0] - x, q.p[1] - z) < 1));
    {
      const old = (q: Building) => {
        const [x, z] = middle(q);
        return OLD_BAZAAR.some((o) => Math.hypot(o[0] - x, o[1] - z) < 2.5);
      };
      this.ruins = this.buildings.filter(old);
      this.buildings = this.buildings.filter((q) => !old(q));
    }
    this.splatA = a;
    this.splatB = s;
    await breath();
    this.trees = await inTurns(rows(this.j.roads, new Float32Array(t), this.buildings.map((q) => q.p)));
    await breath();
    taller(this.trees, j.roads);
    if (f.byteLength === 2 * FAR.res * FAR.res) this.j.far = { ...FAR };
    this.res = this.j.height.res;
    this.half = this.j.half;
    this.cell = (2 * this.half) / (this.res - 1);
    await breath();
    this.h = un(h, this.j.height.min, this.j.height.max);
    await breath();
    carveRavines(this.h, this.res, this.half);
    await breath();
    this.far = un(f, this.j.far.min, this.j.far.max);
    await breath();
    raise(this.far, this.j.far.res, this.j.far.half, v0?.tiles ?? []);
    if (f.byteLength === 2 * FAR.res * FAR.res) this.farSeen = new Uint16Array(f);
    await breath();
    let v = q ? v0 : null;
    this.light = v && q ? readLight(q, v) : null;
    await breath();
    if (v && this.light) taller(this.light.trees, [...this.j.roads, ...v.roads]);
    await breath();
    if (am && al) {
      this.light = joinLight(this.light, readLight(al, am));
      v = join(this.j, v, am);
      this.amir = am;
    }
    this.valley = v;
    this.end = v && new End(v.tiles);
    for (const r of v?.tracks ?? []) this.tracks.push(new Track(r));
    /* nothing grows and no stone lies on a ski run and under its lift */ for (const r of v?.runs ?? []) for (let i = 0; i < r.p.length; i += 6) this.clear.push([r.p[i], r.p[i + 2], r.w / 2 + 2.5]);
    const both = <K extends 'roads' | 'nodes' | 'rivers' | 'bridges' | 'places'>(k: K) => (v ? [...this.j[k], ...v[k]] : this.j[k]) as WorldJson[K];
    this.nodes = both('nodes');
    this.rivers = both('rivers');
    this.bridges = both('bridges');
    this.places = both('places');
    await breath();
    this.setRoads(both('roads'));
  }
  /** A city of tiles alone, in the form of plan/city-format.md: its list, its light layer and its far ground. */
  private async tiles(c: City) {
    const [v, q, f, green] = await Promise.all([
      load(c.data + 'valley.json').then((r) => r.json()) as Promise<
        ValleyJson & { city?: string; frame?: { lat: number; lon: number; base: number }; far?: WorldJson['far'] }
      >,
      load(c.data + 'light.bin').then(inflate),
      load(c.data + 'far_height.bin').then((r) => r.arrayBuffer()),
      c.green ? get(import.meta.env.BASE_URL + c.green).then((r) => readGreen(r, c.map)) : undefined,
    ]);
    if (v.city !== c.id || !v.frame || Math.abs(v.frame.lat - c.frame.lat) > 1e-6 || Math.abs(v.frame.lon - c.frame.lon) > 1e-6 || v.frame.base !== c.base)
      throw new Error(`data/${c.data} is not the city ${c.id} of this build: ${JSON.stringify([v.city, v.frame])}`);
    bare();
    this.core = false;
    this.half = 0;
    this.res = 2;
    this.cell = 2;
    this.h = new Float32Array(4);
    this.buildings = [];
    this.trees = new Float32Array(0);
    this.splatA = new ImageData(2, 2);
    this.splatB = new ImageData(2, 2);
    const far = v.far ?? { ...FAR },
      none = { s: 0, x: 0, z: 0 };
    this.j = {
      half: 0,
      height: { res: 2, min: 0, max: 0 },
      far,
      cliff: { pts: [], normal: [], foot: [], top: [], depth: 0, big: none, small: none },
      gholghola: [],
      rivers: [],
      bridges: [],
      nodes: [],
      roads: [],
      places: [],
    };
    this.far = un(f, far.min, far.max);
    this.farSeen = new Uint16Array(f);
    v.digs = c.sarais?.map(digOf);
    v.byhand = c.byhand?.filter((o) => o.wild === undefined);
    v.wild = c.byhand?.filter((o) => o.wild !== undefined);
    v.farmless = c.farmless;
    v.green = green;
    if (v.decks) {
      const D = (this.decks = new Decks(v.decks));
      this.floors.push((x, z, y) => D.floor(x, z, y));
      /* nothing of the map stands where a ramp lies or a deck hangs over it */ v.byhand = [
        ...(v.byhand ?? []),
        ...v.decks.flatMap((d) => D.outlines(d).map(({ p, over }) => ({ id: d.en, p, walk: over, deck: true, /* a flight of stairs leaves the pavement below it */ over: over || d.k === 'foot' }))),
      ];
    }
    v.yards = c.yards;
    v.banks = c.banks;
    narrow(v);
    /* the menu is up meanwhile: a turn for the page between the steps */ await breath();
    clearList(v);
    await breath();
    tarred(v);
    await breath();
    this.light = readLight(q, v);
    if (green) kindsOf(this.light.trees, green);
    await breath();
    clearLight(this.light, v.byhand);
    await breath();
    planted(this.light, v.yards);
    await breath();
    this.prints = new Footprints(this);
    this.valley = v;
    this.end = new End(v.tiles, c.margin, c.nearer);
    this.nodes = v.nodes;
    this.rivers = v.rivers;
    this.bridges = v.bridges;
    this.places = v.places;
    for (const [a, b, d, e] of c.bazaars ?? [])
      for (const r of v.roads) {
        const n = r.p.length - 3,
          ends = (x: number, z: number, q: number) => Math.hypot(r.p[q] - x, r.p[q + 2] - z) < 4;
        if ((ends(a, b, 0) && ends(d, e, n)) || (ends(d, e, 0) && ends(a, b, n))) r.cls = 'pedestrian';
      }
    await breath();
    this.setRoads(v.roads);
    await breath();
    clearTrees(this.light, v.roads, v.rivers);
    await breath();
    mainRoads(v.roads);
    this.setAnchor('home', c.start.x, c.start.z, c.start.yaw); /* where he stands when the city is loaded */
  }
  setRoads(roads: Road[]) {
    this.roads = roads;
    this.rg.clear();
    roads.forEach((r, i) => {
      for (let k = 0; k < r.p.length; k += 3) {
        const c = this.key(r.p[k], r.p[k + 2]);
        let q = this.rg.get(c);
        if (!q) this.rg.set(c, (q = []));
        q.push(i, k);
      }
    });
  }
  private key(x: number, z: number) {
    return Math.floor((x + 4096) / 32) * 1024 + Math.floor((z + 4096) / 32);
  }
  /** Terrain height (no buildings, bridges or cliff galleries). */
  heightAt(x: number, z: number) {
    const H = this.half,
      out = !this.core || x > H || x < -H || z > H || z < -H;
    if (out && this.beyond) {
      const y = this.beyond.heightAt(x, z);
      if (y !== null) return y;
    }
    if (out && this.light) {
      const y = lightHeight(this.light, x, z);
      return y ?? this.farAt(x, z);
    }
    if (!this.core) return this.farAt(x, z);
    const n = this.res,
      fx = Math.min(n - 1.001, Math.max(0, (x + this.half) / this.cell)),
      fz = Math.min(n - 1.001, Math.max(0, (z + this.half) / this.cell));
    const i = fx | 0,
      k = fz | 0,
      u = fx - i,
      v = fz - k,
      h = this.h,
      o = k * n + i;
    return (h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + n] * (1 - u) + h[o + n + 1] * u) * v;
  }
  /** Height of the far ground, outside the town and the valleys. */
  private farAt(x: number, z: number) {
    const { half: H, res: n } = this.j.far,
      c = (n - 1) / (2 * H),
      a = Math.min(n - 1.001, Math.max(0, (x + H) * c)),
      b = Math.min(n - 1.001, Math.max(0, (z + H) * c)),
      i = a | 0,
      k = b | 0,
      u = a - i,
      v = b - k,
      f = this.far,
      o = k * n + i;
    return (f[o] * (1 - u) + f[o + 1] * u) * (1 - v) + (f[o + n] * (1 - u) + f[o + n + 1] * u) * v;
  }
  /** True where no far ground within hx, hz metres of the spot can be seen from the play area (odd values in far_height.bin mark ground that can). */
  farHidden(x: number, z: number, hx = Math.abs(x) > 7168 ? 330 : 64, hz = Math.abs(z) > 7168 ? 330 : 64) {
    const s = this.farSeen;
    if (!s) return false;
    const n = this.j.far.res,
      H = this.j.far.half,
      c = (2 * H) / (n - 1),
      i0 = Math.max(0, Math.floor((x - hx + H) / c) - 1),
      i1 = Math.min(n - 1, Math.ceil((x + hx + H) / c) + 1),
      k0 = Math.max(0, Math.floor((z - hz + H) / c) - 1),
      k1 = Math.min(n - 1, Math.ceil((z + hz + H) / c) + 1);
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) if (s[k * n + i] & 1) return false;
    return true;
  }
  /** Highest registered floor at or below y + 1, or the terrain. */
  floorAt(x: number, z: number, y = 1e9) {
    let b = this.heightAt(x, z);
    if (this.deep.length && y < b - 1) {
      let d = -1e9;
      for (const f of this.deep) {
        const q = f(x, z, y);
        if (q !== null && q > d && q <= y + 1) d = q;
      }
      if (d > -1e9) return d;
    }
    for (const f of this.floors) {
      const q = f(x, z, y);
      if (q !== null && q > b && q <= y + 1) b = q;
    }
    return b;
  }
  /** Is somebody at this height in the rooms under the ground? */
  under(x: number, z: number, y: number) {
    return this.deep.length > 0 && y < this.heightAt(x, z) - 1;
  }
  /** True where the ground is there in full detail. */
  known(x: number, z: number) {
    const H = this.half;
    return (this.core && x < H && x > -H && z < H && z > -H) || !!this.beyond?.has(x, z);
  }
  /** What is still being made near a place. */ coming: ((x: number, z: number) => boolean)[] = [];
  /** All that stands near this place is there: a jump may show it. */ there(x: number, z: number) {
    return this.known(x, z) && !this.coming.some((f) => f(x, z));
  }
  slopeAt(x: number, z: number) {
    const e = 1.5;
    return Math.hypot(this.heightAt(x + e, z) - this.heightAt(x - e, z), this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e);
  }
  private px(im: ImageData, x: number, z: number, c: number) {
    const H = this.half;
    if (!this.core) return (this.beyond?.cover(im === this.splatA ? 0 : 1, x, z, c) ?? 0) / 255;
    if (this.beyond && (x > H || x < -H || z > H || z < -H)) return this.beyond.cover(im === this.splatA ? 0 : 1, x, z, c) / 255;
    const i = Math.min(im.width - 1, Math.max(0, Math.round((x + this.half) / this.cell))),
      k = Math.min(im.height - 1, Math.max(0, Math.round((z + this.half) / this.cell)));
    return im.data[(k * im.width + i) * 4 + c] / 255;
  }
  /** 0..1 road surface. */ roadAt(x: number, z: number) {
    return this.px(this.splatA, x, z, 1);
  }
  /** 0..1 irrigated field cover. */ fieldAt(x: number, z: number) {
    return this.px(this.splatA, x, z, 0);
  }
  /** 1 potato, 2 wheat, 3 clover, 4 ploughed, 5 orchard (only meaningful where fieldAt > 0.5). */ cropAt(x: number, z: number) {
    return Math.round((this.px(this.splatB, x, z, 0) * 255) / 40);
  }
  /** Metres to the plot edge, up to 6. */ plotEdgeAt(x: number, z: number) {
    return this.px(this.splatB, x, z, 1) * 6;
  }
  /** Level of the lake over this point, set by world/amir. */ lakeLevel: ((x: number, z: number) => number | null) | null = null;
  wetAt(x: number, z: number) {
    if (this.below) return this.below === 'water' ? 1 : 0;
    if (this.atLakes && this.lakeDepth && this.lakeDepth(x, z) > 0.04) return 1;
    return this.px(this.splatA, x, z, 2);
  }
  urbanAt(x: number, z: number) {
    return this.px(this.splatB, x, z, 2);
  }
  /** Roads above roads; null in a place without any. */ decks: Decks | null = null;
  /** The deck under somebody at this height: see Decks.on. */
  onDeck(x: number, z: number, y?: number): Spot | null {
    return this.decks && this.decks.on(x, z, y);
  }
  /** y: the height of who asks. Roads on decks count only for those who are up there, and the ground's then don't. */
  nearestRoad(x: number, z: number, max = 40, minW = 0, y?: number): { road: Road; index: number; k: number; dist: number } | null {
    let b = max,
      r: { road: Road; index: number; k: number; dist: number } | null = null;
    const n = Math.ceil(max / 32),
      up = y !== undefined && !!this.decks && !!this.decks.on(x, z, y);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const q = this.rg.get(this.key(x + i * 32, z + j * 32));
        if (q)
          for (let m = 0; m < q.length; m += 2) {
            const rd = this.roads[q[m]];
            if (rd.w < minW || (rd.dk !== undefined) !== up) continue;
            const p = rd.p,
              k = q[m + 1];
            const d = Math.hypot(p[k] - x, p[k + 2] - z);
            if (d < b) {
              b = d;
              r = { road: rd, index: q[m], k, dist: d };
            }
          }
      }
    return r;
  }
  /** Another road than `not` whose tar covers this point, else -1. */
  tarAt(x: number, z: number, not = -1): number {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const q = this.rg.get(this.key(x + i * 32, z + j * 32));
        if (q)
          for (let m = 0; m < q.length; m += 2) {
            if (q[m] === not || this.roads[q[m]].dk !== undefined) continue;
            const { p, w } = this.roads[q[m]],
              k = q[m + 1];
            if (k + 5 >= p.length || Math.abs(p[k] - x) > 14 + w || Math.abs(p[k + 2] - z) > 14 + w) continue;
            const ex = p[k + 3] - p[k],
              ez = p[k + 5] - p[k + 2],
              t = Math.max(0, Math.min(1, ((x - p[k]) * ex + (z - p[k + 2]) * ez) / (ex * ex + ez * ez || 1)));
            if (Math.hypot(p[k] + ex * t - x, p[k + 2] + ez * t - z) < w / 2) return q[m];
          }
      }
    return -1;
  }
  /** Race tracks (tools/geo/race_track.py). */ tracks: Track[] = [];
  /** On a race track: nobody walks or drives there while he races round it. */
  raced(x: number, z: number) {
    return this.tracks.some((t) => t.near(x, z));
  }
  /** the lakes carry a man */ frozen = false;
  /** Water over the shoes. A street along a city's lake lies dry, though the map's water reaches under it. */
  wades(x: number, z: number) {
    return this.wetAt(x, z) > 0.98 && (!this.prints || this.tarAt(x, z) < 0);
  }
  surfaceAt(x: number, z: number, y?: number): Surface {
    if (this.below) return this.below;
    const d = this.onDeck(x, z, y);
    if (d) return this.decks!.tar(d) ? 'asphalt' : 'rock';
    if (this.frozen && this.atLakes && this.lakeDepth && this.lakeDepth(x, z) > 0.02) return 'rock';
    if (this.wades(x, z)) return 'water';
    const l = this.valley?.yards && laid(this.valley.yards, x, z);
    if (l) return l === 'tar' ? 'asphalt' : 'rock';
    if (this.px(this.splatA, x, z, 1) > 0.5) {
      if (this.tracks.some((t) => t.has(x, z))) return 'asphalt';
      const r = this.nearestRoad(x, z, 12);
      return r?.road.paved ? 'asphalt' : 'dirt';
    }
    if (this.fieldAt(x, z) > 0.5) return this.cropAt(x, z) === 4 ? 'dirt' : 'grass';
    if (this.wetAt(x, z) > 0.3) return 'gravel';
    return this.slopeAt(x, z) > 0.55 ? 'rock' : 'dirt';
  }
  place(name: string) {
    return this.places.find((p) => p.n === name);
  }
}
