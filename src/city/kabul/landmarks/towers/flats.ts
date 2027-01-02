/** A front of flats: upright zones side by side, each with its colour and its columns of windows and balconies. Pure: runs in the worker. */
import { slab } from '../../../brick/bits';
import type { Face, Hole, Mesh, Skin } from '../../../brick/mesh';
import { balcony, railing } from './parts';
/** win: window; big: taller and wide; loggia: open recess with a railing; bal: door and a balcony that stands out. from, to: storeys it is there */
export interface Col {
  k: 'win' | 'big' | 'loggia' | 'bal';
  a: number;
  b: number;
  from?: number;
  to?: number;
}
export interface Zone {
  a: number;
  b: number;
  s: Skin;
  /** storeys */ n: number;
  c: Col[];
  /** how far it stands out */ d?: number;
  /** front of its balconies; null: bars */ rail?: Skin | null;
}
const ROW = { win: [0.95, 1.5], big: [0.6, 2], loggia: [0.12, 2.6], bal: [0.12, 2.2] } as const;
export function flats(m: Mesh, F: Face, y0: number, st: number, foot: number, zones: Zone[], back: Skin = 'home') {
  m.seed += 13;
  for (const z of zones) {
    const D = z.d ?? 0,
      G: Face = (a, y, d) => F(a, y, d + D),
      y1 = y0 + z.n * st,
      on = (c: Col, k: number) => k >= (c.from ?? 0) && k < (c.to ?? z.n);
    if (m.lod > 2) {
      m.sheet(G, z.a, z.b, y0, y1, { skin: z.s, foot });
      for (const c of z.c) {
        const [lo, hi] = [c.from ?? 0, c.to ?? z.n];
        if (c.k !== 'win' || c.b - c.a > 1.2)
          for (let k = lo; k < hi; k++) m.quad([G(c.a, y0 + k * st + ROW[c.k][0], 0.06), G(c.b, y0 + k * st + ROW[c.k][0], 0.06), G(c.b, y0 + k * st + ROW[c.k][0] + ROW[c.k][1], 0.06), G(c.a, y0 + k * st + ROW[c.k][0] + ROW[c.k][1], 0.06)], [m.seed % 50 + k * 3.01, 0, m.seed % 50 + k * 3.01 + 0.98, 0, m.seed % 50 + k * 3.01 + 0.98, 1, m.seed % 50 + k * 3.01, 1], back, 0.8);
      }
      continue;
    }
    const holes: Hole[] = [];
    for (const c of z.c)
      for (let k = 0; k < z.n; k++)
        if (on(c, k)) holes.push({ a: (c.a + c.b) / 2, w: (c.b - c.a) / 2, y: y0 + k * st + ROW[c.k][0], h: ROW[c.k][1], deep: c.k === 'loggia' ? 1.3 : 0.16, back, door: c.k === 'loggia' && m.lod < 2, shade: c.k === 'loggia' ? 0.65 : 0.95 });
    m.sheet(G, z.a, z.b, y0, y1, { skin: z.s, foot, holes });
    if (D > 0.05 && m.lod < 3)
      for (const [a, b] of [[z.a, z.a + 0.02], [z.b - 0.02, z.b]]) slab(m, F, a, b, y0, y1, 0, D, z.s);
    for (const c of z.c)
      for (let k = 0; k < z.n; k++) {
        if (!on(c, k)) continue;
        const y = y0 + k * st + 0.1;
        if (c.k === 'bal') balcony(m, G, c.a - 0.35, c.b + 0.35, y, 1.15, z.s, z.rail === undefined ? z.s : z.rail);
        else if (c.k === 'loggia') z.rail ? m.lod < 3 && slab(m, G, c.a - 0.05, c.b + 0.05, y - 0.2, y + 0.75, 0, 0.22, z.rail) : railing(m, G, c.a, c.b, y, 0.04, 0.95, 'slate', 0.16);
      }
  }
}
