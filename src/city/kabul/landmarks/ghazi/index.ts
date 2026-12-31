import type { Game, System } from '../../../../core/types';
import { pines } from '../../../pine';
import { sight } from '../../../brick/sight';
import { steel } from '../../../steel/draw';
import { AT, MASTS, PINES, PITCH, TURN, toWorld } from './plan';
import { BLOCKS, FENCES, MID } from './shape';
import { floodlights } from './steel';
export function create(g: Game): System {
  const spot = (u: number, v: number, to: [number, number], y = 1): [number, number, number, number] => {
    const [x, z] = toWorld(u, v),
      [a, b] = toWorld(...to);
    return [x, z, AT.y + y, Math.atan2(a - x, b - z)];
  };
  let trees: ReturnType<typeof pines> | null = null,
    turn = () => {};
  const s = sight(g, {
    id: 'ghazi',
    blocks: BLOCKS,
    mid: MID,
    spots: {
      ghazi_pitch: spot(PITCH.u, PITCH.v + 14, [PITCH.u, -40]),
      ghazi_gate: spot(-77.7, 97, [-60, 40], 2.5),
      ghazi_stand: spot(1, 46.6, [0, 0], 4.5),
      ghazi_east: spot(116, -4.6, [80, -4.6]),
    },
    then() {
      trees = pines(g, PINES);
      g.scene.add(trees.group);
    },
  });
  return {
    ...s,
    async init() {
      turn = steel(g, MID, floodlights(), []);
      const post = (u: number, v: number, y: number, hu: number, hy: number, hv: number, turned = 0) => {
        const [x, z] = toWorld(u, v);
        g.physics.stream(x, z, Math.hypot(hu, hv), () => g.physics.boxDesc(x, AT.y + y, z, hu, hy, hv, TURN - turned));
      };
      for (const [u, v] of MASTS) post(u, v, 2, 0.4, 2.2, 0.4);
      /* wire mesh and rails are thin lines that nothing bumps into by itself */
      for (const [[a, b], [c, d], y] of FENCES) post((a + c) / 2, (b + d) / 2, y + 0.6, Math.hypot(c - a, d - b) / 2, 0.62, 0.03, Math.atan2(d - b, c - a));
      for (const e of [-1, 1]) post(PITCH.u + e * 54.2, PITCH.v, 0.6, 0.05, 0.6, 3.66);
      await s.init?.();
    },
    update(dt) {
      s.update?.(dt);
      trees?.update();
      turn();
    },
  };
}
