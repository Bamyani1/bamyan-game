/** Holy ground: mosques, shrines, graves. Whoever stands there takes no harm, nobody fights there, and nothing there breaks. A city names its places in `City.holy`; Bamyan's come from its map. */
import type { Game } from '../core/types';
import { inside, off } from '../world/valley/byhand';
import { here } from './index';
interface Ground {
  p: number[];
  /** so many metres round the outline belong to it */ r: number;
  box: [x0: number, z0: number, x1: number, z1: number];
}
/** Bamyan: the yard round a mosque, in metres, and the shrines as x, z, radius: Yakhsoz with its grove, the old tomb, the shrine at Band-e Haibat. */
const YARD = 5,
  SHRINES = [[-569, -585, 22], [-692, -639, 9], [851.4, 18723.6, 14]];
const ground = (p: number[], r: number): Ground => {
  const X = p.filter((_, i) => !(i & 1)),
    Z = p.filter((_, i) => i & 1);
  return { p, r, box: [Math.min(...X) - r, Math.min(...Z) - r, Math.max(...X) + r, Math.max(...Z) + r] };
};
let made: Ground[] | null = null;
const grounds = (g: Game) =>
  (made ??= here.core
    ? [...g.world.buildings.filter((b) => b.k === 'mosque').map((b) => ground(b.p, YARD)), ...SHRINES.map(([x, z, r]) => ground([x, z], r))]
    : (here.byhand ?? []).filter((o) => here.holy?.includes(o.id.split(/[ _]/)[0])).map((o) => ground(o.p, 0)));
/** Is this spot on holy ground? In Bamyan only while no mission runs: their fights are laid out without it. */
export function holy(g: Game, p: { x: number; z: number }) {
  if (!here || (here.core && g.missions?.active)) return false;
  for (const { p: l, r, box } of grounds(g)) if (p.x > box[0] && p.x < box[2] && p.z > box[1] && p.z < box[3] && (r ? off(l, p.x, p.z) < r : inside(l, p.x, p.z))) return true;
  return false;
}
/** The nearest spot outside, a few steps from the edge; the spot itself when it is not holy. */
export function beside(g: Game, p: { x: number; z: number }) {
  if (!holy(g, p)) return { x: p.x, z: p.z };
  for (let r = 2; r < 400; r += 2)
    for (let a = 0; a < 24; a++) {
      const s = Math.sin((a * Math.PI) / 12),
        c = Math.cos((a * Math.PI) / 12);
      if (![0, 1.5, 3].some((m) => holy(g, { x: p.x + s * (r + m), z: p.z + c * (r + m) }))) return { x: p.x + s * (r + 3), z: p.z + c * (r + 3) };
    }
  return { x: p.x, z: p.z };
}
