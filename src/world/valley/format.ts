/** The files of the valley tiles (see docs/BIGGER_MAP.md). Pure: workers and tests use it too. */
import type { Building, WorldJson } from '../world';
import type { Deck } from '../decks';
import type { Banks } from './banks';
import type { ByHand } from './byhand';
import type { Green } from './green';
import type { Yard } from './yard';
/** Side of a tile, the strip of its neighbours around it, spacing and number of its samples, half of its whole grid. */
export const TILE = 1024,
  PAD = 64,
  STEP = 2,
  N = 577,
  HALF = 576;
/** The town square is tiles 0 to 3. A city of tiles alone has none (src/city): bare() says so, once in each thread that uses this file. */ const T0 = -2048;
let CORE = 4;
export const bare = () => {
  CORE = 0;
};
export const tileKey = (i: number, k: number) => (k + 64) * 256 + i + 64;
export const tileAt = (v: number) => Math.floor((v - T0) / TILE);
/** West or north edge of a tile, and its middle. */
export const edgeOf = (i: number) => T0 + TILE * i,
  middleOf = (i: number) => T0 + TILE * i + TILE / 2;
export const inCore = (i: number, k: number) => i >= 0 && k >= 0 && i < CORE && k < CORE;
export interface ValleyJson extends Pick<WorldJson, 'nodes' | 'roads' | 'rivers' | 'bridges'> {
  /** its main streets have kerbs and pavements: files walk_<i>_<k>.bin, see walk.ts */ form?: number;
  /** i, k, metres under all heights, lowest and highest metre */ tiles: [number, number, number, number, number][];
  points: NonNullable<WorldJson['points']>;
  walls: NonNullable<WorldJson['walls']>;
  /** flyovers and footbridges: see world/decks.ts */ decks?: Deck[];
  /** outlines of hand-built places, from the record of the city: see byhand.ts */ byhand?: ByHand[];
  /** outlines in which the ground is no higher than `level`: floors inside houses */ digs?: { p: number[]; level: number }[];
  /** streams that run under the ground today: x and z of their old beds, which are filled */ dry?: number[][];
  /** grounds laid out by hand: see yard.ts */ yards?: Yard[];
  /** a river between walls: see banks.ts */ banks?: Banks;
  /** ground without fields, from the same list */ wild?: ByHand[];
  /** no crops, see City */ farmless?: boolean;
  /** see green.ts */ green?: Green;
  /** race tracks off the net of roads: nobody drives, walks or finds a way there by himself, and the map keeps quiet about them */ tracks?: (WorldJson['roads'][number] & { /** the way there from the highway: x and z every 2 m */ way: number[] })[];
  /** ski runs from the top down, metres wide, x y z every 4 m (tools/geo/ski_run.py) */ runs?: { id: string; w: number; p: number[] }[];
  /** src: where the name comes from */ places: (WorldJson['places'][0] & { src: string })[];
}
/** One unpacked tile. Pictures have four bytes for each sample, ready for the graphics card. */
export interface TileData {
  i: number;
  k: number;
  base: number;
  /** metres */ h: Float32Array;
  /** field, road, wet */ A: Uint8Array<ArrayBuffer>;
  /** crop, plot edge, urban; ground.worker.ts notes in the fourth what lies under a road */ E: Uint8Array<ArrayBuffer>;
  /** plot kind x 16, row direction, steady random number */ P: Uint8Array<ArrayBuffer>;
  /** as World.trees: x, y, z, kind, scale, rotation */ trees: Float32Array;
  macro: Uint8Array<ArrayBuffer>;
  /** the colour shows the rock of the hills (tools/geo/city/rocks.py) */ rocks: boolean;
  own: Building[];
  near: Building[];
}
const MAGIC = 0x31545642;
export async function inflate(r: Response) {
  return new Uint8Array(await new Response(r.body!.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
}
export function unpack(b: Uint8Array): TileData {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (v.getUint32(0, true) !== MAGIC) throw new Error('not a valley tile');
  const size = v.getUint32(4, true),
    j = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + size))) as {
      i: number;
      k: number;
      base: number;
      trees: number;
      webp: number;
      rocks?: number;
      own: Building[];
      near: Building[];
    };
  const S = N * N;
  let o = 8 + size;
  const h = new Float32Array(S),
    row = new Uint16Array(N); /* centimetres of the row above */
  for (let k = 0, q = 0; k < N; k++) {
    let left = 0,
      corner = 0;
    for (let i = 0; i < N; i++, q++) {
      const up = row[i],
        c = (b[o + q] + (b[o + S + q] << 8) + left + up - corner) & 0xffff;
      corner = up;
      left = row[i] = c;
      h[q] = j.base + c / 100;
    }
  }
  o += 2 * S;
  const plane = (n: number) => b.subarray(o + n * S, o + (n + 1) * S),
    pack = (n: number, k = 1) => {
      const [x, y, z] = [plane(n), plane(n + 1), plane(n + 2)],
        d = new Uint8Array(4 * S);
      for (let q = 0; q < S; q++) {
        d[q * 4] = x[q] * k;
        d[q * 4 + 1] = y[q];
        d[q * 4 + 2] = z[q];
        d[q * 4 + 3] = 255;
      }
      return d;
    };
  const A = pack(0),
    E = pack(3),
    P = pack(6, 16);
  o += 9 * S;
  const n = j.trees,
    trees = new Float32Array(n * 6),
    x0 = edgeOf(j.i),
    z0 = edgeOf(j.k),
    at = (p: number, t: number) => b[p + 2 * t] + (b[p + 2 * t + 1] << 8);
  for (let t = 0; t < n; t++) {
    const x = at(o, t) / 32,
      z = at(o + 2 * n, t) / 32;
    trees.set([x0 + x, sample(h, x + PAD, z + PAD), z0 + z, b[o + 4 * n + t], b[o + 5 * n + t] / 100, (b[o + 6 * n + t] / 256) * Math.PI * 2], t * 6);
  }
  o += 7 * n;
  return { i: j.i, k: j.k, base: j.base, h, A, E, P, trees, macro: b.slice(o, o + j.webp), rocks: !!j.rocks, own: j.own, near: j.near };
}
/** Height between the samples of a tile; x, z in metres from the corner of its grid. */
export function sample(h: Float32Array, x: number, z: number) {
  const a = Math.min(N - 1.001, Math.max(0, x / STEP)),
    b = Math.min(N - 1.001, Math.max(0, z / STEP)),
    i = a | 0,
    k = b | 0,
    u = a - i,
    v = b - k,
    o = k * N + i;
  return (h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + N] * (1 - u) + h[o + N + 1] * u) * v;
}
