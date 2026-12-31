/** Draws a footbridge (world/decks.ts) piece by piece: the span, its stairs, posts and railings. Place, length and height are measured; how it is made is a guess (tools/geo/cities/kabul_decks.json). */
import { L, type MB, type RGB } from '../mb';
import type { Misc, Town } from '../layout';
import { POST, ROW, treads } from '../../decks';
const STEEL: RGB = [150, 160, 164],
  FLOOR: RGB = [188, 186, 180],
  RAIL: RGB = [92, 112, 128];
export function foot(m: MB, o: Misc, T: Town, lod: number) {
  const d = T.decks!.list[o.a!],
    X = T.m.tile!.x,
    Z = T.m.tile!.z,
    e = d.p.length - ROW,
    p = d.p,
    l = Math.hypot(p[e] - p[0], p[e + 1] - p[1]),
    [tx, tz] = [(p[e] - p[0]) / l, (p[e + 1] - p[1]) / l],
    H = d.half,
    [ya, yb] = [p[2], p[e + 2]];
  /** metres along it, to its right, height */
  const at = (s: number, u: number, y: number): [number, number, number] => [p[0] + tx * s - tz * u - X, y, p[1] + tz * s + tx * u - Z];
  /** Faces along it through points [to the right, height] at both ends; what one sees lies to the left of the line. */
  const strip = (s0: number, s1: number, A: number[][], B = A) => {
    for (let q = 0; q + 1 < A.length; q++) m.tq(...at(s0, ...pair(A[q])), ...at(s0, ...pair(A[q + 1])), ...at(s1, ...pair(B[q + 1])), ...at(s1, ...pair(B[q])), A[q][0]);
  };
  const tube = (y: number): number[][] => [
      [H, y - d.slab],
      [-H, y - d.slab],
      [-H, y + 0.02],
    ],
    other = (y: number): number[][] => [
      [H, y + 0.02],
      [H, y - d.slab],
    ];
  m.world().weather();
  m.mat(L.METAL, STEEL);
  strip(0, l, tube(ya), tube(yb));
  strip(0, l, other(ya), other(yb));
  /* the ends of the beam */ m.tq(...at(0, H, ya - d.slab), ...at(0, H, ya), ...at(0, -H, ya), ...at(0, -H, ya - d.slab));
  m.tq(...at(l, -H, yb - d.slab), ...at(l, -H, yb), ...at(l, H, yb), ...at(l, H, yb - d.slab));
  m.mat(d.steps ? L.METAL : L.CONCRETE, FLOOR);
  if (d.steps && !lod)
    for (const { s0, s1, y, up } of treads(d)) {
      strip(s0, s1 + 0.02, [
        [-H + 0.04, y],
        [H - 0.04, y],
      ]);
      m.tq(...at(s0, -H + 0.04, y), ...at(s0, H - 0.04, y), ...at(s0, H - 0.04, y + up), ...at(s0, -H + 0.04, y + up));
    }
  else strip(0, l, [[-H, ya], [H, ya]], [[-H, yb], [H, yb]]);
  for (const r of d.rows) {
    m.mat(L.METAL, STEEL, 0.9);
    for (let q = 0; q < r.length; q += 2) {
      const [x, z] = [r[q] - X, r[q + 1] - Z],
        y = T.height(x, z) - 0.3;
      m.lathe(x, y, z, [POST, 0, POST, ya - d.slab - y], lod ? (lod > 1 ? 4 : 6) : 10);
      if (!lod) m.lathe(x, y + 0.25, z, [POST * 2, 0, POST * 2, 0.12, POST, 0.13], 10);
    }
  }
  if (lod > 1) return;
  m.mat(L.METAL, RAIL);
  for (const [x0, y0, z0, x1, y1, z1] of d.fence ?? []) {
    const far = Math.hypot(x1 - x0, z1 - z0),
      n = Math.max(1, Math.round(far / (lod ? 4 : 1.6)));
    for (const [h, r] of lod ? [[d.rail, 0.04], [0.5, 0.03]] : [[d.rail, 0.035], [0.75, 0.018], [0.42, 0.018], [0.12, 0.018]]) m.rod(x0 - X, y0 + h, z0 - Z, x1 - X, y1 + h, z1 - Z, r, lod ? 3 : 5);
    for (let q = 0; q <= n; q++) {
      const t = q / n,
        [x, y, z] = [x0 + (x1 - x0) * t - X, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t - Z];
      m.rod(x, y - 0.15, z, x, y + d.rail, z, 0.026, lod ? 3 : 4);
    }
  }
}
const pair = (a: number[]) => a as [number, number];
