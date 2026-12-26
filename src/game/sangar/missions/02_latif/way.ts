import { combat } from '../../../../combat';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { DARK } from '../../night';
import { purpose } from '../../pieces/aim';
import { begin, dusk, night, tip } from './common';
import { HALF, LOOK, POST, ROOF } from './place';
import { carter } from './way_cart';
import { ARM, REACH } from './way_words';
import { DO, NOTE, PURPOSE, STUCK, TEACH } from './words';
/** Set down at a checkpoint, nobody near him. */
const back =
  (at: { x: number; z: number }, free = true) =>
  (m: Run) => {
    dusk(m);
    if (m.data.tak) return;
    begin(m, true, free ? at : undefined);
    m.put({ ...at, y: m.g.world.floorAt(at.x, at.z), yaw: 1.7 });
  };
/** The road to the post, as far as `x` (then nobody may be after him) or to the hut itself. One goal and one mark the whole way; the light and the radios show him how. */
async function road(m: Run, x = 1e9) {
  const g = m.g,
    P = g.player,
    n = night(m),
    p = V(POST.x, g.world.floorAt(POST.x, POST.z) + 1.6, POST.z);
  tip(m, n);
  /* the goal itself says where the post is */ purpose(m, PURPOSE);
  m.goal(...REACH, { way: false, nudge: STUCK.post });
  m.mark('goal', p, 'objective', DO.post, 'small');
  const calm = () => P.state === 'foot' && !n.squad.angry;
  m.teach('arm', ARM, { when: () => calm() && !!n.mate && P.position.x > 58 && P.position.x < 110, done: () => P.position.x > 92 });
  m.teach('dark', TEACH.dark, { when: () => calm() && P.position.x > 130 && P.position.x < 180 });
  m.teach('stone', TEACH.stone, { when: () => calm() && P.crouching && flat(P.position, DARK[1]) < 5 });
  await m.until(() => {
    const d = flat(P.position, p),
      hot = n.squad.angry;
    if (n.lights.live.some((l) => flat(l.pos, P.position) < 13)) n.once('cable', () => g.ui.toast(...NOTE.cable));
    if (P.state !== 'foot') return false;
    if (P.position.x > x && !hot) return true;
    return d < 5.5 && (hot || !n.squad.alive.some((q) => flat(q.pos, p) < 11 && q.mind !== 'look'));
  });
  /* he has made it: nobody hits him while he reaches for the rifle */ if (n.squad.angry && P.position.x > LOOK.x) combat(g).calm(6);
}
const door = back({ x: ROOF.door[0], z: ROOF.door[1] }, false);
export const cross: Step = {
  id: 'cross',
  back: (m) => {
    const had = !!m.data.tak;
    door(m);
    if (!had) carter(m, night(m)).stands();
  },
  enter: (m) => road(m, 124),
};
export const half: Step = { id: 'half', back: back(HALF), enter: (m) => road(m, LOOK.x - 2) };
export const look: Step = { id: 'look', back: back(LOOK), enter: (m) => road(m) };
