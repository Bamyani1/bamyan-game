import type { Fighter, Side } from '../types';
import { turn, View } from './ground';
import type { Mind } from './mind';
import { V, flat, type Stage, type V3 } from './stage';

/** What a squad knows of one of the others: where he was seen or heard last, never where he really is. */
export interface Known {
  foe: Fighter;
  at: V3;
  vel: V3;
  /** when that was */ t: number;
  /** somebody sees him now */ seen: boolean;
  /** since when he has stayed within a few steps, and where */ still: number;
  anchor: V3;
  /** what he sees from there */ view: View;
}
export type Role = 'hold' | 'near' | 'flank' | 'toss' | 'back' | 'press';
const CALL = 45;

/** Up to eight men who talk to each other. They share what they know and divide the work: some keep him down, one goes round, nobody goes alone at a gun. */
export class Squad {
  men: Mind[] = [];
  readonly known = new Map<Fighter, Known>();
  phase: 'calm' | 'fight' | 'search' = 'calm';
  /** the most they ever were */ most = 0;
  /** Without a leader they hesitate until then. */ shaken = -9;
  leader: Mind | null = null;
  since = 0;
  retreated = false;
  private planT = 0;
  private flankT = 0;
  private pushT = 0;
  private tossT = 0;
  private pressT = 0;
  /** when one of the others shot last */ shotT = -99;
  private seenAt: { x: number; z: number }[] = [];
  lostT = 0;
  /** somebody has got to where he was last */ private there = false;
  private helped = false;
  /** one of them has thought about giving up */ gave = false;
  private seenT: number[] = [];
  private downT = -99;
  /** who fell without a sound, when the others miss him, and who goes to look */ private lost: { m: Mind; t: number; by: Mind | null } | null = null;
  private searchT = 0;
  /** when somebody was last sent forward */ private sentT = 0;
  constructor(
    readonly w: Stage,
    readonly side: Side,
    readonly name: string,
  ) {}
  get up() {
    return this.men.filter((m) => m.able);
  }
  get awake() {
    return this.phase !== 'calm';
  }
  middle(o: V3) {
    const l = this.up;
    o.set(0, 0, 0);
    for (const m of l) o.add(m.s.position);
    return l.length ? o.divideScalar(l.length) : o;
  }
  add(m: Mind, leader = false) {
    this.men.push(m);
    this.most = Math.max(this.most, this.men.length);
    if (leader || !this.leader) this.leader = m;
  }
  drop(m: Mind) {
    const i = this.men.indexOf(m);
    if (i >= 0) this.men.splice(i, 1);
    if (this.leader === m) this.fell(m);
  }

  // ---- what they know ----
  /** Somebody saw or heard him there. `exact`: with his own eyes. */
  learn(foe: Fighter, at: V3, exact: boolean) {
    const now = this.w.time();
    let k = this.known.get(foe);
    if (!k) this.known.set(foe, (k = { foe, at: at.clone(), vel: V(), t: now, seen: exact, still: now, anchor: at.clone(), view: new View(this.w.ground) }));
    if (!exact && k.seen) return k;
    k.at.copy(at);
    k.t = now;
    if (exact) {
      k.seen = true;
      k.vel.copy(foe.velocity);
    }
    if (flat(k.at, k.anchor) > 3) {
      k.anchor.copy(k.at);
      k.still = now;
    }
    k.view.set(at.x, at.y + 1.55, at.z);
    return k;
  }
  /** One calls out, and those within earshot take up the fight. */
  call(by: Mind | null, foe: Fighter, at: V3, exact = true) {
    this.learn(foe, at, exact);
    const was = this.phase;
    if (was !== 'fight') {
      this.phase = 'fight';
      if (was === 'calm') this.since = this.w.time();
      this.planT = 0.5;
    }
    const o = by?.s.position ?? at;
    for (const m of this.men) if (m.able && !m.awake && (m === by || flat(m.s.position, o) < CALL)) m.wake(m === by ? 0 : 0.25 + this.w.random() * 0.6);
  }
  /** The one they fight first: whom somebody sees, else the latest. */
  get main(): Known | null {
    let b: Known | null = null,
      s = -1e9;
    for (const k of this.known.values()) {
      if (!k.foe.alive) continue;
      const v = k.t + (k.seen ? 5 : 0) + (k.foe === this.w.fighters.player ? 1 : 0);
      if (v > s) {
        s = v;
        b = k;
      }
    }
    return b;
  }
  fell(m: Mind) {
    const now = this.w.time(),
      led = m === this.leader,
      dist = (o: Mind) => flat(o.s.position, m.s.position);
    if (led) this.leader = this.up[0] ?? null;
    if (this.phase === 'calm' && this.w.rules.miss && this.lost?.m !== m) this.lost = { m, t: now + this.w.rules.miss, by: null };
    if (this.phase !== 'fight' || !this.leader) return;
    if (led) this.shaken = now + 5;
    const by = this.up.filter((o) => dist(o) < 15).sort((p, q) => dist(p) - dist(q))[0] ?? (led ? this.leader : null);
    if (!by || (!led && now < this.downT + 10)) return;
    this.downT = now;
    by.say('down', 0.5);
  }
  /** He has given up: nobody says a word about it. */
  lose(m: Mind) {
    if (m === this.leader) this.leader = this.up.find((o) => o !== m) ?? null;
  }
  /** Not more than two in three seconds say that they see him. */
  may(now: number) {
    this.seenT = this.seenT.filter((t) => now - t < 3);
    return this.seenT.length < 2 && !!this.seenT.push(now);
  }
  update(dt: number) {
    const now = this.w.time();
    if (this.leader && !this.leader.s.alive) this.fell(this.leader);
    for (const k of [...this.known.values()]) {
      if (!k.foe.alive) {
        this.known.delete(k.foe);
        if (k.foe.beast && this.phase === 'fight' && !this.known.size) this.comb(k.at, now);
        continue;
      }
      k.seen = false;
    }
    for (const m of this.men)
      if (m.awake && m.able) for (const t of m.senses.traces.values()) if (t.sees && t.sure >= 1) this.learn(t.foe, t.foe.position, true);
    for (const k of this.known.values())
      if (!k.seen && now - k.t < 0.9 && k.foe.alive) {
        /* they guess for a moment where he runs */ k.at.addScaledVector(k.vel, dt * 0.7);
      }
    if (this.phase === 'calm') return this.miss(now);
    this.lost = null;
    const k = this.main,
      last = k ? now - k.t : 1e9;
    /* friends do not search, they go on with the hero */ if (this.side === 'us' && last > 8) return this.end();
    if (this.phase === 'fight' && last > 6.5 && this.side !== 'us') {
      this.phase = 'search';
      this.lostT = now;
      this.searchT = now + 5;
      this.there = false;
      this.seenAt = [];
      if (k) (this.up[0] ?? null)?.say('lost_him');
    } else if (this.phase === 'search') {
      if (now > this.searchT) {
        this.searchT = now + 9;
        const l = this.up.filter((m) => m.awake);
        l[Math.floor(this.w.random() * l.length)]?.say('search');
      }
      if (k && last < 1) {
        this.phase = 'fight';
        if (k.foe !== this.w.fighters.player) this.up.find((m) => m.sees(k.foe))?.say(k.foe.beast ? 'wolf' : 'seen');
      } else if (!k || (!this.w.rules.hot && now - this.lostT > this.w.rules.hunt * (this.there ? 1 : 2.5))) this.end();
      else if (!this.there && this.up.some((m) => flat(m.s.position, k.at) < 14)) {
        /* only now they begin to count */ this.there = true;
        this.lostT = now;
      }
    }
    if ((this.planT -= dt) <= 0) {
      this.planT = 0.7 + this.w.random() * 0.4;
      if (this.phase === 'fight' && k && !k.foe.beast) this.plan(k, now);
    }
  }
  /** Nobody answers: the nearest one goes there, and from the moment he stands before him all of them search. */
  private miss(now: number) {
    const l = this.lost;
    if (!l || now < l.t) return;
    const p = l.m.s.position,
      by = l.by?.able ? l.by : this.up.filter((m) => !m.ours && flat(m.s.position, p) < 25).sort((a, b) => flat(a.s.position, p) - flat(b.s.position, p))[0];
    if (!by) return;
    if (flat(by.s.position, p) < 2.6 && l.by && now > l.t + 1.5) {
      this.lost = null;
      by.say('down');
      this.learn(this.w.fighters.player, p, false);
      this.phase = 'search';
      this.since = this.lostT = now;
      this.searchT = now + 4;
      this.there = true;
      this.seenAt = [];
      for (const m of this.up) m.wake(m === by ? 0.3 : 0.8);
      return;
    }
    if (l.by === by && by.doing === 'look') return;
    l.by = by;
    by.hear(p, 40, null);
  }
  /** The wolf has got away: somebody has sent him, so they search round there. */
  private comb(at: V3, now: number) {
    this.learn(this.w.fighters.player, at, false).t = now - 1.5;
    this.phase = 'search';
    this.lostT = now;
    this.searchT = now + 3;
    this.there = true;
    this.seenAt = [];
  }
  /** `by` has heard this one go down: he looks for him first. */
  missed(m: Mind, by: Mind) {
    if (this.phase === 'calm') this.lost = { m, t: this.w.time() + 0.5, by };
  }
  /** Over: they go home. */
  end() {
    if (this.phase !== 'calm') this.up[0]?.say('clear');
    this.phase = 'calm';
    this.sentT = 0;
    this.known.clear();
    for (const m of this.men) m.calm();
  }

  // ---- who does what ----
  private plan(k: Known, now: number) {
    const w = this.w,
      l = this.up.filter((m) => m.awake),
      n = this.up.length;
    if (!l.length) return;
    const count = (r: Role) => l.filter((m) => m.role === r).length,
      still = now - k.still,
      firm = now > this.shaken,
      goes = (m: Mind) => m.ways.goes !== 'never' && (m.ways.goes !== 'last' || n === 1),
      first = (m: Mind) => m.ways.goes === 'first',
      ahead = (p: Mind, q: Mind) => +first(q) - +first(p);
    if (this.side !== 'them') return;
    if (n <= this.most / 2 && this.most > 3 && !this.helped) {
      this.helped = true;
      l[0].say('help');
    }
    if (w.rules.back && !this.retreated && this.most > 2 && n <= Math.max(1, this.most * 0.34)) {
      this.retreated = true;
      this.pushT = now + 12;
      l[0].say('back');
      for (const m of l) if (m.ways.goes !== 'never') m.take('back');
      return;
    }
    /* the last ones do not hide for ever: after a while they come again, one by one */ if (!firm || (this.retreated && now < this.pushT)) return;
    const busy = l.some((m) => m.role !== 'hold' || m.goal);
    if (busy || !this.sentT) this.sentT = now;
    else if (n > 1 && now - this.sentT > 12) {
      this.sentT = now;
      (this.leader?.awake ? this.leader : l[0]).say('hold');
    }
    const free = l.filter((m) => m.role === 'hold' && m.nerve > 0.5 && m.settled && now > m.stayT);
    /* he does not shoot back, and from where they stand they do not get him: one goes up to him, soon if he has no gun, later if he had one */ const dull =
        Math.min(still, now - Math.max(this.since, this.shotT, this.pressT)),
      long = this.shotT > this.since ? 20 : 9;
    if (!count('press') && (dull > long + 9 || (dull > long && now - w.fair.hitT(k.foe) > long))) {
      const m = l
        .filter((q) => q.role === 'hold' && q.nerve > 0.5 && now > q.stayT && goes(q))
        .sort((p, q) => ahead(p, q) || flat(p.s.position, k.at) - flat(q.s.position, k.at))[0];
      if (m) {
        this.pressT = now;
        m.take('press');
        return;
      }
    }
    /* he sits behind the same wall for long */ if (w.rules.grenades && still > 8 && now > this.tossT) {
      const m = free.find((q) => q.s.grenades > 0 && q.canToss(k.anchor));
      if (m && !this.men.some((q) => q.able && flat(q.s.position, k.anchor) < 8)) {
        this.tossT = now + 16 + w.random() * 6;
        m.take('toss');
        return;
      }
    }
    const from = this.bearing(k),
      quick = free.some(first),
      /* a guard who stands at his side already does not keep the runner from going */ round = l.filter((m) => (!quick || first(m)) && (m.role === 'flank' || m.off(k, from) > 0.95)).length;
    /* with a runner it comes sooner, and he goes alone too */ if (
      w.rules.flank &&
      (n >= 3 || quick) &&
      round < (n >= 6 ? 2 : 1) &&
      still > (quick ? 2.5 : 4) &&
      now - this.since > (quick ? 3 : 5) &&
      now > this.flankT
    ) {
      /* the outermost one, for he has the shortest way */ const m = free
        .filter((q) => q.s.press > 0.15 && (first(q) || (n >= 3 && q !== this.leader)) && q.off(k, from) < 0.95 && goes(q) && !(first(q) && q.there(k)))
        .sort((p, q) => ahead(p, q) || q.off(k, from) - p.off(k, from))[0];
      if (m) {
        this.flankT = now + (first(m) ? 8 : 11);
        m.take('flank');
        return;
      }
    }
    if (now > this.pushT && !count('near') && (this.retreated || quick || (n >= 2 && w.fair.aiming(k.foe) > 0))) {
      const m = free
        .filter((q) => q.s.press > 0.25 && goes(q) && (first(q) ? n === 1 : n >= 2 || this.retreated) && flat(q.s.position, k.at) > q.best + (this.retreated ? 0 : first(q) ? 3 : 7))
        .sort((p, q) => ahead(p, q) || flat(q.s.position, k.at) - flat(p.s.position, k.at))[0];
      if (m) {
        this.pushT = now + 4 + w.random() * 4;
        m.take('near');
      }
    }
  }
  /** From where most of them face him. */
  bearing(k: Known) {
    let u = 0,
      v = 0;
    for (const m of this.up)
      if (m.role !== 'flank') {
        const l = flat(m.s.position, k.at) || 1;
        u += (m.s.position.x - k.at.x) / l;
        v += (m.s.position.z - k.at.z) / l;
      }
    return Math.atan2(u, v);
  }
  /** Places others stand on or go to. */
  taken(but: Mind) {
    const o: { x: number; z: number; r: number }[] = [];
    for (const m of this.men)
      if (m !== but && m.able) {
        const p = m.spot ?? m.s.position;
        o.push({ x: p.x, z: p.z, r: 1.5 });
      }
    return o;
  }
  /** Where he looks for him next: near the last place, first where nobody has been. */
  next(m: Mind) {
    const k = this.main,
      w = this.w,
      now = w.time();
    if (!k) return null;
    const r = this.there ? Math.min(26, 7 + (now - this.lostT) * 0.8) : 9,
      c = k.at;
    return w.ground.places(m.s.position, 170, 6, (x, _y, z, cost) => {
      const d = Math.hypot(x - c.x, z - c.z);
      if (d > r) return -1e9;
      let s = -d * 0.12 - Math.min(cost, 60) * 0.05;
      for (const q of this.seenAt) if (Math.hypot(q.x - x, q.z - z) < 6) s -= 4;
      for (const q of this.men) if (q !== m && q.able && flat(q.goal ?? q.s.position, { x, z }) < 7) s -= 3;
      return s + ((x * 7.3 + z * 3.1) % 1);
    });
  }
  searched(x: number, z: number) {
    this.seenAt.push({ x, z });
  }
  /** How far round from the others he stands already. */
  static off(at: { x: number; z: number }, k: Known, from: number) {
    return Math.abs(turn(Math.atan2(at.x - k.at.x, at.z - k.at.z) - from));
  }
}
