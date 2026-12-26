import type * as THREE from 'three';
import type { Game, V3 } from '../../../../core/types';
/** The lamps of the camp really light who stands beside them. The number of lights is part of every material, so none may be added: the town's own, 14 km away, shine here as long as the camp is lit (the same way as in pieces/cellar.ts). */
export class Shine {
  private l: { o: THREE.PointLight; p: V3; c: THREE.Color; d: number; e: number }[] = [];
  private f = () => this.set();
  constructor(
    private g: Game,
    /** every flame that burns */ private flames: () => V3[],
  ) {
    for (const q of g.scene.getObjectByName('town')?.children ?? []) {
      const o = q as THREE.PointLight;
      if (o.isPointLight) this.l.push({ o, p: o.position.clone(), c: o.color.clone(), d: o.distance, e: o.decay });
    }
    g.engine.before.push(this.f);
  }
  private set() {
    const c = this.g.player.position,
      t = this.g.time,
      near = this.flames()
        .map((p) => ({ p, d: p.distanceTo(c) }))
        .filter((q) => q.d < 45)
        .sort((a, b) => a.d - b.d);
    this.l.forEach(({ o }, i) => {
      const q = near[i];
      if (!q) {
        o.intensity = 0;
        return;
      }
      const s = q.p.x * 3.1 + q.p.z,
        k = Math.min(1, (45 - q.d) / 12);
      o.position.copy(q.p);
      o.color.setRGB(1, 0.66, 0.36);
      o.distance = 13;
      o.decay = 1.5;
      o.intensity = 3.2 * k * (0.94 + 0.04 * Math.sin(t * 7 + s) + 0.03 * Math.sin(t * 17.3 + s * 2));
    });
  }
  end() {
    const b = this.g.engine.before,
      i = b.indexOf(this.f);
    if (i < 0) return;
    b.splice(i, 1);
    for (const q of this.l) {
      q.o.position.copy(q.p);
      q.o.color.copy(q.c);
      q.o.distance = q.d;
      q.o.decay = q.e;
      q.o.intensity = 0;
    }
    this.l = [];
  }
}
