/** What is really green in a city without farms, and which trees stand where: read off the pictures of October 2022 by tools/geo/city/green.py. Pure: workers use it too. */
import { PINE, MULBERRY } from '../treekinds';
/** A byte every 4 m, `w` in a row: 64 x what trees grow there (Z), 12 x how green the ground is, 0 to 5. */
export interface Green {
  d: Uint8Array;
  w: number;
  /** its north-west corner in metres */ x0: number;
  z0: number;
}
const Z = { garden: 0, street: 1, mixed: 2, pines: 3 },
  /** pines among the trees of each: a guess, but for the planted hills */ SHARE = [0.04, 0.18, 0.35, 0.92],
  CELL = 4;
export async function readGreen(r: Response, { x0, z0 }: { x0: number; z0: number }): Promise<Green> {
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }),
    w = b.width,
    x = new OffscreenCanvas(w, b.height).getContext('2d', { willReadFrequently: true })!;
  x.drawImage(b, 0, 0);
  const p = x.getImageData(0, 0, w, b.height).data;
  b.close();
  return { d: Uint8Array.from({ length: p.length / 4 }, (_, i) => p[i * 4]), w, x0, z0 };
}
const at = (G: Green, a: number, b: number) => G.d[Math.min(G.d.length / G.w - 1, Math.max(0, b)) * G.w + Math.min(G.w - 1, Math.max(0, a))];
/** How green the ground is, 0 to 1. */
export function lush(G: Green, x: number, z: number) {
  const u = (x - G.x0) / CELL,
    v = (z - G.z0) / CELL,
    a = Math.floor(u),
    b = Math.floor(v),
    g = (i: number, k: number) => (at(G, i, k) & 63) / 60;
  return (g(a, b) * (a + 1 - u) + g(a + 1, b) * (u - a)) * (b + 1 - v) + (g(a, b + 1) * (a + 1 - u) + g(a + 1, b + 1) * (u - a)) * (v - b);
}
/** Chance by place: a tree of the light layer and the same one of its tile get the same. */
function dice(x: number, z: number, n: number) {
  let h = Math.imul(Math.round(x * 32) + n * 7919, 374761393) ^ Math.imul(Math.round(z * 32), 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}
/** metres of a tree of the map at scale 1, by kind */ const TALL = [12, 8, 5];
/** The map guesses a tree's kind by its height and knows poplar, willow and fruit tree alone. In this city fruit trees stand in gardens, mulberries, planes and acacias (one shape: broad and dark) in streets and parks, pines there too and on the planted hills. T: rows as World.trees. */
export function kindsOf(T: Float32Array, G: Green) {
  for (let e = 0; e < T.length; e += 6) {
    const k = T[e + 3];
    if (k > 2) continue;
    const [x, z] = [T[e], T[e + 2]],
      zone = at(G, Math.round((x - G.x0) / CELL), Math.round((z - G.z0) / CELL)) >> 6,
      r = dice(x, z, 1),
      h = TALL[k] * T[e + 4];
    if (r < SHARE[zone]) {
      T[e + 3] = PINE;
      T[e + 4] = Math.min(1.5, Math.max(0.35, h / 10));
      continue;
    }
    const own = dice(x, z, 2);
    if (k === 0 ? own < 0.75 : k === 1 ? own < 0.2 : zone === Z.garden && own < 0.45) continue;
    T[e + 3] = MULBERRY;
    T[e + 4] = Math.min(2, h / 6);
  }
}
