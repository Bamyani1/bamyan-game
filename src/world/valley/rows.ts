/** All shops that come with the tiles as one bazaar for its people (actors/folk.ts), in a city that has no town of its own. */
import type { Fronts, Front } from '../town/fronts';
import type { Evening } from './evening';
import type { ShopAt } from '../town/rooms/plan';
/** What the people need to know of a bazaar. */
export type Bazaar = Pick<Fronts, 'list' | 'free' | 'of' | 'at' | 'open' | 'shut' | 'cover' | 'today' | 'now' | 'reset' | 'update' | 'kit'>;
type Hours = Parameters<Fronts['today']>[0];
export class Rows implements Bazaar {
  /** the tiles' shops always follow the clock */ free = true;
  private seen = -1;
  private all: Front[] = [];
  private by = new Map<number, Front>();
  private hours: Hours | null = null;
  constructor(private e: Evening) {}
  get list() {
    if (this.seen !== this.e.version) {
      this.seen = this.e.version;
      this.all = this.e.rows.flatMap((r) => r.list);
      this.by = new Map(this.all.map((f) => [f.id, f]));
      if (this.hours) for (const r of this.e.rows) r.today(this.hours);
    }
    return this.all;
  }
  of(id: number) {
    void this.list;
    return this.by.get(id) ?? null;
  }
  at(u: ShopAt, x: number, z: number) {
    return this.e.rows[0]?.at(u, x, z) ?? [u.x, u.z];
  }
  open(f: Front, t?: number) {
    return f.row.open(f, t);
  }
  shut(f: Front, on: boolean, now = false) {
    f.row.shut(f, on, now);
  }
  cover(f: Front, on: boolean, now = false) {
    f.row.cover(f, on, now);
  }
  today(h: Hours) {
    this.hours = h;
    this.seen = -1;
  }
  now() {
    for (const r of this.e.rows) r.now();
  }
  /** The people leave: whoever held a shutter lets go of it. */
  reset() {
    for (const f of this.list) f.held = false;
    this.now();
  }
  /** the tiles move them, see Village.update */ update() {}
  kit() {
    return [];
  }
}
