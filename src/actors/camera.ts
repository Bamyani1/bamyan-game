import { here } from '../city';
import * as THREE from 'three';
import { G, RAPIER, SOLID, groups } from '../core/physics';
import { link } from '../combat/view/link';
import { next } from '../core/next';
import { Clear } from './view_clear';
import type { CameraRig, CameraShot, Game } from '../core/types';
import { Eyes, body } from './view_eyes';
import { clamp, going, lens as between, trail } from './view_math';
import { Behind } from './view_walk';

/** What the camera follows this frame. */
export interface Subject {
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  crouch: number;
  aim: number;
  vehicle: boolean;
  bike: boolean;
  /** height of the roof and length of the vehicle */ top: number;
  len: number;
  head: THREE.Vector3;
  eyeYaw: number;
  /** metres farther back than usual */ far?: number;
  /** and higher */ up?: number;
  /** he goes down a slope on skis, faster than anybody falls on foot */ slides?: boolean;
}
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
/** Moves a number to `to` in about `time` seconds: it starts and ends softly, where damp() would start with a jerk. `v` keeps its speed. */
export const ease = (x: number, v: { v: number }, to: number, time: number, dt: number) => {
  const o = 2 / time,
    q = o * dt,
    e = 1 / (1 + q + 0.48 * q * q + 0.235 * q * q * q),
    c = x - to,
    m = (v.v + o * c) * dt;
  v.v = (v.v - o * m) * e;
  return to + (c + m) * e;
};
export const wrap = (a: number) => {
  a = (a + Math.PI) % (2 * Math.PI);
  return a < 0 ? a + Math.PI : a - Math.PI;
};
const _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _f = new THREE.Vector3(),
  _r = new THREE.Vector3(),
  _l = new THREE.Vector3(),
  _u = new THREE.Vector3(0, 1, 0);
/** turn, rise and shoulder (1 right, -1 left) */ const AROUND = [
  [0, 0, -1],
  [0, -0.2, 1],
  [0, 0.3, 1],
  [0, -0.42, 1],
  [0.35, 0.1, 1],
  [-0.35, 0.1, 1],
  [0, 0.6, 1],
  [0.7, 0.2, 1],
  [-0.7, 0.2, 1],
  [0, 0.9, 1],
  [1.15, 0.25, 1],
  [-1.15, 0.25, 1],
  [1.6, 0.2, 1],
  [-1.6, 0.2, 1],
  [2.2, 0.2, 1],
  [-2.2, 0.2, 1],
];
/** The same for a vehicle, from the easiest view to the farthest round. */ const ROUND = [
  [0, -0.12, 1],
  [0, 0.3, 1],
  [0.5, 0.05, 1],
  [-0.5, 0.05, 1],
  [0.95, 0.08, 1],
  [-0.95, 0.08, 1],
  [0, 0.7, 1],
  [1.45, 0.1, 1],
  [-1.45, 0.1, 1],
  [2.1, 0.1, 1],
  [-2.1, 0.1, 1],
  [2.8, 0.1, 1],
];
/** Places on a vehicle that should be seen: along its length, and up to its roof. */ const BODY = [
  [-0.38, 0.5],
  [0, 0.5],
  [0.38, 0.5],
  [-0.38, 0.88],
  [0, 0.88],
  [0.38, 0.88],
];
const HIDES = SOLID | G.COVER,
  ID = { x: 0, y: 0, z: 0, w: 1 },
  _k = new THREE.Vector3(),
  _kq = new THREE.Quaternion(),
  _kf = new THREE.Vector3();
const DOWN = { x: 0, y: -1, z: 0 };
/** Smooth noise between -1 and 1: the same for the same time, so that a shake is the same in every test. */
const hash = (i: number, s: number) => {
    const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
    return (x - Math.floor(x)) * 2 - 1;
  },
  wave = (x: number, s: number) => {
    const i = Math.floor(x),
      f = x - i,
      a = hash(i, s);
    return a + (hash(i + 1, s) - a) * f * f * (3 - 2 * f);
  },
  noise = (t: number, s: number) => wave(t, s) * 0.7 + wave(t * 2.13, s + 7) * 0.3;

export class Camera implements CameraRig {
  yaw = 0;
  pitch = -0.12;
  mode: CameraRig['mode'] = 'follow';
  /** Extra step to the right, to see past something carried or led. */ beside = 0;
  /** 0..1: over the shoulder and closer, along the barrel of a rifle. */ scope = 0;
  /** 1 while he drives with guns on the roof: the view stands higher, over them. */ mount = 0;
  private high = 0;
  /** Somebody aims: the view does not swing back behind the car. */ stay() {
    this.idle = 0;
  }
  /** The view while he aims on foot: metres behind the shoulder, to its side, above, and the angle of view. */ aimed = {
    back: 1.7,
    side: 0.62,
    up: 0,
    fov: 39,
  };
  /** 1 right shoulder, -1 left */ shoulder = 1;
  over = 1;
  private overT = 0;
  /** Out of his own eyes while he holds a gun: where they are in the world, how far the view has gone there, the angle of view. */ eye: {
    p: THREE.Vector3;
    k: number;
    fov: number;
  } | null = null;
  /** where the view would be without that */ third = new THREE.Vector3();
  /** Added to where he looks: the jump of a shot, an unsteady hand; and a roll. */ off = { yaw: 0, pitch: 0, roll: 0 };
  /** × speed of mouse and stick; null: by `scope` */ speed: number | null = null;
  /** V does something else now */ keep = false;
  /** 0 near, 1 far, 2 first person */ view = 1;
  private ball = new RAPIER.Ball(0.2);
  feeler = new RAPIER.Ball(0.12);
  /** as wide as he is */ body = new RAPIER.Ball(0.26);
  private sy = 0;
  private sp = -0.12;
  pivot = new THREE.Vector3();
  dist = 3.4;
  clear = 3.4;
  private fov = 60;
  /** He drives a light open car (Spec.wild): the view answers more to speed, pull and landings. */ private wild = false;
  /** how hard it pulls away or brakes, -1 to 1 */ private push = 0;
  private side = 0.45;
  private clears = new Clear();
  /** metres the view stands to his side: in the open more, or he covers his own way */ private get aside() {
    return next.on ? 0.42 : 0.62 - 0.2 * this.inside;
  }
  private idle = 0;
  /** when mouse or stick last turned the view */ private turnedAt = -9;
  /** The player turns the view himself, by however little. */ get held() {
    return this.g.time - this.turnedAt < 0.3;
  }
  /** A mission turns the view to an angle, `rate` each second. False: not now, he has it in his hand. */
  lead(yaw: number, rate: number, dt: number) {
    if (this.held) return false;
    this.yaw += wrap(yaw - this.yaw) * (1 - Math.exp(-rate * dt));
    return true;
  }
  private snap = true;
  private lag = 0;
  private ph = 0;
  /** Seconds of the game for the noise of a shake: it slows down with a slow moment. */ private nt = 0;
  /** A push of the view: metres in the world and its speed; degrees of the angle of view and their speed. */ private kp = new THREE.Vector3();
  private kv = new THREE.Vector3();
  private kz = 0;
  private kzv = 0;
  /** A fight frames the view; fight/direct.ts writes it. Metres farther back, × the distance, a step of the pivot in the world. */ readonly frame = {
    far: 0,
    tight: 1,
    lean: new THREE.Vector3(),
    /** degrees added to the angle of view */ fov: 0,
  };
  /** The way between play and a scene: 1 at its start, 0 when it is over; how long, from where, and where it was going a frame ago. */ private gl = 0;
  private gd = 0.5;
  private gp = new THREE.Vector3();
  private gq = new THREE.Quaternion();
  private gf = 50;
  private gNew = false;
  private gOut = false;
  private gTo = new THREE.Vector3();
  /** round him instead of straight: from which side, how high, how far */ private gRound: [number, number, number] | null = null;
  /** where he stood in the last picture of the scene; he was put somewhere else during it */ private gHero = new THREE.Vector3();
  private gCut = false;
  /** this frame's picture is a shot of a scene */ private shot = false;
  private veil: HTMLElement | null = null;
  private trauma = 0;
  private decay = 1;
  private shots: CameraShot[] = [];
  private si = 0;
  private st = 0;
  private hold = false;
  private done: (() => void) | null = null;
  private age = 0;
  private zoom = 1;
  private zoomT = 1;
  private onShot: (() => void) | null = null;
  private wasV = false;
  private lastSpeed = 0;
  /** 1 just after he got into or out of a vehicle, 0 a second later: the view glides over */ private glide = 0;
  private tilt = 0;
  private vd = { v: 0 };
  private vt = { v: 0 };
  private vl = { v: 0 };
  private vs = { v: 0 };
  private follow = new THREE.Vector3();
  /** where it wanted to be, and which way he looked, in the picture before; and how far the view turned by itself in this one */ private goal = new THREE.Vector3();
  private yawWas = 0;
  private by = 0;
  private shift = new THREE.Vector3();
  want = 3.5;
  private want0 = 3.5;
  private lastYaw = 0;
  private spin = 0;
  /** The new version (core/next.ts): what the hero tells, his eyes, the view behind him. */ readonly me = body();
  readonly own = new Eyes();
  private back = new Behind(this);
  constructor(private g: Game) {
    if (g.q.get('cam')) this.mode = 'free';
    if (next.can) g.on('next:change', () => this.anew());
  }
  /** the view he has chosen; the new version has only one on foot */ private chosen: number | null = null;
  private anew() {
    this.own.reset();
    this.chosen ??= this.view;
    this.view = next.on && !this.wasV ? 1 : this.chosen;
    if (!next.on) this.chosen = null;
    this.eye = null;
    this.scope = 0;
    this.speed = null;
    this.keep = false;
    this.off.yaw = this.off.pitch = this.off.roll = 0;
    this.lean.set(0, 0, 0);
    this.leanTo = this.turnTo = this.liftTo = 0;
    this.hand = 1;
    this.kp.set(0, 0, 0);
    this.kv.set(0, 0, 0);
    this.kz = this.kzv = this.trauma = 0;
    this.snap = true;
  }
  get world() {
    return this.g.world;
  }
  get aspect() {
    return this.g.camera.aspect;
  }
  /** the smaller side of the room he is in, metres; 0 outside */ get roomSound() {
    const R = this.g.world.roomSound;
    return R?.kind ? Math.min(R.w, R.d) : 0;
  }
  /** He sits in something that carries him (Player.aboard) and looks out of his own eyes. */ seat = false;
  get first() {
    if (this.seat && this.mode === 'follow') return true;
    if (next.on && !this.wasV && this.mode === 'follow') return this.own.k >= 1 && !link.gun.body;
    return this.mode === 'photo' || (this.mode === 'follow' && this.view === 2 && !this.eye);
  }
  /** Free metres behind the shoulder. */ get room3() {
    return this.clear;
  }
  get zoomed() {
    return this.zoom;
  }
  shake(amp: number, secs: number) {
    if (amp >= this.trauma) {
      this.trauma = Math.min(1.5, amp);
      this.decay = this.trauma / Math.max(0.05, secs);
    }
  }
  /** A push of the view along a way in the world: a blow, a bullet that hits him, a blast. Power 1, a hard blow, is about 5 cm and half a degree: out within two pictures, softly back; the hardest also narrow or widen the angle of view for a moment. */
  kick(dir: { x: number; y: number; z: number }, power: number) {
    const l = Math.hypot(dir.x, dir.y, dir.z);
    if (l < 1e-6 || !(power > 0)) return;
    const p = Math.min(1.5, power),
      v = (3.8 * p) / l;
    this.kv.x += dir.x * v;
    this.kv.y += dir.y * v * 0.6;
    this.kv.z += dir.z * v;
    if (this.kv.lengthSq() > 33) this.kv.setLength(5.75);
    if (p > 0.6) {
      this.g.camera.getWorldDirection(_k);
      this.kzv = Math.max(-140, Math.min(140, this.kzv - ((dir.x * _k.x + dir.y * _k.y + dir.z * _k.z) / l) * Math.min(1, (p - 0.6) * 2.5) * 120));
    }
  }
  /** Jump straight behind the subject. */
  reset(yaw?: number) {
    if (yaw !== undefined) {
      this.yaw = this.sy = yaw;
      this.pitch = this.sp = -0.12;
    }
    this.snap = true;
  }
  cinematic(shots: CameraShot[], opts?: { hold?: boolean; cut?: boolean }) {
    this.done?.();
    if (!shots.length) return Promise.resolve();
    const c = this.g.camera,
      s = shots[0],
      play = this.mode === 'follow';
    this.gl = 0;
    this.gCut = false;
    this.gHero.copy(this.g.player.position);
    /* out of play into a shot that begins close to the present view: no cut, a short glide */ if (
      play &&
      !opts?.cut &&
      !this.dark() &&
      _a.set(s.from[0], s.from[1], s.from[2]).distanceToSquared(c.position) < 36 &&
      c.getWorldDirection(_b).dot(_k.set(s.look[0] - s.from[0], s.look[1] - s.from[1], s.look[2] - s.from[2]).normalize()) > 0.64
    )
      this.drift(0.35, false);
    this.shots = shots;
    this.si = 0;
    this.st = 0;
    this.age = 0;
    this.hold = !!opts?.hold;
    if (this.mode !== 'free') this.mode = 'cinematic';
    return new Promise<void>((r) => {
      this.done = r;
    });
  }
  release(opts?: { cut?: boolean }) {
    const scene = this.mode === 'cinematic' && this.shots.length > 0;
    this.finish();
    this.shots = [];
    if (this.mode !== 'free') this.mode = 'follow';
    this.snap = true;
    if (scene) {
      if (opts?.cut || this.gCut || this.dark()) this.gl = 0;
      else this.drift(0.5, true);
    }
  }
  /** From the picture of this moment to where the view belongs, in so many seconds. */
  private drift(secs: number, out: boolean) {
    const c = this.g.camera;
    this.gp.copy(c.position);
    this.gq.copy(c.quaternion);
    this.gf = c.fov;
    this.gl = 1;
    this.gd = secs;
    this.gNew = true;
    this.gOut = out;
  }
  /** The screen is black or on its way there: nothing to glide for. */
  private dark() {
    const e = (this.veil ??= document.querySelector<HTMLElement>('.b-fade'));
    return !!e && (+e.style.opacity > 0.5 || +getComputedStyle(e).opacity > 0.5);
  }
  /** One step of that way. Out of a scene it goes round him, so that he stays in the picture, and takes longer for a wide turn. It gives up and cuts when the goal is far, behind a wall or out of his own eyes, and when the goal jumps: he was put somewhere else, or the scene cut. */
  private arrive(dt: number) {
    const c = this.g.camera,
      o = this.pivot;
    if (this.gOut && this.shot) return; /* the last picture of the scene */
    if (this.gNew) {
      this.gNew = false;
      this.gRound = null;
      const L = c.position.distanceTo(this.gp);
      if (
        this.gOut &&
        (this.first || (this.eye && this.eye.k > 0.3) || (next.on && this.own.k > 0) || L > 12 || this.g.player.position.distanceToSquared(this.gHero) > 2.25)
      ) {
        this.gl = 0;
        return;
      }
      if (this.gOut) {
        const a = _a.subVectors(this.gp, o),
          b = _b.subVectors(c.position, o);
        if (Math.hypot(a.x, a.z) > 0.5 && Math.hypot(b.x, b.z) > 0.5) this.gRound = [Math.atan2(a.x, a.z), Math.asin(a.y / a.length()), a.length()];
        this.gd = 0.5 + 0.4 * Math.max(0, Math.min(1, (this.gq.angleTo(c.quaternion) - 0.9) / 1.7));
      }
      /* nothing in the way */ _f.copy(this.gp);
      for (let i = 1; i <= 4; i++) {
        this.way(i / 4, c.position, _r);
        const d = _k.subVectors(_r, _f),
          l = d.length();
        if (l > 0.3 && this.sweep(_f, d.divideScalar(l), l, this.feeler) < l - 0.25) {
          this.gl = 0;
          return;
        }
        _f.copy(_r);
      }
    } else if (c.position.distanceToSquared(this.gTo) > 9) {
      this.gl = 0;
      return;
    }
    this.gTo.copy(c.position);
    this.gl = Math.max(0, this.gl - dt / this.gd);
    const t = 1 - this.gl,
      e = t * t * t * (t * (6 * t - 15) + 10);
    this.way(e, c.position, c.position);
    _kq.copy(c.quaternion);
    c.quaternion.slerpQuaternions(this.gq, _kq, e);
    c.fov = this.gf + (c.fov - this.gf) * e;
    c.updateProjectionMatrix();
  }
  /** Where the view is at the share `e` of the way to `to`. */
  private way(e: number, to: THREE.Vector3, out: THREE.Vector3) {
    const R = this.gRound,
      o = this.pivot;
    if (!R) return out.lerpVectors(this.gp, to, e);
    const b = _b.subVectors(to, o),
      l = b.length(),
      az = R[0] + wrap(Math.atan2(b.x, b.z) - R[0]) * e,
      el = R[1] + (Math.asin(b.y / l) - R[1]) * e,
      r = R[2] + (l - R[2]) * e,
      k = Math.cos(el) * r;
    return out.set(o.x + Math.sin(az) * k, o.y + Math.sin(el) * r, o.z + Math.cos(az) * k);
  }
  private finish() {
    const d = this.done;
    this.done = null;
    d?.();
  }
  photo(on: boolean, onShot?: () => void) {
    if (this.mode === 'free') return;
    if (on) {
      this.finish();
      this.mode = 'photo';
      this.zoom = this.zoomT = 1;
      this.onShot = onShot ?? null;
      this.sy = this.yaw;
      this.sp = this.pitch;
    } else if (this.mode === 'photo') {
      this.mode = 'follow';
      this.onShot = null;
      this.snap = true;
    }
  }

  /** Poles, posts and trunks pass by in front of the lens; they do not push the view. */
  private slim = new Map<number, boolean>();
  private thin(c: InstanceType<typeof RAPIER.Collider>) {
    let v = this.slim.get(c.handle);
    if (v === undefined) {
      const s = c.shape as unknown as { halfExtents?: { x: number; z: number }; radius?: number; halfHeight?: number };
      v = s.halfExtents ? s.halfExtents.x < 0.3 && s.halfExtents.z < 0.3 : s.radius !== undefined && s.halfHeight !== undefined && s.radius < 0.32;
      if (this.slim.size > 4000) this.slim.clear();
      this.slim.set(c.handle, v);
    }
    return v;
  }
  /** A shelf he leans against does not hold the view inside him. */ private start = { x: 0, y: 0, z: 0 };
  private wide = (c: InstanceType<typeof RAPIER.Collider>) => {
    if (c.collisionGroups() >>> 16 !== G.SHELF) return !this.thin(c);
    const q = c.projectPoint(this.start, true),
      p = q?.point;
    return !!q && !q.isInside && Math.hypot(p!.x - this.start.x, p!.y - this.start.y, p!.z - this.start.z) > 0.21;
  };
  /** the last sweep met something the view may pass for a moment: a car, a roof of cloth or goods */ car = false;
  /** what the last sweep met, and where */ struck: RAPIER.Collider | null = null;
  readonly touch = new THREE.Vector3();
  /** Free distance along a ray for a small ball. `slim`: posts count too. */
  sweep(from: THREE.Vector3, dir: THREE.Vector3, max: number, shape = this.ball, mask: number = this.wasV ? HIDES : HIDES | G.SHELF | G.VEHICLE, slim = false) {
    /* on foot the view also stays out of cars and trucks */
    const o = this.start;
    o.x = from.x;
    o.y = from.y;
    o.z = from.z;
    const h = this.g.physics.world.castShape(
      o,
      ID,
      { x: dir.x, y: dir.y, z: dir.z },
      shape,
      0,
      max,
      true,
      undefined,
      groups(0xffff, mask),
      undefined,
      undefined,
      slim ? undefined : this.wide,
    );
    this.struck = h?.collider ?? null;
    if (h) this.touch.copy(from).addScaledVector(dir, h.time_of_impact).add(h.witness2 as THREE.Vector3);
    this.car = !!h && ((h.collider.collisionGroups() >>> 16) & (G.VEHICLE | G.COVER | G.SHELF)) !== 0;
    return h ? Math.max(0, h.time_of_impact - 0.02) : max;
  }
  /** Free length from the hero's head to a place `len` behind the shoulder: the boom starts inside him, never in what he brushes past. Its direction stays in _l. */
  boom(yaw: number, pitch: number, side: number, len: number, from = this.pivot) {
    const c = Math.cos(pitch);
    _l.set(-Math.sin(yaw) * c * len - Math.cos(yaw) * side, -Math.sin(pitch) * len, -Math.cos(yaw) * c * len + Math.sin(yaw) * side);
    const L = _l.length();
    _l.multiplyScalar(1 / L);
    return this.sweep(from, _l, L) * (len / L);
  }
  /** 1 in a small room, 0 outside and in halls: closer to him and wider, so that the walls seldom push. */ private inside = 0;
  private rear = 0;
  private turn = 0;
  private lift = 0;
  private turnTo = 0;
  private liftTo = 0;
  private hand = 1;
  private probe = 0;
  /** Where his head will be in the next moment: the view is already turned when he steps behind something. */ private soon = new THREE.Vector3();
  /** Free length of the boom for a view turned by `t` and raised by `l`, where he will be. */
  private room(yaw: number, t: number, l: number, need: number, s = 1) {
    return this.boom(yaw + t, Math.max(-1.2, this.sp - l), (this.aside * s * need) / Math.max(need, this.want) /* the same line as the real boom */, need, this.soon);
  }
  /** Something close behind the hero: the view rises or steps round it, the smallest move that leaves room. */
  private avoid(yaw: number) {
    const need = 2.5 - 1.1 * this.inside,
      was = this.turnTo || this.liftTo || this.hand < 0;
    if (this.room(yaw, 0, 0, need + (was ? 0.3 : 0)) >= need - 0.05 + (was ? 0.3 : 0)) {
      this.turnTo = this.liftTo = 0;
      this.hand = 1;
      return;
    }
    const now = this.room(yaw, this.turnTo, this.liftTo, need, this.hand);
    if (was && now >= need - 0.05) {
      /* he comes away from the wall: back behind him step by step, before the next door frame is in between */ const far = Math.abs(this.turnTo) * 0.8 - 0.1,
        l = AROUND.find(([t, l, s]) => Math.abs(t) < far && t * this.turnTo >= 0 && this.room(yaw, t, l, need, s) >= need);
      if (l) [this.turnTo, this.liftTo, this.hand] = l;
      return;
    }
    let b = now + 0.4;
    for (const [t, l, s] of AROUND) {
      const d = this.room(yaw, t, l, need, s);
      if (d > b) {
        b = d;
        this.turnTo = t;
        this.liftTo = l;
        this.hand = s;
        if (d >= need - 0.05) return;
        b += 0.1;
      }
    }
  }
  /** Getting in beside a wall or under a roof: how well a view shows the vehicle, 1 when all of it is seen from far enough. */
  private shows(yaw: number, t: number, l: number, s: Subject) {
    const need = this.want * 0.62,
      d = this.boom(yaw + t, Math.max(-1.2, Math.min(0.1, this.sp - l)), 0, this.want),
      P = this.g.physics,
      c = Math.sin(s.yaw),
      e = Math.cos(s.yaw);
    _a.copy(this.pivot).addScaledVector(_l, d);
    let n = 0;
    for (const [a, h] of BODY) {
      _r.copy(s.pos);
      _r.x += c * a * s.len;
      _r.y += h * s.top;
      _r.z += e * a * s.len;
      _r.sub(_a);
      const L = _r.length();
      if (!P.raycast(_a, _r.multiplyScalar(1 / L), L, HIDES)) n++;
    }
    return Math.min(1, d / need) * 0.5 + (n / BODY.length) * 0.5;
  }
  private round(yaw: number, s: Subject) {
    if (Math.abs(s.speed) > 7) {
      this.turnTo = this.liftTo = 0;
      return;
    }
    const was = this.turnTo || this.liftTo,
      free = this.shows(yaw, 0, 0, s);
    if (free > (was ? 0.97 : 0.88)) {
      this.turnTo = this.liftTo = 0;
      return;
    }
    const now = was ? this.shows(yaw, this.turnTo, this.liftTo, s) : free;
    if (was && now > 0.88) return;
    let b = now + 0.08;
    for (const [t, l] of ROUND) {
      const d = this.shows(yaw, t, l, s);
      if (d > b) {
        b = d + 0.02;
        this.turnTo = t;
        this.liftTo = l;
        if (d > 0.93) return;
      }
    }
  }
  private turned = false;
  /** Mouse and stick turn the view. Whoever poses the hero by it calls this first, so that the gun does not come a frame late. */
  steer(dt: number) {
    const g = this.g,
      inp = g.input,
      m = inp.mouse,
      blocked = g.ui.blocking === true || !g.started,
      fresh = next.on && !this.wasV && this.mode === 'follow',
      k =
        0.0021 *
        (g.settings.sens || 1) *
        (fresh ? (link.gun.out ? link.gun.speed : 1) : this.mode === 'photo' ? 1 / this.zoom : (this.speed ?? 1 - 0.42 * this.scope));
    if (!blocked) {
      if (m.dx || m.dy) {
        this.idle = 0;
        this.turnedAt = g.time;
      } else this.idle += dt;
      this.yaw -= m.dx * k;
      this.pitch -= m.dy * k * (g.settings.invertY ? -1 : 1);
      if (inp.pressed('KeyV') && this.mode === 'follow' && !this.keep && !fresh) {
        this.view = (this.view + 1) % 3;
        if (next.on) this.chosen = this.view;
        this.snap = this.view !== 1;
      }
    }
    this.pitch = Math.max(-1.25, Math.min(this.first || this.eye || (fresh && this.own.k > 0) ? 1.25 : 0.85, this.pitch));
  }
  /** Light smoothing: enough to hide mouse steps, not enough to feel late. */
  private settle(dt: number) {
    if (next.on && !this.g.input.usingPad) {
      /* a mouse is steady by itself */ this.sy = this.yaw;
      this.sp = this.pitch;
      this.by = 0;
      return;
    }
    dt /= this.g.rate || 1;
    /* the hand turns the view at its own speed in a slow moment */ const k = this.view === 2 || this.eye ? 60 : 32 + 28 * this.scope;
    this.sy += wrap(this.yaw - this.sy) * (1 - Math.exp(-k * dt)) + going(this.by, k, dt);
    this.by = 0;
    this.sp = damp(this.sp, this.pitch, k, dt);
    if (this.snap) {
      this.sy = this.yaw;
      this.sp = this.pitch;
    }
  }
  /** The view of this frame, before anything is posed; `look()` tells where it goes. */
  ahead(dt: number) {
    if (this.mode !== 'follow' || (next.on && this.turned)) return;
    this.steer(dt);
    this.settle(dt);
    this.turned = true;
  }
  get lookYaw() {
    return this.sy + (next.on ? link.gun.kick.yaw : this.off.yaw);
  }
  get lookPitch() {
    return this.sp + (next.on ? link.gun.kick.pitch : this.off.pitch);
  }
  /** Turns the view by so much at once, without smoothing. */ nudge(yaw: number, pitch: number) {
    this.yaw += yaw;
    this.sy += yaw;
    this.pitch += pitch;
    this.sp += pitch;
  }
  /** New version, on foot, before arms and body are posed: hand, view, and where his eyes are (link.cam). */
  sight(dt: number) {
    if (this.mode !== 'follow') return this.own.reset();
    this.ahead(dt);
    if (this.snap) this.own.settle();
    this.own.step(dt, this.me, this.sy, this.sp);
  }
  /** Way from the view behind him to his eyes, 0..1: round beside the ear on the side where the view stands. */
  private path(k: number, eye: THREE.Vector3, out: THREE.Vector3) {
    const A = this.back.pos;
    if (k <= 0) return out.copy(A);
    if (k >= 1) return out.copy(eye);
    const s = Math.sin(this.sy),
      c = Math.cos(this.sy),
      o = (eye.x - A.x) * -c + (eye.z - A.z) * s > 0.05 ? -1 : 1,
      i = 1 - k,
      a = i * i * i,
      b = 3 * i * i * k,
      d = 3 * i * k * k,
      e = k * k * k + d;
    /* a curve over two points beside him: 0.27 m out where it is 40 % on its way, 0.32 at the ear */ const x = b * 0.27 + d * 0.32,
      z = -d * 0.12;
    out.set(
      A.x * (a + 0.6 * b) + eye.x * (e + 0.4 * b) - c * o * x + s * z,
      A.y * (a + 0.6 * b) + eye.y * (e + 0.4 * b),
      A.z * (a + 0.6 * b) + eye.z * (e + 0.4 * b) + s * o * x + c * z,
    );
    /* never through a wall: from his neck, which the view behind him sees, and more and more from his eyes */ const from = _kf.lerpVectors(
        this.back.neck,
        eye,
        k,
      ),
      n = _k.subVectors(out, from),
      l = n.length();
    return l < 0.02 ? out : out.copy(from).addScaledVector(n.multiplyScalar(1 / l), this.sweep(from, n, l, this.feeler));
  }
  private hop = 0;
  private hopP = new THREE.Vector3();
  private hopF = 50;
  private unseen = true;
  private near = 9;
  /** The picture of the new version on foot. */
  private fresh(dt: number, s: Subject, back: number) {
    const cam = this.g.camera,
      E = this.own,
      B = this.back,
      gun = link.gun,
      k = E.k,
      eye = _a.copy(E.eye).add(gun.lean);
    if (k < 1) B.step(dt, this.me, s, this.sy + back, this.sp, this.snap || this.unseen);
    this.unseen = k >= 1;
    if (k >= 1) this.dist = 3;
    /* on the way what lies in the middle of the picture stays there. A wall right before him would swing the view round: that one counts as farther away */ if (
      k !== E.was
    ) {
      const o = this.path(E.was, eye, _b),
        y = this.sy,
        p = this.sp - B.lift * (1 - E.was),
        d = _f.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)),
        skip = Math.max(0, _r.subVectors(eye, o).dot(d) + 0.15),
        hit = this.g.physics.raycast(_r.copy(o).addScaledVector(d, skip), d, 200, SOLID | G.VEHICLE | G.PROP | G.NPC),
        foe = !!hit && hit.collider.collisionGroups() >>> 16 === G.NPC,
        A = d.multiplyScalar(Math.max(skip + (hit ? hit.dist : 200), foe ? 0 : 8)).add(o);
      if (A.distanceToSquared(eye) > 1) {
        const to = A.sub(this.path(k, eye, _r)),
          dy = wrap(Math.atan2(to.x, to.z) - this.sy),
          dp = Math.asin(clamp(to.y / to.length(), -1, 1)) + B.lift * (1 - k) - this.sp;
        if (Math.abs(dy) < 0.6 && Math.abs(dp) < 0.6) {
          this.nudge(dy, dp);
          E.shifted(dy, dp);
        }
      }
    }
    this.path(k, eye, cam.position);
    this.near = cam.position.distanceTo(eye);
    let f = between(B.fov, between(next.lens, gun.lens, gun.ads), k);
    if (this.hop > 0) {
      /* out of a car it glides over */ this.hop = this.snap ? 0 : Math.max(0, this.hop - dt / 0.7);
      const h = this.hop * this.hop * (3 - 2 * this.hop);
      cam.position.lerp(this.hopP, h);
      f += (this.hopF - f) * h;
    }
    this.dry();
    this.look(this.sy + back * (1 - k) + gun.kick.yaw, this.sp - B.lift * (1 - k) + gun.kick.pitch + E.nod * k);
    this.setFov(f, 0.2 - 0.15 * Math.min(1, k * 1.6));
    this.base = f;
    cam.rotateZ(gun.kick.roll + E.roll * k);
    this.third.copy(B.pos);
    this.snap = false;
    this.applyShake(dt);
  }
  update(dt: number, s: Subject) {
    this.frameOf(dt, s);
    if (next.on) link.placed?.(dt);
    const p = this.g.camera.position,
      far = Math.hypot(p.x - s.pos.x, p.z - s.pos.z),
      foot = this.mode === 'follow' && !s.vehicle,
      eyes = (this.eye?.k ?? 0) > 0.3 || this.own.k > 0,
      gone = next.on && !eyes && this.back.gone,
      own = this.view === 2 || this.seat || (far < 0.5 && !gone);
    /* out of his own eyes only the wolf at his knee gives way, to the gun */ this.g.engine.uniforms.gNear.value = !foot ? 0 : own ? -1.3 : 0.5 * Math.min(far, 3.7);
    this.clears.step(dt, this.g, s, foot && !own ? Math.max(far, 0.05) : 0, next.on ? this.back.posts : [], gone);
  }
  private frameOf(dt: number, s: Subject) {
    const g = this.g,
      inp = g.input,
      cam = g.camera;
    inp.photo = this.mode === 'photo';
    if (this.mode === 'free') return;
    this.age += dt;
    if (this.mode === 'cinematic') {
      this.cine(dt);
      this.applyShake(dt);
      return;
    }
    this.ride(dt, s);
    const blocked = g.ui.blocking === true || !g.started,
      ready = this.turned;
    this.turned = false;
    if (!ready) this.steer(dt);
    if (s.vehicle !== this.wasV) {
      this.wasV = s.vehicle;
      this.idle = 9;
      if (next.on) {
        this.view = s.vehicle ? (this.chosen ?? 1) : 1;
        this.own.reset();
        this.unseen = true;
        this.hop = this.snap || s.vehicle ? 0 : 1;
        this.hopP.copy(cam.position);
        this.hopF = cam.fov;
      }
      if (s.vehicle) this.lag = 0;
      this.glide = this.snap ? 0 : 1;
      this.want0 = this.want;
    } else this.glide = this.snap ? 0 : Math.max(0, this.glide - dt * 1.5);
    const over = this.glide * this.glide * (3 - 2 * this.glide);
    if (this.mode === 'photo') {
      this.photoCam(dt, s, blocked);
      this.applyShake(dt);
      return;
    }
    /* backing out of a spot keeps the view; only a long way backwards turns it round */ this.rear =
      s.vehicle && s.speed < -1 && !inp.down('KeyW') ? this.rear + dt : 0;
    const back = inp.down('KeyX') && !blocked ? Math.PI : 0;
    const v = Math.abs(s.speed);
    if (s.vehicle && this.idle > (this.mount ? 5 : 2) && v > 1.5) {
      const t = s.yaw + (this.rear > 1.6 ? Math.PI : 0),
        k = 1.2 + Math.min(3.2, v * 0.16),
        y = this.yaw,
        d = wrap(s.yaw - this.yawWas);
      this.yaw += wrap(t - this.yaw) * (1 - Math.exp(-k * dt)) + (Math.abs(d) < 0.4 ? going(d, k, dt) : 0) /* more is no bend: he was put somewhere else */;
      this.by = this.yaw - y;
      this.pitch = damp(this.pitch, s.top > 2.2 ? -0.2 : -0.13, 1.6, dt);
    }
    this.yawWas = s.yaw;
    if (!ready) this.settle(dt);
    if (next.on && !s.vehicle && !this.seat) return this.fresh(dt, s, back);
    const E = !s.vehicle && this.mode === 'follow' ? this.eye : null,
      ek = E ? E.k : 0;
    if (this.view === 2 && E) {
      cam.position.copy(E.p);
      this.dry();
      this.look(this.lookYaw, this.lookPitch);
      this.setFov(E.fov, 0.05);
      this.snap = false;
      this.applyShake(dt);
      return;
    }
    if (this.view === 2 || this.seat) {
      const yaw = this.sy + back;
      cam.position.copy(s.head);
      cam.position.x += Math.sin(s.eyeYaw) * 0.12;
      cam.position.z += Math.cos(s.eyeYaw) * 0.12;
      cam.position.y += 0.07;
      this.dry();
      this.look(yaw, this.sp);
      this.setFov(damp(this.fov, s.vehicle ? 66 + Math.min(10, v * 0.35) * (1 - this.scope) - 30 * this.scope : 68 - 26 * this.scope, 6 + 8 * this.scope, dt), s.vehicle ? 0.12 : 0.2);
      this.base = this.fov;
      this.snap = false;
      this.applyShake(dt);
      return;
    }
    const yaw = this.sy + back,
      near = this.view === 0;
    // pivot: follows closely sideways, softly in height so that stairs and kerbs do not shake the view
    this.high = this.snap ? this.mount : damp(this.high, this.mount, 4, dt);
    const lens = s.vehicle ? 0 : this.scope,
      h = (s.up ?? 0) + this.high * 0.75 + s.aim * 0.14 + this.aimed.up * lens + (s.vehicle ? (s.bike ? 1.35 : Math.max(1.65, s.top + 0.35)) : 1.56 - s.crouch * 0.42);
    const acc = dt > 0 ? (v - this.lastSpeed) / dt : 0;
    this.lastSpeed = v;
    this.lag = damp(this.lag, s.vehicle ? Math.max(-0.5, Math.min(1.1, acc * (this.wild ? 0.12 : 0.07) + v * 0.012)) : 0, this.wild ? 4.5 : 3, dt);
    this.push = damp(this.push, this.wild ? Math.max(-1, Math.min(1, acc / 6)) : 0, 5, dt);
    _a.copy(s.pos).add(this.lean).add(this.frame.lean);
    _a.y += h;
    const p = this.follow;
    if (this.glide === 1) {
      this.shift.copy(this.pivot).sub(_a);
      p.copy(_a);
      this.goal.copy(_a); /* on foot nobody kept it */
    }
    if (this.snap || p.distanceToSquared(_a) > 25) p.copy(_a);
    else {
      /* as far behind him after a short picture as after a long one, or a car jumps on the screen each time the computer misses one */ const w = this.goal,
        kx = s.vehicle ? 32 : 24;
      p.x = trail(p.x, w.x, _a.x, kx, dt);
      p.z = trail(p.z, w.z, _a.z, kx, dt);
      p.y = trail(p.y, w.y, _a.y, s.vehicle ? 9.7 : 10.9, dt);
    }
    this.goal.copy(_a);
    _b.copy(this.pivot);
    this.pivot.copy(p).addScaledVector(this.shift, over);
    /* its way in the next moment */ if (dt > 0) _b.subVectors(this.pivot, _b).multiplyScalar(Math.min(1, 0.16 / dt));
    if (_b.lengthSq() > 4) _b.setLength(2);
    if (this.snap || this.glide === 1) _b.set(0, 0, 0);
    const pinch = !s.vehicle && this.clear < 1.3 && this.clear < this.dist + 0.3; /* squeezed against something: step out quickly */
    {
      const R = g.world.roomSound,
        to = R?.kind && !s.vehicle ? Math.max(0, Math.min(1, (7.5 - Math.min(R.w, R.d)) / 3.5)) : 0;
      this.inside = this.snap ? to : damp(this.inside, to, 2.6, dt);
    }
    if (s.vehicle && !s.bike && this.scope < 0.3) {
      this.hand = 1;
      if (--this.probe <= 0) {
        this.probe = 6;
        this.round(yaw, s);
      }
    } else if (s.vehicle || s.aim > 0.3 || this.scope > 0.3) {
      this.turnTo = this.liftTo = 0;
      this.hand = 1;
      if (lens > 0.3) this.choose(yaw, dt);
    } else if (--this.probe <= 0) {
      this.probe = pinch ? 2 : 6;
      const L = _b.length() * 1.6;
      this.soon.copy(this.pivot);
      if (L > 0.05) {
        _a.copy(_b).normalize();
        this.soon.addScaledVector(_a, this.sweep(this.pivot, _a, L));
      }
      this.avoid(yaw);
    }
    if (this.snap) {
      this.turn = this.turnTo;
      this.lift = this.liftTo;
      this.vd.v = this.vt.v = this.vl.v = 0;
    } else {
      const way = Math.abs(this.turnTo - this.turn),
        time = pinch ? 0.12 * Math.max(1, way * 2.2) : (s.vehicle ? (this.turnTo || this.liftTo ? 0.9 : 1.4) : 0.32) * Math.max(1, way);
      this.turn = ease(this.turn, this.vt, this.turnTo, time, dt);
      this.lift = ease(this.lift, this.vl, this.liftTo, time, dt);
    }
    const vy = yaw + this.turn,
      vp = Math.max(-1.2, this.sp - this.lift);
    _f.set(Math.sin(vy) * Math.cos(vp), Math.sin(vp), Math.cos(vy) * Math.cos(vp));
    const base = s.vehicle
      ? (s.bike ? 4.3 : Math.max(this.wild ? 5.8 : 6.3, s.len * 1.32)) * (near ? 0.8 : 1.08) -
        Math.min(this.wild ? 2.4 : 1.1, v * (this.wild ? 0.1 : 0.04)) /* fast: the view widens and the car stays as near, so the roadside rushes by */ +
        this.lag
      : (near ? 2.05 - 0.4 * this.inside : 3.5 - 1.55 * this.inside) +
        Math.min(0.45, v * 0.07) * (1 - this.inside) +
        s.aim * 0.55 +
        (s.far ?? 0) +
        this.frame.far;
    let want = base * (s.vehicle ? 1 : this.frame.tight) * (this.sp > 0.1 ? 1 - Math.min(0.45, (this.sp - 0.1) * 0.7) : 1);
    if (this.scope > 0.01) want += ((s.vehicle ? want * 0.8 : this.aimed.back) - want) * this.scope;
    want = this.want = want + (this.want0 - want) * over;
    this.side = ease(
      this.side,
      this.vs,
      s.vehicle ? 0 : (near ? 0.52 : this.aside + s.aim * 0.12) * (1 - lens) * this.hand + this.aimed.side * lens * this.over + this.beside,
      0.35 - 0.24 * this.scope,
      dt,
    );
    /* also free behind the place it wants, while it is still further away: then it can glide in instead of jumping */ const far = Math.max(
        want,
        this.snap ? 0 : Math.min(this.dist, 14),
      ),
      free = this.boom(vy, vp, (this.side * far) / want, far),
      car = this.car && free < far - 0.05,
      K = Math.hypot(this.side, want) / want;
    _r.copy(_l);
    /* a wall behind them stops it all the same */ const wall = car ? this.sweep(this.pivot, _r, far * K, this.ball, SOLID) / K : free;
    // feelers beside the boom ease the camera in before the wall arrives
    let soft = want;
    if (free >= want - 0.05)
      for (const a of [-0.32, 0.32]) {
        _a.copy(_l).applyAxisAngle(_u, a);
        const d = this.sweep(this.pivot, _a, want, this.feeler);
        if (d < want) soft = Math.min(soft, Math.max(d * 1.25, want * 0.72));
      }
    /* and what the view swings or walks behind in the next moment: it moves in before that is in between */
    const spin = dt > 0 && !this.snap ? wrap(vy - this.lastYaw) / dt : 0;
    this.lastYaw = vy;
    this.spin = damp(this.spin, spin, 20, dt);
    let ahead = want;
    if (!this.snap && !car && (Math.abs(this.spin) > 0.15 || _b.lengthSq() > 0.01)) {
      _a.copy(_r).applyAxisAngle(_u, Math.max(-0.6, Math.min(0.6, this.spin * 0.16)));
      _b.add(this.pivot);
      const L = want * K,
        d = this.sweep(_b, _a, L, this.feeler) / K;
      if (d < want - 0.05) ahead = Math.max(d - 0.1, 0.9);
    }
    const goal = Math.min(free, soft, want, ahead);
    if (this.snap) this.dist = goal;
    else if (free < this.dist - 0.01 && car) this.dist = ease(this.dist, this.vd, Math.min(free, want), 0.14 + Math.min(0.4, (this.dist - free) * 0.06), dt);
    else if (free < this.dist - 0.01)
      ((this.dist = Math.max(free < 0.5 ? free : 0.35, Math.min(this.dist, damp(this.dist, free, 45, dt), free + 0.12))), (this.vd.v = 0));
    else {
      const T = lens > 0.02 ? 0.09 : goal < this.dist || this.dist < 1.3 ? (ahead < want ? 0.1 : 0.2) : 0.5,
        left = goal - this.dist;
      /* coming fast it has to brake in time, or it runs past and stops dead at the end of its room */ this.dist = ease(
        this.dist,
        this.vd,
        goal,
        this.vd.v > 0 && left > 0 ? Math.max(0.04, Math.min(T, (2 * left) / this.vd.v)) : T,
        dt,
      );
    }
    this.clear = free;
    /* a wall in between: at once. A car: a moment later, and never into the hero's head. */ if (this.dist > free && !car) {
      this.dist = free;
      this.vd.v = Math.min(0, this.vd.v);
    }
    if (car) this.dist = Math.min(wall, Math.max(this.dist, 0.95));
    cam.position.copy(this.pivot).addScaledVector(_r, this.dist * K);
    const w = g.world;
    if (s.pos.y > w.heightAt(s.pos.x, s.pos.z) - 0.4) {
      const gy = w.heightAt(cam.position.x, cam.position.z) + 0.28;
      if (cam.position.y < gy) cam.position.y = gy;
    }
    this.dry();
    this.tilt = this.snap ? (s.vehicle ? 0.03 : 0) : damp(this.tilt, s.vehicle ? 0.03 : s.aim * 0.05, 6, dt);
    this.third.copy(cam.position);
    if (ek > 0) this.into(E!, cam.position);
    this.look(vy + this.off.yaw, vp - this.tilt + this.off.pitch);
    this.base = damp(
      this.base,
      s.vehicle
        ? (here.core ? 60 : 54) /* in a city a wide view made streets and houses look small */ + (this.wild ? Math.min(24, Math.max(0, v - 3) * 0.95) + this.push * 3 : Math.min(20, Math.max(0, v - 5) * 0.72)) * (1 - this.scope) - 26 * this.scope
        : 58 + 9 * this.inside + Math.max(0, v - 3.8) * 2.4 - s.aim * 3,
      4 + 9 * this.scope,
      dt,
    );
    let f = this.base + (this.aimed.fov - this.base) * lens;
    if (E) f += (E.fov - f) * ek;
    this.setFov(f, 0.2 - 0.15 * Math.min(1, ek * 1.6));
    this.snap = false;
    this.applyShake(dt);
  }
  /** The way from behind him into his eyes goes round beside his head, not through it. */
  into(E: { p: THREE.Vector3; k: number }, out: THREE.Vector3) {
    const k = E.k,
      y = this.lookYaw,
      s = 1.2 * k * k * (1 - k) * this.over;
    out.lerpVectors(this.third, E.p, k);
    out.x -= Math.cos(y) * s;
    out.z += Math.sin(y) * s;
    return out;
  }
  /** He leans out from behind a wall: how far he is from where he stands, and on which side the view goes with him. */ readonly lean = new THREE.Vector3();
  leanTo = 0;
  private base = 58;
  /** Which shoulder the view goes over while he aims: the one he chose, or the other when something stands there. */
  private choose(yaw: number, dt: number) {
    if ((this.overT -= dt) > 0) return;
    this.overT = 0.12;
    const L = this.aimed.back,
      room = (s: number) => this.boom(yaw, this.sp, this.aimed.side * s, L) / L,
      own = this.leanTo || this.shoulder,
      mine = room(own);
    if (this.over === own ? mine < 0.6 && room(-own) > mine + 0.3 : mine > 0.92) {
      this.over = this.over === own ? -own : own;
      this.overT = 0.5;
    }
  }
  /** Never below a lake: its surface can only be seen from above. */
  private dry() {
    const w = this.g.world;
    if (!w.atLakes) return;
    const c = this.g.camera.position,
      y = w.lakeLevel?.(c.x, c.z);
    if (y != null && c.y < y + 0.25) c.y = y + 0.25;
  }
  /** True when the camera sits so close that the hero would fill the screen. */
  /** Work looks out of his own eyes for a while. */ eyes = false;
  get tight() {
    if (next.on && !this.wasV && this.mode === 'follow')
      return this.eyes || (link.gun.body && this.own.k > 0) ? this.eyes : this.near < (this.own.k > 0 ? 0.5 : 0.42);
    return this.eyes || (this.mode === 'follow' && this.view !== 2 && this.dist < 0.75 && !(this.eye && this.eye.k > 0.3));
  }
  private look(yaw: number, pitch: number) {
    const c = this.g.camera;
    c.up.set(0, 1, 0);
    _l.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).add(c.position);
    c.lookAt(_l);
  }
  private setFov(f: number, near = 0.2) {
    this.fov = f;
    if (this.mode === 'follow') f += (this.g.settings.fov ?? 0) * Math.min(1, Math.max(0, (f - 12) / 46));
    const c = this.g.camera;
    if (Math.abs(c.fov - f) > 0.02 || c.near !== near) {
      c.fov = f;
      c.near = near;
      c.updateProjectionMatrix();
    }
  }
  private photoCam(dt: number, s: Subject, blocked: boolean) {
    const m = this.g.input.mouse,
      c = this.g.camera;
    this.ph += dt;
    if (!blocked) {
      this.zoomT = Math.max(1, Math.min(6, this.zoomT * Math.exp(-m.wheel * 0.16)));
      if (m.right) this.zoomT = Math.min(6, this.zoomT * Math.exp(dt * 1.4));
    }
    this.zoom = damp(this.zoom, this.zoomT, 8, dt);
    this.sy += wrap(this.yaw - this.sy) * (1 - Math.exp(-14 * dt));
    this.sp = damp(this.sp, this.pitch, 14, dt);
    c.position.copy(s.pos);
    c.position.y += 1.62 - s.crouch * 0.45 + Math.sin(this.ph * 1.3) * 0.006;
    this.dry();
    const sw = 0.0035;
    this.look(this.sy + Math.sin(this.ph * 0.9) * sw + Math.sin(this.ph * 2.3) * sw * 0.4, this.sp + Math.cos(this.ph * 1.1) * sw);
    this.setFov(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(29)) / this.zoom) * THREE.MathUtils.RAD2DEG);
    this.base = this.fov;
    if (m.leftHit && !blocked && this.age > 0.3) {
      this.age = 0;
      const dir = c.getWorldDirection(new THREE.Vector3());
      this.g.emit('photo', { pos: c.position.clone(), dir });
      this.onShot?.();
      this.shake(0.05, 0.12);
    }
  }
  private cine(dt: number) {
    const c = this.g.camera,
      inp = this.g.input;
    let s = this.shots[this.si];
    this.shot = true;
    {
      const h = this.g.player.position;
      if (h.distanceToSquared(this.gHero) > 2.25) this.gCut = true;
      this.gHero.copy(h);
    }
    if (!s) {
      if (!this.hold) this.release();
      return;
    }
    if (this.done && this.age > 0.35 && (inp.pressed('Space') || inp.pressed('Enter'))) {
      this.si = this.shots.length - 1;
      s = this.shots[this.si];
      this.st = s.dur;
    } else this.st += dt;
    while (this.st >= s.dur && this.si < this.shots.length - 1) {
      this.st -= s.dur;
      s = this.shots[++this.si];
    }
    const t = Math.min(1, this.st / Math.max(0.01, s.dur)),
      e = s.ease === 'linear' ? t : t * t * t * (t * (6 * t - 15) + 10);
    const L = (a: number[], b: number[] | undefined, i: number) => a[i] + ((b ?? a)[i] - a[i]) * e;
    c.position.set(L(s.from, s.to, 0), L(s.from, s.to, 1), L(s.from, s.to, 2));
    c.up.set(0, 1, 0);
    c.lookAt(L(s.look, s.lookTo, 0), L(s.look, s.lookTo, 1), L(s.look, s.lookTo, 2));
    const f = s.fov ?? 50;
    this.setFov(f + ((s.fovTo ?? f) - f) * e);
    this.base = this.fov;
    if (t >= 1 && this.si === this.shots.length - 1 && this.done) {
      if (this.hold) this.finish();
      else this.release();
    }
  }
  /** The last word on the picture of this frame: the glide between a scene and play, the push, the shake. The settings scale push and shake; at Off nothing of them is left. */
  private applyShake(dt: number) {
    const c = this.g.camera,
      S = Math.max(0, Math.min(1, this.g.settings.shake ?? 1)) * (next.on ? next.bob : 1);
    if (this.gl > 0) this.arrive(dt);
    this.shot = false;
    if (this.off.roll && !next.on) c.rotateZ(this.off.roll);
    let df = this.frame.fov * (1 - this.scope);
    if (this.kp.lengthSq() + this.kv.lengthSq() + this.kz * this.kz + this.kzv * this.kzv > 1e-9) {
      /* a spring that is stiff on the way out and soft on the way back */ for (let left = dt; left > 1e-5;) {
        const h = Math.min(left, 1 / 120);
        left -= h;
        let w = this.kp.dot(this.kv) >= 0 ? 28 : 12;
        this.kv.addScaledVector(this.kp, -w * w * h).multiplyScalar(1 / (1 + 2 * w * h));
        this.kp.addScaledVector(this.kv, h);
        w = this.kz * this.kzv >= 0 ? 28 : 12;
        this.kzv = (this.kzv - w * w * this.kz * h) / (1 + 2 * w * h);
        this.kz += this.kzv * h;
      }
      if (this.kp.lengthSq() < 1e-9 && this.kv.lengthSq() < 1e-6) {
        this.kp.set(0, 0, 0);
        this.kv.set(0, 0, 0);
      }
      if (Math.abs(this.kz) < 1e-3 && Math.abs(this.kzv) < 0.05) this.kz = this.kzv = 0;
      if (S > 0) {
        const k = S * (1 - 0.5 * this.scope);
        /* in the view's own axes: sideways turns and leans it, along it only moves it */ _k.copy(this.kp).applyQuaternion(_kq.copy(c.quaternion).invert());
        c.position.addScaledVector(this.kp, k);
        c.rotateY(-_k.x * 0.17 * k);
        c.rotateX(_k.y * 0.17 * k);
        c.rotateZ(-_k.x * 0.08 * k);
        df += this.kz * k;
      }
    }
    if (Math.abs(df) > 0.01) {
      c.fov += df;
      c.updateProjectionMatrix();
    }
    this.nt += dt;
    if (this.trauma <= 0) return;
    const a = (this.trauma * this.trauma * 0.5 + this.trauma * 0.25) * S,
      t = this.nt * 14;
    if (a > 0) {
      c.rotateX(noise(t, 1) * 0.03 * a);
      c.rotateY(noise(t, 2) * 0.03 * a);
      c.rotateZ(Math.max(-0.021, Math.min(0.021, noise(t * 0.8, 3) * 0.016 * a)));
      c.position.y += noise(t, 4) * 0.018 * a;
    }
    this.trauma = Math.max(0, this.trauma - this.decay * dt);
  }
  /** While he drives and the view follows by itself: in a slide it looks where the car goes, not where the nose points, and it tilts with the road on a climb and a descent. Loose ground at speed trembles a little in the picture, an eighth of a degree at most. */
  private ride(dt: number, s: Subject) {
    const c = this.g.player.vehicle as unknown as { slip?: number; fwd?: THREE.Vector3; surface?: string; spec?: { wild?: boolean }; land?: number } | null,
      v = Math.abs(s.speed);
    this.wild = !!c?.spec?.wild && s.vehicle;
    if (this.wild && c?.land) {
      if (this.mode === 'follow') this.kick(DOWN, c.land);
      c.land = 0;
    }
    if (!c || !s.vehicle || this.mode !== 'follow') return;
    if (this.idle > (this.mount ? 5 : 2) && v > 1.5) {
      const rev = this.rear > 1.6;
      if (!rev && s.speed > 4) this.yaw += 0.6 * Math.max(-0.6, Math.min(0.6, c.slip ?? 0)) * (1 - Math.exp(-(1.2 + Math.min(3.2, v * 0.16)) * dt));
      this.pitch += Math.max(-0.3, Math.min(0.3, c.fwd?.y ?? 0)) * (rev ? -0.5 : 0.5) * (1 - Math.exp(-1.6 * dt));
    }
    const m = this.g.input.mouse,
      calm = this.mount && (!this.wild || m.left || m.right);
    if (this.view !== 2 && v > 8 && !calm && this.scope < 0.01 /* never while he aims */)
      this.shake(Math.min(1, (v - 8) / 22) * (c.surface !== 'asphalt' && c.surface !== 'wood' ? 0.2 : 0.09) * (this.mount ? 0.6 : 1), 0.15);
  }
}
