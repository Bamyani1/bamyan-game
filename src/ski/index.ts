/** On skis: while he has them on, the hero moves by this (player.ts). glide.ts is the ride, stance.ts his body, gear.ts skis and poles, powder.ts the snow he throws up. game/life/slope.ts lends them. */
import * as THREE from 'three';
import { G as GROUP, RAPIER, SOLID, groups } from '../core/physics';
import type { Bodies } from '../combat/bodies';
import type { Hero } from '../actors/player';
import type { Rig } from '../actors/rig';
import { HH, R } from '../actors/over';
import { gear, type Gear } from './gear';
import { Glide, wrap, type Want } from './glide';
import { Powder } from './powder';
import { Stance } from './stance';

const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  c = V(),
  m = new THREE.Matrix4(),
  STILL = { x: 0, y: 0, z: 0, w: 1 },
  THINGS = SOLID | GROUP.PROP | GROUP.VEHICLE | GROUP.NPC | GROUP.FACE,
  /** m/s: into something solid this fast he falls */ SPILL = 5;
const clamp = (x: number, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x),
  smooth = (x: number) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };

export class Ski {
  on = false;
  readonly glide: Glide;
  private stance = new Stance();
  private powder: Powder;
  private gear: Gear | null = null;
  private want: Want = { turn: 0, go: false, brake: false, hop: false };
  private hop = 0;
  /** the slope and his heading one step ago: pictures are between two steps */ private n0 = new THREE.Vector3(0, 1, 0);
  private yaw0 = 0;
  /** he lay in the snow: now he stands up across the slope */ private lay = false;
  private rest = 0;
  private restYaw = 0;
  private idle = 9;
  private wide = 0;
  private back = 0;
  /** fastest so far, m/s; how often he fell */ top = 0;
  falls = 0;
  /** behind the finish: he stops by himself, unless W is held */ halt = false;
  private bodies: Bodies | null = null;
  private bag = new RAPIER.Capsule(0.4, 0.26);
  constructor(private h: Hero) {
    this.powder = new Powder(h.g);
    this.glide = new Glide({ y: (x, z) => h.g.world.heightAt(x, z), snow: (x, z) => this.snow(x, z) });
  }
  /** How much snow lies there, 0..1: the same reckoning as the ground's shader. */
  private snow(x: number, z: number) {
    const S = this.h.g.sky;
    return clamp((Math.max(S.lie, 0.96 * smooth((this.h.g.world.heightAt(x, z) - S.look.line) / 420)) - 0.22) / 0.33);
  }
  /** off the snow for longer than a bump */ get flies() {
    return this.on && this.glide.air > 0.1;
  }
  /** The view stands this much farther back, metres. */ get far() {
    return this.back;
  }
  /** he lies, or gets up */ private get lies() {
    const h = this.h;
    return !!h.limp || h.down > 0 || h.state === 'dead' || !!h.rig?.playing('getup');
  }
  /** Skis on, poles in hand, at a place. */
  start(x: number, z: number, yaw: number) {
    const h = this.h;
    h.teleport(x, z, yaw, h.g.world.heightAt(x, z));
    this.off();
    this.on = true;
    this.lay = this.halt = false;
    this.rest = this.hop = this.top = this.falls = 0;
    this.idle = 9;
    h.crouching = false;
    h.carry(null);
    this.glide.put(x, z, yaw);
    this.n0.copy(this.glide.n);
    this.yaw0 = yaw;
    this.stance.start();
    const o = (this.gear = gear());
    for (const k of [...o.skis, ...o.poles]) h.root.add(k);
    h.g.engine.adopt(h.root);
    if (h.rig) this.stance.shod(h.rig, true);
    h.camera.pitch = this.pitch();
    void import('../combat/bodies').then((q) => (this.bodies = q.bodies(h.g)).warm());
  }
  off() {
    if (!this.on) return;
    const h = this.h;
    this.on = false;
    this.gear?.drop();
    this.gear = null;
    if (h.rig) {
      this.stance.end(h.rig);
      this.stance.shod(h.rig, false);
    }
    this.powder.quiet();
    h.camera.frame.fov = this.wide = this.back = 0;
    h.root.rotation.set(0, h.yaw, 0);
    h.s = h.real = h.mx = h.mz = 0;
    h.vy = -1;
  }
  /** Space jumps, A and D turn, W crouches, S brakes. Whatever takes the controls away brakes for him. */
  keys(dt: number, free: boolean) {
    const I = this.h.g.input,
      w = this.want;
    w.turn = free ? clamp(-I.move.x, -1, 1) : 0;
    w.go = free && I.move.y > 0.4;
    w.brake = !free || I.move.y < -0.4 || (this.halt && !w.go);
    this.hop = free && I.pressed('Space') ? 0.16 : this.hop - dt;
  }
  /** One step of the body; true while he is on skis. */
  fixed(dt: number) {
    if (!this.on) return false;
    const h = this.h,
      G = this.glide;
    if (this.lay) {
      this.lay = false;
      G.put(h.p.x, h.p.z, h.yaw);
      const { x, z } = G.n,
        down = Math.atan2(x, z);
      this.restYaw = Math.hypot(x, z) < 0.06 ? h.yaw : down + (wrap(h.yaw - down) < 0 ? -1.5 : 1.5);
      this.rest = 0.7;
      this.stance.start();
    }
    this.n0.copy(G.n);
    this.yaw0 = G.heading;
    const w = this.want;
    w.hop = this.hop > 0 && !G.air;
    if (w.hop) this.hop = 0;
    if (this.rest > 0) {
      this.rest -= dt;
      G.v.set(0, 0, 0);
      G.yaw = wrap(G.yaw + wrap(this.restYaw - G.yaw) * (1 - Math.exp(-7 * dt)));
      Object.assign(w, { turn: 0, go: false, brake: false, hop: false });
    }
    if (h.down > 0) G.v.multiplyScalar(Math.exp(-3 * dt));
    this.walls(dt);
    h.g.world.end?.hold(h.g, G.p.x, G.p.z, G.v, 7);
    a.copy(G.p);
    G.step(dt, w);
    this.top = Math.max(this.top, G.speed);
    h.p.copy(G.p);
    h.velocity.subVectors(G.p, a).divideScalar(dt);
    h.mx = h.velocity.x;
    h.mz = h.velocity.z;
    h.s = h.real = Math.hypot(h.mx, h.mz);
    h.yaw = G.heading;
    h.ground = true;
    h.vy = h.over.air = h.over.fallV = h.slope = 0;
    h.body.setNextKinematicTranslation({ x: h.p.x, y: h.p.y + HH + R, z: h.p.z });
    if (G.fell && !this.lies) this.spill(G.hit || 5);
    return true;
  }
  /** What stands in his way from his shins to his shoulders. The ground itself is no wall. */
  private walls(dt: number) {
    const h = this.h,
      { p, v } = this.glide,
      l = v.length();
    if (l < 0.3) return;
    const hit = h.g.physics.world.castShape(
      { x: p.x, y: p.y + 1.05, z: p.z },
      STILL,
      { x: v.x / l, y: v.y / l, z: v.z / l },
      this.bag,
      0.02,
      l * dt + 0.12,
      true,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      groups(GROUP.PLAYER, THINGS),
      h.col,
      undefined,
      (o) => o.shapeType() !== RAPIER.ShapeType.HeightField,
    );
    if (!hit) return;
    b.set(hit.normal1.x, 0, hit.normal1.z);
    if (b.lengthSq() < 0.09) b.set(-v.x, 0, -v.z);
    b.normalize();
    if (b.dot(v) > 0) b.negate();
    const into = this.glide.bump(b.x, b.z);
    if (into > 1.5) h.g.audio.play('body_fall', { pos: h.position, vol: clamp(into / 9) });
    if (into > SPILL && !this.lies) this.spill(into);
  }
  /** Down in the snow, and up again by himself. It hurts, but it never kills. */
  private spill(v: number) {
    const h = this.h,
      G = this.glide,
      way = b.copy(G.v).normalize().clone();
    this.falls++;
    this.lay = true;
    h.velocity.copy(G.v).multiplyScalar(0.75);
    this.powder.burst(G.p, G.v, 1, 34);
    h.damage(Math.min(h.health - 12, clamp((v - 4) * 1.5, 2, 18)));
    const down = () => h.knock(c.copy(h.p).sub(way), 1);
    if (this.bodies) this.bodies.by({ dir: way, power: 0.6 }, down);
    else down();
  }
  /** The view looks down the hill he goes down. */
  private pitch() {
    const G = this.glide,
      w = G.way,
      up = -(Math.sin(w) * G.n.x + Math.cos(w) * G.n.z) / Math.max(0.3, G.n.y);
    return clamp(-0.13 + Math.atan(up) * 0.72, -0.75, 0.15);
  }
  /** The view comes round behind him when the hand leaves the mouse, and goes back and widens with his speed. */
  look(dt: number) {
    if (!this.on || !dt) return;
    const C = this.h.camera,
      G = this.glide,
      e = (k: number) => 1 - Math.exp(-k * dt),
      fast = smooth((G.speed - 5) / 20);
    this.wide += (9 * fast - this.wide) * e(2.5);
    this.back += (0.7 + 1.5 * fast - this.back) * e(2);
    C.frame.fov = this.wide;
    this.idle = C.held ? 0 : this.idle + dt;
    if (this.idle < 0.9 || this.lies || C.mode !== 'follow' || (G.speed < 0.8 && !this.want.turn)) return;
    const k = smooth((this.idle - 0.9) / 0.8);
    C.lead(G.way, 3.2 * k, dt);
    C.pitch += (this.pitch() - C.pitch) * e(1.8 * k);
  }
  /** Where the body stands: upright on the slope, his skis on the snow. */
  place(root: THREE.Object3D) {
    if (!this.on || this.lies) return;
    const G = this.glide,
      k = this.h.g.physics.alpha,
      n = a.copy(this.n0).lerp(G.n, k).normalize(),
      yaw = this.yaw0 + wrap(G.heading - this.yaw0) * k,
      f = b.set(Math.sin(yaw), 0, Math.cos(yaw));
    f.addScaledVector(n, -f.dot(n)).normalize();
    root.quaternion.setFromRotationMatrix(m.makeBasis(c.crossVectors(n, f), n, f));
    root.position.copy(this.h.position).addScaledVector(f, -this.stance.ahead);
  }
  /** Before the bones are placed, and after. */
  pose(r: Rig, dt: number) {
    if (!this.on) return;
    if (this.lies) this.stance.end(r);
    else this.stance.pose(r, this.glide, dt);
  }
  posed(r: Rig, dt: number) {
    if (!this.on || !this.gear) return;
    const lies = this.lies;
    this.stance.wear(r, this.gear, lies);
    if (lies) this.powder.quiet();
    else this.powder.step(dt, this.glide, this.stance, this.h.root);
  }
}
