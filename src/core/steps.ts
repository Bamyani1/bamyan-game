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
const port = new MessageChannel(),
  line: (() => void)[] = [];
port.port1.onmessage = () => line.shift()?.();
/** The page draws and answers, and the work goes on right after. A message, because it waits its turn behind a picture that is due (`scheduler.yield()` goes before it: the pieces then ran on end and the page drew ten times a second), and because no timer slows it where the page is out of sight. */
const turn = () => new Promise<void>((r) => (line.push(r), port.port2.postMessage(0)));
/** A piece of building may take this long before the page gets its turn, ms. */
const PIECE = 8;
let turned = 0,
  gate = Promise.resolve();
/** Between two pieces of building while the menu is up, or of something that arrives while somebody plays: `await breath()`. Once the pieces since the last turn took `PIECE`, the page draws and answers first. One after the other: of many who wait for the same file, each is asked when the one before him is done. */
export function breath(): Promise<void> {
  return (gate = gate.then(() => (performance.now() - turned < PIECE ? undefined : turn().then(() => void (turned = performance.now())))));
}
/** Before anybody plays: all the time there is, in pieces with a turn for the page between them. */
export async function inTurns<T>(w: Steps<T>): Promise<T> {
  for (;;) {
    await breath();
    const end = performance.now() + PIECE;
    do {
      const s = w.next();
      if (s.done) return s.value;
    } while (performance.now() < end);
  }
}
/** After the next picture; soon also where none is drawn because the page is out of sight. */
const later = () => new Promise<void>((r) => void (document.hidden ? setTimeout(r, 50) : requestAnimationFrame(() => setTimeout(r))));
/** A share of the time of each picture, so that the game goes on smoothly beside it, and a slow computer still gets done. */
export async function inSteps<T>(w: Steps<T>, share: () => number): Promise<T> {
  for (let last = performance.now(); ; ) {
    await later();
    const now = performance.now(),
      end = now + Math.min(45, Math.max(3, (now - last) * share()));
    last = now;
    do {
      const s = w.next();
      if (s.done) return s.value;
    } while (performance.now() < end);
  }
}
