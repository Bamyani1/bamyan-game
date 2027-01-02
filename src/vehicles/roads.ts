import type { Game } from '../core/types';
import type { Road } from '../world/world';
import { here, level } from '../city';
import { life, squareAt } from '../city/life';
import { inCore, middleOf, tileAt, tileKey } from '../world/valley/format';
/** In a city with main streets nobody drives through the quiet lanes (src/city); in Bamyan every road counts. */ const busy = (r: Road) => {
  if (!here.streets) return true;
  /* two cars that meet there can't pass */ if (r.w < 4.5 && !r.oneway) return false;
  const q = Math.floor(r.p.length / 6) * 3;
  return level(r.p[q], r.p[q + 2]) !== 'quiet';
};
/** The third number is 1 on a deck (world/decks.ts). */
export type P2 = [number, number, number?];
const cell = (x: number, z: number) => (Math.floor(x / 64) + 2048) * 4096 + Math.floor(z / 64) + 2048;
/** forward, sideways */ const LOOP = [
  [5, 3.5],
  [10, 6.5],
  [15, 7],
  [20, 4.5],
  [22, 0],
  [20, -4.5],
  [15, -7],
  [10, -6.5],
  [5, -3.5],
];
const COST: Record<string, number> = { primary: 1, secondary: 1, tertiary: 1.1, unclassified: 1.3, residential: 1.8, service: 1.7, track: 3 };
export const LIMIT: Record<string, number> = { primary: 13, secondary: 12.5, tertiary: 10.5, unclassified: 9.5, residential: 6.5, service: 5.5, track: 5 };
/** m/s where nobody lives beside the road. */ const OPEN: Record<string, number> = { primary: 20.5, secondary: 18, tertiary: 14, unclassified: 11.5 };
/** How much of the traffic a metre of each kind of road carries. */ const LOAD: Record<string, number> = {
  primary: 1,
  secondary: 1,
  tertiary: 0.7,
  unclassified: 0.2,
};
export interface Edge {
  i: number;
  fwd: boolean;
}
export class Roads {
  /** edge index lists per node */ adj: number[][];
  len: number[];
  /** edges traffic may use */ live: boolean[];
  drivable: boolean[];
  /** runs past the end of the map, where the player cannot follow */ private past: boolean[];
  samples: { x: number; z: number; i: number; k: number; /** metres of road it stands for */ m: number }[] = [];
  private bridgeRoad: { b: Game['world']['j']['bridges'][number]; pts: number[] }[] = [];
  /** Tiny roundabouts: one car crosses at a time, or they lock each other in. */ rings: {
    x: number;
    z: number;
    r: number;
    who: object | null;
    /** the one crossing has reached the ring */ in: boolean;
    t: number;
  }[] = [];
  private bcells = new Map<number, number[]>();
  constructor(private g: Game) {
    const { roads, nodes, bridges } = g.world,
      land = (this.land = new Set(g.world.valley?.tiles.map(([i, k]) => tileKey(i, k))));
    this.adj = nodes.map(() => []);
    this.len = roads.map((r) => {
      let l = 0;
      for (let k = 3; k < r.p.length; k += 3) l += Math.hypot(r.p[k] - r.p[k - 3], r.p[k + 2] - r.p[k - 1]);
      return l;
    });
    const end = g.world.end;
    this.past = roads.map((r) => {
      if (end) for (let k = 0; k < r.p.length; k += 3) if (end.room(r.p[k], r.p[k + 2]) < 0) return true;
      return false;
    });
    this.drivable = roads.map((r) => r.cls in COST && r.w >= 3);
    roads.forEach((r, i) => {
      if (this.drivable[i]) {
        this.adj[r.a].push(i);
        if (r.b !== r.a) this.adj[r.b].push(i);
      }
    });
    {
      const used = new Set<number>();
      const loop = (n: number, goal: number, len: number, way: number[]): number[] | null => {
        if (n === goal) return way;
        if (way.length > 9) return null;
        for (const i of this.adj[n]) {
          const r = roads[i];
          if (!r.oneway || r.a !== n || way.includes(i) || len + this.len[i] > 75) continue;
          const q = loop(r.b, goal, len + this.len[i], [...way, i]);
          if (q) return q;
        }
        return null;
      };
      roads.forEach((r, i) => {
        if (!r.oneway || used.has(i) || !this.drivable[i]) return;
        const w = loop(r.b, r.a, this.len[i], [i]);
        if (!w) return;
        let x0 = 1e9,
          x1 = -1e9,
          z0 = 1e9,
          z1 = -1e9;
        for (const j of w) {
          used.add(j);
          const p = roads[j].p;
          for (let k = 0; k < p.length; k += 3) {
            x0 = Math.min(x0, p[k]);
            x1 = Math.max(x1, p[k]);
            z0 = Math.min(z0, p[k + 2]);
            z1 = Math.max(z1, p[k + 2]);
          }
        }
        const s = Math.max(x1 - x0, z1 - z0) / 2;
        if (s < 12) this.rings.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: s, who: null, in: false, t: 0 });
      });
    }
    // Traffic: drop dead ends again and again, except through roads that leave the map.
    this.live = this.drivable.map(
      (d, i) =>
        d && roads[i].cls !== 'track' && this.maxSlope(roads[i]) < (inCore(tileAt(roads[i].p[0]), tileAt(roads[i].p[2])) ? 0.3 : 0.45) && busy(roads[i]),
    );
    const edgeOfMap = (n: number) => this.beyond(nodes[n][0], nodes[n][2], 60);
    const ends = new Set<number>(),
      cut = new Map<number, number[]>();
    for (let ch = true; ch;) {
      ch = false;
      this.adj.forEach((a, n) => {
        const l = a.filter((i) => this.live[i]);
        if (l.length !== 1 || edgeOfMap(n) || ends.has(n)) return;
        const i = l[0],
          m = roads[i].a === n ? roads[i].b : roads[i].a,
          way = [...(cut.get(n) ?? []), i],
          total = way.reduce((s, j) => s + this.len[j], 0);
        ch = true;
        if (total > 700 && (here.core || roads[way[0]].cls !== 'service') && !inCore(tileAt(nodes[n][0]), tileAt(nodes[n][2]))) {
          /* the long way up a valley: people live there, and drive home and back; in a city a service road only leads to a gate, such as that of the television masts */ for (const j of way) this.live[j] = true;
          const t = roads[way[0]],
            lone = (q: number) => this.adj[q].filter((j) => this.live[j]).length === 1;
          ends.add(lone(t.a) ? t.a : t.b).add(n);
          return;
        }
        this.live[i] = false;
        if (total > (cut.get(m) ?? []).reduce((s, j) => s + this.len[j], 0)) cut.set(m, way);
      });
    }
    roads.forEach((r, i) => {
      if (this.live[i])
        for (let k = 6; k < r.p.length - 6; k += 9)
          if (!this.beyond(r.p[k], r.p[k + 2], 24))
            this.samples.push({ x: r.p[k], z: r.p[k + 2], i, k, m: this.len[i] / Math.max(1, Math.ceil((r.p.length - 12) / 9)) });
    });
    {
      const home = (x: number, z: number) => {
        const k = cell(x, z);
        this.homes.set(k, (this.homes.get(k) ?? 0) + 1);
      };
      for (const b of g.world.buildings) home(b.p[0], b.p[1]);
      for (const t of g.world.light?.tiles.values() ?? [])
        for (let q = 0; q < t.houses.length; q += 7) home(middleOf(t.i) + t.houses[q] / 16, middleOf(t.k) + t.houses[q + 1] / 16);
    }
    const box = roads.map((r) => {
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (let k = 0; k < r.p.length; k += 3) {
        x0 = Math.min(x0, r.p[k]);
        x1 = Math.max(x1, r.p[k]);
        z0 = Math.min(z0, r.p[k + 2]);
        z1 = Math.max(z1, r.p[k + 2]);
      }
      return [x0 - 60, x1 + 60, z0 - 60, z1 + 60];
    });
    for (const b of bridges) {
      const near = roads.filter((r, i) => r.w >= 4 && b.x > box[i][0] && b.x < box[i][1] && b.z > box[i][2] && b.z < box[i][3]);
      let best: Road | null = null,
        d = 1e9;
      for (const r of near)
        for (let k = 0; k < r.p.length; k += 3) {
          const q = Math.hypot(r.p[k] - b.x, r.p[k + 2] - b.z);
          if (q < d) {
            d = q;
            best = r;
          }
        }
      const pts: number[] = [];
      if (best)
        for (const r of near)
          for (let k = 0; k < r.p.length; k += 3) if (Math.hypot(r.p[k] - b.x, r.p[k + 2] - b.z) < b.len / 2 + 12) pts.push(r.p[k], r.p[k + 1], r.p[k + 2]);
      this.bridgeRoad.push({ b, pts });
    }
    g.world.buildings.forEach((b, i) => {
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (let k = 0; k < b.p.length; k += 2) {
        x0 = Math.min(x0, b.p[k]);
        x1 = Math.max(x1, b.p[k]);
        z0 = Math.min(z0, b.p[k + 1]);
        z1 = Math.max(z1, b.p[k + 1]);
      }
      for (let a = Math.floor(x0 / 16); a <= Math.floor(x1 / 16); a++)
        for (let c = Math.floor(z0 / 16); c <= Math.floor(z1 / 16); c++) {
          const k = (a + 512) * 1024 + c + 512;
          let q = this.bcells.get(k);
          if (!q) this.bcells.set(k, (q = []));
          q.push(i);
        }
    });
  }
  /** houses in each square of 64 m */ private homes = new Map<number, number>();
  /** 1 in open country, 0 between houses. */
  open(x: number, z: number) {
    let n = 0;
    for (let a = -64; a <= 64; a += 64) for (let b = -64; b <= 64; b += 64) n += this.homes.get(cell(x + a, z + b)) ?? 0;
    return Math.min(1, Math.max(0, (14 - n) / 11));
  }
  /** Metres of main road around, or as much smaller road as carries the same traffic, at the last place asked for in `about`. */
  get metres() {
    return this.local.m;
  }
  /** The spots of `samples` within about 420 m, listed again after every 40 m. */
  about(x: number, z: number) {
    const L = this.local;
    if (Math.hypot(x - L.x, z - L.z) > 40) {
      L.x = x;
      L.z = z;
      L.s = this.samples.filter((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < 176400);
      L.m = L.s.reduce((t, s) => t + s.m * (LOAD[this.g.world.roads[s.i].cls] ?? 0.08), 0);
    }
    return L.s;
  }
  private local = { x: 1e9, z: 1e9, s: this.samples, m: 0 };
  /** Tiles of the valleys. */ private land = new Set<number>();
  /** Less than `m` metres of ground are left here. The unseen wall at the end of the map stands 14 m inside (world/terrain.ts, fence). */
  beyond(x: number, z: number, m = 20) {
    return !(this.has(x + m, z) && this.has(x - m, z) && this.has(x, z + m) && this.has(x, z - m));
  }
  /** The map has ground here. */
  has(x: number, z: number) {
    const i = tileAt(x),
      k = tileAt(z);
    return inCore(i, k) || this.land.has(tileKey(i, k));
  }
  private maxSlope(r: Road) {
    let m = 0;
    for (let k = 3; k < r.p.length; k += 3)
      m = Math.max(m, Math.abs(r.p[k + 1] - r.p[k - 2]) / Math.max(1.5, Math.hypot(r.p[k] - r.p[k - 3], r.p[k + 2] - r.p[k - 1])));
    return m;
  }
  inBuilding(x: number, z: number) {
    if (this.g.world.prints) return this.g.world.prints.has(x, z);
    for (const i of this.bcells.get((Math.floor(x / 16) + 512) * 1024 + Math.floor(z / 16) + 512) ?? []) {
      const p = this.g.world.buildings[i].p;
      let c = false;
      for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2)
        if (p[a + 1] > z !== p[b + 1] > z && x < ((p[b] - p[a]) * (z - p[a + 1])) / (p[b + 1] - p[a + 1]) + p[a]) c = !c;
      if (c) return true;
    }
    return false;
  }
  /** Height of the bridge deck here, or null. The road line carries the deck height. */
  deck(x: number, z: number, pad = 0): number | null {
    for (const { b, pts } of this.bridgeRoad) {
      const dx = x - b.x,
        dz = z - b.z;
      if (Math.abs(dx) > 40 || Math.abs(dz) > 40) continue;
      const s = Math.sin(b.yaw),
        c = Math.cos(b.yaw),
        l = dx * s + dz * c,
        w = dx * c - dz * s;
      if (Math.abs(l) > b.len / 2 + pad || Math.abs(w) > b.w / 2) continue;
      let y = 0,
        t = 0;
      for (let k = 0; k < pts.length; k += 3) {
        const pl = (pts[k] - b.x) * s + (pts[k + 2] - b.z) * c,
          q = 1 / (0.05 + (pl - l) ** 2) ** 1.5;
        y += pts[k + 1] * q;
        t += q;
      }
      return t ? y / t : b.y;
    }
    return null;
  }
  get bridges() {
    return this.bridgeRoad;
  }
  ground(x: number, z: number) {
    const h = this.g.world.decks?.floor(x, z, 1e9) ?? this.g.world.heightAt(x, z),
      d = this.deck(x, z);
    return d !== null && d > h ? d : h;
  }
  other(e: Edge) {
    const r = this.g.world.roads[e.i];
    return e.fwd ? r.b : r.a;
  }
  /** From one road into the next is a turn of more than 120 degrees, as where three valley roads meet: nobody takes it if there is another way. */
  sharp(e: Edge, f: Edge) {
    const [ax, az] = this.leaving({ i: e.i, fwd: !e.fwd }),
      [bx, bz] = this.leaving(f);
    return ax * bx + az * bz > 0.5;
  }
  /** Direction in which a road leaves its first node, over about 12 m. */
  private leaving(e: Edge): [number, number] {
    const p = this.g.world.roads[e.i].p,
      n = p.length / 3,
      at = (q: number) => (e.fwd ? q : n - 1 - q) * 3,
      a = at(0);
    let k = 1;
    while (k < n - 1 && Math.hypot(p[at(k)] - p[a], p[at(k) + 2] - p[a + 2]) < 12) k++;
    const x = p[at(k)] - p[a],
      z = p[at(k) + 2] - p[a + 2],
      l = Math.hypot(x, z) || 1;
    return [x / l, z / l];
  }
  /** Metres to the right of the middle where one drives on a main street with measured sides; u: 0 the lane on his left, 1 the one at the kerb. Undefined: no such street. */
  lane(e: Edge, u: number) {
    const r = this.g.world.roads[e.i];
    if (!r.lanes || r.w < 8) return undefined;
    const [l, k] = r.park ? (e.fwd ? r.park : [r.park[1], r.park[0]]) : [0, 0],
      m = Math.floor(r.p.length / 6) * 3,
      sq = r.dk === undefined && !!squareAt(r.p[m], r.p[m + 2]),
      /* on a square the edge is for those who stop or wait, and round its middle the way is smoothed inwards */ edge = k || r.w < 13 || !sq ? k : 3,
      a = r.oneway ? (sq ? 1.3 : 0.3) + l - r.w / 2 : 0.2,
      b = r.w / 2 - edge - 0.3,
      n = Math.max(1, Math.min(4, Math.floor((b - a) / 3.1)));
    return a + ((Math.min(n - 1, Math.floor(u * n)) + 0.5) * (b - a)) / n;
  }
  /** Points of an edge in travel direction: x, z, width, limit, one lane, on a deck, metres to the right if he keeps to a lane (see `lane`). */
  points(e: Edge, from = 0, to = 1e9, u = -1): number[][] {
    const r = this.g.world.roads[e.i],
      n = r.p.length / 3,
      o: number[][] = [];
    const lim = LIMIT[r.cls] ?? 6,
      top = Math.min(OPEN[r.cls] ?? lim, r.paved ? 99 : 14),
      lane = u < 0 ? undefined : this.lane(e, u);
    for (let q = 0; q < n; q++) {
      const k = e.fwd ? q : n - 1 - q;
      if (k < from || k > to) continue;
      const x = r.p[k * 3],
        z = r.p[k * 3 + 2];
      o.push([x, z, r.w, top > lim ? lim + (top - lim) * this.open(x, z) : lim, r.oneway || r.w < 5 ? 1 : 0 /* a lane for one car: drive in its middle */, r.dk === undefined ? 0 : 1, ...(lane === undefined ? [] : [lane])]);
    }
    return o;
  }
  /** ay, by: heights of both ends, where they may be on a deck. */
  route(ax: number, az: number, bx: number, bz: number, ay?: number, by?: number): P2[] {
    const W = this.g.world,
      R = W.roads;
    const near = (x: number, z: number, y?: number) => {
      for (const m of [40, 160, 600]) {
        const n = W.nearestRoad(x, z, m, 3, y);
        if (n) return n;
      }
      return null;
    };
    const s = near(ax, az, ay),
      t = near(bx, bz, by);
    if (!s || !t)
      return [
        [ax, az],
        [bx, bz],
      ];
    const sk = s.k / 3,
      tk = t.k / 3;
    const seg = (r: Road, a: number, b: number) => {
      const o: P2[] = [],
        put = (k: number) => o.push(r.dk === undefined ? [r.p[k * 3], r.p[k * 3 + 2]] : [r.p[k * 3], r.p[k * 3 + 2], 1]);
      if (a <= b) for (let k = a; k <= b; k++) put(k);
      else for (let k = a; k >= b; k--) put(k);
      return o;
    };
    if (s.index === t.index) return seg(s.road, sk, tk);
    const N = this.adj.length,
      dist = new Float64Array(N).fill(1e12),
      prev = new Int32Array(N).fill(-1),
      done = new Uint8Array(N);
    const c = (i: number, fwd: boolean) => (COST[R[i].cls] ?? 4) * (R[i].oneway && !fwd ? 3 : 1) * (this.past[i] ? 30 : 1);
    const sf = sk / Math.max(1, s.road.p.length / 3 - 1),
      tf = tk / Math.max(1, t.road.p.length / 3 - 1);
    dist[s.road.b] = this.len[s.index] * (1 - sf) * c(s.index, true);
    const da = this.len[s.index] * sf * c(s.index, false);
    if (da < dist[s.road.a]) dist[s.road.a] = da;
    const ea = this.len[t.index] * tf * c(t.index, true),
      eb = this.len[t.index] * (1 - tf) * c(t.index, false);
    let best = 1e12,
      end = -1;
    const heap: [number, number][] = [
      [dist[s.road.a], s.road.a],
      [dist[s.road.b], s.road.b],
    ];
    const push = (d: number, n: number) => {
      let i = heap.push([d, n]) - 1;
      while (i) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const r = heap[0],
        l = heap.pop()!;
      if (heap.length) {
        heap[0] = l;
        let i = 0;
        for (;;) {
          let m = i;
          for (const q of [2 * i + 1, 2 * i + 2]) if (q < heap.length && heap[q][0] < heap[m][0]) m = q;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return r;
    };
    if (heap[0][0] > heap[1][0]) heap.reverse();
    while (heap.length) {
      const [d, n] = pop();
      if (done[n]) continue;
      done[n] = 1;
      if (d > best) break;
      if (n === t.road.a && d + ea < best) {
        best = d + ea;
        end = n;
      }
      if (n === t.road.b && d + eb < best) {
        best = d + eb;
        end = n;
      }
      for (const i of this.adj[n]) {
        const r = R[i],
          f = r.a === n,
          m = f ? r.b : r.a;
        const q = d + this.len[i] * c(i, f) + 4;
        if (q < dist[m]) {
          dist[m] = q;
          prev[m] = i;
          push(q, m);
        }
      }
    }
    if (end < 0)
      return [
        [ax, az],
        [bx, bz],
      ];
    const legs: P2[][] = [];
    let n = end;
    while (prev[n] >= 0) {
      const r = R[prev[n]],
        f = r.b === n;
      const L = r.p.length / 3 - 1;
      legs.push(f ? seg(r, 0, L) : seg(r, L, 0));
      n = f ? r.a : r.b;
      if (legs.length > 400) break;
    }
    legs.push(seg(s.road, sk, n === s.road.b && !(n === s.road.a && sf < 0.5) ? s.road.p.length / 3 - 1 : 0));
    legs.reverse();
    legs.push(end === t.road.a ? seg(t.road, 0, tk) : seg(t.road, t.road.p.length / 3 - 1, tk));
    const o: P2[] = [];
    for (const l of legs)
      for (const p of l) {
        const q = o[o.length - 1];
        if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.5) o.push(p);
      }
    return o;
  }
  /** Fills long gaps between waypoints with the road route and removes there-and-back spurs. */
  /** A loop of 7 m radius on open, level ground, near the end of a dead leg. */
  private turn(o: P2[], i: number) {
    const W = this.g.world;
    let best = { i, j: i, pts: [o[i]] as P2[] },
      bad = 1e9,
      back = 0;
    for (let m = i; m > 1 && back < 90; back += Math.hypot(o[m][0] - o[m - 1][0], o[m][1] - o[m - 1][1]), m--) {
      const p = o[m],
        l = Math.hypot(p[0] - o[m - 1][0], p[1] - o[m - 1][1]) || 1,
        fx = (p[0] - o[m - 1][0]) / l,
        fz = (p[1] - o[m - 1][1]) / l;
      let j = i;
      if (m < i) {
        let d = 3;
        for (let k = i + 1; k < Math.min(o.length, i + (i - m) + 8); k++) {
          const q = Math.hypot(o[k][0] - p[0], o[k][1] - p[1]);
          if (q < d) {
            d = q;
            j = k;
          }
        }
        if (d >= 3) continue;
      }
      for (const side of [1, -1]) {
        const pts: P2[] = [p];
        for (const [f, r] of LOOP) pts.push([p[0] + fx * f - fz * r * side, p[1] + fz * f + fx * r * side]);
        pts.push([p[0], p[1]]);
        const y = W.heightAt(p[0], p[1]);
        let c = back * 0.02;
        for (const q of pts) {
          for (const [u, v] of [
            [0, 0],
            [2, 0],
            [-2, 0],
            [0, 2],
            [0, -2],
          ])
            if (this.inBuilding(q[0] + u, q[1] + v)) c += 3;
          c += Math.max(0, Math.abs(W.heightAt(q[0], q[1]) - y) - 0.8);
        }
        if (c < bad) {
          bad = c;
          best = { i: m, j, pts };
        }
      }
    }
    return best;
  }
  expand(points: P2[]): P2[] {
    const o: P2[] = [];
    for (const p of points) {
      const q = o[o.length - 1];
      if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) > 34) {
        const r = this.route(q[0], q[1], p[0], p[1], q[2] ? 1e9 : undefined, p[2] ? 1e9 : undefined);
        for (const v of r) o.push(v);
        if (Math.hypot(r[r.length - 1][0] - p[0], r[r.length - 1][1] - p[1]) > 8) o.push(p);
      } else o.push([...p]);
    }
    // Short there-and-back spikes at waypoints are cut. A long way back is meant: it gets a loop to turn in.
    for (let i = 1; i < o.length - 1;) {
      const ax = o[i][0] - o[i - 1][0],
        az = o[i][1] - o[i - 1][1],
        bx = o[i + 1][0] - o[i][0],
        bz = o[i + 1][1] - o[i][1],
        la = Math.hypot(ax, az),
        lb = Math.hypot(bx, bz);
      if (la < 0.4) {
        o.splice(i, 1);
        if (i > 1) i--;
        continue;
      }
      if ((ax * bx + az * bz) / (la * lb + 1e-6) >= -0.5) {
        i++;
        continue;
      }
      let deep = 0;
      for (let m = i - 1; m >= 0 && deep < 60; m--) {
        let hit = false;
        for (let k = i + 1; k < Math.min(o.length, i + (i - m) + 8) && !hit; k++) hit = Math.hypot(o[m][0] - o[k][0], o[m][1] - o[k][1]) < 3;
        if (!hit) break;
        deep += Math.hypot(o[m][0] - o[m + 1][0], o[m][1] - o[m + 1][1]);
      }
      if (deep < 60) {
        o.splice(i, 1);
        if (i > 1) i--;
        continue;
      }
      const t = this.turn(o, i);
      o.splice(t.i, t.j - t.i + 1, ...t.pts);
      i = t.i + t.pts.length;
    }
    return o;
  }
}
/** Smooth driving line with speed limits. Points every 2.5 m. */
export class Path {
  x: Float32Array;
  z: Float32Array;
  s: Float32Array;
  v: Float32Array;
  k: Float32Array;
  /** its points that lie on a deck; null: none */ up: Uint8Array | null = null;
  n: number;
  len: number;
  /** pts rows: x, z, road width, limit, oneway, on a deck. off: metres to the right as a share of the width (0 = centre). */
  constructor(
    pts: number[][],
    off: number,
    aLat: number,
    dec: number,
    public loop = false,
    maxOff = 1.9,
  ) {
    const D = 2.5,
      lanes = pts.some((p) => p[6] !== undefined),
      side = (p: number[]) => (lanes ? (p[6] ?? (p[4] ? 0 : Math.min(maxOff, p[2] * off))) / off : p[4] ? 0 : p[2]);
    const X: number[] = [],
      Z: number[] = [],
      W: number[] = [],
      L: number[] = [],
      U: number[] = [];
    let acc = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (!i) {
        X.push(p[0]);
        Z.push(p[1]);
        W.push(lanes ? side(p) : p[2]);
        L.push(p[3]);
        U.push(p[5] ?? 0);
        continue;
      }
      const q = pts[i - 1],
        l = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (l < 1e-3) continue;
      let d = D - acc;
      while (d <= l) {
        const t = d / l;
        X.push(q[0] + (p[0] - q[0]) * t);
        Z.push(q[1] + (p[1] - q[1]) * t);
        W.push(side(p));
        L.push(p[3]);
        U.push(p[5] ?? 0);
        d += D;
      }
      acc = l - (d - D);
    }
    const e = pts[pts.length - 1];
    if (X.length < 2 || Math.hypot(X[X.length - 1] - e[0], Z[Z.length - 1] - e[1]) > 0.6) {
      X.push(e[0]);
      Z.push(e[1]);
      W.push(lanes ? side(e) : e[2]);
      L.push(e[3]);
      U.push(e[5] ?? 0);
    }
    if (X.length < 3) {
      X.splice(1, 0, (X[0] + X[1]) / 2);
      Z.splice(1, 0, (Z[0] + Z[1]) / 2);
      W.push(W[0]);
      L.push(L[0]);
      U.push(U[0]);
    }
    if (U.includes(1)) this.up = Uint8Array.from(U);
    const n = X.length;
    const sm = (a: number[], t: number) => {
      for (let r = 0; r < t; r++) {
        let p = a[0];
        for (let i = 1; i < n - 1; i++) {
          const c = a[i];
          a[i] = (p + 2 * c + a[i + 1]) / 4;
          p = c;
        }
      }
    };
    sm(X, 4);
    sm(Z, 4);
    if (off) {
      sm(W, lanes ? 24 : 3); /* over to the lane of the next street little by little */
      const nx = X.slice(),
        nz = Z.slice();
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1),
          b = Math.min(n - 1, i + 1);
        const dx = X[b] - X[a],
          dz = Z[b] - Z[a],
          l = Math.hypot(dx, dz) || 1;
        const o = lanes ? W[i] * off : Math.min(maxOff, W[i] * off);
        nx[i] -= (dz / l) * o;
        nz[i] += (dx / l) * o;
      }
      for (let i = 0; i < n; i++) {
        X[i] = nx[i];
        Z[i] = nz[i];
      }
      sm(X, 3);
      sm(Z, 3);
    }
    /* round what stands in the road: aside by what is missing, and back again over 18 m */ for (const [px, pz, r] of life?.posts ?? [])
      for (let go = 0, R = r + 1.7; go < 4; go++) {
        let d = R - 0.15,
          at = -1;
        for (let i = 0; i < n; i++) {
          const q = Math.hypot(X[i] - px, Z[i] - pz);
          if (q < d) [d, at] = [q, i];
        }
        if (at < 0) break;
        const a = Math.max(0, at - 1),
          b = Math.min(n - 1, at + 1),
          l = Math.hypot(X[b] - X[a], Z[b] - Z[a]) || 1,
          [rx, rz] = [(Z[a] - Z[b]) / l, (X[b] - X[a]) / l],
          s = (X[at] - px) * rx + (Z[at] - pz) * rz < -0.3 ? -1 : 1,
          more = R + 0.1 - d;
        for (let i = 0; i < n; i++) {
          const w = Math.cos((Math.min(1, Math.max(0, Math.abs(i - at) * D - r) / 18) * Math.PI) / 2) ** 2 * more * s;
          X[i] += rx * w;
          Z[i] += rz * w;
        }
        sm(X, 2);
        sm(Z, 2);
      }
    this.n = n;
    this.x = Float32Array.from(X);
    this.z = Float32Array.from(Z);
    this.s = new Float32Array(n);
    this.k = new Float32Array(n);
    this.v = new Float32Array(n);
    for (let i = 1; i < n; i++) this.s[i] = this.s[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]);
    this.len = this.s[n - 1];
    for (let i = 1; i < n - 1; i++) {
      const ax = X[i] - X[i - 1],
        az = Z[i] - Z[i - 1],
        bx = X[i + 1] - X[i],
        bz = Z[i + 1] - Z[i];
      this.k[i] = Math.atan2(az * bx - ax * bz, ax * bx + az * bz) / Math.max(0.5, (Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2);
    }
    for (let i = 0; i < n; i++) this.v[i] = Math.min(L[i], Math.sqrt(aLat / Math.max(1e-4, Math.abs(this.k[i]))));
    for (let i = n - 2; i >= 0; i--) this.v[i] = Math.min(this.v[i], Math.sqrt(this.v[i + 1] ** 2 + 2 * dec * (this.s[i + 1] - this.s[i])));
  }
  idx(s: number) {
    let i = Math.min(this.n - 2, Math.max(0, (s / this.len) * (this.n - 1)) | 0);
    while (i > 0 && this.s[i] > s) i--;
    while (i < this.n - 2 && this.s[i + 1] < s) i++;
    return i;
  }
  /** Writes x, z, tangent x, tangent z, speed limit, curvature, 1 on a deck. `lat` metres to the right. */
  at(s: number, o: number[], lat = 0) {
    if (this.loop) s = ((s % this.len) + this.len) % this.len;
    const i = this.idx(s),
      d = this.s[i + 1] - this.s[i] || 1,
      t = (s - this.s[i]) / d;
    const tx = (this.x[i + 1] - this.x[i]) / d,
      tz = (this.z[i + 1] - this.z[i]) / d;
    let nx = tx,
      nz = tz;
    if (lat) {
      /* beside the line: turn gradually, or a corner makes a jump */ const a = Math.max(0, i - 1),
        b = Math.min(this.n - 1, i + 2),
        f = Math.min(1, Math.max(0, t)),
        p = this.x[i + 1] - this.x[a],
        q = this.z[i + 1] - this.z[a],
        u = this.x[b] - this.x[i],
        w = this.z[b] - this.z[i],
        lp = Math.hypot(p, q) || 1,
        lu = Math.hypot(u, w) || 1;
      nx = (p / lp) * (1 - f) + (u / lu) * f;
      nz = (q / lp) * (1 - f) + (w / lu) * f;
      const l = Math.hypot(nx, nz) || 1;
      nx /= l;
      nz /= l;
    }
    o[0] = this.x[i] + tx * d * t - nz * lat;
    o[1] = this.z[i] + tz * d * t + nx * lat;
    o[2] = tx;
    o[3] = tz;
    const u = Math.min(1, Math.max(0, t));
    o[4] = this.v[i] * (1 - u) + this.v[i + 1] * u;
    o[5] = this.k[i];
    o[6] = this.up ? this.up[i] | this.up[i + 1] : 0;
    return o;
  }
  /** Closest s near a guess (or anywhere with span = Infinity). Returns s; lat (to the right) in out[0]. */
  project(x: number, z: number, guess: number, span: number, out: number[]) {
    let a = 0,
      b = this.n - 2;
    if (span < 1e8 && !this.loop) {
      a = Math.max(0, this.idx(Math.max(0, guess - span * 0.4)));
      b = Math.min(this.n - 2, this.idx(Math.min(this.len, guess + span)) + 1);
    }
    let bd = 1e18,
      bs = guess;
    for (let i = a; i <= b; i++) {
      const dx = this.x[i + 1] - this.x[i],
        dz = this.z[i + 1] - this.z[i],
        l2 = dx * dx + dz * dz || 1;
      let t = ((x - this.x[i]) * dx + (z - this.z[i]) * dz) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = x - this.x[i] - dx * t,
        pz = z - this.z[i] - dz * t,
        d = px * px + pz * pz;
      if (d < bd) {
        bd = d;
        bs = this.s[i] + (this.s[i + 1] - this.s[i]) * t;
        const l = Math.sqrt(l2);
        out[0] = (-px * dz + pz * dx) / l;
      }
    }
    out[1] = Math.sqrt(bd);
    return bs;
  }
}
