import { holy } from '../../city/holy';
import type { Game } from '../../core/types';
import { LEVELS, level, type Hard } from '../levels';
import { elements } from '../elements';
import type { Combat, Fighter, Side, Soldier } from '../types';
import { Fair } from './fair';
import { COVER, Ground, turn } from './ground';
import { Mind, type Stop } from './mind';
import { Squad } from './squad';
import { CLEAR, RULES, V, flat, type Air, type Rules, type Say, type Sign, type Stage, type V3 } from './stage';
export type { Rules, Say, Sign, Stop, Mind };
declare module '../../core/types' {
  interface Events {
    /** What one of the enemies says, before he does it. `say`: the words of Cry, and run hold search give_up. `to`: where he will go or throw. */ 'combat:shout': {
      by: Soldier;
      say: string;
      to?: V3;
    };
  }
}

export interface Join {
  /** men with the same word belong together; else those who stand near each other do */ squad?: string;
  leader?: boolean;
  /** the round he walks while nothing happens */ round?: Stop[];
}
export interface World {
  ground: Ground;
  time(): number;
  wall(a: V3, b: V3): boolean;
  camera(): { p: V3; d: V3 } | null;
  cars(): Iterable<{ position: V3; speed: number }>;
  random?(): number;
  air?: Air;
  /** how hard he wants it */ level?(): Hard;
  tell?(by: Soldier, say: Say, to?: V3): void;
}
const mid = V();

/** All who think in this fight. */
export class Minds implements Stage {
  readonly men: Mind[] = [];
  readonly squads: Squad[] = [];
  readonly fair: Fair;
  rules: Rules = { ...RULES };
  ground: Ground;
  private set0: Partial<Rules> = {};
  private lost = 0;
  private hard: Hard = LEVELS.normal;
  private cars = new Map<object, { x: number; z: number; moving: boolean }>();
  private carT = 0;
  private seen = new Set<Fighter>();
  private place: { x: number; z: number; r: number; till: number } | null = null;
  /** Milliseconds a frame for the map and all ways. */ budget = 0.9;
  constructor(
    private world: World,
    private combat: Combat,
  ) {
    this.ground = world.ground;
    this.fair = new Fair(this);
    this.ease(0);
    combat.onNoise((at, loud, by) => {
      if (by === this.fighters.player) this.follow();
      this.hear(at, loud, by);
    });
  }
  get air() {
    return this.world.air ?? CLEAR;
  }
  get fighters() {
    return this.combat.fighters;
  }
  time() {
    return this.world.time();
  }
  wall(a: V3, b: V3) {
    return this.world.wall(a, b);
  }
  camera() {
    return this.world.camera();
  }
  flying() {
    return this.combat.flying;
  }
  tell(by: Soldier, say: Say, to?: V3) {
    this.world.tell?.(by, say, to);
  }
  random() {
    return this.world.random?.() ?? Math.random();
  }

  // ---- for missions ----
  /** Rules of this fight; what is not named stays as it is in RULES. */
  set(o: Partial<Rules>, tries = 0) {
    this.set0 = o;
    this.hard = this.world.level?.() ?? this.hard;
    this.ease(tries);
  }
  /** How often he has lost here: from the third try on they aim later, hit less, and one at a time. */
  ease(tries: number) {
    this.lost = tries;
    const k = Math.min(3, Math.max(0, tries - 1)),
      r = { ...RULES, ...this.set0 },
      h = this.hard;
    this.rules = {
      ...r,
      most: Math.max(1, r.most + h.most - +(k > 0)),
      hit: r.hit * h.hit * (1 - 0.2 * k),
      react: r.react * h.react * (1 + 0.2 * k),
      gap: r.gap * h.gap * (1 + 0.25 * k),
      harm: r.harm * h.harm,
      mates: r.mates * h.mates * (1 + 0.15 * k),
      ends: r.ends * h.ends,
    };
  }
  add(s: Soldier, o: Join = {}): () => void {
    const m = new Mind(this, s, o.round);
    const name = o.squad ?? '';
    let q = this.squads.find((c) => c.side === s.side && c.name === name && (name || (c.up.length < 8 && flat(c.middle(mid), s.position) < 35)));
    if (!q) this.squads.push((q = new Squad(this, s.side, name)));
    m.squad = q;
    q.add(m, o.leader);
    this.men.push(m);
    const near = s.near?.bind(s),
      take = s.take.bind(s);
    s.near = (at, gap, by) => {
      near?.(at, gap, by);
      m.passed(gap, by);
    };
    s.take = (b) => {
      const r = take(b);
      if (s.alive) m.struck(b.by);
      else {
        this.fair.free(s);
        q.fell(m);
      }
      return r;
    };
    /* led by somebody else for a while: he leaves everything as it is, and begins anew when he comes back */ const rest = s.rest.bind(s);
    s.rest = (on) => {
      const was = s.resting;
      if (on && !was) m.leave();
      rest(on);
      if (!on && was && !s.resting) m.fresh();
    };
    return () => this.remove(s);
  }
  remove(s: Soldier) {
    const i = this.men.findIndex((m) => m.s === s);
    if (i < 0) return;
    const [m] = this.men.splice(i, 1);
    m.squad.drop(m);
    if (!m.squad.men.length) this.squads.splice(this.squads.indexOf(m.squad), 1);
    this.fair.free(s);
  }
  of(s: Soldier) {
    return this.men.find((m) => m.s === s);
  }
  /** Nobody left; for the end of a mission. */
  clear() {
    for (const m of [...this.men]) this.remove(m.s);
    this.squads.length = 0;
    this.aimed = this.place = null;
    this.fair.over();
    this.set0 = {};
    this.ease(0);
  }
  /** A noise; one that is no shot, a stone or a door, is lost in the wind like a step. */
  hear(at: V3, loud: number, by: Fighter | null = null) {
    for (const m of this.men) m.hear(at, loud < 40 ? loud * this.air.hush(at, m.s.position) : loud, by);
  }
  /** The wolf leaps at this man. Who sees it calls out, who only hears it goes and looks; far from all others nobody notices. `loud`: metres at which he is heard. */
  leapt(s: Soldier, by: Fighter, loud: number) {
    const v = this.of(s),
      p = s.position,
      r = this.rules,
      chest = s.chest(V()),
      far = Math.min(this.air.far, Math.max(9, r.sight * (0.45 + 0.55 * by.lit))),
      heard = loud * r.quiet(p);
    let ear: Mind | null = null,
      least = heard,
      seen = false;
    for (const m of this.men) {
      if (m === v || m.s.side !== s.side || !m.able) continue;
      const l = flat(p, m.s.position),
        off = Math.abs(turn(Math.atan2(p.x - m.s.position.x, p.z - m.s.position.z) - m.s.yaw));
      if (l < (m.awake ? 40 : far) && off < (m.awake ? 1.75 : 1.4) && !this.wall(m.s.eyes(mid), chest)) {
        m.startled(by);
        seen = true;
      } else if (l < heard * this.air.hush(p, m.s.position) && !m.awake) {
        m.hear(p, heard, null);
        if (l < least) {
          least = l;
          ear = m;
        }
      }
    }
    if (v && ear && !seen) v.squad.missed(v, ear);
  }
  /** Everybody of this side knows that he is there. */
  alarm(foe: Fighter = this.fighters.player, side: Side = 'them') {
    for (const q of this.squads) if (q.side === side && q.up.length) q.call(q.up[0], foe, foe.position);
  }
  /** That one there first; null: he chooses himself. */
  point(s: Soldier, foe: Fighter | null) {
    const m = this.of(s);
    if (!m) return;
    m.pointed = foe;
    if (foe) m.squad.call(m, foe, foe.position);
  }
  /** The friends stay round this place and shoot more, for so many seconds. */
  guard(at: { x: number; z: number }, secs: number) {
    this.place = { x: at.x, z: at.z, r: 9, till: this.time() + secs };
  }
  guarded() {
    return this.place && this.place.till > this.time() ? this.place : null;
  }
  aimed: Fighter | null = null;
  /** He shoots: at the one nearest to the middle of his picture. */
  private follow() {
    const c = this.camera();
    if (!c) return;
    let m = 0.985;
    for (const f of this.fighters.foes(this.fighters.player, 120)) {
      f.chest(mid).sub(c.p);
      const q = mid.dot(c.d) / (mid.length() || 1);
      if (q > m) {
        m = q;
        this.aimed = f;
      }
    }
  }
  get angry() {
    return this.squads.some((q) => q.side === 'them' && q.phase === 'fight' && q.up.length > 0);
  }
  /** What he should see and hear coming, nearest to a shot first. */
  get signs(): Sign[] {
    const o: Sign[] = [];
    for (const m of this.men) if (m.sign && m.s.side === 'them' && m.able) o.push(m.sign);
    if (this.fair.from && this.fair.from.till > this.time()) o.push(this.fair.from);
    return o.sort((p, q) => q.k - p.k);
  }

  // ---- each frame ----
  update(dt: number) {
    if (dt <= 0) return;
    const h = this.world.level?.();
    if (h && h !== this.hard) {
      this.hard = h;
      this.ease(this.lost);
    }
    if (this.men.length) {
      const P = this.fighters.player;
      this.ground.follow(P.position.x, P.position.z, () => this.starts());
      this.parked(dt);
      this.ground.step(this.budget);
    }
    const s = this.seen;
    s.clear();
    for (const m of this.men) if (m.able) for (const t of m.senses.traces.values()) if (t.sees) s.add(t.foe);
    this.fair.update(dt, s);
    for (const q of [...this.squads]) q.update(dt);
    for (const m of [...this.men])
      m.update(
        dt,
        this.fighters.foes(m.s, 130).filter((f) => !f.board),
      ); /* painted targets are for the player */
  }
  private *starts() {
    yield this.fighters.player.position;
    for (const m of this.men) if (m.able) yield m.s.position;
  }
  /** Cars that came or went change what one can hide behind. */
  private parked(dt: number) {
    if ((this.carT -= dt) > 0) return;
    this.carT = 0.5;
    const P = this.fighters.player.position;
    for (const v of this.world.cars()) {
      const moving = Math.abs(v.speed) > 0.5,
        o = this.cars.get(v),
        p = v.position;
      if (!o) {
        this.cars.set(v, { x: p.x, z: p.z, moving });
        continue;
      }
      if (!moving && (o.moving || Math.hypot(o.x - p.x, o.z - p.z) > 0.6) && flat(p, P) < 70) {
        this.ground.touch(o.x, o.z, 4);
        this.ground.touch(p.x, p.z, 4);
      }
      if (!moving || !o.moving) {
        o.x = p.x;
        o.z = p.z;
      }
      o.moving = moving;
    }
  }
}
const running = new WeakMap<Game, Minds>();
/** The minds of this game. `combat(g)` hands itself in once, when it begins. */
export function minds(g: Game, combat?: Combat): Minds {
  let m = running.get(g);
  if (m) return m;
  if (!combat) throw new Error('minds(g) before combat(g)');
  const d = V(),
    dir = V(),
    see = { p: g.camera.position, d: dir };
  m = new Minds(
    {
      ground: new Ground(g.physics, (x, z, y) => g.world.floorAt(x, z, y), undefined, (p) => holy(g, p)),
      time: () => g.time,
      wall: (a, b) => {
        const l = d.subVectors(b, a).length();
        return l > 0.1 && !!g.physics.raycast(a, d.divideScalar(l), l - 0.05, COVER);
      },
      camera: () => {
        g.camera.getWorldDirection(dir);
        return see;
      },
      cars: () => g.vehicles.list,
      air: elements(g),
      level: () => level(g),
      tell: (by, say, to) => g.emit('combat:shout', { by, say, to }),
    },
    combat,
  );
  running.set(g, m);
  return m;
}
