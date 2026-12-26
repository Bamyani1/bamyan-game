import * as THREE from 'three';
import type { Rig } from './rig';

/** What a man does while he crouches or hides: he looks to one side and to the other, keeps an eye on whoever hunts him, ducks before a light, shifts his weight and puts a hand on the wall, on his knee or on the ground. Nothing comes at even times. The closer the danger, the less of him moves: at last only his eyes. */
const R = Math.random,
  wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  smooth = (x: number) => {
    x = Math.min(1, Math.max(0, x));
    return x * x * (3 - 2 * x);
  };
type At = { position: THREE.Vector3 };
type Beam = { x: number; y: number; z: number; yaw: number; half: number; far: number };
/** The cones of light drawn since his last step: searchlights and torches put themselves here. */
const beams: Beam[] = [];
export const shines = (p: THREE.Vector3, yaw: number, half: number, far: number) => {
  if (beams.length < 12) beams.push({ x: p.x, y: p.y, z: p.z, yaw, half, far });
};
/** What passes close by and would see him move, though it hunts nobody: the trucks at the corner. Told anew each step, the nearest only. */
let passer: { x: number; y: number; z: number; far: number } | null = null;
export const passes = (p: THREE.Vector3, far: number) => void (passer = { x: p.x, y: p.y, z: p.z, far });
/** 0 none, 1 on the wall, 2 on the knee, 3 on the ground */
export type Rest = 0 | 1 | 2 | 3;
export interface Around {
  on: boolean;
  still: boolean;
  /** both hands are his own */ free: boolean;
  yaw: number;
  /** how fast the view turns, radians a second */ turns: number;
  pos: THREE.Vector3;
  /** whoever hunts him, the nearest */ foe: At | null;
  /** a wall within reach of his left (1) or right (-1) hand */ wall(side: number, at: THREE.Vector3, out: THREE.Vector3): boolean;
}

/** The hero's own, while he hides: his friends beside him go by it. */
export let chief: Hide | null = null;
export class Hide {
  /** where he looks beside the way he would look anyway, radians */ yaw = 0;
  pitch = 0;
  /** somebody or something he keeps an eye on */ at: THREE.Vector3 | null = null;
  /** 0 he moves freely .. 1 only his eyes move */ hush = 0;
  /** 0..1: head down, shoulders up, a light is close */ duck = 0;
  /** the weight over one leg or the other, metres */ x = 0;
  y = 0;
  rest: Rest = 0;
  side = 1;
  /** 0..1: the hand lies there */ w = 0;
  readonly spot = new THREE.Vector3();
  readonly out = new THREE.Vector3();
  private t = 1;
  private s = 1;
  private eyeT = 0;
  /** what is to be feared just now: a light, a man, a truck */ private danger = new THREE.Vector3();
  private threat = false;
  private stood = 0;
  private shiftT = 2;
  private tx = 0;
  private ty = 0;
  private vx = 0;
  private vy = 0;
  private restT = 0;
  private next: Rest = 0;

  step(dt: number, o: Around) {
    const e = (k: number) => 1 - Math.exp(-k * dt);
    let near = 0,
      lamp: Beam | null = null;
    if (o.on)
      for (const b of beams) {
        const dx = o.pos.x - b.x,
          dz = o.pos.z - b.z,
          d = Math.hypot(dx, dz),
          a = Math.abs(wrap(Math.atan2(dx, dz) - b.yaw)) - b.half;
        if (d > b.far + 5 || a > 1) continue;
        const n = smooth(1 - (d * Math.sin(Math.max(0, a))) / 4) * smooth((b.far + 5 - d) / 5);
        if (n > near) {
          near = n;
          lamp = b;
        }
      }
    beams.length = 0;
    this.duck += ((o.on ? near : 0) - this.duck) * e(near > this.duck ? 9 : 2.2);
    const far = o.foe ? Math.hypot(o.foe.position.x - o.pos.x, o.foe.position.z - o.pos.z) : 99,
      by = passer,
      fear = by ? smooth((2 * (by.far - Math.hypot(by.x - o.pos.x, by.z - o.pos.z))) / by.far) : 0,
      hush = !o.on ? 0 : Math.max(near * 1.6, smooth((17 - far) / 9), fear);
    passer = null;
    this.hush += (Math.min(1, hush) - this.hush) * e(4);
    this.stood = o.on && o.still ? this.stood + dt : 0;
    const what = near > 0.2 ? lamp : (o.foe?.position ?? (fear > 0 ? by : null));
    this.threat = !!what;
    if (what) this.danger.set(what.x, what.y + (what === o.foe?.position ? 1.5 : 0), what.z);
    this.watch(dt, o, far < 12);
    this.weight(dt, o);
    this.hand(dt, o);
    if (o.on) chief = this;
    else if (chief === this) chief = null;
  }
  /** One who hides beside him: the same fear a moment later, but his own glances, and his hands stay where they are. */
  follow(dt: number, o: Pick<Around, 'on' | 'still' | 'turns'>, to: Hide) {
    const e = 1 - Math.exp(-3 * dt);
    this.duck += (to.duck - this.duck) * e;
    this.hush += (to.hush - this.hush) * e;
    this.threat = to.threat;
    this.danger.copy(to.danger);
    this.stood = o.still ? this.stood + dt : 0;
    this.watch(dt, o, to.hush > 0.8);
    this.weight(dt, o);
  }
  private watch(dt: number, o: Pick<Around, 'on' | 'still' | 'turns'>, close: boolean) {
    if (!o.on) {
      this.yaw = this.pitch = 0;
      this.at = null;
      this.t = 0.8 + R();
      this.eyeT = 0.4;
      return;
    }
    // the one who hunts him, or the light: a look, away again, and back
    if ((this.eyeT -= dt) <= 0) {
      if (this.at || !this.threat) {
        this.at = null;
        this.eyeT = (close ? 0.5 : 1.2) + 2.6 * R() * R();
      } else {
        this.at = this.danger;
        this.eyeT = 0.8 + 1.8 * R() * (close ? 1.4 : 1);
      }
    }
    if (!this.threat) this.at = null;
    // about him: one side, sometimes further round or the other side at once, then ahead for a while
    if (o.turns > 1.2) {
      this.yaw = this.pitch = 0;
      this.t = Math.max(this.t, 0.7);
    }
    if ((this.t -= dt) > 0) return;
    const back = this.yaw !== 0 && R() < 0.72;
    if (back) {
      this.yaw = this.pitch = 0;
      this.t = o.still ? 0.9 + 4.6 * R() * R() : 1.8 + 5 * R();
    } else {
      if (this.yaw !== 0 || R() < 0.66) this.s = -this.s;
      this.yaw = this.s * (o.still ? 0.35 + 0.65 * R() : 0.25 + 0.4 * R());
      this.pitch = (R() - 0.6) * 0.16;
      this.t = 0.45 + 1.7 * R();
    }
  }
  /** From one leg to the other, slowly, over feet that stay. */
  private weight(dt: number, o: Pick<Around, 'still'>) {
    if (this.stood < 0.5) this.tx = this.ty = 0;
    else if ((this.shiftT -= dt) < 0) {
      this.tx = (this.tx > 0 || (this.tx === 0 && R() < 0.5) ? -1 : 1) * (0.018 + 0.03 * R());
      this.ty = -0.025 * R();
      this.shiftT = 3.5 + 8 * R();
    }
    const k = 1 - 0.8 * this.hush,
      w = o.still ? 3.2 : 9;
    this.vx += (w * w * (this.tx * k - this.x) - 2 * w * this.vx) * dt;
    this.x += this.vx * dt;
    this.vy += (w * w * (this.ty * k - this.y) - 2 * w * this.vy) * dt;
    this.y += this.vy * dt;
  }
  private hand(dt: number, o: Around) {
    const can = o.on && o.free && this.stood > 0.9;
    /* where he must not move the hand stays as it is */ if (can && this.hush < 0.6 && (this.restT -= dt) < 0) {
      this.next = this.rest || this.next ? 0 : R() < 0.7 ? 2 : 3;
      this.side = R() < 0.65 ? 1 : -1;
      if (!this.rest) for (const s of [1, -1]) if (o.wall(s, this.spot, this.out)) ((this.next = 1), (this.side = s));
      this.restT = this.next === 3 ? 2.5 + 4 * R() : this.next ? 5 + 9 * R() : 1.5 + 5 * R();
      if (this.next && !this.rest) this.rest = this.next;
    }
    if (!can) this.next = 0;
    this.w += ((can && this.next === this.rest && this.rest ? 1 : 0) - this.w) * e_(dt, can ? 3.4 : 8);
    if (this.w < 0.02 && this.next !== this.rest) {
      this.w = 0;
      this.rest = 0;
    }
  }
}
const e_ = (dt: number, k: number) => 1 - Math.exp(-k * dt);
const a_ = new THREE.Vector3(),
  low = new THREE.Vector3(),
  b_ = new THREE.Vector3(),
  q_ = new THREE.Quaternion();
/** Lays the hand where it rests. */
export function lay(r: Rig, h: Hide) {
  const i = h.side > 0 ? 0 : 1,
    o = r.palms[i],
    x = h.side,
    w = smooth(h.w);
  if (h.rest === 1) {
    r.root.updateWorldMatrix(true, false);
    r.root.worldToLocal(o.p.copy(h.spot));
    b_.copy(h.out).applyQuaternion(r.root.getWorldQuaternion(q_).invert());
    o.p.addScaledVector(b_, 0.03);
    o.f
      .set(0, 1, 0)
      .addScaledVector(b_, -b_.y)
      .add(a_.set(-b_.z, 0, b_.x).multiplyScalar(0.35 * x))
      .normalize();
    o.n.copy(b_).negate();
    o.elbow = low.set(0.3 * x, -0.9, -0.35);
  } else if (h.rest === 2) {
    r.local(i ? 'R_Calf' : 'L_Calf', o.p);
    r.local(i ? 'R_Thigh' : 'L_Thigh', a_);
    b_.copy(o.p).sub(a_).normalize();
    o.p.addScaledVector(b_, -0.05).y += 0.075;
    o.f
      .copy(b_)
      .multiplyScalar(0.8)
      .add(a_.set(-x * 0.35, -0.3, 0.2))
      .normalize();
    o.n.set(0, -1, 0).addScaledVector(o.f, o.f.y).normalize();
    o.elbow = low.set(0.55 * x, -0.7, -0.45);
  } else {
    r.local('Pelvis', a_);
    o.p.set(a_.x + x * 0.25, 0.045, a_.z + 0.42);
    o.f.set(x * 0.25, -0.12, 1).normalize();
    o.n.set(0, -1, 0).addScaledVector(o.f, o.f.y).normalize();
  }
  if (h.rest === 3) o.elbow = undefined;
  o.dir = 1;
  o.grip = h.rest === 2 ? 0.3 : 0.1;
  o.w = w;
}
