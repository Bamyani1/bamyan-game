import * as THREE from 'three';
import { G, SOLID, type Physics } from '../core/physics';

const from = new THREE.Vector3(),
  n = new THREE.Vector3(),
  dir = new THREE.Vector3(),
  DOWN = new THREE.Vector3(0, -1, 0),
  WALLS = SOLID | G.PROP | G.VEHICLE;

/** What lies on the hero's way while a recording leads him: people in a studio had neither walls nor drops, so he learns of them in time. */
export class Way {
  /** seconds until he trusts the ground again: there he goes as quickly as the keys say, not like somebody who has room to run out */ private drop = 0;
  private n = 0;
  /** the wall before him, straight out of it, and how far it is */ private wall = new THREE.Vector3();
  private far = 9;
  constructor(private physics: () => Physics) {}
  /** `x`, `z`: how he goes, m/s. True: within the way a stop takes there is no ground, or it lies much lower. */
  edge(dt: number, p: THREE.Vector3, x: number, z: number) {
    this.drop -= dt;
    const v = Math.hypot(x, z);
    if (v > 0.9 && this.n++ % 3 === 0) {
      const far = 0.35 + 0.36 * v;
      for (const k of [0.4, 1]) {
        const d = k * far;
        if (!this.physics().raycast(from.set(p.x + (x / v) * d, p.y + 0.6 + 0.5 * d, p.z + (z / v) * d), DOWN, 1.2 + d, WALLS)) this.drop = 0.5;
      }
    }
    return this.drop > 0;
  }
  /** Turns a wish that leads into a wall along the wall; straight into it he slows down in time, unless he storms on. */
  along(p: THREE.Vector3, w: { x: number; z: number }, storms: boolean) {
    const v = Math.hypot(w.x, w.z);
    if (v < 0.05) return;
    dir.set(w.x / v, 0, w.z / v);
    if (this.n++ % 3 === 0) {
      this.far = 9;
      for (const [y, reach] of [
        [1.1, storms ? 0.42 : 0.42 + 0.45 * v],
        [0.5, 0.42],
      ]) {
        const h = this.physics().raycast(from.set(p.x, p.y + y, p.z), dir, reach, WALLS);
        if (!h || Math.abs(h.normal.y) > 0.4) continue;
        n.copy(h.normal).setY(0).normalize();
        const far = -h.dist * dir.dot(n);
        if (far > 0 && far < this.far) {
          this.far = far;
          this.wall.copy(n);
        }
      }
    }
    if (this.far > 8) return;
    const into = w.x * this.wall.x + w.z * this.wall.z,
      most = -Math.max(0, (this.far - 0.4) * 2.4);
    if (into >= most) return;
    w.x += this.wall.x * (most - into);
    w.z += this.wall.z * (most - into);
    if (Math.hypot(w.x, w.z) < 0.35 * v && most > -0.3) w.x = w.z = 0;
  }
}
