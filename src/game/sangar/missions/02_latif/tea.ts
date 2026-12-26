import { mood } from '../../../../actors/moods';
import { raise, spot, vec } from '../../../kit';
import { item } from '../../../life/things';
import type { Step } from '../../../run';
import { two } from '../../../story';
import { K } from '../../words';
import { begin, dusk, say } from './common';
import { ROAD, TEA } from './words';
export const tea: Step = {
  id: 'tea',
  back: (m) => {
    m.data.keep = {};
    m.put('tea_seat_player');
    dusk(m);
  },
  enter: async (m) => {
    const g = m.g,
      P = g.player,
      me = spot(g, 'tea_seat_player'),
      s = spot(g, 'tea_seat_uncle'),
      n = begin(m, false);
    n.busy = true;
    const k = m.person('kaka', 'elder_man', K, s, { anim: 'sit_ground' });
    P.teleport(me.x, me.z, Math.atan2(s.x - me.x, s.z - me.z), me.y);
    void P.play('sit_ground', { loop: true });
    m.after(() => void P.play(null), true);
    k.faceTo(P.position);
    const ax = (me.x + s.x) / 2,
      az = (me.z + s.z) / 2,
      w = Math.atan2(s.x - me.x, s.z - me.z),
      side = 1.15,
      rx = ax + Math.cos(w) * side,
      rz = az - Math.sin(w) * side;
    const r = n.friend('mate', { x: rx, y: me.y, z: rz, yaw: w - Math.PI / 2 });
    r.floor = me.y;
    void r.play('sit_ground', { loop: true });
    const mine = raise(P, item('tea'), true);
    m.after(() => mine.end(), true);
    const c = two(
        m,
        () => vec(me),
        () => vec(s),
        true,
        true,
      ),
      d = two(
        m,
        () => vec(me),
        () => r.position,
        true,
        false,
      );
    await m.scene([
      say(TEA.came, { cam: c.b, mood: [k, 'grief', 1] }),
      say(TEA.took, { cam: d.b, mood: [r, 'grief', 1] }),
      say(TEA.where, { cam: d.b, mood: [r, 'cold_anger', 1] }),
      say(ROAD.roof),
      say(TEA.tonight, { cam: c.a, mood: [P, 'ask', 0.5], do: () => mood(r, 'closed', 1) }),
      say(TEA.teapot, {
        cam: c.b,
        mood: [k, 'complain', 1],
        do: () => {
          mine.up(1.4);
          mood(P, 'finally', 0.4);
        },
      }),
    ]);
    await m.guard(g.ui.fade(1, 0.4));
    mood(P, 'calm', 0);
    k.remove();
    m.people.delete('kaka');
    r.remove();
    m.people.delete('mate');
    n.busy = false;
    n.trucks();
    n.guards();
  },
};
