import type { ActionMood, Game } from '../core/types';
import type { Knob, Mixer } from './mixer';
import type { Music } from './music';

/** One low string while he hides or is looked for, and in a fight one slow piece far behind the guns. Seconds each takes to come and to go. */
const LOW = { file: 'act_low', in: 0.9, out: 1.2, vol: 1.4 },
  BED = { file: 'act_bed', in: 7, out: 10, fight: 0.8, seen: 1, words: 0.6 };
/** Seconds a level is kept after the reason for it is gone. */
const HOLD = { fight: 6, search: 9 },
  UNLOAD = 25,
  HOT = new Set(['fight', 'seen', 'chase']);
/** Missions of part one of Sangar: no jingles, and no music over a sneaking man. */
export const partOne = (id?: string | null) => /^s\d/.test(id ?? '');
/** The test fight has no music at all. */
const BARE = 's00_post';
interface Voice {
  src: AudioBufferSourceNode;
  gain: GainNode;
  to: number;
  /** may stop then */ off: number;
}

/** The music of hiding and of fights. It listens to the fight by itself; a mission may set the mood with `g.audio.action(mood)`. */
export class Action {
  /** What sounds now, for tests and for the lines of text. */ now: ActionMood | 'seen' | null = null;
  /** 0..1: how near other fighting is; missions set it. */ front: number | null = null;
  /** The mission wants none at all: not even a fight starts it. */ none = false;
  private set: ActionMood | 'auto' | null = 'auto';
  private low: Voice | null = null;
  private far: { v: Voice; k: number; loud: number } | null = null;
  private turn = 0;
  private lowK: Knob;
  private lowIn: GainNode;
  private heat = { fight: -99, search: -99, seen: -99 };
  private told = { mood: 'calm', seen: false };
  private idle = 0;
  private fetching = false;
  private words = false;
  private shock = { k: 0, until: 0 };
  private kept = new Set<string>();
  constructor(
    private g: Game,
    private m: Mixer,
    private music: Music,
    knob: (n: GainNode) => Knob,
  ) {
    this.lowIn = m.ctx.createGain();
    this.lowIn.connect(m.bus.action);
    this.lowK = knob(this.lowIn);
    g.on('combat:mood', (e) => {
      this.told = { mood: e.mood, seen: e.seen };
      this.mark();
    });
    g.on('combat:shot', ({ at, by }) => {
      const d = m.dist(at.x, at.y, at.z);
      if (d < 45) this.dip(by?.id === 'player' ? 0.42 : 0.3 * (1 - d / 60), 0.22);
    });
    g.on('combat:blast', ({ at }) => {
      const d = m.dist(at.x, at.y, at.z);
      if (d < 90) this.dip(0.7 * (1 - d / 120), 1.3);
    });
    for (const e of ['mission:start', 'mission:pass', 'mission:fail'] as const) g.on(e, () => this.auto());
  }
  /** A mission of Sangar runs. */ private get tale() {
    return partOne(this.g.missions?.active);
  }
  private auto() {
    this.set = 'auto';
    this.front = null;
    this.told = { mood: 'calm', seen: false };
    this.heat = { fight: -99, search: -99, seen: -99 };
  }
  /** The one call for missions. */
  mood(k: ActionMood | 'auto' | null, o?: { front?: number }) {
    if (o?.front !== undefined) this.front = o.front;
    this.set = k;
    this.update(0);
  }
  speech(on: boolean) {
    this.words = on;
  }
  private dip(k: number, sec: number) {
    const now = this.m.ctx.currentTime;
    if (now > this.shock.until || k >= this.shock.k) this.shock.k = k;
    this.shock.until = Math.max(this.shock.until, now + sec);
    this.room();
  }
  /** Shots push the low string back for a moment, and so do spoken lines. */
  private room() {
    const now = this.m.ctx.currentTime,
      k = now < this.shock.until ? 1 - this.shock.k : 1,
      tc = k < 1 ? 0.02 : 0.35;
    this.lowK.to(k * (this.words ? 0.55 : 1), tc);
  }
  private mark() {
    const t = this.g.time,
      q = this.told;
    if (q.mood === 'fight') {
      this.heat.fight = this.heat.search = t;
      if (q.seen) this.heat.seen = t;
    } else if (q.mood === 'search') this.heat.search = t;
  }
  /** The test fight begins again. */
  reset() {
    this.auto();
    this.now = null;
    if (this.far) this.stop(this.far.v);
    this.far = null;
    this.hum(false);
  }
  /** What fits now. */
  private judge(): Action['now'] {
    if (this.none || this.g.missions?.active === BARE) return null;
    if (this.set !== 'auto') return this.set;
    const t = this.g.time,
      h = this.heat,
      asked = this.tale ? this.music.want : null,
      base = asked === 'tense' ? 'hide' : asked === 'chase' ? 'chase' : null;
    /* in part one he needs his ears while they look for him */
    const hot = t - h.fight < HOLD.fight ? (t - h.seen < 3 ? 'seen' : 'fight') : !this.tale && t - h.search < HOLD.search ? 'search' : null;
    if (asked === 'chase') return hot === 'fight' || hot === 'seen' ? (this.g.player.vehicle ? 'chase' : hot) : (hot ?? 'chase');
    return hot ?? base;
  }
  private fade(v: Voice, to: number, at: number, tc: number) {
    const p = v.gain.gain,
      now = this.m.ctx.currentTime;
    v.to = to;
    v.off = to ? Infinity : at + tc * 6;
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(now);
    else {
      const x = p.value;
      p.cancelScheduledValues(now);
      p.setValueAtTime(x, now);
    }
    p.setTargetAtTime(to, at, tc);
  }
  private voice(name: string, into: GainNode, at: number, skip = 0): Voice | null {
    const c = this.m.clip(name);
    if (!c) return null;
    const src = this.m.source(c, true),
      gain = this.m.ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain);
    gain.connect(into);
    src.start(at, c.from + skip);
    return { src, gain, to: 0, off: Infinity };
  }
  private stop(v: Voice) {
    v.src.stop();
    v.gain.disconnect();
  }
  private hum(on: boolean) {
    const at = this.m.ctx.currentTime + 0.05;
    if (on && (!this.low || !this.low.to)) {
      this.low ??= this.voice(LOW.file, this.lowIn, at);
      if (this.low) this.fade(this.low, LOW.vol, at, LOW.in);
    } else if (!on && this.low?.to) this.fade(this.low, 0, at, LOW.out);
    if (this.low && at > this.low.off) {
      this.stop(this.low);
      this.low = null;
    }
  }
  /** The slow piece comes and goes over seconds, every time from another of its quiet places. Shots do not move it. */
  private behind(dt: number, k: number) {
    const m = this.m,
      now = m.ctx.currentTime;
    if (k && !this.far) {
      const ins = m.meta(BED.file)?.ins ?? [0],
        v = this.voice(BED.file, m.bus.action, now, ins[this.turn++ % ins.length]);
      if (v) this.far = { v, k: 0, loud: k };
    }
    const f = this.far;
    if (!f) return;
    f.k = Math.min(1, Math.max(0, f.k + (k ? dt / BED.in : -dt / BED.out)));
    if (k) f.loud += (k * (this.words ? BED.words : 1) - f.loud) * Math.min(1, dt / 1.5);
    f.v.gain.gain.setTargetAtTime(f.k * f.k * f.loud, now, 0.12);
    if (k || f.k) return;
    this.stop(f.v);
    this.far = null;
  }
  private async need(name: string) {
    this.kept.add(name);
    await this.m.load(name);
  }
  /** Fetched while it is calm, so that a fight never waits for its music. */
  private async fetch() {
    if (this.fetching) return;
    this.fetching = true;
    for (const q of [BED, LOW]) {
      if (this.idle > UNLOAD) break;
      await this.need(q.file);
    }
    this.fetching = false;
  }
  /** Ten times a second. */
  update(dt: number) {
    const m = this.m;
    if (!m.ready || m.ctx.state !== 'running') return;
    this.mark();
    this.room();
    this.now = this.judge();
    if (this.now) void this.fetch();
    const hot = HOT.has(this.now ?? '');
    this.hum(!!this.now && !hot);
    this.behind(dt, hot ? (this.now === 'fight' ? BED.fight : BED.seen) : 0);
    this.music.hush(!!this.now || !!this.far || this.none || (this.set === null && this.tale));
    if (this.tale && this.g.missions.active !== BARE && !this.kept.size) void this.fetch();
    this.idle = this.now || this.tale ? 0 : this.idle + dt;
    if (this.idle > UNLOAD && this.kept.size && !this.low && !this.far && !this.fetching) {
      for (const n of this.kept) m.drop(n);
      this.kept.clear();
    }
  }
}
