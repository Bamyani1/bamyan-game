import * as THREE from 'three';
import type { Rig } from '../actors/rig';
import type { Aside } from '../actors/room';
import { WAYS, hand, track, type Place, type Script } from './handling';
import { plain, type Model } from './models';
import { sights } from './sights';
import type { Gun } from './types';
/** A gun in somebody's hands: where it is, how it kicks, what the hands and its parts do. Everything in the space of the body: +z ahead, +x to his left, y up from the feet. */
const V = () => new THREE.Vector3(),
  Q = () => new THREE.Quaternion(),
  UP = new THREE.Vector3(0, 1, 0),
  clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)),
  soft = (x: number) => x * x * (3 - 2 * x);
const a = V(),
  b = V(),
  c = V(),
  near = V(),
  side = V(),
  up = V(),
  M = new THREE.Matrix4(),
  qa = Q(),
  qb = Q(),
  E = new THREE.Euler(0, 0, 0, 'YXZ');
/** Turns a thing whose front is +z so that it looks along d, then rolls it to his left. */
const facing = (d: THREE.Vector3, roll: number, out: THREE.Quaternion) => {
  side.crossVectors(UP, d).normalize();
  up.crossVectors(d, side);
  out.setFromRotationMatrix(M.makeBasis(side, up, d));
  return roll ? out.multiply(qb.setFromAxisAngle(a.set(0, 0, 1), roll)) : out;
};
/** Aiming on bent knees he lifts his chest this far out of the crouch, radians. */
const RISE = 0.45;
/** Pulled back to nought like a thing on a spring. */
class Spring {
  x = 0;
  v = 0;
  constructor(
    private k: number,
    private c: number,
  ) {}
  step(dt: number, to = 0) {
    for (let n = Math.ceil(dt / 0.008), h = dt / n; n-- > 0;) {
      this.v += (-this.k * (this.x - to) - this.c * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}
interface Stand {
  p: THREE.Vector3;
  q: THREE.Quaternion;
}
const stand = (): Stand => ({ p: V(), q: Q() });
interface Grip {
  p: THREE.Vector3;
  f: THREE.Vector3;
  n: THREE.Vector3;
  grip: number;
}
const grip = (): Grip => ({ p: V(), f: V(), n: V(), grip: 0 });
/** Fingers and palm at each place, in the space of the gun; the pouch in that of the body. */
const HOLD: Record<string, [f: number[], n: number[], grip: number]> = {
  Lhome: [[-0.72, 0.28, 0.6], [-0.3, 0.95, 0], 0.72],
  Lmag: [[-0.45, 0.25, 0.85], [-0.86, 0.3, -0.4], 0.8],
  Lpouch: [[-0.25, -0.9, 0.3], [-0.75, 0, -0.65], 0.6],
  Lbolt: [[-0.5, -0.1, 0.85], [-0.6, -0.8, 0], 0.75],
  Lgate: [[-0.75, 0.35, 0.55], [-0.4, 0.9, 0], 0.5],
  Lcover: [[-0.6, -0.35, 0.7], [-0.3, -0.95, 0], 0.4],
  Ltop: [[-0.7, -0.5, 0.5], [-0.3, -0.95, 0.1], 0.45],
  Ltwin: [[-0.45, -0.35, 0.82], [-0.86, 0.1, -0.45], 0.9],
  Rhome: [[0.22, -0.42, 0.88], [0.95, 0.2, -0.1], 0.86],
  Rpouch: [[0.25, -0.9, 0.3], [0.75, 0, -0.65], 0.6],
  Rtop: [[0.5, -0.55, 0.67], [0.55, -0.6, -0.58], 0.5],
  Rbolt: [[0.45, -0.05, 0.89], [0.55, -0.8, -0.2], 0.7],
};
/** so far of the way his hand is at the gun, and only then it leaves his back */ const GRAB = 0.16,
  /** his elbow while his hand is behind him */ BEHIND = new THREE.Vector3(-0.4, -0.7, -0.6).normalize();
/** From a right hand on the grip to the gun it holds, and the end of the stock of the rifle the steps were made with: tools/characters/gun.py. */
const UNGRIP = (() => {
    const [f, n] = HOLD.Rhome,
      x = new THREE.Vector3(...f).normalize(),
      y = new THREE.Vector3(...n).addScaledVector(x, -new THREE.Vector3(...n).dot(x)).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y))).invert();
  })(),
  STOCK = new THREE.Vector3(0, 0.046, -0.282),
  PALM = new THREE.Vector3(-0.012, -0.012, -0.012);
const ELBOW = [new THREE.Vector3(0.3, -0.95, 0.05).normalize(), new THREE.Vector3(-0.5, -0.86, -0.1).normalize()];
/** The same for everybody but the hero, left and right: aiming, on one knee, low, running. */
const JOINT = {
  aim: [new THREE.Vector3(0.16, -0.98, 0.05).normalize(), new THREE.Vector3(-0.42, -0.9, -0.12).normalize()],
  knee: [new THREE.Vector3(0.1, -0.98, 0.16).normalize(), new THREE.Vector3(-0.42, -0.9, -0.12).normalize()],
  low: [new THREE.Vector3(0.42, -0.86, -0.28).normalize(), new THREE.Vector3(-0.36, -0.66, -0.66).normalize()],
  run: [new THREE.Vector3(0.5, -0.8, -0.33).normalize(), new THREE.Vector3(-0.42, -0.6, -0.68).normalize()],
};
/** How low the knees of somebody who aims while he walks have been bent here: flinch.ts writes the same number, and both count. */
const sunk = new WeakMap<Rig, number>();
/** The sights over the middle of the chest while they aim, m. */ const HIGH = 0.24;
/** How far a hand on the gun turns in its palm towards the forearm, radians: the rest is bent in the wrist. */
const EASE = [0.6, 0.55];
export interface Eye {
  /** where he looks from, in the space of the body */ p: THREE.Vector3;
  dir: THREE.Vector3;
  /** 0..1: the picture is seen from there */ k: number;
}

export class Held {
  readonly o: THREE.Group;
  readonly ways;
  readonly short: boolean;
  // what he wants
  /** Up at the shoulder. */ up = false;
  /** Through the sights. */ sights = false;
  /** Barrel in the space of the body, length 1. */ dir = new THREE.Vector3(0, 0, 1);
  /** For whoever looks out of his own eyes. */ eye: Eye | null = null;
  /** 0..1 running */ run = 0;
  /** 0..1 a wall right in front of the barrel */ wall = 0;
  /** how fast the view turns, radians a second: left, up */ turn = [0, 0];
  /** m/s, and where he is in his step */ pace = 0;
  phase = 0;
  /** Extra handling speed. */ quick = 1;
  /** keeps it out of walls */ aside: Aside | null = null;
  /** 0 on his back or in the belt, 1 in his hands */ drawn = 1;
  /** he has it in one hand already: from there it comes, not from his back; in the space of the body */ start: {
    p: THREE.Vector3;
    q: THREE.Quaternion;
    /** with the left hand too */ both?: boolean;
  } | null = null;
  /** he aims on bent knees */ ducked = false;
  private down = 0;
  /** how much further his chest leans forward then than upright, radians */ private fold = 0;
  /** puts a thing where the gun hangs on his back: his hand goes there first, and the gun comes round his right side */ worn: ((r: Rig, o: THREE.Object3D) => void) | null = null;
  // where it is
  /** 0 low .. 1 at the shoulder, and 0..1 through the sights */ k = 0;
  s = 0;
  /** 0..1 held up before his own eyes, to be loaded */ z = 0;
  private r = 0;
  private w = 0;
  private chest = V();
  private had = false;
  private back = new Spring(420, 34);
  private rise = new Spring(360, 28);
  private yaw = new Spring(320, 24);
  private roll = new Spring(260, 20);
  private lag = [new Spring(130, 19), new Spring(130, 19)];
  private lo = stand();
  private sh = stand();
  private ey = stand();
  readonly at = stand();
  /** 0 in his hands .. 1 on its sling, where that is, and where it was */ slung = 0;
  private sling = stand();
  private was = stand();
  private act: { s: Script; t: number; dur: number; told: number; full: boolean; shell: boolean; on?: (e: 'full' | 'shell' | 'end') => void } | null = null;
  private cross = 0;
  private last = [grip(), grip()];
  private shot = 9;
  /** nothing left: bolt or slide stands open */ open = false;
  private tilt = [0, 0, 0, 0, 0, 0];
  private tl = [0, 0, 0, 0, 0, 0];
  private magAway = [0, 0];
  private butt: THREE.Vector3;
  private sight: THREE.Vector3;
  /** the front of its scope */ private lens: THREE.Vector3;
  private slope: number;
  private relief: number;
  /** the butt over the middle of the chest: so high that the sights come up to his eye, m */ private high = 0.125;
  /** the point of the gun 5 cm before his eye */ private under = V();
  /** his own fine sights, seen only from right behind them */ readonly fine: ReturnType<typeof sights>;
  private fore: THREE.Vector3;
  private well: THREE.Vector3;
  private charge: THREE.Vector3;
  private eject: THREE.Vector3;
  private mouth: THREE.Vector3;
  private out = [0, 0, 0, 0, 0, 0];
  constructor(
    readonly gun: Gun,
    readonly m: Model,
    private play: (sound: string) => void = () => {},
    /** the hero's own: somebody looks through its sights */ private own = false,
  ) {
    this.o = m.o;
    this.ways = WAYS[gun.id];
    this.short = gun.kind === 'pistol';
    const at = (n: string, x: number, y: number, z: number) => m.at(n)?.clone() ?? new THREE.Vector3(x, y, z);
    this.butt = at('butt', 0, 0.05, -0.05);
    this.fore = at('fore', 0, 0.05, 0.28);
    this.well = at('magwell', 0, 0, 0.12);
    this.charge = at('charge', -0.03, 0.08, 0.1);
    this.eject = at('eject', 0, 0.08, 0.1);
    this.mouth = at('muzzle', 0, 0.06, 0.5);
    const glass = gun.aim.scope ? m.at('scope_eye') : null,
      F = (this.fine = glass || !own ? null : sights(gun.id, m))?.s,
      sight = F ? new THREE.Vector3(...F.at) : at('sight', 0, 0.12, 0),
      front = F ? new THREE.Vector3(...F.tip) : at('front', 0, 0.12, 0.5);
    if (!glass && !F) sight.y += this.ways.lift ?? 0.003;
    this.sight = glass?.clone() ?? sight;
    this.lens = this.sight.clone();
    this.lens.z += 0.32;
    this.slope = glass ? 0 : Math.atan2(front.y - sight.y, front.z - sight.z);
    this.relief = glass ? 0.08 : F ? F.eye : this.short ? 0.46 : clamp(sight.z - (this.butt.z + 0.17), 0.15, 0.46);
    if (!own) this.high = clamp(HIGH - sight.y + this.butt.y, 0.11, 0.175);
    this.under
      .set(0, Math.sin(this.slope), Math.cos(this.slope))
      .multiplyScalar(0.05 - this.relief)
      .add(this.sight);
  }
  /** m further from the eye when he aims at the ground: his arms stay as long as they are ahead, else his hands would be in his chest. `y` is how the view points down. */
  private stretch(y: number) {
    if (y >= 0) return 0;
    const m = -0.2 * y - 0.08 * Math.sqrt(1 - y * y),
      R = this.relief;
    return m + Math.sqrt(m * m + R * R + 0.16 * R) - R;
  }
  /** Seconds from low to the shoulder. */ private get time() {
    return (this.gun.aim.time * (this.own ? 1 : 1.4)) / this.quick;
  }
  get busy() {
    return !!this.act;
  }
  /** 0..1 of what he is doing with it */ get done() {
    return this.act?.t ?? 0;
  }
  /** Works the gun: loading or the bolt. `on` hears when the rounds are in, when a case flies out and when it is over. */
  work(kind: 'load' | 'empty' | 'each' | 'work', dur: number, on?: (e: 'full' | 'shell' | 'end') => void) {
    const s = this.ways[kind] ?? (kind === 'empty' || kind === 'each' ? this.ways.load : undefined);
    if (!s) return void on?.('end');
    this.act = { s, t: 0, dur, told: 0, full: false, shell: false, on };
    this.fills = kind !== 'work';
    this.cross = 1;
  }
  /** Seconds until the last sound before the rounds are in, the click he listens for; below 0 after it, NaN without one. */ get click() {
    const A = this.act;
    if (!A || !this.fills) return NaN;
    let at = NaN;
    for (const [t] of A.s.sounds ?? []) if (t <= (A.s.full ?? 1)) at = t;
    return (at - A.t) * A.dur;
  }
  /** What is left of it goes so many times as fast. */ hurry(k: number) {
    if (this.act) this.act.dur /= k;
  }
  /** Leaves off; hands go back by themselves. */ stop() {
    if (this.act) {
      this.act = null;
      this.cross = 1;
    }
  }
  /** One shot: the push of it. */
  fire(power = this.gun.kick.push) {
    const p = Math.min(2.6, power) * (this.short ? 1.15 : 1);
    this.back.v += 1.55 * Math.sqrt(p);
    this.rise.v += (this.short ? 5.4 : 1.7) * p ** 0.7;
    this.yaw.v += (Math.random() - 0.5) * 1.5 * Math.sqrt(p);
    this.roll.v += (Math.random() - 0.35) * 2.4 * Math.sqrt(p);
    this.shot = 0;
  }
  /** Everything that moves with time; before `place`. */
  step(dt: number) {
    const go = (x: number, on: boolean, t: number) => clamp(x + (on ? dt : -dt * 0.85) / t, 0, 1);
    this.k = go(this.k, this.up, this.time);
    this.s = go(this.s, this.sights, this.time);
    if (this.own) this.r += (this.run - this.r) * (1 - Math.exp(-9 * dt));
    else {
      const to = Math.max(this.pace > 2.4 ? 0 : this.run, clamp((this.pace - 2.4) / 1.2, 0, 1));
      this.r += clamp(to - this.r, -dt / 0.35, dt / 0.35);
    }
    this.f = clamp(this.f + (this.act && this.fills && this.act.t < 0.93 ? dt : -dt) / 0.35, 0, 1);
    this.w += (this.wall - this.w) * (1 - Math.exp(-14 * dt));
    this.z = clamp(this.z + (this.act?.s.L && this.act.t < 0.93 ? dt / 0.24 : -dt / 0.3), 0, 1);
    this.shot += dt;
    this.cross = Math.max(0, this.cross - dt / 0.16);
    this.back.step(dt);
    this.rise.step(dt);
    this.yaw.step(dt);
    this.roll.step(dt);
    const heavy = Math.min(1.5, 0.55 + this.gun.weight * 0.1);
    this.lag[0].step(dt, clamp(-this.turn[0] * 0.022 * heavy, -0.09, 0.09));
    this.lag[1].step(dt, clamp(-this.turn[1] * 0.018 * heavy, -0.07, 0.07));
    const A = this.act,
      k = 1 - Math.exp(-16 * dt);
    if (A) {
      A.t = Math.min(1, A.t + dt / A.dur);
      if (A.s.tilt) track(A.s.tilt, A.t, this.tl);
      else this.tl.fill(0);
    } else this.tl.fill(0);
    for (let i = 0; i < 6; i++) this.tilt[i] += (this.tl[i] - this.tilt[i]) * k;
    if (A) {
      const n = A.s.sounds ?? [];
      while (A.told < n.length && n[A.told][0] <= A.t) this.play(n[A.told++][1]);
      if (!A.full && A.s.full !== undefined && A.t >= A.s.full) {
        A.full = true;
        this.open = false;
        A.on?.('full');
      }
      if (!A.shell && A.s.shell !== undefined && A.t >= A.s.shell) {
        A.shell = true;
        A.on?.('shell');
      }
      if (A.t >= 1 && this.act === A) {
        this.act = null;
        if (A.s.L && A.s.L[A.s.L.length - 1][1] !== 'home') this.cross = 1;
        A.on?.('end');
      }
    }
    this.parts();
  }
  private parts() {
    const { m, act: A, out } = this,
      W = this.ways;
    for (const [n, p] of m.parts) {
      const T = A?.s.parts?.[n];
      if (T) track(T, A!.t, out);
      else out.fill(0);
      if (W.slide && W.slide[0] === n) {
        const z = W.slide[1],
          d = 0.055,
          u = this.shot < d ? Math.sin((Math.PI * this.shot) / d) : 0;
        if (this.open && !T) out[2] = z * 0.95;
        else out[2] += z * u;
      }
      if (n === 'trigger') {
        out[3] = this.shot < 0.09 ? 0.22 : 0;
      }
      if (n === 'hammer') out[3] = this.shot < 0.03 ? 0 : -0.55;
      const away = n === 'mag' && A?.s.mag ? track(A.s.mag, A.t, this.magAway)[0] : 0;
      p.o.position.set(p.home.x + out[0], p.home.y + out[1], p.home.z + out[2]);
      p.o.rotation.set(out[3], 0, out[4]);
      if (away > 0) {
        this.pouch(b).sub(p.home);
        p.o.position.addScaledVector(b, away);
        p.o.position.y -= Math.sin(Math.PI * Math.min(1, away)) * 0.09;
      }
      if (n === 'mag' && A?.s.mag) p.o.rotation.x = this.magAway[1];
      const g = A?.s.gone?.[n];
      p.o.visible = !(away > 0.94) && !(g && A!.t > g[0] && A!.t < g[1]);
    }
  }
  /** The belt pouch, seen from the gun. */
  private pouch(out: THREE.Vector3, side = 1) {
    return out
      .set(0.17 * side, this.chest.y - 0.4, this.chest.z + 0.14)
      .sub(this.at.p)
      .applyQuaternion(qa.copy(this.at.q).invert());
  }
  /** he fills the magazine, not only works the bolt */ private fills = false;
  /** 0..1 held level before the chest for it */ private f = 0;
  /** -1..1 the left foot ahead, and how far his shoulders are turned */ private stride = 0;
  private girth = 0;
  private knee = 0;
  private hips = { y: 0, mid: 0, w: 0 };
  /** The knees of a man who walks and aims take up what his steps would lift him: the hips stay nearly level. */
  private level(r: Rig, dt: number) {
    const H = this.hips,
      mine = sunk.get(r) ?? 0,
      other = r.squat === mine ? 0 : r.squat,
      y = r.local('Pelvis', a).y + r.squat,
      fresh = !this.had,
      go = clamp(fresh ? 0 : y - H.y, -0.02, 0.02),
      off = Math.abs(y - H.mid);
    H.y = y;
    H.mid = fresh ? y : H.mid + (y - H.mid) * (1 - Math.exp(-(1.5 + 60 * Math.max(0, off - 0.09)) * dt));
    H.w = clamp(H.w + (this.k > 0.3 && this.b < 0.5 && this.pace > 0.25 && this.pace < 3.6 && r.kneel < 0.05 ? dt : -dt) / 0.3, 0, 1);
    const now = H.w ? soft(H.w) * clamp(0.045 + (y + go - H.mid) * 0.85, 0, 0.12) : 0;
    r.squat = other + now;
    if (now || mine) sunk.set(r, r.squat === now ? now : -1);
  }
  /** 0..1: his steps are made with a rifle, and it lies where their arms carry it */ private b = 0;
  private borne = stand();
  /** Where the arms of his steps carry a gun: its stock ends where that of the rifle they were made with does. */
  private carry(r: Rig) {
    const B = r.bears,
      o = this.borne;
    this.b = this.short ? 0 : soft(clamp(B.w, 0, 1));
    if (!this.b) return;
    o.q.copy(B.q).multiply(UNGRIP);
    o.p.copy(PALM).negate().add(STOCK).sub(this.butt).applyQuaternion(o.q).add(B.p);
  }
  /** Puts the gun where it belongs now and the hands on it. Before the body is posed. */
  place(r: Rig, dt: number) {
    const others = !this.own;
    r.steps?.arm(this.short || this.drawn < 0.4 || this.slung > 0.5 ? 0 : this.up || this.k > 0.7 ? 2 : 1);
    this.carry(r);
    const made = this.b;
    if (others) {
      this.level(r, dt);
      const q = 1 - Math.exp(-20 * dt),
        ahead = r.local('L_Foot', a).z - r.local('R_Foot', b).z;
      this.stride += (clamp(ahead / 0.45, -1, 1) * Math.min(1, this.pace) - this.stride) * q;
      r.local('L_UpperArm', a).sub(r.local('R_UpperArm', b));
      this.girth += (Math.atan2(-a.z, a.x) - this.girth) * q;
      this.knee = soft(clamp(r.kneel, 0, 1));
    } else {
      this.down += ((this.ducked ? 1 - made : 0) - this.down) * (1 - Math.exp(-8 * dt));
      r.local('Neck', a).sub(r.local('Spine2', b));
      this.fold += (Math.max(0, Math.atan2(a.z, a.y) - 0.3) * this.down - this.fold) * (1 - Math.exp(-14 * dt));
    }
    r.local('Spine2', a);
    if (!this.had) {
      this.chest.copy(a);
      this.had = true;
    } else {
      this.chest.x += (a.x - this.chest.x) * (1 - Math.exp(-22 * dt));
      /* a gun at the shoulder does not go up and down with his steps */ const off = Math.abs(a.y - this.chest.y),
        calm = others ? 22 + (4 + 1500 * Math.max(0, off - 0.02) - 22) * soft(this.k) * (1 - this.knee) : 22;
      this.chest.y += (a.y - this.chest.y) * (1 - Math.exp(-calm * dt));
      this.chest.z += (a.z - this.chest.z) * (1 - Math.exp(-22 * dt));
    }
    const C = this.chest,
      d = this.dir,
      k = soft(this.k),
      s = soft(this.s),
      run = soft(clamp(this.r, 0, 1)) * (1 - k),
      step = Math.sin(this.phase * Math.PI * 2),
      sway = Math.sin(this.phase * Math.PI * 4),
      load = this.act && !this.act.s.R && !this.act.s.shell ? 1 : 0;
    /* low: across the body; running: held up before the chest */ const { lo, sh, ey, at } = this;
    if (this.short) {
      lo.p.set(C.x - 0.035, C.y - 0.23, C.z + 0.3);
      c.set(0.12, -0.62, 0.72).normalize();
      facing(c, -0.1, lo.q);
      if (run > 0.001) {
        a.set(C.x - 0.04, C.y - 0.1, C.z + 0.25);
        a.y += sway * 0.018;
        a.x += step * 0.03;
        lo.p.lerp(a, run);
        facing(c.set(0.55, -0.35, 0.6).normalize(), -0.25, qa);
        lo.q.slerp(qa, run);
      }
    } else if (others) this.carried(run);
    else {
      lo.p.set(C.x - 0.15, C.y - 0.2, C.z + 0.19);
      facing(c.set(0.6, -0.4, 0.69).normalize(), -0.22, lo.q);
      if (run > 0.001) {
        a.set(C.x - 0.17 + step * 0.03, C.y - 0.21 + sway * 0.02, C.z + 0.2);
        lo.p.lerp(a, run);
        facing(c.set(0.66, 0.4 + sway * 0.03, 0.5).normalize(), -0.35 + step * 0.06, qa);
        lo.q.slerp(qa, run);
      }
    }
    if (made) {
      const w = made * (1 - soft(this.f));
      lo.p.lerp(this.borne.p, w);
      lo.q.slerp(this.borne.q, w);
    }
    /* at the shoulder: the butt in the hollow under the collar bone, a pistol before the right eye with both arms */ facing(d, 0, sh.q);
    if (this.short) sh.p.set(-0.05, 0.19, 0.02);
    else sh.p.set(others ? -0.138 : -0.18, this.high, 0.085);
    if (this.fold > 0.001) sh.p.applyAxisAngle(a.set(1, 0, 0), this.fold);
    sh.p.add(C);
    if (this.short) sh.p.addScaledVector(d, 0.47);
    else {
      if (made) {
        /* a little higher than it lies there, so that the sights come to his eye */ a.copy(this.butt).applyQuaternion(this.borne.q).add(this.borne.p);
        a.y += 0.045;
        sh.p.lerp(a, made);
      }
      sh.p.sub(a.copy(this.butt).applyQuaternion(sh.q));
    }
    if (this.w > 0.01) {
      const w = soft(clamp(this.w, 0, 1));
      sh.p.y -= 0.12 * w;
      sh.p.z -= 0.05 * w;
      facing(
        c
          .copy(d)
          .lerp(a.set(0.25, 0.8, 0.45), w * 0.9)
          .normalize(),
        0,
        sh.q,
      );
    }
    at.p.lerpVectors(lo.p, sh.p, k);
    at.q.slerpQuaternions(lo.q, sh.q, k);
    const I = this.eye,
      eye = I ? I.k : 0;
    this.fine?.show(eye * s > 0.3);
    if (I && eye > 0.001) {
      /* seen from his own eyes: beside the middle, or the sights on the line of the view */
      side.crossVectors(UP, I.dir).normalize();
      up.crossVectors(I.dir, side);
      const f = 1 - s,
        far = this.short ? this.stretch(I.dir.y) : 0;
      ey.p
        .copy(I.p)
        .addScaledVector(side, this.short ? -0.085 : -0.1)
        .addScaledVector(up, (this.short ? -0.135 : -0.165) - run * 0.05 - this.w * 0.05)
        .addScaledVector(I.dir, this.short ? 0.4 + far : 0.2);
      ey.p
        .addScaledVector(side, step * 0.006 * Math.min(1.4, this.pace * 0.4) * f)
        .addScaledVector(up, -Math.abs(step) * 0.007 * Math.min(1.4, this.pace * 0.4) * f);
      facing(
        c
          .copy(d)
          .lerp(
            a
              .copy(I.dir)
              .multiplyScalar(0.55)
              .addScaledVector(side, 0.65)
              .addScaledVector(up, -0.25 + this.w),
            Math.max(run * 0.85, this.w * 0.6),
          )
          .normalize(),
        -0.04 * f - run * 0.25,
        ey.q,
      );
      if (s > 0.001) {
        facing(I.dir, 0, qa).multiply(qb.setFromAxisAngle(a.set(1, 0, 0), this.slope));
        b.copy(I.p).addScaledVector(I.dir, this.relief + far).sub(c.copy(this.sight).applyQuaternion(qa));
        ey.p.lerp(b, s);
        ey.q.slerp(qa, s);
        const j = 0.0016 * Math.min(1.5, this.pace * 0.45);
        ey.p.addScaledVector(side, step * j * s).addScaledVector(up, sway * j * 0.7 * s);
      }
      if (this.z > 0.001) {
        /* on its side a little, so that one sees the magazine go out and in */ const z = soft(this.z);
        side.crossVectors(UP, I.dir).normalize();
        up.crossVectors(I.dir, side);
        b.copy(I.p)
          .addScaledVector(side, -0.06)
          .addScaledVector(up, this.short ? -0.05 : -0.13)
          .addScaledVector(I.dir, 0.36);
        facing(c.copy(I.dir).addScaledVector(up, 0.3).addScaledVector(side, 0.25).normalize(), 0.5, qa);
        ey.p.lerp(b, z);
        ey.q.slerp(qa, z);
      }
      at.p.lerp(ey.p, eye);
      at.q.slerp(ey.q, eye);
    }
    /* the push of a shot and the weight that comes after the view, about the butt; the tilt while loading, about the grip */ const calm = 1 - 0.62 * s * eye,
      T = this.tilt,
      cheek = this.fine ? s * eye : 0;
    near.copy(this.under).applyQuaternion(at.q).add(at.p);
    a.copy(this.butt).applyQuaternion(at.q);
    at.p.add(a);
    at.q.multiply(
      qa.setFromEuler(
        E.set(-(this.rise.x * calm + this.lag[1].x * calm) * (0.35 + 0.65 * Math.max(k, eye)), (this.yaw.x * 0.6 + this.lag[0].x) * calm, this.roll.x * calm),
      ),
    );
    at.p.sub(a.copy(this.butt).applyQuaternion(at.q));
    /* with his cheek on the stock the gun does not rise under his eye and comes only so near to it: else one looks into its open inside */ let push =
      this.back.x * (0.5 + 0.5 * calm);
    if (cheek > 0) {
      const lift = c
          .copy(this.under)
          .applyQuaternion(at.q)
          .add(at.p)
          .sub(near)
          .dot(up.crossVectors(I!.dir, side.crossVectors(UP, I!.dir).normalize())),
        room = this.fine!.s.room;
      if (lift > 0) at.p.addScaledVector(up, -lift * cheek);
      if (room && push > 0) push += (push / Math.cbrt(1 + (push / room) ** 3) - push) * cheek;
    }
    b.set(0, 0, -push).applyQuaternion(at.q);
    at.p.add(b);
    const low = eye > 0.5 ? 0.75 : 1;
    at.p.add(b.set(T[3], T[4] - (load ? 0.02 : 0), T[5]).applyQuaternion(at.q));
    at.q.multiply(qa.setFromEuler(E.set(-T[0] * low, T[1] * low, T[2] * low)));
    if (this.drawn < 1 && this.own && this.worn && !this.start && !this.short) this.round(r, clamp((this.drawn - GRAB) / (1 - GRAB), 0, 1));
    else if (this.drawn < 1) {
      const x = soft(this.drawn);
      if (this.start) {
        b.copy(this.start.p);
        qa.copy(this.start.q);
      } else if (this.short) {
        b.set(C.x - 0.2, C.y - 0.42, C.z + 0.02);
        facing(c.set(0.05, -0.98, 0.2).normalize(), 0, qa);
      } else {
        /* muzzle down behind his arm, as it hangs on his back: it swings up past his side */ b.set(C.x - 0.24, C.y - 0.02, C.z - 0.06);
        facing(c.set(0.1, -0.95, -0.2).normalize(), 0, qa);
      }
      at.p.lerpVectors(b, at.p, x);
      qa.slerp(at.q, x);
      at.q.copy(qa);
    } else this.start = null;
    this.aside?.keep(r.root, at.p, at.q, this.butt, this.mouth, 1 - eye, dt);
    this.o.position.copy(at.p);
    this.o.quaternion.copy(at.q);
    this.hands(r);
    if (this.slung > 0) {
      /* let go again before it was over */ this.slung = Math.max(0, this.slung - dt / 0.35);
      const w = soft(this.slung);
      this.o.position.lerp(this.sling.p, w);
      this.o.quaternion.slerp(this.sling.q, w);
      for (const q of r.palms) q.w *= 1 - w;
    }
    /* the chest behind it */ const u = Math.max(k, 0) * (1 - eye * 0.5);
    r.bend = (this.short ? 0.05 : others ? 0.13 + 0.14 * this.knee : 0.09) * u * (1 - made) - RISE * this.down * k;
    r.twist = (this.short ? -0.1 : -0.37) * u * (1 - made);
    if (this.worn && this.own && !this.start && this.drawn < 0.6) r.twist -= 0.3 * Math.sin((Math.PI * this.drawn) / 0.6);
    r.steady = Math.min(1, this.drawn) * (1 - this.slung) * (this.short ? 0.6 * k : 0.7 + 0.25 * k - (others ? 0.35 * run : 0)) * (1 - 0.7 * made);
    r.aimPitch = clamp(-Math.asin(clamp(d.y, -1, 1)) * 0.32, -0.3, 0.3) * u;
  }
  /** Off his back or onto it, x 0..1: past his right shoulder, muzzle up, then down before him. */
  private round(r: Rig, t: number) {
    const { at, chest: C, tmp } = this,
      /* a hand sets off and arrives softly */ x = soft(t),
      /* it turns later than it moves, or the barrel goes through his head */ y = x ** 1.6;
    this.worn!(r, tmp);
    tmp.matrix.decompose(tmp.position, tmp.quaternion, tmp.scale);
    b.set(C.x - 0.6, C.y - 0.24, C.z - 0.08);
    facing(c.set(-0.3, 0.9, 0.3).normalize(), 0, qb);
    /* one bend through the place beside his arm */ tmp.position.lerp(b, x);
    at.p.copy(tmp.position.lerp(b.lerp(at.p, x), x));
    tmp.quaternion.slerp(qb, y);
    at.q.copy(tmp.quaternion.slerp(qb.slerp(at.q, y), y));
  }
  private tmp = new THREE.Object3D();
  /** Low, running and while he loads, for everybody but the hero: the gun hangs on both arms and goes with his shoulders and steps. */
  private carried(run: number) {
    const { lo, chest: C, stride: s } = this,
      f = soft(this.f) * (1 - run),
      bob = this.hips.y - this.hips.mid;
    lo.p.set(C.x - 0.15 + s * 0.012, C.y - 0.25 + 0.06 * this.knee - Math.abs(s) * 0.008, C.z + 0.17 + 0.03 * this.knee);
    facing(c.set(0.5, -0.5 + s * 0.02, 0.7).normalize(), -0.3 + s * 0.03, lo.q);
    if (run > 0.001) {
      a.set(C.x - 0.16 + s * 0.045, C.y - 0.24 - bob * 0.5, C.z + 0.19 + s * 0.02);
      lo.p.lerp(a, run);
      facing(c.set(0.66 - s * 0.05, 0.42 - bob * 1.2, 0.5 + s * 0.08).normalize(), -0.35 + s * 0.12, qa);
      lo.q.slerp(qa, run);
    }
    if (f > 0.001) {
      lo.p.lerp(a.set(C.x - 0.13, C.y - 0.13, C.z + 0.23), f);
      facing(c.set(0.34, 0.12, 0.93).normalize(), 0, qa);
      lo.q.slerp(qa, f);
    }
    /* about the middle of his chest */ qa.setFromAxisAngle(UP, clamp(this.girth, -0.5, 0.5) * 0.55 * (1 - f));
    lo.p
      .sub(a.set(C.x, 0, C.z))
      .applyQuaternion(qa)
      .add(a);
    lo.q.premultiply(qa);
  }
  /** Loading he looks down at his hands for a moment. After whoever leads him has turned his head. */
  glance(r: Rig) {
    const A = this.act;
    if (!A || !this.fills) return;
    const k = soft(clamp(Math.min((A.t - 0.08) / 0.12, (0.62 - A.t) / 0.14), 0, 1));
    r.lookPitch += (-0.5 - r.lookPitch) * k;
    r.lookYaw += (0.08 - r.lookYaw) * k;
  }
  /** Somebody has an arm round his neck: he lets go of it, and it hangs on its sling across his chest however he sinks. In the space of the body, like `place`. */
  hang(r: Rig, dt: number) {
    const { o, was, sling } = this;
    if (!this.slung) {
      was.p.copy(o.position);
      was.q.copy(o.quaternion);
    }
    this.slung = Math.min(1, this.slung + dt / 0.35);
    r.local('L_UpperArm', a);
    r.local('R_UpperArm', b);
    near.subVectors(a, b).normalize();
    r.local('Neck', up).sub(r.local('Pelvis', a));
    c.crossVectors(near, up).normalize();
    up.crossVectors(c, near);
    sling.q.setFromRotationMatrix(M.makeBasis(near, up, c));
    r.local('Spine2', sling.p).add(a.set(-0.1, -0.06, 0.17).applyQuaternion(sling.q));
    sling.q.multiply(facing(c.set(0.64, -0.76, 0.08).normalize(), 0, qa));
    const k = soft(this.slung);
    o.position.lerpVectors(was.p, sling.p, k);
    o.quaternion.slerpQuaternions(was.q, sling.q, k);
  }
  private where(i: 0 | 1, w: Place, g: Grip) {
    const { at, m } = this;
    let h = w as string;
    const p = g.p;
    if (i) {
      if (w === 'bolt') {
        p.copy(this.charge);
        this.moved(this.ways.slide?.[0] ?? 'bolt', p);
        p.x -= 0.012;
      } else if (w === 'pouch') {
        this.pouch(p, -1);
      } else if (w === 'top') {
        p.copy(this.eject).setX(-0.03);
        p.y += 0.055;
        p.z -= 0.02;
      } else p.set(-0.012, -0.012, -0.012);
    } else
      switch (w) {
        case 'home':
          p.copy(this.fore);
          if (this.short) h = 'twin';
          else {
            p.y += 0.004;
            p.z -= Math.max(0, this.slid);
          }
          if (this.ways.foreOn) this.moved(this.ways.foreOn, p);
          break;
        case 'mag': {
          const q = m.parts.get('mag');
          p.copy(q ? q.o.position : this.well);
          if (this.short) {
            p.y -= 0.03;
          } else {
            p.y -= 0.085;
            p.z += 0.01;
          }
          p.x += 0.018;
          break;
        }
        case 'pouch':
          this.pouch(p);
          break;
        case 'bolt':
          p.copy(this.charge);
          this.moved(this.ways.slide?.[0] ?? 'bolt', p);
          p.x += 0.015;
          break;
        case 'gate':
          p.copy(this.ways.foreOn === 'barrels' ? this.eject : this.well);
          if (this.ways.foreOn === 'barrels') {
            this.moved('barrels', p);
            p.z -= 0.03;
          }
          p.y -= 0.03;
          p.x += 0.02;
          break;
        case 'cover':
          p.copy(this.eject).setX(0.01);
          p.y += 0.05;
          p.z -= 0.02;
          break;
        default:
          p.copy(this.eject).setX(0.01);
          p.y += 0.06;
          p.z -= 0.02;
      }
    const K = HOLD[(i ? 'R' : 'L') + h];
    p.applyQuaternion(at.q).add(at.p);
    g.f.fromArray(K[0]);
    g.n.fromArray(K[1]);
    if (w !== 'pouch') {
      g.f.applyQuaternion(at.q);
      g.n.applyQuaternion(at.q);
    }
    g.grip = K[2];
    return g;
  }
  /** Where a point of a part is now that the part has moved. */
  private moved(part: string, p: THREE.Vector3) {
    const q = this.m.parts.get(part);
    if (q) p.sub(q.home).applyQuaternion(q.o.quaternion).add(q.o.position);
  }
  private ga = grip();
  private gb = grip();
  /** m his left hand lies further back on the wood than the gun asks for, because his arm is not longer: one place for each gun, whatever he does */ private slid =
    -1;
  private arm = [0, 0];
  private elbow = [ELBOW[0].clone(), ELBOW[1].clone()];
  /** the elbows went the way of his steps in the last picture */ private bent = false;
  /** Once for each gun and man: aiming ahead, the left arm stays a little bent. */
  private reach(r: Rig) {
    r.local('L_UpperArm', a);
    this.arm[0] = a.distanceTo(r.local('L_Forearm', b));
    this.arm[1] = b.distanceTo(r.local('L_Hand', c));
    if (this.arm[0] < 0.1) return; /* not posed yet */
    const R = (this.arm[0] + this.arm[1]) * 0.86 + 0.08,
      x = this.chest.x - 0.18 - a.x,
      y = this.chest.y + 0.125 - this.butt.y + this.fore.y - a.y,
      far = Math.sqrt(Math.max(0.01, R * R - x * x - y * y)) + a.z + 0.05 - (this.chest.z + 0.085 - this.butt.z);
    this.slid = this.short ? 0 : clamp(this.fore.z - far, 0, Math.max(0, this.fore.z - this.well.z - 0.055));
  }
  /** The hand turns in its palm so that the forearm runs on into it, as far as it still holds the gun. */
  private ease(r: Rig, i: 0 | 1, g: Grip, w: number) {
    const [m, n] = this.arm,
      S = r.local(i ? 'R_UpperArm' : 'L_UpperArm', a),
      H = b.copy(g.p).addScaledVector(g.f, -0.09).addScaledVector(g.n, -0.025),
      u = c.subVectors(H, S),
      d = clamp(u.length(), Math.abs(m - n) + 0.02, m + n - 0.005);
    u.normalize();
    const along = (m * m - n * n + d * d) / (2 * d),
      out = Math.sqrt(Math.max(0, m * m - along * along));
    side.copy(this.elbow[i]).addScaledVector(u, -this.elbow[i].dot(u)).normalize();
    /* from the elbow to the wrist, laid flat into the palm */ up.copy(u)
      .multiplyScalar(d - along)
      .addScaledVector(side, -out);
    up.addScaledVector(g.n, -up.dot(g.n)).normalize();
    const t = Math.atan2(side.crossVectors(g.f, up).dot(g.n), g.f.dot(up));
    g.f.applyAxisAngle(g.n, clamp(t * 0.8, -EASE[i], EASE[i]) * w);
  }
  private hands(r: Rig) {
    const A = this.act;
    if (this.slid < 0) this.reach(r);
    if ((!this.own || this.b) && !this.short) {
      const run = soft(clamp(this.r, 0, 1)),
        k = soft(this.k);
      for (const i of [0, 1])
        this.elbow[i]
          .copy(JOINT.low[i])
          .lerp(JOINT.run[i], run)
          .lerp(a.copy(JOINT.aim[i]).lerp(JOINT.knee[i], this.knee), Math.max(k, soft(this.f) * (1 - run)))
          .normalize();
    }
    if (this.b || this.bent)
      for (const i of [0, 1]) {
        if (this.own) this.elbow[i].lerp(ELBOW[i], 1 - this.b);
        /* the men they were made of let their elbows stand out further than anybody does */ this.elbow[i].lerp(r.bears.elbow[i], this.b * 0.3).normalize();
      }
    this.bent = this.b > 0;
    for (const i of [0, 1] as const) {
      const [x, y, k] = A ? hand(i ? A.s.R : A.s.L, A.t) : (['home', 'home', 0] as const),
        g = this.where(i, x, this.ga),
        P = r.palms[i],
        l = this.last[i];
      if (k > 0) {
        const h = this.where(i, y, this.gb);
        g.p.lerp(h.p, k);
        g.p.z += Math.sin(Math.PI * k) * (x === 'home' || y === 'home' ? 0.02 : 0);
        g.f.lerp(h.f, k).normalize();
        g.n.lerp(h.n, k).normalize();
        g.grip += (h.grip - g.grip) * k;
        g.grip -= Math.sin(Math.PI * k) * 0.25;
      }
      const hold = (x === 'home' ? 1 - k : 0) + (y === 'home' ? k : 0);
      if (hold > 0 && !this.short && this.slid >= 0) {
        g.n.addScaledVector(g.f, -g.n.dot(g.f)).normalize();
        this.ease(r, i, g, hold);
      }
      const c1 = soft(this.cross);
      if (c1 > 0 && this.had) {
        g.p.lerp(l.p, c1);
        g.f.lerp(l.f, c1).normalize();
        g.n.lerp(l.n, c1).normalize();
      } else {
        l.p.copy(g.p);
        l.f.copy(g.f);
        l.n.copy(g.n);
      }
      P.p.copy(g.p);
      P.f.copy(g.f);
      P.n.copy(g.n);
      P.grip = g.grip;
      P.index = i && x === 'home' && !k ? 0.42 : g.grip;
      P.dir = 1;
      P.w =
        this.drawn >= 1 || (this.start && (i || this.start.both))
          ? 1
          : i
            ? soft(clamp(this.worn && this.own ? this.drawn / GRAB : this.drawn * 3, 0, 1))
            : soft(clamp(this.drawn * 2 - 1, 0, 1));
      P.elbow = this.elbow[i];
      if (i && this.worn && this.own && !this.start)
        this.elbow[1]
          .copy(ELBOW[1])
          .lerp(BEHIND, Math.sin(Math.PI * Math.sqrt(clamp(this.drawn, 0, 1))))
          .normalize();
    }
  }
  /** A rider turns in the saddle: the gun, and the hands that hold it, go round his spine. `free`: the left hand has the reins. */
  spin(r: Rig, by: number, free: boolean) {
    const o = this.o,
      C = this.chest;
    qa.setFromAxisAngle(UP, by);
    const round = (p: THREE.Vector3) => {
      a.set(C.x, p.y, C.z);
      p.sub(a).applyQuaternion(qa).add(a);
    };
    round(o.position);
    o.quaternion.premultiply(qa);
    for (const i of [0, 1]) {
      if (!i && free) continue;
      const P = r.palms[i];
      round(P.p);
      P.f.applyQuaternion(qa);
      P.n.applyQuaternion(qa);
      if (P.elbow) P.elbow = b.copy(P.elbow).applyQuaternion(qa).clone();
    }
    r.twist = by - (free ? 0.12 : 0.3) * this.k;
  }
  /** A place on it in the world, after the body was moved. */
  mark(n: 'muzzle' | 'eject' | 'glass', out: THREE.Vector3) {
    this.o.updateWorldMatrix(true, false);
    return out.copy(n === 'muzzle' ? this.mouth : n === 'eject' ? this.eject : this.lens).applyMatrix4(this.o.matrixWorld);
  }
  /** Some steps away the plain one does. */ far(on: boolean) {
    plain(this.m, on);
  }
  /** How long it is from the shoulder on, m. */ get length() {
    return this.mouth.z - (this.short ? -0.4 : this.butt.z);
  }
  /** Nothing in his hands any more. */ static free(r: Rig | null) {
    if (!r) return;
    r.steps?.arm(0);
    for (const p of r.palms) {
      p.w = 0;
      p.elbow = p.index = undefined;
    }
    r.bend = r.twist = r.aimPitch = r.steady = 0;
    if (sunk.get(r) === r.squat) r.squat = 0;
    sunk.delete(r);
  }
}
const cuts = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>(),
  whole = new WeakMap<THREE.Mesh, THREE.BufferGeometry>();
/** The part of a form that hangs on these bones, or on all but these. */
function cut(g: THREE.BufferGeometry, bones: string[], these: RegExp, but = false) {
  let s = cuts.get(g);
  if (s) return s;
  const { skinIndex: j, skinWeight: w } = g.attributes,
    x = g.index!,
    its = bones.map((n) => these.test(n)),
    on = (i: number) => [0, 1, 2, 3].reduce((a, c) => a + (its[j.getComponent(i, c)] ? w.getComponent(i, c) : 0), 0) > 0.5 !== but,
    l: number[] = [];
  for (let i = 0; i < x.count; i += 3) if (on(x.getX(i))) l.push(x.getX(i), x.getX(i + 1), x.getX(i + 2));
  s = new THREE.BufferGeometry();
  for (const [n, a] of Object.entries(g.attributes)) s.setAttribute(n, a);
  s.setIndex(l);
  cuts.set(g, s);
  return s;
}
/** Out of his own eyes one sees his arms, legs and shoes, not the inside of his head and waistcoat. The shadow stays whole. */
export function bare(r: Rig, on: boolean, hands = true) {
  const { def } = r;
  for (const [parts, defs] of [
    [r.full, def.meshes],
    [r.low, def.low],
  ] as const)
    parts.forEach((m, i) => {
      const n = (m.material as THREE.Material).name ?? '',
        gear = /^(jan|laila)_gear/.test(n),
        part = on && hands && (gear || /^(jan|laila)_cloth/.test(n)),
        was = whole.get(m);
      m.layers.mask = on && !part && !(hands && /_body/.test(n)) ? 0 : 1;
      if (part && !was) {
        const names = defs[i].joints.map((j) => def.bones[j].name);
        whole.set(m, m.geometry);
        m.geometry = gear ? cut(m.geometry, names, /Foot|Toe|Calf/) : cut(m.geometry, names, /Head|Eye|Jaw|Lip|Brow|Cheek|Nose/, true);
      } else if (!part && was) {
        m.geometry = was;
        whole.delete(m);
      }
    });
}
