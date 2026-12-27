import type { Step } from '../../../run';
import { arrive, day } from './common';
import { END, STRIP } from './place';
/** The sheep over his trail, and the lanterns that come up behind. Empty so far: Tracks builds it. */
export const sheep: Step = {
  id: 'sheep',
  back: (m) => arrive(m, { ...STRIP[0], yaw: -1.6 }),
  enter: async (m) => {
    day(m).fog.thin(15, 26, 210);
    await m.reach(['Go across the meadow'], undefined, [END.x, END.z], { r: 5 });
  },
};
