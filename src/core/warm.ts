import * as THREE from 'three';
import type { Game, NpcModel, System } from './types';
const FOLK: NpcModel[] = ['man_a', 'man_b', 'man_c', 'elder_man', 'woman_a', 'woman_b', 'woman_c', 'boy', 'looter_a', 'looter_b'];
const nap = (ms = 0) => new Promise<void>((r) => setTimeout(r, ms));
/** Builds shaders and hands textures to the graphics chip while the loading screen is up. Otherwise each new thing stops the picture when it first comes into view. */
export async function warm(g: Game, sys: System[], step: (k: number) => void) {
  const extra = new THREE.Group(), p = g.camera.position;
  // one of everybody and of everything that drives: they are not in the scene yet
  const folk = FOLK.flatMap((model, i) => [0, 1].map((look) => { try { return g.npcs.spawn({ model, look, x: p.x + i, z: p.z + 30, id: `warm_${model}_${look}` } as never); } catch { return null; } }));
  for (const s of sys) for (const o of (await s.warm?.()) ?? []) extra.add(o);
  for (let t = 0; t < 40 && folk.some((n) => n && !(n as unknown as { rig: unknown }).rig); t++) await nap(50);
  try { await g.engine.gate.all([g.scene, extra], step); } catch (e) { console.warn('warm-up', e); }
  for (const n of folk) n?.remove(); for (const s of sys) s.warmed?.(); g.engine.gate.on = true; g.engine.focus.make();
}
