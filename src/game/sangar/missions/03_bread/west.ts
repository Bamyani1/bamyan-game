import type { Step } from '../../../run';
import { arrive, day } from './common';
import { HERD, START, STRIP } from './place';
/** The shepherd in the fog, his print, his last loaf, the fire and the radio. Empty so far: Tracks builds it. */
export const west: Step = {
  id: 'west',
  back: async (m) => {
    await arrive(m, START);
    day(m).fog.at(14);
  },
  enter: async (m) => {
    m.g.audio.music('explore');
    await m.reach(['Go to the shepherd'], ['His bells ring in the fog'], [HERD.x, HERD.z], { r: 4 });
    await m.reach(['Follow the trail up the hill'], undefined, [STRIP[0].x, STRIP[0].z], { r: 4 });
  },
};
