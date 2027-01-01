import * as THREE from 'three';
import type { Front } from '../../../chapter2/rope';
const _v = new THREE.Vector3();
/** The rock as it is drawn: how far it stands out at every spot of a face, read from the triangles of its finest shape. A hand or a foot that goes there touches what the eye sees. */
export class Stone {
  private nx: number;
  private ny: number;
  private d: Float32Array;
  constructor(
    front: Front,
    private x0: number,
    x1: number,
    private y0: number,
    y1: number,
    meshes: THREE.Mesh[],
    /** nothing that stands farther out belongs to it */ most = 4,
    private s = 0.1,
  ) {
    const nx = (this.nx = Math.ceil((x1 - x0) / s) + 1),
      ny = (this.ny = Math.ceil((y1 - y0) / s) + 1),
      d = (this.d = new Float32Array(nx * ny).fill(-1e9));
    for (const m of meshes) {
      const p = m.geometry.attributes.position,
        ix = m.geometry.index!,
        q = new Float32Array(p.count * 3);
      m.updateMatrixWorld();
      for (let i = 0; i < p.count; i++) front.in(_v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)).toArray(q, i * 3);
      for (let t = 0; t < ix.count; t += 3) {
        const a = ix.getX(t) * 3,
          b = ix.getX(t + 1) * 3,
          c = ix.getX(t + 2) * 3,
          [ax, ay, bx, by, cx, cy] = [(q[a] - x0) / s, (q[a + 1] - y0) / s, (q[b] - x0) / s, (q[b + 1] - y0) / s, (q[c] - x0) / s, (q[c + 1] - y0) / s],
          i0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
          i1 = Math.min(nx - 1, Math.floor(Math.max(ax, bx, cx))),
          j0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
          j1 = Math.min(ny - 1, Math.floor(Math.max(ay, by, cy))),
          D = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        if (i0 > i1 || j0 > j1 || Math.abs(D) < 1e-9) continue;
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const v = ((i - ax) * (cy - ay) - (j - ay) * (cx - ax)) / D,
              w = ((bx - ax) * (j - ay) - (by - ay) * (i - ax)) / D;
            if (v < -1e-4 || w < -1e-4 || v + w > 1.0001) continue;
            const z = q[a + 2] + v * (q[b + 2] - q[a + 2]) + w * (q[c + 2] - q[a + 2]),
              k = j * nx + i;
            if (z > d[k] && z < most) d[k] = z;
          }
      }
    }
    for (let i = 0; i < nx; i++) {
      /* under its foot it goes on straight down, over its upper edge it falls back */ let j0 = 0;
      while (j0 < ny - 1 && d[j0 * nx + i] < -1e8) j0++;
      for (let j = 0; j < j0; j++) d[j * nx + i] = d[j0 * nx + i] < -1e8 ? -3 : d[j0 * nx + i];
      for (let j = 1; j < ny; j++) if (d[j * nx + i] < -1e8) d[j * nx + i] = d[(j - 1) * nx + i] - 0.12;
    }
  }
  z = (x: number, y: number) => {
    const u = Math.max(0, Math.min(this.nx - 1.001, (x - this.x0) / this.s)),
      v = Math.max(0, Math.min(this.ny - 1.001, (y - this.y0) / this.s)),
      i = Math.floor(u),
      j = Math.floor(v),
      f = u - i,
      h = v - j,
      d = this.d,
      k = j * this.nx + i;
    return (d[k] * (1 - f) + d[k + 1] * f) * (1 - h) + (d[k + this.nx] * (1 - f) + d[k + this.nx + 1] * f) * h;
  };
  /** The farthest out it stands in a patch. */
  out(x: number, y0: number, y1: number, w = 0.2) {
    let m = -1e9;
    for (let y = y0; y <= y1 + 1e-6; y += 0.1) for (const e of [-w, 0, w]) m = Math.max(m, this.z(x + e, y));
    return m;
  }
  /** Out of the rock, over a hand's width. */
  n(x: number, y: number, o: THREE.Vector3) {
    return o.set((this.z(x - 0.15, y) - this.z(x + 0.15, y)) / 0.3, (this.z(x, y - 0.15) - this.z(x, y + 0.15)) / 0.3, 1).normalize();
  }
  /** The height where it falls back to a ledge, going up from y, or null. */
  lip(x: number, y: number, top: number) {
    for (let q = y; q < top; q += 0.1) {
      const z = this.z(x, q - 0.4) - 0.45;
      if (this.z(x, q + 0.1) < z && this.z(x, q + 0.7) < z) return q;
    }
    return null;
  }
}
