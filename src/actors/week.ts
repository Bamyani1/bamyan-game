import type { Game } from '../core/types';
/** The week in free roam. It begins on Saturday; Thursday afternoon everybody shops for the day off, and on Friday most of the bazaar stays shut. */
const STORE = 'bamyan.week', NAMES = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
/** Trades people need every day. */
const DAILY = /bakery|tea|hotel|kebab|pharmacy|greens|butcher|bolani|juice/;
export class Week {
  /** 0 is Saturday */ day = 0; /** for tests: the day that does not change */ hold: number | null = null; private last = -1;
  constructor(private g: Game) { try { const v = Number(localStorage.getItem(STORE)); if (v > 0 && v < 7) this.day = Math.floor(v); } catch { /* no storage */ } }
  get name() { return NAMES[this.day]; } get friday() { return this.day === 6; } get thursday() { return this.day === 5; }
  /** The clock has moved on. True when another day has begun. */
  step(h: number) { const next = this.hold !== null ? this.hold : this.last >= 0 && h < this.last - 6 ? (this.day + 1) % 7 : this.day; this.last = h; if (next === this.day) return false; this.day = next; try { localStorage.setItem(STORE, String(next)); } catch { /* no storage */ } return true; }
  /** The hours of a shop or a stall on this day. s: its own number, 0..1. A shop that stays shut opens at 25 o'clock. */
  hours([a, b]: [number, number], trade: string, s: number): [number, number] { if (this.thursday) return [a, b + 0.5]; if (!this.friday) return [a, b]; return DAILY.test(trade) ? [a + 0.5, b] : (s * 59) % 1 < 0.6 ? [25, 25] : [a + 1.4, b - 0.6]; }
  /** How full the street is compared with other days. */
  crowd(h: number) { return this.thursday ? (h > 13 ? 1.25 : 1.05) : this.friday ? (h < 11.5 ? 0.6 : h < 14 ? 0.45 : 0.8) : 1; }
  /** School days: not on Friday, and not in the long winter break of the cold provinces, from December to March. */
  get school() { const p = this.g.sky.cal.phase; return !this.friday && p < 2.87; }
  /** Fruit trees are bare and the potatoes come out of the ground: mid September to the first hard frost. */
  get digging() { const p = this.g.sky.cal.phase; return p > 2 && p < 2.7; }
}
