import type { Fighter, Soldier } from '../types';
import { ways, type Glass, type Ways } from '../kinds';
import { link } from '../view/link';
import { LOW, TALL, turn, type Job, type Spot, type View, type Want } from './ground';
import { Senses } from './senses';
import { Squad, type Known, type Role } from './squad';
import { V, flat, type Cry, type Own, type Say, type Sign, type Stage, type V3 } from './stage';

export interface Stop {
  x: number;
  z: number;
  /** seconds he stands there, and which way he looks */ wait?: number;
  yaw?: number;
}
/** Something he does; every `yield` is one frame. */
type Deed<T = void> = Generator<void, T, void>;
/** What only `combat:shout` knows; whoever listens for the old cries hears a man who comes as `cover_me`. */
const OWN: Record<Own, Cry | null> = { near: 'cover_me', close: 'cover_me', run: null, hold: null, search: null, give_up: null, wolf: null };
/** Seconds between a call and what he then does, so that one can read it. */
const FIRST = 0.5;
/** A man who can give up: his gun falls, his hands go up, and he walks this way. */
type Tired = Soldier & { surrender?(way: { x: number; z: number }[], from: Fighter): void };
/** So often he waits for one of his own to leave his line of fire. */
const SHUT = 3;
/** rad: so near to him a slow barrel must lie before he aims through his glass. */
const ON = 0.05;
/** Metres from which each kind of gun likes to work. */
const BEST = { rifle: 20, smg: 13, sniper: 36, shotgun: 11, pistol: 13, machine: 26 };
const a = V(),
  b = V(),
  d = V();

/** What one man with a gun decides. He never knows more than he saw, heard or was told. */
export class Mind {
  readonly senses: Senses;
  squad!: Squad;
  awake = false;
  role: Role = 'hold';
  spot: Spot | null = null;
  /** where he is going */ goal: { x: number; z: number } | null = null;
  /** 1 calm, 0 pinned down: every bullet that passes takes some of it */ nerve = 1;
  /** the sign of his that is on the screen */ sign: Sign | null = null;
  pointed: Fighter | null = null;
  home: Stop;
  doing = '';
  private deed: Deed | null = null;
  private foe: Fighter | null = null;
  private rest = 0;
  private wakeT = -1;
  private spotT = 0;
  private bareT = 0;
  private blindT = 0;
  private noCover = 0;
  private hitT = -9;
  private quietT = -9;
  private bad: { x: number; z: number; r: number; t: number }[] = [];
  private heard: V3 | null = null;
  private stuck = 0;
  /** how often in a row one of his own stood in his line of fire */ private shut = 0;
  /** no other place for him before then */ stayT = -9;
  /** the stop of his round he goes to or stands at, and until when he stays there */ i = 0;
  until = 0;
  private mark = V();
  private hurt: Fighter | null = null;
  private cryT = new Map<Say, number>();
  /** bullets are flying round him: no aiming before then */ private duckT = -9;
  private sawT = -99;
  /** when he leaves the place he has, even if it is a good one */ private leaveT = 0;
  /** where the other one was when he had come round his side */ private besides: V3 | null = null;
  /** his place at the side when nothing covers him there */ private wide: Spot | null = null;
  /** the way his barrel points, and how far it is behind him: only with `turn` */ private bear = 0;
  private lag = 0;
  /** he walks sideways or backwards */ private faced = false;
  readonly ways: Ways;
  /** he has seen the wolf leap: until he finds his voice */ private shock: { foe: Fighter; t: number } | null = null;
  constructor(
    readonly w: Stage,
    readonly s: Soldier,
    private round: Stop[] = [],
  ) {
    this.senses = new Senses(w, s);
    this.ways = s.side === 'them' ? ways(s) : {};
    this.home = round[0] ?? { x: s.position.x, z: s.position.z, yaw: s.yaw };
  }
  get able() {
    return this.s.alive && !this.s.resting;
  }
  get best() {
    return (BEST[this.s.gun.kind] - this.s.press * 5 + 2) * this.w.rules.near;
  }
  /** He sits behind something and is not on the way elsewhere. */
  get settled() {
    return !!this.spot && !this.goal;
  }
  get ours() {
    return this.s.side === 'us';
  }
  sees(f: Fighter) {
    const t = this.senses.traces.get(f);
    return !!t && t.sees && t.sure >= 1;
  }
  off(k: Known, from: number) {
    return Squad.off(this.s.position, k, from);
  }
  say(c: Say, late = 0, to?: V3) {
    const now = this.w.time();
    if (now < (this.cryT.get(c) ?? -9) + 6) return;
    this.cryT.set(c, now + late);
    if (late <= 0) this.call({ c, to });
    else this.late.push({ c, to, t: now + late });
  }
  private call({ c, to }: { c: Say; to?: V3 }) {
    const old = c in OWN ? OWN[c as Own] : (c as Cry);
    if (old) this.s.cry(old);
    if (this.ours) return;
    this.s.sign?.(c, to);
    this.w.tell(this.s, c, to);
  }
  private late: { c: Say; to?: V3; t: number }[] = [];
  /** He sees the player for the first time, or again after a while: he says so, but not all at once. */
  private spy(now: number) {
    const P = this.w.fighters.player;
    if (this.ours || !this.awake || !this.sees(P)) return;
    if (now - this.sawT > 8 && this.squad.may(now)) this.say('seen', 0, P.position.clone());
    this.sawT = now;
  }

  // ---- what happens to him ----
  wake(after: number) {
    if (!this.awake && this.wakeT < 0) this.wakeT = this.w.time() + after;
  }
  calm() {
    this.awake = false;
    this.wakeT = -1;
    this.role = 'hold';
    this.senses.forget();
    this.clear();
  }
  take(r: Role) {
    if (r === 'press' && this.role === r) return;
    this.role = r;
    if (r !== 'hold') this.begin(this.fight());
  }
  /** A bullet went by, or landed beside him. */
  passed(gap: number, by: Fighter | null) {
    this.nerve = Math.max(0, this.nerve - (gap < 0.8 ? 0.3 : 0.16));
    if (this.nerve < 0.35) this.duckT = this.w.time() + 0.8;
    this.hurt = by ?? this.hurt;
    this.alarmed(by);
  }
  struck(by: Fighter | null) {
    this.nerve = Math.max(0, this.nerve - 0.45);
    this.hitT = this.w.time();
    this.hurt = by;
    this.alarmed(by);
    if (this.awake && this.able && !this.goal) this.begin(this.fight());
  }
  private alarmed(by: Fighter | null) {
    if (!this.able || !by || by.side === this.s.side) return;
    this.squad.call(this, by, this.rough(by.position, 0.1), false);
    this.wake(0.1);
  }
  /** A noise is only roughly where he takes it to be. */
  rough(p: V3, k: number) {
    const r = flat(p, this.s.position) * k,
      w = this.w;
    return V(p.x + (w.random() - 0.5) * 2 * r, p.y, p.z + (w.random() - 0.5) * 2 * r);
  }
  /** A shot, a stone, a door. */
  hear(at: V3, loud: number, by: Fighter | null) {
    if (!this.able || by === this.s) return;
    const l = flat(at, this.s.position);
    if (l > loud) return;
    const shot = loud >= 60,
      foe = by && by.side !== this.s.side && by.side !== 'none';
    if (shot && foe) this.squad.shotT = this.w.time();
    if (this.awake) {
      if (foe && shot && !this.squad.known.get(by)?.seen) this.squad.learn(by, this.rough(at, 0.06), false);
      return;
    }
    if (shot && foe && l < 55) return this.squad.call(this, by, this.rough(at, 0.08), false);
    if (!this.ours) {
      this.heard = this.rough(at, 0.05);
      if (this.doing !== 'look') this.begin(this.look());
    }
  }

  /** The wolf has pulled one of them down before his eyes. */
  startled(by: Fighter) {
    this.s.near?.(by.position, 0.6, null);
    this.s.look(by.chest(V()));
    this.shock ??= { foe: by, t: this.w.time() + (this.awake ? 0.1 : 0.3 + this.w.random() * 0.3) };
  }
  /** The wolf comes at him: he turns round, and with time enough he cries out and gets his gun up. */
  brace(f: Fighter, sure: boolean) {
    if (this.able) this.begin(this.braced(f, sure));
  }
  private *braced(f: Fighter, sure: boolean): Deed {
    const s = this.s,
      till = this.w.time() + 1.6;
    this.doing = 'brace';
    s.halt();
    s.low(false);
    if (sure) this.say('wolf', 0, f.position.clone());
    while (this.w.time() < till && f.alive) {
      f.chest(this.mark);
      s.look(this.mark);
      if (sure) s.aim(this.mark);
      yield;
    }
    s.aim(null);
    this.doing = '';
  }

  // ---- each frame ----
  update(dt: number, foes: Fighter[]) {
    const now = this.w.time(),
      s = this.s;
    if (!this.able) {
      if (this.deed || this.goal || this.spot) this.clear();
      s.busy = false;
      return;
    }
    this.nerve = Math.min(1, this.nerve + dt * (now < this.squad.shaken ? 0.12 : 0.24));
    this.senses.update(dt, foes, this.awake);
    if (this.ways.turn) this.swing(dt);
    for (let i = this.late.length - 1; i >= 0; i--) if (now >= this.late[i].t) this.call(this.late.splice(i, 1)[0]);
    if (this.bad.length && this.bad[0].t < now) this.bad.shift();
    /* an enemy never stands there with an empty gun for the rest of the night */ if (this.awake && !this.ours && s.spare <= 0) s.spare = s.gun.mag;
    this.spy(now);
    if (this.shock && now >= this.shock.t) {
      const { foe } = this.shock;
      this.shock = null;
      this.say('wolf', 0, foe.position.clone());
      this.squad.call(this, foe, foe.position);
    }
    if (!this.awake) this.notice(now);
    if (this.wakeT >= 0 && now >= this.wakeT) {
      this.wakeT = -1;
      this.awake = true;
      this.rest = now + 0.4 + this.w.random() * 0.8;
      this.begin(this.fight());
    }
    if (!this.deed) this.begin(this.awake ? (this.squad.phase === 'search' ? this.search() : this.fight()) : this.ours ? this.stand() : this.rounds());
    if (this.awake && this.doing !== 'flee') this.dodge();
    s.busy = this.awake || (!this.ours && !!this.deed);
    if (this.deed!.next().done) this.deed = null;
    if (this.sign && this.sign.till < now) this.sign = null;
  }
  /** A heavy or a long gun comes round slowly. */
  private swing(dt: number) {
    const s = this.s,
      f = this.foe,
      p = f && (this.sees(f) ? f.position : this.squad.known.get(f)?.at);
    this.lag = 0;
    if ((s.moving && !this.faced) || !this.awake || !p) return void (this.bear = s.yaw);
    const o = turn(Math.atan2(p.x - s.position.x, p.z - s.position.z) - this.bear),
      most = this.ways.turn! * dt;
    this.bear += Math.max(-most, Math.min(most, o));
    this.lag = o - Math.max(-most, Math.min(most, o));
    if (s.glint && Math.abs(this.lag) >= ON) s.glint = 0;
  }
  /** Where he looks and aims while his barrel is still behind: not at p, but beside it; and never so little beside it that he might hit by chance. */
  private behind(p: V3) {
    const l = flat(p, this.s.position),
      q = Math.abs(this.lag) * l;
    if (q < 0.2) return p;
    const y = Math.atan2(p.x - this.s.position.x, p.z - this.s.position.z) - (q < 0.7 ? (Math.sign(this.lag) * 0.7) / l : this.lag);
    return p.set(this.s.position.x + Math.sin(y) * l, p.y, this.s.position.z + Math.cos(y) * l);
  }
  private get trails() {
    const f = this.foe;
    return !!this.lag && !!f && Math.abs(this.lag) * flat(f.position, this.s.position) >= 0.2;
  }
  private begin(q: Deed) {
    this.clear();
    this.deed = q;
  }
  private clear() {
    const s = this.s,
      going = !!this.goal;
    this.deed = null;
    this.goal = null;
    this.sign = null;
    this.job?.job && (this.job.job.dropped = true);
    this.job = null;
    this.w.fair.free(s);
    if (s.glint) s.glint = 0;
    if (going && s.moving && !s.resting) s.halt();
    s.lean(0);
    if (!this.able) this.spot = null;
  }
  /** Somebody else leads him from now on: gun down, nothing half done. */
  leave() {
    this.clear();
    this.s.aim(null);
    this.s.low(false);
    this.s.look(null);
    this.spot = null;
    this.awake = this.s.busy = false;
    this.wakeT = -1;
  }
  /** He is back, maybe somewhere else: no old place, no old foe in his eyes. */
  fresh() {
    /* after his kick he goes on, he does not kneel down before him */ const fists = this.role === 'press' && this.s.fire === 'hold';
    this.calm();
    if (fists && this.squad.phase !== 'calm') this.role = 'press';
    this.spot = this.hurt = this.heard = this.foe = null;
    this.late.length = this.bad.length = this.stuck = 0;
    this.shock = null;
    this.noCover = 0;
    if (this.squad.phase !== 'calm') this.wake(0.1);
  }
  /** Not in a fight yet: who is that over there? */
  private notice(now: number) {
    if (this.wakeT >= 0) return;
    for (const t of this.senses.traces.values()) {
      if (t.sure >= 1) {
        if (this.quietT < 0) {
          this.quietT = now + 0.35 + this.w.random() * 0.4;
          this.s.look(t.at);
        } else if (now > this.quietT) {
          this.quietT = -9;
          const him = t.foe === this.w.fighters.player;
          if (!him || this.ours || this.squad.may(now)) this.say(t.foe.beast ? 'wolf' : 'seen', 0, t.at.clone());
          if (him) this.sawT = now;
          this.squad.call(this, t.foe, t.foe.position);
        }
        return;
      }
      if (t.sure > 0.35 && !this.heard && !this.ours) {
        this.heard = t.at.clone();
        if (this.doing !== 'look') this.begin(this.look());
      }
    }
    this.quietT = -9;
  }
  /** Something round and hissing beside him: away. */
  private dodge() {
    for (const f of this.w.flying()) {
      const l = flat(f.at, this.s.position);
      if (l < f.radius + 1.5 && f.age > 0.45) {
        this.say('run');
        this.begin(this.flee(f.at.clone()));
        return;
      }
    }
  }

  // ---- small steps ----
  private *wait(secs: number, until?: () => boolean): Deed<boolean> {
    const t = this.w.time() + secs;
    while (this.w.time() < t) {
      if (until?.()) return true;
      yield;
    }
    return false;
  }
  private job: { job: Job<unknown> } | null = null;
  private *answer<T>(j: Job<T>): Deed<T | null> {
    this.job = { job: j };
    while (!j.done) yield;
    this.job = null;
    return j.out;
  }
  /** Goes there. False when something held him up. */
  private *walk(way: { x: number; z: number }[], o: { run?: boolean; facing?: V3 | null; until?: () => boolean } = {}): Deed<boolean> {
    const s = this.s,
      end = way[way.length - 1];
    if (!end) return true;
    this.goal = end;
    this.faced = !!o.facing;
    s.lean(0);
    s.low(false);
    void s.go(way, { run: o.run ?? true, stop: 0.25, facing: o.facing ?? null });
    const p = V().copy(s.position);
    let t = this.w.time(),
      least = s.togo ?? 0,
      near = t;
    yield;
    while (s.moving) {
      if (o.until?.()) {
        s.halt();
        break;
      }
      if (flat(p, s.position) > 0.5) {
        p.copy(s.position);
        t = this.w.time();
      } else if (this.w.time() - t > 1.4) {
        s.halt();
        break;
      }
      /* to and fro in front of a gap counts as stuck too */ if ((s.togo ?? 0) < least - 0.5) {
        least = s.togo ?? 0;
        near = this.w.time();
      } else if (s.togo && this.w.time() - near > 5) {
        s.halt();
        break;
      }
      yield;
    }
    this.goal = null;
    const ok = flat(s.position, end) < 0.8;
    if (!ok && !o.until?.()) {
      this.stuck++;
      this.bad.push({ x: s.position.x, z: s.position.z, r: 0, t: this.w.time() + 1 });
    } else if (ok) this.stuck = 0;
    return ok;
  }

  // ---- the fight ----
  private pick(): Known | null {
    let best: Known | null = null,
      m = -1e9;
    const now = this.w.time();
    for (const k of this.squad.known.values()) {
      if (!k.foe.alive || now - k.t > 12) continue;
      let v = -flat(k.at, this.s.position) * 0.06 - (now - k.t) * 0.25 + (this.sees(k.foe) ? 2.5 : 0);
      if (k.foe === this.hurt) v += 1.5;
      if (k.foe === this.pointed) v += 10;
      if (k.foe === this.foe) v += 1;
      if (this.ours) {
        if (k.foe === this.w.aimed) v += 3;
        /* who is as good as beaten is left to the player */ if (this.w.fair.beaten(this.s, k.foe)) v -= 3;
      }
      if (k.foe === this.w.fighters.player) v += 0.6;
      v -= this.w.fair.aiming(k.foe) * 0.7;
      if (v > m) {
        m = v;
        best = k;
      }
    }
    this.foe = best?.foe ?? null;
    return best;
  }
  private want(k: Known): Want {
    const w = this.w,
      s = this.s,
      foes: View[] = [k.view, ...[...this.squad.known.values()].filter((o) => o !== k && w.time() - o.t < 8).map((o) => o.view)],
      l = flat(s.position, k.at),
      r = this.role,
      best = r === 'near' ? Math.max(this.squad.retreated ? 14 : this.best, l - 9) : r === 'back' ? l + 16 : Math.max(this.best, Math.min(l, this.best + 12 * w.rules.near));
    const o: Want = {
      foes,
      near: r === 'back' ? l + 4 : this.ways.least ? Math.min(l, this.ways.least) : 8,
      best,
      /* nearer means nearer, not only a better corner where he is */ far: r === 'near' ? Math.max(best, l - 5) : 70,
      reach: r === 'back' ? 90 : this.squad.known.size && l > 55 ? 90 : 42,
      fear: 1.2,
      post: s.post,
      taken: [...this.squad.taken(this), ...this.bad.filter((q) => q.r > 0)],
    };
    if (this.ours) {
      const h = w.fighters.player.position;
      o.taken!.push({ x: h.x, z: h.z, r: 1.4 });
      o.like = this.aside();
      if (s.post) {
        /* he stays with the hero and does not run round a house */ o.post = w.guarded() ?? s.post;
        o.reach = o.post.r * 1.7;
      }
    }
    if (r === 'flank') {
      const [best, far, fear] = this.ways.side ?? [15, 32, 3.5],
        alone = this.ways.side && this.squad.up.length === 1;
      Object.assign(o, { round: { from: alone ? Math.atan2(s.position.x - k.at.x, s.position.z - k.at.z) : this.squad.bearing(k), least: 0.95 }, reach: 190, fear, best, far, ...(this.ways.side && { near: best - 1.5 }) });
    }
    return o;
  }
  /** Out of the hero's line of fire. */
  private aside() {
    const c = this.w.camera(),
      p = this.w.fighters.player.position;
    if (!c) return undefined;
    const u = Math.hypot(c.d.x, c.d.z) || 1,
      x0 = p.x,
      z0 = p.z,
      dx = c.d.x / u,
      dz = c.d.z / u;
    return (x: number, _y: number, z: number) => {
      const f = (x - x0) * dx + (z - z0) * dz,
        q = Math.abs((x - x0) * dz - (z - z0) * dx);
      return f > 0.5 && f < 45 && q < 1.3 + f * 0.1 ? -1e9 : f > 0 && q < 3 + f * 0.1 ? -2 : 0;
    };
  }
  private *fight(): Deed {
    const w = this.w,
      s = this.s;
    this.doing = 'fight';
    for (;;) {
      const k = this.pick(),
        now = w.time();
      if (this.squad.phase === 'search' || !k) {
        if (this.squad.phase === 'search') return;
        s.low(true);
        s.aim(null);
        yield;
        continue;
      }
      if (k.foe.beast) {
        yield* this.hunt(k);
        /* a man who ducks does nothing there: without a frame in between the game would stand still */ yield;
        continue;
      }
      if (this.role === 'toss') {
        yield* this.toss(k);
        this.role = 'hold';
        continue;
      }
      if (this.role === 'press') {
        yield* this.press(k);
        continue;
      }
      if (this.shut >= SHUT) {
        yield* this.shift(k);
        continue;
      }
      if (this.role !== 'hold' || !this.good(k, now)) {
        yield* this.settle(k);
        continue;
      }
      const hot = this.nerve < 0.35 || now < this.duckT || now - this.hitT < 0.8;
      if (this.nerve < 0.35 && this.tired()) {
        yield* this.giveUp();
        continue;
      }
      if (s.rounds <= Math.max(Math.min(3, s.gun.mag * 0.12), this.ways.belt ? s.gun.mag - this.ways.belt : 0) && s.spare > 0) {
        yield* this.load();
        continue;
      }
      if (!hot && now > this.rest && s.fire === 'free' && s.rounds > 0 && !s.loading && this.chance(k, now) && w.fair.ask(s, k.foe)) {
        yield* this.shoot(k);
        continue;
      }
      s.low(true);
      s.lean(0);
      s.aim(null);
      s.look(this.ways.turn ? this.behind(k.at.clone()) : k.at);
      /* a lull: fill up */ if (s.rounds < s.gun.mag * 0.45 && s.spare > 0 && !s.loading && now < this.rest) yield* this.load();
      yield;
    }
  }
  /** The wolf: nobody hides from him. They shoot where they stand, or run up until they see him. */
  private *hunt(k: Known): Deed {
    const w = this.w,
      s = this.s,
      f = k.foe,
      free = s.fire === 'free',
      near = () => !f.alive || (this.sees(f) && flat(s.position, f.position) < (free ? 22 : 2));
    this.spot = null;
    s.low(false);
    s.lean(0);
    s.look(k.at);
    if (!near()) {
      const r = yield* this.answer(w.ground.way(s.position, k.at));
      if (r?.way.length) yield* this.walk(r.way, { until: near });
      else yield* this.wait(0.5, near);
    } else if (free && s.rounds <= 0) yield* this.load();
    else if (free && !s.loading && w.fair.ask(s, f)) yield* this.shoot(k);
    else yield* this.wait(0.2);
    this.rest = Math.min(this.rest, w.time() + 0.4);
  }
  /** Is the place he has still worth staying at? */
  private good(k: Known, now: number) {
    const q = this.spot,
      s = this.s;
    if (!q) return this.noCover > now;
    if (s.post && Math.hypot(q.x - s.post.x, q.z - s.post.z) > s.post.r * 1.25 + 1) return false;
    if (Math.hypot(q.x - s.position.x, q.z - s.position.z) > 1.9) return false;
    if (now < this.spotT) return this.bareT < 3;
    this.spotT = now + 0.3;
    /* the player comes behind the same wall: it is his */ if (
      this.ours &&
      Math.min(flat(q, this.w.fighters.player.position), flat(this.s.position, this.w.fighters.player.position)) < 0.9
    )
      return false;
    const h = this.w.ground.holds(q, k.view);
    this.bareT = h.hidden || (q === this.wide && this.nerve > 0.5 && this.there(k)) ? 0 : this.bareT + 1;
    if (this.bareT >= 2 || flat(q, k.at) < (this.ways.side && this.there(k) ? 3 : 6)) return false;
    this.blindT = h.shoots ? now : this.blindT || now;
    if (this.ways.stay && now > this.leaveT && this.nerve > 0.5 && !this.there(k)) {
      /* he does not sit still: beside it, and nearer when he is alone; else his way there leads round the side */ this.leaveT = now + this.ways.stay[1];
      this.bad.push({ x: q.x, z: q.z, r: 2.5, t: now + 10 });
      if (flat(q, k.at) > this.best + 2 && now > this.stayT && this.squad.up.length === 1) this.role = 'near';
      return false;
    }
    if (now - this.blindT > 7 && this.role === 'hold' && this.noCover < now) {
      this.bad.push({ x: q.x, z: q.z, r: 2.5, t: now + 25 });
      return false;
    }
    return true;
  }
  /** Round the side and near him: that is where he wanted to be, until the other one goes elsewhere. */
  there(k: Known) {
    return !!this.besides && flat(this.besides, k.at) < 5 && flat(this.s.position, k.at) < this.best + 8;
  }
  /** Behind something, by the way they see least of. */
  private *settle(k: Known): Deed {
    const w = this.w,
      s = this.s,
      now = w.time(),
      r = this.role,
      home = s.post;
    if (home && flat(s.position, home) > home.r * 1.3) {
      /* the hero is somewhere else by now */
      const t = yield* this.answer(w.ground.way(s.position, V(home.x, s.position.y, home.z), { fear: 0.4, foes: [k.view] }));
      this.spot = null;
      if (t?.way.length) yield* this.walk(t.way, { until: () => !s.post || flat(s.position, s.post) < s.post.r * 0.7 || flat(home, s.post) > s.post.r });
      else yield* this.wait(0.5);
      return;
    }
    let q = yield* this.answer(w.ground.cover(s.position, this.want(k)));
    if (r === 'flank' && this.ways.side && (!q || q.kind === 'hide')) q = yield* this.bare(k);
    this.role = r === 'back' ? 'back' : 'hold';
    this.bareT = 0;
    this.blindT = 0;
    this.spotT = 0;
    if (r === 'back') this.role = 'hold';
    if (!q || (r === 'flank' && q.kind === 'hide')) {
      if (r !== 'hold') {
        this.stayT = now + 14;
        return;
      }
      this.spot = null;
      yield* this.open(k);
      return;
    }
    /* houses in between: from there he would never see him */ if (
      q.kind === 'hide' &&
      r === 'hold' &&
      !k.seen &&
      !this.ours &&
      !s.post &&
      (yield* this.close(k))
    )
      return;
    /* two asked at the same time and got the same corner */ if (this.squad.men.some((m) => m !== this && m.able && m.spot && flat(m.spot, q) < 1.1)) {
      yield;
      return;
    }
    const old = this.spot,
      l = q.way.reduce((n, p, i) => n + (i ? flat(p, q.way[i - 1]) : flat(p, s.position)), 0);
    this.spot = q;
    if (l < 0.4) return;
    this.doing = r === 'flank' ? 'flank' : 'fight';
    if (r === 'flank') {
      this.say('flank', 0, V(q.x, q.y, q.z));
      this.show('flank', s.position, 12);
      const m = this.squad.up.find((o) => o !== this && o.settled);
      m?.say('cover_me', 0.8);
    } else if (r === 'near') this.say(this.ours ? 'cover_me' : 'near', 0, k.at.clone());
    if (r !== 'hold') {
      /* first he says it, then he goes; `goal`: nobody gives him anything else to do meanwhile */ this.goal = q;
      s.low(true);
      s.look(k.at);
      if (yield* this.wait(FIRST, () => this.nerve < 0.25)) {
        this.goal = this.sign = null;
        this.spot = old;
        this.doing = 'fight';
        this.stayT = w.time() + 3;
        return;
      }
    }
    s.aim(null);
    const from = w.time(),
      gone = () => w.time() - from > 1 && !k.foe.alive;
    const ok = yield* this.walk(q.way, { run: l > 2.5, until: gone });
    this.doing = 'fight';
    if (!ok) {
      this.bad.push({ x: q.x, z: q.z, r: 1.5, t: now + 12 });
      this.spot = null;
      if (this.stuck > 3) yield* this.free();
      return;
    }
    s.low(true);
    s.look(k.at);
    this.rest = Math.max(this.rest, w.time() + 0.3 + w.random() * 0.7);
    if (r === 'flank') this.besides = k.at.clone();
    if (this.ways.stay) this.leaveT = w.time() + this.ways.stay[0] + w.random() * (this.ways.stay[1] - this.ways.stay[0]);
  }
  /** Nothing to hide behind at his side: a runner comes all the same, and kneels in the open where he sees him. */
  private *bare(k: Known): Deed<Spot | null> {
    const { round, reach, near, best, far, fear, taken, post } = this.want(k),
      p = k.at,
      q = (yield* this.answer(
        this.w.ground.places(
          this.s.position,
          reach,
          1,
          (x, y, z, c) => {
            const l = Math.hypot(x - p.x, z - p.z);
            if (l < near || l > far || Squad.off({ x, z }, k, round!.from) < round!.least || (post && flat(post, { x, z }) > post.r)) return -1e9;
            if (taken!.some((o) => flat(o, { x, z }) < o.r) || !k.view.clear(x, y + LOW, z)) return -1e9;
            return -Math.abs(l - best) * 0.11 - c * 0.1;
          },
          { foes: [k.view], fear },
        ),
      ))?.[0];
    return (this.wide = q ? { ...q, kind: 'over', peek: null, side: 0 } : null);
  }
  /** Two or three at a time go round the houses until they see him. */
  private *close(k: Known): Deed<boolean> {
    const w = this.w,
      s = this.s,
      least = this.ways.least ?? 11;
    if (this.ways.least && flat(s.position, k.at) < least) return false;
    if (this.nerve < 0.5 || this.squad.up.filter((m) => m !== this && m.doing === 'close').length > 1) return false;
    const r = yield* this.answer(w.ground.way(s.position, k.at, { fear: 1.5, foes: [k.view] }));
    if (!r?.way.length || r.left > 6) return false;
    this.doing = 'close';
    const until = () => this.sees(k.foe) || flat(s.position, k.at) < least || this.squad.phase !== 'fight' || this.nerve < 0.4;
    yield* this.walk(r.way, { run: flat(s.position, k.at) > 24, until });
    this.spot = null;
    this.noCover = 0;
    this.doing = 'fight';
    if (!k.seen && flat(s.position, k.at) < 12) {
      s.look(k.at);
      yield* this.wait(0.8, () => k.seen);
    }
    return true;
  }
  /** Up to somebody who does not shoot back, until he has all of him before him, and nearer after every burst. A bullet, or he gets away, and it is over. */
  private *press(k: Known): Deed {
    const w = this.w,
      s = this.s,
      f = k.foe,
      all = () => {
        const t = this.senses.traces.get(f);
        return !!t?.sees && !t.peep && t.sure >= 1 && flat(s.position, f.position) < room;
      },
      on = () => this.squad.phase === 'fight' && f.alive && this.nerve > 0.4 && w.time() - this.squad.shotT > 2 && flat(s.position, k.at) < far;
    /* he may not shoot: up to him with his fists, and not so easily shaken off */ const bare = s.fire === 'hold',
      far = flat(s.position, k.at) + (bare ? 25 : 6);
    let room = bare ? 1.3 : 9,
      shut = 0,
      side = w.random() < 0.5 ? -1 : 1;
    this.say(bare ? 'seen' : this.ours ? 'cover_me' : 'close', 0, k.at.clone());
    /* he stands up to it, so that one sees who comes */ if (!bare) s.low(false);
    if (flat(s.position, k.at) > 3) yield* this.wait(FIRST, () => !on());
    this.spot = null;
    s.low(false);
    while (on()) {
      if (all()) {
        s.low(false);
        s.look(k.at);
        if (bare) yield;
        else if (s.rounds <= 0) {
          yield;
          yield* this.load();
        } else if (w.time() > this.rest && s.fire === 'free' && !s.loading && w.fair.ask(s, f)) {
          yield* this.shoot(k);
          if (this.shut >= SHUT) yield* this.shift(k);
          room = Math.max(3.5, room - 1.5);
          this.rest = w.time() + 0.3 + w.random() * 0.6;
        } else yield;
        continue;
      }
      /* the last steps straight at him: the map knows no place close beside a wall or a cart */ const p = s.position,
        round = bare ? this.beside(k, (side = -side)) : null,
        was = k.at.clone(),
        short = !round && bare && flat(p, k.at) < 4 && !w.ground.wall(p.x, p.y + 0.5, p.z, k.at.x, k.at.y + 0.5, k.at.z),
        r = short ? { way: [{ x: k.at.x, z: k.at.z }] } : yield* this.answer(w.ground.way(p, round ?? k.at));
      if (!r?.way.length) {
        s.low(false);
        s.look(k.at);
        if (yield* this.wait(1.5, all)) continue;
        if (!bare) break;
        if (++shut > 1) yield* this.out(k);
        continue;
      }
      this.doing = 'close';
      yield* this.walk(r.way, { run: flat(s.position, k.at) > (bare ? 2.5 : 12), until: () => all() || !on() || (!!round && flat(k.at, was) > 2) });
      this.doing = 'fight';
      if (!round && !all()) {
        s.look(k.at);
        yield* this.wait(0.6, all);
      }
    }
    this.role = 'hold';
    this.stayT = w.time() + 6;
  }
  /** With bare hands not in a queue and not straight into a gun: where another one is at him already he comes from the other side, and in front of a raised gun he runs from side to side. */
  private beside(k: Known, side: number): V3 | null {
    const w = this.w,
      p = this.s.position,
      c = k.at,
      l = flat(p, c),
      mine = Math.atan2(p.x - c.x, p.z - c.z),
      free = (q: V3) => !w.ground.wall(c.x, c.y + 0.5, c.z, q.x, c.y + 0.5, q.z),
      o = this.squad.men.find((q) => q !== this && q.able && q.role === 'press' && flat(q.s.position, c) < Math.min(l, 3));
    if (o && l > 1.8) {
      const his = Math.atan2(o.s.position.x - c.x, o.s.position.z - c.z),
        d = turn(mine - his),
        s = Math.sign(d) || side;
      if (Math.abs(d) < 1.7)
        for (const e of [s, -s]) {
          const q = V(c.x + Math.sin(his + e * 2.3) * 2.2, c.y, c.z + Math.cos(his + e * 2.3) * 2.2);
          if (!free(q)) continue;
          this.say('flank', 0, q.clone());
          return q;
        }
      return null;
    }
    if (l < 8 || k.foe !== w.fighters.player || link.gun.ads < 0.5 || !this.sees(k.foe)) return null;
    const a = mine - side * Math.min(0.5, 1.8 / (l - 4.5)),
      q = V(c.x + Math.sin(a) * (l - 4.5), p.y, c.z + Math.cos(a) * (l - 4.5));
    return w.ground.wall(p.x, p.y + 0.5, p.z, q.x, p.y + 0.5, q.z) ? null : q;
  }
  /** Nothing to hide behind: he kneels, shoots, and is somewhere else after that. */
  private *open(k: Known): Deed {
    const w = this.w,
      s = this.s,
      l = flat(s.position, k.at),
      far = l > this.best + 16;
    this.noCover = w.time() + 3 + w.random() * 2;
    if (l < 55 && !far && this.sees(k.foe) && w.random() < 0.6) {
      s.low(true);
      s.look(k.at);
      return;
    }
    const p = k.at,
      side = w.random() < 0.5 ? -1 : 1,
      want = far ? l - 12 : Math.max(this.best * 0.8, Math.min(l, this.best + 8)),
      post = s.post,
      like = this.ours ? this.aside() : undefined;
    const q = (yield* this.answer(
      w.ground.places(
        s.position,
        far ? 24 : 9,
        1,
        (x, y, z, c) => {
          if (c < 2.5 || (post && Math.hypot(x - post.x, z - post.z) > post.r)) return -1e9;
          const e = Math.hypot(x - p.x, z - p.z),
            t = turn(Math.atan2(x - p.x, z - p.z) - Math.atan2(s.position.x - p.x, s.position.z - p.z)) * side;
          if (e < 9) return -1e9;
          return -Math.abs(e - want) * 0.3 + Math.min(0.4, t) * 3 + (like?.(x, y, z) ?? 0) + w.random();
        },
        { foes: [k.view], fear: 0.4 },
      ),
    ))?.[0];
    if (q) yield* this.walk(q.way, { until: () => !k.foe.alive });
    else yield* this.wait(0.5);
    s.low(true);
    s.look(k.at);
  }
  /** One of his own has stood in his line of fire again and again: a few steps aside, to where it is free. Otherwise two who have the player between them would wait for each other for ever. */
  private *shift(k: Known): Deed {
    const w = this.w,
      s = this.s,
      p = s.position,
      l = flat(p, k.at),
      post = s.post,
      to = V(k.at.x, k.at.y + 1.05, k.at.z);
    this.shut = 0;
    const q = (yield* this.answer(
      w.ground.places(p, Math.min(20, Math.max(9, l)), 1, (x, y, z, c) => {
        const e = Math.hypot(x - k.at.x, z - k.at.z);
        if (c < 1 || e < 3 || (post && Math.hypot(x - post.x, z - post.z) > post.r) || !k.view.clear(x, y + TALL, z) || !this.lane(V(x, y + TALL, z), to)) return -1e9;
        return -c * 0.3 - Math.abs(e - l) * 0.2;
      }),
    ))?.[0];
    if (!q) return void (yield* this.wait(0.5));
    s.aim(null);
    yield* this.walk(q.way, { until: () => !k.foe.alive });
    this.spot = null;
    this.noCover = w.time() + 3;
    s.look(k.at);
  }
  /** Is there anything to shoot at? Him, or the wall he went behind a moment ago. */
  private chance(k: Known, now: number) {
    const p = this.spot;
    if (this.ways.shy && flat(this.s.position, k.at) > this.ways.shy && this.squad.up.length > 1) return false;
    if (this.sees(k.foe)) return true;
    if (now - k.t > 7) return false;
    if (!p) return k.seen;
    if (p.kind === 'hide') return false;
    const o = p.peek ?? p;
    return k.view.clear(o.x, p.y + TALL, o.z);
  }
  private lane(from: V3, to: V3) {
    d.subVectors(to, from);
    const l = d.length() || 1;
    d.divideScalar(l);
    for (const f of this.w.fighters.list) {
      if (f === this.s || f.side !== this.s.side || !f.alive) continue;
      f.chest(b).sub(from);
      const t = b.dot(d),
        me = f === this.w.fighters.player;
      if (me && flat(from, f.position) < 0.6) return false;
      /* it also flies on behind the one it was meant for */ if (t < 0.2 || t > l + (me ? 25 : 6)) continue;
      /* a shot that goes by on purpose spreads out on its way */ if (b.addScaledVector(d, -t).length() < (me ? 0.8 : 0.5) + (t / l) * 0.9) return false;
    }
    return this.s.clear?.(from, d, l) ?? true;
  }
  /** A shot meant for somebody else, or for the wall he hides behind, must not meet the player by chance. */
  private stray(from: V3, f: Fighter) {
    const P = this.w.fighters.player,
      seen = f === P && this.sees(P);
    if (this.ours || seen || !P.alive) return false;
    /* he keeps him down behind his wall: through it nothing goes */ if (this.ways.pin && f === P && this.w.wall(from, P.chest(b)) && this.w.wall(from, P.eyes(b))) return false;
    d.subVectors(this.mark, from).normalize();
    P.chest(b).sub(from);
    const t = b.dot(d);
    if (t < 0.3) return false;
    const gap = b.addScaledVector(d, -t).length();
    return gap < 1.8 && (f !== P || gap > 0.3) && this.w.fair.shot(this.s, P) > 0;
  }
  private show(kind: Sign['kind'], at: V3, secs: number) {
    this.sign = { kind, who: this.s, at, k: 0, till: this.w.time() + secs };
  }
  /** Out of cover, gun up where everybody can see it, a breath, a few shots, and down again. */
  private *shoot(k: Known): Deed {
    const w = this.w,
      s = this.s,
      q = this.spot,
      f = k.foe,
      me = f === w.fighters.player,
      out = q?.kind === 'side' && q.peek;
    this.doing = 'shoot';
    if (this.ours === false && me) this.show('aim', s.position, 6);
    const aim = () => {
        if (this.sees(f)) f.chest(this.mark);
        else this.mark.copy(k.at).setY(k.at.y + 1.05);
        if (this.ways.turn) this.behind(this.mark);
        s.aim(this.mark);
      },
      G = f.beast ? undefined : this.ways.glass,
      pin = this.ways.pin ?? 0,
      down = () => this.nerve < 0.25 || w.time() < this.duckT || w.time() - this.hitT < 0.5 || !f.alive;
    s.low(false);
    if (out) {
      if (flat(q.peek!, q) < 0.55) s.lean(q.side > 0 ? -1 : 1);
      else yield* this.walk([q.peek!], { run: false, facing: k.at, until: down });
      this.goal = null;
    } else if (!q) s.low(this.role !== 'press' && !f.beast);
    const began = w.time(),
      bursts = G ? 3 : (pin ? 2 : 1) + Math.floor(w.random() * (0.8 + s.skill) + 0.5),
      was = V();
    let shotT = -9;
    for (let n = 0; n < bursts && !down(); n++) {
      const tell = (G ? G.glint : n ? 0.4 + w.random() * 0.4 : 0.75 + w.random() * 0.35) * w.rules.react;
      if (G) {
        /* between two shots somebody else may aim */ if (n) {
          w.fair.free(s);
          s.glint = 0;
          this.sign = null;
          const next = shotT + G.every[0] + w.random() * (G.every[1] - G.every[0]) - tell;
          while (w.time() < next && !down()) {
            aim();
            yield;
          }
          if (down() || !w.fair.ask(s, f)) break;
          if (me) this.show('aim', s.position, 8);
        }
        if (!(yield* this.through(G, f, k, tell, was, aim, down))) break;
      }
      const t = w.time();
      while (!G && (w.time() - t < tell || ((s.steady < 0.6 || (pin && Math.abs(this.lag) > 0.35)) && w.time() - t < tell + (pin ? 4 : 1)))) {
        aim();
        const up = Math.min(1, (w.time() - t) / tell);
        if (this.sign) this.sign.k = up;
        if (down()) break;
        yield;
      }
      if (down()) break;
      s.eyes(a);
      const seen = this.sees(f);
      if (!seen && (G || w.time() - k.t > (this.ours ? 2.5 : pin || 7) || (n > 0 && !pin))) break;
      if (!this.lane(a, this.mark)) {
        this.shut++;
        yield* this.wait(0.5);
        if (n) break;
        continue;
      }
      const g = s.gun,
        shots =
          G || g.fire === 'bolt' || g.fire === 'pump'
            ? 1
            : g.fire === 'single'
              ? 1 + Math.floor(w.random() * 2)
              : this.ways.row
                ? this.ways.row[0] + Math.floor(w.random() * (this.ways.row[1] - this.ways.row[0] + 1))
              : g.kind === 'machine'
                ? 5 + Math.floor(w.random() * 5)
                : 2 + Math.floor(w.random() * 3),
        gap = g.fire === 'single' ? 0.3 + w.random() * 0.25 : g.gap;
      for (let i = 0; i < shots && s.rounds > 0 && !down(); i++) {
        aim();
        yield* this.wait(Math.max(0.5, g.gap + 0.2), () => s.ready);
        if (!s.ready) {
          /* the wall is before his barrel here */ if (q && s.rounds > 0 && !s.loading) {
            this.bad.push({ x: q.x, z: q.z, r: 1, t: w.time() + 10 });
            this.spot = null;
            n = bursts;
          }
          break;
        }
        if (!this.lane(s.eyes(a), this.mark) || this.stray(a, f) || (G && s.glint! < 1)) break;
        const l = s.shoot(this.trails ? 0 : this.sees(f) ? w.fair.shot(s, f, G && this.sure(G, f, was), this.ways.free) : w.fair.wild(s), me && w.fair.warns);
        shotT = w.time();
        this.shut = 0;
        if (me && l?.who === f && l.struck) w.fair.from = { kind: 'hit', who: s, at: V().copy(s.position), k: 1, till: w.time() + 1.6 };
        if (i < shots - 1) yield* this.wait(gap);
      }
      if (s.rounds <= 0 || w.time() - began > (G ? 12 : pin ? 7 : 4)) break;
      yield;
    }
    this.sign = null;
    if (G) s.glint = 0;
    w.fair.free(s);
    s.aim(null);
    s.lean(0);
    this.rest = w.time() + (1.3 + w.random() * 1.9) * (1.25 - 0.5 * s.skill) * (this.ways.rest ?? 1) * (this.ours && w.guarded() ? 0.5 : 1);
    if (out && flat(s.position, q) > 0.5) yield* this.walk([q], { run: false, facing: k.at });
    s.low(this.role !== 'press' && !f.beast);
    this.doing = 'fight';
    if (!q) this.noCover = Math.min(this.noCover, w.time() + w.random() * 2);
  }
  /** He brings his long barrel round, and only when it lies on him does the glass begin to glint, for `tell` s; if it falls behind he begins again. Behind a corner he waits for him a little longer. False: no shot. */
  private *through(G: Glass, f: Fighter, k: Known, tell: number, was: V3, aim: () => void, down: () => boolean): Deed<boolean> {
    const w = this.w,
      s = this.s,
      from = w.time();
    for (let t = from; !down() && w.time() - from < tell + G.hold + 6; ) {
      aim();
      const on = Math.abs(this.lag) < ON && s.steady >= 0.6;
      if (!on) t = w.time();
      const gone = w.time() - t,
        up = Math.min(1, gone / tell);
      if (!gone) was.copy(this.sees(f) ? f.position : k.at);
      s.glint = up;
      if (this.sign) this.sign.k = up;
      if (on && gone >= tell && this.sees(f)) return true;
      if (gone > tell + G.hold) break;
      yield;
    }
    return false;
  }
  /** What the shot through his glass is worth: little up close, and next to nothing after a few steps since the glint began. */
  private sure(G: Glass, f: Fighter, was: V3) {
    const k = Math.min(1, flat(f.position, was) / G.moved[0]);
    return G.hit * (1 - k * (1 - G.moved[1])) * (flat(f.position, this.s.position) < G.near[0] ? G.near[1] : 1);
  }
  private *load(): Deed {
    const s = this.s;
    s.lean(0);
    s.low(true);
    s.aim(null);
    if (!s.loading) {
      this.say('loading');
      yield* this.wait(0.4);
      s.reload();
    }
    yield* this.wait(9, () => !s.loading);
  }
  /** He is alone, under fire, and has had enough: one man in a fight, and only in every second one. */
  private tired() {
    const w = this.w,
      s = this.s,
      q = this.squad,
      l = q.up,
      P = w.fighters.player;
    if (!w.rules.giveUp || q.gave || this.ours || s.post || !(s as Tired).surrender || q.most < 3 || l.length > 2) return false;
    if (flat(s.position, P.position) > 30 || l.some((m) => m !== this && flat(m.s.position, s.position) < 12)) return false;
    q.gave = true;
    return w.random() < 0.5;
  }
  /** Away from the player and behind something, for good. */
  private *giveUp(): Deed {
    const w = this.w,
      s = this.s as Tired,
      P = w.fighters.player,
      p = P.position,
      l = flat(s.position, p) || 1,
      u = (s.position.x - p.x) / l,
      v = (s.position.z - p.z) / l;
    s.low(true);
    s.aim(null);
    const o = (yield* this.answer(
      w.ground.places(s.position, 45, 1, (x, y, z, cost) => {
        const n = Math.hypot(x - s.position.x, z - s.position.z);
        if (n < 8 || (x - s.position.x) * u + (z - s.position.z) * v < n * 0.15) return -1e9;
        return (w.ground.wall(p.x, p.y + 1.6, p.z, x, y + LOW, z) ? 12 : 0) + Math.min(n, 30) * 0.4 - cost * 0.05;
      }),
    ))?.[0];
    if (!o) return;
    this.say('give_up');
    w.fair.free(s);
    this.squad.lose(this);
    s.surrender!(o.way, P);
    yield;
  }
  canToss(at: V3) {
    const s = this.s,
      l = flat(at, s.position);
    if (l < 11 || l > 30 || !this.w.ground.stands(s.position)) return false;
    a.copy(s.position);
    a.y += 1.8;
    b.set((at.x - a.x) / l, 1, (at.z - a.z) / l)
      .multiplyScalar(4)
      .add(a);
    return !this.w.wall(a, b);
  }
  private *toss(k: Known): Deed {
    const s = this.s,
      w = this.w,
      far = 1.4 + w.random() * 1.6,
      r = w.random() * 6.28,
      at = k.anchor.clone();
    /* beside him: it drives him out, it does not kill him at once */ at.x += Math.sin(r) * far;
    at.z += Math.cos(r) * far;
    this.say('grenade');
    this.show('grenade', at, 4);
    s.low(false);
    s.look(at);
    /* what he has called he does, but for a wall of bullets */ yield* this.wait(1.1, () => this.nerve < 0.05);
    if (this.nerve >= 0.05 && s.grenades > 0) s.throw(at);
    yield* this.wait(0.9);
    s.low(true);
    this.rest = w.time() + 1.5;
  }
  private *flee(p: V3): Deed {
    this.doing = 'flee';
    const w = this.w,
      s = this.s,
      q = (yield* this.answer(
        w.ground.places(s.position, 13, 1, (x, y, z, c) => {
          const l = Math.hypot(x - p.x, z - p.z);
          return Math.min(l, 10) - c * 0.35 + (l > 3 && w.ground.wall(p.x, p.y + 0.3, p.z, x, y + LOW, z) ? 5 : 0);
        }),
      ))?.[0];
    this.spot = null;
    if (q) yield* this.walk(q.way);
    s.low(true);
    yield* this.wait(1.2);
    this.doing = 'fight';
  }
  /** Pushed into a car or between boxes no way leads out: he climbs to the nearest place from which there is one. */
  private *out(k: Known): Deed {
    const s = this.s,
      p = s.position,
      [q] =
        (yield* this.answer(
          this.w.ground.places(k.at, 60, 1, (x, y, z) => {
            const l = Math.hypot(x - p.x, z - p.z);
            return l < 5 && Math.abs(y - p.y) < 1.2 ? -l : -1e9;
          }),
        )) ?? [];
    if (!q || (yield* this.walk([q], { run: false }))) return;
    p.set(q.x, q.y, q.z);
    this.stuck = 0;
  }
  /** Shut in somewhere without a way out: while nobody looks he comes from another side. */
  private *free(): Deed {
    const w = this.w,
      s = this.s,
      c = w.camera(),
      P = w.fighters.player,
      hid = (p: V3) => {
        if (!c) return true;
        a.copy(p);
        a.y += 1.2;
        b.subVectors(a, c.p);
        return b.dot(c.d) < 0.4 * b.length() || w.wall(c.p, a);
      };
    if (!hid(s.position) || flat(s.position, P.position) < 14) {
      yield* this.wait(1.5);
      return;
    }
    const q =
      (yield* this.answer(
        w.ground.places(P.position, 60, 12, (x, _y, z) => {
          const l = Math.hypot(x - P.position.x, z - P.position.z);
          return l < 20 ? -1e9 : -Math.abs(l - 28) + w.random() * 6;
        }),
      )) ?? [];
    for (const o of q) {
      const p = V(o.x, o.y, o.z);
      if (hid(p)) {
        s.position.copy(p);
        this.stuck = 0;
        this.spot = null;
        return;
      }
    }
    yield* this.wait(2);
  }

  // ---- before and after ----
  /** He has lost him: gun up, slowly from place to place, first where nobody has looked yet. */
  private *search(): Deed {
    this.doing = 'search';
    const w = this.w,
      s = this.s;
    this.spot = null;
    s.lean(0);
    if (this.ours) {
      s.low(true);
      while (this.squad.phase === 'search') yield;
      return;
    }
    if (this.ways.goes === 'never') return yield* this.watch();
    yield* this.wait(0.3 + w.random() * 2.2);
    while (this.squad.phase === 'search') {
      const j = this.squad.next(this),
        q = j && (yield* this.answer(j))?.[0];
      if (!q) {
        yield* this.wait(1);
        continue;
      }
      s.low(false);
      const ok = yield* this.walk(q.way, { run: q.way.length > 0 && flat(s.position, q) > 26, until: () => this.squad.phase !== 'search' });
      if (ok) this.squad.searched(q.x, q.z);
      const y = s.yaw;
      for (const o of [0.9, -0.9]) {
        s.look(V(s.position.x + Math.sin(y + o) * 6, s.position.y + 1.4, s.position.z + Math.cos(y + o) * 6));
        if (yield* this.wait(0.9, () => this.squad.phase !== 'search')) break;
      }
    }
  }
  /** He leaves the searching to the others and keeps his eyes on the place; after a while he goes where he can see it from afar, if nobody has given him a post. */
  private *watch(): Deed {
    const w = this.w,
      s = this.s,
      least = this.ways.least ?? 0,
      over = () => this.squad.phase !== 'search';
    s.low(false);
    while (!over()) {
      const k = this.squad.main;
      if (k) s.look(k.at);
      if (yield* this.wait(7 + w.random() * 5, over)) return;
      if (!k || s.post || flat(s.position, k.at) < least) continue;
      const r = yield* this.answer(w.ground.way(s.position, k.at)),
        eye = V(k.at.x, k.at.y + TALL, k.at.z);
      if (r?.way.length) yield* this.walk(r.way, { run: false, until: () => over() || flat(s.position, k.at) < least || !w.wall(s.eyes(a), eye) });
    }
  }
  /** Something was there: he looks, goes there, looks round, and goes back. */
  private *look(): Deed {
    this.doing = 'look';
    const w = this.w,
      s = this.s;
    this.say('who');
    while (this.heard) {
      const p = this.heard;
      this.heard = null;
      s.look(p.clone().setY(p.y + 1.4));
      if (yield* this.wait(1 + w.random() * 0.6, () => !!this.heard)) continue;
      const first = !this.squad.men.some((m) => m !== this && m.able && m.doing === 'look' && m.goal && flat(m.goal, p) < 5);
      if (!first) {
        yield* this.wait(3, () => !!this.heard);
        continue;
      }
      const r = yield* this.answer(w.ground.way(s.position, p));
      if (r?.way.length) yield* this.walk(r.way, { run: false, until: () => !!this.heard || flat(s.position, p) < 1.8 });
      for (let i = 0; i < 3 && !this.heard; i++) {
        const y = s.yaw + 1.7 + w.random() * 1.4;
        s.look(V(s.position.x + Math.sin(y) * 6, s.position.y + 1.4, s.position.z + Math.cos(y) * 6));
        yield* this.wait(1.3 + w.random(), () => !!this.heard);
      }
    }
    s.look(null);
    this.doing = '';
  }
  private *rounds(): Deed {
    this.doing = 'round';
    const s = this.s,
      w = this.w;
    s.low(false);
    s.aim(null);
    for (;;) {
      const q = this.round.length ? this.round[(this.i = this.i % this.round.length)] : this.home;
      if (flat(s.position, q) > 1) {
        const r = yield* this.answer(w.ground.way(s.position, V(q.x, s.position.y, q.z)));
        yield* this.walk(r && r.left < 3 && r.way.length ? r.way : [q], { run: false });
      }
      const y = q.yaw ?? s.yaw,
        t = (this.until = w.time() + (q.wait ?? 3 + w.random() * 3));
      while (w.time() < t) {
        const o = y + (w.random() - 0.5) * 1.4;
        s.look(V(s.position.x + Math.sin(o) * 6, s.position.y + 1.4, s.position.z + Math.cos(o) * 6));
        yield* this.wait(Math.min(t - w.time(), 2 + w.random() * 2));
      }
      this.i++;
    }
  }
  /** A friend without a fight: whoever leads him walks him. */
  private *stand(): Deed {
    this.doing = '';
    while (!this.awake) yield;
  }
}
