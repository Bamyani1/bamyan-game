/** The solid boxes of layout.ts are straight, but earth walls are broken down and goods lie lower than their box. This measures how high each box is drawn. Runs in the worker, once a cell in full detail is drawn. */
import type { Town } from './layout';
import { L, type MB } from './mb';
/** x, y, z, half sizes, yaw of a box, then its true height along the longer side: one number for a flat thing, more for a wall, none if hardly anything is drawn there. */
export type Crest = number[];
const SQ = 2,
  /** metres between two measurements */ STEP = 0.2,
  /** so much higher than its box a thing may be */ MORE = 0.25,
  THIN = 0.4;
interface Box {
  b: number[];
  cos: number;
  sin: number;
  /** half sizes along and across, and whether along is its x */ a: number;
  c: number;
  x: boolean;
  na: number;
  nc: number;
  top: number;
  base: number;
  h: Float32Array;
  /** something is drawn above the box */ over: Uint8Array;
  seen: number;
}
const lists = new WeakMap<Town, Map<number, number[]>>(),
  key = (x: number, z: number) => Math.floor(x / 64) * 4096 + Math.floor(z / 64);

function near(m: MB, T: Town) {
  const B = T.out.boxes;
  let l = lists.get(T);
  if (!l) {
    lists.set(T, (l = new Map()));
    for (let i = 0; i < B.length; i += 7) {
      const k = key(B[i], B[i + 2]),
        q = l.get(k);
      q ? q.push(i) : l.set(k, [i]);
    }
  }
  const res: Box[] = [];
  for (let x = Math.floor(m.lo[0] / 64); x <= Math.floor(m.hi[0] / 64); x++)
    for (let z = Math.floor(m.lo[2] / 64); z <= Math.floor(m.hi[2] / 64); z++)
      for (const i of l.get(x * 4096 + z) ?? []) {
        const b = B.slice(i, i + 7),
          along = b[3] >= b[5],
          a = Math.max(b[3], b[5]),
          c = Math.min(b[3], b[5]),
          g = T.height(b[0], b[2]),
          base = Math.max(g, b[1] - b[4]),
          top = b[1] + b[4];
        if (a < 0.25 || top < base + 0.4 || top > base + 3 || base > g + 1.2) continue;
        const na = Math.max(2, Math.ceil((2 * a) / STEP)),
          nc = c < THIN ? 3 : Math.ceil((2 * c) / STEP);
        res.push({
          b,
          cos: Math.cos(b[6]),
          sin: Math.sin(b[6]),
          a,
          c,
          x: along,
          na,
          nc,
          top,
          base,
          h: new Float32Array(na * nc).fill(-1e9),
          over: new Uint8Array(na),
          seen: -1,
        });
      }
  return res;
}

/** Marks in the grid of a box how high a triangle lies there. */
function mark(q: Box, p: ArrayLike<number>, t: number[]) {
  const u = [0, 0, 0],
    v = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const dx = p[t[k] * 3] - q.b[0],
      dz = p[t[k] * 3 + 2] - q.b[2],
      x = q.cos * dx - q.sin * dz,
      z = q.sin * dx + q.cos * dz;
    u[k] = (((q.x ? x : z) + q.a) / (2 * q.a)) * q.na - 0.5;
    v[k] = (((q.x ? z : x) + q.c) / (2 * q.c)) * q.nc - 0.5;
  }
  const area = (v[1] - v[2]) * (u[0] - u[2]) + (u[2] - u[1]) * (v[0] - v[2]);
  if (Math.abs(area) < 1e-6) return;
  for (let i = Math.max(0, Math.ceil(Math.min(...u))); i <= Math.min(q.na - 1, Math.floor(Math.max(...u))); i++)
    for (let k = Math.max(0, Math.ceil(Math.min(...v))); k <= Math.min(q.nc - 1, Math.floor(Math.max(...v))); k++) {
      const r = ((v[1] - v[2]) * (i - u[2]) + (u[2] - u[1]) * (k - v[2])) / area,
        s = ((v[2] - v[0]) * (i - u[2]) + (u[0] - u[2]) * (k - v[2])) / area;
      if (r < -1e-3 || s < -1e-3 || r + s > 1.001) continue;
      const y = r * p[t[0] * 3 + 1] + s * p[t[1] * 3 + 1] + (1 - r - s) * p[t[2] * 3 + 1],
        o = i * q.nc + k;
      if (y > q.top + MORE) {
        if (y < q.base + 6) q.over[i] = 1;
      } else if (y > q.base + 0.2 && y > q.h[o]) q.h[o] = y;
    }
}

/** What is drawn along a wall. Where nothing is left of it there is a hole. */
function wall(q: Box) {
  const h: number[] = [];
  let seen = 0;
  for (let i = 0; i < q.na; i++) {
    let y = -1e9;
    for (let k = 0; k < q.nc; k++) y = Math.max(y, q.h[i * q.nc + k]);
    if (y < -1e8 && q.over[i]) y = q.top;
    if (y > -1e8) seen++;
    h.push(y);
  }
  if (seen < 0.7 * q.na) return null;
  for (let i = 0; i < h.length; i++) {
    if (h[i] > -1e8) continue;
    let n = i;
    while (n < h.length && h[n] < -1e8) n++;
    const a = h[i - 1] ?? h[n],
      b = h[n] ?? a;
    for (let k = i; k < n; k++) h[k] = n - i > 2 ? q.base : a + ((b - a) * (k - i + 1)) / (n - i + 1);
  }
  return h.some((y) => Math.abs(y - q.top) > 0.08) ? h : null;
}
function flat(q: Box) {
  const l = [...q.h].filter((y) => y > -1e8).sort((a, b) => a - b);
  /* a bicycle, a heap in one corner: that carries nobody */ if (l.length < 0.35 * q.h.length) return [];
  const y = l[Math.floor(l.length * 0.8)];
  return y < q.top - 0.08 ? [y] : null;
}

/** The boxes of this cell that are drawn with another height, and a test whether one of them carries what lies at a point. */
export function crests(m: MB, T: Town) {
  const boxes = near(m, T),
    at = new Map<number, Box[]>(),
    { p, d } = m,
    sq = (x: number, z: number) => Math.floor(x / SQ) * 65536 + Math.floor(z / SQ);
  for (const q of boxes) {
    const r = Math.hypot(q.a, q.c);
    for (let x = Math.floor((q.b[0] - r) / SQ); x <= Math.floor((q.b[0] + r) / SQ); x++)
      for (let z = Math.floor((q.b[2] - r) / SQ); z <= Math.floor((q.b[2] + r) / SQ); z++) {
        const l = at.get(x * 65536 + z);
        l ? l.push(q) : at.set(x * 65536 + z, [q]);
      }
  }
  let no = 0;
  for (const [ix, n] of [
    [m.ix, m.tn],
    [m.ix1, m.tn1],
    [m.ix2, m.tn2],
  ] as [Uint32Array, number][])
    for (let t = 0; t < n; t += 3, no++) {
      const v = [ix[t], ix[t + 1], ix[t + 2]];
      if (d[v[0] * 4] === L.EMIT) continue;
      const xs = v.map((i) => p[i * 3]),
        zs = v.map((i) => p[i * 3 + 2]);
      for (let x = Math.floor(Math.min(...xs) / SQ); x <= Math.floor(Math.max(...xs) / SQ); x++)
        for (let z = Math.floor(Math.min(...zs) / SQ); z <= Math.floor(Math.max(...zs) / SQ); z++)
          for (const q of at.get(x * 65536 + z) ?? [])
            if (q.seen !== no) {
              q.seen = no;
              mark(q, p, v);
            }
    }
  const own = new Map<Box, number[]>();
  for (const q of boxes) {
    const h = q.c < THIN ? wall(q) : flat(q);
    if (h) own.set(q, h);
  }
  return {
    list: [...own].map(([q, h]) => [...q.b, ...h]) as Crest[],
    carries: (x: number, y: number, z: number) => {
      for (const q of at.get(sq(x, z)) ?? []) {
        const dx = x - q.b[0],
          dz = z - q.b[2],
          lx = q.cos * dx - q.sin * dz,
          lz = q.sin * dx + q.cos * dz,
          a = q.x ? lx : lz;
        if (Math.abs(a) > q.a + 0.05 || Math.abs(q.x ? lz : lx) > q.c + 0.05) continue;
        const h = own.get(q),
          top = !h?.length ? q.top : h[Math.min(h.length - 1, Math.max(0, Math.floor(((a + q.a) / (2 * q.a)) * h.length)))];
        if (y < top + 0.06) return true;
      }
      return false;
    },
  };
}
