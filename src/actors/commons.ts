/** People on a big open field of a city and in the lanes of the market beside it: they cross it, walk past the stalls, sit together on the ground, children run about. Where: Life.commons. They come on top of those who walk along the streets. */
import type { Game, NpcModel } from '../core/types';
import { curve, life, type Common } from '../city/life';
import { inside } from '../world/valley/byhand';
import type { Ambient, Soul } from './ambient';
import type { Step } from './folk';
import { give } from './loads';
type Kind = 'cross' | 'lane' | 'sit' | 'kid' | 'talk';
/** At the best hour, within sight. How many is an estimate; nobody has counted them. */
const MOST: Record<Kind, number> = { cross: 12, lane: 16, sit: 12, kid: 5, talk: 0 },
  SIGHT = 88;
/** Mornings and late afternoons; nobody after dark but a few on their way. */
const HOURS: [number, number][] = [[0, 0], [5, 0.02], [6.5, 0.35], [8.5, 0.6], [12, 0.55], [14.5, 0.75], [16.5, 1], [18.3, 0.9], [19.5, 0.35], [21, 0.08], [24, 0]];
const MEN: NpcModel[] = ['man_a', 'man_b', 'man_c', 'elder_man'],
  WOMEN: NpcModel[] = ['woman_a', 'woman_b', 'woman_c'],
  R = Math.random,
  pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
export class Commons {
  /** places kept for those who are still to come */ room = 0;
  private t = 0;
  private list = new Map<Soul, Kind>();
  constructor(
    private g: Game,
    private amb: Ambient,
  ) {}
  /** One of them. */
  mine(s: Soul) {
    return this.list.has(s);
  }
  /** Is he near one of its lanes or on the field? */
  private near(c: Common, x: number, z: number) {
    for (let a = 0; a < c.p.length; a += 2) if (Math.hypot(c.p[a] - x, c.p[a + 1] - z) < SIGHT) return true;
    return inside(c.p, x, z) || c.lanes.some((l) => l.some((_, a) => !(a & 1) && Math.hypot(l[a] - x, l[a + 1] - z) < SIGHT));
  }
  update(dt: number, want: number, free: boolean) {
    if ((this.t -= dt) > 0) return;
    const A = this.amb,
      P = this.g.player.position;
    this.t = A.arriving ? 0.1 : 0.5;
    this.room = 0;
    for (const s of this.list.keys()) if (!A.souls.includes(s)) this.list.delete(s);
    const c = free && life?.commons?.find((q) => this.near(q, P.x, P.z));
    if (!c) return;
    const f = curve(HOURS, this.g.sky.time) * Math.min(1, want / 30),
      n: Record<Kind, number> = { cross: 0, lane: 0, sit: 0, kid: 0, talk: 0 },
      most: Partial<Record<Kind, number>> = c.most ?? MOST,
      top = (k: Kind) => Math.round((most[k] ?? 0) * f);
    for (const k of this.list.values()) n[k]++;
    for (const k of Object.keys(MOST) as Kind[]) this.room += Math.max(0, top(k) - n[k]);
    /* who has talked enough walks on */ for (const [s, k] of this.list) if (k === 'talk' && s.job === 'walk') this.list.set(s, 'lane');
    for (const [s, k] of this.list) if ((k === 'lane' || k === 'cross') && !s.steps && s.job === 'walk' && !s.p.down && !s.p.fleeing) A.folk.plan(s, k === 'lane' ? this.stroll(s, c) : this.over(s, c));
    for (let i = A.arriving ? 8 : 1; i > 0 && this.room > 0; i--) {
      const k = pick((Object.keys(MOST) as Kind[]).filter((q) => n[q] < top(q)));
      if (!k) break;
      n[k] += this[k](c, P);
    }
  }
  /** Someone may appear there now. */
  private ok(c: Common, x: number, z: number, P: { x: number; z: number }) {
    const A = this.amb,
      d = Math.hypot(x - P.x, z - P.z),
      [fx, fz, fr] = c.free;
    return d > 5 && d < SIGHT && Math.hypot(x - fx, z - fz) > fr && !A.solid(x, z) && !A.kept(x, z) && (A.arriving || A.unseen(x, this.g.world.heightAt(x, z), z)) && !A.souls.some((s) => Math.hypot(s.p.position.x - x, s.p.position.z - z) < 1.1);
  }
  /** Any place on the field within sight of him. */
  private spot(c: Common, P: { x: number; z: number }, pad = 0): [number, number] | null {
    for (let i = 0; i < 12; i++) {
      const a = R() * 6.283,
        r = Math.sqrt(R()) * SIGHT,
        x = P.x + Math.cos(a) * r,
        z = P.z + Math.sin(a) * r;
      if (inside(c.p, x, z) && Math.hypot(x - c.free[0], z - c.free[1]) > c.free[2] + pad && this.ok(c, x, z, P)) return [x, z];
    }
    return null;
  }
  private join(s: Soul, k: Kind) {
    this.list.set(s, k);
    return s;
  }
  private cross(c: Common, P: { x: number; z: number }) {
    const q = this.spot(c, P);
    if (!q) return 0;
    const A = this.amb,
      fem = R() < 0.25,
      s = this.join(A.add('walk', A.model(fem ? WOMEN : MEN), q[0], q[1], R() * 6.283, { t: 300 }), 'cross');
    if (R() < 0.3) give(s.p, 'bag');
    A.folk.plan(s, this.over(s, c));
    return 1;
  }
  /** Straight to some place on the edge, round the match. */
  private over(s: Soul, c: Common): Step[] {
    const { x, z } = s.p.position,
      n = c.p.length / 2,
      [fx, fz, fr] = c.free;
    for (let i = 0; i < 10; i++) {
      const a = Math.floor(R() * n) * 2,
        b = (a + 2) % c.p.length,
        u = R(),
        X = c.p[a] + (c.p[b] - c.p[a]) * u,
        Z = c.p[a + 1] + (c.p[b + 1] - c.p[a + 1]) * u,
        l = Math.hypot(X - x, Z - z) || 1,
        t = Math.max(0, Math.min(l, ((fx - x) * (X - x) + (fz - z) * (Z - z)) / l));
      if (l < 40 || Math.hypot(x + ((X - x) * t) / l - fx, z + ((Z - z) * t) / l - fz) < fr) continue;
      return [this.amb.folk.walk(s, X, Z, 1.5), this.amb.folk.wait(2 + R() * 8)];
    }
    return [this.amb.folk.wait(3)];
  }
  private lane(c: Common, P: { x: number; z: number }) {
    const l = pick(c.lanes),
      u = R(),
      side = (R() - 0.5) * 2.4,
      d = Math.hypot(l[2] - l[0], l[3] - l[1]),
      x = l[0] + (l[2] - l[0]) * u - ((l[3] - l[1]) / d) * side,
      z = l[1] + (l[3] - l[1]) * u + ((l[2] - l[0]) / d) * side;
    if (!this.ok(c, x, z, P)) return 0;
    const A = this.amb,
      m = A.model(R() < (c.women ?? 0.34) ? WOMEN : MEN),
      s = this.join(A.add('walk', m, x, z, 0, { t: 300, dir: R() < 0.5 ? 1 : -1, off: side }), 'lane');
    const load = c.load && !m.startsWith('woman') && R() < 0.75;
    if (load || R() < 0.45) give(s.p, load ? c.load! : 'bag');
    A.folk.plan(s, this.stroll(s, c));
    if (load || R() > 0.35) return 1;
    /* a friend beside him */ const o = side > 0 ? side - 0.8 : side + 0.8,
      e = this.join(A.add('walk', A.model(m.startsWith('woman') ? WOMEN : MEN), x + ((l[3] - l[1]) / d) * (side - o), z - ((l[2] - l[0]) / d) * (side - o), 0, { t: 300, dir: s.dir, off: o }), 'lane');
    A.folk.plan(e, this.stroll(e, c));
    return 2;
  }
  /** Along the stalls, with a stop at some of them. */
  private stroll(s: Soul, c: Common): Step[] {
    const { x, z } = s.p.position,
      F = this.amb.folk;
    let best = 1e9,
      L = c.lanes[0],
      at = 0;
    for (const l of c.lanes) {
      const d = Math.hypot(l[2] - l[0], l[3] - l[1]),
        t = Math.max(0, Math.min(d, ((x - l[0]) * (l[2] - l[0]) + (z - l[1]) * (l[3] - l[1])) / d)),
        q = Math.hypot(l[0] + ((l[2] - l[0]) * t) / d - x, l[1] + ((l[3] - l[1]) * t) / d - z);
      if (q < best) [best, L, at] = [q, l, t];
    }
    const d = Math.hypot(L[2] - L[0], L[3] - L[1]),
      [ux, uz] = [(L[2] - L[0]) / d, (L[3] - L[1]) / d],
      on = (t: number, o: number): [number, number] => [L[0] + ux * t - uz * o, L[1] + uz * t + ux * o];
    if (at < 4) s.dir = 1;
    else if (at > d - 4) s.dir = -1;
    const to = Math.max(1, Math.min(d - 1, at + s.dir * (8 + R() * 18))),
      off = Math.max(-1.7, Math.min(1.7, s.off)),
      steps = [F.walk(s, ...on(to, off), 0.5)];
    if (R() < 0.4) steps.push(F.turn(s, Math.atan2(-uz * Math.sign(off), ux * Math.sign(off))), F.wait(3 + R() * 9));
    return steps;
  }
  /** Two who haggle beside a lane, often with a third who listens. */
  private talk(c: Common, P: { x: number; z: number }) {
    const l = pick(c.lanes),
      u = 0.05 + R() * 0.9,
      d = Math.hypot(l[2] - l[0], l[3] - l[1]),
      [ux, uz] = [(l[2] - l[0]) / d, (l[3] - l[1]) / d],
      [x, z] = [l[0] + ux * d * u, l[1] + uz * d * u],
      on = (a: number, b: number): [number, number] => [x + ux * a - uz * b, z + uz * a + ux * b],
      side = R() < 0.5 ? 1 : -1,
      at = [on(-0.42, side * 0.5), on(0.42, side * 0.5), ...(R() < 0.55 ? [on(0, side * -0.25)] : [])];
    if (!at.every(([a, b]) => this.ok(c, a, b, P))) return 0;
    const t = 25 + R() * 50,
      who = at.map(([a, b]) => this.join(this.amb.add('chat', this.amb.model(MEN), a, b, Math.atan2(x - a, z - b), { t }), 'talk'));
    who.forEach((s, i) => {
      const o = who[i === 0 ? 1 : 0].p;
      s.mate = o;
      s.p.look = o.position;
      if (i < 2) void s.p.play(i ? 'talk_b' : 'talk_a', { loop: true, speed: 0.9 + R() * 0.25 });
    });
    return who.length;
  }
  /** Two to four in a ring on the ground. */
  private sit(c: Common, P: { x: number; z: number }) {
    const q = this.spot(c, P, 4);
    if (!q) return 0;
    const A = this.amb,
      n = 2 + Math.floor(R() * 3),
      turn = R() * 6.283;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * 6.283,
        s = this.join(A.add('sit', A.model(MEN), q[0] + Math.sin(a) * 0.95, q[1] + Math.cos(a) * 0.95, a + Math.PI, { t: 200 }), 'sit');
      void s.p.play('sit_ground', { loop: true });
    }
    return n;
  }
  private kid(c: Common, P: { x: number; z: number }) {
    if (this.g.sky.time < 7.5 || this.g.sky.time > 19) return 1;
    const q = this.spot(c, P, 14);
    if (!q) return 0;
    const A = this.amb,
      n = 2 + Math.floor(R() * 2),
      first = this.join(A.add('kid', 'boy', q[0], q[1], 0, { sp: 3 + R() * 0.5, t: 60 }), 'kid');
    for (let i = 1; i < n; i++) this.join(A.add('kid', 'boy', q[0] + i * 1.3, q[1], 0, { mate: first.p, sp: 3 + R() * 0.5, t: 60 }), 'kid');
    return n;
  }
}
