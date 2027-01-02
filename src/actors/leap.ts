import { _q, Steps, type Store } from './steps';
import { Lead } from './lead';

const D = 27,
  FPS = 30,
  G = 9.81,
  /** the picture is one step of the game behind */ STEP = 1 / 60;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const _m = new Float32Array(D);

/** A recorded jump, or the way down from a box: its first moment, leaving the ground, being down again, its last; m/s over the ground at both, and how far down it went. */
export interface Take {
  from: number;
  off: number;
  on: number;
  to: number;
  v: number;
  last: number;
  fall: number;
}
interface Spot {
  j: Take;
  at: number;
  mir: boolean;
}

/** The hero jumps, falls and lands as the same man did. The game throws him; the recording is played so that he pushes off, is up and comes down just when the game does. */
export class Leap extends Lead {
  /** pushing off, in the air, landing */ private doing: '' | 'off' | 'air' | 'down' = '';
  private j: Take | null = null;
  private jumps_: Take[];
  /** the fastest run any of them begins in, m/s */ private top = 0;
  /** he runs on when he is down: the moment in which a foot comes down, else both feet do */ private touch = -1;
  private runs = false;
  /** seconds in the air so far, and still to go */ private t = 0;
  private soon = 0;
  private held = 0;
  /** the moment in which he stands upright again after he came down */ private rise = 0;
  /** how much lower his hips are than where the game throws them, m: he falls no faster than anybody, the game does */ private dip = 0;
  /** he has jumped, and not only stepped off an edge */ private hops = false;
  private side = [0, 0];
  /** seconds until he is seen to touch the ground */ private late = 0;
  /** he came down in this step of the game: the next one leads him, until then nothing is looked for */ private just = false;
  constructor(s: Store) {
    super(s);
    this.jumps_ = s.leaps;
    this.top = Math.max(3.1, ...s.leaps.map((j) => j.v));
  }
  override renew() {
    this.jumps_ = this.s.leaps;
    this.top = Math.max(3.1, ...this.jumps_.map((j) => j.v));
    this.comes = null;
    super.renew();
  }
  /** a recording shows him in the air */ get flies() {
    return this.doing === 'air';
  }
  override get shows() {
    return this.leading || this.just || this.doing === 'air';
  }
  override reset(x: number, z: number, yaw: number) {
    super.reset(x, z, yaw);
    this.stop();
  }
  /** Something else takes over: a wall, water, a blow. */
  stop() {
    this.doing = '';
    this.tied = false;
    this.j = null;
    this.dip = 0;
  }
  /** what the feet do now against a moment of the store: where they are, how fast they go, how fast the body goes */
  private unlike(i: number, q: Float32Array) {
    const { f } = this.s,
      k = this.k;
    let c = 0;
    for (let d = 0; d < 15; d++) c += (f[i * D + d] - q[d]) ** 2 * k[d];
    return c;
  }
  private best(cost: (j: Take) => number, first: (j: Take) => number, last: (j: Take) => number, late: (i: number, j: Take) => number) {
    this.query();
    _m.set(_q);
    this.flip(_m);
    let least = 1e9,
      b: Spot | null = null;
    for (const j of this.jumps_) {
      const more = cost(j);
      for (let i = first(j); i <= last(j); i++)
        for (const mir of [false, true]) {
          const c = more + late(i, j) + this.unlike(i, mir ? _m : _q);
          if (c < least) {
            least = c;
            b = { j, at: i, mir };
          }
        }
    }
    return b;
  }
  /** He is told to jump and wants to go on at `goal` m/s: seconds until he leaves the ground. 0: no recording fits. */
  spring(goal: number) {
    if (!this.leading || this.doing === 'off' || !this.jumps_.length) return 0;
    const v = Math.hypot(this.vx, this.vz),
      run = v > 1,
      wish = run ? v : Math.min(2, goal * 0.55),
      wait = run ? 0.16 : 0.26,
      pace = (j: Take) => (run ? clamp(v / j.v, 0.85, 1.45) : 1.35),
      b = this.best(
        (j) => (j.fall > 0.2 || this.s.sp[j.off - 13] > 0.8 !== run ? 1e9 : (Math.min(this.top, wish) - j.v) ** 2 * 1.5),
        (j) => j.off - (run ? 10 : 16),
        (j) => j.off - (run ? 3 : 6),
        (i, j) => (((j.off - i) / FPS / pace(j) - wait) * 9) ** 2,
      );
    if (!b || b.j.fall > 0.2) return 0;
    this.leap(b.at, b.mir);
    this.f = b.at;
    this.since = 0;
    this.j = b.j;
    this.doing = 'off';
    this.tied = true;
    this.pace = pace(b.j);
    return (b.j.off - b.at) / FPS / this.pace;
  }
  override drive(dt: number, x: number, z: number, yaw: number) {
    if (this.doing === 'down') {
      const goes = Math.hypot(x, z) > 0.1;
      this.held -= dt;
      if (this.held <= 0 && (goes || this.f > this.rise)) {
        this.stop();
        this.wait = 0;
      }
    }
    /* on the spot his feet stay where they are, and only the body goes with the recording */ this.spot = this.tied && Math.hypot(x, z) < 0.05 && this.now < 1.2;
    super.drive(dt, x, z, yaw);
    if (this.doing === 'off') this.f = Math.min(this.f, this.j!.off);
  }
  /** One step of the game in the air. `soon`: seconds until he is down; vx, vz: how fast he goes; `hard`: how fast he will come down. */
  soar(dt: number, soon: number, vx: number, vz: number, hard: number) {
    const v = Math.hypot(vx, vz);
    if (this.doing !== 'air') {
      const jumps = this.doing === 'off';
      /* only a step down: his stride goes on */ if (!jumps && (soon < 0.14 || !this.jumps_.length || !this.can)) return;
      if (!jumps) this.j = null;
      this.doing = 'air';
      this.tied = false;
      this.touch = -1;
      this.t = -STEP;
      this.hops = jumps;
      this.f = this.at;
      this.side = [this.ox, this.oz];
    }
    this.t += dt;
    this.soon = soon;
    this.vx = vx;
    this.vz = vz;
    Steps.times.forEach((t, i) => {
      this.ahead[i * 3] = this.x + vx * t;
      this.ahead[i * 3 + 1] = this.z + vz * t;
      this.ahead[i * 3 + 2] = this.yaw;
    });
    this.runs = this.touch < 0 ? v > 2.2 && hard < 8 : this.runs;
    /* so long before he is down he gets ready for it */ const ready = this.runs ? (hard > 5 ? 0.22 : 0.14) : 0.27;
    if (this.touch < 0 && (soon < ready || (!this.runs && !this.j))) this.reach(soon, v, hard);
    /* the recording is where the game is: up when he is up, and with his legs out when the ground comes */ const end = this.touch >= 0 ? this.touch : (this.j ? this.j.on - Math.min(ready * FPS, 0.6 * (this.j.on - this.j.off)) : this.f),
      left = this.touch >= 0 ? soon : soon - ready;
    this.rate = this.j || this.touch >= 0 ? clamp((end - this.f) / FPS / Math.max(left, 0.02), 0, 1.8) : 0.28;
    this.f = Math.min(this.s.end[this.f | 0], this.f + dt * FPS * this.rate);
  }
  /** Looks for the way he comes down: he runs on, or lands on both feet. */
  private reach(soon: number, v: number, hard: number) {
    const S = this.s,
      k = Math.max(1, Math.round(soon * FPS));
    if (this.runs) {
      this.query();
      _m.set(_q);
      this.flip(_m);
      let least = 1e9,
        at = -1,
        mir = false,
        n = 0;
      for (const i of this.falls)
        for (let m = 0; m < 2; m++) {
          let e = 1;
          while (e < k && !S.c[i - e - 1]) e++;
          /* the foot that catches him is out ahead, the more so the harder he comes down */ const o = S.c[i] & 1 ? 2 : 5,
            z = S.mean[o] + (S.f[i * D + o] * S.std[o]) / 28,
            c = this.price(i - e, m ? _m : _q, 1e9) + (S.sp[i] - v) ** 2 * 3 + Math.max(0, 0.25 - z) ** 2 * (hard > 5 ? 120 : 30);
          if (c < least) {
            least = c;
            at = i - e;
            mir = !!m;
            n = e;
          }
        }
      if (at < 0) return;
      this.leap(at, mir);
      this.f = at;
      this.touch = at + n;
      return;
    }
    const h = hard * Math.sqrt(G / 13.5),
      b = this.best(
        (j) => ((j.fall / ((j.on - j.off) / FPS) + (G * (j.on - j.off)) / FPS / 2 - h) * 1.4) ** 2 + (j.last - Math.min(v, 1.6)) ** 2,
        (j) => Math.max(j.off + 1, j.on - k - 1),
        (j) => Math.max(j.off + 1, j.on - k),
        () => 0,
      );
    if (!b) return;
    /* the jump he is in comes down like that by itself */ if (b.j !== this.j || b.mir !== this.mirror || Math.abs(b.at - this.f) > 5) {
      this.leap(b.at, b.mir);
      this.f = b.at;
    }
    this.j = b.j;
    this.touch = b.j.on;
  }
  /** the moments in which he comes down on a foot out of a run */ private get falls() {
    if (this.comes) return this.comes;
    const { c, sp, tag, parts } = this.s,
      out: number[] = (this.comes = []);
    for (const p of parts) if (tag[p.from] & this.man) for (let i = p.from + 8; i < p.to - 14; i++) if (c[i] && !c[i - 1] && !c[i - 2] && sp[i] > 1.8) out.push(i);
    return out;
  }
  private comes: number[] | null = null;
  /** He is down, `hard` m/s fast. How much harder than the man in the recording ever came down, or -1: no recording showed him in the air. */
  land(hard: number) {
    if (this.doing !== 'air') {
      if (this.doing === 'off') this.stop();
      return -1;
    }
    this.ho[1] -= this.dip / this.size;
    this.dip = 0;
    if (this.touch < 0) this.reach(0.03, Math.hypot(this.vx, this.vz), hard);
    if (this.touch < 0) {
      this.stop();
      return -1;
    }
    if (Math.abs(this.touch - this.f) > 1.5) this.leap(this.touch, this.mirror);
    this.f = this.touch;
    this.just = true;
    this.late = STEP * 1.5;
    if (this.runs) {
      this.stop();
      this.held = 0;
      this.wait = 0.12;
      this.since = 0;
      return hard * clamp(0.8 + (hard - 4) * 0.15, 0.8, 1.15);
    }
    const j = this.j!,
      { h } = this.s;
    let low = j.on;
    for (let i = j.on; i < j.on + 16; i++) if (h[i * 3 + 1] < h[low * 3 + 1]) low = i;
    this.rise = low;
    while (this.rise < j.to - 9 && h[this.rise * 3 + 1] < -0.03 * 16384) this.rise++;
    this.doing = 'down';
    this.tied = true;
    this.pace = hard > 6.6 ? 0.9 : 1.1;
    this.held = (low - j.on + (hard > 6.6 ? 10 : hard > 4.5 ? 4 : 1)) / FPS / this.pace;
    return Math.max(0, hard * 0.85 - j.fall / ((j.on - j.off) / FPS) - (G * (j.on - j.off)) / FPS / 2);
  }
  override take(x: number, z: number, yaw: number, vx: number, vz: number) {
    const after = this.doing === 'down' || this.wait > 0.1,
      { wait } = this;
    if (this.doing === 'air') this.stop();
    this.just = false;
    super.take(x, z, yaw, vx, vz);
    if (!after) return;
    /* he goes on from the speed at which he came down */ this.wait = wait;
    this.last = -1;
  }
  override release() {
    super.release();
    this.just = false;
    if (this.doing !== 'air') this.stop();
  }
  override update(dt: number, x: number, z: number, yaw: number, speed: number) {
    if (this.late > 0) {
      const d = Math.min(dt, this.late);
      this.late -= d;
      dt -= d;
    }
    if (this.doing !== 'air' && !(this.just && !this.leading)) return super.update(dt, x, z, yaw, speed);
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    const e = Math.exp(-4 * dt),
      u = clamp(this.t / (this.t + this.soon), 0, 1),
      all = this.t + this.soon;
    this.ox = this.side[0] *= e;
    this.oz = this.side[1] *= e;
    this.turn *= e;
    this.at = Math.min(this.s.end[this.at | 0], this.at + dt * FPS * this.rate);
    this.at += clamp(this.f - this.at, -3, 3) * (1 - Math.exp(-8 * dt));
    this.settle(dt, this.melt);
    this.dip = this.hops && this.doing === 'air' ? Math.min(0.2, ((13.5 - G) * all * all) / 8) * 4 * u * (1 - u) : 0;
    this.hy -= this.dip / this.size;
  }
}
