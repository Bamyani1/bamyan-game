/** Babur's Gardens piece by piece, for the worker: built along the garden's own axes, then turned to its real place. */
import { Mesh, type Built, type Lod, type P } from '../../../brick/mesh';
import { bath, inn, palace, pavilion, sheds } from './houses';
import { mosque, tomb } from './marble';
import { O, U } from './plan';
import { lowerPart, paving, upperPart } from './terraces';
import { north, south, street } from './walls';
export const MID: P = [O[0], O[1]];
const PARTS = {
  west: (m: Mesh) => (inn(m), bath(m), street(m)),
  low: (m: Mesh) => lowerPart(m, 0, 7),
  high: (m: Mesh) => lowerPart(m, 7, 14),
  north: (m: Mesh) => (north(m, 0, 2), sheds(m)),
  south,
  east: (m: Mesh) => north(m, 2, 7),
  upper: (m: Mesh) => (upperPart(m), paving(m)),
  pavilion,
  palace,
  marble: (m: Mesh) => (mosque(m), tomb(m)),
};
export const BLOCKS = Object.keys(PARTS) as (keyof typeof PARTS)[];
export function build(b: keyof typeof PARTS, lod: Lod): Built {
  const m = new Mesh(lod, [0, 0]);
  PARTS[b](m);
  for (const l of [m.p, m.n])
    for (let i = 0; i < l.length; i += 3) {
      const [s, v] = [l[i], l[i + 2]];
      l[i] = U[0] * s - U[1] * v;
      l[i + 2] = U[1] * s + U[0] * v;
    }
  return m.data();
}
