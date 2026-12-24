import { Act } from '../act';
/** What a meeting remembers in the save: how often, and the best result. */
export interface Met { n: number; best?: number }
/** A small meeting or find away from the town. It stands on no map and in no journal: who looks around finds it. Once a day; the people remember the player the next time. */
export abstract class Meet extends Act {
  small = true; sight = 120; within = 150; /** done for today */ today = false; private at0 = -1;
  get mem(): Met { return (this.L.save.met ??= {})[this.info.id] ?? { n: 0 }; }
  /** The clock runs backwards over midnight: a new day. */
  onClock(t: number) { if (t < this.at0 - 1 && this.today) { this.today = false; if (!this.on) { if (this.root) this.hide(); /* some wait at another place the next time */ this.spot = this.find(); } } this.at0 = t; }
  /** True when it is better than ever before. */
  remember(best?: number) { const m = this.mem, old = m.best ?? -1; (this.L.save.met ??= {})[this.info.id] = { n: m.n + 1, best: best === undefined ? m.best : Math.max(old, best) }; this.today = true; this.L.store(); return best !== undefined && best > old; }
  can() { return super.can() && !this.today; }
  /** Pushed over: he gets up, the meeting goes on. */ knocked() { return !this.locks; }
}
