/** The evening of the shops that come with a valley tile: roller fronts down, covers over the goods, what hangs in the opening taken in, all by the clock. The town's own shops are kept by its people (actors/folk.ts). */
import type { Game } from '../../core/types';
import { Fronts } from '../town/fronts';
import { TOWN } from '../live';
import { here } from '../../city';
/** Shops in one row of takenIn (town/material.ts): a point of a house can name no more. */
const ROW = 1024,
  /** numbers kept for the shops of one tile */ IDS = 2000;
export class Evening {
  private by = new Map<number, Fronts>();
  /** key: first number and how many */ private held = new Map<number, [number, number]>();
  /** changes with the rows */ version = 0;
  private stop: () => void;
  constructor(private g: Game) {
    this.stop = g.world.live.on('shops', (l, key, on) => {
      if (key === TOWN) {
        if (on) this.held.set(key, [0, l.length]);
        else this.held.delete(key);
        return;
      }
      this.by.get(key)?.dispose();
      this.by.delete(key);
      this.version++;
      if (on) {
        const used = new Set([...this.by.values()].map((f) => Math.floor((f.list[0]?.id ?? 0) / IDS)));
        let n = 0;
        while (used.has(n)) n++;
        this.by.set(key, new Fronts(g, l, this.held.get(key)?.[0] ?? -1, n * IDS));
      }
      else this.held.delete(key);
    });
  }
  /** Before the shops of a tile are registered: where their numbers begin, -1 if the row is full. Every tile counts its shops from 0, so two tiles would move each other's goods. */
  take(key: number, n: number): number {
    /* too many shops for one row: the tiles share the numbers, and only what is near writes them (Fronts.wide) */ if (here?.commerce) {
      this.held.set(key, [0, n]);
      return 0;
    }
    let at = 0;
    for (const [a, m] of [...this.held.values()].sort((p, q) => p[0] - q[0])) {
      if (a - at >= n) break;
      at = Math.max(at, a + m);
    }
    if (at + n > ROW) return -1;
    this.held.set(key, [at, n]);
    return at;
  }
  get rows() {
    return [...this.by.values()];
  }
  update(dt: number) {
    for (const f of this.by.values()) f.update(dt);
  }
  /** One shutter and one cover, drawn once while a city of tiles loads; in Bamyan the people of the town have done it. */
  kit() {
    const f = new Fronts(this.g, [], -1),
      k = f.kit();
    f.dispose();
    return k;
  }
  /** For tests: rows of shops, and how many of their fronts are down. */
  get count() {
    let fronts = 0,
      down = 0;
    for (const f of this.by.values())
      for (const q of f.list) {
        fronts++;
        if (q.k > 0.5) down++;
      }
    return { rows: this.by.size, fronts, down };
  }
  dispose() {
    this.stop();
    for (const f of this.by.values()) f.dispose();
    this.by.clear();
    this.held.clear();
  }
}
/** Writes into the points of one cell where the shops of its tile begin (GOES_IN in town/material.ts reads the number from z and the low bits of w). Below 0: nothing of it moves. */
export function rebase(e: Uint8Array, base: number) {
  for (let q = 3; q < e.length; q += 4) {
    const w = e[q];
    if (w < 4) continue;
    if (base < 0) {
      e[q - 1] = e[q] = 0;
      continue;
    }
    const n = e[q - 1] + (w & 3) * 256 + base;
    e[q - 1] = n & 255;
    e[q] = (w & ~3) | (n >> 8);
  }
}
