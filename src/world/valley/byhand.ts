/** Places somebody builds by hand in a city of tiles (city/<id>/byhand.ts): inside their outlines the map's own houses, walls, trees, poles and lamps are left out, near and far. Pure: workers use it too. */
import { edgeOf, middleOf, N, PAD, sample, STEP, TILE, type TileData, type ValleyJson } from './format';
import { lush, type Green } from './green';
import type { Light } from './light';
import { KIND } from '../plots';
import type { Sarai } from '../../city/types';
export interface ByHand {
  id: string;
  /** outline as x, z pairs in the city's metres */ p: number[];
  /** people may walk in there, as in a court; else they keep out as of a house */ walk?: boolean;
  /** a mosque, a shrine or a grave behind this outline: nobody gets in, on foot or by car, and nothing in there comes to harm (city/holy.ts). A wall with shut gates must be drawn along it, so many metres inside the outline */ holy?: number;
  /** the foot of a flyover, or (over) what hangs above the ground: the pavements below it stay */ deck?: boolean;
  over?: boolean;
  /** a way that has to be free: a house goes too when only its corner stands in it */ touch?: boolean;
  /** nothing is cleared but the fields that the map draws on this ground by mistake, and it is trodden earth: hardly any grass, fading out over so many metres outside */ wild?: number;
  /** on wild ground: a hill round x, z, then pairs of metres from there and the height; goes over into the ground of the map outside, over `soft` metres */ hill?: number[];
  /** on wild ground: a cut bank becomes one slope from edge to edge of the outline */ bank?: boolean;
  /** on wild ground: no gravel of the river above this level */ dry?: number;
  /** houses the map draws wrong, built after the pictures instead */ homes?: TileData['own'];
  /** height of its ground in the city's metres, even all over; outside, over `soft` metres (4), it goes back to the ground of the map */ level?: number;
  soft?: number;
  /** stands beside a street, on the ground that tools/geo/city/level.py lays level with it */ street?: boolean;
  /** its ground slopes: metres up for each metre to the east and to the south, `level` is the height at the first corner */ tilt?: [number, number];
  /** old terraces on its slope: metres from one to the next, fading out at the outline */ steps?: number;
  /** wheel tracks over open ground: metres wide, then x and z pairs. Only to look at: no road of the map, nobody finds his way by them */ ruts?: number[][];
  /** a road of the map that ends inside ends at the outline instead: it is paved by hand there */ gate?: boolean;
  /** an island in a road, or a square of tar: laid by the road tools (tools/geo/city/roadmesh.py), only the map's houses and trees go here; free: nothing is laid, as where houses were pulled down */ lay?: 'green' | 'stone' | 'tar' | 'free';
  /** what grows on its ground instead of the map's fields: a KIND of world/plots.ts, 0 for bare earth; later places win */ grow?: number;
  /** so many metres outside the map's trees go too: its canopy map also saw the crowns of the trees that stand in here */ trees?: number;
  /** a wall of the open map that its list of walls lacks, x and z pairs; it ends at roads and outlines */ wall?: number[];
  /** vehicles left there: x, z, heading, kind or 'bridal': a car dressed for a wedding */ cars?: [number, number, number, string][];
}
export const inside = (p: number[], x: number, z: number) => {
  let c = false;
  for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2)
    if (p[a + 1] > z !== p[b + 1] > z && x < ((p[b] - p[a]) * (z - p[a + 1])) / (p[b + 1] - p[a + 1]) + p[a]) c = !c;
  return c;
};
/** Metres from the outline, 0 inside. */
export const off = (p: number[], x: number, z: number) => (inside(p, x, z) ? 0 : edge(p, x, z));
/** Metres from its line, on both sides. */
export function edge(p: number[], x: number, z: number) {
  let far = 1e9;
  for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) {
    const dx = p[a] - p[b],
      dz = p[a + 1] - p[b + 1],
      t = Math.min(1, Math.max(0, ((x - p[b]) * dx + (z - p[b + 1]) * dz) / (dx * dx + dz * dz || 1)));
    far = Math.min(far, Math.hypot(x - p[b] - dx * t, z - p[b + 1] - dz * t));
  }
  return far;
}
const boxes = new WeakMap<number[], number[]>();
/** The box round an outline, x from and to, z from and to. Worked out once: every house and every tree of a city asks every outline, and Kabul's start stood still for 7 s over that. */
function box(p: number[]) {
  let b = boxes.get(p);
  if (!b) {
    b = [1e9, -1e9, 1e9, -1e9];
    for (let q = 0; q < p.length; q += 2) {
      b[0] = Math.min(b[0], p[q]);
      b[1] = Math.max(b[1], p[q]);
      b[2] = Math.min(b[2], p[q + 1]);
      b[3] = Math.max(b[3], p[q + 1]);
    }
    boxes.set(p, b);
  }
  return b;
}
const about = (p: number[], x: number, z: number, more = 0) => {
  const b = box(p);
  return x >= b[0] - more && x <= b[1] + more && z >= b[2] - more && z <= b[3] + more;
};
const bare = (L: ByHand[], x: number, z: number) => L.some((o) => about(o.p, x, z, o.trees ?? 0) && (o.trees ? off(o.p, x, z) <= o.trees : inside(o.p, x, z)));
export const within = (L: { p: number[] }[] | undefined, x: number, z: number) => !!L?.some((o) => about(o.p, x, z) && inside(o.p, x, z));
/** The outlines by squares of 64 m, each as far out as its trees go: the few that a point has to ask. */
function bySquare<O extends { p: number[]; trees?: number }>(L: O[]) {
  const G = 64,
    m = new Map<number, O[]>();
  for (const o of L) {
    const b = box(o.p),
      r = o.trees ?? 0;
    for (let i = Math.floor((b[0] - r) / G); i <= Math.floor((b[1] + r) / G); i++)
      for (let k = Math.floor((b[2] - r) / G); k <= Math.floor((b[3] + r) / G); k++) {
        const q = i * 65536 + k;
        (m.get(q) ?? m.set(q, []).get(q)!).push(o);
      }
  }
  return (x: number, z: number) => m.get(Math.floor(x / G) * 65536 + Math.floor(z / G));
}
/** How much of a footprint (x, z pairs) lies in the outlines, 0 to 1, felt at 7 by 7 points of it. */
function share(L: ByHand[], p: number[]) {
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9,
    n = 0,
    hit = 0;
  for (let q = 0; q < p.length; q += 2) {
    x0 = Math.min(x0, p[q]);
    x1 = Math.max(x1, p[q]);
    z0 = Math.min(z0, p[q + 1]);
    z1 = Math.max(z1, p[q + 1]);
  }
  const near = L.filter((o) => {
    const b = box(o.p);
    return b[0] < x1 && b[1] > x0 && b[2] < z1 && b[3] > z0;
  });
  if (!near.length) return 0;
  for (let a = 0.5; a < 7; a++)
    for (let b = 0.5; b < 7; b++) {
      const x = x0 + ((x1 - x0) * a) / 7,
        z = z0 + ((z1 - z0) * b) / 7;
      if (!inside(p, x, z)) continue;
      n++;
      if (within(near, x, z)) hit++;
    }
  return n ? hit / n : 0;
}
/** A house goes when a sixth of it or more would stand in the hand-built place. */
const MOST = 1 / 6;
/** Does the house p stand in a place that has to be free? */
const blocks = (L: ByHand[], p: number[]) =>
  L.some((o) => {
    if (!o.touch || Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) > 80) return false;
    const edge = (a: number[], b: number[]) => {
      for (let q = 0, e = a.length - 2; q < a.length; e = q, q += 2) {
        const n = Math.ceil(Math.hypot(a[q] - a[e], a[q + 1] - a[e + 1]) / 0.4);
        for (let s = 0; s < n; s++) if (inside(b, a[e] + ((a[q] - a[e]) * s) / n, a[e + 1] + ((a[q + 1] - a[e + 1]) * s) / n)) return true;
      }
      return false;
    };
    return edge(o.p, p) || edge(p, o.p);
  });
const goes = (L: ByHand[], p: number[]) => share(L, p) >= MOST || blocks(L, p);
/** The list of the city: walls end where an outline or a laid out garden begins. */
export function clearList(v: ValleyJson) {
  const L = [...(v.byhand ?? []), ...(v.yards ?? []).filter((y) => y.lawn)];
  if (!L.length) return;
  for (const o of v.byhand?.filter((q) => q.gate) ?? [])
    for (const r of v.roads)
      for (const start of [true, false]) {
        const end = () => (start ? 0 : r.p.length - 3);
        let cut = false;
        while (r.p.length > 6 && inside(o.p, r.p[end()], r.p[end() + 2])) {
          r.p.splice(end(), 3);
          cut = true;
        }
        if (cut) v.nodes[start ? r.a : r.b] = r.p.slice(end(), end() + 3) as (typeof v.nodes)[number];
      }
  for (const { wall } of v.byhand ?? []) if (wall) v.walls.push({ k: 'wall', h: 2.4, p: wall });
  const near = bySquare<{ p: number[] }>(L);
  v.walls = v.walls.flatMap((w) => {
    const out: typeof v.walls = [];
    let run: number[] = [],
      cut = false;
    const end = () => {
      if (run.length > 2) out.push({ ...w, p: run });
      run = [];
    };
    for (let q = 0; q + 3 < w.p.length; q += 2) {
      const [a, b, c, d] = w.p.slice(q, q + 4),
        n = Math.max(1, Math.round(Math.hypot(c - a, d - b))),
        at = (s: number) => [a + ((c - a) * s) / n, b + ((d - b) * s) / n];
      let on = false;
      for (let s = 0; s < n; s++) {
        const [x, z] = at(s + 0.5),
          c = near(x, z);
        if (c && within(c, x, z)) {
          end();
          cut = true;
          on = false;
          continue;
        }
        if (!run.length) run.push(...at(s));
        /* straight on: the end moves, no point is added */ if (on) run.splice(-2, 2);
        run.push(...at(s + 1));
        on = true;
      }
    }
    end();
    return cut ? out : [w];
  });
}
/** Even ground: the height map holds the old roofs. */
function even(d: TileData, o: ByHand) {
  const [e, s] = o.tilt ?? [0, 0],
    soft = o.soft ?? 4,
    x0 = middleOf(d.i) - TILE / 2 - PAD,
    z0 = middleOf(d.k) - TILE / 2 - PAD,
    X = o.p.filter((_, q) => !(q & 1)),
    Z = o.p.filter((_, q) => q & 1),
    cut = (v: number) => Math.min(N - 1, Math.max(0, v));
  for (let k = cut(Math.floor((Math.min(...Z) - soft - 3 - z0) / STEP)); k <= cut(Math.ceil((Math.max(...Z) + soft + 3 - z0) / STEP)); k++)
    for (let i = cut(Math.floor((Math.min(...X) - soft - 3 - x0) / STEP)); i <= cut(Math.ceil((Math.max(...X) + soft + 3 - x0) / STEP)); i++) {
      const x = x0 + i * STEP,
        z = z0 + k * STEP;
      /* the first samples outside are even too, so that no slope begins inside */ const w =
          1 - Math.min(1, Math.max(0, (off(o.p, x, z) - 1.5 * STEP) / soft)),
        q = k * N + i,
        y = o.level! + e * (x - o.p[0]) + s * (z - o.p[1]);
      if (w > 0) d.h[q] += (y - d.h[q]) * w * w * (3 - 2 * w);
    }
}
/** A slope cut into terraces along its own contour lines. */
function terrace(d: TileData, o: ByHand) {
  const s = o.steps!,
    [a0, a1, b0, b1, x0, z0] = reach(d, o.p, 0);
  for (let b = b0; b <= b1; b++)
    for (let a = a0; a <= a1; a++) {
      const x = x0 + a * STEP,
        z = z0 + b * STEP;
      if (!inside(o.p, x, z)) continue;
      const q = b * N + a,
        f = d.h[q] / s - Math.floor(d.h[q] / s),
        /* nearly level for two thirds, then the edge */ t = f < 0.62 ? f * 0.24 : 0.15 + ((f - 0.62) / 0.38) * 0.85;
      /* washed out here and there */ d.h[q] += (t - f) * s * Math.min(1, edge(o.p, x, z) / 4) * (0.72 + 0.28 * Math.sin(x * 0.071 + Math.sin(z * 0.053) * 2));
    }
}
/** The ground in a roofed market, a hand below its floor. */
export const digOf = ({ at: [x, z], dir: [a, b], dig: [u0, d0, u1, d1], y }: Sarai) => ({
  p: [u0, d0, u1, d0, u1, d1, u0, d1].flatMap((u, q, l) => (q & 1 ? [] : [x + a * u + b * l[q + 1], z + b * u - a * l[q + 1]])),
  level: y - 0.3,
});
/** Takes the ground down to the level, never up. */
function dig(d: TileData, p: number[], level: number) {
  const x0 = middleOf(d.i) - TILE / 2 - PAD,
    z0 = middleOf(d.k) - TILE / 2 - PAD,
    box = [0, 1].flatMap((q) => {
      const v = p.filter((_, e) => (e & 1) === q),
        o = q ? z0 : x0;
      return [Math.max(0, Math.floor((Math.min(...v) - o) / STEP)), Math.min(N - 1, Math.ceil((Math.max(...v) - o) / STEP))];
    });
  for (let k = box[2]; k <= box[3]; k++)
    for (let i = box[0]; i <= box[1]; i++) if (inside(p, x0 + i * STEP, z0 + k * STEP)) d.h[k * N + i] = Math.min(d.h[k * N + i], level);
}
/** Half the width in which the bed of a covered stream is filled, as in tools/geo/city/roadform.py. */
const BED = 7;
/** A stream that runs under the ground today: its bed level with both banks. */
function fill(d: TileData, p: number[]) {
  const x0 = edgeOf(d.i) - PAD,
    z0 = edgeOf(d.k) - PAD,
    at = (v: number) => Math.min(N - 1, Math.max(0, v)),
    near = new Map<number, number[]>();
  for (let e = 0; e + 3 < p.length; e += 2) {
    const [a, b, c, f] = p.slice(e, e + 4),
      l = Math.hypot(c - a, f - b);
    if (!l) continue;
    const u = (c - a) / l,
      v = (f - b) / l;
    for (let k = at(Math.ceil((Math.min(b, f) - BED - z0) / STEP)); k <= at(Math.floor((Math.max(b, f) + BED - z0) / STEP)); k++)
      for (let i = at(Math.ceil((Math.min(a, c) - BED - x0) / STEP)); i <= at(Math.floor((Math.max(a, c) + BED - x0) / STEP)); i++) {
        const x = x0 + i * STEP - a,
          z = z0 + k * STEP - b,
          s = Math.min(l, Math.max(0, x * u + z * v)),
          off = Math.hypot(x - u * s, z - v * s),
          q = k * N + i;
        if (off < BED && off < (near.get(q)?.[0] ?? BED)) near.set(q, [off, a + u * s, b + v * s, u, v, z * u - x * v]);
      }
  }
  const h = d.h.slice(),
    get = (x: number, z: number) => sample(h, x - x0, z - z0);
  for (const [q, [, x, z, u, v, side]] of near) {
    const t = 0.5 + Math.min(1, Math.max(-1, side / BED)) / 2;
    /* no gravel, no reeds */ d.A[q * 4 + 2] = 0;
    d.h[q] = get(x + v * BED, z - u * BED) * (1 - t) + get(x - v * BED, z + u * BED) * t;
  }
}
/** Lawn (a KIND of plots.ts) or bare earth (0) instead of the map's fields; weeds keep off ground that counts as `built`. */
function sow(d: TileData, p: number[], kind: number, built: boolean) {
  const x0 = edgeOf(d.i) - PAD,
    z0 = edgeOf(d.k) - PAD,
    span = (o: number, c: number) => {
      const v = p.filter((_, q) => (q & 1) === c);
      return [Math.max(0, Math.ceil((Math.min(...v) - o) / STEP)), Math.min(N - 1, Math.floor((Math.max(...v) - o) / STEP))];
    },
    [a0, a1] = span(x0, 0),
    [b0, b1] = span(z0, 1);
  for (let b = b0; b <= b1; b++)
    for (let a = a0; a <= a1; a++) {
      if (!inside(p, x0 + a * STEP, z0 + b * STEP)) continue;
      const q = (b * N + a) * 4;
      d.A[q] = kind ? 255 : 0;
      d.E[q] = (kind > 4 ? 3 : kind) * 40;
      d.E[q + 1] = 255;
      if (built) d.E[q + 2] = 255;
      d.P[q] = kind << 4;
      d.P[q + 1] = 0;
      d.P[q + 2] = kind && 128;
    }
}
/** A city without farms: clover and what stands under trees are the lawns of its parks, schools and gardens, all other crops are bare ground. */
export function fallow(d: TileData, G?: Green) {
  const x0 = edgeOf(d.i) - PAD,
    z0 = edgeOf(d.k) - PAD;
  for (let q = 0; q < d.A.length; q += 4) {
    const kind = d.P[q] >> 4;
    let lawn = kind === KIND.clover || kind === KIND.alfalfa || kind === KIND.orchard || kind === KIND.lawn;
    if (!kind && !d.A[q]) continue;
    /* half of that is green for some weeks in spring only: a dry October tells which has water */ if (G) {
      const g = lush(G, x0 + ((q / 4) % N) * STEP, z0 + Math.floor(q / 4 / N) * STEP);
      lawn = g > (lawn ? 0.15 : 0.5);
      d.A[q] *= 0.42 + 0.58 * g;
    }
    if (!lawn) d.A[q] = 0;
    d.E[q] = lawn ? KIND.clover * 40 : 0;
    d.E[q + 1] = 255;
    d.P[q] = lawn ? KIND.lawn << 4 : 0;
    d.P[q + 1] = 0;
    d.P[q + 2] = lawn ? 128 : 0;
  }
}
/** The samples of a tile round an outline: first and last column, first and last row, x and z of the first sample. */
function reach(d: TileData, p: number[], more: number) {
  const o = [edgeOf(d.i) - PAD, edgeOf(d.k) - PAD],
    span = (c: number) => {
      const v = p.filter((_, q) => (q & 1) === c);
      return [Math.max(0, Math.ceil((Math.min(...v) - more - o[c]) / STEP)), Math.min(N - 1, Math.floor((Math.max(...v) + more - o[c]) / STEP))];
    };
  return [...span(0), ...span(1), ...o];
}
function shapeWild(d: TileData, o: ByHand) {
  const fade = o.wild!,
    more = Math.max(fade, o.hill ? (o.soft ?? 4) : 0),
    [a0, a1, b0, b1, x0, z0] = reach(d, o.p, more),
    wide = a1 - a0 + 1,
    mine = new Uint8Array(Math.max(0, wide) * Math.max(0, b1 - b0 + 1)),
    each = (f: (q: number, a: number, b: number) => void) => {
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) f(b * N + a, a, b);
    };
  each((q, a, b) => {
    const x = x0 + a * STEP,
      z = z0 + b * STEP,
      far = off(o.p, x, z);
    if (!far) mine[(b - b0) * wide + a - a0] = 1;
    if (far < fade) d.E[q * 4 + 2] = Math.max(d.E[q * 4 + 2], 255 * (1 - far / fade));
    if (!o.hill || far >= (o.soft ?? 4)) return;
    const [cx, cz, ...H] = o.hill,
      r = Math.hypot(x - cx, z - cz),
      w = 1 - far / (o.soft ?? 4);
    let e = 0;
    while (e < H.length - 4 && r > H[e + 2]) e += 2;
    const y = H[e + 1] + (H[e + 3] - H[e + 1]) * Math.min(1, (r - H[e]) / (H[e + 2] - H[e]));
    d.h[q] += (y - d.h[q]) * w * w * (3 - 2 * w);
  });
  /* the slope that is as even as can be between the heights on the edge */
  for (let n = o.bank ? 400 : 0; n; n--)
    each((q, a, b) => {
      if (mine[(b - b0) * wide + a - a0] && a && b && a < N - 1 && b < N - 1) d.h[q] += 1.85 * ((d.h[q - 1] + d.h[q + 1] + d.h[q - N] + d.h[q + N]) / 4 - d.h[q]);
    });
  if (o.dry !== undefined)
    each((q, a, b) => {
      if (mine[(b - b0) * wide + a - a0]) d.A[q * 4 + 2] *= 1 - Math.min(1, Math.max(0, (d.h[q] - o.dry!) / 0.35));
    });
}
/** A tile as it was read. */
export function clearTile(d: TileData, L: ByHand[] | undefined, wild?: ByHand[], digs?: ValleyJson['digs'], dry?: number[][]) {
  for (const p of dry ?? []) fill(d, p);
  for (const o of wild ?? []) {
    sow(d, o.p, 0, false);
    shapeWild(d, o);
  }
  for (const o of digs ?? []) dig(d, o.p, o.level);
  if (!L) return;
  for (const o of L) {
    if (o.level !== undefined) even(d, o);
    if (o.steps) terrace(d, o);
    if (o.grow !== undefined) sow(d, o.p, o.grow, !o.grow);
  }
  const free = (b: TileData['own'][number]) => !goes(L, b.p);
  d.own = d.own.filter(free);
  d.near = d.near.filter(free);
  for (const { homes } of L) d.own.push(...(homes ?? []).filter(({ p }) => Math.abs(p[0] - middleOf(d.i)) <= TILE / 2 && Math.abs(p[1] - middleOf(d.k)) <= TILE / 2));
  /* no trunk stands there any more; the row stays, for the light layer has the same order */ const T = d.trees,
    at = bySquare(L);
  for (let e = 0; e < T.length; e += 6) {
    const c = at(T[e], T[e + 2]);
    if (c && bare(c, T[e], T[e + 2])) T[e + 3] = 3;
  }
}
/** The light layer: its boxes far away, and its trees, which go down like those of clearTrees. */
export function clearLight(l: Light, L: ByHand[] | undefined) {
  if (!L) return;
  for (const t of l.tiles.values()) {
    const H = t.houses,
      X = middleOf(t.i),
      Z = middleOf(t.k),
      keep: number[] = [];
    /* only the outlines that a house of this tile can reach are asked house by house */ let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (let e = 0; e < H.length; e += 7) {
      const r = Math.hypot(H[e + 2], H[e + 3]) / 16 + 0.1;
      x0 = Math.min(x0, X + H[e] / 16 - r);
      x1 = Math.max(x1, X + H[e] / 16 + r);
      z0 = Math.min(z0, Z + H[e + 1] / 16 - r);
      z1 = Math.max(z1, Z + H[e + 1] / 16 + r);
    }
    const here = L.filter((o) => {
      const b = box(o.p);
      return (b[0] <= x1 && b[1] >= x0 && b[2] <= z1 && b[3] >= z0) || (o.touch && o.p[0] >= x0 - 80 && o.p[0] <= x1 + 80 && o.p[1] >= z0 - 80 && o.p[1] <= z1 + 80);
    });
    if (!here.length) continue;
    for (let e = 0; e < H.length; e += 7) {
      const th = (H[e + 4] / 1e4) * Math.PI * 2,
        C = Math.cos(th) / 16,
        S = Math.sin(th) / 16,
        at = (u: number, v: number) => [X + H[e] / 16 + u * C - v * S, Z + H[e + 1] / 16 + u * S + v * C],
        a = H[e + 2],
        b = H[e + 3];
      if (!goes(here, [...at(-a, -b), ...at(a, -b), ...at(a, b), ...at(-a, b)])) keep.push(e);
    }
    if (keep.length * 7 === H.length) continue;
    if (t.roofs) t.roofs = Int16Array.from(keep, (e) => t.roofs![e / 7]);
    t.houses = new Int16Array(keep.length * 7);
    keep.forEach((e, q) => t.houses.set(H.subarray(e, e + 7), q * 7));
  }
  const T = l.trees,
    at = bySquare(L);
  for (let e = 0; e < T.length; e += 6) {
    const c = at(T[e], T[e + 2]);
    if (c && bare(c, T[e], T[e + 2])) T[e + 1] = -500;
  }
}
