/** Loading with a feel for it: R once more in the moment the magazine clicks in. Seconds. */
export const SNAP = {
  /** the moment: so long before the click and after it */ before: 0.06,
  after: 0.09,
  /** a press this long before it is a try and too early; before that it means nothing, he only pressed twice */ early: 0.5,
  /** the mark is on the screen so long before */ show: 0.75,
  /** × the pace of what is left: hand back, bolt */ faster: 1.75,
  /** the first rounds of this magazine: how many of it, × kick, × spread */ share: 1 / 3,
  kick: 0.5,
  wide: 0.6,
  /** the hint stands until he has done it so often */ learn: 3,
};
/** One try at each loading. Whoever misses it or does not know of it loads as fast as ever. */
export class Snap {
  /** off: nothing to hit */ state: 'off' | 'open' | 'won' | 'lost' = 'off';
  /** seconds to the click, below 0 after it */ left = NaN;
  /** when it was decided */ at = -9;
  /** how often he has hit it */ wins = 0;
  begin() {
    this.state = 'open';
    this.left = NaN;
  }
  off() {
    this.state = 'off';
  }
  /** True in the one picture in which he hits it. */
  step(now: number, left: number, press: boolean) {
    if (this.state !== 'open') return false;
    this.left = left;
    const late = left < -SNAP.after,
      hit = press && !late && left <= SNAP.before;
    if (!hit && !late && !(press && left < SNAP.early)) return false;
    this.state = hit ? 'won' : 'lost';
    this.at = now;
    if (hit) this.wins++;
    return hit;
  }
}
