import * as THREE from 'three';
import type { KeyBone } from './rig';

/** Signs of life on top of any pose: breath, cold, a start, and what the face shows. Whoever owns the body sets the numbers; the rig asks for the bends. Numbers for breath, blinks and shivering: docs/alive.md. */
const q = new THREE.Quaternion(),
  X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  Z = new THREE.Vector3(0, 0, 1),
  TAU = Math.PI * 2;
const smooth = (x: number) => {
    x = Math.min(1, Math.max(0, x));
    return x * x * (3 - 2 * x);
  },
  clamp = (x: number) => Math.min(1, Math.max(0, x));
type Give = (bone: KeyBone, q: THREE.Quaternion) => void;

/** What the face shows, each 0..1; the rig turns them into movements of the face bones. */
export class Mien {
  /** brows raised, drawn together, pulled down */ up = 0;
  knit = 0;
  down = 0;
  /** lids narrowed, eyes wide */ squint = 0;
  wide = 0;
  /** jaw open, corners apart, lips forward, lips pressed shut, upper lip raised, corners down */ open = 0;
  spread = 0;
  round = 0;
  press = 0;
  sneer = 0;
  sad = 0;
  /** lower lip to the upper teeth (f, v), teeth that knock */ bite = 0;
  chatter = 0;
  clear() {
    this.up =
      this.knit =
      this.down =
      this.squint =
      this.wide =
      this.open =
      this.spread =
      this.round =
      this.press =
      this.sneer =
      this.sad =
      this.bite =
      this.chatter =
        0;
  }
}

export class Vital {
  /** how hard he breathes: 0 at rest, 1 after a long sprint. `auto`: nobody sets it, so it follows how fast he goes */ air = 0;
  auto = true;
  /** 0..1: shoulders up, arms in, shivering in bursts */ cold = 0;
  /** hurts now, strains, is frightened, watches closely, each 0..1 */ pain = 0;
  effort = 0;
  fear = 0;
  heed = 0;
  /** eyes narrowed against sun, dust or rain */ squint = 0;
  /** bent over to get his breath, 0..1; a bow of the back and a turn of the chest to his left, radians */ spent = 0;
  bow = 0;
  turn = 0;
  /** head down between the shoulders, 0..1 */ duck = 0;
  /** the head beyond where he looks: a nod (radians, down is more) and a tilt to his left */ nod = 0;
  tilt = 0;
  /** mouth shapes of the word he speaks, set by whoever speaks for him */ say = new Mien();
  /** the sum, for the rig */ readonly face = new Mien();
  /** chest full 0..1; true while he breathes in */ chest = 0;
  drawing = false;
  /** called at the turn of each breath when he can be heard: in or out, how hard 0..1 */ onBreath: ((out: boolean, hard: number) => void) | null = null;
  private ph = Math.random();
  private t = Math.random() * 60;
  private st = 9;
  private sp = 0;
  private sx = 0;
  private sz = 0;
  private burst = 0;

  /** Something sudden close by, from (x, z) in the space of the body: shoulders up, head down and away, eyes shut for a moment. */
  startle(x: number, z: number, power = 1) {
    if (power < this.sp * Math.exp(-this.st / 0.4)) return;
    const l = Math.hypot(x, z) || 1;
    this.sx = x / l;
    this.sz = z / l;
    this.sp = Math.min(1.3, power);
    this.st = 0;
  }
  /** How much of a start is left, 0..1. */ get started() {
    return this.st < 0.07 ? this.st / 0.07 : Math.exp(-(this.st - 0.07) / 0.4);
  }

  step(dt: number, speed = 0) {
    if (this.auto) {
      const to = speed > 5 ? 0.85 : speed > 2.6 ? 0.3 : 0;
      this.air += (to - this.air) * (1 - Math.exp(-dt * (to > this.air ? 0.2 : 0.1)));
    }
    this.t += dt;
    this.st += dt;
    const a = clamp(this.air),
      was = this.drawing;
    // breath: 15 a minute at rest, 50 after a sprint; at rest a pause after breathing out, none when he pants
    const f = 0.25 + 0.6 * a,
      inn = 0.38 + 0.07 * a,
      hold = 0.16 * (1 - a) * (1 - a);
    this.ph += f * dt * (1 + 0.06 * Math.sin(this.t * 0.31));
    if (this.ph >= 1) this.ph -= 1;
    const x = this.ph;
    this.drawing = x < inn;
    this.chest = x < inn ? smooth(x / inn) : 1 - smooth((x - inn) / (1 - hold - inn));
    if (was !== this.drawing && a > 0.22) this.onBreath?.(was, smooth((a - 0.22) / 0.6));
    // cold comes in bursts of a few seconds
    const c = clamp(this.cold);
    this.burst = c < 0.3 ? 0 : smooth((Math.sin(this.t * 0.9) + Math.sin(this.t * 0.37 + 1.3) - 0.5 + c) / 0.8) * smooth((c - 0.3) / 0.4);
    // the face: breath, cold and what he feels, and on top the word he speaks
    const F = this.face,
      S = this.say,
      s = this.started * this.sp,
      p = clamp(this.pain),
      e = clamp(this.effort),
      fr = clamp(this.fear + s * 0.5),
      h = clamp(this.heed),
      pant = smooth((a - 0.3) / 0.3);
    F.up = clamp(S.up + fr * 0.8 + pant * 0.25 * this.chest);
    F.knit = clamp(S.knit + p * 0.9 + e * 0.85 + fr * 0.5 + h * 0.55 + c * 0.3);
    F.down = clamp(S.down + p * 0.5 + e * 0.65 + h * 0.5);
    F.squint = clamp(S.squint + this.squint + p * 0.75 + e * 0.55 + c * 0.25 + h * 0.3);
    F.wide = clamp(S.wide + fr * 0.9 - this.squint);
    F.open = clamp(S.open + pant * (0.3 + 0.25 * this.chest) + fr * 0.2 + p * 0.12);
    F.spread = clamp(S.spread + p * 0.6 + e * 0.65 + fr * 0.3 + this.burst * 0.3);
    F.round = clamp(S.round + pant * 0.12 * (1 - this.chest));
    F.press = clamp(S.press + (e * 0.8 + h * 0.35 + c * 0.3) * (1 - pant));
    F.sneer = clamp(S.sneer + p * 0.7 + e * 0.3 + this.squint * 0.2);
    F.sad = clamp(S.sad + p * 0.3);
    F.bite = S.bite;
    F.chatter = this.burst;
  }

  /** Bends for chest, shoulders, neck and head, added to whatever pose he is in. `put` adds to a bone that is set anew each frame, `set` is for those nobody else bends. */
  bend(put: Give, set: Give) {
    const a = clamp(this.air),
      amp = 0.5 + 0.55 * a,
      c = this.chest - 0.45,
      cold = clamp(this.cold),
      s = this.started * this.sp,
      sp = this.spent,
      t = this.t;
    const tr = this.burst * (0.6 + 0.4 * Math.sin(t * 3.1)),
      sh = tr * Math.sin(t * TAU * 6.3),
      sh2 = tr * Math.sin(t * TAU * 7.6 + 1);
    // the chest opens when he breathes in; neck and head hold against it, less so when he pants
    const s1 = -0.02 * amp * c + cold * 0.05 + s * 0.05 + sp * 0.14 + this.bow * 0.5 + this.duck * 0.07,
      s2 = -0.042 * amp * c + cold * 0.06 + s * 0.11 + sp * 0.12 + this.bow * 0.5 + this.duck * 0.07,
      nk = 0.03 * amp * c * (1 - 0.3 * a) + cold * 0.05 + s * 0.1 - sp * 0.02 + this.nod * 0.4 + this.duck * 0.12,
      hd = 0.026 * amp * c * (1 - 0.6 * a) + s * 0.08 - sp * 0.1 + a * 0.05 * (1 - sp) + this.nod * 0.6;
    const away = s * 0.16,
      roll = -this.sx * away,
      yaw = sh * 0.012 + this.turn * 0.6;
    put('Spine', q.setFromAxisAngle(X, sp * 0.1));
    put('Spine1', rot(s1, this.turn * 0.4, 0));
    put('Spine2', rot(s2, yaw, 0));
    put('Neck', rot(nk, sh2 * 0.008, roll * 0.5 + this.tilt * 0.4));
    put('Head', rot(hd, sh2 * 0.01, roll * 0.5 + this.tilt * 0.6));
    // shoulders rise with each breath, stay up in the cold and jump at a start; the arms hang as they did
    const lift = (0.02 + 0.08 * a) * this.chest + cold * 0.07 + s * 0.2 + this.duck * 0.13 + sh * 0.01,
      keep = 0.75,
      into = cold * 0.07;
    set('L_Clavicle', q.setFromAxisAngle(Z, lift));
    set('R_Clavicle', q.setFromAxisAngle(Z, -lift));
    set('L_UpperArm', q.setFromAxisAngle(Z, -lift * keep - into));
    set('R_UpperArm', q.setFromAxisAngle(Z, lift * keep + into));
  }
  /** How much deeper the chest is than at rest, as a factor. */ get swell() {
    return 1 + (0.012 + 0.03 * clamp(this.air)) * this.chest;
  }
}
const rq = new THREE.Quaternion();
/** Pitch about x, then turn about y, then roll about z. */
function rot(x: number, y: number, z: number) {
  q.setFromAxisAngle(X, x);
  if (y) q.multiply(rq.setFromAxisAngle(Y, y));
  if (z) q.multiply(rq.setFromAxisAngle(Z, z));
  return q;
}
