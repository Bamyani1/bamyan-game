/** All steel of the ridge in three groups, with its lamps. */
import { Bars, Faces, mast, type Lamp, type Mast } from '../../../steel/bars';
import type { Group } from '../../../steel/draw';
import { MASTS, RAILS, STANDS, TERRACE } from './plan';
import { doors, fence, rail, stand } from './small';
/** Group and up to which metre east it goes. */
const PARTS: [string, number][] = [
  ['west', 2200],
  ['ridge', 2500],
  ['summit', 9999],
];
export function masts(each?: (m: Mast) => void) {
  const lamps: Lamp[] = [],
    groups: Group[] = PARTS.map(([id]) => ({ id: `asmai ${id}`, bars: new Bars(), faces: new Faces() }));
  for (const m of MASTS) {
    const q = groups[PARTS.findIndex((p) => m.x < p[1])];
    mast(q.bars, q.faces, lamps, m);
    each?.(m);
  }
  for (const [q, l] of RAILS) rail(groups[q].bars, l, 2.9);
  fence(groups[2].bars, TERRACE.p.slice(0, 9), TERRACE.y + 0.5);
  for (const s of STANDS) stand(groups[2].bars, groups[2].faces, s);
  doors(lamps);
  return { groups, lamps };
}
