import * as THREE from 'three';
import type { Game, System } from './types';
import { clear, sample, type Short } from './kinds';
import KINDS from './kinds.json';
/** Builds shaders and hands textures to the graphics chip while the loading screen is up. Otherwise each new thing stops the picture when it first comes into view. soon: what some parts have prepared already. */
export async function warm(g: Game, sys: System[], step: (k: number) => void, soon: Map<string, Promise<THREE.Object3D[]>>) {
  const extra = new THREE.Group();
  for (const s of sys) for (const o of (await (soon.get(s.name) ?? s.warm?.())) ?? []) extra.add(o);
  const samples = (KINDS as unknown as Short[]).map(sample);
  extra.add(...samples); // what is built only when the player comes near
  try {
    await g.engine.gate.all([g.scene, extra], step);
  } catch (e) {
    console.warn('warm-up', e);
  }
  clear(samples);
  for (const s of sys) s.warmed?.();
  g.engine.gate.on = true;
  g.engine.focus.make();
}
