import type { Fighter, Sign, Soldier, Stage } from './stage';
import { RULES, V, flat } from './stage';
import { clamp } from './ground';
import { MOST, ways } from '../kinds';
import type { Blow } from '../types';

/** Chance of a hit by distance, after Uncharted 2: sure at arm's length, one in three at 20 m, nearly none at 60. */
const FAR: [number, number][] = [
  [0, 0.9],
  [4, 0.85],
  [8, 0.55],
  [12, 0.43],
  [20, 0.32],
  [35, 0.2],
  [60, 0.06],
  [90, 0.02],
];
const byDistance = (d: number) => {
  for (let i = 1; i < FAR.length; i++)
    if (d < FAR[i][0]) {
      const [a, p] = FAR[i - 1],
        [b, q] = FAR[i];
      return p + ((q - p) * (d - a)) / (b - a);
    }
  return 0.02;
};
const a = V(),
  b = V();
interface Bare {
  /** seconds in sight of somebody */ open: number;
  hidden: number;
  shots: number;
  hitT: number;
}

/** Keeps a fight fair: how many aim at one man, and which of their shots may meet him. All the others go by, close enough to be heard. */
export class Fair {
  private aimers = new Map<Fighter, Set<Soldier>>();
  private bare = new Map<Fighter, Bare>();
  private oursT = -9;
  /** how many of the friends' last shots hit, about 25 of them */ private rate = 0.1;
  /** the enemies of this fight, and how many of them the friends brought down */ private they = new Set<Fighter>();
  private ended = 0;
  /** seconds of `rules.warn` he has had; -1: nobody has shot at him yet */ private warned = -1;
  /** where the last hit on the player came from */ from: Sign | null = null;
  constructor(private w: Stage) {}
  private state(f: Fighter) {
    let b = this.bare.get(f);
    if (!b) this.bare.set(f, (b = { open: 0, hidden: 9, shots: 0, hitT: -9 }));
    return b;
  }
  /** Who may aim now. */
  ask(s: Soldier, f: Fighter) {
    let q = this.aimers.get(f);
    if (!q) this.aimers.set(f, (q = new Set()));
    for (const o of q) if (!o.alive || o.resting) q.delete(o);
    if (q.has(s)) return true;
    const most = f === this.w.fighters.player ? this.w.rules.most : 2;
    if (q.size >= most) return false;
    q.add(s);
    return true;
  }
  free(s: Soldier) {
    for (const q of this.aimers.values()) q.delete(s);
  }
  aiming(f: Fighter) {
    return this.aimers.get(f)?.size ?? 0;
  }
  /** When somebody last hit him. */ hitT(f: Fighter) {
    return this.state(f).hitT;
  }
  /** Seconds he has been in sight of somebody. */
  open(f: Fighter) {
    return this.state(f).open;
  }
  /** Their shots are still a warning. */ get warns() {
    return this.warned >= 0 && this.warned < this.w.rules.warn;
  }
  /** Told each frame who is in sight of the other side. */
  update(dt: number, seen: Set<Fighter>) {
    for (const f of this.w.fighters.list) {
      const b = this.state(f);
      if (seen.has(f)) {
        if (b.hidden > 0.7) {
          b.open = 0;
          b.shots = 0;
        }
        b.hidden = 0;
        b.open += dt;
      } else b.hidden += dt;
    }
    /* only then they begin to find their aim */ if (this.warns && seen.has(this.w.fighters.player)) {
      this.warned += dt;
      this.state(this.w.fighters.player).open = 0;
    }
    for (const f of seen) if (f.side === 'them') this.they.add(f);
    if (this.they.size && ![...this.they].some((f) => f.alive)) this.over();
    for (const f of this.bare.keys())
      if (!this.w.fighters.list.includes(f)) {
        this.bare.delete(f);
        this.aimers.delete(f);
      }
  }
  over() {
    this.they.clear();
    this.ended = 0;
    this.rate = 0.1;
    this.warned = -1;
  }
  private count(hit: boolean) {
    this.rate += (+hit - this.rate) * 0.04;
  }
  /** A shot at somebody he does not see: how far beside. */
  wild(s: Soldier) {
    if (s.side === 'us') this.count(false);
    return 0.5 + this.w.random() * 0.8;
  }
  /** May a friend bring this one down? Only a few of them, never the last one, and never the one the player has before his gun. */
  spare(f: Fighter) {
    const w = this.w;
    if (f.side !== 'them') return false;
    if (f === w.aimed || this.ended + 1 > this.they.size * w.rules.ends || ![...this.they].some((o) => o !== f && o.alive)) return true;
    const c = w.camera();
    if (!c) return false;
    f.chest(a).sub(c.p);
    const t = a.dot(c.d);
    return t > 0 && a.addScaledVector(c.d, -t).length() < 1.3;
  }
  /** One more hit of this friend would end him, and may not. */ beaten(s: Soldier, f: Fighter) {
    return ((f as { health?: number }).health ?? 1e9) <= s.gun.damage * 1.1 * this.w.rules.wound && this.spare(f);
  }
  /** What a blow leaves him who had so much; whom a friend must not bring down keeps a last bit. */
  left(f: Fighter, had: number, takes: number, by: Fighter | null) {
    if (by?.side !== 'us' || by === this.w.fighters.player || f.side !== 'them') return had - takes;
    const health = had - takes * this.w.rules.wound;
    if (health > 0) return health;
    if (this.spare(f)) return 1;
    this.ended++;
    return health;
  }
  /** What a blow of theirs takes from the player. */ takes(b: Blow) {
    const { harm } = this.w.rules,
      w = ways(b.by as Soldier | null).wound;
    return w ? Math.min(MOST, (w * harm) / RULES.harm) : b.damage * harm;
  }
  /** In the player's picture? */
  shown(s: Soldier) {
    const c = this.w.camera();
    if (!c) return true;
    a.copy(s.position).sub(c.p);
    a.y += 1.2;
    return a.dot(c.d) > a.length() * 0.62;
  }
  /** Something stands before his legs: he has got behind a cart, though his head still looks over it. */
  private covered(s: Soldier, f: Fighter) {
    return this.w.wall(s.eyes(a), b.copy(f.position).setY(f.position.y + 0.45));
  }
  /** × chance of a hit: a man in the dark, and one who stands before the low sun. */
  private sharp(s: Soldier, f: Fighter) {
    return (0.5 + 0.5 * clamp(f.lit, 0, 1)) * (1 - 0.5 * this.w.air.glare(s, f.position));
  }
  /** The next shot of this man: 0 lets it fly true, otherwise so many metres beside him. `sure`: his own chance, instead of the one by distance; `free`: × it as long as nothing hides the other one's legs. */
  shot(s: Soldier, f: Fighter, sure?: number, free = 1) {
    const w = this.w,
      b = this.state(f),
      now = w.time(),
      d = flat(s.position, f.position),
      beside = () => 0.4 + w.random() * 0.7 + d * 0.008;
    b.shots++;
    if (s.side === 'us') {
      /* one more hit would end him: then they only keep him down */ if (
        this.rate > w.rules.mates * 0.19 ||
        now - this.oursT < 0.25 ||
        this.beaten(s, f) ||
        w.random() > (0.7 + 0.8 * s.skill) * (0.35 + byDistance(d)) * w.rules.mates * this.sharp(s, f)
      ) {
        this.count(false);
        return beside();
      }
      this.oursT = now;
      this.count(true);
      return 0;
    }
    const me = f === w.fighters.player,
      shown = !me || d < 6 || this.shown(s),
      v = Math.hypot(f.velocity.x, f.velocity.z);
    if (me && this.warned < 0) this.warned = 0;
    if ((me && this.warns) || b.shots <= 1 || now - b.hitT < (me ? w.rules.gap : 4.5) * (f.crouching ? 1.4 : 1) * (shown ? 1 : 1.8)) return beside();
    const p =
      (sure ?? byDistance(d)) *
      (free > 1 && !this.covered(s, f) ? free : 1) *
      clamp((b.open - 0.35) / 3.2, 0, 1) *
      (v > 4.4 ? 0.5 : v > 2.2 ? 0.65 : v > 0.5 ? 0.85 : 1) *
      (f.crouching ? (me ? w.rules.low : 0.75) : 1) *
      (me && w.rules.cover < 1 && this.covered(s, f) ? w.rules.cover : 1) *
      (shown ? 1 : 0.35) *
      this.sharp(s, f) *
      (0.6 + 0.8 * s.skill) *
      w.rules.hit;
    if (w.random() > p) return beside();
    b.hitT = now;
    return 0;
  }
}
