import * as THREE from 'three';
import type { Game, V3 } from '../core/types';
import { link } from '../combat/view/link';
import { aj, type Bend } from '../ajian/aj';
import type { Person } from './person';
import type { Hero, Lay } from './player';
import { BRISK, LIFTED, LOW, PICK, PICKED, row, UP_WITH, when } from './look/loads';
import type { Rig } from './rig';
/** The hand is there before the thing moves: take, press, turn, lift, give. `both`: a long gun out of somebody's hands, with both of his; `at` is the gun itself. */
export type How = 'take' | 'press' | 'turn' | 'lift' | 'give' | 'both';
export interface Reach {
  how: How;
  at: V3 | THREE.Object3D | (() => V3);
  side?: 'left' | 'right';
  /** goes with the hand from the touch on. `take`: into his pocket at the end; `give`: stays in the hand of `to`; `lift`: stays where the hands let go */ thing?: THREE.Object3D;
  to?: Hero | Person;
  /** the whole of it, seconds; `lift`: so much longer he holds it up */ secs?: number;
  touch?: () => void;
}
/** How long it takes, seconds: [until the hand is there, the whole]. The first numbers to change when it feels slow. */
export const TIMES: Record<How, [number, number]> = {
  take: [0.45, 0.9],
  press: [0.3, 0.55],
  turn: [0.4, 0.8],
  lift: [0.5, 1.2],
  give: [0.5, 1],
  both: [0.6, 0.9],
};
/** in passing: the whole of it, seconds, and how fast he runs meanwhile, m/s */ const RUN = 0.6,
  RUNS = 2.6;
/** a long gun he keeps: up before his chest, then until the one he shoots with is in his hands, seconds at most */ const UP = 0.48,
  INTO = 0.6,
  /** with both hands: so long they hold it together, then he comes up with it; when he gets his own, 0..1 of that; so much longer the view takes into his eyes, seconds */ HOLD = 0.35,
  RISE = 0.7,
  OWN = 0.8,
  SLOW = 0.3,
  /** m/s he may walk while he comes up with it */ CALM = 1.5;
/** how far he goes for it; how near he stands to it, metres */ const WALK = 1.6,
  NEAR = [0.36, 0.6],
  FAR = WALK + NEAR[1] + 0.2,
  /** a hand counts as there, metres; how long it may be late, seconds */ THERE = 0.02,
  LATE = 0.35,
  MEET = 1.05,
  KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC', 'KeyF', 'KeyQ'];
type Pose = ((r: Rig, dt: number) => void) | null;
type Held = Person['held'];
/** in the space of his body */ interface Place {
  p: V3;
  q: THREE.Quaternion;
}
/** what of combat/shooter.ts and arm.ts is needed here */ interface Guns {
  now: Own | null;
  own: Own[];
}
interface Own {
  held: { o: THREE.Object3D; start?: (Place & { /** the left hand is on it too */ both?: boolean }) | null };
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  X = V(1),
  a = V(),
  b = V(),
  d0 = V(),
  /** the palm of the right hand on a long gun, metres from its grip */ GRIP = V(0, -0.045, -0.02),
  q = new THREE.Quaternion(),
  q2 = new THREE.Quaternion(),
  M = new THREE.Matrix4(),
  M2 = new THREE.Matrix4();
/** Where each hand is on a long gun and how it is turned, in the space of the gun, barrel along z: [as he takes it, as he shoots with it]. Left, right. */
const ON = [
    [
      [V(0, -0.045, 0.45), V(-1, 0.1, 0), V(0, 1, 0)],
      [V(0, 0, 0.21), V(-0.97, 0.12, 0.1), V(0.05, 0.94, -0.33)],
    ],
    [
      [V(0.01, 0.02, -0.03), V(-1, -0.35, 0), V(0.2, -1, 0)],
      [V(-0.01, -0.01, -0.01), V(0.26, -0.82, 0.51), V(0.97, 0.22, -0.14)],
    ],
  ],
  /** before his chest, muzzle up to the left, in the space of his body */ CHEST: Place = { p: V(-0.12, 1.08, 0.3), q: aimed(V(0.6, 0.62, 0.5)) };
/** his elbows hang a little beside him, left and right */ const HANGS = [V(0.25, -0.65, -0.7), V(-0.25, -0.65, -0.7)];
/** Barrel along `d`, the sights up. */
function aimed(d: V3) {
  const z = d.clone().normalize(),
    x = V(0, 1, 0).cross(z).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, V().crossVectors(z, x), z));
}
const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x)),
  ease = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x)),
  wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
const isHero = (w: Hero | Person): w is Hero => 'camera' in w,
  gameOf = (w: Hero | Person) => (isHero(w) ? (w as unknown as { g: Game }).g : (w as unknown as { c: { g: Game } }).c.g);

/** One body that reaches: back, knees, eyes and hands, laid over whatever posed it before. */
class Body {
  readonly hero: Hero | null;
  hands: number[] = [];
  /** 0..1 on the way to the point, 0..1 on the way back, 0..1 upright again */ u = 0;
  v = 0;
  up = 0;
  miss = 1;
  private from = [V(), V()];
  private lean = 0;
  private low = 0;
  private more = 0;
  private extra = 0;
  /** the hand he doesn't need leans on its knee; null: nobody has asked yet */ leans: boolean | null = null;
  private bend0 = 0;
  private pose0: Pose = null;
  private over: Lay | null = null;
  private on = false;
  private look = 0;
  readonly goal = [V(), V()];
  /** the hands are on a long gun: fingers and palms, seen from him */ on2: [V3, V3][] | null = null;
  /** the feet keep their place while the back bends: the legs hang on it */ private foot = [V(), V()];
  private firm = 0;
  /** He bends as in a recording: which one, how far into it he goes down, and from where he comes up again. */ private as: Bend | null = null;
  /** he bends as in one of Ajian's clips (aj.take): back, eyes and pace are right in it */ get whole() {
    return !!this.as?.whole;
  }
  /** The recorded way down to something as low as this, if there is one. */
  bends(r: Rig, y: number): Bend | null {
    const two = this.hands.length > 1,
      name = two ? 'lift' : this.hands[0] ? 'pick' : 'pick_l',
      L = two ? UP_WITH : PICK,
      low = two ? LOW.lift : LOW.pick,
      size = r.tall * r.bs,
      h = y / size + (two ? 0 : 0.06);
    if (this.hero?.state !== 'foot' || this.on2) return null;
    const theirs = !two && (h <= 0.8 || this.how === 'take' || (this.how === 'turn' && h <= 1.05)) && aj.take?.(r, !this.hands[0], y / size);
    if (theirs) return theirs;
    if (h > 0.8 || !r.lib.clips.has(name)) return null;
    const from = when(L, h, 0, low + 1, L.length - 1);
    const to = two ? LIFTED : PICKED;
    return { name, down: when(L, h, 0, 0, low), from, to, speed: BRISK, rises: false, short: 0, far: row(L, from, 1) * size, secs: (to - from) / BRISK };
  }
  constructor(
    readonly who: Hero | Person,
    private how: How | 'get',
    private tick: (r: Rig, dt: number) => void,
    private after: (r: Rig) => void = () => {},
  ) {
    this.hero = isHero(who) ? who : null;
  }
  private mine: NonNullable<Pose> = (r, dt) => {
    r.bend = this.bend0;
    this.pose0?.(r, dt);
    this.bend0 = r.bend;
    this.tick(r, dt);
  };
  begin() {
    const w = this.who,
      r = w.rig!;
    this.on = true;
    if (isHero(w)) this.over = w.lay(this.tick, this.after);
    else {
      this.bend0 = r.bend;
      this.pose0 = w.act;
      w.act = this.mine;
    }
  }
  /** Somebody else poses him now: then nothing of ours comes back. */ get lost() {
    const w = this.who;
    return this.on && (isHero(w) ? !this.over!.on : w.act !== this.mine);
  }
  end() {
    if (!this.on) return;
    this.on = false;
    const w = this.who,
      r = w.rig,
      own = isHero(w) ? this.over!.on : w.act === this.mine;
    this.over?.off();
    if (!isHero(w) && own) w.act = this.pose0;
    if (!r || !own) return;
    if (this.firm) r.footW[0] = r.footW[1] = 0;
    if (this.as) r.let(this.as.name, 0.3);
    if (!isHero(w)) {
      r.bend = this.bend0;
      r.crouch = 0;
    }
    if (!(isHero(w) ? w.pose : this.pose0)) for (const i of this.leans ? [0, 1] : this.hands) r.palms[i].w = r.palms[i].dir = 0;
  }
  /** Where the hands are to go, seen from him, and how the knees and the back bring them there. */
  stoop(r: Rig, dt: number, free: boolean, walks = false) {
    if (this.as || (free && !walks && this.up <= 0 && this.u < 0.5 && (this.as = this.bends(r, this.goal[this.hands[0]].y)))) return this.recorded(r, dt, this.as!);
    const back = 1 - ease(this.up * 1.15);
    let need = -1,
      y = 9;
    for (const i of this.hands) {
      const g = this.goal[i],
        B = r.def.bones,
        k = r.key,
        arm = (B[k.R_Forearm].pos.length() + B[k.R_Hand].pos.length()) * r.bs + (this.how === 'press' ? -0.02 : 0.04);
      need = Math.max(need, r.local(i ? 'R_UpperArm' : 'L_UpperArm', a).distanceTo(g) - arm);
      y = Math.min(y, g.y);
    }
    /* on a table: his back does it, as chest and shoulder go with the hand */ const light = !!this.hero && !this.on2 && y > 0.7 * r.tall * r.bs,
      deep = light ? 0 : clamp((0.95 - y) / 0.85),
      /* nobody bends while he still walks there */ go = walks ? 0 : ease(this.u * 1.05);
    if (this.up <= 0) {
      this.low = Math.max(this.low, deep * go);
      /* what the arm is still too short: more of the back, begun softly */ this.more +=
        ((light ? clamp(need * 14, -0.3, 2.6) : clamp(need * 26, -0.3, 6)) * go - this.more) * (1 - Math.exp(-dt * (light ? 9 : 30)));
      this.extra = clamp(this.extra + this.more * dt, 0, 1);
      this.lean = Math.max(this.lean * 0.98, (0.62 * deep + (y < 1.3 && !light ? 0.07 : 0)) * go);
      this.lean = Math.min(this.lean, 1.2);
    }
    const low = this.low * back;
    r.crouch = this.hero ? Math.max(r.crouch, low) : low;
    /* longer legs, the same arms: deep down his hips have to come as low as those of the others */ if (this.hero && low > 0) r.squat = Math.max(r.squat, 0.75 * ((r.def.tall ?? 1) - 1) * low);
    /* crouched, his chest is far forward already */ const lean = Math.min(1.45 - 0.33 * this.low, this.lean + this.extra) * back;
    if (this.hero) r.bow(lean);
    else r.bend = Math.max(this.bend0, lean);
    if (free) r.busy = Math.max(r.busy, 0.9 * back);
    this.sees(r, dt);
    const j = 1 - this.hands[0],
      o = r.palms[j];
    this.leans ??= free && this.hands.length < 2 && !o.w && !r.handW[j] && r.carry < 0.01;
    if (!this.leans) return;
    const s = j ? -1 : 1;
    r.local(j ? 'R_Calf' : 'L_Calf', o.p).add(a.set(s * 0.07, 0.07, -0.07));
    o.f.set(-s * 0.35, -0.55, 0.75).normalize();
    o.n.set(-s * 0.6, -0.75, -0.25).normalize();
    o.grip = 0.35;
    o.elbow = undefined;
    o.w = o.dir = ease((low - 0.4) / 0.5);
  }
  private recorded(r: Rig, dt: number, A: Bend) {
    if (!this.bent) {
      this.bent = true;
      void r.play(A.name, { speed: 0, fade: 0.3, hold: true });
    }
    if (!A.rises) {
      r.seek(A.name, A.down * (A.whole ? this.u : ease(this.u)));
      if (this.up > 0) {
        A.rises = true;
        void r.play(A.name, { from: A.from, to: A.to, speed: A.speed, fade: 0.2, fadeOut: 0.3 });
      } else if (this.u >= 1) A.short = clamp(A.short + clamp(r.palms[this.hands[0]].miss - 0.01, 0, 0.2) * 9 * dt, 0, 0.5);
    }
    /* he walks on with it */ if (A.rises && this.up > 0.3 && (this.who as Hero).wish.m > 0.2) r.let(A.name, 0.25);
    r.bow(A.short * (1 - ease(this.up * 1.6)));
    r.busy = Math.max(r.busy, 0.9 * (1 - ease(this.up * 1.15)));
    this.sees(r, dt);
  }
  private bent = false;
  /** his eyes are on it until he has it */
  private sees(r: Rig, dt: number) {
    if (this.whole) return;
    this.look += ((this.up > 0.35 ? 0 : 1) - this.look) * (1 - Math.exp(-dt * 10));
    const g = this.goal[this.hands[0]],
      e = r.local('Head', a),
      flat = Math.hypot(g.x - e.x, g.z - e.z);
    r.lookYaw += (clamp(Math.atan2(g.x, Math.max(0.05, g.z)), -0.9, 0.9) - r.lookYaw) * this.look;
    r.lookPitch += (clamp(Math.atan2(g.y - e.y, Math.max(0.15, flat)) + (this.as ? 0.9 * ease(this.u) * (1 - ease(this.up)) : r.bend) + (this.on2 ? 0.35 : 0), -0.75, 0.6) - r.lookPitch) * this.look;
    r.eyeYaw *= 1 - this.look;
    r.eyePitch += (-0.12 - r.eyePitch) * this.look;
  }
  /** Where he stands well, reached by steps: from and to where each foot goes, in the world, and how far it is, 0..1. */ private way: { a: V3; b: V3; t: number }[] | null = null;
  private goes = 0;
  /** Hero: `to` is where he will stand for it, null once he is there. One foot after the other goes to its place and stays, none of them slides. */
  private tread(r: Rig, dt: number, on: boolean, to: { x: number; z: number; yaw: number } | null) {
    const o = r.root,
      was = this.firm,
      size = r.bs;
    this.firm = clamp(was + (on ? dt / 0.1 : -dt / 0.12));
    if (!was && !this.firm) return;
    if (!was || !this.way) {
      this.goes = 0;
      this.way = this.foot.map((f, i) => {
        o.localToWorld(r.local(i ? 'R_Foot' : 'L_Foot', f));
        return { a: f.clone(), b: f.clone(), t: 1 };
      });
    }
    this.goes += dt;
    const W = this.way,
      y = r.lib.ankle * size,
      x0 = to?.x ?? o.position.x,
      z0 = to?.z ?? o.position.z,
      yaw = to?.yaw ?? o.rotation.y,
      c = Math.cos(yaw),
      n = Math.sin(yaw);
    let next = -1,
      worst = 0;
    for (let i = 0; i < 2; i++) {
      const w = W[i],
        side = (i ? -0.12 : 0.12) * size,
        x = (w.t < 1 ? w.b.x : this.foot[i].x) - x0,
        z = (w.t < 1 ? w.b.z : this.foot[i].z) - z0,
        /* a little ahead or behind is how people stand */ far = clamp(z * c + x * n, -0.07, 0.09);
      a.set(x0 + side * c + far * n, 0, z0 - side * n + far * c);
      const off = Math.hypot(a.x - x0 - x, a.z - z0 - z),
        high = this.goes <= dt && o.worldToLocal(b.copy(this.foot[i])).y > y + 0.03 ? 1 : 0;
      if (w.t < 1) w.t = Math.min(1, w.t + dt / (0.2 + 0.24 * Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z)));
      else if (off + high > Math.max(this.goes < 0.7 ? 0.05 : 0.11, worst) && this.up <= 0) {
        worst = off + high;
        next = i;
        d0.copy(a);
      }
    }
    if (next >= 0 && W[1 - next].t > 0.85) {
      W[next].a.copy(this.foot[next]);
      W[next].b.copy(d0);
      W[next].t = 0;
    }
    for (let i = 0; i < 2; i++) {
      const w = W[i],
        k = ease(w.t),
        f = this.foot[i];
      f.x = w.a.x + (w.b.x - w.a.x) * k;
      f.z = w.a.z + (w.b.z - w.a.z) * k;
      const t = o.worldToLocal(r.footT[i].copy(f)),
        ground = y + r.footY[i] * r.ikOn,
        d = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
      if (w.t >= 1) t.y = ground;
      else {
        const y0 = o.worldToLocal(b.copy(w.a)).y;
        t.y = ground + Math.max(0, y0 - ground) * (1 - k) + Math.min(0.055, 0.02 + d * 0.12) * Math.sin(Math.PI * w.t);
      }
      f.y = o.localToWorld(b.copy(t)).y;
      r.footW[i] = ease(this.firm);
    }
    r.plants = this.firm >= 1 && quiet(this.who) && W.every((w) => w.t >= 1) ? 2 : 1;
  }
  /** `still`: he neither walks nor turns. */
  feet(r: Rig, dt: number, still: boolean, to: { x: number; z: number; yaw: number } | null = null) {
    if (this.hero) return this.tread(r, dt, !!to || (still && this.v < 0.6), to);
    const o = r.root,
      was = this.firm;
    this.firm = clamp(was + (still && this.v < 0.6 ? dt / 0.14 : -dt / 0.12));
    if (!was && !this.firm) return;
    const deep = this.low;
    for (let i = 0; i < 2; i++) {
      const f = this.foot[i];
      if (!was) {
        r.local(i ? 'R_Foot' : 'L_Foot', f);
        /* he may have been in the middle of a step */ f.x = (i ? -1 : 1) * clamp(Math.abs(f.x), 0.08, 0.16);
        f.z = clamp(f.z, -0.14, 0.14);
        f.y = r.lib.ankle * r.bs + r.footY[i] * r.ikOn;
        o.localToWorld(f);
      }
      const t = o.worldToLocal(r.footT[i].copy(f)),
        ahead = this.hands.length < 2 && i === this.hands[0] ? -0.14 : 0.16;
      t.z += ahead * deep * (1 - ease(this.up * 1.15));
      r.footW[i] = ease(this.firm);
    }
  }
  /** The palms on their way. `gone`: how far the thing has come since the touch, 0..1. */
  reach(r: Rig) {
    this.miss = 0;
    for (const i of this.hands) {
      const o = r.palms[i],
        g = this.goal[i],
        s = i ? -1 : 1,
        u = ease(this.u);
      if (o.w > 0.5 && this.u >= 1) this.miss = Math.max(this.miss, o.miss);
      if (this.u <= 0) {
        r.palm(i, this.from[i]);
        continue;
      }
      /* out first, then in: no straight line through his own knee */ o.p.lerpVectors(this.from[i], g, u);
      o.p.x += s * 0.05 * Math.sin(Math.PI * u);
      if (g.y > 0.8) o.p.z += 0.03 * Math.sin(Math.PI * u);
      /* up first, then over the edge of the table */ if (this.whole && g.y > 0.7) o.p.y += (g.y - this.from[i].y) * (ease(this.u * 1.5) - u) + 0.07 * Math.sin(Math.PI * u);
      if (this.on2) [o.f, o.n].forEach((v, k) => v.copy(this.on2![i][k]));
      else this.turned(o.f, o.n, i, g);
      o.dir = ease(this.u * 1.4) * (1 - ease((this.v - 0.45) / 0.55));
      o.w = ease(this.u * 2.2) * (1 - ease((this.v - 0.5) / 0.5));
      o.grip = this.fist();
      o.elbow = this.whole ? HANGS[i] : undefined;
      if (this.hero && !this.on2 && this.hands.length < 2) o.body = this.whole ? 0 : 1;
    }
    if (this.u < 1) this.miss = 1;
  }
  private fist() {
    const { how, u, v } = this,
      shut = ease(this.up * 5);
    if (how === 'press') return 0.12;
    if (how === 'both') return 0.1 + 0.55 * ease((u - 0.8) / 0.2);
    if (how === 'lift') return 0.25 + 0.3 * shut;
    if (how === 'give') return 0.55 - 0.4 * shut;
    return 0.45 - 0.33 * ease(u * 1.6) + (how === 'turn' ? 0.6 : 0.62) * Math.max(ease((u - 0.85) / 0.15) * 0.35, shut);
  }
  private turned(f: V3, n: V3, i: number, g: V3) {
    const s = i ? -1 : 1,
      down = clamp((1.15 - g.y) / 0.6);
    switch (this.how) {
      case 'press':
        f.set(-s * 0.1, 1 - 0.7 * down, 0.35 + 0.6 * down);
        n.set(0, -0.75 * down, 1 - 0.6 * down);
        break;
      case 'turn': {
        f.set(-s * 0.25, 0.05 - 0.35 * down, 1);
        n.set(-s * 0.35, -1, 0);
        const k = s * 0.95 * ease(this.v * 3.2) * (1 - ease((this.v - 0.45) / 0.3));
        n.applyAxisAngle(a.copy(f).normalize(), k);
        break;
      }
      case 'lift':
        f.set(-s * 0.3, -0.25 * down, 1);
        n.set(-s * 0.55, 0.9, 0.1);
        break;
      case 'give':
      case 'get':
        f.set(-s * 0.25, 0.05, 1);
        n.set(-s * 0.7, this.how === 'get' ? 0.75 : 0.5, 0);
        break;
      default:
        f.set(-s * 0.2, 0.1 - 0.75 * down, 1 - 0.45 * down);
        n.set(-s * (1 - 0.6 * down), -0.2 - 0.75 * down, 0.15 * down);
    }
    f.normalize();
    n.normalize();
  }
}

const now = new WeakMap<Hero | Person, Grasp>();
class Grasp {
  readonly done: Promise<boolean>;
  private tell!: (ok: boolean) => void;
  private g: Game;
  private me: Body;
  private other: Body | null = null;
  private T: [number, number];
  private t0: number;
  private late = 0;
  private since = 0;
  private touched = false;
  private off = false;
  private over = false;
  /** what becomes of `o.how` here */ private how: How;
  private run = false;
  private sat = false;
  private spot = V();
  private start = V();
  private last = V();
  private off0 = new THREE.Matrix4();
  private rise = 0;
  private stand = V();
  private yaw = 0;
  /** how quickly his hand goes there, 0..1 */ private pace = 0;
  /** how far ahead of him it lies best when he bends down to it, 0: he does not */ private deep = 0;
  private pushed: number;
  /** seconds since the key */ private since0 = 0;
  private subs: (() => void)[] = [];
  private guide: Hero['guide'] = null;
  private limit = 1e9;
  private face0: { p: V3 | null } | null = null;
  constructor(
    readonly who: Hero | Person,
    readonly o: Reach,
  ) {
    const g = (this.g = gameOf(who)),
      [t, all] = TIMES[o.how],
      k = o.secs ? o.secs / all : 1,
      P = who.position,
      hero = isHero(who) ? who : null;
    this.T = o.how === 'lift' ? [t, Math.max(all, o.secs ?? 0) - t] : [t * k, (all - t) * k];
    this.t0 = g.time;
    this.done = new Promise((r) => (this.tell = r));
    this.how = o.how === 'both' && !this.level() ? 'take' : o.how;
    this.point(this.spot);
    this.start.copy(P);
    this.last.copy(P);
    this.pushed = hero ? Math.hypot(g.input.move.x, g.input.move.y) : 0;
    const v = hero ? Math.hypot(hero.velocity.x, hero.velocity.z) : 0,
      dx = this.spot.x - P.x,
      dz = this.spot.z - P.z,
      d = Math.hypot(dx, dz) || 1e-3;
    this.sat = !hero && (who as unknown as { sat: boolean }).sat;
    this.run =
      !!hero && v > 3 && this.pushed > 0.5 && (o.how === 'take' || o.how === 'press') && !o.to && (hero.velocity.x * dx + hero.velocity.z * dz) / (v * d) > 0.7;
    /* nobody is down at his ankles in 0.3 s */ if (this.spot.y - P.y < 0.5) this.T[0] = Math.max(this.T[0], TIMES.take[0]);
    /* the other way round takes a moment more */ if (Math.abs(wrap(Math.atan2(dx, dz) - who.yaw)) > 1.8) this.T[0] = Math.max(this.T[0], TIMES.turn[0]);
    if (this.run) this.T = [RUN * 0.55, RUN * 0.45];
    this.me = new Body(
      who,
      this.how,
      (r, dt) => this.step(r, dt),
      (r) => this.follow(r),
    );
    if (this.run || this.sat) this.me.leans = false;
    const y = Math.atan2(dx, dz),
      side = o.side ? (o.side === 'left' ? 0 : 1) : wrap(y - who.yaw) > (o.how === 'press' || o.how === 'turn' ? 0.25 : 0.5) ? 0 : 1;
    this.me.hands = this.how === 'lift' || this.how === 'both' ? [0, 1] : [side];
    if (this.how === 'both')
      this.me.on2 = [
        [V(), V()],
        [V(), V()],
      ];
    const down = hero?.rig && !this.run ? this.me.bends(hero.rig, this.spot.y - P.y) : null;
    if (down) {
      this.deep = down.far;
      this.T = [Math.max(this.T[0], 0.15 + down.down / 1.35), Math.max(this.T[1], down.secs)];
    }
    this.place(side, dx / d, dz / d, d);
    this.me.begin();
    if (hero) {
      this.limit = hero.limit;
      if (hero.state === 'foot') hero.guide = this.guide = { x: this.stand.x, z: this.stand.z, yaw: this.yaw, hand: null, side: 0 };
    } else {
      const w = who as Person,
        k = w as unknown as { face: V3 | null };
      this.face0 = { p: k.face };
      if (!this.sat) {
        w.faceTo(this.spot);
        if (d > 0.95) void w.walkTo(this.spot.x, this.spot.z, { stop: NEAR[1] });
      }
    }
    if (o.to && isUp(o.to)) {
      const w = o.to,
        y1 = Math.atan2(P.x - w.position.x, P.z - w.position.z);
      this.other = new Body(
        w,
        'get',
        (r, dt) => this.get(r, dt),
        (r) => this.follow(r, w),
      );
      this.other.hands = [wrap(y1 - w.yaw) > 0.5 ? 0 : 1];
      this.other.begin();
      if (!isHero(w) && !(w as unknown as { sat: boolean }).sat) w.faceTo(P);
    }
    if (o.how === 'give' && o.thing && who.rig) {
      o.thing.updateMatrix();
      this.from = { o: o.thing.parent, m: o.thing.matrix.clone() };
      this.grab(who.rig, o.thing, this.me.hands[0], true);
    }
    for (const e of ['mission:fail', 'mission:start', 'player:dead'] as const)
      this.subs.push(
        g.on(e, () => {
          if (!this.keeps) return this.stop();
          this.keeps.t = 0;
          this.end();
        }),
      );
    this.watch();
  }
  /** Until the hand is there. */ get open() {
    return !this.touched && !this.off;
  }
  /** He has touched it, and his hand is still his own. */ get holds() {
    return this.touched && !this.over && !this.keeps && !!this.who.rig;
  }
  same(o: Reach) {
    return this.open && o.how === this.o.how && (o.at === this.o.at || pointOf(o, a).distanceTo(this.spot) < 0.35);
  }
  /** The gun is held out across, muzzle to his left: only so both hands fit. */
  private level() {
    const o = this.o.at as THREE.Object3D,
      P = this.who.position;
    if (!(o instanceof THREE.Object3D)) return false;
    o.updateWorldMatrix(true, false);
    a.setFromMatrixColumn(o.matrixWorld, 2).normalize();
    pointOf(this.o, b).sub(P);
    return (a.x * b.z - a.z * b.x) / (Math.hypot(b.x, b.z) || 1) > 0.6;
  }
  /** Both hands on the gun as it lies now; k 0 as he takes it, 1 as he shoots with it. */
  private along(o: THREE.Object3D, k: number) {
    const B = this.me,
      R = this.who.root;
    o.updateWorldMatrix(true, false);
    o.getWorldQuaternion(q).premultiply(q2.copy(R.quaternion).invert());
    for (const i of B.hands) {
      const [A, Z] = ON[i],
        [f, n] = B.on2![i];
      R.worldToLocal(o.localToWorld(B.goal[i].lerpVectors(A[0], Z[0], k)));
      f.lerpVectors(A[1], Z[1], k).normalize().applyQuaternion(q);
      n.lerpVectors(A[2], Z[2], k).applyQuaternion(q);
      n.addScaledVector(f, -n.dot(f)).normalize();
    }
  }
  private point(out: V3) {
    const { to } = this.o;
    if (to)
      return out
        .addVectors(this.who.position, to.position)
        .multiplyScalar(0.5)
        .setY((this.who.position.y + to.position.y) / 2 + MEET);
    return pointOf(this.o, out);
  }
  /** Where he stands for it, and which way he looks: the thing before the shoulder of that hand. */
  private place(side: number, x: number, z: number, d: number) {
    const both = this.me.hands.length > 1,
      far = this.o.to
        ? Math.min(d, 0.5)
        : this.deep
          ? clamp(d, this.deep - 0.1, this.deep + 0.06)
          : clamp(d, both ? 0.42 : NEAR[0], both || this.o.how === 'press' ? 0.52 : this.spot.y - this.start.y < 0.5 && d < 0.85 ? 0.72 : NEAR[1]),
      out = both ? 0 : Math.asin(clamp(0.13 / far, 0, 0.35)) * (side ? -1 : 1);
    this.stand.set(this.spot.x - x * far, 0, this.spot.z - z * far);
    this.yaw = Math.atan2(x, z) - out;
    if (this.run) {
      /* past it, not onto it */ const s = side ? 1 : -1;
      this.stand.set(this.spot.x + z * 0.24 * -s + x * 1.4, 0, this.spot.z - x * 0.24 * -s + z * 1.4);
    }
  }
  /** Pulls the other way, falls or is put somewhere else. */
  private broken(dt: number) {
    const w = this.who,
      P = w.position,
      gone = P.distanceTo(this.last) > 1 + 12 * dt;
    this.last.copy(P);
    this.since0 += dt;
    if (gone) return true;
    if (!isHero(w)) return w.down || w.floored;
    const I = this.g.input,
      m = Math.hypot(I.move.x, I.move.y),
      /* a key that was down already when he pressed E is no wish to leave */ fresh = m > 0.6 && this.pushed < 0.3;
    if (!fresh) this.pushed = Math.min(this.pushed, m < 0.15 ? 0 : 1);
    return (
      w.state === 'dead' ||
      (w as unknown as { down: number }).down > 0 ||
      !!w.vehicle ||
      (w.state === 'foot' &&
        (fresh || (w.resist > 0.1 && (this.pushed < 0.3 || this.since0 > 1)) || I.mouse.leftHit || I.mouse.rightHit || KEYS.some((k) => I.pressed(k))))
    );
  }
  private step(r: Rig, dt: number) {
    if (this.over) return;
    const B = this.me,
      w = this.who,
      H = B.hero;
    w.root.updateMatrixWorld();
    if (!this.touched && !this.off) {
      this.point(this.spot);
      if (this.broken(dt)) this.stop();
    } else if (this.last.distanceTo(w.position) > 1 + 12 * dt) return this.end();
    else this.last.copy(w.position);
    if (this.over) return;
    let walks = false;
    if (this.touched || this.off) {
      this.since += dt;
      const left = this.off ? 0.3 : this.T[1],
        t = this.since / left;
      if (this.keeps ? this.up(dt) : t >= 1) return this.end();
      if (this.keeps) {
        /* `up` has moved him */
      } else if (this.o.how === 'lift' && !this.off) {
        /* up at his own pace, then he holds it, then the hands leave it */ B.up =
          Math.min(0.72, this.since / 0.85) + 0.28 * ease(1 - (left - this.since) / 0.3);
        B.v = clamp(1 - (left - this.since) / 0.6);
      } else B.v = B.up = t;
      if (!this.keeps) this.home(B);
    } else {
      const d = Math.hypot(this.stand.x - w.position.x, this.stand.z - w.position.z),
        near = this.run ? this.ahead() < 0.75 : d < (B.on2 ? 0.12 : 0.3) && Math.abs(wrap(this.yaw - w.yaw)) < 1,
        go = !this.sat && (H ? !!this.guide : d < 1.9);
      const top = go && !near && this.g.time - this.t0 < this.T[0] + 0.9 ? Math.max(B.u, 0.3) : 1;
      /* his hand waits on the way up to it and goes on softly, as a jerk of it would go through his chest */ this.pace +=
        ((top < 1 ? clamp((top - B.u) * 8) : 1) - this.pace) * (H && !this.run ? 1 - Math.exp(-14 * dt) : 1);
      B.u = Math.min(top, B.u + (dt / this.T[0]) * this.pace);
      walks = !this.run && go && !near && d > (B.on2 ? 0.3 : this.deep ? 0.32 : 0.6);
      if (this.run && H) H.limit = RUNS;
      /* he begins to turn softly */ if (this.guide) this.guide.yaw = w.yaw + wrap(this.yaw - w.yaw) * ease((this.g.time - this.t0) / 0.16);
      if (B.on2) this.along(this.o.at as THREE.Object3D, 0);
      const wide = B.hands.length > 1;
      for (const i of B.on2 ? [] : B.hands) {
        const p = B.goal[i].copy(this.spot);
        if (wide) p.addScaledVector(a.set(Math.cos(w.yaw), 0, -Math.sin(w.yaw)), i ? -0.2 : 0.2);
        w.root.worldToLocal(p);
      }
    }
    const free = !(H && armed(H));
    const G = H && !this.run ? this.guide : null;
    B.feet(
      r,
      dt,
      !this.sat && !this.run && quiet(w) && (this.touched || Math.abs(wrap(this.yaw - w.yaw)) < 0.2),
      G && Math.hypot(G.x - w.position.x, G.z - w.position.z) < 0.4 ? { x: G.x, z: G.z, yaw: this.yaw } : null,
    );
    B.stoop(r, dt, free, walks);
    B.reach(r);
    if (!this.touched && !this.off && B.u >= 1) {
      this.late += dt;
      if (!free || B.miss < THERE || this.late > LATE || (this.run && this.ahead() < 0)) this.hit(r);
    }
  }
  /** How far the thing still is before him, metres. */
  private ahead() {
    const P = this.who.position,
      y = this.who.yaw;
    return (this.spot.x - P.x) * Math.sin(y) + (this.spot.z - P.z) * Math.cos(y);
  }
  /** The way back of the hand: to the pocket, up with the load, or simply down. */
  private home(B: Body) {
    const how = this.o.how,
      k = ease(B.v * 1.1);
    for (const i of B.hands) {
      const s = i ? -1 : 1,
        p = B.goal[i];
      if (!this.held.has(p)) this.held.set(p, p.clone());
      const f = this.held.get(p)!;
      if (how === 'lift') p.copy(f).lerp(a.set(s * 0.2, clamp(f.y + 0.5, 0.85, 1.12), 0.42), ease(this.since / 0.6));
      else if (how === 'press' || how === 'turn') {
        if (how === 'press' || B.v > 0.45)
          p.copy(f).lerp(a.set(s * 0.2, Math.min(f.y, 1.05), f.z - 0.16), ease(how === 'press' ? B.v * 1.3 : (B.v - 0.45) * 1.8));
      } else {
        p.copy(f).lerp(a.set(s * 0.17, 1, 0.24), k);
        if (B.whole && f.y > 0.7) p.y += 0.06 * Math.sin(Math.PI * k) + Math.max(0, f.y - 1) * (k - k * k * k);
      }
    }
  }
  private held = new Map<V3, V3>();
  private hit(r: Rig) {
    this.touched = true;
    /* with both hands on it he stays until it is his */ if (!this.me.on2) this.loose();
    const o = this.o.thing,
      w = this.who;
    if (o && !(this.o.how === 'press' || this.o.how === 'turn')) {
      if (this.o.how !== 'give') this.grab(r, o, this.me.hands[0]);
      else if (this.other?.who.rig) this.grab(this.other.who.rig, o, this.other.hands[0]);
    }
    w.root.updateMatrixWorld();
    this.o.touch?.();
    if (this.o.how !== 'give' && o && this.took && o.parent !== this.g.scene) this.took = false;
  }
  private took = false;
  private from: { o: THREE.Object3D | null; m: THREE.Matrix4 } | null = null;
  /** What he took stays in his hand, comes up before his chest, and there becomes the gun he shoots with. `t`: seconds since `ready` was called. */
  private keeps: { o: THREE.Object3D; ready: () => void; t: number; grip: V3; q: THREE.Quaternion; at: Place; told: () => void; from: Place | null } | null =
    null;
  keep(o: THREE.Object3D, ready: () => void) {
    const r = this.who.rig!,
      E = this.g.engine;
    this.grab(r, o, this.me.hands[0]);
    this.T[1] = this.me.on2 ? HOLD + RISE : UP;
    this.since = 0;
    /* where his palm is on it */ const grip = o.worldToLocal(r.root.localToWorld(r.palm(this.me.hands[0], V())));
    /* a new gun hangs on his back first: not seen before this one is gone */ const hide = () => {
      if (this.keeps && this.keeps.t >= 0) for (const w of this.guns?.own ?? []) w.held.o.visible = false;
    };
    E.placed.push(hide);
    this.subs.push(() => (E.placed = E.placed.filter((f) => f !== hide)));
    return new Promise<void>(
      (told) => (this.keeps = { o, ready, t: -1, grip, q: o.quaternion.clone(), at: { p: V(), q: new THREE.Quaternion() }, told, from: null }),
    );
  }
  private get guns() {
    return (this.who as unknown as { arms: Guns | null }).arms;
  }
  private up(dt: number) {
    const K = this.keeps!,
      B = this.me,
      both = !!B.on2,
      t = both ? clamp((this.since - HOLD) / RISE) : Math.min(1, this.since / UP);
    B.up = t;
    B.v = t * 0.44;
    if (K.t >= 0) K.t += dt;
    else if (t >= (both ? OWN : 1)) {
      K.t = 0;
      K.ready();
    }
    if (both) {
      const { o, at } = K,
        R = this.who.root,
        k = ease(t);
      if (!t || !K.from) K.from = { p: R.worldToLocal(o.position.clone()), q: o.quaternion.clone().premultiply(q2.copy(R.quaternion).invert()) };
      at.p.lerpVectors(K.from.p, CHEST.p, k);
      at.q.slerpQuaternions(K.from.q, CHEST.q, k);
      if (t) {
        this.lay();
        if (this.guide) this.loose();
        if (B.hero) B.hero.limit = CALM;
      }
      this.along(o, k);
      return this.passed();
    }
    const i = B.hands[0],
      p = B.goal[i];
    if (!this.held.has(p)) this.held.set(p, p.clone());
    p.copy(this.held.get(p)!).lerp(a.set(i ? -0.1 : 0.1, 1.16, 0.34), ease(t));
    return this.passed();
  }
  /** His own gun goes on from here, not from his back. */
  private passed() {
    const K = this.keeps!,
      w = K.t < 0 ? null : this.guns?.now;
    if (w && 'start' in w.held) w.held.start = { ...K.at, both: !!this.me.on2 };
    if (w && this.me.on2) this.slowly();
    return !!w || K.t > INTO;
  }
  /** The view goes into his eyes while he raises it, not in a blink. */
  private slowly() {
    const g = this.g,
      E = g.engine,
      t0 = g.time,
      look = () => {
        if (link.cam.into < 1 && g.time - t0 < 1.5) return;
        link.gun.slow = 0;
        E.placed = E.placed.filter((f) => f !== look);
      };
    link.gun.slow = SLOW;
    E.placed.push(look);
  }
  /** The gun is where he has it, wherever he stands. */
  private lay() {
    const { o, at } = this.keeps!,
      R = this.who.root;
    R.updateMatrixWorld();
    R.localToWorld(o.position.copy(at.p));
    o.quaternion.copy(at.q).premultiply(R.quaternion);
  }
  /** Muzzle up over his left shoulder, the wood in his palm. */
  private across(r: Rig) {
    if (this.me.on2) return void (this.since > HOLD && this.lay());
    const { o, grip, q: q0, at } = this.keeps!,
      k = ease(this.me.up);
    /* the hand slides back to the grip */ d0.copy(grip).lerp(GRIP, k);
    a.set(0.42, 0.86, 0.28).normalize();
    b.set(0, 0.3, -1).cross(a).normalize();
    M.makeBasis(b, V().crossVectors(a, b), a);
    o.quaternion.copy(q0).slerp(q.setFromRotationMatrix(M).premultiply(r.root.quaternion), k);
    r.root.localToWorld(r.palm(this.me.hands[0], o.position)).sub(d0.multiply(o.scale).applyQuaternion(o.quaternion));
    at.q.copy(r.root.quaternion).invert().multiply(o.quaternion);
    r.root.worldToLocal(at.p.copy(o.position));
  }
  /** From now on the thing keeps its place in this hand. */
  private grab(r: Rig, o: THREE.Object3D, i: number, near = false) {
    o.updateWorldMatrix(true, false);
    if (o.parent !== this.g.scene) this.g.scene.attach(o);
    o.updateMatrix();
    r.root.updateMatrixWorld();
    this.off0
      .copy(hand(r, i, M))
      .invert()
      .multiply(o.matrix);
    this.rise = o.position.y - r.root.localToWorld(r.palm(i, a)).y;
    this.took = true;
  }
  /** After the body has its pose: the thing goes where the hand is. */
  private follow(r: Rig, w: Hero | Person = this.who) {
    if (this.keeps) return void (w === this.who && !this.over && this.keeps.o.parent === this.g.scene && this.across(r));
    const o = this.o.thing;
    if (this.o.how === 'give' && (w === this.who) === this.touched) return;
    if (!o || !this.took || this.over) return;
    if (o.parent !== this.g.scene) return void (this.took = false);
    r.root.updateMatrixWorld();
    if (this.o.how === 'lift') {
      r.palm(0, a).add(r.palm(1, b)).multiplyScalar(0.5);
      r.root.localToWorld(a);
      const k = this.me.v > 0.5 ? 0 : 1; /* the hands go down again, it stays up */
      if (k) o.position.y = a.y + this.rise;
      return;
    }
    const B = w === this.who ? this.me : this.other!;
    if (B.v > 0.5 && this.o.how === 'take') return this.away(o);
    hand(r, B.hands[0], M).multiply(this.off0).decompose(o.position, o.quaternion, b);
  }
  private away(o: THREE.Object3D) {
    if (this.took && o.parent === this.g.scene) o.removeFromParent();
    this.took = false;
  }
  private get(r: Rig, dt: number) {
    const B = this.other!,
      w = B.who;
    if (this.over || B.lost) return;
    w.root.updateMatrixWorld();
    if (this.touched || this.off) {
      B.v = B.up = this.me.v;
      this.home(B);
    } else {
      B.u = this.me.u;
      B.goal[B.hands[0]].copy(this.spot);
      w.root.worldToLocal(B.goal[B.hands[0]]);
    }
    B.feet(r, dt, quiet(w) && B.u > 0.4);
    B.stoop(r, dt, true);
    B.reach(r);
    if (!B.hero) this.follow(r, w);
  }
  /** His feet are his own again. */
  private loose() {
    const w = this.who;
    if (isHero(w)) {
      if (w.guide === this.guide) w.guide = null;
      if (this.run || this.me.on2) w.limit = this.limit;
    }
    this.guide = null;
  }
  /** Broken off: before the touch nothing has happened. */
  stop() {
    if (this.over) return;
    if (this.touched) return;
    this.off = true;
    this.loose();
    const F = this.from,
      o = this.o.thing;
    if (F && o && this.took && o.parent === this.g.scene) {
      this.took = false;
      F.o?.add(o);
      F.m.decompose(o.position, o.quaternion, o.scale);
    }
    this.tell(false);
  }
  /** Whatever happens, it ends: even far away, where nobody is posed. */
  private watch() {
    const look = () => {
      if (this.over) return;
      const left = this.T[0] + this.T[1] + (this.keeps ? 2.2 : 1);
      if (this.g.time - this.t0 < left && !this.me.lost) return void setTimeout(look, 120);
      if (this.open) {
        this.touched = true;
        this.loose();
        this.o.touch?.();
      }
      this.end();
    };
    setTimeout(look, 120);
  }
  end() {
    if (this.over) return;
    const o = this.o.thing;
    if (o && this.took && this.o.how === 'take') this.away(o);
    if (o && this.took && this.other) this.stays(this.other, o);
    this.over = true;
    const K = this.keeps;
    if (K) {
      this.away(K.o);
      if (K.t < 0) K.ready();
      K.told();
    }
    this.loose();
    this.subs.forEach((f) => f());
    const w = this.who;
    if (this.face0 && !isHero(w)) w.faceTo(this.face0.p);
    this.me.end();
    this.other?.end();
    if (now.get(w) === this) now.delete(w);
    this.tell(this.touched);
  }
  /** What was given stays with him who has it now. */
  private stays(B: Body, o: THREE.Object3D) {
    const w = B.who,
      r = w.rig;
    if (!r || o.parent !== this.g.scene) return;
    if (isHero(w)) return void o.removeFromParent();
    if (w.held) return;
    w.root.add(o);
    w.held = { o, k: B.hands[0] ? 'R_Hand' : ('L_Hand' as 'R_Hand'), off: this.off0.clone() } satisfies NonNullable<Held>;
  }
}
/** The palm as a place in the world, turned as the hand is. */
function hand(r: Rig, i: number, out: THREE.Matrix4) {
  const j = r.key[i ? 'R_Hand' : 'L_Hand'];
  return out.compose(a.fromArray(r.mp, j * 3), q.fromArray(r.mq, j * 4), b.setScalar(1)).premultiply(M2.copy(r.root.matrixWorld));
}
function pointOf(o: Reach, out: V3) {
  const p = o.at;
  if (typeof p === 'function') return out.copy(p());
  if (!(p instanceof THREE.Object3D)) return out.copy(p);
  /* the middle between his hands */ return o.how === 'both' ? p.localToWorld(out.set(0, 0, 0.2)) : p.getWorldPosition(out);
}
/** Stands on both feet. */
const quiet = (w: Hero | Person) =>
  isHero(w) ? w.state !== 'vehicle' && Math.hypot(w.velocity.x, w.velocity.z) < 0.35 : !(w as unknown as { sat: boolean }).sat && w.speed < 0.35;
/** A gun has his hands: then only his body goes there. */
const armed = (h: Hero) => !!h.arms?.now;
const isUp = (w: Hero | Person) => !!w.rig && (isHero(w) ? w.ready : !w.down && !w.floored);
/** Can he do it from here, or is it too far, or is he busy with something else. */
function able(w: Hero | Person, o: Reach) {
  if (!isUp(w)) return false;
  const P = w.position,
    p = o.to ? o.to.position : pointOf(o, a),
    d = Math.hypot(p.x - P.x, p.z - P.z),
    y = p.y - P.y;
  if (!o.to && (y < -0.6 || y > 2.3)) return false;
  if (!isHero(w)) return d < FAR;
  if (w.state === 'scripted') return d < 0.95 && Math.abs(wrap(Math.atan2(p.x - P.x, p.z - P.z) - w.yaw)) < 1;
  return d < (o.to ? FAR + 0.5 : FAR) && !w.guide && !w.aboard && !w.mount && !w.camera.first;
}
/** The hand goes there first, then `touch` runs, once. True: done. False: broken off before the touch, `touch` was not called. It always ends. */
export function reach(who: Hero | Person, o: Reach): Promise<boolean> {
  const was = now.get(who);
  if (was?.same(o)) return was.done;
  if (was) {
    was.stop();
    was.end();
  }
  if (!able(who, o)) {
    o.touch?.();
    return Promise.resolve(true);
  }
  const r = new Grasp(who, o);
  now.set(who, r);
  return r.done;
}
/** His hand is on its way to something. */
export const reaching = (who: Hero | Person) => !!now.get(who)?.open;
/** Right after the touch of a `take`: a long gun does not vanish, he comes up with it before his chest. Then `ready` is called once: there he gets the one he shoots with, drawn, and this one goes as soon as he has that. */
export function keep(who: Hero | Person, o: THREE.Object3D, ready: () => void): Promise<void> {
  const G = now.get(who);
  if (G?.holds) return G.keep(o, ready);
  o.removeFromParent();
  ready();
  return Promise.resolve();
}
