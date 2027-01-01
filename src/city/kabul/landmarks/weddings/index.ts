/** Five wedding halls: plan.ts, shape.ts. Each door is a spot; music is heard there in the evening (audio/radio.ts). */
import type { Game } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { before, HALLS } from './plan';
import { BLOCKS, MID } from './shape';
const DOORS = HALLS.map((h): [string, [number, number, number, number]] => {
  const f = before(h),
    a = f(f.l / 2, (h.out ?? 4.6) + 1.2),
    b = f(f.l / 2, 0);
  return [`hall_${h.id}`, [a[0], a[1], h.y + 1.5, Math.atan2(b[0] - a[0], b[1] - a[1])]];
});
export const create = (g: Game) => sight(g, { id: 'weddings', blocks: BLOCKS, mid: MID, spots: Object.fromEntries(DOORS) });
