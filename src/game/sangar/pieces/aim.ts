import type { Pair } from '../../../core/read';
import type { V3 } from '../../../core/types';
import type { Run } from '../../run';
import type { Gorgak } from '../../team/wolf';
import { flat } from '../noise';
/** What tells him where to go and why, without lines on the ground.
 *   purpose(m, ['Save Sohrab'], { pos, label })   over every goal, and a small sign over the place all of it leads to
 *   ahead(m, dog, way)                            Gorgak runs ahead, looks back and waits
 */
export function purpose(m: Run, t: Pair | null, home?: { pos: V3; label: Pair }) {
  const ui = m.g.ui;
  ui.purpose(t);
  if (t && home) ui.mark({ id: 'home', pos: home.pos, kind: 'place', label: home.label });
  else ui.unmark('home');
}
/** On this way, from the point the hero has not passed yet. */
export function ahead(m: Run, dog: Gorgak, way: { x: number; z: number }[], wait = 16) {
  const P = m.g.player.position,
    near = way.reduce((b, w, i) => (flat(w, P) < flat(way[b], P) ? i : b), 0);
  void dog
    .track(
      way.slice(Math.min(near + 1, way.length - 1)).map((w) => [w.x, w.z]),
      { lead: true, wait },
    )
    .catch(() => {});
}
/** For a `Squad` with rifles that a careless player does not survive, and one that lets him learn: `new Squad(m, noise, m.tries > 1 ? KIND : HOT)`. */
export const HOT = { sight: 23, hunt: 18, flank: true, back: true, giveUp: false, most: 2, miss: 6, hit: 1.35, react: 0.7, harm: 0.75, gap: 0.7 },
  KIND = { sight: 17, hunt: 12, flank: true, back: true, giveUp: false, most: 1, miss: 0 };
