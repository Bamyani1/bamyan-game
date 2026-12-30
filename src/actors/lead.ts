import { _q, ease, turn, type Store } from './steps';
import { Sets } from './sets';

const D = 27,
  RUN = 16,
  TAU = Math.PI * 2;
const wrap = (a: number) => a - TAU * Math.floor((a + Math.PI) / TAU);
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const _m = new Float32Array(D);

/** The hero. While he is calm the recording of one real man leads and the game follows: he goes where that man went, as fast as he really set off, stopped and turned, and only the wish comes from the player.
 *  Aiming, fighting, crouched or in the air the game leads as for everybody else, see Sets. */
export class Lead extends Sets {
  /** the recording leads */ leading = false;
  /** seconds for half of the way to a new speed and to a new direction, as the wish is laid out ahead */ half = 0.2;
  /** and setting off: nobody dashes out of a stand only to jog */ gently = 0.28;
  round = 0.18;
  /** seconds in which half of what differs between two recordings is gone */ melt = 0.14;
  /** another moment must be this much better than going on */ loyal = 0.82;
  /** in a run he plays this much quicker than recorded, and looks for steps that much slower: a jog that lasts the man only did at 3.2 m/s */ brisk = 1.1;
  /** and for so many seconds after a change much better still, or he would hop from take to take in every stride */ patience = 0.7;
  /** what a foot costs that stands and would stand elsewhere in the new recording, a square metre; and in a run, where it is soon in the air again */ planted = 90;
  hurried = 25;
  /** what it costs to go about where he should stand, for each m/s */ still = 6;
  /** and who stands well goes on standing as he stands, unless something else fits this much better; and what a stand costs that is over at once, against one of four seconds */ settled = 0.6;
  brief = 1.5;
  /** how firmly he keeps to the way */ firm = 0.6;
  /** how long his steps are here against those on a flat, open floor: shorter on a hillside, and where he has little room to stop */ lay = 1;
  /** the recording goes on whatever he wants, this much quicker than recorded: a jump */ protected tied = false;
  protected pace = 1;
  /** and only his body goes with it, not his place */ protected spot = false;
  /** metres of the game to one of the store */ size = 1;
  private laid = 1;
  private long = 1;
  /** speed over the ground as shown, in the world, and turning */ vx = 0;
  vz = 0;
  vw = 0;
  /** the speed and the direction of the wish, eased */ private sx = [0, 0];
  private sz = [0, 0];
  private sy = [0, 0];
  /** what is left of the speed before the last change of recording */ private left = [0, 0, 0];
  protected last = -1;
  /** seconds since the last change, or since he wanted something else */ protected since = 9;
  private want = [0, 0, 0];
  /** the recording's own clock; `at`, what is shown, runs beside it from picture to picture */ protected f = 0;
  /** What the body is away from the game's place, in the world, and how far it is turned: from before the recording led, and from swaying where he stands. Standing people shift about, the game's place stays. */ private away = [0, 0, 0];
  private rest = 0;
  protected man: number;
  /** how many moments he goes on standing from each one, at most 120 */ private stood: Uint8Array;
  private static stands = new WeakMap<Store, Uint8Array>();
  constructor(s: Store) {
    super(s);
    this.man = s.only('man');
    this.every = 0.1;
    this.stood = Lead.stands.get(s) ?? new Uint8Array(s.n);
    if (!Lead.stands.has(s)) {
      Lead.stands.set(s, this.stood);
      for (let i = s.n - 2; i >= 0; i--) if (s.sp[i] < 0.12) this.stood[i] = i < s.end[i] - 8 ? Math.min(120, this.stood[i + 1] + 1) : 0;
    }
  }
  /** he is seen as recorded, with nothing laid over it */ get shows() {
    return this.leading;
  }
  get can() {
    return !!this.man && this.upright && !this.bears;
  }
  override reset(x: number, z: number, yaw: number) {
    super.reset(x, z, yaw);
    this.leading = false;
  }
  /** From now on the recording leads: he is here, looks there and goes this fast. */
  take(x: number, z: number, yaw: number, vx: number, vz: number) {
    if (this.fresh) this.reset(x, z, yaw);
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    this.away = [this.ox * c + this.oz * s, this.oz * c - this.ox * s, this.turn];
    this.rest = 0;
    this.led = null;
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.vx = vx;
    this.vz = vz;
    this.vw = 0;
    this.sx = [vx, 0];
    this.sz = [vz, 0];
    this.sy = [this.yaw, 0];
    this.leading = true;
    this.long = this.stride;
    this.laid = 1;
    this.wait = 0;
    this.last = this.jumps;
    this.f = this.at;
  }
  /** The game leads again. */
  release() {
    if (!this.leading) return;
    this.leading = false;
    this.wait = 0;
    this.x += this.away[0];
    this.z += this.away[1];
    this.yaw += this.away[2];
    this.go[0] = this.vx;
    this.go[1] = this.vz;
    this.keep.fill(0);
    this.had = this.jumps;
  }
  /** When and where foot i, 0 the left one, comes down next: seconds, and metres aside and ahead of where he is now. Null: it stands, or it doesn't come down within a second. */
  lands(i: number) {
    const { c, v, f, mean, std, end } = this.s,
      m = this.mirror,
      bit = m ? 1 - i : i,
      a = Math.min(end[this.at | 0], Math.round(this.at)),
      last = Math.min(end[a], a + 30);
    if ((c[a] >> bit) & 1) return null;
    let j = a,
      x = 0,
      z = 0,
      w = 0;
    for (; j < last && !((c[j] >> bit) & 1); j++) {
      const p = (j === a ? 1 + a - this.at : 1) / 30 / 1024,
        s = Math.sin(w),
        k = Math.cos(w);
      x += (v[j * 3] * k + v[j * 3 + 1] * s) * p;
      z += (v[j * 3 + 1] * k - v[j * 3] * s) * p;
      w += v[j * 3 + 2] * p;
    }
    if (j >= last) return null;
    const o = j * D + bit * 3,
      fx = mean[bit * 3] + (f[o] * std[bit * 3]) / 28,
      fz = mean[bit * 3 + 2] + (f[o + 2] * std[bit * 3 + 2]) / 28;
    x += fx * Math.cos(w) + fz * Math.sin(w);
    z += fz * Math.cos(w) - fx * Math.sin(w);
    return { t: (j - this.at) / 30 / Math.max(0.5, this.rate), x: (m ? -x : x) * this.stride, z: z * this.stride };
  }
  /** One step of the game: he wants to go (x, z) metres a second and to look to `yaw`. Afterwards vx, vz and yaw say what he does. */
  drive(dt: number, x: number, z: number, yaw: number) {
    this.laid += (this.lay - this.laid) * (1 - Math.exp(-(this.lay > this.laid ? 3.5 : 10) * dt));
    const lay = this.laid;
    x /= this.lay;
    z /= this.lay;
    const S = this.s,
      V = S.v,
      o = [0, 0, 0],
      { want, sx, sz, sy, left } = this;
    if (Math.hypot(x - want[0], z - want[1]) > 0.5 || Math.abs(wrap(yaw - want[2])) > 0.4) {
      this.wait = 0;
      this.since = 9;
    }
    want[0] = x;
    want[1] = z;
    want[2] = yaw;
    const half = Math.hypot(x, z) > Math.hypot(sx[0], sz[0]) + 0.5 && Math.hypot(x, z) < 4.6 ? this.gently : this.half;
    ease(sx[0], sx[1], x, half, dt, o);
    sx[0] = o[1];
    sx[1] = o[2];
    ease(sz[0], sz[1], z, half, dt, o);
    sz[0] = o[1];
    sz[1] = o[2];
    turn(sy[0], sy[1], yaw, this.round, dt, o);
    sy[0] = o[0];
    sy[1] = o[1];
    this.wait -= dt;
    this.since += dt;
    this.clock += dt;
    if (Math.hypot(this.vx, this.vz) > 0.5) this.seen[(this.f | 0) >> 4] = this.clock;
    if (!this.tied && (this.fresh || this.wait <= 0 || S.end[this.f | 0] - this.f < 5 || !(S.tag[this.f | 0] & this.man))) {
      const way = this.yaw + wrap(sy[0] - this.yaw),
        goal = Math.hypot(x, z),
        k = 1 + (this.brisk - 1) * clamp((goal - 2.9) / 0.6, 0, 1);
      Lead.times.forEach((t, i) => {
        ease(sx[0], sx[1], x, half, t, o);
        this.ahead[i * 3] = this.x + o[0] / k;
        ease(sz[0], sz[1], z, half, t, o);
        this.ahead[i * 3 + 1] = this.z + o[0] / k;
        turn(way, sy[1], yaw, this.round, t, o);
        this.ahead[i * 3 + 2] = o[0];
      });
      this.look(goal / k);
      this.wait = this.every;
    }
    const i = this.f | 0,
      sg = this.mirror ? -1 : 1,
      lx = (V[i * 3] / 1024) * sg,
      lz = V[i * 3 + 1] / 1024,
      own = Math.hypot(lx, lz),
      goal = Math.hypot(x, z),
      near = own > 0.6 && goal > 0.6 && Math.abs(S.sp[i] - goal) < 0.25 * goal ? goal / S.sp[i] : 1,
      fast = own > 2.8 ? 1.14 : 1.1;
    this.rate += this.tied ? this.pace - this.rate : (clamp(near, 0.92, fast) - this.rate) * (1 - Math.exp(-4 * dt));
    this.long += (clamp(near / fast, 1, 1.06) - this.long) * (1 - Math.exp(-4 * dt));
    this.stride = this.long * lay;
    this.f = Math.min(S.end[i], this.f + dt * 30 * this.rate);
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw),
      g = this.rate * this.long,
      v = [(lx * c + lz * s) * g, (lz * c - lx * s) * g, (V[i * 3 + 2] / 1024) * sg * this.rate];
    if (this.last !== this.jumps) {
      [this.vx / lay, this.vz / lay, this.vw].forEach((w, k) => (left[k] = w - v[k]));
      this.last = this.jumps;
    }
    const e = Math.exp((-Math.LN2 * dt) / (this.melt * 0.7));
    for (let k = 0; k < 3; k++) v[k] += left[k] *= e;
    /* a little help towards where he wants to go: never more than feet on the ground can hide */ const off =
      goal > 0.5 && own > 0.5 ? wrap(Math.atan2(sx[0], sz[0]) - Math.atan2(v[0], v[1])) : wrap(sy[0] - this.yaw);
    v[2] += clamp(off * 5, -1, 1) * (0.25 * Math.abs(v[2]) + this.firm * Math.min(1, own));
    const { away } = this;
    this.rest += this.spot ? 1 - this.rest : ((goal < 0.05 && own < 0.3 && Math.abs(wrap(sy[0] - this.yaw)) < 0.3 ? 1 : 0) - this.rest) * (1 - Math.exp(-6 * dt));
    for (let k = 0; k < 3; k++) {
      const w = v[k] * this.rest;
      away[k] = (away[k] + w * (this.spot ? 0.35 : 1) * dt) * Math.exp(-dt / (0.15 + 2.5 * this.rest));
      v[k] -= w;
    }
    v[0] *= lay;
    v[1] *= lay;
    [this.vx, this.vz, this.vw] = v;
    this.now = own;
    this.x += v[0] * dt;
    this.z += v[1] * dt;
    this.yaw += v[2] * dt;
    if (own > 0.2) {
      this.dx = lx / own;
      this.dz = lz / own;
    }
  }
  private look(goal: number) {
    const S = this.s,
      { seen, clock } = this,
      sp = S.sp,
      now = Math.min(S.n - 1, Math.round(this.at)),
      left = S.end[now] - now,
      over = Math.max(0, goal - 3);
    this.query();
    _m.set(_q);
    this.flip(_m);
    /* he has arrived and looks where he wants to: he stands, and doesn't potter about on the spot */ const stays = goal < 0.05 && Math.hypot(this.vx, this.vz) < 0.6 && Math.abs(wrap(this.want[2] - this.yaw)) < 0.5,
      /* above 3 m/s what a moment is known by no longer tells speeds apart */ pen = (i: number) => {
        const e = Math.max(0, sp[i] - 3) - over;
        return (over || sp[i] > 3 ? e * e * 2 : 0) + (stays ? Math.max(0, sp[i] - 0.1) * this.still + (i === now ? 0 : (1 - this.stood[i] / 120) * this.brief) : 0);
      },
      worn = (i: number) => {
        const a = clock - seen[i >> 4];
        return a < 20 ? (1 - a / 20) * 0.6 : 0;
      };
    /* a foot he stands on must not have to go elsewhere in the new recording: metres it would be off, once what is left of his speed has carried the body on */ const { c, f, std, v } = S,
      feet = [0, 3].map((o, i) => ((c[now] >> (this.mirror ? 1 - i : i)) & 1 ? [(_q[o] * std[o]) / 28, (_q[o + 2] * std[o + 2]) / 28] : null)),
      cy = Math.cos(this.yaw),
      sy = Math.sin(this.yaw),
      gx = (this.vx * cy - this.vz * sy) / this.laid,
      gz = (this.vx * sy + this.vz * cy) / this.laid,
      glide = (this.melt * 0.7) / Math.LN2,
      stands = sp[now] < 2.5 ? this.planted * (stays && sp[now] < 0.12 ? 0.4 : 1) : this.hurried,
      astray = (i: number, m: number) => {
        let e = 0;
        for (let k = 0; k < 2; k++) {
          const at = feet[k];
          if (!at || !((c[i] >> (m ? 1 - k : k)) & 1)) continue;
          const n = m ? 3 - k * 3 : k * 3,
            o = i * D + n,
            g = m ? -1 : 1;
          e +=
            ((f[o] * std[n] * g) / 28 - at[0] + (gx - (v[i * 3] / 1024) * g) * glide) ** 2 +
            ((f[o + 2] * std[n + 2]) / 28 - at[1] + (gz - v[i * 3 + 1] / 1024) * glide) ** 2;
        }
        return e * stands;
      };
    const own = this.fresh || left < 8 || !(S.tag[now] & this.man) ? 1e9 : this.price(now, this.mirror ? _m : _q, 1e9) + pen(now);
    this.cost = own;
    let best = own * this.loyal - 0.08 - 1.5 * clamp(1 - this.since / this.patience, 0, 1) - (stays && sp[now] < 0.12 ? this.settled : 0),
      at = -1,
      mir = false;
    for (const p of S.parts) {
      if (!(S.tag[p.from] & this.man)) continue;
      const hi = p.to - 20;
      for (let i = p.from, stop = 0, a = true, b = true; i < hi; i++) {
        if (i >= stop) {
          const k = (i / RUN) | 0;
          stop = Math.min(hi, (k + 1) * RUN);
          a = this.least(k, _q, best);
          b = this.least(k, _m, best);
          if (!a && !b) {
            i = stop - 1;
            continue;
          }
        }
        const near = i > now - 9 && i < now + 9;
        for (let m = 0; m < 2; m++) {
          if (!(m ? b : a) || (near && this.mirror === !!m)) continue;
          let c = this.price(i, m ? _m : _q, best);
          if (c >= best) continue;
          c += worn(i) + pen(i) + astray(i, m);
          if (c < best) {
            best = c;
            at = i;
            mir = !!m;
          }
        }
      }
    }
    if (at < 0) return;
    this.leap(at, mir);
    this.f = at;
    this.since = 0;
    this.cost = best;
  }
  override update(dt: number, x: number, z: number, yaw: number, speed: number) {
    if (!this.leading) return super.update(dt, x, z, yaw, speed);
    const [ax, az, at] = this.away,
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    this.ox = ax * c - az * s;
    this.oz = ax * s + az * c;
    this.turn = at;
    this.x = x;
    this.z = z;
    this.at = Math.min(this.s.end[this.at | 0], this.at + dt * 30 * this.rate);
    this.at += clamp(this.f - this.at, -3, 3) * (1 - Math.exp(-8 * dt));
    this.settle(dt, this.melt);
  }
}
