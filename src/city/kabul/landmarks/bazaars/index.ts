/** Trade places of Kabul built by hand: Sarai Shahzada, the money market. */
import type { Game, System } from '../../../../core/types';
import type { V } from '../../../brick/mesh';
import { sight } from '../../../brick/sight';
import { GALLERY as G, ground, HALL, HOUSE, MID, STAIR as S, under } from './plan';
import { BLOCKS } from './shape';
const q = (u: number, y: number, v: number): V => HOUSE.q(u, v, y),
  d = G.deep + 0.05,
  out = d + S.wide;
export function create(g: Game): System {
  return sight(g, {
    id: 'bazaars',
    blocks: BLOCKS,
    mid: MID,
    hung: ['hall'],
    spots: { shahzada: [...HALL.p(37, -2), under(37) + 1, Math.atan2(HALL.p(0, 0)[0] - HALL.p(1, 0)[0], HALL.p(0, 0)[1] - HALL.p(1, 0)[1])] },
    rails: [
      ...G.y.flatMap((y, k): [V, V, number][] => {
        const [a, b] = k ? [S.on[1], S.end] : [S.up[1], S.on[0]];
        return [
          [q(G.u0, y, d), q(a, y, d), 1],
          [q(b, y, d), q(G.u1, y, d), 1],
          [q(a, y, out), q(b, y, out), 1],
          [q(G.u0, y, 0), q(G.u0, y, d), 1],
          [q(G.u1, y, 0), q(G.u1, y, d), 1],
        ];
      }),
      [q(S.up[0], ground(S.up[0]), out), q(S.up[1], G.y[0], out), 1],
      [q(S.on[0], G.y[0], out), q(S.on[1], G.y[1], out), 1],
      [q(S.end, G.y[1], d), q(S.end, G.y[1], out), 1],
    ],
  });
}
