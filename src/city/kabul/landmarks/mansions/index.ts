/** The National Archive and the National Gallery: plan.ts, shape.ts. */
import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { pines } from '../../../pine';
import { ARCHIVE, GALLERY, PINES, Y } from './plan';
import { BLOCKS, MID } from './shape';
export function create(g: Game): System {
  const [a, b] = [ARCHIVE.p(20, 20), GALLERY.p(2, 22)];
  let wood: ReturnType<typeof pines> | null = null;
  const s = sight(g, {
    id: 'mansions',
    blocks: BLOCKS,
    mid: MID,
    spots: { archive: [a[0], a[1], Y.archive + 1.5, Math.atan2(ARCHIVE.at[0] - a[0], ARCHIVE.at[1] - a[1])], gallery: [b[0], b[1], Y.gallery + 1.5, Math.atan2(GALLERY.at[0] - b[0], GALLERY.at[1] - b[1])] },
    then: () => (wood = pines(g, PINES)),
  });
  return {
    ...s,
    update(dt) {
      s.update?.(dt);
      wood?.update();
    },
  };
}
