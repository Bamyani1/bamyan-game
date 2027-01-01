/** How the others fight: each has one habit that wins, and one that loses. Pure numbers, as flight.ts. */
import { DOWN, ease, gust, LEN, type Cross, type Wing } from '../../../../city/kabul/landmarks/hozori/kites/flight';
/** waits: stays at his place and lets his line run, whatever the wind does. storms: comes at once from below and only pulls. drops: climbs, falls on the line from above, slips off again and comes back. reads: does what the wind asks for. */
export type Temper = 'waits' | 'storms' | 'drops' | 'reads';
const clamp = (v: number, a = -1, b = 1) => Math.max(a, Math.min(b, v));
/** metres to the right of the wind, anywhere on the field */
export const lane = (x: number, z: number) => -x * DOWN[1] + z * DOWN[0];
export class Mind {
  private t = 0;
  /** seconds until he attacks again */ private rest: number;
  private tired = 0;
  private off = 0;
  /** heat at which he tries to slip off, and how often he still does */ private fear: number;
  private nerves: number;
  constructor(
    public me: Wing,
    public how: Temper,
    /** 0..1: how soon he feels the wind, how long he catches his breath */ public skill = 0,
  ) {
    this.rest = { waits: 26, storms: 3.5, drops: 7, reads: 5 }[how];
    this.fear = 0.74 + 0.08 * Math.sin(me.seed * 9);
    this.nerves = { waits: 0, storms: 0, drops: 2, reads: 1 }[how];
  }
  step(dt: number, t: number, foe: Wing, cross: Cross) {
    const w = this.me,
      I = cross.a === w ? 0 : 1,
      /* where the other stands: +1 to the right */ s = Math.sign(lane(foe.x, foe.z) - lane(w.x, w.z)) || 1;
    this.t += dt;
    this.off -= dt;
    if (cross.on) return this.saw(dt, t, cross, s);
    this.tired = 0;
    this.rest -= dt;
    const home = -s * 6;
    if (this.rest > 0 || this.off > 0) return ease(w, home + 2 * Math.sin(t * 0.3 + w.seed), this.how === 'drops' ? 1 : 0.75, this.how === 'waits' ? 52 : 66);
    /* over his line to the other side */ const to = lane(foe.kx, foe.kz) + s * 7 - lane(w.x, w.z);
    w.steer = clamp((to - w.side) * 0.12 - w.va * w.len * 0.1);
    const over = this.how === 'drops' || (this.how === 'reads' && w.seed * 10 % 2 < 1),
      up = w.el - foe.el,
      free = Number.isNaN(cross.over);
    if (free) w.pull = over ? (up < 0.13 ? 1 : up > 0.3 ? -1 : 0) : up > -0.1 ? -1 : up < -0.3 ? 1 : 0;
    /* he is across: down on it, or up from below */ else w.pull = (I ? -cross.over : cross.over) > 0 ? -1 : 1;
    if (w.pull > 0 && w.len < LEN.near) w.pull = 0;
    if (w.pull < 0 && w.len > w.most - 22) w.pull = 0;
  }
  private saw(dt: number, t: number, cross: Cross, s: number) {
    const w = this.me,
      k = this.skill,
      blows = gust(t - (0.95 - 0.6 * k)) > 0.5;
    w.steer = 0;
    const hot = w.heat + w.worn;
    if (this.how === 'waits') w.pull = -1;
    else if (this.how === 'storms') {
      this.tired += dt;
      const on = 4.2 + 1.5 * k,
        out = 1.15 - 0.45 * k;
      w.pull = this.tired % (on + out) < on ? 1 : 0;
    } else w.pull = blows ? -1 : 1;
    /* the end of the reel, or the kite almost in his hands */ if (w.pull < 0 && w.len >= w.most - 0.5) w.pull = 1;
    if (w.pull > 0 && w.len <= LEN.near) w.pull = -1;
    if (this.off <= 0 && this.nerves > 0 && (hot > this.fear || (this.how === 'drops' && cross.t > 6 + 2 * k))) {
      this.nerves--;
      this.off = 3.5;
    }
    if (this.off > 0) w.steer = -s;
  }
}
