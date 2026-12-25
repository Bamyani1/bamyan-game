import type { Game, System } from '../core/types'; import { createTrees } from './trees';
/** The trees of a city of tiles, all from its light layer. Fields and wild plants stay with Bamyan (nature.ts). */
export function create(g: Game): System {
  let trees: Awaited<ReturnType<typeof createTrees>> | null = null;
  return { name: 'nature', warm: async () => (await trees?.warm()) ?? [], async init() { trees = await createTrees(g); g.engine.before.push(() => trees!.update()); } };
}
