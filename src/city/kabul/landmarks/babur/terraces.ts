/** The terraces of Babur's Gardens: stone walls with slab tops, the beds and slab paths on their edge, stairs, the marble water channel with its pools, the reservoir. */
import { mix, plane, stair, type Mesh, type P, type Skin } from '../../../brick/mesh';
import { band, block, floor, type Height } from './kit';
import { DECK, level, lower, MARBLE, northAt, PATHS, PAVED, POOL, slabs, southAt, TERRACES, upper } from './plan';
/** what the mesh lies above the ground, so that the two never fight */
const UP = 0.05,
  COPE = 0.12;
interface Cut {
  v0: number;
  v1: number;
  kind: 'bed' | 'lawn' | 'slab' | 'stairs' | 'none';
}
/** A retaining wall that looks down the garden at s, from v0 to v1. */
function retain(m: Mesh, s: number, v0: number, v1: number, lo: Height, hi: (s: number, v: number) => number, skin: Skin = 'dry') {
  const F = plane([s, v0], [s, v1]),
    y = (h: Height) => (a: number) => (typeof h === 'number' ? h : h(s, v0 + a));
  m.seed += 11;
  m.sheet(F, 0, F.len, y(lo)(0), y(hi)(0), { skin, base: (a) => y(lo)(a) - 0.4, crest: (a) => y(hi)(a) + UP, foot: y(lo)(0), step: 60 });
}
function cope(m: Mesh, s: number, v0: number, v1: number, hi: (s: number, v: number) => number) {
  const y = (_: number, v: number) => hi(s, v) + COPE;
  if (m.lod < 3) block(m, s - 0.07, s + 0.5, v0, v1, (_, v) => hi(s, v) - 0.02, y, 'slab', 'slab', 'ns');
}
/** Wall, slab top, bed or path behind it, stairs before it. */
function terrace(m: Mesh, s: number, lo: (s: number, v: number) => number, hi: (s: number, v: number) => number, cuts: Cut[], paved: boolean) {
  for (const { v0, v1, kind } of cuts) {
    if (kind === 'none') continue;
    retain(m, s, v0, v1, lo, hi);
    cope(m, s, v0, v1, hi);
    const y = (_: number, v: number) => hi(s, v) + UP;
    /* the photos show lawn beside the water, up to the walls' tops */ if (kind === 'lawn') floor(m, s + 0.5, s + DECK, v0, v1, y, 'lawn');
    else if (kind !== 'bed') floor(m, s + 0.5, s + DECK + 0.02, v0, v1, (_, v) => hi(s, v) + UP + 0.02, 'flag');
    else {
      const e = paved ? s + 2.9 : s + 0.5;
      if (paved) floor(m, s + 0.5, e, v0, v1, (_, v) => hi(s, v) + UP + 0.02, 'flag');
      floor(m, e, s + DECK, v0, v1, y, 'earth');
      /* a low hedge where bed and lawn meet */ if (m.lod < 3) block(m, s + DECK - 0.42, s + DECK + 0.06, v0 + 0.15, v1 - 0.15, (_, v) => hi(s, v) - 0.1, (_, v) => hi(s, v) + 0.42, 'hedge');
    }
    if (kind === 'stairs') {
      const v = (v0 + v1) / 2,
        a = lo(s, v) + 0.06,
        b = hi(s, v) + COPE,
        run = Math.round((b - a) / 0.165) * 0.31;
      stair(m, [s - run, v] as P, [s, v] as P, v1 - v0 - 0.1, a, b, { skin: 'flag', side: 'dry', foot: a - 0.4 });
    }
  }
}
function cutsAt(v0: number, v1: number, stairs: [number, number][], more: Cut[] = []): Cut[] {
  const l = [...stairs.map(([v, w]) => ({ v0: v - w - 0.05, v1: v + w + 0.05, kind: 'stairs' as const })), ...more].sort((a, b) => a.v0 - b.v0),
    o: Cut[] = [];
  let a = v0;
  for (const c of l) {
    if (c.v0 > a + 0.01) o.push({ v0: a, v1: c.v0, kind: 'bed' });
    o.push(c);
    a = c.v1;
  }
  if (v1 > a) o.push({ v0: a, v1, kind: 'bed' });
  return o;
}
/** Half of the channel's water, and of its marble with it. */
const W = 0.375,
  E = 0.82;
/** Water as rectangles s0, s1, v0, v1, height, and its falls: s, half width, top, foot. */
export function waters() {
  const flat: number[][] = [],
    falls: number[][] = [];
  TERRACES.slice(0, 13).forEach(([s], i) => {
    const hi = lower(s + 1, 0),
      lo = lower(s - 1, 0),
      end = i < 12 ? TERRACES[i + 1][0] : 241.6;
    flat.push([s - 0.06, end - (i < 12 && pool(i + 1) ? 2.35 : 0), -W, W, hi + 0.08]);
    falls.push([s - 0.075, W, hi + 0.08, lo + (pool(i) ? 0.1 : 0.05)]);
    if (pool(i)) flat.push([s - 2.35, s - 0.02, -2.3, 2.3, lo + 0.1]);
  });
  flat.push([-0.2, 2.55, -W, W, lower(1, 0) + 0.08], [-2.7, -0.6, -1.6, 1.6, lower(0, 0) + 0.1]);
  flat.push([POOL.s0, POOL.s1, POOL.v0, POOL.v1, POOL.water]);
  flat.push([-62.9, -47.7, 99.1, 133.4, 17.62]);
  return { flat, falls };
}
/** Eight walls have a pool at their foot (guess which: those of the slab paths). */
const pool = (i: number) => i % 2 === 0 || i === 11;
function channel(m: Mesh, s0: number, s1: number, y: number) {
  for (const k of [-1, 1]) block(m, s0, s1, Math.min(k * W, k * E), Math.max(k * W, k * E), y - 0.15, y + 0.17, 'block');
  floor(m, s0, s1, -W, W, y + 0.015, 'slab', 0.6);
}
function basin(m: Mesh, s0: number, s1: number, v: number, y: number, gap: boolean) {
  const r = 0.38,
    h = 0.24;
  block(m, s0 - r, s1, -v - r, -v, y - 0.2, y + h, 'block');
  block(m, s0 - r, s1, v, v + r, y - 0.2, y + h, 'block');
  if (gap) for (const k of [-1, 1]) block(m, s0 - r, s0, Math.min(k * W, k * v), Math.max(k * W, k * v), y - 0.2, y + h, 'block');
  else block(m, s0 - r, s0, -v, v, y - 0.2, y + h, 'block');
  floor(m, s0, s1, -v, v, y + 0.02, 'slab', 0.6);
}
export function lowerPart(m: Mesh, from: number, to: number) {
  for (let i = from; i < to; i++) {
    const [s] = TERRACES[i],
      lo = (_: number, v: number) => lower(s - 0.01, v),
      hi = (_: number, v: number) => lower(s + 0.01, v),
      mid: Cut[] =
        i < 13
          ? [
              { v0: -12.2, v1: -E, kind: slabs(i) ? 'slab' : 'lawn' },
              { v0: -E, v1: E, kind: 'none' },
              { v0: E, v1: 12.3, kind: slabs(i) ? 'slab' : 'lawn' },
            ]
          : [
              { v0: -20.3, v1: -16.7, kind: 'stairs' },
              { v0: -16.7, v1: 15.6, kind: 'none' },
              { v0: 15.6, v1: 18.4, kind: 'stairs' },
            ];
    terrace(m, s, lo, hi, cutsAt(northAt(s) + 0.3, southAt(s) - 0.3, i < 13 ? PATHS : [PATHS[0], PATHS[3]], mid), slabs(i));
    if (i > 12) continue;
    /* the lip over which the water falls */ const a = lower(s - 0.01, 0),
      b = lower(s + 0.01, 0),
      end = i < 12 ? TERRACES[i + 1][0] : 240;
    const F = plane([s - 0.05, -E], [s - 0.05, E]);
    m.sheet(F, 0, F.len, a - 0.2, b + 0.02, { skin: 'block' });
    for (const k of [-1, 1]) floor(m, s - 0.05, s + DECK, Math.min(k * W, k * E), Math.max(k * W, k * E), b + 0.02, 'block');
    channel(m, s - 0.05, end - (i < 12 && pool(i + 1) ? 2.35 + 0.38 : 0), b);
    if (pool(i)) basin(m, s - 2.35, s - 0.02, 2.3, a, true);
  }
  if (from === 0) {
    const y = lower(0, 0);
    channel(m, -0.22, 4.9 - 2.73, y);
    basin(m, -2.7, -0.6, 1.6, y, false);
    block(m, -0.6, -0.22, -1.98, -W, y - 0.2, y + 0.24, 'block');
    block(m, -0.6, -0.22, W, 1.98, y - 0.2, y + 0.24, 'block');
  }
  if (to > 12) {
    const y = lower(240, 0);
    block(m, 240, 241.8, -1.4, 1.4, y - 0.2, y + 0.24, 'block');
  }
  /* a bed along the foot of the south wall; the ground's samples dip there */ for (let i = Math.max(3, from); i < Math.min(13, to); i++) {
    const [a, b] = [TERRACES[i][0] + DECK, TERRACES[i + 1][0]];
    if (m.lod < 3) m.flat([[a, southAt(a) - 3], [b, southAt(b) - 3], [b, southAt(b) - 0.2], [a, southAt(a) - 0.2]], (s, v) => lower(s, v) + 0.04, 'earth');
  }
}
/** The upper garden: walls at 270, 288, 319, 345 and 358 with stairs on the path to the tomb. */
export function upperPart(m: Mesh) {
  const at = (s: number, v0: number, v1: number, stairs: [number, number][], more: Cut[] = []) =>
    terrace(m, s, (_, v) => upper(s - 0.01, v), (_, v) => upper(s + 0.01, v), cutsAt(v0, v1, stairs, more), s === 319);
  at(270, -52, 70.4, [[11.4, 1], [50.6, 1.5]]);
  at(288, -52, 76.8, [[11.4, 1], [72.35, 1.3]]);
  at(319, -20.4, 48, [[11.4, 1.5]], [{ v0: -3.3, v1: -1, kind: 'slab' }]);
  at(345, -56.4, 52.6, [[11.4, 1]]);
  at(358, -57.2, 52.6, [[11.4, 1]]);
  /* beside the reservoir and above the palace's lawn */ terrace(m, 324, () => 43.6, () => 46, [{ v0: -51.6, v1: -20.4, kind: 'bed' }], false);
  const F = plane([319, 48], [329.2, 48]),
    G = plane([324, -20.4], [319, -20.4]);
  m.sheet(F, 0, F.len, 42.8, 46.05, { skin: 'dry' });
  m.sheet(G, 0, G.len, 42.8, 46.05, { skin: 'dry' });
  band(m, F, 0, F.len, 46, 46.12, 0.06, 'slab');
  floor(m, 319 + DECK, 329.2, 43, 48, 46.05, 'earth');
  /* the reservoir: rim of slabs, plastered inside */ const { s0, s1, v0, v1, rim } = POOL,
    r = 1.2;
  block(m, s0 - r, s0, v0 - r, v1 + r, 41, rim, 'dry', 'slab');
  block(m, s0, 324, v0 - r, v0, 42.5, rim, 'dry', 'slab', 'we');
  block(m, s0, 324, v1, v1 + r, 42.5, rim, 'dry', 'slab', 'we');
  block(m, s1, 324, v0, v1, 42.5, rim, 'dry', 'slab', 'ens');
  floor(m, s0, s1, v0, v1, 43.03, 'cement', 0.5);
  /* what the ground dips between the rim and the walls round it */ floor(m, 288 + DECK, s0 - r, -51, v1 + r, (s, v) => upper(s, v) + 0.03, 'earth');
  floor(m, 288 + DECK - 0.2, 326.6, v1 + r, -18.6, (s, v) => (s > 318.9 ? 43.24 : level(s, -18) + 0.04), 'earth');
}
/** Where the ground bends or steps: s, then v. */
const BENDS = [
  [-99, -36, -28, 264, 270, 288, 303, 319, 325, 999],
  [-999, 45.6, 999],
];
/** The part of a convex outline between two lines across one axis. */
const between = (p: P[], k: 0 | 1, lo: number, hi: number) =>
  [[lo, 1], [hi, -1]].reduce<P[]>(
    (q, [at, d]) =>
      q.flatMap((a, i) => {
        const b = q[(i + 1) % q.length],
          [x, y] = [(a[k] - at) * d, (b[k] - at) * d],
          t = x / (x - y),
          cut: P[] = x * y < 0 ? [[mix(a[0], b[0], t), mix(a[1], b[1], t)]] : [];
        return x >= 0 ? [a, ...cut] : cut;
      }),
    p,
  );
/** Every path, square and court, cut where the ground bends so that no grass comes through. */
export function paving(m: Mesh) {
  const [S, V] = BENDS,
    into = (x: number, l: number[], i: number) => Math.min(l[i + 1] - 0.01, Math.max(l[i] + 0.01, x));
  for (const [l, skin] of [[PAVED, 'flag'], [MARBLE, 'tile']] as const)
    for (const p of l)
      for (let i = 0; i + 1 < S.length; i++)
        for (let j = 0; j + 1 < V.length; j++) {
          const q = between(between(p as P[], 0, S[i], S[i + 1]), 1, V[j], V[j + 1]);
          if (q.length > 2) m.flat(q, (s, v) => level(into(s, S, i), into(v, V, j)) + 0.055, skin);
        }
}
