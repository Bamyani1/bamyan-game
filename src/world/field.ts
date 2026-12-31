import * as THREE from 'three';
import type { Game, Settings } from '../core/types';
import { here } from '../city';
/** Everything that grows or lies in one 8 m square: kind, matrix, shade. x, y, z, r: a ball round all of it. */
export interface Cell {
  k: Int8Array;
  m: Float32Array;
  c: Float32Array;
  x: number;
  y: number;
  z: number;
  r: number;
  /** rocks that stand out of a river, six numbers each (Stream.take) */ wet?: number[];
}
interface Kind {
  mesh: THREE.InstancedMesh;
  low: number;
  n: number;
  /** size of the shape round its foot */ size: number;
  /** the same plants for the shadow maps: all round the camera, those for the nearest map first */ cast: THREE.InstancedMesh | null;
  m: number;
  close: number;
  /** how many of them stand at this time of the year, 0..1 */ share: number;
}
/** reach: metres; keep: share of the crops and grass that is shown; near: how far the fine shapes reach; grow: how thick the cells are sown. */
export const LEVEL: Record<Settings['quality'], { reach: number; keep: number; near: number; grow: number }> = {
  low: { reach: 34, keep: 0.6, near: 0.65, grow: 1 },
  medium: { reach: 40, keep: 0.8, near: 0.8, grow: 1 },
  high: { reach: 46, keep: 1, near: 1, grow: 1 },
  ultra: { reach: 46, keep: 1, near: 1, grow: 1.35 },
};
/** The view may move MOVE metres or turn about 5 degrees before the lists are filled again; that much room is left at the edges. */
const MOVE = 1.5,
  TURN = 0.0875,
  COS = Math.cos(TURN / 2);
/** Plants and stones around the camera. The picture and the shadow maps have lists of their own: a bush behind the camera still throws its shadow into the picture. */
export class Field {
  kinds: Kind[] = [];
  reach: { value: number };
  private L: (typeof LEVEL)['high'];
  private cells: Cell[] = [];
  private dist: number[] = [];
  private fresh = false;
  /** the lists for the shadows: made again from the cells, sorted again for the view */ private dark = false;
  private due = false;
  private p = new THREE.Vector3(1e9, 0, 0);
  private q = new THREE.Quaternion();
  private sun = new THREE.Vector3();
  private fx = 0;
  private fy = 0;
  private all = false;
  private map2 = true;
  constructor(
    private g: Game,
    private root: THREE.Object3D,
  ) {
    this.L = LEVEL[g.engine.level];
    this.reach = { value: this.L.reach };
  }
  level(k: Settings['quality']) {
    this.L = LEVEL[k];
    this.reach.value = this.L.reach;
  }
  add(geo: THREE.BufferGeometry, mat: THREE.Material, max: number, shadow: boolean) {
    const make = () => {
        const m = new THREE.InstancedMesh(geo, mat, max);
        m.count = 0;
        m.visible = false;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.root.add(m);
        return m;
      },
      mesh = make();
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const b = geo.boundingSphere!,
      K: Kind = { mesh, low: -1, n: 0, size: b.center.length() + b.radius, cast: null, m: 0, close: 0, share: 1 };
    if (shadow) {
      const V = this.g.engine.view,
        c = (K.cast = make());
      c.castShadow = true;
      (c as unknown as { intersectsFrustum(f: THREE.Frustum): boolean }).intersectsFrustum = (f) => {
        const i = V.pass(f);
        c.count = i < 0 ? 0 : i === 0 ? K.close : i === 2 && !this.map2 ? 0 : K.m;
        return c.count > 0;
      };
    }
    return this.kinds.push(K) - 1;
  }
  /** Kind b is the plain shape of kind a. It also throws the shadow of a: nobody can tell, and it has a fraction of the triangles. */
  pair(a: number, b: number) {
    const A = this.kinds[a],
      g = this.kinds[b].mesh.geometry;
    A.low = b;
    if (A.cast) A.cast.geometry = g;
  }
  clear() {
    this.cells.length = this.dist.length = 0;
    this.fresh = this.dark = true;
  }
  /** The season has changed what stands: fill all lists again. */
  touch() {
    this.fresh = this.dark = true;
  }
  near(c: Cell, d: number) {
    if (c.r) {
      this.cells.push(c);
      this.dist.push(d);
    }
  }
  /** The grass of a mown lawn is a quarter as high as in a field, so its fine shape is lost to the eye that much sooner. Cities only. */
  private short(m: Float32Array, i: number) {
    return here.core === 0 && m[i * 16] ** 2 + m[i * 16 + 1] ** 2 + m[i * 16 + 2] ** 2 < 0.12;
  }
  /** Which shape stands for plant i of a cell, or -1 for none. They change to the cheap one by one, not a whole patch at once. */
  private shape(c: Cell, i: number, d: number, thin: number) {
    const t = c.k[i],
      { low, share } = this.kinds[t];
    if (share < 1 && (i * 0.754878) % 1 >= share) return -1;
    if (low < 0) return t;
    if (this.L.keep < 1 && (i * 0.618034) % 1 >= this.L.keep) return -1;
    const fine = (9 + ((i * 37) % 16) * 0.45) * this.L.near;
    if (d <= fine && (d <= fine * 0.4 || !this.short(c.m, i))) return t;
    return (i * 7) % 4 >= thin ? -1 : low;
  }
  private static thin(d: number) {
    return d > 34 ? 2 : d > 25 ? 3 : 4;
  }
  private static send(a: THREE.InstancedBufferAttribute, n: number) {
    a.clearUpdateRanges();
    a.addUpdateRange(0, n * a.itemSize);
    a.needsUpdate = true;
  }
  /** The list for the shadows, after the cells have changed. Low plants throw none beyond about 25 m: it would be smaller than a pixel of the shadow map. */
  private shade() {
    const K = this.kinds;
    for (const k of K) k.m = 0;
    this.cells.forEach((c, j) => {
      const d = this.dist[j],
        thin = Field.thin(d),
        m = c.m;
      for (let i = 0; i < c.k.length; i++) {
        if (!K[c.k[i]].cast) continue;
        const t = this.shape(c, i, d, thin);
        if (t < 0) continue;
        const k = K[t];
        if (k.size < 0.8 && d > 20 + ((i * 37) % 16) * 0.6) continue;
        if (!k.cast || k.m >= k.cast.instanceMatrix.count) continue;
        const A = k.cast.instanceMatrix.array;
        for (let e = 0, f = i * 16, h = k.m * 16; e < 16; e++) A[h++] = m[f++];
        k.m++;
      }
    });
    for (const k of K) if (k.cast) k.cast.visible = k.m > 0;
  }
  /** Every frame: fills the lists again if the view has changed enough to need it. The lists for the shadows follow one frame later, so that one frame does not carry both. */
  show() {
    if (this.due) {
      this.due = false;
      if (this.dark) {
        this.dark = false;
        this.shade();
      }
      this.sort();
    }
    const e = this.g.engine,
      V = e.view,
      cam = e.camera,
      P = cam.projectionMatrix.elements,
      D = e.csm.lightDirection,
      p = cam.position;
    if (
      !this.fresh &&
      this.all === V.all &&
      p.distanceToSquared(this.p) < MOVE * MOVE &&
      Math.abs(cam.quaternion.dot(this.q)) > COS &&
      P[0] >= this.fx &&
      P[5] >= this.fy &&
      P[0] < this.fx * 1.15 &&
      this.sun.dot(D) > 0.99996
    )
      return;
    this.fresh = false;
    this.all = V.all;
    this.p.copy(p);
    this.q.copy(cam.quaternion);
    this.sun.copy(D);
    this.fx = P[0];
    this.fy = P[5];
    const K = this.kinds;
    for (const k of K) k.n = 0;
    V.look(-1);
    for (let j = 0; j < this.cells.length; j++) {
      const c = this.cells[j],
        d = this.dist[j];
      if (!V.ball(c.x, c.y, c.z, c.r + MOVE + (d + 6) * TURN)) continue;
      const thin = Field.thin(d),
        m = c.m,
        l = c.c;
      for (let i = 0; i < c.k.length; i++) {
        const t = this.shape(c, i, d, thin);
        if (t < 0) continue;
        const k = K[t],
          z = k.n;
        if (z >= k.mesh.instanceMatrix.count) continue;
        const A = k.mesh.instanceMatrix.array,
          C = k.mesh.instanceColor!.array;
        for (let e = 0, f = i * 16, h = z * 16; e < 16; e++) A[h++] = m[f++];
        C[z * 3] = l[i * 3];
        C[z * 3 + 1] = l[i * 3 + 1];
        C[z * 3 + 2] = l[i * 3 + 2];
        k.n++;
      }
    }
    this.due = true;
    for (const k of K) {
      const n = k.n;
      k.mesh.count = n;
      k.mesh.visible = n > 0;
      if (n) {
        Field.send(k.mesh.instanceMatrix, n);
        Field.send(k.mesh.instanceColor!, n);
      }
    }
  }
  /** Shadows that can fall into the picture come first in their lists. */
  private sort() {
    // shadows of plants this close never reach the part of the picture that uses the widest map, unless the sun is very low
    const e = this.g.engine,
      V = e.view,
      D = e.csm.lightDirection,
      K = this.kinds,
      sun = Math.max(0.01, -D.y);
    this.map2 = V.all || this.reach.value + 6 + (3.5 * Math.sqrt(1 - sun * sun)) / sun > e.csm.maxFar * 0.25;
    V.look(0);
    for (const k of K) {
      if (!k.cast || !k.m) continue;
      const A = k.cast.instanceMatrix.array;
      let a = 0,
        b = k.m - 1;
      while (a <= b) {
        const o = a * 16,
          s = Math.max(Math.hypot(A[o], A[o + 1], A[o + 2]), Math.hypot(A[o + 4], A[o + 5], A[o + 6]));
        if (V.ball(A[o + 12], A[o + 13], A[o + 14], k.size * s + MOVE + 3.5)) {
          a++;
          continue;
        }
        const q = b-- * 16;
        for (let e = 0; e < 16; e++) {
          const v = A[o + e];
          A[o + e] = A[q + e];
          A[q + e] = v;
        }
      }
      k.close = a;
      Field.send(k.cast.instanceMatrix, k.m);
    }
  }
}
