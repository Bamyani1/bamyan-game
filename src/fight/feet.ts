import * as THREE from 'three';
import type { Rig } from '../actors/rig';
/** The feet of somebody who fights. The ball of a foot stays where it stands, and the foot turns on it as in the recording. When his body goes on without it, it takes a step there: one foot after the other, never a slide. */
interface Foot {
  /** the ball of it in the world, and the way it points */ x: number;
  z: number;
  a: number;
  /** the same in the last picture */ lx: number;
  ly: number;
  lz: number;
  la: number;
  /** the way it points in the recording, seen from him */ own: number;
  /** its step: how far on, how long, from where, how high */ t: number;
  time: number;
  fx: number;
  fz: number;
  fa: number;
  high: number;
  /** the recording has it in the air */ free: boolean;
  /** at a change between these steps and his own: how far it was from there, and how it turned */ gx: number;
  gy: number;
  gz: number;
  ga: number;
}
const foot = (): Foot => ({ x: 0, z: 0, a: 0, lx: 0, ly: 0, lz: 0, la: 0, own: 0, t: 1, time: 1, fx: 0, fz: 0, fa: 0, high: 0, free: false, gx: 0, gy: 0, gz: 0, ga: 0 });
/** s a foot takes from one kind of steps to the other */
const OVER = 0.24;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)),
  smooth = (x: number) => x * x * (3 - 2 * x),
  UP = new THREE.Vector3(0, 1, 0),
  goal = new THREE.Vector3(),
  arm = new THREE.Vector3(),
  qa = new THREE.Quaternion(),
  qb = new THREE.Quaternion();

export class Feet {
  /** He fights from a stand: his feet are held here. */ on = false;
  private was = false;
  /** Nobody looks after them any more: where they are is not known the next time. */
  forget() {
    this.was = this.mine = this.seen = false;
    this.past = 9;
  }
  private seen = false;
  /** his steps were these in the last picture, and s since they changed */ private mine = false;
  private past = 9;
  private f = [foot(), foot()];
  private px = 0;
  private pz = 0;
  private vx = 0;
  private vz = 0;
  /** s he has stood still */ private still = 0;
  private wait = 0;
  private sides(r: Rig) {
    const k = r.key;
    return [
      [k.L_Thigh, k.L_Calf, k.L_Foot, k.L_Toe0],
      [k.R_Thigh, k.R_Calf, k.R_Foot, k.R_Toe0],
    ];
  }
  /** A blow carries him forward: the foot that is ahead goes at once and stands when the blow lands, the other one follows. */
  lunge(yaw: number, time: number) {
    this.ask = time;
    this.way = yaw;
    this.wait = time * 0.55;
  }
  private ask = 0;
  private way = 0;
  private lunges(dt: number, rises: number) {
    const s = Math.sin(this.way),
      c = Math.cos(this.way),
      far = (o: Foot) => o.x * s + o.z * c,
      /* out of a run the one that is in the air already */ i = Math.abs(rises) > 0.05 ? (rises > 0 ? 0 : 1) : far(this.f[0]) >= far(this.f[1]) ? 0 : 1,
      o = this.f[i];
    if (!o.free && o.t >= 1) {
      this.begin(o, clamp(this.ask, 0.1, 0.3), 0.045);
      this.ask = 0;
    } else if ((this.ask -= dt) < 0.08) this.ask = 0;
  }
  private begin(o: Foot, time: number, high: number) {
    if (o.free || o.t < 1) return;
    Object.assign(o, { t: 0, time, high, fx: o.x, fz: o.z, fa: o.a });
  }
  /** Before the legs are done: true, they are done here. */
  step(r: Rig, dt: number) {
    const h = r.heading;
    if (!this.on || h === null || !this.seen || dt <= 0) {
      if (this.was) this.leave(r);
      this.was = false;
      return false;
    }
    const mp = r.mp,
      P = r.root.position,
      S = r.root.scale.y || 1,
      c = Math.cos(h),
      s = Math.sin(h),
      L = this.sides(r);
    if (L.some((l) => l.some((b) => b < 0))) return false;
    const fresh = !this.was;
    this.was = true;
    if (fresh || Math.hypot(P.x - this.px, P.z - this.pz) > 0.5) this.vx = this.vz = this.still = 0;
    else {
      const e = 1 - Math.exp(-30 * dt);
      this.vx += ((P.x - this.px) / dt - this.vx) * e;
      this.vz += ((P.z - this.pz) / dt - this.vz) * e;
    }
    this.px = P.x;
    this.pz = P.z;
    const v = Math.hypot(this.vx, this.vz);
    this.still = v < 0.15 ? this.still + dt : 0;
    this.wait = Math.max(0, this.wait - dt);
    /* where the recording has them now */ const own = L.map((l) => {
      const f = l[2] * 3,
        t = l[3] * 3,
        x = mp[t],
        z = mp[t + 2],
        a = Math.atan2(mp[t] - mp[f], mp[t + 2] - mp[f + 2]);
      return { x: P.x + (x * c + z * s) * S, z: P.z + (z * c - x * s) * S, own: a, a: wrap(a + h), low: mp[t + 1] < r.ball * r.bs + 0.035 };
    });
    const need = [0, 0];
    this.f.forEach((o, i) => {
      const w = own[i];
      if (fresh) {
        Object.assign(o, { x: o.lx, z: o.lz, a: o.la, t: 1, free: !w.low });
        if (Math.hypot(o.x - w.x, o.z - w.z) > 0.7) Object.assign(o, { x: w.x, z: w.z, a: w.a });
      } else if (o.t >= 1) o.a = wrap(o.a + wrap(w.own - o.own));
      o.own = w.own;
      const dx = o.x - w.x,
        dz = o.z - w.z,
        turn = wrap(o.a - w.a);
      if (!w.low && o.t >= 1) {
        /* a kick: the leg is the recording's, and what it was away from it fades */ o.free = true;
        const e = Math.exp(-14 * dt);
        o.x = w.x + dx * e;
        o.z = w.z + dz * e;
        o.a = wrap(w.a + turn * e);
        return;
      }
      o.free = false;
      if (o.t < 1) {
        o.t = Math.min(1, o.t + dt / o.time);
        const k = smooth(o.t),
          left = (1 - o.t) * o.time;
        o.x = o.fx + (w.x + this.vx * left - o.fx) * k;
        o.z = o.fz + (w.z + this.vz * left - o.fz) * k;
        o.a = wrap(o.fa + wrap(w.a - o.fa) * k);
        return;
      }
      const far = Math.hypot(dx, dz);
      if (far > 0.42) {
        /* no leg is that long: the toes drag behind */ o.x = w.x + (dx * 0.42) / far;
        o.z = w.z + (dz * 0.42) / far;
      }
      need[i] = far / (this.still > 0.2 ? 0.07 : 0.13) + Math.max(0, Math.abs(turn) - 0.2) / 0.35;
    });
    if (this.ask > 0) this.lunges(dt, fresh ? this.f[0].ly - this.f[1].ly : 0);
    const i = need[0] >= need[1] ? 0 : 1,
      o = this.f[i],
      n = this.f[1 - i];
    if (need[i] > 1 && this.wait <= 0 && !n.free && (n.t >= 1 || (n.t > 0.7 && need[i] > 2))) {
      const d = Math.hypot(o.x - own[i].x, o.z - own[i].z);
      this.begin(o, clamp(0.15 + 0.2 * d - 0.02 * v, 0.14, 0.26), clamp(0.025 + 0.12 * d, 0.03, 0.09));
    }
    this.f.forEach((o, i) => this.put(r, L[i], o.x - own[i].x, o.t < 1 ? o.high * Math.sin(Math.PI * o.t) : 0, o.z - own[i].z, wrap(o.a - own[i].a), c, s, S));
    return true;
  }
  /** After the legs are done, by these steps or by his own: a foot goes over from one to the other. */
  over(r: Rig, dt: number) {
    const h = r.heading;
    if (h === null || !this.seen || dt <= 0) return;
    const { mp } = r,
      P = r.root.position,
      S = r.root.scale.y || 1,
      c = Math.cos(h),
      s = Math.sin(h),
      L = this.sides(r);
    this.past += dt;
    if (this.was !== this.mine) {
      this.mine = this.was;
      this.past = 0;
      this.f.forEach((o, i) => {
        const f = L[i][2] * 3,
          t = L[i][3] * 3,
          x = mp[t],
          z = mp[t + 2];
        o.gx = o.lx - P.x - (x * c + z * s) * S;
        o.gy = o.ly - P.y - mp[t + 1] * S;
        o.gz = o.lz - P.z - (z * c - x * s) * S;
        o.ga = wrap(o.la - h - Math.atan2(x - mp[f], z - mp[f + 2]));
        if (Math.hypot(o.gx, o.gy, o.gz) > 0.7) o.gx = o.gy = o.gz = o.ga = 0;
      });
    }
    if (this.past >= OVER) return;
    const k = 1 - smooth(this.past / OVER);
    this.f.forEach((o, i) => this.put(r, L[i], o.gx * k, o.gy * k, o.gz * k, o.ga * k, c, s, S));
  }
  private put(r: Rig, [thigh, calf, f, t]: number[], dx: number, up: number, dz: number, turn: number, c: number, s: number, S: number) {
    /* never through the ground */ const y = Math.max(up / S, r.ball * r.bs - r.mp[t * 3 + 1]);
    if (Math.abs(dx) + Math.abs(dz) + Math.abs(turn) + Math.abs(y) < 1e-4) return;
    qa.setFromAxisAngle(UP, turn);
    arm.fromArray(r.mp, t * 3).sub(goal.fromArray(r.mp, f * 3));
    goal.add(arm).sub(arm.applyQuaternion(qa));
    goal.x += (dx * c - dz * s) / S;
    goal.z += (dx * s + dz * c) / S;
    goal.y += y;
    r.solve(thigh, calf, f, goal);
    qa.multiply(qb.fromArray(r.mq, f * 4)).toArray(r.mq, f * 4);
    r.refk(f, -1);
  }
  /** After the whole picture: where the feet really are. */
  saw(r: Rig) {
    const h = r.heading;
    if (h === null) return void (this.seen = false);
    const mp = r.mp,
      P = r.root.position,
      S = r.root.scale.y || 1,
      c = Math.cos(h),
      s = Math.sin(h);
    this.sides(r).forEach(([, , f, t], i) => {
      if (f < 0 || t < 0) return;
      const x = mp[t * 3],
        z = mp[t * 3 + 2],
        o = this.f[i];
      o.lx = P.x + (x * c + z * s) * S;
      o.ly = P.y + mp[t * 3 + 1] * S;
      o.lz = P.z + (z * c - x * s) * S;
      o.la = wrap(Math.atan2(x - mp[f * 3], z - mp[f * 3 + 2]) + h);
    });
    this.seen = true;
  }
  /** His own steps go on from where the feet stand. */
  private leave(r: Rig) {
    this.f.forEach((o, i) => r.stands(i, o.lx, o.lz));
  }
}
