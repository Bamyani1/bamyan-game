import type { Tree, Twigs } from '../world/twigs';
import type { Body, Coat } from '../actors/sew';
import type { Lies, Sits } from '../actors/laid';
export interface Jobs {
  twigs: [Tree, Twigs];
  coat: [Body, Coat | null];
  shirt: [Sits, Lies];
}
let W: Worker | null | undefined,
  id = 0;
const open = new Map<number, { k: keyof Jobs; d: unknown; done: (v: never) => void }>();
/** Without a worker the work is done here, with a halt. */
const here = async () => {
  const { make } = await import('./forge.jobs');
  for (const [n, o] of open) {
    open.delete(n);
    o.done(make(o.k, o.d as never) as never);
  }
};
/** Shapes that take long to work out are made beside the game: bare twigs, winter coats, long shirts of men who sit. */
export function forge<K extends keyof Jobs>(k: K, d: Jobs[K][0]): Promise<Jobs[K][1]> {
  if (W === undefined) {
    try {
      W = new Worker(new URL('./forge.worker.ts', import.meta.url), { type: 'module' });
      W.onmessage = (e) => {
        const o = open.get(e.data.n);
        open.delete(e.data.n);
        o?.done(e.data.v as never);
      };
      W.onerror = (e) => {
        console.warn('forge', e.message);
        W = null;
        void here();
      };
    } catch {
      W = null;
    }
  }
  return new Promise((done) => {
    const n = ++id;
    open.set(n, { k, d, done: done as (v: never) => void });
    if (W) W.postMessage({ n, k, d });
    else void here();
  });
}
