/** Gates of holy places: always shut (city/holy.ts). */
import { ART, Wall, type Mesh } from './mesh';
/** A shut leaf of iron: a sheet below, bars above, seen from both sides. */
export function leaf(m: Mesh, w: Wall, a0: number, a1: number, y0: number, y1: number, d: number, tint: number) {
  const o = { tint },
    rear = (p0: number, p1: number, q0: number, q1: number) => {
      const [p, r] = [w.at(p1, 0, d - 0.05), w.at(p0, 0, d - 0.05)];
      new Wall(m, p[0], p[2], r[0], r[2]).rect(0, p1 - p0, q0, q1, 0, ART.STONE, o);
    };
  if (m.lod === 2) {
    w.rect(a0, a1, y0, y1, d, ART.STONE, o);
    rear(a0, a1, y0, y1);
    return;
  }
  const both = (p0: number, p1: number, q0: number, q1: number) => {
    w.slab(p0, p1, q0, q1, d - 0.05, d, ART.STONE, o);
    rear(p0, p1, q0, q1);
  };
  for (const y of [y0 + 0.1, y0 + 1.1, y1 - 0.12]) both(a0, a1, y, y + 0.1);
  both(a0, a1, y0 + 0.1, y0 + 1.1);
  const n = Math.round((a1 - a0) / (m.lod ? 0.42 : 0.21));
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0 - 0.045) * i) / n;
    both(a, a + 0.045, y0 + 1.1, y1);
  }
}
