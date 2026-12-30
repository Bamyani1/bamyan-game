// Hands on things, and the way onto and off what carries him: loads, doors, cars, saddles. The feet and hands go to real places and the body follows.
import * as THREE from 'three';
import { SOLID } from '../core/physics';
import type { Vehicle } from '../core/types';
import { Board, type Cabin } from './board';
import { Hold } from './hold';
import { LIFTED, LOADS } from './look/loads';
import type { Person } from './person';
import type { Hero } from './player';
import type { Rig } from './rig';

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
  _v = V(),
  _w = V(),
  _d = V(),
  _box = new THREE.Box3(),
  UP = new THREE.Vector3(0, 1, 0);

/** The knees give way under a weight and push up again. `x` is how far the hips are down, metres. */
export class Knees {
  x = 0;
  private v = 0;
  /** the picture is one step of the game behind: seconds until he is seen to come down */ private late = 0;
  /** lands at this speed, m/s */ land(speed: number) {
    this.v = Math.max(this.v, Math.min(7, speed * 0.72));
    this.late = 1.5 / 60;
  }
  /** gathers before a jump */ gather(down: number) {
    this.v = Math.max(this.v, down);
  }
  step(dt: number) {
    if (!this.x && !this.v) return;
    const wait = Math.min(dt, this.late);
    this.late -= wait;
    dt -= wait;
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

/** Where his hands are in the recordings `lift` and `lay`, every tenth of a second: height, how far ahead of him, and the height of his hips. tools/characters/settle.py prints them. */
type Row = readonly [number, number, number];
// prettier-ignore
const UP_WITH: Row[] = [[0.81, 0.08, 0.83], [0.76, 0.14, 0.82], [0.68, 0.21, 0.8], [0.56, 0.29, 0.78], [0.42, 0.36, 0.75], [0.3, 0.42, 0.72], [0.2, 0.47, 0.68], [0.12, 0.5, 0.64], [0.07, 0.51, 0.62], [0.04, 0.52, 0.61], [0.04, 0.52, 0.61], [0.05, 0.51, 0.62], [0.08, 0.51, 0.64], [0.14, 0.52, 0.67], [0.24, 0.53, 0.71], [0.37, 0.55, 0.73], [0.54, 0.57, 0.75], [0.72, 0.58, 0.77], [0.91, 0.56, 0.8], [1.08, 0.53, 0.82], [1.22, 0.49, 0.84], [1.3, 0.44, 0.85]];
// prettier-ignore
const DOWN_WITH: Row[] = [[1.17, 0.37, 0.84], [1.08, 0.42, 0.83], [0.93, 0.47, 0.82], [0.75, 0.5, 0.8], [0.56, 0.52, 0.78], [0.39, 0.53, 0.76], [0.26, 0.53, 0.72], [0.17, 0.53, 0.68], [0.11, 0.54, 0.65], [0.08, 0.55, 0.61], [0.07, 0.56, 0.59], [0.06, 0.56, 0.58], [0.1, 0.57, 0.6], [0.2, 0.54, 0.65], [0.33, 0.45, 0.7], [0.46, 0.34, 0.74], [0.6, 0.24, 0.78], [0.71, 0.18, 0.81], [0.79, 0.16, 0.84], [0.84, 0.16, 0.85], [0.86, 0.18, 0.86]];
/** the hands are lowest at these rows */ const LOW_UP = 10,
  LOW_DOWN = 11,
  /** he is quicker than the man of the recordings */ BRISK = 1.25;
const row = (L: Row[], t: number, k: 0 | 1 | 2) => {
  const x = clamp(t * 10, 0, L.length - 1),
    i = Math.min(L.length - 2, x | 0);
  return L[i][k] + (L[i + 1][k] - L[i][k]) * (x - i);
};
/** Seconds into a recording at which this number comes by between two rows. */
const when = (L: Row[], v: number, k: 0 | 2, a: number, b: number) => {
  const up = L[b][k] > L[a][k];
  if (up ? v <= L[a][k] : v >= L[a][k]) return a / 10;
  for (let i = a; i < b; i++) if (up ? L[i + 1][k] >= v : L[i + 1][k] <= v) return (i + (v - L[i][k]) / (L[i + 1][k] - L[i][k])) / 10;
  return b / 10;
};
/** Both feet stay where they are while he bends, or go to where he can bend from. */
class Stand {
  private w = 0;
  private at = [V(), V()];
  begin(r: Rig, k: number) {
    this.w = 0;
    for (let i = 0; i < 2; i++) {
      r.local(i ? 'R_Foot' : 'L_Foot', _d);
      const x = (i ? -0.2 : 0.12) * k,
        z = (i ? 0.03 : 0.01) * k;
      _d.set(_d.x - x, 0, _d.z - z).clampLength(0, 0.12);
      this.at[i].set(x + _d.x, 0.105 * k, z + _d.z);
    }
  }
  step(r: Rig, on: boolean, dt: number) {
    this.w = clamp(this.w + (on ? dt : -dt) / 0.3);
    for (let i = 0; i < 2; i++) {
      r.footT[i].copy(this.at[i]);
      r.footW[i] = ease(this.w);
    }
    r.footK = 1;
  }
  static off(r: Rig) {
    r.footW[0] = r.footW[1] = r.footK = 0;
  }
}
/** Steps up to a thing, bends his knees, takes it with both hands and stands up with it: the recording of a man who lifts a box, down only as far as this thing lies. */
export class Lift {
  t = 0;
  private wait = 0;
  private grab = 9;
  private from = 0;
  private taken = false;
  private feet = new Stand();
  private p0 = V();
  private q0 = new THREE.Quaternion();
  private p1 = new THREE.Vector3(0, 1.02, 0.42);
  private now = V();
  /** how far ahead of him it lies best */ far = 0.52;
  /** `turn`: how the thing lies in his arms; `load`: where he will hold it before his chest, else it comes to lie over his forearms */
  constructor(
    private o: THREE.Object3D,
    private load: Load,
    private turn: number,
    private close: boolean,
  ) {
    o.getWorldPosition(this.p0);
    o.getWorldQuaternion(this.q0);
  }
  private get end() {
    return this.grab + (LIFTED - this.from) / BRISK;
  }
  get done() {
    return this.taken && this.t >= this.end;
  }
  /** he may still step up to it */ get reaching() {
    return this.t <= 0;
  }
  get place() {
    return this.p0;
  }
  /** 0 to 1, for the arms of the carrying clip */ get held() {
    return this.taken ? part(this.t, this.grab, this.end) : 0;
  }
  before(r: Rig, root: THREE.Object3D, dt: number) {
    root.updateMatrixWorld();
    const n = this.now,
      size = r.tall * r.bs,
      a = root.worldToLocal(_a.copy(this.p0)),
      { half, mid } = this.load,
      y = (a.y + mid) / size;
    if (!this.t) {
      this.far = row(UP_WITH, when(UP_WITH, y, 0, LOW_UP + 1, 21), 1) * size;
      this.wait += dt;
      if (dt <= 0 || (this.wait < 1.3 && (Math.abs(a.z - this.far) > 0.1 || Math.abs(a.x) > 0.1))) return;
      const low = when(UP_WITH, y, 0, 0, LOW_UP);
      this.grab = Math.max(0.42, low / BRISK);
      this.from = when(UP_WITH, y, 0, LOW_UP + 1, 21);
      /* the last step ends while he bends already */ this.feet.begin(r, size);
      void r.play('lift', { to: Math.max(0.03, low), speed: low / this.grab, fade: 0.36, hold: true });
    }
    this.t += dt;
    if (!this.taken && this.t >= this.grab) {
      this.taken = true;
      void r.play('lift', { from: this.from, to: LIFTED, speed: BRISK, fade: 0.25, fadeOut: 0.3 });
    }
    const c = this.from + Math.max(0, this.t - this.grab) * BRISK,
      k = ease((c - this.from) / (LIFTED - this.from)),
      along = (i: 0 | 1, own: number, last: number) => {
        const q = row(UP_WITH, c, i) * size,
          q0 = row(UP_WITH, this.from, i) * size,
          q1 = row(UP_WITH, LIFTED, i) * size;
        return q + (own - q0) * (1 - k) + (last - q1) * k;
      };
    if (this.close) this.load.before(r, this.p1, 0);
    n.set(a.x * (1 - k) + this.p1.x * k, along(0, a.y + mid, this.p1.y + mid) - mid, along(1, a.z, this.p1.z));
    const w = part(this.t, this.grab - 0.35, this.grab) * (this.close ? 1 : 1 - part(this.t, this.end - 0.2, this.end));
    /* it lies too far away for his arms: he bends over to it */ r.bow(clamp((a.z - this.far) / 0.6, 0, 0.6) * part(this.t, 0, this.grab) * (1 - k));
    this.feet.step(r, this.t < this.end - 0.25, dt);
    for (let i = 0; i < 2; i++) hold(r, i, n, half, mid, w, this.load.yaw * k);
  }
  after(r: Rig, root: THREE.Object3D, dy: number, dz: number) {
    const o = this.o;
    if (!this.taken) root.worldToLocal(o.position.copy(this.p0));
    else if (this.close) o.position.copy(this.now);
    else {
      r.hold(o, dy, dz);
      o.position.lerpVectors(this.now, _a.copy(o.position), part(this.t, this.end - 0.2, this.end));
    }
    root.getWorldQuaternion(_q).invert().multiply(this.q0);
    o.quaternion.copy(_q).slerp(_q1.setFromAxisAngle(UP, this.turn + (this.close ? this.load.yaw : 0)), this.held);
  }
}
/** his elbows hang beside him, left and right */ const HANGS = [new THREE.Vector3(0.4, -0.9, -0.2), new THREE.Vector3(-0.4, -0.9, -0.2)];
/** A palm against the side of a thing, a little under it. */
function hold(r: Rig, i: number, p: THREE.Vector3, half: number, mid: number, w: number, yaw = 0) {
  const o = r.palms[i],
    s = i ? -1 : 1;
  o.p.set(s * half, mid, -0.02).applyAxisAngle(UP, yaw).add(p);
  o.f.set(-s * 0.25, -0.35, 1).normalize().applyAxisAngle(UP, yaw);
  o.n.set(-s, 0.25, 0.1).normalize().applyAxisAngle(UP, yaw);
  o.elbow = HANGS[i];
  o.dir = 1;
  o.grip = 0.2;
  o.w = w;
}
/** What he carries before his chest: it leans against him and goes with him, and both hands stay on it. */
class Load {
  half: number;
  mid: number;
  private deep: number;
  yaw = 0;
  private calm = 0;
  constructor(size: THREE.Vector3, across: boolean) {
    this.half = clamp((across ? size.z : size.x) / 2, 0.1, 0.32);
    this.mid = Math.min(0.06, size.y * 0.25); /* low on its sides */
    this.deep = clamp(size.z / 2, 0.05, 0.3);
  }
  /** its place, from where his chest was a picture ago */
  before(r: Rig, out: THREE.Vector3, dt: number) {
    const s = r.tall * r.bs,
      c = r.local('Spine1', out);
    if (!this.calm) this.calm = c.y;
    this.calm += (c.y - this.calm) * (1 - Math.exp(-1.2 * dt));
    r.local('L_UpperArm', _c).sub(r.local('R_UpperArm', _d));
    this.yaw = clamp(Math.atan2(-_c.z, _c.x) * 0.8, -0.5, 0.5);
    const y = 1.02 * s + c.y - this.calm,
      far = 0.15 * s + this.deep;
    return out.set(c.x + Math.sin(this.yaw) * far, y, c.z + Math.cos(this.yaw) * far);
  }
}
/** He sets a thing down: his body goes down as it does, as recorded, his hands stay with it until it lies still, and he stands up again. */
export class Release {
  private t = 0;
  private c = 0;
  private from = 1;
  private rest = 0;
  private rises = false;
  private last = V();
  private feet = new Stand();
  constructor(
    private o: THREE.Object3D,
    private load: Load,
    private close: boolean,
  ) {}
  /** `goes`: he wants to walk on */
  before(r: Rig, root: THREE.Object3D, dt: number, goes: boolean) {
    this.t += dt;
    root.updateMatrixWorld();
    this.o.getWorldPosition(_a);
    const still = this.t > dt && _a.distanceTo(this.last) < 0.06 * dt;
    this.last.copy(_a);
    this.rest = still ? this.rest + dt : 0;
    root.worldToLocal(_a);
    if (this.t <= dt) {
      if (_a.distanceTo(r.local('L_Hand', _b).add(r.local('R_Hand', _c)).multiplyScalar(0.5)) > 0.45) return false; /* it is somewhere else at once */
      this.feet.begin(r, r.tall * r.bs);
      void r.play('lay', { speed: 0, fade: 0.25, hold: true });
    }
    const low = clamp((1 - _a.y) / 0.9),
      far = Math.hypot(_a.x, _a.y - 1.25 + 0.55 * low, _a.z);
    if (!this.rises) {
      const to = when(DOWN_WITH, (_a.y + this.load.mid) / (r.tall * r.bs), 0, 0, LOW_DOWN);
      this.c += clamp(to - this.c, 0, 2.4 * dt);
      r.seek('lay', this.c);
      if (far > 1.25 || !this.o.parent || _a.z < 0.1 || this.rest > 0.08 || this.t > 1.5 || (goes && this.t > 0.5)) {
        this.rises = true;
        const hip = row(DOWN_WITH, this.c, 2);
        if (hip < 0.81) void r.play('lay', { from: when(DOWN_WITH, hip, 2, LOW_DOWN, 20), speed: BRISK, fade: 0.2, fadeOut: 0.3 });
        else r.let('lay', 0.3);
      }
    } else this.from = Math.max(0, this.from - dt / 0.3);
    if (this.rises && goes) r.let('lay', 0.25);
    const down = r.playing('lay'),
      w = ease(this.from) * (this.close ? 1 : ease(this.t / 0.16));
    this.feet.step(r, down, dt);
    this.load.yaw *= Math.exp(-6 * dt);
    for (let i = 0; i < 2; i++) hold(r, i, _a, this.load.half, this.load.mid, w, this.load.yaw);
    return this.from > 0 || down || r.footW[0] > 0;
  }
}
/** What a door tells about the leaf in front of somebody: where a hand belongs, the way it is pushed and how far it stands open. */
export interface Leaf {
  hx: number;
  hy: number;
  hz: number;
  nx: number;
  nz: number;
  /** along the leaf, to its hinge */ lx: number;
  lz: number;
  k: number;
}
/** Walking into a house: the hand on the side of the leaf goes to its edge, pushes it and lets go when the way is free. On the way out it pulls the leaf by its edge. */
export class Push {
  private w = 0;
  private side = 0;
  private lean = 0;
  private pull = false;
  private g = V();
  pose(r: Rig, root: THREE.Object3D, d: Leaf | null, vx: number, vz: number, dt: number) {
    let on = false;
    const p = this.g,
      v = Math.hypot(vx, vz);
    /* a runner has less time: the arm shoots out */ if (d) {
      root.updateMatrixWorld();
      root.worldToLocal(_a.set(d.hx, d.hy, d.hz));
      const far = Math.hypot(_a.x, _a.z);
      const go = vx * d.nx + vz * d.nz;
      if (this.w <= 0) this.pull = go < 0;
      on = d.k < 0.985 && _a.z > (this.pull ? 0 : 0.1) && far < (this.pull ? 1.1 + 0.2 * v : 1 + 0.1 * v) && Math.abs(_a.x) < 0.6 && (this.pull ? -go : go) > (this.w > 0 ? -0.1 : 0.3);
      if (on && this.w <= 0) {
        _b.set(d.lx, 0, d.lz).applyQuaternion(_q.copy(root.quaternion).invert());
        this.side = (this.pull ? _b.x : _a.x) > 0 ? 0 : 1;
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
      _a.addScaledVector(n, this.pull ? 0.035 : -0.035);
      p.lerp(_a, 1 - Math.exp(-(22 + 6 * v) * dt));
      o.n.copy(n);
      o.f.set(-s * 0.15, 0.9, 0.35).normalize();
      if (this.pull) {
        /* flat on the inner side, then round the edge as soon as there is a gap */ const k = ease(clamp((d!.k - 0.03) / 0.2));
        o.f.set(0, 0.9 - 0.4 * k, 0).addScaledVector(n, -0.2 - 0.7 * k).normalize();
        o.n.multiplyScalar(k - 1).addScaledVector(_c.set(d!.lx, 0, d!.lz).applyQuaternion(_q), k).normalize();
      }
    } else p.lerp(r.palm(this.side, _c), 1 - Math.exp(-4 * dt));
    o.p.copy(p);
    o.dir = 1;
    o.grip = this.pull ? 0.45 : 0.08;
    o.w = ease(this.w);
    /* he leans in as far as his arm is too short */ this.lean = clamp(this.lean + (on ? (o.miss - 0.02) * 14 : -this.lean * 6) * dt, 0, 0.34);
    r.bow((0.1 + this.lean) * o.w);
  }
}

/** What a two-wheeler tells its rider, vehicle space. */
interface Bike {
  look?: string;
  cabin?(): unknown;
  /** how far beside it he stands */ wide?: number;
  foot?: number;
  steer?: number;
  handAt?(i: number, out: THREE.Vector3): THREE.Vector3 | null;
  footAt?(i: number, out: THREE.Vector3): THREE.Vector3 | null;
  barTurn?(d: THREE.Vector3): THREE.Vector3;
}
/** What he takes hold of and sits on: loads, doors, cars, saddles, a man from behind, the ground under him. It knows the hero; the words others call stay on him. */
export class Reach {
  constructor(private h: Hero) {}
  /** 0..1 down over his feet, because he crouches and stands still */ bow = 0;
  bowT = 0;
  private sitT = 0;
  rests = false;
  lift: Lift | null = null;
  letGo: Release | null = null;
  private bulk = new Load(new THREE.Vector3(0.4, 0.3, 0.3), false);
  /** before his chest, both hands on it */ close = false;
  load: THREE.Object3D | null = null;
  /** A long load lies across both forearms. */ across = false;
  /** He is down and what he carried lies beside him: it is still his, and he takes it up again when he stands. */ private spilt = -1;
  private under = 0;
  /** it rolls so far to the side that has room, off his legs */ private aside = new THREE.Vector3();
  /** His feet are his own again, his hands too if they hold nothing, and he straightens up. */
  free(r: Rig, hands = true) {
    if (hands)
      for (const o of r.palms) {
        o.w = 0;
        o.elbow = undefined;
      }
    Stand.off(r);
    for (const k of LOADS) r.let(k, 0.25);
  }
  /** in his arms, not beside him */ get arms() {
    return !!this.load && this.spilt < 0;
  }
  /** Each picture, before his body is posed. */
  bear(r: Rig, dt: number) {
    r.laden += ((this.close ? 1 : 0) - r.laden) * (1 - Math.exp(-9 * dt));
    if (!this.close || !this.arms || this.lift) return;
    const o = this.load!;
    this.bulk.before(r, o.position, dt);
    o.quaternion.setFromAxisAngle(UP, this.bulk.yaw);
    for (let i = 0; i < 2; i++) hold(r, i, o.position, this.bulk.half, this.bulk.mid, 1, this.bulk.yaw);
  }
  /** Each frame: `down` he falls or lies, `up` he stands and has his hands free. */
  keep(down: boolean, up: boolean, dt: number) {
    const o = this.load;
    if (!o) return;
    if (this.spilt < 0) {
      if (!down || o.parent !== this.h.root) return;
      if (this.h.rig) this.free(this.h.rig);
      this.lift = null;
      this.spilt = 0;
      this.h.g.scene.attach(o);
      _box.setFromObject(o);
      this.under = _box.isEmpty() ? 0 : o.position.y - _box.min.y;
      this.aside.set(Math.cos(this.h.yaw), 0, -Math.sin(this.h.yaw));
      const room = (k: number) => this.h.g.physics.raycast(o.position, _v.copy(this.aside).multiplyScalar(k), 1.2, SOLID)?.dist ?? 1.2;
      this.aside.multiplyScalar(room(1) < room(-1) ? -1 : 1).multiplyScalar(Math.min(0.65, Math.max(0, Math.max(room(1), room(-1)) - 0.35)));
    }
    _v.copy(this.aside).multiplyScalar(1 - Math.exp(-7 * dt));
    this.aside.sub(_v);
    o.position.add(_v);
    this.spilt += 9.8 * dt;
    o.position.y = Math.max(Math.min(o.position.y, this.h.p.y + this.under), o.position.y - this.spilt * dt);
    if (!up) return;
    this.load = null;
    this.carry(o);
  }
  carry(o: THREE.Object3D | null) {
    this.spilt = -1;
    if (this.load && !o) {
      if (this.load.parent === this.h.root) this.h.g.scene.attach(this.load);
      if (this.h.state === 'foot' && !this.lift && !this.h.riding) this.letGo = new Release(this.load, this.bulk, this.close);
      else if (this.h.rig) this.free(this.h.rig);
    }
    this.load = o;
    if (this.h.rig && (this.lift || (o && this.letGo))) this.free(this.h.rig);
    this.lift = null;
    if (o) {
      this.letGo = null;
      let near = false;
      if (o.parent && this.h.state === 'foot' && !this.h.riding) {
        o.getWorldPosition(_w).sub(this.h.p);
        near = Math.hypot(_w.x, _w.z) < 2 && _w.y > -0.5 && _w.y < 1.5;
      }
      o.updateWorldMatrix(true, false);
      const lies = o.matrixWorld.clone();
      o.removeFromParent();
      o.position.set(0, 1.05, 0.4);
      o.rotation.set(0, 0, 0);
      o.updateMatrixWorld(true);
      _box.setFromObject(o).getSize(_v);
      this.across = _v.z > _v.x * 1.3;
      this.bulk = new Load(_v, this.across);
      this.close = !this.across && _v.y > 0.02;
      if (near) {
        lies.decompose(o.position, o.quaternion, _d);
        this.lift = new Lift(o, this.bulk, this.across ? Math.PI / 2 : 0, this.close);
      } else if (this.across) o.rotation.y = Math.PI / 2;
      this.h.root.add(o);
      this.h.endAttack();
      this.h.crouching = false;
    }
  }
  boardOn: Vehicle | null = null;
  /** Starts to get in by the door on this side (1 left), or out of it to a place in the world. Called just before he changes; false: this one has no cabin. */
  climb(on: Vehicle, side: 1 | -1, to: THREE.Vector3 | null = null, turn = 0) {
    const c = (on as unknown as { cabin?(): Cabin | null }).cabin?.(),
      r = this.h.rig;
    if (!c || !r || !Board.way(c, !!to, r)) return false;
    on.root.updateWorldMatrix(true, false);
    this.unboard();
    this.slide = null;
    this.h.board = new Board(c, !!to, r, this.h.root, side, to ? on.root.worldToLocal(_v.copy(to)) : _v.set(0, 0, 0), turn);
    this.h.board.held = to ? 0 : this.grip;
    this.grip = 0;
    this.boardOn = on;
    return true;
  }
  unboard() {
    const r = this.h.rig;
    if (!this.h.board) return;
    const left = !this.h.board.done;
    this.h.board = this.boardOn = null;
    if (!r) return;
    r.still = false;
    r.footK = 0;
    if (!left) return;
    r.footW[0] = r.footW[1] = r.palms[0].w = r.palms[1].w = 0;
    r.bend = r.elbows = 0;
    if (this.h.riding) void r.play('drive', { fade: 0.1, loop: true });
  }
  /** One picture further on the way: the car carries him, and his last step is his own. */
  aboardStep(B: Board, dt: number, r: Rig) {
    if (this.h.state === 'dead' || this.h.down > 0 || (!B.out && !this.h.riding) || (B.out && this.h.riding)) return this.unboard();
    if (B.step(dt, r)) {
      B.place(this.h.root, r);
      r.still = true;
      if (!B.out || B.t < B.dur * 0.5) this.wheel(this.boardOn!, r, 0);
    } else if (r.still) {
      r.still = false;
      if (B.out) {
        this.h.trail.copy(this.seenP).sub(this.h.root.position);
        this.h.root.position.copy(this.seenP);
      }
    } else if (B.out && this.h.wish.m > 0.2) B.leave();
  }
  /** Down on one knee beside something, both hands free, and up again. Resolves when he is there. */ knee = false;
  kneeDone: (() => void) | null = null;
  kneel(on: boolean) {
    this.kneeDone?.();
    this.kneeDone = null;
    this.knee = on;
    if (on) {
      this.h.endAttack();
      this.h.crouching = false;
    }
    const w = this.h.rig?.kneel ?? 0;
    return (on ? w >= 1 : w <= 0) ? Promise.resolve() : new Promise<void>((r) => (this.kneeDone = r));
  }
  get kneeling() {
    return this.knee || (this.h.rig?.kneel ?? 0) > 0;
  }
  /** Takes somebody from behind without a sound and lets him down on his back: hold.ts. True once he lies there; false at once when it can't be done from here. */ grab: {
    h: Hold;
    q: Person;
    done: (ok: boolean) => void;
    told: boolean;
  } | null = null;
  takeDown(q: Person): Promise<boolean> {
    const r = this.h.rig,
      g = this.h.g,
      P = q.position,
      a = q.yaw,
      w = g.world;
    if (
      !r ||
      !q.rig ||
      this.grab ||
      this.h.board ||
      this.h.aboard ||
      this.h.state !== 'foot' ||
      this.h.busy ||
      !this.h.ground ||
      q.floored ||
      this.h.p.distanceTo(P) > 2.2
    )
      return Promise.resolve(false);
    // he goes down backwards and needs the room for it
    const bx = -Math.sin(a),
      bz = -Math.cos(a),
      low = _v.set(P.x, P.y + 0.6, P.z);
    if (g.physics.raycast(low, _w.set(bx, 0, bz), 1.9, SOLID) || Math.abs(w.floorAt(P.x + bx * 1.5, P.z + bz * 1.5, P.y + 0.5) - P.y) > 0.35)
      return Promise.resolve(false);
    this.h.endAttack();
    this.h.crouching = false;
    this.h.s = this.h.mx = this.h.mz = 0;
    this.h.busy = true;
    const h = new Hold({ root: this.h.root, rig: r }, { root: q.root, rig: q.rig }, (x, z) => w.floorAt(x, z, P.y + 0.5));
    q.seize(h);
    this.h.aboard = { p: this.h.p.clone(), yaw: this.h.yaw, off: () => this.letDown() };
    return new Promise((done) => (this.grab = { h, q, done, told: false }));
  }
  letDown() {
    const G = this.grab;
    if (!G) return;
    this.grab = null;
    this.h.aboard = null;
    this.h.busy = false;
    G.h.end();
    if (!G.told) {
      G.done(G.q.down);
      G.q.unhand();
    }
  }
  grabStep(dt: number, r: Rig) {
    const G = this.grab!,
      o = this.h.aboard;
    if (this.h.state !== 'foot' || !o || this.h.rig !== r) return this.letDown();
    this.h.safe = Math.max(this.h.safe, 0.3);
    r.loose = false;
    G.h.man(dt);
    o.p.copy(this.h.root.position);
    o.p.y += 0.02;
    o.yaw = this.h.root.rotation.y;
    if (!G.told && G.q.down) {
      G.told = true;
      G.done(true);
    }
    if (G.h.done) this.letDown();
  }
  /** His hands on the wheel: vehicles/cabin.ts */ private wheel(v: Vehicle, r: Rig, dt: number) {
    const q = v as unknown as { model?: { wheel?: unknown }; hold(r: Rig, root: THREE.Object3D, dt: number): void };
    if (!q.model?.wheel) return false;
    this.h.root.updateMatrixWorld();
    q.hold(r, this.h.root, dt);
    return true;
  }
  slide: {
    t: number;
    dur: number;
    p: THREE.Vector3;
    q: THREE.Quaternion;
    on: Vehicle;
    out: boolean;
    low: boolean;
    /** where feet and hands were, in the vehicle's space */ was: THREE.Vector3[] | null;
  } | null = null;
  seenP = new THREE.Vector3();
  seenQ = new THREE.Quaternion();
  grip = 0;
  gripOn: Cabin | null = null;
  gripI = 0;
  /** From where he is now into the seat, or out of it, in this many seconds. Called just before he changes. */
  glide(on: Vehicle, dur: number, low: boolean) {
    const r = this.h.rig,
      was = !low && r ? (['L_Foot', 'R_Foot', 'L_Hand', 'R_Hand'] as const).map((k) => on.root.worldToLocal(r.bone(k, new THREE.Vector3()))) : null;
    this.slide = {
      t: 0,
      dur,
      on,
      low,
      was,
      out: this.h.vehicle === on,
      p: on.root.worldToLocal(this.seenP.clone()),
      q: on.root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(this.seenQ),
    };
  }
  /** Under a roof the head goes down before the body goes in, and comes up after it is out. */
  blend(s: NonNullable<Reach['slide']>, dt: number) {
    s.t += dt / s.dur;
    if (s.t >= 1) {
      this.slide = null;
      if (s.was && s.out && this.h.rig) {
        const r = this.h.rig;
        r.footW[0] = r.footW[1] = r.palms[0].w = r.palms[1].w = 0;
      }
      return;
    }
    const t = s.t,
      over = ease(s.low ? (s.out ? Math.min(1, t / 0.8) : Math.max(0, (t - 0.15) / 0.85)) : t),
      up = ease(s.low ? (s.out ? Math.max(0, (t - 0.3) / 0.7) : Math.min(1, t / 0.7)) : t);
    const o = this.h.root;
    s.on.root.localToWorld(_v.copy(s.p));
    s.on.root.getWorldQuaternion(_q).multiply(s.q);
    o.position.set(_v.x + (o.position.x - _v.x) * over, _v.y + (o.position.y - _v.y) * up, _v.z + (o.position.z - _v.z) * over);
    o.quaternion.copy(_q.slerp(o.quaternion, over));
    o.updateMatrixWorld();
    if (s.was && this.h.rig) this.astraddle(s, this.h.rig);
    else if (!s.out && this.h.rig)
      for (const w of [this.h.rig.handW, this.h.rig.footW]) {
        w[0] *= over;
        w[1] *= over;
      }
  }

  /** On or off a two-wheeler: one foot stays on the ground beside it, the other leg swings over the back of the saddle, the hands stay with the bars. */
  private astraddle(s: NonNullable<Reach['slide']>, r: Rig) {
    const B = s.on as unknown as Bike,
      t = Math.min(1, s.t),
      c = s.was!,
      side = s.out ? (this.h.root.position.x === 0 ? 1 : Math.sign(s.on.root.worldToLocal(_w.copy(this.h.position)).x) || 1) : Math.sign(s.p.x) || 1;
    const near = side > 0 ? 0 : 1;
    for (let i = 0; i < 2; i++) {
      const u =
          i === near
            ? ease(Math.max(0, Math.min(1, s.out ? t / 0.35 : (t - 0.6) / 0.4)))
            : ease(Math.max(0, Math.min(1, s.out ? (t - 0.12) / 0.8 : (t - 0.08) / 0.72))),
        a = _v.copy(c[i]),
        b = _d;
      if (s.out) {
        b.set(side * (B.wide ?? 0.62) + (i ? -0.1 : 0.1), 0.1, c[i].z * 0.3 - 0.2);
        s.on.root.localToWorld(b);
        b.y = this.h.position.y + 0.1;
        s.on.root.worldToLocal(b);
      } else if (!B.footAt?.(i, b)) continue;
      if (!s.out && i === near)
        a.y += (0.1 - a.y) * ease(Math.min(1, t / 0.16)); /* he may have been in the middle of a step: this foot comes down and carries him */
      const o = r.footT[i],
        arch = Math.sin(Math.PI * u);
      o.lerpVectors(a, b, u);
      if (i !== near) {
        r.bow(0.62 * arch);
        /* chest down over the tank while the leg goes round */ o.y += Math.max(0, 1.02 - (a.y + b.y) / 2) * arch;
        o.z -= (B.look === 'cargo' ? 0.05 : 0.62) * arch; /* a box stands behind that saddle: the knee goes over it */
      } else o.y += 0.07 * arch;
      s.on.root.localToWorld(o);
      this.h.root.worldToLocal(o);
      r.footW[i] = s.out ? 1 - ease(Math.max(0, (t - 0.8) / 0.2)) : 1;
      const p = r.palms[i],
        g = ease(Math.min(1, t / 0.45));
      if (s.out) {
        if (B.handAt?.(i, _d)) {
          s.on.root.localToWorld(_d);
          this.h.root.worldToLocal(p.p.copy(_d));
          p.w = i === near ? 1 - ease(Math.min(1, t / 0.75)) : 1 - g;
        } else p.w = 0;
      } else p.w *= g;
    }
  }
  /** the hand on a door */ atDoor = new Push();
  /** Out of the slide: on at a run when he is asked to, else he stays low. */
  getOn(up = this.h.g.input.down('ShiftLeft') && this.h.wish.m > 0.4) {
    up &&= this.h.over.headroom();
    this.h.crouching = !up;
    this.h.skid.end(this.h.rig, up);
  }
  /** C held while he stands still: he sits down on the ground, and gets up for whatever comes next. */
  sitDown(dt: number, free: boolean, m: number) {
    const I = this.h.g.input;
    if (this.rests) {
      if (this.h.state !== 'foot' || this.h.sitting !== 'sit_ground') this.rests = false;
      else if (this.h.stun <= 0 && (Math.hypot(I.move.x, I.move.y) > 0.3 || I.pressed('KeyC') || I.pressed('Space') || I.mouse.rightHit || I.mouse.leftHit)) {
        this.rests = this.h.crouching = false;
        void this.h.play(null);
      }
      return;
    }
    const still =
      free &&
      this.h.crouching &&
      I.down('KeyC') &&
      m < 0.05 &&
      this.h.real < 0.3 &&
      this.h.ground &&
      !this.h.busy &&
      !this.load &&
      !I.mouse.right &&
      I.use !== 'hands';
    this.sitT = still ? this.sitT + dt : 0;
    if (this.sitT < 0.55) return;
    this.sitT = 0;
    void this.h.play('sit_ground', { loop: true });
    this.h.rig!.sits = (['_b', '_c', '_d', '_d'] as const)[Math.floor(Math.random() * 4)];
    this.rests = true;
  }
  seat: THREE.Object3D | null = null;
  /** the car leans his body, vehicles/cabin.ts */ sways = false;
  /** Puts the hips on the seat and the hands on the wheel. */
  sit(v: Vehicle, dt: number) {
    const r = this.h.rig,
      o = this.seat ?? v.root;
    o.getWorldPosition(this.h.root.position);
    v.root.getWorldQuaternion(this.h.root.quaternion);
    if (!r) return;
    const hip = r.local('Pelvis', _v);
    const low = v.kind === 'motorbike' || v.kind === 'zarang' || v.kind === 'truck' ? 0 : Math.max(0, r.local('Head', _d).y - hip.y - 0.5);
    /* tall people slide down so the head clears the roof */ const y = (hip.y > 0.05 ? hip.y : 0.5) + low,
      B = v as unknown as Bike;
    if (v.kind === 'motorbike') {
      /* a foot on the ground: the hips slide off to that side */ const f = B.foot ?? 0;
      this.h.root.position.add(_d.set(0.05 * f, -0.035 * f, 0).applyQuaternion(this.h.root.quaternion));
    }
    this.h.root.position.sub(_w.set(hip.x, y - 0.1 + (this.seat ? 0 : -0.55), hip.z).applyQuaternion(this.h.root.quaternion));
    this.h.root.updateMatrixWorld();
    const w = (v as unknown as { model?: { wheel?: { pos: THREE.Vector3; axis: THREE.Vector3 } | null } }).model?.wheel,
      bike = v.kind === 'motorbike' || v.kind === 'zarang';
    this.sways = !!w && !bike;
    if (this.sways)
      (v as unknown as { hold(r: Rig, root: THREE.Object3D, dt: number): void }).hold(r, this.h.root, dt); /* hands on the wheel: vehicles/cabin.ts */
    else {
      r.handW[0] = r.handW[1] = 0;
      if (bike) this.astride(v, B, r, dt);
    }
    const c = bike ? null : (B.cabin?.() as Cabin | null);
    if (c && !this.h.board) this.tread(c, r);
  }
  /** where his feet belong in this car, in its space */ soles: THREE.Vector3[] | null = null;
  /** They stand on its floor, whatever the car stands on. */
  private tread(c: Cabin, r: Rig) {
    if (!this.soles) Board.sitting(r, c, _v, (this.soles = [new THREE.Vector3(), new THREE.Vector3()]));
    for (let i = 0; i < 2; i++) {
      this.h.root.worldToLocal(c.root.localToWorld(r.footT[i].copy(this.soles[i])));
      r.footW[i] = 1;
    }
  }
  /** Hands round the grips, feet on the pedals or pegs. */
  reach = 0;
  private astride(v: Vehicle, B: Bike, r: Rig, dt: number) {
    const push = B.look === 'bicycle';
    const far = Math.max(r.palms[0].miss, r.palms[1].miss);
    this.reach = Math.max(0, Math.min(0.35, this.reach + (far > 0.02 ? Math.min(2.5, far * 25) : -0.3) * dt));
    /* full lock: he leans after the grip */ r.elbows = push ? 0.75 : 0.9;
    r.twist = (B.steer ?? 0) * (push ? 0.7 : 0.4);
    r.bend = (push ? 0.3 : 0.12) + this.reach;
    for (let i = 0; i < 2; i++) {
      const o = r.palms[i],
        x = i ? -1 : 1;
      if (B.handAt?.(i, _d)) {
        v.root.localToWorld(_d);
        this.h.root.worldToLocal(o.p.copy(_d));
        if (push) {
          o.f.set(x * 0.3, -0.5, 0.8);
          o.n.set(-x * 0.55, -0.8, -0.3);
        } else {
          o.f.set(x * 0.12, -0.3, 0.94);
          o.n.set(0, -0.95, -0.3);
        }
        B.barTurn?.(o.f);
        B.barTurn?.(o.n);
        o.f.normalize();
        o.w = o.dir = o.grip = 1;
      } else o.w = 0;
      if (B.footAt?.(i, _d)) {
        v.root.localToWorld(_d);
        this.h.root.worldToLocal(r.footT[i].copy(_d));
        r.footW[i] = 1;
      } else if (!B.cabin?.()) r.footW[i] = 0;
    }
  }
  private lap = 0;
  /** Crouched and still he goes down on one knee behind his wall, as the soldiers do; to aim or to go on he comes up. */
  stoop(dt: number, r: Rig, down: boolean) {
    const on =
        down &&
        !this.h.fours &&
        this.h.ground &&
        !this.h.over.vault &&
        (this.h.real < 0.3 || this.bowT > 0) &&
        this.h.wish.m < 0.05 &&
        this.h.stun <= 0 &&
        this.h.ready &&
        !this.h.mount,
      was = this.bowT;
    if (!on && !was) return;
    this.bowT = clamp(was + (on ? dt / 0.42 : -dt / (this.h.wish.m > 0.05 ? 0.2 : 0.3)));
    this.bow = ease(this.bowT);
    r.hunker = this.bow;
    /* his knees need room ahead */ const p = this.h.p,
      far = (a: number) => this.h.g.physics.raycast(_v.set(p.x, p.y + 0.42, p.z), _d.set(Math.sin(this.h.yaw + a), 0, Math.cos(this.h.yaw + a)), 0.6, SOLID)?.dist ?? 0.6;
    r.ahead = Math.min(far(-0.4), far(0), far(0.4));
    const idle = on && !this.h.arms?.now && !this.load && this.grip < 0.03 && !this.h.posing;
    this.lap = clamp(this.lap + (idle ? dt : -dt) / 0.35);
    r.propped = ease(this.lap);
    if (on && was < 0.75 && this.bowT >= 0.75) this.h.over.touch('kneel', 0.3);
  }
}
