/** What the first minutes can do without is fetched after the title stands: see docs/ARCHITECTURE.md, Loading. */
let open = () => {};
/** The title is there. */ export const stands = new Promise<void>((f) => (open = f));
export const stood = () => open();
let line: Promise<unknown> = stands;
/** One after the other, in the order in which they were asked for. What fails is left out: whoever needs it asks for it himself. */
export function later<T>(f: () => Promise<T>): Promise<T | null> {
  const p = line.then(f).catch((e: unknown) => {
    console.warn('later', e);
    return null;
  });
  line = p;
  return p;
}
