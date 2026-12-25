import { SOUNDS, type Bus } from './sounds';
import type { Meta } from './mixer';
/** A sound in a sounds.json beside the code that plays it: how it is mixed (all optional), and how the file is cut (`slot` and `takes`, or `loop`). The file itself is public/assets/audio/<name>.m4a. */
interface Own extends Meta { vol?: number; ref?: number; prio?: number; jit?: number; bus?: Bus }
const found = import.meta.glob<Record<string, Own>>('../game/**/sounds.json', { eager: true, import: 'default' });
/** For the index of files, beside manifest.json. */
export const CUTS: Record<string, Meta> = {};
/** Mission id to its own sounds: fetched when it starts, not with the game. */
export const LATER = new Map<string, string[]>();
for (const [path, list] of Object.entries(found)) {
  const id = /missions\/[^/]*?_([^/]+)\//.exec(path)?.[1]; if (id) LATER.set(id, Object.keys(list));
  for (const [name, o] of Object.entries(list)) {
    if (name in SOUNDS && import.meta.env.DEV) console.error(`${path}: there is a sound "${name}" already`);
    SOUNDS[name] ??= { file: name, bus: o.bus ?? 'sfx', vol: o.vol ?? 0.8, ref: o.ref ?? 4, prio: o.prio ?? 5, jit: o.jit ?? 0.05 }; CUTS[name] = o.loop ? { loop: o.loop } : { slot: o.slot, takes: o.takes };
  }
}
