import type { Run } from '../../run';
/** A little later, on the clock of the game. */
export const soon = (m: Run, secs: number, f: () => void) => {
  let t = 0,
    d = false;
  m.each((dt) => {
    if (!d && (t += dt) >= secs) {
      d = true;
      f();
    }
  }, true);
};
