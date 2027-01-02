/** Town buses of Milli Bus that wait in their yard: white with a blue band, as on photos of Kabul's streets. Pure: runs in the worker. */
import { slab } from '../../../brick/bits';
import { plane, type Face, type Mesh, type P, type V } from '../../../brick/mesh';
import { Frame } from '../kit';
import { DEPOT } from './plan';
const LONG = 5.5,
  WIDE = 1.24;
function bus(m: Mesh, x: number, z: number, turn: number, i: number) {
  const L = m.lod,
    [g, e, s] = DEPOT.y,
    y = g + e * (x - DEPOT.at[0]) + s * (z - DEPOT.at[1]) + 0.05,
    /* u to its nose */ f = new Frame([x, z], Math.PI / 2 - turn),
    o = f.box(-LONG, LONG, -WIDE, WIDE);
  m.seed = i * 41;
  for (let k = 0; k < 4; k++) {
    const A = o[k],
      B = o[(k + 1) % 4],
      q = plane(A, B),
      F: Face = (a, h, d) => q(a, y + h, d),
      l = q.len,
      long = l > 5;
    m.sheet(F, 0, l, 0.38, 2.92, { skin: 'white', foot: 0 });
    slab(m, F, 0, l, 0.95, 1.22, 0, 0.012, 'blue', false);
    if (long) {
      const n = L > 1 ? 1 : 8,
        w = (l - 0.7) / n;
      for (let j = 0; j < n; j++) m.quad([F(0.35 + j * w + 0.05, 1.45, 0.014), F(0.35 + (j + 1) * w - 0.05, 1.45, 0.014), F(0.35 + (j + 1) * w - 0.05, 2.4, 0.014), F(0.35 + j * w + 0.05, 2.4, 0.014)], [0.1, 0, 0.9, 0, 0.9, 1, 0.1, 1], 'dark');
      /* doors on the right side */ if (L < 2 && k === 1) for (const a of [1.2, 6.2]) slab(m, F, a, a + 1.15, 0.42, 2.45, 0, 0.022, 'block', false);
      if (L < 3)
        for (const a of [2.4, l - 2.9]) {
          const c = L ? 8 : 14;
          for (let j = 0; j < c; j++) {
            const at = (t: number, r: number): V => F(a + Math.cos((t / c) * 2 * Math.PI) * r, 0.5 + Math.sin((t / c) * 2 * Math.PI) * r, 0.03);
            m.quad([at(j, 0), at(j, 0.5), at(j + 1, 0.5), at(j + 1, 0)], [0, 0, 1, 0, 1, 1, 0, 1], 'dark');
            if (!L) m.quad([at(j, 0), at(j, 0.26), at(j + 1, 0.26), at(j + 1, 0)].map(([p, h, r]) => [p + (F(0, 0, 0.02)[0] - F(0, 0, 0)[0]), h, r + (F(0, 0, 0.02)[2] - F(0, 0, 0)[2])]) as [V, V, V, V], [0, 0, 1, 0, 1, 1, 0, 1], 'zinc');
          }
        }
    } else {
      const nose = k === 2;
      m.quad([F(0.12, nose ? 1.3 : 1.5, 0.014), F(l - 0.12, nose ? 1.3 : 1.5, 0.014), F(l - 0.12, 2.45, 0.014), F(0.12, 2.45, 0.014)], [0, 0, 1, 0, 1, 1, 0, 1], 'dark');
      if (L < 2) {
        slab(m, F, 0, l, 0.35, 0.62, 0, 0.08, 'zinc');
        for (const a of [0.2, l - 0.5]) slab(m, F, a, a + 0.3, 0.7, 0.88, 0, 0.02, nose ? 'block' : 'red', false);
        if (nose) slab(m, F, 0.5, l - 0.5, 2.55, 2.8, 0, 0.03, 'dark', false);
      }
    }
  }
  const top = o.map((p): P => p);
  m.flat(top, y + 2.92, 'white');
  m.flat(top, y + 0.38, 'dark', 0.4, 0, true);
}
export function buses(m: Mesh) {
  DEPOT.buses.forEach(([x, z, turn], i) => bus(m, x, z, turn, i));
}
