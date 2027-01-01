/** The Independence Column with its garden. */
import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { shrubs, type ShrubKind } from '../../../shrub';
import { Bars, Faces } from '../../../steel/bars';
import { steel } from '../../../steel/draw';
import { AT, SIZE, TERRACE, Y } from './plan';
import { BLOCKS, MID, POSTS } from './shape';
/** Red roses in the four beds. */
const roses = () =>
  Array.from({ length: 232 }, (_, i): [number, number, number, number, ShrubKind] => {
    const d = (k: number) => Math.abs(Math.sin(i * 12.9 + k * 78.2) * 43758.5) % 1,
      r = i % 3 ? 8.8 + d(1) * 1.5 : 5.8 + d(1) * 1.1,
      a = (i % 4) * (Math.PI / 2) + 0.34 + d(2) * 0.9;
    return [AT[0] + Math.sin(a) * r, Y.paved + 0.13, AT[1] + Math.cos(a) * r, 0.42 + 0.22 * d(3), 'rose'];
  });
export function create(g: Game): System {
  const far = TERRACE.p(SIZE.long - 6, 0);
  let wire = () => {},
    green: ReturnType<typeof shrubs> | null = null;
  const s = sight(g, {
    id: 'column',
    blocks: BLOCKS,
    mid: MID,
    spots: {
      independence: [AT[0] - 9, AT[1] + 11.5, Y.paved + 0.5, Math.atan2(9, -11.5)],
      independence_far: [far[0], far[1], Y.terrace + 0.5, Math.atan2(AT[0] - far[0], AT[1] - far[1])],
    },
    then() {
      green = shrubs(g, roses());
      g.scene.add(green.group);
    },
  });
  return {
    ...s,
    async init() {
      const bars = new Bars(),
        l = POSTS();
      l.forEach((a, i) => {
        const b = l[(i + 1) % l.length];
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 2.4) bars.wire([a[0], Y.paved + 0.74, a[1]], [b[0], Y.paved + 0.74, b[1]], 0.16, 0.014, 'yellow');
      });
      wire = steel(g, AT, [{ id: 'column chains', bars, faces: new Faces(), far: 140 }], []);
      await s.init?.();
    },
    update(dt) {
      s.update?.(dt);
      wire();
      green?.update();
    },
  };
}
