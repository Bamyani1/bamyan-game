import { _q, ease, Steps, turn } from './steps';

const D = 27,
  RUN = 16,
  TAU = Math.PI * 2;
const wrap = (a: number) => a - TAU * Math.floor((a + Math.PI) / TAU);
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const _m = new Float32Array(D);

/** A trial. The recording leads and the game follows: he goes where the recorded man went, as fast as that man really set off, stopped and turned. Only the wish comes from the player. */
export class Lead extends Steps {
  /** seconds for half of the way to a new speed and to a new direction, as the player's wish is laid out ahead */ half = 0.2;
  round = 0.18;
  /** seconds in which half of what differs between two recordings is gone */ melt = 0.14;
  /** the speed and the direction of the wish, eased */ private sx = [0, 0, 0];
  private sz = [0, 0, 0];
  private sy = [0, 0];
  /** speed over the ground as shown */ vx = 0;
  vz = 0;
  vw = 0;
  private kx = 0;
  private kz = 0;
  private kw = 0;
  private last = -1;
  private wishes = [0, 0, 0];

  drive(dt: number, x: number, z: number, yaw: number) {
    const S = this.s,
      o = [0, 0, 0];
    if (Math.hypot(x - this.wishes[0], z - this.wishes[1]) > 0.5 || Math.abs(wrap(yaw - this.wishes[2])) > 0.4) this.wait = 0;
    this.wishes = [x, z, yaw];
    ease(this.sx[0], this.sx[1], x, this.half, dt, o);
    this.sx = [o[1], o[2], 0];
    ease(this.sz[0], this.sz[1], z, this.half, dt, o);
    this.sz = [o[1], o[2], 0];
    turn(this.sy[0], this.sy[1], yaw, this.round, dt, o);
    this.sy = [o[0], o[1]];
    const way = wrap(this.sy[0] - this.yaw);
    Steps.times.forEach((t, i) => {
      ease(this.sx[0], this.sx[1], x, this.half, t, o);
      this.ahead[i * 3] = this.x + o[0];
      ease(this.sz[0], this.sz[1], z, this.half, t, o);
      this.ahead[i * 3 + 1] = this.z + o[0];
      turn(this.yaw + way, this.sy[1], yaw, this.round, t, o);
      this.ahead[i * 3 + 2] = o[0];
    });
    this.wait -= dt;
    this.clock += dt;
    const V = S.v,
      moves = Math.hypot(this.vx, this.vz);
    if (moves > 0.5) this.seen[(this.at | 0) >> 4] = this.clock;
    if (this.fresh || this.wait <= 0 || S.end[this.at | 0] - this.at < 5) {
      this.look();
      this.wait = this.every;
    }
    const i = this.at | 0,
      sg = this.mirror ? -1 : 1,
      lx = (V[i * 3] / 1024) * sg,
      lz = V[i * 3 + 1] / 1024,
      own = Math.hypot(lx, lz),
      goal = Math.hypot(x, z),
      steady = own > 0.6 && goal > 0.6 && Math.abs(own - goal) < 0.25 * goal ? clamp(goal / own, 0.92, 1.1) : 1;
    this.rate += (steady - this.rate) * (1 - Math.exp(-4 * dt));
    this.stride = 1;
    this.at = Math.min(S.end[i], this.at + dt * 30 * this.rate);
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    let vx = (lx * c + lz * s) * this.rate,
      vz = (lz * c - lx * s) * this.rate,
      vw = (V[i * 3 + 2] / 1024) * sg * this.rate;
    if (this.last !== this.jumps) {
      this.kx = this.vx - vx;
      this.kz = this.vz - vz;
      this.kw = this.vw - vw;
      this.last = this.jumps;
    }
    const k = Math.exp((-Math.LN2 * dt) / (this.melt * 0.7));
    this.kx *= k;
    this.kz *= k;
    this.kw *= k;
    vx += this.kx;
    vz += this.kz;
    vw += this.kw;
    /* a little help to face where he wants to: never more than feet on the ground can hide */ const off = wrap(this.sy[0] - this.yaw);
    vw += clamp(off * 3, -1, 1) * (0.25 * Math.abs(vw) + 0.45 * Math.min(1, own));
    this.vx = vx;
    this.vz = vz;
    this.vw = vw;
    this.now = own;
    this.x += vx * dt;
    this.z += vz * dt;
    this.yaw += vw * dt;
    if (own > 0.2) {
      this.dx = lx / own;
      this.dz = lz / own;
    }
  }
  private look() {
    const S = this.s,
      now = Math.min(S.n - 1, Math.round(this.at)),
      left = S.end[now] - now;
    this.query();
    _m.set(_q);
    this.flip(_m);
    const own = this.fresh || left < 8 ? 1e9 : this.price(now, this.mirror ? _m : _q, 1e9);
    this.cost = own;
    let best = own * 0.9 - 0.08,
      at = -1,
      mir = false;
    const worn = (i: number) => {
      const a = this.clock - this.seen[i >> 4];
      return a < 20 ? (1 - a / 20) * 0.6 : 0;
    };
    for (const p of S.parts) {
      if (!(S.tag[p.from] & this.allow)) continue;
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
        for (const m of [false, true]) {
          if (!(m ? b : a) || (near && this.mirror === m)) continue;
          const c = this.price(i, m ? _m : _q, best) + worn(i);
          if (c < best) {
            best = c;
            at = i;
            mir = m;
          }
        }
      }
    }
    if (at >= 0) {
      this.leap(at, mir);
      this.cost = best;
    }
  }
  override update(dt: number) {
    const y = (2 * Math.LN2) / this.melt,
      k = Math.exp(-y * dt);
    for (const [o, w] of [
      [this.o, this.w],
      [this.ho, this.hw],
    ])
      for (let n = 0; n < o.length; n++) {
        const j = w[n] + o[n] * y;
        o[n] = k * (o[n] + j * dt);
        w[n] = k * (w[n] - j * y * dt);
      }
    this.ox = this.oz = this.turn = 0;
    this.raw(this.at, this.mirror, this.pose);
    const h = this.hips(this.at, this.mirror, [0, 0, 0]);
    this.hx = h[0] + this.ho[0];
    this.hy = h[1] + this.ho[1];
    this.hz = h[2] + this.ho[2];
    const g = this.s.c[Math.min(this.s.n - 1, Math.round(this.at))],
      left = this.mirror ? 2 : 1;
    this.down[0] = !!(g & left);
    this.down[1] = !!(g & (3 - left));
  }
}
