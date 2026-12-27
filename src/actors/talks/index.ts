import * as THREE from 'three';
import type { Game, VoiceHandle } from '../../core/types';
import type { Ambient, Soul } from '../ambient';
import type { Person } from '../person';
import { level } from './things';
import { Words } from '../mind';
import { shared } from '../shared';
import { Cast } from './cast';
import { Moments, WAYS, type Found } from './cues';
import { PLACES, SCENES, STREET, type Cue, type Line, type Scene, type Voice } from './scenes';

const /** metres: they are at their posts, their voices are fetched, they cannot be heard any more */ NEAR = 95,
  FETCH = 45,
  GONE = 45,
  /** seconds until a scene comes again: after it was heard, and after it was broken off */ AGAIN = 1500,
  BROKEN = 240,
  /** between two scenes of the same place */ SAME = 180,
  /** after a written line, whose answer may follow */ HUSH = 1.5,
  /** so long somebody who was bumped into waits for the others to finish */ WAITS = 8,
  /** how many scenes of one kind keep their voices at hand */ KEPT = 3,
  /** they have so long to come out or to walk up */ MEET = 26;
interface Run {
  s: Scene;
  men: Map<Voice, Soul>;
  cast?: Cast;
  /** the moment of the audio clock at which it began */ from: number;
  i: number;
  v: VoiceHandle | null;
  /** stopped by a pause at this second */ held: number | null;
  /** somebody came out for it and goes back afterwards */ met?: Meet;
}
interface Meet {
  s: Scene;
  f: Found;
  t: number;
  /** how many are there */ n: number;
  over: boolean;
}
/** Scenes that people of the bazaar speak aloud, in recorded Dari: from where they stand, only in free play, about what the player has just done, and silent at once when something else happens. */
export class Talks {
  private casts: Cast[] | null = null;
  private run: Run | null = null;
  private meet: Meet | null = null;
  private after = new Map<string, number>();
  /** when somebody last spoke, and about each kind of moment */ private still = -1e9;
  private heard = new Map<Cue, number>();
  private t = 0;
  private written = -1e9;
  private now: Moments;
  /** where Gorgak is, while he goes with the hero in free play. Nobody sets it yet: scenes `wolf` wait for it */ wolf:
    (() => { x: number; z: number } | null) | null = null;
  private words = new Words();
  private mouth = new THREE.Vector3();
  /** why the last one ended, for tests */ last = '';
  constructor(
    private g: Game,
    private amb: Ambient,
  ) {
    g.on('game:pause', (e) => this.pause(e.on));
    this.now = new Moments(
      g,
      amb,
      () => this.casts ?? [],
      (p) => this.sees(p),
    );
  }
  /** The scene that is being spoken. */
  get on() {
    return this.run?.s.id ?? null;
  }
  /** Somebody speaks, or will as soon as the others have finished. */
  get next() {
    return !!(this.run ?? this.jolt);
  }
  mine(s: Soul) {
    return !!this.casts?.some((c) => c.mine(s));
  }
  /** Something else has the word: a mission, a line on the screen, a weapon, a fight. */
  private get other(): string {
    const g = this.g,
      N = this.now;
    if (!this.amb.day.on || typeof g.missions?.active === 'string') return 'mission';
    if (shared.says || g.audio.voices?.busy() || shared.engaged || this.amb.day.quiet() || this.amb.day.mood?.hush()) return 'story';
    if (g.player.state === 'dead') return 'dead';
    if (N.fight) return 'fight';
    return N.armed ? 'gun' : '';
  }
  /** Something is in the way of this kind of scene. */
  private stops(cue: Cue) {
    const o = this.other;
    return o && !WAYS[cue].bears?.includes(o) ? o : '';
  }
  update(dt: number) {
    if (shared.says) this.written = this.g.time;
    if (this.run) this.play(dt);
    if (this.meet) this.wait(this.meet, dt);
    for (const c of this.casts ?? []) for (const m of c.p.men) if (m.has && c.men.has(m.who)) level(c.men.get(m.who)!.p);
    if (!this.amb.day.on) return;
    this.now.update(dt);
    if ((this.t -= dt) > 0) return;
    this.t = 0.3;
    const g = this.g,
      F = this.amb.folk,
      P = g.player.position;
    if (!F.fronts || !F.stalls) return;
    this.casts ??= PLACES.map((p) => new Cast(g, this.amb, p)).filter((c) => c.real);
    for (const c of this.casts) if (Math.hypot(c.x - P.x, c.z - P.z) < NEAR) c.tick(this.amb.asked, this.run?.cast === c);
    this.jolted();
    this.look();
  }
  /** bumped into, and could not say his word yet */ private jolt: { p: Person; till: number } | null = null;
  /** Somebody of the street was bumped into. True when he says something about it himself, now or as soon as others have finished. */
  bump(p: Person) {
    const his = (c: Cast) => [...c.men.values()].find((s) => s.p === p),
      c = this.casts?.find(his),
      s = c && SCENES.find((q) => q.cue === 'bump' && q.place === c.p.id && (this.after.get(q.id) ?? 0) <= this.g.time),
      why = this.stops('bump');
    if (!s || (why && why !== 'story')) return false;
    (p.held?.o.userData.crack as (() => void) | undefined)?.();
    const q = his(c)!;
    q.rest = Math.max(q.rest, WAITS);
    this.jolt = { p, till: this.g.time + WAITS };
    this.jolted();
    return true;
  }
  private jolted() {
    const j = this.jolt;
    if (!j) return;
    this.now.bumped = j.p;
    this.look('bump');
    this.now.bumped = null;
    if (this.run?.s.cue === 'bump' || this.g.time > j.till) this.jolt = null;
  }
  /** The scene that fits this moment: what he has just done comes first, then what was heard longest ago. */
  private look(only?: Cue) {
    const g = this.g,
      A = g.audio,
      t = g.time,
      P = g.player.position,
      due = (s: Scene) => this.after.get(s.id) ?? 0,
      kept = new Map<Cue, number>();
    if (!A.ready || g.ui.blocking || !this.casts) return;
    for (const s of SCENES.filter((q) => due(q) <= t && (!only || q.cue === only)).sort((a, b) => WAYS[a.cue].rest - WAYS[b.cue].rest || due(a) - due(b))) {
      const W = WAYS[s.cue],
        c = s.place ? this.casts.find((q) => q.p.id === s.place) : undefined;
      if (s.place && (!c || (Math.hypot(c.x - P.x, c.z - P.z) > FETCH && !c.p.men[0].walks))) continue;
      if (s.cue === 'wolf' && !this.wolf) continue;
      const n = kept.get(s.cue) ?? 0;
      if (!s.place && n >= KEPT) continue;
      kept.set(s.cue, n + 1);
      if (!A.ready(s.lines.map((l) => l.snd))) continue;
      const busy = this.run ?? this.meet;
      if (busy && !(W.first && !WAYS[busy.s.cue].first)) continue;
      if (
        t - this.still < W.rest ||
        t - (this.heard.get(s.cue) ?? -1e9) < W.own ||
        (!W.first && c && c.rest > t) ||
        shared.lines ||
        t - this.written < HUSH ||
        this.stops(s.cue)
      )
        continue;
      const f = this.now.find(s);
      if (!f) continue;
      if (this.run) this.end('other');
      if (this.meet) this.part(this.meet);
      if (f.out) this.call(s, f);
      else this.begin(s, f, c);
      return;
    }
  }
  /** They come out before their shops, or walk up. */
  private call(s: Scene, f: Found) {
    const F = this.amb.folk,
      m: Meet = (this.meet = { s, f, t: MEET, n: 0, over: false }),
      there = () => void m.n++;
    this.now.own(f.men);
    for (const { s: q, x, z, to } of f.out!) {
      const shop = F.front(q);
      if (shop) F.out(q, shop, to.x, to.z, there, () => m.over);
      else F.plan(q, [F.walk(q, x, z, 0.25), F.turn(q, Math.atan2(to.x - x, to.z - z)), F.run(there), () => m.over]);
    }
  }
  private wait(m: Meet, dt: number) {
    const P = this.g.player.position,
      far = [...m.f.men.values()].some((s) => !this.fit(s) || Math.hypot(s.p.position.x - P.x, s.p.position.z - P.z) > 38);
    if (far || (m.t -= dt) < 0 || this.stops(m.s.cue)) return this.part(m);
    if (m.n < m.f.out!.length || this.g.ui.blocking || shared.lines || this.g.time - this.written < HUSH) return;
    if ((m.f.still && !m.f.still()) || !this.now.seen(m.f)) return this.part(m);
    this.meet = null;
    const c = m.s.place ? this.casts?.find((q) => q.p.id === m.s.place) : undefined;
    this.begin(m.s, m.f, c, m);
  }
  /** It came to nothing: everybody back to his own. */
  private part(m: Meet) {
    m.over = true;
    if (this.meet === m) this.meet = null;
    this.after.set(m.s.id, this.g.time + BROKEN);
  }
  private begin(s: Scene, f: Found, cast?: Cast, met?: Meet) {
    this.now.own(f.men);
    this.run = { s, men: f.men, cast, from: this.g.audio.clock!(), i: -1, v: null, held: null, met };
    this.last = '';
    const l = s.lines[s.lines.length - 1],
      secs = l.at + 6;
    for (const q of f.men.values()) {
      /* walkers stop for it */ if (/walk|carry|kid/.test(q.job)) q.rest = Math.max(q.rest, secs);
    }
  }
  /** He can still speak. */
  private fit(s: Soul) {
    const p = s.p;
    return this.amb.souls.includes(s) && !p.gone && !p.down && !p.floored && !p.hostile;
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
      o = this.stops(r.s.cue);
    if (o) return o;
    if (r.cast)
      for (const [who, s] of r.men) {
        if (who in STREET || s.job === 'carry') continue;
        if (s.steps || !r.cast.sound(s) || Math.hypot(s.p.position.x - s.hx, s.p.position.z - s.hz) > 2) return 'men';
      }
    let d = 1e9;
    for (const s of r.men.values()) {
      if (!this.fit(s) || (r.s.cue !== 'shot' && s.p.fleeing)) return 'men';
      if (this.amb.asked === s.p) return 'asked';
      d = Math.min(d, Math.hypot(s.p.position.x - P.x, s.p.position.z - P.z));
    }
    return d > GONE ? 'left' : '';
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
    r.v = this.g.audio.voice!(l.snd, { pos: this.head(r.men.get(l.by)!.p), vol: r.s.vol, at });
    if (at || r.s.cue === 'shot') return;
    for (const [who, s] of r.men) {
      if (/walk|carry|kid/.test(s.job)) {
        if (who === l.by && !s.p.carry) void s.p.rig?.play('talk_a', { upper: true, loop: false, to: 2.4, fade: 0.25 });
      } else if (l.to !== 'him' || who === l.by) s.p.speak(who === l.by);
    }
  }
  /** Mouth, eyes and hands of this moment. */
  private act(r: Run, l: Line, u: number, dt: number) {
    const now = this.g.time,
      me = r.men.get(l.by)!.p,
      k = r.v?.level() ?? 0,
      laughs = !!l.laugh && u > l.laugh[0] && u < l.laugh[1],
      secs = (r.v?.secs ?? 0) - (l.laugh ? l.laugh[1] - l.laugh[0] : 0);
    r.v?.set({ pos: this.head(me) });
    if (k > 0.06) me.talkT = now + 0.1;
    if (laughs) {
      if (u - dt <= l.laugh![0] || u < 0.05) me.agree(true);
      me.smile(1.5);
    } else if (this.words.step({ text: '', dari: l.said, t: 1 }, secs, k > 0.06 ? dt : dt * 0.15) && me.rig) me.rig.words = this.words.mouth;
    if (r.s.cue === 'shot') return;
    const him = this.g.player.position,
      /* who runs or drives past is followed with the eyes */ past = r.s.cue === 'run' && r.i === 0;
    for (const s of r.men.values()) {
      const p = s.p,
        o = l.to === 'him' || past ? him : p === me ? this.mate(r, s)?.position : me.position;
      p.look = o ?? null;
      /* who keeps his place at home turns there, see Cast.tick */ if (o && !p.sat && (!r.cast || l.to === 'him' || r.men.size !== r.cast.men.size))
        p.faceTo(o);
      if (p !== me) p.listening(dt);
    }
  }
  private mate(r: Run, s: Soul) {
    for (const q of r.men.values()) if (q !== s) return q.p;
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
    this.heard.set(r.s.cue, now);
    if (r.cast) r.cast.rest = now + SAME;
    if (r.met) r.met.over = true;
    this.still = now;
    for (const s of r.men.values()) {
      const p = s.p;
      if (p.gone) continue;
      p.talkT = 0;
      p.look = null;
      p.faceTo(null);
      if (/walk|carry|kid/.test(s.job)) s.rest = Math.min(s.rest, 0.6 + Math.random());
      else if (s.job !== 'sit' && !p.sat && !s.steps && this.now.idle(s)) void p.play(null);
      /* a weapon in his hand: they see it */ if (gun) p.heed(this.g.player.position, 4);
    }
  }
}
export { keeps } from './cast';
