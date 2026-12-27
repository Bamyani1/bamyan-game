import type { Person } from '../../../actors/person';
import type { Pair } from '../../../core/read';
import type { Run } from '../../run';
import { flat } from '../noise';
/** They talk with him while he goes about. True while he is too far off from all of them: then the next line waits for him, and a mark shows where the first of them stands. */
export function strays(m: Run, who: Person[], name: Pair, on: () => boolean = () => true, far = 9): () => boolean {
  let off = false;
  const look = () => {
    const d = Math.min(...who.map((q) => flat(m.g.player.position, q.position))),
      f = on() && d > (off ? far - 3 : far);
    if (f === off) return;
    if ((off = f)) m.mark('talk', () => who[0].position, 'objective', name);
    else m.g.ui.unmark('talk');
  };
  look();
  m.each(look);
  return () => off;
}
/** He stands: nobody and nothing makes him walk. */
export const still = (q: Person) => !q.gone && q.ts === 0;
