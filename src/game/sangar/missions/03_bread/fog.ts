import type { Pair } from '../../../../core/read';
import type { Run } from '../../../run';
import { SUN } from './words';
/** The fog is the clock of this morning: it thins while he plays, and everybody on the hill sees as far as it lets him. Nothing on the screen counts.
 *   day(m).fog.at(14)              so many metres, at once
 *   day(m).fog.thin(14, 17, 100)   evenly in 100 s, longer after each loss here; when they are over the men see him
 *   day(m).fog.lift(9)             away for good; `await fog.gone`
 */
interface Sky {
  dense: number;
  rate: number;
  time: number;
  air: { now: { fog: number } };
}
/** What time it is while this step runs, from its beginning to its end: the light says the same as the fog. */
const HOURS: Record<string, [from: number, to: number]> = {
    west: [5.4, 5.55],
    sheep: [5.55, 5.85],
    search: [5.85, 6.1],
    bread: [6.1, 6.3],
    around: [6.3, 6.7],
    truck: [6.7, 6.9],
  },
  /** the hours go on so fast when nothing drives them, minutes in a second */ SLOW = 0.12,
  /** a loss here gives him so much more time */ MERCY = 0.3,
  /** m that one sees when it has lifted */ CLEAR = 2500,
  /** the camera stands so far behind him, and he himself must not be pale */ BEHIND = 5,
  /** share of the sight at which a man notices him: upright, crouched, among the sheep */ UPRIGHT = 0.8,
  LOW = 0.45,
  WOOL = 0.15;
export class Fog {
  sight = 14;
  gone: Promise<void>;
  private lifted!: () => void;
  private from = 14;
  private to = 14;
  private t = 0;
  private secs = 0;
  private lose: [Pair, Pair] | null = null;
  private away = false;
  constructor(private m: Run) {
    const s = this.sky;
    this.gone = new Promise((f) => (this.lifted = f));
    this.at(this.sight);
    m.each((dt) => this.update(dt), true);
    m.after(() => {
      s.dense = 0;
      s.rate = SLOW;
    });
  }
  private get sky() {
    return this.m.g.sky as unknown as Sky;
  }
  private get hours() {
    return HOURS[this.m.mission.steps[this.m.step].id] ?? [6.7, 6.9];
  }
  at(metres: number) {
    this.secs = 0;
    this.sight = this.from = this.to = metres;
    this.away = false;
    const h = this.hours[0];
    if (Math.abs(this.sky.time - h) > 0.02) this.m.g.sky.set(h);
    this.sky.rate = SLOW;
    this.draw();
  }
  /** `lose` null: nothing happens when the time is over. */
  thin(from: number, to: number, secs: number, lose: [Pair, Pair] | null = SUN) {
    Object.assign(this, { from, to, t: 0, sight: from, lose, secs: secs * (1 + MERCY * this.m.tries) });
    this.drive();
  }
  lift(secs: number) {
    Object.assign(this, { from: this.sight, to: CLEAR, t: 0, secs, lose: null, away: true });
    this.m.g.sky.setWeather('clear', secs);
    this.drive();
  }
  /** s until it is as thin as it gets here */ get left() {
    return Math.max(0, this.secs - this.t);
  }
  /** He is seen from so many metres. */
  eyes(crouched: boolean, hidden = false) {
    return this.sight * (hidden ? WOOL : crouched ? LOW : UPRIGHT);
  }
  private drive() {
    this.sky.rate = Math.max(0, ((this.hours[1] - this.sky.time) * 60) / this.secs);
  }
  private update(dt: number) {
    if (this.secs) {
      const k = Math.min(1, (this.t += dt) / this.secs);
      /* a curtain: slowly at first, then all of it */ this.sight = this.away
        ? this.from * (this.to / this.from) ** (k * k)
        : this.from + (this.to - this.from) * k;
      if (k >= 1) {
        const l = this.lose;
        this.secs = 0;
        this.sky.rate = SLOW;
        if (this.away) this.lifted();
        else if (l) this.m.fail(...l);
      }
    }
    this.draw();
  }
  private draw() {
    const own = 420 * this.sky.air.now.fog ** 2;
    this.sky.dense = this.sight >= CLEAR ? 0 : Math.max(0, 50000 / (this.sight + BEHIND) - own);
  }
}
