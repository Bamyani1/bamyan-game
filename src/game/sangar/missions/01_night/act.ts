import type { Person } from '../../../../actors/person';
import { mood } from '../../../../actors/moods';
import type { Run } from '../../../run';
import { chat } from './night';
import { line, SCRIPT, type No, type Say } from './script';
import { speaker } from './voices';
/** Lines of the script while he plays on, one after the other. */
export const says = (m: Run, ...k: No[]) => chat(m, ...k.map(line));
/** The same, and on when the last of them has ended. */
export const told = (m: Run, ...k: No[]) => m.guard(Promise.all(k.map((q) => m.g.ui.say(...line(q))))).then(() => {});
/** Comes at once, whatever is being said. */
export const cries = (m: Run, k: No) => m.warn([SCRIPT[k].who, SCRIPT[k].text]);
/** Talk that nothing takes away from him: a line that a warning broke off is said once more as soon as it is quiet, and while `waits` nobody begins. */
export async function talk(m: Run, l: No[], waits: () => boolean = () => false) {
  const T = (m.g.ui as unknown as { talk: { cut: string[] } }).talk;
  for (const k of l)
    for (let i = 0; i < 2; i++) {
      await m.until(() => !waits());
      const n = T.cut.length;
      await told(m, k);
      if (!T.cut.slice(n).includes(SCRIPT[k].text)) break;
      await m.until(() => !m.g.ui.talking);
    }
}
/** Is it being said right now, and this share of it already? */
export const saying = (m: Run, k: No, share = 0) => {
  const T = (m.g.ui as unknown as { talk: { q: Shown[]; time(l: Shown): number } }).talk,
    l = T.q[0];
  return l?.text === SCRIPT[k].text && l.t > share * T.time(l);
};
/** Has he heard it, in this try or an earlier one? */
export const heard = (m: Run, k: No) => ((m.data.keep?.heard ?? []) as No[]).includes(k);
/** Talk that a loss doesn't bring back: it goes on with the line he has not heard yet, for as long as `on`. True: he has heard all of it. */
export async function once(m: Run, l: No[], on: () => boolean = () => true) {
  const T = (m.g.ui as unknown as { talk: { cut: string[] } }).talk;
  for (const k of l)
    while (!heard(m, k)) {
      if (!on()) return false;
      const n = T.cut.length;
      await told(m, k);
      if (!T.cut.slice(n).includes(SCRIPT[k].text)) m.data.keep = { ...m.data.keep, heard: [...(m.data.keep?.heard ?? []), k] };
      else await m.until(() => !m.g.ui.talking);
    }
  return true;
}
interface Shown {
  text: string;
  t: number;
}
/** Whoever speaks shows what he feels for as long as his line stands there, and a moment longer. */
export function acts(m: Run) {
  const T = (m.g.ui as unknown as { talk: { q: Shown[]; time(l: Shown): number } }).talk,
    of = new Map(Object.entries(SCRIPT).map(([k, s]) => [s.text, [k as No, s as Say]] as const));
  let now: Shown | null = null,
    long = false;
  m.each(() => {
    const l = T.q[0]?.t > 0 ? T.q[0] : null,
      fresh = l !== now;
    /* how long his voice takes is known a moment after it began */ if (!fresh && (long || !l || l.t < 0.4)) return;
    now = l;
    long = !fresh;
    const [k, s] = (l && of.get(l.text)) ?? [];
    if (!l || !k || !s) return;
    const p = speaker(m, k);
    if (!p || !('rig' in p)) return;
    if (s.mood) mood(p, s.mood, s.power ?? 1, T.time(l) - l.t + 0.9);
    if (fresh && s.arms && !(p as Person).act && 'faceTo' in p) void (p as Person).play(s.arms, { upper: true });
  }, true);
}
