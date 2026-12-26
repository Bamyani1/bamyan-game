/**
 * The head of the listening van as plain logic, without the game: how sure it is of a wire in use, and where its arrow points.
 * Far off the arrow swings round and round; the surer the van gets, the narrower and quicker it swings, until it stands still.
 */
export interface Wire {
  id: string;
  x: number;
  z: number;
  /** somebody speaks on it now */ live: boolean;
  /** the van's own people: the arrow stands still, but they do not believe it */ own?: boolean;
  /** drowns out the others: a second telephone put there to mislead them */ loud?: number;
}
export const EAR = {
  /** metres at which it hears a wire at all */ reach: 150,
  /** seconds until it is sure, for each metre to the wire; never quicker than `least` */ perMetre: 0.24,
  least: 3.4,
  /** seconds the arrow has to stand still before they know the house */ grace: 2.8,
  /** seconds of silence until nothing is left of what it knew */ fade: 9,
  /** seconds after which they no longer look around the last place */ forget: 18,
};
export type Hearing = 'silent' | 'hears' | 'close' | 'still';
const { PI, sin, hypot, atan2, min, max } = Math,
  wrap = (a: number) => atan2(sin(a), Math.cos(a));
export class Ear {
  /** 0 knows nothing, 1 the arrow stands still */ lock = 0;
  /** where the arrow points, as a heading of the world */ yaw = 0;
  /** seconds it has stood still */ still = 0;
  /** the wire it hears now */ wire: Wire | null = null;
  /** metres to it */ d = Infinity;
  /** the last place it was fairly sure of */ last: { x: number; z: number; id: string; age: number } | null = null;
  /** this house is known */ found = false;
  readonly k: typeof EAR;
  private phase = 0;
  constructor(k: Partial<typeof EAR> = {}) {
    this.k = { ...EAR, ...k };
  }
  get state(): Hearing {
    return !this.wire ? 'silent' : this.lock >= 1 ? 'still' : this.lock > 0.6 ? 'close' : 'hears';
  }
  /** Half the angle over which the arrow swings now. */
  get swing() {
    return PI * 0.85 * (1 - this.lock) ** 1.25;
  }
  /** Seconds until they know the house, if nobody hangs up and the van stays where it is. */
  get left() {
    return this.wire ? (1 - this.lock) * this.sure(this.d) + this.k.grace - this.still : Infinity;
  }
  private sure(d: number) {
    return max(this.k.least, d * this.k.perMetre);
  }
  step(dt: number, me: { x: number; z: number }, wires: readonly Wire[]) {
    let best: Wire | null = null,
      power = 0;
    for (const w of wires) {
      const d = hypot(w.x - me.x, w.z - me.z);
      if (!w.live || d > this.k.reach) continue;
      const p = ((w.loud ?? 1) * (w === this.wire ? 1.25 : 1)) / max(8, d);
      if (p > power) {
        power = p;
        best = w;
      }
    }
    /* another wire: it has to begin again */ if (best && this.heard && best !== this.heard) {
      this.lock *= 0.25;
      this.still = 0;
    }
    this.wire = best;
    if (best) this.heard = best;
    if (best) {
      this.d = hypot(best.x - me.x, best.z - me.z);
      this.lock = min(1, this.lock + dt / this.sure(this.d));
      if (this.lock > 0.3) this.last = { x: best.x, z: best.z, id: best.id, age: 0 };
      this.still = this.lock >= 1 ? this.still + dt : 0;
      if (this.still >= this.k.grace && !best.own) this.found = true;
    } else {
      this.d = Infinity;
      this.still = 0;
      this.lock = max(0, this.lock - dt / this.k.fade);
      if (!this.lock) this.heard = null;
    }
    if (this.last && (this.last.age += dt) > this.k.forget) this.last = null;
    this.turn(dt, me);
  }
  private heard: Wire | null = null;
  private turn(dt: number, me: { x: number; z: number }) {
    /* nothing to hear: it goes round slowly, like a head that listens */ if (!this.wire) {
      this.yaw = wrap(this.yaw + dt * 0.7);
      this.phase = 0;
      return;
    }
    this.phase += dt * (1.5 + 3.2 * this.lock);
    const want = atan2(this.wire.x - me.x, this.wire.z - me.z) + this.swing * sin(this.phase),
      d = wrap(want - this.yaw),
      top = 3.4 * dt;
    this.yaw = wrap(this.yaw + max(-top, min(top, d)));
  }
  /** They were wrong, or the scene begins again. */
  clear() {
    this.lock = this.still = 0;
    this.last = this.wire = this.heard = null;
    this.found = false;
  }
}
