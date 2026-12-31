/** Walls, arches and turned pieces for the mosque, in metres. A frame at a wall: a runs along it to the right as seen from outside, y up, d out of it. */
import * as THREE from 'three';
/** Pictures, see art.ts. */
export const ART = {
  ASHLAR: 0,
  CHECK: 1,
  SCROLL: 2,
  GREEN: 3,
  VINE: 4,
  ROSE: 5,
  PAVE: 6,
  DOME: 7,
  SEAM: 8,
  STONE: 9,
  WINDOW: 10,
  PANE: 11,
  NICHE: 12,
};
/** Metres of wall that a picture covers when it is laid by the metre. */
const METRES = [3.6, 0.93, 2, 1.1, 0.55, 1, 4.8, 6, 2, 2, 2.3, 0.66, 1.25],
  HIGH = { [ART.CHECK]: 0.93, [ART.SCROLL]: 1, [ART.GREEN]: 1.1 };
export type V = [number, number, number];
/** 0 from close by, 1 over the street, 2 from afar and to bump into. */
export type Lod = 0 | 1 | 2;
export interface Look {
  tint?: number;
  /** open sky, 1 to 0 */ ao?: number;
  /** picture from u, v to u, v over the piece; else by the metre */ uv?: [number, number, number, number];
}
export class Mesh {
  private p: number[] = [];
  private n: number[] = [];
  private t: number[] = [];
  private k: number[] = [];
  private c: number[] = [];
  private i: number[] = [];
  /** metres: how much wall a picture covers; high: metres of its height where it is laid as a band. Another sight brings its own. */
  constructor(
    public lod: Lod,
    readonly metres = METRES,
    readonly high: Record<number, number> = HIGH,
  ) {}
  v(p: V, n: V, u: number, w: number, art: number, o: Look = {}) {
    const c = o.tint ?? 0xffffff;
    this.p.push(...p);
    this.n.push(...n);
    this.t.push(u, w);
    this.k.push(art, (o.ao ?? 1) * 255);
    this.c.push(c >> 16, (c >> 8) & 255, c & 255, 255);
    return this.p.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) {
    this.i.push(a, b, c);
  }
  /** Corners against the clock as seen from outside, u and v for each. */
  poly(q: V[], uv: number[], art: number, o: Look = {}) {
    const n = [0, 0, 0];
    q.forEach((a, i) => {
      const b = q[(i + 1) % q.length];
      n[0] += (a[1] - b[1]) * (a[2] + b[2]);
      n[1] += (a[2] - b[2]) * (a[0] + b[0]);
      n[2] += (a[0] - b[0]) * (a[1] + b[1]);
    });
    const l = Math.hypot(...n);
    if (l < 1e-9) return;
    const m = n.map((c) => c / l) as V,
      at = q.map((a, i) => this.v(a, m, uv[i * 2], uv[i * 2 + 1], art, o));
    for (let i = 2; i < q.length; i++) this.tri(at[0], at[i - 1], at[i]);
  }
  /** A roof or floor from corners that see the sky; the picture lies by the metre, turned by `turn`. */
  lie(q: V[], art: number, o: Look & { turn?: boolean } = {}) {
    const m = this.metres[art];
    this.poly(
      q,
      q.flatMap((a) => (o.turn ? [a[2] / m, a[0] / m] : [a[0] / m, a[2] / m])),
      art,
      o,
    );
  }
  /** Turned round an upright axis: radius, height pairs from below. */
  turned(x: number, z: number, prof: number[], seg: number, art: number, o: Look & { round?: number; flat?: boolean; a0?: number; /** the picture reaches once from the lowest to the highest ring */ once?: boolean } = {}) {
    const m = this.metres[art],
      n = prof.length / 2,
      R = Math.max(...prof.filter((_, i) => !(i & 1))),
      wrap = o.round ?? Math.max(1, Math.round((2 * Math.PI * R) / m));
    let run = 0,
      all = 0;
    for (let j = 0; j + 1 < n; j++) all += Math.hypot(prof[j * 2 + 2] - prof[j * 2], prof[j * 2 + 3] - prof[j * 2 + 1]);
    const row = (j: number, nr: number, ny: number) =>
      Array.from({ length: seg + 1 }, (_, i) => {
        const a = (i / seg) * Math.PI * 2 + (o.a0 ?? 0),
          r = prof[j * 2],
          s = Math.sin(a),
          c = Math.cos(a);
        return this.v([x + s * r, prof[j * 2 + 1], z + c * r], [s * nr, ny, c * nr], (i / seg) * wrap, o.once ? run / all : -run / m, art, o);
      });
    const slope = (j: number) => {
      const dr = prof[j * 2 + 2] - prof[j * 2],
        dy = prof[j * 2 + 3] - prof[j * 2 + 1],
        l = Math.hypot(dr, dy) || 1;
      return [dy / l, -dr / l, l];
    };
    for (let j = 0; j + 1 < n; j++) {
      const s = slope(j),
        /* round where the bend is slight, an edge where it is not */ soft = (q: number) => {
          if (q < 0 || q + 1 >= n) return s;
          const e = slope(q);
          return e[0] * s[0] + e[1] * s[1] > 0.8 ? [(e[0] + s[0]) / 2, (e[1] + s[1]) / 2] : s;
        },
        a = soft(j - 1),
        b = soft(j + 1),
        lo = row(j, a[0], a[1]);
      run += s[2];
      const hi = row(j + 1, b[0], b[1]);
      for (let i = 0; i < seg; i++) {
        if (prof[j * 2] > 1e-4) this.tri(lo[i], lo[i + 1], hi[i + 1]);
        if (prof[j * 2 + 2] > 1e-4) this.tri(lo[i], hi[i + 1], hi[i]);
      }
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2));
    g.setAttribute('aK', new THREE.BufferAttribute(Uint8Array.from(this.k), 2));
    g.setAttribute('aT', new THREE.BufferAttribute(Uint8Array.from(this.c), 4, true));
    g.setIndex(this.i);
    return g;
  }
}
export interface Hole {
  /** middle and half of its width */ c: number;
  w: number;
  /** sill, where the arch begins, its point */ y: number;
  spring: number;
  top: number;
  deep?: number;
  back?: number;
  look?: Look;
  /** how much of its rise is straight, 0 (round) to 1; 0.14 is flat and slightly pointed */ point?: number;
}
/** Height of an arch over its spring, s from -1 to 1. */
const bow = (s: number, k = 0.14) => (1 - k) * Math.sqrt(Math.max(0, 1 - s * s)) + k * (1 - Math.abs(s));
export class Wall {
  readonly len: number;
  private dx: number;
  private dz: number;
  constructor(
    public m: Mesh,
    private x: number,
    private z: number,
    x1: number,
    z1: number,
  ) {
    this.len = Math.hypot(x1 - x, z1 - z);
    this.dx = (x1 - x) / this.len;
    this.dz = (z1 - z) / this.len;
  }
  at(a: number, y: number, d = 0): V {
    return [this.x + this.dx * a - this.dz * d, y, this.z + this.dz * a + this.dx * d];
  }
  rect(a0: number, a1: number, y0: number, y1: number, d: number, art: number, o: Look = {}) {
    if (a1 - a0 < 1e-3 || y1 - y0 < 1e-3) return;
    const m = this.m.metres[art],
      [u0, v0, u1, v1] = o.uv ?? [a0 / m, y0 / m, a1 / m, y1 / m];
    this.m.poly([this.at(a0, y0, d), this.at(a1, y0, d), this.at(a1, y1, d), this.at(a0, y1, d)], [u0, v0, u1, v0, u1, v1, u0, v1], art, o);
  }
  /** One row of the picture along a band, a whole number of times. */
  band(a0: number, a1: number, y0: number, y1: number, d: number, art: number, o: Look = {}) {
    const m = this.m.metres[art],
      high = this.m.high[art] ?? y1 - y0,
      n = Math.max(1, Math.round((((a1 - a0) / m) * high) / (y1 - y0)));
    this.rect(a0, a1, y0, y1, d, art, { ...o, uv: [0, 0, n, 1] });
  }
  /** A box on the wall from depth d0 to d1; its back is left out. */
  slab(a0: number, a1: number, y0: number, y1: number, d0: number, d1: number, art = ART.STONE, o: Look = {}) {
    const m = this.m.metres[art],
      q = (c: V[], w: number, h: number) => this.m.poly(c, [0, 0, w / m, 0, w / m, h / m, 0, h / m], art, o),
      p = (a: number, y: number, d: number) => this.at(a, y, d);
    this.rect(a0, a1, y0, y1, d1, art, o);
    q([p(a0, y1, d1), p(a1, y1, d1), p(a1, y1, d0), p(a0, y1, d0)], a1 - a0, d1 - d0);
    q([p(a0, y0, d0), p(a1, y0, d0), p(a1, y0, d1), p(a0, y0, d1)], a1 - a0, d1 - d0);
    q([p(a0, y0, d0), p(a0, y0, d1), p(a0, y1, d1), p(a0, y1, d0)], d1 - d0, y1 - y0);
    q([p(a1, y0, d1), p(a1, y0, d0), p(a1, y1, d0), p(a1, y1, d1)], d1 - d0, y1 - y0);
  }
  /** The curve of an arch from its left foot to the right one. */
  curve(h: Hole, seg: number) {
    return Array.from({ length: seg + 1 }, (_, i) => {
      const s = -Math.cos((i / seg) * Math.PI);
      return [h.c + h.w * s, h.spring + (h.top - h.spring) * bow(s, h.point)] as const;
    });
  }
  /** What fills an arch at depth d. */
  fill(h: Hole, d: number, art: number, o: Look = {}, seg = [12, 6, 2][this.m.lod]) {
    const c = this.curve(h, seg),
      uv = (a: number, y: number) => [(a - h.c + h.w) / (2 * h.w), (y - h.y) / (h.top - h.y)];
    const q: [number, number][] = [[h.c - h.w, h.y], [h.c + h.w, h.y], ...c.map((p) => [p[0], p[1]] as [number, number]).reverse()];
    this.m.poly(
      q.map((p) => this.at(p[0], p[1], d)),
      q.flatMap((p) => uv(p[0], p[1])),
      art,
      o,
    );
  }
  /** A field of wall with arched openings side by side. Over the street and beyond they are only drawn on it. */
  field(a0: number, a1: number, y0: number, y1: number, holes: Hole[], art = ART.ASHLAR, o: Look = {}) {
    const { m } = this,
      e = m.metres[art],
      uv = (q: [number, number][]) => q.flatMap((p) => [p[0] / e, p[1] / e]),
      put = (q: [number, number][]) =>
        m.poly(
          q.map((p) => this.at(p[0], p[1])),
          uv(q),
          art,
          o,
        );
    if (m.lod) {
      this.rect(a0, a1, y0, y1, 0, art, o);
      for (const h of holes) this.fill(h, m.lod === 1 ? 0.03 : 0.08, h.back ?? ART.WINDOW, { ...h.look, ao: 0.9 });
      return;
    }
    let from = a0;
    for (const h of [...holes].sort((p, q) => p.c - q.c)) {
      const l = h.c - h.w,
        r = h.c + h.w,
        c = this.curve(h, 12),
        D = -(h.deep ?? 0.24);
      this.rect(from, l, y0, y1, 0, art, o);
      if (h.y > y0) this.rect(l, r, y0, h.y, 0, art, o);
      for (let i = 0; i + 1 < c.length; i++) {
        const [p, q] = [c[i], c[i + 1]];
        put([
          [p[0], p[1]],
          [q[0], q[1]],
          [q[0], y1],
          [p[0], y1],
        ]);
      }
      /* its sides, the sill first */ const ring = [[r, h.y], [l, h.y], ...c, [r, h.y]];
      for (let i = 0; i + 1 < ring.length; i++) {
        const [p, q] = [ring[i], ring[i + 1]],
          w = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (w < 1e-3) continue;
        m.poly([this.at(p[0], p[1]), this.at(p[0], p[1], D), this.at(q[0], q[1], D), this.at(q[0], q[1])], [0, 0, -D / 2, 0, -D / 2, w / 2, 0, w / 2], ART.STONE, {
          tint: 0xe9dfca,
          ao: i ? 0.72 : 1,
        });
      }
      this.fill(h, D, h.back ?? ART.WINDOW, { ao: 0.7, ...h.look });
      from = r;
    }
    this.rect(from, a1, y0, y1, 0, art, o);
  }
}
