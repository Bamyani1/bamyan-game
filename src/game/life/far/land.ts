import type { World } from '../../../world/world';
import { plots } from '../../../world/valley/plots';
import { tileAt } from '../../../world/valley/format';
/** What stands near a point, the same way for the town and for the valleys around it. */
type XZ = { x: number; z: number };
/** Footprints of the houses whose first corner is within r metres. */
export function housesBy(w: World, x: number, z: number, r: number): { p: number[] }[] {
  const out: { p: number[] }[] = w.buildings.filter((b) => Math.hypot(b.p[0] - x, b.p[1] - z) < r);
  const H = w.half;
  if (x + r < H && x - r > -H && z + r < H && z - r > -H) return out;
  for (let k = tileAt(z - r); k <= tileAt(z + r); k++)
    for (let i = tileAt(x - r); i <= tileAt(x + r); i++) for (const b of plots(w, i, k)) if (Math.hypot(b.p[0] - x, b.p[1] - z) < r) out.push(b);
  return out;
}
/** Trunks within r metres, as x, z. */
export function treesBy(w: World, x: number, z: number, r: number): number[][] {
  const out: number[][] = [],
    take = (T: Float32Array, from: number, to: number) => {
      for (let k = from; k < to; k += 6) if (Math.hypot(T[k] - x, T[k + 2] - z) < r) out.push([T[k], T[k + 2]]);
    };
  take(w.trees, 0, w.trees.length);
  const H = w.half;
  if (!w.light || (x + r < H && x - r > -H && z + r < H && z - r > -H)) return out;
  for (const t of w.light.tiles.values())
    if (Math.abs(t.i - tileAt(x)) < 2 && Math.abs(t.k - tileAt(z)) < 2) take(w.light.trees, t.from * 6, (t.from + t.n) * 6);
  return out;
}
/** Is the point inside one of these footprints? */
export const inside = (L: { p: number[] }[], { x, z }: XZ) =>
  L.some(({ p }) => {
    let inn = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
      if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) inn = !inn;
    return inn;
  });
/** Metres from the point to the nearest of these footprints, 0 inside one. */
export function gap(L: { p: number[] }[], q: XZ) {
  if (inside(L, q)) return 0;
  let m = 1e9;
  for (const { p } of L)
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const ux = p[i] - p[j],
        uz = p[i + 1] - p[j + 1],
        t = Math.max(0, Math.min(1, ((q.x - p[j]) * ux + (q.z - p[j + 1]) * uz) / (ux * ux + uz * uz || 1)));
      m = Math.min(m, Math.hypot(p[j] + ux * t - q.x, p[j + 1] + uz * t - q.z));
    }
  return m;
}
/** Middle of a footprint. */
export const middle = (p: number[]): XZ => {
  let x = 0,
    z = 0;
  for (let i = 0; i < p.length; i += 2) {
    x += p[i];
    z += p[i + 1];
  }
  return { x: (2 * x) / p.length, z: (2 * z) / p.length };
};
/** Where the water of the nearest river ends, on the side of the point; null when no river is within r metres. */
export function bank(w: World, x: number, z: number, r = 220): XZ | null {
  let b = r,
    bx = 0,
    bz = 0,
    level = 0;
  for (const { p, y } of w.rivers)
    for (let i = 0; i < p.length - 3; i += 2) {
      const ux = p[i + 2] - p[i],
        uz = p[i + 3] - p[i + 1],
        t = Math.max(0, Math.min(1, ((x - p[i]) * ux + (z - p[i + 1]) * uz) / (ux * ux + uz * uz || 1))),
        qx = p[i] + ux * t,
        qz = p[i + 1] + uz * t,
        d = Math.hypot(qx - x, qz - z);
      if (d < b) {
        b = d;
        bx = qx;
        bz = qz;
        level = y[i / 2] + (y[i / 2 + 1] - y[i / 2]) * t;
      }
    }
  if (b >= r || b < 1) return null;
  const dx = (x - bx) / b,
    dz = (z - bz) / b;
  for (let d = 0; d < Math.min(b, 25); d += 0.2) if (w.heightAt(bx + dx * d, bz + dz * d) > level + 0.05) return { x: bx + dx * d, z: bz + dz * d };
  return null;
}
