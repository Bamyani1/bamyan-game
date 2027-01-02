/** Kabul University and the Polytechnic: shut buildings, benches, lamps and students. Sources and guesses: plan.ts. */
import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import type { V } from '../../../brick/mesh';
import { TOMB } from './house';
import { SITES } from './plan';
import * as POLY from './polytechnic';
import { things } from './things';
import * as UNI from './university';
const railing = TOMB.ring.flatMap((_, i, r) =>
  i % 2 ? [] : [[[r[i], TOMB.y - 2, r[i + 1]], [r[(i + 2) % 8], TOMB.y - 2, r[(i + 3) % 8]], TOMB.fence + 2] as [V, V, number]],
);
export function create(g: Game): System {
  const S = [
    sight(g, {
      id: 'university',
      blocks: UNI.BLOCKS,
      mid: UNI.MID,
      rails: railing,
      spots: { university_library: [372, 678, 26, Math.PI], university_avenue: [330, 757, 27, -1.5], university_faculties: [222, 975, 27, Math.PI] },
    }),
    sight(g, { id: 'polytechnic', blocks: POLY.BLOCKS, mid: POLY.MID, spots: { polytechnic: [-1004, -1160, 38, 1.5] } }),
    things(g, 'campus', SITES),
  ];
  return {
    name: 'campus',
    async init() {
      await Promise.all(S.map((s) => s.init?.()));
    },
    update(dt) {
      for (const s of S) s.update?.(dt);
    },
  };
}
