/** Every pine that stands in the city's list of trees: on the planted hills, in Shahr-e Naw Park, and among the trees of streets and gardens (world/valley/green.ts). */
import type { Game, System } from '../../../../core/types';
import { PINE } from '../../../../world/treekinds';
import { pines } from '../../../pine';
export function create(g: Game): System {
  let w: ReturnType<typeof pines> | null = null;
  return {
    name: 'woods',
    async init() {
      const T = g.world.light?.trees ?? [],
        at: [number, number, number, number][] = [];
      for (let e = 0; e < T.length; e += 6) if (T[e + 3] === PINE && T[e + 1] > -400) at.push([T[e], T[e + 1] - 0.05, T[e + 2], T[e + 4] * 10]);
      /* the tiles know their trunks */ w = pines(g, at, false);
      await w.ready;
    },
    update: () => w?.update(),
  };
}
