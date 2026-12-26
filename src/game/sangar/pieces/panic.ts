import type { NpcModel } from '../../../core/types';
import type { Person } from '../../../actors/person';
import type { Run } from '../../run';
type P2 = [x: number, z: number];
/** One grown person who runs: from a door, along points, and away. */
export interface Runner {
  model: Exclude<NpcModel, 'boy'>;
  look: number;
  from: P2;
  way: P2[];
  /** seconds after the start */ at?: number;
  walk?: boolean;
  name?: string;
}
let serial = 0;
/**
 * People who run for their lives along ways that are given. `panic()` of the street people leaves out everybody who belongs to a story, so these have their own.
 * They come out of a door one after the other and are taken away where nobody looks.
 */
export class Panic {
  on: { n: Person; r: Runner; i: number; going: boolean; end: boolean }[] = [];
  private wait: { r: Runner; t: number }[] = [];
  constructor(private m: Run) {
    m.each((dt) => this.update(dt), true);
    m.after(() => this.clear());
  }
  start(list: Runner[]) {
    for (const r of list) this.wait.push({ r, t: r.at ?? 0 });
  }
  /** How many still run or are still to come. */
  get left() {
    return this.on.length + this.wait.length;
  }
  clear() {
    for (const q of this.on) {
      q.n.remove();
      this.m.people.delete(q.n.id);
    }
    this.on = [];
    this.wait = [];
  }
  private unseen(p: { x: number; y: number; z: number }) {
    const c = this.m.g.camera,
      e = c.matrixWorld.elements,
      dx = p.x - c.position.x,
      dz = p.z - c.position.z,
      l = Math.hypot(dx, dz) || 1;
    return l > 90 || (l > 12 && (-e[8] * dx - e[10] * dz) / l < 0.3);
  }
  private update(dt: number) {
    const g = this.m.g;
    for (const w of [...this.wait])
      if ((w.t -= dt) <= 0) {
        this.wait.splice(this.wait.indexOf(w), 1);
        const { r } = w,
          [x, z] = r.from,
          q = r.way[0] ?? r.from,
          n = this.m.person(
            'flee' + serial++,
            r.model,
            r.name ?? '',
            { x, z, y: g.world.floorAt(x, z), yaw: Math.atan2(q[0] - x, q[1] - z) },
            { look: r.look },
          ) as unknown as Person;
        this.on.push({ n, r, i: 0, going: false, end: false });
      }
    for (const q of [...this.on]) {
      if (q.n.gone || q.n.down) {
        this.on.splice(this.on.indexOf(q), 1);
        continue;
      }
      if (q.end) {
        if (this.unseen(q.n.position)) {
          q.n.remove();
          this.m.people.delete(q.n.id);
          this.on.splice(this.on.indexOf(q), 1);
        }
        continue;
      }
      if (!q.going) {
        const t = q.r.way[q.i];
        if (!t) {
          q.end = true;
          continue;
        }
        q.going = true;
        void q.n.walkTo(t[0], t[1], { run: !q.r.walk, stop: 1.4 }).then(() => {
          q.i++;
          q.going = false;
        });
      }
    }
  }
}
