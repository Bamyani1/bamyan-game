/** The wind's clock, without the game: about 12 s strong, 5 s still, for everybody at once. gust.ts shows and sounds it, the Teacher reads it, `node tools/qa/teacher.mjs` runs it alone. Nothing is imported here. */
export type Blow = 'rise' | 'strong' | 'fall' | 'still';
/** Seconds: how long it blows and rests (each from..to), and how long it takes to come and to die down. */
export interface Beat {
  strong: [number, number];
  still: [number, number];
  rise: number;
  fall: number;
}
export const BEAT: Beat = { strong: [10.5, 13.5], still: [4.6, 5.6], rise: 1.3, fall: 1.7 };
/** Below this strength the wind rests: cloth hangs, dust lies, and a shot can be true. */
export const REST = 0.12;
const smooth = (x: number) => x * x * (3 - 2 * x);
export class Clock {
  phase: Blow = 'strong';
  /** 0 still .. 1 full */ s = 1;
  /** seconds this phase has left */ left = 0;
  /** seconds since it began */ since = 0;
  /** counts the still spans, the first is 1 */ rests = 0;
  beat: Beat;
  private seed: number;
  private from = 1;
  private t = 0;
  constructor(beat: Beat = BEAT, seed = 7, first = 6) {
    this.beat = beat;
    this.seed = seed >>> 0 || 1;
    this.left = first;
  }
  private rnd() {
    let a = (this.seed += 0x6d2b79f5);
    a = Math.imul(a ^ (a >>> 15), a | 1);
    a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  }
  private span([a, b]: [number, number]) {
    return a + (b - a) * this.rnd();
  }
  /** It rests now: what the Teacher waits for. */ get resting() {
    return this.s < REST;
  }
  /** 0..1: it is heard coming before the cloth moves, in the last second of a rest. */ get coming() {
    return this.phase === 'still' ? Math.max(0, 1 - this.left / 0.9) : this.phase === 'rise' ? 1 : 0;
  }
  /** Seconds until it rests, 0 while it does; for people who know their street and for the robot. */ get blows() {
    return this.phase === 'strong'
      ? this.left + this.beat.fall * 0.8
      : this.phase === 'rise'
        ? this.left + this.beat.strong[0]
        : this.phase === 'fall'
          ? Math.max(0, this.left - this.beat.fall * 0.25)
          : 0;
  }
  /** Jumps into a phase, for a scene that needs the wind at its word. */
  set(phase: Blow, secs?: number) {
    this.phase = phase;
    this.since = 0;
    this.from = this.s;
    this.left =
      secs ??
      (phase === 'strong' ? this.span(this.beat.strong) : phase === 'still' ? this.span(this.beat.still) : phase === 'rise' ? this.beat.rise : this.beat.fall);
    if (phase === 'still') this.rests++;
  }
  step(dt: number) {
    this.t += dt;
    this.since += dt;
    this.left -= dt;
    if (this.left <= 0) this.set(this.phase === 'strong' ? 'fall' : this.phase === 'fall' ? 'still' : this.phase === 'still' ? 'rise' : 'strong');
    const t = this.t,
      live = 0.5 + 0.3 * Math.sin(t * 1.9) + 0.2 * Math.sin(t * 4.3 + 1);
    if (this.phase === 'strong') this.s += (0.86 + 0.14 * live - this.s) * Math.min(1, dt * 4);
    else if (this.phase === 'still') this.s += (0.02 * live - this.s) * Math.min(1, dt * 6);
    else {
      const k = smooth(Math.min(1, this.since / (this.phase === 'rise' ? this.beat.rise : this.beat.fall)));
      this.s = this.phase === 'rise' ? this.from + (0.92 - this.from) * k : this.from * (1 - k);
    }
  }
}
