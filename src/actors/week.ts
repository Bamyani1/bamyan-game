import type { Game } from '../core/types';
/** The week in free roam. It begins on Saturday; Thursday afternoon everybody shops for the day off, and on Friday most of the bazaar stays shut. */
const STORE = 'bamyan.week',
  NAMES = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
/** Everything that is assumed about the week, in one place; docs/ARCHITECTURE.md says what is known and what is not. Days: 0 is Saturday.
 * full: how full the street is, up to an hour of the day. late, early: hours a shop opens or shuts later or earlier. shut: share of the shops that stay shut. school: is there school. */
interface Day {
  full: [until: number, k: number][];
  late: number;
  early: number;
  shut: number;
  school: boolean;
}
const USUAL: Day = { full: [[24, 1]], late: 0, early: 0, shut: 0, school: true };
const DAYS: Record<number, Day> = {
  5: {
    ...USUAL,
    full: [
      [13, 1.05],
      [24, 1.25],
    ],
    early: -0.5,
  },
  6: {
    full: [
      [11.5, 0.6],
      [14, 0.45],
      [24, 0.8],
    ],
    late: 1.4,
    early: 0.6,
    shut: 0.6,
    school: false,
  },
};
/** Trades people need every day: on a day when others stay shut they only open half an hour later. */
const DAILY = /bakery|tea|hotel|kebab|pharmacy|greens|butcher|bolani|juice/;
/** Rules from outside that change everyday life, such as an occupation (game/town). The hours are those of today, after the day of the week. */
export interface Order {
  hours(today: [number, number], trade: string, s: number): [number, number];
  /** share of the usual crowd; 0: nobody at all */ crowd(h: number): number;
  school: boolean;
  /** children in the street */ kids: boolean;
  /** families on their rugs */ parks: boolean;
}
export class Week {
  /** null: life as always */ order: Order | null = null;
  /** 0 is Saturday */ day = 0;
  /** for tests: the day that does not change */ hold: number | null = null;
  private last = -1;
  constructor(private g: Game) {
    try {
      const v = Number(localStorage.getItem(STORE));
      if (v > 0 && v < 7) this.day = Math.floor(v);
    } catch {
      /* no storage */
    }
  }
  get name() {
    return NAMES[this.day];
  }
  get friday() {
    return this.day === 6;
  }
  get thursday() {
    return this.day === 5;
  }
  /** The clock has moved on. True when another day has begun. */
  step(h: number) {
    const next = this.hold !== null ? this.hold : this.last >= 0 && h < this.last - 6 ? (this.day + 1) % 7 : this.day;
    this.last = h;
    if (next === this.day) return false;
    this.day = next;
    try {
      localStorage.setItem(STORE, String(next));
    } catch {
      /* no storage */
    }
    return true;
  }
  /** The hours of a shop or a stall on this day. s: its own number, 0..1. A shop that stays shut opens at 25 o'clock. */
  hours(usual: [number, number], trade: string, s: number): [number, number] {
    const h = this.open(usual, trade, s);
    return this.order && h[0] < 24 ? this.order.hours(h, trade, s) : h;
  }
  private open([a, b]: [number, number], trade: string, s: number): [number, number] {
    const d = this.plan;
    if (d.shut && DAILY.test(trade)) return [a + 0.5, b];
    return d.shut && (s * 59) % 1 < d.shut ? [25, 25] : [a + d.late, b - d.early];
  }
  private get plan() {
    return DAYS[this.day] ?? USUAL;
  }
  /** How full the street is compared with other days. */
  crowd(h: number) {
    return (this.plan.full.find(([until]) => h < until)?.[1] ?? 1) * (this.order?.crowd(h) ?? 1);
  }
  /** School days: not on Friday, and not in the long winter break of the cold provinces, from December to March. */
  get school() {
    const p = this.g.sky.cal.phase;
    return this.plan.school && p < 2.87 && this.order?.school !== false;
  }
  /** Fruit trees are bare and the potatoes come out of the ground: mid September to the first hard frost. */
  get digging() {
    const p = this.g.sky.cal.phase;
    return p > 2 && p < 2.7;
  }
}
