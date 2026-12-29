/** Somebody else on skis: the same ride (glide.ts) and the same body (stance.ts) as the hero's. mind.ts steers him. */
import * as THREE from 'three';
import type { Person } from '../actors/person';
import type { Rig } from '../actors/rig';
import type { Game } from '../core/types';
import { gear, type Gear } from './gear';
import { Glide, wrap, type Want } from './glide';
import type { Lift } from './lift';
import { Mind, type Body, type Style, type Way } from './mind';
import { Powder } from './powder';
import { Stance } from './stance';

const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  c = V(),
  m = new THREE.Matrix4(),
  e = new THREE.Euler(0, 0, 0, 'YXZ'),
  STEP = 1 / 60,
  /** metres: from here on nobody sees what his skis do to the snow */ FAR = 60;
const clamp = (x: number, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
export type Look = Parameters<typeof gear>[0];
/** wait: he stands, or stops; down: down the run; lift: to the foot of the rope, and up on it */
export type Doing = 'wait' | 'down' | 'lift';

export class Skier {
  readonly glide: Glide;
  readonly mind: Mind;
  readonly want: Want = { turn: 0, go: false, brake: false, hop: false };
  does: Doing = 'wait';
  /** he stands and turns there */ face: number | null = null;
  private stance = new Stance();
  private powder: Powder;
  private gear: Gear;
  private rope: { lift: Lift; s: number; v: number; gap: THREE.Vector2 } | null = null;
  private left = 0;
  private shod = false;
  private now = 0;
  private worn: Person['worn'];
  constructor(
    private g: Game,
    readonly who: Person,
    way: Way,
    style: Style,
    look: Look,
  ) {
    this.mind = new Mind(way, style);
    this.glide = new Glide({ y: (x, z) => g.world.heightAt(x, z), snow: () => 1 });
    this.powder = new Powder(g, false);
    const o = (this.gear = gear(look));
    for (const k of [...o.skis, ...o.poles]) who.root.add(k);
    g.engine.adopt(who.root);
    who.root.rotation.order = 'YXZ';
    this.stance.start();
    who.aboard = (p) => this.place(p);
    who.act = (r, dt) => {
      if (!this.shod) this.stance.shod(r, (this.shod = true));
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
    this.mind.find(this.glide, -1);
    this.powder.quiet();
    this.face = null;
    this.left = 0;
    Object.assign(this.want, { turn: 0, go: false, brake: false, hop: false });
  }
  /** His feet are on the snow, the body stands a little behind them, square to the slope. */
  private place(p: THREE.Vector3) {
    const G = this.glide,
      yaw = G.heading + G.rate * this.left,
      f = b.set(Math.sin(yaw), 0, Math.cos(yaw));
    f.addScaledVector(G.n, -f.dot(G.n)).normalize();
    e.setFromRotationMatrix(m.makeBasis(c.crossVectors(G.n, f), G.n, f), 'YXZ');
    this.who.root.rotation.x = e.x;
    this.who.root.rotation.z = e.z;
    p.copy(G.p).addScaledVector(G.v, this.left).addScaledVector(f, -this.stance.ahead);
    return e.y;
  }
  private after(r: Rig) {
    const t = this.g.time,
      dt = Math.min(0.1, t - this.now),
      root = this.who.root;
    this.now = t;
    this.stance.wear(r, this.gear, false);
    if (this.rope) this.rope.lift.hold(this, this.rope.s, root.localToWorld(r.palm(1, a)));
    if (this.g.camera.position.distanceToSquared(this.glide.p) < FAR * FAR) this.powder.step(dt, this.glide, this.stance, root);
    else this.powder.quiet();
  }
  /** Takes the rope where he is, or `s` metres from its foot. */
  grab(lift: Lift, s?: number) {
    const G = this.glide,
      at = s ?? lift.near(G.p.x, G.p.z).s,
      p = this.beside(lift, at);
    if (s !== undefined) this.put(p.x, p.z, lift.way(s));
    this.rope = { lift, s: at, v: s === undefined ? 0 : lift.v, gap: new THREE.Vector2(G.p.x - p.x, G.p.z - p.z) };
    this.does = 'lift';
  }
  private beside(lift: Lift, s: number) {
    const w = lift.way(s);
    lift.spot(Math.max(0, s - 0.5), 0, a, true);
    a.x += Math.cos(w) * 0.37;
    a.z -= Math.sin(w) * 0.37;
    return a;
  }
  let() {
    this.rope?.lift.hold(this, 0, null);
    this.rope = null;
  }
  /** metres up the rope, null when he does not hold it */ get up() {
    return this.rope && this.rope.s;
  }
  tick(dt: number, others: Body[], to: { x: number; z: number } | null) {
    this.left = Math.min(0.3, this.left + dt);
    for (; this.left >= STEP; this.left -= STEP) {
      const o = this.rope,
        G = this.glide,
        w = this.want;
      if (o) {
        o.v += clamp(o.lift.v - o.v, -6 * STEP, 3.4 * STEP);
        o.s += o.v * STEP;
        o.gap.multiplyScalar(Math.exp(-3.5 * STEP));
        const p = this.beside(o.lift, o.s);
        G.haul(STEP, p.x + o.gap.x, p.z + o.gap.y, o.lift.way(o.s), o.v);
        continue;
      }
      if (this.does === 'down') this.mind.down(STEP, G, w, others);
      else if (to) {
        this.mind.head(G, w, to.x, to.z);
        w.brake = G.speed > 4.5;
      } else {
        const d = this.face === null ? 0 : wrap(this.face - G.yaw);
        w.turn = G.speed < 0.6 && Math.abs(d) > 0.04 ? clamp(d * 2.5, -1, 1) : 0;
        w.go = false;
        w.brake = !w.turn;
      }
      G.step(STEP, w);
      /* he never falls */ G.fell = '';
    }
  }
  off() {
    const p = this.who;
    this.let();
    this.powder.quiet();
    this.gear.drop();
    p.aboard = p.act = null;
    p.worn = this.worn;
  }
}
