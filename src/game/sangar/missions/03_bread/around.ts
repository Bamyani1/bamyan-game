import type { Step } from '../../../run';
import { arrive, day } from './common';
import { CREST, PASS } from './place';
/** The fog slides off the hill and they stand among the men. */
export const around: Step = {
  id: 'around',
  back: async (m) => {
    await arrive(m, CREST);
    const d = day(m);
    d.fog.at(14);
    (await d.wolf({ x: CREST.x + 1.2, z: CREST.z + 0.6, yaw: CREST.yaw })).heel();
  },
  enter: async (m) => {
    const d = day(m);
    d.together(true);
    d.dog!.lame = 0.4;
    d.fog.lift(9);
    await d.fog.gone;
    await m.reach(['Get to the pass'], undefined, [PASS.x, PASS.z], { r: 4 });
  },
};
