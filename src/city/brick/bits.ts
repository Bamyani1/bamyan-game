/** Small parts several brick sights share. Pure: runs in the worker. */
import type { Face, Mesh, P, Skin } from './mesh';
/** A block on a front, from d0 out to d1. */
export function slab(m: Mesh, F: Face, x0: number, x1: number, y0: number, y1: number, d0: number, d1: number, s: Skin, ends = true) {
  /* the coping is bricks on end */
  if (s === 'coping') m.quad([F(x0, y0, d1), F(x1, y0, d1), F(x1, y1, d1), F(x0, y1, d1)], [y0, x0, y0, x1, y1, x1, y1, x0], (s = 'rose'));
  else m.sheet((a, y, d) => F(a, y, d + d1), x0, x1, y0, y1, { skin: s, foot: y0 < 0.5 ? 0 : -9 });
  if (m.lod > 2 || (m.lod > 1 && d1 - d0 < 0.12)) return;
  const t = d1 - d0;
  m.quad([F(x0, y1, d1), F(x1, y1, d1), F(x1, y1, d0), F(x0, y1, d0)], [x0, 0, x1, 0, x1, t, x0, t], s);
  m.quad([F(x0, y0, d0), F(x1, y0, d0), F(x1, y0, d1), F(x0, y0, d1)], [x0, 0, x1, 0, x1, t, x0, t], s, 0.6);
  if (!ends) return;
  m.quad([F(x0, y0, d0), F(x0, y0, d1), F(x0, y1, d1), F(x0, y1, d0)], [0, y0, t, y0, t, y1, 0, y1], s, 0.85);
  m.quad([F(x1, y0, d1), F(x1, y0, d0), F(x1, y1, d0), F(x1, y1, d1)], [0, y0, t, y0, t, y1, 0, y1], s, 0.85);
}
/** A turned body: radius and height from the foot up. */
export function lathe(m: Mesh, c: P, up: number, pts: [number, number][], s: Skin, seg: number, ao = 1, foot = up) {
  const R = Math.max(...pts.map((p) => p[0]));
  let v = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [r0, y0] = pts[i],
      [r1, y1] = pts[i + 1],
      l = Math.hypot(r1 - r0, y1 - y0),
      nr = (y1 - y0) / l,
      ny = (r0 - r1) / l,
      ring = (r: number, y: number, w: number) =>
        Array.from({ length: seg + 1 }, (_, k) => {
          const g = (k / seg) * Math.PI * 2,
            [x, z] = [Math.sin(g), Math.cos(g)];
          return m.v([c[0] + x * r, up + y, c[1] + z * r], [x * nr, ny, z * nr], g * R, w, s, ao, up + y - foot, 9);
        }),
      a = ring(r0, y0, v),
      b = ring(r1, y1, v + l);
    v += l;
    for (let k = 0; k < seg; k++) m.i.push(a[k], a[k + 1], b[k + 1], a[k], b[k + 1], b[k]);
  }
}
