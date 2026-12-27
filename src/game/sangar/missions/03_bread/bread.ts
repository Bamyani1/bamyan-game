import type { Step } from '../../../run';
import { arrive, day } from './common';
import { CREST, ROCK } from './place';
/** Gorgak under his rock takes the bread out of the hand. Empty so far: Bread builds it. */
export const bread: Step = {
  id: 'bread',
  back: (m) => arrive(m, { x: ROCK.x - 5, z: ROCK.z, yaw: 1.57 }),
  enter: async (m) => {
    const d = day(m);
    d.fog.at(9);
    (await d.wolf(ROCK)).lame = 1;
    await m.reach(['Go to Gorgak'], undefined, [ROCK.x - 2, ROCK.z], { r: 1.8 });
    d.dog!.heel();
    await m.reach(['Go up'], undefined, [CREST.x, CREST.z], { r: 3 });
  },
};
