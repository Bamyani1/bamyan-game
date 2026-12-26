import type { V3 } from '../../core/types';
import type { Run } from '../run';
/** Listening from a distance: words fall out of a line, more of them the farther away he stands. */
const order = (i: number) => {
  const v = (i * 0.618034 + 0.37) % 1;
  return v;
};
/** k 1: every word, k 0: nothing but dots. */
export function through(text: string, k: number) {
  if (k > 0.97) return text;
  let gap = false;
  const o: string[] = [];
  text.split(' ').forEach((w, i) => {
    if (order(i) < k) {
      o.push(w);
      gap = false;
    } else if (!gap) {
      o.push('…');
      gap = true;
    }
  });
  return o.join(' ');
}
/** Says a line that somebody else is meant to hear. Resolves with how much of it came through, 0..1. */
export async function overhear(
  m: Run,
  who: string,
  text: string,
  dari: string,
  from: () => V3,
  clear: number,
  far: number,
  secs = 1.4 + text.split(' ').length * 0.36,
) {
  const g = m.g,
    ear = () => Math.max(0, Math.min(1, (far - from().distanceTo(g.player.position)) / (far - clear)));
  let sum = 0,
    n = 0,
    shown = -1;
  const step = () => Math.round(ear() * 8) / 8,
    put = () => {
      const k = step();
      if (k === shown) return;
      shown = k;
      g.ui.reword([through(text, k), through(dari, k)]);
    };
  const said = g.ui.say(step() > 0 ? who : '…', [through(text, step()), through(dari, step())], undefined, secs);
  shown = step();
  let on = true;
  void said.then(() => (on = false));
  await m.until((dt) => {
    sum += ear() * dt;
    n += dt;
    if (on) put();
    return !on;
  });
  return n ? sum / n : 0;
}
