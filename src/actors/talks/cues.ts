import * as THREE from 'three';
import type { Game } from '../../core/types';
import type { Ambient, Soul } from '../ambient';
import type { Person } from '../person';
import { velOf } from '../shared';
import type { Cast } from './cast';
import { SHARED, STREET, type Cue, type Kind, type Scene, type Voice, type Who } from './scenes';

/** How a moment is spoken about. `own`: seconds between two of its kind, `rest`: after any other scene, `first`: it breaks off what others are saying, `bears`: what may be going on meanwhile. */
export interface Way {
  own: number;
  rest: number;
  first?: boolean;
  bears?: 'gun' | 'gun fight';
}
export const WAYS: Record<Cue, Way> = {
  near: { own: 0, rest: 40 },
  free: { own: 0, rest: 30 },
  tea: { own: 0, rest: 30 },
  wet: { own: 120, rest: 30 },
  morning: { own: 120, rest: 25 },
  evening: { own: 120, rest: 25 },
  stand: { own: 60, rest: 15 },
  whisper: { own: 240, rest: 12 },
  wolf: { own: 90, rest: 6 },
  run: { own: 60, rest: 5 },
  guard: { own: 240, rest: 2, first: true },
  after: { own: 120, rest: 2, bears: 'gun' },
  bump: { own: 10, rest: 0, first: true },
  drive: { own: 25, rest: 0, first: true },
  gun: { own: 60, rest: 0, first: true, bears: 'gun' },
  shot: { own: 120, rest: 0, first: true, bears: 'gun fight' },
};
/** Who says it; `out`: these come out or walk up first, to this point, turned to that one. */
export interface Found {
  men: Map<Voice, Soul>;
  d: number;
  out?: { s: Soul; x: number; z: number; to: { x: number; z: number } }[];
  /** asked once more when they are there */ still?: () => boolean;
}
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z),
  /** metres within which something is said to the player, and overheard */ TO = 6.5,
  EAR = 8.5;
const IS: Record<Kind, (s: Soul, A: Ambient) => boolean> = {
  man: (s) => /^man_/.test(s.p.model) && s.job !== 'shop',
  young: (s) => /^man_/.test(s.p.model) && /^(h_curly|h_short|h_wool|h_goatee|h_dark|man_a|man_b)$/.test(s.p.head) && s.job !== 'shop',
  old: (s) => s.p.model === 'elder_man' && s.job !== 'shop',
  woman: (s) => /^woman_/.test(s.p.model) && !s.p.girl && s.job !== 'shop',
  keeper: (s, A) => s.job === 'shop' && !!A.folk.front(s) && !s.p.model.startsWith('elder'),
  seller: (s) => s.job === 'shop' && !!s.stall,
};
/** What the player has just done, and who is there to see it. */
export class Moments {
  /** seconds he has been running, standing */ ran = 0;
  stood = 0;
  speed = 0;
  bumped: Person | null = null;
  /** when he took the gun into his hand, when something was fired nearby, when the shooting began, the last blow of a fight */ gunAt = -1e9;
  shotAt = -1e9;
  began = -1e9;
  blowAt = -1e9;
  private blows = 0;
  private at = new THREE.Vector3();
  private owner = new Map<string, Soul>();
  constructor(
    readonly g: Game,
    readonly amb: Ambient,
    private casts: () => Cast[],
    /** the player sees him */ private sees: (p: Person) => boolean,
  ) {
    const near = (p: { x: number; z: number }, r: number) => flat(p, g.player.position) < r;
    g.on('combat:shot', (e) => {
      if (!near(e.at, 120)) return;
      if (g.time - this.shotAt > 60) this.began = g.time;
      this.shotAt = g.time;
      if (near(e.at, 40)) this.struck();
    });
    g.on('npc:hit', (e) => {
      if (e.npc.hostile && near(e.pos, 25)) this.struck();
    });
  }
  private struck() {
    this.blows = this.g.time - this.blowAt > 45 ? 1 : this.blows + 1;
    this.blowAt = this.g.time;
  }
  get armed() {
    return !!(this.g.player as unknown as { arms?: { now?: unknown } }).arms?.now;
  }
  get fight() {
    const g = this.g;
    return g.audio.mood === 'chase' || !!g.town?.hunted || g.time - this.shotAt < 25;
  }
  /** A fight that was more than one blow has just ended. */
  get over() {
    const g = this.g,
      t = g.time - this.blowAt;
    return this.blows > 2 && t > 6 && t < 80 && g.audio.mood !== 'chase' && !g.town?.hunted;
  }
  update(dt: number) {
    const P = this.g.player,
      foot = P.state === 'foot';
    this.speed = Math.hypot(P.velocity.x, P.velocity.z);
    this.ran = foot && this.speed > 4.6 ? this.ran + dt : 0;
    if (!foot || flat(this.at, P.position) > 1.2) {
      this.at.copy(P.position);
      this.stood = 0;
    } else this.stood += dt;
    if (!this.armed) this.gunAt = -1e9;
    else if (this.gunAt < 0) this.gunAt = this.g.time;
  }
  // ---- who is there ----
  /** Neither hurt nor running, not busy with something else. */
  idle(s: Soul) {
    const p = s.p;
    return (
      !!p.rig &&
      !p.gone &&
      !p.down &&
      !p.fleeing &&
      !p.floored &&
      !p.hostile &&
      !s.steps &&
      !s.dest &&
      s.job !== 'inside' &&
      this.amb.asked !== p &&
      (p.rig.crouch ?? 0) < 0.15
    );
  }
  private busyWith(voice: string) {
    const s = this.owner.get(voice),
      r = SHARED.repairman === voice ? this.casts().flatMap((c) => c.men.get('repairman') ?? [])[0] : undefined,
      q = r ?? s;
    return q && this.amb.souls.includes(q) && flat(q.p.position, this.g.player.position) < 70 ? q : null;
  }
  /** All who can say this, the nearest first. A voice stays with its man as long as he is about, and nobody has two. */
  all(v: Voice, r: number, ok: (s: Soul) => boolean = () => true, from: { x: number; z: number } = this.g.player.position): Soul[] {
    const K = (STREET as Record<string, { kind: Kind; voice: string } | undefined>)[v];
    if (!K) return [];
    const has = this.busyWith(K.voice),
      fit = (s: Soul) =>
        IS[K.kind](s, this.amb) && ok(s) && flat(s.p.position, from) < r && (/^(caller|woman)$/.test(v) ? !!s.p.rig && !s.p.down : this.idle(s));
    if (has) return fit(has) ? [has] : [];
    return this.amb.souls
      .filter((s) => fit(s) && !this.amb.talks.mine(s) && ![...this.owner].some(([k, o]) => o === s && k !== K.voice))
      .sort((a, b) => flat(a.p.position, from) - flat(b.p.position, from));
  }
  who(v: Voice, r: number, ok?: (s: Soul) => boolean, from?: { x: number; z: number }): Soul | null {
    return this.all(v, r, ok, from)[0] ?? null;
  }
  /** From now on this is his voice. */
  own(men: Map<Voice, Soul>) {
    for (const [v, s] of men) {
      const K = (STREET as Record<string, { voice: string } | undefined>)[v];
      if (K) this.owner.set(K.voice, s);
    }
  }
  /** The men of the scene's own place, when all are ready. */
  home(s: Scene): [Map<Voice, Soul>, Cast] | null {
    const c = this.casts().find((o) => o.p.id === s.place),
      men = new Map<Voice, Soul>();
    if (!c) return null;
    for (const l of s.lines) {
      if (l.by in STREET) continue;
      const q = c.men.get(l.by as Who);
      if (!q || !c.ready(l.by as Who)) return null;
      men.set(l.by, q);
    }
    return [men, c];
  }
  /** One, or two who stand close enough to talk. */
  private pair(a: Voice, b: Voice, r: number, gap: number, ok?: (s: Soul) => boolean): Found | null {
    for (const p of this.all(a, r, ok)) {
      const q = this.all(b, gap, ok, p.p.position).find((o) => o !== p && flat(o.p.position, this.g.player.position) < r + 3);
      if (q) return this.found([a, p], [b, q]);
    }
    return null;
  }
  private found(...l: [Voice, Soul | null][]): Found | null {
    if (l.some((q) => !q[1])) return null;
    const men = new Map(l as [Voice, Soul][]);
    return { men, d: Math.min(...[...men.values()].map((s) => flat(s.p.position, this.g.player.position))) };
  }
  private atHome(s: Scene, r: number): Found | null {
    const h = this.home(s);
    if (!h) return null;
    const d = Math.min(...[...h[0].values()].map((q) => flat(q.p.position, this.g.player.position)));
    return d < r ? { men: h[0], d } : null;
  }
  /** Its people, if this is its moment. */
  find(s: Scene): Found | null {
    const f: Found | null = this[s.cue](s);
    return f && (f.out || this.seen(f)) ? f : null;
  }
  /** No wall hides all of them from him. */
  seen(f: Found) {
    return [...f.men.values()].some((q) => this.sees(q.p));
  }
  private get calm() {
    return this.speed < 3.6;
  }
  private get foot() {
    return this.g.player.state === 'foot';
  }
  // ---- the moments ----
  near(s: Scene) {
    const h = this.calm ? this.home(s) : null,
      P = this.g.player.position,
      d = h ? flat(h[1], P) : 1e9;
    return d < EAR ? { men: h![0], d } : null;
  }
  free(s: Scene) {
    return this.g.town?.state === 'free' ? this.near(s) : null;
  }
  /** The boy stops a man who passes by, who comes over to him. */
  tea(s: Scene) {
    const f = this.calm ? this.atHome(s, 11) : null,
      b = f?.men.get('teaboy')?.p.position,
      m = b && this.who('stranger', 18, (q) => q.job === 'walk' && !q.p.carry, b);
    if (!f || !m) return null;
    f.men.set('stranger', m);
    f.out = [this.upTo(m, b, 1.35)];
    return f;
  }
  /** He walks up to that point, so far from it. */
  private upTo(s: Soul, to: THREE.Vector3, gap: number) {
    const p = s.p.position,
      k = gap / Math.max(gap, flat(p, to));
    return { s, x: to.x + (p.x - to.x) * k, z: to.z + (p.z - to.z) * k, to };
  }
  /** The bump itself asks; here is who it was. */
  bump(s: Scene) {
    const p = this.bumped;
    if (!p || !this.foot) return null;
    if (s.place) {
      const f = this.atHome(s, TO);
      return f && [...f.men.values()].some((q) => q.p === p) ? f : null;
    }
    const v = s.lines[0].by;
    return this.found([v, this.who(v, 3, (q) => q.p === p)]);
  }
  run(s: Scene) {
    if (this.ran < 1.2 || this.armed) return null;
    const ok = (q: Soul) => !q.p.carry && !/^(farm|kid|sit)$/.test(q.job);
    const [a, b] = [...new Set(s.lines.map((l) => l.by))];
    return b ? this.pair(a, b, 11, 7, ok) : this.found([a, this.who(a, TO, ok)]);
  }
  /** A car or a motorbike comes past closer than anybody likes. */
  drive(s: Scene) {
    const v = this.g.player.vehicle;
    if (!v || v.mute || Math.hypot(velOf(v).x, velOf(v).z) < 5) return null;
    return s.place ? this.atHome(s, 6) : this.found([s.lines[0].by, this.who(s.lines[0].by, 3.4)]);
  }
  gun(s: Scene) {
    const t = this.g.time - this.gunAt;
    if (!this.foot || this.g.time - this.shotAt < 20 || t < 0.7 || t > 12) return null;
    return this.found([s.lines[0].by, this.who(s.lines[0].by, EAR)]);
  }
  shot() {
    return this.g.time - this.began > 0.5 && this.g.time - this.began < 6 ? this.pair('caller', 'woman', 20, 14) : null;
  }
  after(s: Scene) {
    const [a, b] = [...new Set(s.lines.map((l) => l.by))];
    return this.over ? (b ? this.pair(a, b, 16, 9) : this.found([a, this.who(a, TO)])) : null;
  }
  /** He stands before a shop, and stands. */
  stand(s: Scene) {
    if (!this.foot || this.stood < 14 || this.armed || this.g.ui.blocking) return null;
    const F = this.amb.folk,
      his = (q: Soul) => {
        const u = F.front(q)!.u,
          x = this.g.player.position.x - u.x,
          z = this.g.player.position.z - u.z,
          a = x * u.ax + z * u.az,
          c = z * u.ax - x * u.az;
        return a > -0.4 && a < u.w + 0.4 && c < 4.5;
      };
    return this.found([s.lines[0].by, this.who(s.lines[0].by, 9, his)]);
  }
  /** Two neighbours who have just opened come out before their shops. */
  morning() {
    const F = this.amb.folk,
      h = this.g.sky.time,
      fresh = (q: Soul) => {
        const f = F.front(q);
        return !!f && f.way !== null && f.k < 0.05 && !f.held && h - f.hours[0] > 0.05 && h - f.hours[0] < 1.8 && h < 10.4;
      },
      a = this.calm ? this.who('early', 13, fresh) : null,
      b = a && this.all('late', 6.5, fresh, a.p.position).find((q) => q !== a);
    if (!b) return null;
    const step = (q: Soul) => F.fronts!.at(F.front(q)!.u, F.front(q)!.way ?? 1.5, 1.45),
      f = this.found(['early', a], ['late', b])!,
      [p, q] = [step(a), step(b)];
    f.out = [
      { s: a, x: p[0], z: p[1], to: new THREE.Vector3(q[0], 0, q[1]) },
      { s: b, x: q[0], z: q[1], to: new THREE.Vector3(p[0], 0, p[1]) },
    ];
    return f;
  }
  /** Somebody waits under a roof until it stops. */
  wet(s: Scene) {
    const k = this.g.sky;
    if (Math.max(k.rain, k.snow) < 0.3 || !this.foot || !this.calm) return null;
    return this.found([s.lines[0].by, this.who(s.lines[0].by, TO, (q) => !!q.dry)]);
  }
  /** Shortly before he locks up a last one comes to look. */
  evening() {
    const F = this.amb.folk,
      h = this.g.sky.time,
      soon = (q: Soul) => {
        const f = F.front(q);
        return !!f && f.k < 0.05 && !f.held && f.hours[1] - h > 0.12 && f.hours[1] - h < 0.9 && !/tea|hotel|kebab|bakery/.test(f.u.trade);
      },
      a = this.calm ? this.who('merchant', 12, soon) : null,
      b = a && this.who('young', 24, (q) => q.job === 'walk' && !q.p.carry, a.p.position);
    if (!b) return null;
    const f = this.found(['merchant', a], ['young', b])!,
      u = F.front(a)!.u,
      [x, z] = F.fronts!.at(u, u.w / 2, 1.5);
    f.out = [{ s: b, x, z, to: a.p.position }];
    return f;
  }
  /** After sunset, when the guards are about, a man comes up to him, or does it in passing. */
  whisper(s: Scene) {
    const T = this.g.town?.state,
      h = this.g.sky.time,
      P = this.g.player.position,
      v = s.lines[0].by;
    if ((T !== 'occupied' && T !== 'retaken') || h < 17.6 || !this.foot || !this.calm || this.g.town!.guards() < 14) return null;
    const m = this.who(v, this.stood > 1.5 ? 12 : 3.2, (q) => q.job === 'walk' && !q.p.carry),
      f = this.found([v, m]);
    if (f && f.d > 2.2) {
      f.out = [this.upTo(m!, P, 1.1)];
      f.still = () => flat(m!.p.position, P) < 3 && this.g.town!.guards() > 10;
    }
    return f;
  }
  /** A guard comes near while they talk. */
  guard(s: Scene) {
    const h = this.foot ? this.atHome(s, 12) : null;
    return h && (this.g.town?.guards([...h.men.values()][0].p.position) ?? 1e9) < 17 ? h : null;
  }
  wolf(s: Scene) {
    const w = this.amb.talks.wolf?.();
    return w ? this.found([s.lines[0].by, this.who(s.lines[0].by, TO, undefined, w)]) : null;
  }
}
