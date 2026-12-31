import type { Ambient } from '../../actors/ambient';
import type { Occupation } from './index';
import { Party } from './party';
import { flat, Soldier } from './soldier';
type Way = NonNullable<ReturnType<Ambient['wayside']>>;
const PACE = 1.25;
/** Two men who walk the road round the hero, one behind the other. */
export class Patrol extends Party {
  private road: number;
  private k: number;
  private dir: number;
  private side: number;
  constructor(T: Occupation, w: Way) {
    super(T);
    this.road = w.road;
    this.k = w.k;
    this.dir = w.dir;
    this.side = Math.sign(w.off) || 1;
    const x = Math.sin(w.yaw),
      z = Math.cos(w.yaw);
    for (const i of [0, 1]) this.men.push(new Soldier(T.g, w.x - x * i * 1.6, w.z - z * i * 1.6, w.yaw));
    this.men[0].n.brain = () => this.lead();
    this.men[1].n.brain = () => this.second();
  }
  private get still() {
    return this.mode !== 'calm';
  }
  /** Along the edge of the road, where nothing is parked and no goods stand. */
  private lead() {
    const m = this.up[0],
      w = this.T.g.world,
      r = w.roads[this.road],
      p = r.p,
      n = m?.n;
    if (this.still || !n) return;
    const k = this.k,
      e = Math.max(0, Math.min(p.length - 3, k + 3)),
      a = Math.max(0, e - 3),
      dx = p[e] - p[a],
      dz = p[e + 2] - p[a + 2],
      l = Math.hypot(dx, dz) || 1,
      o = this.side * Math.max(0.3, r.w / 2 - 0.8),
      x = p[k] - (dz / l) * o,
      z = p[k + 2] + (dx / l) * o;
    if (Math.hypot(x - n.position.x, z - n.position.z) < 1.4 || n.stuck > 2) {
      n.stuck = 0;
      this.k += 3 * this.dir;
      if (this.k < 0 || this.k >= p.length) this.turn();
    }
    n.tx = x;
    n.tz = z;
    n.ts = PACE;
  }
  private second() {
    const [a, b] = this.up;
    if (this.still || !b) return;
    const n = b.n,
      y = a.n.yaw,
      x = a.pos.x - Math.sin(y) * 1.5 + Math.cos(y) * 0.5,
      z = a.pos.z - Math.cos(y) * 1.5 - Math.sin(y) * 0.5,
      d = Math.hypot(x - n.position.x, z - n.position.z);
    if (d < 0.25) {
      n.ts = 0;
      return;
    }
    n.tx = x;
    n.tz = z;
    n.ts = Math.min(2.6, PACE + (d - 0.7) * 0.8);
  }
  /** The road ends: on along another wide one, or back. */
  private turn() {
    const w = this.T.g.world,
      r = w.roads[this.road],
      node = this.dir > 0 ? r.b : r.a,
      next: [number, number][] = [];
    for (const q of w.roads.keys()) {
      const o = w.roads[q];
      if (q === this.road || o.w < 4.4 || o.dk !== undefined) continue;
      if (o.a === node) next.push([q, 1]);
      else if (o.b === node) next.push([q, -1]);
    }
    if (!next.length) {
      this.dir *= -1;
      this.side *= -1;
      this.k = Math.max(0, Math.min(r.p.length - 3, this.k));
      return;
    }
    const wide = next.filter(([q]) => w.roads[q].w >= 7),
      [q, d] = (wide.length ? wide : next)[Math.floor(Math.random() * (wide.length || next.length))];
    this.road = q;
    this.dir = d;
    this.k = d > 0 ? 0 : w.roads[q].p.length - 3;
  }
  protected calm() {
    const T = this.T,
      P = T.g.player,
      m = this.up[0];
    if (T.strict || !T.asks || P.state !== 'foot') return;
    if (m.sees && m.pos.distanceTo(P.position) < 11) {
      T.asked();
      this.stop();
    }
  }
  /** They go on from the nearest point of a road. */
  protected home() {
    const p = this.up[0].pos,
      q = this.T.g.world.nearestRoad(p.x, p.z, 90, 4);
    if (q) {
      this.road = q.index;
      this.k = q.k;
    }
    this.T.asked();
    return true;
  }
  get far() {
    const P = this.T.g.player.position;
    return this.men.every((m) => flat(m.pos, P) > 140);
  }
}
