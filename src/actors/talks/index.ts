import * as THREE from 'three';
import type { Game, VoiceHandle } from '../../core/types';
import type { Ambient, Soul } from '../ambient';
import type { Person } from '../person';
import { Words } from '../mind';
import { shared } from '../shared';
import { Cast } from './cast';
import { PLACES, SCENES, type Cue, type Line, type Scene } from './scenes';

const /** metres: they are at their posts, their voices are fetched, they begin, they cannot be heard any more */ NEAR = 95,
  FETCH = 45,
  EAR = 8.5,
  GONE = 45,
  /** seconds until a scene comes again: after it was heard, and after it was broken off */ AGAIN = 1500,
  BROKEN = 240,
  /** between two scenes of the same men, and between any two */ SAME = 180,
  ANY = 40,
  /** after a written line, whose answer may follow */ HUSH = 1.5;
interface Now {
  cast: Cast;
  gap: number;
  speed: number;
}
/** When a scene may begin; the player is calm and in earshot already. */
const CUES: Record<Cue, (n: Now) => boolean> = {
  near: (n) => n.gap < EAR && n.speed < 3.6,
};
interface Run {
  s: Scene;
  cast: Cast;
  /** the moment of the audio clock at which it began */ from: number;
  i: number;
  v: VoiceHandle | null;
  /** stopped by a pause at this second */ held: number | null;
}
/** Scenes that people of the bazaar speak aloud, in recorded Dari: from where they stand, only by day in free play, and silent at once when something happens. */
export class Talks {
  private casts: Cast[] | null = null;
  private run: Run | null = null;
  private after = new Map<string, number>();
  private still = 0;
  private t = 0;
  private shot = -1e9;
  private written = -1e9;
  private words = new Words();
  private mouth = new THREE.Vector3();
  /** why the last one ended, for tests */ last = '';
  constructor(
    private g: Game,
    private amb: Ambient,
  ) {
    g.on('game:pause', (e) => this.pause(e.on));
    g.on('combat:shot', (e) => {
      if (Math.hypot(e.at.x - g.player.position.x, e.at.z - g.player.position.z) < 120) this.shot = g.time;
    });
  }
  /** The scene that is being spoken. */
  get on() {
    return this.run?.s.id ?? null;
  }
  mine(s: Soul) {
    return !!this.casts?.some((c) => c.mine(s));
  }
  private get armed() {
    return !!(this.g.player as unknown as { arms?: { now?: unknown } }).arms?.now;
  }
  /** Something else has the word: a mission, a line on the screen, a weapon, a fight. */
  private get other(): string {
    const g = this.g;
    if (!this.amb.day.on || typeof g.missions?.active === 'string') return 'mission';
    if (shared.says || g.audio.voices?.busy() || shared.engaged || this.amb.day.quiet() || this.amb.day.mood?.hush()) return 'story';
    if (this.armed) return 'gun';
    if (g.audio.mood === 'chase' || g.town?.hunted || g.time - this.shot < 25) return 'fight';
    return g.player.state === 'dead' ? 'dead' : '';
  }
  update(dt: number) {
    if (shared.says) this.written = this.g.time;
    if (this.run) this.play(dt);
    if ((this.t -= dt) > 0) return;
    this.t = 0.4;
    const g = this.g,
      F = this.amb.folk,
      P = g.player.position;
    if (!this.amb.day.on || !F.fronts || !F.stalls) return;
    this.casts ??= PLACES.map((p) => new Cast(g, this.amb, p)).filter((c) => c.real);
    let best: Cast | null = null,
      gap = FETCH;
    for (const c of this.casts) {
      const d = Math.hypot(c.x - P.x, c.z - P.z);
      if (d < NEAR) c.tick(this.amb.asked);
      if (d < gap) {
        gap = d;
        best = c;
      }
    }
    if (best && !this.run) this.look(best, gap);
  }
  /** The scene of this place that was heard longest ago, if its moment is now. */
  private look(cast: Cast, gap: number) {
    const g = this.g,
      now = g.time,
      A = g.audio,
      due = (s: Scene) => this.after.get(s.id) ?? 0,
      l = SCENES.filter((s) => s.place === cast.p.id && due(s) <= now).sort((a, b) => due(a) - due(b));
    if (!l.length || !A.ready || Math.max(cast.rest, this.still, this.written + HUSH) > now) return;
    const speed = Math.hypot(g.player.velocity.x, g.player.velocity.z),
      ready = A.ready(l.flatMap((s) => s.lines.map((q) => q.snd)));
    if (!ready || this.other || g.ui.blocking) return;
    const s = l.find((q) => CUES[q.cue]({ cast, gap, speed }) && q.lines.every((o) => cast.ready(o.by)));
    if (!s || !s.lines.some((q) => this.sees(cast.men.get(q.by)!.p))) return;
    this.run = { s, cast, from: A.clock!(), i: -1, v: null, held: null };
    this.last = '';
  }
  /** No wall between the player and him; a pole or a parasol does not count, so three looks from side to side. */
  private sees(p: Person) {
    const P = this.g.player.position,
      h = this.head(p),
      l = Math.hypot(h.x - P.x, h.z - P.z) || 1;
    return [0, 0.7, -0.7].some((k) => {
      const o = new THREE.Vector3(P.x + ((h.z - P.z) / l) * k, P.y + 1.6, P.z - ((h.x - P.x) / l) * k),
        v = h.clone().sub(o),
        d = v.length();
      return !this.g.physics.raycast(o, v.divideScalar(d), d - 0.6);
    });
  }
  private head(p: Person) {
    if (p.rig && p.camD < 60) return p.rig.bone('Head', this.mouth);
    return this.mouth.copy(p.position).setY(p.position.y + (p.sat ? 0.8 : 1.6));
  }
  /** Why it cannot go on. */
  private broken(r: Run): string {
    const P = this.g.player.position,
      o = this.other;
    if (o) return o;
    for (const q of r.s.lines) {
      const s = r.cast.men.get(q.by);
      if (!s || s.steps || !r.cast.sound(s)) return 'men';
      if (this.amb.asked === s.p) return 'asked';
      if (Math.hypot(s.p.position.x - s.hx, s.p.position.z - s.hz) > 2) return 'men';
    }
    return Math.hypot(r.cast.x - P.x, r.cast.z - P.z) > GONE ? 'left' : '';
  }
  private play(dt: number) {
    const r = this.run!,
      g = this.g,
      L = r.s.lines;
    if (r.held !== null) return;
    const why = this.broken(r);
    if (why) return this.end(why);
    let t = g.audio.clock!() - r.from;
    const n = L[r.i + 1];
    if (n && t >= n.at) {
      /* a slow machine comes late: the pauses stay as they are */ r.from += t - n.at;
      t = n.at;
      r.i++;
      this.say(r, 0);
    }
    const l = L[r.i];
    if (!l) return;
    const u = t - l.at;
    if (r.i === L.length - 1 && u > (r.v?.secs ?? 0) + 0.8) return this.end('');
    this.act(r, l, u, dt);
  }
  /** The line that is due, from its second `at` on. */
  private say(r: Run, at: number) {
    const l = r.s.lines[r.i];
    r.v = this.g.audio.voice!(l.snd, { pos: this.head(r.cast.men.get(l.by)!.p), vol: r.s.vol, at });
    if (at) return;
    for (const [who, s] of r.cast.men) if (r.s.lines.some((q) => q.by === who)) s.p.speak(who === l.by);
  }
  /** Mouth, eyes and hands of this moment. */
  private act(r: Run, l: Line, u: number, dt: number) {
    const now = this.g.time,
      me = r.cast.men.get(l.by)!.p,
      k = r.v?.level() ?? 0,
      laughs = !!l.laugh && u > l.laugh[0] && u < l.laugh[1],
      secs = (r.v?.secs ?? 0) - (l.laugh ? l.laugh[1] - l.laugh[0] : 0);
    r.v?.set({ pos: this.head(me) });
    if (k > 0.06) me.talkT = now + 0.1;
    if (laughs) {
      if (u - dt <= l.laugh![0] || u < 0.05) me.agree(true);
      me.smile(1.5);
    } else if (this.words.step({ text: '', dari: l.said, t: 1 }, secs, k > 0.06 ? dt : dt * 0.15) && me.rig) me.rig.words = this.words.mouth;
    for (const [who, s] of r.cast.men) {
      if (!r.s.lines.some((q) => q.by === who)) continue;
      const o = s.p === me ? this.mate(r, s) : me;
      s.p.look = o?.position ?? null;
      if (s.p !== me) s.p.listening(dt);
    }
  }
  private mate(r: Run, s: Soul) {
    for (const [who, q] of r.cast.men) if (q !== s && r.s.lines.some((l) => l.by === who)) return q.p;
    return null;
  }
  private pause(on: boolean) {
    const r = this.run,
      clock = this.g.audio.clock;
    if (!r || !clock) return;
    if (on && r.held === null) {
      r.held = clock() - r.from;
      r.v?.stop(0.02);
    } else if (!on && r.held !== null) {
      r.from = clock() - r.held;
      const at = r.held - (r.s.lines[r.i]?.at ?? 0);
      r.held = null;
      if (r.i >= 0) this.say(r, Math.max(0.001, at));
    }
  }
  private end(why: string) {
    const r = this.run!,
      now = this.g.time,
      gun = why === 'gun';
    this.run = null;
    this.last = why || 'done';
    r.v?.stop(gun ? 0.08 : 0.2);
    this.words.step(null, 0, 0);
    this.after.set(r.s.id, now + (why ? BROKEN : AGAIN));
    r.cast.rest = now + SAME;
    this.still = now + ANY;
    for (const s of r.cast.men.values()) {
      const p = s.p;
      if (p.gone) continue;
      p.talkT = 0;
      p.look = null;
      if (s.job !== 'sit' && !s.steps && r.cast.sound(s) && this.amb.asked !== p) void p.play(null);
      /* a weapon in his hand: they see it */ if (gun) p.heed(this.g.player.position, 4);
    }
  }
}
export { keeps } from './cast';
