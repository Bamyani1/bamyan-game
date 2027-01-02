import type { Game } from '../../src/core/types';
/** MOVES=ajian: a test page without the game gets Ajian's movements too. */
export const theirs = async (g: Game) => {
  if (new URLSearchParams(location.search).get('moves') === 'ajian') await (await import('../../src/ajian')).moves(g, true);
};
