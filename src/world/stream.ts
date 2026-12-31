/** What stands in the rivers near the camera and parts the water: boulders (sown by nature.ts) and the piers of bridges. The water shader in ground.ts reads the nearest of them. */
import * as THREE from 'three';
import type { Game } from '../core/types';
/** as many as the shader looks at */ export const ROCKS = 8;
const MOST = 96,
  /** numbers for each: x, z, radius at the water, half length along the stream, downstream direction x and z */ N = 6,
  REACH = 45,
  G = 32;
const zeros = () => ({ rock: Array.from({ length: ROCKS }, () => new THREE.Vector4()), way: Array.from({ length: ROCKS }, () => new THREE.Vector3()) });
/** for water in which nothing stands */ export const STILL = zeros();
/** The nearest point in the middle of a river: which way it runs, how far away its middle is, how wide and how high the water. */
export interface Course {
  dx: number;
  dz: number;
  dist: number;
  w: number;
  y: number;
}
export class Stream {
  /** false: the water runs as if nothing stood in it, to compare looks and speed (or `&stream=0` in the address) */ on: boolean;
  /** x, z, radius, half length of the nearest things; a radius of 0 ends the list */ rock: THREE.Vector4[];
  /** their downstream direction x and z, and how much they count: the last ones fade out */ way: THREE.Vector3[];
  private a = new Float32Array(MOST * N);
  private d = new Float32Array(MOST);
  private n = 0;
  private grid: Map<number, number[]> | null = null;
  private piers: number[] = [];
  private look = new THREE.Vector3();
  constructor(private g: Game) {
    ({ rock: this.rock, way: this.way } = zeros());
    this.on = g.q.get('stream') !== '0';
    g.engine.before.push(() => this.pick());
  }
  /** The river at this point or less than `pad` metres beside it, or null. small: channels count too. */
  at(x: number, z: number, pad = 1, small = false): Course | null {
    const R = this.g.world.rivers,
      key = (x: number, z: number) => Math.floor(x / G) * 65536 + Math.floor(z / G);
    let grid = this.grid;
    if (!grid) {
      const to = (grid = this.grid = new Map<number, number[]>());
      R.forEach((r, i) => {
        for (let k = 0; k + 3 < r.p.length; k += 2) {
          const c = key((r.p[k] + r.p[k + 2]) / 2, (r.p[k + 1] + r.p[k + 3]) / 2),
            l = to.get(c);
          if (l) l.push(i, k);
          else to.set(c, [i, k]);
        }
      });
    }
    let best: Course | null = null;
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const l = grid.get(key(x + a * G, z + b * G));
        if (l)
          for (let q = 0; q < l.length; q += 2) {
            const r = R[l[q]],
              k = l[q + 1];
            if (r.dry || (r.jui && !small)) continue;
            const ux = r.p[k + 2] - r.p[k],
              uz = r.p[k + 3] - r.p[k + 1],
              t = Math.max(0, Math.min(1, ((x - r.p[k]) * ux + (z - r.p[k + 1]) * uz) / (ux * ux + uz * uz || 1))),
              dist = Math.hypot(r.p[k] + ux * t - x, r.p[k + 1] + uz * t - z);
            if (dist > r.w / 2 + pad || (best && dist >= best.dist)) continue;
            const s = (r.y[0] >= r.y[r.y.length - 1] ? 1 : -1) / (Math.hypot(ux, uz) || 1);
            best = { dx: ux * s, dz: uz * s, dist, w: r.w, y: r.y[k / 2] + (r.y[k / 2 + 1] - r.y[k / 2]) * t };
          }
      }
    return best;
  }
  /** A new list begins: only the piers near this point. Long bridges have one in the middle (bridge() in town/extras.ts). */
  clear(x: number, z: number) {
    this.n = 0;
    const B = this.g.world.bridges;
    if (!this.piers.length) {
      for (const b of B) {
        const c = b.len > 20 ? this.at(b.x, b.z) : null;
        if (!c) continue;
        const dx = Math.cos(b.yaw),
          dz = -Math.sin(b.yaw),
          s = dx * c.dx + dz * c.dz < 0 ? -1 : 1;
        this.piers.push(b.x, b.z, 0.62, b.w / 2 - 0.9, dx * s, dz * s);
      }
      if (!this.piers.length) this.piers.push(1e9, 0, 0, 0, 1, 0);
    }
    for (let i = 0; i < this.piers.length; i += N) if (Math.hypot(this.piers[i] - x, this.piers[i + 1] - z) < REACH + 15) this.take(this.piers, i);
  }
  /** Adds one thing that stands in the water: N numbers from place i of the list. */
  take(l: ArrayLike<number>, i: number) {
    if (this.n >= MOST) return;
    for (let k = 0; k < N; k++) this.a[this.n * N + k] = l[i + k];
    this.n++;
  }
  /** The nearest ones for this picture. */
  private pick() {
    const { a, d, n, look } = this,
      p = this.g.camera.position;
    let m = 0;
    if (this.on && n) {
      this.g.camera.getWorldDirection(look);
      for (let i = 0; i < n; i++) {
        const x = a[i * N] - p.x,
          z = a[i * N + 1] - p.z,
          half = a[i * N + 3];
        /* what lies behind the eye leaves no trace in the picture once its wake ends there too */
        d[i] = x * look.x + z * look.z < -12 - half ? 1e9 : Math.max(0, Math.hypot(x, z) - half);
      }
      let was = -1,
        at = -1;
      for (; m <= ROCKS; m++) {
        let b = -1;
        for (let i = 0; i < n; i++) if (d[i] < REACH && (d[i] > was || (d[i] === was && i > at)) && (b < 0 || d[i] < d[b])) b = i;
        if (b < 0) {
          was = REACH;
          break;
        }
        was = d[b];
        at = b;
        if (m === ROCKS) break;
        this.rock[m].fromArray(a, b * N);
        this.way[m].set(a[b * N + 4], a[b * N + 5], d[b]);
      }
      /* was: how far the first one is that has no place */
      for (let i = 0; i < m; i++) this.way[i].z = Math.max(0, Math.min(1, (1 - this.way[i].z / was) * 4));
    }
    if (m < ROCKS) this.rock[m].z = 0;
  }
}
/** The outline of a rock at 12 heights, for the line of the water: half its size in x and z and its middle in x and z at each, then its height at the end. Sizes of the shape itself. */
export function girth(geo: THREE.BufferGeometry) {
  geo.computeBoundingBox();
  const p = geo.attributes.position,
    ix = geo.index,
    m = ix ? ix.count : p.count,
    top = geo.boundingBox!.max.y,
    out = new Float32Array(49);
  for (let h = 0; h < 12; h++) {
    const y = ((h + 0.5) / 12) * top;
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (let i = 0; i < m; i++) {
      const j = i % 3 === 2 ? i - 2 : i + 1,
        a = ix ? ix.getX(i) : i,
        b = ix ? ix.getX(j) : j,
        t = (y - p.getY(a)) / (p.getY(b) - p.getY(a));
      if (!(t >= 0 && t <= 1)) continue;
      const x = p.getX(a) + (p.getX(b) - p.getX(a)) * t,
        z = p.getZ(a) + (p.getZ(b) - p.getZ(a)) * t;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    if (x1 >= x0) out.set([(x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2], h * 4);
  }
  out[48] = top;
  return out;
}
