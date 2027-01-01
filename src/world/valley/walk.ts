/** Kerbs, pavements, middle strips and islands of a city of tiles, as tools/geo/city/roadmesh.py cut them: files walk_<i>_<k>.bin beside the tiles. Pure: both workers and the main thread use it. */
import { TILE } from './format';
export const TAR = 0,
  SLAB = 1,
  STONE = 2,
  EARTH = 3,
  GREEN = 4,
  /** kerbstones along the tar */ KERB = 5,
  /** bottom of an open gutter behind them */ DRAIN = 6,
  /** middle line of a row of broken concrete on the tar, two points for each piece */ LUMP = 7,
  /** upright sides, two points for each: 8 away from the tar, 9 the kerb, with what is raised on the right */ BACK = 8,
  FACE = 9;
/** Kinds that are lines. */
export const lines = (kind: number) => kind >= LUMP;
/** Top of a kerb over the road. */
export const RISE = 0.13;
/** Pieces of one kind in one of the 16 x 16 cells of 64 m. p: x, z from the middle of the tile. */
export interface Piece {
  cell: number;
  kind: number;
  p: Float32Array;
  f: Uint16Array;
}
/** The same, laid on the ground: v holds x, y, z. */
export interface Laid extends Omit<Piece, 'p'> {
  v: Float32Array;
}
export function readWalk(b: Uint8Array): Piece[] {
  const n = b.length / 2,
    at = (q: number) => b[q] | (b[q + n] << 8),
    N = at(0),
    out: Piece[] = [];
  let o = 1 + 4 * N;
  const steps = (c: number, put: (q: number, v: number) => void) => {
    for (let q = 0, v = 0; q < c; q++) put(q, (v = (v + at(o++)) & 0xffff));
  };
  for (let g = 0; g < N; g++) {
    const [cell, kind, nv, nf] = [0, 1, 2, 3].map((q) => at(1 + g * 4 + q)),
      p = new Float32Array(nv * 2),
      f = new Uint16Array(nf * (lines(kind) ? 2 : 3)),
      m = (v: number) => v / 32 - 64 - TILE / 2;
    steps(nv, (q, v) => (p[q * 2] = m(v)));
    steps(nv, (q, v) => (p[q * 2 + 1] = m(v)));
    steps(f.length, (q, v) => (f[q] = v));
    out.push({ cell, kind, p, f });
  }
  return out;
}
/** Leaves out what lies where `gone` says so. */
export function clearWalk(L: Piece[], gone: (x: number, z: number) => boolean): Piece[] {
  return L.map((g) => {
    const n = lines(g.kind) ? 2 : 3,
      f: number[] = [];
    for (let q = 0; q < g.f.length; q += n) {
      let x = 0,
        z = 0;
      for (let e = 0; e < n; e++) {
        x += g.p[g.f[q + e] * 2] / n;
        z += g.p[g.f[q + e] * 2 + 1] / n;
      }
      if (!gone(x, z)) for (let e = 0; e < n; e++) f.push(g.f[q + e]);
    }
    return f.length === g.f.length ? g : { ...g, f: new Uint16Array(f) };
  }).filter((g) => g.f.length);
}
/** Lays the pieces on the ground, `up` metres higher. Where it bends they lie a little higher still, so that no earth looks through. */
export function layWalk(L: Piece[], ground: (x: number, z: number) => number, up: number): Laid[] {
  return L.map(({ p, ...g }) => {
    const v = new Float32Array((p.length / 2) * 3),
      lift = g.kind === LUMP ? 0 : g.kind === DRAIN ? Math.min(up, 0.02) : up;
    for (let q = 0, o = 0; q < p.length; q += 2, o += 3) {
      const x = p[q],
        z = p[q + 1],
        y = ground(x, z),
        bend = Math.abs((ground(x - 1.5, z) + ground(x + 1.5, z) + ground(x, z - 1.5) + ground(x, z + 1.5)) / 4 - y);
      v[o] = x;
      v[o + 1] = y + lift + Math.min(0.1, bend);
      v[o + 2] = z;
    }
    return { ...g, v };
  });
}
/** All the tops of a tile, sorted by squares of 4 m, those of each 64 m cell together. Goes from the worker to the main thread. */
export interface Tops {
  v: Float32Array;
  ix: Uint32Array;
  /** first number in ix of each square, and the end */ start: Uint32Array;
}
const square = (x: number, z: number) => {
  const a = Math.floor(x + TILE / 2) >> 2,
    b = Math.floor(z + TILE / 2) >> 2;
  return a < 0 || b < 0 || a > 255 || b > 255 ? -1 : (((b >> 4) * 16 + (a >> 4)) << 8) + (b & 15) * 16 + (a & 15);
};
export function topsOf(L: Laid[]): Tops {
  const tops = L.filter((g) => !lines(g.kind) && g.kind !== TAR),
    v = new Float32Array(tops.reduce((s, g) => s + g.v.length, 0)),
    n = tops.reduce((s, g) => s + g.f.length, 0),
    start = new Uint32Array(65537),
    /** squares and triangles in turn */ sq: number[] = [],
    all = new Uint32Array(n);
  let a = 0,
    b = 0;
  for (const g of tops) {
    v.set(g.v, a * 3);
    for (const q of g.f) all[b++] = a + q;
    a += g.v.length / 3;
  }
  /* the pieces of the streets lie in one square each; the treads of stairs may reach into the next */
  for (let t = 0; t < n; t += 3) {
    const [x0, x1, z0, z1] = [0, 2].flatMap((c) => {
      const q = [v[all[t] * 3 + c], v[all[t + 1] * 3 + c], v[all[t + 2] * 3 + c]],
        a = Math.min(...q),
        b = Math.max(...q),
        rim = Math.min(0.05, (b - a) / 2);
      return [(a + rim) >> 2, (b - rim) >> 2];
    });
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        const s = Math.max(0, square(x * 4 + 2, z * 4 + 2));
        start[s + 1] += 3;
        sq.push(s, t);
      }
  }
  for (let q = 0; q < 65536; q++) start[q + 1] += start[q];
  const to = start.slice(),
    ix = new Uint32Array(start[65536]);
  for (let t = 0; t < sq.length; t += 2) for (let e = 0; e < 3; e++) ix[to[sq[t]]++] = all[sq[t + 1] + e];
  return { v, ix, start };
}
/** Height of the pavement over a point of the tile (metres from its middle), null beside it. */
export function topAt({ v, ix, start }: Tops, x: number, z: number): number | null {
  const s = square(x, z);
  if (s < 0) return null;
  for (let t = start[s]; t < start[s + 1]; t += 3) {
    const a = ix[t] * 3,
      b = ix[t + 1] * 3,
      c = ix[t + 2] * 3,
      ux = v[b] - v[a],
      uz = v[b + 2] - v[a + 2],
      wx = v[c] - v[a],
      wz = v[c + 2] - v[a + 2],
      d = ux * wz - uz * wx,
      px = x - v[a],
      pz = z - v[a + 2],
      e = (px * wz - pz * wx) / d,
      f = (pz * ux - px * uz) / d;
    if (e >= -0.001 && f >= -0.001 && e + f <= 1.001) return v[a + 1] + (v[b + 1] - v[a + 1]) * e + (v[c + 1] - v[a + 1]) * f;
  }
  return null;
}
