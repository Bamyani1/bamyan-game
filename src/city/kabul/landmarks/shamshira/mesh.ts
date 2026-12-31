/** Builds the pieces of the mosque: walls with arched openings, mouldings, columns, turned shapes. Pure, without three.js, so that a worker or a test can run it. */
export type V = [number, number, number];
/** a along a wall to the right as seen from outside, y up, d out of it. */
export type Face = (a: number, y: number, d: number) => V;
/** What the shader draws on a surface. */
export const PLASTER = 0,
  TRIM = 1,
  METAL = 2,
  GLASS = 3,
  LATTICE = 4,
  STONE = 5,
  PLAIN = 6,
  DOME = 7,
  FLAGS = 8;
export interface Paint {
  c: number;
  k: number;
  /** how much of the sky it sees */ ao?: number;
}
export interface Hole {
  a: number;
  y: number;
  /** half its width */ w: number;
  /** its straight sides */ h: number;
  /** rise of its arch */ rise: number;
}
const sub = (p: V, q: V): V => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const cross = (p: V, q: V): V => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const unit = (p: V): V => {
  const l = Math.hypot(...p) || 1;
  return [p[0] / l, p[1] / l, p[2] / l];
};
export const arcOver = (h: Hole, a: number) => h.y + h.h + h.rise * Math.sqrt(Math.max(0, 1 - ((a - h.a) / h.w) ** 2));

export class Mesh {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  i: number[] = [];
  /** lod: 0 from close by, 1 from the street, 2 from afar */
  constructor(public lod: 0 | 1 | 2) {}
  private put(q: V, n: V, o: Paint) {
    this.p.push(...q);
    this.n.push(...n);
    this.c.push((o.c >> 16) & 255, (o.c >> 8) & 255, o.c & 255, o.k * 16 + Math.round((o.ao ?? 1) * 15));
    return this.p.length / 3 - 1;
  }
  /** Corners against the clock as seen from outside; one normal for each corner makes it round. */
  quad(q: V[], o: Paint, ns?: V[]) {
    const n = ns ? null : unit(q.length === 3 ? cross(sub(q[1], q[0]), sub(q[2], q[0])) : cross(sub(q[2], q[0]), sub(q[3], q[1]))),
      v = q.map((e, j) => this.put(e, ns ? ns[j] : n!, o));
    this.i.push(v[0], v[1], v[2]);
    if (q.length > 3) this.i.push(v[0], v[2], v[3]);
  }
  /** A box on a wall, open at its back. */
  slab(F: Face, a0: number, a1: number, y0: number, y1: number, d0: number, d1: number, o: Paint) {
    this.quad([F(a0, y0, d1), F(a1, y0, d1), F(a1, y1, d1), F(a0, y1, d1)], o);
    this.quad([F(a0, y1, d1), F(a1, y1, d1), F(a1, y1, d0), F(a0, y1, d0)], o);
    this.quad([F(a0, y0, d0), F(a1, y0, d0), F(a1, y0, d1), F(a0, y0, d1)], { ...o, ao: (o.ao ?? 1) * 0.6 });
    this.quad([F(a0, y0, d0), F(a0, y0, d1), F(a0, y1, d1), F(a0, y1, d0)], o);
    this.quad([F(a1, y0, d1), F(a1, y0, d0), F(a1, y1, d0), F(a1, y1, d1)], o);
  }
  /** A moulding: its outline (out, up) from bottom to top, pushed along the wall. */
  run(F: Face, a0: number, a1: number, line: [number, number][], o: Paint, back = 0) {
    const l = this.lod > 1 ? [line[0], line.reduce((p, q) => (q[0] > p[0] ? q : p)), line[line.length - 1]] : line;
    for (let j = 0; j + 1 < l.length; j++) {
      const [d, y] = l[j],
        [e, z] = l[j + 1];
      this.quad([F(a0, y, d), F(a1, y, d), F(a1, z, e), F(a0, z, e)], { ...o, ao: (o.ao ?? 1) * (e > d + 0.01 ? 0.72 : 1) });
    }
    if (this.lod > 1) return;
    for (let j = 0; j + 1 < l.length; j++) {
      const [d, y] = l[j],
        [e, z] = l[j + 1];
      if (z - y < 1e-4) continue;
      this.quad([F(a0, y, back), F(a0, y, d), F(a0, z, e), F(a0, z, back)], o);
      this.quad([F(a1, y, d), F(a1, y, back), F(a1, z, back), F(a1, z, e)], o);
    }
  }
  /** A moulding bent round an arch: outline (radius, out) from the inner edge to the outer one; from and to are angles, 0 to the right, up at a quarter turn. */
  bow(F: Face, a: number, y: number, line: [number, number][], from: number, to: number, seg: number, o: Paint, squash = 1) {
    for (let s = 0; s < seg; s++) {
      const t = from + ((to - from) * s) / seg,
        u = from + ((to - from) * (s + 1)) / seg,
        at = (r: number, g: number, d: number) => F(a + r * Math.cos(g), y + r * Math.sin(g) * squash, d);
      for (let j = 0; j + 1 < line.length; j++) {
        const [r, d] = line[j],
          [q, e] = line[j + 1];
        this.quad([at(r, u, d), at(r, t, d), at(q, t, e), at(q, u, e)], o);
      }
    }
  }
  /** A wall from low to top with openings left free. top may follow a curve. */
  wall(F: Face, a0: number, a1: number, low: number, top: (a: number) => number, holes: Hole[], o: Paint, bends: number[] = []) {
    const arcs = [10, 6, 2][this.lod],
      cut = new Set([a0, a1, ...bends.filter((b) => b > a0 && b < a1)]);
    for (const h of holes) for (let j = 0; j <= arcs; j++) cut.add(+(h.a - h.w * Math.cos((j / arcs) * Math.PI)).toFixed(4));
    const xs = [...cut].sort((p, q) => p - q);
    for (let j = 0; j + 1 < xs.length; j++) {
      const a = xs[j],
        b = xs[j + 1],
        m = (a + b) / 2;
      if (b - a < 1e-3) continue;
      let p = low,
        q = low;
      const fill = (s: number, t: number) => {
        if (s - p > 1e-3 || t - q > 1e-3) this.quad([F(a, p, 0), F(b, q, 0), F(b, t, 0), F(a, s, 0)], o);
      };
      for (const h of holes.filter((e) => Math.abs(m - e.a) < e.w).sort((e, f) => e.y - f.y)) {
        fill(h.y, h.y);
        p = arcOver(h, a);
        q = arcOver(h, b);
      }
      fill(top(a), top(b));
    }
  }
  /** The sides of an opening, and what fills it at its back. */
  hole(F: Face, h: Hole, deep: number, side: Paint, back: Paint) {
    const n = [12, 6, 2][this.lod],
      at = Array.from({ length: n + 1 }, (_, j) => h.a - h.w * Math.cos((j / n) * Math.PI)),
      s = { ...side, ao: 0.6 };
    if (this.lod < 2) {
      for (let j = 0; j < n; j++) {
        const [a, b] = [at[j], at[j + 1]];
        this.quad([F(a, arcOver(h, a), 0), F(a, arcOver(h, a), -deep), F(b, arcOver(h, b), -deep), F(b, arcOver(h, b), 0)], s);
      }
      this.quad([F(h.a - h.w, h.y, 0), F(h.a + h.w, h.y, 0), F(h.a + h.w, h.y, -deep), F(h.a - h.w, h.y, -deep)], side);
      this.quad([F(h.a - h.w, h.y, 0), F(h.a - h.w, h.y, -deep), F(h.a - h.w, h.y + h.h, -deep), F(h.a - h.w, h.y + h.h, 0)], s);
      this.quad([F(h.a + h.w, h.y, -deep), F(h.a + h.w, h.y, 0), F(h.a + h.w, h.y + h.h, 0), F(h.a + h.w, h.y + h.h, -deep)], s);
    }
    const e = this.lod < 2 ? -deep : 0;
    for (let j = 0; j < n; j++) {
      const [a, b] = [at[j], at[j + 1]];
      this.quad([F(a, h.y, e), F(b, h.y, e), F(b, arcOver(h, b), e), F(a, arcOver(h, a), e)], back);
    }
  }
  /** Something turned on a lathe: outline (radius, height) from bottom to top. half: only the front of it, for what stands before a wall. */
  turn(at: (x: number, z: number, y: number) => V, line: [number, number][], seg: number, o: Paint, half = false, hard = false) {
    const span = half ? Math.PI * 1.1 : Math.PI * 2,
      g0 = half ? -Math.PI * 0.05 : 0,
      dir = (g: number): [number, number] => [Math.cos(g), Math.sin(g)],
      mid = at(0, 0, 0),
      world = (x: number, z: number, y: number) => sub(at(x, z, y), mid);
    for (let j = 0; j + 1 < line.length; j++) {
      const [r, y] = line[j],
        [q, z] = line[j + 1];
      if (Math.hypot(q - r, z - y) < 1e-4) continue;
      const slope = (i: number): [number, number] => {
          const [p0, p1] = [line[Math.max(0, i)], line[Math.min(line.length - 1, i + 1)]],
            l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
          return [(p1[1] - p0[1]) / l, -(p1[0] - p0[0]) / l];
        },
        own = slope(j),
        soft = (i: number): [number, number] => {
          const s = slope(i);
          return !hard && s[0] * own[0] + s[1] * own[1] > 0.8 ? [s[0] + own[0], s[1] + own[1]] : own;
        },
        [n0, n1] = [soft(j - 1), soft(j + 1)];
      for (let s = 0; s < seg; s++) {
        const [c0, s0] = dir(g0 + (span * s) / seg),
          [c1, s1] = dir(g0 + (span * (s + 1)) / seg),
          N = (c: number, e: number, m: [number, number]) => unit(world(c * m[0], e * m[0], m[1])),
          ring = [at(r * c1, r * s1, y), at(r * c0, r * s0, y), at(q * c0, q * s0, z), at(q * c1, q * s1, z)],
          ns = [N(c1, s1, n0), N(c0, s0, n0), N(c0, s0, n1), N(c1, s1, n1)];
        if (r < 1e-4) this.quad([ring[0], ring[2], ring[3]], o, [ns[0], ns[2], ns[3]]);
        else if (q < 1e-4) this.quad([ring[0], ring[1], ring[2]], o, [ns[0], ns[1], ns[2]]);
        else this.quad(ring, o, ns);
      }
    }
  }
  /** A thin bar of three sides between two places. */
  bar(p: V, q: V, r: number, o: Paint) {
    const d = unit(sub(q, p)),
      s = unit(Math.abs(d[1]) > 0.9 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0])),
      u = cross(d, s),
      at = (e: V, g: number): V => [0, 1, 2].map((k) => e[k] + (s[k] * Math.cos(g) + u[k] * Math.sin(g)) * r) as V;
    for (let k = 0; k < 3; k++) {
      const g = (k * Math.PI * 2) / 3,
        h = ((k + 1) * Math.PI * 2) / 3;
      this.quad([at(p, g), at(p, h), at(q, h), at(q, g)], o);
    }
  }
  data() {
    return {
      pos: new Float32Array(this.p),
      nor: Int8Array.from(this.n, (v) => Math.round(v * 127)),
      col: Uint8Array.from(this.c),
      idx: new Uint32Array(this.i),
    };
  }
}
