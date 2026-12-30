import * as THREE from 'three';
import { soft } from './look/glide';
import type { Rig } from './rig';

/** What one sits astride: a motorbike, a bicycle, a cargo trike. */
export interface Bike {
  look?: string;
  root: THREE.Object3D;
  cabin?(): unknown;
  /** how far beside it he stands */ wide?: number;
  /** 1: his left foot is on the ground */ foot?: number;
  steer?: number;
  handAt?(i: number, out: THREE.Vector3): THREE.Vector3 | null;
  footAt?(i: number, out: THREE.Vector3): THREE.Vector3 | null;
  barTurn?(d: THREE.Vector3): THREE.Vector3;
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  a = V(),
  b = V(),
  c = V(),
  h = V(),
  q = new THREE.Quaternion(),
  q1 = new THREE.Quaternion(),
  own = new THREE.Quaternion(),
  e = new THREE.Euler(),
  UP = V(0, 1, 0);
const span = (t: number, from: number, to: number) => soft(Math.min(1, Math.max(0, (t - from) / (to - from)))),
  wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
type Key = [time: number, place: THREE.Vector3];
const m0 = V(),
  m1 = V();
/** A place on a way through these, without a corner; where two follow each other at the same place he stays. */
export function along(K: Key[], t: number, start: THREE.Vector3 | null, out: THREE.Vector3) {
  let i = 0;
  while (i < K.length - 2 && K[i + 1][0] <= t) i++;
  const [ta, A] = K[i],
    [tb, B] = K[i + 1],
    d = tb - ta,
    s = Math.min(1, Math.max(0, (t - ta) / d)),
    speed = (j: number, o: THREE.Vector3) => {
      if (!j && start) return o.copy(start);
      if (!j || j === K.length - 1) return o.set(0, 0, 0);
      const [t0, p] = K[j - 1],
        [t1, n] = K[j + 1];
      if (p.distanceTo(K[j][1]) < 0.002 || n.distanceTo(K[j][1]) < 0.002) return o.set(0, 0, 0);
      return o.subVectors(n, p).divideScalar(t1 - t0);
    };
  speed(i, m0);
  speed(i + 1, m1);
  const s2 = s * s,
    s3 = s2 * s;
  return out
    .copy(A)
    .multiplyScalar(2 * s3 - 3 * s2 + 1)
    .addScaledVector(B, 3 * s2 - 2 * s3)
    .addScaledVector(m0, d * (s3 - 2 * s2 + s))
    .addScaledVector(m1, d * (s3 - s2));
}

/** Onto a two-wheeler and off it. One foot comes close to it and carries him, both hands take the bars, he leans over the tank, the other leg swings back and over the saddle, and he lets himself down. Off again the other way round. All places are in its space. */
export class Astride {
  t = 0;
  readonly dur: number;
  private near = 0;
  private hips: Key[] = [];
  private feet: Key[][] = [[], []];
  private came: (THREE.Vector3 | null)[];
  private hip = V();
  private end = [V(), V()];
  private turn = 0;
  private size = 1;
  private from: THREE.Vector3[];
  /** `here`: hips and feet in the world now, with their speeds. `to`: hips and feet when he stands beside it, null on the way up. */
  constructor(
    readonly on: Bike,
    readonly out: boolean,
    /** the side he stands on: 1 left */ public side: number,
    body: THREE.Object3D,
    r: Rig,
    here: { p: THREE.Vector3; v: THREE.Vector3 }[],
    /** the middle of the saddle */ private seat: THREE.Vector3,
  ) {
    this.dur = out ? 1.2 : 1.3;
    this.size = r.bs;
    on.root.updateWorldMatrix(true, false);
    q.copy(on.root.quaternion).invert();
    this.from = here.map((h) => on.root.worldToLocal(h.p.clone()));
    this.came = here.map((h) => (out ? null : h.v.clone().applyQuaternion(q)));
    this.turn = wrap(e.setFromQuaternion(q.multiply(body.quaternion), 'YXZ').y);
    this.leaves(side);
  }
  /** On this side. When he gets off it is known only as he starts. */
  leaves(side: number) {
    const s = (this.side = side),
      near = (this.near = s > 0 ? 0 : 1),
      { on, out, seat, size, from: P } = this,
      z = seat.z,
      back = on.look === 'cargo' ? 0.1 : 0.62,
      /* the ankle, when the sole just clears the back of the saddle */ over = seat.y + (on.look === 'cargo' ? 0.2 : 0.16),
      ankle = 0.1;
    const by = V(0.3 * s, ankle, z + 0.13);
    if (!out) {
      this.hips = [
        [0, P[0]],
        [0.36, V(0.4 * s, 0.9 * size, z + 0.07)],
        [0.72, V(0.23 * s, Math.max(0.93 * size, seat.y + 0.1), z + 0.04)],
        [1, V(0.07 * s, seat.y + 0.07, z + 0.01)],
        [1.28, V()],
      ];
      const first = P[1 + near].distanceTo(by) > 0.1;
      this.feet[near] = [
        [0, P[1 + near]],
        [0.16, first ? P[1 + near].clone().lerp(by, 0.5).setY(ankle + 0.09) : by],
        [0.32, by],
        [0.95, by],
        [1.3, this.end[near]],
      ];
      const f = P[2 - near],
        stand = V(f.x, Math.max(ankle, Math.min(f.y, ankle + 0.02)), f.z);
      this.feet[1 - near] = [
        [0, f],
        [0.14, stand],
        [0.26, stand],
        [0.46, V(0.54 * s, 0.5 * over, z - back * 0.8)],
        [0.62, V(0.34 * s, over - 0.03, z - back)],
        [0.76, V(-0.04 * s, over + 0.03, z - back * 0.94)],
        [0.93, V(-0.32 * s, over * 0.66, z - back * 0.45)],
        [1.18, this.end[1 - near]],
      ];
    } else {
      const foot = V(0.62 * s, ankle, z - 0.12);
      this.hips = [
        [0, P[0]],
        [0.3, V(0.08 * s, seat.y + 0.09, z + 0.02)],
        [0.62, V(0.3 * s, Math.max(0.92 * size, seat.y + 0.07), z + 0.03)],
        [1.2, V()],
      ];
      this.feet[near] = [
        [0, P[1 + near]],
        [0.24, by],
        [0.86, by],
        [1.02, V(0.42 * s, ankle + 0.07, z + 0.06)],
        [1.2, this.end[near]],
      ];
      this.feet[1 - near] = [
        [0, P[2 - near]],
        [0.1, P[2 - near]],
        [0.3, V(-0.34 * s, over * 0.62, z - back * 0.4)],
        [0.45, V(-0.08 * s, over + 0.03, z - back * 0.92)],
        [0.58, V(0.3 * s, over - 0.02, z - back)],
        [0.74, V(0.56 * s, 0.5 * over, z - back * 0.7)],
        [0.92, foot],
        [1.2, foot],
      ];
      this.end[1 - near] = foot;
    }
  }
  /** One picture further. `body` is already where he belongs at the end: in the saddle, or beside it. False once he is there. */
  step(dt: number, body: THREE.Object3D, r: Rig) {
    const t = (this.t += dt),
      { on: B, side: s, near, out } = this,
      far = 1 - near;
    if (t >= this.dur) return false;
    const o = B.root,
      hip = r.local('Pelvis', h).multiply(body.scale);
    // where hips and feet have to get, in its space
    o.worldToLocal(this.hip.copy(hip).applyQuaternion(body.quaternion).add(body.position));
    this.hips[this.hips.length - 1][1].copy(this.hip);
    if (out) {
      /* beside it he stands as he always stands: a hand's breadth between his feet */ this.end[near].copy(this.hip).add(a.set(0.1 * s, 0, 0.05));
      o.localToWorld(a.copy(this.end[near])).y = body.position.y + 0.1;
      this.end[near].y = o.worldToLocal(a).y;
    } else for (let i = 0; i < 2; i++) if (!B.footAt?.(i, this.end[i])) this.end[i].set(i ? -0.15 : 0.15, 0.3, this.seat.z + 0.1);
    along(this.hips, t, this.came[0], a);
    // which way he looks: his hips open towards the leg that swings, his chest stays with the bars
    const open = span(t, out ? 0.05 : 0.22, out ? 0.4 : 0.56) * (1 - span(t, out ? 0.55 : 0.72, out ? 0.95 : 1.12)),
      with_ = out ? 1 - span(t, 0.3, 0.9) : span(t, 0.25, 0.95);
    if (out) {
      /* from its way to his own */ q.copy(o.quaternion).slerp(own.copy(body.quaternion), span(t, 0.45, 1.15));
    } else q.copy(o.quaternion).multiply(q1.setFromAxisAngle(UP, this.turn * (1 - span(t, 0, 0.5))));
    e.setFromQuaternion(q, 'YXZ');
    /* beside it he is upright, whatever it leans */ q.slerp(q1.setFromAxisAngle(UP, e.y), 1 - with_);
    q.multiply(q1.setFromAxisAngle(UP, -0.42 * s * open)).multiply(q1.setFromAxisAngle(b.set(0, 0, 1), -0.16 * s * open));
    body.quaternion.copy(q);
    body.position.copy(o.localToWorld(b.copy(a))).sub(hip.applyQuaternion(q));
    body.updateMatrixWorld();
    r.twist = 0.34 * s * open;
    r.bend = 0.12 * with_ + (0.42 + 0.1 * open) * span(t, out ? 0 : 0.08, out ? 0.35 : 0.5) * (1 - span(t, out ? 0.6 : 0.85, out ? 1.1 : 1.25));
    r.roll = r.pitch = 0;
    r.still = true;
    r.elbows = 0.5 * with_;
    for (let i = 0; i < 2; i++) {
      along(this.feet[i], t, this.came[1 + i], b);
      body.worldToLocal(o.localToWorld(b));
      r.footT[i].copy(b);
      r.footW[i] = 1;
      r.kneeOut[i] = i === far ? 0.75 * open : 0.12 * with_;
      r.footTilt[i] = i === far ? 0.55 * open : 0;
      const p = r.palms[i],
        holds = out ? t < (i === near ? 0.86 : 0.34) : t > (i === near ? 0.04 : 0.2),
        arm = 0.68 * r.bs;
      p.on = null;
      p.w = p.dir = 0;
      if (!holds || !B.handAt?.(i, c)) continue;
      body.worldToLocal(o.localToWorld(c));
      /* it is on its way there, as far as the arm goes */ const d = c.sub(r.local(i ? 'R_UpperArm' : 'L_UpperArm', a)).length();
      p.on = 'bar';
      p.w = p.dir = 1;
      p.grip = d < arm + 0.03 ? 1 : 0.25;
      p.p.copy(c.clampLength(0, arm).add(a));
      fist(B, i, p);
      q1.copy(body.quaternion).invert().multiply(o.quaternion);
      p.f.applyQuaternion(q1);
      p.n.applyQuaternion(q1);
    }
    r.plants = out && t > 0.94 ? (t > 1.16 ? 2 : 1) : 0;
    return true;
  }
  /** He is in the saddle, or stands: everything is his own again. */
  done(r: Rig) {
    r.kneeOut[0] = r.kneeOut[1] = r.footTilt[0] = r.footTilt[1] = 0;
    for (const p of r.palms) p.on = undefined;
    r.still = false;
    if (!this.out) return;
    r.footW[0] = r.footW[1] = r.palms[0].w = r.palms[1].w = r.twist = r.elbows = 0;
  }
}
/** How a palm lies round its grip. */
export function fist(B: Bike, i: number, p: { f: THREE.Vector3; n: THREE.Vector3 }) {
  const x = i ? -1 : 1;
  if (B.look === 'bicycle') {
    p.f.set(x * 0.3, -0.5, 0.8);
    p.n.set(-x * 0.55, -0.8, -0.3);
  } else {
    p.f.set(x * 0.12, -0.3, 0.94);
    p.n.set(0, -0.95, -0.3);
  }
  B.barTurn?.(p.f);
  B.barTurn?.(p.n);
  p.f.normalize();
}
