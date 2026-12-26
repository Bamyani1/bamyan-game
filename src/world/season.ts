import type { SeasonName } from '../core/types';
/** The year in Bamyan as numbers. Phase: 0 mid March, 1 mid June, 2 mid September, 3 mid December, 4 March again.
 *  Fitted to the climate table 1991-2020 (weatherandclimate.com): days stay below zero in January and February, snow falls December to March, July and August are dry. */
export interface Look {
  /** leaves yellow */ turn: number;
  /** leaves fallen */ bare: number;
  /** young light green */ fresh: number;
  /** fruit trees in flower */ blossom: number;
  /** crops standing green */ crop: number;
  /** height of the sun over the equator, radians */ dec: number;
  /** snow that stays on the valley floor in fair weather */ snow: number;
  /** metres above the valley from which snow lies all the time */ line: number;
  /** how cold, 0..1 */ cold: number;
}
const F = ['turn', 'bare', 'fresh', 'blossom', 'crop', 'dec', 'snow', 'line', 'cold'] as const;
const K: [phase: number, ...v: number[]][] = [
  //      turn  bare  fresh blos  crop  dec     snow  line  cold
  [0.0, 0.0, 1.0, 0.0, 0.0, 0.12, 0.0, 0.24, 420, 0.6],
  [0.3, 0.0, 0.7, 1.0, 0.5, 0.35, 0.12, 0.06, 620, 0.35],
  [0.5, 0.0, 0.42, 1.0, 1.0, 0.4, 0.2, 0.0, 800, 0.2],
  [0.75, 0.0, 0.04, 0.7, 0.0, 0.75, 0.31, 0.0, 1150, 0.05],
  [1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.405, 0.0, 5000, 0.0],
  [1.5, 0.0, 0.0, 0.0, 0.0, 1.0, 0.3745, 0.0, 9000, 0.0],
  [1.85, 0.0, 0.0, 0.0, 0.0, 1.0, 0.16, 0.0, 9000, 0.0],
  [2.2, 0.55, 0.05, 0.0, 0.0, 0.45, -0.08, 0.0, 2000, 0.15],
  [2.4, 1.0, 0.12, 0.0, 0.0, 0.2, -0.2, 0.0, 1500, 0.25],
  [2.75, 1.0, 0.8, 0.0, 0.0, 0.05, -0.34, 0.06, 800, 0.55],
  [3.0, 1.0, 1.0, 0.0, 0.0, 0.0, -0.407, 0.34, 330, 0.8],
  [3.5, 1.0, 1.0, 0.0, 0.0, 0.0, -0.33, 0.44, 180, 1.0],
  [4.0, 0.0, 1.0, 0.0, 0.0, 0.12, 0.0, 0.24, 420, 0.6],
];
/** The day each season looks most like itself. */
export const PHASE: Record<SeasonName, number> = { spring: 0.5, summer: 1.5, autumn: 2.4, winter: 3.5 };
export const NAMES: SeasonName[] = ['spring', 'summer', 'autumn', 'winter'];
export const seasonOf = (p: number): SeasonName => NAMES[Math.floor(((p % 4) + 4) % 4)];
export function lookAt(p: number, out: Look): Look {
  p = ((p % 4) + 4) % 4;
  let i = 0;
  while (i < K.length - 2 && K[i + 1][0] <= p) i++;
  const a = K[i],
    b = K[i + 1],
    t = (p - a[0]) / (b[0] - a[0]);
  F.forEach((f, n) => {
    out[f] = a[n + 1] + (b[n + 1] - a[n + 1]) * t;
  });
  return out;
}
const STORE = 'bamyan.season',
  DAYS = 3; /* played days in one season */
/** The calendar of free roam. It stands in summer until the first story is told, then the year goes round. */
export class Calendar {
  phase = PHASE.summer;
  readonly look = lookAt(PHASE.summer, {} as Look);
  /** the year goes on */ run = false;
  private kept = PHASE.summer;
  private wrote = PHASE.summer;
  constructor() {
    try {
      const v = Number(localStorage.getItem(STORE));
      if (v > 0 && v < 4) this.kept = this.wrote = v;
    } catch {
      /* no storage */
    }
  }
  /** hours: how much of a day has passed. want: a season somebody asked for. True when the picture has to be made anew. */
  step(hours: number, want: SeasonName | null) {
    if (this.run && !want) {
      this.kept = (this.kept + hours / 24 / DAYS) % 4;
      if (Math.abs(this.kept - this.wrote) > 0.01) this.write();
    }
    const to = want ? PHASE[want] : this.kept,
      d = Math.abs(to - this.phase);
    if (d === 0) return false;
    this.phase = to;
    lookAt(to, this.look);
    return Math.min(d, 4 - d) > 0.05;
  }
  /** where the year stands when no season is asked for */ get stored() {
    return this.kept;
  }
  private write() {
    this.wrote = this.kept;
    try {
      localStorage.setItem(STORE, String(this.kept));
    } catch {
      /* no storage */
    }
  }
  /** A new game begins in summer. */
  reset() {
    this.kept = PHASE.summer;
    this.write();
  }
}
