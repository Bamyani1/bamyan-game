import { next } from '../../core/next';
import type { V3 } from '../../core/types';
import type { Fighter, Soldier } from '../types';
import { ways } from '../kinds';
import { PACE, link } from '../view/link';
import { V, flat, type Stage } from './stage';
import { clamp, turn } from './ground';

/** What one man has noticed of one other. */
export interface Trace {
  foe: Fighter;
  /** 0..1; at 1 he knows whom he sees */ sure: number;
  sees: boolean;
  /** only the head shows */ peep: boolean;
  /** when he last saw him, and since when without a break */ last: number;
  since: number;
  at: V3;
}

const eye = V(),
  to = V();
/** Metres at which steps at this speed (m/s) are heard; the ring on the screen counts with the same. */
export const carry = (v: number, low: boolean) => (v < 0.35 ? 0 : low ? (v <= 1.75 ? 2.6 : 3.2) : v <= 1.9 ? 6 : v <= 4.4 ? 12 : 21);
/** How far this one is heard now. Over the sights the player sets his feet as if he walked. */
export const steps = (f: Fighter) => {
  if (f.loud !== undefined) return f.loud;
  const v = Math.hypot(f.velocity.x, f.velocity.z);
  return carry(f.id === 'player' && !f.crouching && link.gun.ads > 0.5 ? Math.min(v, PACE.walk) : v, f.crouching);
};

/** Eyes and ears of one man. He sees in a cone, badly at its edge, in the dark and when the other one crouches; and he needs a moment to be sure. */
export class Senses {
  readonly traces = new Map<Fighter, Trace>();
  private wait = Math.random() * 0.15;
  private past = 0;
  constructor(
    private w: Stage,
    private s: Soldier,
  ) {}
  of(f: Fighter) {
    let t = this.traces.get(f);
    if (!t) this.traces.set(f, (t = { foe: f, sure: 0, sees: false, peep: false, last: -99, since: 0, at: f.position.clone() }));
    return t;
  }
  /** How far he can see this one now: by the light on him, through what is in the air, and with the sun in his eyes. `off`: rad from where he looks, for a scope sees far only straight ahead. */
  range(f: Fighter, awake: boolean, off = 9) {
    const lit = clamp(f.lit, 0, 1),
      A = this.w.air,
      G = ways(this.s).glass,
      r = awake ? (G && off < G.cone ? G.far : 75) * (0.32 + 0.68 * lit) * (f.crouching ? 0.85 : 1) : (8 + (this.w.rules.sight - 8) * lit) * (f.crouching ? 0.7 : 1);
    return Math.min(A.far, r * (1 - 0.45 * A.glare(this.s, f.position)));
  }
  update(dt: number, foes: Fighter[], awake: boolean) {
    this.past += dt;
    if ((this.wait -= dt) > 0) return;
    const d = this.past,
      now = this.w.time();
    this.wait = 0.13 + Math.random() * 0.04;
    this.past = 0;
    for (const f of this.traces.keys()) if (!f.alive || !foes.includes(f)) this.traces.delete(f);
    for (const f of foes) {
      if (now < f.safe) continue;
      const t = this.of(f),
        l = flat(f.position, this.s.position),
        was = t.sees;
      this.look(t, l, awake);
      if (t.sees) {
        t.last = now;
        t.at.copy(f.position);
        if (!was) t.since = now;
      }
      this.reckon(t, l, d, awake);
    }
  }
  private look(t: Trace, l: number, awake: boolean) {
    const f = t.foe,
      s = this.s,
      off = Math.abs(turn(Math.atan2(f.position.x - s.position.x, f.position.z - s.position.z) - s.yaw)),
      max = this.range(f, awake, off);
    t.sees = false;
    if (l > max) return;
    if (off > (awake ? 1.75 : 1.3) && l > 1.6) return;
    if (!awake && off > 0.65 && l > max * 0.55) return;
    if (this.beside(off) && off > 1 && l > 1.6) return;
    s.eyes(eye);
    if (this.free(f.chest(to))) {
      t.sees = true;
      t.peep = false;
    } else if (this.free(f.eyes(to))) t.sees = t.peep = true;
  }
  /** Through his scope he sees little of what is not before it. */
  private beside(off: number) {
    const G = ways(this.s).glass;
    return !!G && !!this.s.glint && off > G.cone;
  }
  private free(p: V3) {
    return !this.w.wall(eye, p);
  }
  /** Seconds until he is sure: a quarter near by, one in the middle, over two far off. */
  private reckon(t: Trace, l: number, dt: number, awake: boolean) {
    const f = t.foe,
      k = this.w.rules.react;
    if (t.sees) {
      const off = Math.abs(turn(Math.atan2(f.position.x - this.s.position.x, f.position.z - this.s.position.z) - this.s.yaw)),
        u = l / this.range(f, awake, off),
        v = Math.hypot(f.velocity.x, f.velocity.z);
      let secs = l < 4 ? 0.3 : 0.35 + 2.1 * u * u + 0.5 * u;
      if (off > 0.65) secs *= 1.9;
      if (this.beside(off)) secs *= ways(this.s).glass!.late;
      if (t.peep) secs *= 1.8;
      if (v < 0.3) secs *= 1.35;
      else if (v > 3) secs *= 0.7;
      if (awake) secs *= 0.4;
      else if (f.crouching) secs *= 1.2;
      t.sure = Math.min(1, t.sure + dt / (secs * k));
      return;
    }
    /* who walks hears his own feet, not somebody who creeps behind him */ const own = next.on && f.crouching && this.s.moving ? 0.7 : 1,
      r = steps(f) * own * this.w.rules.quiet(f.position) * this.w.air.hush(f.position, this.s.position);
    if (r > l) {
      t.sure = Math.max(t.sure, Math.min(0.9, t.sure + (1.2 - l / r) * 0.9 * dt));
      t.at.copy(f.position);
    } else t.sure = Math.max(0, t.sure - dt * (awake ? 0.12 : 0.22));
  }
  forget() {
    this.traces.clear();
  }
}
