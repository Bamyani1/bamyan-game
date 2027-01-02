/** What the street does when two cars race through it: the traffic pulls over and hoots, and people get out of the way. */
import type { Person } from '../../../../actors/person';
import { life, mixed } from '../../../../city/life';
import { Brain } from '../../../../vehicles/ai';
import { Car, type Ctx } from '../../../../vehicles/car';
import type { Way } from './ways';
import type { Wheel } from './wheel';
const pr = [0, 0],
  o = [0, 0, 0, 0, 0, 0, 0];
type Driven = { mode: string; dodge: number; stopped: number; halt: number; idle: number; rev: number; blocked: number; ghost: number; nextTry: number };
export class Street {
  private t = 0;
  private horn = 0;
  private own = 0;
  private shoved = new WeakMap<Person, number>();
  /** people who had to jump, for the test */ jumps = 0;
  constructor(
    private x: Ctx,
    public way: Way,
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
  /** where each of the two was when he last got on, and for how long he has not */ private held = [
    { x: 0, z: 0, t: 0 },
    { x: 0, z: 0, t: 0 },
  ];
  /** He stands in a knot of cars, or goes to and fro in it: those before him back off or drive on, and the knot comes loose. `i`: 0 the taxi, 1 the car behind it. */
  loose(c: Car, i: number, wants: boolean, dt: number) {
    const a = this.held[i],
      { x, z } = c.position,
      L = this.way.path;
    /* the one behind may be far back */ L.at(L.project(x, z, Math.max(0, this.thief.s - i * 150), 200, pr), o);
    /* only forward counts as getting on */ if (!wants || (x - a.x) * o[2] + (z - a.z) * o[3] > 5 || Math.hypot(x - a.x, z - a.z) > 40) Object.assign(a, { x, z, t: 0 });
    const h = (a.t += dt);
    if (h < 1.3) return;
    for (const q of this.x.list) {
      const b = q.brain as unknown as Driven | null;
      if (!q.traffic || b?.mode !== 'traffic' || q.position.distanceToSquared(c.position) > 340 || Math.abs(q.position.y - c.position.y) > 3) continue;
      const dx = q.position.x - c.position.x,
        dz = q.position.z - c.position.z,
        f = dx * c.fwd.x + dz * c.fwd.z;
      if (f < -2 || Math.abs(dx * c.left.x + dz * c.left.z) > 6) continue;
      b.stopped = b.nextTry = 0;
      if (q.fwd.x * c.fwd.x + q.fwd.z * c.fwd.z < 0.35 && !q.kin && b.rev <= 0 && h < 4) b.rev = 1.3;
      if (h > 4.5 && f < 12) b.ghost = Math.max(b.ghost, 1.5);
      if (Math.random() < 0.25) q.horn();
    }
  }
  /** Whoever is still before the bumper a moment ahead is out of the way in time. */
  guard(c = this.car) {
    const v = Math.abs(c.speed),
      to = c.speed < 0 ? -1 : 1,
      turn = c.body.angvel().y * to,
      { hl, hw } = c.model;
    if (v < (to > 0 ? 2 : 1)) return;
    for (const p of this.x.g.npcs.list as unknown as Person[]) {
      const dx = p.position.x - c.position.x,
        dz = p.position.z - c.position.z,
        f = (dx * c.fwd.x + dz * c.fwd.z) * to;
      if (f < -hl || f > hl + v * 0.5 + 0.4 || p.down || p.seated || Math.abs(p.position.y - c.position.y) > 2.5) continue;
      const l = dx * c.left.x + dz * c.left.z,
        side = Math.sign(l || 1),
        t = Math.max(0.1, (f - hl - 0.4) / v),
        /* a long nose swings towards him in a bend */ need = hw + 0.65 - Math.abs(l) + Math.max(0, turn * side * f) * Math.min(t, 0.5);
      if (need <= 0) continue;
      const k = side * Math.min(8, Math.max(2.5, need / t)),
        q = p as unknown as { kx: number; kz: number };
      p.shove(c.left.x * k - q.kx, c.left.z * k - q.kz);
      if (this.shoved.get(p) === undefined) this.jumps++;
      this.shoved.set(p, this.x.g.time + 0.45);
    }
  }
  private fillT = 3;
  /** Cars on his way: the traffic of the town is spread over all its streets, and far down a main road he would meet nobody. The number stays the same: one that is not on his way goes, where nobody sees it. */
  private fill() {
    const { x, thief, way } = this,
      L = way.path,
      me = x.me(),
      cam = x.g.camera.position,
      all = x.list.filter((c) => c.traffic),
      on = (c: Car) => {
        const s = L.project(c.position.x, c.position.z, thief.s, 330, pr);
        return pr[1] < 9 && s > thief.s ? s : 0;
      };
    const s = thief.s + 190 + Math.random() * 90,
      e = way.edges[way.on[Math.round(s / 2.5)]],
      r = e && x.g.world.roads[e.i];
    if (!r || s > L.len - 20) return;
    const want = r.cls === 'residential' || r.w < 7 ? 2 : r.w > 11 ? 12 : 7;
    if (all.filter(on).length >= want) return;
    L.at(s, o);
    const back = !r.oneway && r.w >= 7 && Math.random() < 0.55,
      u = Math.random(),
      edge = { i: e.i, fwd: e.fwd !== back },
      k = back ? -1 : 1,
      off = (x.roads.lane(edge, u) ?? (r.oneway || r.w < 5 ? 0 : Math.min(1.9, r.w * 0.24))) * k,
      X = o[0] - o[3] * off,
      Z = o[1] + o[2] * off,
      d = Math.hypot(X - cam.x, Z - cam.z);
    if (d < 120 || d > 283 || !x.g.world.isClear(X, Z, 6) || x.list.some((c) => Math.hypot(c.position.x - X, c.position.z - Z) < 15)) return;
    /* in sight, and near enough to see it come out of nothing */ if (d < 236) {
      let n = 0;
      for (let t = 0.1; t < 1; t += 0.03) if (x.roads.inBuilding(cam.x + (X - cam.x) * t, cam.z + (Z - cam.z) * t)) n++;
      if (n < 2) return;
    }
    if (all.length >= (life?.most ?? 18)) {
      const q = all.filter((c) => !c.seen && !on(c) && c.position.distanceTo(me) > 70)[0];
      if (!q) return;
      q.remove();
    }
    const kind = mixed(life?.mix(X, Z, x.g.sky.time) ?? [['corolla', 1]], Math.random()),
      c = new Car(x, kind, { x: X, z: Z, y: o[6] ? x.g.world.decks?.at(X, Z, 2)?.y : undefined, yaw: Math.atan2(o[2] * k, o[3] * k), look: x.models.worn(x.models.vary(kind), kind) });
    c.driver = 'ai';
    c.vis.carry(x.models.loads.mesh(x.models.loads.pick(c.spec.file, Math.random())));
    if (!c.spec.bike && kind !== 'zarang') c.pass = Math.random() < 0.6 ? 1 : 0;
    c.brain = new Brain(c, null, x, edge, u);
    c.brain.v = 7;
    c.traffic = true;
    this.came++;
  }
  /** cars put on his way, for the test */ came = 0;
  tick(dt: number) {
    this.guard();
    if ((this.fillT -= dt) < 0) {
      this.fillT = 0.3;
      this.fill();
    }
    if ((this.t -= dt) > 0) return;
    this.t = 0.12;
    const { x, thief, car } = this,
      me = x.player;
    const now = x.g.time,
      L = this.way.path,
      behind = me ? Math.max(-70, L.project(me.position.x, me.position.z, thief.s, 200, pr) - thief.s) : 0;
    this.loose(car, 0, !thief.over && thief.stall <= 0 && thief.most > 1 && thief.blocker !== me, 0.12);
    if (me) this.loose(me, 1, me.position.distanceTo(car.position) > 13, 0.12);
    for (const q of [...x.list]) {
      const b = q.brain as unknown as Driven | null;
      if (q === car || q === me || !q.traffic || b?.mode !== 'traffic') continue;
      const d = q.position.distanceTo(car.position),
        mine = me ? q.position.distanceTo(me.position) : 99;
      if (Math.min(d, mine) > 210) continue;
      const s = L.project(q.position.x, q.position.z, thief.s, 200, pr),
        ahead = s - thief.s;
      if (pr[1] > 26 || Math.abs(q.position.y - car.position.y) > 9) continue;
      L.at(s, o);
      const along = q.fwd.x * o[2] + q.fwd.z * o[3];
      if (pr[1] > 9 || Math.abs(along) < 0.55) {
        /* from a side street: he waits at the corner until both are past */ const wide = Math.max(this.way.right[Math.round(s / 2.5)] ?? 4, 3) + q.model.hl,
          comes = (q.fwd.x * -o[3] + q.fwd.z * o[2]) * pr[0] < 0;
        if (comes && Math.abs(pr[0]) > wide && Math.abs(pr[0]) < wide + 14 && ahead < 75 && ahead > behind - 8) b.stopped = Math.max(b.stopped, 0.4);
        continue;
      }
      /* a jam ahead is cleared before he runs into it: taken away where nobody sees it, else far off they slip through each other */ if (ahead > 45 && b.idle > 2 && mine > 60) {
        if (q.seen) b.ghost = Math.max(b.ghost, 1.5);
        else {
          q.remove();
          continue;
        }
      }
      if (!((d < 55 && ahead > -6) || (mine < 32 && ahead > -60)) || b.halt) continue;
      /* to his right, and slower */ b.dodge = Math.max(b.dodge, 1.7);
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
