import * as THREE from 'three';
import type { Vehicle } from '../core/types';
import { Board, type Cabin } from './board';
import type { Person } from './person';

/** What this has to know of a car: vehicles/car.ts. */
interface Car extends Vehicle {
  model: { hw: number; hl: number };
  sway: { x: number; z: number };
  cabin?(k: number): Cabin | null;
  way?(k: number): number | null;
}
const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  q = new THREE.Quaternion();

/** Somebody who rides along: round the car to his door, in by it, the journey, and out again. The body goes the way of board.ts, as the player's does. Seats: 0 at the wheel, 1 beside him, 2 behind him, 3 behind the one beside him. */
export class Ride {
  private static all = new Set<Ride>();
  private door: number;
  stage: 'walk' | 'door' | 'in' | 'sit' | 'open' | 'out' = 'walk';
  /** true once he sits, false when the car left without him */ readonly sits: Promise<boolean>;
  private told!: (ok: boolean) => void;
  private left: (() => void)[] = [];
  private t = 0;
  /** the car went off without him */ private behind = false;
  private again = 0;
  private fast = false;
  private c: Cabin;
  private side: 1 | -1;
  private B: Board | null = null;
  private hip = V();
  private feet = [V(), V()];
  private goal = V().setX(1e9);
  private rush = 0;
  private leave = false;
  private trail = V();
  private spot = V();
  private turn = 0;
  private constructor(
    readonly p: Person,
    readonly car: Car,
    c: Cabin,
    readonly seat: number,
    private run: boolean,
  ) {
    this.door = car.way!(seat)!;
    this.side = this.door % 2 ? -1 : 1;
    this.sits = new Promise((ok) => (this.told = ok));
    Ride.all.add(this);
    this.c = {
      ...c,
      move: (s, open) => {
        if (open || !this.taken) c.move(s, open);
      },
    };
  }
  /** Somebody else is in this door. */ private get taken() {
    for (const o of Ride.all) if (o !== this && o.car === this.car && o.door === this.door && o.stage !== 'walk' && o.stage !== 'sit') return true;
    return false;
  }
  /** The others are getting in already: he trots round the car. */ private get hurry() {
    if (this.car.driver === 'player') return true;
    for (const o of Ride.all) if (o !== this && o.car === this.car && o.stage !== 'walk') return true;
    return false;
  }
  /** Null: this one has no such seat, or his body is not there yet. */
  static to(p: Person, v: Vehicle, seat: number, run = false) {
    const c = (v as Car).cabin?.(seat);
    return c && p.rig ? new Ride(p, v as Car, c, seat, run) : null;
  }
  /** The car has his body. */ get inside() {
    return this.stage !== 'walk' && this.stage !== 'door';
  }
  /** Beside the door, clear of it when it swings open: to the left and to the front of the middle of the car. */
  private get beside(): [number, number] {
    const { c } = this;
    return [this.side * (c.stand ?? this.car.model.hw + 0.5), c.door ? Math.min(c.door[0] - 0.12, c.seat[2] - 0.2) : (c.gap ?? c.seat[2])];
  }
  private world(l: number, f: number, out: THREE.Vector3) {
    const { position: P, yaw } = this.car,
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    return out.set(P.x + c * l + s * f, P.y, P.z - s * l + c * f);
  }
  /** Round the corners of the car, the shorter way. */
  private way(l: number, f: number): [number, number, boolean] {
    const { hw, hl } = this.car.model,
      [tl, tf] = this.beside,
      W = hw + 0.1,
      H = hl + 0.1,
      clear = (x0: number, z0: number, x1: number, z1: number) => {
        let u = 0,
          v = 1;
        for (const [p, d, m] of [
          [x0, x1 - x0, W],
          [z0, z1 - z0, H],
        ]) {
          if (Math.abs(d) < 1e-6) {
            if (Math.abs(p) > m) return true;
            continue;
          }
          const i = (-m - p) / d,
            j = (m - p) / d;
          u = Math.max(u, Math.min(i, j));
          v = Math.min(v, Math.max(i, j));
        }
        return u >= v;
      };
    if (clear(l, f, tl, tf) || (Math.abs(f) < H && l * this.side < W && l * this.side > 0.25 - hw) /* jumped into it: straight out by his door */)
      return [tl, tf, true];
    let best = 1e9,
      x = tl,
      z = tf;
    for (const e of [1, -1]) {
      const X = hw + 0.65,
        Z = e * (hl + 0.65),
        near: [number, number] = [this.side * X, Z],
        far: [number, number] = [-this.side * X, Z],
        direct = clear(l, f, near[0], near[1]),
        g = direct ? near : far,
        d = Math.hypot(g[0] - l, g[1] - f) + (direct ? 0 : 2 * X) + Math.hypot(near[0] - tl, near[1] - tf);
      if (d < best) {
        best = d;
        x = g[0];
        z = g[1];
      }
    }
    return [x, z, false];
  }
  /** At once into the seat, as a scene begins. */ jump() {
    const r = this.p.rig!;
    Board.sitting(r, this.c, this.hip, this.feet);
    void r.play(this.c.clip ?? 'drive', { loop: true, fade: 0.01 });
    r.update(0.02);
    this.stage = 'sit';
    this.hold();
    this.told(true);
    return this;
  }
  /** Out again, as soon as the car stands. */
  out(): Promise<void> {
    if (!this.inside) {
      this.end(false);
      return Promise.resolve();
    }
    this.leave = true;
    return new Promise((ok) => this.left.push(ok));
  }
  private board(out: boolean) {
    const { p, c } = this,
      r = p.rig!,
      root = p.root;
    if (!out) {
      Board.sitting(r, c, this.hip, this.feet);
      this.B = new Board(c, false, r, root, this.side, a.set(0, 0, 0), 0);
      return;
    }
    root.updateWorldMatrix(true, false);
    root.matrixWorld.decompose(a, q, b);
    p.scene.add(root);
    root.position.copy(a);
    root.quaternion.copy(q);
    root.scale.copy(b);
    root.updateMatrixWorld(true);
    this.B = new Board(c, true, r, root, this.side, c.root.worldToLocal(b.copy(this.spot)), (this.turn = this.side * 0.8));
  }
  /** One picture further. True: his body is ours now, he must not walk or stand by himself. */
  step(dt: number): boolean {
    const { p, car, c } = this,
      r = p.rig!;
    this.t += dt;
    if (!car.root.parent || (car.dead && !this.inside)) {
      this.end(false);
      return false;
    }
    if (this.stage === 'walk') {
      const P = car.position,
        x = p.position.x - P.x,
        z = p.position.z - P.z,
        s = Math.sin(car.yaw),
        k = Math.cos(car.yaw),
        far = Math.hypot(x, z),
        rests = Math.abs(car.speed) < 1;
      this.again -= dt;
      if (far > 60 || p.down) {
        this.end(false);
        return false;
      }
      if (p.floored) return false;
      /* it drives off without him: he gets off the road and comes again once it stands */ if (
        !rests &&
        (this.behind || (far > 5 && Math.abs(car.speed) > 2))
      ) {
        this.behind = true;
        if (!p.walking && this.again <= 0) {
          this.again = 1;
          const w = p.roadside(car);
          if (w) void p.walkTo(w[0], w[1], { run: true });
        }
        return false;
      }
      if (this.behind) {
        this.behind = false;
        this.t = 0;
        this.goal.setX(1e9);
      }
      const l = x * k - z * s,
        f = x * s + z * k,
        [bl, tf, last] = this.way(l, f),
        queue = last && this.taken,
        tl = queue ? bl + this.side * 0.9 : bl /* one at a time */,
        d = Math.hypot(tl - l, tf - f);
      if (last && !queue && d < (Math.abs(l) < this.car.model.hw - 0.1 ? 4 : 1.5)) p.through = 0.2;
      /* the car itself is in his way there */ this.world(tl, tf, a);
      /* a push or a passing car made him leave off: on with him */ const lost = !p.walking && this.again <= 0 && d > (last ? 0.28 : 0.6);
      const fast = far > 5 ? this.run || this.hurry : !last && this.hurry;
      if (lost || fast !== this.fast || Math.hypot(a.x - this.goal.x, a.z - this.goal.z) > 0.35) {
        this.again = 0.4;
        this.fast = fast;
        this.goal.copy(a);
        void p.walkTo(a.x, a.z, { run: fast, stop: last ? 0.16 : 0.45 });
      }
      if (this.t > 25 && !last) {
        this.world(...this.beside, a);
        p.position.set(a.x, p.position.y, a.z); /* something stands in the way: nobody waits for ever */
      }
      if (queue || !(last && rests && (d < 0.28 || (this.t > 25 && d < 2)))) return false;
      this.stage = 'door';
      this.t = 0;
      c.move(this.side, true);
      a.set(...c.seat);
      p.faceTo(c.root.localToWorld(a).clone());
      return false;
    }
    if (this.stage === 'door') {
      if (Math.abs(car.speed) > 2) {
        this.stage = 'walk';
        c.move(this.side, false);
        p.faceTo(null);
        return false;
      }
      if (this.t < 0.28) return false;
      p.faceTo(null);
      this.t = 0;
      this.stage = 'in';
      this.board(false);
    }
    const yaw = car.yaw;
    if (this.stage === 'in' || this.stage === 'out') {
      const B = this.B!,
        on = B.step(dt, r);
      if (on) {
        B.place(p.root, r);
        r.still = true;
        this.trail.copy(p.root.position).sub(this.spot);
      } else {
        r.still = false;
        if (B.out) {
          p.root.position.copy(this.spot).add(this.trail.multiplyScalar(Math.exp(-7 * dt)));
          p.root.rotation.set(0, yaw + this.turn, 0);
        } else this.hold();
      }
      r.heading = r.steps && r.stepping ? (B.out && !on ? yaw + this.turn : yaw) : null;
      B.pose(p.root, r, false);
      if (B.done) {
        if (B.out) {
          this.end(true);
          return true;
        }
        this.B = null;
        this.stage = 'sit';
        this.told(true);
      }
    } else {
      this.hold();
      r.heading = null;
      r.roll = car.sway.x * -0.8;
      r.bend = car.sway.z * 0.8;
      if (this.leave && !p.down) this.ready(dt);
    }
    p.root.getWorldPosition(p.position);
    p.yaw = this.stage === 'out' && this.B && this.B.t >= this.B.dur ? yaw + this.turn : yaw;
    return true;
  }
  /** In the seat, soles on the floor. */
  private hold() {
    const { p, car } = this,
      r = p.rig!,
      k = p.root.scale;
    if (p.root.parent !== car.root) {
      car.root.add(p.root);
      p.root.rotation.set(0, 0, 0);
    }
    r.local('Pelvis', a);
    p.root.position.copy(this.hip).sub(a.multiply(k));
    for (let i = 0; i < 2; i++) {
      r.footT[i].copy(this.feet[i]).sub(p.root.position).divide(k);
      r.footW[i] = 1;
    }
  }
  /** The door opens once the car stands; with a wall in front of it he goes out by the other one. */
  private ready(dt: number) {
    const { p, car, c } = this;
    if (this.stage === 'open') {
      if ((this.rush += dt) > 0.28) {
        this.t = 0;
        this.stage = 'out';
        this.leave = false;
        this.board(true);
      }
      return;
    }
    if (Math.abs(car.speed) > 1.2 || this.taken) return;
    const [l, f] = this.beside,
      free = p.vehicles.stand;
    let at = free(car, l, f);
    if (!at && c.door) {
      at = free(car, -l, f);
      if (at) {
        this.side = this.side > 0 ? -1 : 1;
      }
    }
    if (at) this.spot.copy(at);
    else {
      this.world(l, f, this.spot);
      this.spot.y = p.floorAt(this.spot);
    }
    this.rush = 0;
    this.stage = 'open';
    c.move(this.side, true);
  }
  /** His own man again, where he stands. */
  end(ok: boolean) {
    const { p } = this,
      r = p.rig;
    Ride.all.delete(this);
    if (p.ride === this) p.ride = null;
    if (this.inside && r) {
      p.root.getWorldPosition(a);
      if (p.root.parent !== p.scene) {
        p.root.getWorldScale(b);
        p.scene.add(p.root);
        p.root.scale.copy(b);
      }
      p.root.rotation.set(0, p.yaw, 0);
      p.root.position.copy(a);
      p.stands(a, this.stage === 'out' ? this.car.yaw + this.turn : p.yaw);
      r.still = false;
      r.footW[0] = r.footW[1] = r.palms[0].w = r.palms[1].w = r.palms[0].dir = r.palms[1].dir = 0;
      r.bend = r.pitch = r.roll = r.elbows = 0;
    }
    if (this.stage === 'walk' || this.stage === 'door') {
      p.faceTo(null);
      if (this.stage === 'door') this.c.move(this.side, false);
    }
    this.told(ok && this.stage !== 'walk');
    for (const f of this.left) f();
  }
}
