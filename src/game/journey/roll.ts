/** A car on rails for a scene: along a road, with a soft start and a stop to the metre. */
import * as THREE from 'three';
import type { World } from '../../world/world';
import type { Car } from '../../vehicles/car';
import { Path } from '../../vehicles/roads';
const o = [0, 0, 0, 0, 0, 0],
  P = new THREE.Vector3(),
  Q = new THREE.Quaternion();
/** The road through a stop, from `back` metres before it to `on` metres after it, and how far along that the stop lies. */
export function line(w: World, s: { x: number; z: number; yaw: number }, back: number, on: number) {
  const n = w.nearestRoad(s.x, s.z, 14, 4);
  if (!n) throw new Error('no road at the stop');
  const p = n.road.p,
    a = Math.max(0, n.k - 3),
    b = Math.min(p.length - 3, n.k + 3),
    way = (p[b] - p[a]) * Math.sin(s.yaw) + (p[b + 2] - p[a + 2]) * Math.cos(s.yaw) < 0 ? -3 : 3,
    pts: number[][] = [];
  const go = (dir: number, far: number) => {
    for (let k = n.k + (dir === way ? 0 : dir), l = 0; k >= 0 && k < p.length && l < far; k += dir) {
      const q = [p[k], p[k + 2], n.road.w, 14, 0],
        e = dir === way ? pts[pts.length - 1] : pts[0];
      if (e) l += Math.hypot(q[0] - e[0], q[1] - e[1]);
      if (dir === way) pts.push(q);
      else pts.unshift(q);
    }
  };
  go(way, on);
  go(-way, back);
  const path = new Path(pts, 0.25, 2.4, 2);
  return { path, at: path.project(s.x, s.z, 0, 1e9, [0, 0]) };
}
export class Roll {
  v = 0;
  /** m/s it wants to go */ top = 0;
  constructor(
    readonly car: Car,
    readonly path: Path,
    /** metres along it */ public s: number,
    /** where it stops */ public end = path.len,
  ) {
    car.setKin(true);
    this.pose();
    car.prev();
  }
  get done() {
    return this.end - this.s < 0.05;
  }
  private pose() {
    const c = this.car,
      L = this.path;
    L.at(Math.min(L.len, this.s + c.zf), o);
    const x = o[0],
      z = o[1];
    L.at(Math.max(0, this.s + c.zr), o);
    const yaw = Math.atan2(x - o[0], z - o[1]);
    L.at(this.s, o);
    c.pose(o[0], o[1], yaw, P, Q);
    c.kinMove(P, Q, this.v, Math.atan(o[5] * c.wb));
  }
  fixed(dt: number) {
    const left = Math.max(0, this.end - this.s);
    this.path.at(this.s, o);
    const want = Math.min(this.top, o[4], Math.sqrt(2 * 1.7 * left));
    this.v = want > this.v ? Math.min(want, this.v + 1.9 * dt) : Math.max(want, this.v - 4 * dt);
    this.s = left < 0.04 ? this.end : Math.min(this.end, this.s + this.v * dt);
    if (this.done) this.v = 0;
    this.car.ctl.gas = this.v < want - 0.05 ? 0.5 : 0;
    this.car.prev();
    this.pose();
  }
  /** Back to its own wheels. */
  off() {
    this.car.setKin(false, this.v);
  }
}
