/** On a crowded square or street (`squares` and `strips` of the city's life) people cross the streets wherever they like, between the cars, which brake for them. They are part of the usual number. */
import type { Game, NpcModel } from '../core/types';
import type { Ambient, Soul } from './ambient';
import { crush, life, squareAt, stripAt, type Square } from '../city/life';

const MOST = 15,
  /** a wider street has no place to cross at a run */ WIDE = 34,
  R = Math.random,
  WHO: NpcModel[] = ['man_a', 'man_b', 'man_c', 'elder_man', 'man_a', 'man_b', 'woman_a', 'woman_b', 'woman_c'];
/** From pavement to pavement: x, z, x, z. */
type Way = [number, number, number, number];
export class Crossing {
  private t = 0;
  private ways = new Map<Square, Way[]>();
  private on = new Set<Soul>();
  constructor(
    private g: Game,
    private amb: Ambient,
  ) {
    for (const e of ['valley:enter', 'valley:leave'] as const) g.on(e, () => this.ways.clear());
  }
  /** Straight across each street of the square, every few metres, where both ends are free ground at the height of the road. */
  private find(q: Square): Way[] {
    const w = this.g.world,
      out: Way[] = [];
    w.roads.forEach((r) => {
      if (!r.lanes || r.dk !== undefined || r.w < 6) return;
      const p = r.p;
      let last = -9;
      for (let k = 0, s = 0; k + 5 < p.length; k += 3) {
        const dx = p[k + 3] - p[k],
          dz = p[k + 5] - p[k + 2],
          l = Math.hypot(dx, dz) || 1;
        s += l;
        if (Math.hypot(p[k] - q.x, p[k + 2] - q.z) > q.r || s - last < 7) continue;
        const ends = [-1, 1].map((side) => {
          for (let e = r.w / 2; e < WIDE; e += 0.5) {
            const x = p[k] - (dz / l) * side * e,
              z = p[k + 2] + (dx / l) * side * e;
            if (w.tarAt(x, z) >= 0) continue;
            const X = x - (dz / l) * side * 0.9,
              Z = z + (dx / l) * side * 0.9;
            return w.tarAt(X, Z) < 0 && !w.prints?.has(X, Z, 0.5) && Math.abs(w.heightAt(X, Z) - p[k + 1]) < 0.7 ? [X, Z] : null;
          }
          return null;
        });
        const [a, b] = ends;
        if (!a || !b || Math.hypot(a[0] - b[0], a[1] - b[1]) > WIDE) continue;
        out.push([a[0], a[1], b[0], b[1]]);
        last = s;
      }
    });
    return out;
  }
  /** No waiting car stands in his way. */
  private free([a, b, c, d]: Way) {
    const n = Math.ceil(Math.hypot(c - a, d - b) / 1.2);
    for (let i = 0; i <= n; i++) if (this.amb.parked(a + ((c - a) * i) / n, b + ((d - b) * i) / n, 0.4)) return false;
    return true;
  }
  update(dt: number, want: number, free: boolean) {
    if ((this.t -= dt) > 0) return;
    this.t = this.amb.arriving ? 0.1 : 0.4;
    for (const s of this.on) if (!s.steps || !this.amb.souls.includes(s)) this.on.delete(s);
    const A = this.amb,
      P = this.g.player.position,
      sq = free && life ? squareAt(P.x, P.z, 40) : undefined,
      q = sq ?? (free && life ? stripAt(P.x, P.z, 20) : undefined);
    if (!q) return;
    let L = this.ways.get(q);
    if (!L) this.ways.set(q, (L = this.find(q)));
    const most = Math.min(MOST, want * 0.35) * crush(this.g.sky.time) * (sq ? 1 : 0.6);
    for (let i = 0, c = A.arriving ? 6 : 1; i < 20 && c > 0 && this.on.size < most; i++) {
      const way = L[Math.floor(R() * L.length)];
      if (!way || Math.hypot((way[0] + way[2]) / 2 - P.x, (way[1] + way[3]) / 2 - P.z) > 62 || !this.free(way)) continue;
      const w: Way = R() < 0.5 ? way : [way[2], way[3], way[0], way[1]];
      if (A.arriving ? this.put(w, P, want) : this.send(w)) c--;
    }
  }
  /** He is half way over when the player comes. */
  private put(w: Way, P: { x: number; z: number }, want: number) {
    const A = this.amb,
      u = R(),
      x = w[0] + (w[2] - w[0]) * u,
      z = w[1] + (w[3] - w[1]) * u;
    if (A.souls.length >= want || Math.hypot(x - P.x, z - P.z) < 5 || this.g.vehicles.list.some((v) => Math.hypot(v.position.x - x, v.position.z - z) < 6)) return false;
    const s = A.add('walk', A.model(WHO), x, z, Math.atan2(w[2] - x, w[3] - z), { t: 200 });
    this.go(s, w, false);
    return true;
  }
  /** Somebody from the pavement close by. */
  private send(w: Way) {
    const near = (s: Soul) => Math.hypot(s.p.position.x - w[0], s.p.position.z - w[1]),
      s = this.amb.souls
        .filter((s) => s.job === 'walk' && !s.steps && !s.dest && !s.goal && !s.p.down && !s.p.fleeing && !s.p.kept && s.p.model !== 'boy' && !s.p.girl && near(s) < 22)
        .sort((a, b) => near(a) - near(b))[0];
    if (!s || !this.amb.nav.open(s.p.position.x, s.p.position.z, w[0], w[1], s.p.position.y)) return false;
    this.go(s, w, true);
    return true;
  }
  private go(s: Soul, w: Way, from: boolean) {
    const F = this.amb.folk,
      over = F.walk(s, w[2], w[3], 0.5),
      /* a look at the cars first */ kerb = from ? [F.walk(s, w[0], w[1], 0.6), F.turn(s, Math.atan2(w[2] - w[0], w[3] - w[1])), F.wait(0.5 + R() * 3)] : [];
    F.plan(s, [...kerb, over]);
    this.on.add(s);
  }
}
