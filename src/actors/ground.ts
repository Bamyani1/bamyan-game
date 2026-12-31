// What is under his feet, for whoever makes his steps heard.
import * as THREE from 'three';
import { next } from '../core/next';
import type { Game, Surface } from '../core/types';
import { MADE } from '../combat/stuff';

const DOWN = new THREE.Vector3(0, -1, 0);

export function surface(g: Game, p: THREE.Vector3): Surface {
  const w = g.world,
    { x, y, z } = p,
    high = y - w.heightAt(x, z);
  if (w.onDeck(x, z, y)) return w.surfaceAt(x, z, y);
  if (next.on) {
    const c = g.physics.raycast(p.clone().setY(y + 0.3), DOWN, 0.7)?.collider,
      m = c && MADE.get(c.handle);
    if (m === 'earth') return 'bags';
    if (m === 'wood') return 'wood';
    if (m) return 'rock';
    /* nobody wrote it down and it is as high as a house */ if (c && high > 1.9) return 'roof';
  }
  return high > 0.6 ? 'rock' : w.surfaceAt(x, z);
}
