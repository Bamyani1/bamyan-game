// Hands on things, and the way onto and off what carries him: loads, doors, cars, saddles. The feet and hands go to real places and the body follows.
import * as THREE from 'three';
import { SOLID } from '../core/physics';
import { next } from '../core/next';
import type { Vehicle } from '../core/types';
import { Board, type Cabin } from './board';
import { Hold } from './hold';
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
  UP = new THREE.Vector3(0, 1, 0),
  /** metres a man on his right knee needs, from ahead round by his left */ ROOM = [0.58, 0.5, 0.42, 0.44, 0.52, 0.48, 0.44, 0.48];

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
    r.bow(0.7 * c);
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
    r.bow(0.55 * w * low);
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
  /** 0..1 down on one knee, because he crouches and stands still */ bow = 0;
  bowT = 0;
  private sitT = 0;
  rests = false;
  lift: Lift | null = null;
  letGo: Release | null = null;
  private girth = 0.2;
  load: THREE.Object3D | null = null;
  /** A long load lies across both forearms. */ across = false;
  /** He is down and what he carried lies beside him: it is still his, and he takes it up again when he stands. */ private spilt = -1;
  private under = 0;
  /** it rolls so far to the side that has room, off his legs */ private aside = new THREE.Vector3();
  /** in his arms, not beside him */ get arms() {
    return !!this.load && this.spilt < 0;
  }
  /** Each frame: `down` he falls or lies, `up` he stands and has his hands free. */
  keep(down: boolean, up: boolean, dt: number) {
    const o = this.load;
    if (!o) return;
    if (this.spilt < 0) {
      if (!down || o.parent !== this.h.root) return;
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
      if (this.h.state === 'foot' && !this.lift && !this.h.riding) this.letGo = new Release(this.load, this.girth);
    }
    this.load = o;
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
      this.girth = Math.max(0.1, Math.min(0.32, (this.across ? _v.z : _v.x) / 2));
      if (near) {
        const size = _v.clone();
        lies.decompose(o.position, o.quaternion, _d);
        this.lift = new Lift(o, size, this.across ? Math.PI / 2 : 0);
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
    return this.knee || (!this.bow && (this.h.rig?.kneel ?? 0) > 0);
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
    if (w && !bike)
      (v as unknown as { hold(r: Rig, root: THREE.Object3D, dt: number): void }).hold(r, this.h.root, dt); /* hands on the wheel: vehicles/cabin.ts */
    else {
      r.handW[0] = r.handW[1] = 0;
      if (bike) this.astride(v, B, r, dt);
    }
    /* his feet stay on the floor of the car, where he has put them */ if (!bike && !this.h.board && B.cabin?.())
      for (let i = 0; i < 2; i++) if (r.footW[i] > 0.5) r.footW[i] = 1;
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
        next.on &&
        down &&
        this.h.ground &&
        !this.h.over.vault &&
        (this.h.real < 0.3 || this.bowT > 0) /* he may move off a wall meanwhile */ &&
        this.h.wish.m < 0.05 &&
        this.h.stun <= 0 &&
        this.h.ready &&
        !this.h.mount,
      was = this.bowT;
    if (!on && !was) return;
    this.bowT = clamp(was + (on ? dt / 0.42 : -dt / (this.h.wish.m > 0.05 ? 0.2 : 0.3)));
    this.bow = ease(this.bowT);
    r.kneel = this.bow;
    const idle = on && !this.h.arms?.now && !this.load && this.grip < 0.03 && !this.h.posing;
    this.lap = clamp(this.lap + (idle ? dt : -dt) / 0.35);
    r.propped = ease(this.lap);
    if (on && was < 0.75 && this.bowT >= 0.75) this.h.over.touch('kneel', 0.3);
  }
  /** On one knee he needs more room than on his feet: he moves off a wall until knee, elbow and toes are clear of it. `v` is the way of this step. */
  room(v: THREE.Vector3, dt: number) {
    if (this.bowT <= 0 || this.h.wish.m > 0.05 || !this.h.ground) return;
    let x = 0,
      z = 0;
    for (let i = 0; i < 8; i++) {
      const a = this.h.yaw + (i * Math.PI) / 4,
        need = ROOM[i];
      _d.set(Math.sin(a), 0, Math.cos(a));
      let far = need;
      for (const y of [0.35, 0.85])
        far = Math.min(far, this.h.g.physics.raycast(_v.set(this.h.p.x, this.h.p.y + y, this.h.p.z), _d, need, SOLID)?.dist ?? need);
      x -= _d.x * (need - far);
      z -= _d.z * (need - far);
    }
    const l = Math.hypot(x, z);
    if (l < 0.01) return;
    const go = Math.min(l * 0.5, 0.6 * dt) / l;
    v.x += x * go;
    v.z += z * go;
  }
}
