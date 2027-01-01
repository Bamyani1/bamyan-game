/** Grounds somebody lays out by hand in a city of tiles (city/<id>/yards.ts): paving, lawns and trees read off open pictures in place of what the map guesses there. Pure: workers use it too. */
import { off, inside } from './byhand';
import { edgeOf, HALF, middleOf, N, sample, STEP, TILE, tileAt, type TileData, type ValleyJson } from './format';
import type { Light } from './light';
import { KIND } from '../plots';
import { Strip } from '../strips';
/** Even ground that only climbs along one way: s, y pairs, s in metres from `at`. */
export interface Rise {
  at: [number, number];
  way: [number, number];
  y: number[];
  /** metres it climbs per metre to the right of the way, one for each pair */ side?: number[];
  /** no soft edge: walls stand there */ sharp?: boolean;
}
export interface Yard {
  /** outline as x, z pairs in the city's metres */ p: number[];
  /** the map's own roads in it: not drawn (the yard has its own paving), tarred, tarred also where the map says concrete, or paved with slabs */ roads?: 'gone' | 'tar' | 'asphalt' | 'paved';
  /** metres that the map's paved footways in it are wide; the map itself knows no width */ wide?: number;
  /** worn: thin and trodden in places */ lawn?: boolean | 'worn';
  rise?: Rise;
  /** outlines that bulge outwards everywhere; bare: earth, or something built that lies on it; under: something built hides the ground, which stays as it is round it */ lay?: {
    s: 'tar' | 'slab' | 'bare' | 'under';
    p: number[];
  }[];
  /** lines of kerbstones, x and z, on the ground */ kerbs?: number[][];
  /** outlines of hedges and beds: people walk round them */ shut?: number[][];
  /** x, y, z, kind, scale as World.trees; the map's trees inside go */ trees?: number[];
}
export function rising(r: Rise, x: number, z: number) {
  const s = (x - r.at[0]) * r.way[0] + (z - r.at[1]) * r.way[1],
    y = r.y;
  let i = 0;
  while (i < y.length - 4 && s > y[i + 2]) i += 2;
  const t = Math.min(1, Math.max(0, (s - y[i]) / (y[i + 2] - y[i])));
  const o = y[i + 1] + (y[i + 3] - y[i + 1]) * t,
    e = r.side;
  if (!e) return o;
  const a = e[i / 2],
    b = e[i / 2 + 1];
  return o + (a + (b - a) * t) * ((z - r.at[1]) * r.way[0] - (x - r.at[0]) * r.way[1]);
}
export const shutAt = (L: Yard[] | undefined, x: number, z: number) =>
  !!L?.some((y) => y.shut && inside(y.p, x, z) && y.shut.some((p) => off(p, x, z) < 0.3));
/** Metres from the edge of such an outline, more than 0 inside. */
function depth(p: number[], x: number, z: number) {
  let turn = 0,
    least = 1e9;
  for (let a = 0, n = p.length; a < n; a += 2) {
    const dx = p[(a + 2) % n] - p[a],
      dz = p[(a + 3) % n] - p[a + 1],
      ex = p[(a + 4) % n] - p[(a + 2) % n],
      ez = p[(a + 5) % n] - p[(a + 3) % n],
      l = Math.hypot(dx, dz) || 1;
    turn ||= Math.sign(dx * ez - dz * ex);
    least = Math.min(least, (((z - p[a + 1]) * dx - (x - p[a]) * dz) / l) * turn);
  }
  return least;
}
/** A path so narrow that the ground's samples, 2 m apart, can't show it: the lawn runs on under it. */
const narrow = (p: number[]) => {
  let x = 0,
    z = 0;
  for (let q = 0; q < p.length; q += 2) ((x += p[q]), (z += p[q + 1]));
  return depth(p, (x * 2) / p.length, (z * 2) / p.length) < 1.9;
};
/** Paving here, or closer than `pad`. */
export const laid = (L: Yard[] | undefined, x: number, z: number, pad = 0) => {
  if (L) for (const y of L) if (y.lay && off(y.p, x, z) <= pad) for (const l of y.lay) if (depth(l.p, x, z) > -pad) return l.s;
  return null;
};
const box = (p: number[]) => {
  const X = p.filter((_, q) => !(q & 1)),
    Z = p.filter((_, q) => q & 1);
  return [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)];
};
/** Every sample of the tile's grid within an outline and `more` metres round it. */
function each(d: { i: number; k: number }, p: number[], more: number, f: (q: number, x: number, z: number) => void) {
  const x0 = middleOf(d.i) - HALF,
    z0 = middleOf(d.k) - HALF,
    B = box(p),
    at = (v: number) => Math.min(N, Math.max(0, Math.ceil(v / STEP)));
  for (let k = at(B[1] - more - z0); k < at(B[3] + more - z0); k++)
    for (let i = at(B[0] - more - x0); i < at(B[2] + more - x0); i++) f(k * N + i, x0 + i * STEP, z0 + k * STEP);
}
export const gone = (L: Yard[] | undefined, x: number, z: number) => !!L?.some((y) => y.roads === 'gone' && inside(y.p, x, z));
/** The list of the city: roads that lie for the most part in a yard that paves them. */
export function tarred(v: ValleyJson) {
  for (const y of v.yards ?? []) {
    /* their heights are those of the map's ground */ if (y.rise && !y.roads) for (const r of v.roads) for (let q = 0; q < r.p.length; q += 3) if (inside(y.p, r.p[q], r.p[q + 2])) r.p[q + 1] = rising(y.rise, r.p[q], r.p[q + 2]);
    if (y.wide) for (const r of v.roads) if (r.cls === 'footway' && r.paved && inside(y.p, r.p[0], r.p[2])) r.w = y.wide;
    if (!y.roads || y.roads === 'gone') continue;
    const [x0, z0, x1, z1] = box(y.p);
    for (const r of v.roads) {
      let n = 0;
      for (let q = 0; q < r.p.length; q += 3) if (r.p[q] > x0 && r.p[q] < x1 && r.p[q + 2] > z0 && r.p[q + 2] < z1 && inside(y.p, r.p[q], r.p[q + 2])) n++;
      if (n * 5 <= r.p.length) continue;
      r.paved = true;
      if (y.roads === 'asphalt') delete r.s;
      if (y.roads !== 'paved') continue;
      r.s = 'concrete';
      if (y.wide && r.cls === 'footway') r.w = y.wide;
    }
  }
}
/** Where a worn lawn is thin, 0 to 1: soft spots of 5 to 20 m. */
function thin(x: number, z: number) {
  const v = Math.sin(x * 0.31 + 2.1 * Math.sin(z * 0.17)) * Math.sin(z * 0.37 + 1.7 * Math.sin(x * 0.13)) + 0.5 * Math.sin(x * 0.83 + z * 0.41) * Math.sin(z * 0.91 - x * 0.29);
  return Math.min(1, Math.max(0, v * 0.9 + 0.15));
}
const SOFT = 4;
/** A tile as it was read, after clearTile. */
export function layOut(d: TileData, L: Yard[] | undefined) {
  if (!L) return;
  const { A, E, P, h } = d;
  for (const y of L) {
    if (y.rise)
      each(d, y.p, SOFT + 3, (q, x, z) => {
        if (y.rise!.sharp) {
          if (inside(y.p, x, z)) h[q] = rising(y.rise!, x, z);
          return;
        }
        const w = 1 - Math.min(1, Math.max(0, (off(y.p, x, z) - 1.5 * STEP) / SOFT));
        if (w > 0) h[q] += (rising(y.rise!, x, z) - h[q]) * w * w * (3 - 2 * w);
      });
    if (y.lawn)
      each(d, y.p, 0, (q, x, z) => {
        if (!inside(y.p, x, z)) return;
        const o = q * 4;
        A[o] = y.lawn === 'worn' ? 255 - 150 * thin(x, z) : 255;
        A[o + 1] = A[o + 2] = 0;
        E[o] = 40 * KIND.clover;
        E[o + 1] = 255;
        E[o + 2] = 0;
        P[o] = 16 * KIND.lawn;
        P[o + 1] = 0;
        P[o + 2] = 128;
      });
    for (const { p, s } of y.lay ?? [])
      each(d, p, 1, (q, x, z) => {
        if (s === 'under') return;
        if (s === 'bare') {
          if (!narrow(p) && depth(p, x, z) > 0) ((A[q * 4] = 0), (E[q * 4] = 0), (E[q * 4 + 1] = E[q * 4 + 2] = 255), P.fill(0, q * 4, q * 4 + 3));
          return;
        }
        if (narrow(p) || depth(p, x, z) < 0.3) return;
        A[q * 4] = 0;
        A[q * 4 + 1] = 255;
        A[q * 4 + 3] = 0;
      });
    /* a lawn wears thin beside what people walk on: the ground shader reads that from the weight of the field */ for (const { p, s } of y.lay ?? [])
      if (s === 'tar' || s === 'slab')
        each(d, p, 2, (q, x, z) => {
          const o = q * 4,
            e = depth(p, x, z);
          if (P[o] === 16 * KIND.lawn && A[o] > 0 && e > -1.9 && e < 0.3) A[o] = Math.min(A[o], e > -0.9 ? 128 : 180);
        });
  }
  /* rows and order as in planted() */ const T = d.trees;
  for (let e = 0; e < T.length; e += 6) if (L.some((y) => y.trees && inside(y.p, T[e], T[e + 2]))) T[e + 3] = 3;
  d.trees = new Float32Array([...T, ...rowsOf(L, d.i, d.k)]);
}
/** The trees of the yards that stand in one tile, rows as in World.trees. */
function rowsOf(L: Yard[], i: number, k: number) {
  const o: number[] = [];
  for (const { trees: T = [] } of L)
    for (let q = 0; q < T.length; q += 5)
      if (tileAt(T[q]) === i && tileAt(T[q + 2]) === k) o.push(...T.slice(q, q + 5), Math.abs((T[q] * 7.3 + T[q + 2] * 3.1) % 6.28));
  return o;
}
/** The light layer: the map's trees go down in the yards, and their own come behind those of their tile. */
export function planted(l: Light, L: Yard[] | undefined) {
  if (!L) return;
  const T = l.trees,
    out: Float32Array[] = [],
    n = Math.sqrt(l.tiles.values().next().value!.h.length);
  for (const y of L)
    if (y.rise)
      for (const t of l.tiles.values())
        t.h.forEach((_, q) => {
          const x = edgeOf(t.i) + ((q % n) * TILE) / (n - 1),
            z = edgeOf(t.k) + (Math.floor(q / n) * TILE) / (n - 1);
          if (inside(y.p, x, z)) t.h[q] = rising(y.rise!, x, z);
        });
  for (let e = 0; e < T.length; e += 6) if (L.some((y) => y.trees && inside(y.p, T[e], T[e + 2]))) T[e + 1] = -500;
  let from = 0;
  for (const t of [...l.tiles.values()].sort((a, b) => a.from - b.from)) {
    const more = new Float32Array(rowsOf(L, t.i, t.k));
    out.push(T.subarray(t.from * 6, (t.from + t.n) * 6), more);
    t.from = from;
    t.n += more.length / 6;
    from += t.n;
  }
  l.trees = new Float32Array(from * 6);
  from = 0;
  for (const a of out) {
    l.trees.set(a, from);
    from += a.length;
  }
}
/** Keeps what lies on the inner side of a line, x, z or x + z (`i`) against v. */
function cut(p: number[], i: 0 | 1 | 2, v: number, s: 1 | -1) {
  const o: number[] = [],
    of = (a: number) => (i === 2 ? p[a] + p[a + 1] : p[a + i]);
  for (let a = 0, n = p.length; a < n; a += 2) {
    const b = (a + 2) % n,
      u = (of(a) - v) * s,
      w = (of(b) - v) * s;
    if (u >= 0) o.push(p[a], p[a + 1]);
    if (u * w < 0) {
      const t = u / (u - w);
      o.push(p[a] + (p[b] - p[a]) * t, p[a + 1] + (p[b + 1] - p[a + 1]) * t);
    }
  }
  return o;
}
/** The sides of such an outline as a point, the way inwards and its length; for the crumbling edge of the paving. */
function sides(p: number[]) {
  const o: number[][] = [];
  let turn = 0;
  for (let a = 0, n = p.length; a < n; a += 2) {
    const dx = p[(a + 2) % n] - p[a],
      dz = p[(a + 3) % n] - p[a + 1];
    turn ||= Math.sign(dx * (p[(a + 5) % n] - p[(a + 3) % n]) - dz * (p[(a + 4) % n] - p[(a + 2) % n]));
    o.push([p[a], p[a + 1], dx, dz]);
  }
  return o.map(([x, z, dx, dz]) => {
    const l = Math.hypot(dx, dz) || 1;
    return [x, z, (-dz / l) * turn, (dx / l) * turn, l];
  });
}
/** Keeps what of a piece lies less (s = -1) or more than `v` metres inside the side `e`. */
function slice(p: number[], e: number[], v: number, s: 1 | -1) {
  const o: number[] = [],
    of = (a: number) => ((p[a] - e[0]) * e[2] + (p[a + 1] - e[1]) * e[3] - v) * s;
  for (let a = 0, n = p.length; a < n; a += 2) {
    const b = (a + 2) % n,
      u = of(a),
      w = of(b);
    if (u >= 0) o.push(p[a], p[a + 1]);
    if (u * w < 0) {
      const t = u / (u - w);
      o.push(p[a] + (p[b] - p[a]) * t, p[a + 1] + (p[b + 1] - p[a + 1]) * t);
    }
  }
  return o;
}
/** metres of a paving's edge that crumble into the earth beside it */ const EDGE = 0.6;
/** A line of kerbstones over the ground; the tile lays the pieces that begin in it. */
function kerb(s: Strip, d: TileData, p: number[]) {
  const X = middleOf(d.i),
    Z = middleOf(d.k);
  let L = 0;
  for (let q = 0; q + 3 < p.length; q += 2) {
    const l = Math.hypot(p[q + 2] - p[q], p[q + 3] - p[q + 1]),
      n = Math.ceil(l / 1.5),
      ux = (p[q + 2] - p[q]) / l,
      uz = (p[q + 3] - p[q + 1]) / l;
    for (let e = 0; e < n; e++, L += l / n) {
      const at = (t: number, o: number, up: number) => {
          const x = p[q] + ux * t - uz * o - X,
            z = p[q + 1] + uz * t + ux * o - Z;
          s.p.push(x, sample(d.h, x + HALF, z + HALF) + up, z);
          s.uv.push(450 + o + up, L + t - (e * l) / n);
          s.a.push(1, 4.4);
        },
        a = (e * l) / n,
        f = s.p.length / 3;
      if (Math.abs(p[q] + ux * a - X) > 512 || Math.abs(p[q + 1] + uz * a - Z) > 512) continue;
      for (const t of [a, a + l / n])
        for (const [o, up] of [
          [-0.15, -0.1],
          [-0.15, 0.14],
          [0.15, 0.14],
          [0.15, -0.1],
        ])
          at(t, o, up);
      for (let c = 0; c < 3; c++) s.ix.push(f + c, f + c + 1, f + c + 4, f + c + 1, f + c + 5, f + c + 4);
    }
  }
}
/** The paving of a tile, cut along the squares of its ground so that it lies on it; for the road shader of tar and slabs. hide: a square metre under it, from the corner of the grid; sink: a sample of the ground well under it. */
export function pavingOf(d: TileData, L: Yard[] | undefined, hide: (x: number, z: number) => void, sink: (q: number) => void) {
  const s = new Strip(),
    x0 = middleOf(d.i) - HALF,
    z0 = middleOf(d.k) - HALF;
  for (const y of L ?? []) {
    for (const p of y.kerbs ?? []) kerb(s, d, p);
    for (const { s: kind, p } of y.lay ?? []) {
      if (kind === 'bare' || kind === 'under') continue;
      const B = box(p),
        [ax, az] = y.rise?.at ?? y.p,
        [ux, uz] = y.rise?.way ?? [1, 0],
        up = narrow(p) ? 0.06 : 0.02;
      /* a side that another paving goes on from is no edge */ const S = sides(p),
        others = (L ?? []).flatMap((o) => (o.lay ?? []).filter((l) => l.p !== p && (l.s === 'tar' || l.s === 'slab')).map((l) => l.p)),
        free = (e: number[], x: number, z: number) => !others.some((o) => depth(o, x - e[2] * 0.25, z - e[3] * 0.25) > 0.05);
      each(d, p, STEP, (_, x, z) => {
        /* one tile lays each square */ if (Math.abs(x + 1 - middleOf(d.i)) > 512 || Math.abs(z + 1 - middleOf(d.k)) > 512) return;
        if (x >= B[2] || z >= B[3] || x + STEP <= B[0] || z + STEP <= B[1]) return;
        const square = cut(cut(cut(cut(p, 0, x, 1), 0, x + STEP, -1), 1, z, 1), 1, z + STEP, -1);
        if (square.length < 6) return;
        const at = (X: number, Z: number) => sample(d.h, X - x0, Z - z0);
        /* in the two halves the ground is drawn in (tile.ts), or it comes through on a bumpy slope */ for (const side of [-1, 1] as const) {
          const half = cut(square, 2, x + z + STEP, side),
            e = side < 0 ? 0 : STEP,
            h = at(x + e, z + e);
          if (half.length < 6) continue;
          /* the strip along each free side apart, so that the edge can crumble over a known width */ const parts: number[][] = [],
            open: number[][] = [];
          let rest = half;
          for (const g of S) {
            let least = 1e9,
              mx = 0,
              mz = 0;
            for (let q = 0; q < rest.length; q += 2) {
              least = Math.min(least, (rest[q] - g[0]) * g[2] + (rest[q + 1] - g[1]) * g[3]);
              mx += (rest[q] * 2) / rest.length;
              mz += (rest[q + 1] * 2) / rest.length;
            }
            if (least >= EDGE) continue;
            const far = (mx - g[0]) * g[2] + (mz - g[1]) * g[3];
            if (!free(g, mx - g[2] * far, mz - g[3] * far)) continue;
            open.push(g);
            const strip = slice(rest, g, EDGE, -1);
            if (strip.length >= 6) parts.push(strip);
            rest = slice(rest, g, EDGE, 1);
            if (rest.length < 6) break;
          }
          if (rest.length >= 6) parts.push(rest);
          for (const c of parts) {
            const n = c.length / 2,
              o = s.p.length / 3;
            let area = 0;
            for (let q = 0; q < n; q++) {
              const X = c[q * 2],
                Z = c[q * 2 + 1],
                r = ((q + 1) % n) * 2,
                a = (X - ax) * uz - (Z - az) * ux,
                lie = h + ((at(x + STEP - e, z + e) - h) * Math.abs(X - x - e) + (at(x + e, z + STEP - e) - h) * Math.abs(Z - z - e)) / STEP;
              let deep = EDGE;
              for (const g of open) deep = Math.min(deep, (X - g[0]) * g[2] + (Z - g[1]) * g[3]);
              area += X * c[r + 1] - c[r] * Z;
              s.p.push(X - x0 - HALF, lie + up, Z - z0 - HALF);
              /* far from the middle of any road: no wheel tracks */ s.uv.push(450 + a, (X - ax) * ux + (Z - az) * uz);
              /* 0 at a free edge, where the shader lets it crumble, 1 from EDGE inwards */ s.a.push(Math.min(1, Math.max(0, deep / EDGE)), kind === 'slab' ? 4.4 : 0.4);
            }
            for (let q = 1; q < n - 1; q++) s.ix.push(o, ...(area > 0 ? [o + q + 1, o + q] : [o + q, o + q + 1]));
          }
        }
        for (const [a, b] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ])
          if (depth(p, x + a + 0.5, z + b + 0.5) > 1.6) hide(x + a - x0, z + b - z0);
      });
      if (up < 0.05)
        each(d, p, 0, (q, x, z) => {
          if (depth(p, x, z) > 1.5) sink(q);
        });
    }
  }
  return s;
}
