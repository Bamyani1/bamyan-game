import * as THREE from 'three';
import { RAPIER, SOLID, groups, type Physics } from '../core/physics';
const S = 0.4,
  DOWN = new THREE.Vector3(0, -1, 0),
  SIDE = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ],
  NO = { x: 0, y: 0, z: 0, w: 1 },
  _o = new THREE.Vector3();
/** Is he shut in? Looks for a way out over the ground, step by step and with every climb he can do, a few spots at a time. A yard without a gate, for example, into which he dropped from a roof. */
export class ShutIn {
  private at = new Map<number, number[]>();
  private q: [number, number, number][] = [];
  private n = 0;
  private body = new RAPIER.Capsule(0.42, 0.25);
  private x: number;
  private z: number;
  constructor(
    private ph: Physics,
    p: THREE.Vector3,
    private climb: (from: THREE.Vector3, yaw: number) => THREE.Vector3 | null,
  ) {
    /* another grid each time: what one misses in a narrow place the next one sees */ this.x = p.x + (Math.random() - 0.5) * 0.3;
    this.z = p.z + (Math.random() - 0.5) * 0.3;
    this.add(0, 0, p.y);
  }
  private key(i: number, k: number) {
    return i * 10007 + k;
  }
  private add(i: number, k: number, y: number) {
    const a = this.key(i, k),
      l = this.at.get(a);
    if (l?.some((o) => Math.abs(o - y) < 0.3)) return;
    if (l) l.push(y);
    else this.at.set(a, [y]);
    this.q.push([i, k, y]);
  }
  private free(x: number, y: number, z: number) {
    return !this.ph.world.intersectionWithShape({ x, y: y + 1.03, z }, NO, this.body, undefined, groups(0xffff, SOLID));
  }
  /** Is this one of the spots he can get to, or right beside one? `high`: he may be in the middle of a jump. */ has(p: THREE.Vector3, high = 0.6) {
    const i = Math.round((p.x - this.x) / S),
      k = Math.round((p.z - this.z) / S);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (this.at.get(this.key(i + a, k + b))?.some((y) => Math.abs(y - p.y) < high)) return true;
    return false;
  }
  /** true: shut in, false: there is a way, null: not known yet */
  step(count: number): boolean | null {
    for (; count > 0; count--) {
      const c = this.q[this.n++];
      if (!c) return true;
      const [i, k, y] = c;
      if (this.n > 2600 || Math.hypot(i, k) * S > 45) return false;
      const x = this.x + i * S,
        z = this.z + k * S;
      for (const [a, b] of SIDE) {
        const X = x + a * S,
          Z = z + b * S,
          f = this.ph.raycast(_o.set(X, y + 0.95, Z), DOWN, 30),
          up = f ? f.point.y - y : -99;
        let way = !!f && this.free(X, Math.max(y, f.point.y), Z) && up <= (f.normal.y > 0.645 && f.normal.y < 0.98 ? 0.48 : 0.36);
        if (way && up < -0.6) way = this.free(X, f!.point.y, Z);
        if (way) {
          this.add(i + a, k + b, f!.point.y);
          continue;
        }
        const t = this.climb(_o.set(x, y, z), Math.atan2(a, b));
        if (t) this.add(Math.round((t.x - this.x) / S), Math.round((t.z - this.z) / S), t.y);
      }
    }
    return null;
  }
}
