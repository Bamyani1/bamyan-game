/** How a small propeller plane flies. Weight, lift, drag, thrust and wind move it; the pilot asks for a bank and a climb and the plane answers as fast as the air over its tail allows. x left, y up, z nose; y = 0 under the wheels. */
import * as THREE from 'three';
export interface Kind {
  mass: number;
  wing: number;
  /** watts that reach the air */ power: number;
  /** newtons, standing */ pull: number;
  cl0: number;
  cla: number;
  /** radians */ stall: number;
  flapLift: number;
  cd0: number;
  k: number;
  /** pitch, yaw, roll */ inertia: [number, number, number];
  roll: number;
  cg: number;
  /** x, z of the wheels: nose, left, right */ wheels: [number, number][];
  /** how much faster than the small plane everything happens */ pace: number;
  /** m/s where the air gets thick */ top: number;
  /** radius of the wheels */ tyre: number;
  /** points that must not touch the ground */ skin: [number, number, number][];
}
export const SMALL: Kind = {
  mass: 1050,
  wing: 16.2,
  power: 112e3,
  pull: 3700,
  cl0: 0.32,
  cla: 4.9,
  stall: 0.262,
  flapLift: 0.55,
  cd0: 0.062,
  k: 0.056,
  inertia: [1900, 2900, 1500],
  roll: 1.15,
  cg: 1.05,
  wheels: [
    [0, 1.53],
    [1.33, -0.2],
    [-1.33, -0.2],
  ],
  pace: 1,
  top: 58,
  tyre: 0.21,
  skin: [
    [5.7, 1.9, -0.2],
    [-5.7, 1.9, -0.2],
    [0, 0.25, 2.4],
    [0, 0.7, -4.6],
    [0, 0.55, 0],
  ],
};
/** Two engines, up to nineteen people, short runways. */
export const TWIN: Kind = {
  mass: 5300,
  wing: 32,
  power: 860e3,
  pull: 16500,
  cl0: 0.32,
  cla: 5.2,
  stall: 0.262,
  flapLift: 0.85,
  cd0: 0.058,
  k: 0.045,
  inertia: [21000, 34000, 19000],
  roll: 0.82,
  cg: 1.75,
  wheels: [
    [0, 5.6],
    [1.65, -0.6],
    [-1.65, -0.6],
  ],
  pace: 1.42,
  top: 88,
  tyre: 0.345,
  skin: [
    [8.4, 2.7, -0.2],
    [-8.4, 2.7, -0.2],
    [0, 0.95, 7],
    [0, 1.55, -8],
    [0, 0.6, 0],
  ],
};
/** What the pilot wants. bank: 1 = right. climb: 1 = nose up. With `aim` (yaw, pitch) the plane turns itself to that direction. */
export interface Want {
  bank: number;
  climb: number;
  throttle: number;
  brake: number;
  aim: { yaw: number; pitch: number } | null;
}
export interface Around {
  wind(p: THREE.Vector3, out: THREE.Vector3): THREE.Vector3;
  ground(x: number, z: number, y: number): number;
  /** rolling resistance */ rough(x: number, z: number): number;
}
const V = () => new THREE.Vector3(),
  clamp = THREE.MathUtils.clamp,
  ss = THREE.MathUtils.smoothstep,
  G = 9.81,
  RHO = 0.95;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const a = V(),
  d = V(),
  xb = V(),
  yb = V(),
  zb = V(),
  xh = V(),
  y0 = V(),
  F = V(),
  f1 = V(),
  r = V(),
  tq = V(),
  pt = V(),
  vp = V(),
  om = V(),
  wind = V(),
  t1 = V(),
  t2 = V(),
  n = V();
const UP = new THREE.Vector3(0, 1, 0),
  dq = new THREE.Quaternion(),
  iq = new THREE.Quaternion();
export class Flight {
  p = V();
  q = new THREE.Quaternion();
  v = V();
  /** turning, in the plane's own axes */ w = V();
  throttle = 0;
  flaps = 1;
  /** metres of air under the wheels */ high = 0;
  ground = 0;
  air = 0;
  alpha = 0;
  beta = 0;
  bank = 0;
  path = 0;
  /** share of weight carried */ load = 1;
  stalled = 0;
  /** 0..1 how near the stall */ warn = 0;
  on = [true, true, true];
  steer = 0;
  /** hardest touch since last read, m/s */ hit = 0;
  /** a wing, the nose or the tail on the ground */ scrape = 0;
  spin = 0;
  private seen = 0;
  private want = 0;
  private phiV = 0;
  private pulled = 0;
  private fell = 0;
  /** the air has left the wing, until the nose is down again */ private broke = false;
  /** where the controls stand */ stick = { x: 0, y: 0 };
  constructor(public k: Kind) {}
  get rolling() {
    return this.on[0] || this.on[1] || this.on[2];
  }
  get yaw() {
    zb.set(0, 0, 1).applyQuaternion(this.q);
    return Math.atan2(zb.x, zb.z);
  }
  get pitch() {
    zb.set(0, 0, 1).applyQuaternion(this.q);
    return Math.asin(clamp(zb.y, -1, 1));
  }
  /** Slowest speed that carries the plane, m/s. */ get least() {
    const k = this.k;
    return Math.sqrt((2 * k.mass * G) / (RHO * k.wing * (k.cl0 + k.cla * k.stall + k.flapLift * this.flaps)));
  }
  put(x: number, y: number, z: number, yaw: number) {
    this.p.set(x, y, z);
    this.q.setFromAxisAngle(UP, yaw);
    this.v.set(0, 0, 0);
    this.w.set(0, 0, 0);
    this.throttle =
      this.want =
      this.fell =
      this.phiV =
      this.hit =
      this.scrape =
      this.spin =
      this.stalled =
      this.warn =
      this.air =
      this.alpha =
      this.beta =
      this.bank =
      this.path =
      this.high =
        0;
    this.flaps = 1;
    this.on = [true, true, true];
  }
  step(dt: number, c: Want, e: Around) {
    const m = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < m; i++) this.sub(dt / m, c, e);
  }
  private sub(h: number, c: Want, e: Around) {
    const k = this.k,
      cg = k.cg;
    this.throttle += clamp(c.throttle - this.throttle, -h * 1.4, h * 0.7);
    xb.set(1, 0, 0).applyQuaternion(this.q);
    yb.set(0, 1, 0).applyQuaternion(this.q);
    zb.set(0, 0, 1).applyQuaternion(this.q);
    e.wind(this.p, wind);
    this.ground = e.ground(this.p.x, this.p.z, this.p.y);
    this.high = this.p.y - this.ground;
    a.copy(this.v);
    if (this.rolling) wind.multiplyScalar(ss(this.v.length(), 4, 25));
    /* it does not blow away on the apron */ a.sub(wind);
    const sp = a.length();
    this.air = sp;
    if (sp > 0.5) d.copy(a).multiplyScalar(1 / sp);
    else d.copy(zb);
    const ax = a.dot(xb),
      ay = a.dot(yb),
      az = Math.max(0.5, a.dot(zb));
    this.alpha = Math.atan2(-ay, az);
    this.beta = Math.atan2(ax, az);
    if (sp < 6) this.alpha = this.beta = 0;
    xh.crossVectors(UP, d);
    if (xh.lengthSq() < 1e-4) xh.copy(xb);
    xh.normalize();
    y0.crossVectors(d, xh);
    this.bank = Math.atan2(xb.dot(y0), xb.dot(xh));
    this.path = Math.asin(clamp(d.y, -1, 1));
    const roll = this.rolling,
      vs = this.least,
      q = 0.5 * RHO * sp * sp * k.wing;
    this.flaps += clamp(1 - ss(sp / k.pace, 33, 44) - this.flaps, -h * 0.35, h * 0.35);
    this.pulled = c.climb > 0.85 && !c.aim ? this.pulled + h : 0;
    // what he asks for: a bank and a climb
    let phi = clamp(c.bank, -1, 1) * 0.98,
      th: number;
    if (c.aim) {
      const dy = wrap(c.aim.yaw - Math.atan2(d.x, d.z));
      phi = clamp(-dy * 2.4, -1.05, 1.05);
      this.want = clamp(c.aim.pitch, -0.7, 0.55);
    } else {
      if (Math.abs(c.climb) > 0.05) this.want = clamp(this.want + c.climb * 0.62 * h, Math.max(-0.7, this.path - 0.24), Math.min(0.6, this.path + 0.24));
      else if (Math.abs(this.want) < 0.06 || this.fell > 0) this.want *= Math.exp(-2 * h);
    }
    this.fell = this.stalled > 0.3 ? 4 : this.fell - h; /* after a stall it comes level by itself */
    if (!roll && this.seen > 0) this.seen -= h;
    if (roll) {
      this.seen = 1.2;
      if (!c.aim && c.climb <= 0.05) this.want = 0;
    }
    phi *= ss(this.high, 0.6, 9) * 0.88 + 0.12;
    if (roll) phi = 0;
    th = this.want;
    const hard = this.pulled > 0.7,
      slow = hard ? 0.6 : 0.03 + ss(sp / vs, 1.12, 1.55) * 0.55;
    th = Math.min(th, slow, 0.09 + this.high * 0.02);
    if (this.high < 8 && c.climb > -0.3) th = Math.max(th, -(0.55 + this.high * (0.5 + 0.7 * (1 - ss(sp / vs, 1.12, 1.35)))) / Math.max(20, sp));
    /* it settles softly on the runway */ if (c.throttle < 0.06 && !(c.climb > 0.05) && !(c.aim && c.aim.pitch > -0.02 - 0.03 * ss(this.high, 12, 20)))
      th = Math.min(th, -Math.min(0.06, (0.6 + this.high * 0.16) / Math.max(20, sp))); /* and without power it glides down, it does not float on and on */
    const rate = clamp((th - this.path) * 1.7, -0.32, 0.38),
      need = clamp((G * Math.cos(this.path) + sp * rate) / Math.max(0.5, Math.cos(this.bank)), -4, 30),
      top = Math.min(hard && sp < vs * 1.12 ? 0.34 : k.stall * 0.88, 0.15 + this.high * 0.1),
      cl = (need * k.mass) / Math.max(1, q),
      aim = clamp((cl - k.cl0 - k.flapLift * this.flaps) / k.cla, -0.16, top);
    // the air
    if (this.alpha > k.stall + 0.03) this.broke = true;
    else if (this.alpha < k.stall * 0.7) this.broke = false;
    const over = this.broke ? Math.max(0.75, ss(this.alpha, k.stall, k.stall + 0.09)) : 0;
    this.stalled += (over - this.stalled) * (1 - Math.exp(-h * 6));
    this.warn = roll ? 0 : ss(this.alpha, k.stall * 0.8, k.stall);
    let CL = k.cl0 + k.flapLift * this.flaps + k.cla * clamp(this.alpha, -0.3, k.stall);
    CL *= 1 - 0.48 * over;
    if (this.alpha < -0.3) CL *= 0.6;
    if (roll && c.brake > 0.1) CL *= 0.5;
    const near = 1 - 0.45 * (1 - ss(this.high, 0, 7)),
      CD = k.cd0 + 0.05 * this.flaps + k.k * CL * CL * near + 0.5 * over + 0.6 * this.beta * this.beta + 0.16 * Math.max(0, (sp - k.top) / 20) ** 2,
      thin = clamp(1 - (this.p.y - 90) / 2300, 0, 1);
    F.copy(d).multiplyScalar(-q * CD);
    f1.crossVectors(d, xb).normalize();
    F.addScaledVector(f1, q * CL);
    F.addScaledVector(xb, -q * 1.1 * clamp(this.beta, -0.5, 0.5));
    this.load = (q * CL) / (k.mass * G);
    F.addScaledVector(zb, this.throttle * thin * Math.min(k.pull, k.power / Math.max(8, sp)));
    F.y -= k.mass * G;
    /* the air between wing and ground takes the worst out of a fall, a little more than it really does */ if (
      !roll &&
      this.high < 5 &&
      this.v.y < -1.2 &&
      sp > 17 * k.pace &&
      Math.abs(this.bank) < 0.35 &&
      this.v.y > -9
    )
      F.y += k.mass * (-1.2 - this.v.y) * 2.6 * (1 - this.high / 5);
    // the wheels and the ground
    tq.set(0, 0, 0);
    const cr = clamp(-c.bank, -1, 1),
      dy = c.aim ? wrap(c.aim.yaw - Math.atan2(zb.x, zb.z)) : 0;
    const to = (c.aim ? clamp(dy * 1.6, -1, 1) : cr) * (0.62 - 0.56 * ss(sp / k.pace, 4, 26));
    this.steer += (to - this.steer) * (1 - Math.exp(-h * 7));
    om.copy(this.w).applyQuaternion(this.q);
    for (let i = 0; i < 3; i++) {
      const [wx, wz] = k.wheels[i],
        share = i ? 0.44 : 0.12,
        sk = (k.mass * G * share) / 0.07;
      r.set(wx, -cg - 0.07, wz).applyQuaternion(this.q);
      pt.copy(this.p).addScaledVector(yb, cg).add(r);
      const gy = this.high < 12 ? e.ground(pt.x, pt.z, pt.y + 1) : this.ground,
        pen = gy - pt.y;
      if (pen <= 0) {
        this.on[i] = false;
        continue;
      }
      vp.crossVectors(om, r).add(this.v);
      if (!this.on[i]) this.hit = Math.max(this.hit, -vp.y);
      this.on[i] = true;
      const N = clamp(sk * pen * (1 + pen * 6) - vp.y * k.mass * share * 11, 0, k.mass * G * 5);
      /* the slope of the ground under this wheel */ const gx = e.ground(pt.x + 0.5, pt.z, pt.y + 1) - gy,
        gz = e.ground(pt.x, pt.z + 0.5, pt.y + 1) - gy;
      n.set(-clamp(gx, -0.3, 0.3) * 2, 1, -clamp(gz, -0.3, 0.3) * 2).normalize();
      f1.copy(n).multiplyScalar(N);
      t1.copy(zb);
      if (!i) t1.addScaledVector(xb, Math.tan(this.steer));
      t1.addScaledVector(n, -t1.dot(n)).normalize();
      t2.crossVectors(n, t1);
      const vl = vp.dot(t2),
        vf = vp.dot(t1),
        mu = i ? c.brake * 0.5 : 0;
      f1.addScaledVector(t2, -clamp(vl * k.mass * share * 14, -0.85 * N, 0.85 * N));
      f1.addScaledVector(t1, -clamp(vf * 3, -1, 1) * N * (e.rough(pt.x, pt.z) + mu));
      F.add(f1);
      tq.add(t1.crossVectors(r, f1));
    }
    for (const s of k.skin) {
      if (this.high > 9) break;
      pt.set(s[0], s[1], s[2]).applyQuaternion(this.q).add(this.p);
      if (pt.y < e.ground(pt.x, pt.z, pt.y + 1.5)) this.scrape = Math.max(this.scrape, this.v.length() * 0.5 + Math.abs(this.v.y) + 1);
    }
    // turning: the tail follows the path through the air, the controls add the rest
    const auth = ss(sp / k.pace, 9, 27) * (1 - 0.55 * this.stalled);
    tq.applyQuaternion(iq.copy(this.q).invert());
    const [ix, iy, iz] = k.inertia;
    this.w.x += (tq.x / ix) * h;
    this.w.y += (tq.y / iy) * h;
    this.w.z += (tq.z / iz) * h;
    if (roll) {
      const lift = clamp(c.aim ? c.aim.pitch * 3 : c.climb, -0.2, 1) * ss(sp, vs * 0.72, vs * 0.95),
        pit = Math.asin(clamp(zb.y, -1, 1)),
        g0 = 0.17 * lift;
      if (lift > 0.02 || pit > 0.02) this.w.x += (-clamp((g0 - pit) * 3, -0.35, 0.35) - this.w.x) * auth * (1 - Math.exp(-h * 7));
      this.w.z *= Math.exp(-h * 2);
      this.w.y *= Math.exp(-h * 1.5);
      this.phiV = 0;
    } else {
      const wantV = clamp((phi - this.bank) * 2.6, -k.roll, k.roll);
      this.phiV += (wantV - this.phiV) * (1 - Math.exp(-h * 5));
      t1.copy(F)
        .addScaledVector(d, -F.dot(d))
        .multiplyScalar(1 / (k.mass * Math.max(12, sp)));
      t2.crossVectors(d, t1).applyQuaternion(iq);
      const wob = this.stalled * 0.9 * Math.sin(this.p.x * 0.13 + this.p.z * 0.17);
      t2.x += -clamp((aim - this.alpha) * 3.4, -0.7, 0.7) + this.stalled * 1.5;
      t2.y += clamp(this.beta, -0.5, 0.5) * 2.4;
      t2.z += this.phiV + wob;
      this.w.lerp(t2, auth * (1 - Math.exp(-h * 9)));
    }
    this.stick.x += (clamp(roll ? -this.steer * 1.4 : this.phiV / k.roll, -1, 1) - this.stick.x) * (1 - Math.exp(-h * 10));
    this.stick.y += (clamp(roll ? c.climb : (aim - this.alpha) * 7 + rate * 1.2, -1, 1) - this.stick.y) * (1 - Math.exp(-h * 8));
    this.v.addScaledVector(F, h / k.mass);
    if (roll && this.throttle < 0.04 && this.v.lengthSq() < 0.05) {
      this.v.multiplyScalar(0.9);
      this.w.multiplyScalar(0.9);
    }
    // it turns round its middle, not round the wheels
    pt.copy(this.p).addScaledVector(yb, cg).addScaledVector(this.v, h);
    const wl = this.w.length();
    if (wl > 1e-6) this.q.multiply(dq.setFromAxisAngle(t1.copy(this.w).multiplyScalar(1 / wl), wl * h)).normalize();
    this.p.copy(pt).addScaledVector(t1.set(0, 1, 0).applyQuaternion(this.q), -cg);
    this.spin += (this.on[1] || this.on[2] ? this.v.dot(zb) : 0) * h;
  }
}
