import { Act } from '../act';
/** What a meeting remembers in the save: how often, and the best result. */
export interface Met {
  n: number;
  best?: number;
}
/** A small meeting or find away from the town. It stands on no map and in no journal: who looks around finds it. Once a day; the people remember the player the next time. */
export abstract class Meet extends Act {
  small = true;
  sight = 120;
  within = 150;
  get mem(): Met {
    return (this.L.save.met ??= {})[this.info.id] ?? { n: 0 };
  }
  /** Some wait at another place the next time. */
  protected newDay() {
    if (!this.closed) return;
    super.newDay();
    if (!this.on) this.spot = this.find();
  }
  /** True when it is better than ever before. */
  remember(best?: number) {
    const m = this.mem,
      old = m.best ?? -1;
    (this.L.save.met ??= {})[this.info.id] = { n: m.n + 1, best: best === undefined ? m.best : Math.max(old, best) };
    this.closed = true;
    this.L.store();
    return best !== undefined && best > old;
  }
  /** Pushed over: he gets up, the meeting goes on. */ knocked() {
    return !this.locks;
  }
}
