import type { Step } from '../../../run';
import { arrive, day } from './common';
import { END, HOLLOW, ROCK } from './place';
/** The hollow: whistling, listening, nets, two men with a drawing. Empty so far: Tracks builds it. */
export const search: Step = {
  id: 'search',
  back: (m) => arrive(m, END),
  enter: async (m) => {
    day(m).fog.thin(7, 16, 240);
    await m.reach(['Go down into the hollow'], undefined, [HOLLOW.x, HOLLOW.z], { r: 5 });
    await m.reach(['Go up to the rock'], undefined, [ROCK.x - 5, ROCK.z], { r: 2.5 });
  },
};
