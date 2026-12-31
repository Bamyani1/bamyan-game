/** Where one can walk beside a road of a city of tiles alone: the strip between the tar and the houses, measured once at each point of a road. */
import type { Game } from '../core/types';
export interface Strip {
  /** metres from the middle of the road, nearest and furthest */ lo: number;
  hi: number;
  /** between the two carriageways of one street: nobody walks there. The road on the other side, else -1 */ mate: number;
}
const REACH = 7,
  STEP = 0.35,
  /** goods and steps before the shops */ GOODS = 1.3;
export class Pave {
  private known = new Map<number, Strip>();
  constructor(private g: Game) {
    for (const e of ['valley:enter', 'valley:leave'] as const) g.on(e, () => this.known.clear());
  }
  /** side: 1 or -1 along (-dz, dx), where (dx, dz) leads from one point of the road to the next. */
  at(road: number, k: number, side: number): Strip {
    const id = (road * 4096 + k / 3) * 2 + (side > 0 ? 1 : 0);
    let s = this.known.get(id);
    if (!s) this.known.set(id, (s = this.measure(road, k, side)));
    return s;
  }
  /** The side with houses, the asked one if both have them; 0: a carriageway between two others. */
  side(road: number, k: number, side: number) {
    return this.at(road, k, side).mate < 0 ? side : this.at(road, k, -side).mate < 0 ? -side : 0;
  }
  /** A place on the strip as an offset with its sign, 0: none; u: 0 at the tar, 1 at the houses. */
  off(road: number, k: number, side: number, u: number) {
    const s = this.side(road, k, side);
    if (!s) return 0;
    const q = this.at(road, k, s);
    return s * (q.lo + (q.hi - q.lo) * u);
  }
  /** The same spot of the street on the outer carriageway that way: its road and point, and the side with houses. */
  over(road: number, k: number, side: number, n = 0): { road: number; k: number; side: number } | null {
    const m = this.at(road, k, side).mate;
    if (m < 0) return n ? { road, k, side } : null;
    if (n > 3) return null;
    const R = this.g.world.roads,
      a = R[road].p,
      b = R[m].p;
    let j = 0,
      d = 1e9;
    for (let i = 0; i < b.length; i += 3) {
      const e = (b[i] - a[k]) ** 2 + (b[i + 2] - a[k + 2]) ** 2;
      if (e < d) {
        d = e;
        j = i;
      }
    }
    const [dx, dz] = this.way(m, j),
      s = (b[j] - a[k]) * -dz + (b[j + 2] - a[k + 2]) * dx > 0 ? 1 : -1;
    return this.over(m, j, s, n + 1);
  }
  /** The road's direction at a point. */
  way(road: number, k: number): [number, number] {
    const p = this.g.world.roads[road].p,
      a = Math.max(0, k - 3),
      b = Math.min(p.length - 3, k + 3),
      dx = p[b] - p[a],
      dz = p[b + 2] - p[a + 2],
      l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  }
  private measure(road: number, k: number, side: number): Strip {
    const w = this.g.world,
      r = w.roads[road],
      [dx, dz] = this.way(road, k),
      y = r.p[k + 1],
      edge = r.w / 2 + 0.5;
    let e = r.w / 2 + 0.3,
      wall = false;
    for (; e < r.w / 2 + REACH; e += STEP) {
      const x = r.p[k] - dz * side * e,
        z = r.p[k + 2] + dx * side * e;
      if (w.prints?.has(x, z, 0.35)) {
        wall = true;
        break;
      }
      /* down into the river, or up a wall of earth */ if (Math.abs(w.heightAt(x, z) - y) > 0.5 + e * 0.12 || w.wetAt(x, z) > 0.5) break;
      const o = w.tarAt(x, z, road);
      if (o < 0) continue;
      const [ox, oz] = this.way(o, this.near(o, x, z)),
        c = ox * dx + oz * dz;
      /* across a side street he goes straight on */ if (Math.abs(c) < 0.8) continue;
      if (r.w >= 7 && w.roads[o].w >= 7) return { lo: edge, hi: edge, mate: o };
      break;
    }
    const free = e - STEP - (wall && e - r.w / 2 > 3.2 ? GOODS : 0),
      hi = Math.min(free, edge + 5),
      /* behind the lamps, see lampLine in valley/village.worker.ts */ lo = /^(trunk|primary|secondary|tertiary)/.test(r.cls) && hi > edge + 0.9 ? edge + 0.9 : /* a bazaar road without cars: beside the tables in its middle */ r.cls === 'pedestrian' && r.w > 4 ? 1.75 : edge;
    /* the houses leave no room: along the edge of the road */ if (hi < lo) return { lo: Math.max(0.3, r.w / 2 - 0.6), hi: Math.max(0.3, r.w / 2 - 0.6, free), mate: -1 };
    return { lo, hi, mate: -1 };
  }
  private near(road: number, x: number, z: number) {
    const p = this.g.world.roads[road].p;
    let j = 0,
      d = 1e9;
    for (let i = 0; i < p.length; i += 3) {
      const e = (p[i] - x) ** 2 + (p[i + 2] - z) ** 2;
      if (e < d) {
        d = e;
        j = i;
      }
    }
    return j;
  }
}
