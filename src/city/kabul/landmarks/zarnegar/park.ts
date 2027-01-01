/** What stands in Zarnegar park besides the mausoleum: fence and gates, the basin, benches, lamps, beds of flowers. Corners are given in the city's metres and drawn from AT. */
import { Mesh, Wall, type Lod, type Look } from '../khishti/mesh';
import { ART, METRES } from './art';
import { APRON, AT, BENCHES, court, FENCE, GATES, ground, HALL, LAMPS, POND, toWorld, type P2 } from './plan';
const { SLABS, LEAF, BLOOM, STONE, WATER, PAVERS } = ART,
  POST = { tint: 0xcfc8b8 },
  IRON = { tint: 0x3f5a4a },
  WOOD = { tint: 0x8a6240 },
  RIM = { tint: 0xc6c0b2 };
const wall = (m: Mesh, x0: number, z0: number, x1: number, z1: number) => new Wall(m, x0 - AT.x, z0 - AT.z, x1 - AT.x, z1 - AT.z);
/** A straight bar seen from both sides. */
function bar(w: Wall, a: number, b: number, lo: number, hi: number, t: number, o: Look, art = STONE) {
  const p = w.at(b, 0),
    q = w.at(a, 0),
    k = new Wall(w.m, p[0], p[2], q[0], q[2]);
  if (t > 0.03) w.slab(a, b, lo, hi, -t, t, art, o);
  else w.rect(a, b, lo, hi, t, art, o);
  k.rect(0, k.len, lo, hi, t, art, o);
}
interface Bay {
  p: P2;
  q: P2;
  y: number;
  gate: boolean;
}
/** The fence bay by bay, side by side in four stretches: north, east, south, west part of the south. */
const SIDES = [[0], [1, 2, 3, 4], [5, 6, 7, 8], [9, 10]];
export const BAYS: Bay[][] = SIDES.map((l) =>
  l.flatMap((s) => {
    const [a, b] = [FENCE.p[s], FENCE.p[s + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      [u, v] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
      half = FENCE.bay / 2,
      out: Bay[] = [];
    let from = 0;
    const bay = (s: number, e: number, gate: boolean) => {
      const c = (s + e) / 2;
      out.push({ p: [a[0] + u * s, a[1] + v * s], q: [a[0] + u * e, a[1] + v * e], y: ground(a[0] + u * c, a[1] + v * c) - AT.y, gate });
    };
    const rest = (to: number) => {
      const n = Math.max(1, Math.round((to - from) / FENCE.bay));
      for (let i = 0; i < n; i++) bay(from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n, false);
    };
    /* the gates first, the bays share what lies between them */ const mine = GATES.filter(([x, z]) => Math.abs((x - a[0]) * v - (z - a[1]) * u) < 1.5)
      .map(([x, z]) => (x - a[0]) * u + (z - a[1]) * v)
      .filter((t) => t > 0 && t < l)
      .sort((x, y) => x - y);
    for (const t of mine) {
      const lo = t - half - from < 1 ? from : t - half;
      if (lo > from) rest(lo);
      bay(lo, t + half, true);
      from = t + half;
    }
    rest(l);
    return out;
  }),
);
/** One stretch of the fence: a low wall, posts, iron bars between them, higher posts with open leaves at the gates. */
export const fence = (side: number) =>
  function fence(lod: Lod) {
    const m = new Mesh(lod, METRES);
    BAYS[side].forEach(({ p, q, y, gate }, i) => {
      const w = wall(m, ...p, ...q),
        L = w.len,
        next = BAYS[side][i + 1],
        big = gate || BAYS[side][i - 1]?.gate,
        [t, h] = big ? [0.3, 2.75] : [0.19, 2.05];
      if (lod < 2 || big) {
        bar(w, -t, t, y - 0.8, y + h, t, POST);
        if (lod < 2) bar(w, -t - 0.06, t + 0.06, y + h, y + h + 0.1, t + 0.06, RIM);
      }
      if (!next) bar(w, L - 0.19, L + 0.19, y - 0.8, y + 2.05, 0.19, POST);
      if (gate) {
        if (lod === 2) return;
        /* the leaves stand open towards the park */ for (const [a, b] of [[0.3, 0.55], [L - 0.3, L - 0.55]]) {
          const [s, e] = [w.at(a, 0, 0), w.at(b, 0, 1.25)],
            k = new Wall(m, s[0], s[2], e[0], e[2]);
          for (const v of [0.12, 1.1, 2.15]) bar(k, 0, k.len, y + v, y + v + 0.05, 0.02, IRON);
          for (let c = 0; c <= 8; c++) bar(k, (k.len * c) / 8 - 0.012, (k.len * c) / 8 + 0.012, y + 0.12, y + 2.2, 0.006, IRON);
        }
        return;
      }
      bar(w, 0.19, L - 0.19, y - 0.8, y + 0.5, 0.13, POST, SLABS);
      if (lod === 2) return;
      for (const v of [0.68, 1.68]) bar(w, 0.19, L - 0.19, y + v, y + v + 0.05, 0.02, IRON);
      const n = lod ? 0 : 17;
      for (let c = 1; c < n; c++) {
        const a = 0.19 + ((L - 0.38) * c) / n;
        bar(w, a - 0.013, a + 0.013, y + 0.5, y + 1.88, 0.004, IRON);
      }
    });
    return m;
  };
/** The round basin with its rim, benches, lamps, beds. */
export function basin(lod: Lod) {
  const m = new Mesh(lod, METRES),
    [x, z, y] = [POND.x - AT.x, POND.z - AT.z, POND.y - AT.y],
    r = POND.r,
    n = [64, 32, 16][lod];
  m.turned(x, z, lod < 2 ? [r, y - 0.4, r, y + 0.4, r + 0.05, y + 0.41, r + 0.05, y + 0.5, r - 0.55, y + 0.5, r - 0.55, y + 0.41, r - 0.5, y + 0.4, r - 0.5, y - 0.2] : [r, y - 0.4, r, y + 0.5, r - 0.55, y + 0.5, r - 0.5, y], n, SLABS, RIM);
  m.turned(x, z, [r - 0.48, y + 0.2, 0, y + 0.21], n, WATER);
  /* four beds of flowers along the way round it */ const from = POND.way + 1.5,
    k = lod < 2 ? 8 : 3;
  for (const b of [0.6, 1.45, 2.85, 3.9])
    for (let i = 0; i < k; i++) {
      const at = (j: number, R: number, h: number): [number, number, number] => {
          const a = b + (j / k) * 0.72;
          return [x + Math.sin(a) * R, y + h, z + Math.cos(a) * R];
        },
        q = [at(i, from, 0.02), at(i + 1, from, 0.02), at(i + 1, from + 0.7, 0.42), at(i, from + 0.7, 0.42)],
        e = [at(i, from + 0.7, 0.42), at(i + 1, from + 0.7, 0.42), at(i + 1, from + 1.4, 0.02), at(i, from + 1.4, 0.02)];
      for (const c of [q, e]) m.poly([c[0], c[3], c[2], c[1]].reverse(), [i, 0, i, 0.6, i + 1, 0.6, i + 1, 0].reverse(), BLOOM);
    }
  return m;
}
/** Small worn paving round the mausoleum; along its edge stones are missing and earth lies over it. */
export function pavers(lod: Lod) {
  const m = new Mesh(lod, METRES),
    e = [0.5, 1, 2][lod],
    k = METRES[PAVERS],
    rnd = (a: number, b: number) => Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1,
    soft = (a: number, b: number) => 0.5 + 0.5 * Math.sin(a * 0.9 + 1.3 * Math.sin(b * 0.6)) * Math.sin(b * 0.8 + 1.1 * Math.sin(a * 0.5)),
    seen = new Map<string, number>(),
    corner = (i: number, j: number) => {
      const key = i + ' ' + j,
        old = seen.get(key);
      if (old !== undefined) return old;
      const [u, v] = [i * e, j * e],
        [x, z] = toWorld(u, v),
        /* paler where people walk, brown with dust at the edge and in soft spots */ dust = Math.min(1, Math.max(0, 1 - court(x, z) / 3) * 0.75 + 0.5 * soft(u * 0.6, v * 0.6)),
        mix = (a: number, b: number) => Math.round(a + (b - a) * dust),
        n = m.v([x - AT.x, ground(x, z) - AT.y + PAVING, z - AT.z], [0, 1, 0], u / k, v / k, PAVERS, { tint: (mix(238, 206) << 16) | (mix(234, 190) << 8) | mix(224, 162) });
      seen.set(key, n);
      return n;
    },
    A = Math.ceil((APRON.x + 14) / e);
  for (let i = -A; i < A; i++)
    for (let j = -A; j < A; j++) {
      const [u, v] = [(i + 0.5) * e, (j + 0.5) * e];
      if (Math.abs(u) < HALL.x - e && Math.abs(v) < HALL.z - e) continue;
      const d = court(...toWorld(u, v));
      if (d < 0 || (lod < 2 && d < 1.7 && rnd(i, j) * 0.55 + soft(u * 2.3, v * 2.3) * 0.6 > 0.3 + d * 0.5)) continue;
      const [a, b, c, f] = [corner(i, j), corner(i, j + 1), corner(i + 1, j + 1), corner(i + 1, j)];
      m.tri(a, b, c);
      m.tri(a, c, f);
    }
  return m;
}
/** A bench; x, y, z from the middle of the mesh, a: the heading of who sits there. */
export function bench(m: Mesh, lod: Lod, x: number, y: number, z: number, a: number) {
  /* along the seat; who sits looks out of the wall */ const [c, s] = [Math.cos(a), -Math.sin(a)],
    w = new Wall(m, x - c * 0.85, z - s * 0.85, x + c * 0.85, z + s * 0.85);
  if (lod === 2) return w.slab(0, 1.7, y, y + 0.45, -0.25, 0.25, STONE, WOOD);
  for (const e of [0.22, 1.48]) w.slab(e - 0.05, e + 0.05, y - 0.1, y + 0.4, -0.22, 0.2, STONE, POST);
  for (let i = 0; i < 4; i++) w.slab(0, 1.7, y + 0.4, y + 0.44, -0.24 + i * 0.125, -0.14 + i * 0.125, STONE, WOOD);
  for (let i = 0; i < 2; i++) bar(w, 0, 1.7, y + 0.58 + i * 0.17, y + 0.7 + i * 0.17, 0.025, WOOD);
  for (const e of [0.22, 1.48]) bar(w, e - 0.03, e + 0.03, y + 0.4, y + 0.87, 0.02, POST);
}
export function lamp(m: Mesh, lod: Lod, x: number, y: number, z: number) {
  m.turned(x, z, [0.14, y - 0.2, 0.14, y + 0.5, 0.07, y + 0.6, 0.05, y + 3.4, 0.11, y + 3.5, 0.11, y + 3.56], lod ? 5 : 9, STONE, IRON);
  m.turned(x, z, [0.1, y + 3.56, 0.2, y + 3.68, 0.23, y + 3.82, 0.18, y + 3.98, 0, y + 4.06], lod ? 6 : 12, STONE, { tint: 0xeeece4 });
}
export function things(lod: Lod) {
  const m = new Mesh(lod, METRES);
  for (const [x, z, a] of BENCHES) bench(m, lod, x - AT.x, ground(x, z) - AT.y, z - AT.z, a);
  if (lod < 2) for (const [x, z] of LAMPS) lamp(m, lod, x - AT.x, ground(x, z) - AT.y, z - AT.z);
  /* two clipped bushes before the mausoleum, from the photos of 2021 */ for (const [u, v, h] of [[-3.6, 13.6, 2.1], [-5.6, 13.8, 1.6], [3.7, 13.6, 1.9]]) {
    const [x, z] = toWorld(u, v),
      r = h * 0.36;
    m.turned(x - AT.x, z - AT.z, [r * 0.6, -0.1, r, h * 0.2, r * 1.02, h * 0.4, r * 0.8, h * 0.68, r * 0.4, h * 0.9, 0, h], [11, 8, 5][lod], LEAF, { a0: u });
  }
  return m;
}
/** The small paving lies so high over the ground. */
export const PAVING = 0.045;
/** To bump into, not drawn: fence, rim of the basin, benches. */
export function solid() {
  const m = new Mesh(2, METRES);
  for (const { p, q, y, gate } of BAYS.flat()) {
    const w = wall(m, ...p, ...q);
    for (const [a, b] of gate ? [[-0.3, 0.3], [w.len - 0.3, w.len + 0.3]] : [[0, w.len]]) bar(w, a, b, y - 0.8, y + 2, 0.14, POST);
  }
  const [x, z, y] = [POND.x - AT.x, POND.z - AT.z, POND.y - AT.y];
  m.turned(x, z, [POND.r, y - 0.4, POND.r, y + 0.5, POND.r - 0.55, y + 0.5, POND.r - 0.5, y - 0.2], 32, STONE);
  BENCHES.forEach(([X, Z, a]) => {
    const g = ground(X, Z) - AT.y,
      [c, s] = [Math.cos(a) * 0.85, -Math.sin(a) * 0.85],
      w = wall(m, X - c, Z - s, X + c, Z + s);
    bar(w, 0, 1.7, g, g + 0.44, 0.22, WOOD);
  });
  return m;
}
