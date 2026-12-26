/** The lanes of a quarter as a net, taken from the roads of the map. The van never turns round in one: at each crossing it takes the lane that brings it nearer to what it looks for, else the one it has not seen for longest. */
type P2 = [number, number];
export interface RoadLike {
  a: number;
  b: number;
  w: number;
  cls: string;
  p: number[];
  oneway?: boolean;
}
interface Lane {
  a: number;
  b: number;
  pts: P2[];
  len: number;
  seen: number;
}
export interface Leg {
  k: number;
  fwd: boolean;
}
const { hypot } = Math,
  WIDE = 3,
  NO = new Set(['footway', 'path', 'steps']);
export class Lanes {
  readonly list: Lane[] = [];
  private at = new Map<number, number[]>();
  private n = 0;
  constructor(roads: readonly RoadLike[], centre: { x: number; z: number }, r: number) {
    for (const q of roads) {
      if (q.w < WIDE || q.oneway || NO.has(q.cls) || q.a === q.b) continue;
      const pts: P2[] = [];
      let len = 0;
      for (let i = 0; i < q.p.length; i += 3) pts.push([q.p[i], q.p[i + 2]]);
      if (pts.some(([x, z]) => hypot(x - centre.x, z - centre.z) > r)) continue;
      for (let i = 1; i < pts.length; i++) len += hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      this.list.push({ a: q.a, b: q.b, pts, len, seen: -1 });
    }
    /* a lane with one mouth is left out, for it would have to turn there */ for (let cut = true; cut;) {
      cut = false;
      const deg = new Map<number, number>();
      for (const l of this.list) for (const n of [l.a, l.b]) deg.set(n, (deg.get(n) ?? 0) + 1);
      for (let i = this.list.length - 1; i >= 0; i--)
        if (deg.get(this.list[i].a) === 1 || deg.get(this.list[i].b) === 1) {
          this.list.splice(i, 1);
          cut = true;
        }
    }
    this.list.forEach((l, i) => {
      for (const n of [l.a, l.b]) {
        const q = this.at.get(n);
        if (q) q.push(i);
        else this.at.set(n, [i]);
      }
    });
  }
  end(l: Leg) {
    const q = this.list[l.k];
    return l.fwd ? q.b : q.a;
  }
  /** Its points in the direction of travel. */
  points(l: Leg): P2[] {
    const p = this.list[l.k].pts;
    return l.fwd ? p : [...p].reverse();
  }
  /** The lane next to a point. */
  near(x: number, z: number): Leg | null {
    let k = -1,
      b = Infinity;
    this.list.forEach((_, i) => {
      const d = this.gap(i, x, z);
      if (d < b) {
        b = d;
        k = i;
      }
    });
    return k < 0 ? null : { k, fwd: true };
  }
  /** Metres from a point to a lane. */
  gap(k: number, x: number, z: number) {
    const p = this.list[k].pts;
    let b = Infinity;
    for (let i = 1; i < p.length; i++) {
      const dx = p[i][0] - p[i - 1][0],
        dz = p[i][1] - p[i - 1][1],
        t = Math.max(0, Math.min(1, ((x - p[i - 1][0]) * dx + (z - p[i - 1][1]) * dz) / (dx * dx + dz * dz || 1)));
      b = Math.min(b, hypot(p[i - 1][0] + dx * t - x, p[i - 1][1] + dz * t - z));
    }
    return b;
  }
  /** It drives in here now. */
  enter(l: Leg) {
    this.list[l.k].seen = ++this.n;
  }
  /** Which lane comes after this one. */
  next(l: Leg, goal: { x: number; z: number } | null): Leg {
    const n = this.end(l),
      out = (this.at.get(n) ?? []).filter((k) => k !== l.k).map((k) => ({ k, fwd: this.list[k].a === n }));
    if (!out.length) return { k: l.k, fwd: !l.fwd };
    if (goal) return out.reduce((a, b) => (this.way(b, l.k, goal) < this.way(a, l.k, goal) ? b : a));
    return out.reduce((a, b) => (this.list[b.k].seen < this.list[a.k].seen ? b : a));
  }
  /** Metres to drive from the beginning of this lane until it is beside the goal; without driving back through `not`. */
  private way(first: Leg, not: number, goal: { x: number; z: number }) {
    const near = this.list.map((_, i) => this.gap(i, goal.x, goal.z)),
      best = Math.min(...near),
      open: { l: Leg; d: number }[] = [{ l: first, d: 0 }],
      done = new Set<string>(),
      key = (l: Leg) => l.k + (l.fwd ? '+' : '-');
    while (open.length) {
      open.sort((a, b) => a.d - b.d);
      const { l, d } = open.shift()!;
      if (done.has(key(l))) continue;
      done.add(key(l));
      if (near[l.k] < best + 4) return d;
      const n = this.end(l);
      for (const k of this.at.get(n) ?? [])
        if (k !== l.k && !(d === 0 && k === not)) open.push({ l: { k, fwd: this.list[k].a === n }, d: d + this.list[l.k].len });
    }
    return 1e9;
  }
}
