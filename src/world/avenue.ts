/** The road from the bazaar to the cliff: concrete slabs between two close rows of old poplars, as on every video of it. The map has only some of the trees. */
import type { Road } from './world';
/** End nodes of its long piece, and the metres of it that are free of trees at the lamp square. */
const A = 482, B = 494, FREE = 46;
const hash = (i: number, k: number) => { const q = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return q - Math.floor(q); };
export const avenueOf = (roads: Road[]) => roads.find((r) => r.a === A && r.b === B);
/** Calls f every `step` metres: place, direction of the road, metres from its start. */
export function along(r: Road, step: number, f: (x: number, z: number, tx: number, tz: number, s: number) => void) {
  let s = 0, next = 0; for (let k = 0; k + 5 < r.p.length; k += 3) { const x = r.p[k], z = r.p[k + 2], dx = r.p[k + 3] - x, dz = r.p[k + 5] - z, l = Math.hypot(dx, dz) || 1; while (next < s + l) { const t = (next - s) / l; f(x + dx * t, z + dz * t, dx / l, dz / l, next); next += step; } s += l; }
}
/** The trees of the map with both rows closed up. Rows as in World.trees. */
export function rows(roads: Road[], trees: Float32Array): Float32Array {
  const r = avenueOf(roads); if (!r) return trees; const add: number[] = [], line: [number, number][] = []; along(r, 4, (x, z, _a, _b, s) => { if (s > FREE) line.push([x, z]); });
  const own = (x: number, z: number) => x > -420 && x < -270 && z < -90 && z > -660 && line.some(([a, b]) => Math.hypot(a - x, b - z) < 9.5), keep: number[] = []; for (let i = 0; i < trees.length; i += 6) if (!own(trees[i], trees[i + 2])) for (let k = 0; k < 6; k++) keep.push(trees[i + k]);
  for (const side of [-1, 1]) { let i = side + 2; along(r, 3.1, (x, z, tx, tz, s) => { i++; if (s < FREE || hash(i, side) < 0.07) return; const d = r.w / 2 + 1.75 + hash(i, 3) * 0.8, q = (hash(i, 5) - 0.5) * 1.3; add.push(x - tz * side * d + tx * q, 0, z + tx * side * d + tz * q, 0, 0.92 + hash(i, 7) * 0.45, hash(i, 9) * 6.283); }); }
  return new Float32Array([...keep, ...add]);
}
