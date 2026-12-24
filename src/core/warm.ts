import * as THREE from 'three';
import type { Game, System } from './types';
/** Builds shaders and hands textures to the graphics chip while the loading screen is up. Otherwise each new thing stops the picture when it first comes into view. */
export async function warm(g: Game, sys: System[], step: (k: number) => void) {
  const extra = new THREE.Group();
  for (const s of sys) for (const o of (await s.warm?.()) ?? []) extra.add(o);
  try { await g.engine.gate.all([g.scene, extra], step); } catch (e) { console.warn('warm-up', e); }
  for (const s of sys) s.warmed?.(); g.engine.gate.on = true; g.engine.focus.make();
}
