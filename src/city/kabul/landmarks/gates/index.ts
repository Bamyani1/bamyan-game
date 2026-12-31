/** The gates of Kabul Zoo and Kabul University; both can be walked through. */
import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import { pines } from '../../../pine';
import * as CAMPUS from './campus';
import type { P } from '../../../brick/mesh';
import { steel } from '../../../steel/draw';
import { AVENUE_PINES, avenue, campus, campusY, MARJAN, PINES, zoo, zooY } from './plan';
import * as ZOO from './zoo';
const spot = (p: P, y: number, to: P): [number, number, number, number] => [p[0], p[1], y, Math.atan2(to[0] - p[0], to[1] - p[1])];
export function create(g: Game): System {
  const trees: ReturnType<typeof pines>[] = [],
    grow = (l: typeof PINES) => () => {
      const t = pines(g, l);
      trees.push(t);
      g.scene.add(t.group);
    };
  let wire = () => {};
  const l = [
    sight(g, {
      id: 'zoo',
      blocks: ZOO.BLOCKS,
      mid: ZOO.MID,
      spots: {
        zoo_gate: spot(zoo(0, 11), zooY(0), ZOO.MID),
        zoo_lion: spot([MARJAN.at[0] + 2, MARJAN.at[1] - 8], zooY(0), MARJAN.at),
      },
      then: grow(PINES),
    }),
    sight(g, {
      id: 'campus',
      blocks: CAMPUS.BLOCKS,
      mid: CAMPUS.MID,
      spots: {
        campus_gate: spot(campus(0, 14), campusY(0), CAMPUS.MID),
        campus_inside: spot(campus(0, -24), campusY(0), avenue(120, 0)),
      },
      then: grow(AVENUE_PINES),
    }),
  ];
  return {
    name: 'gates',
    async init() {
      wire = steel(g, CAMPUS.MID, [CAMPUS.wire()], []);
      await Promise.all(l.map((s) => s.init?.()));
    },
    update(dt) {
      for (const s of l) s.update?.(dt);
      for (const t of trees) t.update();
      wire();
    },
  };
}
