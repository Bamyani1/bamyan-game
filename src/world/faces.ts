import { G, RAPIER, groups, type Physics } from '../core/physics';
import type { Faces as Msg } from './pieces';
/** What stands round the hero as it is drawn, for him alone: people, cars and bullets keep the simple solids of the map. Only the pieces a few steps around him are in the physics. */
interface Piece {
  x: number;
  z: number;
  r: number;
  no: number;
  tag: string;
  v: Float32Array;
  /** one solid thing, v are its corners */ hull?: boolean;
  /** he stands on it */ top?: boolean;
  /** without the steps, once it was needed */ clean: Float32Array | null;
  col: RAPIER.Collider | null;
}
const NEAR = 7,
  FAR = 11,
  /** metres of one square of the list */ SQ = 16,
  STEP = 0.36;
export class Faces {
  private at = new Map<string, Piece[]>();
  private live = new Set<Piece>();
  private gone = new Set<number>();
  private keys = new Map<string, Set<string>>();
  private x = 1e9;
  private z = 0;
  private fresh = false;
  /** boxes that get their true height as soon as the physics knows them */ private late: number[][] = [];
  constructor(
    private ph: Physics,
    private floor: (x: number, z: number, y: number) => number,
  ) {}
  /** One cell of a town, moved by dx and dz. It replaces what had this name. */
  add(tag: string, m: Msg, dx = 0, dz = 0) {
    this.drop(tag);
    const own = new Set<string>(),
      put = (q: Piece) => {
        const k = `${Math.floor(q.x / SQ)},${Math.floor(q.z / SQ)}`,
          l = this.at.get(k);
        l ? l.push(q) : this.at.set(k, [q]);
        own.add(k);
      };
    for (const h of m.hulls ?? []) {
      const v = Float32Array.from(h, (c, i) => c + [dx, 0, dz][i % 3]);
      put({
        x: v[0],
        z: v[2],
        r: 1.5,
        no: 0,
        tag,
        hull: true,
        v,
        clean: v,
        col: null,
      });
    }
    for (const [l, top] of [
      [m, false],
      [m.tops, true],
    ] as const) {
      if (!l) continue;
      if (dx || dz)
        for (let i = 0; i < l.v.length; i += 3) {
          l.v[i] += dx;
          l.v[i + 2] += dz;
        }
      for (let i = 0; i < l.at.length; i += 6) {
        const v = l.v.subarray(l.at[i + 4], l.at[i + 4] + l.at[i + 5]);
        put({
          x: l.at[i] + dx,
          z: l.at[i + 1] + dz,
          r: l.at[i + 2],
          no: l.at[i + 3],
          tag,
          top,
          v,
          clean: top ? v : null,
          col: null,
        });
      }
    }
    for (const [x, y, z, ...q] of m.crests ?? []) this.late.push([x + dx, y, z + dz, ...q]);
    this.keys.set(tag, own);
    this.fresh = true;
  }
  drop(tag: string) {
    for (const k of this.keys.get(tag) ?? []) {
      const l = (this.at.get(k) ?? []).filter((q) => {
        if (q.tag !== tag) return true;
        this.out(q);
        return false;
      });
      l.length ? this.at.set(k, l) : this.at.delete(k);
    }
    this.keys.delete(tag);
  }
  /** A stall is pushed home, or stands there again. */
  show(no: number, on: boolean) {
    if (on !== this.gone.has(no)) return;
    on ? this.gone.delete(no) : this.gone.add(no);
    if (!on) for (const q of [...this.live]) if (q.no === no) this.out(q);
    this.fresh = true;
  }
  private out(q: Piece) {
    if (q.col) this.ph.world.removeCollider(q.col, false);
    q.col = null;
    this.live.delete(q);
  }
  /** Follows him. A few pieces in each picture; all of them at once where he was just set down. */
  step(x: number, z: number, near = NEAR) {
    if (this.late.length) this.late = this.late.filter((c) => !this.ph.crest(c) && Math.hypot(c[0] - x, c[2] - z) < 200);
    const far = near > NEAR ? 99 : Math.hypot(x - this.x, z - this.z);
    if (far < 1 && !this.fresh) return;
    this.x = x;
    this.z = z;
    for (const q of this.live) if (Math.hypot(q.x - x, q.z - z) > FAR + q.r) this.out(q);
    let left = far > 6 ? 1e4 : 2;
    this.fresh = false;
    const a = Math.floor(x / SQ),
      b = Math.floor(z / SQ),
      n = Math.ceil(near / SQ);
    for (let i = a - n; i <= a + n; i++)
      for (let k = b - n; k <= b + n; k++)
        for (const q of this.at.get(`${i},${k}`) ?? []) {
          if (q.col || this.gone.has(q.no) || Math.hypot(q.x - x, q.z - z) > near + q.r) continue;
          if (!left--) {
            this.fresh = true;
            return;
          }
          this.make(q);
        }
  }
  private make(q: Piece) {
    const v = (q.clean ??= this.sort(q.v));
    if (!v.length) {
      this.at.set(
        `${Math.floor(q.x / SQ)},${Math.floor(q.z / SQ)}`,
        this.at.get(`${Math.floor(q.x / SQ)},${Math.floor(q.z / SQ)}`)!.filter((o) => o !== q),
      );
      return;
    }
    q.col = this.ph.world.createCollider(
      q.hull
        ? this.ph.hullDesc(v)
        : RAPIER.ColliderDesc.trimesh(
            v,
            Uint32Array.from({ length: v.length / 3 }, (_, i) => i),
          )
            .setFriction(0)
            .setCollisionGroups(groups(q.top ? G.STATIC : G.FACE, G.PLAYER)),
    );
    this.live.add(q);
  }
  /** Without the fronts of stairs: they are lower than a step above the floor before them. */
  private sort(v: Float32Array) {
    const o: number[] = [];
    for (let i = 0; i < v.length; i += 9) {
      const top = Math.max(v[i + 1], v[i + 4], v[i + 7]),
        x = (v[i] + v[i + 3] + v[i + 6]) / 3,
        z = (v[i + 2] + v[i + 5] + v[i + 8]) / 3,
        ux = v[i + 3] - v[i],
        uy = v[i + 4] - v[i + 1],
        uz = v[i + 5] - v[i + 2],
        wx = v[i + 6] - v[i],
        wy = v[i + 7] - v[i + 1],
        wz = v[i + 8] - v[i + 2],
        nx = uy * wz - uz * wy,
        nz = ux * wy - uy * wx,
        l = Math.hypot(nx, nz) / 0.13 || 1,
        g = Math.min(this.floor(x + nx / l, z + nz / l, top), this.floor(x - nx / l, z - nz / l, top));
      if (top > g + STEP) for (let k = 0; k < 9; k++) o.push(v[i + k]);
    }
    return o.length === v.length ? v : new Float32Array(o);
  }
  get stats() {
    let n = 0;
    for (const q of this.live) n += q.clean!.length / 9;
    return { live: this.live.size, triangles: n, cells: this.keys.size };
  }
}
