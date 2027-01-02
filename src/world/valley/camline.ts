/** Where street cameras stand on poles along the main roads of a city (City.cameras). Real: today's Kabul has surveillance cameras on poles along its main roads. A guess: every single place, the distances and the look, because no open map has them. Pure: the worker builds the poles, src/city/cameras.ts shows their red lights. */
import type { Road } from '../world';
import type { Spot } from './lampline';
/** Metres between two poles along a road, and the least between one and any other. */
const GAP = 160,
  APART = 120,
  /** a stretch longer than this without one gets one more */ EMPTY = 140,
  /** junctions nearer to each other than this are one crossing: a wide street has two halves */ ONE = 35,
  /** and a large one with an island in its middle is done with one pole */ WIDE = 80;
/** Tilt of the two cameras, and where they hang: height, metres along the road, metres towards it. */
export const TILT = 0.16,
  HANG = [0.17, 6.43, 0.7] as const,
  /** The small light below each lens, on the side `s` (1 or -1) along the road. */ EYE = (s: number): [number, number, number] => [
    s * (HANG[0] + 0.152 * Math.cos(TILT) - 0.045 * Math.sin(TILT)),
    HANG[1] - 0.152 * Math.sin(TILT) - 0.045 * Math.cos(TILT),
    HANG[2],
  ];
/** A straight piece of a line along main roads; dx, dz: its way. */
interface Seg {
  x: number;
  z: number;
  dx: number;
  dz: number;
  l: number;
  r: Road;
  /** 1: the line goes as the road is drawn, which on a one-way road is the way of the traffic; -1 against it */ f: 1 | -1;
}
/** One end of a road: it leaves the junction from here. */
interface End {
  r: Road;
  start: boolean;
}
const chance = (x: number, z: number, k = 0) => Math.abs(Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233 + k) * 43758.5453) % 1;
/** The pieces of a road from one of its ends. */
function segs({ r, start }: End) {
  const out: Seg[] = [],
    p = r.p;
  for (let q = 0; q < p.length - 3; q += 3) {
    const dx = p[q + 3] - p[q],
      dz = p[q + 5] - p[q + 2],
      l = Math.hypot(dx, dz);
    if (l > 0.01) out.push({ x: p[q], z: p[q + 2], dx: dx / l, dz: dz / l, l, r, f: 1 });
  }
  return start ? out : out.reverse().map((s) => ({ ...s, x: s.x + s.dx * s.l, z: s.z + s.dz * s.l, dx: -s.dx, dz: -s.dz, f: -1 as const }));
}
/** Every place for a pole as a list of spots, the best first: the tile takes the first that is free. dx, dz look at the road. */
export function camLines(all: Road[]): Spot[][] {
  const roads = all.filter((r) => /^(primary|secondary)$/.test(r.cls) && r.p.length > 3),
    at = new Map<number, End[]>(),
    out: Spot[][] = [],
    taken: [number, number][] = [],
    far = (x: number, z: number) => {
      let d = 1e9;
      for (const [a, b] of taken) d = Math.min(d, (a - x) ** 2 + (b - z) ** 2);
      return Math.sqrt(d);
    };
  for (const r of roads)
    for (const start of [true, false]) {
      const n = start ? r.a : r.b;
      (at.get(n) ?? at.set(n, []).get(n)!).push({ r, start });
    }
  /** On over every joint where only two roads meet. */
  const line = (e: End) => {
    const L = segs(e),
      used = new Set([e.r]);
    let end = e.start ? e.r.b : e.r.a;
    for (;;) {
      const o = at.get(end)!,
        next = o.length === 2 ? o.find((q) => !used.has(q.r)) : undefined;
      if (!next) return { L, used, end };
      used.add(next.r);
      L.push(...segs(next));
      end = next.start ? next.r.b : next.r.a;
    }
  };
  const on = (L: Seg[], s: number): Seg | null => {
    for (const q of L) {
      if (s <= q.l) return { ...q, x: q.x + q.dx * s, z: q.z + q.dz * s };
      s -= q.l;
    }
    return null;
  };
  const flat = roads.filter((r) => r.oneway).flatMap((r) => segs({ r, start: true }));
  /** The other half of a wide street, beside this point of one half. */
  const across = (q: Seg, near: Seg[]): Seg | null => {
    let best: Seg | null = null,
      d = 45;
    for (const o of near) {
      if ((o.dx * q.dx + o.dz * q.dz) * q.f > -0.8) continue;
      const t = (q.x - o.x) * o.dx + (q.z - o.z) * o.dz,
        w = Math.hypot(o.x + o.dx * t - q.x, o.z + o.dz * t - q.z);
      if (t >= 0 && t <= o.l && w > 4 && w < d) {
        d = w;
        best = { ...o, x: o.x + o.dx * t, z: o.z + o.dz * t };
      }
    }
    return best;
  };
  /** On the pavement to the right (1) or left (-1) of the way the line runs. */
  const beside = (q: Seg, s: number): Spot => {
    const off = q.r.w / 2 + 0.75;
    return { x: q.x - q.dz * s * off, z: q.z + q.dx * s * off, dx: q.dz * s, dz: -q.dx * s, r: chance(q.x, q.z) };
  };
  const put = (x: number, z: number, spots: Spot[]) => {
    taken.push([x, z]);
    out.push(spots);
  };
  /* crossings: junctions side by side from which main roads leave in three directions or more */ const forks = [...at].filter(([, L]) => L.length > 2).map(([n]) => n),
    spot = (n: number) => {
      const { r, start } = at.get(n)![0],
        o = start ? 0 : r.p.length - 3;
      return [r.p[o], r.p[o + 2]];
    },
    left = new Set(forks),
    crossed = new Set<number>();
  for (const f of forks) {
    if (!left.delete(f)) continue;
    const C = [f];
    for (const a of C)
      for (const b of left) {
        const [x, z] = spot(a),
          [u, v] = spot(b);
        if (Math.hypot(u - x, v - z) < ONE) (left.delete(b), C.push(b));
      }
    const own = new Set(C),
      arms = C.flatMap((n) => at.get(n)!.filter(({ r, start }) => !own.has(start ? r.b : r.a))),
      ways: number[] = [];
    for (const e of arms) {
      const { L } = line(e),
        q = on(L, 30) ?? L[L.length - 1],
        a = Math.atan2(q.x - L[0].x, q.z - L[0].z);
      if (!ways.some((b) => Math.cos(a - b) > 0.77)) ways.push(a);
    }
    if (ways.length < 3) continue;
    for (const n of C) crossed.add(n);
    const [x, z] = [0, 1].map((k) => C.reduce((s, n) => s + spot(n)[k], 0) / C.length),
      S: [number, Spot][] = [];
    if (far(x, z) < WIDE) continue;
    arms.forEach((e, i) => {
      const L = segs(e),
        turn = (i + Math.floor(chance(x, z) * arms.length)) % arms.length;
      for (let s = 4; s < 34; s += 3) {
        const q = on(L, s);
        if (q) for (const side of e.r.oneway ? [q.f] : [1, -1]) S.push([s + turn * 0.1, beside(q, side)]);
      }
    });
    put(x, z, S.sort((a, b) => a[0] - b[0]).map((q) => q[1]));
  }
  /** At s metres along a line; `odd`: across the street, so that they stand in turn on both sides. */
  const post = (L: Seg[], s: number, odd: boolean) => {
    const S: Spot[] = [],
      back: Spot[] = [],
      c = on(L, s)!,
      near = flat.filter((o) => Math.abs(o.x - c.x) < o.l + 75 && Math.abs(o.z - c.z) < o.l + 75);
    for (let k = 0; k < 17; k++) {
      const e = s + (k & 1 ? 1.5 : -1.5) * (k + (k & 1)),
        q = e < 0 ? null : on(L, e);
      if (!q) continue;
      const m = q.r.oneway ? across(q, near) : null,
        pair = q.r.oneway ? [beside(q, q.f), m && beside(m, 1)] : [beside(q, 1), beside(q, -1)];
      if (odd) pair.reverse();
      pair.forEach((o, i) => o && (i ? back : S).push(o));
    }
    return [...S, ...back];
  };
  const done = new Set<Road>(),
    lines: { L: Seg[]; l: number; a: boolean; b: boolean }[] = [];
  for (const [n, E] of at)
    if (E.length !== 2)
      for (const e of E) {
        if (done.has(e.r)) continue;
        const { L, used, end } = line(e);
        for (const r of used) done.add(r);
        lines.push({ L, l: L.reduce((s, q) => s + q.l, 0), a: crossed.has(n), b: crossed.has(end) });
      }
  lines.sort((a, b) => b.l - a.l);
  for (const { L, l, a, b } of lines) {
    /* from crossing to crossing in even steps; where a line only ends, it is half a step to the next */ const from = a ? 0 : -GAP / 2,
      to = b ? l : l + GAP / 2,
      n = Math.max(1, Math.round((to - from) / GAP));
    for (let k = 1; k < n; k++) {
      const s = from + ((to - from) * k) / n,
        q = on(L, s);
      if (q && s > 0 && far(q.x, q.z) > APART) put(q.x, q.z, post(L, s, k % 2 > 0));
    }
  }
  for (const { L, l } of lines)
    for (let s = 5; s < l; s += 10) {
      const q = on(L, s)!;
      if (far(q.x, q.z) > EMPTY) put(q.x, q.z, post(L, s, chance(q.x, q.z, 1) < 0.5));
    }
  return out;
}
