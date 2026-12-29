import * as THREE from 'three';
import type RAPIER_T from '@dimforge/rapier3d-compat';
import type { Car } from './car';
import { clamp, type Spec } from './specs';
const r = new THREE.Vector3(),
  n = new THREE.Vector3(),
  h = new THREE.Vector3(),
  l = new THREE.Vector3(),
  p = new THREE.Vector3(),
  J = new THREE.Vector3(),
  M = new THREE.Vector3(),
  j = new THREE.Vector3(),
  w = new THREE.Vector3();
interface Hub {
  x: number;
  z: number;
  front: boolean;
}
/** The grip of the wheels. Each tyre pushes with the weight that rests on it, holds best at a small slip angle, gives way past it, and shares its hold between pulling, braking and turning.
 *  The push acts at the road, so the body leans, squats and dives by itself. */
export class Tyres {
  /** weight on each wheel, N */ load: number[];
  /** the engine turns it faster than the road */ spin: boolean[];
  /** 1 locked */ lock: number[];
  /** how much the tyres slide, 0 to 1 */ skid = 0;
  private share: number[] = [];
  private nF = 0;
  private nR = 0;
  constructor(
    private hubs: Hub[],
    private S: Spec,
  ) {
    this.load = hubs.map(() => 0);
    this.spin = hubs.map(() => false);
    this.lock = hubs.map(() => 0);
    const F = hubs.filter((q) => q.front),
      R = hubs.filter((q) => !q.front);
    this.nF = F.length;
    this.nR = R.length;
    const zf = F.reduce((s, q) => s + q.z, 0) / this.nF,
      zr = R.reduce((s, q) => s + q.z, 0) / this.nR,
      sf = (S.comZ - zr) / (zf - zr);
    this.share = hubs.map((q) => (q.front ? sf / this.nF : (1 - sf) / this.nR));
  }
  /** One step. drive: N at the wheels, brake: 0..1, mu: hold of the ground, tyre: [best slip angle, hold left when sliding]. */
  act(
    c: Car,
    vc: RAPIER_T.DynamicRayCastVehicleController,
    dt: number,
    drive: number,
    brake: number,
    hand: boolean,
    mu: number,
    tyre: readonly [number, number],
    loose: boolean,
  ) {
    const S = this.S,
      B = c.body,
      lv = B.linvel(),
      av = B.angvel(),
      com = B.worldCom(),
      m = S.mass,
      rear =
        S.awd && loose
          ? c.driver === 'player' && tyre[0] < 0.22 && !S.calm
            ? 0.55 +
              0.2 * clamp((Math.abs(c.speed) - 6) / 8, 0, 1) /* all four pull it out of a hole; at speed on a dry track most of the pull is at the back */
            : 0.55
          : S.rear,
      D = c.drift.on,
      back = rear + (1 - rear) * D;
    J.set(0, 0, 0);
    M.set(0, 0, 0);
    let skid = 0;
    w.set(av.x, av.y, av.z);
    let all = 0;
    if (c.low) for (let i = 0; i < this.hubs.length; i++) all += vc.wheelIsInContact(i) ? Math.max(0, vc.wheelSuspensionForce(i) ?? 0) : 0;
    /* whoever drives eases off the gas while the tail is out */ const full = loose
        ? clamp(0.96 - Math.abs(c.steer) * 1.5, tyre[0] > 0.22 ? 0.76 : 0.84, 0.96)
        : 0.95,
      /* a patient foot finds a little more on a climb */ climb = 1 + clamp(c.fwd.y * Math.sign(drive), 0, 0.25) * (tyre[0] > 0.22 ? 3.5 : 1.6),
      /* on dry loose ground the player may hang the tail out a little further before the foot comes off */ hang =
        loose && tyre[0] < 0.22 && c.driver === 'player' && !S.calm && (S.awd || S.loose || S.bike) ? (S.wild ? 0.2 : 0.15) : 0.08,
      ease = Math.max(0.95 * D, clamp(full - Math.max(0, Math.abs(c.slip) - hang) * (tyre[0] > 0.22 ? 6 : hang > 0.1 ? 3 : 3.5), 0.12, full)),
      tail = (S.bike ? 1.12 : 1.05) * (1 - 0.34 * D) /* the rear holds a little more than the front: forgiving */,
      cs = Math.cos(c.steer),
      sn = Math.sin(c.steer),
      squat = S.squat ?? 0.3;
    for (let i = 0; i < this.hubs.length; i++) {
      this.spin[i] = false;
      this.lock[i] = 0;
      this.load[i] = 0;
      if (!vc.wheelIsInContact(i)) continue;
      const q = this.hubs[i],
        cp = vc.wheelContactPoint(i),
        cn = vc.wheelContactNormal(i),
        N = Math.max(0, vc.wheelSuspensionForce(i) ?? 0);
      if (!cp || !cn || !N) continue;
      this.load[i] = N;
      n.set(cn.x, cn.y, cn.z);
      r.set(cp.x - com.x, cp.y - com.y, cp.z - com.z);
      if (q.front) h.copy(c.fwd).multiplyScalar(cs).addScaledVector(c.left, sn);
      else h.copy(c.fwd);
      h.addScaledVector(n, -h.dot(n)).normalize();
      l.crossVectors(n, h);
      // speed of the ground under this wheel, with what gravity adds in this step
      p.crossVectors(w, r);
      p.x += lv.x;
      p.y += lv.y - 9.81 * dt;
      p.z += lv.z;
      const vx = p.dot(h),
        vy = p.dot(l),
        sp = Math.hypot(vx, vy);
      const sh = this.share[i] * m,
        N0 = sh * 9.81,
        hold = mu * (q.front ? 1 : tail) * N * clamp(1 - 0.12 * (N / N0 - 1), 0.75, 1.1) * dt,
        stopX = 0.9 * sh * vx,
        stopY = 0.9 * sh * vy;
      let fx = 0,
        fy = 0;
      if (hand && !q.front) {
        // locked: it drags against the way it moves
        const f = Math.min(hold * tyre[1], Math.hypot(stopX, stopY)) / Math.max(sp, 1e-3);
        fx = -vx * f;
        fy = -vy * f;
        this.lock[i] = 1;
        if (sp > 2) skid = Math.max(skid, Math.min(1, sp / 8));
      } else {
<<<<<<< step1
        const even = q.front ? (1 - rear) / this.nF : rear / this.nR,
=======
        const even = q.front ? (1 - back) / this.nF : back / this.nR,
>>>>>>> ebc1618a
          part = all ? even + (N / all - even) * c.low : even; /* locked axles: the pull goes where the weight is */
        let want = drive * part * dt;
        const most = hold * ease * climb;
        if (Math.abs(want) > most) {
          if (Math.abs(want) > most * 1.2) {
            this.spin[i] = true;
            skid = Math.max(skid, 0.45);
          }
          want = Math.sign(want) * most;
        }
        fx = want;
        if (brake > 0.02) {
          const b = Math.min(S.brake * (1 + c.low) * m * brake * dt * (this.share[i] * 0.4 + 0.6 * (N / (m * 9.81))), hold * 0.91 * (S.bite ?? 1), Math.abs(stopX));
          fx -= Math.sign(vx) * b;
          if (brake > 0.8 && b > hold * 0.9 * (S.bite ?? 1) && sp > 4) skid = Math.max(skid, 0.35);
        }
        const s = Math.abs(Math.atan2(vy, Math.max(Math.abs(vx), 0.5))) / tyre[0],
          curve = s < 1 ? s * (2 - s) : 1 - (1 - tyre[1]) * Math.min(1, (s - 1) / 2.5),
          room = Math.sqrt(Math.max(0.12, 1 - Math.min(1, Math.abs(fx) / (brake > 0.02 ? hold * (S.bite ?? 1) : hold)) ** 2));
        fy = -Math.sign(vy) * Math.min(hold * (sp < 1.5 ? 1 : curve) * room, Math.abs(stopY));
        if (s > 1.15 && sp > 3) skid = Math.max(skid, Math.min(1, (s - 1.15) / 2) * Math.min(1, sp / 7));
      }
      // the arms of the axle carry a part of the push, the springs feel the rest
      const up = S.comY;
      j.copy(h).multiplyScalar(fx);
      J.add(j);
      r.addScaledVector(n, up * squat);
      M.add(p.crossVectors(r, j));
      r.addScaledVector(n, up * (1 - S.roll) - up * squat);
      j.copy(l).multiplyScalar(fy);
      J.add(j);
      M.add(p.crossVectors(r, j));
    }
    B.applyImpulse(J, true);
    B.applyTorqueImpulse(M, true);
    if (D > 0.3 && Math.abs(c.slip) > 0.12) {
      /* the rear wheels smoke */ this.hubs.forEach((q, i) => (this.spin[i] ||= !q.front && c.throttle > 0.3));
      skid = Math.max(skid, D * clamp(Math.abs(c.slip) * 1.6 + 0.3 * c.throttle, 0, 1));
    }
    this.skid = skid;
  }
}
