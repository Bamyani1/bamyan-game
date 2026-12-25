import RAPIER from '@dimforge/rapier3d-compat';
import { G } from '../core/physics';
import type { Game, V3 } from '../core/types';
import type { Stuff } from './types';
/** What a wall is made of, for the dust and the sound. Things that know better write it down here by the number of their collider. */
export const MADE = new Map<number, Stuff>();
const GROUND: Partial<Record<string, Stuff>> = { water: 'water', asphalt: 'stone', rock: 'stone', gravel: 'stone', wood: 'wood' };
export function stuffOf(g: Game, c: RAPIER.Collider | null, at: V3, n: V3): Stuff {
  const w = g.world, soil = () => GROUND[w.surfaceAt(at.x, at.z)] ?? 'earth';
  if (c) {
    const m = MADE.get(c.handle); if (m) return m; const k = c.collisionGroups() >>> 16; if (k & G.VEHICLE) return 'metal'; if (k & G.PROP) return 'wood'; if (k & G.TERRAIN) return soil();
    /* round and upright: a tree when thin, a stack of straw when wide */ if (c.shapeType() === RAPIER.ShapeType.Cylinder) return c.radius() < 1.2 ? 'wood' : 'leaves';
  }
  if (n.y > 0.5 && at.y < w.heightAt(at.x, at.z) + 0.25) return soil();
  return KIND[inWall(g, at, n)];
}
const KIND: Stuff[] = ['mudbrick', 'wood', 'metal', 'glass', 'stone', 'cloth', 'earth', 'leaves'], CELL = 64, HALF = 2048;
/** The kind of the wall here, by the list that came with the town cell: at the place itself, then a little inside and before it, because the box that a bullet meets is not exactly the wall. */
function inWall(g: Game, at: V3, n: V3) {
  for (const d of [0, -0.2, 0.2, -0.4]) {
    const X = at.x + n.x * d + HALF, Y = at.y + n.y * d, Z = at.z + n.z * d + HALF, cx = Math.floor(X / CELL), cz = Math.floor(Z / CELL), l = g.world.made.get(`0,${cx},${cz}`); if (!l) continue;
    const e = ((Math.floor((X - cx * CELL) / 0.4) << 16) | (Math.floor((Z - cz * CELL) / 0.4) << 8) | Math.floor((Y - (l[0] / 100 - 1000)) / 0.4)) * 8; let a = 1, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m] < e) a = m + 1; else b = m; } if (a < l.length && l[a] < e + 8) return l[a] - e;
  }
  return 0;
}
