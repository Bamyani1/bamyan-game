/** The houses of a valley tile as plots, like the buildings of the town: for what stands and lives beside them. */
import type { World } from '../world';
import { middleOf, tileKey } from './format';

/** p = corners x,z; k = kind; s = a number from 0 to 1 that is always the same for this house. */
export interface Plot {
  p: number[];
  k: string;
  s: number;
}

/** From the boxes of the light layer: the middle comes first in the row, then half length and width (sixteenths of a metre) and the turn. */
export function plots(w: World, i: number, k: number): Plot[] {
  const H = w.light?.tiles.get(tileKey(i, k))?.houses,
    out: Plot[] = [];
  if (!H) return out;
  const X = middleOf(i),
    Z = middleOf(k);
  for (let e = 0; e + 6 < H.length; e += 7) {
    const x = X + H[e] / 16,
      z = Z + H[e + 1] / 16,
      a = H[e + 2] / 16,
      b = H[e + 3] / 16,
      t = (H[e + 4] / 1e4) * Math.PI * 2,
      c = Math.cos(t),
      s = Math.sin(t),
      p: number[] = [];
    for (const [u, v] of [
      [-a, -b],
      [a, -b],
      [a, b],
      [-a, b],
    ])
      p.push(x + u * c - v * s, z + u * s + v * c);
    const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
    out.push({ p, k: 'mud', s: n - Math.floor(n) });
  }
  return out;
}
