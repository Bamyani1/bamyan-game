/** What the street does when two cars race through it: the traffic pulls over and hoots, and people get out of the way. */
import type { Person } from '../../../../actors/person';
import type { Car, Ctx } from '../../../../vehicles/car';
import type { Way } from './ways';
import type { Wheel } from './wheel';
const pr = [0, 0],
  o = [0, 0, 0, 0, 0, 0, 0];
type Driven = { mode: string; dodge: number; stopped: number; halt: number; idle: number };
export class Street {
  private t = 0;
  private horn = 0;
  private own = 0;
  private shoved = new WeakMap<Person, number>();
  /** people who had to jump, for the test */ jumps = 0;
  constructor(
    private x: Ctx,
    private way: Way,
    private thief: Wheel,
    private car: Car,
  ) {
    thief.onPerson = (p, side, secs) => this.aside(p, side, secs);
  }
  private aside(p: Person, side: number, secs: number) {
    const now = this.x.g.time;
    if (secs < 1.4 && now > this.own) {
      this.own = now + 1.6;
      this.car.horn();
    }
    if (secs > 0.75 || p.kept || now < (this.shoved.get(p) ?? 0)) return;
    this.shoved.set(p, now + 0.45);
    this.jumps++;
    this.way.path.at(this.thief.s, o);
    p.shove(-o[3] * side * 4.2, o[2] * side * 4.2);
  }
  tick(dt: number) {
    if ((this.t -= dt) > 0) return;
    this.t = 0.12;
    const { x, thief, car } = this,
      me = x.player,
      now = x.g.time,
      L = this.way.path;
    for (const q of [...x.list]) {
      const b = q.brain as unknown as Driven | null;
      if (q === car || q === me || !q.traffic || b?.mode !== 'traffic') continue;
      const d = q.position.distanceTo(car.position),
        mine = me ? q.position.distanceTo(me.position) : 99;
      if (Math.min(d, mine) > 210) continue;
      const s = L.project(q.position.x, q.position.z, thief.s, 200, pr),
        ahead = s - thief.s;
      if (pr[1] > 9 || Math.abs(q.position.y - car.position.y) > 9) continue;
      /* a jam nobody sees is cleared before he runs into it */ if (!q.seen && ahead > 45 && b.idle > 2.5 && mine > 60) {
        q.remove();
        continue;
      }
      if (!((d < 55 && ahead > -6) || (mine < 32 && ahead > -60)) || b.halt) continue;
      /* to his right, and slower */ b.dodge = Math.max(b.dodge, 1.7);
      L.at(s, o);
      if (q.fwd.x * o[2] + q.fwd.z * o[3] < -0.3 && d < 32 && Math.abs(pr[0] - thief.lat) < 3) b.stopped = Math.max(b.stopped, 0.5);
      if (d < 9 && car.speed > 8 && now > this.horn) {
        this.horn = now + 0.8 + Math.random() * 1.4;
        q.horn();
      }
    }
    /* somebody stands before him and does not move */ if (thief.blocker && car.speed < 4 && now > this.own) {
      this.own = now + 1.3 + Math.random();
      car.horn();
    }
  }
}
