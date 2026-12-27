import type { Run } from '../../../run';
import type { Man } from '../../guards';
import type { Night } from '../../night';
import { flat } from '../../noise';
import type { Waves } from '../../pieces/cover';
import type { No } from './script';
import { said } from './voices';
const /** m: from so far one hears what they call to each other */ HEARS = 60,
  /** s in which the last one has not shown himself */ HIDES = 4;
/** What is said in the fight for the post: two of them call to each other when they come, and again when half of them are down. Arman speaks to himself when only one is left and hides. */
export function calls(m: Run, n: Night, w: Waves) {
  const P = m.g.player.position,
    { once, heard } = said(m),
    here = () => n.squad.alive.filter((k) => !k.s.resting && flat(k.pos, P) < HEARS).sort((a, b) => flat(a.pos, P) - flat(b.pos, P)),
    talk = async (...l: [No, 0 | 1][]) => {
      for (const [k, i] of l) {
        /* the same two, and another one for whoever has fallen */ const was = (m.data.shout ?? []) as Man[],
          more = here().filter((q) => !was.includes(q)),
          two = [0, 1].map((j) => (was[j] && !was[j].down ? was[j] : more.shift()));
        if (!two[0] || !two[1]) return;
        m.data.shout = two;
        await once([k], () => !two[i]!.down, { now: true });
      }
    };
  let stage = 0,
    alone = 0;
  m.each((dt) => {
    if (w.t < 0) return;
    if (stage === 0 && here().length > 1) {
      stage = 1;
      if (!heard('7.4')) void talk(['7.2', 0], ['7.3', 1], ['7.4', 0]).catch(() => {});
    } else if (stage < 2 && w.left <= w.total / 2 && here().length > 1 && !m.g.ui.talking) {
      stage = 2;
      if (!heard('7.6')) void talk(['7.5', 1], ['7.6', 0]).catch(() => {});
    }
    alone = w.left === 1 && !n.squad.alive.some((k) => k.sees) ? alone + dt : 0;
    if (stage < 3 && alone > HIDES) {
      stage = 3;
      void once(['7.7']).catch(() => {});
    }
  });
}
