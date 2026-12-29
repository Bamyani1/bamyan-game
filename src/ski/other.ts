/** Somebody else on skis: the same ride (glide.ts) and the same body (stance.ts) as the hero's, steered by a mind of his own. */
import * as THREE from 'three';
import type { Person } from '../actors/person';
import type { Rig } from '../actors/rig';
import type { Game } from '../core/types';
import { gear, type Gear } from './gear';
import { Glide, wrap, type Want } from './glide';
import type { Lift } from './lift';
import { Powder } from './powder';
import { Stance } from './stance';

const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  c = V(),
  m = new THREE.Matrix4(),
  e = new THREE.Euler(0, 0, 0, 'YXZ'),
  STEP = 1 / 60;
const clamp = (x: number, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
export interface Look {
  board: [number, number, number];
  boot: number;
  pole: number;
}
/** Where a run goes: `s` metres from its top, `x` to the left of whoever comes down. */
export interface Way {
  len: number;
  at(s: number, x: number): { x: number; z: number; yaw: number };
  /** the nearest place on it; `from`: about there */ near(x: number, z: number, from: number): { s: number; x: number };
}
/** How somebody comes down. */
export interface Style {
  /** m/s he likes at most */ pace: number;
  /** metres he swings to both sides, and how long one swing is */ sway: number;
  long: number;
  /** metres beside the middle */ lane: number;
}

export class Skier {
  readonly glide: Glide;
  readonly want: Want = { turn: 0, go: false, brake: false, hop: false };
  /** where he is on the run */ s = 0;
  x = 0;
  style: Style;
  /** he waits where he is */ waits = true;
  private stance = new Stance();
  private powder: Powder;
  private gear: Gear;
  private rope: { lift: Lift; s: number; v: number; gap: THREE.Vector2 } | null = null;
  private left = 0;
  private side = 1;
  private worn: Person['worn'];
  constructor(
    private g: Game,
    readonly who: Person,
    readonly way: Way,
    style: Style,
    look: Look,
  ) {
    this.style = style;
    this.glide = new Glide({ y: (x, z) => g.world.heightAt(x, z), snow: () => 1 });
    this.powder = new Powder(g, false);
    const o = (this.gear = gear(look));
    for (const k of [...o.skis, ...o.poles]) who.root.add(k);
    g.engine.adopt(who.root);
    who.root.rotation.order = 'YXZ';
    this.stance.start();
    if (who.rig) this.stance.shod(who.rig, true);
    who.aboard = (p) => this.place(p);
    who.act = (r, dt) => {
      r.stance = r.speed = r.ikOn = r.legYaw = r.fight = 0;
      r.heading = null;
      r.loose = true;
      this.stance.pose(r, this.glide, dt, !!this.rope);
    };
    this.worn = who.worn;
    who.worn = (r) => {
      this.worn?.(r);
      this.after(r);
    };
  }
  put(x: number, z: number, yaw: number) {
    this.let();
    this.glide.put(x, z, yaw);
    this.stance.start();
    const q = this.way.near(x, z, -1);
    this.s = q.s;
    this.x = q.x;
    Object.assign(this.want, { turn: 0, go: false, brake: false, hop: false });
  }
  /** His feet are on the snow, the body stands a little behind them, square to the slope. */
  private place(p: THREE.Vector3) {
    const G = this.glide,
      yaw = G.heading,
      f = b.set(Math.sin(yaw), 0, Math.cos(yaw));
    f.addScaledVector(G.n, -f.dot(G.n)).normalize();
    e.setFromRotationMatrix(m.makeBasis(c.crossVectors(G.n, f), G.n, f), 'YXZ');
    this.who.root.rotation.x = e.x;
    this.who.root.rotation.z = e.z;
    p.copy(G.p).addScaledVector(f, -this.stance.ahead);
    return e.y;
  }
  private now = 0;
  private after(r: Rig) {
    const t = this.g.time,
      dt = Math.min(0.1, t - this.now),
      root = this.who.root;
    this.now = t;
    this.stance.wear(r, this.gear, false);
    if (this.rope) this.rope.lift.hold(this, this.rope.s, root.localToWorld(r.palm(1, a)));
    if (root.position.distanceToSquared(this.g.camera.position) < 2500) this.powder.step(dt, this.glide, this.stance, root);
    else this.powder.quiet();
  }
  grab(lift: Lift, s: number) {
    const w = lift.way(s);
    lift.spot(s, 0, a, true);
    this.glide.put(a.x + Math.cos(w) * 0.37, a.z - Math.sin(w) * 0.37, w);
    this.rope = { lift, s, v: lift.v, gap: new THREE.Vector2() };
  }
  let() {
    this.rope?.lift.hold(this, 0, null);
    this.rope = null;
  }
  /** metres up the rope */ get up() {
    return this.rope && this.rope.s;
  }
  /** `others`: whom he goes round. */
  tick(dt: number, others: { p: THREE.Vector3; v: THREE.Vector3 }[]) {
    this.left = Math.min(0.1, this.left + dt);
    for (; this.left >= STEP; this.left -= STEP) {
      const o = this.rope,
        G = this.glide;
      if (o) {
        o.v += clamp(o.lift.v - o.v, -6 * STEP, 3.4 * STEP);
        o.s += o.v * STEP;
        const w = o.lift.way(o.s);
        o.lift.spot(Math.max(0, o.s - 0.5), 0, a, true);
        G.haul(STEP, a.x + Math.cos(w) * 0.37, a.z - Math.sin(w) * 0.37, w, o.v);
        continue;
      }
      if (!this.waits) this.steer(others);
      else Object.assign(this.want, { turn: 0, go: false, brake: G.speed > 0.3 });
      G.step(STEP, this.want);
      if (G.fell) G.fell = '';
    }
  }
  /** Looks some way down the run, swings from side to side, and slows down where he is faster than he likes. */
  private steer(others: { p: THREE.Vector3; v: THREE.Vector3 }[]) {
    const G = this.glide,
      { style: S, want: w, way } = this,
      q = way.near(G.p.x, G.p.z, this.s),
      v = G.speed;
    this.s = q.s;
    this.x = q.x;
    let x = S.lane + S.sway * Math.sin((q.s / S.long) * Math.PI * 2);
    for (const o of others) {
      const dx = o.p.x - G.p.x,
        dz = o.p.z - G.p.z,
        s = Math.sin(G.way),
        k = Math.cos(G.way),
        ahead = dx * s + dz * k,
        left = dx * k - dz * s;
      if (ahead > -1 && ahead < 5 + v * 0.7 && Math.abs(left) < 2 && o.v.length() < v + 1) {
        if (Math.abs(left) > 0.3) this.side = left > 0 ? -1 : 1;
        x = this.x + this.side * 3;
      }
    }
    const to = way.at(Math.min(way.len, q.s + 7 + v * 0.75), clamp(x, -8.5, 8.5)),
      d = wrap(Math.atan2(to.x - G.p.x, to.z - G.p.z) - G.way);
    w.turn = clamp(d * 3.2, -1, 1);
    w.go = v < S.pace && Math.abs(d) < 0.5;
    w.brake = v > S.pace + 2.5 || (Math.abs(d) > 0.9 && v > 6);
  }
  off() {
    const p = this.who;
    this.let();
    this.powder.quiet();
    this.gear.drop();
    if (p.rig) {
      this.stance.end(p.rig);
      this.stance.shod(p.rig, false);
      p.rig.loose = false;
    }
    p.root.rotation.set(0, p.yaw, 0);
    p.aboard = p.act = null;
    p.worn = this.worn;
  }
}
