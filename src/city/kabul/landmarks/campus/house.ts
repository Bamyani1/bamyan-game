/** Teaching blocks, dormitories and halls over outlines from the map: floors, windows, doors, roofs. Used for Kabul University and the Polytechnic. Pure: runs in the worker. What is a guess: plan.ts. */
import { every, HUE, inset, Mesh, plane, prism, type Built, type Face, type Hole, type Lod, type P, type Skin, type V } from '../../../brick/mesh';
import { lathe, slab } from '../../../brick/bits';
import { fence, letters, wide as across } from '../kit';
import { inside } from '../../../../world/valley/byhand';
import type { Gate, Ring } from './site';
export type Look = 'class' | 'library' | 'dorm' | 'hall' | 'modern' | 'grid' | 'curtain' | 'ribbon' | 'plain' | 'lycee' | 'bands' | 'fins';
/** From site.json (tools/geo/city/campus.py). */
export interface House {
  id: string;
  /** floors, metres each */ n: number;
  f: number;
  skin: string;
  roof: string;
  look: string;
  /** ground floor, foot of the walls */ y: number;
  lo: number;
  /** outline, with the walls on the right hand of who walks along it; courts */ p: number[];
  c: number[][];
  /** points near the doors, x and z */ d: number[];
  /** the widest spot of the roof, and the way the house runs */ t: number[];
  /** its name on the wall: words, skin of the letters (or `glow:` and a hue), skin of the board; the wall nearest to x and z (else over the first door), height of a letter */ sign?: string[];
  at?: number[];
  tall?: number;
  /** walls known from photos: a point near each, then its parts from left to right as seen from outside: metres (stretched to fit), what it is, skin */ fronts?: [number, number, [number, Part, string?][]][];
  /** skin of its roof sheets, where not grey */ sheet?: string;
  /** skin of the ground floor, where another than above */ base?: string;
  /** metres of a white storey for machines on a flat roof, in place of a parapet */ crown?: number;
  /** metres of grey panels that lean out over a flat roof's edge, in place of a parapet */ attic?: number;
  /** metres a flat roof reaches out over the walls, in place of a parapet */ brim?: number;
  /** of its sheets, where not the usual */ slope?: number;
  /** triangles of a flat roof round a court */ flat?: number[];
  /** sheets of the roof: x, z, metres from the eaves; triangles; lines of the eaves */ hip?: {
    v: number[];
    i: number[];
    e: number[][];
  };
}
/** windows of the house's own look; one narrow window a floor; glass over all floors; a grille of steel over all floors; bare wall; bare wall with a deep shade of concrete over each floor */
export type Part = 'rooms' | 'one' | 'glass' | 'grille' | 'blank' | 'shades';
const ring = (p: number[]): P[] => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
/** bay, half a window, its foot over the floor, its height (of a floor f) */
const BAYS: Record<Look, (f: number) => [number, number, number, number]> = {
  class: (f) => [3.6, 1.2, 0.95, f - 1.75],
  library: (f) => [3.2, 1.05, 1.05, f - 1.85],
  dorm: (f) => [3.3, 0.9, 0.9, f - 1.55],
  hall: (f) => [4.6, 1.3, 1.5, Math.max(1.5, f - 3)],
  modern: (f) => [3, 1.22, 0.55, f - 1.25],
  grid: (f) => [3.4, 1.5, 0.45, f - 0.95],
  curtain: (f) => [2.6, 1.22, 0.2, f - 0.65],
  ribbon: (f) => [3, 1.36, 0.95, f - 1.75],
  plain: (f) => [4.05, 1.62, 1, f - 2.05],
  /* panels of concrete between posts of steel, each with a narrow arched window */ lycee: (f) => [1.5, 0.34, 0.4, f - 1.35],
  /* galleries behind upright fins */ fins: (f) => [4, 1.45, 0.5, f - 1.05],
  /* bands of wall and of windows between grey piers */ bands: (f) => [3.1, 1.46, 1.05, f - 1.95],
};
/** slope of the sheets, and how deep they still climb */
const SLOPE = 0.34,
  DEEP = 7,
  EAVE = 0.55,
  PARAPET = 0.75;
const rim = (h: House) => h.crown ?? PARAPET;
export const top = (h: House) => h.y + h.n * h.f + 0.25;
/** The wall nearest to a door: points, metres along it, the whole length. */
export function gate(h: House, x: number, z: number) {
  let best = { A: [0, 0] as P, B: [0, 0] as P, a: 0, len: 1, d: 1e9 };
  for (const r of [h.p, ...h.c].map(ring))
    r.forEach((A, i) => {
      const B = r[(i + 1) % r.length],
        len = Math.hypot(B[0] - A[0], B[1] - A[1]),
        a = Math.min(len - 2.2, Math.max(2.2, ((x - A[0]) * (B[0] - A[0]) + (z - A[1]) * (B[1] - A[1])) / len)),
        t = a / len,
        d = Math.hypot(A[0] + (B[0] - A[0]) * t - x, A[1] + (B[1] - A[1]) * t - z);
      if (len > 4.6 && d < best.d) best = { A, B, a, len, d };
    });
  return best;
}
const box = (m: Mesh, F: Face, a0: number, a1: number, d0: number, d1: number, y0: number, y1: number, s: Skin, roofSkin: Skin = s) => {
  const at = (a: number, d: number): P => {
    const q = F(a, 0, d);
    return [q[0], q[2]];
  };
  prism(m, [at(a0, d0), at(a0, d1), at(a1, d1), at(a1, d0)], {
    y0,
    roof: y1,
    skin: s,
    roofSkin,
  });
};
/** Steps on three sides, a landing, a shut door of glass under a slab of concrete on two posts. */
function entrance(m: Mesh, h: House, F: Face, a: number) {
  const big = h.look === 'library' || h.look === 'modern' || h.look === 'grid',
    w = big ? 4.2 : 2.6,
    deep = big ? 3.4 : 2.2,
    n = Math.ceil((h.y - h.lo - 0.55) / 0.16),
    white: Skin = h.look === 'grid' || h.look === 'library' ? 'white' : 'white';
  for (let i = 0; i < n; i++) box(m, F, a - w - i * 0.32, a + w + i * 0.32, -0.02, deep + i * 0.32, h.lo, h.y - 0.02 - i * 0.16, 'yard', 'slab');
  const y = h.y + (big ? 3.35 : 2.95);
  slab(m, F, a - w - 0.3, a + w + 0.3, y, y + 0.28, 0, deep + 0.2, white);
  if (m.lod < 3) for (const s of [-1, 1]) box(m, F, a + s * (w - 0.35) - 0.16, a + s * (w - 0.35) + 0.16, deep - 0.45, deep - 0.13, h.y - 0.02, y, white);
}
/** What a part of a front carries besides windows. */
function feature(m: Mesh, h: House, F: Face, q: { a: number; b: number; what: Part }, T: number, floors: number[]) {
  const L = m.lod,
    [y0, y1, out] = [h.y + 0.3, T - 0.65, L < 2 ? -0.42 : 0.03];
  if (q.what === 'glass') {
    const n = Math.max(2, Math.round((q.b - q.a) / 1.15)),
      step = (q.b - q.a) / n;
    m.quad([F(q.a, y0, out), F(q.b, y0, out), F(q.b, y1, out), F(q.a, y1, out)], [0.1, 0.1, n - 0.1, 0.1, n - 0.1, h.n - 0.1, 0.1, h.n - 0.1], 'glass');
    /* green panes before each ceiling */ for (const y of floors.slice(1)) m.quad([F(q.a, y - 0.6, out + 0.02), F(q.b, y - 0.6, out + 0.02), F(q.b, y + 0.3, out + 0.02), F(q.a, y + 0.3, out + 0.02)], [0.1, 0.35, n - 0.1, 0.35, n - 0.1, 0.9, 0.1, 0.9], 'greenpane', 0.6);
    if (L > 1) return;
    for (let i = 0; i <= n; i++) slab(m, F, Math.max(q.a, q.a + i * step - 0.035), Math.min(q.b, q.a + i * step + 0.035), y0, y1, out, out + 0.07, 'white', !L);
    for (let y = y0; y <= y1 + 0.01; y += h.f / 3) slab(m, F, q.a, q.b, Math.min(y, y1 - 0.06), Math.min(y + 0.06, y1), out, out + 0.06, 'white', false);
  } else if (q.what === 'grille') {
    slab(m, F, q.a, q.b, y0, y1, 0, 0.05, 'zinc');
    if (!L) for (let y = y0 + 0.3; y < y1; y += 0.3) slab(m, F, q.a + 0.06, q.b - 0.06, y, y + 0.05, 0.05, 0.11, 'tin', false);
  } else if (q.what === 'shades')
    for (const y of floors) {
      const t = y + h.f;
      slab(m, F, q.a + 0.5, q.b - 0.2, t - 0.75, t - 0.1, 0.02, 1.25, 'white');
      if (L < 2) for (const a of [q.a + (q.b - q.a) * 0.28, q.a + (q.b - q.a) * 0.72]) slab(m, F, a - 0.14, a + 0.14, t - 1.15, t - 0.75, 0, 0.75, 'white');
    }
}
function walls(m: Mesh, h: House, A: P, B: P, court: boolean) {
  const F = plane(A, B),
    len = F.len,
    L = m.lod,
    look = h.look as Look,
    flat = h.roof === 'flat' && !h.brim && !h.attic,
    T = top(h) + (flat ? rim(h) : 0),
    skin = h.skin as Skin,
    lit: Skin = look === 'dorm' ? 'home' : 'office';
  m.seed += 37;
  /* plain back walls: none of its floors looks out of a stub */ let kind = look;
  if (look === 'grid') kind = court ? 'ribbon' : B[1] - A[1] > len * 0.7 ? 'grid' : B[0] - A[0] < -len * 0.7 ? 'curtain' : 'ribbon';
  if (look === 'curtain' && len < 6) kind = 'ribbon';
  const [bay, w, foot, tall] = BAYS[kind](h.f),
    edge = kind === 'curtain' || kind === 'modern' ? 1.6 : 2,
    doors: { a: number; w: number }[] = [];
  for (let q = 0; q < h.d.length; q += 2) {
    const g = gate(h, h.d[q], h.d[q + 1]);
    if (g.A[0] === A[0] && g.A[1] === A[1] && g.B[0] === B[0] && g.B[1] === B[1]) doors.push({ a: g.a, w: 1.7 });
  }
  const mine = h.fronts?.find(([x, z]) => {
      const g = gate(h, x, z);
      return g.A[0] === A[0] && g.A[1] === A[1] && g.B[0] === B[0] && g.B[1] === B[1];
    })?.[2] ?? [[len, 'rooms'] as [number, Part]],
    fit = len / mine.reduce((q, e) => q + e[0], 0);
  let along = 0;
  const parts = mine.map(([l, what, k]) => ({ a: along, b: (along += l * fit), what, skin: (k ?? skin) as Skin }));
  const floors = Array.from({ length: h.n }, (_, i) => h.y + i * h.f),
    holes: Hole[] = [];
  if (L < 3)
    for (const q of parts) {
      const tight = q.what === 'one';
      if (tight || q.what === 'rooms')
        for (const [i, y] of floors.entries())
          holes.push(
            ...every(
              q.b - q.a,
              tight ? 99 : bay,
              (a) => ({ a: q.a + a, y: y + foot, w: tight ? 0.62 : w, h: tall, deep: 0.16, back: lit, shade: 0.8, ...(kind === 'lycee' && !L ? { rise: w } : {}) }),
              tight ? 0 : edge,
            ).filter((o) => i || !doors.some((d) => Math.abs(d.a - o.a) < d.w + o.w + 0.25)),
          );
      if (q.what === 'glass' && L < 2) holes.push({ a: (q.a + q.b) / 2, y: h.y + 0.3, w: (q.b - q.a) / 2 - 0.02, h: T - h.y - 0.95, deep: 0.45, back: 'dark' });
    }
  for (const d of doors)
    holes.push({
      a: d.a,
      y: h.y,
      w: d.w,
      h: 2.55,
      deep: 0.25,
      back: 'office',
      door: true,
      shade: 0.7,
    });
  const cuts: [number, number, Skin?][] = [[h.y, h.base ? h.y + h.f - 0.1 : T, h.base as Skin]];
  if (h.base) cuts.push([h.y + h.f - 0.1, h.crown ? top(h) : T]);
  if (h.base && h.crown) cuts.push([top(h), T, 'white']);
  for (const q of parts)
    for (const [lo, hi, s] of cuts)
      m.sheet(F, q.a, q.b, lo, hi, {
        skin: s ?? q.skin,
        holes: cuts.length > 1 ? holes.filter((o) => o.y >= lo - 0.01 && o.y < hi) : holes,
        foot: h.y,
        lid: T,
        reveal: skin === 'rubble' ? 'white' : undefined,
      });
  if (h.crown && L < 3) for (let a = 1.2; a + 3 < len; a += 4) m.quad([F(a, T - 1.3, 0.03), F(a + 2.9, T - 1.3, 0.03), F(a + 2.9, T - 0.8, 0.03), F(a, T - 0.8, 0.03)], [0, 0, 1, 0, 1, 1, 0, 1], 'dark');
  for (const q of parts) feature(m, h, F, q, T, floors);
  const n = Math.max(0, Math.floor((len - 2 * edge) / bay) + 1),
    a0 = (len - (n - 1) * bay) / 2;
  if (L === 3)
    /* far away a row of windows is one band, as dark as they are together */
    for (const q of parts) for (const y of q.what === 'rooms' ? floors : []) {
      const n = Math.max(0, Math.floor((q.b - q.a - 2 * edge) / bay) + 1),
        a0 = q.a + (q.b - q.a - (n - 1) * bay) / 2;
      if (!n) continue;
      const t = (tall * w * 2) / bay,
        at = y + foot + (tall - t) / 2;
      m.quad(
        [F(a0 - bay / 2, at, 0.04), F(a0 + (n - 0.5) * bay, at, 0.04), F(a0 + (n - 0.5) * bay, at + t, 0.04), F(a0 - bay / 2, at + t, 0.04)],
        [0.01, 0, n - 0.01, 0, n - 0.01, 1, 0.01, 1],
        lit,
        0.8,
      );
    }
  for (const d of doors) entrance(m, h, F, d.a);
  const trim: Skin = skin === 'rubble' || look === 'grid' || look === 'library' ? 'white' : skin === 'white' ? 'render' : 'white',
    free = (a: number, r: number, y: number) => y > h.y + 3.3 || !doors.some((d) => Math.abs(d.a - a) < (h.look === 'class' ? 3 : 4.6) + r);
  if (flat) slab(m, F, -0.14, len + 0.14, T - 0.3, T + 0.02, 0, 0.14, trim);
  if (L > 2 || !n) return;
  const posts = (d: number, t: number, s: Skin, y0 = h.y, y1 = T - 0.3) => {
      for (let i = 0; i <= n; i++) {
        const a = a0 + (i - 0.5) * bay,
          y = free(a, t, h.y) ? y0 : Math.max(y0, h.y + 3.7);
        if (a > t && a < len - t) slab(m, F, a - t, a + t, y, y1, 0, d, s);
      }
    },
    bands = (d: number, y0: number, y1: number, s: Skin) => {
      for (const y of floors) if (y > h.y) slab(m, F, 0, len, y + y0, y + y1, 0, d, s);
    };
  if (kind === 'class' || kind === 'library') {
    if (L < 2) posts(0.16, 0.17, trim);
    if (L < 2) bands(0.1, -0.35, 0.02, trim);
    if (kind === 'library') slab(m, F, -1.1, len + 1.1, T - 0.72, T + 0.03, 0, 1.1, 'white');
  } else if (kind === 'plain') {
    if (L < 2) for (const o of holes) if (!o.door && o.back !== 'dark') slab(m, F, o.a - o.w - 0.06, o.a + o.w + 0.06, o.y - 0.09, o.y, 0, 0.09, 'white', !L);
  } else if (kind === 'lycee') {
    if (L < 2) posts(0.14, 0.05, 'dark', h.y, T);
    if (L < 2) bands(0.1, -0.3, -0.05, 'dark');
  } else if (kind === 'fins') {
    if (len < 12) return;
    const k = Math.round(len / 1.35),
      y0 = h.y + h.f - 0.15;
    for (const y of [...floors.slice(1), top(h)]) slab(m, F, 0, len, y - 0.2, y + 0.02, 0, 1.15, skin);
    for (let i = 0; i <= k; i++) {
      const a = Math.min(len - 0.06, Math.max(0.06, (i * len) / k));
      slab(m, F, a - 0.1, a + 0.1, y0, top(h), L < 2 ? 0.5 : 1.1, 1.35, 'cream', false);
    }
    if (!L) for (const y of floors.slice(1)) for (const e of [0.45, 0.9]) slab(m, F, 0, len, y + e, y + e + 0.04, 1.0, 1.04, 'zinc', false);
  } else if (kind === 'bands') {
    for (const q of parts) {
      if (q.what !== 'rooms') continue;
      const k = Math.max(1, Math.round((q.b - q.a) / (2 * bay)));
      if (L < 2) for (let i = 0; i <= k; i++) slab(m, F, Math.max(q.a, q.a + ((q.b - q.a) * i) / k - 0.28), Math.min(q.b, q.a + ((q.b - q.a) * i) / k + 0.28), h.y + h.f, T + (h.attic ? 0.9 : 0), 0, 0.22, 'block');
      for (const y of floors) if (L < 2) slab(m, F, q.a, q.b, y + foot + tall + 0.38, y + foot + tall + 0.46, 0, 0.14, 'slab', false);
      /* a canopy over the ground floor */ slab(m, F, q.a, q.b, h.y + h.f - 0.25, h.y + h.f + 0.05, 0, 1.6, 'block');
    }
  } else if (kind === 'hall') {
    if (L < 2) posts(0.3, 0.2, trim);
  } else if (kind === 'ribbon') {
    for (const y of floors) slab(m, F, 0, len, y + foot + tall, y + foot + tall + 0.35, 0, 0.55, 'white');
  } else if (kind === 'modern') {
    if (L < 2) posts(0.35, 0.09, 'zinc', h.y + 0.3);
  } else if (kind === 'curtain') {
    if (L < 2) posts(0.14, 0.07, 'white');
  } else if (kind === 'grid') {
    /* the sunshade: fins two to a bay, slats between them, a hand clear of the glass */
    for (let i = 0; i < 2 * n + 1; i++) {
      const a = a0 + (i / 2 - 0.5) * bay;
      if (a > 0.2 && a < len - 0.2) slab(m, F, a - 0.07, a + 0.07, h.y + 3.7, T - 0.3, 0.35, 1.15, 'white');
    }
    for (const y of floors.slice(1))
      for (const e of L < 2 ? [0, h.f / 3, (h.f * 2) / 3] : [0]) slab(m, F, 0.2, len - 0.2, y + e - 0.07, y + e + 0.07, 0.35, 1.1, 'white');
  } else if (kind === 'dorm' && len > 15) {
    /* balconies, two rooms to each */
    for (const y of floors.slice(1))
      for (let i = 0; i + 1 < n; i += 3) {
        const a = a0 + i * bay - 1.3,
          b = a0 + (i + 1) * bay + 1.3;
        slab(m, F, a, b, y - 0.16, y + 0.02, 0, 1.15, 'white');
        slab(m, F, a, b, y + 0.02, y + 0.95, 1.05, 1.15, (i / 3 + Math.round(y)) % 4 ? 'cream' : 'block');
        if (L < 2) for (const e of [a, b - 0.1]) slab(m, F, e, e + 0.1, y + 0.02, y + 0.95, 0, 1.06, 'cream');
      }
  }
  if (!L && look !== 'grid' && look !== 'modern' && look !== 'plain' && look !== 'lycee' && look !== 'fins')
    for (let i = 0; i <= n; i += 5) {
      const a = Math.max(0.3, a0 + (i - 0.5) * bay + 0.24);
      if (a < len - 0.3 && free(a, 0.1, h.y)) slab(m, F, a, a + 0.11, h.y, T - 0.35, 0.02, 0.13, 'zinc');
    }
}
/** Rows of skylights over a hall: glass to the north, sheets down to the next. */
function teeth(m: Mesh, h: House) {
  const r = ring(h.p),
    y = top(h),
    long = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]) > Math.hypot(r[2][0] - r[1][0], r[2][1] - r[1][1]),
    q = long ? r : [r[1], r[2], r[3], r[0]],
    /* q0 to q1 and q3 to q2 run along */ flip = Math.abs(q[1][0] - q[0][0]) > Math.abs(q[1][1] - q[0][1]) ? q[1][0] < q[0][0] : q[1][1] > q[0][1],
    len = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]),
    n = Math.round(len / 9),
    up = 2.1,
    at = (t: number, side: number, e: number): V => {
      const u = flip ? 1 - t : t,
        [A, B] = side ? [q[3], q[2]] : [q[0], q[1]];
      return [A[0] + (B[0] - A[0]) * u, y + e, A[1] + (B[1] - A[1]) * u];
    },
    wide = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]),
    face = (c: [V, V, V, V], uv: number[], s: Skin, ao = 1) =>
      flip ? m.quad([c[1], c[0], c[3], c[2]], [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]], s, ao) : m.quad(c, uv, s, ao);
  for (let i = 0; i < n; i++) {
    const a = i / n,
      b = (i + 1) / n,
      g = Math.round(wide / 3.2);
    face(
      [at(a, 1, 0), at(a, 0, 0), at(a, 0, up), at(a, 1, up)],
      [i * 31 + 0.01, 0, i * 31 + g - 0.01, 0, i * 31 + g - 0.01, 1, i * 31 + 0.01, 1],
      'office',
      0.9,
    );
    face([at(a, 1, up), at(a, 0, up), at(b, 0, 0), at(b, 1, 0)], [0, 0, wide, 0, wide, len / n, 0, len / n], 'tin');
    for (const s of [0, 1]) {
      const c: [V, V, V, V] = s ? [at(b, 1, 0), at(a, 1, 0), at(a, 1, up), at(b, 1, 0.02)] : [at(a, 0, 0), at(b, 0, 0), at(b, 0, 0.02), at(a, 0, up)];
      face(c, [0, 0, 4, 0, 4, 2, 0, 2], 'white', 0.9);
    }
  }
}
function sheets(m: Mesh, h: House) {
  const { v, i, e } = h.hip!,
    y = top(h),
    s = (h.sheet ?? (Math.round(h.t[0]) % 3 ? 'tin' : 'zinc')) as Skin,
    at = (k: number): V => [v[k * 3], y + (h.slope ?? SLOPE) * Math.min(DEEP, v[k * 3 + 2]), v[k * 3 + 1]];
  for (let t = 0; t < i.length; t += 3) {
    const c = [at(i[t]), at(i[t + 1]), at(i[t + 2])],
      [a, b, d] = c,
      u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
      n: V = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
      l = Math.hypot(...n),
      /* seams run down the slope */ f = Math.hypot(n[0], n[2]),
      [cx, cz] = f > 0.02 * l ? [-n[2] / f, n[0] / f] : [1, 0];
    m.i.push(...c.map((q) => m.v(q, [n[0] / l, n[1] / l, n[2] / l], q[0] * cx + q[2] * cz, -q[0] * cz + q[2] * cx, s)));
  }
  for (const r of e.map(ring))
    r.forEach((A, k) => {
      const B = r[(k + 1) % r.length],
        F = plane(A, B);
      if (F.len < 0.3) return;
      m.quad([F(0, y - 0.24, 0), F(F.len, y - 0.24, 0), F(F.len, y + 0.02, 0), F(0, y + 0.02, 0)], [0, 0, F.len, 0, F.len, 0.26, 0, 0.26], 'white');
      if (m.lod < 2)
        m.quad([F(0, y - 0.24, -0.7), F(F.len, y - 0.24, -0.7), F(F.len, y - 0.24, 0), F(0, y - 0.24, 0)], [0, 0, F.len, 0, F.len, 0.7, 0, 0.7], 'cream', 0.55);
    });
}
/** Stair house and water tanks on a flat roof, its parapet from inside. */
function deck(m: Mesh, h: House) {
  const y = top(h),
    T = y + rim(h),
    R = [h.p, ...h.c].map(ring);
  if (h.brim) {
    /* a flat slab far over the walls, on ribs of steel */ const out = inset(R[0], -h.brim);
    out.forEach((A, i) => {
      const j = (i + 1) % out.length,
        F = plane(A, out[j]),
        [a, b] = [R[0][i], R[0][j]];
      if (F.len < 0.3) return;
      m.quad([F(0, y - 0.1, 0), F(F.len, y - 0.1, 0), F(F.len, y + 0.45, 0), F(0, y + 0.45, 0)], [0, 0, F.len, 0, F.len, 0.55, 0, 0.55], 'limed');
      m.quad([[a[0], y - 0.1, a[1]], [b[0], y - 0.1, b[1]], [out[j][0], y - 0.1, out[j][1]], [A[0], y - 0.1, A[1]]], [0, 0, F.len, 0, F.len, h.brim!, 0, h.brim!], 'cream', 0.5);
      if (m.lod > 1) return;
      const W = plane(a, b),
        n = Math.floor(W.len / 3);
      for (let k = 0; k <= n; k++) slab(m, W, (k * W.len) / Math.max(1, n) - 0.05, (k * W.len) / Math.max(1, n) + 0.05, y - 0.4, y - 0.1, 0, h.brim! - 0.3, 'dark', false);
    });
    m.flat(out, y + 0.45, 'limed', 0.95);
    return;
  }
  if (h.attic) {
    for (const r of R) {
      const out = inset(r, -1.1);
      r.forEach((A, i) => {
        const j = (i + 1) % r.length,
          [a, b, B] = [out[i], out[j], r[j]],
          t = y + h.attic!,
          l = Math.hypot(B[0] - A[0], B[1] - A[1]);
        if (l < 0.3) return;
        m.quad([[A[0], y, A[1]], [B[0], y, B[1]], [b[0], t, b[1]], [a[0], t, a[1]]], [0, 0, l, 0, l, h.attic!, 0, h.attic!], 'block');
        m.quad([[a[0], t, a[1]], [b[0], t, b[1]], [B[0], t, B[1]], [A[0], t, A[1]]], [0, 0, l, 0, l, 1.1, 0, 1.1], 'slab');
        m.quad([[B[0], y, B[1]], [A[0], y, A[1]], [A[0], t, A[1]], [B[0], t, B[1]]], [0, 0, l, 0, l, h.attic!, 0, h.attic!], 'limed', 0.85);
      });
    }
  } else for (const r of R) {
    const inn = inset(r, 0.3);
    r.forEach((A, i) => {
      const B = r[(i + 1) % r.length],
        [a, b] = [inn[i], inn[(i + 1) % r.length]],
        F = plane(b, a);
      if (F.len < 0.3) return;
      if (m.lod < 3) m.sheet(F, 0, F.len, y, T, { skin: 'limed', ao: 0.85 });
      m.quad(
        [
          [A[0], T, A[1]],
          [B[0], T, B[1]],
          [b[0], T, b[1]],
          [a[0], T, a[1]],
        ],
        [0, 0, F.len, 0, F.len, 0.3, 0, 0.3],
        'white',
      );
    });
  }
  if (h.flat) for (let q = 0; q < h.flat.length; q += 6) m.flat(ring(h.flat.slice(q, q + 6)), y, 'yard', 0.95);
  else m.flat(R[0], y, 'yard', 0.95);
  const [x, z, turn] = h.t,
    [c, s] = [Math.cos(turn), Math.sin(turn)],
    at = (a: number, b: number): P => [x + a * c - b * s, z + a * s + b * c],
    ok = (a: number, b: number) => inside(h.p, ...at(a, b)) && !h.c.some((q) => inside(q, ...at(a, b)));
  for (const a of h.look === 'grid' ? [] : [0, 26, -26]) {
    if (![-4, 4].every((e) => ok(a + e, 2) && ok(a + e, -2))) continue;
    prism(m, [at(a - 2.4, -1.7), at(a + 2.4, -1.7), at(a + 2.4, 1.7), at(a - 2.4, 1.7)], {
      y0: y,
      roof: y + 2.5,
      top: y + 2.7,
      skin: h.skin as Skin,
      roofSkin: 'yard',
    });
    if (m.lod < 2)
      for (const e of [3.4, 5])
        if (ok(a + e, 0))
          lathe(
            m,
            at(a + e, 0),
            y,
            [
              [0.62, 0],
              [0.62, 1.35],
              [0.2, 1.55],
              [0.02, 1.55],
            ],
            e > 4 ? 'zinc' : 'blue',
            [14, 8][m.lod],
          );
  }
}
/** Letters in a skin, or of light: `glow:red`. */
const paint = (s = 'blue') => (s.startsWith('glow:') ? { hue: s.slice(5) as keyof typeof HUE } : { skin: s as Skin });
/** Plain letters under the roof, or over the door where the wall is low. */
function name(m: Mesh, h: House) {
  const [x, z] = h.at ?? [h.d[0], h.d[1]],
    g = gate(h, x, z),
    F = plane(g.A, g.B),
    text = h.sign![0],
    size = Math.min(h.tall ?? 0.8, (g.len - 1) / (text.length * 0.86)),
    w = across(text, size),
    a = Math.min(g.len - w - 0.4, Math.max(0.4, g.a - w / 2)),
    y = h.n > 1 ? h.y + (h.n - 1) * h.f - size / 2 + 0.15 : h.y + h.f - size - 0.1;
  /* a plain board behind it: letters over windows can't be read */ slab(m, F, a - 0.3, a + w + 0.3, y - 0.28, y + size + 0.28, 0, 0.24, (h.sign![2] ?? 'white') as Skin);
  letters(m, F, text, a, y, size, { d: 0.32, ...paint(h.sign![1]) });
}
function house(m: Mesh, h: House) {
  m.seed = Math.round(Math.abs(h.t[0] * 7 + h.t[1] * 3)) % 250;
  for (const [i, r] of [h.p, ...h.c].map(ring).entries()) {
    r.forEach((A, k) => {
      const B = r[(k + 1) % r.length];
      if (Math.hypot(B[0] - A[0], B[1] - A[1]) > 0.05) walls(m, h, A, B, i > 0);
    });
    const out = inset(r, -0.07);
    out.forEach((A, k) => {
      const B = out[(k + 1) % r.length],
        F = plane(A, B);
      if (F.len < 0.05) return;
      m.sheet(F, 0, F.len, h.lo, h.y, { skin: 'yard', foot: h.y - 0.35 });
      if (m.lod < 2) m.quad([F(0, h.y, 0), F(F.len, h.y, 0), F(F.len, h.y, -0.08), F(0, h.y, -0.08)], [0, 0, F.len, 0, F.len, 0.1, 0, 0.1], 'yard');
    });
  }
  /* the mosque of the campus: a small bright dome on its roof */ if (h.id === 'w870838804') {
    const y = top(h) + SLOPE * DEEP - 1.2;
    lathe(
      m,
      [h.t[0], h.t[1]],
      y,
      [
        [3.5, 0],
        [3.5, 1.5],
        [3.75, 1.6],
        [3.7, 2.6],
        [3, 4.1],
        [1.6, 5.1],
        [0.25, 5.5],
        [0.1, 6.6],
        [0.01, 6.7],
      ],
      'white',
      [24, 16, 10, 7][m.lod],
    );
  }
  if (h.sign) name(m, h);
  if (h.roof === 'hip') sheets(m, h);
  else if (h.roof === 'saw') teeth(m, h);
  else deck(m, h);
}
/** A pitch: football goals (on a lawn, or on `dirt`), basketball hoops, or hoops over a painted floor. */
export interface Field {
  x: number;
  y: number;
  z: number;
  /** the way it runs, half its length and breadth */ a: number;
  l: number;
  b: number;
  kind: string;
}
function field(m: Mesh, f: Field) {
  const [c, s] = [Math.cos(f.a), Math.sin(f.a)],
    at = (u: number, v: number): P => [f.x + u * c - v * s, f.z + u * s + v * c];
  if (f.kind === 'floor') {
    const q = [at(-f.l - 2, -f.b - 2), at(f.l + 2, -f.b - 2), at(f.l + 2, f.b + 2), at(-f.l - 2, f.b + 2)] as P[],
      y = f.y + 0.05;
    m.quad(q.map(([x, z]) => [x, y, z] as V).reverse() as [V, V, V, V], [-f.l - 2, f.b + 2, f.l + 2, f.b + 2, f.l + 2, -f.b - 2, -f.l - 2, -f.b - 2], 'court');
  }
  if (m.lod > 2) return;
  for (const e of [-1, 1]) {
    const F = (e < 0 ? plane(at(-f.l, -5), at(-f.l, 5)) : plane(at(f.l, 5), at(f.l, -5))) as Face,
      put = (a0: number, a1: number, y0: number, y1: number, d0: number, d1: number, k: Skin) => box(m, F, a0, a1, d0, d1, f.y + y0, f.y + y1, k);
    if (f.kind === 'football' || f.kind === 'dirt') {
      for (const a of [1.3, 8.6]) put(a, a + 0.1, -0.4, 2.44, 0, 0.1, 'white');
      put(1.3, 8.7, 2.44, 2.54, 0, 0.1, 'white');
    } else {
      put(4.92, 5.08, -0.4, 3.2, -1, -0.84, 'zinc');
      put(4.96, 5.04, 3.05, 3.15, -1, 1.1, 'zinc');
      put(4.1, 5.9, 2.9, 3.95, 1.1, 1.15, 'white');
      put(4.77, 5.23, 3.04, 3.07, 1.15, 1.6, 'orange');
    }
  }
}
/** The tomb of Sayed Jamaluddin Afghan: a white roof on tall pillars over a dark stone, on a paved square behind a railing. */
export const TOMB = { ring: [224, 1027, 247.5, 1022, 252.9, 1047.5, 229.4, 1052.5], x: 242, z: 1037, turn: -0.21, y: 26.9, lo: 24.4, tall: 11.5, fence: 2.5 };
export function tomb(m: Mesh) {
  const T = TOMB,
    R = ring(T.ring).reverse(),
    [c, s] = [Math.cos(T.turn), Math.sin(T.turn)],
    at = (u: number, v: number): P => [T.x + u * c - v * s, T.z + u * s + v * c],
    block = (u: number, v: number, r: number, q: number, y0: number, y1: number, k: Skin) =>
      prism(m, [at(u - r, v - q), at(u + r, v - q), at(u + r, v + q), at(u - r, v + q)], { y0, roof: y1, skin: k, roofSkin: k });
  R.forEach((A, i) => {
    const F = plane(A, R[(i + 1) % 4]);
    m.sheet(F, 0, F.len, T.lo, T.y + 0.5, { skin: 'rubble' });
    m.sheet((a, y, d) => F(F.len - a, y, -0.35 - d), 0, F.len, T.y, T.y + 0.5, { skin: 'rubble' });
    m.quad([F(0, T.y + 0.5, 0), F(F.len, T.y + 0.5, 0), F(F.len, T.y + 0.5, -0.35), F(0, T.y + 0.5, -0.35)], [0, 0, F.len, 0, F.len, 0.35, 0, 0.35], 'marble');
    if (m.lod > 1) return;
    for (const y of [0.75, T.fence - 0.25]) slab(m, F, 0, F.len, T.y + y, T.y + y + 0.05, -0.2, -0.15, 'dark');
    for (let a = 0.08; a < F.len; a += m.lod ? 0.64 : 0.32) slab(m, F, a - 0.022, a + 0.022, T.y + 0.5, T.y + T.fence, -0.19, -0.165, 'dark', !m.lod);
  });
  m.flat(R, T.y, 'tile', 0.95);
  for (let i = 0; i < 3; i++) block(0, 0, 5 - i * 0.35, 5 - i * 0.35, T.y, T.y + (i + 1) * 0.16, 'marble');
  const y = T.y + 0.48;
  for (const u of [-3, 3]) for (const v of [-3, 3]) block(u, v, 0.42, 0.42, y, T.y + T.tall - 0.9, 'marble');
  block(0, 0, 4, 4, T.y + T.tall - 0.9, T.y + T.tall, 'white');
  block(0, 0, 0.75, 1.5, y, y + 1, 'dark');
}
/** A yard wall with a coping, or an iron fence. */
function wall(m: Mesh, r: Ring, i: number) {
  const q = r.s,
    A: V = [q[i], q[i + 1], q[i + 2]],
    B: V = [q[i + 3], q[i + 4], q[i + 5]];
  if (r.kind === 'fence') return fence(m, A, B, { h: r.h - 0.6, wall: r.skin as Skin, pier: 4 });
  const f = plane([A[0], A[2]], [B[0], B[2]]),
    F: Face = (a, y, d) => f(a, y + A[1] + ((B[1] - A[1]) * a) / f.len, d),
    back: Face = (a, y, d) => F(f.len - a, y, -d),
    s = r.skin as Skin;
  for (const G of [F, back]) m.quad([G(0, -0.5, 0.12), G(f.len, -0.5, 0.12), G(f.len, r.h, 0.12), G(0, r.h, 0.12)], [0, 0, f.len, 0, f.len, r.h + 0.5, 0, r.h + 0.5], s);
  slab(m, F, -0.05, f.len + 0.05, r.h, r.h + 0.1, -0.2, 0.2, 'slab');
  if (m.lod < 3) m.quad([back(0, r.h, 0.2), back(f.len, r.h, 0.2), back(f.len, r.h + 0.1, 0.2), back(0, r.h + 0.1, 0.2)], [0, 0, f.len, 0, f.len, 0.1, 0, 0.1], 'slab');
}
/** Two piers and two leaves of steel; its name on a board over the way through. */
function way(m: Mesh, g: Gate) {
  const [c, s] = [Math.cos(g.a), Math.sin(g.a)],
    at = (u: number, v: number): P => [g.x + u * c - v * s, g.z + u * s + v * c],
    h = g.h + 0.35;
  for (const e of [-1, 1]) {
    const u = (e * g.w) / 2;
    prism(m, [at(u - 0.3, -0.3), at(u + 0.3, -0.3), at(u + 0.3, 0.3), at(u - 0.3, 0.3)], { y0: g.y - 0.5, roof: g.y + h, top: g.y + h + 0.12, skin: g.skin as Skin, roofSkin: 'slab' });
    if (m.lod > 2) continue;
    const r = g.w / 2 - 0.32,
      hinge = (e * (g.w - 0.64)) / 2,
      [p, q] = g.open ? [at(hinge, 0), at(hinge, r * (g.in ?? 1))] : [at(hinge, 0), at(hinge - e * (r - 0.02), 0)],
      F = plane(p, q);
    slab(m, F, 0, F.len, g.y + 0.06, g.y + g.h - 0.15, -0.03, 0.03, 'zinc');
    m.quad([F(F.len, g.y + 0.06, -0.03), F(0, g.y + 0.06, -0.03), F(0, g.y + g.h - 0.15, -0.03), F(F.len, g.y + g.h - 0.15, -0.03)], [0, 0, F.len, 0, F.len, g.h, 0, g.h], 'zinc');
  }
  if (!g.sign) return;
  const T = g.sign[0],
    size = Math.min(0.55, (g.w - 0.5) / (T.length * 0.86)),
    w = across(T, size),
    y = g.y + Math.max(h + 0.15, 4.1);
  for (const e of [-1, 1]) {
    const F = plane(at((e * -g.w) / 2, 0), at((e * g.w) / 2, 0)),
      n = F.len;
    slab(m, F, -0.3, n + 0.3, y, y + size + 0.5, -0.12, 0.12, (g.sign[2] ?? 'white') as Skin);
    if (e < 0) for (const a of [-0.1, n - 0.1]) slab(m, F, a, a + 0.2, g.y + h, y, -0.1, 0.1, g.skin as Skin);
    letters(m, F, T, (n - w) / 2, y + 0.25, size, { d: 0.19, ...paint(g.sign[1]) });
  }
}
/** What stops people at a fence or a shut gate: from, to, height. */
export const railsOf = (walls: Ring[] = [], gates: Gate[] = []): [V, V, number][] => [
  ...walls
    .filter((r) => r.kind === 'fence')
    .flatMap((r) =>
      Array.from({ length: r.s.length / 6 }, (_, i): [V, V, number] => [[r.s[i * 6], r.s[i * 6 + 1] - 0.5, r.s[i * 6 + 2]], [r.s[i * 6 + 3], r.s[i * 6 + 4] - 0.5, r.s[i * 6 + 5]], r.h + 0.5]),
    ),
  ...gates
    .filter((g) => !g.open)
    .map((g): [V, V, number] => {
      const [c, s] = [(Math.cos(g.a) * g.w) / 2, (Math.sin(g.a) * g.w) / 2];
      return [[g.x - c, g.y - 0.5, g.z - s], [g.x + c, g.y - 0.5, g.z + s], g.h + 0.5];
    }),
];
/** The houses, pitches, walls and gates of a site in squares of 330 m: each is one mesh. `more` draws what only this site has; it asks `has` whether a spot lies in the square at hand. */
export function kit(houses: House[], fields: Field[], MID: P, more?: { at: P[]; draw(m: Mesh, has: (x: number, z: number) => boolean): void }, walls: Ring[] = [], gates: Gate[] = []) {
  const key = (x: number, z: number) => `${Math.round((x - MID[0]) / 330)} ${Math.round((z - MID[1]) / 330)}`,
    of = (h: House) => key(h.t[0], h.t[1]),
    part = (r: Ring, i: number) => key((r.s[i] + r.s[i + 3]) / 2, (r.s[i + 2] + r.s[i + 5]) / 2),
    steps = (r: Ring) => Array.from({ length: r.s.length / 6 }, (_, i) => i * 6),
    BLOCKS = [
      ...new Set([
        ...houses.map(of),
        ...fields.map((f) => key(f.x, f.z)),
        ...walls.flatMap((r) => steps(r).map((i) => part(r, i))),
        ...gates.map((g) => key(g.x, g.z)),
        ...(more?.at ?? []).map(([x, z]) => key(x, z)),
      ]),
    ];
  return {
    BLOCKS,
    MID,
    build(b: string, lod: Lod): Built {
      const m = new Mesh(lod, MID);
      for (const h of houses) if (of(h) === b) house(m, h);
      for (const f of fields) if (key(f.x, f.z) === b) field(m, f);
      for (const r of walls) for (const i of steps(r)) if (part(r, i) === b) wall(m, r, i);
      for (const g of gates) if (key(g.x, g.z) === b) way(m, g);
      more?.draw(m, (x, z) => key(x, z) === b);
      return m.data();
    },
  };
}
