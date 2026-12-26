import { outOf, took } from '../../../../core/read';
import type { Step } from '../../../run';
import { flat } from '../../noise';
import { COUNT, MATE } from '../../words';
import { begin, night } from './common';
import { HOME } from './place';
import { GOAL, LAMPS_OUT } from './words';
/** The two of them on the way back, past the dead checkpoint. Nobody speaks. */
export const home: Step = {
  id: 'home',
  back: (m) => {
    if (m.data.tak) return;
    begin(m, false);
    m.put({ ...HOME.from, y: m.g.world.floorAt(HOME.from.x, HOME.from.z) });
  },
  enter: async (m) => {
    const g = m.g,
      P = g.player,
      n = night(m),
      { from, to } = HOME,
      k = n.keep;
    await m.guard(g.ui.fade(1, 0.6));
    for (const id of ['mate', 'kaka']) {
      m.people.get(id)?.remove();
      m.people.delete(id);
    }
    for (const h of n.lights.live) h.silence();
    g.ui.unmark('mate');
    /* nobody has to hide any more: no rings, no signs of the night */ n.busy = true;
    n.rifle.drop();
    m.put({ ...from, y: g.world.floorAt(from.x, from.z) });
    const r = n.friend('mate', { x: from.x - 1.6, y: g.world.floorAt(from.x - 1.6, from.z - 1.1), z: from.z - 1.1, yaw: from.yaw });
    g.audio.music(null);
    await m.until(() => !!r.rig);
    void g.ui.fade(0, 0.8);
    m.goal(...GOAL.home);
    m.mark('goal', () => r.position, 'objective', [MATE.name, MATE.dari]);
    void r.walkTo(to.x, to.z, { stop: 0.6 });
    await m.until(() => flat(P.position, to) < 5);
    m.facts = [
      [COUNT.time, took(n.time)],
      [LAMPS_OUT, outOf(k.cut?.length ?? 0, 3)],
      [COUNT.hit, outOf(k.hits ?? 0, k.shots ?? 0)],
    ];
  },
};
