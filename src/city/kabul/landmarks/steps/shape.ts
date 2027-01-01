/** Stone steps up the side of Koh-e Asmai, with walled beds and red railings. Pure: runs in the worker. */
import { Mesh, plane, rail, stair, type Built, type Lod, type P } from '../../../brick/mesh';
import { slab } from '../../../brick/bits';
import { boulder } from '../hissar/shape';
import { flight, HALF, landing, MID, rails, RISE, ROCKS, ROUTE, SPOTS } from './plan';
export { MID };
export const BLOCKS = ['low', 'middle', 'high'] as const;
const N = ROUTE.length - 1,
  mine = (b: string, i: number, of: number) => Math.min(2, Math.floor((i / of) * 3)) === BLOCKS.indexOf(b as never);
export function build(b: string, lod: Lod): Built {
  const m = new Mesh(lod, MID);
  for (let i = 0; i < N; i++) {
    if (!mine(b, i, N)) continue;
    const { x, z, y, n, top } = flight(i),
      Y = y + n * RISE,
      { 1: wide, [-1]: near } = landing(i),
      end = wide.length - 1;
    m.seed = i * 19;
    const foot = i < 2 ? ROUTE[0][2] - 1 : y - 1.6;
    stair(m, [x, z], top, HALF * 2, y, Y, { foot, skin: 'rubble', side: 'rubble', rise: RISE });
    /* the landing, turned into the next flight */
    if (end > 1) {
      m.flat([...wide, near[1]], Y, 'rubble');
      m.flat([wide[0], near[1], near[0]], Y, 'rubble');
    } else m.flat([...wide, near[1], near[0]], Y, 'rubble');
    for (const [p, q] of [...wide.slice(1).map((c, k) => [wide[k], c]), [near[1], near[0]], ...(i + 1 < N ? [] : [[wide[end], near[1]]])] as [P, P][]) {
      const F = plane(p, q);
      m.sheet(F, 0, F.len, Math.min(foot, Y - 2.2), Y, { skin: 'rubble' });
    }
    for (const e of [1, -1]) {
      for (const [p, q] of rails(i, e as 1 | -1)) rail(m, p, q, 1, 'red', 0.4);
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
