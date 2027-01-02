import type { Game } from '../../src/core/types';
/** A test page without the game has Ajian's movements too; MOVES=ours: ours. */
export const theirs = async (g: Game) => {
  if (new URLSearchParams(location.search).get('moves') !== 'ours') await (await import('../../src/ajian')).moves(g, true);
};
