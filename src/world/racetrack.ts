import type { Road } from './world';
const CELL = 16;
/** A closed race track: a line of points 4 m apart, level tar as wide as `w`. */
export class Track {
  /** metres from the first point to each of the others */ readonly s: Float64Array;
  readonly n: number;
  /** he has been here: from then on the map shows it */ seen = false;
  private cells = new Map<number, number[]>();
  /** the way there from the highway, x and z every 2 m */ readonly way: number[];
  constructor(readonly road: Road & { way?: number[] }) {
    this.way = road.way ?? [];
    const p = road.p;
    this.n = p.length / 3 - 1; /* the last point is the first again */
    this.s = new Float64Array(this.n + 1);
    for (let i = 0; i < this.n; i++) {
      const k = i * 3;
      this.s[i + 1] = this.s[i] + Math.hypot(p[k + 3] - p[k], p[k + 5] - p[k + 2]);
      const c = this.key(p[k], p[k + 2]),
        l = this.cells.get(c);
      if (l) l.push(i);
      else this.cells.set(c, [i]);
    }
  }
  get length() {
    return this.s[this.n];
  }
  private key(x: number, z: number) {
    return Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
  }
  /** The nearest spot of the line within 16 m: metres along it and to the side of it. */
  near(x: number, z: number): { s: number; off: number } | null {
    const p = this.road.p;
    let b = CELL,
      s = -1;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const q of this.cells.get(this.key(x + i * CELL, z + j * CELL)) ?? [])
          for (const a of [(q || this.n) - 1, q]) {
            const k = a * 3,
              dx = p[k + 3] - p[k],
              dz = p[k + 5] - p[k + 2],
              t = Math.max(0, Math.min(1, ((x - p[k]) * dx + (z - p[k + 2]) * dz) / (dx * dx + dz * dz))),
              d = Math.hypot(x - p[k] - dx * t, z - p[k + 2] - dz * t);
            if (d < b) {
              b = d;
              s = this.s[a] + (this.s[a + 1] - this.s[a]) * t;
            }
          }
    return s < 0 ? null : { s, off: b };
  }
  within(x: number, z: number, r: number) {
    const p = this.road.p;
    for (let k = 0; k < p.length; k += 12) if (Math.hypot(p[k] - x, p[k + 2] - z) < r) return true;
    return false;
  }
  has(x: number, z: number) {
    const q = this.near(x, z);
    return !!q && q.off < this.road.w / 2;
  }
}
