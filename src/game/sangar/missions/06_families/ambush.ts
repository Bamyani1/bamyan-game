import type { Person } from '../../../../actors/person';
import { combat, type Soldier } from '../../../../combat';
import { elements } from '../../../../combat/elements';
import { foe, type Kind } from '../../../../combat/foe';
import { minds, type Stop } from '../../../../combat/mind';
import { GunTruck, type Fate } from '../../../../combat/truck';
import type { Pair } from '../../../../core/read';
import type { Run } from '../../../run';
import type { Truck } from '../../../chapter2/brakes';
import { flat, V } from '../../noise';
import { care } from '../../pieces/mend';
import { Rifle } from '../../rifle';
import { THEM } from '../../words';
/** The fight between the walls: who guards which truck, and when one of them gives up. How they think, shoot and fall is src/combat. */
const EASY = 4,
  /** metres round his truck that a guard keeps to; a runner has no such place */ POST = 17,
  /** the truck whose guards, all but the first, are runners: it stops higher up than the first one, with houses to run round */ PAIR = 1,
  RULES = { sight: 45, grenades: false, flank: false, back: false } as const;
let serial = 0;
interface Man {
  n: Person;
  s: Soldier;
  id: string;
  round: Stop[];
  readonly pos: Person['position'];
  readonly low: boolean;
}
/** The guards of one truck. They tell each other what they see, and nobody else. */
class Group {
  men: Man[] = [];
  size = 0;
  lone = 0;
  constructor(
    private m: Run,
    readonly name: string,
  ) {}
  get alive() {
    return this.men.filter((q) => q.s.alive);
  }
  get runs() {
    return this.alive.some((q) => q.s.kind === 'runner');
  }
  get angry() {
    return this.alive.length > 0 && (minds(this.m.g).squads.find((q) => q.name === this.name)?.phase ?? 'calm') !== 'calm';
  }
  add(kind: Kind, round: Stop[], post: { x: number; z: number; r: number }) {
    const m = this.m,
      g = m.g,
      p = round[0],
      id = 'escort' + serial++,
      guard = kind === 'guard' && { health: 100, post },
      s = foe(m, kind, serial % 5, { x: p.x, z: p.z, y: g.world.floorAt(p.x, p.z), yaw: 0 }, { id, name: THEM.one, grenades: 0, squad: this.name, round, ...guard }),
      n = s.person,
      q: Man = {
        n,
        s,
        id,
        round,
        get pos() {
          return n.position;
        },
        get low() {
          return s.crouching;
        },
      };
    g.ui.mark({ id, pos: () => n.position, kind: 'enemy', near: 95 } as never);
    m.after(() => g.ui.unmark(id));
    this.men.push(q);
    return q;
  }
}
export class Ambush {
  /** one group for each truck */ groups: Group[];
  gun: GunTruck | null = null;
  rifle: Rifle;
  busy = false;
  time = 0;
  onFree: (i: number) => void = () => {};
  onRun: () => void = () => {};
  private ready = false;
  private hot0 = false;
  private off: { n: Person; t: number }[] = [];
  private posts: { x: number; z: number; r: number }[];
  constructor(
    private m: Run,
    private trucks: Truck[],
    keep: { t?: number; shots?: number; hits?: number },
  ) {
    const g = m.g,
      w = combat(g);
    this.time = keep.t ?? 0;
    this.groups = trucks.map((_, i) => new Group(m, 'truck' + i));
    this.posts = trucks.map((v) => ({ x: v.position.x, z: v.position.z, r: POST }));
    /* at the front wheel of the nearest truck that they guard */ const v = trucks[0];
    if (v) {
      const c = Math.cos(v.yaw),
        e = Math.sin(v.yaw);
      care(m).lay({ x: v.position.x + c * 1.9 + e * 2.4, z: v.position.z - e * 1.9 + c * 2.4 });
    }
    elements(g).ambient = null;
    minds(g).set(RULES, m.tries);
    this.rifle = new Rifle(g, () => {
      keep.shots = this.rifle.shots;
      keep.hits = this.rifle.hits;
    });
    this.rifle.shots = keep.shots ?? 0;
    this.rifle.hits = keep.hits ?? 0;
    m.each((dt) => {
      this.update(dt);
      keep.t = this.time;
    }, true);
    m.after(() => {
      this.rifle.drop();
      w.clear();
      g.ui.meter(null);
    });
  }
  left(i: number) {
    return this.groups[i].alive.length;
  }
  all(i: number) {
    return this.groups[i].men.length;
  }
  get rest() {
    return this.groups.reduce((n, s) => n + s.alive.length, 0);
  }
  get hot() {
    return this.groups.some((s) => s.angry) || (!!this.gun && !this.gun.fate);
  }
  /** Runners are after him. */ get rounded() {
    return this.groups.some((s) => s.angry && s.runs);
  }
  /** Where the men of truck `i` walk: along it and behind it. */
  private ways(i: number) {
    const v = this.trucks[i],
      at = (r: number, f: number) => ({
        x: v.position.x + Math.cos(v.yaw) * r + Math.sin(v.yaw) * f,
        z: v.position.z - Math.sin(v.yaw) * r + Math.cos(v.yaw) * f,
      });
    return [
      [at(2.7, 3), at(2.7, -4.6)],
      [at(-2.7, -3), at(-2.7, 4.2)],
      [at(0.8, -6.4), at(-3.4, -6)],
    ];
  }
  /** `n` guards on the load of truck `i`, or round it on the ground. */
  crew(i: number, n: number, riding: boolean) {
    const v = this.trucks[i],
      s = this.groups[i],
      ways = this.ways(i);
    s.size = n;
    for (let k = 0; k < n; k++) {
      const q = s.add(
        i === PAIR && k ? 'runner' : 'guard',
        ways[k].map((p) => ({ ...p, wait: 3 + k })),
        this.posts[i],
      );
      if (!riding) continue;
      const side = k - (n - 1) / 2;
      q.n.aboard = (p) => {
        v.root.localToWorld(p.set(side * 0.72, 2.62, k === 1 ? -0.4 : -1.5));
        return v.yaw + side * 1.1;
      };
    }
  }
  /** The truck stands: they jump down, and here they stay. */
  down(i: number) {
    const g = this.m.g,
      v = this.trucks[i],
      ways = this.ways(i);
    Object.assign(this.posts[i], { x: v.position.x, z: v.position.z });
    for (const [k, q] of this.groups[i].men.entries()) {
      if (!q.n.aboard) continue;
      q.n.aboard = null;
      q.round.forEach((p, j) => Object.assign(p, ways[k][j]));
      const p = q.round[0];
      q.n.position.set(p.x, g.world.floorAt(p.x, p.z), p.z);
      g.audio.play('land', { pos: q.n.position });
    }
  }
  start() {
    if (this.ready) return;
    this.ready = true;
    combat(this.m.g).calm(EASY);
    this.rifle.take();
  }
  /** The gun pickup drives up from the valley and stands at `to`: the street is narrow, it keeps its place. */
  roll(from: [number, number], to: { x: number; z: number }, health: number, onDone: (f: Fate) => void) {
    const t = (this.gun = new GunTruck(this.m, { from: { x: from[0], z: from[1] }, to, health, onDone }));
    (t as unknown as { place(): object }).place = () => to;
    this.m.g.audio.play('horn_truck', { pos: t.car.position });
    return t;
  }
  private update(dt: number) {
    if (!dt) return;
    const g = this.m.g,
      P = g.player,
      w = combat(g),
      scene = P.state === 'scripted' || this.busy,
      wait = scene || !this.ready || g.ui.titled;
    if (!scene) this.time += dt;
    if (wait) w.calm(0.3);
    if (this.gun) this.gun.still = wait;
    w.guns.free = !scene;
    this.groups.forEach((s, i) => this.watch(s, i, dt));
    for (const o of this.off) if ((o.t -= dt) <= 0) o.n.remove();
    this.off = this.off.filter((o) => o.t > 0);
    /* only runners go round: the first guard of a squad never does, nor do two alone; three without a runner would */
    minds(g).rules.flank = !this.groups.some((s) => s.angry && !s.runs && s.alive.length > 2);
    const hot = this.groups.some((s) => s.angry);
    if (hot && !this.hot0) g.audio.music('chase');
    this.hot0 = hot;
  }
  /** The last man of a group does not fight on alone. */
  private watch(s: Group, i: number, dt: number) {
    if (!s.size) return;
    for (const q of s.men) if (!q.s.alive) this.m.g.ui.unmark(q.id);
    const l = s.alive;
    if (l.length === 1 && s.size > 1 && s.angry && (s.lone += dt) > 2.5) {
      this.flee(s, l[0]);
      this.onRun();
    }
    if (!s.alive.length) {
      s.size = 0;
      this.rifle.fill();
      this.onFree(i);
    }
  }
  private flee(s: Group, q: Man) {
    const g = this.m.g;
    s.men = s.men.filter((o) => o !== q);
    g.ui.unmark(q.id);
    q.s.remove();
    q.n.flee(g.player.position);
    this.off.push({ n: q.n, t: 9 });
  }
  mark(id: string, i: number, label: Pair) {
    const v = this.trucks[i];
    this.m.mark(id, () => V(v.position.x, v.position.y + 1.2, v.position.z), 'objective', label, true);
  }
  near(i: number) {
    return flat(this.trucks[i].position, this.m.g.player.position);
  }
}
export const fight = (m: Run, trucks: Truck[], keep: { t?: number; shots?: number; hits?: number }) => new Ambush(m, trucks, keep);
