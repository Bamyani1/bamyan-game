import * as THREE from 'three';
import type { Rig } from '../actors/rig';
import type { Car } from './car';
import type { Wheel } from './model';
import { clamp } from './specs';
/** What the driver has before him, beside the gauges: the hands on the wheel, and how the people inside sway. */
const X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  p = new THREE.Vector3(),
  q = new THREE.Vector3(),
  e = new THREE.Vector3(),
  n = new THREE.Vector3();
/** Where a hand rests: angle on the rim above the horizontal, and how far it may be taken along before it grips anew. */
const HOME = 0.32,
  UP = 1.05,
  DOWN = -0.62;
/** A point on the rim. i: 0 left, 1 right. a: angle above the horizontal, on that hand's side. */
export function rim(w: Wheel, i: number, a: number, out: THREE.Vector3) {
  return out
    .copy(w.pos)
    .addScaledVector(X, (i ? -1 : 1) * Math.cos(a) * w.r)
    .addScaledVector(w.up, Math.sin(a) * w.r);
}
/** The angle of a hand that goes along with the wheel and stops at the end of its reach: for people seen from outside. */
export const along = (i: number, turn: number) => clamp(HOME + (i ? turn : -turn), DOWN, UP);
/** Two hands on a turning wheel. Each goes along with the rim; at the end of its reach it lets go, one hand at a time, and takes a new hold further back. */
export class Hands {
  private a = [HOME, HOME];
  private t = [1, 1];
  private from = [HOME, HOME];
  private to = [HOME, HOME];
  private last = 0;
  update(dt: number, turn: number) {
    const d = turn - this.last;
    this.last = turn;
    const busy = this.t[0] < 1 || this.t[1] < 1;
    let one = busy;
    for (let i = 0; i < 2; i++) {
      const go = i ? d : -d;
      if (this.t[i] < 1) {
        this.t[i] = Math.min(1, this.t[i] + dt / 0.2);
        const k = this.t[i];
        this.a[i] = this.from[i] + (this.to[i] - this.from[i]) * k * k * (3 - 2 * k);
        continue;
      }
      this.a[i] = clamp(this.a[i] + go, DOWN - 0.5, UP + 0.4);
      if (one) continue;
      const s = this.a[i],
        end = s > UP ? DOWN + 0.35 : s < DOWN ? UP - 0.3 : Math.abs(turn) < 0.12 && Math.abs(d) < 0.02 && Math.abs(s - HOME) > 0.2 ? HOME : null;
      if (end === null) continue;
      this.from[i] = s;
      this.to[i] = end;
      this.t[i] = 0;
      one = true;
    }
  }
  /** Puts the palms of the figure on the rim. `root` is the figure's own space, which stands parallel to the vehicle. */
  hold(r: Rig, w: Wheel, car: THREE.Object3D, root: THREE.Object3D) {
    for (let i = 0; i < 2; i++) {
      const o = r.palms[i],
        a = this.a[i],
        lift = Math.sin(Math.PI * this.t[i]) * (this.t[i] < 1 ? 1 : 0);
      rim(w, i, a, p);
      n.copy(p).sub(w.pos).normalize(); /* outwards from the hub */
      p.addScaledVector(n, -0.02 + 0.06 * lift).addScaledVector(w.axis, 0.012 + 0.05 * lift);
      car.localToWorld(p);
      root.worldToLocal(o.p.copy(p));
      o.f.copy(w.axis).multiplyScalar(-0.86).addScaledVector(w.up, 0.42).addScaledVector(n, -0.12).normalize();
      o.n.copy(n).multiplyScalar(-0.9).addScaledVector(w.axis, -0.42).normalize();
      o.w = o.dir = 1;
      o.grip = 1 - 0.7 * lift;
    }
    r.elbows = 0.55;
    r.handW[0] = r.handW[1] = 0;
  }
}
/** People in a car are thrown a little to the outside of a bend, forward when it brakes and back when it pulls away; they settle with a small swing. Metres sideways and lengthways at one metre above the seat. */
export class Sway {
  x = 0;
  z = 0;
  private vx = 0;
  private vz = 0;
  private v0 = 0;
  private az = 0;
  update(dt: number, speed: number, yawRate: number, snug = 1) {
    if (dt <= 0) return;
    dt = Math.min(dt, 0.05);
    const acc = clamp((speed - this.v0) / dt, -14, 14);
    this.v0 = speed;
    this.az += (acc - this.az) * Math.min(1, dt * 12);
    const tx = clamp(-speed * yawRate, -9, 9) * 0.017 * snug,
      tz = clamp(-this.az, -5, 9) * 0.016 * snug;
    this.vx += ((tx - this.x) * 60 - this.vx * 9) * dt;
    this.vz += ((tz - this.z) * 60 - this.vz * 9) * dt;
    this.x = clamp(this.x + this.vx * dt, -0.2, 0.2);
    this.z = clamp(this.z + this.vz * dt, -0.12, 0.2);
  }
  /** Leans a figure whose origin is its seat: what is higher moves further, the legs stay. */
  lean(m: THREE.Matrix4, s: [number, number, number]) {
    m.set(1, this.x, 0, s[0], 0, 1, 0, s[1], 0, this.z, 1, s[2], 0, 0, 0, 1);
  }
}
/** First person at the wheel: the driver sees his own arms and lap, not the inside of his head. */
export function headless(r: Rig, on: boolean) {
  const B = (r as unknown as { def: { bones: { name: string; parent: number }[] } }).def.bones;
  if (!on && !r.girth) return;
  const g = (r.girth ??= new Float32Array(B.length * 3).fill(1)),
    top = B.findIndex((b) => /(^|_)Head$/.test(b.name));
  if (top < 0) return;
  const kept = KEPT.get(r) ?? g.slice();
  if (on && !KEPT.has(r)) KEPT.set(r, kept);
  for (let i = top; i < B.length; i++) {
    let k = i;
    while (k > top) k = B[k].parent;
    if (k === top) for (let j = 0; j < 3; j++) g[i * 3 + j] = on ? 1e-3 : kept[i * 3 + j];
  }
  if (!on) KEPT.delete(r);
}
const KEPT = new WeakMap<Rig, Float32Array>();
