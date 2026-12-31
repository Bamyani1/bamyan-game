import * as THREE from 'three';

const CELL = 4,
  key = (x: number, z: number) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
/** Which triangles of a road lie over a square of four metres. */ type Squares = Map<number, number[]>;

/** Roads are strips that bridge the bumps of the ground below them: up to 30 cm higher than what carries people. Whoever stands on one asks here how high it is drawn. */
class Paving {
  private all = new Map<THREE.BufferGeometry, Squares | null>();
  add(g: THREE.BufferGeometry) {
    this.all.set(g, null);
  }
  drop(g: THREE.BufferGeometry) {
    this.all.delete(g);
  }
  private squares(g: THREE.BufferGeometry) {
    const p = g.attributes.position.array,
      I = g.index!.array,
      s: Squares = new Map();
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3],
        x1 = Math.max(p[a], p[b], p[c]),
        z1 = Math.max(p[a + 2], p[b + 2], p[c + 2]);
      for (let x = Math.floor(Math.min(p[a], p[b], p[c]) / CELL) * CELL; x <= x1; x += CELL)
        for (let z = Math.floor(Math.min(p[a + 2], p[b + 2], p[c + 2]) / CELL) * CELL; z <= z1; z += CELL) {
          const k = key(x, z),
            l = s.get(k);
          if (l) l.push(t);
          else s.set(k, [t]);
        }
    }
    this.all.set(g, s);
    return s;
  }
  /** How much higher than `ground` the road over (x, z) is drawn, 0 without one or where it fades out; `n` becomes the way it faces. */
  over(x: number, z: number, ground: number, n?: THREE.Vector3) {
    let best = 0;
    for (const [g, had] of this.all) {
      const b = g.boundingSphere!;
      if ((x - b.center.x) ** 2 + (z - b.center.z) ** 2 > b.radius ** 2) continue;
      const l = (had ?? this.squares(g)).get(key(x, z));
      if (!l) continue;
      const p = g.attributes.position.array,
        e = g.attributes.aEdge.array,
        I = g.index!.array;
      for (const t of l) {
        const [i, j, k] = [I[t], I[t + 1], I[t + 2]],
          [a, b, c] = [i * 3, j * 3, k * 3],
          ux = p[b] - p[a],
          uz = p[b + 2] - p[a + 2],
          vx = p[c] - p[a],
          vz = p[c + 2] - p[a + 2],
          d = ux * vz - uz * vx;
        if (Math.abs(d) < 1e-6) continue;
        const s = ((x - p[a]) * vz - (z - p[a + 2]) * vx) / d,
          r = ((z - p[a + 2]) * ux - (x - p[a]) * uz) / d;
        if (s < 0 || r < 0 || s + r > 1) continue;
        const uy = p[b + 1] - p[a + 1],
          vy = p[c + 1] - p[a + 1],
          solid = Math.min(1, 2 * (e[i * 2] * (1 - s - r) + e[j * 2] * s + e[k * 2] * r)),
          up = Math.min(0.35, p[a + 1] + uy * s + vy * r - ground) * solid;
        if (up <= best) continue;
        best = up;
        if (n && solid > 0.9) {
          n.set(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx).normalize();
          if (n.y < 0) n.negate();
        }
      }
    }
    return best;
  }
}
export const paving = new Paving();
