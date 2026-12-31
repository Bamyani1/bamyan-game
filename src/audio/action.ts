import type { ActionMood, Game } from '../core/types';
import type { Knob, Mixer } from './mixer';
import type { Music } from './music';

/** What the music knows, from sneaking to running away. */
type Level = 'calm' | 'near' | 'seen' | 'fight' | 'escape';
type Layer = 'calm' | 'near' | 'hot' | 'drums' | 'iron';
/** Loops on one beat, all begun as if at the same moment: any of them may come in or go at any time. Slow Iron is the heart of a fight. */
const MIX: Record<Level, Partial<Record<Layer, number>>> = {
  calm: { calm: 0.85 },
  near: { near: 1 },
  seen: { near: 0.6, hot: 0.85, iron: 0.5 },
  fight: { hot: 0.85, drums: 0.95, iron: 1.15 },
  escape: { hot: 1.2, drums: 1.35, iron: 0.6 },
};
const LAYERS: Layer[] = ['calm', 'near', 'iron', 'hot', 'drums'],
  RANK: Record<Level, number> = { calm: 1, near: 2, seen: 3, fight: 4, escape: 5 },
  /** seconds a level takes to come up; going down takes DOWN */ UP: Record<Level, number> = { calm: 5, near: 3, seen: 1.2, fight: 0.3, escape: 0.3 },
  DOWN = 5;
/** Seconds a level stays after the reason for it is gone. */
const HOLD: Record<Level, number> = { calm: 0, near: 6, seen: 5, fight: 6, escape: 2 },
  /** the flute plays this long, then the piece is hardly there for a while, so that nobody tires of it */ SONG = 51,
  REST = 34,
  /** metres to the nearest enemy, and how sure he is */ NEAR = 20,
  WARY = 0.55,
  RELIEF = 12,
  UNLOAD = 25,
  /** metres to a soldier in the streets they hold */ BOOTS = 16;
/** Missions of part one of Sangar: no jingles. */
export const partOne = (id?: string | null) => /^s\d/.test(id ?? '');
/** The test fight has no music at all. */
const BARE = 's00_post';
interface Voice {
  src: AudioBufferSourceNode;
  gain: GainNode;
  to: number;
  /** may stop then */ off: number;
}

/** The music of Sangar's nights and of every fight. A mission asks for it once with `g.audio.music('tense')`, for a chase with 'chase'; from then on it follows by itself how near the enemies are and how much they know.
 * null: silence, and only a fight is heard; 'quiet': nothing at all. Eyes the fight does not know, a lamp or headlights, tell it with `g.audio.danger(0..1)`. */
export class Action {
  /** What sounds now, for tests and for the lines of text. */ now: Level | 'relief' | null = null;
  /** 0..1: how near other fighting is; missions set it. */ front: number | null = null;
  /** The mission wants none at all: not even a fight starts it. */ none = false;
  private set: ActionMood | 'auto' | null = 'auto';
  private on = new Map<Layer, Voice>();
  /** the beat all layers share */ private t0 = 0;
  private since = 0;
  private lower = 0;
  private ease = 0;
  private hot = 0;
  private struck = -99;
  private near = 99;
  private wary = 0;
  private eyes = { k: 0, t: -99 };
  private room: Knob;
  private into: GainNode;
  private heat = { fight: -99, search: -99 };
  private told = 'calm';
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
    this.into = m.ctx.createGain();
    this.into.connect(m.bus.action);
    this.room = knob(this.into);
    g.on('combat:mood', (e) => {
      this.told = e.mood;
      this.mark();
    });
    g.on('combat:near', (e) => {
      this.near = e.near;
      this.wary = e.wary;
    });
    g.on('combat:shot', ({ at, by }) => {
      const d = m.dist(at.x, at.y, at.z);
      if (d < 45) this.dip(by?.id === 'player' ? 0.25 : 0.15 * (1 - d / 60), 0.22);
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
    this.told = 'calm';
    this.near = 99;
    this.wary = this.hot = this.ease = 0;
    this.eyes.t = -99;
    this.heat = { fight: -99, search: -99 };
  }
  /** The one call for missions that want a level of their own. */
  mood(k: ActionMood | 'auto' | null, o?: { front?: number }) {
    if (o?.front !== undefined) this.front = o.front;
    this.set = k;
    this.update(0);
  }
  /** 0..1: how nearly somebody has found him; 1: he is found. */
  danger(k: number) {
    this.eyes.k = k;
    this.eyes.t = this.g.time;
  }
  speech(on: boolean) {
    this.words = on;
  }
  private dip(k: number, sec: number) {
    const now = this.m.ctx.currentTime;
    if (now > this.shock.until || k >= this.shock.k) this.shock.k = k;
    this.shock.until = Math.max(this.shock.until, now + sec);
    this.back();
  }
  /** Shots push it back for a moment; under spoken lines the mixer takes it back further. */
  private back() {
    const now = this.m.ctx.currentTime,
      k = now < this.shock.until ? 1 - this.shock.k : 1;
    this.room.to(k * (this.words ? 0.8 : 1), k < 1 ? 0.02 : 0.35);
  }
  private mark() {
    const t = this.g.time;
    if (this.told === 'fight') this.heat.fight = this.heat.search = t;
    else if (this.told === 'search') this.heat.search = t;
  }
  /** The test fight begins again. */
  reset() {
    this.auto();
    this.now = null;
    for (const v of this.on.values()) this.stop(v);
    this.on.clear();
  }
  /** Shots fall: other fighting may be heard too. */
  get guns() {
    return this.tale || this.told !== 'calm' || this.g.time - this.heat.fight < HOLD.fight;
  }
  /** Free play: the police after him, or the soldiers in a town that is not free. */
  private roam(search: boolean): Level | null {
    const g = this.g,
      /* a test page without soldiers has only a stand-in here */ town = typeof g.town?.state === 'string' ? g.town : null,
      heat = g.vehicles?.wanted ?? 0;
    if (heat >= 2 || town?.chased) return 'escape';
    if (heat || search || town?.hunted) return 'seen';
    if (!town?.state || town.state === 'free' || g.world.atLakes) return null;
    return town.guards() < BOOTS ? 'near' : 'calm';
  }
  /** What fits this moment. */
  private judge(): Level | null {
    if (this.none || this.g.missions?.active === BARE) return null;
    const OWN: Record<ActionMood, Level> = { hide: 'calm', search: 'seen', fight: 'fight', chase: 'escape' };
    if (this.set !== 'auto') return this.set && OWN[this.set];
    const t = this.g.time,
      asked = this.tale ? this.music.want : null,
      eyes = t - this.eyes.t < 0.5 ? this.eyes.k : 0,
      fight = t - this.heat.fight < HOLD.fight;
    if (asked === 'chase' || eyes >= 1) return fight && !this.g.player.vehicle ? 'fight' : 'escape';
    if (fight) return 'fight';
    const search = this.told === 'search' || t - this.heat.search < 1;
    if (!this.g.missions?.active) return this.g.started ? this.roam(search) : null;
    if (!this.tale) return search ? 'seen' : null;
    if (asked !== 'tense') return null;
    if (search || Math.max(eyes, this.wary) >= WARY) return 'seen';
    return eyes > 0 || this.wary > 0 || this.near <= NEAR ? 'near' : 'calm';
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
  private stop(v: Voice) {
    v.src.stop();
    v.gain.disconnect();
  }
  /** The next beat, at least 50 ms away. */
  private line() {
    const now = this.m.ctx.currentTime + 0.05;
    if (!this.t0) return (this.t0 = now);
    const beat = (this.m.meta('act_near')?.bar ?? 2.142857) / 4;
    return this.t0 + Math.ceil((now - this.t0) / beat) * beat;
  }
  private layers(level: Level | null, secs: number) {
    const now = this.m.ctx.currentTime,
      mix = level ? { ...MIX[level] } : {};
    if (level === 'calm' && (now - this.since) % (SONG + REST) > SONG) mix.calm = 0.3;
    for (const l of LAYERS) {
      const to = mix[l] ?? 0;
      let v = this.on.get(l);
      if (v && now > v.off) {
        this.stop(v);
        this.on.delete(l);
        v = undefined;
      }
      if (v ? Math.abs(v.to - to) < 0.01 : !to) continue;
      const at = this.line();
      if (!v) {
        const c = this.m.clip('act_' + l);
        if (!c) continue;
        const src = this.m.source(c, true),
          gain = this.m.ctx.createGain();
        gain.gain.value = 0;
        src.connect(gain);
        gain.connect(this.into);
        src.start(at, c.from + ((at - this.t0) % c.len));
        this.on.set(l, (v = { src, gain, to: 0, off: Infinity }));
      }
      this.fade(v, to, at, (to > v.to ? secs : DOWN) / 3);
    }
    if (!this.on.size) this.t0 = 0;
  }
  /** One sound on the next beat: the great drum when it begins, the slow chords when it is over. */
  private once(name: string, vol: number) {
    const c = this.m.clip(name);
    if (!c) return;
    const src = this.m.source(c, false),
      gain = this.m.ctx.createGain();
    gain.gain.value = vol;
    src.connect(gain);
    gain.connect(this.into);
    src.start(this.line(), c.from);
    src.onended = () => gain.disconnect();
  }
  /** Fetched while it is calm, so that a fight never waits for its music. */
  private async fetch() {
    if (this.fetching) return;
    this.fetching = true;
    for (const q of [...LAYERS, 'strike', 'relief']) {
      if (this.idle > UNLOAD) break;
      this.kept.add('act_' + q);
      await this.m.load('act_' + q);
    }
    this.fetching = false;
  }
  /** Up at once, down only when it has been quieter for a while. */
  private turn(dt: number) {
    const want = this.judge(),
      was = this.now === 'relief' ? null : this.now,
      rank = (q: Level | null) => (q ? RANK[q] : 0),
      now = this.m.ctx.currentTime;
    if (this.now && RANK[this.now as Level] >= 4) this.hot += dt;
    if (want && was && rank(want) < rank(was) && (this.lower += dt) < HOLD[was]) return;
    this.lower = 0;
    if (this.now === 'relief' && now < this.ease && rank(want) < 3) return;
    if (want === this.now) return;
    if (rank(want) >= 4 && rank(was) < 4 && this.g.time - this.struck > 20) {
      this.struck = this.g.time;
      this.once('act_strike', 0.9);
    }
    if (rank(was) >= 4 && rank(want) < 3) {
      const over = this.hot > 8 && !this.none;
      this.hot = 0;
      if (over) {
        this.now = 'relief';
        this.ease = now + RELIEF;
        this.once('act_relief', 1);
        return;
      }
    }
    this.now = want;
    this.since = now;
  }
  /** Ten times a second. */
  update(dt: number) {
    const m = this.m;
    if (!m.ready || m.ctx.state !== 'running') return;
    this.mark();
    this.back();
    this.turn(dt);
    const l = this.now === 'relief' ? null : this.now;
    if (this.now || (this.tale && this.g.missions.active !== BARE && !this.kept.size)) void this.fetch();
    this.layers(l, l ? UP[l] : DOWN);
    this.music.hush(!!this.now || this.none || (this.set === null && this.tale));
    this.idle = this.now || this.tale ? 0 : this.idle + dt;
    if (this.idle > UNLOAD && this.kept.size && !this.on.size && !this.fetching) {
      for (const n of this.kept) m.drop(n);
      this.kept.clear();
    }
  }
}
