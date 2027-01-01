/** The ways the stolen taxi may take: over the flyover of Kote Sangi and on along the real roads towards Jada-e Maiwand, with the flow of the traffic, another way each time. */
import { squareAt } from '../../../../city/life';
import { Path, type Edge, type Roads } from '../../../../vehicles/roads';
import type { Road } from '../../../../world/world';
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** What a metre costs him: he likes main roads. */ const LIKE: Record<string, number> = { primary: 1, secondary: 1.05, tertiary: 1.15, unclassified: 1.5, residential: 1.9 };
/** Jada-e Maiwand, the roundabout with the tower. */ const GOAL: [number, number] = [4554, 1101];
/** Where the two flyovers cross the square. */ const BRIDGE: [number, number] = [-1280, 1240];
/** Places he may go by on the way: the back streets on both sides of the main road, Ali Abad, the long road to the south, Pul-e Surkh Road. */
const BY: [number, number][][] = [[], [[-570, 770]], [[-250, 1790]], [[760, 490]], [[-400, 2055]], [[-570, 770], [760, 490]], [[150, 1780]]];
/** Metres of a road without its rows of parked cars. */
const free = (r: Road) => r.w - (r.park ? r.park[0] + r.park[1] : 0);
/** In a back street two cars have to get past each other. */
const fits = (r: Road) => free(r) >= (r.cls === 'residential' ? 8.5 : r.oneway ? 4.6 : 7.5);
/** One lane only: whoever stands there closes it. */
const thin = (r: Road) => (free(r) < 5.6 ? 3 : 1);
/** m/s on a straight piece of it with nobody in the way. */
const pace = (r: Road) => {
  const f = free(r);
  return r.cls === 'residential' ? 12.5 : r.oneway ? (f >= 12 ? 22 : f >= 9 ? 18 : f >= 7 ? 14.5 : 11.5) : f >= 15 ? 20 : f >= 10.5 ? 17 : 14;
};
/** A place where roads meet: how far along, and where he goes there. */
export interface Fork {
  s: number;
  side: 'left' | 'right' | 'on';
}
export interface Way {
  path: Path;
  /** room to the left and to the right of its line, one number every 2.5 m, metres */ left: Float32Array;
  right: Float32Array;
  /** where one drives: on the right of a street with two directions */ home: Float32Array;
  forks: Fork[];
  /** from here to there it runs on the flyover */ bridge: [number, number];
  /** pieces through back streets */ lanes: [number, number][];
  edges: Edge[];
  /** which of them, one number every 2.5 m */ on: Float32Array;
}
/** Numbers that come out the same again for the same seed. */
export const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const code = (e: Edge) => e.i * 2 + (e.fwd ? 1 : 0),
  edge = (c: number): Edge => ({ i: c >> 1, fwd: (c & 1) === 1 });
/** Direction of a road at its beginning or at its end, over about 10 m. */
function heading(r: Road, fwd: boolean, end: boolean) {
  const n = r.p.length / 3,
    at = (q: number) => (fwd ? q : n - 1 - q) * 3,
    a = at(end ? n - 1 : 0);
  let k = 1;
  while (k < n - 1 && Math.hypot(r.p[at(end ? n - 1 - k : k)] - r.p[a], r.p[at(end ? n - 1 - k : k) + 2] - r.p[a + 2]) < 10) k++;
  const b = at(end ? n - 1 - k : k),
    s = end ? -1 : 1;
  return Math.atan2((r.p[b] - r.p[a]) * s, (r.p[b + 2] - r.p[a + 2]) * s);
}
const turn = (R: Road[], e: Edge, f: Edge) => {
  const d = heading(R[f.i], f.fwd, false) - heading(R[e.i], e.fwd, true);
  return Math.atan2(Math.sin(d), Math.cos(d));
};
const off = (n: number[], x: number, z: number) => Math.hypot(n[0] - x, n[2] - z);
export class Ways {
  private R: Road[];
  constructor(
    private roads: Roads,
    R: Road[],
    private nodes: number[][],
  ) {
    this.R = R;
  }
  /** The cheapest edges from one to any of the others, every quarter of the city dearer or cheaper by chance. */
  private seek(from: Edge, to: (e: Edge) => boolean, mood: (x: number, z: number) => number): Edge[] | null {
    const { R, roads } = this,
      cost = new Map<number, number>([[code(from), 0]]),
      back = new Map<number, number>(),
      heap: [number, number][] = [[0, code(from)]];
    while (heap.length) {
      let m = 0;
      for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[m][0]) m = i;
      const [d, c] = heap[m];
      heap[m] = heap[heap.length - 1];
      heap.pop();
      if (d > cost.get(c)!) continue;
      const e = edge(c);
      if (to(e)) {
        const way = [e];
        for (let q = back.get(c); q !== undefined; q = back.get(q)) way.unshift(edge(q));
        return way;
      }
      const n = roads.other(e);
      for (const i of roads.adj[n]) {
        const r = R[i],
          f = { i, fwd: r.a === n };
        if (i === e.i || !(r.cls in LIKE) || (r.oneway && !f.fwd) || !fits(r)) continue;
        const a = Math.abs(turn(R, e, f));
        if (a > 2.2) continue;
        const q = d + roads.len[i] * LIKE[r.cls] * thin(r) * mood(r.p[0], r.p[2]) + (a > 0.6 ? 25 : 0),
          k = code(f);
        if (q < (cost.get(k) ?? 1e12)) {
          cost.set(k, q);
          back.set(k, c);
          heap.push([q, k]);
        }
      }
    }
    return null;
  }
  /** Each of the two flyovers, in its own direction. */
  private bridges() {
    const o: Edge[] = [];
    this.R.forEach((r, i) => {
      const m = Math.floor(r.p.length / 6) * 3;
      if (r.dk !== undefined && r.oneway && Math.hypot(r.p[m] - BRIDGE[0], r.p[m + 2] - BRIDGE[1]) < 60) o.push({ i, fwd: true });
    });
    return o;
  }
  /** Main roads round the square from which he can start, near the one who waits there. */
  private starts(x: number, z: number) {
    const o: [number, Edge][] = [];
    this.R.forEach((r, i) => {
      if (r.dk !== undefined || r.cls !== 'primary' || !r.oneway || !fits(r) || this.roads.len[i] < 30) return;
      const m = Math.floor(r.p.length / 6) * 3,
        d = Math.hypot(r.p[m] - x, r.p[m + 2] - z);
      if (d < 260) o.push([d, { i, fwd: true }]);
    });
    return o.sort((a, b) => a[0] - b[0]).map((q) => q[1]);
  }
  /** For missions: a way from the first place through all others, over streets wide enough for a chase. A third number 1: over the flyover there, not under it. Quarters are dearer or cheaper by chance, so another seed mostly gives other streets. */
  through(at: [x: number, z: number, deck?: 0 | 1][], seed: number): Way | null {
    const { R, roads, nodes } = this,
      salt = Math.floor(dice(seed)() * 1e6),
      mood = (px: number, pz: number) => 1 + 1.5 * dice(salt + Math.floor(px / 420) * 7919 + Math.floor(pz / 420) * 104729)(),
      near = ([x, z]: [x: number, z: number, deck?: 0 | 1]) => roads.adj.reduce((b, a, i) => (a.some((q) => R[q].cls in LIKE && fits(R[q])) && (b < 0 || off(nodes[i], x, z) < off(nodes[b], x, z)) ? i : b), -1),
      n0 = near(at[0]),
      there = at.slice(1).map(([x, z, deck]) => {
        if (deck)
          return (e: Edge) => {
            const m = Math.floor(R[e.i].p.length / 6) * 3;
            return R[e.i].dk !== undefined && Math.hypot(R[e.i].p[m] - x, R[e.i].p[m + 2] - z) < 90;
          };
        const n = near([x, z]);
        return (e: Edge) => roads.other(e) === n || off(nodes[roads.other(e)], x, z) < 90;
      });
    let best: Edge[] | null = null;
    for (const i of roads.adj[n0]) {
      if (!(R[i].cls in LIKE) || !fits(R[i]) || (R[i].oneway && R[i].a !== n0)) continue;
      const way: Edge[] = [{ i, fwd: R[i].a === n0 }];
      const all = there.every((to) => {
        const c = this.seek(way[way.length - 1], to, mood);
        way.push(...(c ?? []).slice(1));
        return c;
      });
      if (!all) continue;
      if (!best || way.reduce((l, e) => l + roads.len[e.i], 0) < best.reduce((l, e) => l + roads.len[e.i], 0)) best = way;
    }
    return best && this.lay(best);
  }
  private goal = -1;
  /** From Kote Sangi over one of its flyovers to the Maiwand roundabout. The same seed gives the same one. */
  make(x: number, z: number, seed: number): Way | null {
    const u = dice(seed),
      { roads, nodes } = this,
      off = (n: number, [X, Z]: [number, number]) => Math.hypot(nodes[n][0] - X, nodes[n][2] - Z),
      over = this.bridges(),
      from = this.starts(x, z);
    if (this.goal < 0) this.goal = roads.adj.reduce((b, a, i) => (a.length && (b < 0 || off(i, GOAL) < off(b, GOAL)) ? i : b), -1);
    for (let t = 0; t < 24; t++) {
      const salt = Math.floor(u() * 1e6),
        mood = (px: number, pz: number) => 1 + 1.5 * dice(salt + Math.floor(px / 420) * 7919 + Math.floor(pz / 420) * 104729)(),
        by = t > 16 ? [] : BY[Math.floor(u() * BY.length)],
        b = over[Math.floor(u() * over.length)];
      for (const s of b ? from : []) {
        const way = this.seek(s, (e) => e.i === b.i, () => 1);
        if (!way || way.reduce((l, e) => l + roads.len[e.i], 0) > 1500) continue;
        const there = [...by.map((v) => (e: Edge) => off(roads.other(e), v) < 90), (e: Edge) => roads.other(e) === this.goal].every((to) => {
          const c = this.seek(way[way.length - 1], to, mood);
          way.push(...(c ?? []).slice(1));
          return c;
        });
        if (!there) break;
        const w = this.lay(way);
        /* no long way round, and no turn on the spot */ if (w.path.len < 9800 && w.path.v.every((v, i) => v > 2.9 || i > w.path.n - 5)) return w;
        break;
      }
    }
    return null;
  }
  /** The line he drives, with its corners cut as wide as the streets allow. */
  lay(edges: Edge[]): Way {
    const { R, roads } = this,
      X: number[] = [],
      Z: number[] = [],
      /** limit, deck, room left, room right, home */ M: number[][] = [],
      joints: { n: number; a: number }[] = [],
      bridge: [number, number] = [0, 0],
      lanes: [number, number][] = [];
    let left = 0;
    edges.forEach((e, j) => {
      const r = R[e.i],
        p = roads.points(e),
        [pl, pr] = r.park ? (e.fwd ? r.park : [r.park[1], r.park[0]]) : [0, 0],
        m = Math.floor(r.p.length / 6) * 3,
        busy = r.dk === undefined && r.w >= 13 && !!squareAt(r.p[m], r.p[m + 2]) ? 2.4 : 0,
        rail = r.dk === undefined ? 0 : 1.3,
        a = -(r.w / 2 - Math.max(pl, busy) - rail),
        b = r.w / 2 - Math.max(pr, busy) - rail,
        row = [pace(r), r.dk === undefined ? 0 : 1, a, b, r.oneway ? (a + b) / 2 : b * 0.5, j],
        n0 = X.length;
      if (j) joints.push({ n: n0, a: turn(R, edges[j - 1], e) });
      for (let k = 1; k < p.length; k++) {
        const dx = p[k][0] - p[k - 1][0],
          dz = p[k][1] - p[k - 1][1],
          l = Math.hypot(dx, dz);
        for (; left < l; left += 2.5) {
          X.push(p[k - 1][0] + (dx * left) / l);
          Z.push(p[k - 1][1] + (dz * left) / l);
          M.push(row);
        }
        left -= l;
      }
      if (r.dk !== undefined && !bridge[1]) bridge.splice(0, 2, n0, X.length);
      if (r.cls === 'residential') {
        const q = lanes[lanes.length - 1];
        if (q && n0 - q[1] < 3) q[1] = X.length;
        else lanes.push([n0, X.length]);
      }
    });
    for (let t = 0; t < 9; t++)
      for (const A of [X, Z]) {
        let p = A[0];
        for (let i = 1; i < A.length - 1; i++) {
          const c = A[i];
          A[i] = (p + 2 * c + A[i + 1]) / 4;
          p = c;
        }
      }
    /* the speed changes, and the room closes, some way before the next street begins */ const near = (i: number, k: number, f: (...v: number[]) => number) => {
      let v = M[i][k];
      for (let q = -3; q <= 3; q++) v = f(v, M[clamp(i + q, 0, M.length - 1)][k]);
      return v;
    };
    const path = new Path(X.map((x, i) => [x, Z[i], 8, near(i, 0, Math.min), 1, M[i][1]]), 0, 5.6, 4.6),
      n = Math.ceil(path.len / 2.5) + 1,
      on = (i: number) => clamp(Math.round((i * X.length) / n), 0, X.length - 1),
      metres = (k: number) => (k / X.length) * path.len,
      fill = (f: (i: number) => number) => Float32Array.from({ length: n }, (_, i) => f(on(i))),
      home = fill((i) => M[i][4]);
    for (let t = 0; t < 12; t++) for (let i = 1; i < n - 1; i++) home[i] = (home[i - 1] + 2 * home[i] + home[i + 1]) / 4;
    return {
      path,
      left: fill((i) => near(i, 2, Math.max)),
      right: fill((i) => near(i, 3, Math.min)),
      home,
      forks: joints
        .map(({ n: k, a }, j) => ({ s: metres(k), a, big: roads.adj[roads.other(edges[j])].filter((i) => R[i].cls in LIKE && R[i].w >= 6).length > 2 }))
        .filter((f) => f.big || Math.abs(f.a) > 0.7)
        .map((f) => ({ s: f.s, side: f.a > 0.7 ? 'left' : f.a < -0.7 ? 'right' : 'on' }) as Fork),
      bridge: [metres(bridge[0]), metres(bridge[1])],
      lanes: lanes.map(([a, b]) => [metres(a), metres(b)]),
      edges,
      on: fill((i) => M[i][5]),
    };
  }
}
