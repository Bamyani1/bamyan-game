import * as THREE from 'three';
import { G, SOLID } from '../core/physics';
import type { Game, V3 } from '../core/types';
/** What he does with a wall before him, without a button of its own: crouched behind a low one he comes up to aim, at the end of a high one he leans out, and goes back when he lets go. */
const V = () => new THREE.Vector3(),
  _o = V(),
  _d = V(),
  _s = V(),
  WHAT = SOLID | G.VEHICLE | G.PROP,
  OUT = 0.52,
  soft = (x: number) => x * x * (3 - 2 * x),
  to = (a: number, b: number, k: number) => a + Math.max(-k, Math.min(k, b - a));
export class Cover {
  /** a low wall before him; the side on which a high one ends: 1 right, -1 left */ low = false;
  side: -1 | 0 | 1 = 0;
  /** 0..1 how far he has come up; -1..1 how far he leans out to the right */ up = 0;
  out = 0;
  /** where he stands now, seen from his feet */ readonly shift = V();
  private t = 0;
  private was = 0;
  constructor(private g: Game) {}
  clear() {
    this.low = false;
    this.side = 0;
    this.up = this.out = this.was = 0;
    this.shift.set(0, 0, 0);
  }
  private free(o: V3, d: V3, l: number) {
    return !this.g.physics.raycast(o, d, l, WHAT);
  }
  /** feet, direction of the view, crouched?, wants to shoot?, the shoulder he looks over */
  step(dt: number, p: V3, yaw: number, pitch: number, crouched: boolean, aim: boolean, shoulder: number) {
    if ((this.t -= dt) <= 0) {
      this.t = aim ? 0.08 : 0.16;
      this.look(p, yaw, pitch, crouched, aim, shoulder);
    }
    this.up = to(this.up, aim && this.low ? 1 : 0, dt / 0.2);
    this.out = to(this.out, aim ? this.side : 0, dt / 0.24);
    const k = soft(Math.abs(this.out)) * Math.sign(this.out) * OUT;
    this.shift.set(-Math.cos(yaw) * k, 0, Math.sin(yaw) * k);
    const v = dt > 0 ? (k - this.was) / dt : 0;
    this.was = k;
    return v;
  }
  private look(p: V3, yaw: number, pitch: number, crouched: boolean, aim: boolean, shoulder: number) {
    const c = Math.cos(pitch),
      d = _d.set(Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c),
      at = (h: number, r = 0) => _o.set(p.x - Math.cos(yaw) * r, p.y + h, p.z + Math.sin(yaw) * r);
    /* what he has begun he keeps until he lets go, unless the wall is gone */ const flat = _s.set(d.x, 0, d.z).normalize(),
      near = crouched ? 0.72 : 1.32,
      wall = !this.free(at(near), flat, 1.25);
    this.low = crouched && wall && this.free(at(1.42), d, 2.2);
    if (this.low || !wall) {
      if (!this.low && aim && this.side && !this.free(at(near), flat, 1.9)) return;
      this.side = 0;
      return;
    }
    if (aim && this.side && this.ok(at, d, near, this.side)) return;
    const s = (shoulder < 0 ? -1 : 1) as -1 | 1;
    this.side = this.ok(at, d, near, s) ? s : this.ok(at, d, near, -s as -1 | 1) ? (-s as -1 | 1) : 0;
  }
  /** Room to step to that side, and from there a free shot. */
  private ok(at: (h: number, r?: number) => V3, d: V3, h: number, s: -1 | 1) {
    const y = Math.atan2(d.x, d.z),
      a = _s.set(-Math.cos(y) * s, 0, Math.sin(y) * s);
    return this.free(at(h), a, OUT + 0.3) && this.free(at(h, (OUT + 0.12) * s), d, 2.4);
  }
}
