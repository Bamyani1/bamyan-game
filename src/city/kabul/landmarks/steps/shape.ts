/** Stone steps up the side of Koh-e Asmai, with walled beds and red railings. Pure: runs in the worker. */
import { Mesh, plane, rail, stair, type Built, type Lod, type P, type V } from '../../../brick/mesh';
import { slab } from '../../../brick/bits';
import { boulder } from '../hissar/shape';
import { flight, HALF, MID, RISE, ROCKS, ROUTE, SPOTS } from './plan';
export { MID };
export const BLOCKS = ['low', 'middle', 'high'] as const;
const N = ROUTE.length - 1,
  mine = (b: string, i: number, of: number) => Math.min(2, Math.floor((i / of) * 3)) === BLOCKS.indexOf(b as never);
export function build(b: string, lod: Lod): Built {
  const m = new Mesh(lod, MID);
  for (let i = 0; i < N; i++) {
    if (!mine(b, i, N)) continue;
    const { x, z, y, n, u, top } = flight(i),
      Y = y + n * RISE,
      next: P = [ROUTE[i + 1][0], ROUTE[i + 1][1]],
      v = i + 1 < N ? flight(i + 1).u : u,
      off = (p: P, w: P, d: number): P => [p[0] - w[1] * d, p[1] + w[0] * d];
    m.seed = i * 19;
    stair(m, [x, z], top, HALF * 2, y, Y, { foot: y - 1.6, skin: 'rubble', side: 'rubble', rise: RISE });
    /* the landing, turned into the next flight */
    const c: P[] = [off(top, u, HALF), off(next, v, HALF), off(next, v, -HALF), off(top, u, -HALF)];
    m.flat(c, Y, 'rubble');
    for (const [p, q] of [[c[1], c[0]], [c[3], c[2]], ...(i + 1 < N ? [] : [[c[2], c[1]]])] as [P, P][]) {
      const F = plane(p, q);
      m.sheet(F, 0, F.len, Y - 2.2, Y, { skin: 'rubble' });
    }
    /* parapet stones with a railing, on the side that falls away; a plain railing on the other */
    for (const e of [1, -1]) {
      const at = (p: P, w: P, h: number): V => [p[0] - w[1] * e * (HALF - 0.07), h, p[1] + w[0] * e * (HALF - 0.07)];
      rail(m, at([x, z], u, y + RISE), at(top, u, Y), 1, 'red', 0.4);
      rail(m, at(top, u, Y), at(next, v, Y), 1, 'red', 0.4);
    }
  }
  SPOTS.forEach(({ y, p }, i) => {
    if (!mine(b, i, SPOTS.length)) return;
    m.seed = i * 23 + 400;
    m.flat(p.map(([x, z]) => [x, z] as P), y, i % 3 ? 'earth' : 'lawn');
    /* outside to the right when it runs against the clock as seen from above */
    const S = p.reduce((s, [x, z], k) => s + x * p[(k + 1) % 4][1] - p[(k + 1) % 4][0] * z, 0) > 0 ? [...p].reverse() : p;
    S.forEach((a, k) => {
      const c = S[(k + 1) % 4],
        F = plane([a[0], a[1]], [c[0], c[1]]),
        foot = Math.min(a[2], c[2]) - 1;
      slab(m, F, -0.02, F.len + 0.02, foot, y + 0.3, -0.38, 0, 'rubble');
      if (lod < 3) m.sheet((s, h, d) => F(F.len - s, h, -0.38 - d), 0, F.len, y - 0.05, y + 0.3, { skin: 'rubble' });
    });
  });
  if (lod < 3) ROCKS.forEach(([x, z, y, s], i) => mine(b, 2946 - x, 172) && boulder(m, x, z, y, s, i * 3 + 7));
  return m.data();
}
