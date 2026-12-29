/** Work that can stop at every `yield` and go on later. */
export type Steps<T> = Generator<void, T, void>;
/** Every how many rounds of a loop it may stop: far below a millisecond of work. */
export const pause = (i: number) => (i & 1023) === 1023;
export function atOnce<T>(w: Steps<T>): T {
  for (;;) {
    const s = w.next();
    if (s.done) return s.value;
  }
}
/** After the next picture, or soon also when none is drawn. */
const later = () =>
  new Promise<void>((r) => {
    const t = setTimeout(r, 100);
    requestAnimationFrame(() => (clearTimeout(t), setTimeout(r)));
  });
/** A few milliseconds after each picture, so that the game goes on smoothly beside it. */
export async function inSteps<T>(w: Steps<T>, ms: () => number): Promise<T> {
  for (;;) {
    await later();
    const end = performance.now() + ms();
    do {
      const s = w.next();
      if (s.done) return s.value;
    } while (performance.now() < end);
  }
}
