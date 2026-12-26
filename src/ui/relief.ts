import type { World } from '../world/world';
import { survey } from './survey';
export const SIDE = 2048;
/** Fields, bare ground, woods and the light on the hills, SIDE x SIDE pixels for the whole town square. */
export function relief(w: World) {
  const n = SIDE,
    st = (2 * w.half) / n,
    d = new Uint8ClampedArray(n * n * 4);
  const wood = new Uint8Array(n * n);
  for (let t = 0; t < w.trees.length; t += 6) {
    const i = Math.round((w.trees[t] + w.half) / st),
      k = Math.round((w.trees[t + 2] + w.half) / st);
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++) {
        const o = (k + a) * n + i + b;
        if (a * a + b * b < 6 && o >= 0 && o < n * n && wood[o] < 200) wood[o] += 50;
      }
  }
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      const X = -w.half + (i + 0.5) * st,
        Z = -w.half + (k + 0.5) * st,
        dx = w.heightAt(X + st, Z) - w.heightAt(X - st, Z),
        dz = w.heightAt(X, Z + st) - w.heightAt(X, Z - st),
        o = k * n + i;
      survey(d, o * 4, dx, dz, st, w.fieldAt(X, Z) > 0.5 ? w.cropAt(X, Z) : -1, w.plotEdgeAt(X, Z), wood[o] / 420);
    }
  return d;
}
