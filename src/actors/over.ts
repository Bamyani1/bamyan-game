// Getting over things: which wall he can take, the climb itself, the jump and the landing. No clip fits, because it depends on where the wall is: the feet and hands go to real places and the body follows.
import { barred } from '../city/holy';
import * as THREE from 'three';
import { G, RAPIER, SOLID, groups } from '../core/physics';
import { next } from '../core/next';
import { PACE } from '../combat/view/link';
import type { Hero } from './player';
import type { KeyBone, Rig } from './rig';
import { aj } from '../ajian/aj';
import { Leap } from './leap';
import { ShutIn } from './shut';
import { surface } from './ground';

/** the body in the way of things: a capsule, its radius and half its straight part; and how fast he falls, m/s² */ export const R = 0.28,
  HH = 0.58,
  GRAV = 13.5;
/** the highest edge he can pull himself up to */ const REACH = 2.05;
/** what he can climb: walls, and what is drawn before them, cars and loose things */ const THINGS = SOLID | G.FACE | G.PROP | G.VEHICLE,
  STRAIGHT = { x: 0, y: 0, z: 0, w: 1 };
/** a jump lifts him this far, m; and the steepest ground that carries him, as the height of its normal: 50 degrees, as in the hero's own walk */ const LEAP = 0.84,
  FLAT = 0.64;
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
  _v = V(),
  _w = V(),
  _d = V(),
  DOWN = new THREE.Vector3(0, -1, 0);

/** From A to B in an arc whose middle passes at the height `over`. */
const arc = (A: THREE.Vector3, B: THREE.Vector3, over: number, k: number, out: THREE.Vector3, late = 1) => {
  const c = Math.max(2 * over - (A.y + B.y) / 2, (A.y + B.y) / 2);
  out.lerpVectors(A, B, k);
  k = Math.pow(k, late);
  const i = 1 - k;
  out.y = i * i * A.y + 2 * i * k * c + k * k * B.y;
  return out;
};

/** Through heights `ys` at the times `xs`, without a stop on the way and without going past them. `m0` and `m1`: how steep it begins and ends. */
function path(x: number, xs: number[], ys: number[], m0 = 0, m1 = 0) {
  const n = xs.length - 1;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n]) return ys[n];
  let i = 0;
  while (x > xs[i + 1]) i++;
  const d = (k: number) => (ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]),
    m = (k: number) => {
      if (k === 0) return m0 * d(0) > 0 ? Math.sign(m0) * Math.min(Math.abs(m0), 2.6 * Math.abs(d(0))) : 0;
      if (k === n) return m1 * d(n - 1) > 0 ? Math.sign(m1) * Math.min(Math.abs(m1), 2.6 * Math.abs(d(n - 1))) : 0;
      const a = d(k - 1),
        b = d(k);
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    },
    w = xs[i + 1] - xs[i],
    t = (x - xs[i]) / w,
    q = 1 - t;
  return ys[i] * q * q * (1 + 2 * t) + ys[i + 1] * t * t * (3 - 2 * t) + m(i) * w * t * q * q - m(i + 1) * w * t * t * q;
}

/** Up the wall and over its edge, no higher than it takes: first up, then in. `back`, 0..1: the foot comes from behind him, as in a run, and goes under his hip before it rises. */
const rim = (A: THREE.Vector3, B: THREE.Vector3, over: number, k: number, out: THREE.Vector3, back = 0) => {
  const q = 0.2 * back;
  out.lerpVectors(A, B, ease((k - 0.2 * (1 - back)) / (0.8 + q)));
  out.y = A.y + (over - A.y) * ease((k - q) / (0.75 - q * 0.6)) + (B.y - over) * ease((k - 0.75) / 0.25);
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
/** Metres of the one who climbs: his hips over his soles as he stands, the longest his leg and his arm get. */
export interface Build {
  hip: number;
  leg: number;
  arm: number;
}
export const build = (r: Rig): Build => {
  const long = (...l: KeyBone[]) => l.reduce((n, k) => n + r.def.bones[r.key[k]].pos.length(), 0) * r.bs * r.root.scale.y,
    leg = long('L_Calf', 'L_Foot');
  return { hip: r.lib.ankle * r.bs * r.root.scale.y + leg * 0.99, leg: leg * 0.985, arm: long('L_Forearm', 'L_Hand') };
};
/** up to this height he steps up with one foot, from there the wall carries his feet first, m */ const STEP = 0.82;
/** the elbows point back and out while he pulls and presses */ const ELBOW = [
  new THREE.Vector3(0.6, -0.3, -0.74),
  new THREE.Vector3(-0.6, -0.3, -0.74),
];
/** Where a foot stands: from when it is on its way there, when it is there, metres past the edge, the height, and whether that is the face of the wall. */
interface Hold {
  go: number;
  at: number;
  x: number;
  y: number;
  wall?: boolean;
}
/** Hips and back on their way up: moments from 0 to 1, metres past the edge, metres over it, and how far he leans forward. */
interface Way {
  u: number[];
  x: number[];
  y: number[];
  lean: number[];
  /** the hands are on the edge from, until */ hands: [number, number];
  /** of the front foot and of the other one */ feet: [Hold[], Hold[]];
}
/** Over a low wall with a foot and a hand on it, onto a ledge, or up a wall as high as he can reach. */
export class Climb {
  /** how fast he goes on behind it, m/s, if it knows that itself */ goes?: number;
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
  /** where they were, and for how long they are led */ private was: ({
    p: THREE.Vector3;
    f: THREE.Vector3;
    n: THREE.Vector3;
    w: number;
    grip: number;
  } | null)[] = [null, null];
  private led = 0;
  private way: Way;
  /** where each foot was when it let go of its last hold */ private left: [THREE.Vector3, THREE.Vector3] = [V(), V()];
  private tilt = [0, 0];
  /** how far each knee is turned out, to have room before the wall */ private open = [0, 0];
  /** how far each hand has let go of the edge */ private loose = [0, 0];
  private on = [false, false, true, true];
  constructor(
    public e: Edge,
    private b: Build,
  ) {
    const h = (this.h = e.top - e.from.y),
      run = Math.min(5, e.speed);
    this.high = h > 1.15;
    this.dur =
      h > STEP ? 0.7 + 0.42 * h + 0.35 * Math.max(0, e.top - e.to.y - 0.7) : e.over ? 0.66 + 0.3 * h - 0.03 * run : 0.5 + 0.5 * h - 0.025 * run;
    this.way = this.plan();
    this.side.set(e.dir.z, 0, -e.dir.x);
  }
  /** The hips go where hands and feet can carry them. */
  private plan(): Way {
    const { e, h } = this,
      d = -Math.hypot(e.edge.x - e.from.x, e.edge.z - e.from.z),
      end = Math.hypot(e.to.x - e.edge.x, e.to.z - e.edge.z),
      hip = this.b.hip,
      low = hip - h,
      last = e.to.y - e.top,
      k = clamp((h - 0.36) / 0.7),
      far = Math.max(-0.3 - 0.2 * k, d - 0.12) /* up to the wall, or a little back from it to have room for the knee */,
      on = Math.min(0.15, e.thick / 2),
      fast = clamp((e.speed - 1.5) / 2.5),
      /* out of a run the foot comes from further back */ first = 0.32 + 0.08 * fast,
      /* low, or in a run, he needs no hand */ touch = h < 0.72 || fast > 0.5 ? 9 : 0.28;
    if (e.over && h <= STEP)
      /* a foot on top of it, and down on the other side */ return {
        u: [0, first, first + 0.2, 0.74, 1],
        x: [d, far * 0.85, on - 0.12, on + 0.32, end],
        y: [low, low - 0.02 + 0.14 * fast, Math.max(low + 0.12, 0.52), Math.max(0.5, hip + last), hip + last],
        lean: [0, 0.3 + 0.5 * k, 0.45 + 0.4 * k, 0.3, 0.05],
        hands: [touch, 0.48],
        feet: [
          [
            { go: 0, at: first, x: on, y: 0 },
            { go: 0.68, at: 1, x: end + 0.22, y: last },
          ],
          [{ go: first + 0.04, at: 0.86, x: end - 0.08, y: last }],
        ],
      };
    if (h <= STEP)
      /* one high step, the hands beside the foot */ return {
        u: [0, first, first + 0.2, 0.78, 1],
        x: [d, far, -0.18 - 0.08 * k, 0.16, end],
        y: [low, low - 0.03 - 0.03 * k + 0.13 * fast, low + h * 0.26, hip - 0.2 - 0.1 * k, hip],
        lean: [0, 0.3 + 0.6 * k, 0.4 + 0.7 * k, 0.25 + 0.4 * k, 0],
        hands: [touch, 0.52],
        feet: [[{ go: 0, at: first, x: 0.15, y: 0 }], [{ go: 0.46, at: 0.94, x: end, y: 0 }]],
      };
    /* close along the wall while the arms pull, the belly to the edge, the chest over it, and up over the front foot */
    const tall = clamp((h - 1.75) / 0.3),
      /* low, he bends down to it */ short = clamp((1.15 - h) / 0.3),
      y1 = low - 0.06 + 0.2 * tall,
      y2 = Math.max(-0.42, y1 + 0.08),
      y3 = Math.max(-0.02, y2 + 0.1);
    return {
      u: [0, 0.17, 0.4, 0.58, 0.72, 0.88, 1],
      x: [d, Math.max(d, -0.42), -0.36, -0.34, -0.24, e.over ? end * 0.55 : 0.2, end],
      y: [low, y1, y2, y3, Math.max(0.27, y3 + 0.05), e.over ? 0.4 : hip - 0.2, hip + last],
      lean: [0, 0.1 + 0.5 * short, 0.22 + 0.55 * short, 0.9, 1.05, e.over ? 0.8 : 0.5, 0],
      hands: [0.17 + 0.07 * tall, 0.8],
      feet: [
        [
          { go: 0.05, at: 0.2, x: -0.15, y: Math.max(0.2 - h, y1 - 0.52), wall: true },
          { go: 0.5, at: 0.68, x: on, y: 0 },
          ...(e.over ? [{ go: 0.86, at: 1, x: end + 0.08, y: last }] : []),
        ],
        [
          { go: 0.24, at: 0.4, x: -0.15, y: Math.max(0.3 - h, y2 - 0.56), wall: true },
          { go: 0.74, at: e.over ? 1 : 0.96, x: end, y: last },
        ],
      ],
    };
  }
  /** Where he is, at the time u from 0 to 1. */
  at(u: number, out: THREE.Vector3) {
    const W = this.way,
      { edge, dir, top, speed } = this.e;
    return out
      .copy(edge)
      .addScaledVector(dir, path(u, W.u, W.x, speed * this.dur, speed > 1 ? this.dur : 0))
      .setY(top + path(u, W.u, W.y) - this.b.hip);
  }
  private spot(ahead: number, side: number, y: number, out: THREE.Vector3) {
    const { edge, dir } = this.e;
    return out
      .copy(edge)
      .addScaledVector(dir, ahead)
      .addScaledVector(this.side, side)
      .setY(y + this.ankle);
  }
  /** Foot i below its hip; true while it stands or pushes on something. */
  private tread(i: number, u: number, hip: THREE.Vector3, out: THREE.Vector3) {
    const H = this.way.feet[i === this.lead ? 0 : 1],
      { e } = this,
      s = i ? -0.11 : 0.11;
    let k = -1;
    while (k + 1 < H.length && u >= H[k + 1].at) k++;
    const n = H[k + 1];
    if (k < 0) out.copy(this.foot![i]);
    else this.spot(H[k].x, s, e.top + H[k].y, out);
    if (n && u >= n.go) {
      const f = (u - n.go) / (n.at - n.go),
        w = Math.sin(Math.PI * f),
        A = _d.copy(this.left[i]);
      this.spot(n.x, s, e.top + n.y, _c);
      const over = e.top + this.ankle + 0.07,
        under = k < 0 || H[k].wall;
      if (under && !n.wall && i !== this.lead) {
        /* from the ground or the wall over the edge: up behind it, across when the toes are higher, and down */ const a = _c.dot(e.dir) - n.x,
          from = A.dot(e.dir) - a,
          back = Math.min(from, -0.17),
          down = n.y < 0 ? 0.68 : 0.76;
        out.lerpVectors(A, _c, ease((f - 0.36) / 0.64));
        out.addScaledVector(e.dir, a + from + (back - from) * ease(f / 0.36) + (n.x - back) * ease((f - 0.36) / 0.64) - out.dot(e.dir));
        out.y = A.y + (over - A.y) * ease(f / 0.55) + (_c.y - over) * ease((f - down) / (1 - down));
      } else if (n.wall || Math.abs(_c.y - A.y) < 0.3) arc(A, _c, Math.max(A.y, _c.y) + (n.wall ? 0 : 0.08), ease(f), out);
      else if (!under) {
        /* down off the top of it */ out.lerpVectors(A, _c, ease(f));
        out.y = A.y + 0.04 * w + (_c.y - A.y) * ease((f - 0.28) / 0.72);
      } else rim(A, _c, over, f, out, k >= 0 ? 0 : clamp((hip.dot(e.dir) - A.dot(e.dir)) / 0.35));
      /* the leg swings out to the side and round the hip, not through it */ out.addScaledVector(
        this.side,
        (i ? -1 : 1) * (n.wall ? 0.03 : 0.17) * w,
      );
      if (out.y < e.top + this.ankle) out.addScaledVector(e.dir, -0.05 * w);
      const r = _w.copy(out).sub(hip),
        near = 0.4 * this.b.leg,
        l = r.length();
      if (l < near || l > this.b.leg) out.copy(hip).addScaledVector(r, (l < near ? near : this.b.leg) / Math.max(l, 1e-3));
      this.tilt[i] = n.wall ? 0.75 * f : this.tilt[i] * (1 - f) - 0.25 * w;
      return false;
    }
    /* higher than the leg is long: on the ground the heel comes up, on the wall the foot climbs along */ const flat = Math.hypot(
        hip.x - out.x,
        hip.z - out.z,
      ),
      least = hip.y - Math.sqrt(Math.max(0.01, this.b.leg ** 2 - flat * flat)),
      lift = Math.max(0, least - out.y),
      wall = k >= 0 && !!H[k].wall;
    out.y += lift;
    this.left[i].copy(out);
    this.tilt[i] = wall ? 0.75 : -Math.min(0.8, 6 * lift);
    return wall || lift < 0.12;
  }
  /** Feet and hands for this picture. Returns false when nothing is left to hold. */
  pose(r: Rig, root: THREE.Object3D, u: number, dt: number) {
    const { e } = this,
      W = this.way;
    root.updateMatrixWorld();
    if (!this.foot) {
      this.foot = [r.bone('L_Foot', V()), r.bone('R_Foot', V())];
      this.left = [this.foot[0].clone(), this.foot[1].clone()];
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
      const come = Math.min(1, u * 12 + 0.25);
      if (e.speed > 1.5 && come < 1)
        this.left[i].copy(r.bone(i ? 'R_Foot' : 'L_Foot', this.foot[i])); /* a foot still on its way is caught, not pulled back */
      this.on[2 + i] = this.tread(i, u, root.localToWorld(r.local(i ? 'R_Thigh' : 'L_Thigh', _v)), _b);
      root.worldToLocal(r.footT[i].copy(_b));
      r.footTilt[i] = this.tilt[i] * keep;
      const H = this.way.feet[i === this.lead ? 0 : 1],
        wide = H.some((q, j) => q.wall && u >= q.go && u < (H[j + 1].go + H[j + 1].at) / 2) ? 0.95 : 0;
      this.open[i] += (wide - this.open[i]) * (1 - Math.exp(-14 * dt));
      r.kneeOut[i] = this.open[i] * keep;
      r.footW[i] = come * keep;
      this.hand(r, root, i, u, dt);
    }
    this.led += dt;
    this.mine = true;
    r.bow(path(u, W.u, W.lean));
    return true;
  }
  /** Both hands on the edge, if it is high enough for them, for as long as his arms reach it; then they push off, and on the front knee, until he stands. */
  private hand(r: Rig, root: THREE.Object3D, i: number, u: number, dt: number) {
    const [from, until] = this.way.hands,
      o = r.palms[i];
    const low = from > 1;
    if (!this.mine) this.was[i] = o.w > 0.01 ? { p: o.p.clone(), f: o.f.clone(), n: o.n.clone(), w: o.w, grip: o.grip } : null;
    root.worldToLocal(this.spot(0.06, i ? -0.24 : 0.24, this.e.top + 0.015 - this.ankle, _a));
    const far = r.local(i ? 'R_UpperArm' : 'L_UpperArm', _c).distanceTo(_a);
    if (low) this.loose[i] = 1;
    else if (u > until || (u > from + 0.1 && this.on[i] && far > this.b.arm + 0.035)) this.loose[i] = Math.min(1, this.loose[i] + dt / 0.22);
    const l = ease(this.loose[i]),
      /* too far away for it yet, the hand only goes that way */ w =
        (low ? 0.7 * part(u, 0.1, 0.4) : part(u, 0, from) * (l ? 1 : 1 - part(far, this.b.arm + 0.05, this.b.arm + 0.4))) * (1 - part(u, 0.8, 1));
    this.on[i] = w > 0.95 && l === 0;
    r.local('Pelvis', _w);
    o.p.lerpVectors(_a, _c.set(_w.x + (i ? -0.2 : 0.2), _w.y + 0.12, _w.z + 0.34), l);
    o.f.set(i ? 0.25 : -0.25, 0.1 - 0.5 * l, 1).normalize();
    o.n.set(0, -1, 0.1).normalize();
    o.dir = 1 - 0.6 * l;
    o.grip = 0.12 + 0.2 * l;
    o.elbow = ELBOW[i];
    o.w = w;
    const b = this.was[i],
      k = ease(this.led / 0.17);
    if (!b || k >= 1) return;
    /* the hand was up already, in a greeting or at a gun: it goes on from there and doesn't drop first */ o.w = b.w + (w - b.w) * k;
    o.p.lerpVectors(b.p, _c.copy(o.p), k);
    o.f.lerpVectors(b.f, _c.copy(o.f), k).normalize();
    o.n.lerpVectors(b.n, _c.copy(o.n), k).normalize();
    o.grip = b.grip + (0.12 - b.grip) * k;
  }
  /** Which hands and feet hold him in this picture: left and right hand, left and right foot. */
  holds() {
    return this.on;
  }
  free(r: Rig) {
    r.footW[0] = r.footW[1] = r.handW[0] = r.handW[1] = r.footTilt[0] = r.footTilt[1] = r.kneeOut[0] = r.kneeOut[1] = 0;
    if (this.mine) {
      r.palms[0].w = r.palms[1].w = 0;
      r.palms[0].elbow = r.palms[1].elbow = undefined;
    }
    this.mine = false;
  }
}

/** Walls, jumps and landings: what stands in front of him that he can get over, and how he gets there. It knows the hero and leads his body while he climbs. */
export class Over {
  constructor(private h: Hero) {}
  air = 0;
  fallV = 0;
  private jumpBuf = 0;
  private jumpT = -1;
  vault: Climb | null = null;
  hang: Climb | null = null;
  private feel = 0;
  private felt = false;
  /** Hands, feet or a knee on something, for whoever makes it heard. */
  touch(kind: 'vault' | 'climb' | 'land' | 'kneel' | 'slide', hard: number) {
    if (next.on)
      this.h.g.emit('body:move', {
        kind,
        pos: this.h.position.clone(),
        surface: this.h.wade ? 'water' : surface(this.h.g, this.h.p),
        hard: clamp(hard),
      });
  }
  land(v: number) {
    this.h.g.emit('player:land', { speed: v });
    this.h.camera.own.land(v);
    this.touch('land', (v - 1.5) / 7);
    const r = this.h.rig,
      T = this.legs,
      more = T ? T.land(v / T.size) : -1;
    this.h.knees.land(more < 0 ? v : more);
    if (v > 9.4) this.h.damage((v - 9.4) * 11);
    if (this.h.state === 'dead' || this.h.limp) return;
    if (v > 10.5) {
      this.h.stun = 0;
      this.h.down = 0;
      this.h.knock(_w.copy(this.h.p).add(_d.set(Math.sin(this.h.yaw), 0, Math.cos(this.h.yaw))), 0.5);
      this.h.camera.shake(0.8, 0.4);
      return;
    }
    /* lying, or in a scene: that clip goes on */ if (this.h.down > 0 || this.h.busy) return;
    if (r && v > 5.9 && this.h.s > 2.2 && !this.h.load && aj.trip?.(this.h, r, 'land', this.h.s)) return;
    if (more >= 0) {
      /* a hard landing takes some of his run */ const k = 1 - clamp((v - 4.5) * 0.09, 0, 0.4);
      this.h.mx *= k;
      this.h.mz *= k;
      this.h.s *= k;
      if (v > 6.6) this.h.camera.shake(0.4, 0.25);
      return;
    }
    if (v > 6.6) {
      this.h.stun = 0.38;
      this.h.s *= 0.3;
      r?.play('land', { fade: 0.05, speed: 1.15 });
      this.h.camera.shake(0.4, 0.25);
    } else if (this.h.s < 1) r?.play('land', { fade: 0.06, speed: 1.6, from: 0.05, fadeOut: 0.3 });
    else r?.stop(false, 0.16);
  }
  /** the height of the last ground that carried him, or how far he has slid down since: a jump off anything else goes no higher than one from there */ private sure = 1e9;
  /** The highest thing under him that is flat enough to stand on, or null. A steep slope, a wall or a crack that he only touches stops his fall but does not carry him. */
  private floor() {
    const p = this.h.p;
    let y: number | null = null;
    for (let i = 0; i < 17 && (y === null || y < p.y - 0.12); i++) {
      const r = i === 0 ? 0 : i < 9 ? 0.13 : 0.25,
        t = this.h.g.physics.raycast(_v.set(p.x + r * Math.sin(i * 0.7854), p.y + 0.4, p.z + r * Math.cos(i * 0.7854)), DOWN, 0.8, THINGS);
      if (t && t.dist > 0.15 && t.normal.y > FLAT && (y === null || t.point.y > y)) y = t.point.y;
    }
    return y;
  }
  private feet() {
    const y = this.floor(),
      p = this.h.p.y;
    this.sure = Math.min(p, y === null ? this.sure : y + 0.12);
  }
  /** What stops him, but no car that moves. */
  private stops(o: THREE.Vector3, dir: THREE.Vector3, max: number) {
    const h = this.h.g.physics.raycast(o, dir, max, THINGS);
    if (h && h.collider.collisionGroups() >>> 16 === G.VEHICLE) {
      const v = h.collider.parent()?.linvel();
      if (v && Math.hypot(v.x, v.y, v.z) > 0.3) return null;
    }
    return h;
  }
  /** What he can climb or step over from p, looking that way, at the speed s. */
  private wall(p: THREE.Vector3, yaw: number, s: number, least = 0.36): Edge | null {
    const d = _d.set(Math.sin(yaw), 0, Math.cos(yaw)),
      range = R + 0.45 + s * 0.17,
      seen: number[] = [];
    // the front of it: a wall, or only the plate of a table or the sill of a car
    for (const y of [0.42, 0.8, 0.6, 0.72, 1, 1.3]) {
      const h = this.stops(_v.set(p.x, p.y + y, p.z), d, range);
      if (h && Math.abs(h.normal.y) < 0.5 && -(h.normal.x * d.x + h.normal.z * d.z) > 0.55 && !seen.some((q) => Math.abs(q - h.dist) < 0.06))
        seen.push(h.dist);
    }
    for (const q of seen.sort((a, b) => a - b))
      /* the foot of an earth wall stands out before its top */ for (const k of [0, 0.15]) {
        const e = this.edge(p, d, q + k, s, least);
        if (e) return e;
      }
    return null;
  }
  /** The top of what stands at the distance `far`, and where he ends. */
  private edge(p: THREE.Vector3, d: THREE.Vector3, far: number, s: number, least: number): Edge | null {
    const P = this.h.g.physics,
      hx = p.x + d.x * far,
      hz = p.z + d.z * far;
    // the top: looked for from just above a low wall first, so that a roof does not hide it; then as high as his hands reach
    const down = (k: number, y = 1.7) => P.raycast(_v.set(hx + d.x * k, p.y + y, hz + d.z * k), DOWN, y + 2.8, THINGS);
    let from = 1.7,
      t = down(0.16);
    if (!t || t.dist < 0.02 || from - t.dist > 1.15) {
      from = REACH + 0.25;
      t = down(0.16, from);
      if (!t || t.dist < 0.2) return null;
    }
    if (t.normal.y < 0.75) return null;
    /* over it, but he does not stand on it */ const bare = !!((t.collider.collisionGroups() >>> 16) & G.BARE);
    const ht = from - t.dist,
      top = p.y + ht;
    if (ht < least || ht > REACH || (from === 1.7 && t.dist < 0.02)) return null;
    if (P.raycast(_v.set(p.x, top + 0.45, p.z), d, far + 1.1, THINGS)) return null;
    if (P.raycast(_v.set(p.x, p.y + 1, p.z), _w.set(0, 1, 0), Math.max(1.25, ht + 0.7))) return null;
    let thick = 0.16;
    while (thick < 1) {
      const q = down(thick + 0.1, from);
      if (!q || p.y + from - q.dist < top - 0.2) break;
      thick += 0.1;
    }
    const beyond = Math.max(1, thick + 0.5),
      f = down(beyond, from),
      fy = f ? p.y + from - f.dist : -1e9;
    /* where he ends there must be something to stand on, and not only the rim of a slope */ const on = down(0.42, from);
    const over = ht <= 1.15 ? !!f && fy < top - 0.3 && fy > p.y - 1.6 : thick < 0.45;
    const ends = (over: boolean): Edge | null => {
      if (!over && (bare || !on || on.normal.y < FLAT || Math.abs(p.y + from - on.dist - top) > 0.35)) return null;
      const b = !over
        ? new THREE.Vector3(hx + d.x * 0.42, p.y + from - on!.dist, hz + d.z * 0.42)
        : ht <= 1.15
          ? new THREE.Vector3(hx + d.x * beyond, fy, hz + d.z * beyond)
          : new THREE.Vector3(hx + d.x * (thick + 0.36), Math.max(fy, top - 0.75), hz + d.z * (thick + 0.36));
      if (
        P.world.intersectionWithShape(
          { x: b.x, y: b.y + HH + R + 0.1, z: b.z },
          STRAIGHT,
          new RAPIER.Capsule(HH * 0.9, R * 0.85),
          undefined,
          groups(0xffff, THINGS),
        )
      )
        return null;
      /* no way leads over the walls of a holy place */ if (barred(b)) return null;
      return { from: p.clone(), to: b, dir: d.clone(), edge: new THREE.Vector3(hx, top, hz), top, thick, over, speed: s };
    };
    /* no room behind it: then he stays on it */ return ends(over) ?? (over && ht <= 1.15 ? ends(false) : null);
  }
  /** `caught`: out of a jump that began too early, he gets hold of the edge in the air. */
  private tryVault(caught = false) {
    const yaw = this.h.wish.m > 0.2 ? Math.atan2(this.h.wish.x, this.h.wish.z) : this.h.yaw,
      e = this.wall(this.h.p, yaw, caught ? 0 : this.h.s, caught ? 0.08 : 0.36);
    if (!e || e.top > this.sure + REACH) return false;
    if (caught) {
      e.speed = this.h.s;
      this.h.rig?.stop(false, 0.12);
    }
    this.leapt = false;
    if (this.hang && this.h.rig) this.hang.free(this.h.rig);
    this.h.endAttack();
    this.vault = this.hang =
      (!caught && this.h.rig && aj.climb?.(e, { speed: this.h.s, armed: !!this.h.arms?.now, rig: this.h.rig, child: false })) ||
      new Climb(e, this.h.rig ? build(this.h.rig) : { hip: 0.93, leg: 0.82, arm: 0.52 });
    this.touch(this.vault.high ? 'climb' : 'vault', this.vault.high ? 0.7 : 0.25 + 0.1 * this.h.s);
    this.after = this.vault.goes ?? (this.vault.high ? 0 : e.over ? Math.max(this.h.s > 1 ? 2 : 0, this.h.s * 0.9) : Math.min(this.h.s, 1.5));
    this.h.yaw = yaw;
    return true;
  }
  /** Out of the water over a low edge: with a kick of the legs he comes up a little first. */
  fromWater() {
    const p = this.h.p;
    p.y += 0.3;
    this.sure = p.y;
    this.jumpBuf = 0;
    if (this.tryVault()) return true;
    p.y -= 0.3;
    return false;
  }
  /** Four jumps at the same place, one soon after the other: perhaps he is shut in, in a yard without a gate or a gap between houses. Then he goes back to where he walked before. */
  vain = {
    n: 0,
    t: 0,
    p: new THREE.Vector3(),
    /** what the searches from here said: shut in, or a way out. One search alone sees a narrow passage or misses it, as its grid happens to lie. */ shut: 0,
    open: 0,
    again: false,
  };
  shut: ShutIn | null = null;
  walked: THREE.Vector3[] = [];
  private inVain() {
    const o = this.vain,
      t = this.h.g.time;
    if (t - o.t > 6 || o.p.distanceTo(this.h.p) > 5) {
      o.n = o.shut = 0;
      o.p.copy(this.h.p);
    }
    o.t = t;
    if (++o.n < 4 || this.shut || o.again || !this.walked.length) return;
    o.n = o.open = 0;
    this.search();
  }
  private search() {
    this.shut = new ShutIn(this.h.g.physics, this.h.p, (p, yaw) => this.wall(p, yaw, 0)?.to ?? null);
  }
  private track() {
    if (this.h.ground && !this.vault && this.h.tick % 6 === 0) this.feet();
    const W = this.walked,
      l = W[W.length - 1];
    if (this.h.ground && this.h.tick % 15 === 0 && (!l || l.distanceTo(this.h.p) > 1.5)) {
      W.push(this.h.p.clone());
      if (W.length > 60) W.shift();
    }
    if (this.vain.again && this.h.ground && !this.vault) {
      this.vain.again = false;
      this.search();
    }
    const S = this.shut;
    if (!S) return;
    const r = S.step(25);
    if (r === null) return;
    this.shut = null;
    if (!S.has(this.h.p, 2)) return;
    const o = this.vain;
    if (r) o.shut++;
    else o.open++;
    if (o.shut < 2) {
      /* two of up to five searches must agree */ o.again = o.open < 4;
      return;
    }
    if (!r) return;
    o.shut = 0;
    let b: THREE.Vector3 | null = null;
    for (let i = W.length - 1; i >= 0 && !b; i--) if (!S.has(W[i], 2)) b = W[i];
    if (!b) return;
    const to = b.clone(),
      ui = this.h.g.ui;
    void ui.fade(1, 0.3).then(() => {
      if (this.h.state === 'foot' && S.has(this.h.p, 2)) this.h.teleport(to.x, to.z, this.h.yaw, to.y);
      return ui.fade(0, 0.4);
    });
  }
  /** how fast he goes on after a wall, m/s */ private after = 0;
  private stepVault(dt: number) {
    const v = this.vault!;
    v.t += dt / v.dur;
    v.at(Math.min(1, v.t), this.h.p);
    this.h.real = this.after;
    this.h.body.setNextKinematicTranslation({ x: this.h.p.x, y: this.h.p.y + HH + R, z: this.h.p.z });
    if (v.t < 1) return;
    this.h.s = this.after;
    this.h.vy = -1;
    this.air = 0;
    this.vault = null;
    const f = this.h.g.physics.raycast(_w.set(this.h.p.x, this.h.p.y + 0.3, this.h.p.z), DOWN, 0.6, SOLID | G.PROP | G.VEHICLE);
    this.h.ground = !!f;
    if (f) {
      this.h.g.emit('player:land', { speed: 2.5 });
      this.h.knees.land(v.e.over ? 2.6 : 1.2);
      this.h.camera.own.land(v.e.over ? 2.6 : 1.2);
      this.touch('land', v.e.over ? 0.2 : 0.05);
    }
  }
  /** He is taken off the wall half way: back down on his side of it, or down on the other. */
  letGo() {
    const v = this.vault,
      h = this.h;
    if (!v) return;
    this.vault = null;
    if (this.hang && h.rig) this.hang.free(h.rig);
    this.hang = null;
    this.air = this.fallV = 0;
    if (h.limp || h.riding) return;
    const { from, to } = v.e,
      past = v.t > (v.high ? 0.62 : 0.5),
      s = past ? to : from;
    h.place(s.x, past ? Math.max(to.y, h.p.y) : h.p.y, s.z, h.yaw, true);
    h.ground = false;
    this.air = 0.12;
  }
  /** between the key and the ground let go */ get leaps() {
    return this.jumpT >= 0;
  }
  /** One step of the body; true when a wall leads it and nothing else moves him. */
  fixed(dt: number) {
    this.track();
    const h = this.h;
    if (h.ground) this.leapt = false;
    else if (
      this.leapt &&
      !this.vault &&
      h.wish.m > 0.2 &&
      this.fallV < 5 &&
      !h.busy &&
      !h.limp &&
      !h.load &&
      !h.mount &&
      h.stun <= 0 &&
      h.down <= 0 &&
      h.dodge <= 0
    )
      this.tryVault(true);
    if (!this.vault) return false;
    this.stepVault(dt);
    return true;
  }
  /** in the air out of a jump of his own */ private leapt = false;
  /** Recordings show him jumping and falling. */
  private get legs() {
    const T = this.h.rig?.steps;
    return T instanceof Leap ? T : null;
  }
  /** seconds until he is down */ private soon = 0;
  /** One step in the air: where and when he comes down, for the recording that shows it. */
  soar(dt: number) {
    const T = this.legs,
      { p, vy, mx, mz } = this.h;
    if (!T || this.vault || this.hang || this.h.limp || this.h.mount) return T?.flies && T.stop();
    let t = Math.max(0, this.soon - dt);
    for (let i = 0; i < 2; i++) {
      const y = p.y + Math.max(0, vy) ** 2 / (2 * GRAV) + 0.4,
        f = this.h.g.physics.raycast(_v.set(p.x + mx * t, y, p.z + mz * t), DOWN, 9, THINGS);
      t = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * GRAV * (p.y - (f ? f.point.y : p.y - 8))))) / GRAV;
    }
    this.soon = t;
    T.soar(dt, t, mx / T.size, mz / T.size, (GRAV * t - vy) / T.size);
  }
  /** The moment between the key and the ground let go. */
  leap(dt: number) {
    if (this.jumpT < 0) return;
    this.jumpT -= dt;
    if (this.jumpT < 0) {
      const up = Math.min(next.on ? PACE.jump : LEAP, this.sure + LEAP - this.h.p.y);
      this.h.vy = Math.sqrt(2 * GRAV * Math.max(0, up)) + GRAV * 0.5 * dt;
      this.h.ground = false;
      this.leapt = up > 0.2;
      this.air = 0.12;
      this.fallV = 0;
    }
  }
  /** The key: over what stands in front of him, else up. */
  jump(dt: number, free: boolean, photo: boolean) {
    this.jumpBuf -= dt;
    if (free && !photo && this.h.g.input.pressed('Space')) this.jumpBuf = 0.14;
    if (this.h.mount || this.h.limit < 1) this.jumpBuf = 0;
    if (this.jumpBuf > 0 && !this.vault && !this.h.busy && this.h.stun <= 0 && this.jumpT < 0 && this.h.dodge <= 0 && this.h.ground && !this.h.load) {
      this.jumpBuf = 0;
      this.inVain();
      this.feet();
      if (!this.tryVault() && this.sure + LEAP - this.h.p.y > 0.2 && !(this.h.crouching && !this.headroom())) {
        this.h.skid.end(this.h.rig, null);
        this.h.crouching = false;
        this.h.endAttack();
        const wait = this.legs?.spring((this.h.wish.m * this.h.gait) / this.legs.size) ?? 0;
        this.jumpT = wait || (this.h.s > 2 || next.on ? 0.05 : 0.11);
        if (!wait) {
          this.h.knees.gather(this.h.s > 2 ? 1.1 : 2);
          const js = this.h.rig?.lib.get('jump_start');
          this.h.rig?.play('jump_start', { fade: 0.11, from: js ? js.dur * (this.h.s > 2 ? 0.55 : 0.4) : 0, hold: true, speed: 1.1 });
        }
        this.h.stamina = Math.max(0, this.h.stamina - 5);
        this.h.rest = 0;
      }
    }
    if (this.air > 0.32 && !this.legs?.flies && !this.vault && !this.h.busy && !this.h.rig?.playing('fall')) this.h.rig?.play('fall', { fade: 0.25, fadeOut: 0.12 });
    if (this.h.ground && this.jumpT < 0 && this.air === 0 && (this.h.rig?.playing('fall') || this.h.rig?.playing('jump_start')))
      this.h.rig?.stop(false, 0.14);
  }
  /** Coming down from a jump, both feet reach for the ground before it is there. */
  reachDown(dt: number, r: Rig) {
    const e = (k: number) => 1 - Math.exp(-k * dt);
    let near = 0;
    if (!this.h.ground && !this.legs?.flies && this.h.vy < 0 && this.h.s < 2 && !this.hang && !this.h.busy) {
      const h = this.h.g.physics.raycast(_v.copy(this.h.root.position).setY(this.h.root.position.y + 0.3), DOWN, 1.1, SOLID);
      if (h) near = 1 - Math.min(1, Math.max(0, (h.dist - 0.35) / 0.6));
    }
    this.feel += (near - this.feel) * e(near > this.feel ? 14 : 9);
    if (this.feel > 0.01 && !this.h.hop && !this.hang) {
      this.felt = true;
      for (let i = 0; i < 2; i++) {
        r.footT[i].set(i ? -0.1 : 0.1, r.lib.ankle * r.bs + 0.02, i ? -0.03 : 0.07);
        r.footW[i] = this.feel;
      }
    } else if (this.felt) {
      this.felt = false;
      if (!this.h.hop && !this.hang) r.footW[0] = r.footW[1] = 0;
    }
  }
  headroom() {
    return !this.h.g.physics.raycast(_v.set(this.h.p.x, this.h.p.y + 0.6, this.h.p.z), _w.set(0, 1, 0), 1.2);
  }
  canSkid() {
    const c = this.h.rig?.lib.clips.has('slide_in');
    return (
      !!c &&
      this.h.s > 4.3 &&
      this.h.ground &&
      !this.vault &&
      !this.h.wade &&
      !this.h.mount &&
      !this.h.busy &&
      this.h.dodge <= 0 &&
      this.h.slope < 0.35 &&
      this.h.stamina > 12
    );
  }
  slideOff() {
    this.h.endAttack();
    this.h.stamina -= 10;
    this.h.rest = 0;
    this.h.crouching = true;
    this.h.skid.go(this.h.rig!, this.h.mx / this.h.s, this.h.mz / this.h.s, this.h.s);
    this.touch('slide', 0.7);
    if (!next.on) this.h.g.audio.play('scuff', { pos: this.h.position, vol: 0.9 });
  }
}
