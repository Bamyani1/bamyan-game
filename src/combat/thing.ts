import * as THREE from 'three';
import type { V3 } from '../core/types';
import type { Blow, Fighter, Hit, Struck, Stuff } from './types';
export { ball, bar } from './body';
/** A thing that a bullet can hit though nobody is behind it: a lamp, a bottle of gas. It takes no side, so nobody aims at it by himself. */
export class Thing implements Fighter {
  readonly side = 'none' as const;
  readonly velocity = new THREE.Vector3();
  readonly yaw = 0;
  readonly crouching = false;
  readonly lit = 1;
  readonly prize = true;
  safe = 0;
  /** `reach`: metres along the ray to it, or -1. `hit`: only for bullets of the player and his friends. */
  constructor(
    readonly id: string,
    readonly position: V3,
    readonly stuff: Stuff,
    private o: { whole(): boolean; reach(from: V3, dir: V3): number; hit(b: Blow): Struck },
  ) {}
  get alive() {
    return this.o.whole();
  }
  eyes(p: V3) {
    return p.copy(this.position);
  }
  chest(p: V3) {
    return p.copy(this.position);
  }
  meet(from: V3, dir: V3, max: number): Hit | null {
    const l = this.o.reach(from, dir);
    return l >= 0 && l < max ? { dist: l, zone: 'chest', bone: '' } : null;
  }
  take(b: Blow): Struck {
    return b.by && b.by.side !== 'us' ? null : this.o.hit(b);
  }
}
