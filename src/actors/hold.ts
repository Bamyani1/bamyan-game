import * as THREE from 'three';
import type { Palm, Rig } from './rig';

/** One of the two: where he stands, which way he looks, his bones. */
export interface Body {
  root: THREE.Object3D;
  rig: Rig;
}
const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  c = V(),
  up = V(),
  left = V(),
  ahead = V(),
  Y = new THREE.Vector3(0, 1, 0),
  m = new THREE.Quaternion();
const clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x),
  span = (t: number, from: number, to: number) => {
    t = clamp((t - from) / (to - from));
    return t * t * (3 - 2 * t);
  },
  wrap = (x: number) => x - Math.PI * 2 * Math.floor((x + Math.PI) / (Math.PI * 2));

/** A guard is taken from behind without a sound: an arm round his neck, a hand on his mouth; he grips the arm, goes limp and is let down on his back.
 *  No recording of two people like this is free to use. What lies under it are recordings: how one stands, steps back and lies on the ground. */
export class Hold {
  static readonly LAID = 2.45;
  static readonly DUR = 3.1;
  t = 0;
  private readonly o = V();
  private readonly yaw: number;
  private readonly from = V();
  private readonly turn: number;
  /** his strength is gone */ limp = false;
  private readonly side = [V(), V()];
  private z = 0;
  private ahead: Rig['foresee'];
  /** `ground`: how high it is at a place of the world. */
  constructor(
    private readonly me: Body,
    private readonly he: Body,
    private readonly ground?: (x: number, z: number) => number,
  ) {
    this.ahead = me.rig.foresee;
    this.o.copy(he.root.position);
    this.yaw = he.root.rotation.y;
    m.setFromAxisAngle(Y, -this.yaw);
    this.from.copy(me.root.position).sub(this.o).applyQuaternion(m);
    this.turn = wrap(me.root.rotation.y - this.yaw);
    (['L_Foot', 'R_Foot'] as const).forEach((k, i) => he.rig.local(k, this.side[i]));
    for (const q of me.rig.palms) q.w = 0;
    he.rig.stop(true, 0.2);
  }
  get done() {
    return this.t >= Hold.DUR;
  }
  /** he lies there */ get laid() {
    return this.t >= Hold.LAID;
  }
  private put(root: THREE.Object3D, x: number, y: number, z: number, turn = 0) {
    root.position.set(x, y, z).applyAxisAngle(Y, this.yaw).add(this.o);
    root.rotation.set(0, this.yaw + turn, 0);
  }
  /** Before the bones of the other one are worked out. */
  guard(dt: number) {
    this.t += dt;
    const { t } = this,
      r = this.he.rig,
      S = this.he.root.scale.y || 1,
      down = span(t, 1.05, 2.3),
      hip = r.local('Pelvis', a);
    if (!this.limp && t > 1.0) {
      this.limp = true;
      const k = r.lib.get('knockdown');
      void r.play('knockdown', { from: k.dur * 0.97, hold: true, fade: 1.15 });
    }
    r.still = true;
    r.speed = 0;
    const w = 1 - span(t, 0.95, 1.15); // from here on the hips are led: down and back
    const y = 0.86 - 0.74 * down ** 1.25,
      z = -0.05 * span(t, 0.3, 0.6) - 0.5 * span(t, 1.05, 2.15);
    this.put(this.he.root, 0, (1 - w) * (y * r.bs - hip.y) * S, (z - hip.z * (1 - w)) * S);
    const pin = span(t, 0.05, 0.25) * (1 - span(t, 2.0, 2.45)),
      slide = 0.26 * span(t, 1.7, 2.4);
    for (let i = 0; i < 2; i++) {
      r.footT[i].copy(this.side[i]).setY(r.lib.ankle * r.bs + 0.05 * Math.sin(Math.PI * clamp((t - 1.65 - i * 0.15) / 0.4)));
      r.footT[i].z += slide + 0.05;
      r.footT[i].sub(b.set(0, (1 - w) * (y * r.bs - hip.y), z - hip.z * (1 - w)));
      r.footW[i] = pin;
    }
    // he fights for a moment, then his strength goes
    const fight = span(t, 0.3, 0.5) * (1 - span(t, 1.0, 1.35)),
      n = Math.sin(t * 17) * 0.05 + Math.sin(t * 29 + 1) * 0.03;
    r.bend = -0.24 * fight + n * 0.5 * fight;
    r.twist = n * 1.6 * fight;
    r.lookPitch = 0.35 * fight;
    r.lookYaw = n * 3 * fight;
    r.elbows = 0.6 * fight;
    this.frame(r);
    for (let i = 0; i < 2; i++) {
      const q = r.palms[i],
        s = i ? -1 : 1;
      r.local('Neck', q.p);
      q.p.x += s * 0.07;
      q.p.y -= 0.035;
      q.p.z += 0.15 + n * 0.1;
      q.f.set(-s * 0.35, 0.9, -0.1).normalize();
      q.n.set(-s * 0.1, -0.1, -1).normalize();
      q.w = q.dir = span(t, 0.34 + i * 0.07, 0.6 + i * 0.07) * (1 - span(t, 1.05 + i * 0.12, 1.45 + i * 0.12));
      q.grip = 0.75;
    }
  }
  /** Which way his chest points now, in the world. */
  private frame(r: Rig) {
    r.bone('Pelvis', a);
    r.bone('Neck', b);
    up.copy(b).sub(a).normalize();
    r.bone('L_UpperArm', a);
    r.bone('R_UpperArm', left);
    left.subVectors(a, left).normalize();
    ahead.crossVectors(left, up).normalize();
  }
  /** After the bones of the other one, before one's own. */
  man(dt: number) {
    if (this.alone) this.t += dt;
    const { t } = this,
      r = this.me.rig,
      h = this.he.rig;
    this.frame(h);
    h.bone('Neck', b);
    c.copy(b).sub(this.o).applyQuaternion(m.setFromAxisAngle(Y, -this.yaw));
    const near = span(t, 0, 0.36),
      down = span(t, 1.5, 2.25) * (1 - span(t, 2.45, 3.05)),
      z = Math.min(this.z || 9, c.z - 0.33 - 0.12 * span(t, 1.5, 2.2));
    if (near >= 1 && t < 2.3) this.z += ((this.z ? z : c.z - 0.33) - this.z) * (this.z ? 1 - Math.exp(-16 * dt) : 1);
    const zz = (this.z || c.z - 0.33) - /* he gets up with a step back, away from the head */ 0.42 * span(t, 2.42, 3.05);
    this.put(this.me.root, this.from.x * (1 - near) + 0.02 * near, this.from.y * (1 - near), this.from.z * (1 - near) + zz * near, this.turn * (1 - near));
    if (this.ground) {
      const P = this.me.root.position;
      P.y += (this.ground(P.x, P.z) - P.y) * near;
    }
    r.heading = this.me.root.rotation.y;
    r.foresee = null;
    r.kneel = down;
    r.speed = 0;
    r.still = false;
    r.bend = 0.12 * near - 0.2 * span(t, 0.45, 0.7) * (1 - span(t, 1.1, 1.5)) + 0.75 * span(t, 1.4, 2.2) * (1 - span(t, 2.45, 2.95));
    r.elbows = 0.3;
    r.lookYaw = 0.25 * near * (1 - down);
    r.lookPitch = -0.15;
    const q = this.me.root.quaternion.clone().invert(),
      to = (P: Palm, x: number, y: number, z: number, from: THREE.Vector3) => {
        P.p.copy(from).addScaledVector(left, x).addScaledVector(up, y).addScaledVector(ahead, z);
        this.me.root.worldToLocal(P.p);
      },
      dir = (d: THREE.Vector3, x: number, y: number, z: number) =>
        d.set(0, 0, 0).addScaledVector(left, x).addScaledVector(up, y).addScaledVector(ahead, z).applyQuaternion(q).normalize();
    const R = r.palms[1],
      L = r.palms[0],
      off = 1 - span(t, 2.3, 2.6),
      over = Math.sin(Math.PI * span(t, 0.1, 0.44)); // the right arm goes round the neck, its hand to the far shoulder: around him, not through him
    to(R, 0.13 - 0.34 * over, -0.03 + 0.12 * over, 0.09, b);
    dir(R.f, 0.75, 0.1, -0.6);
    dir(R.n, -0.5, -0.2, -0.8);
    R.w = R.dir = span(t, 0.14, 0.44) * off;
    R.grip = 0.6;
    dir((R.elbow ??= V()), -0.55, -0.35, 0.75);
    h.bone('Head', a);
    to(L, 0.02 + 0.3 * over, 0.035, 0.115, a);
    dir(L.f, -0.85, 0.15, -0.35);
    dir(L.n, 0, 0, -1);
    L.w = L.dir = span(t, 0.1, 0.38) * off;
    L.grip = 0.35;
    dir((L.elbow ??= V()), 0.8, -0.3, 0.35);
  }
  /** The one on the ground is let go; from here on the time is the other one's. */ release() {
    this.alone = true;
    this.free(this.he.rig);
  }
  private alone = false;
  end() {
    this.free(this.me.rig);
    this.me.rig.foresee = this.ahead;
  }
  private free(r: Rig) {
    for (const q of r.palms) {
      q.w = q.dir = 0;
      q.elbow = undefined;
    }
    r.footW[0] = r.footW[1] = r.bend = r.twist = r.elbows = r.kneel = r.lookPitch = r.lookYaw = 0;
    r.still = false;
  }
}
