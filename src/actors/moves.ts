import * as THREE from 'three';
import type { Rig } from './rig';

/** Movements of the hero that no clip fits, because they depend on where the wall, the sack or the ground is: the feet and hands go to real places and the body follows. */
const V = () => new THREE.Vector3(),
  clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  ease = (x: number) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  },
  part = (u: number, a: number, b: number) => ease((u - a) / (b - a));
const _a = V(),
  _b = V(),
  _c = V(),
  _q = new THREE.Quaternion(),
  _q1 = new THREE.Quaternion(),
  UP = new THREE.Vector3(0, 1, 0);

/** The knees give way under a weight and push up again. `x` is how far the hips are down, metres. */
export class Knees {
  x = 0;
  private v = 0;
  /** lands at this speed, m/s */ land(speed: number) {
    this.v = Math.max(this.v, Math.min(7, speed * 0.72));
  }
  /** gathers before a jump */ gather(down: number) {
    this.v = Math.max(this.v, down);
  }
  step(dt: number) {
    if (!this.x && !this.v) return;
    const n = Math.max(1, Math.ceil(dt / 0.01)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (-150 * this.x - 17 * this.v) * h;
      this.x += this.v * h;
    }
    this.x = clamp(this.x, 0, 0.36);
    if (this.x < 0.001 && Math.abs(this.v) < 0.03) this.x = this.v = 0;
  }
  still() {
    this.x = this.v = 0;
  }
}

/** From A to B in an arc whose middle passes at the height `over`. */
const arc = (A: THREE.Vector3, B: THREE.Vector3, over: number, k: number, out: THREE.Vector3, late = 1) => {
  const c = Math.max(2 * over - (A.y + B.y) / 2, (A.y + B.y) / 2);
  out.lerpVectors(A, B, k);
  k = Math.pow(k, late);
  const i = 1 - k;
  out.y = i * i * A.y + 2 * i * k * c + k * k * B.y;
  return out;
};

/** Through heights `ys` at the times `xs`, without a stop on the way and without going past them. */
function path(x: number, xs: number[], ys: number[]) {
  const n = xs.length - 1;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n]) return ys[n];
  let i = 0;
  while (x > xs[i + 1]) i++;
  const d = (k: number) => (ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]),
    m = (k: number) => {
      if (k === 0 || k === n) return 0;
      const a = d(k - 1),
        b = d(k);
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    },
    w = xs[i + 1] - xs[i],
    t = (x - xs[i]) / w,
    q = 1 - t;
  return ys[i] * q * q * (1 + 2 * t) + ys[i + 1] * t * t * (3 - 2 * t) + m(i) * w * t * q * q - m(i + 1) * w * t * t * q;
}

/** Up the wall and over its edge, no higher than it takes: first up, then in. */
const rim = (A: THREE.Vector3, B: THREE.Vector3, over: number, k: number, out: THREE.Vector3) => {
  const on = ease((k - 0.35) / 0.65),
    up = ease(k / 0.6);
  out.lerpVectors(A, B, on);
  out.y = A.y + (over - A.y) * up + (B.y - over) * ease((k - 0.6) / 0.4);
  return out;
};

export interface Edge {
  /** where he stands */ from: THREE.Vector3;
  /** where he ends */ to: THREE.Vector3;
  /** the way he goes, level */ dir: THREE.Vector3;
  /** the near edge of the wall */ edge: THREE.Vector3;
  /** height of its top */ top: number;
  thick: number;
  /** down on the other side */ over: boolean;
  speed: number;
}
/** Over a low wall with a foot and a hand on it, onto a ledge, or up a wall as high as he can reach. */
export class Climb {
  t = 0;
  dur: number;
  readonly high: boolean;
  private foot: [THREE.Vector3, THREE.Vector3] | null = null;
  private lead = 0;
  private side = V();
  private h: number;
  private out = 0;
  private ankle = 0.1;
  /** the palms are led from here */ private mine = false;
  /** 0 out of a stand, 1 out of a run: then the foot needs longer up to the wall and rises late, under the hip and not through it */ private fast: number;
  constructor(public e: Edge) {
    this.h = e.top - e.from.y;
    this.high = this.h > 1.15;
    this.dur = this.high ? 0.76 + 0.38 * this.h : Math.max(0.44, 0.52 + 0.22 * this.h - e.speed * 0.022);
    this.side.set(e.dir.z, 0, -e.dir.x);
    this.fast = clamp((e.speed - 1.5) / 2.5);
  }
  /** Where he is, at the time u from 0 to 1. */
  at(u: number, out: THREE.Vector3) {
    const { from, to, edge, dir, top, over } = this.e;
    if (!this.high) {
      const peak = over ? top - 0.14 : to.y,
        up = over ? 0.52 : 0.72;
      out.lerpVectors(from, to, u * 0.7 + ease(u) * 0.3);
      out.y =
        u < up
          ? from.y +
            (peak - from.y) *
              part(u, Math.max(0.2 * Math.min(1, this.h / 0.8), 0.18 * Math.max(0, 1.2 - this.h)), up) /* the foot is up there first, then it lifts him */
          : peak + (to.y - peak) * Math.pow((u - up) / (1 - up), 1.6);
      return out;
    }
    _a.copy(edge).addScaledVector(dir, -0.3);
    const near = part(u, 0, 0.2),
      on = part(u, 0.56, 0.94);
    out.set(from.x + (_a.x - from.x) * near, 0, from.z + (_a.z - from.z) * near);
    out.x += (to.x - out.x) * on;
    out.z += (to.z - out.z) * on;
    /* he gathers, pulls until his belly is at the edge, presses until it is over it, and stands up over the front foot */ const L = top - from.y;
    out.y = from.y + path(u, [0, 0.13, 0.42, 0.62, 0.8, 0.97], [0, -0.05, Math.max(0.02, L - 1.08), Math.max(0.3, L - 0.62), L - 0.3, to.y - from.y]);
    return out;
  }
  private spot(ahead: number, side: number, y: number, out: THREE.Vector3) {
    const { edge, dir } = this.e;
    return out
      .copy(edge)
      .addScaledVector(dir, ahead)
      .addScaledVector(this.side, side)
      .setY(y + this.ankle);
  }
  /** Feet and hands for this picture. Returns false when nothing is left to hold. */
  pose(r: Rig, root: THREE.Object3D, u: number, dt: number) {
    const { e, h } = this;
    root.updateMatrixWorld();
    if (!this.foot) {
      this.foot = [r.bone('L_Foot', V()), r.bone('R_Foot', V())];
      const d = (i: number) => this.foot![i].dot(e.dir);
      this.lead = d(0) > d(1) + 0.12 ? 1 : 0;
      /* the rear foot swings up, the front one pushes off */ this.ankle = r.lib.ankle * r.bs;
    }
    if (u >= 1) this.out += dt / 0.13;
    const keep = 1 - ease(this.out);
    if (this.out >= 1) {
      this.free(r);
      return false;
    }
    for (let i = 0; i < 2; i++) {
      const s = i ? -0.11 : 0.11,
        first = i === this.lead,
        A = this.foot[i],
        on = Math.min(0.16, e.thick / 2),
        P = _b,
        q = this.fast;
      if (q > 0 && u * 12 + 0.25 < 1) r.bone(i ? 'R_Foot' : 'L_Foot', A); /* a foot still on its way is caught, not pulled back */
      if (this.high) {
        const F = first ? [0.1, 0.27, 0.42, 0.63] : [0.27, 0.5, 0.66, 0.9],
          hip = root.position.y + r.local(i ? 'R_Thigh' : 'L_Thigh', _c).y;
        /* the front foot finds the wall, the other one pushes off the ground and then off the wall; none is left behind by the hips */ this.spot(
          -0.15,
          s,
          first ? Math.max(e.from.y + 0.2, e.top - 1.2) : Math.max(e.from.y + 0.3, e.top - 0.72),
          _a,
        );
        const low = hip - 0.8 * r.bs;
        if (u < F[2]) {
          arc(A, _a, Math.max(A.y, _a.y), part(u, F[0], F[1]), P);
          P.y = Math.max(P.y, low);
        } else {
          _a.y = Math.max(_a.y, low);
          if (first) this.spot(on, s, e.top, _c);
          else this.land(s, 0, _c);
          rim(_a, _c, e.top + this.ankle + 0.05, part(u, F[2], F[3]), P);
        }
        if (first && e.over && u > 0.84) {
          this.land(s, 0.1, _a);
          arc(_c, _a, _c.y, part(u, 0.84, 1), P);
        }
      } else if (first) {
        this.spot(on, s, e.top, _c);
        arc(A, _c, e.top + this.ankle + 0.08, part(u, 0.01, 0.34 + 0.1 * q), P, 1 + 0.8 * q);
        if (e.over && u > 0.66) {
          this.land(s, 0.3, _a);
          arc(_c, _a, e.top + this.ankle + 0.05, part(u, 0.66, 1), P);
        }
      } else {
        this.land(s, e.over ? -0.02 : 0, _c);
        arc(A, _c, e.top + this.ankle + 0.16, part(u, 0.33, 0.92), P);
      }
      const f = root.worldToLocal(r.footT[i].copy(P));
      r.local(i ? 'R_Thigh' : 'L_Thigh', _c);
      const z = f.z - _c.z,
        near = 0.42 * r.bs;
      /* never through the hip: under it, and up in front of it */ {
        const lim = _c.y - near + (z * z) / near,
          d = lim - f.y,
          m = 0.08 * q;
        f.y = d >= m ? f.y : d <= -m ? lim : lim - ((d + m) * (d + m)) / (4 * m);
      }
      r.footW[i] = Math.min(1, u * 12 + 0.25) * keep;
      // hands on the edge: one for a low wall, both for a high one
      const both = h > 0.6,
        w =
          h < 0.5
            ? 0
            : this.high
              ? part(u, 0, 0.16) * (1 - part(u, 0.68, 0.82))
              : (both || i !== this.lead ? 1 : 0) * part(u, 0.02, 0.2 + 0.1 * q) * (1 - part(u, 0.5, 0.68));
      this.spot(0.06, i ? -0.24 : 0.24, e.top + 0.015 - this.ankle, _a);
      const o = r.palms[i];
      if (o.w > 0.01 && !this.mine) {
        /* a gun has them: only the arm goes there */ root.worldToLocal(r.handT[i].copy(_a));
        r.handW[i] = w;
        continue;
      }
      root.worldToLocal(o.p.copy(_a));
      o.f.set(i ? 0.25 : -0.25, 0.1, 1).normalize();
      o.n.set(0, -1, 0.1).normalize();
      o.dir = 1;
      o.grip = 0.12;
      o.w = w;
    }
    this.mine = true;
    r.bend = Math.max(r.bend, this.high ? 0.8 * part(u, 0.34, 0.6) * (1 - part(u, 0.74, 0.96)) : (0.2 + 0.35 * h) * part(u, 0, 0.3) * (1 - part(u, 0.55, 1)));
    return true;
  }
  /** where a foot comes down in the end */ private land(side: number, ahead: number, out: THREE.Vector3) {
    return out
      .copy(this.e.to)
      .addScaledVector(this.side, side)
      .addScaledVector(this.e.dir, ahead)
      .setY(this.e.to.y + this.ankle);
  }
  free(r: Rig) {
    r.footW[0] = r.footW[1] = r.handW[0] = r.handW[1] = 0;
    if (this.mine) r.palms[0].w = r.palms[1].w = 0;
    this.mine = false;
  }
}

const GRAB = 0.36,
  UPRIGHT = 0.92;
/** Bends down to a thing, takes it with both hands and stands up with it. */
export class Lift {
  t = 0;
  private p0 = V();
  private q0 = new THREE.Quaternion();
  private p1 = new THREE.Vector3(0, 1.02, 0.42);
  private now = V();
  private half: number;
  private mid: number;
  /** `turn`: how the thing lies in his arms */
  constructor(
    private o: THREE.Object3D,
    size: THREE.Vector3,
    private turn: number,
  ) {
    o.getWorldPosition(this.p0);
    o.getWorldQuaternion(this.q0);
    this.half = clamp((turn ? size.z : size.x) / 2, 0.1, 0.32);
    this.mid = Math.min(0.06, size.y * 0.25); /* low on its sides, where the hands carry it later */
  }
  get done() {
    return this.t >= UPRIGHT;
  }
  /** he may still step up to it */ get reaching() {
    return this.t < GRAB;
  }
  get place() {
    return this.p0;
  }
  /** 0 to 1, for the arms of the carrying clip */ get held() {
    return part(this.t, GRAB, UPRIGHT);
  }
  before(r: Rig, root: THREE.Object3D, dt: number) {
    this.t += dt;
    root.updateMatrixWorld();
    const t = this.t,
      k = part(t, GRAB + 0.05, UPRIGHT),
      n = this.now;
    root.worldToLocal(_a.copy(this.p0));
    const low = clamp((1 - _a.y) / 0.9),
      c = part(t, 0, GRAB) * (1 - part(t, GRAB, UPRIGHT - 0.1)) * low;
    r.crouch = Math.max(r.crouch, c);
    r.bend = Math.max(r.bend, 0.7 * c);
    /* first straight up and to the body, then forward into the arms */ n.set(
      _a.x + (this.p1.x - _a.x) * k,
      _a.y + (this.p1.y - _a.y) * k,
      _a.z + (this.p1.z - _a.z) * k - Math.sin(Math.PI * k) * 0.06,
    );
    const w = part(t, 0.02, GRAB) * (1 - part(t, 0.74, UPRIGHT));
    for (let i = 0; i < 2; i++) hold(r, i, n, this.half, this.mid, w);
  }
  after(r: Rig, root: THREE.Object3D, dy: number, dz: number) {
    const o = this.o;
    if (this.t < GRAB) {
      root.worldToLocal(o.position.copy(this.p0));
    } else {
      r.hold(o, dy, dz);
      o.position.lerpVectors(this.now, _a.copy(o.position), part(this.t, 0.72, UPRIGHT));
    }
    root.getWorldQuaternion(_q).invert().multiply(this.q0);
    o.quaternion.copy(_q).slerp(_q1.setFromAxisAngle(UP, this.turn), part(this.t, GRAB, UPRIGHT));
  }
}
/** A palm against the side of a thing, a little under it. */
function hold(r: Rig, i: number, p: THREE.Vector3, half: number, mid: number, w: number) {
  const o = r.palms[i],
    s = i ? -1 : 1;
  o.p.set(p.x + s * half, p.y + mid, p.z - 0.02);
  o.f.set(-s * 0.25, -0.35, 1).normalize();
  o.n.set(-s, 0.25, 0.1).normalize();
  o.dir = 1;
  o.grip = 0.2;
  o.w = w;
}
/** The hands stay with a thing that is set down until it lies still, and he goes down with it. */
export class Release {
  private t = 0;
  private from = 1;
  private rest = 0;
  private last = V();
  constructor(
    private o: THREE.Object3D,
    private half: number,
  ) {}
  before(r: Rig, root: THREE.Object3D, dt: number) {
    this.t += dt;
    root.updateMatrixWorld();
    this.o.getWorldPosition(_a);
    const still = this.t > dt && _a.distanceTo(this.last) < 0.06 * dt;
    this.last.copy(_a);
    this.rest = still ? this.rest + dt : 0;
    root.worldToLocal(_a);
    if (this.t <= dt && _a.distanceTo(r.local('L_Hand', _b).add(r.local('R_Hand', _c)).multiplyScalar(0.5)) > 0.45)
      return false; /* it is somewhere else at once */
    const low = clamp((1 - _a.y) / 0.9),
      far = Math.hypot(_a.x, _a.y - 1.25 + 0.55 * low, _a.z);
    if (far > 1.25 || !this.o.parent || _a.z < 0.1 || this.rest > 0.08 || this.t > 1.3) this.from = Math.max(0, this.from - dt / 0.3);
    const w = ease(this.from) * ease(this.t / 0.16);
    r.crouch = Math.max(r.crouch, w * low);
    r.bend = Math.max(r.bend, 0.55 * w * low);
    for (let i = 0; i < 2; i++) hold(r, i, _a, this.half, 0.06, w);
    return this.from > 0;
  }
}
/** What a door tells about the leaf in front of somebody: where a hand belongs, the way it is pushed and how far it stands open. */
export interface Leaf {
  hx: number;
  hy: number;
  hz: number;
  nx: number;
  nz: number;
  k: number;
}
/** Walking into a house: the hand on the side of the leaf goes to its edge, pushes it and lets go when the way is free. */
export class Push {
  private w = 0;
  private side = 0;
  private lean = 0;
  private g = V();
  pose(r: Rig, root: THREE.Object3D, d: Leaf | null, vx: number, vz: number, dt: number) {
    let on = false;
    const p = this.g,
      v = Math.hypot(vx, vz);
    /* a runner has less time: the arm shoots out */ if (d) {
      root.updateMatrixWorld();
      root.worldToLocal(_a.set(d.hx, d.hy, d.hz));
      const far = Math.hypot(_a.x, _a.z);
      on = d.k < 0.985 && _a.z > 0.1 && far < 1 + 0.1 * v && Math.abs(_a.x) < 0.6 && vx * d.nx + vz * d.nz > (this.w > 0 ? -0.1 : 0.3);
      if (on && this.w <= 0) {
        this.side = _a.x > 0 ? 0 : 1;
        if (r.palms[this.side].w > 0.05) on = false;
        else r.palm(this.side, p);
      }
    }
    if (!on && this.w <= 0) {
      this.lean = 0;
      return;
    }
    this.w = clamp(this.w + (on ? dt / Math.max(0.09, 0.22 - 0.03 * v) : -dt / 0.28));
    const o = r.palms[this.side],
      s = this.side ? -1 : 1;
    if (on) {
      const n = _b.set(d!.nx, 0, d!.nz).applyQuaternion(_q.copy(root.quaternion).invert());
      _a.addScaledVector(n, -0.035);
      p.lerp(_a, 1 - Math.exp(-(22 + 6 * v) * dt));
      o.n.copy(n);
      o.f.set(-s * 0.15, 0.9, 0.35).normalize();
    } else p.lerp(r.palm(this.side, _c), 1 - Math.exp(-4 * dt));
    o.p.copy(p);
    o.dir = 1;
    o.grip = 0.08;
    o.w = ease(this.w);
    /* he leans in as far as his arm is too short */ this.lean = clamp(this.lean + (on ? (o.miss - 0.02) * 14 : -this.lean * 6) * dt, 0, 0.34);
    r.bend = Math.max(r.bend, (0.1 + this.lean) * o.w);
  }
}
