/** Loaded before town.worker.ts: every cell mesh leaves the worker sorted by place, with a box for each part (see core/parts.ts). */
import { divide, type Parts } from '../../core/parts';
import { L, type Geo } from './mb';
import { CS, HALF, NC } from './layout';
export type Cut = Geo & { parts: Parts; /** walls that are not mud, see made() */ made?: Uint32Array; /** loose cloth, 4 m squares: x, y, z, square metres */ cloth?: Float32Array };
/** Where cloth hangs that the wind can move (see slack in mb.ts), for the sounds. */
function cloths(g: Geo) { const m = new Map<number, number[]>(), P = g.p, N = g.n, I = g.i; for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; if (g.d[a * 4] !== L.CLOTH || Math.min(...[a, b, c].map((v) => N[v * 4] ** 2 + N[v * 4 + 1] ** 2 + N[v * 4 + 2] ** 2)) > 12500) continue; const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2], s = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 4 /* both sides are drawn */, k = Math.floor((P[a * 3] + 4096) / 4) * 4096 + Math.floor((P[a * 3 + 2] + 4096) / 4); let q = m.get(k); if (!q) m.set(k, (q = [0, 0, 0, 0])); for (let i = 0; i < 3; i++) q[i] += P[a * 3 + i] * s; q[3] += s; } const o: number[] = []; for (const q of m.values()) if (q[3] > 0.3) o.push(q[0] / q[3], q[1] / q[3], q[2] / q[3], q[3]); return new Float32Array(o); }
/** What bullets meet in the walls besides mud: 1 wood, 2 metal, 3 glass, 4 stone, 5 cloth, 6 sacks of earth or grain, 7 leaves and straw. */
const KIND: Record<number, number> = {}; for (const [k, l] of [[1, [L.PLANKS, L.SHUTTER, L.DOORWOOD, L.WOOD, L.DOORPLANK, L.CHEST, L.BOXES, L.SIGN]], [2, [L.CORR, L.DOORMETAL, L.METAL, L.GATE, L.SOLAR]], [3, [L.WINWOOD, L.WINALU, L.WINCASE, L.WINPLAST, L.PHONES, L.BOTTLES]], [4, [L.CONCRETE, L.BRICK, L.STONE]], [5, [L.CARPET, L.CLOTH, L.FABRIC, L.KILIM, L.QUILT, L.VELVET, L.STRIPE]], [6, [L.SACK, L.POTATO, L.NUTS]], [7, [L.STRAW, L.LEAVES, L.GREENS, L.BRUSH]]] as [number, number[]][]) for (const i of l) KIND[i] = k;
export const BOX = 0.4;
/** Boxes of 0.4 m that hold more of something else than of mud, in order: place in the cell (x 8 bits, z 8 bits, height over `low` 8 bits), then the kind. The first number is the height `low` + 1000, in centimetres. */
function made(g: Geo, x0: number, z0: number) {
  const P = g.p, I = g.i, N = g.n; let low = 1e9; for (let i = 1; i < P.length; i += 3) if (P[i] < low) low = P[i]; low = Math.floor(low); const m = new Map<number, number[]>();
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3; if (Math.abs(N[I[t] * 4 + 1]) > 90) continue; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; if (area < 0.004) continue;
    const k = KIND[g.d[I[t] * 4]] ?? 0, n = Math.min(40, Math.ceil(Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz)) / 0.25)), w = area / (n * n);
    for (let i = 0; i < n; i++) for (let j = 0; j < 2 * (n - i) - 1; j++) { const o = j & 1 ? 2 / 3 : 1 / 3, p = (i + o) / n, q = ((j >> 1) + o) / n, x = Math.floor((P[a] + ux * p + vx * q - x0) / BOX), y = Math.floor((P[a + 1] + uy * p + vy * q - low) / BOX), z = Math.floor((P[a + 2] + uz * p + vz * q - z0) / BOX); if (x < 0 || z < 0 || y < 0 || x > 255 || z > 255 || y > 255) continue; const e = (x << 16) | (z << 8) | y; let r = m.get(e); if (!r) m.set(e, (r = [0, 0, 0, 0, 0, 0, 0, 0])); r[k] += w; }
  }
  const o: number[] = []; for (const [e, r] of m) { let k = 0; for (let i = 1; i < 8; i++) if (r[i] > r[k]) k = i; if (k) o.push(e * 8 + k); } o.sort((a, b) => a - b); return new Uint32Array([(low + 1000) * 100, ...o]);
}
/** Parts: 16 m squares close by, 32 m squares in the middle town, whole 64 m cells far away. Their key holds the cell, for the detail mask: key = cell * 16 + square. */
export function sort(g: Geo, lod: number, cx: number, cz: number, span: number, /** the same cell as the mesh carries it, and cells in a row of the mask */ ex = cx, ez = cz, row = NC) {
  const n = g.i.length / 3, m = lod ? (lod === 1 ? 2 : 1) : 4, w = CS / m, key = new Uint16Array(n), P = g.p, I = g.i, x0 = cx * CS - HALF, z0 = cz * CS - HALF, one = (v: number) => (v < 0 ? 0 : v >= m ? m - 1 : v);
  for (let t = 0; t < n; t++) { const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2], i = g.e[a * 4] - ex, k = g.e[a * 4 + 1] - ez, x = (P[a * 3] + P[b * 3] + P[c * 3]) / 3 - x0 - i * CS, z = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3 - z0 - k * CS; key[t] = (k * span + i) * 16 + one(Math.floor(z / w)) * m + one(Math.floor(x / w)); }
  // goods that a model replaces close by stay together
  const s = g.sw; for (let q = 0; q < s.length; q += 20) { const a = s[q + 18] / 3, k = s[q + 19] / 3; if (k > 0) key.fill(key[a], a, a + k); }
  const r = divide(P, I, [g.cast, g.cast + g.small, I.length], key, span * span * 16); for (let q = 0; q < s.length; q += 20) if (s[q + 19] > 0) s[q + 18] = r.to[s[q + 18] / 3] * 3;
  for (let q = 0; q < r.parts.key.length; q++) { const c = r.parts.key[q] >> 4; r.parts.key[q] = (ez + Math.floor(c / span)) * row + ex + (c % span); } g.i = r.i; g.cast = r.ends[0]; g.small = r.ends[1] - r.ends[0]; (g as Cut).parts = r.parts; if (!lod) { (g as Cut).cloth = cloths(g); (g as Cut).made = made(g, x0, z0); }
}
const out = self as unknown as { postMessage(d: unknown, t?: Transferable[]): void }, post = out.postMessage.bind(self);
out.postMessage = (d, t = []) => { const c = d as { t: string; g: Geo | null; key: string }; if (c.t === 'cell' && c.g && !('parts' in c.g)) { const [lod, cx, cz] = c.key.split(',').map(Number), was = c.g.i.buffer as ArrayBuffer; sort(c.g, lod, cx, cz, [1, 4, 16][lod]); t = [...t.filter((b) => b !== was), c.g.i.buffer as ArrayBuffer]; } post(d, t); };
