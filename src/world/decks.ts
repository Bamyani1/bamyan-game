/** Roads above roads. valley.json lists the decks (made by tools/geo/city/decks.py): a line of stations, each with its height, and what lies across it. Pure: the workers use it too.
 * Whoever asks for a floor or a surface and gives a height gets the deck he is on; without a height the answer is the ground, except on the closed ramps, where there is nothing below. */
export interface Deck {
  k: 'fly' | 'foot';
  en: string;
  /** its pieces of road: they carry `dk`, and their points are the height of the tar */ roads: number[];
  /** metres from its middle to its edge, to the edge of the middle strip; width of each carriageway */ half: number;
  middle: number;
  tar: number;
  slab: number;
  rail: number;
  /** first and last station of the part one can pass below */ open: [number, number];
  /** for each station x, z, height, slope to the right, lowest ground below */ p: number[];
  /** rows of columns: x, z in turn */ rows: number[][];
  /** 'plain': concrete parapets, broad piers, nothing in the middle; else as at Kote Sangi */ look?: 'plain';
  /** Where another deck runs into its edge: side (-1 left, 1 right), from and to station. No pavement and no railing there. */ gaps?: [number, number, number][];
  /** it begins on another deck, not on the ground */ joined?: boolean;
  /** A footbridge is several straight pieces: risers of a flight of stairs, 0 for a level one; its railings as x, y, z of both ends. */ steps?: number;
  fence?: number[][];
}
export const ROW = 5;
/** half sizes of a broad pier, across the deck and along it */ export const PIER = [1.9, 0.55];
/** how far the beam goes on past the last column */ export const beamOut = (d: Deck) => (d.look ? 3.6 : 1.7);
/** metres: radius of a column, height of the beam on them */ export const COLUMN = 0.6,
  BEAM = 1,
  /** radius of a footbridge's posts */ POST = 0.14;
/** the pavements and the middle strip over the tar */ export const KERB = 0.18;
/** metres on which they rise from the ground, and before the railing begins */ const EASE = 6;
export interface Spot {
  d: Deck;
  /** metres to the right of its middle */ u: number;
  /** station before it, and how far on to the next */ i: number;
  t: number;
  /** height of the tar there */ y: number;
}
export class Decks {
  private box: number[][];
  /** metres to each station */ readonly s: number[][];
  constructor(readonly list: Deck[]) {
    this.s = list.map(({ p }) => {
      const s = [0];
      for (let q = ROW; q < p.length; q += ROW) s.push(s[s.length - 1] + Math.hypot(p[q] - p[q - ROW], p[q + 1] - p[q + 1 - ROW]));
      return s;
    });
    this.box = list.map(({ p, half }) => {
      const x = p.filter((_, q) => q % ROW === 0),
        z = p.filter((_, q) => q % ROW === 1);
      return [Math.min(...x) - half, Math.max(...x) + half, Math.min(...z) - half, Math.max(...z) + half];
    });
  }
  /** The deck over a point, `pad` metres past its edges too, but rather the one it is right above. */
  at(x: number, z: number, pad = 0): Spot | null {
    return this.near(x, z, 0) ?? (pad ? this.near(x, z, pad) : null);
  }
  private near(x: number, z: number, pad: number): Spot | null {
    for (let n = 0; n < this.list.length; n++) {
      const [a, b, c, e] = this.box[n];
      if (x < a - pad || x > b + pad || z < c - pad || z > e + pad) continue;
      const d = this.list[n],
        p = d.p,
        last = p.length / ROW - 2;
      for (let i = 0; i <= last; i++) {
        const o = i * ROW,
          dx = p[o + 5] - p[o],
          dz = p[o + 6] - p[o + 1],
          l = Math.hypot(dx, dz),
          t = ((x - p[o]) * dx + (z - p[o + 1]) * dz) / (l * l);
        /* pieces of a footbridge overlap a little */ const lap = d.k === 'foot' ? 0.06 : 0;
        if (t < (i ? -0.05 : -lap / l) || t > (i < last ? 1.05 : 1 + lap / l)) continue;
        const u = ((z - p[o + 1]) * dx - (x - p[o]) * dz) / l;
        if (Math.abs(u) > d.half + pad + lap) continue;
        const v = p[o + 3] + (p[o + 8] - p[o + 3]) * t;
        return { d, u, i, t, y: p[o + 2] + (p[o + 7] - p[o + 2]) * t + u * v };
      }
    }
    return null;
  }
  /** 0 at the feet of a deck, 1 where kerbs and railings stand at their full height. */
  ease(d: Deck, i: number, t = 0) {
    const s = this.s[this.list.indexOf(d)],
      v = s[i] + (t ? (s[i + 1] - s[i]) * t : 0);
    return d.k === 'foot' ? 0 : Math.min(1, d.joined ? 1 : v / EASE, (s[s.length - 1] - v) / EASE);
  }
  /** Is that the carriageway, not the pavement or the middle strip? */
  tar({ d, u }: Spot) {
    const w = Math.abs(u);
    return w >= d.middle && w <= d.middle + d.tar;
  }
  /** Do railings stand at this station? */
  railed(d: Deck, i: number) {
    return this.ease(d, i) === 1;
  }
  /** Does another deck run into this side of it after this station? */
  gap(d: Deck, side: number, i: number) {
    return !!d.gaps?.some(([s, a, b]) => s === Math.sign(side) && i >= a && i < b);
  }
  private kerb(q: Spot) {
    return this.tar(q) || (Math.abs(q.u) > q.d.middle && this.gap(q.d, q.u, q.i)) ? 0 : KERB * this.ease(q.d, q.i, q.t);
  }
  /** Is there ground to walk on below it? */
  static open(q: Spot) {
    return q.i >= q.d.open[0] && q.i < q.d.open[1];
  }
  /** What one stands on there, for World.floors. */
  floor(x: number, z: number, y: number): number | null {
    const q = this.at(x, z);
    return q && (y < 1e8 || !Decks.open(q)) ? q.y + this.kerb(q) : null;
  }
  /** The deck somebody at this height is on. */
  on(x: number, z: number, y?: number): Spot | null {
    const q = this.at(x, z);
    return q && (y === undefined ? !Decks.open(q) : y > q.y - 1.5) ? q : null;
  }
  /** Outlines of what lies on the ground (the closed ramps) and of what hangs over it, as x, z pairs. */
  outlines(d: Deck): { p: number[]; over: boolean }[] {
    const n = d.p.length / ROW - 1,
      [a, b] = d.open;
    return [
      [0, a, 0],
      [a, b, 1],
      [b, n, 0],
    ]
      .filter(([u, v]) => v > u)
      .map(([u, v, over]) => ({ p: this.band(d, u, v, -d.half, d.half), over: !!over }));
  }
  /** Outline of a strip of it between two stations. */
  band(d: Deck, i0: number, i1: number, u0: number, u1: number) {
    const l: number[] = [],
      r: number[] = [];
    for (let i = i0; i <= i1; i++) {
      const [ax, az] = side(d, i),
        x = d.p[i * ROW],
        z = d.p[i * ROW + 1];
      l.push(x + ax * u0, z + az * u0);
      r.unshift(x + ax * u1, z + az * u1);
    }
    return [...l, ...r];
  }
}
/** The steps of a flight: from and to so many metres along it, height of the tread, and how far up the next one is. */
export function treads(d: Deck) {
  const n = d.steps ?? 0,
    p = d.p,
    e = p.length - ROW,
    l = Math.hypot(p[e] - p[0], p[e + 1] - p[1]),
    up = (p[2] - p[e + 2]) / n;
  return Array.from({ length: Math.max(0, n - 1) }, (_, k) => ({ s0: (k * l) / (n - 1), s1: ((k + 1) * l) / (n - 1), y: p[2] - (k + 1) * up, up }));
}
/** The way to its right at a station. */
export function side(d: Deck, i: number): [number, number] {
  const p = d.p,
    n = p.length / ROW - 1,
    a = Math.max(0, i - 1) * ROW,
    b = Math.min(n, i + 1) * ROW,
    dx = p[b] - p[a],
    dz = p[b + 1] - p[a + 1],
    l = Math.hypot(dx, dz) || 1;
  return [-dz / l, dx / l];
}
/** A point of its top: station, metres to the right, metres up. */
export function point(d: Deck, i: number, u: number, up = 0): [number, number, number] {
  const o = i * ROW,
    [ax, az] = side(d, i);
  return [d.p[o] + ax * u, d.p[o + 2] + u * d.p[o + 3] + up, d.p[o + 1] + az * u];
}
/** Takes the ground below the ramps down, or it would come through the tar. `h`: n by n heights every `step` metres from x0, z0. */
export function sink(D: Decks, h: Float32Array, n: number, step: number, x0: number, z0: number) {
  for (const d of D.list) {
    if (d.k === 'foot') continue;
    const X = d.p.filter((_, q) => q % ROW === 0),
      Z = d.p.filter((_, q) => q % ROW === 1),
      cut = (v: number) => Math.max(0, Math.min(n - 1, Math.round(v / step)));
    for (let k = cut(Math.min(...Z) - d.half - z0); k <= cut(Math.max(...Z) + d.half - z0); k++)
      for (let i = cut(Math.min(...X) - d.half - x0); i <= cut(Math.max(...X) + d.half - x0); i++) {
        const q = D.at(x0 + i * step, z0 + k * step);
        if (!q || q.d !== d || Decks.open(q) || Math.abs(q.u) > d.half - 0.7) continue;
        const e = D.s[D.list.indexOf(d)],
          s = e[q.i] + (e[q.i + 1] - e[q.i]) * q.t;
        h[k * n + i] = Math.min(h[k * n + i], q.y - (Math.min(s, e[e.length - 1] - s) > 2.2 ? 0.4 : 0.03));
      }
  }
}
/** Two-armed lamps in the middle: their height and arms in metres, and the stations they stand at. */
export const lampAt = { h: 9, arm: 1.9 };
export function lampPosts(d: Deck) {
  const o: number[] = [];
  if (d.k === 'fly' && !d.look) for (let i = 4; i < d.p.length / ROW - 4; i += 7) o.push(i);
  return o;
}
/** Concrete blocks reach so many stations down the ramps; below them bushes grow. */ export const BLOCKS = 8;
/** Rows of concrete blocks in the middle, where it lies high: x, y, z, half sizes, heading. */
export function blocks(d: Deck, i0 = 0, i1 = d.p.length / ROW - 1) {
  const o: [number, number, number, number, number, number, number][] = [],
    posts = new Set(lampPosts(d));
  if (d.k !== 'fly' || d.look) return o;
  for (let i = Math.max(i0, d.open[0] - BLOCKS); i < Math.min(i1, d.open[1] + BLOCKS); i++) {
    if (posts.has(i)) continue;
    const [ax, az] = side(d, i),
      [x, y, z] = point(d, i, 0, KERB + 0.3);
    /* boxes of the physics: local x along (cos, -sin) of the heading */ for (const u of [-1.35, 1.35]) o.push([x + ax * u, y, z + az * u, 0.3, 0.32, 0.65, Math.atan2(-az, ax)]);
  }
  return o;
}
