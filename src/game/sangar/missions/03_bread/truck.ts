import type { Step } from '../../../run';
import { arrive, day } from './common';
import { DOWN, PASS, TRUCK } from './place';
/** The truck, the empty crates and the ride. Empty so far: Bread builds it. */
export const truck: Step = {
  id: 'truck',
  back: async (m) => {
    await arrive(m, PASS);
    (await day(m).wolf({ x: PASS.x + 1.2, z: PASS.z + 0.6, yaw: PASS.yaw })).heel();
  },
  enter: async (m) => {
    const d = day(m);
    d.together(true);
    d.fog.lift(0.1);
    d.dog!.lame = 0.25;
    for (const p of DOWN.slice(1)) await m.reach(['Go down to the truck'], undefined, [p.x, p.z], { r: 4 });
    await m.reach(['Go to the truck'], undefined, [TRUCK.x, TRUCK.z], { r: 3 });
  },
};
