import RAPIER from '@dimforge/rapier3d-compat';
import { G } from '../core/physics';
import type { Game, V3 } from '../core/types';
import type { Stuff } from './types';
/** What a wall is made of, for the dust and the sound. Things that know better write it down here by the number of their collider. */
export const MADE = new Map<number, Stuff>();
const GROUND: Partial<Record<string, Stuff>> = { water: 'water', asphalt: 'stone', rock: 'stone', gravel: 'stone', wood: 'wood' };
export function stuffOf(g: Game, c: RAPIER.Collider | null, at: V3, n: V3): Stuff {
  const w = g.world,
    soil = () => GROUND[w.surfaceAt(at.x, at.z, at.y)] ?? 'earth';
  if (c) {
    const m = MADE.get(c.handle);
    if (m) return m;
    const k = c.collisionGroups() >>> 16;
    if (k & G.VEHICLE) return 'metal';
    if (k & G.PROP) return 'wood';
    if (k & G.TERRAIN) return soil();
    /* round and upright: a tree when thin, a stack of straw when wide */ if (c.shapeType() === RAPIER.ShapeType.Cylinder)
      return c.radius() < 1.2 ? 'wood' : 'leaves';
  }
  if (n.y > 0.5 && at.y < w.heightAt(at.x, at.z) + 0.25) return soil();
  return seen(g, at, -n.x, -n.y, -n.z) === 1 ? KIND[FACE.kind] : 'mudbrick';
}
const KIND: Stuff[] = ['mudbrick', 'wood', 'metal', 'glass', 'stone', 'cloth', 'earth', 'leaves', 'stone'],
  CELL = 64,
  HALF = 2048,
  S = 0.4;
/** What `seen` found: the way the wall faces, its kind (see made() in world/town/order.ts; 8 is burnt brick) and how far from `at` along the ray. */
export const FACE = { x: 0, z: 0, kind: 0, d: 0 };
/** A bullet meets a plain box, the eye sees a wall with niches, frames and goods before it. Looks along the ray around `at` for the wall that is seen there. 1: found, 0: nothing to be seen there, -1: not known here. */
export function seen(g: Game, at: V3, dx: number, dy: number, dz: number): 1 | 0 | -1 {
  let known = false,
    last = -1;
  FACE.d = 1e9;
  for (let s = -0.45; s < 0.75; s += 0.1) {
    if (FACE.d < s - 0.3) break;
    const X = at.x + dx * s + HALF,
      Y = at.y + dy * s,
      Z = at.z + dz * s + HALF,
      cx = Math.floor(X / CELL),
      cz = Math.floor(Z / CELL),
      l = g.world.made.get(`0,${cx},${cz}`);
    if (!l) continue;
    known = true;
    const x = Math.floor((X - cx * CELL) / S),
      z = Math.floor((Z - cz * CELL) / S),
      low = l[0] - 1000,
      y = Math.floor((Y - low) / S),
      n = l[1],
      e = (x << 16) | (z << 8) | y;
    if (e === last || y < 0) continue;
    last = e;
    let a = 0,
      b = n;
    while (a < b) {
      const m = (a + b) >> 1;
      if (l[2 + m] < e) a = m + 1;
      else b = m;
    }
    for (; a < n && l[2 + a] === e; a++) {
      const q = l[2 + n + a],
        t = ((q >>> 14) / 1024) * 6.28319,
        nx = Math.sin(t),
        nz = Math.cos(t),
        f = nx * dx + nz * dz;
      if (f > -0.12) continue;
      const mx = cx * CELL + (x + 0.5) * S - HALF,
        mz = cz * CELL + (z + 0.5) * S - HALF,
        d = (((q >>> 4) & 1023) / 1278 - S - (at.x - mx) * nx - (at.z - mz) * nz) / f;
      if (
        d >= FACE.d ||
        d < -0.5 ||
        d > 0.8 ||
        Math.abs(at.x + dx * d - mx) > S * 0.62 ||
        Math.abs(at.z + dz * d - mz) > S * 0.62 ||
        Math.abs(at.y + dy * d - low - (y + 0.5) * S) > S * 0.62
      )
        continue;
      FACE.d = d;
      FACE.x = nx;
      FACE.z = nz;
      FACE.kind = q & 15;
    }
  }
  return FACE.d < 1e8 ? 1 : known ? 0 : -1;
}
