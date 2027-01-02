/** Lists that are in the world only while their tile is loaded: doors, shops, rooms, seats. Bamyan's town is one tile that is always there (TOWN), so a reader needs no second way for it. */
import type { ShopAt } from './town/rooms/plan';
import type { Hall, Seat } from './town/rooms/halls';
export interface Lists {
  /** front doors: x, y, z, yaw outwards */ doors: Float32Array;
  /** width and height of each door */ doorSize: Float32Array;
  shops: ShopAt[];
  halls: Hall[];
  seats: Seat[];
  /** tables in a bazaar road: x, y, z, yaw (town/street/tents_plan.ts) */ tables: Float32Array;
  /** bulbs over the stalls of free life: x, y, z, the hour they go out (game/life/lamp.ts) */ stalls: Float32Array;
  /** cameras on poles along main roads: x, y of the foot, z, yaw towards the road (city/cameras.ts) */ cams: Float32Array;
  /** lamps of a hand-built place: x, y, z. At night the nearest get a real light (valley/night.ts) */ lamps: Float32Array;
}
export type Kind = keyof Lists;
/** The key of the town; a valley tile has -2 - tileKey, as in World.flues. */
export const TOWN = -1;
type Told<K extends Kind> = (list: Lists[K], key: number, on: boolean) => void;
export class Live {
  private at = new Map<number, Partial<Lists>>();
  private subs = new Map<Kind, Set<Told<Kind>>>();
  /** A tile came, or brings one more list. */
  add(key: number, l: Partial<Lists>) {
    let have = this.at.get(key);
    if (!have) this.at.set(key, (have = {}));
    for (const k of Object.keys(l) as Kind[]) {
      if (have[k]) this.tell(k, key, false);
      (have as Record<Kind, unknown>)[k] = l[k];
      this.tell(k, key, true);
    }
  }
  /** The tile went: every reader hears it before its lists are forgotten. */
  drop(key: number) {
    const have = this.at.get(key);
    if (!have) return;
    for (const k of Object.keys(have) as Kind[]) this.tell(k, key, false);
    this.at.delete(key);
  }
  private tell(k: Kind, key: number, on: boolean) {
    const l = this.at.get(key)?.[k];
    if (l) for (const f of this.subs.get(k) ?? []) f(l, key, on);
  }
  /** Every list of this kind that is there now, the town's first. */
  all<K extends Kind>(k: K): Lists[K][] {
    const o: Lists[K][] = [],
      t = this.at.get(TOWN)?.[k];
    if (t) o.push(t as Lists[K]);
    for (const [key, l] of this.at) if (key !== TOWN && l[k]) o.push(l[k] as Lists[K]);
    return o;
  }
  of<K extends Kind>(k: K, key: number) {
    return this.at.get(key)?.[k] as Lists[K] | undefined;
  }
  /** f hears of every list of this kind: those that are there now, and each that comes (on) or goes. Returns the way to stop hearing. */
  on<K extends Kind>(k: K, f: Told<K>) {
    let s = this.subs.get(k);
    if (!s) this.subs.set(k, (s = new Set()));
    s.add(f as Told<Kind>);
    for (const [key, l] of this.at) if (l[k]) f(l[k] as Lists[K], key, true);
    return () => void s!.delete(f as Told<Kind>);
  }
  /** Tiles and entries of each kind, for tests that go away and come back. */
  get count() {
    const n: Record<string, number> = { tiles: this.at.size };
    for (const l of this.at.values()) for (const k of Object.keys(l) as Kind[]) n[k] = (n[k] ?? 0) + l[k]!.length;
    return n;
  }
}
