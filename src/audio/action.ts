import type { ActionMood, Game } from '../core/types';
import type { Knob, Mixer } from './mixer';
import type { Music } from './music';

/** The layers and how loud each plays. All have the same key and the same seven beats, so any of them may come or go on a bar line. */
type Layer = 'low' | 'pulse' | 'drum' | 'big' | 'riff' | 'high';
const LAYERS: Layer[] = ['low', 'pulse', 'drum', 'big', 'riff', 'high'];
type Mix = Partial<Record<Layer, number>>;
const MIX: Record<'hide' | 'search' | 'fight' | 'seen' | 'chase', Mix> = {
  hide: { low: 1.4 },
  search: { low: 1.4, pulse: 1.7, drum: 0.6 },
  fight: { low: 0.4, pulse: 0.7, drum: 0.9, big: 0.85, riff: 0.9 },
  seen: { pulse: 0.7, drum: 1, big: 1, riff: 1, high: 0.55 },
  chase: { pulse: 0.8, drum: 1, big: 0.95, riff: 0.65, high: 1 },
};
/** Part one of Sangar has no layers in a fight: one slow piece far behind the guns. Seconds it takes to come and to go, and how loud it is. */
const BED = { file: 'act_bed', in: 7, out: 10, fight: 0.8, seen: 1, words: 0.6 };
/** Seconds a level is kept after the reason for it is gone. */
const HOLD = { fight: 6, search: 9 },
  UNLOAD = 25,
  RANK: Record<string, number> = { hide: 1, search: 2, fight: 3, seen: 4, chase: 5 };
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

/** Sangar's score: layers that rise and fall with the fight. It listens to the fight by itself; a mission may set the mood with `g.audio.action(mood)`. */
export class Action {
  /** What sounds now, for tests and for the lines of text. */ now: keyof typeof MIX | 'sad' | 'won' | 'lost' | null = null;
  /** 0..1: how near other fighting is; missions set it. */ front: number | null = null;
  /** The mission wants none at all: not even a fight starts it. */ none = false;
  private set: ActionMood | 'auto' | null = 'auto';
  private on = new Map<Layer, Voice>();
  private piece: Voice | null = null;
  private far: { v: Voice; k: number; loud: number } | null = null;
  private turn = 0;
  private t0 = 0;
  private bar = 1.28;
  private lead: Knob;
  private bed: Knob;
  private leadIn: GainNode;
  private bedIn: GainNode;
  private heat = { fight: -99, search: -99, seen: -99 };
  private told = { mood: 'calm', seen: false };
  private ending = 0;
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
    const bus = (to: AudioNode) => {
      const n = m.ctx.createGain();
      n.connect(to);
      return n;
    };
    this.leadIn = bus(m.bus.action);
    this.bedIn = bus(m.bus.action);
    this.lead = knob(this.leadIn);
    this.bed = knob(this.bedIn);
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
    if (k === 'won' || k === 'lost') {
      this.set = 'auto';
      this.finish(k);
      return;
    }
    this.ending = 0;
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
  /** Shots push everything back for a moment, spoken lines only what has a tune. */
  private room() {
    const now = this.m.ctx.currentTime,
      k = now < this.shock.until ? 1 - this.shock.k : 1,
      tc = k < 1 ? 0.02 : 0.35;
    this.lead.to(k * (this.words ? 0.35 : 1), tc);
    this.bed.to(k * (this.words ? 0.55 : 1), tc);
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
    this.ending = 0;
    this.now = null;
    if (this.piece) this.swap(null, this.m.ctx.currentTime);
    if (this.far) this.stop(this.far.v);
    this.far = null;
    this.blend({}, true);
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
  /** The next bar line, at least 70 ms away. */
  private line() {
    const now = this.m.ctx.currentTime;
    return this.t0 ? this.t0 + Math.ceil((now + 0.07 - this.t0) / this.bar) * this.bar : now + 0.05;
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
  private voice(name: string, into: GainNode, at: number, loop: boolean, skip?: number): Voice | null {
    const c = this.m.clip(name);
    if (!c) return null;
    const src = this.m.source(c, loop),
      gain = this.m.ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain);
    gain.connect(into);
    src.start(at, c.from + (skip ?? (loop && this.t0 ? (((at - this.t0) % c.len) + c.len) % c.len : 0)));
    return { src, gain, to: 0, off: Infinity };
  }
  private stop(v: Voice) {
    v.src.stop();
    v.gain.disconnect();
  }
  /** Brings the layers to this mix on the next bar line. What has not arrived yet joins on a later one. */
  private blend(mix: Mix, quick: boolean, cut = false) {
    const at = this.line();
    if (!this.t0) {
      if (!LAYERS.some((l) => mix[l] && this.m.clip('act_' + l))) return;
      this.t0 = at;
      this.bar = this.m.meta('act_low')?.bar ?? 1.28;
    }
    for (const l of LAYERS) {
      const to = mix[l] ?? 0;
      let v = this.on.get(l);
      if (v ? Math.abs(v.to - to) < 0.01 : !to) continue;
      if (!v) {
        const n = this.voice('act_' + l, l === 'riff' || l === 'high' ? this.leadIn : this.bedIn, at, true);
        if (!n) continue;
        this.on.set(l, (v = n));
      }
      const up = to > v.to;
      this.fade(v, to, at, up ? (l === 'low' ? 0.9 : quick ? 0.03 : 0.25) : cut ? 0.03 : l === 'low' ? 1.2 : 0.45);
    }
  }
  /** The slow piece comes and goes over seconds, every time from another of its quiet places. Neither shots nor bar lines move it. */
  private behind(dt: number, k: number) {
    const m = this.m,
      now = m.ctx.currentTime;
    if (k && !this.far) {
      const ins = m.meta(BED.file)?.ins ?? [0],
        v = this.voice(BED.file, m.bus.action, now, true, ins[this.turn++ % ins.length]);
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
  /** A fight is over: one last stroke on the bar line, left to ring. */
  private strike() {
    const at = this.line(),
      v = this.voice('act_end', this.bedIn, at, false);
    if (!v) return false;
    v.gain.gain.setValueAtTime(1, at);
    v.src.onended = () => v.gain.disconnect();
    return true;
  }
  private finish(k: 'won' | 'lost') {
    const name = 'act_' + k;
    this.now = k;
    this.ending = 1;
    void this.need(name).then(() => {
      if (this.now !== k) return;
      const at = k === 'lost' ? this.m.ctx.currentTime + 0.03 : this.line(),
        v = this.voice(name, this.bedIn, at, false);
      this.blend({}, false);
      this.swap(null, at);
      if (!v) {
        this.ending = 0;
        return;
      }
      v.gain.gain.setValueAtTime(1, at);
      this.piece = v;
      this.ending = at + (k === 'lost' ? 5.5 : (this.m.clip(name)?.buf.duration ?? 8));
    });
  }
  private swap(v: Voice | null, at: number) {
    const o = this.piece;
    if (o) {
      this.fade(o, 0, at, 0.7);
      setTimeout(() => this.stop(o), 6000);
    }
    this.piece = v;
  }
  private async need(name: string) {
    this.kept.add(name);
    await this.m.load(name);
  }
  /** The quiet layer first, the others while there is time, so that a fight never waits for its music. */
  private async fetch() {
    if (this.fetching) return;
    this.fetching = true;
    for (const l of this.tale ? ['bed', 'low'] : ['low', 'pulse', 'drum', 'big', 'riff', 'high', 'end']) {
      if (this.idle > UNLOAD) break;
      await this.need('act_' + l);
    }
    this.fetching = false;
  }
  /** Ten times a second. */
  update(dt: number) {
    const m = this.m,
      t = m.ctx.currentTime;
    if (!m.ready || m.ctx.state !== 'running') return;
    this.mark();
    this.room();
    if (this.ending > 1 && t > this.ending) {
      this.swap(null, t);
      this.ending = 0;
      this.now = null;
      if (!this.on.size) this.t0 = 0;
    }
    if (!this.ending) {
      const k = this.judge();
      if (k === 'sad') {
        if (this.now !== 'sad' || !this.piece) {
          this.now = 'sad';
          if (!m.clip('act_sad')) void this.need('act_sad');
          else {
            const at = this.line();
            this.blend({}, false);
            const t0 = this.t0;
            this.t0 = 0;
            const v = this.voice('act_sad', this.bedIn, at, true);
            this.t0 = t0;
            if (v) {
              this.swap(v, at);
              this.fade(v, 1, at, 0.4);
            }
          }
        }
      } else {
        if (this.piece) this.swap(null, this.line());
        const was = RANK[this.now ?? ''] ?? 0,
          quick = !!k && (RANK[k] ?? 0) > was,
          hot = !!k && RANK[k] > 2,
          over = was > 2 && !hot && !this.tale && this.strike();
        this.now = k;
        if (k) void this.fetch();
        this.blend(k && k in MIX && !(hot && this.tale) ? MIX[k as keyof typeof MIX] : {}, quick, over);
      }
    }
    const hot = this.tale && RANK[this.now ?? ''] > 2;
    this.behind(dt, hot ? (this.now === 'fight' ? BED.fight : BED.seen) : 0);
    for (const [l, v] of this.on)
      if (t > v.off) {
        this.stop(v);
        this.on.delete(l);
      }
    if (!this.on.size && !this.piece && !this.now) this.t0 = 0;
    this.music.hush(!!this.now || this.none || (this.set === null && this.tale));
    if (this.tale && this.g.missions.active !== BARE && !this.kept.size) void this.fetch();
    this.idle = this.now || this.tale ? 0 : this.idle + dt;
    if (this.idle > UNLOAD && this.kept.size && !this.on.size && !this.far && !this.piece && !this.fetching) {
      for (const n of this.kept) m.drop(n);
      this.kept.clear();
    }
  }
}
