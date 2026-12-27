import * as THREE from 'three';
import type { Game } from '../core/types';
import type { Person } from './person';
/** seconds in which somebody is gone or there again */ const TIME = 0.22;
/** Whoever stands between the lens and the hero, or right before the lens, dissolves; whoever lies on the ground stays. */
export class Clear {
  private gone = new Map<Person, number>();
  /** `far`: metres over the ground from the lens to him, 0: nobody has to give way. */
  step(dt: number, g: Game, him: THREE.Vector3, far: number) {
    const c = g.camera.position,
      out = g.engine.uniforms.gGone.value,
      x = far ? (him.x - c.x) / far : 0,
      z = far ? (him.z - c.z) / far : 0;
    if (far)
      for (const n of g.npcs.list as unknown as Person[]) {
        const dx = n.position.x - c.x,
          dz = n.position.z - c.z,
          d = dx * dx + dz * dz;
        if (d > 9 || this.gone.has(n) || n.down || n.limp || !n.rig?.root.visible) continue;
        if (this.before(dx, dz, x, z, far)) this.gone.set(n, 0);
      }
    let i = 0;
    for (const [n, k] of this.gone) {
      const dx = n.position.x - c.x,
        dz = n.position.z - c.z,
        to = far && !n.down && !n.limp && n.rig && this.before(dx, dz, x, z, far, 0.15) ? 1 : 0,
        q = to ? Math.min(1, k + dt / TIME) : k - dt / TIME;
      if (q <= 0) this.gone.delete(n);
      else {
        this.gone.set(n, q);
        if (i < out.length) out[i++].set(n.position.x, n.position.z, 0, q);
      }
    }
    for (; i < out.length; i++) out[i].w = 0;
  }
  /** `more`: metres more until he counts as out of the way again. */
  private before(dx: number, dz: number, x: number, z: number, far: number, more = 0) {
    const l = dx * x + dz * z,
      off = Math.abs(dx * z - dz * x);
    return (l > -0.2 && l < far - 0.7 + more && off < 0.45 + more) || Math.hypot(dx, dz) < 1 + more;
  }
}
