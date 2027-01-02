import { Steps, type Part, type Store } from './steps';

const TAU = Math.PI * 2,
  /** how many numbers a moment is known by, and how many of them say how he stands */ D = 27,
  NOW = 15;
const wrap = (a: number) => a - TAU * Math.floor((a + Math.PI) / TAU);
/** Which round of steps goes with which speed: up to so many m/s. */
const GAITS: [clip: string, top: number][] = [
  ['m_walk_neutral', 1.75],
  ['m_walk_fast_02', 2.35],
  ['m_run_neutral', 4.7],
  ['m_run_fast_01', 99],
];
const IDLE = 'm_idle_neutral_03',
  /** faster than this he starts and stops in a run */ RUNS = 2.35,
  /** further than this from where he looks he goes sideways or backwards, radians */ ASIDE = 0.5;
/** The recorded turn that comes nearest to so many degrees. */
const near = (a: number, all: number[]) => all.reduce((x, y) => (Math.abs(y - a) < Math.abs(x - a) ? y : x));

/** One person who stands, walks and runs with a small set of finished clips, one for each thing he does: a start leads into a round of steps, a stop out of it, and the feet are matched where one goes over into the other. Sideways and backwards, crouched, on the floor and with a rifle the next moment is looked for, as in Steps. */
export class Sets extends Steps {
  private clips: Map<string, Part>;
  private gait = 0;
  /** without the clips every step is looked for */ private whole: boolean;
  constructor(s: Store) {
    super(s);
    this.clips = new Map(s.parts.map((p) => [p.name, p]));
    this.whole = this.clips.has(IDLE) && GAITS.every(([n]) => this.clips.has(n));
  }
  override renew() {
    this.clips = new Map(this.s.parts.map((p) => [p.name, p]));
    this.whole = this.clips.has(IDLE) && GAITS.every(([n]) => this.clips.has(n));
    this.on = null;
    super.renew();
  }
  private on: Part | null = null;
  private get part() {
    const i = this.at;
    if (!this.on || i < this.on.from || i >= this.on.to) this.on = this.s.parts.find((p) => i >= p.from && i < p.to)!;
    return this.on;
  }
  /** He goes straight on in a round of steps: such a clip knows nothing of the bend he runs. */ get straight() {
    return !!this.part.round;
  }
  private start(clip: string, late: number, mirrored = false) {
    this.leap(this.clips.get(clip)!.from + late, mirrored);
  }
  /** Goes on with the moment of a clip whose feet fit best to how he stands now: looked for from its moment `a` to `b`. */
  private join(clip: string, a = 0, b = 1e9) {
    const { f, n } = this.s,
      p = this.clips.get(clip)!,
      i = Math.min(n - 1, Math.round(this.at)) * D,
      q = new Float32Array(D);
    for (let d = 0; d < NOW; d++) q[d] = f[i + d];
    const m = q.slice();
    this.flip(m, NOW);
    let best = 1e9,
      at = p.from + a,
      mir = false;
    for (let j = p.from + a; j < Math.min(p.to - (p.round ?? 4), p.from + b); j++)
      for (const other of [false, true]) {
        const w = other ? m : q;
        let c = 0;
        for (let d = 0; d < NOW; d++) {
          const e = f[j * D + d] - w[d];
          c += e * e * this.k[d];
        }
        if (c < best) {
          best = c;
          at = j;
          mir = other;
        }
      }
    this.leap(at, mir !== this.mirror);
    this.cost = best;
  }
  private sidestep() {
    const all = this.allow;
    this.allow = this.s.only('strafe');
    super.find();
    this.allow = all;
  }
  protected find() {
    if (!this.whole || this.bears || !this.upright) return super.find();
    const A = this.ahead,
      p = this.part,
      n = p.name,
      left = p.to - 1 - Math.round(this.at),
      vx = (A[6] - A[3]) * 3,
      vz = (A[7] - A[4]) * 3,
      want = Math.hypot(vx, vz),
      /* how far he has to turn */ dy = wrap(A[8] - this.yaw),
      deg = (Math.abs(dy) * 180) / Math.PI,
      side = dy > 0 ? 'left' : 'right',
      stops = n.endsWith('_stop'),
      /* men who set off together would march: all but the hero begin at a moment of their own, with either foot */ other = this.quick !== 1,
      gait = GAITS.findIndex(([, top]) => want < top);
    if (this.fresh) {
      const c = other && want > 0.3 ? this.clips.get(GAITS[gait][0])! : null;
      return c ? this.start(c.name, Math.floor(Math.random() * c.round!), Math.random() < 0.5) : this.start(IDLE, 20);
    }
    if (want < 0.3) {
      /* the game turns quicker than the clip: once he looks where he should, his feet need not go on turning */ if (left > 3 && (stops || (p.tag === 'turn' && Math.abs(dy) > 0.2))) return;
      if (this.now > 0.6 && !stops) return this.join(this.now > 2.4 ? 'm_run_stop' : 'm_walk_stop', 0, 14);
      if (Math.abs(dy) > 0.6) return this.start(`m_turn_${side}_${near(deg, [60, 90, 120, 180])}`, 4);
      if (n !== IDLE) return this.join(IDLE, 10, 600);
      if (left < 8) this.leap(p.from + 10, this.mirror);
      return;
    }
    if (Math.abs(wrap(Math.atan2(vx, vz) - A[8])) > ASIDE) return this.sidestep();
    if (this.now < 0.7 && (p.tag === 'stand' || p.tag === 'turn' || p.tag === 'strafe' || stops)) {
      if (Math.abs(dy) > 0.8 && want < RUNS) return this.start(`m_turn_${side}_${near(deg, [60, 120, 180])}_to_walk`, 6);
      const set = want > RUNS ? 'm_run_start' : 'm_walk_start';
      return other ? this.start(set, 4 + Math.floor(Math.random() * 8), Math.random() < 0.5) : this.join(set, 4, 12);
    }
    if (left > 3 && (n.endsWith('_start') || (n.endsWith('_to_walk') && (this.now < 1 || Math.abs(dy) > 0.3)))) return;
    let g = gait;
    /* near the border between two he stays in the one he is in */ if (Math.abs(g - this.gait) === 1 && Math.abs(want - GAITS[Math.min(g, this.gait)][1]) < 0.12)
      g = this.gait;
    this.gait = g;
    if (n !== GAITS[g][0]) return this.join(GAITS[g][0]);
    const r = p.round!;
    if (left < r * 1.5) this.at -= r * Math.floor((this.at - p.from) / r);
  }
}
