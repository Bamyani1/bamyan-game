import type RAPIER from '@dimforge/rapier3d-compat';
import { G } from '../core/physics';
import type { Game, V3 } from '../core/types';
import type { Stuff } from './types';
/** What a wall is made of, for the dust and the sound. Things that know better write it down here by the number of their collider. */
export const MADE = new Map<number, Stuff>();
export function stuffOf(g: Game, c: RAPIER.Collider | null, at: V3, n: V3): Stuff {
  if (c) { const m = MADE.get(c.handle); if (m) return m; const k = c.collisionGroups() >>> 16; if (k & G.VEHICLE) return 'metal'; if (k & G.PROP) return 'wood'; }
  const w = g.world, ground = at.y < w.heightAt(at.x, at.z) + 0.25 && n.y > 0.5; if (ground) { const s = w.surfaceAt(at.x, at.z); return s === 'water' ? 'water' : s === 'asphalt' || s === 'rock' || s === 'gravel' ? 'stone' : s === 'wood' ? 'wood' : 'earth'; } return 'mudbrick';
}
