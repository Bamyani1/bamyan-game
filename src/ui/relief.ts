import type { World } from '../world/world';
import { M } from './mapdraw';
export const SIDE = 2048;
/** Fields, bare ground, woods and the light on the hills, SIDE x SIDE pixels for the whole map. */
export function relief(w: World) {
  const n = SIDE, st = (2 * w.half) / n, d = new Uint8ClampedArray(n * n * 4);
  const wood = new Uint8Array(n * n); for (let t = 0; t < w.trees.length; t += 6) { const i = Math.round((w.trees[t] + w.half) / st), k = Math.round((w.trees[t + 2] + w.half) / st); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const o = (k + a) * n + i + b; if (a * a + b * b < 6 && o >= 0 && o < n * n && wood[o] < 200) wood[o] += 50; } }
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
    const X = -w.half + (i + 0.5) * st, Z = -w.half + (k + 0.5) * st, dx = w.heightAt(X + st, Z) - w.heightAt(X - st, Z), dz = w.heightAt(X, Z + st) - w.heightAt(X, Z - st), sl = Math.hypot(dx, dz) / (2 * st); let q = M.ground, sh = 1 - ((dx * 0.55 + dz * 0.75) / (st * 2)) * 0.6; sh = sh < 1 ? 1 - (1 - sh) / (1 + (1 - sh) * 1.2) : sh;
    if (w.fieldAt(X, Z) > 0.5) { q = M.field[w.cropAt(X, Z)] ?? M.field[0]; if (w.plotEdgeAt(X, Z) < 1.6) sh *= 0.86; } const t = Math.min(0.85, sl * 0.8), o = (k * n + i) * 4, g = wood[k * n + i] / 420; sh = Math.max(0.5, Math.min(1.12, sh));
    d[o] = ((q[0] * (1 - t) + 196 * t) * (1 - g) + 104 * g) * sh; d[o + 1] = ((q[1] * (1 - t) + 152 * t) * (1 - g) + 142 * g) * sh; d[o + 2] = ((q[2] * (1 - t) + 108 * t) * (1 - g) + 78 * g) * sh; d[o + 3] = 255;
  }
  return d;
}
