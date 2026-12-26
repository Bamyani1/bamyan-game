/** The upright faces that are drawn near the ground, for the body of the hero: the solid boxes of layout.ts are straight, and an earth wall is up to 25 cm thicker at its foot. Runs in the worker, once a cell in full detail is drawn. */
import type { Town } from './layout';
import { CS } from './layout';
import { L, type MB } from './mb';
/** x, z, radius, stall it belongs to (0: none; GOODS and more: a shop), first float and how many, for each piece. v: nine floats for each triangle. */
export interface Faces {
  at: number[];
  v: Float32Array;
}
/** Added to the number of a shop: what is taken in when it closes. */ export const GOODS = 2048;
/** Metres along one piece. */ const PIECE = 8,
  /** lower than this he steps on it */ STEP = 0.36,
  /** and he is no taller */ TALL = 2.1,
  /** metres round a twig or a stalk, which bends */ TWIG = 0.1;
const SOFT = new Set<number>([L.CLOTH, L.EMIT, L.BRUSH, L.STRAW, L.MEAT, L.GREENS]);
const normal = (p: ArrayLike<number>, a: number, b: number, c: number) => {
  const ux = p[b] - p[a],
    uy = p[b + 1] - p[a + 1],
    uz = p[b + 2] - p[a + 2],
    vx = p[c] - p[a],
    vy = p[c + 1] - p[a + 1],
    vz = p[c + 2] - p[a + 2];
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
};
/** floors: first and last vertex and the floor of each shop, whose inside belongs to the street. */
export function faces(m: MB, T: Town, floors: number[]): Faces {
  const { p, d, e } = m,
    x0 = (m.lo[0] + m.hi[0]) / 2 - CS,
    z0 = (m.lo[2] + m.hi[2]) / 2 - CS,
    y0 = m.lo[1],
    keep: number[] = [],
    base: number[] = [],
    ids = new Map<number, number>(),
    up: number[] = [],
    box: number[][] = [],
    of = new Int32Array(m.vn).fill(-1);
  const root = (i: number) => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    },
    id = (i: number) => {
      if (of[i] >= 0) return of[i];
      const a = Math.round((p[i * 3] - x0) * 100),
        b = Math.round((p[i * 3 + 1] - y0) * 100),
        c = Math.round((p[i * 3 + 2] - z0) * 100),
        k = (a * 32768 + c) * 65536 + b;
      let q = ids.get(k);
      if (q === undefined) {
        ids.set(k, (q = up.length));
        up.push(q);
      }
      return (of[i] = q);
    };
  let f = 0;
  const floor = (i: number) => {
    while (f < floors.length && i >= floors[f + 1]) f += 3;
    return f < floors.length && i >= floors[f] ? floors[f + 2] : null;
  };
  for (const [ix, n] of [
    [m.ix, m.tn],
    [m.ix1, m.tn1],
    [m.ix2, m.tn2],
  ] as [Uint32Array, number][]) {
    f = 0;
    for (let t = 0; t < n; t += 3) {
      const a = ix[t],
        b = ix[t + 1],
        c = ix[t + 2],
        s = floor(a);
      /* soft things, and the rooms of houses, which have solids of their own */ if (SOFT.has(d[a * 4])) continue;
      if (s === null && d[a * 4 + 2] === 252) continue;
      if (m.slim.some((v, i) => !(i & 1) && a >= v && a < m.slim[i + 1])) continue;
      const lo = Math.min(p[a * 3 + 1], p[b * 3 + 1], p[c * 3 + 1]),
        hi = Math.max(p[a * 3 + 1], p[b * 3 + 1], p[c * 3 + 1]),
        g = Math.max(s ?? -1e9, T.height(p[a * 3], p[a * 3 + 2]));
      if (lo > g + TALL || hi < g - 0.2) continue;
      const r = root(id(a));
      up[root(id(b))] = r;
      up[root(id(c))] = r;
      keep.push(a, b, c);
      base.push(g);
    }
  }
  for (let t = 0; t < keep.length; t++) {
    const r = root(of[keep[t]]),
      o = keep[t] * 3,
      y = p[o + 1] - base[(t / 3) | 0],
      q = (box[r] ??= [1e9, -1e9, 1e9, -1e9, 1e9, -1e9, 0]);
    if (p[o] < q[0]) q[0] = p[o];
    if (p[o] > q[1]) q[1] = p[o];
    if (y < q[2]) q[2] = y;
    if (y > q[3]) q[3] = y;
    if (p[o + 2] < q[4]) q[4] = p[o + 2];
    if (p[o + 2] > q[5]) q[5] = p[o + 2];
    if (t % 3) continue;
    const b = keep[t + 1] * 3,
      c = keep[t + 2] * 3;
    q[6] += Math.hypot(...normal(p, o, b, c)) / 2;
  }
  const pieces = new Map<string, number[]>();
  for (let t = 0; t < keep.length; t += 3) {
    const g = base[t / 3],
      a = keep[t] * 3,
      b = keep[t + 1] * 3,
      c = keep[t + 2] * 3,
      q = box[root(of[keep[t]])],
      wide = Math.max(q[1] - q[0], q[5] - q[4]);
    /* it hangs, it is low, or it is small */ if (q[2] > 0.75 || q[3] < STEP + 0.05 || wide < (q[3] - q[2] > 1 ? 0.06 : 0.22)) continue;
    if (q[6] < TWIG * Math.hypot(q[1] - q[0], q[3] - q[2], q[5] - q[4])) continue;
    const [nx, ny, nz] = normal(p, a, b, c),
      l = Math.hypot(nx, ny, nz);
    if (l < 1e-5 || Math.abs(ny) > 0.7 * l || Math.max(p[a + 1], p[b + 1], p[c + 1]) < g + 0.1) continue;
    const w3 = e[keep[t] * 4 + 3],
      no = e[keep[t] * 4 + 2] + 256 * (w3 % 4) + (w3 > 3 ? GOODS : 0),
      k = `${Math.floor((p[a] + p[b] + p[c]) / 3 / PIECE)},${Math.floor((p[a + 2] + p[b + 2] + p[c + 2]) / 3 / PIECE)},${no}`;
    let w = pieces.get(k);
    if (!w) pieces.set(k, (w = []));
    for (const i of [a, b, c]) w.push(p[i], p[i + 1], p[i + 2]);
  }
  const at: number[] = [];
  let n = 0;
  for (const w of pieces.values()) n += w.length;
  const v = new Float32Array(n);
  n = 0;
  for (const [k, w] of pieces) {
    let a = 1e9,
      b = -1e9,
      c = 1e9,
      s = -1e9;
    for (let i = 0; i < w.length; i += 3) {
      a = Math.min(a, w[i]);
      b = Math.max(b, w[i]);
      c = Math.min(c, w[i + 2]);
      s = Math.max(s, w[i + 2]);
    }
    at.push((a + b) / 2, (c + s) / 2, Math.hypot(b - a, s - c) / 2, +k.split(',')[2], n, w.length);
    v.set(w, n);
    n += w.length;
  }
  return { at, v };
}
