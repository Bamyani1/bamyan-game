import { holy } from '../../city/holy';
import * as THREE from 'three';
import type { Camera } from '../../actors/camera';
import { G, SOLID } from '../../core/physics';
import type { Fighter } from '../../combat/types';
import type { Game, V3, Vehicle } from '../../core/types';
import { Gunner, box } from './gunner';
import { V, wrap } from './noise';
/** What one of the two guns can do. */
export interface MountGun {
  id: 'm2' | 'mk19';
  /** seconds between two shots */ gap: number;
  /** rounds with it */ full: number;
  /** share of the heat one shot brings; at 1 it must cool */ heat: number;
  /** metres a second, for what flies in an arc */ speed?: number;
  damage: number;
  range: number;
  /** half angle in radians: cold, and more when hot */ wide: number;
  loose: number;
  sound: string;
  kick: number;
}
export const GUNS: MountGun[] = [
  { id: 'm2', gap: 0.11, full: 600, heat: 0.011, damage: 60, range: 420, wide: 0.0012, loose: 0.006, sound: 'gun_heavy', kick: 1 },
  { id: 'mk19', gap: 0.42, full: 48, heat: 0.05, speed: 78, damage: 120, range: 300, wide: 0.0012, loose: 0.01, sound: 'gun_shotgun', kick: 2.2 },
];
export type Struck = 'down' | 'hurt' | null;
/** Whoever knows bullets does the rest: what they meet, the light, the marks, the sound where they strike. */
export interface Shots {
  bullet(from: V3, dir: V3, gun: MountGun, by: Vehicle, who?: Fighter): Struck;
  /** a grenade: it flies, then bursts */ lob(from: V3, vel: V3, gun: MountGun, by: Vehicle, who?: Fighter): void;
  /** the light at a barrel */ flash(at: V3, dir: V3, gun: MountGun, who?: Fighter): void;
  /** Soft help for a thumb on a stick: turns the view a little to a foe near the middle. */ help?(cam: Camera, from: V3, dt: number, by: Vehicle): void;
}
/** Where it stands on the car: the middle of the roof rails. */
const AT = new THREE.Vector3(0, 1.65, -0.22),
  LOW = -0.24,
  HIGH = 0.5,
  TURN = 4.2,
  /** how fast a friend turns it */ MATE = 2.3,
  /** what one of his bullets does, against the player's */ LESS = 0.6,
  /** seconds the driver keeps it after his last touch */ KEEP = 1.6,
  FALL = 9.8,
  SEEN = 130;
const _a = V(),
  _b = V(),
  _c = V(),
  _q = new THREE.Quaternion();
/** The two guns on the roll cage of the buggy. A motor turns them to where the driver looks, and keeps them there while the car jumps. */
export class Turret {
  root = new THREE.Group();
  private head!: THREE.Object3D;
  private cradle!: THREE.Object3D;
  private barrel!: THREE.Object3D;
  private tips: THREE.Object3D[] = [];
  sel = 0;
  ammo = GUNS.map((q) => q.full);
  heat = 0;
  /** too hot: it rests until it has cooled down */ hot = false;
  private next = 0;
  private quiet = 9;
  private back = 0;
  private wy = 0;
  private wp = 0;
  private far = 60;
  private on = false;
  /** the point the driver looks at, and the one the barrel looks at */ aim = V();
  points = V();
  /** the barrel is where he looks */ ready = false;
  /** the cage or the bonnet is in the way */ blocked = false;
  hitT = 9;
  downed = false;
  shots = 0;
  hits = 0;
  /** where it was found: there is more ammunition */ home = V();
  /** a friend beside the driver */ readonly mate: Gunner;
  private kept = 0;
  private box = box();
  private off = 0;
  constructor(
    private g: Game,
    public car: Vehicle,
    body: THREE.Object3D,
    private with_: Shots,
  ) {
    const part = (n: string) => body.getObjectByName(n)!;
    this.head = part('head');
    this.cradle = part('cradle');
    this.barrel = part('barrel');
    this.tips = [part('tip_m2'), part('tip_mk19')];
    this.root.name = 'turret';
    this.root.position.copy(AT);
    this.root.add(body);
    this.box.position.sub(AT);
    this.root.add(this.box);
    this.mate = new Gunner(g, this);
    body.traverse((o) => {
      o.castShadow = o.receiveShadow = true;
    });
    car.root.add(this.root);
    g.engine.adopt(this.root);
    this.wy = car.yaw;
    this.home.copy(car.position);
  }
  get gun() {
    return GUNS[this.sel];
  }
  /** where the barrel turns */ eye(out: V3) {
    return this.pivot(out);
  }
  /** the way it looks */ get yaw() {
    return this.wy;
  }
  /** It lies this close to where it should, in radians. */ close(k: number) {
    return !this.blocked && this.off < k;
  }
  private get cam() {
    return this.g.player.camera as unknown as Camera;
  }
  fill() {
    this.ammo = GUNS.map((q) => q.full);
  }
  /** Half empty, or worse. */ get low() {
    return this.ammo.some((n, i) => n < GUNS[i].full / 2);
  }
  swap(to = 1 - this.sel) {
    if (to === this.sel) return;
    this.sel = to;
    this.next = Math.max(this.next, 0.3);
    this.g.audio.play('switch', { pos: this.car.position });
  }
  hit(s: Struck) {
    if (!s) return;
    this.hits++;
    this.hitT = 0;
    this.downed = s === 'down';
  }
  /** `mine`: the player drives this car and nothing else has the keys. */
  update(dt: number, mine: boolean) {
    const g = this.g,
      car = this.car,
      cam = this.cam;
    if (this.root.parent !== car.root) car.root.add(this.root);
    this.root.visible = car.position.distanceToSquared(g.camera.position) < SEEN * SEEN;
    this.hitT += dt;
    this.quiet += dt;
    this.next = Math.max(this.next - dt, -0.05);
    if (this.quiet > 0.35) this.heat = Math.max(0, this.heat - dt * (this.hot ? 0.3 : 0.2));
    if (this.hot && this.heat < 0.3) this.hot = false;
    this.back *= Math.exp(-22 * dt);
    const M = this.mate,
      /* on holy ground nobody works the guns */ still = holy(g, car.position);
    M.watch(dt);
    if (mine !== this.on) {
      this.on = mine;
      cam.mount = mine ? 1 : 0;
      if (!mine) cam.scope = 0;
      else void g.audio.prepare?.('guns');
    }
    if (!mine) {
      this.kept = 0;
      if (M.man && !car.dead && !still) this.manned(dt);
      else {
        M.on = false;
        if (this.root.visible) this.rest(dt);
      }
      return;
    }
    const I = g.input,
      m = I.mouse,
      free = cam.mode === 'follow' && !car.dead && !still,
      zoom = free && m.right,
      trigger = free && m.left;
    cam.scope += ((zoom ? 1 : 0) - cam.scope) * (1 - Math.exp(-11 * dt));
    if (zoom || trigger) cam.stay();
    if (free) {
      if (I.pressed('KeyQ') || m.wheel) this.swap();
      if (I.pressed('Digit1')) this.swap(0);
      if (I.pressed('Digit2')) this.swap(1);
    }
    this.kept = zoom || trigger || (free && (m.wheel || I.pressed('KeyQ'))) ? KEEP : this.kept - dt;
    if (M.man && !car.dead && !still && this.kept <= 0) {
      this.manned(dt);
      return;
    }
    M.on = false;
    this.look(dt);
    if (I.usingPad && (zoom || trigger)) this.with_.help?.(cam, g.camera.position, dt, car);
    this.turn(dt);
    if (trigger && !this.hot) {
      if (this.ammo[this.sel] > 0) {
        for (let n = 0; n < 3 && this.next <= 0 && !this.hot && this.ammo[this.sel] > 0; n++) this.fire();
      } else if (m.leftHit) {
        g.audio.play('gun_dry', { pos: car.position });
        if (this.ammo[1 - this.sel] > 0) this.swap();
      }
    } else if (m.leftHit && this.hot) g.audio.play('gun_dry', { pos: car.position });
  }
  /** The friend beside the driver has it. */
  private manned(dt: number) {
    const M = this.mate;
    M.on = true;
    M.aim(dt, this.aim);
    this.turn(dt, MATE);
    for (let n = 0; n < 3 && M.trigger && this.next <= 0 && !this.hot && this.ammo[this.sel] > 0; n++) {
      this.fire();
      M.shot();
      if (this.gun.speed) break;
    }
  }
  /** What the middle of the screen shows. Its distance follows softly: a post that passes by does not pull the barrel round. */
  private look(dt: number) {
    const g = this.g,
      c = g.camera;
    c.updateMatrixWorld();
    c.getWorldDirection(_a);
    const past = Math.max(0, _b.subVectors(this.car.position, c.position).dot(_a)) + 2.6;
    _b.copy(c.position).addScaledVector(_a, past);
    const w = g.physics.raycast(_b, _a, this.gun.range, SOLID | G.VEHICLE | G.PROP | G.NPC, this.car.body),
      to = past + (w ? w.dist : this.gun.range);
    this.far *= Math.exp(Math.log(to / this.far) * (1 - Math.exp(-(to < this.far ? 14 : 7) * dt)));
    this.aim.copy(c.position).addScaledVector(_a, this.far);
  }
  private pivot(out: V3) {
    return out.copy(this.cradle.getWorldPosition(out));
  }
  /** The rise that brings a slow round down at the aim. */
  private rise(d: number, h: number) {
    const v = this.gun.speed;
    if (!v) return Math.atan2(h, d);
    d = Math.max(3, d - 0.53);
    /* it leaves at the end of the barrel */ const v2 = v * v,
      k = v2 * v2 - FALL * (FALL * d * d + 2 * h * v2);
    return k < 0 ? 0.7 : Math.atan2(v2 - Math.sqrt(k), FALL * d);
  }
  private turn(dt: number, fast = TURN) {
    const car = this.car;
    car.root.updateWorldMatrix(true, true);
    const p = this.pivot(_c);
    _a.subVectors(this.aim, p);
    const d = Math.max(3, Math.hypot(_a.x, _a.z)),
      ty = Math.atan2(_a.x, _a.z),
      tp = this.rise(d, _a.y),
      k = 1 - Math.exp(-17 * dt),
      step = fast * dt;
    const ey = wrap(ty - this.wy),
      ep = tp - this.wp;
    this.wy = wrap(this.wy + Math.max(-step, Math.min(step, ey * k)));
    this.wp += Math.max(-step, Math.min(step, ep * k));
    /* from the world into the car, however it lies */ _q.copy(car.root.getWorldQuaternion(_q)).invert();
    _a.set(Math.sin(this.wy) * Math.cos(this.wp), Math.sin(this.wp), Math.cos(this.wy) * Math.cos(this.wp)).applyQuaternion(_q);
    const y = Math.atan2(_a.x, _a.z),
      q = Math.asin(Math.max(-1, Math.min(1, _a.y))),
      held = Math.max(LOW, Math.min(HIGH, q));
    this.blocked = Math.abs(held - q) > 0.02;
    this.off = Math.hypot(ey, ep);
    this.ready = !this.blocked && Math.abs(ey) < 0.035 && Math.abs(ep) < 0.035;
    this.pose(y, held);
    this.dir(_a);
    const v = this.gun.speed;
    if (v) this.points.copy(this.ready ? this.aim : _b.copy(p).addScaledVector(_a, Math.max(6, this.far)));
    else {
      const w = this.g.physics.raycast(p, _a, this.gun.range, SOLID | G.VEHICLE | G.PROP, car.body);
      this.points.copy(p).addScaledVector(_a, w ? w.dist : this.gun.range);
    }
  }
  /** Nobody aims: it turns forward and lies still. */
  private rest(dt: number) {
    const k = 1 - Math.exp(-2.5 * dt);
    this.pose(this.head.rotation.y * (1 - k), -this.cradle.rotation.x * (1 - k));
    this.wy = this.car.yaw + this.head.rotation.y;
    this.wp = 0;
    this.ready = this.blocked = false;
  }
  private pose(y: number, p: number) {
    this.head.rotation.y = y;
    this.cradle.rotation.x = -p - this.back * 0.008 * this.gun.kick;
    this.barrel.position.z = this.sel ? 0 : -0.045 * this.back;
  }
  private dir(out: V3) {
    return out.set(0, 0, 1).applyQuaternion(this.cradle.getWorldQuaternion(_q));
  }
  private fire() {
    const g = this.g,
      q = this.gun,
      car = this.car,
      cam = this.cam,
      M = this.mate,
      who = M.on ? M.fighter : undefined;
    this.next += q.gap;
    this.ammo[this.sel]--;
    this.shots++;
    this.quiet = 0;
    this.back = 1;
    this.heat += q.heat;
    if (this.heat >= 1) {
      this.heat = 1;
      this.hot = true;
      g.audio.play('steam', { pos: car.position, vol: 0.5 });
    }
    const from = this.tips[this.sel].getWorldPosition(V()),
      d = this.dir(V());
    if (this.ready)
      if (q.speed) d.set(Math.sin(this.wy) * Math.cos(this.wp), Math.sin(this.wp), Math.cos(this.wy) * Math.cos(this.wp));
      else d.subVectors(this.aim, from).normalize();
    const w = q.wide + q.loose * this.heat * this.heat,
      a = Math.random() * 6.283,
      r = Math.sqrt(Math.random()) * w;
    _a.set(d.z, 0, -d.x).normalize();
    _b.crossVectors(d, _a);
    d.addScaledVector(_a, Math.cos(a) * r)
      .addScaledVector(_b, Math.sin(a) * r)
      .normalize();
    g.audio.play(q.sound, { pos: from, rate: (q.speed ? 0.62 : 1) * (0.98 + Math.random() * 0.04) });
    this.with_.flash(from, d, q, who);
    if (q.speed)
      this.with_.lob(
        from,
        d
          .clone()
          .multiplyScalar(q.speed)
          .add(car.body.linvel() as V3),
        q,
        car,
        who,
      );
    else if (who) {
      if (this.with_.bullet(from, d, { ...q, damage: q.damage * LESS }, car, who)) M.hits++;
    } else this.hit(this.with_.bullet(from, d, q, car));
    /* the car feels it, the view only a little */ const n = -6 * q.kick;
    car.body.applyImpulseAtPoint({ x: d.x * n, y: 0, z: d.z * n }, from, true);
    if (who) {
      if (g.player.vehicle === car) cam.shake(0.02 * q.kick, 0.1);
      return;
    }
    cam.shake(0.05 * q.kick, 0.12);
    cam.pitch += 0.0011 * q.kick * (1 - 0.4 * cam.scope);
    cam.yaw += (Math.random() - 0.5) * 0.0016 * q.kick;
  }
  /** Off the car again. */
  remove() {
    this.mate.leave();
    if (this.on) {
      this.cam.mount = this.cam.scope = 0;
      this.on = false;
    }
    this.root.removeFromParent();
  }
}
