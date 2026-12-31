import * as THREE from 'three';
import type { Rig } from '../actors/rig';
import { along } from '../actors/astride';
import { Onset } from '../actors/look/glide';
import type { Horse } from '../world/animals/horse';
/** How a rider gets into the saddle and sits in it: hands on horn and cantle, left foot into the stirrup, the right leg over the croup; then his hips go with the back of the horse and his hands with its head. */
const ss = THREE.MathUtils.smoothstep,
  { sin, cos, PI, max, min, abs } = Math,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0),
  wrap = (a: number) => Math.atan2(sin(a), cos(a));
/** Behind the saddle, for somebody who is taken along. */
const BACK = V(0, 1.6, -0.42);
const _a = V(),
  _b = V(),
  _c = V(),
  _h = V(),
  _q = new THREE.Quaternion(),
  _q2 = new THREE.Quaternion(),
  _e = new THREE.Euler();
/** Hips in the saddle; and on the way there, beside a standing horse: share of the way, place. */
const HIPS = V(0, 1.565, 0),
  WAY: [number, THREE.Vector3][] = [
    [0, V(0.66, 0.96, 0.02)],
    [0.2, V(0.6, 0.93, 0.02)],
    [0.46, V(0.4, 1.56, 0.04)],
    [0.62, V(0.24, 1.78, 0.05)],
    [0.8, V(0.03, 1.7, 0.02)],
    [1, HIPS],
  ];
/** The right foot swings back and over the croup, higher than the back of the saddle. */
const OVER: [number, THREE.Vector3][] = [
  [0.24, V(0.6, 0.09, -0.12)],
  [0.42, V(0.68, 0.78, -0.34)],
  [0.54, V(0.62, 1.42, -0.6)],
  [0.61, V(0.34, 1.76, -0.7)],
  [0.68, V(-0.06, 1.8, -0.7)],
  [0.78, V(-0.36, 1.36, -0.4)],
  [0.94, V(-0.33, 0.83, 0.1)],
];
/** Whoever sits there: the hero or somebody of the story. */
export interface Sitter {
  root: THREE.Object3D;
  /** where hips and feet of the hero are, and how fast they go */ reach?: { ends: readonly { p: THREE.Vector3; v: THREE.Vector3 }[] };
}
export class Seat {
  /** Both reins in the left hand, the right one free for a gun or a rope. */ one = false;
  private free = 0;
  h: Horse | null = null;
  /** 1 he gets on and off on the left of the horse, -1 on the right */ side = 1;
  yaw = 0;
  private y0 = 0;
  private hold = [V(), V()];
  private sits = false;
  private lag = V();
  private bob = 0;
  private vel = 0;
  private sway = 0;
  private pitch = 0;
  private lean = 0;
  private grip = 0;
  private P: Sitter | null = null;
  /** where his hips are, from the middle of the back */ hips: Readonly<THREE.Vector3> = HIPS;
  /** he sits behind the rider and holds on to him */ behind = false;
  private last = 0;
  private hy = 0.6;
  private onset = new Onset();
  private hero = false;
  start(P: Sitter, h: Horse, now: boolean, behind = false) {
    this.behind = behind;
    this.hips = behind ? BACK : HIPS;
    this.P = P;
    this.h = h;
    this.side = 1;
    this.y0 = h.position.y;
    this.sits = false;
    this.bob = this.vel = this.sway = this.pitch = this.lean = 0;
    this.last = 0;
    this.grip = now ? 1 : 0;
    this.lag.set(0, 0, 0);
    this.hero = !!P.reach;
    if (now || !P.reach) this.onset.stop();
    else this.onset.start(P.reach.ends, wrap(_e.setFromQuaternion(P.root.quaternion, 'YXZ').y - this.look(0)));
  }
  end(r?: Rig | null) {
    this.h = null;
    if (!r) return;
    r.footW[0] = r.footW[1] = r.palms[0].w = r.palms[1].w = r.bend = r.elbows = r.twist = 0;
    r.palms[0].elbow = r.palms[1].elbow = r.palms[0].on = r.palms[1].on = undefined;
    r.loose = r.still = false;
  }
  /** Beside the horse, on the ground. */
  ground(out: THREE.Vector3, far = 0.7) {
    return this.h!.at('spine2', _a.set(far * this.side, 0, 0.02), out);
  }
  /** For the camera and everything that asks where he is: under him, not up in the saddle. */
  feet(out: THREE.Vector3, u: number) {
    const h = this.h!,
      k = ss(u, 0.2, 0.8);
    this.ground(out);
    out.lerp(_b.copy(h.position), k);
    out.y = h.position.y + 0.78 * k;
    return out;
  }
  /** Which way his body looks. */
  look(u: number) {
    const h = this.h!;
    return (this.yaw = wrap(h.yaw - (PI / 2) * this.side * (1 - ss(u, 0.5, 0.82))));
  }
  private at(p: THREE.Vector3, out: THREE.Vector3) {
    return this.h!.at('spine2', _c.copy(p).setX(p.x * this.side), out);
  }
  pose(r: Rig, dt: number, u: number, off: boolean) {
    const h = this.h,
      P = this.P;
    if (!h || !P) return;
    const R = P.root,
      on = u >= 1,
      sit = ss(u, 0.62, 0.86),
      side = this.side;
    if (!this.sits && u > 0.6) {
      this.sits = true;
      void r.play('ride', { loop: true, fade: 0.45 });
    } else if (this.sits && off && u < 0.5) {
      this.sits = false;
      r.stop(undefined, 0.35);
    }
    const hip = r.local('Pelvis', _a),
      hy = hip.y > 0.05 ? hip.y : 0.6;
    this.hy = hy;
    const hx = hip.x,
      hz = hip.z;
    /* on the ground his own standing goes on under it, until the clip of the saddle has come */ const low = this.hero && u < 0.6;
    r.heading = this.hero && u < 0.84 ? this.look(u) : null;
    r.still = low;
    this.onset.step(dt);
    r.ikOn = 0;
    r.loose = true;
    r.speed = 0;
    r.crouch = 0;
    r.legYaw = 0;
    r.roll *= 1 - min(1, dt * 8);
    r.pitch *= 1 - min(1, dt * 8);
    // his weight: he rises to the trot, follows the canter with his hips, stands in the stirrups in a gallop and over a jump
    const v = abs(h.speed),
      acc = dt > 0 ? (h.speed - this.last) / dt : 0;
    this.last = h.speed;
    const jump = h.air !== null ? 1 : h.crouch,
      trot = h.gait === 1 ? 1 : 0,
      two = max(jump, h.gait === 3 ? 0.75 : h.gait === 2 ? 0.22 : 0),
      e = (k: number) => 1 - Math.exp(-k * dt);
    this.lean += (0.05 + 0.5 * two + 0.05 * trot - 0.012 * THREE.MathUtils.clamp(-acc, 0, 8) - this.lean) * e(5);
    const rise = (trot * 0.045 * (1 + sin(h.beat * 2 * PI)) + two * 0.1) * sit;
    this.bob += (rise - this.bob) * e(16);
    // seat in the world; the hips take up most of the pitching of the back
    const seat = u < 1 ? along(WAY, u, null, _b) : _b.copy(this.hips);
    this.at(seat, _b);
    const y = this.look(u);
    h.turned('spine2', _q);
    _e.setFromQuaternion(_q, 'YXZ');
    this.pitch += (_e.x * 0.45 - this.pitch) * e(14);
    this.sway += (_e.z * 0.75 - this.sway) * e(12);
    R.quaternion.setFromEuler(_e.set(this.pitch * sit, y + this.onset.turn, this.sway * sit, 'YXZ'));
    this.onset.from(0, _b);
    _b.y += this.bob;
    R.position.copy(_b).sub(_c.set(hx, hy, hz).applyQuaternion(R.quaternion));
    R.updateMatrixWorld();
    if (this.behind) return this.cling(r);
    // over the horn on the way up, upright or forward in the saddle
    r.bend = u < 1 ? 0.12 * ss(u, 0, 0.15) * (1 - ss(u, 0.84, 1)) + 0.5 * ss(u, 0.3, 0.52) * (1 - ss(u, 0.74, 0.96)) + this.lean * ss(u, 0.9, 1) : this.lean;
    r.twist = THREE.MathUtils.clamp(h.spin * 0.18, -0.2, 0.2) * sit;
    r.elbows = 0.25 * sit;
    // feet: the near one in the stirrup first, the far one over the croup
    for (let i = 0; i < 2; i++) {
      const near = i === (side > 0 ? 0 : 1),
        T = r.footT[i];
      h.stirrup(i, _b);
      _b.y += 0.095;
      _a.set(0, 0, -0.07).applyQuaternion(_q2.setFromAxisAngle(UP, h.yaw));
      _b.add(_a);
      if (near) {
        const k = ss(u, 0.05, 0.22);
        if (k < 1) {
          this.at(_h.set(0.62, 0.09, 0.14), _c);
          T.copy(_c).lerp(_b, k);
          T.y += sin(PI * k) * 0.22;
        } else T.copy(_b);
      } else if (u < 0.24) this.at(_h.set(0.62, 0.09, -0.12), T);
      else this.at(along(OVER, u, null, _h), T).lerp(_b, ss(u, 0.84, 1));
      R.worldToLocal(this.onset.from(1 + i, T));
      r.footW[i] = low || u >= 0.05 ? 1 : ss(u, 0, 0.05);
    }
    /* down again his steps go on from where his feet are */ if (low && off && u < 0.2) r.plants = u < 0.05 ? 2 : 1;
    // hands: horn and cantle, then the reins
    this.free += ((this.one && u >= 1 ? 1 : 0) - this.free) * e(7);
    const take = ss(u, 0.8, 0.98),
      w0 = u > (off ? 0.1 : 0.03) ? 1 : 0;
    _q2.copy(R.quaternion).invert();
    for (let i = 0; i < 2; i++) {
      const o = r.palms[i],
        x = i ? -1 : 1,
        near = i === (side > 0 ? 0 : 1);
      r.handW[i] = 0;
      o.w = i ? w0 * (1 - this.free) : w0;
      o.dir = 1;
      o.on = i && this.one ? undefined : !w0 ? null : take > 0.3 ? 'rein' : near ? 'horn' : u < 0.6 ? 'cantle' : 'pommel';
      const g = this.hold[i];
      if (take < 1) {
        if (near) {
          this.at(_h.set(0.03, 1.66, 0.33), g);
        } else {
          /* round his own shoulder, not through it */ const wide = off ? 0 : 0.3 * sin(PI * min(1, max(0, u - 0.03) / 0.24));
          this.at(_h.set(0.06 + 0.4 * wide, 1.63, (u < 0.6 ? -0.2 : 0.3) - wide), g);
        }
      }
      if (take > 0) {
        this.rein(i, _b);
        if (take < 1) g.lerp(_b, take);
        else g.copy(_b);
      }
      R.worldToLocal(o.p.copy(g));
      o.f.set(-x * 0.28 * take, -0.18 - 0.4 * (1 - take), 0.94).normalize();
      o.n.set(-x * (0.35 + 0.6 * take), -(1 - 0.65 * take), -0.12).normalize();
      o.grip = 0.75 + 0.25 * take;
      (o.elbow ??= V()).set(x * 0.45, -1, -0.45);
    }
    void on;
    void cos;
  }
  /** Legs down along the flanks, arms round the one in front. */
  private cling(r: Rig) {
    const R = this.P!.root;
    r.bend = 0.1 + this.lean * 0.8;
    r.twist = 0;
    r.elbows = 0.2;
    _q2.copy(R.quaternion).invert();
    for (let i = 0; i < 2; i++) {
      const x = i ? -1 : 1,
        o = r.palms[i];
      this.at(_h.set(0.33 * x, 0.93, -0.3), _b);
      R.worldToLocal(r.footT[i].copy(_b));
      r.footW[i] = 1;
      r.handW[i] = 0;
      o.w = 1;
      o.dir = 1;
      o.grip = 0.35;
      this.at(_h.set(0.13 * x, 1.78, 0.02), _b);
      R.worldToLocal(o.p.copy(_b));
      o.f.set(-x * 0.55, 0.05, 0.83).normalize();
      o.n.set(-x * 0.83, 0, -0.55).normalize();
      (o.elbow ??= V()).set(x * 0.6, -0.8, -0.3);
    }
  }
  /** Where a hand holds its rein: over the horn, giving with the nod of the head, back when he pulls. */
  private rein(i: number, out: THREE.Vector3) {
    const h = this.h!,
      x = i ? -1 : 1,
      nod = h.joint('head', _c).y - h.position.y - 1.7;
    return h.at('spine2', _h.set(0.075 * x * (1 - this.free), 1.68 + 0.05 * h.rein, 0.4 - 0.13 * h.rein + 0.1 * THREE.MathUtils.clamp(-nod, -0.2, 0.5)), out);
  }
  /** The reins go to his fists as soon as he has taken them. */
  reins(h: Horse, u: number) {
    h.hands = u > 0.9 ? [this.hold[0], this.free > 0.5 ? this.hold[0] : this.hold[1]] : null;
    h.foot(0, u > 0.2 ? 0 : 0, 0);
    if (u > 0.94) h.foot(1, 0, 0);
  }
  after(r: Rig, u: number) {
    void r;
    void u;
  }
}
