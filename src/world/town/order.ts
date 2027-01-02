/** Loaded before town.worker.ts: every cell mesh leaves the worker sorted by place, with a box for each part (see core/parts.ts). */
import { byWay, divide, wayOf, type Parts } from '../../core/parts';
import { L, type Geo } from './mb';
import { CS, HALF, NC } from './layout';
export type Cut = Geo & {
  parts: Parts;
  /** the faces of the walls, see made() */ made?: Uint32Array;
  /** loose cloth, 4 m squares: x, y, z, square metres */ cloth?: Float32Array;
};
/** Where cloth hangs that the wind can move (see slack in mb.ts), for the sounds. */
function cloths(g: Geo) {
  const m = new Map<number, number[]>(),
    P = g.p,
    N = g.n,
    I = g.i;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t],
      b = I[t + 1],
      c = I[t + 2];
    if (g.d[a * 4] !== L.CLOTH || Math.min(...[a, b, c].map((v) => N[v * 4] ** 2 + N[v * 4 + 1] ** 2 + N[v * 4 + 2] ** 2)) > 12500) continue;
    const ux = P[b * 3] - P[a * 3],
      uy = P[b * 3 + 1] - P[a * 3 + 1],
      uz = P[b * 3 + 2] - P[a * 3 + 2],
      vx = P[c * 3] - P[a * 3],
      vy = P[c * 3 + 1] - P[a * 3 + 1],
      vz = P[c * 3 + 2] - P[a * 3 + 2],
      s = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 4 /* both sides are drawn */,
      k = Math.floor((P[a * 3] + 4096) / 4) * 4096 + Math.floor((P[a * 3 + 2] + 4096) / 4);
    let q = m.get(k);
    if (!q) m.set(k, (q = [0, 0, 0, 0]));
    for (let i = 0; i < 3; i++) q[i] += P[a * 3 + i] * s;
    q[3] += s;
  }
  const o: number[] = [];
  for (const q of m.values()) if (q[3] > 0.3) o.push(q[0] / q[3], q[1] / q[3], q[2] / q[3], q[3]);
  return new Float32Array(o);
}
/** What bullets meet in the walls: 0 mud, 1 wood, 2 metal, 3 glass, 4 stone, 5 cloth, 6 sacks of earth or grain, 7 leaves and straw, 8 burnt brick. */
const KIND: Record<number, number> = {};
for (const [k, l] of [
  [1, [L.PLANKS, L.SHUTTER, L.DOORWOOD, L.WOOD, L.DOORPLANK, L.CHEST, L.BOXES, L.SIGN, L.BRAND]],
  [2, [L.CORR, L.TIN, L.DOORMETAL, L.METAL, L.GATE, L.SOLAR]],
  [3, [L.WINWOOD, L.WINALU, L.WINCASE, L.WINPLAST, L.GLASS, L.PHONES, L.BOTTLES]],
  [4, [L.CONCRETE, L.STONE, L.TOP, L.PAVE, L.WALK, L.GUTTER]],
  [5, [L.CARPET, L.CLOTH, L.FABRIC, L.KILIM, L.QUILT, L.VELVET, L.STRIPE]],
  [6, [L.SACK, L.POTATO, L.NUTS]],
  [7, [L.STRAW, L.LEAVES, L.GREENS, L.BRUSH]],
  [8, [L.BRICK]],
] as [number, number[]][])
  for (const i of l) KIND[i] = k;
/** The walls as bullets see them: up to three upright faces for each box of 0.4 m. First the lowest height + 1000 and how many there are, then their boxes in order (x, z, height, 8 bits each), then for each its turn (10 bits), its distance from the middle of the box (10 bits, 0.4 m to both sides) and its kind. Read by combat/stuff.ts. */
function made(g: Geo, x0: number, z0: number) {
  const P = g.p,
    I = g.i,
    N = g.n,
    S = 0.4;
  let low = 1e9;
  for (let i = 1; i < P.length; i += 3) if (P[i] < low) low = P[i];
  low = Math.floor(low);
  const m = new Map<number, [number, number, number, number, number, number]>();
  for (let t = 0; t < I.length; t += 3) {
    const v = I[t] * 4,
      nl = Math.hypot(N[v], N[v + 2]);
    if (nl < 90) continue;
    const a = I[t] * 3,
      b = I[t + 1] * 3,
      c = I[t + 2] * 3,
      nx = N[v] / nl,
      nz = N[v + 2] / nl,
      ux = P[b] - P[a],
      uy = P[b + 1] - P[a + 1],
      uz = P[b + 2] - P[a + 2],
      vx = P[c] - P[a],
      vy = P[c + 1] - P[a + 1],
      vz = P[c + 2] - P[a + 2],
      area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    if (area < 0.02) continue; /* goods */
    const k = KIND[g.d[v]] ?? 0,
      turn = Math.floor((Math.atan2(nx, nz) / 6.28319) * 8 + 8.5) & 7,
      n = Math.min(60, Math.ceil(Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz)) / 0.32)),
      w = area / (n * n);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 2 * (n - i) - 1; j++) {
        const o = j & 1 ? 2 / 3 : 1 / 3,
          p = (i + o) / n,
          q = ((j >> 1) + o) / n,
          X = P[a] + ux * p + vx * q - x0,
          Y = P[a + 1] + uy * p + vy * q - low,
          Z = P[a + 2] + uz * p + vz * q - z0,
          x = Math.floor(X / S),
          y = Math.floor(Y / S),
          z = Math.floor(Z / S);
        if (x < 0 || z < 0 || y < 0 || x > 255 || z > 255 || y > 255) continue;
        const d = (X - (x + 0.5) * S) * nx + (Z - (z + 0.5) * S) * nz,
          e = ((x << 16) | (z << 8) | y) * 128 + turn * 16 + Math.floor((d + 0.4) / 0.08),
          r = m.get(e);
        if (!r) m.set(e, [w, nx * w, nz * w, d * w, k, w]);
        else {
          r[0] += w;
          r[1] += nx * w;
          r[2] += nz * w;
          r[3] += d * w;
          if (k === r[4]) r[5] += w;
          else if (w > r[5]) {
            r[4] = k;
            r[5] = w;
          }
        }
      }
  }
  const l = [...m].sort((a, b) => Math.floor(a[0] / 128) - Math.floor(b[0] / 128) || b[1][0] - a[1][0]),
    A: number[] = [],
    B: number[] = [];
  let was = -1,
    no = 0,
    top = 0;
  for (const [e, r] of l) {
    const q = Math.floor(e / 128);
    if (q !== was) {
      was = q;
      no = 0;
      top = r[0];
    }
    if (no++ > 2 || r[0] < top * 0.2 || r[0] < 0.015) continue;
    const t = Math.round((Math.atan2(r[1], r[2]) / 6.28319 + 1) * 1024) & 1023;
    A.push(q);
    B.push(((t << 14) | (Math.max(0, Math.min(1023, Math.round((r[3] / r[0] + 0.4) * 1278))) << 4) | r[4]) >>> 0);
  }
  return new Uint32Array([low + 1000, A.length, ...A, ...B]);
}
/** Parts: 16 m squares close by, 32 m squares in the middle town, whole 64 m cells far away. Their key holds the cell, for the detail mask: key = cell * 16 + square. */
export function sort(
  g: Geo,
  lod: number,
  cx: number,
  cz: number,
  span: number,
  /** the same cell as the mesh carries it, and cells in a row of the mask */ ex = cx,
  ez = cz,
  row = NC,
) {
  const n = g.i.length / 3,
    m = lod ? (lod === 1 ? 2 : 1) : 4,
    w = CS / m,
    key = new Uint16Array(n),
    P = g.p,
    I = g.i,
    x0 = cx * CS - HALF,
    z0 = cz * CS - HALF,
    one = (v: number) => (v < 0 ? 0 : v >= m ? m - 1 : v);
  for (let t = 0; t < n; t++) {
    const a = I[t * 3],
      b = I[t * 3 + 1],
      c = I[t * 3 + 2],
      i = g.e[a * 4] - ex,
      k = g.e[a * 4 + 1] - ez,
      x = (P[a * 3] + P[b * 3] + P[c * 3]) / 3 - x0 - i * CS,
      z = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3 - z0 - k * CS;
    /* far away a cell is one square, and all walls of the mesh that look one way lie together (parts.ts): key = way * cells + cell */ key[t] = m === 1 ? wayOf(P, a, b, c) * span * span + k * span + i : (k * span + i) * 16 + one(Math.floor(z / w)) * m + one(Math.floor(x / w));
  }
  // goods that a model replaces close by stay together
  const s = g.sw;
  for (let q = 0; q < s.length; q += 20) {
    const a = s[q + 18] / 3,
      k = s[q + 19] / 3;
    if (k > 0) key.fill(m === 1 ? 9 * span * span + (key[a] % (span * span)) : key[a], a, a + k);
  }
  const r = divide(P, I, [g.cast, g.cast + g.small, I.length], key, span * span * 16);
  for (let q = 0; q < s.length; q += 20) if (s[q + 19] > 0) s[q + 18] = r.to[s[q + 18] / 3] * 3;
  if (m === 1) byWay(r.parts, span * span);
  for (let q = 0; q < r.parts.key.length; q++) {
    const c = m === 1 ? r.parts.key[q] : r.parts.key[q] >> 4;
    r.parts.key[q] = (ez + Math.floor(c / span)) * row + ex + (c % span);
  }
  g.i = r.i;
  g.cast = r.ends[0];
  g.small = r.ends[1] - r.ends[0];
  (g as Cut).parts = r.parts;
  if (!lod) {
    (g as Cut).cloth = cloths(g);
    (g as Cut).made = made(g, x0, z0);
  }
}
const out = self as unknown as { postMessage(d: unknown, t?: Transferable[]): void },
  post = out.postMessage.bind(self);
out.postMessage = (d, t = []) => {
  const c = d as { t: string; g: Geo | null; key: string };
  if (c.t === 'cell' && c.g && !('parts' in c.g)) {
    const [lod, cx, cz] = c.key.split(',').map(Number),
      was = c.g.i.buffer as ArrayBuffer;
    sort(c.g, lod, cx, cz, [1, 4, 16][lod]);
    t = [...t.filter((b) => b !== was), c.g.i.buffer as ArrayBuffer];
  }
  post(d, t);
};
