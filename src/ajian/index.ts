// Turns Ajian's movements on and off, also while somebody plays. Nothing of them is fetched before.
import type { Game } from '../core/types';
import { aj } from './aj';

/** Each part fills its places in `aj` and gives back what empties them again. */
type Part = { start(g: Game): Promise<() => void> };
const PARTS: Record<string, () => Promise<Part>> = {
  store: () => import('./store'),
  people: () => import('./people'),
  hands: () => import('./hands'),
  vault: () => import('./vault'),
  react: () => import('./react'),
  trip: () => import('./trip'),
  corner: () => import('./corner'),
  work: () => import('./work'),
};
let off: (() => void)[] = [];
/** `?ajparts=store,hands` turns on these alone, for tests. */
export function moves(g: Game, theirs: boolean) {
  return (aj.ready = aj.ready.then(async () => {
    if (theirs === aj.on) return;
    aj.on = theirs;
    if (!theirs) {
      for (const f of off.reverse()) f();
      off = [];
      return;
    }
    const few = new URLSearchParams(location.search).get('ajparts')?.split(',');
    await Promise.all(
      Object.entries(PARTS).map(async ([name, load]) => {
        if (few && !few.includes(name)) return;
        try {
          off.push(await (await load()).start(g));
        } catch (e) {
          console.error(`[ajian ${name}] failed to start`, e);
        }
      }),
    );
  }));
}
