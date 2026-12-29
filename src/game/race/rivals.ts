import type { NpcModel, V3, Vehicle } from '../../core/types';
import type { Person } from '../../actors/person';
import { riding } from '../../horses';
import { BASE, type Look } from '../../vehicles/specs';
import { COATS } from '../../world/animals/horse';
import type { Run } from '../run';
import type { Course, Lap } from './course';
import { PLACE, RIDERS, off, pace, share, type Racer, type Rider } from './field';
/** Who drives in what: the look, its colour, metres right of the middle. */
export type Entry = [look: Look, color: number | undefined, lane: number];
/** How they line up, two by two: metres between rows, and from the middle to each side. */
export interface Grid {
  gap: number;
  side: number;
}
interface One {
  id: string;
  at(): V3;
  s: number;
  home: boolean;
}
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** The others in a race of free play, driven by the computer: in cars, or on horses. They hold together with him, so that there is somebody to race, but a slow one is left behind. */
export class Rivals {
  private list: One[] = [];
  private racers: Racer[] = [];
  private riders: { who: string; one: One; want: number; r: (typeof RIDERS)[number] }[] = [];
  private away = false;
  private ease = 0;
  /** where he lies now, from 1 */ place = 1;
  constructor(
    private run: Run,
    private c: Course,
    private grid: Grid,
    /** races he has won here: they try harder */ private won: number,
  ) {}
  /** Everybody in the race. */
  get of() {
    return this.list.length + 1;
  }
  /** The place of the `i`th at the start; he has the last one. */
  static spot(c: Course, g: Grid, i: number) {
    return c.line.at(c.start - g.gap * 0.8 - (i >> 1) * g.gap, i & 1 ? g.side : -g.side);
  }
  private enter(one: One) {
    const ui = this.run.g.ui;
    this.list.push(one);
    ui.mark({ id: 'r-' + one.id, pos: () => one.at(), kind: 'place', map: true });
    this.run.after(() => ui.unmark('r-' + one.id));
    this.place = this.of;
  }
  /** `wide`: how far beside the line they may pass where there is no road. `ease`: how much slower than on a road they wait for him. `fast`: so many times the speed of the others, and how hard they take a bend. */
  cars(list: Entry[], wide?: number, ease = 0, fast?: [speed: number, bend: number]) {
    this.ease = ease;
    const { run, c } = this,
      g = run.g,
      L = c.line,
      /* from his own place on, or he first drives back to where the line begins; close together, or he looks for a way by road */ points = (from: number) =>
        L.x.map((x, k): [number, number] => [x, L.z[k]]).filter((_, k) => L.s[k] > from && k % 3 === 0);
    list.forEach(([look, color, lane], i) => {
      const [k, bend] = fast ?? [1],
        r: Rider = { ...RIDERS[i], speed: RIDERS[i].speed * k, lead: RIDERS[i].lead.map(([a, m]) => [a, m * k]) },
        at = Rivals.spot(c, this.grid, i),
        v: Vehicle = run.car(r.id, BASE[look], { ...at, y: g.world.floorAt(at.x, at.z) }, { color, look, health: 600 });
      v.setAi({ mode: 'park' });
      if (fast) (v as Vehicle & { dust: number }).dust = 0.12; /* washed for the race: one tells them apart by their paint */
      const from = c.start - this.grid.gap * (0.8 + (i >> 1)),
        q: Racer = { ...r, lane, v, s: 0, flat: false, bend, ai: { mode: 'flee', points: points(from), speed: r.speed, race: { grip: bend ?? 0.92, lane, wide } } };
      this.racers.push(q);
      this.enter({ id: r.id, at: () => v.position, s: 0, home: false });
    });
    return this;
  }
  horses(n: number) {
    const { run, c } = this,
      R = riding();
    if (!R) return this;
    const troop = R.troop(() => ({ x: 0, z: 0, yaw: 0, speed: 0 }));
    for (let i = 0; i < n; i++) {
      const r = RIDERS[i],
        at = Rivals.spot(c, this.grid, i),
        s = R.add({ ...at, coat: COATS[(i + 1) % 3], story: true, stand: true });
      if (!s) return this;
      const one: One = { id: r.id, at: () => s.p, s: 0, home: false },
        me = { who: r.id, one, want: 0, r };
      troop.add(run.person(r.id, r.model as NpcModel, r.name, { ...at, y: s.p.y }) as Person, s);
      s.lead = () => {
        const v = Math.max(0, s.speed),
          on = one.s + 5 + v * 0.7,
          a = c.line.at(Math.min(c.line.len, on), this.grid.side * (i & 1 ? 0.7 : -0.7) * (i > 1 ? 0.4 : 1)),
          bend = Math.abs(turn(c.line.at(Math.min(c.line.len, on + 7)).yaw - s.body.yaw));
        if (!this.away) return { want: 0, yaw: s.body.yaw };
        return { want: me.want * Math.max(0.4, 1.1 - Math.max(0, bend - 0.25) * 0.8), yaw: Math.atan2(a.x - s.p.x, a.z - s.p.z) };
      };
      this.riders.push(me);
      this.enter(one);
      run.after(() => R.remove(s));
    }
    run.after(() => troop.clear());
    return this;
  }
  go() {
    this.away = true;
    off(this.run, this.racers);
  }
  /** Every picture: how fast each wants to be, who is home, and his place. */
  step(lap: Lap) {
    const { c } = this,
      more = Math.min(4, this.won) * 0.015;
    this.racers.forEach((r, i) => {
      pace(r, c, lap.sure, lap.share, this.ease, more);
      this.list[i].s = r.s;
    });
    for (const { one, r } of this.riders) {
      const p = one.at();
      one.s = c.line.near(p.x, p.z, one.s, 40, 12).s;
    }
    for (const m of this.riders) m.want = m.one.home && m.one.s > c.end + 12 ? 0 : 9.6 * share(m.r, m.one.s, lap.sure, lap.share, 0.1, more);
    for (const o of this.list) o.home ||= o.s >= c.end;
    this.place = 1 + this.list.filter((o) => o.home || o.s > lap.sure).length;
  }
  /** He is through the last gate. */
  finish() {
    this.place = 1 + this.list.filter((o) => o.home).length;
    this.run.g.ui.count(['First!', 'Second!', 'Third!'][this.place - 1] ?? PLACE[this.place - 1], 2);
  }
  /** "2nd of 4" */ get rank() {
    return `${PLACE[this.place - 1]} of ${this.of}`;
  }
}
