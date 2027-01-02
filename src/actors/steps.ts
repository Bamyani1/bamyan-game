import type { Game } from '../core/types';
import { get } from '../core/get';
import type { Take } from './leap';

/** How many numbers a moment is known by: both feet (place, speed), the speed of the hips, the way ahead and the direction ahead in 1/3, 2/3 and one second. */
/** one spread of a number, in the store */ const ONE = 28,
  RUN = 16,
  /** seconds until a step counts as new again */ STALE = 20;
/** How much quicker than the rest of a turn back its slow middle goes, at `v` m/s: people in a studio stand astride for half a second, a man in a hurry plants a foot and is gone. */
const haste = (v: number) => 1 + 0.7 * clamp((1.9 - v) / 1.1, 0, 1);
/** seconds in which most of a speed that a recording does not have is lost */ const EXTRA = 0.15;
const D = 27,
  AHEAD = [1 / 3, 2 / 3, 1],
  TAU = Math.PI * 2;
/** what counts how much when the next moment is looked for */
const WEIGHT = [0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5];
const wrap = (a: number) => a - TAU * Math.floor((a + Math.PI) / TAU);
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** A stretch in which somebody brakes: from where to where it may be begun, its best beginning, its end, and how far he has turned by then (0: he stands). */
interface Turn {
  from: number;
  at: number;
  last: number;
  to: number;
  by: number;
}
/** One movement in the store. */
export interface Part {
  name: string;
  from: number;
  to: number;
  tag: string;
  /** moments of two steps, where the same two go on and on */ round?: number;
}
/** Steps, thirty moments a second, on the game's skeleton: finished clips for standing, walking and running, made movements for crouching and for a rifle, recorded crawling. Built by tools/characters/steps.py. */
export class Store {
  /** turns of the bones, place of the hips under him, speed (side, ahead, turning), what the moment is known by, feet on the ground */ q: Int16Array;
  h: Int16Array;
  v: Int16Array;
  f: Int8Array;
  c: Uint8Array;
  tag: Uint16Array;
  /** the last moment of the recording it belongs to */ end: Int32Array;
  /** the least and the most of each number in every RUN moments: most of the store can be passed over by looking at these */ lo: Int8Array;
  hi: Int8Array;
  /** how fast each moment goes on, m/s: the numbers it is known by stop telling speeds apart near 3.5 m/s */ sp: Float32Array;
  /** steps a second around each moment, counted where one foot passes the other; 0 where that cannot be told */ cad: Float32Array;
  /** a running step: both feet leave the ground within half a second of it */ run: Uint8Array;
  /** first and last moment of the stretch in which somebody stands still on both feet, two numbers for each moment; -1 where nobody does */ calm: Int32Array;
  readonly n: number;
  readonly bones: string[];
  readonly mean: number[];
  readonly std: number[];
  readonly tags: string[];
  readonly parts: Part[];
  readonly leaps: Take[];
  /** the same bone on the other side */ other: number[];
  constructor(
    b: ArrayBuffer,
    j: { frames: number; bones: string[]; mean: number[]; std: number[]; parts: Part[]; leaps?: Take[] },
  ) {
    const n = (this.n = j.frames),
      B = j.bones.length;
    this.bones = j.bones;
    this.mean = j.mean;
    this.std = j.std;
    this.parts = j.parts;
    this.leaps = j.leaps ?? [];
    this.tags = [...new Set(j.parts.map((p) => p.tag))];
    let o = 0;
    const cut = (k: number) => {
      const a = new Int16Array(b, o, n * k);
      o += n * k * 2;
      return a;
    };
    const few = cut(B * 3),
      q = (this.q = new Int16Array(n * B * 4));
    /* of the four numbers of a turn the largest is left out */ for (let i = 0; i < n * B; i++) {
      const a = few[i * 3],
        b = few[i * 3 + 1],
        c = few[i * 3 + 2],
        big = (a & 1) | ((b & 1) << 1),
        k = 1 / (1.41422 * 32766),
        x = (a & ~1) * k,
        y = (b & ~1) * k,
        z = (c & ~1) * k,
        l = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)),
        v = big === 0 ? [l, x, y, z] : big === 1 ? [x, l, y, z] : big === 2 ? [x, y, l, z] : [x, y, z, l];
      const p = i * 4,
        w = p - B * 4,
        s = w >= 0 && q[w] * v[0] + q[w + 1] * v[1] + q[w + 2] * v[2] + q[w + 3] * v[3] < 0 ? -32767 : 32767;
      for (let j = 0; j < 4; j++) q[p + j] = v[j] * s;
    }
    this.h = cut(3);
    this.v = cut(3);
    this.f = new Int8Array(b, o, n * D);
    o += n * D;
    this.c = new Uint8Array(b, o, n);
    this.end = new Int32Array(n);
    this.tag = new Uint16Array(n);
    for (const p of j.parts) {
      this.end.fill(p.to - 1, p.from, p.to);
      this.tag.fill(1 << this.tags.indexOf(p.tag), p.from, p.to);
    }
    const m = Math.ceil(n / RUN);
    this.lo = new Int8Array(m * D).fill(127);
    this.hi = new Int8Array(m * D).fill(-128);
    for (let i = 0; i < n; i++) {
      const a = ((i / RUN) | 0) * D;
      for (let k = 0; k < D; k++) {
        const x = this.f[i * D + k];
        if (x < this.lo[a + k]) this.lo[a + k] = x;
        if (x > this.hi[a + k]) this.hi[a + k] = x;
      }
    }
    const sp = (this.sp = new Float32Array(n)),
      run = (this.run = new Uint8Array(n)),
      V = this.v,
      C = this.c;
    for (const p of j.parts) {
      for (let i = p.from; i < p.to; i++) {
        const e = Math.min(p.to, i + 8);
        let s = 0;
        for (let k = i; k < e; k++) s += Math.hypot(V[k * 3], V[k * 3 + 1]);
        sp[i] = s / ((e - i) * 1024);
      }
      /* the steps before he takes off and after he has come down belong to the run too */ for (let i = p.from, a = -99, far = false; i < p.to; i++) {
        if (!C[i] && sp[i] > 0.8) {
          a = i;
          far = true;
        }
        far &&= sp[i] > 0.3 && i - a < 45;
        if (i - a < 14 || far) run[i] = 1;
      }
      for (let i = p.to - 1, a = 1e9, far = false; i >= p.from; i--) {
        if (!C[i] && sp[i] > 0.8) {
          a = i;
          far = true;
        }
        far &&= sp[i] > 0.3 && a - i < 45;
        if (a - i < 14 || far) run[i] = 1;
      }
    }
    const cad = (this.cad = new Float32Array(n)),
      f = this.f,
      pass = new Int32Array(n + 1);
    for (const p of j.parts) {
      for (let i = p.from, last = 0; i < p.to; i++) {
        const g = f[i * D + 2] - f[i * D + 5];
        pass[i + 1] = pass[i];
        if (Math.abs(g) > 2) {
          if (last && g > 0 !== last > 0) pass[i + 1]++;
          last = g;
        }
      }
      for (let i = p.from; i < p.to; i++) {
        const a = Math.max(p.from, i - 30),
          b = Math.min(p.to, i + 30);
        /* sideways the feet close up and part again: nothing passes */ if (Math.abs(V[i * 3]) < 1.5 * Math.abs(V[i * 3 + 1])) cad[i] = ((pass[b] - pass[a]) * 30) / (b - a);
      }
    }
    this.calm = new Int32Array(n * 2).fill(-1);
    for (const p of j.parts)
      for (let i = p.from, a = -1; i <= p.to; i++) {
        const on = i < p.to && C[i] === 3 && sp[i] < 0.12 && Math.abs(V[i * 3 + 2]) < 0.25 * 1024;
        if (on && a < 0) a = i;
        if (on || a < 0) continue;
        if (i - a > 5) for (let k = a; k < i; k++) this.calm.set([a, i - 1], k * 2);
        a = -1;
      }
    this.other = j.bones.map((x) => j.bones.indexOf(x.replace(/_([LR])_/, (_, s) => (s === 'L' ? '_R_' : '_L_'))));
  }
  private kept: Turn[] | null = null;
  /** Where people brake out of a run until they stand, and where they brake, plant a foot and run back. */
  get brakes() {
    if (this.kept) return this.kept;
    const out: Turn[] = (this.kept = []),
      { v, sp } = this,
      no = this.only('crouch', 'crawl', 'stand', 'gunlow', 'gunaim');
    for (const p of this.parts) {
      if (this.tag[p.from] & no) continue;
      const n = p.to - p.from,
        s = new Float32Array(n),
        d = new Float32Array(n),
        y = new Float32Array(n);
      for (let i = 0, yaw = 0; i < n; i++) {
        const k = (p.from + i) * 3;
        let a = 0,
          m = 0;
        for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++, m++) a += Math.hypot(v[(p.from + j) * 3], v[(p.from + j) * 3 + 1]) / 1024;
        s[i] = a / m;
        y[i] = yaw;
        d[i] = yaw + Math.atan2(v[k], v[k + 1]);
        yaw += v[k + 2] / 1024 / 30;
      }
      for (let i = 9, last = -99; i < n - 6; i++) {
        if (s[i] < 0.35 && s[i - 1] >= 0.35) {
          let a = i,
            calm = true;
          for (let j = i; j < Math.min(n, i + 12); j++) calm &&= s[j] < 0.6;
          while (a > 0 && i - a < 60 && s[a - 1] >= s[a] - 0.03) a--;
          const top = s[a];
          if (calm && top > 2.5) {
            for (let j = a; j < i; j++) if (s[j] > 0.93 * top) a = j;
            if (Math.abs(wrap(d[a] - d[i - 3])) < 0.5 && Math.abs(y[i] - y[a]) < 0.4)
              out.push({ from: p.from + Math.max(0, a - 10), at: p.from + a, last: p.from + a + Math.round((i - a) * 0.75), to: p.from + i, by: 0 });
          }
        }
        if (s[i] < 0.75 && i - last > 20) {
          let low = i,
            b = i,
            e = i;
          for (let j = i; j < Math.min(n, i + 20) && s[j] < 1.2; j++) if (s[j] < s[low]) low = j;
          while (b > 0 && i - b < 35 && s[b] < 2.4) b--;
          while (e < n - 1 && e - i < 40 && (e <= low || s[e] < 2.6)) e++;
          const by = wrap(d[e] - d[b]);
          if (s[b] >= 2.4 && s[e] >= 2.6 && Math.abs(by) > 2 && sp[p.from + e] > 2.2) {
            out.push({ from: p.from + Math.max(0, b - 10), at: p.from + b, last: p.from + b + 5, to: p.from + e, by });
            last = e;
          }
        }
      }
    }
    return out;
  }
  /** everybody who walks with it */ private readonly users: WeakRef<Steps>[] = [];
  /** `s` walks with this store from now on */ walks(s: Steps) {
    this.users.push(new WeakRef(s));
  }
  /** From now on this is the other store, for whoever walks with it too: nobody asks for it twice. Gives back what it was. */
  become(o: Store) {
    const was = Object.assign(Object.create(Store.prototype) as Store, this),
      { users } = this;
    Object.assign(this, o, { users });
    for (const w of users) w.deref()?.renew();
    return was;
  }
  /** which recordings may be used */
  only(...t: string[]) {
    let m = 0;
    for (const x of t) {
      const i = this.tags.indexOf(x);
      if (i >= 0) m |= 1 << i;
    }
    return m;
  }
}
let loading: Promise<Store | null> | null = null;
export function steps(g: Game) {
  loading ??= Promise.all([
    get(g.assets.base + 'characters/steps.bin').then((r) => (r.ok ? r.arrayBuffer() : null)),
    get(g.assets.base + 'characters/steps.json').then((r) => (r.ok ? r.json() : null)),
  ])
    .then(([b, j]) => (b && j ? new Store(b, j) : null))
    .catch(() => null);
  return loading;
}

/** A speed that eases to another one, as in the recordings: [place moved, speed, push] after t seconds. `half` is the time for half of the way. */
export function ease(v: number, a: number, goal: number, half: number, t: number, out: number[]) {
  const y = (2 * Math.LN2) / half,
    j0 = v - goal,
    j1 = a + j0 * y,
    e = Math.exp(-y * t);
  out[0] = e * (-j1 / (y * y) + (-j0 - j1 * t) / y) + j1 / (y * y) + j0 / y + goal * t;
  out[1] = e * (j0 + j1 * t) + goal;
  out[2] = e * (a - j1 * y * t);
  return out;
}
/** An angle that eases to another one: [angle, speed]. */
export function turn(a: number, w: number, goal: number, half: number, t: number, out: number[]) {
  const y = (2 * Math.LN2) / half,
    j0 = wrap(a - goal),
    j1 = w + j0 * y,
    e = Math.exp(-y * t);
  out[0] = goal + e * (j0 + j1 * t);
  out[1] = e * (w - j1 * y * t);
  return out;
}

/** Steps a second of people at a speed: walking about 2 at 1.5 m/s, running about 3 at 3.6 m/s. */
const beat = (run: number, v: number) => (run ? 2.45 + 0.15 * v : 1.25 + 0.5 * v);
/** A recorded moment that goes `own` m/s with `cad` steps a second, played at `speed`: how much quicker [0] and how much longer [1] its steps become. Without a step count each takes half. */
function fitTo(own: number, speed: number, cad: number, run: number, out: number[]) {
  const fit = own > 0.35 && speed > 0.35 ? clamp(speed / own, 0.74, 1.44) : 1;
  let r = cad > 1.2 && fit !== 1 ? clamp(beat(run, speed) / cad, 0.86, 1.2) : clamp(Math.sqrt(fit), 0.86, 1.2);
  const st = clamp(fit / r, 0.84, 1.2);
  r = clamp(fit / st, 0.86, 1.22);
  out[0] = r;
  out[1] = st;
  return out;
}
const _f = [1, 1],
  _i = [0, 0, 0, 0],
  _w = [0, 1, 0, 0];
export const _q = new Float32Array(D);
const
  _m = new Float32Array(D),
  _a = new Float64Array(4),
  _b = new Float64Array(4),
  _c = new Float64Array(4),
  _s = [0, 0, 0];
type Q = Float64Array | Float32Array | number[];
const mul = (a: Q, i: number, b: Q, j: number, o: Q, k: number) => {
  const ax = a[i],
    ay = a[i + 1],
    az = a[i + 2],
    aw = a[i + 3],
    bx = b[j],
    by = b[j + 1],
    bz = b[j + 2],
    bw = b[j + 3];
  o[k] = ax * bw + aw * bx + ay * bz - az * by;
  o[k + 1] = ay * bw + aw * by + az * bx - ax * bz;
  o[k + 2] = az * bw + aw * bz + ax * by - ay * bx;
  o[k + 3] = aw * bw - ax * bx - ay * by - az * bz;
};
/** a times the way back of b, as an axis as long as the angle */
const apart = (a: Q, i: number, b: Q, j: number, o: Q, k: number) => {
  _c[0] = -b[j];
  _c[1] = -b[j + 1];
  _c[2] = -b[j + 2];
  _c[3] = b[j + 3];
  mul(a, i, _c, 0, _c, 0);
  const s = _c[3] < 0 ? -1 : 1,
    l = Math.hypot(_c[0], _c[1], _c[2]),
    r = l < 1e-6 ? 2 * s : (s * 2 * Math.atan2(l, _c[3] * s)) / l;
  o[k] = _c[0] * r;
  o[k + 1] = _c[1] * r;
  o[k + 2] = _c[2] * r;
};

/** One person who walks with recorded steps. A few times a second the moment that goes on best from how he stands now to where he wants to be is looked for; then the recording runs on from there, and the jump between the two is eased out. */
export class Steps {
  /** the moment that is shown */ at = 0;
  mirror = false;
  rate = 1;
  /** how much longer than recorded his steps are, and the way they go, seen from the recorded body: half of a speed the recording does not have comes from quicker steps, half from longer ones, as with people */ stride = 1;
  dx = 0;
  dz = 1;
  /** people of the same speed do not all take the same steps: how much quicker and shorter his are, 1 for the hero */ quick = 1;
  /** 1 while he is in the air: the step he is in goes on slowly and no other is looked for */ glide = 0;
  /** he walks: no running steps */ private walks = false;
  protected now = 0;
  /** which recordings may be used */ allow = 0xffff;
  /** where the recording has taken him, in the world; it stays near the place where the game has him */ x = 0;
  z = 0;
  yaw = 0;
  /** place and turn of the body as seen from the game's place */ ox = 0;
  oz = 0;
  turn = 0;
  /** where he will be and look in 1/3, 2/3 and one second, in the world */ ahead = new Float32Array(9);
  /** hips, from their place in the rest pose */ hx = 0;
  hy = 0;
  hz = 0;
  /** left and right foot on the ground */ down = [false, false];
  /** Something else has put his feet down and he stands still: where both are, seen from the recording. The next moment is looked for from there. */ stance: number[] | null = null;
  /** how far the body may be from the game's place, metres and radians */ slack = 0.16;
  turnSlack = 0.75;
  /** he has to stand exactly where the game has him: something is about to take hold of him there */ exact = false;
  /** seconds between two looks for a better moment */ every = 0.1;
  /** how badly the shown moment fits, for tests */ cost = 0;
  jumps = 0;
  /** he stands and goes on standing: no other moment is looked for, the recording slows down to a tenth and goes to and fro in the stretch it is in. At full speed his weight would rock from foot to foot like a dance. */ private rests = false;
  /** how fast it goes then, 1 on to -1 back */ private sway = 1;
  /** when each half second of the store was last shown, by his own clock: out of two steps that fit alike he takes the one not seen for longest, so that a long run does not repeat itself */ protected seen: Float32Array;
  protected clock = 100;
  protected B: number;
  protected wait = 0;
  protected fresh = true;
  protected o: Float64Array;
  protected w: Float64Array;
  protected ho = [0, 0, 0];
  protected hw = [0, 0, 0];
  /** the way his body went in the last picture, m/s; what is left of it when he goes on from another moment, dying away; and how many such jumps there were by then */ protected go = [0, 0];
  protected keep = [0, 0];
  protected had = 0;
  protected pose: Float64Array;
  protected k = WEIGHT.map((w) => (w * w) / (ONE * ONE));
  /** The recording has the lead: the game goes where it goes. */ protected led: {
    f: number;
    to: number;
    rate: number;
    /** how quick it goes just now */ now: number;
    long: number;
    /** where his body points in it, and how much further he has to turn than the recording, a second */ yaw: number;
    more: number;
    /** speed he has more than the recording, dying away */ ex: number;
    ez: number;
    /** a stop, not a turn */ halt: boolean;
  } | null = null;
  get leads() {
    return !!this.led;
  }
  /** The metres a stop out of this speed takes. */ static way(v: number) {
    return (v * v) / 15.7;
  }
  constructor(readonly s: Store) {
    this.B = s.bones.length;
    this.seen = new Float32Array((s.n >> 4) + 1);
    this.o = new Float64Array(this.B * 3);
    this.w = new Float64Array(this.B * 3);
    this.pose = new Float64Array(this.B * 4);
    this.guns = this.low = this.floor = this.fast = this.aims = this.up = 0;
    this.sort();
    this.allow = this.up & ~this.guns;
    s.walks(this);
  }
  private sort() {
    const { s } = this;
    this.guns = s.only('gun', 'gunrun', 'gunaim', 'gunlow');
    this.low = s.only('crouch', 'gunlow');
    this.floor = s.only('crawl');
    this.fast = s.only('run', 'gunrun');
    this.aims = s.only('gunaim');
    this.up = 0xffff & ~(this.low | this.floor | s.only('man'));
  }
  /** His store has become another one: he begins anew where he is, upright or crouched as before. */
  renew() {
    const { ducks, fours, s } = this;
    this.sort();
    this.choose(ducks ? this.low : fours ? this.floor : this.up);
    this.seen = new Float32Array((s.n >> 4) + 1);
    this.at = s.parts.find((p) => s.tag[p.from] & this.allow)?.from ?? 0;
    this.reset(this.x, this.z, this.yaw);
  }
  protected low: number;
  /** on hands and knees */ protected floor: number;
  private fast: number;
  /** all upright steps */ private up: number;
  /** with a rifle in both hands: never mirrored, or he would hold it left-handed; and of these the ones over the sights */ protected guns: number;
  private aims: number;
  protected bears: 0 | 1 | 2 = 0;
  private slow = false;
  private choose(of: number) {
    const m = this.guns && this.bears && !(of & this.floor) ? of & this.guns & (this.bears > 1 ? this.aims | this.low : ~this.aims) : of & ~this.guns;
    this.allow = this.slow && of === this.up && m & ~this.fast ? m & ~this.fast : m;
  }
  /** all crouched ones, all on hands and knees, or all upright ones */ private get way() {
    return this.allow & this.low ? this.low : this.allow & this.floor ? this.floor : this.up;
  }
  protected get upright() {
    return this.way === this.up;
  }
  /** He only walks: nobody leans into a sprint for three steps. */ calm(on: boolean) {
    this.slow = on;
    this.choose(this.way);
  }
  /** Crouched or upright. False: there are no crouched steps. */ duck(on: boolean) {
    this.choose(on && this.low ? this.low : this.up);
    return !!this.low;
  }
  /** On hands and knees. False: there are no such steps. */ crawl(on: boolean) {
    this.choose(on && this.floor ? this.floor : this.up);
    return !!this.floor;
  }
  /** A rifle in both hands: 0 none, 1 held low, 2 at the shoulder. */ arm(on: 0 | 1 | 2) {
    if (on === this.bears) return;
    this.bears = on;
    this.led = null;
    this.wait = 0;
    this.choose(this.way);
  }
  /** The step he is in was made with a rifle: its arms hold one. */ get armed() {
    return !!(this.s.tag[this.at | 0] & this.guns);
  }
  /** Crouched, on his feet. */ get ducks() {
    return !!(this.allow & this.low);
  }
  get fours() {
    return !!(this.allow & this.floor);
  }
  /** Starts anew at this place. */
  reset(x: number, z: number, yaw: number) {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.ox = this.oz = this.turn = 0;
    this.fresh = true;
    this.led = null;
    this.wait = 0;
    this.o.fill(0);
    this.w.fill(0);
    this.ho.fill(0);
    this.hw.fill(0);
    this.go.fill(0);
    this.keep.fill(0);
    this.had = this.jumps + 1;
  }
  /** Somebody whose next steps are not known goes on as he does now. */
  drift(x: number, z: number, yaw: number, vx: number, vz: number, w: number) {
    AHEAD.forEach((t, i) => {
      const a = clamp(w * t, -1.6, 1.6);
      this.ahead[i * 3] = x + vx * t;
      this.ahead[i * 3 + 1] = z + vz * t;
      this.ahead[i * 3 + 2] = yaw + a;
    });
  }
  /** How far ahead the three looks go, seconds. */ static readonly times = AHEAD;
  /** He wants something else: look for a better moment at once. */ hurry() {
    this.wait = 0;
  }

  /** Four moments around the one asked for and what each counts: a smooth curve through them (Catmull and Rom). A straight line from one to the next has a corner thirty times a second, and feet show it. */
  private between(i: number, a: number) {
    const e = this.s.end,
      last = e[i],
      b = a * a,
      c = b * a;
    _i[0] = i > 0 && e[i - 1] === last ? i - 1 : i;
    _i[1] = i;
    _i[2] = Math.min(last, i + 1);
    _i[3] = Math.min(last, i + 2);
    _w[0] = (2 * b - a - c) / 2;
    _w[1] = (3 * c - 5 * b + 2) / 2;
    _w[2] = (4 * b - 3 * c + a) / 2;
    _w[3] = (c - b) / 2;
  }
  protected raw(f: number, m: boolean, out: Float64Array) {
    const { q, other } = this.s,
      B = this.B,
      i = Math.min(this.s.n - 1, f | 0),
      a = f - i;
    this.between(i, a);
    const [h, i0, i1, i2] = _i,
      [A0, A1, A2, A3] = _w;
    for (let b = 0; b < B; b++) {
      const e = m ? other[b] : b,
        n = (h * B + e) * 4,
        o = (i0 * B + e) * 4,
        p = (i1 * B + e) * 4,
        r = (i2 * B + e) * 4,
        at = (c: number) => q[n + c] * A0 + q[o + c] * A1 + q[p + c] * A2 + q[r + c] * A3;
      let x = at(0),
        y = at(1),
        z = at(2),
        w = at(3);
      const l = 1 / Math.hypot(x, y, z, w);
      x *= l;
      y *= l;
      z *= l;
      w *= l;
      if (m) {
        if (b) {
          x = -x;
          y = -y;
        } else {
          /* the hips stand in the room, everything else on its parent */ const X = x,
            Y = -y,
            Z = -z,
            W = w;
          x = -Z;
          y = W;
          z = X;
          w = -Y;
        }
      }
      out[b * 4] = x;
      out[b * 4 + 1] = y;
      out[b * 4 + 2] = z;
      out[b * 4 + 3] = w;
    }
  }
  protected hips(f: number, m: boolean, out: number[]) {
    const h = this.s.h,
      i = Math.min(this.s.n - 1, f | 0);
    this.between(i, f - i);
    for (let k = 0; k < 3; k++) out[k] = (h[_i[0] * 3 + k] * _w[0] + h[_i[1] * 3 + k] * _w[1] + h[_i[2] * 3 + k] * _w[2] + h[_i[3] * 3 + k] * _w[3]) / 16384;
    if (m) out[0] = -out[0];
    return out;
  }
  /** What he wants, in the terms of the store: how he stands comes from the moment shown, the way ahead from the game. */
  protected query() {
    const { f, mean, std } = this.s,
      i = Math.min(this.s.n - 1, Math.round(this.at)) * D;
    for (let d = 0; d < 15; d++) _q[d] = f[i + d];
    if (this.mirror) this.flip(_q, 15);
    const at = this.stance;
    if (at) for (let d = 0; d < 15; d++) if (d > 5 || d % 3 !== 1) _q[d] = clamp((((d < 6 ? at[(d > 2 ? 2 : 0) + (d % 3) / 2] : 0) - mean[d]) / std[d]) * ONE, -127, 127);
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw),
      A = this.ahead;
    for (let k = 0; k < 3; k++) {
      const x = A[k * 3] - this.x,
        z = A[k * 3 + 1] - this.z,
        y = A[k * 3 + 2] - this.yaw,
        p = 15 + k * 2,
        r = 21 + k * 2;
      _q[p] = clamp(((x * c - z * s - mean[p]) / std[p]) * ONE, -127, 127);
      _q[p + 1] = clamp(((x * s + z * c - mean[p + 1]) / std[p + 1]) * ONE, -127, 127);
      /* as the store cuts them */ _q[r] = ((Math.sin(y) - mean[r]) / std[r]) * ONE;
      _q[r + 1] = ((Math.cos(y) - mean[r + 1]) / std[r + 1]) * ONE;
    }
  }
  /** Left and right changed over. */
  protected flip(q: Float32Array, n = D) {
    for (const [a, b] of [
      [0, 3],
      [6, 9],
    ])
      for (let k = 0; k < 3; k++) {
        const x = q[a + k],
          y = q[b + k],
          s = k ? 1 : -1;
        q[a + k] = y * s;
        q[b + k] = x * s;
      }
    q[12] = -q[12];
    if (n > 15) for (let k = 15; k < 27; k += 2) q[k] = -q[k];
  }
  protected price(i: number, q: Float32Array, top: number) {
    const f = this.s.f,
      k = this.k;
    let c = 0,
      o = i * D;
    for (let d = 15; d < D; d++) {
      const e = f[o + d] - q[d];
      c += e * e * k[d];
    }
    if (c > top) return c;
    for (let d = 0; d < 15; d++) {
      const e = f[o + d] - q[d];
      c += e * e * k[d];
    }
    return c;
  }
  /** Could any of these moments cost less than `top`? */
  protected least(run: number, q: Float32Array, top: number) {
    const { lo, hi } = this.s,
      k = this.k,
      o = run * D;
    let c = 0;
    for (let d = D - 1; d >= 0; d--) {
      const x = q[d],
        a = lo[o + d],
        b = hi[o + d],
        e = x < a ? a - x : x > b ? x - b : 0;
      if (e) {
        c += e * e * k[d];
        if (c > top) return false;
      }
    }
    return true;
  }
  protected find() {
    const S = this.s,
      now = Math.min(S.n - 1, Math.round(this.at)),
      left = S.end[now] - now,
      A = this.ahead,
      R = S.run,
      sp = S.sp;
    this.query();
    _m.set(_q);
    this.flip(_m);
    // how fast he will go at the end of the second ahead: at a walk no running steps, and above 3 m/s the true speed of a moment counts
    const fast = Math.hypot(A[6] - A[3], A[7] - A[4]) * 3;
    if (fast > 0.3) {
      const ya = A[8],
        on = (((A[6] - A[3]) * Math.sin(ya) + (A[7] - A[4]) * Math.cos(ya)) * 3) / fast;
      this.walks = fast <= (on > 0.7 ? 1.95 : 1.15) /* sideways and backwards nobody walks faster than that */ && this.now < 2.6;
    }
    const deny = this.walks && !!(this.allow & this.up),
      soon =
        Math.hypot(A[0] - this.x, A[1] - this.z) *
        3 /* in the third of a second that a moment's own speed is taken over: a dash out of a stand begins with the steps of a start, not with a full sprint */,
      ex = Math.max(0, soon - 3),
      cad = S.cad,
      pen = (i: number) => {
        const e = Math.max(0, sp[i] - 3) - ex,
          c = cad[i];
        if (c < 1.2 || soon < 0.8 || sp[i] < 0.4) return e * e * 8;
        const o = c * fitTo(sp[i], soon, c, R[i], _f)[0] - beat(R[i], soon);
        return e * e * 8 + o * o * 3; /* and steps as quick as a person's at that speed */
      };
    const seen = this.seen,
      clock = this.clock,
      worn = (i: number) => {
        const a = clock - seen[i >> 4];
        return a < STALE ? (1 - a / STALE) * 2.5 : 0;
      };
    const own = this.fresh || left < 8 || !(S.tag[now] & this.allow) || (deny && R[now]) ? 1e9 : this.price(now, this.mirror ? _m : _q, 1e9) + pen(now);
    this.cost = own;
    if (own < 0.5 && Math.hypot(A[6] - A[0], A[7] - A[1]) < 0.02 && Math.abs(wrap(A[8] - this.yaw)) < 0.2) return;
    /* he stands and goes on standing */ let best = own * 0.88 - 0.05,
      at = -1,
      mir = false;
    for (const p of S.parts) {
      if (!(S.tag[p.from] & this.allow)) continue;
      const hi = p.to - 12,
        both = !(S.tag[p.from] & this.guns);
      for (let i = p.from, stop = 0, a = true, b = both; i < hi; i++) {
        if (i >= stop) {
          const k = (i / RUN) | 0;
          stop = Math.min(hi, (k + 1) * RUN);
          a = this.least(k, _q, best);
          b = both && this.least(k, _m, best);
          if (!a && !b) {
            i = stop - 1;
            continue;
          }
        }
        if (deny && R[i]) continue;
        const near = i > now - 9 && i < now + 9;
        if (a && (!near || this.mirror)) {
          const c = this.price(i, _q, best);
          if (c < best) {
            const t = c + pen(i) + worn(i);
            if (t < best) {
              best = t;
              at = i;
              mir = false;
            }
          }
        }
        if (b && (!near || !this.mirror)) {
          const c = this.price(i, _m, best);
          if (c < best) {
            const t = c + pen(i) + worn(i);
            if (t < best) {
              best = t;
              at = i;
              mir = true;
            }
          }
        }
      }
    }
    if (at >= 0) {
      this.leap(at, mir);
      this.cost = best;
    }
  }
  /** He goes (vx, vz) and wants to stand, or to go back with `to` (a direction in the world): from now on a recording leads him, see `lead`. False: none fits. */
  brake(vx: number, vz: number, to: number | null = null) {
    const S = this.s,
      v = Math.hypot(vx, vz),
      dir = Math.atan2(vx, vz);
    if (this.fresh || !(this.allow & this.fast) || v < 2.2 || Math.abs(wrap(dir - this.yaw)) > 0.6) return false;
    this.query();
    _m.set(_q);
    this.flip(_m, 15);
    const goal = to === null ? 0 : wrap(to - dir),
      { f, v: V } = S,
      k = this.k;
    let best = 1e9,
      at = -1,
      mir = false,
      end = 0,
      rate = 1,
      long = 1,
      more = 0;
    for (const b of S.brakes) {
      if (!b.by !== (to === null) || !(S.tag[b.from] & this.allow)) continue;
      let way = 0,
        left = 0;
      for (let i = b.to - 1; i >= b.from; i--) {
        const u = Math.hypot(V[i * 3], V[i * 3 + 1]) / 1024;
        way += u / 30;
        left += to === null ? 1 : 1 / haste(u);
        if (i > b.last) continue;
        for (let m = 0; m < (S.tag[i] & this.guns ? 1 : 2); m++) {
          const off = to === null ? 0 : wrap(goal - (m ? -b.by : b.by));
          if (Math.abs(off) > 0.9) continue;
          const q = m ? _m : _q;
          let c = off * off * 6;
          for (let d = 0; d < 15; d++) {
            const e = f[i * D + d] - q[d];
            c += e * e * k[d];
          }
          if (c > best) continue;
          for (let r = 0.95; r < (to === null ? 1.36 : 1.46); r += 0.08)
            for (let l = 0.86; l < 1.16; l += 0.07) {
              const e = v - u * r * l,
                w = to === null ? way * l + e * EXTRA - Steps.way(v) : left / (30 * r) - 0.42 - 0.05 * v /* metres of a stop, seconds of a turn */,
                t =
                  c + e * e * 1.2 + w * w * (to === null && w > 0 ? 260 : 60) /* rather short than long */ + (r - 1.1) * (r - 1.1) * 6 + (l - 1) * (l - 1) * 10;
              if (t < best) {
                best = t;
                at = i;
                mir = !!m;
                end = b.to;
                rate = r;
                long = l;
                more = (off * 30 * r) / left;
              }
            }
        }
      }
    }
    if (at < 0 || best > 60) return false;
    this.leap(at, mir);
    this.cost = best;
    const sg = mir ? -1 : 1,
      x = (V[at * 3] / 1024) * sg,
      z = V[at * 3 + 1] / 1024,
      yaw = dir - Math.atan2(x, z),
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      g = rate * long;
    this.led = { f: at, to: end, rate, now: rate, long, yaw, more, ex: vx - (x * c + z * s) * g, ez: vz - (z * c - x * s) * g, halt: to === null };
    return true;
  }
  /** He wants something else: the game leads again. */ free() {
    this.led = null;
    this.wait = 0;
  }
  /** One step of the game while the recording leads: [vx, vz, direction of the body, turning] in the world. False: it is over, these were the last. */
  lead(dt: number, out: number[]) {
    const L = this.led;
    if (!L) return false;
    const V = this.s.v,
      sg = this.mirror ? -1 : 1,
      i = Math.min(L.f | 0, this.s.n - 2),
      a = L.f - i,
      at = (k: number) => (V[i * 3 + k] * (1 - a) + V[i * 3 + 3 + k] * a) / 1024,
      quick = L.halt ? L.rate : L.rate * haste(Math.hypot(at(0), at(1))),
      g = quick * L.long,
      x = at(0) * sg * g,
      z = at(1) * g,
      w = at(2) * sg * quick + L.more,
      c = Math.cos(L.yaw),
      s = Math.sin(L.yaw),
      e = Math.exp(-dt / EXTRA);
    L.ex *= e;
    L.ez *= e;
    out[0] = x * c + z * s + L.ex;
    out[1] = z * c - x * s + L.ez;
    L.yaw += w * dt;
    out[2] = L.yaw;
    out[3] = w;
    L.f += dt * 30 * quick;
    L.now = quick;
    if (L.f < L.to) return true;
    this.wait = L.halt ? 0 : 0.1;
    this.led = null;
    return false;
  }
  /** Goes on from another moment; what the two poses differ in is carried along and dies away. */
  protected leap(to: number, mir: boolean) {
    const B = this.B,
      { o, w } = this;
    if (!this.fresh) {
      const src = new Float64Array(B * 4),
        nxt = new Float64Array(B * 4),
        dst = new Float64Array(B * 4),
        dn = new Float64Array(B * 4),
        f = this.at,
        g = Math.min(this.s.end[f | 0], f + 1);
      this.raw(f, this.mirror, src);
      this.raw(g, this.mirror, nxt);
      this.raw(to, mir, dst);
      this.raw(to + 1, mir, dn);
      const r = [0, 0, 0],
        u = [0, 0, 0],
        sp = 30 * this.rate;
      for (let b = 0; b < B; b++) {
        const k = b * 3;
        apart(nxt, b * 4, src, b * 4, r, 0);
        apart(dn, b * 4, dst, b * 4, u, 0);
        this.full(src, b);
        apart(_a, 0, dst, b * 4, o, k);
        for (let c = 0; c < 3; c++) w[k + c] += (r[c] - u[c]) * sp;
      }
      const a = this.hips(f, this.mirror, [0, 0, 0]),
        a1 = this.hips(g, this.mirror, [0, 0, 0]),
        c = this.hips(to, mir, [0, 0, 0]),
        c1 = this.hips(to + 1, mir, [0, 0, 0]);
      for (let k = 0; k < 3; k++) {
        this.ho[k] += a[k] - c[k];
        this.hw[k] += (a1[k] - a[k] - c1[k] + c[k]) * sp;
      }
    }
    this.at = to;
    this.mirror = mir;
    this.fresh = false;
    this.jumps++;
  }
  /** Bone b of a pose with what is left of the last jump, into _a. */
  private full(p: Float64Array, b: number) {
    const k = b * 3,
      x = this.o[k],
      y = this.o[k + 1],
      z = this.o[k + 2],
      l = Math.hypot(x, y, z),
      s = l < 1e-6 ? 0.5 : Math.sin(l / 2) / l;
    _b[0] = x * s;
    _b[1] = y * s;
    _b[2] = z * s;
    _b[3] = Math.cos(l / 2);
    mul(_b, 0, p, b * 4, _a, 0);
  }

  /** Does he stand, and want nothing else? The recordings of people who stand last only some seconds: looked for anew at each end, he would never be still. */
  private stands(x: number, z: number, speed: number) {
    const A = this.ahead,
      i = this.at | 0;
    return (
      !this.led &&
      !this.fresh &&
      speed < 0.05 &&
      this.s.calm[i * 2] >= 0 &&
      !!(this.s.tag[i] & this.allow) &&
      Math.hypot(A[6] - x, A[7] - z) < 0.03 &&
      Math.abs(wrap(A[8] - this.yaw)) < (this.rests ? 0.35 : 0.2)
    );
  }
  /** One picture further. x, z, yaw: where the game has him now; speed: how fast he goes, metres a second for a person of this size. */
  update(dt: number, x: number, z: number, yaw: number, speed: number) {
    if (Math.hypot(x - this.x, z - this.z) > 1.2) this.reset(x, z, yaw);
    const S = this.s,
      L = this.led;
    this.wait -= dt;
    this.clock += dt;
    if (speed > 0.5) this.seen[(this.at | 0) >> 4] = this.clock;
    this.rests = this.stands(x, z, speed);
    if (!L && !this.rests && (this.fresh || (this.wait <= 0 && this.glide < 0.5) || S.end[this.at | 0] - this.at < 5)) {
      this.find();
      this.wait = this.every * (0.9 + 0.2 * Math.random());
    }
    const i = this.at | 0,
      sg = this.mirror ? -1 : 1,
      V = S.v;
    let vx = (V[i * 3] / 1024) * sg,
      vz = V[i * 3 + 1] / 1024,
      vw = (V[i * 3 + 2] / 1024) * sg;
    const own = Math.hypot(vx, vz),
      ek = 1 - Math.exp(-8 * dt);
    if (L) {
      _f[0] = L.now;
      _f[1] = L.long;
    } else {
      fitTo(own, speed, S.cad[i], S.run[i], _f);
      _f[0] *= this.quick;
      _f[1] /= this.quick;
    }
    /* another recording has a pace of its own: what the last one needed would throw him ahead */ const anew = this.jumps !== this.had;
    this.rate += (_f[0] - this.rate) * (anew ? 1 : ek);
    this.stride += (_f[1] - this.stride) * (anew ? 1 : ek);
    this.now = speed;
    if (own > 0.2) {
      this.dx = vx / own;
      this.dz = vz / own;
    }
    if (this.rests) {
      const a = S.calm[i * 2],
        b = S.calm[i * 2 + 1];
      const near = this.at > b - 6 ? -1 : this.at < a + 6 ? 1 : 0;
      this.sway += (0.1 * (near || Math.sign(this.sway)) - this.sway) * (1 - Math.exp(-(near ? 6 : 1.6) * dt));
      this.at = clamp(this.at + dt * 30 * this.sway, a, b);
      vx *= this.sway;
      vz *= this.sway;
      vw *= this.sway;
    } else {
      this.sway = 1;
      this.at = Math.min(S.end[i], this.at + dt * 30 * this.rate * (1 - 0.72 * this.glide));
    }
    if (L) this.at += clamp(L.f - this.at, -3, 3) * ek; /* in step with the game */
    vx *= this.rate * this.stride;
    vz *= this.rate * this.stride;
    vw *= this.rate;
    this.yaw += vw * dt;
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw),
      x0 = this.x,
      z0 = this.z;
    this.x += (vx * c + vz * s) * dt;
    this.z += (vz * c - vx * s) * dt;
    // back towards the game's place, hardly faster than he moves anyway, so that nobody sees him slide
    let dx = x - this.x,
      dz = z - this.z;
    /* who has come to a stand stays where his feet are, a hand's breadth beside the game's place: creeping back there he would shuffle for seconds */
    const stay = this.rests && !this.exact,
      d = stay ? 0 : Math.hypot(dx, dz),
      pull = Math.min(
        d * (1 - Math.exp(-6 * dt)),
        (0.3 * Math.max(own, speed) +
          0.03 +
          0.7 * Math.max(0, speed - own * this.rate * this.stride)) /* at a start the weight goes first, over feet that still stand */ *
          dt,
      );
    if (d > 1e-5) {
      this.x += (dx / d) * pull;
      this.z += (dz / d) * pull;
    }
    /* his weight goes on as it went */ const { go, keep } = this;
    if (anew) {
      keep[0] = go[0] - (this.x - x0) / dt;
      keep[1] = go[1] - (this.z - z0) / dt;
      this.had = this.jumps;
    }
    this.x += keep[0] * dt;
    this.z += keep[1] * dt;
    for (const k of [0, 1]) keep[k] *= Math.exp(-dt / 0.09);
    dx = this.x - x;
    dz = this.z - z;
    const e = Math.hypot(dx, dz);
    if (e > this.slack) {
      this.x = x + (dx / e) * this.slack;
      this.z = z + (dz / e) * this.slack;
    }
    go[0] = (this.x - x0) / dt;
    go[1] = (this.z - z0) / dt;
    let a = wrap(yaw - this.yaw);
    const most = stay ? 0 : (0.4 * Math.abs(vw) + 1.2 * speed + 0.03) * dt;
    a -= clamp(a * (1 - Math.exp(-12 * dt)), -most, most);
    a = clamp(a, -this.turnSlack, this.turnSlack);
    this.yaw = yaw - a;
    this.turn = -a;
    const cy = Math.cos(yaw),
      sy = Math.sin(yaw);
    dx = this.x - x;
    dz = this.z - z;
    this.ox = dx * cy - dz * sy;
    this.oz = dx * sy + dz * cy;
    this.settle(dt, 0.13);
  }
  /** The pose of this moment, and what is left of the last jump dies away: half of it in `half` seconds. */
  protected settle(dt: number, half: number) {
    const S = this.s,
      y = (2 * Math.LN2) / half,
      k = Math.exp(-y * dt),
      { o, w } = this;
    for (let n = 0; n < o.length; n++) {
      const j = w[n] + o[n] * y;
      o[n] = k * (o[n] + j * dt);
      w[n] = k * (w[n] - j * y * dt);
    }
    for (let n = 0; n < 3; n++) {
      const j = this.hw[n] + this.ho[n] * y;
      this.ho[n] = k * (this.ho[n] + j * dt);
      this.hw[n] = k * (this.hw[n] - j * y * dt);
    }
    this.raw(this.at, this.mirror, this.pose);
    const h = this.hips(this.at, this.mirror, _s);
    this.hx = h[0] + this.ho[0];
    this.hy = h[1] + this.ho[1];
    this.hz = h[2] + this.ho[2];
    const g = S.c[Math.min(S.n - 1, Math.round(this.at))],
      left = this.mirror ? 2 : 1;
    this.down[0] = !!(g & left);
    this.down[1] = !!(g & (3 - left));
  }
  /** Puts the pose into a list of turns; `to` says where each bone of the store is in it. */
  write(P: Float32Array, to: Int16Array) {
    for (let b = 0; b < this.B; b++) {
      const k = to[b] * 4;
      if (k < 0) continue;
      this.full(this.pose, b);
      P[k] = _a[0];
      P[k + 1] = _a[1];
      P[k + 2] = _a[2];
      P[k + 3] = _a[3];
    }
  }
}
