/** What the first minutes can do without is fetched after the title stands: see docs/ARCHITECTURE.md, Loading. */
let open = () => {};
/** The title is there. */ export const stands = new Promise<void>((f) => (open = f));
export const stood = () => open();
const line: { f: () => Promise<unknown>; soon: boolean }[] = [];
let busy = false,
  empty = () => {};
/** Everything that waited for the title has come, for the first time. */ export const drained = new Promise<void>((f) => (empty = f));
void stands.then(() => setTimeout(() => !busy && empty(), 2000));
async function run() {
  if (busy) return;
  busy = true;
  await stands;
  while (line.length) {
    const i = Math.max(
      0,
      line.findIndex((x) => x.soon),
    );
    await line.splice(i, 1)[0].f();
  }
  busy = false;
  empty();
}
/** One after the other, in the order in which they were asked for; `soon`: before all others, because the first mission shows it in its first minutes. What fails is left out: whoever needs it asks for it himself. */
export function later<T>(f: () => Promise<T>, soon = false) {
  return new Promise<T | null>((ok) => {
    const go = () =>
      f().then(ok, (e: unknown) => {
        console.warn('later', e);
        ok(null);
      });
    line.push({ f: go, soon });
    void run();
  });
}
/** The title stands and waits for a choice. Tests (`qa`, `cam`, `only`) and arrivals from a trip begin by themselves: they get everything before the start. */
export function chosen(q: URLSearchParams) {
  if (q.has('qa') || q.has('cam') || q.has('only')) return false;
  try {
    return !sessionStorage.getItem('bamyan.trip');
  } catch {
    return false;
  }
}
/** The guns and the arms that hold them. Free play lets them come after the title (combat/view/play.ts); a start with guns waits until they are `here` (Menus.begin), and whoever hands him a gun asks `need()` first. Without combat there is nothing to wait for. */
export const guns = { here: true, need: (): Promise<unknown> => Promise.resolve() };
