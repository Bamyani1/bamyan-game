/** People on foot above the streets: over footbridges by their stairs, and along the pavements of flyovers. They are part of the usual number. */
import type { Game, NpcModel } from '../core/types';
import { point, ROW, type Deck, type Decks } from '../world/decks';
import type { Ambient, Soul } from './ambient';
type P3 = [number, number, number];
interface Way {
  foot: boolean;
  p: P3[];
  /** metres to each point */ s: number[];
  /** metres to the railing on its left and right */ room: [number, number];
}
/** On his way over: how far along it, which way, metres to the right of its middle. */
export interface Over {
  way: Way;
  s: number;
  dir: number;
  off: number;
}
const R = Math.random,
  SIGHT = 92,
  WHO: NpcModel[] = ['man_a', 'man_b', 'man_c', 'man_a', 'man_b', 'elder_man', 'woman_a', 'woman_b', 'woman_c'];
const way = (foot: boolean, p: P3[], room: Way['room']): Way => {
  const s = [0];
  for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]));
  return { foot, p, s, room };
};
const end = (d: Deck, i: number): P3 => point(d, i, 0);
/** From the foot of one flight over the bridge to the foot of the other. */
function bridge(d: Deck, flights: Deck[]): Way | null {
  const n = d.p.length / ROW - 1,
    [a, b] = [end(d, 0), end(d, n)],
    l = Math.hypot(b[0] - a[0], b[2] - a[2]),
    [dx, dz] = [(b[0] - a[0]) / l, (b[2] - a[2]) / l],
    half: P3[][] = [];
  for (const e of [a, b]) {
    const f = flights.find((q) => Math.hypot(q.p[0] - e[0], q.p[1] - e[2]) < 4);
    if (!f) return null;
    const top = end(f, 0),
      low = end(f, f.p.length / ROW - 1),
      t = (top[0] - a[0]) * dx + (top[2] - a[2]) * dz,
      m = Math.hypot(low[0] - top[0], low[2] - top[2]);
    half.push([[low[0] + ((low[0] - top[0]) / m) * 0.8, low[1], low[2] + ((low[2] - top[2]) / m) * 0.8], low, top, [a[0] + dx * t, e[1], a[2] + dz * t]]);
  }
  return way(true, [...half[0], ...half[1].reverse()], [d.half - 0.35, d.half - 0.35]);
}
export function overways(D: Decks): Way[] {
  const L = D.list,
    flights = L.filter((d) => d.k === 'foot' && d.steps),
    out: Way[] = [];
  for (const d of L) {
    if (d.k === 'foot') {
      const w = d.steps ? null : bridge(d, flights);
      if (w) out.push(w);
    } else if (!d.joined)
      /* where a ramp runs into its edge there is no pavement */ for (const side of [-1, 1])
        if (!d.gaps?.some((g) => g[0] === side)) {
          const u = d.middle + d.tar + (d.half - d.middle - d.tar) * 0.45,
            rail = d.half - 0.35;
          out.push(way(false, Array.from({ length: d.p.length / ROW }, (_, i) => point(d, i, side * u)), [rail + side * u, rail - side * u]));
        }
  }
  return out;
}
/** The place so many metres along it, `off` metres to the right of who walks in direction `dir`. */
export function along(w: Way, s: number, dir = 1, off = 0): P3 {
  let i = 1;
  while (i < w.s.length - 1 && w.s[i] < s) i++;
  const [a, b] = [w.p[i - 1], w.p[i]],
    l = w.s[i] - w.s[i - 1] || 1,
    t = Math.max(0, Math.min(1, (s - w.s[i - 1]) / l)),
    r = (off * dir) / l;
  return [a[0] + (b[0] - a[0]) * t - (b[2] - a[2]) * r, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + (b[0] - a[0]) * r];
}
export class Overways {
  private t = 0;
  readonly ways: Way[];
  /** not at once back over the same bridge */ private been = new WeakMap<Soul, number>();
  constructor(
    private g: Game,
    private amb: Ambient,
  ) {
    this.ways = g.world.decks ? overways(g.world.decks) : [];
  }
  /** how many: an estimate, nobody has counted them: a footbridge takes one in fourteen of those in sight, a flyover hardly anybody. */
  private most(w: Way, want: number) {
    return w.foot ? Math.min(5, want / 14) : Math.min(4, (want / 60) * (w.s[w.s.length - 1] / 130));
  }
  update(dt: number, want: number, free: boolean) {
    if (!this.ways.length) return;
    for (const s of this.amb.souls) if (s.over && !s.p.down) this.hold(s, s.over);
    if ((this.t -= dt) > 0) return;
    this.t = this.amb.arriving ? 0.1 : 0.4;
    const P = this.g.player.position,
      A = this.amb;
    if (free)
      for (const w of this.ways) {
        const e = w.s[w.s.length - 1],
          near = w.p.some((p) => Math.hypot(p[0] - P.x, p[2] - P.z) < SIGHT);
        if (!near || A.souls.filter((s) => s.over?.way === w).length + R() >= this.most(w, want)) continue;
        if (!this.join(w, e) && A.souls.length < want + 6) this.birth(w, R() * e, P);
      }
  }
  /** Whoever jumps aside or runs away up there stays inside the railings: far from the player no wall would hold him. */
  private hold(s: Soul, o: Over) {
    const { p, s: S, room } = o.way,
      q = s.p.position;
    let b = 1e9,
      at = 0,
      u = 0,
      nx = 0,
      nz = 0;
    for (let i = 1; i < p.length; i++) {
      const l = S[i] - S[i - 1],
        dx = (p[i][0] - p[i - 1][0]) / l,
        dz = (p[i][2] - p[i - 1][2]) / l,
        a = q.x - p[i - 1][0],
        c = q.z - p[i - 1][2],
        t = Math.max(0, Math.min(l, a * dx + c * dz)),
        d = Math.hypot(a - dx * t, c - dz * t);
      if (d >= b) continue;
      [b, at, nx, nz] = [d, S[i - 1] + t, -dz, dx];
      u = a * nx + c * nz;
    }
    if (s.p.fleeing) o.s = at;
    if (at <= 0 || at >= S[S.length - 1]) return;
    const e = u > room[1] ? room[1] - u : u < -room[0] ? -room[0] - u : 0;
    q.x += nx * e;
    q.z += nz * e;
  }
  /** Somebody who comes by one of its ends. */
  private join(w: Way, e: number) {
    for (const s of this.amb.souls) {
      const q = s.p.position;
      if (s.job !== 'walk' || s.steps || s.dest || s.goal || s.b >= 0 || s.p.down || s.p.fleeing || s.p.kept || (this.been.get(s) ?? 0) > this.g.time) continue;
      for (const at of [0, e]) {
        const [x, y, z] = along(w, at);
        if (Math.hypot(x - q.x, z - q.z) > (w.foot ? 6 : 14) || Math.abs(y - q.y) > 1.5 || !this.amb.nav.open(q.x, q.z, x, z, q.y)) continue;
        this.send(s, { way: w, s: at, dir: at ? -1 : 1, off: this.lane(w) });
        return true;
      }
    }
    return false;
  }
  private lane = (w: Way) => (w.foot ? 0.25 + R() * 0.25 : 0.12);
  private birth(w: Way, at: number, P: { x: number; z: number }) {
    const A = this.amb,
      dir = R() < 0.5 ? 1 : -1,
      off = this.lane(w),
      [x, y, z] = along(w, at, dir, off),
      d = Math.hypot(x - P.x, z - P.z);
    if (d > SIGHT || d < 5 || !(A.arriving || A.hidden(x, y, z, d))) return;
    const [a, , b] = along(w, at + dir, dir, off),
      s = A.add('over', A.model(WHO), x, z, Math.atan2(a - x, b - z), { t: 200 });
    s.p.position.y = s.p.floor = this.g.world.floorAt(x, z, y + 0.4);
    this.send(s, { way: w, s: at, dir, off });
  }
  private send(s: Soul, o: Over) {
    s.job = 'over';
    s.over = o;
  }
  /** He walks on; at the end, or when he has left it, he is one of the street again. */
  step(s: Soul, go: (x: number, z: number, v: number) => void) {
    const o = s.over!,
      q = s.p.position,
      e = o.way.s[o.way.s.length - 1];
    let p = along(o.way, o.s, o.dir, o.off);
    while (Math.hypot(p[0] - q.x, p[2] - q.z) < 0.9 && o.s >= 0 && o.s <= e) p = along(o.way, (o.s += o.dir * 0.3), o.dir, o.off);
    if (o.s >= 0 && o.s <= e && Math.hypot(p[0] - q.x, p[2] - q.z) < 20 && Math.abs(p[1] - q.y) < 2.5) {
      if (s.p.stuck > 4) {
        s.p.stuck = 0;
        o.dir *= -1;
      }
      return go(p[0], p[2], s.sp * (Math.abs(along(o.way, o.s + 1)[1] - along(o.way, o.s - 1)[1]) > 0.6 ? 0.62 : 1));
    }
    s.over = undefined;
    s.job = 'walk';
    s.road = -1;
    this.been.set(s, this.g.time + 60);
  }
}
